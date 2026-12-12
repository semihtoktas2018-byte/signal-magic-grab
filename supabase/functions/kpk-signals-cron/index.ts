// KELTOŞ — Sinyal üretim & TP/SL çözüm cron'u (Supabase Edge Function, Deno)
//
// Bu fonksiyon, eski TanStack route'undaki (src/routes/api/public/hooks/
// kpk-signals-cron.ts) tüm mantığı birebir taşır: indikatörler, whale radar,
// Bybit/OKX fiyat karşılaştırması, Signal Engine V2 skorlaması, TP/SL resolver
// ve Telegram bildirimleri.
//
// Gizli anahtarlar YALNIZCA ortam değişkeninden okunur (Supabase Secrets):
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, CRON_SECRET
// Hiçbir gizli anahtar bu dosyada gömülü değildir.
//
// Güvenlik: pg_cron çağrısı x-cron-secret header'ında CRON_SECRET göndermelidir;
// eşleşmezse 401 döner.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { calculateBollingerPct, calculateEma, calculateMacdHistogram, calculateRelativeVolumeRatio, calculateRsi, calculateV1Signal, calculateV2Signal, calculateWhaleFlowSnapshot, classifyWhaleFeedFreshness, compareSignalScores, compareV1V2, getTradeLevels, TAKE_PROFIT_PCT, STOP_LOSS_PCT, resolveSignalFromCandles, validateKlineSeries } from './_shared/signal-math.ts'

// ============================================================
// Konfigürasyon
// ============================================================
const COINS = ['BTCUSDT','ETHUSDT','SOLUSDT','BNBUSDT','XRPUSDT','ADAUSDT','DOGEUSDT','AVAXUSDT','LINKUSDT']

// Skoru bu eşiğin altındaki BUY/SELL'ler kaydedilmez; her turda en yüksek
// skorlu ilk N coin kaydedilir (korele sinyal yığılmasını önler).
const RECORD_THRESHOLD = 75
const MAX_SIGNALS_PER_RUN = 2


// ---------- indicator helpers ----------
const ema = calculateEma
const rsi = calculateRsi
const macd = (values: number[]) => ({ hist: calculateMacdHistogram(values) })
const bollinger = (values: number[], period = 20, mult = 2) => ({ pct: calculateBollingerPct(values, period, mult) })

// ---------- Whale Radar ----------
const WHALE_THRESHOLD_USD = 250_000
const WHALE_MAX_FEED_AGE_MS = 15 * 60 * 1000

interface WhaleActivity {
  buyUsd: number
  sellUsd: number
  biggestUsd: number
  biggestSide: 'BUY' | 'SELL' | null
  biggestTradeId: string | null
  biggestTradeAt: string | null
  biggestTradePrice: number | null
  latestTradeAt: string | null
  latestTradeAgeMs: number | null
  freshness: 'fresh' | 'stale' | 'unknown' | 'invalid'
  apiStatus: 'ok' | 'error'
  tradesScanned: number
  qualifyingTrades: number
  apiError: string | null
}

