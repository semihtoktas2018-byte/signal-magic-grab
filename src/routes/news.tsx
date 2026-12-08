import { createFileRoute } from "@tanstack/react-router";
import CryptoNewsFeed from "@/components/CryptoNewsFeed";

export const Route = createFileRoute("/news")({
  head: () => ({
    meta: [
      { title: "Canlı Haber Akışı | Market Analysis Terminal" },
      {
        name: "description",
        content:
          "CoinDesk, Cointelegraph ve Decrypt kaynaklarından en yeni kripto para haberleri ve piyasa gündemi.",
      },
      { property: "og:title", content: "Canlı Haber Akışı | Market Analysis Terminal" },
      {
        property: "og:description",
        content: "Yayıncı kaynağı, yayın zamanı ve orijinal bağlantısıyla güncel kripto haberleri.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CryptoNewsFeed,
});
