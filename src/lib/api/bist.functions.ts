import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { analyzeBistCompany, validateBistInput, type BistFinancialInput } from "../bist/financial";
import { analyzeFootnotes, validateFootnoteReview, type FootnoteReview } from "../bist/footnotes";

const payloadSchema = z.object({ payload: z.unknown() });

export const runBistAnalysis = createServerFn({ method: "POST" })
  .validator(payloadSchema)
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
  .validator(payloadSchema)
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


// Persisted history is private to the authenticated owner. RLS is the final
// access boundary; every query also scopes by the verified JWT subject.
export const listMyBistAnalyses = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("bist_analysis_records")
      .select("id, ticker, company_name, period, source, source_date, input_data, analysis_data, created_at")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error("BIST analiz geçmişi alınamadı: " + error.message);
    return data;
  });

export const saveMyBistAnalysis = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(payloadSchema)
  .handler(async ({ context, data }) => {
    if (!validateBistInput(data.payload)) {
      throw new Error("Kaydedilecek BIST analiz verisi geçersiz.");
    }
    const input = data.payload;
    const analysis = analyzeBistCompany(input);
    const { data: saved, error } = await context.supabase
      .from("bist_analysis_records")
      .insert({
        user_id: context.userId,
        ticker: input.ticker,
        company_name: input.companyName,
        period: input.period,
        source: input.source,
        source_date: input.sourceDate,
        input_data: input,
        analysis_data: analysis,
      })
      .select("id, ticker, company_name, period, source, source_date, input_data, analysis_data, created_at")
      .single();
    if (error) throw new Error("BIST analizi kaydedilemedi: " + error.message);
    return saved;
  });

export const deleteMyBistAnalysis = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ id: z.string().uuid() }))
  .handler(async ({ context, data }) => {
    const { data: deleted, error } = await context.supabase
      .from("bist_analysis_records")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .select("id")
      .maybeSingle();
    if (error) throw new Error("BIST analiz kaydı silinemedi: " + error.message);
    if (!deleted) throw new Error("Kayıt bulunamadı veya bu kullanıcıya ait değil.");
    return { id: deleted.id, deleted: true };
  });