async function fetchWhaleActivity(symbol: string, category: 'spot' | 'linear' = 'spot'): Promise<WhaleActivity> {
  const limit = category === 'spot' ? 60 : 1000
  const url = `https://api.bybit.com/v5/market/recent-trade?category=${category}&symbol=${symbol}&limit=${limit}`
  let j: any
  try {
    j = await fetchBybitMarketJson(url, `whale ${symbol}`)
  } catch (error) {
    // Keep zero values for diagnostics only; V1 receives apiStatus=error and must WAIT.
    const apiError = error instanceof Error ? error.message : String(error)
    return { buyUsd: 0, sellUsd: 0, biggestUsd: 0, biggestSide: null, biggestTradeId: null, biggestTradeAt: null, biggestTradePrice: null, latestTradeAt: null, latestTradeAgeMs: null, freshness: 'invalid', apiStatus: 'error', tradesScanned: 0, qualifyingTrades: 0, apiError }
  }
  const rawTrades = j?.result?.list
  if (!Array.isArray(rawTrades)) {
    return { buyUsd: 0, sellUsd: 0, biggestUsd: 0, biggestSide: null, biggestTradeId: null, biggestTradeAt: null, biggestTradePrice: null, latestTradeAt: null, latestTradeAgeMs: null, freshness: 'invalid', apiStatus: 'error', tradesScanned: 0, qualifyingTrades: 0, apiError: 'invalid whale payload: result.list is not an array' }
  }

  // A partial/malformed trade batch must not be interpreted as a valid zero-flow feed.
  const trades = rawTrades as any[]
  const validTrades = trades.every((t) => {
    if (!t || typeof t !== 'object' || (t.side !== 'Buy' && t.side !== 'Sell')) return false
    const price = Number(t.price)
    const size = Number(t.size)
    return Number.isFinite(price) && price > 0 && Number.isFinite(size) && size > 0
  })
  if (!validTrades || trades.some((t) => !Number.isFinite(Number(t.time)) || Number(t.time) <= 0)) {
    return { buyUsd: 0, sellUsd: 0, biggestUsd: 0, biggestSide: null, biggestTradeId: null, biggestTradeAt: null, biggestTradePrice: null, latestTradeAt: null, latestTradeAgeMs: null, freshness: 'invalid', apiStatus: 'error', tradesScanned: trades.length, qualifyingTrades: 0, apiError: 'invalid whale payload: malformed trade record or timestamp' }
  }

  const latestTradeTimeMs = trades.length ? Math.max(...trades.map((t) => Number(t.time))) : null
  const nowMs = Date.now()
  const freshness = classifyWhaleFeedFreshness(latestTradeTimeMs, nowMs, WHALE_MAX_FEED_AGE_MS)
  const latestTradeAt = latestTradeTimeMs === null ? null : new Date(latestTradeTimeMs).toISOString()
  const latestTradeAgeMs = latestTradeTimeMs === null ? null : nowMs - latestTradeTimeMs
  if (freshness === 'stale' || freshness === 'invalid') {
    return { buyUsd: 0, sellUsd: 0, biggestUsd: 0, biggestSide: null, biggestTradeId: null, biggestTradeAt: null, biggestTradePrice: null, latestTradeAt, latestTradeAgeMs, freshness, apiStatus: 'error', tradesScanned: trades.length, qualifyingTrades: 0, apiError: freshness === 'stale' ? 'stale whale feed: newest trade exceeds 15-minute limit' : 'invalid whale feed timestamp' }
  }

  let buyUsd = 0, sellUsd = 0, biggestUsd = 0
  let biggestSide: 'BUY' | 'SELL' | null = null
  let biggestTradeId: string | null = null
  let biggestTradeAt: string | null = null
  let biggestTradePrice: number | null = null
  let qualifyingTrades = 0
  for (const t of trades) {
    const price = Number(t.price)
    const qty = Number(t.size)
    const usd = price * qty
    const isBuy = t.side === 'Buy'
    if (usd >= WHALE_THRESHOLD_USD) {
      qualifyingTrades++
      if (usd > biggestUsd) {
        biggestUsd = usd
        biggestSide = isBuy ? 'BUY' : 'SELL'
        biggestTradeId = String(t.execId ?? '')
        biggestTradePrice = price
        const tradeTime = Number(t.time)
        biggestTradeAt = Number.isFinite(tradeTime) && tradeTime > 0
          ? new Date(tradeTime).toISOString()
          : null
      }
      if (isBuy) buyUsd += usd; else sellUsd += usd
    }
  }
  return { buyUsd, sellUsd, biggestUsd, biggestSide, biggestTradeId, biggestTradeAt, biggestTradePrice, latestTradeAt, latestTradeAgeMs, freshness, apiStatus: 'ok', tradesScanned: trades.length, qualifyingTrades, apiError: null }
}

// ---------- Exchange comparison (Bybit vs OKX) ----------
const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms))

async function fetchOkxPrice(symbol: string): Promise<number> {
  const instId = symbol.replace('USDT', '-USDT')
  const maxAttempts = 3
  let lastErr = ''
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const r = await fetch(`https://www.okx.com/api/v5/market/ticker?instId=${instId}`)
    if (r.ok) {
      const j = await r.json() as any
      if (j.code !== '0' || !j.data?.[0]) throw new Error(`okx ${symbol} bad response`)
      const price = Number(j.data[0].last)
      if (!Number.isFinite(price) || price <= 0) throw new Error(`okx ${symbol} invalid price`)
      return price
    }
    lastErr = `okx ${symbol} ${r.status}`
    if (r.status === 429 || r.status >= 500) {
      if (attempt < maxAttempts) await sleep(400 * attempt)
      continue
    }
    throw new Error(lastErr)
  }
  throw new Error(lastErr)
}

// ---------- signal logic (mirrors public/keltos.html signalLogic) ----------
function signalLogic(
  price: number, prevPrice: number,
  rsiVal: number | null, prevRsi: number | null,
  e20: number, e50: number, e20Prev: number,
  macdData: { hist: number | null },
  bbData: { pct: number | null },
  volData: { ratio: number | null },
  whale: WhaleActivity
) {
  const result = calculateV1Signal({
    price, prevPrice, rsi: rsiVal, prevRsi,
    ema20: e20, ema50: e50, ema20Prev: e20Prev,
    macdHist: macdData.hist, bbPct: bbData.pct,
    volumeRatio: volData.ratio,
    whaleBuyUsd: whale.buyUsd, whaleSellUsd: whale.sellUsd,
    whaleDataStatus: whale.apiStatus,
  })
  return { ...result, whale }
}

