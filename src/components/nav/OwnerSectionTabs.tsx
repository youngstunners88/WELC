"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { activeOwnerGroup, activeOwnerPage } from "@/lib/nav";
import { cn } from "@/lib/utils";
import type { Dictionary } from "@/lib/i18n";

/**
 * Tabs for the owner's current nav group (e.g. Classes · Calendar ·
 * Attendance · Reminders · My teaching). Lets the sidebar stay at six entries
 * while every page in a group remains one click from its siblings, on phone
 * and desktop alike.
 */
export function OwnerSectionTabs({ dict }: { dict: Dictionary }) {
  const pathname = usePathname();
  const group = activeOwnerGroup(pathname);
  if (!group || group.pages.length < 2) return null;
  const current = activeOwnerPage(group, pathname);

  return (
    <nav
      aria-label={dict.nav[group.label]}
      className="-mx-1 mb-6 flex gap-1 overflow-x-auto border-b px-1 print:hidden"
    >
      {group.pages.map((p) => {
        const active = current?.href === p.href;
        return (
          <Link
            key={p.href}
            href={p.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "border-[#0f1e4a] text-[#0f1e4a]"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            {dict.nav[p.label]}
          </Link>
        );
      })}
    </nav>
  );
}
