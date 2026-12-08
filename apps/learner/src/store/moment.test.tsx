import { useEffect, useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { Hero } from '@lisanul/shared';
import { FIXTURE_WORDS } from '../data/fixtures.ts';
import type { LessonScore } from '../domain/xp.ts';

/**
 * The moment at the end of a lesson, wired up: what the learner just did,
 * whether it is worth marking, and who gets recorded as met.
 *
 * The hero below stands in for an expert's published writing; nothing about
 * any real person is written here (CLAUDE.md rule 1).
 */

const published = { heroes: [] as Hero[] };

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
  loadHeroes: async () => published.heroes,
}));

const { AppProvider, useApp } = await import('./app.tsx');
const { db, defaultStats, getMetHeroes, saveSettings, saveStats } = await import('./db.ts');
const { newStreakState, toLocalDate } = await import('../domain/streak.ts');

const hero = (slug: string, trait: Hero['trait']): Hero =>
  ({
    id: slug,
    slug,
    name_en: 'Someone an expert wrote about',
    name_bn: 'কেউ',
    era_en: '',
    era_bn: '',
    trait,
    because_en: 'The line Hudhud says.',
    because_bn: 'কথা।',
    body_en: '',
    body_bn: '',
    sort_order: 1,
    status: 'published',
    sources: {},
  }) as unknown as Hero;

const score: LessonScore = { correct: 10, wrong: 0, newWords: 5 };

/** Finishes one lesson and prints who, if anyone, was met. */
function Probe({ lesson = 'lesson-1' }: { lesson?: string }) {
  const { ready, completeLesson, markMoment } = useApp();
  const [said, setSaid] = useState<string>('…');

  useEffect(() => {
    if (!ready) return;
    void (async () => {
      await completeLesson(lesson, score);
      const met = await markMoment(score);
      setSaid(met ? met.slug : 'nobody');
    })();
  }, [ready, completeLesson, markMoment, lesson]);

  return <p data-testid="met">{said}</p>;
}

const yesterday = () => {
  const day = new Date();
  day.setDate(day.getDate() - 1);
  return toLocalDate(day);
};

beforeEach(async () => {
  await Promise.all([db.settings.clear(), db.stats.clear(), db.metHeroes.clear()]);
  await saveSettings({ language: 'en', onboarded: true });
  published.heroes = [];
});

describe('the end of a lesson, as a moment', () => {
  it('marks nobody on an ordinary day', async () => {
    published.heroes = [hero('a', 'consistency')];
    render(
      <AppProvider>
        <Probe />
      </AppProvider>,
    );
    expect(await screen.findByText('nobody', {}, { timeout: 10_000 })).toBeTruthy();
  });

  it('marks a week in a row, and records who was met', async () => {
    published.heroes = [hero('a', 'consistency')];
    await saveStats({
      ...defaultStats(),
      streak: { ...newStreakState(), current: 6, longest: 6, lastActiveDate: yesterday() },
    });

    render(
      <AppProvider>
        <Probe />
      </AppProvider>,
    );
    expect(await screen.findByText('a', {}, { timeout: 10_000 })).toBeTruthy();

    const met = await getMetHeroes();
    expect(met.map((one) => one.slug)).toEqual(['a']);
    // Not looked at yet: the collection marks it as new.
    expect(met[0]!.seen).toBe(false);
  });

  it('says nobody while nothing is published, which is not an error', async () => {
    await saveStats({
      ...defaultStats(),
      streak: { ...newStreakState(), current: 6, longest: 6, lastActiveDate: yesterday() },
    });

    render(
      <AppProvider>
        <Probe />
      </AppProvider>,
    );
    expect(await screen.findByText('nobody', {}, { timeout: 10_000 })).toBeTruthy();
    expect(await getMetHeroes()).toEqual([]);
  });

  it('counts a lesson with nothing missed towards the run', async () => {
    render(
      <AppProvider>
        <Probe />
      </AppProvider>,
    );
    await screen.findByText('nobody', {}, { timeout: 10_000 });
    expect((await db.stats.get('stats'))?.perfectRun).toBe(1);
  });
});
