import type { WordType } from '@lisanul/shared';
import type { Language } from './data/types.ts';

/**
 * Words the app says to the learner, and how numbers are written.
 *
 * Two things live here rather than inline in the screens:
 *
 * 1. Copy that has to read the same in both languages — onboarding and the
 *    empty states. These are the moments where someone decides whether the app
 *    is for them, so the tone matters and the two languages have to be edited
 *    together rather than drifting apart in two ternaries on different screens.
 * 2. `digits`, because a Bangla screen that says "5 minutes" with a Latin 5 is
 *    not really in Bangla.
 *
 * The rest of the interface still writes its labels inline where they sit;
 * nothing here is a general translation layer, and none of it ever touches
 * Quranic content, which comes only from the sources and the experts.
 */

const BANGLA_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'] as const;

/**
 * A number as the chosen language writes it.
 *
 * Only the digits change: separators, percent signs and anything else in the
 * string are left alone, so `digits('12,345', 'bn')` keeps its comma.
 */
export function digits(value: number | string, language: Language): string {
  const text = typeof value === 'number' ? value.toLocaleString('en-US') : value;
  if (language !== 'bn') return text;
  return text.replace(/[0-9]/g, (digit) => BANGLA_DIGITS[Number(digit)]!);
}

/** The app's name in each language. Shown together on the language screen. */
export const APP_NAME: Record<Language, string> = {
  bn: 'লিসানুল কুরআন',
  en: 'Lisanul Quran',
};

/**
 * What each kind of word is called.
 *
 * Grammatical terms, not content: these are the names Bangla grammar gives the
 * parts of speech, the same words a Bangladeshi learner met at school. The
 * classification itself comes from the corpus, never from us.
 */
const WORD_TYPE_NAMES: Record<Language, Record<WordType, string>> = {
  bn: {
    noun: 'বিশেষ্য',
    verb: 'ক্রিয়া',
    particle: 'অব্যয়',
    pronoun: 'সর্বনাম',
    other: 'অন্যান্য',
  },
  en: {
    noun: 'noun',
    verb: 'verb',
    particle: 'particle',
    pronoun: 'pronoun',
    other: 'other',
  },
};

/** The word's kind, in the learner's language. */
export function wordTypeLabel(type: WordType, language: Language): string {
  return WORD_TYPE_NAMES[language][type] ?? WORD_TYPE_NAMES.en[type] ?? type;
}

/** The three daily goals, described rather than just numbered. */
export interface GoalCopy {
  minutes: string;
  description: string;
}

interface Copy {
  /** Language screen. */
  languagePrompt: string;
  languageHint: string;
  next: string;
  /** Daily goal screen. */
  goalTitle: string;
  goalSubtitle: string;
  goals: Record<5 | 10 | 15, GoalCopy>;
  begin: string;
  back: string;
  /** Lesson intro cards. */
  newWord: string;
  /** "Word 2 of 5". */
  wordOf: (position: string, total: string) => string;
  gotIt: string;
  previousWord: string;
  /** Introduces the form standing in the example when it is not the card's. */
  hereForm: string;
  /** Empty states. */
  noWordsTitle: string;
  noWordsBody: string;
  emptyBankTitle: string;
  emptyBankBody: string;
}

const BN: Copy = {
  languagePrompt: 'আপনার ভাষা বেছে নিন',
  languageHint: 'পরে সেটিংস থেকে বদলাতে পারবেন।',
  next: 'পরবর্তী',

  goalTitle: 'প্রতিদিন কুরআনের জন্য কতটুকু সময় দিতে চান?',
  goalSubtitle: 'দিনে অল্প কয়েক মিনিটও অনেক। পরে যেকোনো সময় বদলাতে পারবেন।',
  goals: {
    5: { minutes: '৫ মিনিট', description: 'সহজ শুরু' },
    10: { minutes: '১০ মিনিট', description: 'নিয়মিত অভ্যাস' },
    15: { minutes: '১৫ মিনিট', description: 'গভীর মনোযোগ' },
  },
  begin: 'শুরু করি',
  back: 'ফিরে যান',

  newWord: 'নতুন শব্দ',
  wordOf: (position, total) => `শব্দ ${position} / ${total}`,
  gotIt: 'বুঝেছি',
  previousWord: 'আগের শব্দে ফিরে যান',
  hereForm: 'এখানে:',

  noWordsTitle: 'এখনই শেখার মতো কোনো শব্দ নেই।',
  noWordsBody: 'বিশেষজ্ঞরা শব্দ প্রকাশ করলেই সেগুলো এখানে দেখতে পাবেন।',
  emptyBankTitle: 'আপনার শব্দভাণ্ডার এখন খালি।',
  emptyBankBody: 'প্রথম পাঠটি শেষ করুন — যে শব্দগুলো শিখবেন, সবই এখানে জমা থাকবে।',
};

const EN: Copy = {
  languagePrompt: 'Choose your language',
  languageHint: 'You can change this later in Settings.',
  next: 'Next',

  goalTitle: 'How much time would you like to give the Quran each day?',
  goalSubtitle: 'Even a few minutes a day adds up. You can change this anytime.',
  goals: {
    5: { minutes: '5 minutes', description: 'A gentle start' },
    10: { minutes: '10 minutes', description: 'Steady and consistent' },
    15: { minutes: '15 minutes', description: 'Deeply focused' },
  },
  begin: "Let's begin",
  back: 'Back',

  newWord: 'New word',
  wordOf: (position, total) => `Word ${position} of ${total}`,
  gotIt: 'Got it',
  previousWord: 'Back to the previous word',
  hereForm: 'Here:',

  noWordsTitle: 'No words to learn just yet.',
  noWordsBody: 'As soon as the experts publish words, they will appear here.',
  emptyBankTitle: 'Your word bank is empty for now.',
  emptyBankBody: 'Finish your first lesson and every word you meet is kept here.',
};

export function copy(language: Language): Copy {
  return language === 'bn' ? BN : EN;
}
