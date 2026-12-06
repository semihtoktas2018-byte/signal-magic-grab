import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase as generatedClient } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

// The existing SQL view can precede regenerated Cloud types. Preserve the
// generated client and describe only the projection declared in its migration.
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

export const supabase = generatedClient as unknown as SupabaseClient<SignalFeedDatabase>;
