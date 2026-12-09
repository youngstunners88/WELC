import type { Dictionary } from "@/lib/i18n";

/**
 * Owner navigation model.
 *
 * The owner used to face 13 flat sidebar links. They are now 6 groups; each
 * group's pages appear as tabs at the top of the content area while you are
 * inside that group. Pure data + pure functions so reachability can be
 * unit-tested against the filesystem (see nav.test.ts): every owner page must
 * appear here, or the test fails.
 */

export type NavLabelKey = keyof Dictionary["nav"];

export type OwnerGroupIcon =
  | "today"
  | "classes"
  | "people"
  | "messages"
  | "money"
  | "more";

export interface OwnerNavPage {
  href: string;
  label: NavLabelKey;
}

export interface OwnerNavGroup {
  key: OwnerGroupIcon;
  label: NavLabelKey;
  /** Where clicking the group in the sidebar lands. */
  href: string;
  /** Pages shown as tabs while inside the group. Empty = no tab strip. */
  pages: OwnerNavPage[];
}

export const OWNER_NAV: OwnerNavGroup[] = [
  { key: "today", label: "today", href: "/owner", pages: [] },
  {
    key: "classes",
    label: "classes",
    href: "/owner/classes",
    pages: [
      { href: "/owner/classes", label: "classes" },
      { href: "/calendar", label: "calendar" },
      { href: "/owner/attendance", label: "attendance" },
      { href: "/owner/reminders", label: "reminders" },
      { href: "/teacher", label: "teaching" },
    ],
  },
  {
    key: "people",
    label: "people",
    href: "/owner/people",
    pages: [
      { href: "/owner/people", label: "people" },
      { href: "/owner/students", label: "students" },
      { href: "/owner/teachers", label: "teachers" },
    ],
  },
  {
    key: "messages",
    label: "messages",
    href: "/owner/messages",
    pages: [
      { href: "/owner/messages", label: "messages" },
      { href: "/owner/announcements", label: "announcements" },
    ],
  },
  {
    key: "money",
    label: "moneyReports",
    href: "/owner/reports",
    pages: [
      { href: "/owner/reports", label: "payroll" },
      { href: "/owner/revenue", label: "revenue" },
      { href: "/owner/digests", label: "digests" },
    ],
  },
  {
    key: "more",
    label: "more",
    href: "/owner/audit",
    pages: [
      { href: "/owner/audit", label: "activity" },
      { href: "/owner/notebook", label: "notebook" },
    ],
  },
];

function matches(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(href + "/");
}

/**
 * The group a pathname belongs to, or null (e.g. /settings). The most
 * specific match wins, so /owner/classes resolves to "classes", not to the
 * "today" group whose href /owner is a prefix of everything.
 */
export function activeOwnerGroup(pathname: string): OwnerNavGroup | null {
  let best: { group: OwnerNavGroup; len: number } | null = null;
  for (const group of OWNER_NAV) {
    const hrefs = [group.href, ...group.pages.map((p) => p.href)];
    for (const href of hrefs) {
      if (matches(pathname, href) && (!best || href.length > best.len)) {
        best = { group, len: href.length };
      }
    }
  }
  return best?.group ?? null;
}

/** The tab within the active group that the pathname is on. */
export function activeOwnerPage(
  group: OwnerNavGroup,
  pathname: string
): OwnerNavPage | null {
  let best: OwnerNavPage | null = null;
  for (const page of group.pages) {
    if (matches(pathname, page.href) && (!best || page.href.length > best.href.length)) {
      best = page;
    }
  }
  return best;
}

/** Every route reachable from the owner nav (groups + their tabs). */
export function ownerReachableRoutes(): Set<string> {
  const out = new Set<string>();
  for (const g of OWNER_NAV) {
    out.add(g.href);
    for (const p of g.pages) out.add(p.href);
  }
  return out;
}
