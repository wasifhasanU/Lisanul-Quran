import { describe, expect, it } from 'vitest';
import { readSupabaseEnv } from './client.js';

describe('readSupabaseEnv', () => {
  it('returns the url and anon key when both are set', () => {
    expect(
      readSupabaseEnv({ VITE_SUPABASE_URL: 'http://localhost:54321', VITE_SUPABASE_ANON_KEY: 'k' }),
    ).toEqual({ url: 'http://localhost:54321', anonKey: 'k' });
  });

  it('names every missing variable', () => {
    expect(() => readSupabaseEnv({})).toThrow(/VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY/);
    expect(() => readSupabaseEnv({ VITE_SUPABASE_URL: 'u' })).toThrow(/VITE_SUPABASE_ANON_KEY/);
  });
});
