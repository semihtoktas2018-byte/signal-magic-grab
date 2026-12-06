# Architecture rules

- Use the existing generated client through `src/lib/typed-supabase.ts` for signal-feed consumers until generated types include the migration-defined view; this preserves runtime configuration without editing managed files.