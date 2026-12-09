# Owner e2e suite

```bash
npm run e2e
```

Builds the app into `.next-e2e/` with `NEXT_PUBLIC_SUPABASE_URL` pointing at
`e2e/mock-supabase.mjs`, starts it, and drives Chromium through the owner's
daily jobs. **No real database is ever contacted.** It runs a production
build because the nonce'd CSP (see CLAUDE.md) forbids the `eval` that
`next dev` needs, so this suite also catches a CSP regression that would stop
pages from responding to clicks.

## Click budget (from the Today page, `/owner`)

Counted as clicks until the job's form or answer is on screen. Typing,
choosing inside the form and the final Send/Approve/Create don't count. On a
phone, add 1 to every "before" sidebar route for opening the menu.

| # | Job | Before | After | Test |
|---|-----|-------:|------:|------|
| 1 | Take attendance for a class today | 2 if the owner teaches it (Teaching → the session); **no path** for another teacher's class (owner attendance page was read-only) | **1** for any class | `1.` |
| 2 | Message one person | 2 (Messages → New message) | **1** | `2.` |
| 3 | Send an announcement | 1 (Messages) | **1** | `3.` |
| 4 | Approve a pending teacher | 1 (People) | **0** (Approve is on Today) | `4.` |
| 5 | Create a class | 2 (Classes → New class) | **1** | `5.` |
| 6 | See this month's payroll hours | 1 (Reports) | **0** | `6.` |
| 7 | Find a student and see their record | 1 (People, then scan the table) | **0** (type in Find a student) | `7.` |
| 8 | Set a reminder | 1 (Reminders) | **1** | `8.` |
| | **Total (jobs 2–8)** | **9** | **4** | |

The "before" counts come from reading the code at commit `9a144d8`.

## What's also checked

- The Today action area fits above the fold at 1366×768.
- The sidebar has 6 entries, and every former sidebar page is reachable
  through a group's tabs. `src/lib/nav.test.ts` also checks this against the
  filesystem, so a new owner page that isn't linked fails `npm test`.
- `/owner/students` and `/owner/teachers` (unreachable before) open from People.
- The phone menu at 390px shows the 6 groups.
- Korean renders with no English Today strings leaking through.
