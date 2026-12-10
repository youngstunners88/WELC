Continue hardening WELC (youngstunners88/WELC). Production branch: `claude/magical-bell-6SZ0m`, which is at `be90422` (PR #1 merged, live and healthy on Vercel). Start a new branch from it, open a draft PR into it, and never push to it directly.

Read CLAUDE.md first. It's binding. In particular: the DB is the authority, members must never be able to message each other, and the CSP stays nonce-based. Verify findings against the *deployed* definitions (`pg_get_functiondef`) before acting. Supabase project ref: `lvrmrwfuoqxthbnkoemt`. Vercel project `prj_P8gM676m9nzBn4dnTwztu4l3L916`, team `team_anmXBorYDzhpDK2q53XysQfZ`. Never print env var values.

## Already verified (don't redo)
- Every `public` table has RLS enabled and at least one policy (queried `pg_class`/`pg_policies`).
- No secrets anywhere in git history: no sk_live_, whsec_, ghp_, AKIA, private keys, Firecrawl `fc-` keys, or service_role JWTs. `.env*` is gitignored and was never committed.
- Client-exposed vars are only `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_APP_URL` and `NEXT_PUBLIC_ERROR_INGEST_URL`, all public by design.
- No `eval`/`new Function`. The only `dangerouslySetInnerHTML` is the 2FA QR SVG in `src/components/settings/TwoFactorCard.tsx`.
- Terms, privacy, data export, account deletion, audit log, a backup workflow, and the observability shim (`src/lib/observability.ts`) all exist.
- Leaked-password (HIBP) checking is done in-app, as Supabase's built-in setting needs a paid plan. Confirm it is wired into signup *and* password change.

## Work, in priority order
1. **Critical: Next.js 14.2.35 is end-of-life and `npm audit --omit=dev` reports a critical issue.** Advisories include unauthenticated RCE in the Image Optimization API (SVG/AVIF), SSRF and DoS in Server Actions, and XSS with CSP nonces. No 14.x release fixes them.
   - a. Quick mitigation, as its own small commit: nothing in `src` uses `next/image`, so set `images: { unoptimized: true }` in `next.config.mjs` and drop `remotePatterns`. That turns off `/_next/image`.
   - b. Upgrade to the latest Next 15.5.x patch (above 15.5.28) with React 19, using the `upgrade-engineer` agent. Watch for: async `cookies()`/`headers()`, `@supabase/ssr` compatibility, the nonce CSP in `src/middleware.ts` (hydration must still work: everything must stay clickable), and server-action changes. `npm test`, `npm run lint`, `npm run type-check`, `npx next build` and `npm run e2e -- --trace off` must all pass, and the e2e suite must cover a click-through.
   - c. Then fix the remaining audit items: `zod` (high), plus `postcss` and `source-map-js`.
2. **Supabase advisor: 21 SECURITY DEFINER functions are callable by `authenticated`.** That's intended, since this is the RPC pattern. Still, for each one, confirm from `pg_get_functiondef` that it checks `auth_user_role()` or `auth.uid()` before doing anything and sets `search_path`. Revoke `EXECUTE` from `anon` and `public` wherever `anon` doesn't need it. Ship a migration and record the per-function result in `ops/SECURITY.md`. Use the `db-security-reviewer` agent.
3. **Supply chain:** add `.github/dependabot.yml` (npm and github-actions, weekly). Add `npm audit --omit=dev --audit-level=high` as a CI step, and make it fail once step 1 is done.
4. **Rate limiting:** `src/lib/rate-limit.ts` keeps its counts in memory, so on Vercel each serverless instance counts separately. Judge whether login, signup and AI chat need a shared store (for example a Supabase table with an RPC), and remember CLAUDE.md's warning about over-aggressive limits locking users out.
5. **Error tracking:** check (names only) whether `NEXT_PUBLIC_ERROR_INGEST_URL` is set in Vercel Production. If it isn't, errors only reach Vercel's short-lived logs. Recommend a free option to the user (Sentry free tier) rather than deciding for them.
6. **Small:** render the 2FA QR as an `<img>` data URI instead of injecting raw SVG HTML.

## Not applicable from the borrowed checklist
Android/device control-plane items, DeFi/smart contracts, NoSQL injection, shell/path-traversal. WELC has none of these surfaces.

## Close-out
Report each item as done, blocked (and why), or skipped (and why). Give the PR link. Don't merge without the user asking.
