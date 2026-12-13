import {
  calculateBollingerPct,
  assembleHistoricalReplayDataset,
  calculateEma,
  calculateHistoricalReplayIndicators,
  calculateMacdHistogram,
  calculatePerformanceSummary,
  calculateNetPerformanceSummary,
  calculateRelativeVolumeRatio,
  calculateRsi,
  calculateV1Signal,
  calculateV2Signal,
  calculateWhaleFlowSnapshot,
  classifyWhaleFeedFreshness,
  compareSignalScores,
  compareV1V2,
  evaluateCandleOutcome,
  getTradeLevels,
  resolveSignalFromCandles,
  selectHistoricalWhaleSnapshot,
  validateKlineSeries,
} from "./_shared/signal-math.ts";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
function equal<T>(actual: T, expected: T, message: string): void {
  assert(Object.is(actual, expected), `${message}: expected ${String(expected)}, got ${String(actual)}`);
}
function near(actual: number, expected: number, message: string): void {
  assert(Math.abs(actual - expected) < 1e-10, `${message}: expected ${expected}, got ${actual}`);
}

Deno.test("BUY and SELL target/stop levels use the configured percentages", () => {
  const buy = getTradeLevels("BUY", 100);
  near(buy.target, 102.5, "BUY target");
  near(buy.stop, 98, "BUY stop");
  const sell = getTradeLevels("SELL", 100);
  near(sell.target, 97.5, "SELL target");
  near(sell.stop, 102, "SELL stop");
});

Deno.test("invalid entry prices are rejected", () => {
  let threw = false;
  try { getTradeLevels("BUY", 0); } catch { threw = true; }
  assert(threw, "zero entry must throw");
});

Deno.test("candle resolver handles TP, SL, both-hit and no-hit cases", () => {
  equal(evaluateCandleOutcome("BUY", 100, 103, 99), "tuttu", "BUY TP");
  equal(evaluateCandleOutcome("BUY", 100, 101, 97), "tutmadi", "BUY SL");
  equal(evaluateCandleOutcome("BUY", 100, 103, 97), "tutmadi", "same-candle both-hit uses conservative SL");
  equal(evaluateCandleOutcome("BUY", 100, 101, 99), null, "no level touched");
  equal(evaluateCandleOutcome("SELL", 100, 103, 97), "tutmadi", "SELL both-hit uses conservative SL");
  equal(evaluateCandleOutcome("SELL", 100, 98, 97), "tuttu", "SELL TP");
});

Deno.test("performance excludes pending and expired signals from hit rate and EV", () => {
  const summary = calculatePerformanceSummary([
    { signal: "BUY", result: "tuttu" },
    { signal: "BUY", result: "tutmadi" },
    { signal: "SELL", result: "tuttu" },
    { signal: "SELL", result: "bekliyor" },
    { signal: "SELL", result: "suresi_doldu" },
  ]);
  equal(summary.total, 5, "total count");
  equal(summary.closed, 3, "closed count");
  equal(summary.wins, 2, "wins");
  equal(summary.losses, 1, "losses");
  equal(summary.pending, 1, "pending");
  equal(summary.expired, 1, "expired");
  near(summary.winRatePct ?? -1, (2 / 3) * 100, "hit rate");
  near(summary.grossTheoreticalEvPct ?? -1, ((2 * 0.025 - 1 * 0.02) / 3) * 100, "gross EV");
  equal(summary.byDirection.BUY.closed, 2, "BUY closed count");
  equal(summary.byDirection.SELL.closed, 1, "SELL closed count");
});

Deno.test("net performance deducts round-trip costs and per-trade funding", () => {
  const summary = calculateNetPerformanceSummary([
    { signal: "BUY", result: "tuttu", fundingCostPct: 0.0002 },
    { signal: "SELL", result: "tutmadi", fundingCostPct: -0.0001 },
    { signal: "SELL", result: "bekliyor" },
    { signal: "BUY", result: "suresi_doldu" },
  ], {
    roundTripFeePct: 0.001,
    spreadPct: 0.0005,
    slippagePct: 0.0005,
  });
  equal(summary.closed, 2, "only decisive outcomes enter net EV");
  const expected = ((0.025 - 0.002 - 0.0002) + (-0.02 - 0.002 + 0.0001)) / 2 * 100;
  near(summary.netTheoreticalEvPct ?? 999, expected, "net theoretical EV");
  near(summary.averageFundingCostPct ?? 999, 0.00005 * 100, "average funding cost");
  equal(summary.byDirection.BUY.closed, 1, "BUY net sample count");
  equal(summary.byDirection.SELL.closed, 1, "SELL net sample count");
});

