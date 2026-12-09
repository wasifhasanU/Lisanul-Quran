import fs from 'node:fs';
import path from 'node:path';
import { OUT_DIR } from './config.ts';
import { countVocabulary, type Entry } from './frequency.ts';
import { consensusMeaning, stripBracketed, type Candidate } from './meanings.ts';
import { loadCorpus } from './parse/corpus.ts';
import { loadQulWordTranslations } from './parse/qul.ts';
import { loadTanzil } from './parse/tanzil.ts';
import type { SeedWord } from './build.ts';

/**
 * Finding the glosses that describe an ayah rather than a word.
 *
 * Our meanings come from a word-by-word translation, which exists to be read
 * alongside one ayah. Its job there is to say what the word is doing in that
 * verse, so it writes "has forgiven", "are recited", "He turned", "a Quran" —
 * each of them right where it stands and wrong on a vocabulary card, which
 * has no verse around it. The vote across occurrences (meanings.ts) removes a
 * lot of this, but only when the occurrences disagree; where every occurrence
 * is in the same tense, the vote agrees on the inflected form.
 *
 * So this is a reading pass, not a writing one. It flags a gloss that looks
 * inflected or contextual, and names the plainer gloss **the source itself
 * already gave** at some other occurrence of the same word — never a word of
 * our own (CLAUDE.md rule 1). Where the source offers nothing plainer, the
 * suggestion is empty and an expert fills it. An empty cell is correct; a
 * plausible invented one is a serious defect.
 *
 * Nothing here changes a meaning. It writes a CSV for an expert to work from.
 */

/** Why a gloss was flagged. Each is a shape of contextual writing. */
const TELLS: ReadonlyArray<{ name: string; test: RegExp; why: string }> = [
  {
    name: 'person',
    test: /^(he|she|it|they|we|you|i)\b/i,
    why: 'opens with the subject the verse had, not the word',
  },
  {
    name: 'tense',
    test: /^(has|have|had|is|are|was|were|will|shall|am|been|being|do|does|did|would|could|should|may|might|can)\b/i,
    why: 'opens with a tense or voice the verse had',
  },
  {
    name: 'article',
    test: /^(a|an|the)\b/i,
    why: 'carries the verse’s article; a card wants the word itself',
  },
  {
    name: 'possessive',
    test: /\b(his|her|its|their|your|our|my|him|them|us|me|thee|thy)\b/i,
    why: 'names a person from the verse',
  },
  {
    name: 'conjunction',
    test: /^(and|but|or|so|then|indeed|surely|verily|not|no|nor)\b/i,
    why: 'opens with the verse’s connective',
  },
  {
    name: 'clause',
    test: /^\S+\s+\S+\s+\S+\s+\S+/,
    why: 'four words or more: a phrase, not a gloss',
  },
];

/**
 * Words that carry no sense of their own, so two glosses sharing only these
 * share nothing.
 */
const EMPTY_WORDS = new Set([
  'a',
  'an',
  'the',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'being',
  'has',
  'have',
  'had',
  'will',
  'shall',
  'would',
  'could',
  'should',
  'may',
  'might',
  'can',
  'do',
  'does',
  'did',
  'and',
  'or',
  'but',
  'so',
  'then',
  'of',
  'to',
  'for',
  'in',
  'on',
  'at',
  'by',
  'with',
  'from',
  'that',
  'which',
  'who',
  'whom',
  'whose',
  'not',
  'no',
  'it',
  'its',
  'he',
  'she',
  'they',
  'we',
  'you',
  'i',
  'his',
  'her',
  'their',
  'your',
  'our',
  'my',
  'him',
  'them',
  'us',
  'me',
  'lest',
]);

