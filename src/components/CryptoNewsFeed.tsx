import { useCallback, useEffect, useRef, useState } from "react";
import { Clock3, ExternalLink, RefreshCw } from "lucide-react";
import { NEWS_REFRESH_MS, type NewsFeedPayload } from "@/lib/news-feed";
import "./CryptoNewsFeed.css";

function formatDate(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Zaman bilgisi yok";
  return new Intl.DateTimeFormat("tr-TR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export default function CryptoNewsFeed() {
  const [feed, setFeed] = useState<NewsFeedPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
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
      const response = await fetch("/api/public/news", {
        cache: "no-store",
        headers: { Accept: "application/json" },
        signal: abortController.signal,
      });
      const payload = (await response.json()) as NewsFeedPayload;
      if (!payload || !Array.isArray(payload.items) || !Array.isArray(payload.sources)) {
        throw new Error("Haber servisi geçersiz bir yanıt döndürdü");
      }
      if (!mounted.current) return;

      if (!response.ok) {
        setFeed((current) =>
          current?.items.length ? { ...current, sources: payload.sources, stale: true } : payload,
        );
        throw new Error("Haber kaynaklarına şu anda ulaşılamıyor");
      }

      setFeed(payload);
      setLoadError(null);
    } catch (error) {
      if (!mounted.current || abortController.signal.aborted) return;
      setLoadError(error instanceof Error ? error.message : "Haber akışı alınamadı");
    } finally {
      if (mounted.current) {
        setLoading(false);
        setRefreshing(false);
      }
      pending.current = false;
      controller.current = null;
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    void refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, NEWS_REFRESH_MS);

    return () => {
      mounted.current = false;
      window.clearInterval(timer);
      controller.current?.abort();
      pending.current = false;
    };
  }, [refresh]);

  const hasItems = Boolean(feed?.items.length);
  const stale = Boolean(feed?.stale || (loadError && hasItems));
  const unavailableSources = feed?.sources.filter((source) => source.status === "error") ?? [];

  return (
    <main className="news-shell">
      <div className="news-container">
        <nav className="news-nav" aria-label="Ana navigasyon">
          <a className="news-brand" href="/">
            MARKET ANALYSIS TERMINAL
          </a>
          <div className="news-nav-links">
            <a href="/">Ana Sayfa</a>
            <a href="/signals">Sinyal Terminali</a>
            <a href="/performance">Performans</a>
            <a href="/whale">Whale Radar</a>
            <a href="/exchange">Borsa Karşılaştır</a>
            <a href="/radar">Piyasa Röntgeni</a>
            <a className="active" href="/news" aria-current="page">
              Haberler
            </a>
          </div>
        </nav>

        <header className="news-header">
          <div>
            <div className="news-eyebrow">KAYNAKLI PİYASA GÜNDEMİ · RSS</div>
            <h1>Canlı Haber Akışı</h1>
            <p>
              CoinDesk, Cointelegraph ve Decrypt yayınlarından en yeni kripto haberleri. Başlıklar
              ve bağlantılar doğrudan yayıncıların açık RSS akışlarından alınır.
            </p>
          </div>
          <button
            className="news-refresh"
            type="button"
            onClick={() => void refresh()}
            disabled={refreshing}
            aria-label="Haberleri şimdi yenile"
          >
            <RefreshCw size={16} className={refreshing ? "news-spin" : undefined} />
            {refreshing ? "Yenileniyor…" : "Şimdi yenile"}
          </button>
        </header>

        <div className="news-meta" aria-live="polite">
          <span>
            <Clock3 size={13} /> Son güncelleme: {feed ? formatDate(feed.fetchedAt) : "Henüz yok"}
          </span>
          <span>4 dakikada bir otomatik yenilenir</span>
          {feed && <span>{feed.items.length} haber</span>}
        </div>

        {feed && (
          <div className="news-sources" aria-label="Haber kaynağı durumları">
            {feed.sources.map((source) => (
              <span
                className={`news-source news-source-${source.status}`}
                key={source.id}
                title={source.error ?? `${source.itemCount} haber alındı`}
              >
                <span className="news-source-dot" />
                {source.name} ·{" "}
                {source.status === "ok" ? `${source.itemCount} haber` : "kullanılamıyor"}
              </span>
            ))}
          </div>
        )}

        {stale && (
          <div className="news-alert" role="status">
            Kaynaklara ulaşılamıyor. Son başarılı güncellemeden kalan haberler gösteriliyor.
          </div>
        )}
        {loadError && !hasItems && (
          <div className="news-alert news-alert-error" role="alert">
            {loadError}. Akış kullanılamadığında içerik üretilmez; bir sonraki otomatik yenilemede
            tekrar denenir.
          </div>
        )}
        {!stale && unavailableSources.length > 0 && hasItems && (
          <div className="news-alert" role="status">
            Bazı kaynaklar kullanılamıyor:{" "}
            {unavailableSources.map((source) => source.name).join(", ")}. Diğer kaynaklardan alınan
            gerçek haberler gösteriliyor.
          </div>
        )}

        {loading && !feed ? (
          <div className="news-empty" role="status">
            Açık RSS kaynaklarından haberler yükleniyor…
          </div>
        ) : hasItems ? (
          <section className="news-grid" aria-label="En yeni haberler">
            {feed?.items.map((item) => (
              <article className="news-card" key={item.id}>
                <div className="news-card-top">
                  <span className="news-card-source">{item.source}</span>
                  <time dateTime={item.publishedAt}>{formatDate(item.publishedAt)}</time>
                </div>
                <a className="news-title" href={item.url} target="_blank" rel="noopener noreferrer">
                  <h2>{item.title}</h2>
                  <ExternalLink size={15} aria-hidden="true" />
                </a>
                {item.tags.length > 0 && (
                  <div className="news-tags" aria-label="Haber etiketleri">
                    {item.tags.map((tag) => (
                      <span className="news-tag" key={tag}>
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </section>
        ) : (
          <div className="news-empty">
            Şu anda gösterilecek doğrulanmış haber yok. Kaynaklar kullanılabilir olduğunda akış
            otomatik olarak yenilenir.
          </div>
        )}

        <footer className="news-footer">
          Haber başlıkları ilgili yayıncılara aittir. Başlığa tıklamak sizi orijinal habere
          yönlendirir. Bu akış piyasa yorumu veya yatırım tavsiyesi üretmez.
        </footer>
      </div>
    </main>
  );
}
