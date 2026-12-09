import { readsAsSameWord } from '@lisanul/shared';
import { ayahTokens } from './example.ts';
import type { LearnerWord, Language } from '../data/types.ts';

/**
 * Gifts of the Quran.
 *
 * A gift is always tied to what the learner has just learned: an ayah they can
 * now read some of, a stamp from the place they have just walked out of. They
 * are given for finishing things, never for coming back, never for spending,
 * and never for sharing — nothing in this app is locked behind a share, and
 * there is nothing to buy (spec 3.3, and 2.6).
 *
 * Nothing here writes Quranic text. An ayah card carries the ayah that is
 * already stored against one of the words in the lesson, with its citation,
 * and the highlighting is worked out by comparing what is there (CLAUDE.md
 * rule 1).
 */

export type GiftKind =
  'ayah-card' | 'souvenir' | 'wallpaper' | 'feather' | 'certificate' | 'name' | 'to-give';

export interface Gift {
  /** Stable: the same lesson or place always makes the same gift id. */
  id: string;
  kind: GiftKind;
  /** ISO timestamp it was given. */
  earnedAt: string;
  /** The place it came from, where it came from one. */
  region: string | null;
  /** What the learner had just learned, so the card can light those words. */
  wordIds: string[];
  /** The ayah an ayah card shows. Null for the other kinds. */
  ayah: GiftAyah | null;
  /** Why it was given, said plainly, in both languages. */
  because: { en: string; bn: string };
}

export interface GiftAyah {
  surah: number;
  ayah: number;
  /** Exactly as stored against the word: never edited, never re-spaced. */
  text: string;
}

/** A lesson just finished, as the gift rules see it. */
export interface Finished {
  lessonId: string;
  /** Where the lesson comes in the whole journey, from 1. */
  lessonNumber: number;
  words: readonly LearnerWord[];
  /** The place it was in, and whether that place is now finished. */
  region: string | null;
  regionName: { en: string; bn: string } | null;
  leftTheRegion: boolean;
  /** Where the place comes in the journey, from 1. */
  regionNumber: number;
  /** How many places there are in all, so a milestone can be measured. */
  regionsInAll: number;
  /** True when nothing was missed. */
  perfect: boolean;
}

/** An ayah card every fifth lesson: often enough to look forward to. */
export const LESSONS_PER_AYAH_CARD = 5;
/** A wallpaper less often than that. */
export const LESSONS_PER_WALLPAPER = 25;
/**
 * How often a place leaves the learner something to give away (spec 3.3).
 *
 * Every third place, starting at the second — five times across a journey of
 * fourteen. Rare, because the point of it is that somebody is thought of by
 * name; and the first comes early enough to be met rather than waited for.
 */
export const PLACES_PER_GIVEAWAY = 3;

/**
 * What this lesson has earned.
 *
 * Deliberately few. A gift that arrives every time is not a gift, and a
 * learner who is given something for simply turning up learns that the app's
 * praise is worth nothing.
 */
export function giftsFor(finished: Finished, now: Date): Gift[] {
  const at = now.toISOString();
  const gifts: Gift[] = [];
  const wordIds = finished.words.map((word) => word.id);

  // Walking out of a place: a stamp for the passport, and a feather.
  if (finished.leftTheRegion && finished.region) {
    const place = finished.regionName ?? { en: finished.region, bn: finished.region };
    gifts.push({
      id: `souvenir-${finished.region}`,
      kind: 'souvenir',
      earnedAt: at,
      region: finished.region,
      wordIds,
      ayah: null,
      because: {
        en: `For walking the whole of ${place.en}.`,
        bn: `${place.bn} পুরোটা পেরিয়ে আসার জন্য।`,
      },
    });
    gifts.push({
      id: `feather-${finished.region}`,
      kind: 'feather',
      earnedAt: at,
      region: finished.region,
      wordIds: [],
      ayah: null,
      because: {
        en: `A feather from Hudhud, for finishing ${place.en}.`,
        bn: `${place.bn} শেষ করার জন্য হুদহুদের একটি পালক।`,
      },
    });
  }

  // A certificate for the place just finished, and for the whole journey when
  // that was the last of them. A certificate carries the learner's own name,
  // so it is the one gift made on the device at the moment it is opened
  // rather than stored with a name in it — see `domain/certificate.ts`.
  if (finished.leftTheRegion && finished.region) {
    const place = finished.regionName ?? { en: finished.region, bn: finished.region };
    const whole = finished.regionsInAll > 0 && finished.regionNumber === finished.regionsInAll;

    gifts.push({
      id: whole ? 'certificate-journey' : `certificate-${finished.region}`,
      kind: 'certificate',
      earnedAt: at,
      region: finished.region,
      wordIds: [],
      ayah: null,
      because: whole
        ? {
            en: 'For walking the whole journey, from the first place to the last.',
            bn: 'প্রথম জায়গা থেকে শেষ পর্যন্ত পুরো যাত্রা পেরিয়ে আসার জন্য।',
          }
        : {
            en: `For finishing ${place.en}.`,
            bn: `${place.bn} শেষ করার জন্য।`,
          },
    });
  }

  // The name in calligraphy: once, halfway, and never again (spec 3.3). A
  // gift given twice is not a special one.
  if (finished.leftTheRegion && halfway(finished)) {
    gifts.push({
      id: 'name-in-calligraphy',
      kind: 'name',
      earnedAt: at,
      region: finished.region,
      wordIds: [],
      ayah: null,
      because: {
        en: 'Halfway along the journey. Your name, written out.',
        bn: 'যাত্রার অর্ধেক পথ। আপনার নাম, লেখা হলো।',
      },
    });
  }

  // Something to give away. It is nobody's to keep: a card with an ayah on
  // it, for the learner to put somebody's name on and send. Nothing is
  // unlocked by giving it and nothing is lost by never giving it (spec 2.6).
  if (finished.leftTheRegion && finished.regionNumber % PLACES_PER_GIVEAWAY === 2) {
    const ayah = ayahFor(finished.words);
    if (ayah) {
      gifts.push({
        id: `to-give-${finished.region ?? finished.lessonId}`,
        kind: 'to-give',
        earnedAt: at,
        region: finished.region,
        wordIds,
        ayah,
        because: {
          en: 'Something to give away, to somebody you would like to have it.',
          bn: 'কাউকে দেওয়ার মতো কিছু — যাকে আপনি দিতে চান।',
        },
      });
    }
  }

  if (finished.lessonNumber % LESSONS_PER_AYAH_CARD === 0) {
    const ayah = ayahFor(finished.words);
    if (ayah) {
      gifts.push({
        id: `ayah-card-${finished.lessonId}`,
        kind: 'ayah-card',
        earnedAt: at,
        region: finished.region,
        wordIds,
        ayah,
        because: {
          en: 'An ayah with the words you have just learned in it.',
          bn: 'এইমাত্র শেখা শব্দগুলো যে আয়াতে আছে।',
        },
      });
    }
  }

  if (finished.lessonNumber % LESSONS_PER_WALLPAPER === 0) {
    const ayah = ayahFor(finished.words);
    if (ayah) {
      gifts.push({
        id: `wallpaper-${finished.lessonId}`,
        kind: 'wallpaper',
        earnedAt: at,
        region: finished.region,
        wordIds,
        ayah,
        because: {
          en: `For ${finished.lessonNumber} lessons of the journey.`,
          bn: `যাত্রার ${finished.lessonNumber}টি পাঠের জন্য।`,
        },
      });
    }
  }

  return gifts;
}

