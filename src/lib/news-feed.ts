export const NEWS_REFRESH_MS = 4 * 60 * 1000;
export const NEWS_CACHE_MS = 3 * 60 * 1000;
export const NEWS_MAX_ITEMS = 60;

export interface NewsSource { id: string; name: string; url: string; }
export interface NewsItem {
  id: string; title: string; url: string; source: string; publishedAt: string; tags: string[];
  imageUrl?: string;
}
export interface NewsSourceStatus {
  id: string; name: string; url: string; status: "ok" | "error"; itemCount: number; error?: string;
}
export interface NewsFeedPayload {
  items: NewsItem[]; sources: NewsSourceStatus[]; fetchedAt: string; stale: boolean;
}
const ENTITY_MAP: Record<string, string> = { amp: "&", apos: "'", gt: ">", lt: "<", nbsp: " ", quot: '"' };
export function decodeXmlEntities(value: string): string {
  return value.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, code: string) => {
    if (code[0] === "#") {
      const hexadecimal = code[1]?.toLowerCase() === "x";
      const parsed = Number.parseInt(code.slice(hexadecimal ? 2 : 1), hexadecimal ? 16 : 10);
      return Number.isFinite(parsed) && parsed >= 0 && parsed <= 0x10ffff ? String.fromCodePoint(parsed) : entity;
    }
    return ENTITY_MAP[code.toLowerCase()] ?? entity;
  });
}
function cleanText(value: string): string {
  return decodeXmlEntities(value.replace(/^\s*<!\[CDATA\[/i, "").replace(/\]\]>\s*$/i, "").replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ").trim();
}
function escapeRegExp(value: string): string { return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
function tagText(block: string, tagNames: string[]): string {
  for (const tagName of tagNames) {
    const tag = escapeRegExp(tagName);
    const match = new RegExp(`<(?:[\\w.-]+:)?${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w.-]+:)?${tag}\\s*>`, "i").exec(block);
    if (match?.[1] != null) return cleanText(match[1]);
  }
  return "";
}
function tagValues(block: string, tagName: string): string[] {
  const tag = escapeRegExp(tagName);
  const expression = new RegExp(`<(?:[\\w.-]+:)?${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w.-]+:)?${tag}\\s*>`, "gi");
  return Array.from(block.matchAll(expression), (match) => cleanText(match[1] ?? "")).filter(Boolean);
}
function articleLink(block: string): string {
  const textLink = tagText(block, ["link"]);
  if (textLink) return textLink;
  const atomLink = /<link\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>/i.exec(block);
  return decodeXmlEntities(atomLink?.[1] ?? atomLink?.[2] ?? "").trim();
}
function articleImage(block: string): string | undefined {
  const tags = block.match(/<(?:media:)?(?:thumbnail|content|enclosure|img)\\b[^>]*>/gi) ?? [];
  for (const tag of tags) {
    const isImageElement = /^<img\\b/i.test(tag);
    const isThumbnail = /thumbnail\\b/i.test(tag);
    const type = /\\btype\\s*=\\s*(?:"([^"]+)"|'([^']+)')/i.exec(tag);
    if (!isImageElement && !isThumbnail && type && !/^image\\//i.test(type[1] ?? type[2] ?? "")) continue;
    const match = /\\b(?:url|src)\\s*=\\s*(?:"([^"]+)"|'([^']+)'|([^\\s>]+))/i.exec(tag);
    const url = match?.[1] ?? match?.[2] ?? match?.[3];
    if (url && /^https?:\\/\\//i.test(url)) return decodeXmlEntities(url);
  }
  return undefined;
}
export function canonicalNewsUrl(value: string): string | null {
  try {
    const url = new URL(decodeXmlEntities(value).trim());
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    url.hash = "";
    for (const key of Array.from(url.searchParams.keys())) if (/^(utm_|fbclid$|gclid$|mc_cid$|mc_eid$)/i.test(key)) url.searchParams.delete(key);
    url.searchParams.sort();
    if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/+$/, "");
    return url.toString();
  } catch { return null; }
}
const COIN_PATTERNS: Array<{ tag: string; pattern: RegExp }> = [
  { tag: "BTC", pattern: /\b(?:bitcoin|btc)\b/i }, { tag: "ETH", pattern: /\b(?:ethereum|eth)\b/i },
  { tag: "SOL", pattern: /\b(?:solana|sol)\b/i }, { tag: "XRP", pattern: /\b(?:xrp|ripple)\b/i },
  { tag: "BNB", pattern: /\b(?:bnb|binance coin)\b/i }, { tag: "DOGE", pattern: /\b(?:dogecoin|doge)\b/i },
  { tag: "ADA", pattern: /\b(?:cardano|ada)\b/i }, { tag: "AVAX", pattern: /\b(?:avalanche|avax)\b/i },
  { tag: "LINK", pattern: /\bchainlink\b/i }, { tag: "USDT", pattern: /\b(?:tether|usdt)\b/i },
  { tag: "USDC", pattern: /\busdc\b/i },
];
function groundedTags(block: string, title: string): string[] {
  const categories = tagValues(block, "category").slice(0, 4);
  const articleText = `${title} ${tagText(block, ["description", "summary", "encoded"])}`;
  const coinTags = COIN_PATTERNS.filter(({ pattern }) => pattern.test(articleText)).map(({ tag }) => tag);
  const seen = new Set<string>();
  return [...coinTags, ...categories].filter((tag) => {
    const normalized = tag.trim().slice(0, 60); const key = normalized.toLowerCase();
    if (!normalized || seen.has(key)) return false; seen.add(key); return true;
  }).slice(0, 5);
}
function entryBlocks(xml: string): string[] {
  const withoutComments = xml.replace(/<!--[\s\S]*?-->/g, "");
  const rssItems = Array.from(withoutComments.matchAll(/<item(?:\s[^>]*)?>[\s\S]*?<\/item\s*>/gi), (match) => match[0]);
  if (rssItems.length > 0) return rssItems;
  return Array.from(withoutComments.matchAll(/<entry(?:\s[^>]*)?>[\s\S]*?<\/entry\s*>/gi), (match) => match[0]);
}
export function parseNewsFeed(xml: string, source: NewsSource): NewsItem[] {
  const items: NewsItem[] = [];
  for (const block of entryBlocks(xml).slice(0, 40)) {
    const title = tagText(block, ["title"]); const url = canonicalNewsUrl(articleLink(block));
    const dateText = tagText(block, ["pubDate", "published", "updated", "date"]); const publishedMs = Date.parse(dateText);
    if (!title || title.length > 1000 || !url || !dateText || !Number.isFinite(publishedMs)) continue;
    items.push({ id: url, title, url, source: source.name, publishedAt: new Date(publishedMs).toISOString(), tags: groundedTags(block, title), imageUrl: articleImage(block) });
  }
  if (items.length === 0) throw new Error("Feed contained no valid dated articles");
  return items;
}
export function mergeNewsItems(items: NewsItem[]): NewsItem[] {
  const unique = new Map<string, NewsItem>();
  for (const item of items) {
    const canonical = canonicalNewsUrl(item.url); if (!canonical) continue;
    const existing = unique.get(canonical);
    if (!existing || Date.parse(item.publishedAt) > Date.parse(existing.publishedAt)) unique.set(canonical, { ...item, id: canonical, url: canonical });
  }
  return Array.from(unique.values()).sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)).slice(0, NEWS_MAX_ITEMS);
}
