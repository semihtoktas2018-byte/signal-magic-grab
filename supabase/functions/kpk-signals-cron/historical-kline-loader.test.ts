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