Deno.test("net performance rejects invalid execution costs and funding inputs", () => {
  let invalidCost = false;
  try {
    calculateNetPerformanceSummary([], { roundTripFeePct: -0.01, spreadPct: 0, slippagePct: 0 });
  } catch { invalidCost = true; }
  assert(invalidCost, "negative execution cost must be rejected");
  let invalidFunding = false;
  try {
    calculateNetPerformanceSummary([{ signal: "BUY", result: "tuttu", fundingCostPct: Number.NaN }], {
      roundTripFeePct: 0, spreadPct: 0, slippagePct: 0,
    });
  } catch { invalidFunding = true; }
  assert(invalidFunding, "non-finite funding must be rejected");
});

Deno.test("performance returns null rates when there are no closed signals", () => {
  const summary = calculatePerformanceSummary([
    { signal: "BUY", result: "bekliyor" },
    { signal: "SELL", result: "suresi_doldu" },
  ]);
  equal(summary.winRatePct, null, "no-sample hit rate");
  equal(summary.grossTheoreticalEvPct, null, "no-sample EV");
});

Deno.test("RSI zero is treated as a valid value, not missing data", () => {
  const result = calculateV1Signal({
    price: 105,
    prevPrice: 99,
    rsi: 0,
    prevRsi: 10,
    ema20: 100,
    ema50: 98,
    ema20Prev: 99,
    macdHist: 1,
    bbPct: 0.1,
    volumeRatio: 1.5,
    whaleBuyUsd: 500_000,
    whaleSellUsd: 100_000,
  });
  equal(result.signal, "BUY", "RSI zero should still calculate a signal");
  assert(result.score > 0, "RSI zero should not force a zero score");
});

Deno.test("successful zero Spot whale flow remains valid data and does not create whale coverage", () => {
  const result = calculateV2Signal({
    price: 105, prevPrice: 104, rsi: 42, prevRsi: 39,
    ema20: 103, ema20Prev: 102, ema50: 100,
    macdHist: 0.5, bbPct: 0.7, volRatio: 1.6,
    whaleBuyUsd: 0, whaleSellUsd: 0,
    fearGreed: null, funding: null, volatilityPct: 1.2,
  });
  equal(result.factors.find((factor) => factor.key === "whale")?.available, false, "zero whale trades are not a directional whale factor");
  equal(result.coverage, 0.75, "successful zero whale flow is excluded from directional factor coverage");
});

Deno.test("failed Spot whale feed is excluded from V2 coverage", () => {
  const result = calculateV2Signal({
    price: 105, prevPrice: 104, rsi: 42, prevRsi: 39,
    ema20: 103, ema20Prev: 102, ema50: 100,
    macdHist: 0.5, bbPct: 0.7, volRatio: 1.6,
    whaleBuyUsd: Number.NaN, whaleSellUsd: Number.NaN,
    fearGreed: null, funding: null, volatilityPct: 1.2,
  });
  equal(result.factors.find((factor) => factor.key === "whale")?.available, false, "failed whale feed must be unavailable");
  equal(result.coverage, 0.75, "failed whale feed must not inflate coverage");
});

