// On-chain wallet scanner — Bitcoin / Blockstream Esplora.
// This is a separate feature from the existing Bybit trade-based Whale Radar.
// The function scans only wallets owned by the authenticated caller.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
}

type Wallet = {
  id: string
  address: string
  label: string | null
}

type EsploraTx = {
  txid: string
  vin?: Array<{ prevout?: { scriptpubkey_address?: string; value?: number } }>
  vout?: Array<{ scriptpubkey_address?: string; value?: number }>
  status?: { confirmed?: boolean; block_time?: number }
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'content-type': 'application/json', 'cache-control': 'no-store' },
  })
}

function netSatoshis(tx: EsploraTx, address: string): number {
  const received = (tx.vout ?? []).reduce(
    (sum, output) => sum + (output.scriptpubkey_address === address ? Number(output.value ?? 0) : 0),
    0,
  )
  const spent = (tx.vin ?? []).reduce(
    (sum, input) => sum + (input.prevout?.scriptpubkey_address === address ? Number(input.prevout.value ?? 0) : 0),
    0,
  )
  return received - spent
}

async function fetchAddressTransactions(address: string): Promise<EsploraTx[]> {
  const base = 'https://blockstream.info/api'
  const [confirmedResponse, mempoolResponse] = await Promise.all([
    fetch(`${base}/address/${encodeURIComponent(address)}/txs`, {
      headers: { accept: 'application/json' },
    }),
    fetch(`${base}/address/${encodeURIComponent(address)}/txs/mempool`, {
      headers: { accept: 'application/json' },
    }),
  ])

  if (!confirmedResponse.ok) {
    throw new Error(`Blockstream confirmed transactions HTTP ${confirmedResponse.status}`)
  }
  if (!mempoolResponse.ok) {
    throw new Error(`Blockstream mempool transactions HTTP ${mempoolResponse.status}`)
  }

  const confirmed = await confirmedResponse.json() as EsploraTx[]
  const mempool = await mempoolResponse.json() as EsploraTx[]
  if (!Array.isArray(confirmed) || !Array.isArray(mempool)) {
    throw new Error('Blockstream returned an unexpected transaction response')
  }

  const unique = new Map<string, EsploraTx>()
  for (const tx of [...confirmed, ...mempool]) {
    if (typeof tx.txid === 'string' && tx.txid.length > 0) unique.set(tx.txid, tx)
  }
  return [...unique.values()]
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)

  const authorization = req.headers.get('authorization') ?? ''
  const token = authorization.replace(/^Bearer\s+/i, '').trim()
  if (!token) return json({ error: 'authentication_required' }, 401)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return json({ error: 'server_configuration_missing' }, 500)
  }

  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: authData, error: authError } = await authClient.auth.getUser(token)
  if (authError || !authData.user) return json({ error: 'invalid_session' }, 401)

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const { data: wallets, error: walletError } = await admin
    .from('onchain_wallets')
    .select('id,address,label')
    .eq('user_id', authData.user.id)
    .eq('is_active', true)
    .order('created_at', { ascending: true })
    .limit(10)

  if (walletError) return json({ error: 'wallet_query_failed', detail: walletError.message }, 500)
  if (!wallets?.length) return json({ scanned_wallets: 0, processed_events: 0, results: [] })

  const results: Array<{ wallet_id: string; scanned_transactions?: number; processed_events?: number; error?: string }> = []
  let processedTotal = 0

  for (const wallet of wallets as Wallet[]) {
    try {
      const transactions = await fetchAddressTransactions(wallet.address)
      const rows = transactions.flatMap((tx) => {
        const net = netSatoshis(tx, wallet.address)
        if (!Number.isSafeInteger(net) || net === 0) return []
        const confirmed = tx.status?.confirmed === true
        const rawBlockTime = tx.status?.block_time
        const blockTime = confirmed && typeof rawBlockTime === 'number' && Number.isFinite(rawBlockTime)
          ? new Date(rawBlockTime * 1000).toISOString()
          : null
        return [{
          wallet_id: wallet.id,
          chain: 'bitcoin',
          txid: tx.txid,
          direction: net > 0 ? 'incoming' : 'outgoing',
          amount_native: Number((Math.abs(net) / 100_000_000).toFixed(8)),
          asset: 'BTC',
          confirmed,
          block_time: blockTime,
        }]
      })

      if (rows.length) {
        const { error: upsertError } = await admin
          .from('onchain_events')
          .upsert(rows, { onConflict: 'wallet_id,txid', ignoreDuplicates: true })
        if (upsertError) throw new Error(`event_save_failed: ${upsertError.message}`)

        // A mempool transaction can later become confirmed. Update its status
        // without changing the original detected_at timestamp or duplicating it.
        const confirmedRows = rows.filter((row) => row.confirmed)
        if (confirmedRows.length) {
          for (const confirmedRow of confirmedRows) {
            const { error: confirmationError } = await admin
              .from('onchain_events')
              .update({ confirmed: true, block_time: confirmedRow.block_time })
              .eq('wallet_id', wallet.id)
              .eq('txid', confirmedRow.txid)
            if (confirmationError) throw new Error(`event_confirmation_failed: ${confirmationError.message}`)
          }
        }
      }

      await admin
        .from('onchain_wallets')
        .update({ last_scanned_at: new Date().toISOString(), last_error: null, updated_at: new Date().toISOString() })
        .eq('id', wallet.id)
        .eq('user_id', authData.user.id)

      processedTotal += rows.length
      results.push({ wallet_id: wallet.id, scanned_transactions: transactions.length, processed_events: rows.length })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'scan_failed'
      await admin
        .from('onchain_wallets')
        .update({ last_scanned_at: new Date().toISOString(), last_error: message, updated_at: new Date().toISOString() })
        .eq('id', wallet.id)
        .eq('user_id', authData.user.id)
      results.push({ wallet_id: wallet.id, error: message })
    }
  }

  return json({
    chain: 'bitcoin',
    provider: 'Blockstream Esplora',
    scanned_wallets: wallets.length,
    processed_events: processedTotal,
    history_limit: 'latest confirmed transactions and current mempool page only; older history pagination is not included in this first version',
    results,
  })
})
