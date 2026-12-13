-- Restrict raw signal-engine table access after the public projection is in use.
-- All browser-facing signal reads in the application use public.public_signal_feed.
-- The Edge Function continues to write/read kpk_signals with service_role.
--
-- The public_signal_feed view is owned by postgres and is intentionally a
-- security-definer view (security_invoker is not enabled). It exposes an
-- explicit allowlist and remains SELECT-accessible to anon/authenticated.
-- Do not grant browser roles direct access to the underlying table.

revoke all on table public.kpk_signals from anon, authenticated;

drop policy if exists "Public can read signals" on public.kpk_signals;
