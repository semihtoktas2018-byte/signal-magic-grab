import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AdminNavLinks } from "@/components/AdminNavLinks";
import { detectRadarEvents } from "@/lib/radar-events";

export const Route = createFileRoute("/radar")({
  head: () => ({
    meta: [
      { title: "Piyasa Röntgeni | KELTOŞ" },
      { name: "description", content: "Bybit açık pozisyon, fonlama, long/short hesap oranı ve emir defteri görünümü." },
    ],
  }),
  component: MarketXRay,
});

const SYMBOLS = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT", "XRPUSDT", "ADAUSDT", "DOGEUSDT", "AVAXUSDT", "LINKUSDT"] as const;
type SymbolCode = (typeof SYMBOLS)[number];

type ApiEnvelope<T> = { retCode: number; retMsg?: string; result?: T; time?: number };
type Ticker = {
  lastPrice?: string; price24hPcnt?: string; openInterest?: string;
  openInterestValue?: string; fundingRate?: string; nextFundingTime?: string;
};
type OIItem = { openInterest?: string; timestamp?: string };
type RatioItem = { buyRatio?: string; sellRatio?: string; timestamp?: string };
type BookLevel = [string, string];
type Book = { b?: BookLevel[]; a?: BookLevel[]; ts?: number; u?: number };

interface MarketSnapshot {
  symbol: SymbolCode;
  fetchedAt: string;
  ticker: Ticker | null;
  oi: OIItem[];
  ratio: RatioItem | null;
  book: Book | null;
  errors: string[];
}

async function bybit<T>(path: string): Promise<ApiEnvelope<T>> {
  // Turkey endpoint is primary. Fall back to Bybit's documented global mainnet
  // endpoint only when the regional host is unavailable (404, 5xx, or network error).
  const hosts = ["https://api.bybit.tr", "https://api.bybit.com"];
  let lastError: Error | null = null;

  for (let index = 0; index < hosts.length; index += 1) {
    const host = hosts[index];
    let response: Response;
    try {
      response = await fetch(`${host}${path}`, { cache: "no-store" });
    } catch (error) {
      lastError = error instanceof Error ? error : new Error("Bybit bağlantı hatası");
      if (index === 0) continue;
      throw lastError;
    }

    if (!response.ok) {
      lastError = new Error(`HTTP ${response.status} (${host})`);
      if (index === 0 && (response.status === 404 || response.status >= 500)) continue;
      throw lastError;
    }

    const body = (await response.json()) as ApiEnvelope<T>;
    if (body.retCode !== 0) throw new Error(body.retMsg || `Bybit retCode ${body.retCode}`);
    return body;
  }

  throw lastError || new Error("Bybit piyasa verisi alınamadı");
}

async function loadSnapshot(symbol: SymbolCode): Promise<MarketSnapshot> {
  const paths = [
    `/v5/market/tickers?category=linear&symbol=${symbol}`,
    `/v5/market/open-interest?category=linear&symbol=${symbol}&intervalTime=5min&limit=2`,
    `/v5/market/account-ratio?category=linear&symbol=${symbol}&period=5min&limit=1`,
    `/v5/market/orderbook?category=linear&symbol=${symbol}&limit=50`,
  ];
  const settled = await Promise.allSettled(paths.map((path) => bybit<any>(path)));
  const errors: string[] = [];
  const values = settled.map((item, index) => {
    if (item.status === "fulfilled") return item.value.result;
    const labels = ["Ticker / fonlama", "Açık pozisyon", "Long / Short oranı", "Emir defteri"];
    errors.push(`${labels[index]}: ${item.reason instanceof Error ? item.reason.message : "veri alınamadı"}`);
    return null;
  });
  return {
    symbol,
    fetchedAt: new Date().toISOString(),
    ticker: values[0]?.list?.[0] ?? null,
    oi: values[1]?.list ?? [],
    ratio: values[2]?.list?.[0] ?? null,
    book: values[3] ?? null,
    errors,
  };
}

