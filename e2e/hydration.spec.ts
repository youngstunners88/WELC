import { test, expect } from "@playwright/test";
import { signInAsOwner, APP_URL } from "./auth";

/**
 * Guards against the incident in CLAUDE.md: a CSP that blocks the App Router's
 * inline hydration scripts renders every page but makes nothing clickable.
 * Runs against the production build.
 */

test("CSP carries a per-request nonce and every inline script uses it", async ({ request }) => {
  const get = async () => {
    const res = await request.get("/login");
    expect(res.status()).toBe(200);
    const csp = res.headers()["content-security-policy"];
    expect(csp).toBeTruthy();
    const nonce = /script-src[^;]*'nonce-([A-Za-z0-9+/=_-]+)'/.exec(csp)?.[1];
    expect(nonce, "nonce in script-src").toBeTruthy();
    return { html: await res.text(), nonce: nonce! };
  };

  const a = await get();
  const b = await get();
  expect(a.nonce).not.toBe(b.nonce); // fresh per request

  // Every <script> tag without a src (inline) must carry the nonce, and the
  // external ones Next emits should too.
  const tags = [...a.html.matchAll(/<script\b([^>]*)>/g)].map((m) => m[1]);
  expect(tags.length).toBeGreaterThan(0);
  const inline = tags.filter((attrs) => !/\bsrc=/.test(attrs));
  expect(inline.length).toBeGreaterThan(0);
  for (const attrs of tags) {
    expect(attrs, `script tag without nonce: ${attrs}`).toContain(`nonce="${a.nonce}"`);
  }
});

test("same-origin API request is not rejected by the origin check", async ({ request }) => {
  const res = await request.post("/api/ai/chat", {
    headers: { origin: APP_URL, "content-type": "application/json" },
    data: { message: "hi" },
  });
  // 401/503 are fine (no session / no AI key); 403 would be the CORS regression.
  expect(res.status()).not.toBe(403);
  const cross = await request.post("/api/ai/chat", {
    headers: { origin: "https://evil.example", "content-type": "application/json" },
    data: { message: "hi" },
  });
  expect(cross.status()).toBe(403);
});

test("hydration: clicking produces a client-side result (login form + server action)", async ({ page, context }) => {
  const violations: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" && /Content Security Policy/i.test(m.text())) violations.push(m.text());
  });
  await context.addCookies([{ name: "welc_locale", value: "en", url: APP_URL }]);
  await page.goto("/login");

  // Client-side toggle: only works if React hydrated.
  const signupToggle = page.getByRole("button", { name: "Need an account? Sign up" });
  await signupToggle.click();
  await expect(page.getByLabel("Full name")).toBeVisible();

  expect(violations).toEqual([]);
});

test("hydration: signed-in click opens a client-rendered dialog", async ({ page, context }) => {
  await signInAsOwner(context, "en");
  await page.goto("/owner");
  await page.getByRole("button", { name: "New Class" }).click();
  await expect(page.getByLabel("Class name")).toBeVisible();
});

test("login server action submits and returns a client-visible result", async ({ page, context }) => {
  await context.addCookies([{ name: "welc_locale", value: "en", url: APP_URL }]);
  await page.goto("/login");
  await page.locator('input[name="email"], input[type="email"]').first().fill("nobody@example.test");
  await page.locator('input[type="password"]').first().fill("wrong-password-123");
  const actionCalls: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.headers()["next-action"]) actionCalls.push(r.url());
  });
  await page.locator("form").first().getByRole("button", { name: "Login", exact: true }).click();
  await expect.poll(() => actionCalls.length).toBeGreaterThan(0);
  await expect(page.locator("[data-sonner-toast]").first()).toBeVisible();
});

test("self-hosted Noto Sans KR loads under the CSP (Korean glyphs included)", async ({ page }) => {
  const cspErrors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" && /Content Security Policy/i.test(m.text())) cspErrors.push(m.text());
  });
  await page.context().addCookies([{ name: "welc_locale", value: "ko", url: APP_URL }]);
  const fontResponses: string[] = [];
  page.on("response", (r) => {
    if (/\.woff2?$/.test(new URL(r.url()).pathname)) fontResponses.push(`${r.status()} ${r.url()}`);
  });

  await page.goto("/login");
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    await document.fonts.load('400 16px "Noto Sans KR"', "로그인");
    return document.fonts.check('400 16px "Noto Sans KR"', "로그인");
  });
  expect(loaded).toBe(true);

  // Fonts come from this app, never from Google, and every one loaded.
  expect(fontResponses.length).toBeGreaterThan(0);
  for (const r of fontResponses) {
    expect(r).toMatch(new RegExp(`^200 ${APP_URL}/_next/static/`));
  }
  expect(cspErrors).toEqual([]);
});
