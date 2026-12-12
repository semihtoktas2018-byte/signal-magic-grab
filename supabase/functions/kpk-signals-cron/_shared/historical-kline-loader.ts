import { validateKlineSeries, type MarketKline } from "./signal-math.ts";

export interface HistoricalKlineRequest {
  symbol: string;
  startTimeMs: number;
  endTimeMs: number;
  intervalMinutes?: number;
  category?: "spot" | "linear";
  pageLimit?: number;
  requireComplete?: boolean;
}

export interface HistoricalKlinePageResult {
  retCode: number;
  retMsg?: string;
  result?: { list?: unknown };
}

export type HistoricalKlineFetch = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

const DEFAULT_PAGE_LIMIT = 1000;
const MAX_PAGE_LIMIT = 1000;

function parseKlineRow(row: unknown): MarketKline {
  if (!Array.isArray(row) || row.length < 6) {
    throw new Error("Bybit historical kline row has an invalid shape.");
  }
  const [openTime, open, high, low, close, volume] = row.map(Number);
  const candle = { openTime, open, high, low, close, volume };
  if (Object.values(candle).some((value) => !Number.isFinite(value))) {
    throw new Error("Bybit historical kline row contains a non-finite value.");
  }
  return candle;
}

/**
 * Downloads Bybit V5 historical klines in bounded time windows.
 * The caller supplies fetch so this module is deterministic and testable.
 * It never accesses credentials or writes to a database.
 */
export async function fetchHistoricalKlines(
  request: HistoricalKlineRequest,
  fetchImpl: HistoricalKlineFetch = fetch,
): Promise<MarketKline[]> {
  const intervalMinutes = request.intervalMinutes ?? 15;
  const category = request.category ?? "spot";
  const pageLimit = request.pageLimit ?? DEFAULT_PAGE_LIMIT;
  const requireComplete = request.requireComplete ?? true;
  const intervalMs = intervalMinutes * 60 * 1000;

  if (!request.symbol || !/^[A-Z0-9]+$/.test(request.symbol)) {
    throw new RangeError("A valid uppercase Bybit symbol is required.");
  }
  if (!Number.isInteger(intervalMinutes) || intervalMinutes <= 0 ||
      !Number.isInteger(pageLimit) || pageLimit <= 0 || pageLimit > MAX_PAGE_LIMIT ||
      !Number.isFinite(request.startTimeMs) || !Number.isFinite(request.endTimeMs) ||
      request.startTimeMs < 0 || request.endTimeMs < request.startTimeMs ||
      request.startTimeMs % intervalMs !== 0 || request.endTimeMs % intervalMs !== 0) {
    throw new RangeError("Historical kline range or pagination configuration is invalid.");
  }

  const all: MarketKline[] = [];
  const windowSizeMs = pageLimit * intervalMs;
  for (let windowStart = request.startTimeMs; windowStart <= request.endTimeMs;) {
    const windowEnd = Math.min(request.endTimeMs, windowStart + windowSizeMs - intervalMs);
    const url = new URL("https://api.bybit.com/v5/market/kline");
    url.searchParams.set("category", category);
    url.searchParams.set("symbol", request.symbol);
    url.searchParams.set("interval", String(intervalMinutes));
    url.searchParams.set("start", String(windowStart));
    url.searchParams.set("end", String(windowEnd));
    url.searchParams.set("limit", String(pageLimit));

    const response = await fetchImpl(url.toString(), { method: "GET" });
    if (!response.ok) {
      throw new Error(`Bybit historical kline HTTP error: ${response.status}`);
    }
    const payload = await response.json() as HistoricalKlinePageResult;
    if (payload.retCode !== 0) {
      throw new Error(`Bybit historical kline API error ${payload.retCode}: ${payload.retMsg ?? "unknown"}`);
    }
    if (!Array.isArray(payload.result?.list)) {
      throw new Error("Bybit historical kline response is missing result.list.");
    }

    for (const rawRow of payload.result.list) {
      const candle = parseKlineRow(rawRow);
      if (candle.openTime >= windowStart && candle.openTime <= windowEnd) all.push(candle);
    }
    windowStart = windowEnd + intervalMs;
  }

  all.sort((a, b) => a.openTime - b.openTime);
  for (let index = 1; index < all.length; index++) {
    if (all[index].openTime === all[index - 1].openTime) {
      throw new Error(`Duplicate historical candle at ${all[index].openTime}.`);
    }
  }

  if (all.length === 0) {
    throw new Error("Bybit returned no historical candles for the requested range.");
  }
  if (requireComplete) {
    const expectedCount = Math.floor((request.endTimeMs - request.startTimeMs) / intervalMs) + 1;
    if (all.length !== expectedCount) {
      throw new Error(`Historical candle coverage incomplete: expected ${expectedCount}, received ${all.length}.`);
    }
    validateKlineSeries(all, intervalMinutes);
  } else {
    // Even when gaps are allowed, every returned candle must be individually valid and aligned.
    for (const candle of all) validateKlineSeries([candle], intervalMinutes);
  }
  return all;
}
