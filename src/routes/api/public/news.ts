import { createFileRoute } from "@tanstack/react-router";
import {
  mergeNewsItems, NEWS_CACHE_MS, parseNewsFeed,
  type NewsFeedPayload, type NewsItem, type NewsSource, type NewsSourceStatus,
} from "@/lib/news-feed";

const SOURCES: NewsSource[] = [
  { id: "coindesk", name: "CoinDesk", url: "https://www.coindesk.com/arc/outboundfeeds/rss/" },
  { id: "cointelegraph", name: "Cointelegraph", url: "https://cointelegraph.com/rss" },
  { id: "decrypt", name: "Decrypt", url: "https://decrypt.co/feed" },
];
const FETCH_TIMEOUT_MS = 8_000;
const MAX_FEED_BYTES = 1_500_000;
const STALE_CACHE_MS = 30 * 60 * 1000;
let cache: { payload: NewsFeedPayload; cachedAt: number } | undefined;
const translationCache = new Map<string, string>();
const RESPONSE_HEADERS = {
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "public, max-age=60, stale-while-revalidate=240",
  "Content-Type": "application/json; charset=utf-8",
};

async function translateTitle(title: string): Promise<string> {
  if (translationCache.has(title)) return translationCache.get(title)!;
  try {
    const endpoint = new URL("https://translate.googleapis.com/translate_a/single");
    endpoint.searchParams.set("client", "gtx");
    endpoint.searchParams.set("sl", "auto");
    endpoint.searchParams.set("tl", "tr");
    endpoint.searchParams.set("dt", "t");
    endpoint.searchParams.set("q", title.slice(0, 450));
    const response = await fetch(endpoint, { signal: AbortSignal.timeout(4500) });
    if (!response.ok) return title;
    const data = await response.json() as unknown[][];
    const segments = Array.isArray(data[0]) ? data[0] as unknown[][] : [];
    const translated = segments.map((segment) => typeof segment[0] === "string" ? segment[0] : "").join("").trim();
    if (!translated) return title;
    translationCache.set(title, translated);
    if (translationCache.size > 500) translationCache.delete(translationCache.keys().next().value!);
    return translated;
  } catch {
    return title;
  }
}

async function translateHeadlines(items: NewsItem[]): Promise<NewsItem[]> {
  const translated: NewsItem[] = [];
  for (let index = 0; index < items.length; index += 8) {
    const batch = items.slice(index, index + 8);
    const results = await Promise.all(batch.map(async (item) => {
      const translatedTitle = await translateTitle(item.title);
      return { ...item, title: translatedTitle === item.title ? "Türkçe çeviri şu anda alınamıyor" : translatedTitle };
    }));
    translated.push(...results);
  }
  return translated;
}

async function fetchSource(source: NewsSource): Promise<{ items: NewsItem[]; status: NewsSourceStatus }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(source.url, {
      headers: { Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml", "User-Agent": "MarketAnalysisTerminalNews/1.0" },
      redirect: "follow", signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Publisher returned HTTP ${response.status}`);
    const xml = await response.text();
    if (xml.length > MAX_FEED_BYTES) throw new Error("Publisher response exceeded the size limit");
    const items = parseNewsFeed(xml, source);
    return { items, status: { ...source, status: "ok", itemCount: items.length } };
  } catch (error) {
    console.warn(`[news] ${source.name}:`, error instanceof Error ? error.message : "unknown error");
    return { items: [], status: { ...source, status: "error", itemCount: 0, error: "Kaynak şu anda kullanılamıyor" } };
  } finally { clearTimeout(timeout); }
}

async function loadNews(): Promise<{ payload: NewsFeedPayload; httpStatus: number }> {
  const results = await Promise.all(SOURCES.map(fetchSource));
  const sources = results.map((result) => result.status);
  const items = await translateHeadlines(mergeNewsItems(results.flatMap((result) => result.items)));
  const now = Date.now();
  if (items.length > 0) {
    const payload: NewsFeedPayload = { items, sources, fetchedAt: new Date(now).toISOString(), stale: false };
    cache = { payload, cachedAt: now };
    return { payload, httpStatus: 200 };
  }
  if (cache && now - cache.cachedAt <= STALE_CACHE_MS) return { payload: { ...cache.payload, sources, stale: true }, httpStatus: 200 };
  return { payload: { items: [], sources, fetchedAt: new Date(now).toISOString(), stale: false }, httpStatus: 503 };
}

export const Route = createFileRoute("/api/public/news")({
  server: {
    handlers: {
      GET: async () => {
        const now = Date.now();
        if (cache && now - cache.cachedAt < NEWS_CACHE_MS) return Response.json(cache.payload, { headers: RESPONSE_HEADERS });
        const { payload, httpStatus } = await loadNews();
        return Response.json(payload, { status: httpStatus, headers: RESPONSE_HEADERS });
      },
      OPTIONS: async () => new Response(null, { status: 204, headers: RESPONSE_HEADERS }),
    },
  },
});
