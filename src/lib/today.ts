import { seoulDayRange } from "@/lib/datetime";
import type { SessionAttendanceRow, TeacherHoursRow } from "@/types/database";

/**
 * Pure helpers behind the owner's "Today" page. Everything here takes `now`
 * explicitly so it is deterministic under test, and every "day" or "month"
 * is the academy's (Asia/Seoul), not the server's (UTC on Vercel).
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** How far back "attendance still to mark" looks. */
export const UNMARKED_LOOKBACK_DAYS = 7;

export function markedCount(r: SessionAttendanceRow): number {
  return r.present + r.late + r.missed;
}

/** Sessions scheduled within today's Seoul day, earliest first. */
export function sessionsToday(
  rows: SessionAttendanceRow[],
  now: Date = new Date()
): SessionAttendanceRow[] {
  const { startIso, endIso } = seoulDayRange(now);
  const start = Date.parse(startIso);
  const end = Date.parse(endIso);
  return rows
    .filter((r) => {
      const t = Date.parse(r.scheduled_at);
      return t >= start && t < end;
    })
    .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
}

/**
 * True when a session has already started, was not cancelled, has committed
 * students, and not all of them have a mark yet.
 */
export function needsMarking(
  r: SessionAttendanceRow,
  now: Date = new Date()
): boolean {
  if (r.status === "cancelled") return false;
  if (Date.parse(r.scheduled_at) > now.getTime()) return false;
  return r.committed > 0 && markedCount(r) < r.committed;
}

/**
 * Sessions from before today (within the lookback window) whose attendance
 * is still incomplete, most recent first. Today's sessions are excluded
 * because they already appear in the "today" list with their own status.
 */
export function unmarkedEarlier(
  rows: SessionAttendanceRow[],
  now: Date = new Date(),
  lookbackDays: number = UNMARKED_LOOKBACK_DAYS
): SessionAttendanceRow[] {
  const todayStart = Date.parse(seoulDayRange(now).startIso);
  const from = todayStart - lookbackDays * DAY_MS;
  return rows
    .filter((r) => {
      const t = Date.parse(r.scheduled_at);
      return t >= from && t < todayStart && needsMarking(r, now);
    })
    .sort((a, b) => b.scheduled_at.localeCompare(a.scheduled_at));
}

/** "YYYY-MM" of the Seoul calendar month containing `now`. */
export function seoulMonthKey(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(now);
  const y = parts.find((p) => p.type === "year")?.value;
  const m = parts.find((p) => p.type === "month")?.value;
  return `${y}-${m}`;
}

export interface TeacherMonthHours {
  teacherId: string;
  teacherName: string;
  hours: number;
  sessions: number;
}

/**
 * Per-teacher hours for one month (rows are per class, so they are summed),
 * highest first.
 */
export function hoursForMonth(
  rows: TeacherHoursRow[],
  monthKey: string
): TeacherMonthHours[] {
  const by = new Map<string, TeacherMonthHours>();
  for (const r of rows) {
    if (String(r.month).slice(0, 7) !== monthKey) continue;
    const cur = by.get(r.teacher_id) ?? {
      teacherId: r.teacher_id,
      teacherName: r.teacher_name,
      hours: 0,
      sessions: 0,
    };
    cur.hours += Number(r.hours) || 0;
    cur.sessions += Number(r.sessions) || 0;
    by.set(r.teacher_id, cur);
  }
  return Array.from(by.values()).sort((a, b) => b.hours - a.hours);
}

export interface StudentSearchItem {
  id: string;
  name: string;
  email: string | null;
}

/**
 * Case-insensitive match on name or email. Every whitespace-separated term
 * must match (so "kim ji" finds "Kim Jiwoo"). Empty query matches nothing;
 * the caller shows the input alone until the owner starts typing.
 */
export function searchStudents<T extends StudentSearchItem>(
  items: T[],
  query: string,
  limit = 6
): T[] {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];
  const out: T[] = [];
  for (const it of items) {
    const hay = `${it.name} ${it.email ?? ""}`.toLowerCase();
    if (terms.every((t) => hay.includes(t))) {
      out.push(it);
      if (out.length >= limit) break;
    }
  }
  return out;
}
