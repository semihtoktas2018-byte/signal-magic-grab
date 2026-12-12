-- User-owned BIST analysis history. No public read access and no service-role bypass.
create table if not exists public.bist_analysis_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  ticker text not null check (char_length(ticker) between 1 and 20),
  company_name text not null check (char_length(company_name) between 1 and 200),
  period text not null check (char_length(period) between 1 and 100),
  source text not null check (char_length(source) between 1 and 500),
  source_date date not null,
  input_data jsonb not null,
  analysis_data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists bist_analysis_records_user_created_idx
  on public.bist_analysis_records (user_id, created_at desc);

alter table public.bist_analysis_records enable row level security;

drop policy if exists "Users can read own BIST analyses" on public.bist_analysis_records;
create policy "Users can read own BIST analyses"
  on public.bist_analysis_records for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can create own BIST analyses" on public.bist_analysis_records;
create policy "Users can create own BIST analyses"
  on public.bist_analysis_records for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own BIST analyses" on public.bist_analysis_records;
create policy "Users can delete own BIST analyses"
  on public.bist_analysis_records for delete to authenticated
  using (auth.uid() = user_id);

revoke all on public.bist_analysis_records from anon, public;
grant select, insert, delete on public.bist_analysis_records to authenticated;
grant all on public.bist_analysis_records to service_role;
