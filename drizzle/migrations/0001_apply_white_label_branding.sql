-- White-label branding configuration.
-- Apply only to a buyer-owned Supabase project after reviewing the setup guide.
-- Admin writes require a server-managed app_metadata.role = 'admin' claim.
create table if not exists public.app_branding (
  singleton boolean primary key default true check (singleton),
  brand_name text not null default '',
  tagline text not null default '',
  logo_url text not null default '',
  primary_color text not null default '#172033',
  accent_color text not null default '#64748b',
  footer_text text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.app_branding enable row level security;
grant select on public.app_branding to anon, authenticated;
grant insert, update, delete on public.app_branding to authenticated;

drop policy if exists "Public can read branding" on public.app_branding;
create policy "Public can read branding"
  on public.app_branding for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins can insert branding" on public.app_branding;
create policy "Admins can insert branding"
  on public.app_branding for insert
  to authenticated
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins can update branding" on public.app_branding;
create policy "Admins can update branding"
  on public.app_branding for update
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins can delete branding" on public.app_branding;
create policy "Admins can delete branding"
  on public.app_branding for delete
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

insert into public.app_branding (singleton)
values (true)
on conflict (singleton) do nothing;


drop policy if exists "Public can view brand assets" on storage.objects;
create policy "Public can view brand assets"
  on storage.objects for select
  using (bucket_id = 'brand-assets');

drop policy if exists "Admins can upload brand assets" on storage.objects;
create policy "Admins can upload brand assets"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'brand-assets'
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

drop policy if exists "Admins can update brand assets" on storage.objects;
create policy "Admins can update brand assets"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'brand-assets'
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  )
  with check (
    bucket_id = 'brand-assets'
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

drop policy if exists "Admins can delete brand assets" on storage.objects;
create policy "Admins can delete brand assets"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'brand-assets'
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );
-- Buyer-specific WhatsApp contact for white-label sales/support CTAs.
-- Empty by default: a fresh buyer deployment must configure its own contact.
alter table public.app_branding
  add column if not exists contact_whatsapp text not null default '';
-- Ensure revoked or banned administrators cannot mutate white-label branding or brand assets.
-- Keep the SECURITY DEFINER helper in a non-exposed schema, never in public.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create or replace function private.is_active_deployment_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users as u
    where u.id = (select auth.uid())
      and u.raw_app_meta_data ->> 'role' = 'admin'
      and (u.banned_until is null or u.banned_until <= now())
  );
$$;

revoke all on function private.is_active_deployment_admin() from public;
grant execute on function private.is_active_deployment_admin() to authenticated;

drop policy if exists "Admins can insert branding" on public.app_branding;
create policy "Admins can insert branding"
  on public.app_branding for insert
  to authenticated
  with check ((select private.is_active_deployment_admin()));

drop policy if exists "Admins can update branding" on public.app_branding;
create policy "Admins can update branding"
  on public.app_branding for update
  to authenticated
  using ((select private.is_active_deployment_admin()))
  with check ((select private.is_active_deployment_admin()));

drop policy if exists "Admins can delete branding" on public.app_branding;
create policy "Admins can delete branding"
  on public.app_branding for delete
  to authenticated
  using ((select private.is_active_deployment_admin()));

drop policy if exists "Admins can upload brand assets" on storage.objects;
create policy "Admins can upload brand assets"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'brand-assets'
    and (select private.is_active_deployment_admin())
  );

drop policy if exists "Admins can update brand assets" on storage.objects;
create policy "Admins can update brand assets"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'brand-assets'
    and (select private.is_active_deployment_admin())
  )
  with check (
    bucket_id = 'brand-assets'
    and (select private.is_active_deployment_admin())
  );

drop policy if exists "Admins can delete brand assets" on storage.objects;
create policy "Admins can delete brand assets"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'brand-assets'
    and (select private.is_active_deployment_admin())
  );
