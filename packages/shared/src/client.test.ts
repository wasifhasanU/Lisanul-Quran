import { describe, expect, it } from 'vitest';
import { createSupabaseClient, readSupabaseEnv } from './client.js';

const PUBLISHABLE = 'sb_publishable_examplekeynotarealsecret';
const LEGACY_JWT = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiJ9.notarealsignature';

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

describe('key formats', () => {
  // Supabase issues publishable keys (sb_publishable_…) as well as the older
  // JWT anon keys. The key is opaque to us, so both must work unchanged.
  it.each([
    ['a publishable key', PUBLISHABLE],
    ['a legacy JWT anon key', LEGACY_JWT],
  ])('accepts %s', (_label, key) => {
    expect(
      readSupabaseEnv({
        VITE_SUPABASE_URL: 'https://example.supabase.co',
        VITE_SUPABASE_ANON_KEY: key,
      }),
    ).toEqual({ url: 'https://example.supabase.co', anonKey: key });

    const client = createSupabaseClient({ url: 'https://example.supabase.co', anonKey: key });
    expect(client).toBeDefined();
  });

  it('passes the key through untouched, without parsing it', () => {
    const { anonKey } = readSupabaseEnv({
      VITE_SUPABASE_URL: 'https://example.supabase.co',
      VITE_SUPABASE_ANON_KEY: PUBLISHABLE,
    });
    expect(anonKey).toBe(PUBLISHABLE);
  });

  it('still rejects an empty key', () => {
    expect(() => createSupabaseClient({ url: 'https://example.supabase.co', anonKey: '' })).toThrow(
      /empty/,
    );
  });
});
