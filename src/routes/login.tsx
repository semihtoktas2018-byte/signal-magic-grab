import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { translations, getLang, setLangStorage, type LangCode } from "../i18n";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import KeltosLogin from "../KeltosLogin";

interface LoginValues {
  email: string;
  password: string;
}

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Market Analysis Terminal — Giriş" },
      { name: "description", content: "Market Analysis Terminal hesabınıza giriş yapın." },
      { property: "og:title", content: "Market Analysis Terminal — Giriş" },
      { property: "og:description", content: "Market Analysis Terminal hesabınıza giriş yapın." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const [lang, setLang] = useState<LangCode>(getLang());
  const [recoveryMode, setRecoveryMode] = useState(false);
  const t = (key: string) => translations[key]?.[lang] || key;

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  useEffect(() => {
    let active = true;
    const isRecoveryRedirect = new URLSearchParams(window.location.search).get("flow") === "recovery";
    if (isRecoveryRedirect) setRecoveryMode(true);

    const redirectSignedIn = async () => {
      const { data, error } = await supabase.auth.getSession();
      if (!active || error) return;
      if (isRecoveryRedirect && data.session) {
        setRecoveryMode(true);
        return;
      }
      if (data.session) await navigate({ to: "/signals", replace: true });
    };
    void redirectSignedIn();

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === "PASSWORD_RECOVERY") {
        setRecoveryMode(true);
        return;
      }
      if (event === "SIGNED_IN" && session && !isRecoveryRedirect) {
        void navigate({ to: "/signals", replace: true });
      }
      if (event === "SIGNED_OUT") {
        void navigate({ to: "/login", replace: true });
      }
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [navigate]);

  const handleLogin = async (values: LoginValues) => {
    const { error } = await supabase.auth.signInWithPassword({
      email: values.email,
      password: values.password,
    });
    if (error) throw error;
    await navigate({ to: "/signals", replace: true });
  };

  const handleGoogleLogin = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/login` },
    });
    if (error) throw error;
  };

  const handleForgotPassword = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/login?flow=recovery`,
    });
    if (error) throw error;
  };

  const handleUpdatePassword = async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    setRecoveryMode(false);
    await navigate({ to: "/signals", replace: true });
  };

  const handleRegister = async (values: LoginValues) => {
    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        emailRedirectTo: `${window.location.origin}/login`,
      },
    });
    if (error) throw error;

    if (data.session) {
      await navigate({ to: "/signals" });
      return { emailConfirmationRequired: false };
    }

    return { emailConfirmationRequired: true };
  };

  return (
    <>
      <div style={{ position: "absolute", top: 16, right: 16, zIndex: 10 }}>
        <select
          value={lang}
          onChange={(e) => {
            const next = e.target.value as LangCode;
            setLang(next);
            setLangStorage(next);
          }}
          style={{ background: "transparent", border: "1px solid rgba(245,182,41,.25)", color: "#f5b629", borderRadius: 8, padding: "6px 10px" }}
        >
          <option value="tr">TR</option>
          <option value="en">EN</option>
          <option value="de">DE</option>
          <option value="fr">FR</option>
          <option value="ar">AR</option>
        </select>
      </div>
      <KeltosLogin
        onLogin={handleLogin}
        onGoogleLogin={handleGoogleLogin}
        onForgotPassword={handleForgotPassword}
        onRegister={handleRegister}
        onUpdatePassword={handleUpdatePassword}
        recoveryMode={recoveryMode}
      />
    </>
  );
}