Deno.test("Whale feed freshness rejects stale and future timestamps and accepts current data", () => {
  const now = 1_800_000_000_000;
  const maxAge = 15 * 60 * 1000;
  equal(classifyWhaleFeedFreshness(now - 60_000, now, maxAge), "fresh", "recent trade");
  equal(classifyWhaleFeedFreshness(now - maxAge - 1, now, maxAge), "stale", "old trade");
  equal(classifyWhaleFeedFreshness(now + 60_001, now, maxAge), "invalid", "future trade beyond clock skew");
  equal(classifyWhaleFeedFreshness(null, now, maxAge), "unknown", "empty trade list has unknown freshness");
  equal(classifyWhaleFeedFreshness(Number.NaN, now, maxAge), "invalid", "invalid timestamp");
  equal(classifyWhaleFeedFreshness(now - maxAge, now, maxAge), "fresh", "exact max-age boundary remains fresh");
  equal(classifyWhaleFeedFreshness(now + 60_000, now, maxAge), "fresh", "future timestamp within allowed clock skew");
  equal(classifyWhaleFeedFreshness(now + 60_001, now, maxAge), "invalid", "future timestamp beyond allowed clock skew");
  equal(classifyWhaleFeedFreshness(now, now, -1), "invalid", "negative freshness configuration");
  equal(classifyWhaleFeedFreshness(now, now, maxAge, Number.NaN), "invalid", "invalid clock-skew configuration");
});

Deno.test("Whale flow snapshot distinguishes unavailable data from valid zero flow", () => {
  const snapshot = calculateWhaleFlowSnapshot(
    { status: "error", buyUsd: 0, sellUsd: 0 },
    { status: "ok", buyUsd: 0, sellUsd: 0 },
  );
  equal(snapshot.spot.availability, "unavailable", "Spot API error");
  equal(snapshot.spot.imbalance, null, "Spot error has no measured imbalance");
  equal(snapshot.linear.availability, "no_qualifying_trades", "valid empty Linear flow");
  equal(snapshot.linear.totalUsd, 0, "valid empty Linear notional");
  equal(snapshot.relationship, "unavailable", "one unavailable market prevents cross-market inference");
});

Deno.test("Whale flow snapshot detects aligned and divergent market direction without risk labels", () => {
  const aligned = calculateWhaleFlowSnapshot(
    { status: "ok", buyUsd: 900_000, sellUsd: 100_000 },
    { status: "ok", buyUsd: 700_000, sellUsd: 300_000 },
  );
  equal(aligned.relationship, "aligned_buy", "Spot and Linear buy flow align");
  near(aligned.spot.imbalance ?? 0, 0.8, "Spot normalized imbalance");

  const divergent = calculateWhaleFlowSnapshot(
    { status: "ok", buyUsd: 100_000, sellUsd: 900_000 },
    { status: "ok", buyUsd: 800_000, sellUsd: 200_000 },
  );
  equal(divergent.relationship, "divergent", "Spot and Linear directions diverge");
});

Deno.test("Whale flow snapshot rejects malformed negative or non-finite notionals", () => {
  const snapshot = calculateWhaleFlowSnapshot(
    { status: "ok", buyUsd: Number.NaN, sellUsd: 100 },
    { status: "ok", buyUsd: -1, sellUsd: 100 },
  );
  equal(snapshot.spot.availability, "unavailable", "non-finite notional");
  equal(snapshot.linear.availability, "unavailable", "negative notional");
  equal(snapshot.relationship, "unavailable", "invalid inputs cannot produce cross-market inference");
});

Deno.test("Spot whale API failure forces V1 WAIT instead of treating missing data as zero flow", () => {
  const result = calculateV1Signal({
    price: 105, prevPrice: 99, rsi: 20, prevRsi: 25,
    ema20: 100, ema50: 98, ema20Prev: 99,
    macdHist: 1, bbPct: 0.1, volumeRatio: 1.5,
    whaleBuyUsd: 0, whaleSellUsd: 0, whaleDataStatus: "error",
  });
  equal(result.signal, "WAIT", "failed whale feed must block a directional V1 signal");
  equal(result.score, 0, "failed whale feed must not preserve a misleading score");
});

Deno.test("missing RSI remains WAIT", () => {
  const result = calculateV1Signal({
    price: 105, prevPrice: 99, rsi: null, prevRsi: null,
    ema20: 100, ema50: 98, ema20Prev: 99, macdHist: 1,
    bbPct: 0.1, volumeRatio: 1.5, whaleBuyUsd: 500_000, whaleSellUsd: 100_000,
  });
  equal(result.signal, "WAIT", "missing RSI");
});

Deno.test("EMA follows the configured recursive smoothing", () => {
  const values = calculateEma([10, 11, 12], 2);
  near(values[0], 10, "EMA first value");
  near(values[1], 10 + 2 / 3, "EMA second value");
  near(values[2], 10 + 14 / 9, "EMA third value");
});