// Bybit market endpoints can return HTTP 429 or retCode 10006 during bursts.
// Retry only transient rate-limit/server/network failures; keep attempts bounded.
async function fetchBybitMarketJson(url: string, label: string): Promise<any> {
  const maxAttempts = 3
  let lastError = ''
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await fetch(url)
      if (!response.ok) {
        lastError = `${label} HTTP ${response.status}`
        const retryable = response.status === 429 || response.status >= 500
        if (!retryable || attempt === maxAttempts) throw new Error(lastError)
      } else {
        const body = await response.json() as any
        if (body.retCode === 0) return body
        lastError = `${label} retCode ${body.retCode} ${body.retMsg ?? ''}`.trim()
        if (body.retCode !== 10006 || attempt === maxAttempts) throw new Error(lastError)
      }
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error)
      const retryable = /HTTP 429|HTTP 5\d\d|retCode 10006|fetch failed|network/i.test(lastError)
      if (!retryable || attempt === maxAttempts) throw new Error(lastError)
    }
    await sleep(500 * attempt)
  }
  throw new Error(lastError || `${label} failed after retries`)
}

// ---------- Resolve kline fetcher (15dk) ----------
async function fetchResolveKlines(symbol: string, startMs: number, endMs: number): Promise<Array<[string, string, string, string, string, string]>> {
  const url = `https://api.bybit.com/v5/market/kline?category=spot&symbol=${symbol}&interval=15&start=${startMs}&end=${endMs}&limit=1000`
  const j = await fetchBybitMarketJson(url, `resolve klines ${symbol}`)
  const list = (j.result?.list ?? []) as Array<[string, string, string, string, string, string]>
  return list
}

// ---------- TP/SL resolution using historical klines ----------
interface TPSLResolution {
  result: 'tuttu' | 'tutmadi' | 'suresi_doldu' | null
  closedAt: string | null
  error?: string
}

async function resolveTPSLWithKlines(
  symbol: string,
  signal: 'BUY' | 'SELL',
  entryPrice: number,
  createdAtISO: string
): Promise<TPSLResolution> {
  const createdAtMs = new Date(createdAtISO).getTime()
  const endMs = createdAtMs + 48 * 60 * 60 * 1000
  const batch = await fetchResolveKlines(symbol, createdAtMs, endMs)
  const candles: Array<{ openTime: number; high: number; low: number }> = []

  for (const k of batch) {
    const openTime = Number(k[0])
    const high = Number(k[2])
    const low = Number(k[3])
    if (Number.isFinite(openTime) && Number.isFinite(high) && Number.isFinite(low) && high > 0 && low > 0) {
      candles.push({ openTime, high, low })
    }
  }

  if (candles.length === 0) return { result: null, closedAt: null }
  const resolution = resolveSignalFromCandles(signal, entryPrice, createdAtMs, Date.now(), candles)
  return {
    result: resolution.result,
    closedAt: resolution.closedAtMs === null ? null : new Date(resolution.closedAtMs).toISOString(),
  }
}

// ---------- Bybit fetchers ----------
async function fetchKlines(symbol: string) {
  const url = `https://api.bybit.com/v5/market/kline?category=spot&symbol=${symbol}&interval=15&limit=100`
  const j = await fetchBybitMarketJson(url, `klines ${symbol}`)
  const list = (j.result?.list ?? []) as string[][]
  const now = Date.now()
  const closedCandles = list
    .filter((k) => Number(k[0]) + 15 * 60 * 1000 <= now)
    .sort((a, b) => Number(a[0]) - Number(b[0]))
  if (closedCandles.length < 50) {
    throw new Error(`klines ${symbol}: insufficient closed candles (${closedCandles.length})`)
  }
  validateKlineSeries(closedCandles.map((k) => ({
    openTime: Number(k[0]),
    open: Number(k[1]),
    high: Number(k[2]),
    low: Number(k[3]),
    close: Number(k[4]),
    volume: Number(k[5]),
  })), 15)
  return closedCandles
}

