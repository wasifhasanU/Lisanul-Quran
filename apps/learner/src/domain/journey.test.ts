import { describe, expect, it } from 'vitest';
import { REGIONS, type JourneyRegion } from '@lisanul/shared';
import { FIXTURE_WORDS } from '../data/fixtures.ts';
import type { LearnerWord } from '../data/types.ts';
import {
  allLessons,
  currentStep,
  finishedLesson,
  finishesJourney,
  leavesRegion,
  opensJourney,
  lessonIdFor,
  placesInOrder,
  planJourney,
  regionNames,
  type RegionPlan,
} from './journey.ts';

/**
 * The journey is read from what the sources and the experts arranged — which
 * place a word is taught at, and in what order — and a lesson counts as
 * finished from the words a learner knows, not from where that lesson used to
 * sit. The second part is what has to survive the course being rearranged, and
 * it has been rearranged three times now, so most of what is tested here is
 * that.
 */

const lessons = allLessons;
const words = (plan: RegionPlan[]) => lessons(plan).flatMap((lesson) => lesson.words);

/** A journey of `count` words, spread over the first `places` regions. */
function journey(count: number, places = 4): LearnerWord[] {
  const perRegion = Math.ceil(count / places);
  return Array.from({ length: count }, (_, index) => ({
    ...FIXTURE_WORDS[0]!,
    id: `w-${index}`,
    arabic: `تَجْرِبَة ${index}`,
    sort_order: index + 1,
    region: REGIONS[Math.floor(index / perRegion)]!.key,
  }));
}

describe('the journey', () => {
  const plan = planJourney(journey(80), [], 'en');

  it('is one path through the places, in the order the journey goes', () => {
    expect(plan.map((region) => region.key)).toEqual(
      REGIONS.slice(0, 4).map((region) => region.key),
    );
    expect(plan.map((region) => region.number)).toEqual([1, 2, 3, 4]);
  });

  it('numbers the lessons straight through, with no levels or units', () => {
    expect(lessons(plan).map((lesson) => lesson.lessonNumber)).toEqual(
      Array.from({ length: 16 }, (_, index) => index + 1),
    );
    // And each lesson also knows where it comes inside its own place.
    expect(plan[1]!.lessons.map((lesson) => lesson.inRegion)).toEqual([1, 2, 3, 4]);
  });

  it('names the place, and says what happened there', () => {
    expect(plan[0]!.name).toBe('Cave Hira');
    expect(plan[0]!.about).toMatch(/first words/i);
  });

  it('names it in Bangla for a Bangla learner', () => {
    const bangla = planJourney(journey(80), [], 'bn');
    expect(bangla[0]!.name).toBe('হেরা গুহা');
    expect(bangla[0]!.about).toContain('কুরআন');
  });

  it('follows the database when it has been there, and the app when it has not', () => {
    const renamed: JourneyRegion[] = [
      {
        key: 'hira',
        journey: 1,
        number: 1,
        name_en: 'Jabal al-Nour',
        name_bn: 'জাবালুন নূর',
        about_en: 'As an expert renamed it.',
        about_bn: 'যেমন একজন আলেম নাম দিয়েছেন।',
        anchor_ayahs: [{ surah: 96, first: 1, last: 5 }],
        theme: { glow: '#111', ground: '#222', accent: '#333' },
        background_path: null,
        sources: {},
        created_at: '',
        updated_at: '',
      },
    ];
    const plan = planJourney(journey(80), [], 'en', new Set(), renamed);
    expect(plan[0]!.name).toBe('Jabal al-Nour');
    expect(plan[0]!.theme.accent).toBe('#333');
    // The places the database did not mention keep the app's own names, so the
    // path still reads properly offline.
    expect(plan[1]!.name).toBe(REGIONS[1]!.name_en);
  });

  it('cuts each place into lessons of five', () => {
    expect(plan[0]!.lessons).toHaveLength(4);
    expect(plan[0]!.lessons[0]!.words).toHaveLength(5);
  });

  it('keeps the words in the order the journey puts them', () => {
    expect(
      words(plan)
        .map((w) => w.id)
        .slice(0, 3),
    ).toEqual(['w-0', 'w-1', 'w-2']);
  });

  it('marks exactly one lesson as current and locks the rest', () => {
    const states = lessons(plan).map((lesson) => lesson.state);
    expect(states.filter((state) => state === 'current')).toHaveLength(1);
    expect(states[0]).toBe('current');
    expect(states.slice(1).every((state) => state === 'locked')).toBe(true);
  });

  it('says which place the learner is standing in', () => {
    const here = currentStep(plan);
    expect(here?.region.key).toBe('hira');
    expect(here?.lesson.lessonNumber).toBe(1);
    expect(plan[0]!.state).toBe('current');
    expect(plan[1]!.state).toBe('locked');
  });

  it('leaves out words with no meaning in the chosen language', () => {
    const half = journey(20).map((word, index) =>
      index < 10 ? { ...word, meaning_bn: null } : word,
    );
    expect(words(planJourney(half, [], 'bn'))).toHaveLength(10);
  });

  it('shows nothing when no words are published', () => {
    expect(planJourney([], [], 'en')).toEqual([]);
  });

  it('keeps a word that is at no place at all, at the end', () => {
    const [first, ...rest] = journey(10, 1);
    const plan = planJourney([{ ...first!, region: null }, ...rest], [], 'en');
    expect(words(plan)).toHaveLength(10);
    expect(plan.at(-1)!.lessons.at(-1)!.words.at(-1)!.id).toBe('w-0');
  });
});

