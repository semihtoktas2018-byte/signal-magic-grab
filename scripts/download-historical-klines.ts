import { fetchHistoricalKlines } from "../supabase/functions/kpk-signals-cron/_shared/historical-kline-loader.ts";

const symbols = [
  "BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT", "XRPUSDT",
  "ADAUSDT", "DOGEUSDT", "AVAXUSDT", "LINKUSDT",
];
const intervalMs = 15 * 60 * 1000;
const days = Number(Deno.args[0] ?? "30");
if (!Number.isInteger(days) || days < 1 || days > 90) {
  throw new RangeError("days must be an integer between 1 and 90");
}

const now = Date.now();
const lastClosedOpenTime = Math.floor(now / intervalMs) * intervalMs - intervalMs;
const expectedCandles = days * 96;
const startTimeMs = lastClosedOpenTime - (expectedCandles - 1) * intervalMs;
await Deno.mkdir("artifacts/historical-klines", { recursive: true });

const manifest: Array<Record<string, unknown>> = [];
for (const symbol of symbols) {
  const startedAt = Date.now();
  const candles = await fetchHistoricalKlines({
    symbol,
    category: "spot",
    intervalMinutes: 15,
    startTimeMs,
    endTimeMs: lastClosedOpenTime,
    pageLimit: 1000,
    requireComplete: true,
    maxRetries: 3,
  });
  const file = `artifacts/historical-klines/${symbol}-spot-15m.json`;
  await Deno.writeTextFile(file, JSON.stringify({
    source: "Bybit V5 /v5/market/kline",
    category: "spot",
    symbol,
    intervalMinutes: 15,
    startTimeMs,
    endTimeMs: lastClosedOpenTime,
    downloadedAt: new Date().toISOString(),
    candleCount: candles.length,
    candles,
  }, null, 2));
  manifest.push({
    symbol,
    status: "complete",
    candleCount: candles.length,
    expectedCandles,
    firstOpenTime: candles[0].openTime,
    lastOpenTime: candles[candles.length - 1].openTime,
    durationMs: Date.now() - startedAt,
    file,
  });
  console.log(`OK ${symbol}: ${candles.length}/${expectedCandles} candles`);
  await new Promise((resolve) => setTimeout(resolve, 200));
}

await Deno.writeTextFile(
  "artifacts/historical-klines/manifest.json",
  JSON.stringify({
    source: "Bybit V5 public market data",
    generatedAt: new Date().toISOString(),
    intervalMinutes: 15,
    days,
    symbols: manifest,
    allComplete: manifest.length === symbols.length &&
      manifest.every((item) => item.status === "complete" && item.candleCount === expectedCandles),
  }, null, 2),
);
console.log("Historical dataset download and validation completed.");
