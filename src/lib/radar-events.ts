export interface RadarEventInput {
  symbol: string;
  priceChangePct: number | null;
  oiChangePct: number | null;
  fundingRate: number | null;
  longSharePct: number | null;
  bidSharePct: number | null;
}

export interface RadarEvent {
  id: string;
  title: string;
  detail: string;
}

const fmt = (value: number, digits = 2) =>
  new Intl.NumberFormat("tr-TR", { maximumFractionDigits: digits }).format(value);

/**
 * Transparent, rule-based market context alerts.
 * Thresholds are heuristics for attention, not validated trading signals.
 */
export function detectRadarEvents(input: RadarEventInput): RadarEvent[] {
  const events: RadarEvent[] = [];
  const pair = input.symbol.replace(/USDT$/, "");

  if (input.priceChangePct != null && Math.abs(input.priceChangePct) >= 3) {
    events.push({
      id: "price-move",
      title: `${pair}: güçlü 24 saatlik fiyat hareketi`,
      detail: `24 saatlik değişim ${input.priceChangePct > 0 ? "+" : ""}${fmt(input.priceChangePct)}%. İzleme eşiği ±3%; tek başına yön tahmini değildir.`,
    });
  }

  if (input.oiChangePct != null && Math.abs(input.oiChangePct) >= 1) {
    events.push({
      id: "oi-change",
      title: `${pair}: açık pozisyon değişimi`,
      detail: `Son iki 5 dakikalık ölçüm arasında açık pozisyon ${input.oiChangePct > 0 ? "+" : ""}${fmt(input.oiChangePct)}% değişti. Fiyatla birlikte değerlendirilmelidir.`,
    });
  }

  if (input.fundingRate != null && Math.abs(input.fundingRate) >= 0.0003) {
    const pct = input.fundingRate * 100;
    events.push({
      id: "funding-extreme",
      title: `${pair}: fonlama oranı uç bölgede`,
      detail: `Fonlama ${pct > 0 ? "+" : ""}${fmt(pct, 4)}%. İzleme eşiği mutlak %0,03; pozisyon yoğunluğuna işaret edebilir, kesin yön vermez.`,
    });
  }

  if (input.longSharePct != null && (input.longSharePct >= 70 || input.longSharePct <= 30)) {
    events.push({
      id: "account-skew",
      title: `${pair}: long/short hesap dağılımı dengesiz`,
      detail: `Long hesap payı %${fmt(input.longSharePct, 1)}, short payı %${fmt(100 - input.longSharePct, 1)}. Ölçüm pozisyon büyüklüğünü değil hesap sayısını gösterir.`,
    });
  }

  if (input.bidSharePct != null && (input.bidSharePct >= 65 || input.bidSharePct <= 35)) {
    events.push({
      id: "book-imbalance",
      title: `${pair}: emir defteri tarafı ağır basıyor`,
      detail: `İlk 50 seviyede alış derinliği %${fmt(input.bidSharePct, 1)}, satış derinliği %${fmt(100 - input.bidSharePct, 1)}. Emirler iptal edilebilir; bu anlık görüntüdür.`,
    });
  }

  return events;
}
