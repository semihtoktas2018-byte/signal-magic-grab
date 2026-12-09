import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Clock3, ExternalLink, RefreshCw, Radio, Search } from "lucide-react";
import { NEWS_REFRESH_MS, type NewsFeedPayload } from "@/lib/news-feed";
import { useIsAdmin } from "@/hooks/use-is-admin";
import "./CryptoNewsFeed.css";

function formatDate(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Zaman bilgisi yok";
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short" }).format(date);
}
const TAG_LABELS: Record<string, string> = {
  bitcoin: "Bitcoin", markets: "Piyasalar", market: "Piyasalar", latest_news: "Son Haberler",
  artificial_intelligence: "Yapay Zekâ", regulation: "Düzenlemeler", defi: "DeFi",
  ethereum: "Ethereum", altcoins: "Altcoinler", business: "Şirketler", policy: "Politika",
};
function tagLabel(tag: string) {
  return TAG_LABELS[tag.toLowerCase().replace(/[ -]/g, "_")] ?? tag;
}
const FILTERS = ["Tümü", "Bitcoin", "Altcoinler", "Piyasalar", "Yapay Zekâ", "DeFi", "Düzenlemeler"];

export default function CryptoNewsFeed() {
  const isAdmin = useIsAdmin();
  const [feed, setFeed] = useState<NewsFeedPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState("Tümü");
  const [search, setSearch] = useState("");
  const mounted = useRef(false);
  const pending = useRef(false);
  const controller = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    if (pending.current) return;
    pending.current = true;
    setRefreshing(true);
    const abortController = new AbortController();
    controller.current = abortController;
    try {
      const response = await fetch("/api/public/news", { cache: "no-store", headers: { Accept: "application/json" }, signal: abortController.signal });
      const payload = (await response.json()) as NewsFeedPayload;
      if (!payload || !Array.isArray(payload.items) || !Array.isArray(payload.sources)) throw new Error("Haber servisi geçersiz yanıt verdi");
      if (!mounted.current) return;
      if (!response.ok) {
        setFeed((current) => current?.items.length ? { ...current, sources: payload.sources, stale: true } : payload);
        throw new Error("Haber kaynaklarına şu anda ulaşılamıyor");
      }
      setFeed(payload);
      setLoadError(null);
    } catch (error) {
      if (!mounted.current || abortController.signal.aborted) return;
      setLoadError(error instanceof Error ? error.message : "Haber akışı alınamadı");
    } finally {
      if (mounted.current) { setLoading(false); setRefreshing(false); }
      pending.current = false;
      controller.current = null;
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    void refresh();
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void refresh(); }, NEWS_REFRESH_MS);
    return () => { mounted.current = false; window.clearInterval(timer); controller.current?.abort(); pending.current = false; };
  }, [refresh]);

  const items = feed?.items ?? [];
  const filteredItems = useMemo(() => items.filter((item) => {
    const haystack = `${item.title} ${item.tags.join(" ")}`.toLocaleLowerCase("tr-TR");
    const matchesSearch = !search || haystack.includes(search.toLocaleLowerCase("tr-TR"));
    const filterKey = activeFilter === "Yapay Zekâ" ? "artificial intelligence" : activeFilter.toLowerCase();
    const matchesFilter = activeFilter === "Tümü" || haystack.includes(filterKey) ||
      (activeFilter === "Altcoinler" && /eth|sol|xrp|bnb|doge|ada|avax/i.test(haystack));
    return matchesSearch && matchesFilter;
  }), [items, activeFilter, search]);

  const hasItems = items.length > 0;
  const stale = Boolean(feed?.stale || (loadError && hasItems));
  const unavailableSources = feed?.sources.filter((source) => source.status === "error") ?? [];
  const featured = filteredItems[0];
  const tickerItems = items.slice(0, 12);

  return (
    <main className="news-shell">
      <div className="news-container">
        <nav className="news-nav" aria-label="Ana navigasyon">
          <a className="news-brand" href="/">KELTOŞ · PİYASA TERMİNALİ</a>
          <div className="news-nav-links">
            <a href="/">Ana Sayfa</a><a href="/signals">Sinyal Terminali</a><a href="/performance">Performans</a>
            <a href="/whale">Whale Radar</a><a href="/exchange">Borsa Karşılaştır</a><a href="/radar">Piyasa Röntgeni</a>
            <a className="active" href="/news" aria-current="page">Haber Merkezi</a>
            {isAdmin && <a href="/branding">Marka ayarları</a>}
            {isAdmin && <a href="/admin/users">Kullanıcı yönetimi</a>}
          </div>
        </nav>

        <header className="news-header">
          <div>
            <div className="news-eyebrow"><Radio size={13} /> KAYNAKLI PİYASA GÜNDEMİ · CANLI RSS</div>
            <h1>Kripto Haber Merkezi</h1>
            <p>Global kripto piyasalarından son gelişmeler. Haber başlıkları Türkçeye çevrilir; her haberin orijinal kaynağı tek tıkla açılır.</p>
          </div>
          <button className="news-refresh" type="button" onClick={() => void refresh()} disabled={refreshing} aria-label="Haberleri şimdi yenile">
            <RefreshCw size={16} className={refreshing ? "news-spin" : undefined} />{refreshing ? "Yenileniyor…" : "Şimdi yenile"}
          </button>
        </header>

        <div className="news-meta" aria-live="polite">
          <span><span className="news-live-dot" /> CANLI AKIŞ</span>
          <span><Clock3 size={13} /> Son güncelleme: {feed ? formatDate(feed.fetchedAt) : "Henüz yok"}</span>
          <span>4 dakikada bir yenilenir</span><span>{items.length} haber</span>
        </div>

        {tickerItems.length > 0 && (
          <div className="news-ticker" aria-label="Son dakika haber başlıkları">
            <span className="news-ticker-label">SON DAKİKA</span>
            <div className="news-ticker-window"><div className="news-ticker-track">
              {[...tickerItems, ...tickerItems].map((item, index) => <a key={item.id + index} href={item.url} target="_blank" rel="noopener noreferrer">{item.title}<b>✦</b></a>)}
            </div></div>
          </div>
        )}

        {feed && <div className="news-sources" aria-label="Haber kaynakları">
          {feed.sources.map((source) => <span className={`news-source news-source-${source.status}`} key={source.id} title={source.error ?? `${source.itemCount} haber alındı`}>
            <span className="news-source-dot" />{source.name} · {source.status === "ok" ? `${source.itemCount} haber` : "ulaşılamıyor"}
          </span>)}
        </div>}

        {stale && <div className="news-alert" role="status">Kaynaklara ulaşılamıyor. Son başarılı güncellemedeki haberler gösteriliyor.</div>}
        {loadError && !hasItems && <div className="news-alert news-alert-error" role="alert">{loadError}. Sonraki yenilemede tekrar denenecek.</div>}
        {!stale && unavailableSources.length > 0 && hasItems && <div className="news-alert" role="status">Bazı kaynaklar şu anda kullanılamıyor: {unavailableSources.map((source) => source.name).join(", ")}.</div>}

        {loading && !feed ? <div className="news-empty">Canlı haber kaynaklarına bağlanılıyor…</div> : hasItems ? (
          <>
            {featured && <a className="news-featured" href={featured.url} target="_blank" rel="noopener noreferrer">
              {featured.imageUrl ? <img src={featured.imageUrl} alt="" loading="lazy" /> : <div className="news-featured-art"><span>KRİPTO GÜNDEMİ</span><strong>ÖNE ÇIKAN<br/>HABER</strong></div>}
              <div className="news-featured-shade" />
              <div className="news-featured-content"><span className="news-featured-kicker">GÜNDEMDE ÖNE ÇIKAN</span><span className="news-featured-source">{featured.source} · {formatDate(featured.publishedAt)}</span><h2>{featured.title}</h2><span className="news-featured-link">Haberi oku <ExternalLink size={14}/></span></div>
            </a>}
            <div className="news-toolbar">
              <div className="news-filters" role="group" aria-label="Haber kategorisi">
                {FILTERS.map((filter) => <button type="button" key={filter} className={activeFilter === filter ? "active" : ""} onClick={() => setActiveFilter(filter)}>{filter}</button>)}
              </div>
              <label className="news-search"><Search size={15}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Haberlerde ara…" /></label>
            </div>
            <div className="news-grid" aria-label="Haber listesi">
              {filteredItems.filter((item) => item.id !== featured?.id).map((item) => <article className="news-card" key={item.id}>
                {item.imageUrl ? <a className="news-card-image" href={item.url} target="_blank" rel="noopener noreferrer"><img src={item.imageUrl} alt="" loading="lazy"/></a> : <div className="news-card-image news-card-image-empty"><span>{item.tags[0] ?? "PİYASA"}</span></div>}
                <div className="news-card-body">
                  <div className="news-card-top"><span className="news-card-source">{item.source}</span><time dateTime={item.publishedAt}>{formatDate(item.publishedAt)}</time></div>
                  <a className="news-title" href={item.url} target="_blank" rel="noopener noreferrer"><h2>{item.title}</h2><ExternalLink size={15}/></a>
                  {item.tags.length > 0 && <div className="news-tags">{item.tags.map((tag) => <span className="news-tag" key={tag}>{tagLabel(tag)}</span>)}</div>}
                </div>
              </article>)}
            </div>
            {filteredItems.length === 0 && <div className="news-empty">Bu filtreyle eşleşen haber bulunamadı.</div>}
          </>
        ) : <div className="news-empty">Şu anda gösterilecek doğrulanmış haber yok. Kaynaklar erişilebilir olduğunda akış yenilenecek.</div>}

        <footer className="news-footer">Haber başlıkları otomatik çevrilir; çeviride hata olabilir. Tam içerik ve kesin ifade için orijinal yayıncı bağlantısını açın. Bu sayfa yatırım tavsiyesi vermez.</footer>
      </div>
    </main>
  );
}
