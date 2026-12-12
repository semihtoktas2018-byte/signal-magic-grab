import { createFileRoute } from "@tanstack/react-router";
import { BorsaTerminal } from "@/components/bist/BorsaTerminal";

export const Route = createFileRoute("/borsa")({
  head: () => ({
    meta: [
      { title: "KELTOŞ Borsa Analytics | Equity Intelligence" },
      { name: "description", content: "Borsa İstanbul şirketleri için finansal kalite, değerleme ve bilanço dipnotu araştırma terminali." },
      { property: "og:title", content: "KELTOŞ Borsa Analytics" },
      { property: "og:description", content: "Kaynak kontrollü finansal analiz ve şirket karşılaştırma terminali." },
    ],
  }),
  component: BorsaTerminal,
});
