# WELC Academy — Security Audit & Hardening

Audit date: 2026-06-08. Scope: server actions, middleware, RLS, storage, role model.

## Model

Three roles — `owner`, `teacher`, `student` — enforced at **two layers**:

1. **Database (authoritative):** Row-Level Security on every table; privileged
   operations routed through `SECURITY DEFINER` RPCs that check
   `auth_user_role()`; column-level grants so a user can only update their own
   `full_name` / `phone` (never `role` / `status`).
2. **Application (defense-in-depth):** route guards + server-action guards added
   in this pass so wrong-role users can't even render or invoke privileged code.

## Findings & resolutions

| # | Finding | Severity | Resolution |
|---|---------|----------|------------|
| 1 | Middleware only checked auth, not role — any logged-in user could navigate to `/owner/*` | Medium | Added per-segment server guards (`requireRole`) in `owner/`, `teacher/`, `student/` layouts that redirect wrong-role users. Data was already blocked by RLS. |
| 2 | `deleteMaterial` had no identity check (pure IDOR reliance on RLS) | Low | Now verifies auth + class ownership before delete. |
| 3 | `addLinkMaterial` / `addFileMaterial` didn't verify the caller teaches the target class | Low | Added `canManageClass` ownership check. |
| 4 | `setUserRole` / `rejectTeacher` / `createClass` didn't pre-check owner role | Low | Added `requireRoleAction(["owner"])` (RPC/RLS still re-check). |
| 5 | `uncommitFromSession` updated by id without owner filter | Low | Now scoped `.eq("student_id", user.id)`. |
| 6 | `markAttendance` had no identity/role check | Low | Added `requireRoleAction(["owner","teacher"])` + mark validation. |
| 7 | File uploads had no size/type limit | Low | Client-side 25 MB cap + allowlist of non-executable extensions. |
| 8 | Role / mark / new-role values not validated server-side | Low | Added enum validation in the relevant actions. |

## Verified secure (no change needed)

- `handle_new_user()` always assigns `role = 'student'`; `requested_role` from
  signup metadata can never escalate privilege.
- All `SECURITY DEFINER` functions check the caller's role or have EXECUTE
  revoked (`send_session_reminders`).
- All analytics views use `security_invoker` → underlying RLS applies.
- Commitment / uncommit timing enforced by DB triggers, not just the client.
- `safeUrl()` blocks `javascript:` and other non-http(s) hrefs.

## Known dependency vulnerabilities (tracked, not yet resolved)

`npm audit` (2026-09-01): `next@14.2.35` carries multiple high-severity
advisories (SSRF via rewrites, unauthenticated Server Function endpoint
disclosure, cache-poisoning and DoS variants — see `npm audit` for the full
GHSA list). The only fix is a major upgrade to `next@16.3.4` (14 → 16, no 15
in between), which is a breaking change for an App Router + middleware-heavy
app like this one — not something to apply blind given how much this app's
behavior has depended on exact framework behavior (see the CSP/hydration
incident: a single header change made the entire site non-interactive).
CI now runs `npm audit --audit-level=high` on every push as `continue-on-error`
so this stays visible without blocking merges until the upgrade is
deliberately planned, tested end-to-end (especially middleware, Server
Actions, and the nonce-based CSP), and shipped as its own change.

## Accepted residual risk

- **`class-materials` is a public-read bucket.** Anyone with a file's full URL
  can read it. Paths are randomized (`<classId>/<uuid>-<name>`), so they are not
  enumerable, and the content is non-sensitive course material. If stricter
  control is ever needed, switch the student/teacher pages from public URLs to
  short-lived signed URLs (`createSignedUrl`) and set the bucket `public = false`.

## SECURITY DEFINER inventory (deployed DB, audited 2026-12-10)

Source: `pg_get_functiondef` / `pg_proc.proacl` on the live project. 27
SECURITY DEFINER functions in `public`. All 27 pin `search_path = public`.
`anon` and `PUBLIC` hold EXECUTE on none of them (before and after
`20260903_secdef_grants_lockdown.sql`, which re-asserts this and fails loudly on
drift). "Grants" are listed as before -> after; auth = `authenticated`,
svc = `service_role`.

Client-callable RPCs (authenticated + svc; anon never needs these, every caller is post-login):