/**
 * Whether this was the place that takes the learner past halfway.
 *
 * Measured against the journey as it actually is, so that a journey which
 * grows as words are added still has one halfway point rather than a fixed
 * number that quietly stops meaning anything.
 */
function halfway(finished: Finished): boolean {
  if (finished.regionsInAll < 2) return false;
  return finished.regionNumber === Math.ceil(finished.regionsInAll / 2);
}

/**
 * The ayah a card shows: the shortest one stored against a word of this
 * lesson.
 *
 * Shortest, because a card is a thing to look at and read once, and because
 * a learner who has just met five words will recognise more of a short ayah
 * than of a long one. Nothing is chosen that is not already on a word.
 */
export function ayahFor(words: readonly LearnerWord[]): GiftAyah | null {
  const examples = words
    .flatMap((word) => word.examples)
    .filter((example) => example.arabic_text.trim().length > 0);
  if (examples.length === 0) return null;

  const shortest = examples.reduce((best, example) =>
    example.arabic_text.length < best.arabic_text.length ? example : best,
  );
  return { surah: shortest.surah, ayah: shortest.ayah, text: shortest.arabic_text };
}

/**
 * Which words of the ayah to light up: the ones the learner has just met.
 *
 * Two ways of knowing, both of them things already stored rather than
 * guesses. A word whose own example is this very ayah says exactly which
 * position it stands at. Beyond that, a token is lit when it reads as the
 * same word as one being taught — the shared rule, which forgives a different
 * case ending and nothing else. A word standing here in a form we cannot
 * recognise is left dark: an ayah card that lights the wrong word would teach
 * a learner something untrue.
 */
export function litTokens(
  ayah: GiftAyah,
  words: readonly LearnerWord[],
): { tokens: string[]; lit: Set<number> } {
  const tokens = ayahTokens(ayah.text);
  const lit = new Set<number>();

  for (const word of words) {
    for (const example of word.examples) {
      if (example.surah !== ayah.surah || example.ayah !== ayah.ayah) continue;
      if (example.word_position === null) continue;
      const index = example.word_position - 1;
      if (index >= 0 && index < tokens.length) lit.add(index);
    }

    tokens.forEach((token, index) => {
      if (readsAsSameWord(word.arabic, token)) lit.add(index);
    });
  }

  return { tokens, lit };
}

/** A gift's own name, by kind. */
export function giftName(kind: GiftKind, language: Language): string {
  const names: Record<GiftKind, { en: string; bn: string }> = {
    'ayah-card': { en: 'Ayah card', bn: 'আয়াত কার্ড' },
    souvenir: { en: 'Souvenir', bn: 'স্মারক' },
    wallpaper: { en: 'Wallpaper', bn: 'ওয়ালপেপার' },
    feather: { en: 'Hudhud feather', bn: 'হুদহুদের পালক' },
    certificate: { en: 'Certificate', bn: 'সনদ' },
    name: { en: 'Your name in calligraphy', bn: 'ক্যালিগ্রাফিতে আপনার নাম' },
    'to-give': { en: 'A gift to give', bn: 'দেওয়ার মতো উপহার' },
  };
  return language === 'bn' ? names[kind].bn : names[kind].en;
}

/** Newest first, which is how a vault is read. */
export function newestFirst<T extends Gift>(gifts: readonly T[]): T[] {
  return [...gifts].sort((a, b) => b.earnedAt.localeCompare(a.earnedAt));
}

/** The stamps in the passport: one per place, given or still to come. */
export function passport<T extends { key: string }>(
  regions: readonly T[],
  gifts: readonly Gift[],
): Array<{ region: T; gift: Gift | null }> {
  const stamps = new Map(
    gifts.filter((gift) => gift.kind === 'souvenir').map((gift) => [gift.region, gift]),
  );
  return regions.map((region) => ({ region, gift: stamps.get(region.key) ?? null }));
}
