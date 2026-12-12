import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Activity, AlertTriangle, ArrowLeft, BarChart3, Calculator, FileSpreadsheet, ShieldCheck } from "lucide-react";
import { analyzeBistCompany, validateBistInput, type BistFinancialInput } from "@/lib/bist/financial";

export const Route = createFileRoute("/borsa")({
  head: () => ({
    meta: [
      { title: "Borsa Analytics | KELTOŞ" },
      { name: "description", content: "Borsa İstanbul şirketleri için kaynaklı finansal analiz ve değerleme çalışma alanı." },
    ],
  }),
  component: BorsaAnalytics,
});

const template: BistFinancialInput = {
  ticker: "TICKER", companyName: "Şirket adı", period: "2026/09 veya son 4 çeyrek",
  source: "KAP / şirket finansal raporu", sourceDate: "YYYY-MM-DD",
  marketPrice: 0, marketCap: 0, revenueTtm: 0, revenuePreviousTtm: 0,
  netIncomeTtm: 0, netIncomePreviousTtm: 0, equityCurrent: 0, equityPrevious: 0,
  operatingCashFlowTtm: 0, capexTtm: 0, netDebt: 0, ebitdaTtm: 0, ebitTtm: 0, taxRatePct: 25,
};

const money = (n: number) => new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 }).format(n);
const pct = (n: number | null) => n === null ? "Hesaplanamadı" : `%${n.toFixed(1)}`;
const multiple = (n: number | null) => n === null ? "Hesaplanamadı" : `${n.toFixed(2)}x`;

