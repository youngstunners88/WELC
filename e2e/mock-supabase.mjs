// A tiny stand-in for Supabase (Auth + PostgREST) used only by the e2e suite.
//
// Why: owner pages are React Server Components that query Supabase on the
// server, so Playwright's in-browser request mocking cannot reach them. The
// e2e build points NEXT_PUBLIC_SUPABASE_URL here instead. It never touches a
// real database and implements just enough of PostgREST (eq/in/gt/gte/lt/lte
// filters, order, limit, single-object responses) for the pages under test.
//
// Fixture dates are computed relative to "now" in Asia/Seoul so "today" is
// always today, whenever the suite runs.

import http from "node:http";

export const PORT = Number(process.env.MOCK_SUPABASE_PORT || 54329);

const DAY = 24 * 60 * 60 * 1000;

export const IDS = {
  owner: "00000000-0000-4000-8000-000000000001",
  teacherPark: "00000000-0000-4000-8000-000000000002",
  teacherPendingChoi: "00000000-0000-4000-8000-000000000003",
  studentKim: "00000000-0000-4000-8000-000000000004",
  studentLee: "00000000-0000-4000-8000-000000000005",
  classSpeaking: "00000000-0000-4000-8000-0000000000c1",
  classInterview: "00000000-0000-4000-8000-0000000000c2",
  sessionTodayPast: "00000000-0000-4000-8000-0000000000a1",
  sessionTodayLater: "00000000-0000-4000-8000-0000000000a2",
  sessionEarlier: "00000000-0000-4000-8000-0000000000a3",
};

function seoulDayStart(now) {
  // Seoul has no DST: UTC+9 all year.
  const offset = 9 * 60 * 60 * 1000;
  const shifted = new Date(now.getTime() + offset);
  return new Date(
    Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()) - offset
  );
}

