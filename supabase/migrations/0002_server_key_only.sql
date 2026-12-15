-- Switch to Supabase's own server-side secret key.
-- The app's server now uses the project's secret key (service_role), which bypasses
-- row level security. The browser-facing roles (anon, authenticated) get no access
-- at all: RLS stays on with no policies, and their table privileges are revoked.

do $$
declare t text;
begin
  foreach t in array array['settings','seating_tables','guests','expenses','tasks','events'] loop
    execute format('drop policy if exists %I on public.%I', t || '_server_only', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

drop function if exists private.request_allowed();
drop table if exists private.app_keys;
drop schema if exists private;
