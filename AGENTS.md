# Architecture rules

- Keep managed authentication on the generated client and use `dataSupabase` from `src/lib/typed-supabase.ts` for external public-data reads; its signal-feed type adapter remains until generated types include the migration-defined view.