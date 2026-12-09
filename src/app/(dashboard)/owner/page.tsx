import Link from "next/link";
import {
  PlaneTakeoff,
  Clock,
  TrendingUp,
  AlertTriangle,
  ChevronRight,
  ScrollText,
  ClipboardCheck,
  MessagesSquare,
  UserCheck,
  CalendarDays,
  Wallet,
  Search,
  CheckCircle2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getDictionary, getLocale } from "@/lib/i18n";
import type { Dictionary } from "@/lib/i18n";
import {
  formatDate,
  formatDateTime,
  formatTime,
  seoulDayRange,
} from "@/lib/datetime";
import { isMessagingConfigured } from "@/lib/crypto/messages";
import { isAtRisk } from "@/lib/analytics";
import {
  sessionsToday,
  unmarkedEarlier,
  needsMarking,
  markedCount,
  hoursForMonth,
  seoulMonthKey,
  UNMARKED_LOOKBACK_DAYS,
} from "@/lib/today";
import { StatsCard } from "@/components/dashboard/StatsCard";
import { AttendanceTrend } from "@/components/dashboard/AttendanceTrend";
import { QuickActions } from "@/components/today/QuickActions";
import { StudentFinder, type FinderStudent } from "@/components/today/StudentFinder";
import { UserRoleActions } from "@/components/people/UserRoleActions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type {
  OwnerDashboardStats,
  DailyAttendanceRow,
  StudentAttendanceRow,
  SessionAttendanceRow,
  SessionStatus,
  TeacherHoursRow,
  Class,
  ClassSession,
} from "@/types/database";
import type { Role } from "@/lib/constants";

interface PersonRow {
  id: string;
  full_name: string;
  email: string | null;
  role: Role;
  status: string | null;
}

interface AuditRow {
  id: string;
  actor_id: string | null;
  actor_role: string | null;
  action: string;
  created_at: string;
}

interface UpcomingSessionRow extends Pick<ClassSession, "id" | "scheduled_at"> {
  classes: Pick<Class, "name"> | null;
}

const statusVariant: Record<
  SessionStatus,
  "default" | "secondary" | "success" | "warning" | "outline"
> = {
  scheduled: "outline",
  in_progress: "warning",
  completed: "success",
  cancelled: "secondary",
};

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The owner's home: what needs doing today, each item one click from done.
 * Above the fold (1366×768): the things to act on. Below: the academy-wide
 * numbers, trend and activity feed that used to lead the page.
 */
