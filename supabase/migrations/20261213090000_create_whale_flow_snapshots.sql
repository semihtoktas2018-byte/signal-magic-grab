-- Store prospective Spot and Linear whale-flow observations for reproducible,
-- lookahead-safe research. This migration is additive and does not alter whale_events.
create table if not exists public.whale_flow_snapshots (
  id uuid primary key default gen_random_uuid(),
  snapshot_at timestamptz not null,
  coin text not null,
  market text not null check (market in ('spot', 'linear')),
  api_status text not null check (api_status in ('ok', 'error')),
  freshness text not null check (freshness in ('fresh', 'stale', 'unknown', 'invalid')),
  latest_trade_at timestamptz,
  latest_trade_age_ms bigint,
  trades_scanned integer not null default 0 check (trades_scanned >= 0),
  qualifying_trades integer not null default 0 check (qualifying_trades >= 0),
  buy_usd numeric(30, 8) not null default 0 check (buy_usd >= 0),
  sell_usd numeric(30, 8) not null default 0 check (sell_usd >= 0),
  biggest_usd numeric(30, 8) not null default 0 check (biggest_usd >= 0),
  biggest_side text check (biggest_side in ('BUY', 'SELL')),
  biggest_trade_id text,
  api_error text,
  inserted_at timestamptz not null default now(),
  constraint whale_flow_snapshots_coin_market_time_key
    unique (coin, market, snapshot_at)
);

create index if not exists whale_flow_snapshots_market_coin_time_idx
  on public.whale_flow_snapshots (market, coin, snapshot_at desc);

create index if not exists whale_flow_snapshots_time_idx
  on public.whale_flow_snapshots (snapshot_at desc);

alter table public.whale_flow_snapshots enable row level security;

-- No anon/authenticated policies or grants: snapshots are internal research data.
revoke all on public.whale_flow_snapshots from anon, authenticated;
-- The cron writer only needs INSERT; grant read access separately if a trusted
-- diagnostics/backtest reader is introduced later.
grant insert on public.whale_flow_snapshots to service_role;
