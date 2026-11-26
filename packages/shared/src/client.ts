import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseEnv {
  url: string;
  anonKey: string;
}

/**
 * Reads Supabase config from Vite env vars. Throws loudly at startup rather than
 * letting an app run against an undefined backend.
 *
 * VITE_SUPABASE_ANON_KEY accepts either generation of Supabase key:
 * a current publishable key (`sb_publishable_…`) or a legacy JWT anon key.
 * The key is treated as an opaque string and handed to supabase-js as-is —
 * nothing here parses or validates its contents, so neither format is
 * privileged. What must never appear is a secret key (`sb_secret_…`) or a
 * service role key: both bypass Row Level Security and have no place in a
 * client app.
 */
export function readSupabaseEnv(env: Record<string, string | undefined>): SupabaseEnv {
  const url = env.VITE_SUPABASE_URL;
  const anonKey = env.VITE_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    const missing = [
      !url ? 'VITE_SUPABASE_URL' : null,
      !anonKey ? 'VITE_SUPABASE_ANON_KEY' : null,
    ].filter(Boolean);
    throw new Error(
      `Missing Supabase config: ${missing.join(', ')}. Copy .env.example to .env and fill it in.`,
    );
  }

  return { url, anonKey };
}

/**
 * Creates a browser Supabase client. Only ever takes a public client key —
 * publishable or legacy anon. A secret or service role key must never reach a
 * client app (see CLAUDE.md).
 */
export function createSupabaseClient({ url, anonKey }: SupabaseEnv): SupabaseClient {
  if (anonKey.length === 0) {
    throw new Error('Supabase anon key is empty.');
  }

  return createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
}

export type { SupabaseClient };
