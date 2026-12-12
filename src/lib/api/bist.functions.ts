import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { analyzeBistCompany, validateBistInput, type BistFinancialInput } from "../bist/financial";
import { analyzeFootnotes, validateFootnoteReview, type FootnoteReview } from "../bist/footnotes";

const payloadSchema = z.object({ payload: z.unknown() });

export const runBistAnalysis = createServerFn({ method: "POST" })
  .inputValidator(payloadSchema)
  .handler(async ({ data }) => {
    if (!validateBistInput(data.payload)) {
      throw new Error("Finansal veri şeması geçersiz. Kaynak, dönem ve sayısal alanları kontrol edin.");
    }
    const input: BistFinancialInput = data.payload;
    return {
      ticker: input.ticker,
      companyName: input.companyName,
      period: input.period,
      source: input.source,
      sourceDate: input.sourceDate,
      analysis: analyzeBistCompany(input),
      processedAt: new Date().toISOString(),
      mode: "manual-source-verified",
    };
  });

export const runBistFootnoteReview = createServerFn({ method: "POST" })
  .inputValidator(payloadSchema)
  .handler(async ({ data }) => {
    if (!validateFootnoteReview(data.payload)) {
      throw new Error("Dipnot inceleme verisi geçersiz. Bulguların kategori, kanıt ve sayfa bilgilerini kontrol edin.");
    }
    const review: FootnoteReview = data.payload;
    return {
      ticker: "operator-supplied",
      period: review.period,
      source: review.source,
      analysis: analyzeFootnotes(review),
      processedAt: new Date().toISOString(),
      mode: "manual-document-review",
    };
  });
