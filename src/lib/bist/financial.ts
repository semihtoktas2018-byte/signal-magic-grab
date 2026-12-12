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
  taxRatePct: number | null;
};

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
  operatingCashFlowMargin: number | null;
  revenueGrowth: number | null;
  netIncomeGrowth: number | null;
  enterpriseValue: number;
  flags: string[];
  limitations: string[];
};

const ratio = (numerator: number, denominator: number): number | null =>
  Number.isFinite(numerator) && Number.isFinite(denominator) && denominator > 0
    ? numerator / denominator
    : null;

export function analyzeBistCompany(input: BistFinancialInput): BistAnalysis {
  const averageEquity = (input.equityCurrent + input.equityPrevious) / 2;
  const nopat = input.taxRatePct === null ? null : input.ebitTtm * (1 - input.taxRatePct / 100);
  // Approximation: invested capital is average equity plus net debt.
  // Use a proper average interest-bearing debt and cash breakdown when available.
  const investedCapital = averageEquity + input.netDebt;
  const enterpriseValue = input.marketCap + input.netDebt;
  const fcf = input.operatingCashFlowTtm - input.capexTtm;
  const roe = ratio(input.netIncomeTtm, averageEquity);
  const roic = nopat === null ? null : ratio(nopat, investedCapital);
  const pe = ratio(input.marketCap, input.netIncomeTtm);
  const pb = ratio(input.marketCap, input.equityCurrent);
  const evEbitda = enterpriseValue > 0 ? ratio(enterpriseValue, input.ebitdaTtm) : null;
  const netDebtEbitda = input.ebitdaTtm > 0 ? input.netDebt / input.ebitdaTtm : null;
  const fcfMargin = ratio(fcf, input.revenueTtm);
  const cashConversion = ratio(input.operatingCashFlowTtm, input.netIncomeTtm);
  const operatingCashFlowMargin = ratio(input.operatingCashFlowTtm, input.revenueTtm);
  // Growth rates are only comparable when the prior-period base is positive.
  // A negative/zero base (especially a loss-to-profit transition) must not be
  // presented as an ordinary percentage growth rate.
  const revenueGrowth = input.revenuePreviousTtm > 0
    ? (input.revenueTtm - input.revenuePreviousTtm) / input.revenuePreviousTtm
    : null;
  const netIncomeGrowth = input.netIncomePreviousTtm > 0
    ? (input.netIncomeTtm - input.netIncomePreviousTtm) / input.netIncomePreviousTtm
    : null;

  const flags: string[] = [];
  if (netDebtEbitda !== null && netDebtEbitda > 3) flags.push("Net borç/FAVÖK 3x üzerinde: kaldıraç riski ayrıca incelenmeli.");
  if (netDebtEbitda !== null && netDebtEbitda < 0) flags.push("Şirket net nakit pozisyonunda görünüyor; nakdin kısıtlı olup olmadığı doğrulanmalı.");
  if (fcf < 0) flags.push("Serbest nakit akışı negatif: yatırım harcamaları ve işletme sermayesi ayrıştırılmalı.");
  if (cashConversion !== null && input.netIncomeTtm > 0 && cashConversion < 0.7)
    flags.push("Faaliyet nakdi/net kâr 0,7x altında: kârın nakde dönüşümü zayıf olabilir.");
  if (input.netIncomeTtm > 0 && input.operatingCashFlowTtm < 0)
    flags.push("Net kâr açıklanırken faaliyet nakdi negatif: tahsilat ve işletme sermayesi dipnotları kontrol edilmeli.");
  if (input.equityCurrent <= 0 || averageEquity <= 0)
    flags.push("Özkaynak sıfır veya negatif: ROE ve PD/DD standart biçimde yorumlanamaz.");
  if (input.ebitdaTtm <= 0)
    flags.push("FAVÖK sıfır veya negatif: FD/FAVÖK ve net borç/FAVÖK anlamlı olmayabilir.");
  if (enterpriseValue <= 0)
    flags.push("Firma değeri sıfır veya negatif: FD/FAVÖK standart biçimde yorumlanamaz.");
  if (input.revenuePreviousTtm <= 0)
    flags.push("Önceki dönem cirosu sıfır veya negatif: ciro büyümesi güvenilir biçimde hesaplanmadı.");
  if (input.netIncomePreviousTtm <= 0)
    flags.push("Önceki dönem net kârı sıfır veya negatif: net kâr büyümesi standart yüzde olarak hesaplanmadı.");
  if (input.source.trim() === "" || input.sourceDate.trim() === "" || input.period.trim() === "")
    flags.push("Kaynak, dönem veya veri tarihi eksik: analiz doğrulanmış kabul edilmemeli.");
  if (input.taxRatePct === null)
    flags.push("Vergi oranı kaynak rapordan doğrulanmadı: ROIC hesaplanmadı.");
  else if (input.taxRatePct < 0 || input.taxRatePct > 100)
    flags.push("Vergi oranı %0-%100 aralığı dışında; ROIC hesaplaması kontrol edilmeli.");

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
    operatingCashFlowMargin: operatingCashFlowMargin === null ? null : operatingCashFlowMargin * 100,
    revenueGrowth: revenueGrowth === null ? null : revenueGrowth * 100,
    netIncomeGrowth: netIncomeGrowth === null ? null : netIncomeGrowth * 100,
    enterpriseValue,
    flags,
    limitations: [
      "ROIC, ortalama özkaynak + net borç yaklaşımıyla yaklaşık hesaplanır; ayrıntılı faizli borç ve nakit kırılımı gerekir.",
      "F/K ve PD/DD piyasa değeri girişine bağlıdır; fiyatın ve pay adedinin aynı tarihli olması gerekir.",
      "TTM veriler son dört çeyreği kapsamalıdır; dokuz aylık kümülatif veriler doğrudan TTM yerine kullanılamaz.",
      "Vergi oranı doğrulanmadıysa ROIC hesaplanmaz; varsayılan vergi oranı kullanılmaz.",
      "Enflasyon muhasebesi, tek seferlik gelir/gider ve konsolidasyon kapsamı ayrıca incelenmelidir.",
    ],
  };
}

export function validateBistInput(value: unknown): value is BistFinancialInput {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const v = value as Record<string, unknown>;
  const textFields = ["ticker", "companyName", "period", "source", "sourceDate"];
  const numberFields = [
    "marketPrice", "marketCap", "revenueTtm", "revenuePreviousTtm",
    "netIncomeTtm", "netIncomePreviousTtm", "equityCurrent", "equityPrevious",
    "operatingCashFlowTtm", "capexTtm", "netDebt", "ebitdaTtm", "ebitTtm", "taxRatePct",
  ];
  return textFields.every((key) => typeof v[key] === "string" && v[key].trim().length > 0 && v[key].length <= 200) &&
    numberFields.filter((key) => key !== "taxRatePct").every((key) => typeof v[key] === "number" && Number.isFinite(v[key]) && Math.abs(v[key] as number) <= 1e15) &&
    (v.taxRatePct === null || (typeof v.taxRatePct === "number" && Number.isFinite(v.taxRatePct) && Math.abs(v.taxRatePct) <= 1e15)) &&
    Number(v.capexTtm) >= 0 &&
    Number(v.marketPrice) >= 0 &&
    Number(v.marketCap) >= 0 &&
    (v.taxRatePct === null || (Number(v.taxRatePct) >= 0 && Number(v.taxRatePct) <= 100));
}
