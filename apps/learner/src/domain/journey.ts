import { REGIONS, type JourneyRegion, type RegionTheme } from '@lisanul/shared';
import type { Finished } from './gifts.ts';
import { lessonsFor, WORDS_PER_LESSON } from './lesson.ts';
import { isTeachable } from './teachable.ts';
import type { LearnerWord, Language } from '../data/types.ts';

/**
 * The journey: the course as one continuous path.
 *
 * There are no levels and no units. A learner walks from the first lesson to
 * the last through named places — Cave Hira, where the first word was given,
 * to the valley a hoopoe brought news from — and the lessons are numbered
 * straight through, one to a hundred, so how far along the path they are is a
 * single number (spec 3.1).
 *
 * Which place a word is taught at is `word.region`, decided at import from the
 * corpus and the places' anchor ayahs; the order is `word.sort_order`. Neither
 * is worked out here: the path is read from what the experts and the sources
 * arranged, so a word can be moved in the portal without an app release.
 *
 * Only words with a meaning in the language being learned appear; the rest are
 * not yet teachable and wait for an expert in the portal.
 *
 * Exactly one lesson is "current" — the first unfinished one — so there is
 * always one obvious next step (CLAUDE.md rule 4).
 */

export interface LessonPlan {
  lessonId: string;
  /** Where this lesson comes in the whole journey, from 1. */
  lessonNumber: number;
  /** Where it comes inside its own region, from 1. */
  inRegion: number;
  words: LearnerWord[];
  state: 'done' | 'current' | 'locked';
}

export interface RegionPlan {
  key: string;
  /** Which journey this place belongs to, from 1. */
  journey: number;
  /** Where the place comes in the journey, from 1. */
  number: number;
  /** The place's name in the language being learned. */
  name: string;
  /** One line on what happened here, in that language. */
  about: string;
  theme: RegionTheme;
  lessons: LessonPlan[];
  /** How many of this place's words the learner has met. */
  learnedWords: number;
  words: number;
  /**
   * `current` is the one place the learner is in: the region holding the
   * current lesson. Behind it is walked, ahead of it is not.
   */
  state: 'done' | 'current' | 'locked';
}

/**
 * A lesson's id. It names the place on the path, so it is stable as long as
 * the journey is, and it is only half the story: whether a lesson is finished
 * is worked out from the words themselves (see `planJourney`), which survives
 * the course being rearranged under a learner's feet.
 */
export function lessonIdFor(region: string, lesson: number): string {
  return `region-${region}-lesson-${lesson}`;
}

/** Words whose place on the path could not be read, kept at the end. */
const UNPLACED = '~';

export function planJourney(
  words: readonly LearnerWord[],
  completed: readonly string[],
  language: Language,
  learned: ReadonlySet<string> = new Set(),
  regions: readonly JourneyRegion[] = [],
): RegionPlan[] {
  const teachable = words.filter((word) => isTeachable(word, language));
  const places = regionIndex(regions);

  const byRegion = new Map<string, LearnerWord[]>();
  for (const word of teachable) {
    const key = word.region ?? UNPLACED;
    const list = byRegion.get(key);
    if (list) list.push(word);
    else byRegion.set(key, [word]);
  }

  // The journey's order. A place the app has never heard of still gets a
  // stretch of path — it sorts by where its words sit — rather than vanishing.
  const order = [...byRegion.keys()].sort((a, b) => {
    const aPlace = places.get(a)?.number ?? Infinity;
    const bPlace = places.get(b)?.number ?? Infinity;
    if (aPlace !== bPlace) return aPlace - bPlace;
    return first(byRegion.get(a)!) - first(byRegion.get(b)!);
  });

  const finished = new Set(completed);
  let foundCurrent = false;
  let lessonNumber = 0;
  const plans: RegionPlan[] = [];

  for (const key of order) {
    const mine = byRegion.get(key)!.sort((a, b) => a.sort_order - b.sort_order);
    const place = places.get(key);

    const lessons = lessonsFor(mine, WORDS_PER_LESSON).map((lessonWords, index) => {
      const lessonId = lessonIdFor(key, index + 1);
      lessonNumber += 1;

      // A lesson counts as finished either because it was finished under this
      // id, or because every word in it is already in the learner's word bank.
      // The second is what carries progress across a change to the course: the
      // words a learner knows are theirs, whatever lesson happens to hold them
      // now, and whatever the lesson was called when they learned them.
      const done =
        finished.has(lessonId) || (learned.size > 0 && lessonWords.every((w) => learned.has(w.id)));

      let state: LessonPlan['state'];
      if (done) state = 'done';
      else if (!foundCurrent) {
        state = 'current';
        foundCurrent = true;
      } else state = 'locked';

      return { lessonId, lessonNumber, inRegion: index + 1, words: lessonWords, state };
    });

    plans.push({
      key,
      journey: place?.journey ?? 1,
      number: place?.number ?? plans.length + 1,
      name: place ? (language === 'bn' ? place.name_bn : place.name_en) : '',
      about: place ? (language === 'bn' ? place.about_bn : place.about_en) : '',
      theme: place?.theme ?? FALLBACK_THEME,
      lessons,
      words: mine.length,
      learnedWords: mine.filter((word) => learned.has(word.id)).length,
      state: lessons.every((lesson) => lesson.state === 'done')
        ? 'done'
        : lessons.some((lesson) => lesson.state === 'current')
          ? 'current'
          : 'locked',
    });
  }

  return plans;
}

/**
 * A place's name in both languages at once.
 *
 * A gift says why it was given, and it is kept in both languages because the
 * learner may read it back in the other one years later; the path only ever
 * needs the one they are learning in.
 */
