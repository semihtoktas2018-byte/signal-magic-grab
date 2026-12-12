import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Activity, AlertTriangle, ArrowLeft, BarChart3, Calculator, FileSpreadsheet, ShieldCheck, ClipboardList, GitCompareArrows } from "lucide-react";
import { analyzeBistCompany, validateBistInput, type BistFinancialInput, type BistAnalysis } from "@/lib/bist/financial";
import { analyzeFootnotes, validateFootnoteReview, FOOTNOTE_CATEGORIES, type FootnoteAnalysis, type FootnoteReview } from "@/lib/bist/footnotes";

export const Route = createFileRoute("/borsa")({
  head: () => ({
    meta: [
      { title: "Borsa Analytics | KELTOŞ" },
      { name: "description", content: "Borsa İstanbul şirketleri için finansal kalite, değerleme, nakit akışı ve bilanço dipnotu analiz çalışma alanı." },
    ],
  }),
  component: BorsaAnalytics,
});

const template: BistFinancialInput = {
  ticker: "TICKER", companyName: "Şirket adı", period: "2026/09 veya son dört çeyrek",
  source: "KAP / şirket finansal raporu", sourceDate: "YYYY-MM-DD",
  marketPrice: 0, marketCap: 0, revenueTtm: 0, revenuePreviousTtm: 0,
  netIncomeTtm: 0, netIncomePreviousTtm: 0, equityCurrent: 0, equityPrevious: 0,
  operatingCashFlowTtm: 0, capexTtm: 0, netDebt: 0, ebitdaTtm: 0, ebitTtm: 0, taxRatePct: 25,
};

const footnoteTemplate: FootnoteReview = {
  reviewedCategories: [],
  findings: [],
  source: "KAP finansal raporu",
  period: "2026/09",
  reviewedAt: "YYYY-MM-DD",
};

type SavedCompany = { input: BistFinancialInput; analysis: BistAnalysis; footnotes?: FootnoteAnalysis };
type Tab = "analysis" | "footnotes" | "compare";

const money = (n: number) => new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 }).format(n);
const pct = (n: number | null) => n === null ? "Hesaplanamadı" : `%${n.toFixed(1)}`;
const multiple = (n: number | null) => n === null ? "Hesaplanamadı" : `${n.toFixed(2)}x`;

function MetricCard({ label, value, icon: Icon }: { label: string; value: string; icon: typeof Activity }) {
  return <div className="rounded-xl border border-slate-800 bg-slate-900 p-4"><Icon size={18} className="mb-3 text-amber-300"/><p className="text-xs text-slate-400">{label}</p><p className="mt-1 break-words text-lg font-bold tabular-nums">{value}</p></div>;
}

