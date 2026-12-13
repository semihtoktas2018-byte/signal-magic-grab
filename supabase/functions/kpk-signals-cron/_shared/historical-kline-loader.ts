export interface MarketKline {
  openTime: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

function validateKlineSeries(candles: MarketKline[], intervalMinutes = 15): void {
  if (!Number.isInteger(intervalMinutes) || intervalMinutes <= 0) {
    throw new RangeError("Kline interval must be a positive integer.");
  }
  if (candles.length === 0) throw new RangeError("Kline series is empty.");
  const intervalMs = intervalMinutes * 60 * 1000;
  for (let index = 0; index < candles.length; index++) {
    const candle = candles[index];
    const values = [candle.openTime, candle.open, candle.high, candle.low, candle.close, candle.volume];
    if (values.some((value) => !Number.isFinite(value))) {
      throw new RangeError("Kline contains a non-finite field.");
    }
    if (candle.openTime < 0 || candle.open <= 0 || candle.high <= 0 ||
        candle.low <= 0 || candle.close <= 0 || candle.volume < 0 ||
        candle.high < Math.max(candle.open, candle.close) ||
        candle.low > Math.min(candle.open, candle.close) || candle.high < candle.low) {
      throw new RangeError("Kline contains invalid OHLCV values.");
    }
    if (candle.openTime % intervalMs !== 0) {
      throw new RangeError("Kline open time is not aligned to the configured interval.");
    }
    if (index > 0 && candle.openTime - candles[index - 1].openTime !== intervalMs) {
      throw new RangeError("Kline series contains a missing or duplicate interval.");
    }
  }
}

export interface HistoricalKlineRequest {
  symbol: string;
  startTimeMs: number;
  endTimeMs: number;
  intervalMinutes?: number;
  category?: "spot" | "linear";
  pageLimit?: number;
  requireComplete?: boolean;
  maxRetries?: number;
}

export interface HistoricalKlinePageResult {
  retCode: number;
  retMsg?: string;
  result?: { list?: unknown };
}

export type HistoricalKlineFetch = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
export type HistoricalKlineSleep = (milliseconds: number) => Promise<void>;

const DEFAULT_PAGE_LIMIT = 1000;
const MAX_PAGE_LIMIT = 1000;
const DEFAULT_MAX_RETRIES = 3;
const sleep: HistoricalKlineSleep = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

function parseKlineRow(row: unknown): MarketKline {
  if (!Array.isArray(row) || row.length < 6) {
    throw new Error("Bybit historical kline row has an invalid shape.");
  }
  const [openTime, open, high, low, close, volume] = row.slice(0, 6).map(Number);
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
  sleepImpl: HistoricalKlineSleep = sleep,
): Promise<MarketKline[]> {
  const intervalMinutes = request.intervalMinutes ?? 15;
  const category = request.category ?? "spot";
  const pageLimit = request.pageLimit ?? DEFAULT_PAGE_LIMIT;
  const requireComplete = request.requireComplete ?? true;
  const maxRetries = request.maxRetries ?? DEFAULT_MAX_RETRIES;
  const intervalMs = intervalMinutes * 60 * 1000;

  if (!request.symbol || !/^[A-Z0-9]+$/.test(request.symbol)) {
    throw new RangeError("A valid uppercase Bybit symbol is required.");
  }
  if (category !== "spot" && category !== "linear") {
    throw new RangeError("Historical kline category must be spot or linear.");
  }
  if (!Number.isInteger(intervalMinutes) || intervalMinutes <= 0 ||
      !Number.isInteger(pageLimit) || pageLimit <= 0 || pageLimit > MAX_PAGE_LIMIT ||
      !Number.isInteger(maxRetries) || maxRetries < 0 || maxRetries > 5 ||
      !Number.isSafeInteger(request.startTimeMs) || !Number.isSafeInteger(request.endTimeMs) ||
      request.startTimeMs < 0 || request.endTimeMs < request.startTimeMs ||
      request.startTimeMs % intervalMs !== 0 || request.endTimeMs % intervalMs !== 0) {
    throw new RangeError("Historical kline range or pagination configuration is invalid.");
  }

  const all: MarketKline[] = [];
  const windowSizeMs = pageLimit * intervalMs;
  for (let windowStart = request.startTimeMs; windowStart <= request.endTimeMs;) {
    const windowEnd = Math.min(request.endTimeMs, windowStart + windowSizeMs - intervalMs);
    const url = new URL("https://api.bybit.tr/v5/market/kline");
    url.searchParams.set("category", category);
    url.searchParams.set("symbol", request.symbol);
    url.searchParams.set("interval", String(intervalMinutes));
    url.searchParams.set("start", String(windowStart));
    url.searchParams.set("end", String(windowEnd));
    url.searchParams.set("limit", String(pageLimit));

    let payload: HistoricalKlinePageResult | null = null;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      let response: Response;
      try {
        response = await fetchImpl(url.toString(), { method: "GET" });
      } catch (error) {
        if (attempt === maxRetries) {
          throw new Error(`Bybit historical kline network error after retries: ${error instanceof Error ? error.message : String(error)}`);
        }
        await sleepImpl(250 * (2 ** attempt));
        continue;
      }
      if (response.status === 429 || response.status >= 500) {
        if (attempt === maxRetries) {
          throw new Error(`Bybit historical kline HTTP error after retries: ${response.status}`);
        }
        await sleepImpl(250 * (2 ** attempt));
        continue;
      }
      if (!response.ok) {
        const errorBody = (await response.text()).slice(0, 500);
        throw new Error(`Bybit historical kline HTTP error: ${response.status}; response: ${errorBody || "empty body"}`);
      }
      const candidate = await response.json() as HistoricalKlinePageResult;
      if (candidate.retCode === 10006) {
        if (attempt === maxRetries) {
          throw new Error("Bybit historical kline rate limit persisted after retries (10006).");
        }
        await sleepImpl(250 * (2 ** attempt));
        continue;
      }
      if (candidate.retCode !== 0) {
        throw new Error(`Bybit historical kline API error ${candidate.retCode}: ${candidate.retMsg ?? "unknown"}`);
      }
      payload = candidate;
      break;
    }
    if (!payload) throw new Error("Bybit historical kline request did not produce a successful response.");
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
