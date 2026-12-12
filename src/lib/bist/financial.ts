export type BistFinancialInput = {
  ticker: string;
  companyName: string;
  period: string;
  source: string;
  sourceDate: string;
  marketPrice: number;
  marketCap: number;
  revenueTtm: number;
  revenuePreviousTtm: number;
  netIncomeTtm: number;
  netIncomePreviousTtm: number;
  equityCurrent: number;
  equityPrevious: number;
  operatingCashFlowTtm: number;
  capexTtm: number;
  netDebt: number;
  ebitdaTtm: number;
  ebitTtm: number;
  taxRatePct: number;
};

export type BistMetric = { label: string; value: number | null; format: "percent" | "multiple" | "currency" | "number"; note?: string };
export type BistAnalysis = {
  roe: number | null;
  roic: number | null;
  pe: number | null;
  pb: number | null;
  evEbitda: number | null;
  netDebtEbitda: number | null;
  fcf: number;
  fcfMargin: number | null;
  cashConversion: number | null;
  revenueGrowth: number | null;
  netIncomeGrowth: number | null;
  flags: string[];
};

const ratio = (numerator: number, denominator: number) =>
  Number.isFinite(numerator) && Number.isFinite(denominator) && denominator !== 0
    ? numerator / denominator
    : null;

export function analyzeBistCompany(input: BistFinancialInput): BistAnalysis {
  const averageEquity = (input.equityCurrent + input.equityPrevious) / 2;
  const nopat = input.ebitTtm * (1 - input.taxRatePct / 100);
  const investedCapital = averageEquity + input.netDebt;
  const fcf = input.operatingCashFlowTtm - input.capexTtm;
  const roe = ratio(input.netIncomeTtm, averageEquity);
  const roic = ratio(nopat, investedCapital);
  const pe = ratio(input.marketCap, input.netIncomeTtm);
  const pb = ratio(input.marketCap, input.equityCurrent);
  const evEbitda = ratio(input.marketCap + input.netDebt, input.ebitdaTtm);
  const netDebtEbitda = ratio(input.netDebt, input.ebitdaTtm);
  const fcfMargin = ratio(fcf, input.revenueTtm);
  const cashConversion = ratio(input.operatingCashFlowTtm, input.netIncomeTtm);
  const revenueGrowth = ratio(input.revenueTtm - input.revenuePreviousTtm, Math.abs(input.revenuePreviousTtm));
  const netIncomeGrowth = ratio(input.netIncomeTtm - input.netIncomePreviousTtm, Math.abs(input.netIncomePreviousTtm));

  const flags: string[] = [];
  if (netDebtEbitda !== null && netDebtEbitda > 3) flags.push("Net borç/FAVÖK 3x üzerinde: kaldıraç riski yüksek olabilir.");
  if (fcf < 0) flags.push("Serbest nakit akışı negatif: yatırım ve işletme nakdi birlikte incelenmeli.");
  if (cashConversion !== null && input.netIncomeTtm > 0 && cashConversion < 0.7)
    flags.push("Faaliyet nakdi/net kâr 0,7x altında: kârın nakde dönüşümü zayıf olabilir.");
  if (roe !== null && roe > 0.25) flags.push("ROE %25 üzerinde; özkaynak kalitesi ve borç etkisi ayrıca doğrulanmalı.");
  if (input.source.trim() === "" || input.sourceDate.trim() === "" || input.period.trim() === "")
    flags.push("Kaynak, dönem veya veri tarihi eksik: analiz doğrulanmış kabul edilmemeli.");
  if (pe !== null && pe < 0) flags.push("Net zarar nedeniyle F/K anlamlı değil.");

  return {
    roe: roe === null ? null : roe * 100,
    roic: roic === null ? null : roic * 100,
    pe,
    pb,
    evEbitda,
    netDebtEbitda,
    fcf,
    fcfMargin: fcfMargin === null ? null : fcfMargin * 100,
    cashConversion,
    revenueGrowth: revenueGrowth === null ? null : revenueGrowth * 100,
    netIncomeGrowth: netIncomeGrowth === null ? null : netIncomeGrowth * 100,
    flags,
  };
}

export function validateBistInput(value: unknown): value is BistFinancialInput {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  const textFields = ["ticker", "companyName", "period", "source", "sourceDate"];
  const numberFields = [
    "marketPrice", "marketCap", "revenueTtm", "revenuePreviousTtm",
    "netIncomeTtm", "netIncomePreviousTtm", "equityCurrent", "equityPrevious",
    "operatingCashFlowTtm", "capexTtm", "netDebt", "ebitdaTtm", "ebitTtm", "taxRatePct",
  ];
  return textFields.every((key) => typeof v[key] === "string") &&
    numberFields.every((key) => typeof v[key] === "number" && Number.isFinite(v[key]));
}
