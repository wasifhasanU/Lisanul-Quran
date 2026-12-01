import fs from 'node:fs';
import path from 'node:path';
import { RAW_DIR } from '../config.ts';
import { SOURCES } from '../sources.ts';

/**
 * Quranic Arabic Corpus morphology, version 0.4.
 *
 * Tab-separated, with a long '#'-prefixed header. One row per morphological
 * SEGMENT, not per word — so a single written word like وَبِٱللَّهِ is several
 * rows: the prefix و, the prefix ب, and the stem. That distinction is the whole
 * reason prefixes can be counted as vocabulary in their own right.
 *
 *   LOCATION          FORM     TAG    FEATURES
 *   (1:1:1:1)         bi       P      PREFIX|bi+
 *   (1:1:1:2)         somi     N      STEM|POS:N|LEM:{som|ROOT:smw|M|GEN
 */

export interface Segment {
  surah: number;
  ayah: number;
  /** Word index within the ayah, 1-based. */
  word: number;
  /** Segment index within the word, 1-based. */
  segment: number;
  /** Buckwalter form of this segment. */
  form: string;
  tag: string;
  /** Buckwalter lemma, when the segment has one (stems do; prefixes do not). */
  lemma: string | null;
  /** Buckwalter root, when present. */
  root: string | null;
}

const LOCATION = /^\((\d+):(\d+):(\d+):(\d+)\)$/;

export function loadCorpus(): Segment[] {
  const file = path.join(RAW_DIR, SOURCES.corpus.file);
  const raw = fs.readFileSync(file, 'utf8');

  const segments: Segment[] = [];
  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const cols = trimmed.split('\t');
    if (cols.length < 4) continue;

    const location = LOCATION.exec(cols[0]!.trim());
    if (!location) continue; // the column header row

    const features = cols[3]!;
    segments.push({
      surah: Number(location[1]),
      ayah: Number(location[2]),
      word: Number(location[3]),
      segment: Number(location[4]),
      form: cols[1]!.trim(),
      tag: cols[2]!.trim(),
      lemma: feature(features, 'LEM'),
      root: feature(features, 'ROOT'),
    });
  }

  if (segments.length === 0) {
    throw new Error(
      `No morphology rows parsed from ${file}. ` +
        'Check it is the unmodified corpus morphology file.',
    );
  }

  return segments;
}

function feature(features: string, name: string): string | null {
  for (const part of features.split('|')) {
    if (part.startsWith(`${name}:`)) return part.slice(name.length + 1);
  }
  return null;
}

/**
 * Part-of-speech tag -> our word_type.
 *
 * Arabic grammar has three classes: ism (noun), fi'l (verb), harf (particle).
 * Adjectives are a kind of ism, so ADJ maps to noun. Pronouns get their own
 * bucket because learners meet them as a distinct group.
 */
const PRONOUNS = new Set(['PRON', 'DEM', 'REL']);
const NOUNS = new Set(['N', 'PN', 'ADJ', 'IMPN']);
const VERBS = new Set(['V']);

export type WordTypeName = 'noun' | 'verb' | 'particle' | 'pronoun' | 'other';

export function wordTypeFor(tag: string): WordTypeName {
  if (PRONOUNS.has(tag)) return 'pronoun';
  if (NOUNS.has(tag)) return 'noun';
  if (VERBS.has(tag)) return 'verb';
  // Everything else in the corpus tagset is a harf: prepositions, conjunctions,
  // negations, particles of every kind. That includes the attached prefixes.
  return 'particle';
}

/**
 * How many morphological segments make up each written word, keyed
 * `surah:ayah:word`.
 *
 * This is what tells us whether a segment IS the whole word or only part of
 * one — the difference between وَ standing alone and وَ as the prefix of
 * وَٱلْجِبَالَ.
 */
export function segmentsPerWord(segments: readonly Segment[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const seg of segments) {
    const key = `${seg.surah}:${seg.ayah}:${seg.word}`;
    counts.set(key, Math.max(counts.get(key) ?? 0, seg.segment));
  }
  return counts;
}