function seoulMonthStart(now) {
  const shifted = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}-01`;
}

export function buildFixtures(now = new Date()) {
  const dayStart = seoulDayStart(now).getTime();
  const dayEnd = dayStart + DAY;
  const t = now.getTime();
  // Strictly inside today's Seoul day, one already started, one still ahead.
  const pastToday = new Date(dayStart + Math.floor((t - dayStart) / 2)).toISOString();
  const laterToday = new Date(t + Math.floor((dayEnd - t) / 2)).toISOString();
  const twoDaysAgo = new Date(dayStart - 2 * DAY + 10 * 60 * 60 * 1000).toISOString();
  const inThreeDays = new Date(dayStart + 3 * DAY + 10 * 60 * 60 * 1000).toISOString();

  const profiles = [
    { id: IDS.owner, full_name: "Wi Junseong", email: "owner@example.test", role: "owner", status: "active", requested_role: null, referred_by: null, phone: null },
    { id: IDS.teacherPark, full_name: "Park Teacher", email: "park@example.test", role: "teacher", status: "active", requested_role: "teacher", referred_by: null, phone: null },
    { id: IDS.teacherPendingChoi, full_name: "Choi Applicant", email: "choi@example.test", role: "student", status: "pending", requested_role: "teacher", referred_by: null, phone: null },
    { id: IDS.studentKim, full_name: "Kim Jiwoo", email: "jiwoo@example.test", role: "student", status: "active", requested_role: "student", referred_by: null, phone: null },
    { id: IDS.studentLee, full_name: "Lee Minji", email: "minji@example.test", role: "student", status: "active", requested_role: "student", referred_by: null, phone: null },
  ];

  const classes = [
    { id: IDS.classSpeaking, name: "Speaking Lab", level: "intermediate", teacher_id: IDS.teacherPark, duration_minutes: 60, meeting_link: null, meeting_platform: null, description: null, start_date: twoDaysAgo, created_at: twoDaysAgo, teacher: { full_name: "Park Teacher" } },
    { id: IDS.classInterview, name: "Cabin Crew Interview", level: "advanced", teacher_id: IDS.owner, duration_minutes: 90, meeting_link: null, meeting_platform: null, description: null, start_date: twoDaysAgo, created_at: twoDaysAgo, teacher: { full_name: "Wi Junseong" } },
  ];

  const sessionBase = (id, cls, n, at, status) => ({
    id,
    class_id: cls.id,
    session_number: n,
    scheduled_at: at,
    status,
    started_at: null,
    ended_at: null,
    actual_minutes: null,
    classes: { name: cls.name, meeting_link: null, teacher_id: cls.teacher_id, duration_minutes: cls.duration_minutes },
  });

  const class_sessions = [
    sessionBase(IDS.sessionEarlier, classes[0], 1, twoDaysAgo, "completed"),
    sessionBase(IDS.sessionTodayPast, classes[0], 2, pastToday, "scheduled"),
    sessionBase(IDS.sessionTodayLater, classes[1], 1, laterToday, "scheduled"),
    sessionBase("00000000-0000-4000-8000-0000000000a4", classes[0], 3, inThreeDays, "scheduled"),
  ];
  classes[0].class_sessions = class_sessions
    .filter((s) => s.class_id === IDS.classSpeaking)
    .map((s) => ({ id: s.id, scheduled_at: s.scheduled_at }));
  classes[1].class_sessions = class_sessions
    .filter((s) => s.class_id === IDS.classInterview)
    .map((s) => ({ id: s.id, scheduled_at: s.scheduled_at }));

  const sa = (s, cls, teacherName, counts) => ({
    session_id: s.id,
    class_id: cls.id,
    class_name: cls.name,
    level: cls.level,
    teacher_id: cls.teacher_id,
    teacher_name: teacherName,
    session_number: s.session_number,
    scheduled_at: s.scheduled_at,
    status: s.status,
    actual_minutes: null,
    ...counts,
  });

  const v_session_attendance = [
    // Two days ago: 2 committed, only 1 marked → "still to mark".
    sa(class_sessions[0], classes[0], "Park Teacher", { committed: 2, present: 1, late: 0, missed: 0 }),
    // Earlier today: 2 committed, none marked → "still to mark".
    sa(class_sessions[1], classes[0], "Park Teacher", { committed: 2, present: 0, late: 0, missed: 0 }),
    // Later today: not started yet.
    sa(class_sessions[2], classes[1], "Wi Junseong", { committed: 1, present: 0, late: 0, missed: 0 }),
    sa(class_sessions[3], classes[0], "Park Teacher", { committed: 0, present: 0, late: 0, missed: 0 }),
  ];

  const commitments = [
    { session_id: IDS.sessionTodayPast, student_id: IDS.studentKim, status: "committed", profiles: { full_name: "Kim Jiwoo" } },
    { session_id: IDS.sessionTodayPast, student_id: IDS.studentLee, status: "committed", profiles: { full_name: "Lee Minji" } },
    { session_id: IDS.sessionEarlier, student_id: IDS.studentKim, status: "committed", profiles: { full_name: "Kim Jiwoo" } },
    { session_id: IDS.sessionEarlier, student_id: IDS.studentLee, status: "committed", profiles: { full_name: "Lee Minji" } },
  ];

  const month = seoulMonthStart(now);
  return {
    profiles,
    classes,
    class_sessions,
    v_session_attendance,
    commitments,
    attendance: [],
    notifications: [],
    v_student_attendance: [
      { student_id: IDS.studentKim, full_name: "Kim Jiwoo", attended: 9, missed: 1, total: 10, attendance_rate: 90.0 },
      { student_id: IDS.studentLee, full_name: "Lee Minji", attended: 3, missed: 4, total: 7, attendance_rate: 42.9 },
    ],
    v_teacher_hours_monthly: [
      { class_id: IDS.classSpeaking, teacher_id: IDS.teacherPark, teacher_name: "Park Teacher", month, sessions: 6, minutes: 450, hours: 7.5 },
      { class_id: IDS.classInterview, teacher_id: IDS.owner, teacher_name: "Wi Junseong", month, sessions: 2, minutes: 180, hours: 3 },
    ],
    v_daily_attendance: [],
    message_threads: [
      { id: "00000000-0000-4000-8000-0000000000e1", member_id: IDS.studentKim, last_message_at: pastToday, owner_unread: 2, member_unread: 0 },
    ],
    messages: [],
    audit_log: [],
    scheduled_reminders: [],
    rpc: {
      owner_dashboard_stats: { active_classes: 2, total_hours: 10.5, attendance_rate: 71, at_risk_count: 1 },
    },
  };
}

// ── Minimal PostgREST ────────────────────────────────────────────────────

const RESERVED = new Set(["select", "order", "limit", "offset", "on_conflict", "columns"]);

function cmp(a, b) {
  const na = Number(a);
  const nb = Number(b);
  if (a !== null && b !== null && a !== "" && b !== "" && !Number.isNaN(na) && !Number.isNaN(nb)) {
    return na - nb;
  }
  return String(a).localeCompare(String(b));
}

function applyFilter(rows, key, raw) {
  const dot = raw.indexOf(".");
  const op = raw.slice(0, dot);
  const val = raw.slice(dot + 1);
  switch (op) {
    case "eq":
      return rows.filter((r) => String(r[key]) === val);
    case "neq":
      return rows.filter((r) => String(r[key]) !== val);
    case "gt":
      return rows.filter((r) => cmp(r[key], val) > 0);
    case "gte":
      return rows.filter((r) => cmp(r[key], val) >= 0);
    case "lt":
      return rows.filter((r) => cmp(r[key], val) < 0);
    case "lte":
      return rows.filter((r) => cmp(r[key], val) <= 0);
    case "in": {
      const list = val
        .replace(/^\(|\)$/g, "")
        .split(",")
        .map((v) => v.replace(/^"|"$/g, ""));
      return rows.filter((r) => list.includes(String(r[key])));
    }
    case "is":
      return rows.filter((r) => (val === "null" ? r[key] == null : String(r[key]) === val));
    default:
      return rows;
  }
}

function applyOrder(rows, order) {
  const specs = order.split(",").map((s) => {
    const [col, dir] = s.split(".");
    return { col, desc: dir === "desc" };
  });
  return [...rows].sort((a, b) => {
    for (const { col, desc } of specs) {
      const c = cmp(a[col] ?? "", b[col] ?? "");
      if (c !== 0) return desc ? -c : c;
    }
    return 0;
  });
}

function send(res, status, body, extra = {}) {
  res.writeHead(status, {
    "content-type": "application/json",
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "*",
    "access-control-allow-methods": "GET,POST,PATCH,DELETE,OPTIONS",
    ...extra,
  });
  res.end(body === undefined ? "" : JSON.stringify(body));
}

export function ownerUser() {
  return {
    id: IDS.owner,
    aud: "authenticated",
    role: "authenticated",
    email: "owner@example.test",
    app_metadata: { provider: "email" },
    user_metadata: {},
    factors: [],
    created_at: "2026-01-01T00:00:00Z",
  };
}

// Bodies of the auth requests the app sent, so tests can assert on what the
// server actions passed to Supabase. Read with GET /__e2e/last?path=<path>.
const lastAuthBodies = new Map();

export function createMockServer() {
  return http.createServer((req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    if (req.method === "OPTIONS") return send(res, 204);

    if (url.pathname === "/health") return send(res, 200, { ok: true });
    if (url.pathname === "/__e2e/last") {
      const key = url.searchParams.get("path") ?? "";
      return send(res, 200, lastAuthBodies.get(key) ?? null);
    }
    if (url.pathname === "/auth/v1/recover" && req.method === "POST") {
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        lastAuthBodies.set(url.pathname, {
          query: Object.fromEntries(url.searchParams),
          body: body ? JSON.parse(body) : null,
        });
        send(res, 200, {});
      });
      return;
    }
    if (url.pathname === "/auth/v1/user") return send(res, 200, ownerUser());
    if (url.pathname.startsWith("/auth/v1/")) return send(res, 200, {});

    const fx = buildFixtures();

    const rpc = url.pathname.match(/^\/rest\/v1\/rpc\/([\w]+)$/);
    if (rpc) {
      const out = fx.rpc[rpc[1]];
      return send(res, 200, out === undefined ? null : out);
    }

    const table = url.pathname.match(/^\/rest\/v1\/([\w]+)$/);
    if (table) {
      if (req.method !== "GET" && req.method !== "HEAD") {
        // Writes are not exercised by the suite; accept and echo nothing.
        req.resume();
        return send(res, 201, []);
      }
      let rows = Array.isArray(fx[table[1]]) ? fx[table[1]] : [];
      for (const [key, val] of url.searchParams) {
        if (RESERVED.has(key) || key.includes(".")) continue;
        rows = applyFilter(rows, key, val);
      }
      const order = url.searchParams.get("order");
      if (order) rows = applyOrder(rows, order);
      const limit = url.searchParams.get("limit");
      if (limit) rows = rows.slice(0, Number(limit));

      if ((req.headers.accept || "").includes("vnd.pgrst.object")) {
        if (rows.length !== 1) {
          return send(res, 406, { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned" });
        }
        return send(res, 200, rows[0]);
      }
      return send(res, 200, rows, { "content-range": `0-${Math.max(rows.length - 1, 0)}/${rows.length}` });
    }

    return send(res, 404, { message: "not mocked" });
  });
}
