# KELTOŞ — Roadmap

- [x] Resolve admin build type mismatch without changing authorization; automatic build OK; no test script or test suites present.
- [x] Verify `.env` is not tracked in the current feature branch — only `.env.example` is present; `.gitignore` remains responsible for local secrets.

- [x] Fix failed build (typecheck errors in AISignalIntelligence mid-edit) — latest build OK
- [x] Canlı Fiyat / Fark: fetch live prices + 24h change from Binance API instead of the missing `exchange_prices` table (homepage AI center, /signals, /performance, homepage live PnL)
- [x] /login route: created the missing `src/KeltosLogin.tsx` component so the route tree regenerates with `/login` (typecheck clean, build OK)
- [x] `/exchange` Bybit-vs-OKX gap source confirmed: `kpk-signals-cron` fetches Bybit and OKX prices and upserts `exchange_prices`; the page reads that table. The table exists in the live Supabase project. Keep this path separate from Binance live-price fallback.


## 2026-11-30 — Sales-readiness follow-up

- [x] Bitcoin On-Chain Wallet Intelligence foundation added on isolated branch `feature/on-chain-whale-intelligence` (draft PR #56); not merged or deployed.
- [x] Documented the optional module's buyer setup, manual-scan behavior, Bitcoin-only scope, 10-address limit, and limited transaction history in README, SETUP, and SALES_HANDOVER.
- [x] CI on latest documented commit: Edge Function Check passed; Build Check passed.
- [ ] Disposable Supabase migration/deployment and RLS acceptance test — requires an isolated test project/branch; no paid branch created without explicit approval.
- [ ] Review scanner edge cases and perform real-address tests before merging.
- [ ] Confirm production UI behavior and buyer-specific clean deployment before describing the module as live.
