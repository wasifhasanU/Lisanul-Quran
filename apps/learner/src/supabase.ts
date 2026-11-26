import { createSupabaseClient, readSupabaseEnv } from '@lisanul/shared';

/**
 * The learner app's Supabase client. Anon key only.
 *
 * Every read goes through Row Level Security, which allows learners and
 * logged-out visitors to see words with status = 'published' and nothing else
 * (CLAUDE.md rule 2). There is no service-role client in this app.
 */
export const supabase = createSupabaseClient(readSupabaseEnv(import.meta.env));