| Function | Auth check (inside function) | search_path | Grants | Verdict |
|---|---|---|---|---|
| auth_user_role() | Helper: reads own role via `auth.uid()`; returns null for anon. Used by RLS + RPCs | public | auth,svc -> same | OK (auth EXECUTE required for RLS evaluation) |
| owner_dashboard_stats() | `auth_user_role() <> 'owner'` raises | public | auth,svc -> same | OK |
| reject_teacher_request(uuid) | owner only | public | auth,svc -> same | OK (note A) |
| set_user_role(uuid,text) | owner only; role enum validated | public | auth,svc -> same | OK (note A) |
| rpc_ack_message(uuid) | message must be in caller's own thread (`t.member_id = auth.uid()`) | public | auth,svc -> same | OK |
| rpc_cancel_broadcast(uuid) | owner only | public | auth,svc -> same | OK |
| rpc_delete_my_account() | `auth.uid()` not null; owner refused; deletes only own row | public | auth,svc -> same | OK |
| rpc_end_session(uuid) | `classes.teacher_id = auth.uid()` (column is NOT NULL, so the NULL-bypass case cannot occur) | public | auth,svc -> same | OK |
| rpc_start_session(uuid) | same as rpc_end_session | public | auth,svc -> same | OK |
| rpc_export_my_data() | `auth.uid()` not null; only own rows | public | auth,svc -> same | OK |
| rpc_log_audit(text,text,text,jsonb) | `auth.uid()` not null; actor/role taken from session | public | auth,svc -> same | OK functionally; see note B |
| rpc_log_session(uuid,int) | teacher owns session; minutes 1..600 | public | auth,svc -> same | OK |
| rpc_mark_thread_read(uuid) | owner branch via `auth_user_role()`; else restricted to `member_id = auth.uid()` | public | auth,svc -> same | OK |
| rpc_member_reply(text) | role in (teacher,student); writes only to caller's own thread; cannot create a thread | public | auth,svc -> same | OK (upholds no member-to-member messaging) |
| rpc_owner_broadcast(text,text,bool) | owner only | public | auth,svc -> same | OK |
| rpc_owner_dm(uuid,text) | owner only | public | auth,svc -> same | OK |
| rpc_owner_reply(uuid,text) | owner only | public | auth,svc -> same | OK |
| rpc_schedule_broadcast(...) | owner only | public | auth,svc -> same | OK |
| rpc_send_reminder(text,uuid,text) | role in (owner,teacher); teacher scoped to own classes; `all_students` owner only. Returns student phone only to those roles | public | auth,svc -> same | OK |
| rpc_teacher_digests(date) | role in (owner,teacher); teacher sees own row only | public | auth,svc -> same | OK |
| rpc_teacher_names(uuid[]) | Any authenticated user, by design; returns id + full_name only (no email/phone) | public | auth,svc -> same | OK (intended) |

Internal functions (no client role needs EXECUTE):

| Function | Kind / auth | search_path | Grants | Verdict |
|---|---|---|---|---|
| handle_new_user() | Trigger on `auth.users`; hard-codes `role='student'` | public | svc only -> same | OK |
| _welc_fanout_broadcast(uuid) | Internal helper, no check by design; reachable only from owner-checked RPC / cron | public | svc only -> same | OK (must stay un-granted to clients) |
| dispatch_due_broadcasts() | cron job | public | svc only -> same | OK |
| dispatch_due_reminders() | cron job | public | svc only -> same | OK |
| notify_monthly_digests() | cron job | public | svc only -> same | OK |
| send_session_reminders() | cron job | public | svc only -> same | OK |

Notes
- A. `reject_teacher_request` / `set_user_role` accept any `target_user_id`
  (including another owner or the caller) and can demote the last owner. Owner-only
  callers, so not an escalation; consider a last-owner guard.
- B. `rpc_log_audit` lets any authenticated user write arbitrary `action` /
  `target_type` strings into `audit_log` with their own real actor id and role.
  Cannot impersonate others, but a student can add noise such as
  `broadcast.send` entries. Integrity-only; consider an allowlist of actions.
- C. **Resolved 2026-12-10.** `rpc_check_and_bump_ai_usage` and table
  `ai_usage_daily` (from `20260614_security_hardening.sql`) were missing from
  the live DB, so `/api/ai/chat` answered 429 for every user. The migration was
  applied on 2026-12-10 and verified as a signed-in student inside a
  rolled-back transaction: calls under the limit succeed, the call over it is
  refused, direct writes to the table are denied, anon cannot execute the RPC,
  and the SECURITY DEFINER guard query reports no violations.
- Not SECURITY DEFINER, out of scope: `enforce_commitment_window()` (trigger)
  still carries the default PUBLIC/anon EXECUTE; harmless but could be revoked.

## Rate limiting, leaked passwords, error tracking (reviewed 2026-12-10)

- **Rate limiting stays in-memory (`src/lib/rate-limit.ts`).** Per-instance
  counts on Vercel are acceptable here: login/signup sit in front of Supabase
  Auth's own server-side limits, and a shared pre-auth limiter would need an
  anon-writable table/RPC (a new abuse surface) and raises the lockout risk
  CLAUDE.md warns about. The AI chat's durable cap is the DB-side
  `rpc_check_and_bump_ai_usage` (50 messages/user/day, Asia/Seoul day),
  applied 2026-12-10 — see note C above.
- **Leaked-password (HIBP) checking** runs in-app in `signUp`. Signup is the
  only in-app path that sets a password (there is no change/reset flow). Any
  future password change or reset must call `isPasswordPwned` too.
- **Error tracking:** whether `NEXT_PUBLIC_ERROR_INGEST_URL` is set in Vercel
  Production is unverified (the Vercel API returned 403 for env listing). If
  unset, errors only reach Vercel's short-lived runtime logs. Sentry's free tier
  is the suggested option; the owner decides.