Deno.test("RSI distinguishes rising, falling and flat markets", () => {
  const rising = calculateRsi([1, 2, 3, 4, 5], 4);
  const falling = calculateRsi([5, 4, 3, 2, 1], 4);
  const flat = calculateRsi([5, 5, 5, 5, 5], 4);
  equal(rising[4], 100, "all gains RSI");
  equal(falling[4], 0, "all losses RSI");
  equal(flat[4], 50, "flat market RSI");
  equal(calculateRsi([1, 2, 3], 4).every((value) => value === null), true, "insufficient RSI history");
});

Deno.test("MACD histogram is neutral for a flat series and positive for a rising series", () => {
  const flat = new Array(50).fill(100);
  const rising = Array.from({ length: 50 }, (_, index) => 100 + index);
  near(calculateMacdHistogram(flat), 0, "flat MACD");
  assert(calculateMacdHistogram(rising) > 0, "rising series should have positive MACD histogram");
});

Deno.test("Bollinger position handles flat and insufficient data", () => {
  equal(calculateBollingerPct(new Array(20).fill(100)), 0.5, "flat Bollinger position");
  equal(calculateBollingerPct([100, 101], 20), null, "insufficient Bollinger history");
  const pct = calculateBollingerPct(Array.from({ length: 20 }, (_, index) => 100 + index));
  assert(pct !== null && pct > 0.5, "rising series should be above the Bollinger midline");
});

Deno.test("relative volume compares the current bar to prior bars only", () => {
  const ratio = calculateRelativeVolumeRatio([...new Array(20).fill(10), 30], 20);
  equal(ratio, 3, "current volume divided by previous 20-bar average");
  equal(calculateRelativeVolumeRatio(new Array(20).fill(10), 20), null, "insufficient baseline");
  equal(calculateRelativeVolumeRatio([...new Array(20).fill(0), 10], 20), null, "zero baseline");
});

Deno.test("V2 reports actual factor coverage and normalizes only available weights", () => {
  const result = calculateV2Signal({
    price: 105, prevPrice: 104, rsi: 42, prevRsi: 39,
    ema20: 103, ema20Prev: 102, ema50: 100,
    macdHist: 0.5, bbPct: 0.7, volRatio: 1.6,
    whaleBuyUsd: 0, whaleSellUsd: 0,
    fearGreed: null, funding: null, volatilityPct: 1.2,
  });
  equal(result.coverage, 0.75, "coverage without whale and sentiment");
  equal(result.factors.find((factor) => factor.key === "sentiment")?.available, false, "sentiment unavailable flag");
  const effectiveWeight = result.factors.reduce((sum, factor) => sum + factor.effectiveWeight, 0);
  near(effectiveWeight, 1, "normalized available weights");
});

Deno.test("V2 uses Fear & Greed when it is actually supplied", () => {
  const result = calculateV2Signal({
    price: 105, prevPrice: 104, rsi: 42, prevRsi: 39,
    ema20: 103, ema20Prev: 102, ema50: 100,
    macdHist: 0.5, bbPct: 0.7, volRatio: 1.6,
    whaleBuyUsd: 0, whaleSellUsd: 0,
    fearGreed: 20, funding: null, volatilityPct: 1.2,
  });
  equal(result.factors.find((factor) => factor.key === "sentiment")?.available, true, "sentiment availability");
  equal(result.coverage, 0.85, "coverage with Fear & Greed");
});

Deno.test("V2 returns WAIT with zero coverage when all factors are unavailable", () => {
  const result = calculateV2Signal({
    price: 100, prevPrice: 100, rsi: null, prevRsi: null,
    ema20: 0, ema20Prev: 0, ema50: 0,
    macdHist: null, bbPct: null, volRatio: null,
    whaleBuyUsd: 0, whaleSellUsd: 0,
    fearGreed: null, funding: null, volatilityPct: null,
  });
  equal(result.coverage, 0, "zero coverage");
  equal(result.direction, "WAIT", "zero coverage direction");
  equal(result.score, 0, "zero coverage score");
});

