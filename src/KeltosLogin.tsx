import { useState, type FormEvent } from "react";
import { ArrowLeft, Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck } from "lucide-react";
import "../KeltosLogin.css";
import { useBranding } from "./branding";

type LoginValues = { email: string; password: string };
type RegisterResult = { emailConfirmationRequired: boolean };
interface KeltosLoginProps {
  onLogin: (values: LoginValues) => void | Promise<void>;
  onGoogleLogin?: () => void | Promise<void>;
  onForgotPassword?: (email: string) => void | Promise<void>;
  onRegister?: (values: LoginValues) => Promise<RegisterResult>;
  onUpdatePassword?: (password: string) => void | Promise<void>;
  recoveryMode?: boolean;
}

function messageOf(err: unknown, fallback: string) {
  if (err instanceof Error && err.message.trim()) return err.message;
  if (typeof err === "string" && err.trim()) return err;
  const value = err as { message?: string; error_description?: string } | null;
  return value?.message || value?.error_description || fallback;
}

export default function KeltosLogin({ onLogin, onGoogleLogin, onForgotPassword, onRegister, onUpdatePassword, recoveryMode = false }: KeltosLoginProps) {
  const brand = useBranding();
  const [mode, setMode] = useState<"login" | "forgot" | "register" | "reset">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const resetMessages = () => { setError(""); setNotice(""); };


  const submitLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); resetMessages();
    if (!email.trim() || !password) { setError("E-posta ve şifre zorunludur."); return; }
    setBusy("login");
    try { await onLogin({ email: email.trim(), password }); }
    catch (err) { setError(messageOf(err, "Giriş yapılamadı. Bilgileri kontrol edin.")); }
    finally { setBusy(""); }
  };

  const submitForgot = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); resetMessages();
    if (!email.trim()) { setError("Sıfırlama bağlantısı için e-posta gerekli."); return; }
    if (!onForgotPassword) { setError("Şifre sıfırlama şu anda kullanılamıyor."); return; }
    setBusy("forgot");
    try { await onForgotPassword(email.trim()); setNotice("Sıfırlama bağlantısı talebi gönderildi. E-posta kutunu kontrol et."); }
    catch (err) { setError(messageOf(err, "Sıfırlama bağlantısı gönderilemedi.")); }
    finally { setBusy(""); }
  };

  const submitRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); resetMessages();
    if (!email.trim() || !password || !confirmPassword) { setError("Tüm alanları doldur."); return; }
    if (password.length < 8) { setError("Şifre en az 8 karakter olmalıdır."); return; }
    if (password !== confirmPassword) { setError("Şifreler eşleşmiyor."); return; }
    if (!onRegister) { setError("Kayıt işlemi şu anda kullanılamıyor."); return; }
    setBusy("register");
    try {
      const result = await onRegister({ email: email.trim(), password });
      if (result?.emailConfirmationRequired) setNotice("Hesabın oluşturuldu. E-posta adresine gönderilen doğrulama bağlantısını kullan.");
    } catch (err) { setError(messageOf(err, "Hesap oluşturulamadı.")); }
    finally { setBusy(""); }
  };

  const submitUpdatePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); resetMessages();
    if (!password || password.length < 8) { setError("Şifre en az 8 karakter olmalıdır."); return; }
    if (password !== confirmPassword) { setError("Şifreler eşleşmiyor."); return; }
    if (!onUpdatePassword) { setError("Şifre güncelleme şu anda kullanılamıyor."); return; }
    setBusy("reset");
    try {
      await onUpdatePassword(password);
      setNotice("Şifren güncellendi.");
    } catch (err) { setError(messageOf(err, "Şifre güncellenemedi. Bağlantıyı yeniden talep et.")); }
    finally { setBusy(""); }
  };

  const submitGoogle = async () => {
    if (!onGoogleLogin) return;
    resetMessages(); setBusy("google");
    try { await onGoogleLogin(); }
    catch (err) { setError(messageOf(err, "Google ile giriş başarısız.")); }
    finally { setBusy(""); }
  };

  const currentMode = recoveryMode ? "reset" : mode;
  const isBusy = busy !== "";
  return (
    <main className="kt-login">
      <div className="kt-grid" aria-hidden="true" />
      <div className="kt-orb kt-orb-one" aria-hidden="true" />
      <div className="kt-orb kt-orb-two" aria-hidden="true" />
      <div className="kt-particles" aria-hidden="true">
        {Array.from({ length: 22 }, (_, index) => <i key={index} className={"kt-particle kt-particle-" + (index + 1)} />)}
      </div>
      <div className="kt-shell">
        <section className="kt-brand" aria-label={brand.brand_name || "Market Analysis Terminal"}>
          <div className="kt-brand-kicker"><span className="kt-brand-line" /><span>MARKET INTELLIGENCE</span><span className="kt-brand-line" /></div>
          <div className="kt-emblem" aria-hidden="true">
            <span className="kt-emblem-ring kt-emblem-ring-outer" /><span className="kt-emblem-ring kt-emblem-ring-inner" />
            <span className="kt-coin kt-coin-left">₿</span><span className="kt-coin kt-coin-right">Ξ</span><span className="kt-coin kt-coin-top">$</span>
            <div className="kt-emblem-center"><span className="kt-emblem-overline">DATA · SIGNAL · STRATEGY</span><div className="kt-emblem-bars"><i /><i /><i /><i /><i /><i /><i /></div><span className="kt-emblem-caption">READ THE MARKET</span></div>
          </div>
          <h1 className="kt-slogan"><span>{brand.brand_name || "Market Analysis Terminal"}</span>{brand.tagline && <strong>{brand.tagline}</strong>}</h1>
          <p className="kt-brand-description">Piyasayı takip et. Veriyi oku. <b>Kararını bilinçli ver.</b></p>
          <div className="kt-brand-foot"><span className="kt-foot-dot" /><span>SMART MARKET TRACKING</span><span className="kt-foot-dot" /></div>
        </section>
        <section className="kt-card">
          <div className="kt-card-topline" />
          <header className="kt-card-heading"><span className="kt-card-eyebrow">{brand.brand_name || "Market Analysis Terminal"}</span><h2>{currentMode === "login" ? "Hesabına giriş yap" : currentMode === "forgot" ? "Şifreni sıfırla" : currentMode === "reset" ? "Yeni şifreni belirle" : "Hesabını oluştur"}</h2><p>{currentMode === "login" ? "Piyasa ekranına kaldığın yerden devam et." : currentMode === "forgot" ? "E-posta adresine sıfırlama bağlantısı gönderelim." : currentMode === "reset" ? "Hesabın için yeni bir şifre oluştur." : "Yeni hesabını oluşturmak için bilgilerini gir."}</p></header>
          {error && <div className="kt-feedback kt-feedback-error" role="alert">{error}</div>}
          {notice && <div className="kt-feedback kt-feedback-success" role="status">{notice}</div>}
          {currentMode === "login" && <form className="kt-form" onSubmit={submitLogin} noValidate>
            <label className="kt-label" htmlFor="kt-email">E-POSTA ADRESİ</label><div className="kt-input-wrap"><Mail aria-hidden="true" /><input id="kt-email" type="email" autoComplete="email" placeholder="ornek@mail.com" value={email} onChange={(event) => setEmail(event.target.value)} /></div>
            <label className="kt-label kt-password-label" htmlFor="kt-password"><span>ŞİFRE</span><button className="kt-text-button" type="button" onClick={() => { resetMessages(); setMode("forgot"); }}>Şifremi unuttum</button></label>
            <div className="kt-input-wrap"><Lock aria-hidden="true" /><input id="kt-password" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="Şifren" value={password} onChange={(event) => setPassword(event.target.value)} /><button className="kt-eye" type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Şifreyi gizle" : "Şifreyi göster"}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></div>
            <button className="kt-submit" type="submit" disabled={isBusy}>{busy === "login" ? <Loader2 className="kt-spinner" size={17} /> : null}{busy === "login" ? "GİRİŞ YAPILIYOR" : "GİRİŞ YAP"}<span className="kt-submit-arrow">→</span></button>
          </form>}
          {currentMode === "forgot" && <form className="kt-form" onSubmit={submitForgot} noValidate>
            <label className="kt-label" htmlFor="kt-forgot-email">E-POSTA ADRESİ</label><div className="kt-input-wrap"><Mail aria-hidden="true" /><input id="kt-forgot-email" type="email" autoComplete="email" placeholder="ornek@mail.com" value={email} onChange={(event) => setEmail(event.target.value)} /></div>
            <button className="kt-submit" type="submit" disabled={isBusy}>{busy === "forgot" ? <Loader2 className="kt-spinner" size={17} /> : null}SIFIRLAMA BAĞLANTISI GÖNDER</button>
            <button className="kt-back" type="button" onClick={() => { resetMessages(); setMode("login"); }}><ArrowLeft size={14} /> Giriş ekranına dön</button>
          </form>}
          {currentMode === "reset" && <form className="kt-form" onSubmit={submitUpdatePassword} noValidate>
            <label className="kt-label" htmlFor="kt-reset-password">YENİ ŞİFRE (EN AZ 8 KARAKTER)</label>
            <div className="kt-input-wrap"><Lock aria-hidden="true" /><input id="kt-reset-password" type={showPassword ? "text" : "password"} autoComplete="new-password" placeholder="Yeni şifren" value={password} onChange={(event) => setPassword(event.target.value)} /><button className="kt-eye" type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Şifreyi gizle" : "Şifreyi göster"}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></div>
            <label className="kt-label" htmlFor="kt-reset-confirm">ŞİFRE TEKRARI</label>
            <div className="kt-input-wrap"><Lock aria-hidden="true" /><input id="kt-reset-confirm" type="password" autoComplete="new-password" placeholder="Yeni şifreni tekrar gir" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /></div>
            <button className="kt-submit" type="submit" disabled={isBusy}>{busy === "reset" ? <Loader2 className="kt-spinner" size={17} /> : null}{busy === "reset" ? "ŞİFRE GÜNCELLENİYOR" : "ŞİFREMİ GÜNCELLE"}</button>
          </form>}
          {currentMode === "register" && <form className="kt-form" onSubmit={submitRegister} noValidate>
            <label className="kt-label" htmlFor="kt-register-email">E-POSTA ADRESİ</label><div className="kt-input-wrap"><Mail aria-hidden="true" /><input id="kt-register-email" type="email" autoComplete="email" placeholder="ornek@mail.com" value={email} onChange={(event) => setEmail(event.target.value)} /></div>
            <label className="kt-label" htmlFor="kt-register-password">ŞİFRE (EN AZ 8 KARAKTER)</label><div className="kt-input-wrap"><Lock aria-hidden="true" /><input id="kt-register-password" type={showPassword ? "text" : "password"} autoComplete="new-password" placeholder="Şifre oluştur" value={password} onChange={(event) => setPassword(event.target.value)} /><button className="kt-eye" type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Şifreyi gizle" : "Şifreyi göster"}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></div>
            <label className="kt-label" htmlFor="kt-confirm-password">ŞİFRE TEKRARI</label><div className="kt-input-wrap"><Lock aria-hidden="true" /><input id="kt-confirm-password" type="password" autoComplete="new-password" placeholder="Şifreni tekrar gir" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /></div>
            <button className="kt-submit" type="submit" disabled={isBusy}>{busy === "register" ? <Loader2 className="kt-spinner" size={17} /> : null}{busy === "register" ? "HESAP OLUŞTURULUYOR" : "HESAP OLUŞTUR"}<span className="kt-submit-arrow">→</span></button>
            <button className="kt-back" type="button" onClick={() => { resetMessages(); setMode("login"); }}>Giriş ekranına dön</button>
          </form>}
          {currentMode === "login" && onGoogleLogin && <><div className="kt-divider">VEYA</div><button className="kt-google" type="button" onClick={submitGoogle} disabled={isBusy}>{busy === "google" ? <Loader2 className="kt-spinner" size={17} /> : <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>} Google ile devam et</button></>}
          {currentMode === "login" && onRegister && <div className="kt-register">Henüz hesabın yok mu?<button type="button" onClick={() => { resetMessages(); setMode("register"); }}>Kayıt ol</button></div>}
          {currentMode === "login" && <div className="kt-card-security"><ShieldCheck aria-hidden="true" /><span>GÜVENLİ OTURUM · SUPABASE AUTH</span></div>}
        </section>
      </div>
      <footer className="kt-footer"><span>{brand.footer_text || brand.brand_name || "Market Analysis Terminal"}</span><span className="kt-footer-note">Piyasa verileri yatırım tavsiyesi değildir.</span></footer>
    </main>
  );
}