export function regionNames(
  key: string,
  regions: readonly JourneyRegion[] = [],
): { en: string; bn: string } {
  const place = regionIndex(regions).get(key);
  return place ? { en: place.name_en, bn: place.name_bn } : { en: key, bn: key };
}

/**
 * Every place on the journey, in the order it is walked, named in the language
 * being learned — whether or not the learner has reached it.
 *
 * This is what the passport is a list of: the places are a fixed itinerary,
 * and a page with nothing on it yet is part of the point.
 */
export function placesInOrder(
  regions: readonly JourneyRegion[] = [],
  language: Language = 'en',
): Array<{ key: string; number: number; name: string; about: string; theme: RegionTheme }> {
  const places = [...regionIndex(regions).entries()].map(([key, place]) => ({
    key,
    number: place.number,
    name: language === 'bn' ? place.name_bn : place.name_en,
    about: language === 'bn' ? place.about_bn : place.about_en,
    theme: place.theme,
  }));
  return places.sort((a, b) => a.number - b.number);
}

/**
 * What a learner has just finished, in the terms the gift rules are written
 * in: which lesson, where it was, and whether it was the last of that place.
 *
 * A review belongs to no place on the path — it covers ground already walked —
 * so it is not a finished lesson here, and earns nothing.
 */
export function finishedLesson(
  plan: readonly RegionPlan[],
  lessonId: string,
  regions: readonly JourneyRegion[],
  perfect: boolean,
): Finished | null {
  const place = plan.find((region) =>
    region.lessons.some((lesson) => lesson.lessonId === lessonId),
  );
  const lesson = place?.lessons.find((one) => one.lessonId === lessonId);
  if (!place || !lesson) return null;

  return {
    lessonId,
    lessonNumber: lesson.lessonNumber,
    words: lesson.words,
    region: place.key,
    regionName: regionNames(place.key, regions),
    leftTheRegion: place.lessons.at(-1)?.lessonId === lessonId,
    // Where the place comes in the journey as it stands, and how long the
    // journey is: a milestone has to be measured against the real path, which
    // grows as words are added.
    regionNumber: plan.indexOf(place) + 1,
    regionsInAll: plan.length,
    perfect,
  };
}

/** Every lesson of the journey, in order. */
export function allLessons(plan: readonly RegionPlan[]): LessonPlan[] {
  return plan.flatMap((region) => region.lessons);
}

/** The one lesson to do next, and the place it is in. */
export function currentStep(
  plan: readonly RegionPlan[],
): { region: RegionPlan; lesson: LessonPlan } | null {
  for (const region of plan) {
    const lesson = region.lessons.find((l) => l.state === 'current');
    if (lesson) return { region, lesson };
  }
  return null;
}

/**
 * Whether finishing this lesson leaves the place behind.
 *
 * The one moment Hudhud flies rather than walks (spec 3.2): the last lesson of
 * a region, with somewhere further to go.
 */
export function leavesRegion(plan: readonly RegionPlan[], lessonId: string): RegionPlan | null {
  const index = plan.findIndex((region) => region.lessons.at(-1)?.lessonId === lessonId);
  if (index < 0) return null;
  return plan[index + 1] ?? null;
}

/**
 * Whether this lesson is the end of a whole journey, and which one.
 *
 * A journey ends at its last place: the lesson that finishes it is the one
 * after which there is either nothing, or somewhere belonging to the next
 * journey. Journey 1 ends at Sheba, where Hudhud flew home with the news —
 * so finishing it is an arrival, not a stop.
 */
export function finishesJourney(plan: readonly RegionPlan[], lessonId: string): number | null {
  const index = plan.findIndex((region) => region.lessons.at(-1)?.lessonId === lessonId);
  if (index < 0) return null;
  const here = plan[index]!;
  const next = plan[index + 1];
  return next && next.journey === here.journey ? null : here.journey;
}

/** Where each journey first appears on the path, so it can be labelled once. */
export function opensJourney(plan: readonly RegionPlan[], at: number): boolean {
  const here = plan[at];
  if (!here) return false;
  return at === 0 || plan[at - 1]!.journey !== here.journey;
}

/**
 * The places, by key, from the database where it could be reached and from the
 * list built into the app where it could not.
 *
 * The bundled list is what keeps the path looking like itself offline: it
 * carries every place's name in both languages and its colours. The database
 * is still authoritative when it answers, because an expert may have renamed a
 * place or moved it (CLAUDE.md rule 5).
 */
function regionIndex(regions: readonly JourneyRegion[]): Map<string, RegionLike> {
  const index = new Map<string, RegionLike>();
  for (const region of REGIONS) {
    index.set(region.key, {
      journey: region.journey,
      number: region.number,
      name_en: region.name_en,
      name_bn: region.name_bn,
      about_en: region.about_en,
      about_bn: region.about_bn,
      theme: region.theme,
    });
  }
  // A database that has not had the journeys migration yet answers without a
  // journey; everything already on the path is journey 1.
  for (const region of regions) index.set(region.key, { ...region, journey: region.journey ?? 1 });
  return index;
}

interface RegionLike {
  journey: number;
  number: number;
  name_en: string;
  name_bn: string;
  about_en: string;
  about_bn: string;
  theme: RegionTheme;
}

const FALLBACK_THEME: RegionTheme = {
  glow: 'var(--night-glow)',
  ground: 'var(--night-bg)',
  accent: 'var(--gold)',
};

const first = (words: readonly LearnerWord[]) =>
  words.reduce((lowest, word) => Math.min(lowest, word.sort_order), Infinity);
