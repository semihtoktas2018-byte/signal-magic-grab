import { useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Activity, ArrowUpRight, BadgeCheck, BarChart3, Building2, ChevronDown,
  CircleDot, ClipboardList, FileUp, Gauge, GitCompareArrows, Landmark,
  LockKeyhole, Search, ShieldAlert, Sparkles, TrendingUp, Wallet,
} from "lucide-react";
import {
  validateBistInput,
  type BistAnalysis, type BistFinancialInput,
} from "@/lib/bist/financial";
import {
  validateFootnoteReview, FOOTNOTE_CATEGORIES,
  type FootnoteAnalysis, type FootnoteReview,
} from "@/lib/bist/footnotes";
import { runBistAnalysis, runBistFootnoteReview, listMyBistAnalyses, saveMyBistAnalysis } from "@/lib/api/bist.functions";
import { mapFinancialCsvRow, parseFinancialCsv } from "@/lib/bist/financial-csv";

type Section = "overview" | "company" | "footnotes" | "compare";
type CompanyRecord = {
  input: BistFinancialInput;
  analysis: BistAnalysis;
  footnotes?: FootnoteAnalysis;
};
type SavedAnalysis = {
  id: string;
  ticker: string;
  company_name: string;
  period: string;
  source: string;
  source_date: string;
  input_data: BistFinancialInput;
  analysis_data: BistAnalysis;
  created_at: string;
};

type CsvImportPreview = {
  fileName: string;
  rowCount: number;
  values: Record<string, number>;
  unmappedHeaders: string[];
  invalidNumbers: string[];
};

type ServerResult = {
  ticker: string;
  companyName: string;
  period: string;
  source: string;
  sourceDate: string;
  analysis: BistAnalysis;
  processedAt: string;
  mode: string;
};

const inputTemplate: BistFinancialInput = {
  ticker: "TICKER", companyName: "Şirket adı", period: "Son dört çeyrek (TTM)",
  source: "KAP finansal raporu / URL", sourceDate: "YYYY-AA-GG",
  marketPrice: 0, marketCap: 0, revenueTtm: 0, revenuePreviousTtm: 0,
  netIncomeTtm: 0, netIncomePreviousTtm: 0, equityCurrent: 0, equityPrevious: 0,
  operatingCashFlowTtm: 0, capexTtm: 0, netDebt: 0, ebitdaTtm: 0, ebitTtm: 0, taxRatePct: null,
};

type FormField = { key: keyof BistFinancialInput; label: string; placeholder?: string };

const companyFields: FormField[] = [
  { key: "ticker", label: "BIST kodu", placeholder: "THYAO" },
  { key: "companyName", label: "Şirket unvanı", placeholder: "Türk Hava Yolları A.O." },
  { key: "period", label: "Rapor dönemi", placeholder: "2026/09 TTM" },
  { key: "source", label: "Kaynak rapor / KAP bağlantısı", placeholder: "Rapor URL'si veya belge adı" },
  { key: "sourceDate", label: "Kaynak tarihi", placeholder: "YYYY-AA-GG" },
];

const financialFields: FormField[] = [
  { key: "marketPrice", label: "Hisse fiyatı (TL)" },
  { key: "marketCap", label: "Piyasa değeri (TL)" },
  { key: "revenueTtm", label: "Ciro · son 4 çeyrek (TL)" },
  { key: "revenuePreviousTtm", label: "Önceki 4 çeyrek ciro (TL)" },
  { key: "netIncomeTtm", label: "Net kâr · son 4 çeyrek (TL)" },
  { key: "netIncomePreviousTtm", label: "Önceki 4 çeyrek net kâr (TL)" },
  { key: "equityCurrent", label: "Cari dönem özkaynak (TL)" },
  { key: "equityPrevious", label: "Önceki dönem özkaynak (TL)" },
  { key: "operatingCashFlowTtm", label: "Faaliyet nakit akışı TTM (TL)" },
  { key: "capexTtm", label: "Yatırım harcaması / CAPEX (TL)" },
  { key: "netDebt", label: "Net borç (TL)" },
  { key: "ebitdaTtm", label: "FAVÖK TTM (TL)" },
  { key: "ebitTtm", label: "Esas faaliyet kârı / EBIT (TL)" },
  { key: "taxRatePct", label: "Vergi oranı (%) · kaynak rapordan doğrula" },
];

const initialFormValues: Record<keyof BistFinancialInput, string> = {
  ticker: "", companyName: "", period: "", source: "", sourceDate: "",
  marketPrice: "", marketCap: "", revenueTtm: "", revenuePreviousTtm: "",
  netIncomeTtm: "", netIncomePreviousTtm: "", equityCurrent: "", equityPrevious: "",
  operatingCashFlowTtm: "", capexTtm: "", netDebt: "", ebitdaTtm: "", ebitTtm: "","taxRatePct": "",
};

const footnoteTemplate: FootnoteReview = {
  reviewedCategories: [],
  findings: [],
  source: "KAP finansal raporu / URL",
  period: "2026/09",
  reviewedAt: "YYYY-AA-GG",
};

const money = (value: number) => new Intl.NumberFormat("tr-TR", {
  style: "currency", currency: "TRY", maximumFractionDigits: 0,
}).format(value);
const pct = (value: number | null) => value === null ? "—" : `%${value.toFixed(1)}`;
const multiple = (value: number | null) => value === null ? "—" : `${value.toFixed(2)}x`;

function Metric({ label, value, hint, icon: Icon, tone = "gold" }: {
  label: string; value: string; hint: string; icon: LucideIcon; tone?: "gold" | "green" | "blue";
}) {
  return (
    <article className="bt-card bt-metric">
      <div className={`bt-metric-icon ${tone}`}><Icon size={17}/></div>
      <div className="bt-muted bt-small">{label}</div>
      <div className="bt-metric-value">{value}</div>
      <div className="bt-muted bt-tiny">{hint}</div>
    </article>
  );
}

function EmptyPanel({ title, text, icon: Icon }: { title: string; text: string; icon: LucideIcon }) {
  return (
    <div className="bt-empty">
      <div className="bt-empty-icon"><Icon size={22}/></div>
      <h3>{title}</h3><p>{text}</p>
    </div>
  );
}