describe('the end of a journey', () => {
  const plan = planJourney(journey(80), [], 'en');

  it('is the last lesson of the last place, and nowhere else', () => {
    const last = plan.at(-1)!.lessons.at(-1)!;
    expect(finishesJourney(plan, last.lessonId)).toBe(1);

    // Finishing any earlier place ends a place, not a journey.
    expect(finishesJourney(plan, plan[0]!.lessons.at(-1)!.lessonId)).toBeNull();
    expect(finishesJourney(plan, plan[0]!.lessons[0]!.lessonId)).toBeNull();
  });

  it('comes where the next place belongs to the next journey', () => {
    // Two journeys, the second opening at the third place.
    const split = plan.map((place, at) => ({ ...place, journey: at < 2 ? 1 : 2 }));
    expect(finishesJourney(split, split[1]!.lessons.at(-1)!.lessonId)).toBe(1);
    expect(finishesJourney(split, split[0]!.lessons.at(-1)!.lessonId)).toBeNull();
    expect(opensJourney(split, 0)).toBe(true);
    expect(opensJourney(split, 1)).toBe(false);
    expect(opensJourney(split, 2)).toBe(true);
  });

  it('is nothing at all for a lesson that is not on the path', () => {
    expect(finishesJourney(plan, 'nowhere:1')).toBeNull();
    expect(opensJourney(plan, 99)).toBe(false);
  });
});

describe('leaving a place', () => {
  const plan = planJourney(journey(80), [], 'en');

  it('knows the last lesson of a place is where Hudhud flies on', () => {
    const last = plan[0]!.lessons.at(-1)!;
    expect(leavesRegion(plan, last.lessonId)?.key).toBe(plan[1]!.key);
  });

  it('is not a flight in the middle of a place', () => {
    expect(leavesRegion(plan, plan[0]!.lessons[0]!.lessonId)).toBeNull();
  });

  it('has nowhere to fly from the end of the path', () => {
    const last = plan.at(-1)!.lessons.at(-1)!;
    expect(leavesRegion(plan, last.lessonId)).toBeNull();
  });
});