Deno.test("V1/V2 comparison and score tolerance are deterministic", () => {
  const buy = calculateV2Signal({
    price: 110, prevPrice: 109, rsi: 20, prevRsi: 25,
    ema20: 108, ema20Prev: 107, ema50: 100,
    macdHist: 1, bbPct: 0.1, volRatio: 2,
    whaleBuyUsd: 500_000, whaleSellUsd: 10_000,
    fearGreed: 15, funding: -0.0001, volatilityPct: 1,
  });
  equal(compareV1V2("BUY", buy), "confirm", "matching direction");
  equal(compareV1V2("SELL", buy), "conflict", "opposite direction");
  equal(compareV1V2("WAIT", buy), "neutral", "V1 WAIT direction");
  equal(compareSignalScores(70, 72), "V2 Same", "within tolerance");
  equal(compareSignalScores(70, 75), "V2 Better", "V2 higher");
  equal(compareSignalScores(75, 70), "V2 Lower", "V2 lower");
});

const FIFTEEN_MINUTES = 15 * 60 * 1000;


Deno.test("historical replay indicators match the live technical calculation contract", () => {
  const candles = [];
  let close = 100;
  for (let index = 0; index < 100; index++) {
    close += Math.sin(index / 5) * 0.8 + 0.12;
    candles.push({
      openTime: index * FIFTEEN_MINUTES,
      open: close - 0.1,
      high: close + 0.5,
      low: close - 0.5,
      close,
      volume: 1000 + (index % 7) * 100,
    });
  }
  const result = calculateHistoricalReplayIndicators(candles);
  const closes = candles.map((candle) => candle.close);
  const volumes = candles.map((candle) => candle.volume);
  const ema20 = calculateEma(closes, 20);
  const rsi = calculateRsi(closes, 14);
  near(result.price, closes[99], "latest close");
  near(result.prevPrice, closes[98], "previous close");
  near(result.ema20, ema20[99], "latest EMA20");
  near(result.ema20Prev, ema20[98], "previous EMA20");
  equal(result.rsi, rsi[99], "latest RSI");
  equal(result.prevRsi, rsi[98], "previous RSI");
  near(result.macdHist!, calculateMacdHistogram(closes), "MACD histogram");
  near(result.bbPct!, calculateBollingerPct(closes, 20, 2)!, "Bollinger position");
  near(result.volumeRatio!, calculateRelativeVolumeRatio(volumes, 20)!, "relative volume");
});

Deno.test("historical replay indicators reject insufficient or gapped candles", () => {
  const candles = [];
  for (let index = 0; index < 50; index++) {
    candles.push({
      openTime: index * FIFTEEN_MINUTES,
      open: 100, high: 101, low: 99, close: 100, volume: 10,
    });
  }
  let insufficientRejected = false;
  try { calculateHistoricalReplayIndicators(candles.slice(0, 49)); }
  catch { insufficientRejected = true; }
  assert(insufficientRejected, "49 candles must be rejected");

  const gapped = candles.slice();
  gapped[25] = { ...gapped[25], openTime: gapped[25].openTime + FIFTEEN_MINUTES };
  let gapRejected = false;
  try { calculateHistoricalReplayIndicators(gapped); }
  catch { gapRejected = true; }
  assert(gapRejected, "gapped candle series must be rejected");
});

Deno.test("historical resolver ignores candles before the signal and closes on first valid target", () => {
  const result = resolveSignalFromCandles("BUY", 100, 1_000, 2 * FIFTEEN_MINUTES, [
    { openTime: 0, high: 110, low: 90 },
    { openTime: FIFTEEN_MINUTES, high: 103, low: 99 },
    { openTime: 2 * FIFTEEN_MINUTES, high: 104, low: 99 },
  ]);
  equal(result.result, "tuttu", "first target hit");
  equal(result.closedAtMs, 2 * FIFTEEN_MINUTES, "target candle close timestamp");
});

Deno.test("historical resolver refuses a hit when prior candle coverage has a gap", () => {
  const result = resolveSignalFromCandles("BUY", 100, 1_000, 3 * FIFTEEN_MINUTES, [
    { openTime: 2 * FIFTEEN_MINUTES, high: 103, low: 99 },
  ]);
  equal(result.result, null, "missing earlier candle blocks resolution");
  equal(result.closedAtMs, null, "no false close timestamp");
});