interface ScanResult {
  symbol: SymbolCode;
  events: ReturnType<typeof detectRadarEvents>;
  checkedAt: string;
}

async function loadRadarScan(): Promise<ScanResult[]> {
  const results: ScanResult[] = [];
  for (let offset = 0; offset < SYMBOLS.length; offset += 3) {
    const batch = SYMBOLS.slice(offset, offset + 3);
    const batchResults = await Promise.all(batch.map(async (symbol) => {
      const [tickerResult, oiResult] = await Promise.allSettled([
        bybit<{ list?: Ticker[] }>(`/v5/market/tickers?category=linear&symbol=${symbol}`),
        bybit<{ list?: OIItem[] }>(`/v5/market/open-interest?category=linear&symbol=${symbol}&intervalTime=5min&limit=2`),
      ]);
      const ticker = tickerResult.status === "fulfilled" ? tickerResult.value.result?.list?.[0] : null;
      const oi = oiResult.status === "fulfilled" ? oiResult.value.result?.list ?? [] : [];
      const latest = Number(oi[0]?.openInterest);
      const previous = Number(oi[1]?.openInterest);
      const oiChangePct = Number.isFinite(latest) && Number.isFinite(previous) && previous !== 0
        ? ((latest - previous) / previous) * 100
        : null;
      const priceRaw = numberOrNull(ticker?.price24hPcnt);
      return {
        symbol,
        checkedAt: new Date().toISOString(),
        events: detectRadarEvents({
          symbol,
          priceChangePct: priceRaw == null ? null : priceRaw * 100,
          oiChangePct,
          fundingRate: numberOrNull(ticker?.fundingRate),
          longSharePct: null,
          bidSharePct: null,
        }),
        tickerAvailable: ticker != null,
        oiAvailable: oiResult.status === "fulfilled" && oi.length > 0,
      };
    }));
    results.push(...batchResults
      .filter((item) => item.tickerAvailable || item.oiAvailable)
      .map(({ symbol, checkedAt, events }) => ({ symbol, checkedAt, events })));
  }
  return results;
}