describe('progress across a change to the course', () => {
  it('counts a lesson as done when every word in it is already learned', () => {
    const all = journey(80);
    const learned = new Set(all.slice(0, 10).map((w) => w.id));
    const plan = planJourney(all, [], 'en', learned);

    expect(plan[0]!.lessons.slice(0, 2).map((lesson) => lesson.state)).toEqual(['done', 'done']);
    // The next lesson is the one to do, even though nothing was recorded
    // against a lesson id.
    expect(plan[0]!.lessons[2]!.state).toBe('current');
  });

  it('does not need the old lesson ids at all', () => {
    // These are the ids the app issued when the course ran in levels and
    // units. They match nothing now, and progress survives anyway.
    const all = journey(80);
    const learned = new Set(all.slice(0, 25).map((w) => w.id));
    const plan = planJourney(
      all,
      ['level-1-unit-1-lesson-1', 'level-1-unit-2-lesson-2'],
      'en',
      learned,
    );

    expect(lessons(plan).filter((lesson) => lesson.state === 'done')).toHaveLength(5);
    expect(lessons(plan).find((lesson) => lesson.state === 'current')!.words[0]!.id).toBe('w-25');
  });

  it('a half-learned lesson is not done', () => {
    const all = journey(20);
    const plan = planJourney(all, [], 'en', new Set(['w-0', 'w-1', 'w-2']));
    expect(plan[0]!.lessons[0]!.state).toBe('current');
  });

  it('still honours a lesson finished under its own id', () => {
    const all = journey(20, 1);
    const plan = planJourney(all, [lessonIdFor('hira', 1)], 'en');
    expect(plan[0]!.lessons[0]!.state).toBe('done');
    expect(plan[0]!.lessons[1]!.state).toBe('current');
  });

  it('counts how much of a place a learner knows', () => {
    const all = journey(80);
    const learned = new Set(all.slice(0, 10).map((w) => w.id));
    const plan = planJourney(all, [], 'en', learned);
    expect(plan[0]!.learnedWords).toBe(10);
    expect(plan[0]!.words).toBe(20);
    expect(plan[1]!.learnedWords).toBe(0);
  });

  it('names a lesson by the place it is in', () => {
    expect(lessonIdFor('sheba', 3)).toBe('region-sheba-lesson-3');
  });
});

describe('what a finished lesson was', () => {
  const plan = planJourney(journey(80), [], 'en');

  it('says where the lesson was and how far along it is', () => {
    const done = finishedLesson(plan, lessonIdFor('thawr', 2), [], false);
    expect(done).toMatchObject({
      lessonId: 'region-thawr-lesson-2',
      lessonNumber: 6,
      region: 'thawr',
      leftTheRegion: false,
      perfect: false,
    });
    expect(done!.words).toHaveLength(5);
  });

  it('names the place in both languages, so a gift can be read in either', () => {
    const done = finishedLesson(plan, lessonIdFor('hira', 1), [], true);
    expect(done!.regionName).toEqual({ en: 'Cave Hira', bn: 'হেরা গুহা' });
    expect(done!.perfect).toBe(true);
  });

  it('knows the last lesson of a place for what it is', () => {
    const last = plan[0]!.lessons.at(-1)!.lessonId;
    expect(finishedLesson(plan, last, [], false)!.leftTheRegion).toBe(true);
  });

  it('has nothing to say about a lesson that is not on the path', () => {
    expect(finishedLesson(plan, 'review-2026-12-08', [], false)).toBeNull();
  });

  it('takes a renamed place from the database over the one built in', () => {
    const renamed = [
      { ...REGIONS[0]!, name_en: 'Ghar Hira', name_bn: 'গারে হেরা' } as unknown as JourneyRegion,
    ];
    expect(regionNames('hira', renamed)).toEqual({ en: 'Ghar Hira', bn: 'গারে হেরা' });
  });
});

describe('the places, for the passport', () => {
  it('lists every place in the order the journey walks them', () => {
    const places = placesInOrder([], 'en');
    expect(places).toHaveLength(REGIONS.length);
    expect(places.map((place) => place.number)).toEqual(places.map((_, index) => index + 1));
    expect(places[0]!.name).toBe('Cave Hira');
  });

  it('names them in the language being learned', () => {
    expect(placesInOrder([], 'bn')[0]!.name).toBe('হেরা গুহা');
  });
});