Deno.test("historical resolver treats same-candle TP and SL as a stop", () => {
  const result = resolveSignalFromCandles("BUY", 100, 1_000, 2 * FIFTEEN_MINUTES, [
    { openTime: FIFTEEN_MINUTES, high: 103, low: 97 },
  ]);
  equal(result.result, "tutmadi", "same-candle collision");
});

Deno.test("historical resolver does not use an unfinished candle or expire early", () => {
  const result = resolveSignalFromCandles("BUY", 100, 1_000, 1_000_000, [
    { openTime: FIFTEEN_MINUTES, high: 103, low: 99 },
  ]);
  equal(result.result, null, "unfinished candle is ignored");
});

Deno.test("48-hour expiry requires complete 15-minute candle coverage", () => {
  const createdAt = 1_000;
  const endAt = createdAt + 48 * 60 * 60 * 1000;
  const completeCandles = [];
  for (let time = FIFTEEN_MINUTES; time + FIFTEEN_MINUTES <= endAt; time += FIFTEEN_MINUTES) {
    completeCandles.push({ openTime: time, high: 101, low: 99 });
  }
  const complete = resolveSignalFromCandles("BUY", 100, createdAt, endAt + 1, completeCandles);
  equal(complete.result, "suresi_doldu", "complete 48-hour history expires");
  equal(complete.closedAtMs, endAt, "expiry timestamp");

  const incomplete = resolveSignalFromCandles("BUY", 100, createdAt, endAt + 1, completeCandles.slice(1));
  equal(incomplete.result, null, "missing candle prevents expiry classification");
});

Deno.test("V2 volume and volatility cannot invent a direction without core factors", () => {
  const result = calculateV2Signal({
    price: 100, prevPrice: 100, rsi: null, prevRsi: null,
    ema20: 0, ema20Prev: 0, ema50: 0,
    macdHist: null, bbPct: null, volRatio: 2,
    whaleBuyUsd: 0, whaleSellUsd: 0,
    fearGreed: null, funding: null, volatilityPct: 1,
  });
  equal(result.coverage, 0, "confirmatory-only inputs have no coverage");
  equal(result.direction, "WAIT", "confirmatory-only inputs must wait");
});

Deno.test("V2 neutral core bias does not turn positive volume into a BUY signal", () => {
  const result = calculateV2Signal({
    price: 100, prevPrice: 100, rsi: 50, prevRsi: 50,
    ema20: 100, ema20Prev: 100, ema50: 100,
    macdHist: 0, bbPct: 0.5, volRatio: 2,
    whaleBuyUsd: 0, whaleSellUsd: 0,
    fearGreed: null, funding: null, volatilityPct: 1.5,
  });
  equal(result.direction, "WAIT", "neutral core remains neutral");
  equal(result.factors.find((factor) => factor.key === "volume")?.value, 0, "neutral volume contribution");
  equal(result.factors.find((factor) => factor.key === "volatility")?.value, 0, "neutral volatility contribution");
});

Deno.test("V2 includes a valid funding rate in the sentiment factor", () => {
  const result = calculateV2Signal({
    price: 105, prevPrice: 104, rsi: 45, prevRsi: 44,
    ema20: 103, ema20Prev: 102, ema50: 100,
    macdHist: 0.2, bbPct: 0.6, volRatio: 1.2,
    whaleBuyUsd: 0, whaleSellUsd: 0,
    fearGreed: null, funding: -0.0001, volatilityPct: 1.2,
  });
  equal(result.factors.find((factor) => factor.key === "sentiment")?.available, true, "funding makes sentiment available");
  equal(result.coverage, 0.85, "trend, momentum, volume, sentiment and volatility coverage");
});

Deno.test("invalid numeric V2 inputs are excluded instead of contaminating scores", () => {
  const result = calculateV2Signal({
    price: 100, prevPrice: 99, rsi: Number.NaN, prevRsi: null,
    ema20: Number.POSITIVE_INFINITY, ema20Prev: 99, ema50: 98,
    macdHist: Number.NaN, bbPct: Number.NaN, volRatio: Number.NaN,
    whaleBuyUsd: Number.NaN, whaleSellUsd: 0,
    fearGreed: 120, funding: Number.NaN, volatilityPct: Number.NaN,
  });
  equal(result.coverage, 0, "invalid factor coverage");
  equal(result.direction, "WAIT", "invalid inputs must not create direction");
  assert(Number.isFinite(result.score) && Number.isFinite(result.bias), "score and bias stay finite");
});