function BorsaAnalytics() {
  const [raw, setRaw] = useState("");
  const [input, setInput] = useState<BistFinancialInput | null>(null);
  const [error, setError] = useState("");
  const analysis = useMemo(() => input ? analyzeBistCompany(input) : null, [input]);

  const runAnalysis = () => {
    setError("");
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!validateBistInput(parsed)) {
        setError("Veri şeması uygun değil. Örnek JSON şablonundaki alanları ve sayı türlerini kullan.");
        return;
      }
      setInput(parsed);
    } catch {
      setError("JSON okunamadı. Virgül, tırnak ve sayı biçimlerini kontrol et.");
    }
  };

  const metricCards = analysis ? [
    { label: "Özkaynak kârlılığı (ROE)", value: pct(analysis.roe), icon: Activity },
    { label: "Yatırılan sermaye getirisi (ROIC)", value: pct(analysis.roic), icon: BarChart3 },
    { label: "F/K", value: multiple(analysis.pe), icon: Calculator },
    { label: "PD/DD", value: multiple(analysis.pb), icon: FileSpreadsheet },
    { label: "FD/FAVÖK", value: multiple(analysis.evEbitda), icon: BarChart3 },
    { label: "Net borç/FAVÖK", value: multiple(analysis.netDebtEbitda), icon: ShieldCheck },
    { label: "Serbest nakit akışı", value: money(analysis.fcf), icon: Activity },
    { label: "Faaliyet nakdi / net kâr", value: multiple(analysis.cashConversion), icon: Calculator },
    { label: "Ciro büyümesi", value: pct(analysis.revenueGrowth), icon: BarChart3 },
    { label: "Net kâr büyümesi", value: pct(analysis.netIncomeGrowth), icon: BarChart3 },
  ] : [];

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-6 text-slate-100 md:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <a href="/" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft size={16}/> KELTOŞ ana panel</a>
          <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-200">BETA · Finansal araştırma</span>
        </div>
        <header className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-amber-300">KELTOŞ / EQUITY INTELLIGENCE</p>
          <h1 className="text-3xl font-black tracking-tight md:text-4xl">Borsa Analytics</h1>
          <p className="max-w-3xl text-sm leading-6 text-slate-400">Borsa İstanbul şirketlerinin kârlılık, nakit akışı, borçluluk ve değerleme metriklerini aynı yöntemle incele. Her analizde veri kaynağı ve dönemi görünür tut.</p>
        </header>

        <section className="grid gap-3 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4"><Activity className="mb-3 text-amber-300"/><h2 className="font-bold">Finansal kalite</h2><p className="mt-1 text-sm text-slate-400">ROE, ROIC, kâr büyümesi ve nakit dönüşümü.</p></div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4"><Calculator className="mb-3 text-amber-300"/><h2 className="font-bold">Değerleme</h2><p className="mt-1 text-sm text-slate-400">F/K, PD/DD, FD/FAVÖK ve net borç/FAVÖK.</p></div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4"><ShieldCheck className="mb-3 text-amber-300"/><h2 className="font-bold">Risk kontrolü</h2><p className="mt-1 text-sm text-slate-400">Negatif serbest nakit akışı, kaldıraç ve veri eksikleri.</p></div>
        </section>

        <section className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(320px,.9fr)]">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div><h2 className="font-bold">Finansal veri girişi</h2><p className="mt-1 text-xs text-slate-400">KAP veya şirket raporundan doğrulanmış JSON verisini yapıştır.</p></div>
              <FileSpreadsheet className="text-amber-300"/>
            </div>
            <textarea value={raw} onChange={(e) => setRaw(e.target.value)} spellCheck={false} placeholder={JSON.stringify(template, null, 2)} className="min-h-[340px] w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-xs leading-5 text-slate-200 outline-none focus:border-amber-400"/>
            {error && <p role="alert" className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button onClick={() => setRaw(JSON.stringify(template, null, 2))} className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold hover:bg-slate-800">JSON şablonunu yükle</button>
              <button onClick={runAnalysis} disabled={!raw.trim()} className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950 disabled:cursor-not-allowed disabled:opacity-40">Analizi çalıştır</button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <h2 className="font-bold">Veri güvenilirliği</h2>
            <p className="mt-1 text-sm text-slate-400">Kaynak ve tarih olmadan hiçbir metrik doğrulanmış sayılmaz.</p>
            {input ? (
              <div className="mt-4 space-y-3 text-sm">
                <div className="rounded-xl bg-slate-950 p-3"><p className="text-xs text-slate-500">Şirket</p><p className="font-bold">{input.ticker} · {input.companyName}</p></div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-slate-950 p-3"><p className="text-xs text-slate-500">Dönem</p><p>{input.period}</p></div>
                  <div className="rounded-xl bg-slate-950 p-3"><p className="text-xs text-slate-500">Veri tarihi</p><p>{input.sourceDate}</p></div>
                </div>
                <div className="rounded-xl bg-slate-950 p-3"><p className="text-xs text-slate-500">Kaynak</p><p>{input.source}</p></div>
                <p className="text-xs text-amber-200">Bu sürüm manuel doğrulanmış veri girişiyle çalışır; canlı BIST/KAP bağlantısı henüz kurulmuş değildir.</p>
              </div>
            ) : (
              <div className="mt-5 rounded-xl border border-dashed border-slate-700 p-5 text-center text-sm text-slate-500">Henüz analiz verisi yüklenmedi.</div>
            )}
          </div>
        </section>

        {analysis && input && (
          <section className="space-y-4">
            <div><h2 className="text-xl font-bold">Analiz sonucu · {input.ticker}</h2><p className="text-xs text-slate-400">Tutarlar TL; oranlar girilen finansal verilerden hesaplanır.</p></div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
              {metricCards.map((metric) => {
                const Icon = metric.icon;
                return <div key={metric.label} className="rounded-xl border border-slate-800 bg-slate-900 p-4"><Icon size={18} className="mb-3 text-amber-300"/><p className="text-xs text-slate-400">{metric.label}</p><p className="mt-1 break-words text-lg font-bold tabular-nums">{metric.value}</p></div>;
              })}
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              <h3 className="flex items-center gap-2 font-bold"><AlertTriangle className="text-amber-300" size={18}/> Kontrol notları</h3>
              {analysis.flags.length ? <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-300">{analysis.flags.map((flag) => <li key={flag}>{flag}</li>)}</ul> : <p className="mt-3 text-sm text-slate-400">Girilen verilerde tanımlı eşiklere takılan bir kontrol bulunmadı. Bu, şirketin risksiz olduğu anlamına gelmez.</p>}
            </div>
          </section>
        )}

        <footer className="border-t border-slate-800 pt-4 text-xs leading-5 text-slate-500">KELTOŞ Borsa Analytics ilk sürümüdür. Canlı fiyat ve KAP veri sağlayıcısı bağlantısı yoktur. Veriler kullanıcı tarafından girilir; kaynak, dönem ve tarih doğrulanmadan yatırım kararı üretilmez. Yatırım danışmanlığı veya alım-satım emri değildir.</footer>
      </div>
    </main>
  );
}
