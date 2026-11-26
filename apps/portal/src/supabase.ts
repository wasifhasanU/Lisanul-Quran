import { createSupabaseClient, readSupabaseEnv } from '@lisanul/shared';

/**
 * The portal's Supabase client. Anon key only — an expert's own capabilities
 * come from their `profiles.role`, enforced by Row Level Security. The service
 * role key must never be used here either.
 */
export const supabase = createSupabaseClient(readSupabaseEnv(import.meta.env));