/** The sense-bearing words of a gloss, lowercased. */
function stems(gloss: string): string[] {
  return gloss
    .toLowerCase()
    .replace(/[^a-z\s'’-]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 0 && !EMPTY_WORDS.has(word));
}

/**
 * Whether two glosses are about the same thing.
 *
 * Crude on purpose: a shared opening of four letters counts, so "recited" and
 * "reciting" agree and "lawful" and "descends" do not. This decides whether a
 * word is worth an expert's eye, not what it means.
 */
export function sameSense(one: string, other: string): boolean {
  const a = stems(one);
  const b = stems(other);
  if (a.length === 0 || b.length === 0) return true;
  return a.some((left) =>
    b.some(
      (right) =>
        left === right ||
        (left.length >= 4 && right.startsWith(left.slice(0, 4))) ||
        (right.length >= 4 && left.startsWith(right.slice(0, 4))),
    ),
  );
}

/** Every tell a gloss trips, in order. */
export function tellsOf(gloss: string): string[] {
  const text = gloss.trim();
  if (text.length === 0) return [];
  return TELLS.filter((tell) => tell.test.test(text)).map((tell) => tell.name);
}

export function looksContextual(gloss: string | null | undefined): boolean {
  return typeof gloss === 'string' && tellsOf(gloss).length > 0;
}

export function whyFlagged(gloss: string): string {
  const names = new Set(tellsOf(gloss));
  return TELLS.filter((tell) => names.has(tell.name))
    .map((tell) => tell.why)
    .join('; ');
}

/**
 * The plainest gloss the source already gave for this word.
 *
 * Only candidates the source produced are considered, and only ones that trip
 * no tell. Among those, the one most occurrences agreed on wins, then the
 * shorter, then alphabetically so a rerun gives the same answer.
 *
 * Where the card's own ayah turned out to be about a different sense, that
 * ayah decides: only candidates agreeing with it are considered, however few
 * occurrences said so. Suggesting the popular sense there would be suggesting
 * the very gloss that is wrong on this card.
 *
 * When nothing is left there is no suggestion, and that is the honest answer:
 * an expert decides. An empty cell is correct; a plausible invented one is a
 * serious defect (CLAUDE.md rule 1).
 */
export function plainest(
  candidates: readonly Candidate[],
  mustMatch: string | null = null,
): Candidate | null {
  let clean = candidates.filter((candidate) => tellsOf(candidate.meaning).length === 0);
  if (mustMatch) clean = clean.filter((candidate) => sameSense(candidate.meaning, mustMatch));
  if (clean.length === 0) return null;
  return [...clean].sort(
    (a, b) =>
      b.votes - a.votes ||
      a.meaning.length - b.meaning.length ||
      a.meaning.localeCompare(b.meaning),
  )[0]!;
}

export interface GlossReview {
  word: SeedWord;
  tells: string[];
  /** What the source says about the very ayah the card shows. */
  example_gloss: string | null;
  why: string;
  suggestion_en: Candidate | null;
  candidates_en: Candidate[];
  candidates_bn: Candidate[];
  considered_en: number;
}

/**
 * Reads the sources again and reviews every published word's English gloss.
 *
 * The Bangla candidates come along untouched: Bangla is not flagged here —
 * the tells are written for English and would misjudge it — but an expert
 * settling the English gloss needs to see what the Bangla source offered for
 * the same word, so both columns are filled from the same occurrences.
 */
export function reviewGlosses(words: readonly SeedWord[]): GlossReview[] {
  const ayahs = loadTanzil();
  const segments = loadCorpus();
  const en = loadQulWordTranslations('qulWbwEn');
  const bn = loadQulWordTranslations('qulWbwBn');

  const entries = new Map<string, Entry>();
  for (const entry of countVocabulary(segments)) entries.set(entry.key, entry);

  const reviews: GlossReview[] = [];

  for (const word of words) {
    const gloss = word.meaning_en;
    if (!gloss) continue;

    // What the source says at the card's own example. A lemma can carry more
    // than one sense — the corpus gives حَلَّ one lemma for "be lawful", for
    // "descend" and for "untie" — and the vote takes whichever sense is
    // commonest, which may not be the sense of the ayah printed underneath.
    // A card whose verse and whose meaning are about different things is the
    // worst kind to learn from, so it is flagged even when the wording itself
    // reads plainly.
    const example = word.example
      ? en.translations.get(
          `${word.example.surah}:${word.example.ayah}:${word.example.word_position}`,
        )
      : undefined;
    const exampleGloss = example ? stripBracketed(example) : null;
    const strayed = Boolean(exampleGloss) && !sameSense(gloss, exampleGloss!);

    const tells = tellsOf(gloss);
    if (strayed) tells.push('sense');
    if (tells.length === 0) continue;

    // `seed-v1:lemma:Eabod:N` -> `lemma:Eabod:N`
    const entry = entries.get(word.import_key.split(':').slice(1).join(':'));
    const english = entry
      ? consensusMeaning(entry.occurrences, en.translations, ayahs, word.arabic)
      : null;
    const bangla = entry
      ? consensusMeaning(entry.occurrences, bn.translations, ayahs, word.arabic)
      : null;

    reviews.push({
      word,
      tells,
      example_gloss: exampleGloss,
      why: [
        whyFlagged(gloss),
        strayed
          ? `the ayah on the card, ${word.example!.surah}:${word.example!.ayah}, is glossed ` +
            `“${exampleGloss}” by the same source: the card’s verse and its meaning are ` +
            'different senses of one word'
          : '',
      ]
        .filter(Boolean)
        .join('; '),
      suggestion_en: plainest(english?.candidates ?? [], strayed ? exampleGloss : null),
      candidates_en: english?.candidates ?? [],
      candidates_bn: bangla?.candidates ?? [],
      considered_en: english?.considered ?? 0,
    });
  }

  return reviews;
}

const cell = (value: string | number | null | undefined): string => {
  const text = String(value ?? '');
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

const list = (candidates: readonly Candidate[], most = 6): string =>
  candidates
    .slice(0, most)
    .map((candidate) => `${candidate.meaning} (${candidate.votes})`)
    .join(' | ');

/**
 * The review, as a file an expert can open.
 *
 * A BOM, because this is opened in Excel on Windows as often as anywhere, and
 * without one the Arabic and the Bangla come out as mojibake.
 */
export function writeGlossReview(reviews: readonly GlossReview[], now = new Date()): string {
  const header = [
    'arabic',
    'root',
    'word_type',
    'region',
    'sort_order',
    'current_meaning_en',
    'current_meaning_bn',
    'the_source_gloss_for_the_card’s_own_ayah',
    'flagged_for',
    'why',
    'suggested_meaning_en',
    'suggestion_votes',
    'occurrences_considered',
    'other_english_glosses_from_the_source',
    'bangla_glosses_from_the_source',
    'source_of_the_suggestion',
    'expert_note',
    'import_key',
  ];

  const rows = reviews.map((review) => {
    const { word, suggestion_en } = review;
    return [
      word.arabic,
      word.root ?? '',
      word.word_type,
      word.unit_name_en,
      word.sort_order,
      word.meaning_en ?? '',
      word.meaning_bn ?? '',
      review.example_gloss ?? '',
      review.tells.join(' + '),
      review.why,
      suggestion_en?.meaning ?? '',
      suggestion_en?.votes ?? '',
      review.considered_en,
      list(review.candidates_en.filter((c) => c.meaning !== suggestion_en?.meaning)),
      list(review.candidates_bn),
      suggestion_en
        ? 'QUL — English word-by-word translation (resource 92), this word’s own wording at ' +
          'another occurrence of the same written form' +
          (review.tells.includes('sense')
            ? ', chosen among those that agree with the ayah this card shows'
            : '')
        : 'none — the source offered no plainer gloss for this word; an expert fills it',
      word.expert_note ?? '',
      word.import_key,
    ].map(cell);
  });

  const file = path.join(OUT_DIR, `gloss-review-${now.toISOString().slice(0, 10)}.csv`);
  fs.mkdirSync(OUT_DIR, { recursive: true });
  // A BOM, written as an escape so it is visible in a diff.
  const bom = '\uFEFF';
  fs.writeFileSync(file, `${bom}${[header, ...rows].map((row) => row.join(',')).join('\n')}\n`);
  return file;
}