Deno.test("trade-level helper rejects unsupported runtime directions", () => {
  let threw = false;
  try { getTradeLevels("HOLD" as never, 100); } catch { threw = true; }
  assert(threw, "unsupported direction must throw");
});

Deno.test("15-minute OHLCV validator accepts complete, aligned candles", () => {
  validateKlineSeries([
    { openTime: 0, open: 100, high: 102, low: 99, close: 101, volume: 10 },
    { openTime: FIFTEEN_MINUTES, open: 101, high: 103, low: 100, close: 102, volume: 12 },
  ]);
});

Deno.test("15-minute OHLCV validator rejects missing intervals and invalid ranges", () => {
  let gapThrew = false;
  try {
    validateKlineSeries([
      { openTime: 0, open: 100, high: 102, low: 99, close: 101, volume: 10 },
      { openTime: 2 * FIFTEEN_MINUTES, open: 101, high: 103, low: 100, close: 102, volume: 12 },
    ]);
  } catch { gapThrew = true; }
  assert(gapThrew, "missing candle interval must throw");

  let ohlcThrew = false;
  try {
    validateKlineSeries([
      { openTime: 0, open: 100, high: 99, low: 98, close: 101, volume: 10 },
    ]);
  } catch { ohlcThrew = true; }
  assert(ohlcThrew, "high below open/close must throw");
});


Deno.test("replay dataset excludes future candles and future whale observations", () => {
  const interval = 15 * 60 * 1000;
  const decisionAt = 50 * interval;
  const candles = Array.from({ length: 51 }, (_, i) => ({
    coin: "BTCUSDT",
    candle: { openTime: i * interval, open: 100 + i, high: 102 + i, low: 99 + i, close: 101 + i, volume: 10 },
  }));
  const snapshots = [
    { coin: "BTCUSDT", market: "spot" as const, snapshotAtMs: decisionAt - interval,
      apiStatus: "ok" as const, freshness: "fresh" as const, buyUsd: 500000, sellUsd: 100000 },
    { coin: "BTCUSDT", market: "linear" as const, snapshotAtMs: decisionAt + interval,
      apiStatus: "ok" as const, freshness: "fresh" as const, buyUsd: 800000, sellUsd: 100000 },
  ];
  const [row] = assembleHistoricalReplayDataset({
    decisions: [{ decisionId: "d1", coin: "BTCUSDT", decisionAtMs: decisionAt }],
    candles, whaleSnapshots: snapshots, maxWhaleAgeMs: 30 * interval,
  });
  equal(row.candleStatus, "ready", "enough closed candles");
  equal(row.candles.length, 50, "future candle excluded");
  equal(row.candles[49].openTime, 49 * interval, "last eligible candle");
  equal(row.spotWhale.status, "fresh", "spot snapshot selected");
  equal(row.linearWhale.status, "no_snapshot", "future linear snapshot excluded");
});

Deno.test("replay dataset validates only the latest live-sized candle window", () => {
  const interval = 15 * 60 * 1000;
  const candles = Array.from({ length: 102 }, (_, i) => ({
    coin: "BTCUSDT",
    candle: { openTime: i * interval, open: 100, high: 102, low: 99, close: 101, volume: 10 },
  })).filter((item) => item.candle.openTime !== interval);
  const [row] = assembleHistoricalReplayDataset({
    decisions: [{ decisionId: "rolling-window", coin: "BTCUSDT", decisionAtMs: 102 * interval }],
    candles, whaleSnapshots: [], maxWhaleAgeMs: interval,
  });
  equal(row.candleStatus, "ready", "old gap outside rolling window does not invalidate current inputs");
  equal(row.candles.length, 100, "default replay window matches live maximum");
  equal(row.candles[0].openTime, 2 * interval, "only latest contiguous 100 bars are retained");
  equal(row.candles[99].openTime, 101 * interval, "latest closed bar is retained");
});

