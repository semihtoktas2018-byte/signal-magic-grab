-- On-chain wallet tracking, isolated from the existing exchange-trade Whale Radar.
-- First provider: public Blockstream Esplora API (Bitcoin only).
-- Each user can manage only their own tracked wallets and read their own events.

create table if not exists public.onchain_wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  chain text not null default 'bitcoin' check (chain = 'bitcoin'),
  address text not null,
  label text,
  is_active boolean not null default true,
  last_scanned_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint onchain_wallets_user_chain_address_unique unique (user_id, chain, address)
);

create index if not exists onchain_wallets_user_active_idx
  on public.onchain_wallets (user_id, is_active);

create table if not exists public.onchain_events (
  id uuid primary key default gen_random_uuid(),
  wallet_id uuid not null references public.onchain_wallets(id) on delete cascade,
  chain text not null default 'bitcoin' check (chain = 'bitcoin'),
  txid text not null,
  direction text not null check (direction in ('incoming', 'outgoing')),
  amount_native numeric(30, 12) not null check (amount_native > 0),
  asset text not null default 'BTC' check (asset = 'BTC'),
  confirmed boolean not null default false,
  block_time timestamptz,
  detected_at timestamptz not null default now(),
  constraint onchain_events_wallet_tx_unique unique (wallet_id, txid)
);

create index if not exists onchain_events_wallet_detected_idx
  on public.onchain_events (wallet_id, detected_at desc);

create index if not exists onchain_events_txid_idx
  on public.onchain_events (txid);

alter table public.onchain_wallets enable row level security;
alter table public.onchain_events enable row level security;

drop policy if exists "Users manage their own onchain wallets" on public.onchain_wallets;
create policy "Users manage their own onchain wallets"
  on public.onchain_wallets
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users read events for their own onchain wallets" on public.onchain_events;
create policy "Users read events for their own onchain wallets"
  on public.onchain_events
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.onchain_wallets w
      where w.id = onchain_events.wallet_id
        and w.user_id = auth.uid()
    )
  );

grant select, insert, update, delete on public.onchain_wallets to authenticated;
grant select on public.onchain_events to authenticated;
grant all on public.onchain_wallets to service_role;
grant all on public.onchain_events to service_role;