async function analyzeCoin(symbol: string, klines: any[][], fearGreed: number | null, whale: WhaleActivity) {
  const closes = klines.map(k => parseFloat(k[4]))
  const volumes = klines.map(k => parseFloat(k[5]))
  const price = closes[closes.length - 1]
  const prevPrice = closes[closes.length - 2]
  const e20Arr = ema(closes, 20)
  const e50Arr = ema(closes, 50)
  const rsiArr = rsi(closes, 14)
  const e20 = e20Arr[e20Arr.length - 1]
  const e20Prev = e20Arr[e20Arr.length - 2]
  const e50 = e50Arr[e50Arr.length - 1]
  const rsiVal = rsiArr[rsiArr.length - 1]
  const prevRsi = rsiArr[rsiArr.length - 2]
  const macdData = macd(closes)
  const bbData = bollinger(closes)
  const volData = { ratio: calculateRelativeVolumeRatio(volumes, 20) }
  const fundingData = await fetchFundingRate(symbol)
  const sig = signalLogic(price, prevPrice, rsiVal, prevRsi, e20, e50, e20Prev, macdData, bbData, volData, whale)
  const recent = closes.slice(-15)
  const volatilityPct = recent.length > 1 && price
    ? (Math.sqrt(recent.reduce((a, c) => a + (c - recent.reduce((x, y) => x + y, 0) / recent.length) ** 2, 0) / recent.length) / price) * 100
    : null
  const v2 = calculateV2Signal({
    price, prevPrice,
    rsi: rsiVal, prevRsi,
    ema20: e20, ema20Prev: e20Prev, ema50: e50,
    macdHist: macdData.hist,
    bbPct: bbData.pct,
    volRatio: volData.ratio,
    // NaN marks whale flow unavailable; V2 excludes this factor from coverage.
    whaleBuyUsd: whale.apiStatus === 'ok' ? whale.buyUsd : Number.NaN,
    whaleSellUsd: whale.apiStatus === 'ok' ? whale.sellUsd : Number.NaN,
    volatilityPct,
    funding: fundingData.rate,
    fearGreed,
  })
  return {
    ...sig, price, v2, fundingRate: fundingData.rate, fundingError: fundingData.error,
    v2Agreement: compareV1V2(sig.signal, v2),
    v2Comparison: compareSignalScores(Math.round(sig.score), v2.score),
    components: {
      rsi: rsiVal,
      ema20: e20,
      ema50: e50,
      emaTrend: e20 >= e50 ? 'up' : 'down',
      macdHist: macdData.hist,
      bbPct: bbData.pct,
      volRatio: volData.ratio,
      whaleBuyUsd: whale.buyUsd,
      whaleSellUsd: whale.sellUsd,
      whaleDataStatus: whale.apiStatus,
      v2Score: v2.score,
      fundingRate: fundingData.rate,
    },
  }
}

// Faz 0: skor bandı etiketi (analiz için)
function scoreBand(score: number): string {
  if (score >= 88) return '88+'
  if (score >= 82) return '82-87'
  if (score >= 75) return '75-81'
  if (score >= 70) return '70-74'
  return '<70'
}

async function fetchFundingRate(symbol: string): Promise<{ rate: number | null; error: string | null }> {
  try {
    const url = `https://api.bybit.com/v5/market/tickers?category=linear&symbol=${symbol}`
    const response = await fetchBybitMarketJson(url, `funding ${symbol}`)
    const raw = response.result?.list?.[0]?.fundingRate
    const rate = Number(raw)
    if (!Number.isFinite(rate)) return { rate: null, error: 'invalid fundingRate in Bybit response' }
    return { rate, error: null }
  } catch (error) {
    return { rate: null, error: error instanceof Error ? error.message : String(error) }
  }
}

async function fetchTicker(symbol: string): Promise<number | null> {
  try {
    const url = `https://api.bybit.com/v5/market/tickers?category=spot&symbol=${symbol}`
    const j = await fetchBybitMarketJson(url, `ticker ${symbol}`)
    const p = Number(j.result?.list?.[0]?.lastPrice)
    return Number.isFinite(p) && p > 0 ? p : null
  } catch {
    return null
  }
}

function fmtPrice(p: number): string {
  if (p >= 100) return p.toFixed(2)
  if (p >= 1) return p.toFixed(4)
  return p.toFixed(6)
}

