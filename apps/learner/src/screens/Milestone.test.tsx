import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FIXTURE_WORDS } from '../data/fixtures.ts';
import { giftsFor, type Finished } from '../domain/gifts.ts';

/**
 * A milestone, reached.
 *
 * It is one screen with one way on. What is tested here is that it says how
 * far the learner has come without naming a place, hands over whatever the
 * milestone earned, and never stands between them and the path.
 */

vi.mock('../data/words.ts', () => ({
  loadPublishedWords: async () => ({
    words: FIXTURE_WORDS,
    source: 'network' as const,
    lastSyncedAt: new Date().toISOString(),
  }),
  loadSurahs: async () => [],
}));

vi.mock('../data/content.ts', () => ({
  loadStories: async () => [],
  loadFeelings: async () => [],
  loadFeelingCards: async () => [],
  loadHeroes: async () => [],
}));

const { Milestone } = await import('./Milestone.tsx');
const { AppProvider } = await import('../store/app.tsx');
const { db, saveSettings } = await import('../store/db.ts');

const finished: Finished = {
  lessonId: 'lesson-10',
  lessonNumber: 10,
  words: [],
  milestone: true,
  milestoneNumber: 1,
  milestonesInAll: 10,
  lastOfAll: false,
  perfect: false,
};

const given = giftsFor(finished, new Date('2026-12-10T09:00:00Z'));

beforeEach(async () => {
  await Promise.all([db.settings.clear(), db.gifts.clear()]);
  await saveSettings({ language: 'en', onboarded: true });
});

const show = (props: Partial<Parameters<typeof Milestone>[0]> = {}) =>
  render(
    <AppProvider>
      <Milestone
        lessonNumber={10}
        words={50}
        language="en"
        given={given}
        lastOfAll={false}
        onDone={() => undefined}
        {...props}
      />
    </AppProvider>,
  );

describe('reaching a milestone', () => {
  it('says how far along the path it is, and how many words that is', async () => {
    show();
    expect((await screen.findByTestId('milestone-at')).textContent).toBe('10 lessons');
    expect(screen.getByText(/50 words behind you now/)).toBeTruthy();
  });

  it('names no place, because there are none', async () => {
    show();
    const page = (await screen.findByTestId('milestone')).textContent ?? '';
    for (const place of ['Hira', 'Nile', 'Sheba', 'Region', 'Journey']) {
      expect(page).not.toContain(place);
    }
  });

  it('hands over what it earned rather than filing it away unseen', async () => {
    show();
    expect(await screen.findByTestId('milestone-gifts')).toBeTruthy();
    expect(screen.getAllByText('Hudhud feather').length).toBeGreaterThan(0);
  });

  it('shows no gift shelf at a milestone that earned nothing', async () => {
    show({ given: [] });
    await screen.findByTestId('milestone');
    expect(screen.queryByTestId('milestone-gifts')).toBeNull();
  });

  it('says so at the end of the whole path', async () => {
    show({ lastOfAll: true, lessonNumber: 100 });
    expect(await screen.findByText('The whole path walked')).toBeTruthy();
  });

  it('is a milestone, not an ending, while there is path left', async () => {
    show();
    expect(await screen.findByText('A milestone')).toBeTruthy();
  });

  it('has one way on, and nothing is locked behind anything', async () => {
    const user = userEvent.setup();
    let left = false;
    show({ onDone: () => (left = true) });

    await user.click(await screen.findByTestId('milestone-done'));
    expect(left).toBe(true);
  });
});
