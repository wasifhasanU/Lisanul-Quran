import type { LearnerWord } from './types.ts';

/**
 * Development fixtures.
 *
 * These are NOT Quranic content and must never be mistaken for it. The real
 * seed words are imported by scripts/seed-import from cited sources; until that
 * runs, these let the lesson flow be built and demonstrated.
 *
 * Deliberately obvious: every entry uses the same marker word تَجْرِبَة
 * ("an experiment") with a number, and meanings that say so. Nothing here
 * resembles real vocabulary, so no one can mistake a fixture for a lesson
 * (CLAUDE.md rule 1). Whenever they are in use the app shows a banner saying so.
 */

const MARKER = 'تَجْرِبَة';

/** Which places the fixture words are spread over. */
const FIXTURE_REGIONS = ['hira', 'thawr', 'nile'] as const;

/** Enabled only by an explicit env flag, never silently. */
export function fixturesEnabled(env: Record<string, unknown>): boolean {
  return env.VITE_USE_FIXTURES === 'true' || env.VITE_USE_FIXTURES === true;
}

function fixtureWord(index: number): LearnerWord {
  const id = `fixture-${String(index).padStart(3, '0')}`;
  const types = ['noun', 'verb', 'particle', 'pronoun'] as const;
  return {
    id,
    unit_id: `fixture-unit-${Math.floor((index - 1) / 10) + 1}`,
    sort_order: index,
    arabic: `${MARKER} ${toArabicDigits(index)}`,
    root: 'ج ر ب',
    word_type: types[index % types.length]!,
    meaning_bn: `নমুনা শব্দ ${index} (বাস্তব বিষয়বস্তু নয়)`,
    meaning_en: `demo word ${index} (not real content)`,
    translit_bn: null,
    translit_en: `tajriba ${index}`,
    audio_normal_path: null,
    audio_slow_path: null,
    // No recitation: a fixture is not a word of the Quran, so there is nothing
    // to play and the card shows no play button.
    audio_surah: null,
    audio_ayah: null,
    audio_word_position: null,
    audio_form: null,
    audio_match: null,
    quran_count: 100 - index,
    subject: 'everyday',
    subject_source: 'suggested',
    subject_confirmed: false,
    // Spread over the first places of the journey so the path has more than
    // one stretch to draw. The places are real; these words are not.
    region: FIXTURE_REGIONS[Math.floor((index - 1) / 20) % FIXTURE_REGIONS.length]!,
    expert_note: null,
    status: 'published',
    expert_reviewed: false,
    created_by: null,
    reviewed_by: null,
    published_at: '2026-01-01T00:00:00.000Z',
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    sources: { fixture: 'Development fixture — not Quranic content' },
    examples: [
      {
        id: `${id}-example`,
        word_id: id,
        surah: 1,
        ayah: 1,
        word_position: 2,
        arabic_text: `${MARKER} ${toArabicDigits(index)} ${MARKER}`,
        translation_bn: 'নমুনা — বাস্তব অনুবাদ নয়',
        translation_en: 'demo — not a real translation',
        translation_source: 'Development fixture',
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:00.000Z',
      },
    ],
  };
}

function toArabicDigits(value: number): string {
  return String(value).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]!);
}

export const FIXTURE_WORDS: LearnerWord[] = Array.from({ length: 20 }, (_, i) =>
  fixtureWord(i + 1),
);