function fmtUsd(n: number): string {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`
  return `$${(n / 1000).toFixed(0)}K`
}

async function sendTelegram(coin: string, signal: string, quality: string, score: number, price: number, whale: WhaleActivity, brandName: string, chatId: string) {
  const token = Deno.env.get('TELEGRAM_BOT_TOKEN')
  if (!token) throw new Error('TELEGRAM_BOT_TOKEN not configured')
  if (!chatId) throw new Error('TELEGRAM_CHAT_ID not configured')
  const symbol = coin.replace(/USDT$/, '')
  const isBuy = signal === 'BUY'
  const emoji = isBuy ? '🟢' : '🔴'
  const { stop, target } = getTradeLevels(signal as 'BUY' | 'SELL', price)
  const time = new Date().toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' })
  const whaleLine = whale.biggestUsd > 0
    ? `\n🐋 Whale: ${whale.biggestSide === 'BUY' ? 'Büyük ALIM' : 'Büyük SATIM'} — en büyük işlem ${fmtUsd(whale.biggestUsd)}\n━━━━━━━━━━━━━━`
    : ''
  const text =
`${emoji} ${brandName} · ${signal}
━━━━━━━━━━━━━━
💰 Coin: ${symbol}/USDT
⭐ Kalite: ${quality} · Skor: ${score}/100${whaleLine}
━━━━━━━━━━━━━━
🎯 Giriş: ${fmtPrice(price)}
🛑 Stop: ${fmtPrice(stop)}
✅ Hedef: ${fmtPrice(target)}
━━━━━━━━━━━━━━
⏰ ${time}
⚠️ Yatırım tavsiyesi değildir.`
  const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text }),
  })
  if (!r.ok) {
    const body = await r.text()
    throw new Error(`telegram ${r.status}: ${body.slice(0, 200)}`)
  }
}

// Faz 1: sinyal kapanınca anlık sonuç bildirimi (tuttu/tutmadı)
async function sendResult(coin: string, signal: string, result: 'tuttu' | 'tutmadi', createdAt: string, brandName: string, chatId: string) {
  const token = Deno.env.get('TELEGRAM_BOT_TOKEN')
  if (!token || !chatId) return
  const symbol = coin.replace(/USDT$/, '')
  const win = result === 'tuttu'
  const emoji = win ? '✅' : '❌'
  const pct = win ? '+%2.5' : '-%2'
  const mins = Math.max(0, Math.round((Date.now() - new Date(createdAt).getTime()) / 60000))
  const dur = mins >= 60 ? `${Math.floor(mins / 60)}s ${mins % 60}dk` : `${mins}dk`
  const time = new Date().toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' })
  const text =
`${emoji} ${brandName} · SONUÇ · ${win ? 'TUTTU' : 'TUTMADI'}
━━━━━━━━━━━━━━
💰 ${symbol}/USDT · ${signal}
${win ? '🎯 Hedefe ulaştı' : '🛑 Stop oldu'} (${pct})
⏱️ Süre: ${dur}
━━━━━━━━━━━━━━
⏰ ${time}
⚠️ Yatırım tavsiyesi değildir.`
  const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text }),
  })
  if (!r.ok) {
    const body = await r.text()
    throw new Error(`telegram result ${r.status}: ${body.slice(0, 150)}`)
  }
}

async function loadFearGreed(supabase: any, errors: string[]): Promise<number | null> {
  const maxAgeMs = 6 * 60 * 60 * 1000;
  const { data: cached, error: cacheError } = await supabase
    .from('market_sentiment')
    .select('value, classification, source_timestamp, updated_at')
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (cacheError) errors.push(`fear-greed cache: ${cacheError.message}`);
  const cachedValue = Number(cached?.value);
  const cachedAt = cached?.updated_at ? new Date(cached.updated_at).getTime() : NaN;
  if (
    Number.isFinite(cachedValue) && cachedValue >= 0 && cachedValue <= 100 &&
    Number.isFinite(cachedAt) && Date.now() - cachedAt >= 0 && Date.now() - cachedAt < maxAgeMs
  ) {
    return cachedValue;
  }

  try {
    const response = await fetch('https://api.alternative.me/fng/?limit=1', {
      headers: { accept: 'application/json' },
    });
    if (!response.ok) throw new Error(`alternative_me_http_${response.status}`);
    const payload = await response.json() as {
      data?: Array<{ value?: string; value_classification?: string; timestamp?: string }>;
    };
    const item = payload.data?.[0];
    const value = Number(item?.value);
    const classification = item?.value_classification;
    const sourceTimestamp = Number(item?.timestamp);
    if (
      !Number.isFinite(value) || value < 0 || value > 100 ||
      !classification || !Number.isFinite(sourceTimestamp) || sourceTimestamp <= 0
    ) {
      throw new Error('alternative_me_invalid_payload');
    }

    const row = {
      value: Math.round(value),
      classification,
      source_timestamp: new Date(sourceTimestamp * 1000).toISOString(),
      updated_at: new Date().toISOString(),
    };
    const { error: writeError } = await supabase
      .from('market_sentiment')
      .upsert(row, { onConflict: 'source_timestamp' });
    if (writeError) errors.push(`fear-greed cache update: ${writeError.message}`);
    return row.value;
  } catch (error) {
    errors.push(`fear-greed fetch: ${error instanceof Error ? error.message : String(error)}`);
    return null;
  }
}

// ============================================================
// Ana cron mantığı
// ============================================================
async function runCron() {
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  const { data: branding } = await supabase
    .from('app_branding')
    .select('brand_name')
    .eq('singleton', true)
    .maybeSingle()
  const brandName = typeof branding?.brand_name === 'string' && branding.brand_name.trim()
    ? branding.brand_name.trim()
    : 'Market Analysis Terminal'
  const telegramChatId = Deno.env.get('TELEGRAM_CHAT_ID') ?? ''

  const inserted: string[] = []
  const closed: string[] = []
  const errors: string[] = []
  const fearGreed = await loadFearGreed(supabase, errors)
  const whaleLogged: string[] = []
  const whaleDiagnostics: Array<Record<string, unknown>> = []
  const exchangeCompared: string[] = []
  const v2Report: Array<Record<string, unknown>> = []
  const candidates: Array<{
    coin: string
    signal: 'BUY' | 'SELL'
    score: number
    quality: string
    entryPrice: number
    whale: WhaleActivity
    components: Record<string, unknown>
    scoreBand: string
  }> = []

  // 1) Generate new signals
  for (const coin of COINS) {
    try {
      // Capture whale feeds before candle analysis so a kline failure cannot erase this cron pass's observation.
      const [spotWhale, linearWhale] = await Promise.all([
        fetchWhaleActivity(coin, 'spot'),
        fetchWhaleActivity(coin, 'linear'),
      ])
      whaleDiagnostics.push({ coin, market: 'spot', status: spotWhale.apiStatus, freshness: spotWhale.freshness, latestTradeAt: spotWhale.latestTradeAt, latestTradeAgeMs: spotWhale.latestTradeAgeMs, tradesScanned: spotWhale.tradesScanned, qualifyingTrades: spotWhale.qualifyingTrades, biggestUsd: spotWhale.biggestUsd, error: spotWhale.apiError })
      whaleDiagnostics.push({ coin, market: 'linear', status: linearWhale.apiStatus, freshness: linearWhale.freshness, latestTradeAt: linearWhale.latestTradeAt, latestTradeAgeMs: linearWhale.latestTradeAgeMs, tradesScanned: linearWhale.tradesScanned, qualifyingTrades: linearWhale.qualifyingTrades, biggestUsd: linearWhale.biggestUsd, error: linearWhale.apiError })

      // Persist paired Spot/Linear observations before downstream analysis.
      const whaleSnapshotAt = new Date().toISOString()
      const snapshotRows = [
        { market: 'spot', activity: spotWhale },
        { market: 'linear', activity: linearWhale },
      ].map(({ market, activity }) => ({
        snapshot_at: whaleSnapshotAt,
        coin,
        market,
        api_status: activity.apiStatus,
        freshness: activity.freshness,
        latest_trade_at: activity.latestTradeAt,
        latest_trade_age_ms: activity.latestTradeAgeMs === null ? null : Math.max(0, Math.trunc(activity.latestTradeAgeMs)),
        trades_scanned: activity.tradesScanned,
        qualifying_trades: activity.qualifyingTrades,
        buy_usd: activity.buyUsd,
        sell_usd: activity.sellUsd,
        biggest_usd: activity.biggestUsd,
        biggest_side: activity.biggestSide,
        biggest_trade_id: activity.biggestTradeId,
        api_error: activity.apiError,
      }))
      const { error: whaleSnapshotError } = await supabase
        .from('whale_flow_snapshots')
        .insert(snapshotRows)
      if (whaleSnapshotError) errors.push(`${coin} whale snapshot insert: ${whaleSnapshotError.message}`)

      const klines = await fetchKlines(coin)
      const a = await analyzeCoin(coin, klines, fearGreed, spotWhale)
      if (a.fundingError) errors.push(`${coin} funding: ${a.fundingError}`)
      const bybitTickerPrice = await fetchTicker(coin)
      const whaleFlowSnapshot = calculateWhaleFlowSnapshot(
        { status: spotWhale.apiStatus, buyUsd: spotWhale.buyUsd, sellUsd: spotWhale.sellUsd },
        { status: linearWhale.apiStatus, buyUsd: linearWhale.buyUsd, sellUsd: linearWhale.sellUsd },
      )
      whaleDiagnostics.push({
        coin,
        market: 'combined',
        relationship: whaleFlowSnapshot.relationship,
        spotAvailability: whaleFlowSnapshot.spot.availability,
        spotFreshness: spotWhale.freshness,
        spotLatestTradeAt: spotWhale.latestTradeAt,
        spotLatestTradeAgeMs: spotWhale.latestTradeAgeMs,
        spotImbalance: whaleFlowSnapshot.spot.imbalance,
        linearAvailability: whaleFlowSnapshot.linear.availability,
        linearImbalance: whaleFlowSnapshot.linear.imbalance,
      })
      if (linearWhale.biggestUsd > 0 && linearWhale.biggestSide && linearWhale.biggestTradeId && linearWhale.biggestTradeAt && linearWhale.biggestTradePrice !== null) {
        const { error: linearWhaleErr } = await supabase.from('whale_events').upsert({
          source_trade_id: `linear:${linearWhale.biggestTradeId}`,
          category: 'linear',
          coin, side: linearWhale.biggestSide,
          amount_usd: linearWhale.biggestUsd, price: linearWhale.biggestTradePrice,
          created_at: linearWhale.biggestTradeAt,
        }, { onConflict: 'source_trade_id', ignoreDuplicates: true })
        if (linearWhaleErr) errors.push(`${coin} linear whale insert: ${linearWhaleErr.message}`)
        else whaleLogged.push(`${coin} LINEAR ${linearWhale.biggestSide} ${Math.round(linearWhale.biggestUsd)}`)
      }
      v2Report.push({
        coin, v1: a.signal, v1Score: Math.round(a.score),
        v2: a.v2.direction, v2Score: a.v2.score, v2Bias: a.v2.bias,
        v2Quality: a.v2.quality, agreement: a.v2Agreement,
        v2Coverage: a.v2.coverage, fundingRate: a.fundingRate, comparison: a.v2Comparison,
        whaleFlow: whaleFlowSnapshot,
      })

      // Compare current tickers from both exchanges; do not mix a candle close with a live ticker.
      if (bybitTickerPrice === null) {
        errors.push(`${coin} Bybit ticker unavailable; exchange comparison and signal entry skipped`)
      } else {
        try {
          await sleep(150)
          const okxPrice = await fetchOkxPrice(coin)
          const diffPct = ((okxPrice - bybitTickerPrice) / bybitTickerPrice) * 100
          const { error: exErr } = await supabase.from('exchange_prices').upsert({
            coin, bybit_price: bybitTickerPrice, okx_price: okxPrice, diff_pct: diffPct, updated_at: new Date().toISOString(),
          }, { onConflict: 'coin' })
          if (exErr) errors.push(`${coin} exchange_prices: ${exErr.message}`)
          else exchangeCompared.push(`${coin} diff ${diffPct.toFixed(3)}%`)
        } catch (ee: any) {
          errors.push(`${coin} okx: ${ee.message}`)
        }
      }

      if (a.whale.biggestUsd > 0 && a.whale.biggestSide && a.whale.biggestTradeId && a.whale.biggestTradeAt && a.whale.biggestTradePrice !== null) {
        const { error: whaleErr } = await supabase.from('whale_events').upsert({
          source_trade_id: a.whale.biggestTradeId,
          category: 'spot',
          coin, side: a.whale.biggestSide,
          amount_usd: a.whale.biggestUsd, price: a.whale.biggestTradePrice,
          created_at: a.whale.biggestTradeAt,
        }, { onConflict: 'source_trade_id', ignoreDuplicates: true })
        if (whaleErr) errors.push(`${coin} whale insert: ${whaleErr.message}`)
        else whaleLogged.push(`${coin} ${a.whale.biggestSide} ${Math.round(a.whale.biggestUsd)}`)
      }

      if ((a.signal === 'BUY' || a.signal === 'SELL') && a.score >= RECORD_THRESHOLD && bybitTickerPrice !== null) {
        candidates.push({
          coin,
          signal: a.signal,
          score: Math.round(a.score),
          quality: a.quality,
          entryPrice: bybitTickerPrice,
          whale: a.whale,
          components: a.components,
          scoreBand: scoreBand(Math.round(a.score)),
        })
      }
    } catch (e: any) {
      errors.push(`${coin}: ${e.message}`)
    }
  }

  // 1b) Adaylar arasından en yüksek skorlu ilk N tanesini kaydet.
  candidates.sort((x, y) => y.score - x.score)
  for (const c of candidates.slice(0, MAX_SIGNALS_PER_RUN)) {
    try {
      const { data: dup } = await supabase
        .from('kpk_signals')
        .select('id')
        .eq('coin', c.coin)
        .eq('signal', c.signal)
        .gte('created_at', new Date(new Date().setUTCHours(0, 0, 0, 0)).toISOString())
        .limit(1)
      if (dup && dup.length > 0) continue
      const entryPrice = c.entryPrice
      if (!Number.isFinite(entryPrice) || entryPrice <= 0) {
        errors.push(`${c.coin} ticker unavailable or invalid; signal not recorded`)
        continue
      }
      const entrySnapshotAt = new Date().toISOString()
      const { error } = await supabase.from('kpk_signals').insert({
        coin: c.coin, signal: c.signal, score: c.score,
        quality: c.quality, price: entryPrice,
        engine_version: 'v1',
        record_threshold: RECORD_THRESHOLD,
        tp_pct: TAKE_PROFIT_PCT,
        sl_pct: STOP_LOSS_PCT,
        entry_snapshot: entryPrice,
        entry_snapshot_at: entrySnapshotAt,
        components: c.components,
        score_band: c.scoreBand,
      })
      if (error) {
        errors.push(`${c.coin} insert: ${error.message}`)
        continue
      }
      inserted.push(`${c.coin} ${c.signal} ${c.score}`)
      try {
        await sendTelegram(c.coin, c.signal, c.quality, c.score, entryPrice, c.whale, brandName, telegramChatId)
      } catch (te: any) {
        errors.push(`${c.coin} telegram: ${te.message}`)
      }
    } catch (e: any) {
      errors.push(`record ${c.coin}: ${e.message}`)
    }
  }

  // 2) Açık sinyalleri geçmiş mumlarla kapat.
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString()
  const { data: openSigs, error: openSigsError } = await supabase
    .from('kpk_signals')
    .select('id, coin, signal, price, created_at, resolve_attempted_at')
    .eq('result', 'bekliyor')
    .lt('created_at', oneHourAgo)
    .order('resolve_attempted_at', { ascending: true })
    .order('created_at', { ascending: true })
    .limit(1)

  if (openSigsError) {
    errors.push(`open signals query: ${openSigsError.message}`)
  }

  // Claim the oldest untried/least-recently-tried row before external market-data calls.
  // The timestamp comparison prevents two overlapping cron runs from claiming the same row.
  for (const row of openSigs ?? []) {
    try {
      const attemptedAt = new Date().toISOString()
      let claimQuery = supabase
        .from('kpk_signals')
        .update({ resolve_attempted_at: attemptedAt })
        .eq('id', row.id)
        .eq('result', 'bekliyor')

      claimQuery = row.resolve_attempted_at === null
        ? claimQuery.is('resolve_attempted_at', null)
        : claimQuery.eq('resolve_attempted_at', row.resolve_attempted_at)

      const { data: claimed, error: claimError } = await claimQuery
        .select('id')
        .maybeSingle()

      if (claimError) {
        errors.push(`claim ${row.id}: ${claimError.message}`)
        continue
      }
      if (!claimed) continue

      const entry = Number(row.price)
      const signal = row.signal as 'BUY' | 'SELL'
      const createdAt = row.created_at as string
      const resolution = await resolveTPSLWithKlines(row.coin, signal, entry, createdAt)

      if (resolution.result) {
        const { error } = await supabase
          .from('kpk_signals')
          .update({ result: resolution.result, closed_at: resolution.closedAt })
          .eq('id', row.id)
          .eq('result', 'bekliyor')
        if (error) errors.push(`update ${row.id}: ${error.message}`)
        else {
          closed.push(`${row.coin} ${row.signal} → ${resolution.result}`)
          if (resolution.result !== 'suresi_doldu') {
            try {
              await sendResult(row.coin, row.signal, resolution.result, createdAt, brandName, telegramChatId)
            } catch (te: any) {
              errors.push(`${row.coin} sonuç telegram: ${te.message}`)
            }
          }
        }
      }
    } catch (e: any) {
      errors.push(`resolve ${row.coin}: ${e.message}`)
    }
  }

  console.log('kpk-signals-cron result', JSON.stringify({ inserted, closed, errors, whaleLogged, whaleDiagnostics, exchangeCompared, v2Report }))
  return { ok: true, inserted, closed, errors, whaleLogged, whaleDiagnostics, exchangeCompared, engineV2: v2Report }
}

// ============================================================
// HTTP giriş noktası (Deno)
// ============================================================
Deno.serve(async (req) => {
  // Güvenlik: gelen istekteki x-cron-secret, CRON_SECRET ile eşleşmeli.
  const expected = Deno.env.get('CRON_SECRET')
  const provided = req.headers.get('x-cron-secret')
  if (!expected || provided !== expected) {
    return new Response(JSON.stringify({ ok: false, error: 'unauthorized' }), {
      status: 401,
      headers: { 'content-type': 'application/json' },
    })
  }

  try {
    const result = await runCron()
    return Response.json(result)
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'cron_failed'
    console.error('kpk-signals-cron fatal', msg)
    return new Response(JSON.stringify({ ok: false, error: msg }), {
      status: 500,
      headers: { 'content-type': 'application/json' },
    })
  }
})
