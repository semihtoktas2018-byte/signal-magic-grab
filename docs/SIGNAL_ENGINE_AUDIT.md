# Signal Engine Calculation Audit

Audit date: 2026-11-25

## Scope and deployment status

This document describes the proposed calculation changes in branch `feat/signal-math-verification-20261125`. They are not deployed to the production Supabase Edge Function. The live database, cron schedule, secrets, and existing signal rows have not been changed.

## Current calculation contract

### Market data

- Signal candles: Bybit Spot, 15-minute interval.
- Indicator input: closed candles only; the engine requires at least 50 closed candles, validates OHLCV ranges, and rejects missing, duplicate, or misaligned 15-minute intervals.
- Entry snapshot: Bybit Spot ticker at signal-record time. If the ticker is missing, invalid, zero, or negative, the signal is not recorded. The previous fallback to the last candle close is removed.
- Exchange comparison: current Bybit Spot ticker versus current OKX ticker. Invalid or unavailable Bybit/OKX prices prevent a fresh comparison record; the system does not compare a candle close against a live ticker.
- Performance-page live P&L: uses the same Bybit price snapshot stored in `exchange_prices`, not a different exchange's ticker. Each coin's source timestamp is shown; data older than ten minutes is visibly marked stale.
- Whale flow: Bybit recent trades, Spot and Linear are recorded separately. The current V1 signal score uses Spot whale flow; the Linear feed is diagnostic/event data and does not currently contribute to V1.
- Sentiment: Alternative.me Fear & Greed. The proposed cron reads a cache using `updated_at`, refreshes it no more than once per six hours when successful, and supplies the value to V2. If refresh fails and the cache is stale, V2 receives no sentiment value.
- Funding: current Bybit Linear ticker `fundingRate` per coin, fetched on each cron run. A missing/invalid response is excluded from V2 coverage and logged; it is not fabricated.

### Indicators

- EMA: recursive exponential moving average, periods 20 and 50; the initial seed is the first available close and subsequent values use the standard smoothing multiplier.
- RSI: Wilder-smoothed RSI, period 14. A flat series returns 50; a series with gains and no losses returns 100; a series with losses and no gains returns 0.
- MACD: EMA(12) minus EMA(26), with EMA(9) signal line; histogram is MACD minus signal.
- Bollinger position: 20-period population standard deviation, 2 standard deviations.
- Relative volume: latest closed candle volume divided by the mean volume of the preceding 20 candles. The current candle is excluded from its own baseline.
- V2 volatility input: currently derived from the dispersion of the last 15 close prices relative to the latest close. This is not a standard return-based realized-volatility estimator and remains a calibration item before V2 can be treated as a production-quality model.

### V1 signal scoring

V1 remains the active signal-generation path. Its weights and score thresholds have not been changed in this branch. The shared implementation preserves the existing score rules while correcting the invalid truthiness check that treated RSI=0 as missing.

- BUY / SELL candidates are recorded only at score 75 or higher.
- At most two candidates are recorded per cron run.
- The highest-scoring candidates are selected.
- A coin/direction duplicate for the UTC day is skipped.
- A missing or invalid ticker prevents entry recording; no candle-close fallback is used.

### V2 scoring

V2 remains a comparison/reporting engine; it does not authorize or block V1 signals.

| Factor | Weight |
|---|---:|
| Trend | 30% |
| Momentum | 25% |
| Volume | 15% |
| Whale flow | 15% |
| Funding / Fear & Greed | 10% |
| Volatility | 5% |

Only available factors contribute; available weights are normalized and reported as coverage. Funding is supplied from the Bybit Linear ticker when valid. Fear & Greed is supplied only when the cache or refresh provides a valid value. V2 coverage is dynamic and must be inspected per run; it must not be marketed as a fully populated six-factor engine when any input is unavailable or its volatility definition remains unresolved.

### TP/SL resolution

- TP: +2.5% for BUY, -2.5% price move for SELL.
- SL: -2.0% for BUY, +2.0% price move for SELL.
- Resolution window: 48 hours after signal creation.
- Resolution interval: 15-minute candles.
- Candles before the signal timestamp are ignored.
- An unfinished candle is ignored.
- A TP/SL result is accepted only when all preceding expected candles from the first post-signal interval through the hit candle are present.
- If TP and SL are both touched within the same candle, the result is conservatively classified as stop-loss because intrabar order is unknown.
- The recorded `closed_at` is the confirming candle's close timestamp, not a claimed exact intrabar hit time.
- A signal is marked expired only after 48 hours and only if the complete candle history for the entire window is available. Otherwise it remains unresolved.

