import { test, expect } from "@playwright/test";
import { signInAsOwner, APP_URL, SUPABASE_URL } from "./auth";

/**
 * Forgot-password → email link → set new password. The email itself is out of
 * scope (Supabase sends it); the mock records what the app asked Supabase for.
 */

test("login links to forgot-password, which requests a reset email", async ({ page }) => {
  await page.context().addCookies([{ name: "welc_locale", value: "en", url: APP_URL }]);
  await page.goto("/login");
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(page).toHaveURL(/\/forgot-password$/);
  await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();

  await page.getByLabel("Email").fill("  Teacher@Example.test ");
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("status")).toContainText("Check your email");

  // The server action normalized the address and pointed the link at this
  // deployment's callback with the allow-listed next path, using PKCE.
  const res = await fetch(`${SUPABASE_URL}/__e2e/last?path=/auth/v1/recover`);
  const sent = await res.json();
  expect(sent.body.email).toBe("teacher@example.test");
  expect(sent.body.code_challenge).toBeTruthy();
  expect(sent.query.redirect_to).toBe(`${APP_URL}/auth/callback?next=/reset-password`);
});

test("an expired or reused link lands on forgot-password with an explanation", async ({ page }) => {
  await page.context().addCookies([{ name: "welc_locale", value: "en", url: APP_URL }]);
  // Supabase sends expired links back with an error and no code.
  await page.goto("/auth/callback?next=/reset-password&error=access_denied&error_code=otp_expired");
  await expect(page).toHaveURL(/\/forgot-password\?error=link$/);
  await expect(page.getByText("This reset link has expired")).toBeVisible();
});

test("callback ignores a next parameter that isn't allow-listed", async ({ request }) => {
  for (const next of ["https://evil.example", "//evil.example", "/owner"]) {
    const res = await request.get(`/auth/callback?next=${encodeURIComponent(next)}`, {
      maxRedirects: 0,
    });
    expect(res.status()).toBe(307);
    expect(res.headers()["location"]).toBe(`${APP_URL}/login?error=oauth`);
  }
});

test("reset-password without a session offers a new link", async ({ page }) => {
  await page.context().addCookies([{ name: "welc_locale", value: "en", url: APP_URL }]);
  await page.goto("/reset-password");
  await expect(page.getByText("This reset link has expired")).toBeVisible();
  await page.getByRole("link", { name: "Request a new link" }).click();
  await expect(page).toHaveURL(/\/forgot-password$/);
});

test("signed-in reset: mismatch is refused, then a new password is saved", async ({ page, context }) => {
  await signInAsOwner(context, "en");
  await page.goto("/reset-password");
  await expect(page.getByRole("heading", { name: "Choose a new password" })).toBeVisible();

  await page.getByLabel("New password", { exact: true }).fill("a-long-new-password-1");
  await page.getByLabel("Confirm new password").fill("a-long-new-password-2");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByText("The two passwords don't match.")).toBeVisible();
  await expect(page).toHaveURL(/\/reset-password$/);

  const fresh = `welc-e2e-${Date.now()}-Qx7!`;
  await page.getByLabel("New password", { exact: true }).fill(fresh);
  await page.getByLabel("Confirm new password").fill(fresh);
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByText("Password updated.")).toBeVisible();
  await expect(page).toHaveURL(/\/owner$/);
});

test("Korean: forgot-password renders translated", async ({ page }) => {
  await page.context().addCookies([{ name: "welc_locale", value: "ko", url: APP_URL }]);
  await page.goto("/forgot-password");
  await expect(page.getByRole("heading", { name: "비밀번호 재설정" })).toBeVisible();
  await expect(page.getByRole("button", { name: "재설정 링크 보내기" })).toBeVisible();
});
