# KELTOŞ Borsa Analytics

## First integration slice

This module adds a separate TanStack route at `/borsa` and a pure financial calculation layer. It does not alter the existing crypto signal engine, Supabase schema, Edge Functions, authentication, or production settings.

## Current capability

- Accepts a JSON financial snapshot supplied by the operator.
- Requires company identity, reporting period, source, and source date.
- Calculates ROE, ROIC, P/E, P/B, EV/EBITDA, net debt/EBITDA, free cash flow, cash conversion, revenue growth, and net income growth.
- Displays risk/quality flags for leverage, negative free cash flow, weak cash conversion, and incomplete provenance.
- Uses no fabricated sample company data.

## Important limitation

This first slice does not yet fetch live BIST quotes or KAP financial statements. The provider adapter and automated KAP ingestion are a separate next implementation step. Until then, the screen must clearly label data as manually supplied and must not imply live coverage.

## Input conventions

All monetary fields must use the same currency and scale (normally TRY). TTM values must cover the latest four quarters. Equity values are current and prior-period equity. CAPEX must be entered as a positive cash outflow. Net debt may be negative for net cash. Tax rate is entered as a percentage.

## Route

`/borsa`
