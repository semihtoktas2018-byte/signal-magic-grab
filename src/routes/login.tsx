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
  const t = (key: string) => translations[key]?.[lang] || key;

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  useEffect(() => {
    let active = true;
    const redirectSignedIn = async () => {
      const { data } = await supabase.auth.getSession();
      if (active && data.session) await navigate({ to: "/signals" });
    };
    void redirectSignedIn();
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (active && event === "SIGNED_IN" && session) void navigate({ to: "/signals" });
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
    navigate({ to: "/signals" });
  };

  const handleGoogleLogin = async () => {
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: `${window.location.origin}/login`,
    });
    if (result.error) throw result.error;
    if (result.redirected) return;

    const { data } = await supabase.auth.getSession();
    if (data.session) await navigate({ to: "/signals" });
  };

  const handleForgotPassword = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/login`,
    });
    if (error) throw error;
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
      />
    </>
  );
}
