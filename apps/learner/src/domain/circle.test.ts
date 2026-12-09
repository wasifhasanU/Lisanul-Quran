import { describe, expect, it } from 'vitest';
import {
  cleanCode,
  daysTogether,
  joinBlocker,
  lessonsTogether,
  looksLikeCode,
  mayJoin,
  membersWithYouFirst,
  studiedOn,
  togetherStreak,
  type CircleState,
} from './circle.ts';
import { NO_DETAILS } from './learner.ts';

/**
 * The cooperative streak.
 *
 * The rule being held in place is the one that makes a shared streak kind
 * rather than cruel: a day is kept for everybody when anybody studies. These
 * tests are mostly about what the circle does NOT do — it does not break
 * because one person was ill, and it does not put anybody above anybody else.
 */

const NOW = new Date('2026-12-09T20:00:00');

const member = (id: string, name: string, days: string[], lessons = 1) => ({
  id,
  name,
  joinedAt: '2026-12-01T09:00:00.000Z',
  days: days.map((day) => ({ day, lessons })),
});

const circle = (members: CircleState['members']): CircleState => ({
  circleId: 'c1',
  code: 'ABC234',
  members,
});

describe('a day the circle kept', () => {
  it('is kept by anybody, so nobody can break it for everybody', () => {
    const state = circle([
      member('a', 'Amma', ['2026-12-07', '2026-12-08', '2026-12-09']),
      // Ill all week, and it costs the circle nothing.
      member('b', 'Abdur', []),
    ]);
    expect(togetherStreak(state, NOW)).toBe(3);
  });

  it('counts the days once, however many people studied them', () => {
    const state = circle([
      member('a', 'Amma', ['2026-12-08', '2026-12-09']),
      member('b', 'Abdur', ['2026-12-08', '2026-12-09']),
    ]);
    expect(daysTogether(state).size).toBe(2);
    expect(togetherStreak(state, NOW)).toBe(2);
  });

  it('still stands on a day nobody has got to yet', () => {
    // Today is not over. A streak that fell to nothing every morning would
    // be a thing to be anxious about before breakfast.
    const state = circle([member('a', 'Amma', ['2026-12-07', '2026-12-08'])]);
    expect(togetherStreak(state, NOW)).toBe(2);
  });

  it('breaks honestly once a whole day has gone by with nobody in it', () => {
    const state = circle([member('a', 'Amma', ['2026-12-05', '2026-12-06'])]);
    expect(togetherStreak(state, NOW)).toBe(0);
  });

  it('is nothing at all before anybody has studied', () => {
    expect(togetherStreak(circle([member('a', 'Amma', [])]), NOW)).toBe(0);
    expect(togetherStreak(circle([]), NOW)).toBe(0);
  });
});

describe('what the circle did together', () => {
  it('adds up everybody’s lessons over the last seven days', () => {
    const state = circle([
      member('a', 'Amma', ['2026-12-09'], 3),
      member('b', 'Abdur', ['2026-12-08', '2026-12-04'], 2),
    ]);
    expect(lessonsTogether(state, NOW)).toBe(7);
  });

  it('leaves out what happened before the week began', () => {
    const state = circle([member('a', 'Amma', ['2026-11-01'], 9)]);
    expect(lessonsTogether(state, NOW)).toBe(0);
  });

  it('says who has studied today, as a fact and not a position', () => {
    const state = circle([
      member('a', 'Amma', ['2026-12-09']),
      member('b', 'Abdur', ['2026-12-08']),
    ]);
    expect(studiedOn(state.members[0]!, NOW)).toBe(true);
    expect(studiedOn(state.members[1]!, NOW)).toBe(false);
  });

  it('puts this device first and keeps everybody else as they joined', () => {
    const state = circle([
      member('a', 'Amma', []),
      member('b', 'Abdur', []),
      member('c', 'Nani', []),
    ]);
    expect(membersWithYouFirst(state, 'b').map((one) => one.member.id)).toEqual(['b', 'a', 'c']);
    expect(membersWithYouFirst(state, null).map((one) => one.member.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('the code', () => {
  it('forgives case, spaces and dashes', () => {
    expect(cleanCode(' abc-234 ')).toBe('ABC234');
  });

  it('leaves out the characters that are misread when read aloud', () => {
    // No O, I, zero or one exist in a code, so none can be typed into one.
    expect(cleanCode('O1IL0ZAB234')).toBe('LZAB23');
  });

  it('is only a code once it is the whole length', () => {
    expect(looksLikeCode('ABC23')).toBe(false);
    expect(looksLikeCode('ABC234')).toBe(true);
  });
});

describe('who may join one at all', () => {
  it('needs a name, because a circle of nobodies is no use', () => {
    expect(joinBlocker({ ...NO_DETAILS, age: 'adult' })).toBe('no-name');
  });

  it('needs a parent’s agreement for a child’s account', () => {
    const child = { ...NO_DETAILS, name: 'Abdur Rahman', age: 'child' as const };
    expect(joinBlocker(child)).toBe('needs-consent');
    expect(joinBlocker({ ...child, consentAt: '2026-12-08T09:00:00.000Z' })).toBe('none');
  });

  it('lets an adult with a name straight in', () => {
    const adult = { ...NO_DETAILS, name: 'Amma', age: 'adult' as const };
    expect(joinBlocker(adult)).toBe('none');
    expect(mayJoin(adult)).toBe(true);
  });

  it('asks nothing of an account that has not said who is learning', () => {
    // Unsaid is not a child, so there is nobody to ask — but there is still
    // no name, which is what actually stops it.
    expect(joinBlocker({ ...NO_DETAILS, name: 'Amma' })).toBe('none');
  });
});