Deno.test("replay dataset rejects a maximum candle window smaller than minimum", () => {
  let threw = false;
  try {
    assembleHistoricalReplayDataset({
      decisions: [], candles: [], whaleSnapshots: [],
      minCandles: 50, maxCandles: 49, maxWhaleAgeMs: 0,
    });
  } catch { threw = true; }
  assert(threw, "maxCandles must not be smaller than minCandles");
});

Deno.test("replay dataset marks insufficient and invalid candle history", () => {
  const interval = 15 * 60 * 1000;
  const short = Array.from({ length: 3 }, (_, i) => ({
    coin: "ETHUSDT",
    candle: { openTime: i * interval, open: 10, high: 11, low: 9, close: 10, volume: 1 },
  }));
  const [shortRow] = assembleHistoricalReplayDataset({
    decisions: [{ decisionId: "short", coin: "ETHUSDT", decisionAtMs: 3 * interval }],
    candles: short, whaleSnapshots: [], minCandles: 4, maxWhaleAgeMs: interval,
  });
  equal(shortRow.candleStatus, "insufficient_candles", "short history explicit");
  equal(shortRow.candles.length, 0, "incomplete candles withheld");

  const broken = [...short, {
    coin: "ETHUSDT",
    candle: { openTime: 4 * interval, open: 10, high: 11, low: 9, close: 10, volume: 1 },
  }];
  const [invalidRow] = assembleHistoricalReplayDataset({
    decisions: [{ decisionId: "broken", coin: "ETHUSDT", decisionAtMs: 5 * interval }],
    candles: broken, whaleSnapshots: [], minCandles: 4, maxWhaleAgeMs: interval,
  });
  equal(invalidRow.candleStatus, "invalid_candles", "gap in history invalid");
});

Deno.test("historical whale selection never uses future snapshots", () => {
  const snapshots = [
    { coin: "BTCUSDT", market: "spot" as const, snapshotAtMs: 1_000, apiStatus: "ok" as const, freshness: "fresh" as const, buyUsd: 300_000, sellUsd: 0 },
    { coin: "BTCUSDT", market: "spot" as const, snapshotAtMs: 2_000, apiStatus: "ok" as const, freshness: "fresh" as const, buyUsd: 0, sellUsd: 400_000 },
  ];
  const selected = selectHistoricalWhaleSnapshot(snapshots, "BTCUSDT", "spot", 1_500, 10_000);
  equal(selected.status, "fresh", "past observation remains eligible");
  equal(selected.snapshot?.snapshotAtMs, 1_000, "future observation is excluded");
  equal(selected.snapshot?.buyUsd, 300_000, "selected flow is from the past");
});

Deno.test("historical whale selection does not fall back past a newer failed observation", () => {
  const snapshots = [
    { coin: "ETHUSDT", market: "linear" as const, snapshotAtMs: 1_000, apiStatus: "ok" as const, freshness: "fresh" as const, buyUsd: 500_000, sellUsd: 0 },
    { coin: "ETHUSDT", market: "linear" as const, snapshotAtMs: 2_000, apiStatus: "error" as const, freshness: "invalid" as const, buyUsd: 0, sellUsd: 0 },
  ];
  const selected = selectHistoricalWhaleSnapshot(snapshots, "ETHUSDT", "linear", 2_500, 10_000);
  equal(selected.status, "unavailable", "latest failed observation remains unavailable");
  equal(selected.snapshot?.snapshotAtMs, 2_000, "older success is not substituted");
});

Deno.test("historical whale selection marks old observations stale and reports missing history", () => {
  const snapshots = [
    { coin: "SOLUSDT", market: "spot" as const, snapshotAtMs: 1_000, apiStatus: "ok" as const, freshness: "fresh" as const, buyUsd: 0, sellUsd: 350_000 },
  ];
  const stale = selectHistoricalWhaleSnapshot(snapshots, "SOLUSDT", "spot", 12_000, 5_000);
  equal(stale.status, "stale", "age limit is enforced");
  const missing = selectHistoricalWhaleSnapshot(snapshots, "SOLUSDT", "linear", 12_000, 5_000);
  equal(missing.status, "no_snapshot", "no matching market history is explicit");
});
