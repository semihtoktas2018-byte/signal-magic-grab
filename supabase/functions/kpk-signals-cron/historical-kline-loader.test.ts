import { fetchHistoricalKlines, type HistoricalKlineFetch } from "./_shared/historical-kline-loader.ts";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
function equal<T>(actual: T, expected: T, message: string): void {
  assert(Object.is(actual, expected), `${message}: expected ${String(expected)}, got ${String(actual)}`);
}
const interval = 15 * 60 * 1000;

function mockFetch(rowsByStart: Map<number, unknown[]>): { fetcher: HistoricalKlineFetch; calls: URL[] } {
  const calls: URL[] = [];
  const fetcher: HistoricalKlineFetch = async (input) => {
    const url = new URL(String(input));
    calls.push(url);
    const start = Number(url.searchParams.get("start"));
    const rows = rowsByStart.get(start) ?? [];
    return new Response(JSON.stringify({ retCode: 0, result: { list: rows } }), {
      status: 200, headers: { "content-type": "application/json" },
    });
  };
  return { fetcher, calls };
}

Deno.test("historical kline loader paginates bounded windows and sorts exchange response", async () => {
  const first = Array.from({ length: 2 }, (_, i) => {
    const t = i * interval;
    return [String(t), "100", "102", "99", "101", "10"];
  });
  const second = [[String(2 * interval), "101", "103", "100", "102", "12"]];
  const { fetcher, calls } = mockFetch(new Map([[0, first.reverse()], [2 * interval, second]]));
  const candles = await fetchHistoricalKlines({
    symbol: "BTCUSDT", startTimeMs: 0, endTimeMs: 2 * interval,
    pageLimit: 2, requireComplete: true,
  }, fetcher);
  equal(calls.length, 2, "bounded page count");
  equal(calls[0].searchParams.get("category"), "spot", "default category");
  equal(calls[0].searchParams.get("limit"), "2", "configured page limit");
  equal(candles.length, 3, "all candles returned");
  equal(candles[0].openTime, 0, "ascending output order");
  equal(candles[2].openTime, 2 * interval, "last candle");
});

Deno.test("historical kline loader retries HTTP and Bybit rate limits with bounded backoff", async () => {
  let httpCalls = 0;
  const delays: number[] = [];
  const transientHttp: HistoricalKlineFetch = async () => {
    httpCalls++;
    if (httpCalls === 1) return new Response("rate limited", { status: 429 });
    return new Response(JSON.stringify({
      retCode: 0,
      result: { list: [["0", "100", "102", "99", "101", "10"]] },
    }), { status: 200, headers: { "content-type": "application/json" } });
  };
  const candles = await fetchHistoricalKlines({
    symbol: "BTCUSDT", startTimeMs: 0, endTimeMs: 0, maxRetries: 2,
  }, transientHttp, async (ms) => { delays.push(ms); });
  equal(candles.length, 1, "successful retry returns candle");
  equal(httpCalls, 2, "one retry after HTTP 429");
  equal(delays[0], 250, "first retry backoff");

  let apiCalls = 0;
  const transientApi: HistoricalKlineFetch = async () => {
    apiCalls++;
    const payload = apiCalls === 1
      ? { retCode: 10006, retMsg: "too many visits" }
      : { retCode: 0, result: { list: [["0", "100", "102", "99", "101", "10"]] } };
    return new Response(JSON.stringify(payload), { status: 200 });
  };
  const apiCandles = await fetchHistoricalKlines({
    symbol: "ETHUSDT", startTimeMs: 0, endTimeMs: 0, maxRetries: 2,
  }, transientApi, async (ms) => { delays.push(ms); });
  equal(apiCandles.length, 1, "Bybit rate-limit retry returns candle");
  equal(apiCalls, 2, "one retry after Bybit 10006");
});

Deno.test("historical kline loader retries transient HTTP 5xx responses", async () => {
  let calls = 0;
  const fetcher: HistoricalKlineFetch = async () => {
    calls++;
    if (calls === 1) return new Response("temporarily unavailable", { status: 503 });
    return new Response(JSON.stringify({
      retCode: 0, result: { list: [["0", "100", "102", "99", "101", "10"]] },
    }), { status: 200 });
  };
  const delays: number[] = [];
  const candles = await fetchHistoricalKlines({
    symbol: "BTCUSDT", startTimeMs: 0, endTimeMs: 0, maxRetries: 1,
  }, fetcher, async (ms) => { delays.push(ms); });
  equal(candles.length, 1, "5xx retry returns candle");
  equal(calls, 2, "one retry after HTTP 503");
  equal(delays[0], 250, "5xx retry uses bounded backoff");
});

