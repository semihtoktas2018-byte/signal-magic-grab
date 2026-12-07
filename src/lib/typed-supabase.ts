import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase as generatedClient } from "@/integrations/supabase/client";
import { dataClient } from "@/lib/data-client";
import type { Database } from "@/integrations/supabase/types";

// The existing SQL view can precede regenerated Cloud types. Describe only
// the sanitized projection declared in its migration on the external client.
type SignalFeedDatabase = Omit<Database, "public"> & {
  public: Omit<Database["public"], "Views"> & {
    Views: Database["public"]["Views"] & {
      public_signal_feed: {
        Row: Omit<Database["public"]["Tables"]["kpk_signals"]["Row"], "entry_snapshot_at">;
        Relationships: [];
      };
    };
  };
};

// Managed authentication remains unchanged; public data uses the external project.
export const supabase = generatedClient;
export const dataSupabase = dataClient as unknown as SupabaseClient<SignalFeedDatabase>;
