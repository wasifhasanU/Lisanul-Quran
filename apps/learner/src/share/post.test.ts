import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sendGift } from './post.ts';

/**
 * The one request in the learner app that carries anything personal.
 *
 * These tests are about what it does *not* do: it does not post without a
 * picture, it does not post without an address, it does not invent an endpoint
 * when the project has no Supabase URL, it sends nothing but the gift and the
 * address, and when anything at all goes wrong it says so rather than
 * pretending the gift was sent.
 */

const PNG = () => new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' });

const post = (patch: Partial<Parameters<typeof sendGift>[0]> = {}) => ({
  kind: 'certificate' as const,
  to: 'parent@example.com',
  subject: 'Certificate of completion',
  filename: 'certificate-hira.png',
  image: PNG(),
  language: 'en' as const,
  ...patch,
});

let fetched: Array<{ url: string; body: FormData }>;

beforeEach(() => {
  fetched = [];
  vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-key-for-tests');
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    fetched.push({ url, body: init.body as FormData });
    return { ok: true } as Response;
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('sending a big gift', () => {
  it('posts to the project’s own function and nowhere else', async () => {
    expect(await sendGift(post())).toBe('sent');
    expect(fetched).toHaveLength(1);
    expect(fetched[0]!.url).toBe('https://example.supabase.co/functions/v1/send-gift');
  });

  it('sends the gift, the address, and nothing else at all', async () => {
    await sendGift(post());
    const sent = [...fetched[0]!.body.keys()].sort();
    expect(sent).toEqual(['file', 'kind', 'language', 'subject', 'to']);
    expect(fetched[0]!.body.get('to')).toBe('parent@example.com');
    expect(fetched[0]!.body.get('kind')).toBe('certificate');
  });

  it('does not post at all where there is no picture to send', async () => {
    expect(await sendGift(post({ image: null }))).toBe('unavailable');
    expect(fetched).toHaveLength(0);
  });

  it('does not post at all where there is no address', async () => {
    expect(await sendGift(post({ to: '   ' }))).toBe('unavailable');
    expect(fetched).toHaveLength(0);
  });

  it('invents no endpoint where the project has no Supabase URL', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '');
    expect(await sendGift(post())).toBe('unavailable');
    expect(fetched).toHaveLength(0);
  });

  it('says it could not be sent when the function says no', async () => {
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 503 }) as Response);
    expect(await sendGift(post())).toBe('unavailable');
  });

  it('says it could not be sent when there is no network at all', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('Failed to fetch');
    });
    expect(await sendGift(post())).toBe('unavailable');
  });
});