Deno.test("historical kline loader rejects invalid category and unsafe timestamps", async () => {
  const unused: HistoricalKlineFetch = async () => {
    throw new Error("fetch must not run for invalid request");
  };
  let categoryThrew = false;
  try {
    await fetchHistoricalKlines({
      symbol: "BTCUSDT", startTimeMs: 0, endTimeMs: 0,
      category: "options" as "spot",
    }, unused);
  } catch (error) {
    categoryThrew = String(error).includes("category");
  }
  assert(categoryThrew, "unsupported category must fail before fetch");

  let timestampThrew = false;
  try {
    await fetchHistoricalKlines({
      symbol: "BTCUSDT", startTimeMs: Number.MAX_SAFE_INTEGER + 1,
      endTimeMs: Number.MAX_SAFE_INTEGER + 1,
    }, unused);
  } catch { timestampThrew = true; }
  assert(timestampThrew, "unsafe millisecond timestamps must fail");
});

Deno.test("historical kline loader stops after configured retry limit", async () => {
  let calls = 0;
  const alwaysLimited: HistoricalKlineFetch = async () => {
    calls++;
    return new Response("rate limited", { status: 429 });
  };
  let threw = false;
  try {
    await fetchHistoricalKlines({
      symbol: "BTCUSDT", startTimeMs: 0, endTimeMs: 0, maxRetries: 1,
    }, alwaysLimited, async () => {});
  } catch (error) {
    threw = String(error).includes("after retries");
  }
  assert(threw, "persistent rate limit must fail");
  equal(calls, 2, "one initial request plus one retry");
});

Deno.test("historical kline loader retries transient network failures", async () => {
  let calls = 0;
  const networkThenOk: HistoricalKlineFetch = async () => {
    calls++;
    if (calls === 1) throw new Error("temporary connection reset");
    return new Response(JSON.stringify({
      retCode: 0,
      result: { list: [["0", "100", "102", "99", "101", "10"]] },
    }), { status: 200 });
  };
  const delays: number[] = [];
  const candles = await fetchHistoricalKlines({
    symbol: "BTCUSDT", startTimeMs: 0, endTimeMs: 0, maxRetries: 2,
  }, networkThenOk, async (ms) => { delays.push(ms); });
  equal(candles.length, 1, "network retry returns candle");
  equal(calls, 2, "one retry after network error");
  equal(delays[0], 250, "network retry uses first backoff");
});

Deno.test("historical kline loader rejects duplicate timestamps", async () => {
  const duplicateRows = [
    ["0", "100", "102", "99", "101", "10"],
    ["0", "100", "102", "99", "101", "10"],
  ];
  const duplicateFetch: HistoricalKlineFetch = async () => new Response(JSON.stringify({
    retCode: 0, result: { list: duplicateRows },
  }), { status: 200 });
  let threw = false;
  try {
    await fetchHistoricalKlines({
      symbol: "BTCUSDT", startTimeMs: 0, endTimeMs: 0, requireComplete: false,
    }, duplicateFetch);
  } catch (error) {
    threw = String(error).includes("Duplicate historical candle");
  }
  assert(threw, "duplicate timestamps must be rejected");
});

Deno.test("historical kline loader rejects incomplete history by default", async () => {
  const { fetcher } = mockFetch(new Map([[0, [
    ["0", "100", "102", "99", "101", "10"],
    [String(2 * interval), "101", "103", "100", "102", "12"],
  ]]]));
  let threw = false;
  try {
    await fetchHistoricalKlines({
      symbol: "ETHUSDT", startTimeMs: 0, endTimeMs: 2 * interval, pageLimit: 10,
    }, fetcher);
  } catch (error) {
    threw = String(error).includes("coverage incomplete");
  }
  assert(threw, "missing interval must fail strict coverage");
});

Deno.test("historical kline loader rejects API, HTTP, malformed payload and invalid config", async () => {
  const apiError: HistoricalKlineFetch = async () => new Response(
    JSON.stringify({ retCode: 10001, retMsg: "bad request", result: { list: [] } }), { status: 200 },
  );
  let apiThrew = false;
  try {
    await fetchHistoricalKlines({ symbol: "BTCUSDT", startTimeMs: 0, endTimeMs: 0 }, apiError);
  } catch { apiThrew = true; }
  assert(apiThrew, "nonzero API retCode must fail");

  const httpError: HistoricalKlineFetch = async () => new Response("unavailable", { status: 503 });
  let httpThrew = false;
  try {
    await fetchHistoricalKlines({ symbol: "BTCUSDT", startTimeMs: 0, endTimeMs: 0 }, httpError);
  } catch { httpThrew = true; }
  assert(httpThrew, "HTTP errors must fail");

  const malformed: HistoricalKlineFetch = async () => new Response(
    JSON.stringify({ retCode: 0, result: { list: [["0", "bad", "2", "1", "1", "5"]] } }), { status: 200 },
  );
  let malformedThrew = false;
  try {
    await fetchHistoricalKlines({ symbol: "BTCUSDT", startTimeMs: 0, endTimeMs: 0 }, malformed);
  } catch { malformedThrew = true; }
  assert(malformedThrew, "malformed candle must fail");

  let configThrew = false;
  try {
    await fetchHistoricalKlines({ symbol: "BTCUSDT", startTimeMs: 1, endTimeMs: interval }, malformed);
  } catch { configThrew = true; }
  assert(configThrew, "unaligned requested range must fail");
});
