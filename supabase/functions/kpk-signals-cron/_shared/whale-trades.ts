export interface WhaleTradeRecord {
  execId: string;
  side: "Buy" | "Sell";
  price: string | number;
  size: string | number;
  time: string | number;
}

export interface QualifyingWhaleTrade {
  tradeId: string;
  side: "BUY" | "SELL";
  amountUsd: number;
  price: number;
  tradedAt: string;
}

export function parseWhaleTrades(
  trades: WhaleTradeRecord[],
  thresholdUsd: number,
) {
  let buyUsd = 0;
  let sellUsd = 0;
  let biggestUsd = 0;
  let biggestTrade: QualifyingWhaleTrade | null = null;
  const qualifyingTradeRows: QualifyingWhaleTrade[] = [];

  for (const trade of trades) {
    const price = Number(trade.price);
    const quantity = Number(trade.size);
    const amountUsd = price * quantity;
    const timestamp = Number(trade.time);

    if (
      !Number.isFinite(price) || price <= 0 ||
      !Number.isFinite(quantity) || quantity <= 0 ||
      !Number.isFinite(amountUsd) || amountUsd < thresholdUsd ||
      (trade.side !== "Buy" && trade.side !== "Sell") ||
      !Number.isFinite(timestamp) || timestamp <= 0 ||
      !trade.execId
    ) continue;

    const row: QualifyingWhaleTrade = {
      tradeId: String(trade.execId),
      side: trade.side === "Buy" ? "BUY" : "SELL",
      amountUsd,
      price,
      tradedAt: new Date(timestamp).toISOString(),
    };
    qualifyingTradeRows.push(row);

    if (amountUsd > biggestUsd) {
      biggestUsd = amountUsd;
      biggestTrade = row;
    }
    if (row.side === "BUY") buyUsd += amountUsd;
    else sellUsd += amountUsd;
  }

  return {
    buyUsd,
    sellUsd,
    biggestUsd,
    biggestTrade,
    qualifyingTrades: qualifyingTradeRows.length,
    qualifyingTradeRows,
  };
}
