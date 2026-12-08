import { describe, expect, it } from "bun:test";
import {
  canonicalNewsUrl,
  mergeNewsItems,
  parseNewsFeed,
  type NewsItem,
  type NewsSource,
} from "../src/lib/news-feed";

const source: NewsSource = { id: "test", name: "Test Publisher", url: "https://example.com/feed" };

describe("news feed parsing", () => {
  it("parses real RSS fields, CDATA, categories, and grounded coin tags", () => {
    const xml = `<?xml version="1.0"?><rss><channel><item>
      <title><![CDATA[Bitcoin &amp; Ethereum market update]]></title>
      <link>https://example.com/articles/update?utm_source=rss</link>
      <pubDate>Tue, 08 Dec 2026 09:00:00 GMT</pubDate>
      <category>Markets</category>
      <description><![CDATA[Bitcoin and Ethereum moved today.]]></description>
    </item></channel></rss>`;

    expect(parseNewsFeed(xml, source)).toEqual([
      {
        id: "https://example.com/articles/update",
        title: "Bitcoin & Ethereum market update",
        url: "https://example.com/articles/update",
        source: "Test Publisher",
        publishedAt: "2026-12-08T09:00:00.000Z",
        tags: ["BTC", "ETH", "Markets"],
      },
    ]);
  });

  it("parses Atom links and timestamps without inventing categories", () => {
    const xml = `<feed><entry><title>Regulation update</title>
      <link rel="alternate" href="https://example.com/regulation?a=1" />
      <updated>2026-12-08T08:30:00Z</updated></entry></feed>`;
    const items = parseNewsFeed(xml, source);
    expect(items[0]?.url).toBe("https://example.com/regulation?a=1");
    expect(items[0]?.publishedAt).toBe("2026-12-08T08:30:00.000Z");
    expect(items[0]?.tags).toEqual([]);
  });

  it("skips malformed entries and fails closed when no valid article remains", () => {
    const mixed = `<rss><item><title>Missing date</title><link>https://example.com/a</link></item>
      <item><title>Valid</title><link>https://example.com/b</link><pubDate>Tue, 08 Dec 2026 07:00:00 GMT</pubDate></item></rss>`;
    expect(parseNewsFeed(mixed, source)).toHaveLength(1);
    expect(() => parseNewsFeed("<html>not a feed</html>", source)).toThrow(
      "no valid dated articles",
    );
  });

  it("canonicalizes tracking parameters and deduplicates by canonical URL", () => {
    expect(canonicalNewsUrl("https://EXAMPLE.com/story/?utm_source=rss&b=2&a=1#top")).toBe(
      "https://example.com/story?a=1&b=2",
    );
    const base: NewsItem = {
      id: "old",
      title: "Original title",
      url: "https://example.com/story?utm_source=rss",
      source: "Test Publisher",
      publishedAt: "2026-12-08T07:00:00.000Z",
      tags: [],
    };
    expect(mergeNewsItems([base, { ...base, url: "https://example.com/story#top" }])).toHaveLength(
      1,
    );
    expect(canonicalNewsUrl("javascript:alert(1)")).toBeNull();
  });

  it("sorts newest first without adding unsupported tags", () => {
    const xml = `<rss>
      <item><title>Older general news</title><link>https://example.com/old</link><pubDate>Tue, 08 Dec 2026 07:00:00 GMT</pubDate></item>
      <item><title>Newer general news</title><link>https://example.com/new</link><pubDate>Tue, 08 Dec 2026 09:00:00 GMT</pubDate></item>
    </rss>`;
    const items = mergeNewsItems(parseNewsFeed(xml, source));
    expect(items.map((item) => item.title)).toEqual(["Newer general news", "Older general news"]);
    expect(items.every((item) => item.tags.length === 0)).toBe(true);
  });
});
