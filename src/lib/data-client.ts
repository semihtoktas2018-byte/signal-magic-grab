import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

function createPublicDataClient() {
  const url = import.meta.env.VITE_KELTOS_DATA_SUPABASE_URL;
  const key = import.meta.env.VITE_KELTOS_DATA_SUPABASE_KEY;

  if (!url || !key) {
    const missing = [
      ...(!url ? ["VITE_KELTOS_DATA_SUPABASE_URL"] : []),
      ...(!key ? ["VITE_KELTOS_DATA_SUPABASE_KEY"] : []),
    ];
    const message = `Missing public data environment variable(s): ${missing.join(", ")}.`;
    console.error(`[Public data] ${message}`);
    throw new Error(message);
  }

  return createClient<Database>(url, key, {
    auth: {
      storage: undefined,
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

let client: SupabaseClient<Database> | undefined;

// Public data is isolated from the managed authentication client and session.
export const dataClient = new Proxy({} as SupabaseClient<Database>, {
  get(_, property, receiver) {
    if (!client) client = createPublicDataClient();
    return Reflect.get(client, property, receiver);
  },
});
