-- 20260903_secdef_grants_lockdown.sql
-- Re-assert EXECUTE grants on every SECURITY DEFINER function in schema public.
--
-- Audit of the deployed database (see ops/SECURITY.md, "SECURITY DEFINER
-- inventory") found the 27 SECURITY DEFINER functions already have the
-- intended ACLs and search_path = public. This migration is therefore a
-- no-op against the current live state; it exists so a fresh database built
-- from the migration chain converges to the same grants, and so drift fails
-- loudly (the final DO block raises if any SECURITY DEFINER function is
-- executable by PUBLIC or anon).
--
-- Plain REVOKE/GRANT (no exception swallowing): a missing function aborts the
-- migration instead of being silently skipped.

-- 1. Client-callable RPCs: authenticated + service_role only. Each of these
--    checks auth_user_role() / auth.uid() internally.
revoke execute on function public.auth_user_role()                                   from public, anon;
revoke execute on function public.owner_dashboard_stats()                            from public, anon;
revoke execute on function public.reject_teacher_request(uuid)                       from public, anon;
revoke execute on function public.set_user_role(uuid, text)                          from public, anon;
revoke execute on function public.rpc_ack_message(uuid)                              from public, anon;
revoke execute on function public.rpc_cancel_broadcast(uuid)                         from public, anon;
revoke execute on function public.rpc_delete_my_account()                            from public, anon;
revoke execute on function public.rpc_end_session(uuid)                              from public, anon;
revoke execute on function public.rpc_export_my_data()                               from public, anon;
revoke execute on function public.rpc_log_audit(text, text, text, jsonb)             from public, anon;
revoke execute on function public.rpc_log_session(uuid, integer)                     from public, anon;
revoke execute on function public.rpc_mark_thread_read(uuid)                         from public, anon;
revoke execute on function public.rpc_member_reply(text)                             from public, anon;
revoke execute on function public.rpc_owner_broadcast(text, text, boolean)           from public, anon;
revoke execute on function public.rpc_owner_dm(uuid, text)                           from public, anon;
revoke execute on function public.rpc_owner_reply(uuid, text)                        from public, anon;
revoke execute on function public.rpc_schedule_broadcast(text, text, boolean, timestamptz, text) from public, anon;
revoke execute on function public.rpc_send_reminder(text, uuid, text)                from public, anon;
revoke execute on function public.rpc_start_session(uuid)                            from public, anon;
revoke execute on function public.rpc_teacher_digests(date)                          from public, anon;
revoke execute on function public.rpc_teacher_names(uuid[])                          from public, anon;

grant execute on function public.auth_user_role()                                    to authenticated, service_role;
grant execute on function public.owner_dashboard_stats()                             to authenticated, service_role;
grant execute on function public.reject_teacher_request(uuid)                        to authenticated, service_role;
grant execute on function public.set_user_role(uuid, text)                           to authenticated, service_role;
grant execute on function public.rpc_ack_message(uuid)                               to authenticated, service_role;
grant execute on function public.rpc_cancel_broadcast(uuid)                          to authenticated, service_role;
grant execute on function public.rpc_delete_my_account()                             to authenticated, service_role;
grant execute on function public.rpc_end_session(uuid)                               to authenticated, service_role;
grant execute on function public.rpc_export_my_data()                                to authenticated, service_role;
grant execute on function public.rpc_log_audit(text, text, text, jsonb)              to authenticated, service_role;
grant execute on function public.rpc_log_session(uuid, integer)                      to authenticated, service_role;
grant execute on function public.rpc_mark_thread_read(uuid)                          to authenticated, service_role;
grant execute on function public.rpc_member_reply(text)                              to authenticated, service_role;
grant execute on function public.rpc_owner_broadcast(text, text, boolean)            to authenticated, service_role;
grant execute on function public.rpc_owner_dm(uuid, text)                            to authenticated, service_role;
grant execute on function public.rpc_owner_reply(uuid, text)                         to authenticated, service_role;
grant execute on function public.rpc_schedule_broadcast(text, text, boolean, timestamptz, text) to authenticated, service_role;
grant execute on function public.rpc_send_reminder(text, uuid, text)                 to authenticated, service_role;
grant execute on function public.rpc_start_session(uuid)                             to authenticated, service_role;
grant execute on function public.rpc_teacher_digests(date)                           to authenticated, service_role;
grant execute on function public.rpc_teacher_names(uuid[])                           to authenticated, service_role;

-- 2. Internal / cron / trigger functions: nobody on the client side.
--    (pg_cron runs as postgres; handle_new_user fires as a trigger on
--    auth.users; neither needs a client-role EXECUTE grant.)
revoke execute on function public._welc_fanout_broadcast(uuid) from public, anon, authenticated;
revoke execute on function public.dispatch_due_broadcasts()    from public, anon, authenticated;
revoke execute on function public.dispatch_due_reminders()     from public, anon, authenticated;
revoke execute on function public.notify_monthly_digests()     from public, anon, authenticated;
revoke execute on function public.send_session_reminders()     from public, anon, authenticated;
revoke execute on function public.handle_new_user()            from public, anon, authenticated;

grant execute on function public._welc_fanout_broadcast(uuid) to service_role;
grant execute on function public.dispatch_due_broadcasts()    to service_role;
grant execute on function public.dispatch_due_reminders()     to service_role;
grant execute on function public.notify_monthly_digests()     to service_role;
grant execute on function public.send_session_reminders()     to service_role;
grant execute on function public.handle_new_user()            to service_role;

-- 3. Guard: fail the migration if any SECURITY DEFINER function in public is
--    still callable by PUBLIC/anon or lacks a pinned search_path.
do $$
declare bad text;
begin
  select string_agg(p.oid::regprocedure::text, ', ') into bad
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prosecdef
    and (has_function_privilege('anon', p.oid, 'execute')
         or exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                    where a.grantee = 0 and a.privilege_type = 'EXECUTE')
         or p.proconfig is null
         or not exists (select 1 from unnest(p.proconfig) c where c like 'search_path=%'));
  if bad is not null then
    raise exception 'SECURITY DEFINER lockdown incomplete: %', bad;
  end if;
end $$;
