#!/usr/bin/env python3
"""Build validated 15-minute Spot OHLCV from Bybit's public daily trade archive."""
from __future__ import annotations
import csv, gzip, io, json, sys, urllib.request
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta, timezone
from pathlib import Path

SYMBOLS = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT", "XRPUSDT", "ADAUSDT", "DOGEUSDT", "AVAXUSDT", "LINKUSDT"]
INTERVAL_MS = 900_000
BASE = "https://public.bybit.com/spot/{symbol}/{symbol}_{date}.csv.gz"

def aggregate_trade_csv(payload: bytes, symbol: str) -> list[dict]:
    text = gzip.decompress(payload).decode("utf-8-sig")
    reader = csv.DictReader(io.StringIO(text))
    required = {"timestamp", "price", "volume"}
    if not reader.fieldnames or not required.issubset(set(reader.fieldnames)):
        raise ValueError(f"{symbol}: unexpected archive columns {reader.fieldnames}")
    buckets: dict[int, list[tuple[int, float, float]]] = defaultdict(list)
    for row in reader:
        ts = int(row["timestamp"])
        price = float(row["price"])
        volume = float(row["volume"])
        if ts <= 0 or price <= 0 or volume < 0:
            raise ValueError(f"{symbol}: invalid trade row")
        bucket = (ts // INTERVAL_MS) * INTERVAL_MS
        trade_id = int(row.get("id") or 0)
        buckets[bucket].append((trade_id, price, volume))
    result = []
    for bucket in sorted(buckets):
        trades = sorted(buckets[bucket], key=lambda x: x[0])
        prices = [x[1] for x in trades]
        result.append({
            "openTime": bucket,
            "open": prices[0],
            "high": max(prices),
            "low": min(prices),
            "close": prices[-1],
            "volume": sum(x[2] for x in trades),
            "tradeCount": len(trades),
        })
    return result

def fetch_day(symbol: str, day: datetime) -> tuple[str, str, bytes]:
    date = day.strftime("%Y-%m-%d")
    url = BASE.format(symbol=symbol, date=date)
    request = urllib.request.Request(url, headers={"User-Agent": "COINLEIRN-Historical-Research/1.0"})
    with urllib.request.urlopen(request, timeout=60) as response:
        if response.status != 200:
            raise RuntimeError(f"{symbol} {date}: HTTP {response.status}")
        return symbol, date, response.read()

def main(days: int) -> None:
    if not 1 <= days <= 90:
        raise ValueError("days must be between 1 and 90")
    today = datetime.now(timezone.utc).date()
    last_day = datetime.combine(today - timedelta(days=1), datetime.min.time(), tzinfo=timezone.utc)
    first_day = last_day - timedelta(days=days - 1)
    dates = [first_day + timedelta(days=i) for i in range(days)]
    all_rows: dict[str, dict[int, dict]] = {s: {} for s in SYMBOLS}
    tasks = [(s, d) for s in SYMBOLS for d in dates]
    failures = []
    with ThreadPoolExecutor(max_workers=4) as pool:
        futures = {pool.submit(fetch_day, s, d): (s, d) for s, d in tasks}
        for future in as_completed(futures):
            symbol, day = futures[future]
            try:
                _, date, payload = future.result()
                for candle in aggregate_trade_csv(payload, symbol):
                    ts = candle["openTime"]
                    if ts in all_rows[symbol]:
                        raise ValueError(f"{symbol}: duplicate 15m bucket {ts}")
                    all_rows[symbol][ts] = candle
            except Exception as exc:
                failures.append(f"{symbol} {day:%Y-%m-%d}: {exc}")
    if failures:
        raise RuntimeError("Archive download failed; no dataset published:\n" + "\n".join(failures[:30]))
    expected_start = int(first_day.timestamp() * 1000)
    expected_end = int((last_day.timestamp() * 1000) + 86_400_000 - INTERVAL_MS)
    expected_times = list(range(expected_start, expected_end + 1, INTERVAL_MS))
    out = Path("artifacts/historical-klines")
    out.mkdir(parents=True, exist_ok=True)
    manifest = {"source": "Bybit public Spot trade archive (public.bybit.com)", "intervalMinutes": 15, "days": days, "firstUtcDay": first_day.strftime("%Y-%m-%d"), "lastUtcDay": last_day.strftime("%Y-%m-%d"), "symbols": [], "allComplete": False}
    for symbol in SYMBOLS:
        candles = all_rows[symbol]
        missing = [ts for ts in expected_times if ts not in candles]
        extra = sorted(set(candles) - set(expected_times))
        if missing or extra:
            raise RuntimeError(f"{symbol}: incomplete 15m coverage; missing={len(missing)}, out_of_range={len(extra)}. No dataset published.")
        ordered = [candles[ts] for ts in expected_times]
        path = out / f"{symbol}-spot-15m.json"
        path.write_text(json.dumps({"symbol": symbol, "category": "spot", "intervalMinutes": 15, "source": "Bybit public trade archive", "candles": ordered}, separators=(",", ":")), encoding="utf-8")
        manifest["symbols"].append({"symbol": symbol, "candles": len(ordered), "firstOpenTime": ordered[0]["openTime"], "lastOpenTime": ordered[-1]["openTime"], "file": path.name, "status": "complete"})
    manifest["allComplete"] = len(manifest["symbols"]) == len(SYMBOLS)
    (out / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(json.dumps({"allComplete": manifest["allComplete"], "days": days, "symbols": len(SYMBOLS), "candlesPerSymbol": days * 96, "totalCandles": days * 96 * len(SYMBOLS), "firstUtcDay": manifest["firstUtcDay"], "lastUtcDay": manifest["lastUtcDay"]}))

if __name__ == "__main__":
    main(int(sys.argv[1]) if len(sys.argv) > 1 else 30)