function BorsaAnalytics() {
  const [raw, setRaw] = useState("");
  const [input, setInput] = useState<BistFinancialInput | null>(null);
  const [error, setError] = useState("");
  const [footnoteRaw, setFootnoteRaw] = useState("");
  const [footnoteError, setFootnoteError] = useState("");
  const [footnoteAnalysis, setFootnoteAnalysis] = useState<FootnoteAnalysis | null>(null);
  const [tab, setTab] = useState<Tab>("analysis");
  const [saved, setSaved] = useState<SavedCompany[]>([]);
  const analysis = useMemo(() => input ? analyzeBistCompany(input) : null, [input]);

  const runAnalysis = () => {
    setError("");
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!validateBistInput(parsed)) {
        setError("Veri şeması uygun değil. Zorunlu alanları, sayı türlerini ve kaynak bilgisini kontrol et.");
        return;
      }
      setInput(parsed);
      setFootnoteAnalysis(null);
    } catch {
      setError("JSON okunamadı. Virgül, tırnak ve sayı biçimlerini kontrol et.");
    }
  };

  const runFootnotes = () => {
    setFootnoteError("");
    try {
      const parsed: unknown = JSON.parse(footnoteRaw);
      if (!validateFootnoteReview(parsed)) {
        setFootnoteError("Dipnot verisi uygun değil. Şablondaki reviewedCategories ve findings alanlarını kontrol et.");
        return;
      }
      setFootnoteAnalysis(analyzeFootnotes(parsed));
    } catch {
      setFootnoteError("Dipnot JSON verisi okunamadı. JSON biçimini kontrol et.");
    }
  };

  const addToCompare = () => {
    if (!input || !analysis) return;
    setSaved((current) => current.some((item) => item.input.ticker.toUpperCase() === input.ticker.toUpperCase())
      ? current.map((item) => item.input.ticker.toUpperCase() === input.ticker.toUpperCase() ? { input, analysis, footnotes: footnoteAnalysis ?? undefined } : item)
      : [...current, { input, analysis, footnotes: footnoteAnalysis ?? undefined }]);
    setTab("compare");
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
          <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-200">BETA · Kaynaklı finansal araştırma</span>
        </div>
        <header className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-amber-300">KELTOŞ / EQUITY INTELLIGENCE</p>
          <h1 className="text-3xl font-black tracking-tight md:text-4xl">Borsa Analytics</h1>
          <p className="max-w-3xl text-sm leading-6 text-slate-400">Şirketleri yalnızca çarpanlarla değil; nakit üretimi, borç vadesi, bilanço dipnotları, muhasebe kalitesi ve yatırım geri dönüşüyle birlikte incele.</p>
        </header>

        <nav className="flex flex-wrap gap-2" aria-label="Borsa analiz bölümleri">
          {([
            ["analysis", "Finansal analiz", Calculator],
            ["footnotes", "Bilanço dipnotları", ClipboardList],
            ["compare", "Şirket karşılaştırma", GitCompareArrows],
          ] as const).map(([key, label, Icon]) => (
            <button key={key} onClick={() => setTab(key)} className={`inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold ${tab === key ? "border-amber-400 bg-amber-400/10 text-amber-200" : "border-slate-800 bg-slate-900 text-slate-400 hover:text-white"}`}>
              <Icon size={16}/>{label}
            </button>
          ))}
        </nav>

        {tab === "analysis" && (
          <div className="space-y-5">
            <section className="grid gap-3 md:grid-cols-3">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4"><Activity className="mb-3 text-amber-300"/><h2 className="font-bold">Finansal kalite</h2><p className="mt-1 text-sm text-slate-400">ROE, ROIC, kâr büyümesi ve nakit dönüşümü.</p></div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4"><Calculator className="mb-3 text-amber-300"/><h2 className="font-bold">Değerleme</h2><p className="mt-1 text-sm text-slate-400">F/K, PD/DD, FD/FAVÖK ve net borç/FAVÖK.</p></div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4"><ShieldCheck className="mb-3 text-amber-300"/><h2 className="font-bold">Risk kontrolü</h2><p className="mt-1 text-sm text-slate-400">Negatif serbest nakit akışı, kaldıraç ve veri kalitesi.</p></div>
            </section>
            <section className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(320px,.9fr)]">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
                <div className="mb-3 flex items-center justify-between gap-3"><div><h2 className="font-bold">Finansal veri girişi</h2><p className="mt-1 text-xs text-slate-400">KAP veya şirket raporundan doğrulanmış veriyi JSON olarak yapıştır.</p></div><FileSpreadsheet className="text-amber-300"/></div>
                <textarea value={raw} onChange={(e) => setRaw(e.target.value)} spellCheck={false} placeholder={JSON.stringify(template, null, 2)} className="min-h-[340px] w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-xs leading-5 text-slate-200 outline-none focus:border-amber-400"/>
                {error && <p role="alert" className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button onClick={() => setRaw(JSON.stringify(template, null, 2))} className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold hover:bg-slate-800">JSON şablonunu yükle</button>
                  <button onClick={runAnalysis} disabled={!raw.trim()} className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950 disabled:cursor-not-allowed disabled:opacity-40">Analizi çalıştır</button>
                </div>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
                <h2 className="font-bold">Veri güvenilirliği</h2><p className="mt-1 text-sm text-slate-400">Kaynak, dönem ve tarih olmadan hiçbir metrik doğrulanmış sayılmaz.</p>
                {input ? <div className="mt-4 space-y-3 text-sm">
                  <div className="rounded-xl bg-slate-950 p-3"><p className="text-xs text-slate-500">Şirket</p><p className="font-bold">{input.ticker} · {input.companyName}</p></div>
                  <div className="grid grid-cols-2 gap-2"><div className="rounded-xl bg-slate-950 p-3"><p className="text-xs text-slate-500">Dönem</p><p>{input.period}</p></div><div className="rounded-xl bg-slate-950 p-3"><p className="text-xs text-slate-500">Veri tarihi</p><p>{input.sourceDate}</p></div></div>
                  <div className="rounded-xl bg-slate-950 p-3"><p className="text-xs text-slate-500">Kaynak</p><p>{input.source}</p></div>
                  <button onClick={addToCompare} className="w-full rounded-lg border border-amber-400/40 px-4 py-2 text-sm font-semibold text-amber-200 hover:bg-amber-400/10">Karşılaştırma listesine ekle</button>
                </div> : <div className="mt-5 rounded-xl border border-dashed border-slate-700 p-5 text-center text-sm text-slate-500">Henüz analiz verisi yüklenmedi.</div>}
              </div>
            </section>
            {analysis && input && <section className="space-y-4">
              <div><h2 className="text-xl font-bold">Analiz sonucu · {input.ticker}</h2><p className="text-xs text-slate-400">Tutarlar TL; TTM alanları son dört çeyreği kapsamalıdır.</p></div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{metricCards.map((metric) => <MetricCard key={metric.label} {...metric}/>)}</div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
                <h3 className="flex items-center gap-2 font-bold"><AlertTriangle className="text-amber-300" size={18}/> Kontrol notları</h3>
                {analysis.flags.length ? <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-300">{analysis.flags.map((flag) => <li key={flag}>{flag}</li>)}</ul> : <p className="mt-3 text-sm text-slate-400">Tanımlı eşiklere takılan kontrol bulunmadı. Bu, şirketin risksiz olduğu anlamına gelmez.</p>}
                <h4 className="mt-5 font-semibold text-sm text-slate-300">Hesaplama sınırları</h4>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-500">{analysis.limitations.map((item) => <li key={item}>{item}</li>)}</ul>
              </div>
            </section>}
          </div>
        )}

        {tab === "footnotes" && (
          <section className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(320px,.9fr)]">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              <h2 className="font-bold">Dipnot inceleme kaydı</h2>
              <p className="mt-1 text-sm text-slate-400">İncelediğin KAP dipnotlarını aşağıdaki yapıda kaydet. Her bulguya rapor sayfası ve kanıt ekle.</p>
              <textarea value={footnoteRaw} onChange={(e) => setFootnoteRaw(e.target.value)} spellCheck={false} placeholder={JSON.stringify(footnoteTemplate, null, 2)} className="mt-4 min-h-[380px] w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-xs leading-5 text-slate-200 outline-none focus:border-amber-400"/>
              {footnoteError && <p role="alert" className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{footnoteError}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                <button onClick={() => setFootnoteRaw(JSON.stringify(footnoteTemplate, null, 2))} className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold hover:bg-slate-800">Dipnot şablonunu yükle</button>
                <button onClick={runFootnotes} disabled={!footnoteRaw.trim()} className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950 disabled:cursor-not-allowed disabled:opacity-40">Dipnotları analiz et</button>
              </div>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              <h2 className="font-bold">Kontrol listesi</h2><p className="mt-1 text-sm text-slate-400">İncelenen her başlığı reviewedCategories listesine ekle.</p>
              <ul className="mt-4 space-y-2">{FOOTNOTE_CATEGORIES.map((item) => <li key={item.id} className="flex items-start gap-2 text-sm text-slate-300"><span className="mt-1 inline-block h-2 w-2 rounded-full bg-amber-400"/>{item.label}</li>)}</ul>
              {footnoteAnalysis && <div className="mt-5 space-y-3 border-t border-slate-800 pt-4">
                <h3 className="font-semibold">İnceleme sonucu</h3>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className="rounded-lg bg-slate-950 p-3"><p className="text-slate-500">Tamamlanan başlık</p><strong>{footnoteAnalysis.reviewedCount}/{footnoteAnalysis.totalCategories} · %{footnoteAnalysis.completenessPct}</strong></div>
                  <div className="rounded-lg bg-slate-950 p-3"><p className="text-slate-500">Risk / fırsat</p><strong>{footnoteAnalysis.riskCount} / {footnoteAnalysis.opportunityCount}</strong></div>
                  <div className="rounded-lg bg-slate-950 p-3"><p className="text-slate-500">Yüksek risk</p><strong>{footnoteAnalysis.highCount}</strong></div>
                  <div className="rounded-lg bg-slate-950 p-3"><p className="text-slate-500">Kritik risk</p><strong>{footnoteAnalysis.criticalCount}</strong></div>
                </div>
                {footnoteAnalysis.evidenceGaps.length > 0 && <p className="rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-xs text-amber-200">Sayfa veya kanıt bilgisi eksik: {footnoteAnalysis.evidenceGaps.join(", ")}</p>}
                <ul className="space-y-2">{footnoteAnalysis.findings.map((finding) => <li key={finding.id} className="rounded-lg bg-slate-950 p-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><strong>{finding.title}</strong><span className="text-xs text-amber-200">{finding.severity.toUpperCase()} · {finding.direction.toUpperCase()}</span></div><p className="mt-1 text-xs text-slate-400">{finding.description}</p><p className="mt-2 text-xs text-slate-500">Sayfa: {finding.sourcePage || "Belirtilmedi"} · Kanıt: {finding.evidence || "Belirtilmedi"}</p></li>)}</ul>
              </div>}
            </div>
          </section>
        )}

        {tab === "compare" && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-xl font-bold">Şirket karşılaştırma masası</h2><p className="mt-1 text-sm text-slate-400">Finansal analiz sekmesinden şirket ekle. Veriler yalnızca bu oturumda tutulur.</p></div><button onClick={() => setSaved([])} disabled={!saved.length} className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 disabled:opacity-40">Listeyi temizle</button></div>
            {!saved.length ? <div className="rounded-2xl border border-dashed border-slate-700 p-10 text-center text-sm text-slate-500">Karşılaştırılacak şirket henüz eklenmedi.</div> : <div className="overflow-x-auto rounded-2xl border border-slate-800"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-slate-900 text-xs text-slate-400"><tr><th className="p-3">Şirket</th><th className="p-3">ROE</th><th className="p-3">ROIC</th><th className="p-3">F/K</th><th className="p-3">PD/DD</th><th className="p-3">FD/FAVÖK</th><th className="p-3">Net borç/FAVÖK</th><th className="p-3">FCF</th><th className="p-3">Dipnot riskleri</th></tr></thead><tbody>{saved.map((item) => <tr key={item.input.ticker} className="border-t border-slate-800"><td className="p-3"><strong>{item.input.ticker}</strong><div className="text-xs text-slate-500">{item.input.companyName}</div><div className="text-xs text-slate-600">{item.input.period}</div></td><td className="p-3">{pct(item.analysis.roe)}</td><td className="p-3">{pct(item.analysis.roic)}</td><td className="p-3">{multiple(item.analysis.pe)}</td><td className="p-3">{multiple(item.analysis.pb)}</td><td className="p-3">{multiple(item.analysis.evEbitda)}</td><td className="p-3">{multiple(item.analysis.netDebtEbitda)}</td><td className="p-3">{money(item.analysis.fcf)}</td><td className="p-3">{item.footnotes ? item.footnotes.riskCount : "İncelenmedi"}</td></tr>)}</tbody></table></div>}
            {saved.map((item) => <div key={item.input.ticker + "-flags"} className="rounded-xl border border-slate-800 bg-slate-900/70 p-4"><div className="flex justify-between gap-3"><strong>{item.input.ticker} · risk kontrolleri</strong><button onClick={() => setSaved((current) => current.filter((entry) => entry.input.ticker !== item.input.ticker))} className="text-xs text-slate-500 hover:text-red-300">Çıkar</button></div><ul className="mt-2 list-disc pl-5 text-xs text-slate-400">{item.analysis.flags.length ? item.analysis.flags.map((flag) => <li key={flag}>{flag}</li>) : <li>Otomatik eşik uyarısı yok.</li>}</ul></div>)}
          </section>
        )}

        <footer className="border-t border-slate-800 pt-4 text-xs leading-5 text-slate-500">KELTOŞ Borsa Analytics araştırma aracıdır. Bu sürüm manuel girilen verilerle çalışır; canlı BIST fiyatı ve otomatik KAP rapor çekimi bağlı değildir. Kaynak, dönem, sayfa ve veri tarihi doğrulanmadan sonuçlar yatırım kararı için kullanılmamalıdır. Yatırım danışmanlığı veya alım-satım emri değildir.</footer>
      </div>
    </main>
  );
}
