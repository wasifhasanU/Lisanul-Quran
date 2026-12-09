import { beforeEach, describe, expect, it } from 'vitest';
import { FIXTURE_WORDS } from '../data/fixtures.ts';
import type { LearnerWord } from '../data/types.ts';
import { cacheWords, clearAll, getCachedWords } from './db.ts';

/**
 * What happens on the device when a word stops being published.
 *
 * This is the Region 15 bug. An import in December retired thirty words, and
 * every device that had them kept them: they had no region any more, so the
 * path grew a fifteenth region with no name holding six lessons of retired
 * words, and nothing in the app could say where they had come from.
 *
 * The other half matters more. A learner on a plane has the course on their
 * device and nothing else (CLAUDE.md rule 5), so a half-received reply must
 * never be mistaken for a course that has shrunk. Removing the wrong word is
 * worse than keeping a stale one, and these hold both ends of that.
 */

const word = (id: string): LearnerWord => ({ ...FIXTURE_WORDS[0]!, id });

beforeEach(async () => {
  await clearAll();
});

describe('caching the whole published course', () => {
  it('drops a word that is no longer published', async () => {
    await cacheWords([word('a'), word('b'), word('retired')], { whole: true });
    expect((await getCachedWords()).map((w) => w.id).sort()).toEqual(['a', 'b', 'retired']);

    // The next sync no longer carries it.
    await cacheWords([word('a'), word('b')], { whole: true });
    expect((await getCachedWords()).map((w) => w.id).sort()).toEqual(['a', 'b']);
  });

  it('keeps the words that are still published, and takes new ones', async () => {
    await cacheWords([word('a'), word('b')], { whole: true });
    await cacheWords([word('b'), word('c')], { whole: true });
    expect((await getCachedWords()).map((w) => w.id).sort()).toEqual(['b', 'c']);
  });
});

describe('caching part of it', () => {
  it('removes nothing, because this is not the whole course', async () => {
    await cacheWords([word('a'), word('b'), word('c')], { whole: true });

    // A reply that carried only some of the course. Before this, the rest
    // would have been deleted off the device.
    await cacheWords([word('a')], { whole: false });
    expect((await getCachedWords()).map((w) => w.id).sort()).toEqual(['a', 'b', 'c']);
  });

  it('still writes what it did carry', async () => {
    await cacheWords([word('a')], { whole: true });
    await cacheWords([word('b')], { whole: false });
    expect((await getCachedWords()).map((w) => w.id).sort()).toEqual(['a', 'b']);
  });
});
