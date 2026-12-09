import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  OWNER_NAV,
  activeOwnerGroup,
  activeOwnerPage,
  ownerReachableRoutes,
} from "./nav";
import { en, ko } from "./i18n/dictionaries";

const DASHBOARD = path.resolve(__dirname, "../app/(dashboard)");

/** Every static page route under a directory, as a URL path. */
function pageRoutes(dir: string, base: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name.startsWith("[")) continue; // dynamic: reached from a list
      out.push(...pageRoutes(full, `${base}/${entry.name}`));
    } else if (entry.name === "page.tsx") {
      out.push(base);
    }
  }
  return out;
}

function routeToFile(route: string): string {
  return path.join(DASHBOARD, route, "page.tsx");
}

describe("owner navigation", () => {
  it("has at most 6 top-level entries (was 13 flat links)", () => {
    expect(OWNER_NAV.length).toBeLessThanOrEqual(6);
  });

  it("reaches every owner page on disk — no orphaned pages", () => {
    const onDisk = pageRoutes(path.join(DASHBOARD, "owner"), "/owner");
    expect(onDisk.length).toBeGreaterThan(10); // sanity: the walk found pages
    const reachable = ownerReachableRoutes();
    const orphans = onDisk.filter((r) => !reachable.has(r));
    expect(orphans).toEqual([]);
  });

  it("links only to pages that exist — no dead links", () => {
    const missing = Array.from(ownerReachableRoutes()).filter(
      (r) => !fs.existsSync(routeToFile(r))
    );
    expect(missing).toEqual([]);
  });

  it("keeps every link from the old flat sidebar", () => {
    const old = [
      "/owner",
      "/owner/classes",
      "/owner/people",
      "/owner/attendance",
      "/calendar",
      "/owner/reminders",
      "/owner/messages",
      "/owner/digests",
      "/owner/reports",
      "/owner/revenue",
      "/owner/audit",
      "/owner/notebook",
      "/teacher",
    ];
    const reachable = ownerReachableRoutes();
    expect(old.filter((r) => !reachable.has(r))).toEqual([]);
  });

  it("labels every entry in both languages", () => {
    for (const g of OWNER_NAV) {
      for (const key of [g.label, ...g.pages.map((p) => p.label)]) {
        expect(en.nav[key], `en.nav.${key}`).toBeTruthy();
        expect(ko.nav[key], `ko.nav.${key}`).toBeTruthy();
      }
    }
  });

  it("a group's landing page is one of its own tabs", () => {
    for (const g of OWNER_NAV) {
      if (g.pages.length === 0) continue;
      expect(g.pages.map((p) => p.href)).toContain(g.href);
    }
  });
});

describe("activeOwnerGroup", () => {
  it.each([
    ["/owner", "today"],
    ["/owner/classes", "classes"],
    ["/calendar", "classes"],
    ["/teacher", "classes"],
    ["/teacher/attendance/abc", "classes"],
    ["/owner/students", "people"],
    ["/owner/messages/123", "messages"],
    ["/owner/announcements", "messages"],
    ["/owner/revenue", "money"],
    ["/owner/notebook", "more"],
  ])("%s → %s", (pathname, key) => {
    expect(activeOwnerGroup(pathname)?.key).toBe(key);
  });

  it("does not treat a shared prefix as a match", () => {
    // "/owner/classesX" must not count as inside /owner/classes.
    expect(activeOwnerGroup("/owner/classesX")?.key).toBe("today");
  });

  it("returns null outside the owner sections", () => {
    expect(activeOwnerGroup("/settings")).toBeNull();
  });

  it("picks the tab the pathname is on", () => {
    const g = activeOwnerGroup("/owner/messages/abc")!;
    expect(activeOwnerPage(g, "/owner/messages/abc")?.href).toBe(
      "/owner/messages"
    );
  });
});
