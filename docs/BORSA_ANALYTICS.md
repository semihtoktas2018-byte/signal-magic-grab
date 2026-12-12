# KELTOŞ Borsa Analytics

## Purpose

A research workspace for Borsa İstanbul companies. It combines financial-ratio calculations, structured financial-statement footnote review, and side-by-side comparison. It is an analysis aid, not an investment recommendation engine.

## Current capabilities

- Manual financial snapshot input with required company, reporting period, source, and source date.
- ROE, approximate ROIC, P/E, P/B, EV/EBITDA, net debt/EBITDA, free cash flow, FCF margin, operating-cash-flow conversion, revenue growth, and net-income growth.
- Input validation and warnings for weak cash conversion, negative free cash flow, leverage, negative equity, invalid EBITDA, and incomplete provenance.
- Structured footnote findings for debt maturities, related parties, receivables, inventory, contingencies, FX/derivatives, customer concentration, contract assets, impairment, capex returns, accounting changes, and subsequent events.
- Footnote evidence/page tracking, review-completeness tracking, risk/opportunity classification, and severity counts.
- Session-only comparison table for companies entered by the operator.

## Financial input conventions

All monetary values must use the same currency and scale, normally TRY. TTM fields must cover the latest four quarters; nine-month cumulative values must not be passed as TTM without normalization. CAPEX is a positive cash outflow. Net debt can be negative for a net-cash company. Market capitalization and market price must be from a consistent date. Tax rate is a percentage from 0 to 100.

ROIC is explicitly an approximation using average equity plus net debt as invested capital. A production-grade calculation should use the period-average interest-bearing debt, cash and other non-operating adjustments where the source data permits.

## Footnote review format

The UI accepts a JSON object with this shape:

```json
{
  "reviewedCategories": ["debt_maturity", "receivables"],
  "findings": [
    {
      "id": "finding-1",
      "category": "receivables",
      "title": "Alacak vade yapısı",
      "description": "Açıklanan bulgunun kısa özeti",
      "direction": "risk",
      "severity": "high",
      "evidence": "Kaynak rapordaki doğrulanabilir ifade veya tutar",
      "sourcePage": "Not 8 / sayfa 24",
      "amount": 1250000,
      "currency": "TRY"
    }
  ],
  "source": "KAP finansal raporu URL veya belge adı",
  "period": "2026/09",
  "reviewedAt": "2026-12-12"
}
```

Allowed categories: `debt_maturity`, `related_parties`, `receivables`, `inventory`, `contingencies`, `fx_derivatives`, `concentration`, `contract_assets`, `impairment`, `capex`, `accounting_changes`, `subsequent_events`.

Every finding should include a precise source page/note and evidence. Amounts in different currencies must not be aggregated.

## Data and deployment limitations

- No live BIST quote provider is connected.
- No automated KAP report download or PDF extraction is connected.
- No company figures are preloaded or fabricated.
- No database migration, Supabase schema change, auth change, or secret/environment change is part of this module.
- Comparison data currently remains in browser component state and is lost when the page is reloaded.
- Automated scoring does not determine whether a share should be bought or sold.

## Next integration requirements

A live provider should only be added after its licensing, availability, update frequency, historical coverage, and cost are verified. KAP ingestion should preserve original document URL, publication date, reporting period, note/page references, extraction confidence, and manual-review status. Financial data must remain traceable to the original report.


## Premium terminal interface and server processing

The `/borsa` route now renders a dedicated, responsive equity-research terminal with an animated CSS background, compact navigation, overview, company analysis, footnote review, and comparison workspaces. Advanced JSON entry is collapsed when an analysis already exists. Motion respects `prefers-reduced-motion`.

Financial snapshot validation and metric calculation are invoked through TanStack Start server functions in `src/lib/api/bist.functions.ts`. The browser submits the operator-provided payload; the server validates it and returns calculations plus processing metadata. Footnote review uses the same server-side pattern. No external paid provider is called.

The server functions are stateless. They do not persist submitted financial data, create user accounts, or write to Supabase. The comparison list is currently in page memory and is lost on reload. The UI explicitly reports these boundaries.


## Data-integrity hardening

- Growth rates are suppressed when the prior-period denominator is zero or negative; loss-to-profit transitions are not mislabeled as ordinary growth.
- EV/EBITDA is suppressed when enterprise value is zero or negative.
- Numeric financial inputs are finite and capped to prevent extreme values from overflowing calculations.
- Footnote reviews reject duplicate categories, duplicate finding IDs, blank source metadata, blank finding titles/descriptions, and oversized payloads.
- The comparison workspace saves the exact financial input snapshot that generated the server-side result, rather than reading potentially edited JSON after analysis.


## Guided operator entry

The company analysis workspace provides a structured financial-data form for operators who do not want to edit JSON. It captures company identity, reporting period, source URL/document and source date, followed by the financial statement values required by the calculation engine. All monetary values must use TRY and a consistent scale. The advanced JSON editor remains available for controlled bulk entry and diagnostics; both entry paths submit the same validated payload to the server-side analysis function.
