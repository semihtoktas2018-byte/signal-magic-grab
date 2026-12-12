import { describe, expect, it } from "bun:test";
import { analyzeBistCompany, validateBistInput, type BistFinancialInput } from "../src/lib/bist/financial";
import { analyzeFootnotes, validateFootnoteReview, type FootnoteReview } from "../src/lib/bist/footnotes";

const input: BistFinancialInput = {
  ticker: "TEST",
  companyName: "Test A.Ş.",
  period: "TTM 2026/09",
  source: "KAP test raporu",
  sourceDate: "2026-12-12",
  marketPrice: 25,
  marketCap: 1_000_000,
  revenueTtm: 1_000_000,
  revenuePreviousTtm: 800_000,
  netIncomeTtm: 100_000,
  netIncomePreviousTtm: 80_000,
  equityCurrent: 500_000,
  equityPrevious: 400_000,
  operatingCashFlowTtm: 150_000,
  capexTtm: 40_000,
  netDebt: 100_000,
  ebitdaTtm: 200_000,
  ebitTtm: 100_000,
  taxRatePct: 20,
};

describe("BIST financial analysis", () => {
  it("calculates ratios and cash flow consistently", () => {
    const result = analyzeBistCompany(input);
    expect(result.roe).toBeCloseTo(22.2222, 3);
    expect(result.roic).toBeCloseTo(14.5454, 3);
    expect(result.pe).toBe(10);
    expect(result.pb).toBe(2);
    expect(result.evEbitda).toBe(5.5);
    expect(result.netDebtEbitda).toBe(0.5);
    expect(result.fcf).toBe(110_000);
    expect(result.fcfMargin).toBe(11);
    expect(result.cashConversion).toBe(1.5);
    expect(result.revenueGrowth).toBe(25);
    expect(result.netIncomeGrowth).toBe(25);
  });

  it("does not invent multiples for non-positive denominators", () => {
    const result = analyzeBistCompany({ ...input, netIncomeTtm: -20_000, ebitdaTtm: 0 });
    expect(result.pe).toBeNull();
    expect(result.evEbitda).toBeNull();
    expect(result.netDebtEbitda).toBeNull();
  });

  it("does not report ordinary growth percentages from a zero or loss-making base", () => {
    const result = analyzeBistCompany({
      ...input,
      revenuePreviousTtm: 0,
      netIncomePreviousTtm: -50_000,
      netIncomeTtm: 25_000,
    });
    expect(result.revenueGrowth).toBeNull();
    expect(result.netIncomeGrowth).toBeNull();
    expect(result.flags.some((flag) => flag.includes("Önceki dönem cirosu"))).toBe(true);
    expect(result.flags.some((flag) => flag.includes("Önceki dönem net kârı"))).toBe(true);
  });

  it("does not show a negative enterprise-value multiple as a normal EV/EBITDA result", () => {
    const result = analyzeBistCompany({ ...input, marketCap: 50_000, netDebt: -100_000 });
    expect(result.enterpriseValue).toBe(-50_000);
    expect(result.evEbitda).toBeNull();
  });

  it("does not calculate ROIC when tax rate has not been source-verified", () => {
    const result = analyzeBistCompany({ ...input, taxRatePct: null });
    expect(result.roic).toBeNull();
    expect(result.flags.some((flag) => flag.includes("Vergi oranı kaynak rapordan doğrulanmadı"))).toBe(true);
    expect(validateBistInput({ ...input, taxRatePct: null })).toBe(true);
  });

  it("rejects missing provenance and invalid market inputs", () => {
    expect(validateBistInput(input)).toBe(true);
    expect(validateBistInput({ ...input, source: "" })).toBe(false);
    expect(validateBistInput({ ...input, marketPrice: -1 })).toBe(false);
    expect(validateBistInput({ ...input, taxRatePct: 101 })).toBe(false);
  });
});

describe("BIST footnote review", () => {
  const review: FootnoteReview = {
    reviewedCategories: ["debt_maturity", "receivables"],
    findings: [
      {
        id: "f-1",
        category: "debt_maturity",
        title: "Kısa vadeli borç yoğunluğu",
        description: "Borçların önemli bölümü kısa vadede vadesi doluyor.",
        direction: "risk",
        severity: "high",
        evidence: "Kısa vadeli finansal borç tablosu",
        sourcePage: "Not 12 / sayfa 31",
      },
      {
        id: "f-2",
        category: "receivables",
        title: "Alacak yaşlandırması",
        description: "Kanıt ve sayfa referansı eksik.",
        direction: "opportunity",
        severity: "medium",
        evidence: "",
        sourcePage: "",
      },
    ],
    source: "KAP test raporu",
    period: "2026/09",
    reviewedAt: "2026-12-12",
  };

  it("validates findings and summarizes risk, opportunity and evidence gaps", () => {
    expect(validateFootnoteReview(review)).toBe(true);
    const result = analyzeFootnotes(review);
    expect(result.reviewedCount).toBe(2);
    expect(result.totalCategories).toBe(12);
    expect(result.completenessPct).toBe(17);
    expect(result.riskCount).toBe(1);
    expect(result.opportunityCount).toBe(1);
    expect(result.highCount).toBe(1);
    expect(result.evidenceGaps).toEqual(["Alacak yaşlandırması"]);
  });

  it("rejects unknown categories", () => {
    expect(validateFootnoteReview({
      ...review,
      reviewedCategories: ["made_up_category"],
    })).toBe(false);
  });

  it("rejects duplicate review categories and duplicate finding IDs", () => {
    expect(validateFootnoteReview({
      ...review,
      reviewedCategories: ["debt_maturity", "debt_maturity"],
    })).toBe(false);
    expect(validateFootnoteReview({
      ...review,
      findings: [review.findings[0], { ...review.findings[0], title: "İkinci bulgu" }],
    })).toBe(false);
  });

  it("requires source metadata and non-empty finding descriptions", () => {
    expect(validateFootnoteReview({ ...review, source: "   " })).toBe(false);
    expect(validateFootnoteReview({
      ...review,
      findings: [{ ...review.findings[0], description: "   " }],
    })).toBe(false);
  });
});