## Performance accounting

- Hit rate denominator: wins + losses only.
- Pending and expired signals are excluded from hit rate and EV.
- Gross theoretical EV per closed signal: `(wins × 2.5% − losses × 2.0%) / (wins + losses)`.
- BUY and SELL are calculated separately.
- A zero-sample hit rate and EV are represented as unavailable (`null`) by the shared calculation layer.
- This EV is not realized account P&L. Fees, spread, slippage, funding, position sizing, partial fills, and execution failures are not included.


### Whale feed integrity and flow diagnostics (branch-only change)

- Spot and Linear recent-trade feeds are fetched and evaluated independently; Linear flow remains diagnostic and does not contribute to V1 scoring.
- A malformed trade batch (missing list, invalid side, non-positive/non-finite price or size, or invalid timestamp) is treated as an API/data error. It is not converted into a valid zero-flow observation.
- Feed freshness is based on the newest returned trade timestamp. A newest trade older than 15 minutes is classified as stale; a timestamp more than 60 seconds in the future is invalid. The 15-minute cutoff is an initial operational guard, not a statistically calibrated threshold, and must be reviewed against observed exchange activity before production acceptance.
- An empty but structurally valid trade list is classified as freshness unknown, not stale. It produces no measured directional imbalance. This does not establish that the feed is fresh; operational monitoring should distinguish unknown from fresh.
- A Spot feed error or stale/invalid Spot timestamp forces V1 to WAIT rather than treating missing whale data as zero flow. A Linear feed error removes Linear flow from diagnostics; it does not alter V1.
- Spot/Linear buy and sell notionals, availability, imbalance, relationship, newest trade timestamp, and age are reported as diagnostics. No danger threshold or new signal authority is inferred from these measurements.
- The recent-trade endpoint is a rolling snapshot, not a durable historical series. The current whale_events history stores only the largest qualifying trade per coin/run and cannot reconstruct complete historical buy/sell flow. A prospective time-series store and migration are required before reproducible whale-based backtesting; neither is applied by this branch.


### Prospective whale-flow snapshot storage (migration pending)

