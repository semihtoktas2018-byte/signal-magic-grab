import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { ArrowLeft, ExternalLink, Plus, RefreshCw, Trash2, Wallet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useBranding } from "../branding";

type WalletRow = {
  id: string;
  address: string;
  label: string | null;
  is_active: boolean;
  last_scanned_at: string | null;
  last_error: string | null;
};
type EventRow = {
  id: string;
  wallet_id: string;
  txid: string;
  direction: "incoming" | "outgoing";
  amount_native: number;
  asset: string;
  confirmed: boolean;
  block_time: string | null;
  detected_at: string;
};

export const Route = createFileRoute("/onchain")({
  head: () => ({
    meta: [
      { title: "On-Chain Wallet Intelligence" },
      { name: "description", content: "Kullanıcının takip ettiği Bitcoin adreslerinin işlem hareketleri." },
    ],
  }),
  component: OnchainWalletPage,
});

function shortAddress(value: string) {
  return value.length > 18 ? `${value.slice(0, 9)}…${value.slice(-7)}` : value;
}
function formatDate(value: string | null) {
  if (!value) return "Bekliyor";
  return new Date(value).toLocaleString("tr-TR");
}
function formatBtc(value: number) {
  return new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 8 }).format(value);
}

function OnchainWalletPage() {
  const brand = useBranding();
  const [userId, setUserId] = useState<string | null>(null);
  const [wallets, setWallets] = useState<WalletRow[]>([]);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [address, setAddress] = useState("");
  const [label, setLabel] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const walletById = useMemo(() => new Map(wallets.map((wallet) => [wallet.id, wallet])), [wallets]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      setUserId(null);
      setWallets([]);
      setEvents([]);
      setLoading(false);
      return;
    }
    setUserId(authData.user.id);

    const [walletResult, eventResult] = await Promise.all([
      supabase.from("onchain_wallets")
        .select("id,address,label,is_active,last_scanned_at,last_error")
        .order("created_at", { ascending: false }),
      supabase.from("onchain_events")
        .select("id,wallet_id,txid,direction,amount_native,asset,confirmed,block_time,detected_at")
        .order("detected_at", { ascending: false })
        .limit(100),
    ]);

    const loadErrors = [walletResult.error?.message, eventResult.error?.message].filter(Boolean);
    if (loadErrors.length) setError(loadErrors.join(" · "));
    if (!walletResult.error) setWallets((walletResult.data ?? []) as WalletRow[]);
    if (!eventResult.error) setEvents((eventResult.data ?? []) as EventRow[]);
    setLoading(false);
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);

  const addWallet = async (event: FormEvent) => {
    event.preventDefault();
    if (!userId || !address.trim()) return;
    if (wallets.length >= 10) {
      setError("İlk sürümde hesap başına en fazla 10 adres izlenebilir.");
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    const { error: insertError } = await supabase.from("onchain_wallets").insert({
      user_id: userId,
      chain: "bitcoin",
      address: address.trim(),
      label: label.trim() || null,
    });
    setSaving(false);
    if (insertError) {
      setError(insertError.code === "23505" ? "Bu Bitcoin adresi zaten listende." : insertError.message);
      return;
    }
    setAddress("");
    setLabel("");
    setNotice("Adres eklendi. İlk taramayı başlatabilirsin.");
    await loadData();
  };

  const scanWallets = async () => {
    setScanning(true);
    setError(null);
    setNotice(null);
    const { data, error: scanError } = await supabase.functions.invoke("onchain-wallet-scan", { body: {} });
    setScanning(false);
    if (scanError) {
      setError(scanError.message || "Tarama isteği başarısız oldu.");
      return;
    }
    const failures = Array.isArray(data?.results) ? data.results.filter((row: { error?: string }) => row.error) : [];
    if (failures.length) setError(`${failures.length} adres taranamadı. Adres satırındaki hata ayrıntısını kontrol et.`);
    else setNotice(`Tarama tamamlandı. Kaydedilen yeni/görülen hareket: ${Number(data?.processed_events ?? 0)}.`);
    await loadData();
  };

  const removeWallet = async (id: string) => {
    if (!window.confirm("Bu adresi ve ona bağlı işlem kayıtlarını silmek istiyor musun?")) return;
    setDeletingId(id);
    const { error: deleteError } = await supabase.from("onchain_wallets").delete().eq("id", id);
    setDeletingId(null);
    if (deleteError) setError(deleteError.message);
    else {
      setNotice("Adres ve bağlı hareket kayıtları silindi.");
      await loadData();
    }
  };

  const pageStyle = `
    .oc-page{min-height:100vh;padding:26px;background:radial-gradient(ellipse at 50% -10%,rgba(245,182,41,.12),transparent 55%),#06080d;color:#f3f4f6;font-family:Inter,system-ui,sans-serif}
    .oc-wrap{max-width:1180px;margin:0 auto}
    .oc-top{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:28px}
    .oc-link{color:#aeb5c1;text-decoration:none;font-size:13px}
    .oc-brand{font-weight:800;letter-spacing:.08em;color:var(--brand-accent,#f5b629)}
    .oc-head h1{font-size:clamp(28px,4vw,42px);line-height:1.1;margin:0 0 10px;font-weight:900;letter-spacing:-.04em}
    .oc-head p{max-width:800px;color:#9ba3b2;line-height:1.65;margin:0}
    .oc-tag{display:inline-flex;align-items:center;gap:7px;border:1px solid rgba(245,182,41,.25);background:rgba(245,182,41,.07);padding:7px 11px;border-radius:999px;color:#f2c86a;font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;margin-bottom:16px}
    .oc-grid{display:grid;grid-template-columns:minmax(280px,.85fr) minmax(0,1.5fr);gap:18px;margin-top:26px}
    .oc-card{background:linear-gradient(145deg,rgba(255,255,255,.055),rgba(255,255,255,.018));border:1px solid rgba(255,255,255,.09);border-radius:18px;padding:20px;min-width:0}
    .oc-card h2{font-size:17px;margin:0 0 16px}
    .oc-field{display:flex;flex-direction:column;gap:7px;margin-bottom:13px}
    .oc-field label{font-size:12px;color:#aeb5c1;font-weight:700}
    .oc-field input{width:100%;background:#0b1019;border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:12px;color:#f5f5f5;outline:none}
    .oc-field input:focus{border-color:var(--brand-accent,#f5b629)}
    .oc-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;border:0;border-radius:10px;padding:11px 15px;font-weight:800;cursor:pointer;background:linear-gradient(120deg,#b77b19,#f4c65e 55%,#ffe7a0);color:#171108}
    .oc-btn:disabled{opacity:.55;cursor:not-allowed}
    .oc-btn-secondary{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);color:#e6e8ec}
    .oc-muted{color:#9099a8;font-size:12px;line-height:1.55}
    .oc-alert{padding:11px 13px;border-radius:10px;margin-top:14px;font-size:13px;line-height:1.5}
    .oc-error{background:rgba(239,68,68,.1);border:1px solid rgba(239,68,68,.25);color:#fca5a5}
    .oc-notice{background:rgba(34,197,94,.09);border:1px solid rgba(34,197,94,.2);color:#86efac}
    .oc-wallet{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:13px 0;border-bottom:1px solid rgba(255,255,255,.07)}
    .oc-wallet:last-child{border-bottom:0}
    .oc-address{font-family:ui-monospace,monospace;font-size:12px;color:#e5e7eb;overflow-wrap:anywhere}
    .oc-sub{font-size:11px;color:#9099a8;margin-top:5px}
    .oc-delete{background:transparent;border:1px solid rgba(239,68,68,.25);color:#fca5a5;border-radius:9px;padding:8px;cursor:pointer}
    .oc-table-wrap{overflow-x:auto}
    .oc-table{width:100%;border-collapse:collapse;font-size:12px;min-width:650px}
    .oc-table th{text-align:left;color:#9ca3af;font-size:10px;text-transform:uppercase;letter-spacing:.08em;padding:11px 9px;border-bottom:1px solid rgba(255,255,255,.1)}
    .oc-table td{padding:13px 9px;border-bottom:1px solid rgba(255,255,255,.06);white-space:nowrap}
    .oc-in{color:#4ade80;font-weight:800}.oc-out{color:#f87171;font-weight:800}
    .oc-status{font-size:10px;padding:4px 7px;border-radius:999px;background:rgba(34,197,94,.1);color:#86efac}
    .oc-pending{background:rgba(245,182,41,.1);color:#fcd34d}
    .oc-empty{text-align:center;padding:28px 12px;color:#929baa;font-size:13px}
    .oc-warning{margin-top:20px;padding:14px 16px;border:1px solid rgba(245,182,41,.18);border-radius:13px;background:rgba(245,182,41,.045);color:#aeb5c1;font-size:12px;line-height:1.65}
    @media(max-width:850px){.oc-grid{grid-template-columns:1fr}.oc-page{padding:16px}.oc-card{padding:16px}}
  `;

  return (
    <main className="oc-page">
      <style>{pageStyle}</style>
      <div className="oc-wrap">
        <div className="oc-top">
          <a className="oc-link" href="/">← Ana sayfa</a>
          <span className="oc-brand">{brand.brand_name || "MARKET ANALYSIS TERMINAL"}</span>
        </div>
        <header className="oc-head">
          <span className="oc-tag"><Wallet size={14} /> Bitcoin On-Chain</span>
          <h1>On-Chain Wallet Intelligence</h1>
          <p>İzlediğin Bitcoin adreslerinin zincir üzerindeki gelen ve giden işlemlerini görüntüle. Bu modül, mevcut borsa işlemi tabanlı Whale Radar'dan ayrı çalışır.</p>
        </header>

        {!userId && !loading ? (
          <section className="oc-card" style={{ marginTop: 24 }}>
            <h2>Giriş gerekli</h2>
            <p className="oc-muted">Cüzdan adresleri hesaba özel saklanır. Devam etmek için oturum açmalısın.</p>
            <a className="oc-btn" href="/login">Giriş yap</a>
          </section>
        ) : (
          <div className="oc-grid">
            <section className="oc-card">
              <h2>Takip edilecek adres</h2>
              <form onSubmit={addWallet}>
                <div className="oc-field">
                  <label htmlFor="oc-address">Bitcoin adresi</label>
                  <input id="oc-address" value={address} onChange={(event) => setAddress(event.target.value)} placeholder="bc1… / 1… / 3…" required />
                </div>
                <div className="oc-field">
                  <label htmlFor="oc-label">Adres etiketi (isteğe bağlı)</label>
                  <input id="oc-label" value={label} onChange={(event) => setLabel(event.target.value)} placeholder="Örn. İzlenecek cüzdan" maxLength={60} />
                </div>
                <button className="oc-btn" type="submit" disabled={saving || wallets.length >= 10}>
                  <Plus size={16} /> {saving ? "Ekleniyor…" : "Adres ekle"}
                </button>
              </form>
              <p className="oc-muted" style={{ marginTop: 12 }}>İlk sürümde hesap başına en fazla 10 Bitcoin adresi eklenebilir.</p>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 26, gap: 10 }}>
                <h2 style={{ margin: 0 }}>Takip listem ({wallets.length})</h2>
                <button className="oc-btn oc-btn-secondary" onClick={scanWallets} disabled={scanning || loading || wallets.length === 0}>
                  <RefreshCw size={15} /> {scanning ? "Taranıyor…" : "Şimdi tara"}
                </button>
              </div>
              {loading ? <div className="oc-empty">Yükleniyor…</div> : wallets.length === 0 ? (
                <div className="oc-empty">Henüz izlenen adres yok.</div>
              ) : wallets.map((wallet) => (
                <div className="oc-wallet" key={wallet.id}>
                  <div style={{ minWidth: 0 }}>
                    <strong style={{ fontSize: 13 }}>{wallet.label || "Etiketsiz adres"}</strong>
                    <div className="oc-address">{shortAddress(wallet.address)}</div>
                    <div className="oc-sub">Son tarama: {formatDate(wallet.last_scanned_at)}</div>
                    {wallet.last_error && <div className="oc-sub" style={{ color: "#fca5a5" }}>Hata: {wallet.last_error}</div>}
                  </div>
                  <button className="oc-delete" onClick={() => void removeWallet(wallet.id)} disabled={deletingId === wallet.id} aria-label="Adresi sil">
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </section>

            <section className="oc-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 12 }}>
                <h2 style={{ margin: 0 }}>Son zincir hareketleri</h2>
                <button className="oc-btn oc-btn-secondary" onClick={() => void loadData()} disabled={loading}>
                  <RefreshCw size={14} /> Yenile
                </button>
              </div>
              {loading ? <div className="oc-empty">Hareketler yükleniyor…</div> : events.length === 0 ? (
                <div className="oc-empty">Henüz işlem kaydı yok. Bir adres ekleyip taramayı başlat.</div>
              ) : (
                <div className="oc-table-wrap">
                  <table className="oc-table">
                    <thead><tr><th>Adres</th><th>Yön</th><th>Miktar</th><th>Durum</th><th>Zaman</th><th>İşlem</th></tr></thead>
                    <tbody>
                      {events.map((event) => {
                        const wallet = walletById.get(event.wallet_id);
                        return (
                          <tr key={event.id}>
                            <td>{wallet ? shortAddress(wallet.address) : "—"}</td>
                            <td className={event.direction === "incoming" ? "oc-in" : "oc-out"}>{event.direction === "incoming" ? "Gelen" : "Giden"}</td>
                            <td>{formatBtc(event.amount_native)} {event.asset}</td>
                            <td><span className={event.confirmed ? "oc-status" : "oc-status oc-pending"}>{event.confirmed ? "Onaylandı" : "Mempool"}</span></td>
                            <td>{formatDate(event.block_time || event.detected_at)}</td>
                            <td><a href={`https://blockstream.info/tx/${encodeURIComponent(event.txid)}`} target="_blank" rel="noreferrer" className="oc-link" aria-label="İşlemi Blockstream üzerinde aç"><ExternalLink size={14} /></a></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}

        {error && <div className="oc-alert oc-error">{error}</div>}
        {notice && <div className="oc-alert oc-notice">{notice}</div>}
        <div className="oc-warning">
          <strong>Veri kapsamı:</strong> Bu ilk sürüm Bitcoin ağı ve Blockstream Esplora kaynağıyla sınırlıdır. Tarama son 25 onaylanmış işlemi ve mevcut mempool sayfasını kontrol eder; eski işlem geçmişinin sayfalı taraması henüz eklenmedi. Bu panel cüzdan sahibinin kimliğini doğrulamaz ve yatırım sinyali üretmez.
        </div>
      </div>
    </main>
  );
}
