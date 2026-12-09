import { describe, it, expect } from "vitest";
import {
  sessionsToday,
  needsMarking,
  unmarkedEarlier,
  seoulMonthKey,
  hoursForMonth,
  searchStudents,
  markedCount,
} from "./today";
import type { SessionAttendanceRow, TeacherHoursRow } from "@/types/database";

function row(p: Partial<SessionAttendanceRow>): SessionAttendanceRow {
  return {
    session_id: "s",
    class_id: "c",
    class_name: "Class",
    level: "beginner" as SessionAttendanceRow["level"],
    teacher_id: "t",
    teacher_name: "T",
    session_number: 1,
    scheduled_at: "2026-12-09T01:00:00Z",
    status: "scheduled",
    actual_minutes: null,
    committed: 0,
    present: 0,
    late: 0,
    missed: 0,
    ...p,
  };
}

// 2026-12-09 14:00 in Seoul (05:00Z). Seoul day = [12-08T15:00Z, 12-09T15:00Z).
const NOW = new Date("2026-12-09T05:00:00Z");

describe("sessionsToday", () => {
  it("uses the Seoul day, not UTC", () => {
    const rows = [
      row({ session_id: "early", scheduled_at: "2026-12-08T23:30:00Z" }), // 08:30 KST today
      row({ session_id: "late", scheduled_at: "2026-12-09T14:59:00Z" }), // 23:59 KST today
      row({ session_id: "yesterday", scheduled_at: "2026-12-08T14:59:00Z" }),
      row({ session_id: "tomorrow", scheduled_at: "2026-12-09T15:00:00Z" }),
    ];
    expect(sessionsToday(rows, NOW).map((r) => r.session_id)).toEqual([
      "early",
      "late",
    ]);
  });
});

describe("needsMarking", () => {
  it("is false for future sessions", () => {
    expect(
      needsMarking(row({ scheduled_at: "2026-12-09T06:00:00Z", committed: 3 }), NOW)
    ).toBe(false);
  });
  it("is false for cancelled sessions", () => {
    expect(
      needsMarking(
        row({ scheduled_at: "2026-12-09T01:00:00Z", committed: 3, status: "cancelled" }),
        NOW
      )
    ).toBe(false);
  });
  it("is false with nobody committed", () => {
    expect(needsMarking(row({ committed: 0 }), NOW)).toBe(false);
  });
  it("is true when some committed students have no mark", () => {
    expect(needsMarking(row({ committed: 3, present: 1, late: 1 }), NOW)).toBe(true);
  });
  it("is false once every committed student is marked", () => {
    const r = row({ committed: 3, present: 1, late: 1, missed: 1 });
    expect(markedCount(r)).toBe(3);
    expect(needsMarking(r, NOW)).toBe(false);
  });
});

describe("unmarkedEarlier", () => {
  it("returns incomplete sessions from the last 7 days before today, newest first", () => {
    const rows = [
      row({ session_id: "today", scheduled_at: "2026-12-09T01:00:00Z", committed: 2 }),
      row({ session_id: "d1", scheduled_at: "2026-12-08T01:00:00Z", committed: 2 }),
      row({ session_id: "d3", scheduled_at: "2026-12-06T01:00:00Z", committed: 2 }),
      row({ session_id: "done", scheduled_at: "2026-12-07T01:00:00Z", committed: 1, present: 1 }),
      row({ session_id: "old", scheduled_at: "2026-11-30T01:00:00Z", committed: 2 }),
    ];
    expect(unmarkedEarlier(rows, NOW).map((r) => r.session_id)).toEqual(["d1", "d3"]);
  });
});

describe("seoulMonthKey", () => {
  it("rolls to the next month at Seoul midnight, not UTC midnight", () => {
    // 2026-11-30T15:30Z is 2026-12-01 00:30 in Seoul.
    expect(seoulMonthKey(new Date("2026-11-30T15:30:00Z"))).toBe("2026-12");
    expect(seoulMonthKey(new Date("2026-11-30T14:30:00Z"))).toBe("2026-11");
  });
});

describe("hoursForMonth", () => {
  const h = (p: Partial<TeacherHoursRow>): TeacherHoursRow => ({
    class_id: "c",
    teacher_id: "t1",
    teacher_name: "A",
    month: "2026-12-01",
    sessions: 1,
    minutes: 60,
    hours: 1,
    ...p,
  });

  it("sums a teacher's classes, filters the month, sorts by hours", () => {
    const out = hoursForMonth(
      [
        h({ teacher_id: "t1", teacher_name: "A", hours: 2, sessions: 2 }),
        h({ teacher_id: "t1", teacher_name: "A", class_id: "c2", hours: 1.5, sessions: 1 }),
        h({ teacher_id: "t2", teacher_name: "B", hours: 5, sessions: 4 }),
        h({ teacher_id: "t3", teacher_name: "C", month: "2026-11-01", hours: 9 }),
      ],
      "2026-12"
    );
    expect(out).toEqual([
      { teacherId: "t2", teacherName: "B", hours: 5, sessions: 4 },
      { teacherId: "t1", teacherName: "A", hours: 3.5, sessions: 3 },
    ]);
  });

  it("coerces numeric strings (PostgREST returns numerics as strings)", () => {
    const out = hoursForMonth(
      [h({ hours: "1.25" as unknown as number, sessions: "2" as unknown as number })],
      "2026-12"
    );
    expect(out[0].hours).toBe(1.25);
    expect(out[0].sessions).toBe(2);
  });
});

describe("searchStudents", () => {
  const people = [
    { id: "1", name: "Kim Jiwoo", email: "jiwoo@example.com" },
    { id: "2", name: "Lee Minji", email: "minji@example.com" },
    { id: "3", name: "박서준", email: null },
  ];

  it("matches nothing on an empty query", () => {
    expect(searchStudents(people, "   ")).toEqual([]);
  });
  it("is case-insensitive and matches email", () => {
    expect(searchStudents(people, "MINJI@").map((p) => p.id)).toEqual(["2"]);
  });
  it("requires every term to match", () => {
    expect(searchStudents(people, "kim ji").map((p) => p.id)).toEqual(["1"]);
    expect(searchStudents(people, "kim minji")).toEqual([]);
  });
  it("matches Korean names", () => {
    expect(searchStudents(people, "서준").map((p) => p.id)).toEqual(["3"]);
  });
  it("respects the limit", () => {
    expect(searchStudents(people, "e", 2)).toHaveLength(2);
  });
});