- A new additive migration defines `public.whale_flow_snapshots`, with one Spot and one Linear row per coin and cron pass. It records snapshot time, API status, freshness, newest trade timestamp/age, scanned and qualifying counts, buy/sell notionals, largest qualifying trade metadata, and API error text.
- The cron branch writes paired observations to this table for each analyzed coin. These writes are additive research telemetry and do not alter V1/V2 scoring, signal thresholds, TP/SL, or trade execution.
- RLS is enabled and no anon/authenticated read or write grants/policies are added; service_role receives INSERT only.
- The migration has not been applied to Supabase and the branch has not been deployed. Until an authorized migration and deployment occur, this storage path is not active in production.
- The snapshot represents the Bybit recent-trade response window (Spot up to 60, Linear up to 1,000 records) and only counts trades meeting the existing USD 250,000 threshold. It is not a complete exchange tape and must not be described as complete market-wide whale flow.
- The shared research layer now includes an as-of selector for historical whale snapshots: it only selects observations at or before the decision timestamp, enforces a maximum age, and does not replace a newer failed/unknown observation with an older successful one. This helper is tested but is not yet wired into a full historical replay.
- The shared calculation layer now includes a cost-adjusted theoretical EV helper. It deducts caller-supplied round-trip fees, spread, slippage, and per-trade funding cost from decisive TP/SL outcomes, with BUY/SELL breakdowns. Inputs must be explicit assumptions; no exchange fee schedule, spread, slippage, or funding history is inferred by the helper. Pending/expired rows are excluded from EV, consistent with the existing gross summary. This is not realized account P&L and is not yet wired into a full historical replay.
- A pure historical replay dataset assembler now pairs each decision timestamp with only fully closed candles and the latest Spot/Linear whale snapshots at or before that timestamp. It validates candle continuity, labels missing/insufficient/invalid candle history, and preserves unavailable whale coverage instead of silently dropping the decision. It retains only the latest 100 eligible candles by default (configurable), matching the live engine's maximum input window; older gaps outside that rolling window do not invalidate a decision, while gaps inside the selected window do. It is dataset preparation only: no indicator recalculation, V1/V2 scoring, trade simulation, or performance claim is made by this helper. The replay still needs a reliable historical data loader and end-to-end tests against a sourced dataset.
- The replay calculation layer now recomputes EMA20/EMA50, prior EMA20, Wilder RSI14 and prior RSI, MACD(12,26,9) histogram, Bollinger(20,2) position, relative volume (latest candle versus the preceding 20), and latest/previous close directly from a validated closed-candle window. It rejects fewer than 50 candles and any gap/misalignment. This matches the live technical-indicator helper functions but does not yet generate V1/V2 signals or simulate trades; whale inputs remain a separate as-of data requirement.
- A separate Bybit V5 historical kline loader now requests bounded time windows (maximum 1,000 candles per request), sorts returned candles chronologically, and validates HTTP/API status, payload shape, OHLCV values, alignment, duplicates, and complete interval coverage by default. The fetch implementation is injectable for deterministic tests. The loader is not wired into the production cron and does not write to Supabase. Automated tests cover pagination, ordering, missing intervals, API/HTTP failures, malformed rows, and invalid ranges. No real historical dataset has yet been downloaded or independently audited.
- The historical loader also retries HTTP 429/5xx and Bybit retCode 10006 with bounded exponential delays (configurable retry count, capped at five). Retry timing is injectable for deterministic tests. Persistent throttling fails closed; it does not skip pages or return partial data as complete.
- A separate manual GitHub Actions workflow (`Historical Kline Dataset (Manual)`) and Deno downloader now prepare a reproducible 15-minute Bybit Spot dataset for the nine production symbols. The default range is 30 completed days (1-90 days selectable), each symbol is written to its own JSON file, and a manifest records expected/actual candle counts and time bounds. The workflow uploads the dataset as a 14-day artifact. It is manual-only and does not touch Supabase or production cron. The downloader has a `deno check` step in quality CI. No dataset is claimed until the manual workflow is explicitly run and its artifact inspected.
- Transient network exceptions are also retried under the same bounded policy. Tests verify recovery after a temporary connection failure and rejection of duplicate candle timestamps.
- Snapshots are prospective. They cannot repair the sparse historical record or justify backtest claims until enough observations have accumulated and data coverage/quality are assessed.
- With the current nine-coin universe and a five-minute cron, a fully successful schedule would write up to 18 rows per run, 5,184 rows/day, about 155,520 rows per 30 days, and about 1.89 million rows/year. These are capacity estimates, not observed production counts; actual volume depends on completed coin passes.
- No automatic retention or deletion policy is included. Before applying the migration, choose a retention period and a reviewed archival/deletion mechanism; do not silently delete research observations. The cron writer receives INSERT only; SELECT is not granted because no current code path reads this table.

## Automated regression coverage

The Deno test suite covers:

- BUY/SELL TP and SL levels and invalid entry prices.
- Single-candle TP, SL, both-hit, and no-hit cases.
- Performance denominators, expired/pending exclusions, directional summaries, and zero-sample output.
- RSI=0 handling and missing-RSI behavior in V1.
- EMA, RSI, MACD, Bollinger, and relative-volume calculations.
- V2 factor coverage, weight normalization, sentiment availability, and V1/V2 comparison.
- Historical TP/SL resolution, missing-candle protection, unfinished candles, same-candle collisions, and 48-hour expiry coverage.

## Remaining work before production acceptance

1. Run a reproducible historical replay with time-ordered data and no look-ahead.
2. Obtain or store historical whale-flow data; current recent-trade snapshots cannot reproduce past whale inputs.
3. Define and test fee, spread, slippage, funding, and position-sizing assumptions for net P&L.
4. Replace or formally calibrate the V2 price-dispersion input with a documented realized-volatility measure.
5. Monitor funding-rate availability and source freshness; keep missing funding out of V2 coverage.
6. Evaluate V1 and V2 separately on out-of-sample periods, including BUY and SELL breakdowns and drawdown.
7. Add operational monitoring for stale market data, cron failures, API failures, and unresolved signals.
8. Deploy the Edge Function only after the branch passes tests, code review, and an explicit production rollout decision.

## Production safety

No migration, schema mutation, historical data rewrite, cron change, secret change, or production deployment is included in this branch.
