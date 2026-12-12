export const FOOTNOTE_CATEGORIES = [
  { id: "debt_maturity", label: "Finansal borçlar ve vade yapısı" },
  { id: "related_parties", label: "İlişkili taraf işlemleri" },
  { id: "receivables", label: "Ticari alacaklar ve tahsilat riski" },
  { id: "inventory", label: "Stoklar ve değer düşüklüğü" },
  { id: "contingencies", label: "Davalar, teminatlar ve koşullu yükümlülükler" },
  { id: "fx_derivatives", label: "Döviz riski ve türev işlemler" },
  { id: "concentration", label: "Müşteri ve gelir yoğunlaşması" },
  { id: "contract_assets", label: "Sözleşme varlıkları ve hakedişler" },
  { id: "impairment", label: "Varlık değer düşüklüğü" },
  { id: "capex", label: "Yatırım harcamaları ve geri dönüşü" },
  { id: "accounting_changes", label: "Muhasebe tahmin ve politika değişiklikleri" },
  { id: "subsequent_events", label: "Raporlama sonrası gelişmeler" },
] as const;

export type FootnoteCategory = (typeof FOOTNOTE_CATEGORIES)[number]["id"];
export type FindingSeverity = "low" | "medium" | "high" | "critical";
export type FindingDirection = "risk" | "opportunity" | "neutral";

export type FootnoteFinding = {
  id: string;
  category: FootnoteCategory;
  title: string;
  description: string;
  direction: FindingDirection;
  severity: FindingSeverity;
  evidence: string;
  sourcePage: string;
  amount?: number;
  currency?: string;
};

export type FootnoteReview = {
  reviewedCategories: FootnoteCategory[];
  findings: FootnoteFinding[];
  source: string;
  period: string;
  reviewedAt: string;
};

export type FootnoteAnalysis = {
  reviewedCount: number;
  totalCategories: number;
  completenessPct: number;
  riskCount: number;
  opportunityCount: number;
  criticalCount: number;
  highCount: number;
  evidenceGaps: string[];
  findings: FootnoteFinding[];
};

const categoryIds = new Set<string>(FOOTNOTE_CATEGORIES.map((item) => item.id));
const severities = new Set(["low", "medium", "high", "critical"]);
const directions = new Set(["risk", "opportunity", "neutral"]);

export function validateFootnoteReview(value: unknown): value is FootnoteReview {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  if (!Array.isArray(v.reviewedCategories) || !Array.isArray(v.findings)) return false;
  if (typeof v.source !== "string" || !v.source.trim() || v.source.length > 500 ||
      typeof v.period !== "string" || !v.period.trim() || v.period.length > 80 ||
      typeof v.reviewedAt !== "string" || !v.reviewedAt.trim() || v.reviewedAt.length > 40) return false;
  if (v.reviewedCategories.length > FOOTNOTE_CATEGORIES.length || v.findings.length > 200) return false;
  const reviewedValid = v.reviewedCategories.every((id) => typeof id === "string" && categoryIds.has(id)) &&
    new Set(v.reviewedCategories).size === v.reviewedCategories.length;
  const findingIds = new Set<string>();
  const findingsValid = v.findings.every((item) => {
    if (!item || typeof item !== "object") return false;
    const f = item as Record<string, unknown>;
    if (typeof f.id !== "string" || !f.id.trim() || f.id.length > 100 || findingIds.has(f.id)) return false;
    findingIds.add(f.id);
    return typeof f.category === "string" && categoryIds.has(f.category) &&
      typeof f.title === "string" && !!f.title.trim() && f.title.length <= 200 &&
      typeof f.description === "string" && !!f.description.trim() && f.description.length <= 2000 &&
      typeof f.direction === "string" && directions.has(f.direction) &&
      typeof f.severity === "string" && severities.has(f.severity) &&
      typeof f.evidence === "string" && typeof f.sourcePage === "string" &&
      (f.amount === undefined || (typeof f.amount === "number" && Number.isFinite(f.amount))) &&
      (f.currency === undefined || (typeof f.currency === "string" && f.currency.length <= 12));
  });
  return reviewedValid && findingsValid;
}

export function analyzeFootnotes(review: FootnoteReview): FootnoteAnalysis {
  const findings = review.findings;
  const evidenceGaps = findings
    .filter((item) => !item.evidence.trim() || !item.sourcePage.trim())
    .map((item) => item.title || FOOTNOTE_CATEGORIES.find((c) => c.id === item.category)?.label || item.category);
  return {
    reviewedCount: new Set(review.reviewedCategories).size,
    totalCategories: FOOTNOTE_CATEGORIES.length,
    completenessPct: Math.round((new Set(review.reviewedCategories).size / FOOTNOTE_CATEGORIES.length) * 100),
    riskCount: findings.filter((item) => item.direction === "risk").length,
    opportunityCount: findings.filter((item) => item.direction === "opportunity").length,
    criticalCount: findings.filter((item) => item.severity === "critical").length,
    highCount: findings.filter((item) => item.severity === "high").length,
    evidenceGaps,
    findings,
  };
}
