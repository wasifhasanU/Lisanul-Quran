import { describe, expect, it } from 'vitest';
import type { Hero, HeroTrait } from '@lisanul/shared';
import {
  cameBack,
  DAYS_BETWEEN_HEROES,
  heroForMoment,
  mayMeetSomeone,
  perfectRunAfter,
  pickHero,
  traitFor,
  type Moment,
} from './heroes.ts';
import { newStreakState } from './streak.ts';
import type { MetHero } from '../store/db.ts';

const hero = (slug: string, trait: HeroTrait): Hero =>
  ({ id: slug, slug, trait, name_en: slug, status: 'published', sources: {} }) as unknown as Hero;

const met = (slug: string, trait: string, metAt: string): MetHero => ({
  slug,
  trait,
  metAt,
  seen: true,
});

const moment = (patch: Partial<Moment> = {}): Moment => ({
  streak: 0,
  perfectRun: 0,
  cameBack: false,
  ...patch,
});

const now = new Date('2026-12-09T10:00:00');

describe('what a moment calls for', () => {
  it('is nothing, nearly always', () => {
    expect(traitFor(moment({ streak: 3, perfectRun: 2 }))).toBeNull();
  });

  it('marks a week in a row', () => {
    expect(traitFor(moment({ streak: 7 }))).toBe('consistency');
    expect(traitFor(moment({ streak: 14 }))).toBe('consistency');
    expect(traitFor(moment({ streak: 8 }))).toBeNull();
  });

  it('marks coming back first of all, because that is when someone leaves', () => {
    expect(traitFor(moment({ cameBack: true, streak: 7 }))).toBe('returning');
  });

  it('marks a run of lessons with nothing missed', () => {
    expect(traitFor(moment({ perfectRun: 5 }))).toBe('learning');
  });

  it('marks finishing a lesson that went badly', () => {
    expect(traitFor(moment({ score: { correct: 3, wrong: 6, newWords: 5 } }))).toBe('patience');
    expect(traitFor(moment({ score: { correct: 9, wrong: 1, newWords: 5 } }))).toBeNull();
  });
});

describe('who to tell them about', () => {
  const heroes = [hero('a', 'consistency'), hero('b', 'consistency'), hero('c', 'patience')];

  it('takes someone of the right kind', () => {
    expect(pickHero(heroes, 'patience', [])?.slug).toBe('c');
  });

  it('takes someone they have not met', () => {
    expect(pickHero(heroes, 'consistency', [met('a', 'consistency', '2026-11-01')])?.slug).toBe(
      'b',
    );
  });

  it('comes round again rather than saying nothing, once the pool is used up', () => {
    const already = [met('a', 'consistency', '2026-11-01'), met('b', 'consistency', '2026-12-01')];
    expect(pickHero(heroes, 'consistency', already)?.slug).toBe('a');
  });

  it('has nobody to name while nothing is published', () => {
    expect(pickHero([], 'consistency', [])).toBeNull();
    expect(pickHero(heroes, 'generosity', [])).toBeNull();
  });
});

describe('how rarely it happens', () => {
  it('is open to someone who has never been told about anyone', () => {
    expect(mayMeetSomeone([], now)).toBe(true);
  });

  it('waits a week between people, however much happens in between', () => {
    expect(mayMeetSomeone([met('a', 'consistency', '2026-12-08T10:00:00Z')], now)).toBe(false);
    const old = met('a', 'consistency', '2026-12-01T10:00:00Z');
    expect(mayMeetSomeone([old], now)).toBe(true);
    expect(DAYS_BETWEEN_HEROES).toBe(7);
  });

  it('puts the two together: a good moment, and room for it', () => {
    const heroes = [hero('a', 'consistency')];
    expect(heroForMoment(moment({ streak: 7 }), heroes, [], now)?.slug).toBe('a');
    expect(heroForMoment(moment({ streak: 6 }), heroes, [], now)).toBeNull();
    expect(
      heroForMoment(moment({ streak: 7 }), heroes, [met('a', 'consistency', '2026-12-08')], now),
    ).toBeNull();
  });
});

describe('keeping count', () => {
  it('counts lessons with nothing missed, and starts again at a mistake', () => {
    expect(perfectRunAfter(2, { correct: 10, wrong: 0, newWords: 5 })).toBe(3);
    expect(perfectRunAfter(2, { correct: 9, wrong: 1, newWords: 5 })).toBe(0);
  });

  it('notices a streak brought back with a feather', () => {
    const before = newStreakState();
    expect(cameBack(before, { ...before, restored: 1 })).toBe(true);
    expect(cameBack(before, before)).toBe(false);
  });

  it('notices someone simply turning up again after missing days', () => {
    const before = newStreakState();
    const lapse = {
      length: 9,
      missed: 4,
      lastActiveDate: '2026-12-01',
      returnedOn: '2026-12-06',
    };
    expect(cameBack(before, { ...before, lapse })).toBe(true);
    // Already lapsed and still lapsed is not coming back again.
    expect(cameBack({ ...before, lapse }, { ...before, lapse })).toBe(false);
  });
});