export default async function OwnerTodayPage() {
  const supabase = await createClient();
  const dict = await getDictionary();
  const locale = await getLocale();
  const t = dict.today;
  const now = new Date();
  const messagingConfigured = isMessagingConfigured();

  const { startIso, endIso } = seoulDayRange(now);
  const lookbackIso = new Date(
    Date.parse(startIso) - UNMARKED_LOOKBACK_DAYS * DAY_MS
  ).toISOString();
  const in30d = new Date(now.getTime() + 30 * DAY_MS).toISOString();

  const [
    { data: stats },
    { data: sessionRows },
    { data: people },
    { data: studentStats },
    { data: hourRows },
    { data: threads },
    { data: upcoming },
    { data: trend },
    { data: recent },
  ] = await Promise.all([
    supabase.rpc("owner_dashboard_stats"),
    supabase
      .from("v_session_attendance")
      .select("*")
      .gte("scheduled_at", lookbackIso)
      .lt("scheduled_at", endIso)
      .order("scheduled_at"),
    supabase
      .from("profiles")
      .select("id, full_name, email, role, status")
      .order("full_name"),
    supabase.from("v_student_attendance").select("*"),
    supabase
      .from("v_teacher_hours_monthly")
      .select("teacher_id, teacher_name, month, hours, sessions"),
    messagingConfigured
      ? supabase.from("message_threads").select("owner_unread")
      : Promise.resolve({ data: [] as { owner_unread: number }[] }),
    supabase
      .from("class_sessions")
      .select("id, scheduled_at, classes!inner(name)")
      .gte("scheduled_at", now.toISOString())
      .lte("scheduled_at", in30d)
      .order("scheduled_at")
      .limit(60),
    supabase.from("v_daily_attendance").select("*"),
    supabase
      .from("audit_log")
      .select("id, actor_id, actor_role, action, created_at")
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  const s = (stats as OwnerDashboardStats | null) ?? {
    active_classes: 0,
    total_hours: 0,
    attendance_rate: 0,
    at_risk_count: 0,
  };

  // ── Derived data ─────────────────────────────────────────────────────────
  const sessions = (sessionRows as SessionAttendanceRow[] | null) ?? [];
  const today = sessionsToday(sessions, now);
  const earlier = unmarkedEarlier(sessions, now);
  const toMarkCount =
    earlier.length + today.filter((r) => needsMarking(r, now)).length;

  const all = (people as PersonRow[] | null) ?? [];
  const nameById = new Map(all.map((p) => [p.id, p.full_name]));
  const pending = all.filter((p) => p.status === "pending");
  const teachers = all
    .filter((p) => p.role === "teacher" || p.role === "owner")
    .map((p) => ({ id: p.id, full_name: p.full_name }));
  const members = all
    .filter((p) => p.role === "teacher" || p.role === "student")
    .map((p) => ({
      id: p.id,
      name: p.full_name,
      role: (p.role === "teacher" ? "teacher" : "student") as
        | "teacher"
        | "student",
    }));

  const statsByStudent = new Map(
    ((studentStats as StudentAttendanceRow[] | null) ?? []).map((r) => [
      r.student_id,
      r,
    ])
  );
  const finderStudents: FinderStudent[] = all
    .filter((p) => p.role === "student")
    .map((p) => {
      const st = statsByStudent.get(p.id);
      return {
        id: p.id,
        name: p.full_name,
        email: p.email,
        attended: Number(st?.attended ?? 0),
        missed: Number(st?.missed ?? 0),
        rate: st?.attendance_rate != null ? Number(st.attendance_rate) : null,
        atRisk: isAtRisk(Number(st?.missed ?? 0)),
      };
    });
  const atRisk = ((studentStats as StudentAttendanceRow[] | null) ?? [])
    .filter((r) => isAtRisk(Number(r.missed)))
    .sort((a, b) => Number(b.missed) - Number(a.missed));

  const unread = ((threads as { owner_unread: number }[] | null) ?? []).reduce(
    (sum, th) => sum + (Number(th.owner_unread) || 0),
    0
  );

  const payroll = hoursForMonth(
    (hourRows as TeacherHoursRow[] | null) ?? [],
    seoulMonthKey(now)
  );
  const payrollTotal = payroll.reduce((sum, p) => sum + p.hours, 0);

  const reminderSessions = ((upcoming as UpcomingSessionRow[] | null) ?? []).map(
    (row) => ({
      id: row.id,
      label: `${row.classes?.name ?? "—"} · ${formatDateTime(row.scheduled_at)}`,
    })
  );

  const recentRows = (recent as AuditRow[] | null) ?? [];
  const actionLabel = (action: string): string =>
    (dict.audit.actions as Record<string, string>)[action] ?? action;

  const dateLabel = now.toLocaleDateString(
    locale === "ko" ? "ko-KR" : "en-US",
    {
      timeZone: "Asia/Seoul",
      month: "long",
      day: "numeric",
      weekday: "long",
    }
  );

  const attention = [
    {
      key: "to-mark",
      label: t.toMark,
      count: toMarkCount,
      href: "#to-mark",
      icon: ClipboardCheck,
    },
    {
      key: "unread",
      label: t.unread,
      count: unread,
      href: "/owner/messages",
      icon: MessagesSquare,
    },
    {
      key: "pending",
      label: t.pending,
      count: pending.length,
      href: pending.length > 0 ? "#pending" : "/owner/people",
      icon: UserCheck,
    },
    {
      key: "at-risk",
      label: t.atRisk,
      count: atRisk.length,
      href: "/owner/students",
      icon: AlertTriangle,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Title + one-click actions */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{dateLabel}</p>
          <h1 className="text-2xl font-bold">{t.title}</h1>
        </div>
        <QuickActions
          dict={dict}
          teachers={teachers}
          members={members}
          sessions={reminderSessions}
          messagingConfigured={messagingConfigured}
        />
      </div>

      {/* What needs attention */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="attention">
        {attention.map((a) => {
          const Icon = a.icon;
          const hot = a.count > 0;
          return (
            <Link
              key={a.key}
              href={a.href}
              className={cn(
                "group flex items-center gap-3 rounded-xl border bg-card p-3 transition-colors hover:bg-muted/50",
                hot && "border-[#F7C905] bg-[#F7C905]/10"
              )}
            >
              <div
                className={cn(
                  "rounded-lg p-2",
                  hot
                    ? "bg-[#0f1e4a] text-[#F7C905]"
                    : "bg-muted text-muted-foreground"
                )}
              >
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xl font-bold leading-tight">{a.count}</p>
                <p className="break-keep text-xs leading-tight text-muted-foreground">
                  {a.label}
                </p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Classes: today + earlier ones still to mark */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarDays className="h-4 w-4 text-[#0f1e4a]" />
              {t.classesToday}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {today.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t.noClassesToday}</p>
            ) : (
              <ul className="divide-y" data-testid="today-classes">
                {today.map((r) => (
                  <SessionLine key={r.session_id} r={r} now={now} dict={dict} />
                ))}
              </ul>
            )}

            {earlier.length > 0 && (
              <div id="to-mark" className="scroll-mt-6 rounded-lg border border-[#F7C905] bg-[#F7C905]/5 p-3">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {t.earlierToMark}
                </p>
                <ul className="divide-y" data-testid="earlier-to-mark">
                  {earlier.map((r) => (
                    <SessionLine
                      key={r.session_id}
                      r={r}
                      now={now}
                      dict={dict}
                      showDate
                    />
                  ))}
                </ul>
              </div>
            )}
            {earlier.length === 0 && toMarkCount === 0 && (
              <p
                id="to-mark"
                className="flex items-center gap-2 text-sm text-green-700"
              >
                <CheckCircle2 className="h-4 w-4" />
                {t.allClear}
              </p>
            )}
          </CardContent>
        </Card>

        {/* Compact cards (p-4) so the column stays above the fold at 768px. */}
        <div className="space-y-4">
          {pending.length > 0 && (
            <Card id="pending" className="scroll-mt-6 border-[#F7C905]">
              <CardHeader className="p-4 pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <UserCheck className="h-4 w-4 text-[#0f1e4a]" />
                  {t.pending}
                  <Badge variant="warning">{pending.length}</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-0">
                <ul className="divide-y" data-testid="pending-teachers">
                  {pending.map((p) => (
                    <li
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{p.full_name}</p>
                        <p className="truncate text-xs text-muted-foreground">{p.email}</p>
                      </div>
                      <UserRoleActions userId={p.id} role={p.role} pending dict={dict} />
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="p-4 pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Search className="h-4 w-4 text-[#0f1e4a]" />
                {t.findStudent}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <StudentFinder students={finderStudents} dict={dict} />
            </CardContent>
          </Card>

          <Card data-testid="payroll">
            <CardHeader className="flex-row items-center justify-between space-y-0 p-4 pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Wallet className="h-4 w-4 text-[#0f1e4a]" />
                {t.payroll}
              </CardTitle>
              <span className="text-lg font-bold">{payrollTotal.toFixed(1)}h</span>
            </CardHeader>
            <CardContent className="space-y-1.5 p-4 pt-0">
              {payroll.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t.payrollEmpty}</p>
              ) : (
                payroll.slice(0, 3).map((p) => (
                  <div key={p.teacherId} className="flex items-center justify-between text-sm">
                    <span className="truncate">{p.teacherName}</span>
                    <span className="shrink-0 font-medium tabular-nums">
                      {p.hours.toFixed(1)}h
                    </span>
                  </div>
                ))
              )}
              <Link
                href="/owner/reports"
                className="flex items-center gap-1 pt-1 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                {t.fullReport}
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* ── Below the fold: academy-wide picture ───────────────────────── */}
      <div className="space-y-6 pt-4">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          {t.glance}
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatsCard
            title={dict.owner.activeClasses}
            value={s.active_classes}
            icon={PlaneTakeoff}
            color="navy"
            stagger={1}
          />
          <StatsCard
            title={dict.owner.teacherHours}
            value={s.total_hours}
            icon={Clock}
            color="yellow"
            stagger={2}
          />
          <StatsCard
            title={dict.owner.attendanceRate}
            value={`${s.attendance_rate}%`}
            icon={TrendingUp}
            color="green"
            stagger={3}
          />
          <StatsCard
            title={dict.owner.atRisk}
            value={s.at_risk_count}
            icon={AlertTriangle}
            color="red"
            stagger={4}
          />
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">{dict.owner.attendanceTrend}</CardTitle>
            </CardHeader>
            <CardContent>
              <AttendanceTrend data={(trend as DailyAttendanceRow[] | null) ?? []} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{dict.owner.atRiskStudents}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {atRisk.length === 0 ? (
                <p className="text-sm text-muted-foreground">{dict.common.none}</p>
              ) : (
                atRisk.map((st) => (
                  <div
                    key={st.student_id}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="truncate text-sm font-medium">{st.full_name}</span>
                    <Badge variant="warning">
                      {st.missed} {dict.owner.missed}
                    </Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2 text-base">
              <ScrollText className="h-4 w-4 text-[#0f1e4a]" />
              {t.recentActivity}
            </CardTitle>
            <Link
              href="/owner/audit"
              className="flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              {dict.common.viewAll}
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentRows.length === 0 ? (
              <p className="text-sm text-muted-foreground">{dict.audit.empty}</p>
            ) : (
              recentRows.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-3 border-b pb-2 last:border-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {r.actor_id
                        ? nameById.get(r.actor_id) ?? "—"
                        : dict.audit.system}
                      {r.actor_role && (
                        <span className="ml-2 text-xs font-normal text-muted-foreground">
                          {r.actor_role}
                        </span>
                      )}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {actionLabel(r.action)}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {formatDateTime(r.created_at)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function SessionLine({
  r,
  now,
  dict,
  showDate = false,
}: {
  r: SessionAttendanceRow;
  now: Date;
  dict: Dictionary;
  showDate?: boolean;
}) {
  const t = dict.today;
  const due = needsMarking(r, now);
  const markable = r.status !== "cancelled" && r.committed > 0;
  return (
    // On phones the button wraps onto its own full-width row so the class
    // name never truncates; from sm up everything sits on one line.
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
      <span className="w-16 shrink-0 text-sm font-semibold tabular-nums sm:w-20">
        {showDate ? formatDate(r.scheduled_at) : formatTime(r.scheduled_at)}
      </span>
      <div className="min-w-[10rem] flex-1">
        <p className="text-sm font-medium">
          {r.class_name}
          <Badge variant={statusVariant[r.status]} className="ml-2 align-middle">
            {t.status[r.status]}
          </Badge>
        </p>
        <p className="truncate text-xs text-muted-foreground">
          {r.teacher_name ?? "—"} ·{" "}
          {r.committed > 0
            ? t.marked
                .replace("{m}", String(markedCount(r)))
                .replace("{n}", String(r.committed))
            : t.noStudents}
        </p>
      </div>
      <Button
        asChild
        size="sm"
        variant={due ? "default" : "outline"}
        className={cn(
          "shrink-0 max-sm:w-full",
          due && "bg-[#0f1e4a] hover:bg-[#0f1e4a]/90"
        )}
      >
        <Link href={`/teacher/attendance/${r.session_id}`}>
          {markable ? t.takeAttendance : t.open}
        </Link>
      </Button>
    </li>
  );
}
