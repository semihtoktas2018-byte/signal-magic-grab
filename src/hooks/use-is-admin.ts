import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/** UI-only visibility check; protected pages still verify the role themselves. */
export function useIsAdmin(): boolean {
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active) setIsAdmin(data.session?.user?.app_metadata?.role === "admin");
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setIsAdmin(session?.user?.app_metadata?.role === "admin");
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);
  return isAdmin;
}
