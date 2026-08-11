import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

/**
 * Whether a backend is configured at all.
 *
 * With no env vars the app runs entirely on local storage — no auth screen, no
 * sync. That keeps `npm run dev` useful without credentials, and means a
 * misconfigured deploy degrades to a working offline app rather than a blank page.
 */
export const isRemoteConfigured = Boolean(url && anonKey);

export const supabase: SupabaseClient | null = isRemoteConfigured
  ? createClient(url as string, anonKey as string, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

/** Narrows the client for call sites that already checked configuration. */
export function requireSupabase(): SupabaseClient {
  if (!supabase) throw new Error('Supabase is not configured');
  return supabase;
}
