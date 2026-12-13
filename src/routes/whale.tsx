import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { translations, getLang, setLangStorage, type LangCode } from "../i18n";
import { dataSupabase } from "@/lib/typed-supabase";
import { useBranding } from "../branding";
import { AdminNavLinks } from "@/components/AdminNavLinks";

export const Route = createFileRoute("/whale")({
  head: () => ({
    meta: [
      { title: "Whale Radar" },
      { property: "og:title", content: "Whale Radar" },
      {
        property: "og:description",
        content: "Bybit piyasalarında yüksek tutarlı tekil işlemlerin takibi.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "description", content: "Bybit Spot son 60 ve USDT perpetual (Linear) son 1.000 işlem içinde 250.000 USD ve üzerindeki tekil işlemleri ayrı piyasa etiketiyle listeler; cüzdan hareketlerini izlemez." },
    ],
  }),
  component: WhaleRadar,
});

interface WhaleEvent {
  id: string;
  coin: string;
  side: "BUY" | "SELL";
  category: "spot" | "linear";
  amount_usd: number;
  price: number;
  created_at: string;
}

async function fetchWhaleEvents(): Promise<WhaleEvent[]> {
  try {
    const { data, error } = await dataSupabase
      .from("whale_events")
      .select("id,coin,side,category,amount_usd,price,created_at")
      .order("created_at", { ascending: false })
      .limit(100); // UI counts and list are based on the latest 100 stored events.
    if (error) return [];
    return (data ?? []) as unknown as WhaleEvent[];
  } catch {
    return [];
  }
}

function fmtUsd(n: number): string {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  return `$${(n / 1000).toFixed(0)}K`;
}

function fmtPrice(p: number): string {
  if (p >= 100) return p.toFixed(2);
  if (p >= 1) return p.toFixed(4);
  return p.toFixed(6);
}

function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "az önce";
  if (mins < 60) return `${mins} dk önce`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} sa önce`;
  return `${Math.floor(hrs / 24)} gün önce`;
}

function WhaleRadar() {
  const brand = useBranding();
  const [events, setEvents] = useState<WhaleEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [lang, setLang] = useState<LangCode>(getLang());
  const [marketFilter, setMarketFilter] = useState<"all" | "spot" | "linear">("all");
  const [coinFilter, setCoinFilter] = useState("all");

  const t = (key: string) => translations[key]?.[lang] || key;

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const data = await fetchWhaleEvents();
      if (!cancelled) {
        setEvents(data);
        setLoading(false);
      }
    };
    load();
    const id = setInterval(() => { if (document.visibilityState === "visible") void load(); }, 30000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  const coins = [...new Set(events.map((e) => e.coin))].sort();
  const filteredEvents = events.filter((e) =>
    (marketFilter === "all" || e.category === marketFilter) &&
    (coinFilter === "all" || e.coin === coinFilter)
  );
  const buyCount = filteredEvents.filter((e) => e.side === "BUY").length;
  const sellCount = filteredEvents.filter((e) => e.side === "SELL").length;
  const buyNotional = filteredEvents.filter((e) => e.side === "BUY").reduce((sum, e) => sum + Number(e.amount_usd || 0), 0);
  const sellNotional = filteredEvents.filter((e) => e.side === "SELL").reduce((sum, e) => sum + Number(e.amount_usd || 0), 0);
  const latestEventAt = filteredEvents[0]?.created_at;

  const ktStyles = `
    
    .kt-page-shell {
      --kt-bg: #05070b;
      --kt-bg-strong: #090d15;
      --kt-panel: rgba(15, 19, 28, 0.72);
      --kt-gold: var(--brand-accent, #f5b629);
      --kt-gold-soft: #ffe39a;
      --kt-line: color-mix(in srgb, var(--brand-accent, #f5b629) 20%, transparent);
      --kt-text: #f5f2eb;
      --kt-muted: #a2a9b5;
      --kt-success: #34d399;
      --kt-danger: #f87171;
      position: relative;
      isolation: isolate;
      min-height: 100vh;
      overflow: hidden;
      background:
        radial-gradient(circle at 18% 10%, rgba(245, 182, 41, 0.12), transparent 26%),
        radial-gradient(circle at 82% 72%, rgba(185, 125, 25, 0.12), transparent 30%),
        linear-gradient(135deg, var(--kt-bg) 0%, var(--kt-bg-strong) 52%, #050609 100%);
      color: var(--kt-text);
      font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      padding: 24px;
    }
    .kt-page-shell .kt-grid { position:absolute; inset:0; opacity:.18; background-image:linear-gradient(rgba(245,182,41,.07) 1px, transparent 1px), linear-gradient(90deg, rgba(245,182,41,.07) 1px, transparent 1px); background-size:64px 64px; mask-image:radial-gradient(ellipse at center, #000 0%, transparent 78%); }
    .kt-page-shell .kt-orb { position:absolute; width:440px; height:440px; border-radius:50%; filter:none;opacity:.45; pointer-events:none; }
    .kt-page-shell .kt-orb-one { top:-180px; left:-120px; background:rgba(245,182,41,.12); }
    .kt-page-shell .kt-orb-two { right:-180px; bottom:-220px; background:rgba(170,118,25,.12); }
    .kt-page-shell .panel {
      position: relative;
      z-index: 1;
      max-width: 920px;
      margin: 0 auto;
    }
    .kt-page-shell .topbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin-bottom: 18px;
    }
    .kt-page-shell .back-link {
      color: var(--kt-muted);
      text-decoration: none;
      font-size: 0.8rem;
      font-weight: 700;
    }
    .kt-page-shell .lang-select {
      appearance: none;
      background: rgba(255,255,255,0.02);
      border: 1px solid var(--kt-line);
      color: var(--kt-gold);
      border-radius: 999px;
      padding: 0.6rem 0.9rem;
      font-weight: 700;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    }
    .kt-page-shell .headline {
      display: flex;
      align-items: center;
      gap: 12px;
      margin: 12px 0 8px;
    }
    .kt-page-shell h1 {
      margin: 0;
      font-size: clamp(2rem, 4vw, 2.6rem);
      letter-spacing: -0.05em;
      background: linear-gradient(135deg, var(--kt-gold) 0%, var(--kt-gold-soft) 100%);
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
      font-weight: 900;
    }
    .kt-page-shell .subtitle {
      color: var(--kt-muted);
      font-size: 0.92rem;
      line-height: 1.7;
      margin: 0 0 24px;
      max-width: 760px;
    }
    .kt-page-shell .stat-strip {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
      margin-bottom: 26px;
    }
    .kt-page-shell .stat-box {
      padding: 16px 18px;
      border-radius: 16px;
      border: 1px solid var(--kt-line);
      background: rgba(15, 19, 28, 0.72);
      backdrop-filter: none;
    }
    .kt-page-shell .stat-label {
      color: var(--kt-muted);
      font-size: 0.72rem;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    .kt-page-shell .stat-value {
      font-size: 2rem;
      font-weight: 900;
      margin-top: 6px;
      letter-spacing: -0.06em;
    }
    .kt-page-shell .list {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .kt-page-shell .item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 14px 16px;
      border-radius: 14px;
      border: 1px solid var(--kt-line);
      background: rgba(15, 19, 28, 0.72);
      backdrop-filter: none;
    }
    .kt-page-shell .item-main { display:flex; align-items:center; gap:12px; }
    .kt-page-shell .side-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 25px;
      height: 25px;
      border-radius: 999px;
      font-size: 0.8rem;
      font-weight: 800;
    }
    .kt-page-shell .pair {
      font-size: 0.95rem;
      font-weight: 800;
    }
    .kt-page-shell .meta {
      color: var(--kt-muted);
      font-size: 0.7rem;
      margin-top: 2px;
    }
    .kt-page-shell .amount {
      font-weight: 900;
      font-size: 1.1rem;
      letter-spacing: -0.04em;
    }
    .kt-page-shell .empty-state {
      text-align: center;
      padding: 40px 16px;
      border-radius: 16px;
      color: var(--kt-muted);
      background: rgba(15, 19, 28, 0.72);
      border: 1px dashed rgba(245,182,41,0.25);
    }
    .kt-page-shell .promo {
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 16px 18px;
      margin-top: 28px;
      border-radius: 18px;
      background: linear-gradient(135deg, rgba(56,189,248,.12), rgba(34,197,94,.10));
      border: 1px solid rgba(125, 211, 252, 0.22);
    }
    .kt-page-shell .promo-text {
      flex: 1;
    }
    .kt-page-shell .promo-title {
      font-weight: 800;
      font-size: 0.96rem;
      margin-bottom: 2px;
    }
    .kt-page-shell .promo-sub {
      color: var(--kt-muted);
      font-size: 0.78rem;
      line-height: 1.5;
    }
    .kt-page-shell .promo-btn {
      background: linear-gradient(135deg, #7dd3fc, #4ade80);
      color: #04121f;
      text-decoration: none;
      font-weight: 900;
      border-radius: 12px;
      padding: 0.85rem 1.1rem;
      white-space: nowrap;
    }
    .kt-page-shell .footer-mark {
      margin-top: 24px;
      text-align: center;
      font-size: 0.66rem;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      font-weight: 800;
      color: #7dd3fc;
    }
    @media (max-width: 620px) {
      .kt-page-shell { padding: 16px; }
      .kt-page-shell .stat-strip { grid-template-columns: 1fr; }
      .kt-page-shell .promo { flex-direction: column; align-items: flex-start; }
      .kt-page-shell .promo-btn { width: 100%; text-align: center; }
    }
  
/* Unified Premium whale radar layer */
.kt-page-shell{background:radial-gradient(ellipse at 50% -12%,rgba(245,182,41,.13),transparent 55%),#05070b}
.kt-page-shell .panel{max-width:1000px;margin:34px auto;padding:clamp(18px,3vw,32px);border:1px solid rgba(245,182,41,.16);border-radius:22px;background:linear-gradient(145deg,rgba(255,255,255,.045),rgba(255,255,255,.012));box-shadow:0 24px 80px rgba(0,0,0,.28)}
.kt-page-shell .topbar{padding-bottom:18px;border-bottom:1px solid rgba(255,255,255,.07)}
.kt-page-shell .headline{gap:14px;margin:28px 0 8px}.kt-page-shell .headline h1{font-size:clamp(25px,4vw,36px);letter-spacing:-.035em}
.kt-page-shell .stat-strip{gap:14px;margin:24px 0}.kt-page-shell .stat-box{border-radius:16px;background:linear-gradient(145deg,rgba(255,255,255,.06),rgba(255,255,255,.015));border:1px solid rgba(255,255,255,.1);padding:18px}
.kt-page-shell .item{border-radius:13px!important;background:rgba(255,255,255,.025);padding:16px 18px;margin-bottom:10px}
.kt-page-shell .empty-state{border:1px dashed rgba(245,182,41,.24);border-radius:14px;background:rgba(255,255,255,.02);padding:28px}
.kt-page-shell .promo{margin-top:28px;border:1px solid rgba(245,182,41,.18);border-radius:16px;background:rgba(245,182,41,.045);padding:18px}
@media(max-width:600px){.kt-page-shell .panel{margin:10px;padding:16px;border-radius:16px}.kt-page-shell .headline{margin-top:20px}.kt-page-shell .item{padding:13px 12px}.kt-page-shell .promo{flex-direction:column;align-items:flex-start}.kt-page-shell .promo-btn{width:100%;text-align:center}}
`;

  return (
    <div className="kt-page-shell" dir={lang === "ar" ? "rtl" : "ltr"}>
      <div className="kt-grid" />
      <div className="kt-orb kt-orb-one" />
      <div className="kt-orb kt-orb-two" />
      <style>{ktStyles}</style>
      <div className="panel">
        <div className="topbar">
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <a href="/" className="back-link">← {t("home")}</a>
            <AdminNavLinks className="back-link" />
          </div>
          <select
            className="lang-select"
            value={lang}
            onChange={(e) => {
              const next = e.target.value as LangCode;
              setLang(next);
              setLangStorage(next);
            }}
          >
            <option value="tr">TR</option>
            <option value="en">EN</option>
            <option value="de">DE</option>
            <option value="fr">FR</option>
            <option value="ar">AR</option>
          </select>
        </div>

        <div className="headline">
          <span style={{ fontSize: 32 }}>🐋</span>
          <h1>{t("whaleRadar")}</h1>
        </div>
        <p className="subtitle">{t("whaleDescription")}</p>
        <p className="subtitle">{t("whaleCoverageNote")}</p>

        <div className="stat-strip">
          <div className="stat-box">
            <div className="stat-label">{t("largeBuyLast100")}</div>
            <div className="stat-value" style={{ color: "#34d399" }}>{buyCount}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">{t("largeSellLast100")}</div>
            <div className="stat-value" style={{ color: "#f87171" }}>{sellCount}</div>
          </div>
        </div>

        <div className="stat-strip" style={{ marginTop: 12 }}>
          <div className="stat-box"><div className="stat-label">{t("whaleBuyNotional")}</div><div className="stat-value" style={{ color: "#34d399", fontSize: "1.35rem" }}>{fmtUsd(buyNotional)}</div></div>
          <div className="stat-box"><div className="stat-label">{t("whaleSellNotional")}</div><div className="stat-value" style={{ color: "#f87171", fontSize: "1.35rem" }}>{fmtUsd(sellNotional)}</div></div>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", margin: "12px 0 18px" }}>
          <label style={{ color: "var(--kt-muted)", fontSize: 12 }}>{t("whaleMarketFilter")}
            <select className="lang-select" style={{ marginInlineStart: 8 }} value={marketFilter} onChange={(e) => setMarketFilter(e.target.value as "all" | "spot" | "linear")}>
              <option value="all">{t("all")}</option><option value="spot">SPOT</option><option value="linear">LINEAR</option>
            </select>
          </label>
          <label style={{ color: "var(--kt-muted)", fontSize: 12 }}>{t("trackedCoin")}
            <select className="lang-select" style={{ marginInlineStart: 8 }} value={coinFilter} onChange={(e) => setCoinFilter(e.target.value)}>
              <option value="all">{t("all")}</option>{coins.map((coin) => <option key={coin} value={coin}>{coin.replace(/USDT$/, "")}</option>)}
            </select>
          </label>
        </div>
        <p className="meta">{t("whaleSampleNote")} · {filteredEvents.length} / {events.length} · {t("whaleLatestEvent")}: {latestEventAt ? new Date(latestEventAt).toLocaleString() : "—"}</p>

        {loading ? (
          <div className="empty-state">{t("loading")}...</div>
        ) : filteredEvents.length === 0 ? (
          <div className="empty-state">{t("noData")}. {t("refreshInSeconds")}.</div>
        ) : (
          <div className="list">
            {filteredEvents.map((e) => {
              const isBuy = e.side === "BUY";
              const color = isBuy ? "#34d399" : "#f87171";
              return (
                <div key={e.id} className="item" style={{ borderColor: `${color}66` }}>
                  <div className="item-main">
                    <span className="side-badge" style={{ background: `${color}22`, color }}>{isBuy ? "🟢" : "🔴"}</span>
                    <div>
                      <div className="pair">{e.coin.replace(/USDT$/, "")} <span style={{ color, fontSize: 12 }}>{isBuy ? t("largeBuy").toUpperCase() : t("largeSell").toUpperCase()}</span> <span style={{ color: "#a2a9b5", fontSize: 10 }}>{e.category === "linear" ? "PERPETUAL" : "SPOT"}</span></div>
                      <div className="meta">Fiyat: {fmtPrice(e.price)} · {timeAgo(e.created_at)}</div>
                    </div>
                  </div>
                  <div className="amount" style={{ color }}>{fmtUsd(e.amount_usd)}</div>
                </div>
              );
            })}
          </div>
        )}

        <div className="footer-mark">{brand.footer_text || brand.brand_name || "Whale Radar"}</div>
      </div>
    </div>
  );
}