export function BorsaTerminal() {
  const [section, setSection] = useState<Section>("overview");
  const [raw, setRaw] = useState(JSON.stringify(inputTemplate, null, 2));
  const [formValues, setFormValues] = useState(initialFormValues);
  const [footnoteRaw, setFootnoteRaw] = useState(JSON.stringify(footnoteTemplate, null, 2));
  const [result, setResult] = useState<ServerResult | null>(null);
  const [analysedInput, setAnalysedInput] = useState<BistFinancialInput | null>(null);
  const [footnoteResult, setFootnoteResult] = useState<FootnoteAnalysis | null>(null);
  const [records, setRecords] = useState<CompanyRecord[]>([]);
  const [error, setError] = useState("");
  const [footnoteError, setFootnoteError] = useState("");
  const [busy, setBusy] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [csvImport, setCsvImport] = useState<CsvImportPreview | null>(null);
  const [csvApplied, setCsvApplied] = useState(false);
  const [savedAnalyses, setSavedAnalyses] = useState<SavedAnalysis[]>([]);
  const [historyBusy, setHistoryBusy] = useState(false);
  const [historyMessage, setHistoryMessage] = useState("");

  const nav: { id: Section; label: string; icon: LucideIcon }[] = [
    { id: "overview", label: "Genel bakış", icon: Gauge },
    { id: "company", label: "Şirket analizi", icon: Building2 },
    { id: "footnotes", label: "Bilanço dipnotları", icon: ClipboardList },
    { id: "compare", label: "Karşılaştırma", icon: GitCompareArrows },
  ];

  const metrics = useMemo(() => result ? [
    { label: "Özkaynak kârlılığı", value: pct(result.analysis.roe), hint: "ROE · dönem ortalaması", icon: TrendingUp, tone: "green" as const },
    { label: "Sermaye getirisi", value: pct(result.analysis.roic), hint: "ROIC · yaklaşık hesap", icon: Activity, tone: "gold" as const },
    { label: "Fiyat / kazanç", value: multiple(result.analysis.pe), hint: "F/K çarpanı", icon: BarChart3, tone: "blue" as const },
    { label: "Net borç / FAVÖK", value: multiple(result.analysis.netDebtEbitda), hint: "Kaldıraç göstergesi", icon: Wallet, tone: "gold" as const },
  ] : [], [result]);

  const runAnalysis = async () => {
    setError("");
    let parsed: unknown;
    try { parsed = JSON.parse(raw); } catch { setError("JSON biçimi okunamadı. Virgül ve tırnakları kontrol et."); return; }
    if (!validateBistInput(parsed)) { setError("Eksik veya hatalı alan var. Şirket, dönem, kaynak ve tüm sayısal alanlar zorunlu."); return; }
    setBusy(true);
    try {
      const response = await runBistAnalysis({ data: { payload: parsed } });
      setResult(response as ServerResult);
      setFormValues(Object.fromEntries(
        Object.entries(parsed as BistFinancialInput).map(([key, value]) => [key, String(value)]),
      ) as Record<keyof BistFinancialInput, string>);
      setAnalysedInput(parsed as BistFinancialInput);
      setFootnoteResult(null);
      setFootnoteError("");
      setSection("overview");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Sunucu analizi tamamlayamadı.");
    } finally { setBusy(false); }
  };

  const handleCsvFile = async (file?: File) => {
    if (!file) return;
    setError("");
    setCsvApplied(false);
    try {
      if (!file.name.toLocaleLowerCase("tr-TR").endsWith(".csv")) {
        throw new Error("Lütfen KAP veya finansal rapordan alınmış bir .csv dosyası seç.");
      }
      const parsed = parseFinancialCsv(await file.text());
      const mapped = mapFinancialCsvRow(parsed.rows[0]);
      setCsvImport({ fileName: file.name, rowCount: parsed.rows.length, values: mapped.values, unmappedHeaders: mapped.unmappedHeaders, invalidNumbers: mapped.invalidNumbers });
    } catch (cause) {
      setCsvImport(null);
      setError(cause instanceof Error ? cause.message : "CSV dosyası okunamadı.");
    }
  };

  const applyCsvImport = () => {
    if (!csvImport) return;
    const values = Object.fromEntries(Object.entries(csvImport.values).map(([key, value]) => [key, String(value)])) as Partial<Record<keyof BistFinancialInput, string>>;
    setFormValues((current) => ({ ...current, ...values }));
    setCsvApplied(true);
  };

  const updateFormValue = (key: keyof BistFinancialInput, value: string) => {
    setFormValues((current) => ({ ...current, [key]: value }));
  };

  const runFormAnalysis = async () => {
    setError("");
    const requiredText = companyFields.some((field) => !formValues[field.key].trim());
    const missingNumbers = financialFields.some((field) => field.key !== "taxRatePct" && !formValues[field.key].trim());
    if (requiredText || missingNumbers) {
      setError("Şirket, dönem, kaynak, tarih ve tüm finansal alanları doldur. Veri yoksa sıfır yerine rapordaki gerçek değeri gir.");
      return;
    }
    const numericKeys = new Set(financialFields.map((field) => field.key));
    const payload = Object.fromEntries(
      Object.entries(formValues).map(([key, value]) => [
        key,
        key === "taxRatePct" && !value.trim() ? null : numericKeys.has(key as keyof BistFinancialInput) ? Number(value) : value.trim(),
      ]),
    );
    if (!validateBistInput(payload)) {
      setError("Sayısal alanlardan biri geçersiz. Tutarları aynı para birimi ve ölçekte gir; CAPEX negatif olamaz, vergi oranı %0-%100 olmalı.");
      return;
    }
    setBusy(true);
    try {
      const response = await runBistAnalysis({ data: { payload } });
      setRaw(JSON.stringify(payload, null, 2));
      setResult(response as ServerResult);
      setAnalysedInput(payload as BistFinancialInput);
      setFootnoteResult(null);
      setFootnoteError("");
      setSection("overview");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Sunucu analizi tamamlayamadı.");
    } finally {
      setBusy(false);
    }
  };

  const runFootnotes = async () => {
    setFootnoteError("");
    let parsed: unknown;
    try { parsed = JSON.parse(footnoteRaw); } catch { setFootnoteError("Dipnot JSON biçimi okunamadı."); return; }
    if (!validateFootnoteReview(parsed)) { setFootnoteError("Dipnot verisi geçersiz. Kategori, kanıt ve sayfa alanlarını kontrol et."); return; }
    setBusy(true);
    try {
      const response = await runBistFootnoteReview({ data: { payload: parsed } });
      setFootnoteResult(response.analysis);
      setRecords((current) => current.map((item) => item.input.ticker === result?.ticker
        ? { ...item, footnotes: response.analysis } : item));
    } catch (cause) {
      setFootnoteError(cause instanceof Error ? cause.message : "Dipnot incelemesi tamamlanamadı.");
    } finally { setBusy(false); }
  };

  const saveAnalysisToHistory = async () => {
    if (!analysedInput || !result) return;
    setHistoryBusy(true);
    setHistoryMessage("");
    try {
      const saved = await saveMyBistAnalysis({ data: { payload: analysedInput } }) as SavedAnalysis;
      setSavedAnalyses((current) => [saved, ...current.filter((item) => item.id !== saved.id)]);
      setHistoryMessage("Analiz kişisel geçmişine güvenli şekilde kaydedildi.");
    } catch (cause) {
      setHistoryMessage(cause instanceof Error ? cause.message : "Kayıt başarısız. Giriş yaptığını kontrol et.");
    } finally {
      setHistoryBusy(false);
    }
  };

  const loadMyHistory = async () => {
    setHistoryBusy(true);
    setHistoryMessage("");
    try {
      const rows = await listMyBistAnalyses() as SavedAnalysis[];
      setSavedAnalyses(rows);
      setHistoryMessage(rows.length ? `${rows.length} kayıt yüklendi.` : "Henüz kayıtlı analiz yok.");
    } catch (cause) {
      setHistoryMessage(cause instanceof Error ? cause.message : "Geçmiş alınamadı. Giriş yaptığını kontrol et.");
    } finally {
      setHistoryBusy(false);
    }
  };

  const openSavedAnalysis = (saved: SavedAnalysis) => {
    const input = saved.input_data;
    const analysis = saved.analysis_data;
    setAnalysedInput(input);
    setResult({
      ticker: saved.ticker,
      companyName: saved.company_name,
      period: saved.period,
      source: saved.source,
      sourceDate: saved.source_date,
      analysis,
      processedAt: saved.created_at,
      mode: "saved-history",
    });
    setRaw(JSON.stringify(input, null, 2));
    setFormValues(Object.fromEntries(
      Object.entries(input).map(([key, value]) => [key, String(value)]),
    ) as Record<keyof BistFinancialInput, string>);
    setSection("overview");
  };

  const saveForCompare = () => {
    if (!result || !analysedInput) return;
    // Save the exact input snapshot that produced this server result.
    // The editable JSON may have changed after the last analysis run.
    const input = analysedInput;
    setRecords((current) => current.some((item) => item.input.ticker.toUpperCase() === input.ticker.toUpperCase())
      ? current.map((item) => item.input.ticker.toUpperCase() === input.ticker.toUpperCase()
        ? { input, analysis: result.analysis, footnotes: footnoteResult ?? item.footnotes } : item)
      : [...current, { input, analysis: result.analysis, footnotes: footnoteResult ?? undefined }]);
    setSection("compare");
  };

  const openCompany = () => {
    setSection("company");
    setMobileMenu(false);
  };

  return (
    <div className="bterminal">
      <style>{`
        .bterminal{--bt-bg:#070b12;--bt-panel:rgba(15,22,34,.82);--bt-panel2:#111b2a;--bt-line:rgba(159,181,214,.13);--bt-text:#edf3ff;--bt-muted:#8292aa;--bt-gold:#e8bd68;--bt-green:#52d6a0;--bt-blue:#78aefb;position:relative;isolation:isolate;min-height:100vh;overflow:hidden;background:radial-gradient(ellipse at 50% -20%,rgba(38,83,135,.28),transparent 52%),linear-gradient(145deg,#070b12 0%,#0a1220 52%,#070b12 100%);color:var(--bt-text);font-family:Manrope,system-ui,sans-serif}
        .bterminal:before,.bterminal:after{content:"";position:fixed;z-index:-1;pointer-events:none;border-radius:50%;filter:blur(1px);opacity:.45}
        .bterminal:before{width:48vw;height:48vw;min-width:360px;min-height:360px;top:-22vw;right:-12vw;background:radial-gradient(circle,rgba(39,121,185,.22),transparent 68%);animation:bt-float 19s ease-in-out infinite alternate}
        .bterminal:after{width:42vw;height:42vw;min-width:320px;min-height:320px;bottom:-24vw;left:-14vw;background:radial-gradient(circle,rgba(191,144,65,.14),transparent 70%);animation:bt-float 23s ease-in-out infinite alternate-reverse}
        .bt-grid{position:fixed;inset:0;z-index:-1;pointer-events:none;opacity:.22;background-image:linear-gradient(rgba(127,161,207,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(127,161,207,.07) 1px,transparent 1px);background-size:56px 56px;mask-image:linear-gradient(to bottom,black,transparent 90%)}
        .bt-sweep{position:fixed;z-index:-1;pointer-events:none;top:0;left:-40%;width:35%;height:100%;transform:skewX(-18deg);background:linear-gradient(90deg,transparent,rgba(105,158,220,.035),transparent);animation:bt-sweep 18s linear infinite}
        @keyframes bt-float{from{transform:translate3d(-2%,0,0) scale(.96)}to{transform:translate3d(7%,9%,0) scale(1.08)}}
        @keyframes bt-sweep{0%{left:-40%}100%{left:130%}}
        @keyframes bt-pulse{0%,100%{opacity:.5;box-shadow:0 0 0 0 rgba(82,214,160,.15)}50%{opacity:1;box-shadow:0 0 0 6px rgba(82,214,160,0)}}
        @keyframes bt-dash{to{stroke-dashoffset:-120}}
        .bt-layout{display:grid;grid-template-columns:248px minmax(0,1fr);max-width:1600px;margin:auto;min-height:100vh;padding:22px;gap:22px}
        .bt-sidebar{position:sticky;top:22px;height:calc(100vh - 44px);display:flex;flex-direction:column;padding:20px 14px;border:1px solid var(--bt-line);border-radius:22px;background:rgba(8,14,23,.78);backdrop-filter:blur(18px)}
        .bt-brand{display:flex;align-items:center;gap:12px;padding:4px 8px 24px;border-bottom:1px solid var(--bt-line)}
        .bt-brand-mark{display:grid;place-items:center;width:40px;height:40px;border-radius:13px;background:linear-gradient(145deg,#d8b36a,#8d6c35);color:#10151d;box-shadow:0 8px 28px rgba(214,174,94,.2)}
        .bt-brand strong{display:block;font-size:14px;letter-spacing:.12em}.bt-brand span{display:block;margin-top:3px;color:var(--bt-muted);font-size:10px;letter-spacing:.16em}
        .bt-nav-label{margin:24px 10px 10px;color:#5f718a;font-size:9px;font-weight:800;letter-spacing:.18em;text-transform:uppercase}
        .bt-nav{display:grid;gap:5px}
        .bt-nav a{display:flex;align-items:center;gap:12px;width:100%;padding:12px 11px;border:1px solid transparent;border-radius:12px;background:transparent;color:#93a2b7;text-align:left;text-decoration:none;font-size:12px;font-weight:700;cursor:pointer;transition:.2s}
        .bt-nav a:hover{background:rgba(255,255,255,.035);color:#edf3ff}
        .bt-nav a.active{border-color:rgba(120,174,251,.22);background:linear-gradient(100deg,rgba(120,174,251,.13),rgba(120,174,251,.035));color:#b9d5ff}
        .bt-nav button{display:flex;align-items:center;gap:12px;width:100%;padding:12px 11px;border:1px solid transparent;border-radius:12px;background:transparent;color:#93a2b7;text-align:left;font-size:12px;font-weight:700;cursor:pointer;transition:.2s}
        .bt-nav button:hover{background:rgba(255,255,255,.035);color:#edf3ff}
        .bt-nav button.active{border-color:rgba(232,189,104,.2);background:linear-gradient(100deg,rgba(232,189,104,.13),rgba(232,189,104,.035));color:#f1d59d}
        .bt-sidebar-bottom{margin-top:auto;padding:14px 10px 4px;border-top:1px solid var(--bt-line)}
        .bt-secure{display:flex;align-items:center;gap:8px;color:#8fa0b7;font-size:10px}.bt-secure svg{color:var(--bt-green)}
        .bt-sidebar-note{margin-top:9px;color:#586981;font-size:9px;line-height:1.6}
        .bt-main{min-width:0;padding:4px 4px 36px}
        .bt-topbar{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:28px}
        .bt-breadcrumb{color:var(--bt-muted);font-size:11px}.bt-breadcrumb b{color:#dbe6f7;font-weight:700}
        .bt-top-actions{display:flex;align-items:center;gap:9px}
        .bt-status{display:flex;align-items:center;gap:8px;padding:8px 11px;border:1px solid rgba(82,214,160,.17);border-radius:999px;background:rgba(82,214,160,.055);color:#9de8c8;font-size:10px;font-weight:700}
        .bt-dot{width:6px;height:6px;border-radius:50%;background:var(--bt-green);animation:bt-pulse 2s infinite}
        .bt-top-chip{padding:8px 11px;border:1px solid var(--bt-line);border-radius:999px;color:#91a2bb;font-size:10px}
        .bt-mobile-toggle{display:none;border:1px solid var(--bt-line);border-radius:10px;background:var(--bt-panel);color:var(--bt-text);padding:8px}
        .bt-heading{display:flex;justify-content:space-between;align-items:flex-end;gap:20px;margin-bottom:23px}
        .bt-eyebrow{display:flex;align-items:center;gap:8px;color:var(--bt-gold);font-size:9px;font-weight:800;letter-spacing:.2em;text-transform:uppercase}
        .bt-heading h1{margin:10px 0 7px;font-size:clamp(26px,3.4vw,42px);font-weight:800;letter-spacing:-.055em;line-height:1.05}
        .bt-heading p{max-width:660px;margin:0;color:var(--bt-muted);font-size:12px;line-height:1.8}
        .bt-heading-action{display:flex;align-items:center;gap:8px;white-space:nowrap}
        .bt-button{display:inline-flex;align-items:center;justify-content:center;gap:8px;border:1px solid var(--bt-line);border-radius:11px;padding:10px 13px;background:rgba(255,255,255,.035);color:#d9e5f7;font-size:11px;font-weight:800;cursor:pointer;transition:.2s}
        .bt-button:hover{border-color:rgba(232,189,104,.35);background:rgba(232,189,104,.08)}
        .bt-button.primary{border-color:#d2a957;background:linear-gradient(135deg,#e7c47c,#bb9146);color:#111722;box-shadow:0 7px 22px rgba(184,137,57,.16)}
        .bt-button:disabled{opacity:.45;cursor:not-allowed}
        .bt-grid-4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
        .bt-card{border:1px solid var(--bt-line);border-radius:17px;background:linear-gradient(145deg,rgba(18,28,43,.9),rgba(12,19,30,.86));box-shadow:0 16px 42px rgba(0,0,0,.12);backdrop-filter:blur(12px)}
        .bt-metric{padding:17px;min-width:0}
        .bt-metric-icon{display:grid;place-items:center;width:31px;height:31px;margin-bottom:15px;border-radius:10px;background:rgba(232,189,104,.1);color:var(--bt-gold)}
        .bt-metric-icon.green{background:rgba(82,214,160,.1);color:var(--bt-green)}.bt-metric-icon.blue{background:rgba(120,174,251,.1);color:var(--bt-blue)}
        .bt-small{font-size:10px}.bt-tiny{font-size:9px}.bt-muted{color:var(--bt-muted)}
        .bt-metric-value{overflow:hidden;margin:6px 0 5px;color:#f4f7fd;font-family:"JetBrains Mono",monospace;font-size:clamp(18px,2vw,25px);font-weight:700;letter-spacing:-.05em;text-overflow:ellipsis}
        .bt-section-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:26px 0 13px}
        .bt-section-head h2{margin:0;font-size:14px;font-weight:800;letter-spacing:-.02em}.bt-section-head p{margin:4px 0 0;color:var(--bt-muted);font-size:10px}
        .bt-two-col{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(260px,.75fr);gap:13px}
        .bt-panel{padding:18px}
        .bt-panel-title{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:15px}
        .bt-panel-title h3{margin:0;font-size:12px;font-weight:800}.bt-panel-title span{color:var(--bt-muted);font-size:9px}
        .bt-chart{position:relative;min-height:170px;overflow:hidden;border-radius:12px;background:linear-gradient(180deg,rgba(105,158,220,.055),transparent)}
        .bt-chart svg{width:100%;height:170px;overflow:visible}
        .bt-chart-line{fill:none;stroke:#8eb9ef;stroke-width:2;stroke-linecap:round;stroke-dasharray:7 8;animation:bt-dash 18s linear infinite}
        .bt-chart-glow{fill:none;stroke:rgba(119,174,239,.2);stroke-width:12;filter:blur(7px)}
        .bt-chart-label{position:absolute;bottom:8px;left:12px;color:#62738c;font-size:9px}
        .bt-info-list{display:grid;gap:9px}
        .bt-info-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid rgba(159,181,214,.08);font-size:10px}
        .bt-info-row:last-child{border-bottom:0}.bt-info-row strong{color:#dfe9f8;font-family:"JetBrains Mono",monospace;font-size:10px}
        .bt-empty{display:grid;justify-items:center;gap:8px;min-height:180px;align-content:center;padding:22px;text-align:center;border:1px dashed rgba(159,181,214,.18);border-radius:15px;background:rgba(4,9,16,.22)}
        .bt-empty-icon{display:grid;place-items:center;width:42px;height:42px;border:1px solid rgba(232,189,104,.18);border-radius:13px;background:rgba(232,189,104,.07);color:var(--bt-gold)}
        .bt-empty h3{margin:3px 0 0;font-size:12px}.bt-empty p{max-width:360px;margin:0;color:var(--bt-muted);font-size:10px;line-height:1.7}
        .bt-editor{margin-top:14px;border:1px solid var(--bt-line);border-radius:15px;background:rgba(7,12,20,.55);overflow:hidden}
        .bt-editor summary{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px;cursor:pointer;list-style:none;color:#dce7f7;font-size:11px;font-weight:800}
        .bt-editor summary::-webkit-details-marker{display:none}.bt-editor-body{padding:0 16px 16px}
        .bt-editor textarea{display:block;width:100%;min-height:260px;resize:vertical;border:1px solid var(--bt-line);border-radius:10px;background:#080e17;padding:12px;color:#c6d6ed;font:10px/1.65 "JetBrains Mono",monospace;outline:none}
        .bt-editor textarea:focus{border-color:rgba(232,189,104,.5)}
        .bt-editor-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
        .bt-form-block{margin:14px 0;padding:17px;border:1px solid var(--bt-line);border-radius:15px;background:rgba(7,12,20,.55)}
        .bt-form-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
        .bt-form-grid.five{grid-template-columns:repeat(2,minmax(0,1fr))}
        .bt-field{display:grid;gap:6px;min-width:0;color:#9aaac0;font-size:10px;font-weight:700}
        .bt-field input{width:100%;min-width:0;border:1px solid var(--bt-line);border-radius:9px;background:#080e17;padding:10px;color:#e3ecf9;font:11px "JetBrains Mono",monospace;outline:none}
        .bt-field input:focus{border-color:rgba(232,189,104,.5)}
        .bt-form-caption{margin:0 0 12px;color:var(--bt-muted);font-size:10px;line-height:1.7}
        .bt-error{margin-top:10px;padding:10px 12px;border:1px solid rgba(248,113,113,.22);border-radius:10px;background:rgba(248,113,113,.07);color:#ffb3b3;font-size:10px}
        .bt-company-banner{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:17px 19px;margin-bottom:14px}
        .bt-company-name{display:flex;align-items:center;gap:12px}.bt-company-symbol{display:grid;place-items:center;width:42px;height:42px;border:1px solid rgba(232,189,104,.22);border-radius:13px;background:rgba(232,189,104,.09);color:var(--bt-gold);font-size:12px;font-weight:900}
        .bt-company-name h2{margin:0;font-size:14px}.bt-company-name p{margin:4px 0 0;color:var(--bt-muted);font-size:9px}
        .bt-source{display:flex;align-items:center;gap:6px;color:#9fe5c6;font-size:9px}
        .bt-alert{display:flex;align-items:flex-start;gap:9px;padding:11px 13px;margin-top:9px;border:1px solid rgba(232,189,104,.16);border-radius:11px;background:rgba(232,189,104,.055);color:#dfc58f;font-size:10px;line-height:1.6}
        .bt-alert.red{border-color:rgba(248,113,113,.2);background:rgba(248,113,113,.05);color:#f2aaaa}
        .bt-table-wrap{overflow:auto;border:1px solid var(--bt-line);border-radius:14px}
        .bt-table{width:100%;min-width:760px;border-collapse:collapse;text-align:left;font-size:10px}
        .bt-table th{padding:12px;background:rgba(255,255,255,.025);color:#8495ad;font-size:9px;font-weight:800;letter-spacing:.06em}
        .bt-table td{padding:13px 12px;border-top:1px solid rgba(159,181,214,.08);color:#d8e4f4;font-family:"JetBrains Mono",monospace}
        .bt-table td:first-child{font-family:Manrope,system-ui,sans-serif;font-weight:800}
        .bt-footnote-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
        .bt-footnote-item{display:flex;align-items:center;gap:9px;padding:11px;border:1px solid rgba(159,181,214,.1);border-radius:11px;background:rgba(255,255,255,.02);color:#b5c4d8;font-size:10px}
        .bt-footnote-item svg{flex:none;color:var(--bt-gold)}
        .bt-footer{display:flex;justify-content:space-between;gap:15px;margin-top:25px;padding-top:14px;border-top:1px solid var(--bt-line);color:#596b84;font-size:9px;line-height:1.7}
        @media(max-width:1100px){.bt-layout{grid-template-columns:210px minmax(0,1fr);padding:15px;gap:15px}.bt-grid-4{grid-template-columns:repeat(2,minmax(0,1fr))}}
        @media(max-width:760px){.bt-form-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.bt-layout{display:block;padding:12px}.bt-sidebar{position:fixed;z-index:20;top:10px;left:10px;bottom:10px;width:min(280px,calc(100vw - 40px));height:auto;transform:translateX(-120%);transition:transform .25s ease;box-shadow:20px 0 50px rgba(0,0,0,.45)}.bt-sidebar.open{transform:translateX(0)}.bt-mobile-toggle{display:inline-flex}.bt-topbar{margin-bottom:21px}.bt-heading{align-items:flex-start;flex-direction:column}.bt-heading-action{width:100%}.bt-heading-action .bt-button{flex:1}.bt-two-col{grid-template-columns:1fr}.bt-company-banner{align-items:flex-start;flex-direction:column}.bt-footnote-list{grid-template-columns:1fr}.bt-footer{flex-direction:column}.bt-status{font-size:9px}.bt-top-chip{display:none}}
        @media(max-width:420px){.bt-form-grid,.bt-form-grid.five{grid-template-columns:1fr}.bt-grid-4{grid-template-columns:1fr 1fr;gap:8px}.bt-metric{padding:12px}.bt-metric-value{font-size:17px}.bt-heading h1{font-size:28px}.bt-topbar{gap:7px}.bt-status{padding:7px 8px}.bt-panel{padding:13px}}
        @media(prefers-reduced-motion:reduce){.bterminal:before,.bterminal:after,.bt-sweep,.bt-chart-line,.bt-dot{animation:none!important}}
      `}</style>
      <div className="bt-grid"/><div className="bt-sweep"/>
      <div className="bt-layout">
        <aside className={`bt-sidebar ${mobileMenu ? "open" : ""}`}>
          <div className="bt-brand">
            <div className="bt-brand-mark"><Landmark size={20}/></div>
            <div><strong>KELTOŞ</strong><span>MARKET INTELLIGENCE</span></div>
          </div>
          <div className="bt-nav-label">Piyasa modülleri</div>
          <nav className="bt-nav">
            <a href="/" >Genel kontrol merkezi</a>
            <a href="/signals">Kripto · Sinyal terminali</a>
            <a href="/performance">Kripto · Performans</a>
            <a href="/whale">Kripto · Whale Radar</a>
            <a href="/radar">Kripto · Piyasa röntgeni</a>
            <a href="/exchange">Kripto · Borsa karşılaştırma</a>
            <a href="/borsa" className="active" aria-current="page">BIST · Hisse analizi</a>
          </nav>
          <div className="bt-nav-label">BIST araştırma araçları</div>
          <nav className="bt-nav">
            {nav.map((item) => {
              const Icon = item.icon;
              return <button key={item.id} className={section === item.id ? "active" : ""} onClick={() => { setSection(item.id); setMobileMenu(false); }}>
                <Icon size={16}/>{item.label}{section === item.id && <ArrowUpRight size={13} style={{ marginLeft: "auto" }}/>}
              </button>;
            })}
          </nav>
          <div className="bt-sidebar-bottom">
            <div className="bt-secure"><LockKeyhole size={13}/> Kaynak kontrollü analiz</div>
            <p className="bt-sidebar-note">Veri doğruluğu ve rapor kaynağı, analiz skorundan önce gelir.</p>
          </div>
        </aside>

        <main className="bt-main">
          <header className="bt-topbar">
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <button className="bt-mobile-toggle" aria-label="Menüyü aç" onClick={() => setMobileMenu((value) => !value)}><CircleDot size={16}/></button>
              <div className="bt-breadcrumb">KELTOŞ <span style={{ opacity: .45 }}> / </span><b>{nav.find((item) => item.id === section)?.label}</b></div>
            </div>
            <div className="bt-top-actions"><span className="bt-status"><i className="bt-dot"/> ANALİZ MOTORU HAZIR</span><span className="bt-top-chip">BIST · TÜRKİYE</span></div>
          </header>

          <section className="bt-heading">
            <div>
              <div className="bt-eyebrow"><Sparkles size={12}/> Equity research workspace</div>
              <h1>{section === "overview" ? "Piyasayı değil, şirketi oku." : nav.find((item) => item.id === section)?.label}</h1>
              <p>{section === "overview" ? "Finansal kaliteyi, nakit üretimini, değerlemeyi ve bilanço dipnotlarını tek araştırma akışında birleştir." : section === "company" ? "Kaynağı belli finansal veriyi analiz et; oranları ve riskleri aynı ekranda incele." : section === "footnotes" ? "Bilanço rakamlarının arkasındaki riskleri ve fırsatları belge kanıtıyla kaydet." : "Şirketleri aynı dönem ve aynı yöntemle karşılaştır."}</p>
            </div>
            <div className="bt-heading-action">
              <button className="bt-button" onClick={openCompany}><Search size={14}/> Şirket analizi</button>
              <button className="bt-button primary" onClick={() => { setSection("company"); document.getElementById("bt-financial-form")?.scrollIntoView({ behavior: "smooth", block: "center" }); }}><FileUp size={14}/> Veri girişi</button>
            </div>
          </section>

          {section === "overview" && <>
            <div className="bt-grid-4">
              <Metric label="Analiz edilen şirket" value={result ? "01" : "00"} hint="Bu oturumdaki son analiz" icon={Building2}/>
              <Metric label="Dipnot incelemesi" value={footnoteResult ? `%${footnoteResult.completenessPct}` : "—"} hint="Kontrol listesi tamamlanma" icon={ClipboardList} tone="blue"/>
              <Metric label="Karşılaştırma listesi" value={String(records.length).padStart(2,"0")} hint="Kaydedilen şirket" icon={GitCompareArrows} tone="green"/>
              <Metric label="Veri bağlantısı" value="MANUEL" hint="Canlı BIST/KAP akışı bağlı değil" icon={LockKeyhole}/>
            </div>
            <div className="bt-section-head"><div><h2>Araştırma özeti</h2><p>Son işlem ve doğrulama durumu</p></div><span className="bt-muted bt-tiny">Gerçek zamanlı piyasa verisi gösterilmez</span></div>
            <div className="bt-two-col">
              <section className="bt-card bt-panel">
                <div className="bt-panel-title"><h3>Finansal görünüm</h3><span>Şirket verisi girildiğinde oluşur</span></div>
                {result ? <div className="bt-chart">
                  <svg viewBox="0 0 600 170" preserveAspectRatio="none" aria-label="Finansal analiz görseli">
                    <path d="M0 130 C45 124 58 92 100 101 S155 139 196 88 S260 104 300 72 S360 91 405 52 S468 81 510 41 S560 48 600 18" className="bt-chart-glow"/>
                    <path d="M0 130 C45 124 58 92 100 101 S155 139 196 88 S260 104 300 72 S360 91 405 52 S468 81 510 41 S560 48 600 18" className="bt-chart-line"/>
                  </svg><span className="bt-chart-label">Şematik görsel · piyasa fiyat grafiği değildir</span>
                </div> : <EmptyPanel title="Henüz analiz verisi yok" text="Bir şirketin finansal raporundan doğrulanmış verileri yükleyerek araştırma panelini başlat." icon={BarChart3}/>}
              </section>
              <section className="bt-card bt-panel">
                <div className="bt-panel-title"><h3>Sistem durumu</h3><span>Bağlantı ve kapsam</span></div>
                <div className="bt-info-list">
                  <div className="bt-info-row"><span>Finansal hesaplama</span><strong style={{color:"var(--bt-green)"}}>HAZIR</strong></div>
                  <div className="bt-info-row"><span>Sunucu doğrulaması</span><strong style={{color:"var(--bt-green)"}}>AKTİF</strong></div>
                  <div className="bt-info-row"><span>KAP belge çekimi</span><strong>BAĞLI DEĞİL</strong></div>
                  <div className="bt-info-row"><span>Canlı BIST fiyatı</span><strong>BAĞLI DEĞİL</strong></div>
                  <div className="bt-info-row"><span>Kalıcı analiz arşivi</span><strong style={{color:"var(--bt-green)"}}>KULLANICI HESABIYLA</strong></div>
                </div>
              </section>
            </div>
            {result && <><div className="bt-section-head"><div><h2>Son analiz · {result.ticker}</h2><p>{result.companyName} · {result.period}</p></div><div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button className="bt-button" disabled={historyBusy} onClick={saveAnalysisToHistory}>{historyBusy ? "Kaydediliyor…" : "Kişisel geçmişe kaydet"}</button><button className="bt-button" onClick={saveForCompare}>Karşılaştırmaya ekle <ArrowUpRight size={13}/></button></div></div>{historyMessage && <div className="bt-alert"><LockKeyhole size={14}/>{historyMessage}</div>}<div className="bt-grid-4">{metrics.map((item) => <Metric key={item.label} {...item}/>)}</div></>}
            <div className="bt-alert"><ShieldAlert size={15}/> Bu terminal şu anda manuel kaynaklı verilerle çalışır. Canlı piyasa akışı, otomatik KAP indirme ve kalıcı kullanıcı arşivi henüz etkin değildir.</div>
          </>}

          {section === "company" && <>
            {result ? <div className="bt-card bt-company-banner">
              <div className="bt-company-name"><div className="bt-company-symbol">{result.ticker.slice(0,4)}</div><div><h2>{result.companyName} <span className="bt-muted">({result.ticker})</span></h2><p>{result.period} · {result.source} · {result.sourceDate}</p></div></div>
              <div className="bt-source"><BadgeCheck size={14}/> Sunucuda hesaplandı</div>
            </div> : <div className="bt-card bt-panel" style={{marginBottom:14}}><div className="bt-panel-title"><h3>Şirket verisi bekleniyor</h3><span>Kaynak zorunlu</span></div><p className="bt-muted bt-small">Yukarıdaki finansal veri formunu doldur. İleri düzey kullanıcılar için JSON girişi de aşağıda bulunur.</p></div>}
            {result && <div className="bt-grid-4">{metrics.map((item) => <Metric key={item.label} {...item}/>)}</div>}
            {result && <div className="bt-two-col" style={{marginTop:14}}>
              <div className="bt-card bt-panel"><div className="bt-panel-title"><h3>Performans ve nakit akışı</h3><span>Hesaplanan metrikler</span></div><div className="bt-info-list">
                <div className="bt-info-row"><span>PD/DD</span><strong>{multiple(result.analysis.pb)}</strong></div>
                <div className="bt-info-row"><span>FD/FAVÖK</span><strong>{multiple(result.analysis.evEbitda)}</strong></div>
                <div className="bt-info-row"><span>Serbest nakit akışı</span><strong>{money(result.analysis.fcf)}</strong></div>
                <div className="bt-info-row"><span>FCF marjı</span><strong>{pct(result.analysis.fcfMargin)}</strong></div>
                <div className="bt-info-row"><span>Faaliyet nakdi / net kâr</span><strong>{multiple(result.analysis.cashConversion)}</strong></div>
                <div className="bt-info-row"><span>Ciro büyümesi</span><strong>{pct(result.analysis.revenueGrowth)}</strong></div>
                <div className="bt-info-row"><span>Net kâr büyümesi</span><strong>{pct(result.analysis.netIncomeGrowth)}</strong></div>
              </div></div>
              <div className="bt-card bt-panel"><div className="bt-panel-title"><h3>Risk kontrolü</h3><span>{result.analysis.flags.length} uyarı</span></div>
                {result.analysis.flags.length ? result.analysis.flags.map((flag) => <div className="bt-alert red" key={flag}><ShieldAlert size={14}/>{flag}</div>) : <div className="bt-alert"><BadgeCheck size={14}/> Tanımlı otomatik eşik uyarısı yok. Bu, şirketin risksiz olduğu anlamına gelmez.</div>}
                <div className="bt-muted bt-tiny" style={{marginTop:12}}>ROIC yaklaşık yöntemle hesaplanır. Enflasyon muhasebesi, tek seferlik kalemler ve konsolidasyon ayrıca incelenmelidir.</div>
              </div>
            </div>}
            <section id="bt-financial-form" className="bt-form-block">
              <div className="bt-panel-title"><h3>Şirket finansal verileri</h3><span>Kaynak gösterilmesi zorunlu</span></div>
              <p className="bt-form-caption">Raporundaki tutarları gir. Bütün parasal değerler TL ve aynı ölçekle yazılmalı. TTM alanları son dört çeyreğin toplamını ifade eder. Veri uydurma veya tahmin girme.</p>
              <div className="bt-card bt-panel" style={{marginBottom:14,borderColor:"rgba(120,174,251,.22)"}}>
                <div className="bt-panel-title"><h3>KAP CSV dosyasından veri aktar</h3><span>Önce kontrol · sonra uygula</span></div>
                <p className="bt-muted bt-small" style={{lineHeight:1.7,marginTop:0}}>CSV dosyasının ilk veri satırı okunur. Tanınan finansal alanlar aşağıda gösterilir; şirket kodu, dönem, kaynak, piyasa fiyatı ve eksik kalemler ayrıca girilmelidir.</p>
                <label className="bt-button" style={{display:"inline-flex",cursor:"pointer"}}><FileUp size={14}/> CSV dosyası seç<input type="file" accept=".csv,text/csv" style={{display:"none"}} onChange={(event) => { void handleCsvFile(event.target.files?.[0]); event.currentTarget.value = ""; }}/></label>
                {csvImport && <div style={{marginTop:14,display:"grid",gap:10}}>
                  <div className="bt-info-row"><span>Dosya / okunan satır</span><strong>{csvImport.fileName} · {csvImport.rowCount}</strong></div>
                  <div className="bt-muted bt-small">Eşleşen alanlar: {Object.keys(csvImport.values).length ? Object.keys(csvImport.values).map((key) => financialFields.find((field) => field.key === key)?.label ?? key).join(" · ") : "Tanınan finansal alan bulunamadı."}</div>
                  {csvImport.invalidNumbers.length > 0 && <div className="bt-alert red"><ShieldAlert size={14}/> Sayıya çevrilemeyen alanlar: {csvImport.invalidNumbers.join(", ")}. Bu alanlar aktarılmadı.</div>}
                  {csvImport.unmappedHeaders.length > 0 && <div className="bt-alert"><ShieldAlert size={14}/> Tanınmayan sütunlar: {csvImport.unmappedHeaders.join(", ")}</div>}
                  {csvImport.rowCount > 1 && <div className="bt-alert">Dosyada {csvImport.rowCount} veri satırı var. Güvenli aktarım için yalnızca ilk satır önizleniyor; diğer satırlar otomatik aktarılmadı.</div>}
                  <div className="bt-editor-actions"><button className="bt-button" type="button" onClick={() => { setCsvImport(null); setCsvApplied(false); }}>Önizlemeyi temizle</button><button className="bt-button primary" type="button" disabled={Object.keys(csvImport.values).length === 0} onClick={applyCsvImport}>Eşleşen alanları forma aktar</button></div>
                  {csvApplied && <div className="bt-alert"><BadgeCheck size={14}/> Eşleşen değerler forma aktarıldı. Analiz başlamadı; eksik alanları ve kaynak bilgilerini kontrol et.</div>}
                </div>}
              </div>
              <form onSubmit={(event) => { event.preventDefault(); void runFormAnalysis(); }}>
                <div className="bt-form-grid five">
                  {companyFields.map((field) => <label className="bt-field" key={field.key}>
                    {field.label}
                    <input type="text" value={formValues[field.key]} placeholder={field.placeholder} onChange={(event) => updateFormValue(field.key, event.target.value)} />
                  </label>)}
                </div>
                <div className="bt-section-head"><div><h2>Finansal tablo kalemleri</h2><p>Tutarlar TL · CAPEX pozitif nakit çıkışı olarak girilir.</p></div></div>
                <div className="bt-form-grid">
                  {financialFields.map((field) => <label className="bt-field" key={field.key}>
                    {field.label}
                    <input type="number" inputMode="decimal" step="any" value={formValues[field.key]} placeholder="0" onChange={(event) => updateFormValue(field.key, event.target.value)} />
                  </label>)}
                </div>
                {error && <div className="bt-error" role="alert">{error}</div>}
                <div className="bt-editor-actions">
                  <button className="bt-button" type="button" onClick={() => setFormValues(initialFormValues)}>Formu temizle</button>
                  <button className="bt-button primary" type="submit" disabled={busy}>{busy ? "Hesaplanıyor…" : "Finansal analizi çalıştır"} <ArrowUpRight size={13}/></button>
                  {result && <button className="bt-button" type="button" onClick={saveForCompare}>Karşılaştırmaya ekle</button>}
                </div>
              </form>
            </section>
            <details id="bt-data-editor" className="bt-editor" open={!result}>
              <summary><span style={{display:"flex",alignItems:"center",gap:9}}><FileUp size={15}/> Finansal veri girişi <span className="bt-muted bt-tiny">· gelişmiş alanlar</span></span><ChevronDown size={15}/></summary>
              <div className="bt-editor-body">
                <p className="bt-muted bt-small" style={{margin:"0 0 10px"}}>KAP veya şirket raporundan alınan verileri gir. Tüm tutarlar aynı para birimi ve ölçekte olmalı; TTM son dört çeyreği kapsamalı.</p>
                <textarea value={raw} onChange={(event) => setRaw(event.target.value)} spellCheck={false} aria-label="Finansal veri JSON girişi"/>
                {error && <div className="bt-error" role="alert">{error}</div>}
                <div className="bt-editor-actions">
                  <button className="bt-button" onClick={() => setRaw(JSON.stringify(inputTemplate,null,2))}>Şablonu yükle</button>
                  <button className="bt-button primary" disabled={busy} onClick={() => void runAnalysis()}>{busy ? "Hesaplanıyor…" : "Sunucuda analiz et"} <ArrowUpRight size={13}/></button>
                  {result && <button className="bt-button" onClick={saveForCompare}>Karşılaştırmaya ekle</button>}
                </div>
              </div>
            </details>
          </>}

          {section === "footnotes" && <>
            <div className="bt-two-col">
              <section className="bt-card bt-panel">
                <div className="bt-panel-title"><h3>Dipnot inceleme kaydı</h3><span>Belgeye dayalı manuel inceleme</span></div>
                <p className="bt-muted bt-small" style={{lineHeight:1.7,marginTop:0}}>Her bulguyu rapor sayfası/not numarası ve doğrulanabilir kanıtla kaydet. Sistem bulguları sınıflandırır; belgeyi senin yerine okuduğunu iddia etmez.</p>
                <textarea value={footnoteRaw} onChange={(event) => setFootnoteRaw(event.target.value)} spellCheck={false} aria-label="Bilanço dipnot JSON girişi" style={{minHeight:330}}/>
                {footnoteError && <div className="bt-error" role="alert">{footnoteError}</div>}
                <div className="bt-editor-actions">
                  <button className="bt-button" onClick={() => setFootnoteRaw(JSON.stringify(footnoteTemplate,null,2))}>Şablonu yükle</button>
                  <button className="bt-button primary" disabled={busy} onClick={() => void runFootnotes()}>{busy ? "İnceleniyor…" : "Dipnotları sunucuda değerlendir"}</button>
                </div>
              </section>
              <section className="bt-card bt-panel">
                <div className="bt-panel-title"><h3>İnceleme kapsamı</h3><span>12 kontrol başlığı</span></div>
                <div className="bt-footnote-list">{FOOTNOTE_CATEGORIES.map((item) => <div className="bt-footnote-item" key={item.id}><CircleDot size={12}/>{item.label}</div>)}</div>
              </section>
            </div>
            {footnoteResult && <section className="bt-card bt-panel" style={{marginTop:14}}>
              <div className="bt-panel-title"><h3>Dipnot değerlendirme sonucu</h3><span>{footnoteResult.reviewedCount}/{footnoteResult.totalCategories} başlık incelendi</span></div>
              <div className="bt-grid-4">
                <Metric label="İnceleme kapsamı" value={`%${footnoteResult.completenessPct}`} hint="Kontrol listesi" icon={ClipboardList}/>
                <Metric label="Risk bulgusu" value={String(footnoteResult.riskCount)} hint="Belgeye girilen bulgular" icon={ShieldAlert} tone="blue"/>
                <Metric label="Fırsat bulgusu" value={String(footnoteResult.opportunityCount)} hint="Belgeye girilen bulgular" icon={TrendingUp} tone="green"/>
                <Metric label="Kritik / yüksek" value={`${footnoteResult.criticalCount} / ${footnoteResult.highCount}`} hint="Önem seviyesi" icon={Activity}/>
              </div>
              {footnoteResult.evidenceGaps.map((gap) => <div className="bt-alert" key={gap}><ShieldAlert size={13}/>Kanıt veya sayfa bilgisi eksik: {gap}</div>)}
              <div style={{marginTop:14,display:"grid",gap:8}}>{footnoteResult.findings.map((finding) => <div className="bt-info-row" key={finding.id}><span><b>{finding.title}</b><div className="bt-muted bt-tiny">{finding.description} · {finding.sourcePage}</div></span><strong>{finding.severity.toUpperCase()} · {finding.direction.toUpperCase()}</strong></div>)}</div>
            </section>}
          </>}

          {section === "compare" && <>
            <div className="bt-section-head" style={{marginTop:0}}><div><h2>Şirket karşılaştırma masası</h2><p>Aynı dönem ve tutarlı veri setiyle karşılaştır.</p></div><span className="bt-top-chip">{records.length} şirket</span></div>
            {records.length ? <div className="bt-table-wrap"><table className="bt-table"><thead><tr><th>ŞİRKET</th><th>ROE</th><th>ROIC</th><th>F/K</th><th>PD/DD</th><th>FD/FAVÖK</th><th>NET BORÇ/FAVÖK</th><th>FCF</th><th>DİPNOT RİSKİ</th></tr></thead><tbody>{records.map((record) => <tr key={record.input.ticker}><td>{record.input.ticker}<div className="bt-muted bt-tiny">{record.input.companyName} · {record.input.period}</div></td><td>{pct(record.analysis.roe)}</td><td>{pct(record.analysis.roic)}</td><td>{multiple(record.analysis.pe)}</td><td>{multiple(record.analysis.pb)}</td><td>{multiple(record.analysis.evEbitda)}</td><td>{multiple(record.analysis.netDebtEbitda)}</td><td>{money(record.analysis.fcf)}</td><td>{record.footnotes?.riskCount ?? "İncelenmedi"}</td></tr>)}</tbody></table></div> : <EmptyPanel title="Karşılaştırma listesi boş" text="Şirket analizi ekranında verileri hesapla ve karşılaştırma listesine ekle. Liste bu oturumda tutulur." icon={GitCompareArrows}/>}
            <div className="bt-section-head" style={{marginTop:18}}><div><h3>Kişisel analiz geçmişim</h3><p>Yalnızca giriş yapan hesabın kayıtları listelenir.</p></div><button className="bt-button" disabled={historyBusy} onClick={loadMyHistory}>{historyBusy ? "Yükleniyor…" : "Geçmişimi getir"}</button></div>
            {historyMessage && <div className="bt-alert"><LockKeyhole size={14}/>{historyMessage}</div>}
            {savedAnalyses.length > 0 && <div className="bt-table-wrap"><table className="bt-table"><thead><tr><th>ŞİRKET</th><th>DÖNEM</th><th>KAYIT TARİHİ</th><th>İŞLEM</th></tr></thead><tbody>{savedAnalyses.map((saved) => <tr key={saved.id}><td>{saved.ticker}<div className="bt-muted bt-tiny">{saved.company_name}</div></td><td>{saved.period}</td><td>{new Date(saved.created_at).toLocaleString("tr-TR")}</td><td><button className="bt-button" onClick={() => openSavedAnalysis(saved)}>Analizi aç</button></td></tr>)}</tbody></table></div>}
            <div className="bt-alert"><LockKeyhole size={14}/> Kişisel geçmişe erişmek için giriş yapmalısın. Kayıtlar kullanıcı hesabına bağlıdır; diğer kullanıcılar göremez.</div>
          </>}

          <footer className="bt-footer"><span>KELTOŞ · EQUITY INTELLIGENCE<br/>Araştırma ve karar destek aracı.</span><span>Canlı BIST fiyatı ve otomatik KAP belge çekimi bu sürümde bağlı değildir. Kaynak doğrulanmadan sonuçlar yatırım kararı için kullanılmamalıdır.</span></footer>
        </main>
      </div>
    </div>
  );
}
