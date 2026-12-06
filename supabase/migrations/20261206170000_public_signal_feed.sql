-- Public signal projection: keep the terminal public without exposing raw engine metadata.
-- The view is intentionally owned by postgres and exposes an explicit allowlist only.
-- Raw components such as v2Score, volRatio, ema20/ema50, whaleBuyUsd and whaleSellUsd
-- are not returned. The public view remains read-only for anon/authenticated clients.

create or replace view public.public_signal_feed
with (security_barrier = true)
as
select
  id,
  coin,
  signal,
  score,
  quality,
  price,
  result,
  created_at,
  closed_at,
  entry_snapshot,
  score_band,
  jsonb_strip_nulls(
    jsonb_build_object(
      'rsi', components -> 'rsi',
      'emaTrend', components -> 'emaTrend',
      'macdHist', components -> 'macdHist',
      'bbPct', components -> 'bbPct',
      'fundingRate', components -> 'fundingRate'
    )
  ) as components
from public.kpk_signals;

revoke all on table public.public_signal_feed from public, anon, authenticated, service_role;
grant select on table public.public_signal_feed to anon, authenticated;

comment on view public.public_signal_feed is
'Intentional public read projection for the signal terminal. Exposes display fields and allowlisted explanatory indicators only; hides raw signal-engine component fields.';

-- Apply this revocation only after the frontend has been deployed to read public_signal_feed.
-- Kept commented here to preserve the current production app until deployment verification:
-- revoke all on table public.kpk_signals from anon, authenticated;
