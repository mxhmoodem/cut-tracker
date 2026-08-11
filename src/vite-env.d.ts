/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Supabase project URL. Absent means local-only mode. */
  readonly VITE_SUPABASE_URL?: string;
  /** Supabase anon (publishable) key. Safe in the browser: RLS does the guarding. */
  readonly VITE_SUPABASE_ANON_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
