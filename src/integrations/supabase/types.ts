export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      onchain_events: {
        Row: {
          amount_native: number
          asset: string
          block_time: string | null
          chain: string
          confirmed: boolean
          detected_at: string
          direction: string
          id: string
          txid: string
          wallet_id: string
        }
        Insert: {
          amount_native: number
          asset?: string
          block_time?: string | null
          chain?: string
          confirmed?: boolean
          detected_at?: string
          direction: string
          id?: string
          txid: string
          wallet_id: string
        }
        Update: {
          amount_native?: number
          asset?: string
          block_time?: string | null
          chain?: string
          confirmed?: boolean
          detected_at?: string
          direction?: string
          id?: string
          txid?: string
          wallet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "onchain_events_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "onchain_wallets"
            referencedColumns: ["id"]
          },
        ]
      }
      onchain_wallets: {
        Row: {
          address: string
          chain: string
          created_at: string
          id: string
          is_active: boolean
          label: string | null
          last_error: string | null
          last_scanned_at: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          address: string
          chain?: string
          created_at?: string
          id?: string
          is_active?: boolean
          label?: string | null
          last_error?: string | null
          last_scanned_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string
          chain?: string
          created_at?: string
          id?: string
          is_active?: boolean
          label?: string | null
          last_error?: string | null
          last_scanned_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      exchange_prices: {
        Row: {
          bybit_price: number
          coin: string
          diff_pct: number
          okx_price: number
          updated_at: string
        }
        Insert: {
          bybit_price: number
          coin: string
          diff_pct: number
          okx_price: number
          updated_at?: string
        }
        Update: {
          bybit_price?: number
          coin?: string
          diff_pct?: number
          okx_price?: number
          updated_at?: string
        }
        Relationships: []
      }
      feedback_submissions: {
        Row: {
          created_at: string
          id: string
          message: string
          status: string
          telegram_user_id: string | null
          telegram_username: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          message: string
          status?: string
          telegram_user_id?: string | null
          telegram_username?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          status?: string
          telegram_user_id?: string | null
          telegram_username?: string | null
        }
        Relationships: []
      }
      kpk_signals: {
        Row: {
          closed_at: string | null
          coin: string
          components: Json | null
          created_at: string
          entry_snapshot: number | null
          entry_snapshot_at: string | null
          id: string
          price: number
          quality: string | null
          result: string
          score: number
          score_band: string | null
          signal: string
        }
        Insert: {
          closed_at?: string | null
          coin: string
          components?: Json | null
          created_at?: string
          entry_snapshot?: number | null
          entry_snapshot_at?: string | null
          id?: string
          price: number
          quality?: string | null
          result?: string
          score: number
          score_band?: string | null
          signal: string
        }
        Update: {
          closed_at?: string | null
          coin?: string
          components?: Json | null
          created_at?: string
          entry_snapshot?: number | null
          entry_snapshot_at?: string | null
          id?: string
          price?: number
          quality?: string | null
          result?: string
          score?: number
          score_band?: string | null
          signal?: string
        }
        Relationships: []
      }
      market_sentiment: {
        Row: {
          classification: string
          created_at: string
          id: string
          source_timestamp: string
          updated_at: string
          value: number
        }
        Insert: {
          classification: string
          created_at?: string
          id?: string
          source_timestamp: string
          updated_at?: string
          value: number
        }
        Update: {
          classification?: string
          created_at?: string
          id?: string
          source_timestamp?: string
          updated_at?: string
          value?: number
        }
        Relationships: []
      }
      whale_events: {
        Row: {
          amount_usd: number
          category: string
          coin: string
          created_at: string
          id: string
          price: number
          side: string
        }
        Insert: {
          amount_usd: number
          category?: string
          coin: string
          created_at?: string
          id?: string
          price: number
          side: string
        }
        Update: {
          amount_usd?: number
          category?: string
          coin?: string
          created_at?: string
          id?: string
          price?: number
          side?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
