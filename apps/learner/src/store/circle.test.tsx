import { useEffect, useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { FIXTURE_WORDS } from '../data/fixtures.ts';
import type { CircleMembership, CircleState } from '../domain/circle.ts';
import type { LessonScore } from '../domain/xp.ts';

/**
 * What finishing a lesson tells the family circle, and what it does when the
 * circle cannot be reached.
 *
 * Two things are held in place here. The first is how little is sent: the day,
 * and how many lessons were done in it. Not the words, not the score, not the
 * XP — the circle has no business knowing any of that.
 *
 * The second is that a lesson done with no signal is not a lesson lost. The
 * day waits on the device and goes when there is a network, because the
 * learner app works offline and this part of it has to degrade rather than
 * break (CLAUDE.md rule 5).
 */

vi.mock('../data/words.ts', () => ({
  loadPublishedWords: async () => ({
    words: FIXTURE_WORDS,
    source: 'network' as const,
    lastSyncedAt: new Date().toISOString(),
  }),
  loadSurahs: async () => [],
  loadRegions: async () => [],
}));

vi.mock('../data/content.ts', () => ({
  loadStories: async () => [],
  loadChapters: async () => [],
  loadFeelings: async () => [],
  loadFeelingCards: async () => [],
  loadHeroes: async () => [],
}));

const MEMBERSHIP: CircleMembership = {
  circleId: 'c1',
  memberId: 'm1',
  secret: 's1',
  name: 'Amma',
  joinedAt: '2026-12-01T09:00:00.000Z',
};

const STATE: CircleState = {
  circleId: 'c1',
  code: 'HJM472',
  members: [{ id: 'm1', name: 'Amma', joinedAt: MEMBERSHIP.joinedAt, days: [] }],
};

/** The circle, as far as a test is concerned. Nothing leaves the process. */
const circle = {
  reachable: true,
  stillAMember: true,
  told: [] as Array<{ day: string; lessons: number }>,
};

vi.mock('../data/circle.ts', () => ({
  createCircle: async () => MEMBERSHIP,
  joinCircle: async () => MEMBERSHIP,
  fetchCircleState: async () =>
    !circle.reachable ? 'unavailable' : circle.stillAMember ? STATE : 'no-circle',
  pushCircleDay: async (_who: CircleMembership, day: string, lessons: number) => {
    if (!circle.reachable) return false;
    circle.told.push({ day, lessons });
    return true;
  },
  leaveCircle: async () => true,
}));

const { AppProvider, useApp } = await import('./app.tsx');
const { db, saveSettings, saveCircle } = await import('./db.ts');
const { toLocalDate } = await import('../domain/streak.ts');

const score: LessonScore = { correct: 10, wrong: 0, newWords: 5 };

/** Finishes one lesson, then says so. */
function Probe({ lesson = 'lesson-1' }: { lesson?: string }) {
  const { ready, completeLesson } = useApp();
  const [said, setSaid] = useState('…');

  useEffect(() => {
    if (!ready) return;
    void (async () => {
      await completeLesson(lesson, score);
      setSaid('done');
    })();
  }, [ready, completeLesson, lesson]);

  return <p data-testid="probe">{said}</p>;
}

async function finishALesson(lesson?: string) {
  // Each lesson gets a fresh app, the way a second lesson on another day
  // does: everything that matters is on the device, not in React.
  cleanup();
  render(
    <AppProvider>
      <Probe lesson={lesson} />
    </AppProvider>,
  );
  await screen.findByText('done', {}, { timeout: 10_000 });
}

/** Waits for the device to settle, since the circle is caught up in the background. */
async function settled(check: () => Promise<boolean>) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (await check()) return true;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  return false;
}

beforeEach(async () => {
  circle.reachable = true;
  circle.stillAMember = true;
  circle.told = [];
  await Promise.all([
    db.settings.clear(),
    db.stats.clear(),
    db.progress.clear(),
    db.gifts.clear(),
    db.circle.clear(),
    db.circleState.clear(),
    db.circleQueue.clear(),
  ]);
  await saveSettings({ language: 'en', onboarded: true });
});

describe('finishing a lesson', () => {
  it('tells nobody anything when this device is in no circle', async () => {
    await finishALesson();
    expect(circle.told).toEqual([]);
    expect(await db.circleQueue.count()).toBe(0);
  });

  it('tells the circle the day, and nothing else about the lesson', async () => {
    await saveCircle(MEMBERSHIP);
    await finishALesson();

    expect(await settled(async () => circle.told.length > 0)).toBe(true);
    // A date and a count. There is nowhere in this to put a score.
    expect(circle.told).toEqual([{ day: toLocalDate(new Date()), lessons: 1 }]);
  });

  it('keeps a day done with no signal, and sends it when there is one', async () => {
    await saveCircle(MEMBERSHIP);
    circle.reachable = false;

    await finishALesson('lesson-1');
    expect(await settled(async () => (await db.circleQueue.count()) === 1)).toBe(true);
    expect(circle.told).toEqual([]);

    // A second lesson on the same flight is a second lesson when it lands.
    await finishALesson('lesson-2');
    expect(
      await settled(async () => (await db.circleQueue.get(toLocalDate(new Date())))?.lessons === 2),
    ).toBe(true);

    // Opening the app with a signal is enough: the waiting days go at once,
    // and the third lesson follows them.
    circle.reachable = true;
    await finishALesson('lesson-3');

    expect(await settled(async () => (await db.circleQueue.count()) === 0)).toBe(true);
    expect(circle.told.every((told) => told.day === toLocalDate(new Date()))).toBe(true);
    expect(circle.told.reduce((all, told) => all + told.lessons, 0)).toBe(3);
  });

  it('keeps what the circle last said, so the screen has something offline', async () => {
    await saveCircle(MEMBERSHIP);
    await finishALesson();

    expect(await settled(async () => (await db.circleState.count()) === 1)).toBe(true);
    expect((await db.circleState.get('circle'))?.state.code).toBe('HJM472');
  });

  it('lets the membership go once the circle says this device is not in it', async () => {
    // Somebody left on another device, or the circle emptied and went.
    await saveCircle(MEMBERSHIP);
    circle.stillAMember = false;

    await finishALesson();

    expect(await settled(async () => (await db.circle.count()) === 0)).toBe(true);
    expect(await db.circleState.count()).toBe(0);
  });
});
