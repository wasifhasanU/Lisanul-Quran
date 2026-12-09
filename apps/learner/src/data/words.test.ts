import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FIXTURE_WORDS } from './fixtures.ts';

/**
 * The learner app must never show a word that is not published
 * (CLAUDE.md rule 2).
 *
 * Row Level Security is the real guarantee and is tested against a database in
 * packages/db-tests. This checks the second layer: even handed rows it should
 * never have seen — from a stale cache, or a query someone edits carelessly
 * later — the loader drops anything that is not published.
 */

const select = vi.fn();
const eq = vi.fn();
const order = vi.fn();

vi.mock('../supabase.ts', () => ({
  supabase: { from: () => ({ select, eq, order }) },
}));

const cached: unknown[] = [];
const cacheWords = vi.fn(async () => {});
vi.mock('../store/db.ts', () => ({
  cacheWords,
  getCachedWords: async () => cached,
  getLastSyncedAt: async () => null,
}));

const { loadPublishedWords, NETWORK_TIMEOUT_MS } = await import('./words.ts');

function row(status: string) {
  const base = FIXTURE_WORDS[0]!;
  return { ...base, id: `w-${status}`, status, word_examples: [] };
}

beforeEach(() => {
  vi.clearAllMocks();
  cached.length = 0;
  select.mockReturnValue({ eq, order });
  eq.mockReturnValue({ order });
});

/**
 * Whether the device may remove a word it has.
 *
 * A word that stops being published has to leave the device, or it lingers
 * with no region and the path grows a nameless one at the end — which is how
 * Region 15 appeared. But a reply that carried only part of the course looks
 * exactly like a course that has shrunk, and acting on that would delete the
 * words a learner needs on a plane (CLAUDE.md rule 5). So the server's own
 * count decides, and anything short of certainty removes nothing.
 */
describe('what the device is told it may forget', () => {
  it('may remove, when the server sent as many rows as it counted', async () => {
    const rows = [row('published'), { ...row('published'), id: 'w-2' }];
    order.mockResolvedValue({ data: rows, error: null, count: 2 });

    await loadPublishedWords();
    expect(cacheWords).toHaveBeenCalledWith(expect.anything(), { whole: true });
  });

  it('may not, when the reply was cut short of the count', async () => {
    order.mockResolvedValue({ data: [row('published')], error: null, count: 900 });

    await loadPublishedWords();
    expect(cacheWords).toHaveBeenCalledWith(expect.anything(), { whole: false });
  });

  it('may not, when the server did not count at all', async () => {
    order.mockResolvedValue({ data: [row('published')], error: null, count: null });

    await loadPublishedWords();
    expect(cacheWords).toHaveBeenCalledWith(expect.anything(), { whole: false });
  });

  it('writes nothing at all when the reply was empty', async () => {
    order.mockResolvedValue({ data: [], error: null, count: 0 });

    await loadPublishedWords();
    // An empty reply is not a reason to wipe a learner's course.
    expect(cacheWords).not.toHaveBeenCalled();
  });
});

describe('loading published words', () => {
  it('asks the database for published words only', async () => {
    order.mockResolvedValue({ data: [row('published')], error: null });
    await loadPublishedWords();
    expect(eq).toHaveBeenCalledWith('status', 'published');
  });

  it('drops any non-published row the database might return', async () => {
    order.mockResolvedValue({
      data: [row('published'), row('draft'), row('in_review'), row('approved')],
      error: null,
    });

    const result = await loadPublishedWords();
    expect(result.words).toHaveLength(1);
    expect(result.words[0]!.status).toBe('published');
  });

  it('drops non-published rows from the offline cache too', async () => {
    order.mockResolvedValue({ data: null, error: { message: 'offline' } });
    cached.push(row('published'), row('draft'));

    const result = await loadPublishedWords();
    expect(result.source).toBe('cache');
    expect(result.words.map((word) => word.status)).toEqual(['published']);
  });

  it('gives up on a hanging request instead of blocking start-up', async () => {
    // A request that never settles — a captive portal, or a dead connection
    // that never resets. The app must still start.
    order.mockReturnValue(new Promise(() => {}));
    cached.push(row('published'));

    const started = Date.now();
    const result = await loadPublishedWords();
    expect(result.source).toBe('cache');
    expect(result.offlineReason).toMatch(/within \d+ms/);
    expect(Date.now() - started).toBeLessThan(NETWORK_TIMEOUT_MS + 2_000);
  }, 20_000);

  it('falls back to the cache when the network fails, rather than failing', async () => {
    order.mockResolvedValue({ data: null, error: { message: 'network down' } });
    cached.push(row('published'));

    const result = await loadPublishedWords();
    expect(result.source).toBe('cache');
    expect(result.words).toHaveLength(1);
    expect(result.offlineReason).toContain('network down');
  });
});
