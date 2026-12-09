import { test, expect, type Page, type Locator } from "@playwright/test";
import { signInAsOwner } from "./auth";
import { IDS } from "./mock-supabase.mjs";

/**
 * Each test starts on the owner's Today page (/owner) and counts the clicks
 * needed to reach the point where the job's final action (Send, Approve,
 * Create…) is on screen. Typing and choosing inside a form don't count; the
 * final submit doesn't count. Baselines (from the code before this change)
 * are in e2e/README.md — every target is ≤ half its baseline or ≤ 1 click.
 */

class Clicks {
  n = 0;
  async click(l: Locator) {
    await l.click();
    this.n++;
  }
}

/** CSP violations against scripts would mean the page never hydrated. */
function watchCsp(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (msg) => {
    const text = msg.text();
    if (msg.type() === "error" && /Content Security Policy/i.test(text) && /script/i.test(text)) {
      errors.push(text);
    }
  });
  return errors;
}

test.beforeEach(async ({ context }) => {
  await signInAsOwner(context, "en");
});

test("1. take attendance for a class today — 1 click", async ({ page }) => {
  const csp = watchCsp(page);
  const c = new Clicks();
  await page.goto("/owner");
  const today = page.getByTestId("today-classes");
  await expect(today).toContainText("Speaking Lab");
  await c.click(today.getByRole("link", { name: "Take attendance" }).first());
  await expect(page).toHaveURL(new RegExp(`/teacher/attendance/${IDS.sessionTodayPast}`));
  await expect(page.getByText("Kim Jiwoo")).toBeVisible();
  await expect(page.getByRole("button", { name: "Present" }).first()).toBeVisible();
  expect(c.n).toBe(1);
  // The owner came from Today, so Back returns there.
  await expect(page.getByRole("link", { name: /Back/ })).toHaveAttribute("href", "/owner");
  expect(csp).toEqual([]);
});

test("1b. earlier classes still to mark are listed with a 1-click action", async ({ page }) => {
  await page.goto("/owner");
  const earlier = page.getByTestId("earlier-to-mark");
  await expect(earlier).toContainText("Speaking Lab");
  await expect(earlier).toContainText("1/2 marked");
  // Tile counts: 2 days ago (1/2) + earlier today (0/2) = 2 sessions to mark.
  await expect(page.getByTestId("attention")).toContainText("2");
});

test("2. message one person — 1 click", async ({ page }) => {
  const c = new Clicks();
  await page.goto("/owner");
  await c.click(page.getByRole("button", { name: "Message someone" }));
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("combobox")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Send" })).toBeVisible();
  expect(c.n).toBe(1);
});

test("3. send an announcement — 1 click", async ({ page }) => {
  const c = new Clicks();
  await page.goto("/owner");
  await c.click(page.getByRole("button", { name: "Announcement" }));
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator("textarea")).toBeVisible();
  await expect(dialog.getByRole("button", { name: /Send|Schedule/ })).toBeVisible();
  expect(c.n).toBe(1);
});

test("4. approve a pending teacher — 0 clicks to the Approve button", async ({ page }) => {
  await page.goto("/owner");
  const pending = page.getByTestId("pending-teachers");
  await expect(pending).toContainText("Choi Applicant");
  await expect(pending.getByRole("button").first()).toBeVisible();
});

test("5. create a class — 1 click", async ({ page }) => {
  const c = new Clicks();
  await page.goto("/owner");
  await c.click(page.getByRole("button", { name: "New Class" }));
  await expect(page.getByLabel("Class name")).toBeVisible();
  expect(c.n).toBe(1);
});

test("6. see this month's payroll hours — 0 clicks", async ({ page }) => {
  await page.goto("/owner");
  const payroll = page.getByTestId("payroll");
  await expect(payroll).toContainText("10.5h"); // 7.5 + 3
  await expect(payroll).toContainText("Park Teacher");
  await expect(payroll).toContainText("7.5h");
});