function numberOrNull(value?: string | number | null): number | null {
  if (value == null || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}
function compact(value: number | null, digits = 2): string {
  if (value == null) return "—";
  return new Intl.NumberFormat("tr-TR", { maximumFractionDigits: digits }).format(value);
}
function money(value: number | null): string {
  if (value == null) return "—";
  return `${new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 }).format(value)} USDT`;
}
function depthUsd(levels: BookLevel[] | undefined): number {
  return (levels ?? []).reduce((sum, level) => {
    const price = Number(level[0]);
    const size = Number(level[1]);
    return Number.isFinite(price) && Number.isFinite(size) ? sum + price * size : sum;
  }, 0);
}
function formatTime(value?: string | number | null): string {
  if (value == null) return "Zaman bilgisi yok";
  const date = new Date(Number(value));
  return Number.isFinite(date.getTime()) ? date.toLocaleString("tr-TR") : "Zaman bilgisi yok";
}

function MarketXRay() {
  const [symbol, setSymbol] = useState<SymbolCode>("BTCUSDT");
  const [snapshot, setSnapshot] = useState<MarketSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const requestId = useRef(0);
  const [scanResults, setScanResults] = useState<ScanResult[]>([]);
  const [scanLoading, setScanLoading] = useState(true);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanUpdatedAt, setScanUpdatedAt] = useState<string | null>(null);

  const refresh = useCallback(async (selected: SymbolCode, initial = false) => {
    const currentRequest = ++requestId.current;
    if (initial) setLoading(true);
    else setRefreshing(true);
    setLastError(null);
    try {
      const data = await loadSnapshot(selected);
      if (currentRequest !== requestId.current) return;
      setSnapshot(data);
      if (data.errors.length === 4) setLastError("Bybit verileri alınamadı. Biraz sonra tekrar deneyin.");
    } catch (error) {
      if (currentRequest === requestId.current) setLastError(error instanceof Error ? error.message : "Veri alınamadı.");
    } finally {
      if (currentRequest === requestId.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    void refresh(symbol, true);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh(symbol);
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [symbol, refresh]);

  useEffect(() => {
    let cancelled = false;
    let running = false;
    const scan = async () => {
      if (running || document.visibilityState !== "visible") return;
      running = true;
      setScanLoading(true);
      try {
        const results = await loadRadarScan();
        if (!cancelled) {
          setScanResults(results);
          setScanUpdatedAt(new Date().toISOString());
          setScanError(results.length === 0 ? "Bybit taramasından veri alınamadı." : null);
        }
      } catch (error) {
        if (!cancelled) setScanError(error instanceof Error ? error.message : "Radar taraması tamamlanamadı.");
      } finally {
        running = false;
        if (!cancelled) setScanLoading(false);
      }
    };
    void scan();
    const timer = window.setInterval(() => void scan(), 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  const activeSnapshot = snapshot?.symbol === symbol ? snapshot : null;
  const ticker = activeSnapshot?.ticker;
  const oiLatest = numberOrNull(activeSnapshot?.oi[0]?.openInterest);
  const oiPrevious = numberOrNull(activeSnapshot?.oi[1]?.openInterest);
  const oiChange = oiLatest != null && oiPrevious != null && oiPrevious !== 0
    ? ((oiLatest - oiPrevious) / oiPrevious) * 100
    : null;
  const buyRatio = numberOrNull(activeSnapshot?.ratio?.buyRatio);
  const sellRatio = numberOrNull(activeSnapshot?.ratio?.sellRatio);
  const longShare = buyRatio != null && sellRatio != null && buyRatio + sellRatio > 0
    ? (buyRatio / (buyRatio + sellRatio)) * 100
    : null;
  const shortShare = longShare == null ? null : 100 - longShare;
  const bidsUsd = depthUsd(activeSnapshot?.book?.b);
  const asksUsd = depthUsd(activeSnapshot?.book?.a);
  const totalDepth = bidsUsd + asksUsd;
  const bidShare = totalDepth > 0 ? (bidsUsd / totalDepth) * 100 : null;
  const funding = numberOrNull(ticker?.fundingRate);
  const priceChange = numberOrNull(ticker?.price24hPcnt);
  const radarEvents = activeSnapshot ? detectRadarEvents({ symbol, priceChangePct: priceChange == null ? null : priceChange * 100, oiChangePct: oiChange, fundingRate: funding, longSharePct: longShare, bidSharePct: bidShare }) : [];

  return (
    <main className="xray-shell">
      <style>{`
        .xray-shell{min-height:100vh;background:radial-gradient(ellipse at 50% -15%,rgba(245,182,41,.14),transparent 52%),#07090e;color:#f5f2eb;padding:24px;font-family:system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif}
        .xray-wrap{max-width:1180px;margin:0 auto}.xray-nav{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:8px 0 20px;border-bottom:1px solid rgba(245,182,41,.2);flex-wrap:wrap}
        .xray-brand{font-weight:900;letter-spacing:.12em;color:#f5b629}.xray-links{display:flex;gap:16px;flex-wrap:wrap}.xray-links a{color:#aeb6c4;text-decoration:none;font-size:13px}.xray-links a:hover,.xray-links .active{color:#f5b629}
        .xray-head{display:flex;justify-content:space-between;align-items:flex-end;gap:18px;margin:30px 0 22px;flex-wrap:wrap}.xray-eyebrow{color:#f5b629;font-size:11px;letter-spacing:.18em;font-weight:800}.xray-head h1{font-size:clamp(28px,4vw,42px);margin:8px 0;color:#fff}.xray-head p{margin:0;color:#9ba5b5;max-width:720px;line-height:1.6;font-size:14px}
        .xray-controls{display:flex;gap:10px;align-items:center}.xray-controls select,.xray-controls button{background:#111722;border:1px solid rgba(245,182,41,.32);color:#f5c75e;padding:11px 14px;border-radius:10px;font-weight:700}.xray-controls button{cursor:pointer}.xray-controls button:disabled{opacity:.55;cursor:wait}
        .xray-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}.xray-card{background:linear-gradient(145deg,rgba(255,255,255,.06),rgba(255,255,255,.018));border:1px solid rgba(255,255,255,.1);border-radius:16px;padding:18px;min-width:0}.xray-label{font-size:11px;color:#9ba5b5;letter-spacing:.08em;text-transform:uppercase}.xray-value{font-size:clamp(20px,2.5vw,28px);font-weight:850;margin:10px 0 6px;overflow-wrap:anywhere}.xray-sub{font-size:12px;color:#9ba5b5;line-height:1.5}.xray-positive{color:#34d399}.xray-negative{color:#fb7185}.xray-neutral{color:#f5c75e}
        .xray-events{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px;margin:0 0 18px}.xray-event{border:1px solid rgba(245,182,41,.25);border-radius:12px;padding:14px;background:rgba(245,182,41,.055)}.xray-event strong{display:block;color:#f5c75e;font-size:13px;margin-bottom:5px}.xray-event p{margin:0;color:#cbd5e1;font-size:12px;line-height:1.5}.xray-event-empty{padding:14px;border:1px dashed rgba(255,255,255,.16);border-radius:12px;color:#9ba5b5;font-size:12px}.xray-event-note{color:#7f8a9b;font-size:11px;margin:0 0 12px;line-height:1.5}
        .xray-scan-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px}.xray-scan-card{border:1px solid rgba(255,255,255,.1);border-radius:12px;padding:13px;background:rgba(255,255,255,.025)}.xray-scan-card strong{display:block;color:#f5c75e;font-size:13px;margin-bottom:7px}.xray-scan-card p{margin:5px 0 0;color:#cbd5e1;font-size:12px;line-height:1.45}.xray-scan-ok{color:#34d399}.xray-scan-wait{color:#9ba5b5}\n        .xray-section{margin-top:18px}.xray-section h2{font-size:17px;margin:0 0 12px;color:#f5c75e}.xray-depth{height:12px;background:#283140;border-radius:99px;overflow:hidden;display:flex;margin:12px 0}.xray-depth-buy{background:#34d399}.xray-depth-sell{background:#fb7185}.xray-split{display:flex;justify-content:space-between;gap:12px;color:#cbd5e1;font-size:13px}.xray-status{margin:16px 0;padding:12px 14px;border-radius:10px;background:rgba(245,182,41,.07);border:1px solid rgba(245,182,41,.18);color:#d7c08a;font-size:12px;line-height:1.55}.xray-error{background:rgba(248,113,113,.08);border-color:rgba(248,113,113,.25);color:#fecaca}.xray-foot{margin-top:24px;color:#7f8a9b;font-size:11px;line-height:1.6}
        @media(max-width:900px){.xray-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:560px){.xray-shell{padding:15px}.xray-grid{grid-template-columns:1fr}.xray-links{gap:10px}.xray-head{align-items:flex-start}.xray-controls{width:100%}.xray-controls select{flex:1}}
      `}</style>
      <div className="xray-wrap">
        <nav className="xray-nav">
          <a className="xray-brand" href="/">KELTOŞ · MARKET INTELLIGENCE</a>
          <div className="xray-links">
            <a href="/">Ana Sayfa</a><a href="/signals">Sinyal Terminali</a><a href="/performance">Performans</a><a href="/whale">Whale Radar</a><a href="/exchange">Borsa Karşılaştır</a><a className="active" href="/radar">Piyasa Röntgeni</a><AdminNavLinks />
          </div>
        </nav>
        <header className="xray-head">
          <div>
            <div className="xray-eyebrow">BYBIT LINEAR · PUBLIC MARKET DATA</div>
            <h1>Piyasa Röntgeni</h1>
            <p>Fiyatın arkasındaki pozisyonlanmayı incele: açık pozisyon, fonlama, long/short hesap oranı ve emir defteri dengesi. Bu veriler piyasa bağlamı sağlar; tek başına yön veya işlem sinyali değildir.</p>
          </div>
          <div className="xray-controls">
            <select value={symbol} onChange={(event) => setSymbol(event.target.value as SymbolCode)} aria-label="Coin seç">
              {SYMBOLS.map((item) => <option key={item} value={item}>{item.replace("USDT", "")}/USDT</option>)}
            </select>
            <button type="button" onClick={() => void refresh(symbol)} disabled={refreshing}>{refreshing ? "Yenileniyor…" : "↻ Yenile"}</button>
          </div>
        </header>

        {loading ? <div className="xray-status">Bybit piyasa verileri yükleniyor…</div> : null}
        <section className="xray-section" aria-label="Çoklu parite radar taraması">
          <h2>Çoklu Parite Radarı · 9 coin</h2>
          <p className="xray-event-note">BTC, ETH, SOL, BNB, XRP, ADA, DOGE, AVAX ve LINK; fiyat değişimi, fonlama ve açık pozisyon hareketi üzerinden 60 saniyede bir taranır.</p>
          {scanLoading && scanResults.length === 0 ? <div className="xray-event-empty">İlk piyasa taraması yapılıyor…</div> : null}
          {scanError ? <div className="xray-status xray-error">{scanError}</div> : null}
          {scanResults.length > 0 ? <div className="xray-scan-grid">{scanResults.map((item) => (
            <article className="xray-scan-card" key={item.symbol}>
              <strong>{item.symbol.replace("USDT", "")}/USDT <span className="xray-scan-ok">· tarandı</span></strong>
              {item.events.length > 0 ? item.events.map((event) => <p key={event.id}>{event.title}: {event.detail}</p>) : <p className="xray-scan-wait">Belirlenen fiyat, fonlama veya OI eşikleri aşılmadı.</p>}
            </article>
          ))}</div> : null}
          <div className="xray-event-note">Son tarama: {scanUpdatedAt ? new Date(scanUpdatedAt).toLocaleString("tr-TR") : "Henüz tamamlanmadı"} · {scanLoading ? "Tarama sürüyor…" : "Otomatik tarama 60 saniyede bir."}</div>
        </section>
        {lastError ? <div className="xray-status xray-error">{lastError}</div> : null}
        {activeSnapshot ? (
          <>
            <section className="xray-section" aria-label="Yakalanan piyasa hareketleri">
              <h2>Radar · Yakalanan hareketler</h2>
              <p className="xray-event-note">Seçili paritede eşik aşan piyasa koşulları. Bunlar işlem sinyali değil, kontrol edilmesi gereken anlık uyarılardır.</p>
              {radarEvents.length ? <div className="xray-events">{radarEvents.map((event) => <article className="xray-event" key={event.id}><strong>{event.title}</strong><p>{event.detail}</p></article>)}</div> : <div className="xray-event-empty">Şu an tanımlı radar eşiklerini aşan bir hareket yok. Veriler yenilendikçe tekrar kontrol edilir.</div>}
            </section>
            <section className="xray-grid" aria-label="Piyasa göstergeleri">
              <article className="xray-card">
                <div className="xray-label">Son fiyat · 24 saat</div>
                <div className="xray-value">{money(numberOrNull(ticker?.lastPrice))}</div>
                <div className={priceChange == null ? "xray-sub" : priceChange >= 0 ? "xray-positive xray-sub" : "xray-negative xray-sub"}>{priceChange == null ? "24s değişim alınamadı" : `${priceChange >= 0 ? "+" : ""}${compact(priceChange * 100, 2)}% · Bybit Linear`}</div>
              </article>
              <article className="xray-card">
                <div className="xray-label">Açık pozisyon (OI)</div>
                <div className="xray-value">{oiLatest == null ? "—" : `${compact(oiLatest, 3)} ${symbol.replace("USDT", "")}`}</div>
                <div className={oiChange == null ? "xray-sub" : oiChange >= 0 ? "xray-positive xray-sub" : "xray-negative xray-sub"}>{oiChange == null ? "5 dk karşılaştırması yok" : `${oiChange >= 0 ? "+" : ""}${compact(oiChange, 2)}% · önceki 5 dk ölçümüne göre`}</div>
              </article>
              <article className="xray-card">
                <div className="xray-label">Fonlama oranı</div>
                <div className="xray-value">{funding == null ? "—" : `${compact(funding * 100, 4)}%`}</div>
                <div className="xray-sub">Sonraki fonlama: {ticker?.nextFundingTime ? formatTime(ticker.nextFundingTime) : "—"}</div>
              </article>
              <article className="xray-card">
                <div className="xray-label">Long / Short hesap oranı</div>
                <div className="xray-value">{longShare == null ? "—" : `L ${compact(longShare, 1)}% / S ${compact(shortShare, 1)}%`}</div>
                <div className="xray-sub">{buyRatio == null || sellRatio == null ? "Hesap oranı alınamadı" : `Long/Short: ${compact(buyRatio / (sellRatio || 1), 2)} · 5 dk`}</div>
              </article>
            </section>

            <section className="xray-section">
              <h2>Emir defteri dengesi · ilk 50 seviye</h2>
              <div className="xray-card">
                {bidShare == null ? <div className="xray-sub">Emir defteri verisi alınamadı.</div> : (
                  <>
                    <div className="xray-split"><span className="xray-positive">Alış tarafı {compact(bidShare, 1)}% · {money(bidsUsd)}</span><span className="xray-negative">Satış tarafı {compact(100 - bidShare, 1)}% · {money(asksUsd)}</span></div>
                    <div className="xray-depth"><div className="xray-depth-buy" style={{ width: `${bidShare}%` }} /><div className="xray-depth-sell" style={{ width: `${100 - bidShare}%` }} /></div>
                    <div className="xray-sub">Alış/satış derinliği, ilk 50 fiyat seviyesindeki fiyat × miktar toplamıdır. Tüm emir havuzunu veya gerçekleşmiş işlemleri temsil etmez.</div>
                  </>
                )}
              </div>
            </section>
            <div className="xray-status">
              Kaynak: Bybit V5 public API · Kategori: Linear · Son istemci kontrolü: {new Date(activeSnapshot.fetchedAt).toLocaleString("tr-TR")} · Otomatik yenileme: 60 saniye.
              {activeSnapshot.oi[0]?.timestamp ? ` OI veri zamanı: ${formatTime(activeSnapshot.oi[0].timestamp)}.` : ""}
              {activeSnapshot.book?.ts ? ` Emir defteri zamanı: ${formatTime(activeSnapshot.book.ts)}.` : ""}
            </div>
            {activeSnapshot.errors.length > 0 ? <div className="xray-status xray-error">Bazı veriler eksik: {activeSnapshot.errors.join(" · ")}</div> : null}
          </>
        ) : null}

        <footer className="xray-foot">
          Bu ekran Bybit'in herkese açık piyasa verilerini kullanır; API anahtarı veya ücretli veri servisi gerektirmez. Long/Short oranı hesap adedine dayalıdır, pozisyon büyüklüğünü göstermez. Emir defteri anlık görüntüdür ve iptal edilebilir emirleri içerir. Gecikme, eksik veri ve API limitleri olabilir. Yatırım tavsiyesi değildir.
        </footer>
      </div>
    </main>
  );
}
