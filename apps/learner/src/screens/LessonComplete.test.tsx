import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { FIXTURE_WORDS } from '../data/fixtures.ts';
import { giftsFor, type Finished } from '../domain/gifts.ts';
import type { Hero } from '@lisanul/shared';
import type { LessonScore } from '../domain/xp.ts';

/** The end of a lesson, when the lesson earned something. */

vi.mock('../data/words.ts', () => ({
  loadPublishedWords: async () => ({
    words: FIXTURE_WORDS,
    source: 'network' as const,
    lastSyncedAt: new Date().toISOString(),
  }),
  loadSurahs: async () => [],
  loadRegions: async () => [],
}));

// The content library is not what these tests are about, and a real call
// would wait on the network before falling back to an empty device.
vi.mock('../data/content.ts', () => ({
  loadStories: async () => [],
  loadChapters: async () => [],
  loadFeelings: async () => [],
  loadFeelingCards: async () => [],
  loadHeroes: async () => [],
}));

const { LessonComplete } = await import('./LessonComplete.tsx');
const { AppProvider } = await import('../store/app.tsx');
const { db, saveSettings } = await import('../store/db.ts');

const score: LessonScore = { correct: 5, wrong: 0, newWords: 5 };

const finished: Finished = {
  lessonId: 'lesson-50',
  lessonNumber: 50,
  words: [],
  milestone: true,
  milestoneNumber: 5,
  milestonesInAll: 10,
  lastOfAll: false,
  perfect: false,
};


const gifts = giftsFor(finished, new Date('2026-12-08T09:00:00Z'));

beforeEach(async () => {
  await Promise.all([db.settings.clear(), db.stats.clear(), db.gifts.clear()]);
  await saveSettings({ language: 'en', onboarded: true });
});

/** Shows the screen, and waits for the learner's own language to arrive. */
async function show(given = gifts, met: Hero | null = null) {
  render(
    <AppProvider>
      <LessonComplete
        score={score}
        earnedXp={30}
        given={given}
        met={met}
        onDone={() => undefined}
      />
    </AppProvider>,
  );
  await screen.findByText('Lesson complete', {}, { timeout: 10_000 });
}

describe('the end of a lesson', () => {
  it('says nothing about gifts when the lesson earned none', async () => {
    await show([]);
    expect(screen.getByTestId('earned-xp')).toBeTruthy();
    expect(screen.queryByTestId('lesson-gifts')).toBeNull();
  });

  it('shows one gift, and leaves the rest in the vault', async () => {
    await show();
    expect(screen.getByTestId('lesson-gifts')).toBeTruthy();
    expect(screen.getAllByText('Hudhud feather').length).toBeGreaterThan(0);
    // The name in calligraphy, earned at the same halfway milestone: counted
    // here and opened in the vault, not stacked on top of each other.
    expect(screen.getByText(/1 more waiting in your Gift Vault/)).toBeTruthy();
  });

  it('offers to share it, and asks nothing in return', async () => {
    await show();
    const share = screen.getByTestId('share-feather-lesson-50');
    expect(share.textContent).toContain('Share');
    // Nothing on this screen is locked behind sharing: the way on is the same
    // button it always is.
    expect(screen.getByTestId('lesson-done').hasAttribute('disabled')).toBe(false);
  });
});