test("7. find a student and see their record — 0 clicks", async ({ page }) => {
  await page.goto("/owner");
  await page.getByLabel("Find a student").fill("minji");
  const results = page.getByTestId("student-results");
  await expect(results).toContainText("Lee Minji");
  await expect(results).toContainText("42.9%");
  await expect(results).toContainText("At Risk");
});

test("8. set a reminder — 1 click", async ({ page }) => {
  const c = new Clicks();
  await page.goto("/owner");
  await c.click(page.getByRole("button", { name: "Send reminder" }));
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator("textarea")).toBeVisible();
  expect(c.n).toBe(1);
});

test("Today's action area fits above the fold at 1366×768", async ({ page }) => {
  await page.goto("/owner");
  for (const id of ["quick-actions", "attention", "today-classes", "pending-teachers", "payroll"]) {
    const loc = page.getByTestId(id);
    await expect(loc).toBeVisible();
    // Measure inside a poll: hydration can swap the node between the
    // visibility check and boundingBox(), which then returns null.
    await expect
      .poll(async () => {
        const box = await loc.boundingBox();
        return box ? box.y + box.height : null;
      }, { message: `${id} bottom` })
      .toBeLessThanOrEqual(768);
  }
});

test.describe("navigation", () => {
  test("sidebar has 6 entries and every former page is reachable", async ({ page }) => {
    await page.goto("/owner");
    const sidebar = page.locator("nav").filter({ hasText: "Sign out" });
    const groups = ["Today", "Classes", "People", "Messages", "Money & reports", "More"];
    for (const g of groups) {
      await expect(sidebar.getByRole("link", { name: g, exact: true })).toBeVisible();
    }
    // 6 group links + the profile/settings chip.
    await expect(sidebar.getByRole("link")).toHaveCount(7);

    const tabsByGroup: Record<string, string[]> = {
      Classes: ["Classes", "Calendar", "Attendance", "Reminders", "Teaching"],
      People: ["People", "Students", "Teachers"],
      Messages: ["Messages", "Announcements"],
      "Money & reports": ["Payroll hours", "Revenue", "Digests"],
      More: ["Activity", "Study Notebook"],
    };
    for (const [group, tabs] of Object.entries(tabsByGroup)) {
      await sidebar.getByRole("link", { name: group, exact: true }).click();
      const tabBar = page.getByRole("navigation", { name: group });
      for (const tab of tabs) {
        await expect(tabBar.getByRole("link", { name: tab, exact: true })).toBeVisible();
      }
    }
  });

  test("Students and Teachers pages (orphaned before) open from People", async ({ page }) => {
    await page.goto("/owner/people");
    await page.getByRole("navigation", { name: "People" }).getByRole("link", { name: "Students" }).click();
    await expect(page).toHaveURL(/\/owner\/students$/);
    await expect(page.getByText("Kim Jiwoo")).toBeVisible();
    // Fixed: rates were shown ×100 on People (90% rendered as "9000%").
    await page.goto("/owner/people");
    await expect(page.getByText("90% ")).toBeVisible();
    await expect(page.getByText("9000%")).toHaveCount(0);
  });

  test("phone (390px): menu shows the 6 groups", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/owner");
    await page.getByRole("button", { name: "Menu" }).click();
    for (const g of ["Today", "Classes", "People", "Messages", "Money & reports", "More"]) {
      await expect(page.getByRole("link", { name: g, exact: true })).toBeVisible();
    }
  });
});

test("Korean: Today renders fully translated", async ({ page, context }) => {
  await signInAsOwner(context, "ko");
  await page.goto("/owner");
  await expect(page.getByRole("heading", { name: "오늘", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "메시지 보내기" })).toBeVisible();
  await expect(page.getByTestId("today-classes")).toContainText("출석 체크");
  // None of the English Today strings leak through.
  for (const en of ["Take attendance", "Find a student", "Teacher hours this month"]) {
    await expect(page.getByText(en)).toHaveCount(0);
  }
});
