import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../config.ts';

/**
 * Which gloss to take when the vote and the Corpus disagree.
 *
 * Our meanings come from one source, QUL's word-by-word translation, and the
 * vote takes whichever of its glosses appears most often across the
 * occurrences written as the card writes the word. Sometimes that winner is a
 * narrow one — a handful of occurrences, no two agreeing — and the Quranic
 * Arabic Corpus, which is an independent reading of the same words, names a
 * different meaning.
 *
 * Where the source itself offers a gloss that the Corpus agrees with, that
 * gloss is the better card. This file records those cases, one line per word,
 * with the Corpus gloss that settled it.
 *
 * Two things it is not. It is not a place to write a meaning: every value is
 * QUL's own wording from an occurrence of the card's form, and the import
 * refuses an entry whose meaning is no longer among that word's own-form
 * glosses, so a stale decision cannot outlive the source it came from. And it
 * is not a substitute for an expert: these words keep their flag.
 */

export interface AgreedMeaning {
  arabic: string;
  /** QUL's wording, chosen among that word's own-form glosses. */
  meaning_en: string;
  /** What the Corpus dictionary says, quoted to show why. */
  corpus_gloss: string;
  corpus_source: string;
}

const FILE = path.join(ROOT, 'data', 'corpus-agreed-meanings.json');

export interface AgreedMeanings {
  /** Keyed by import_key. */
  byWord: Map<string, AgreedMeaning>;
  detail: string;
}

export function loadAgreedMeanings(): AgreedMeanings {
  if (!fs.existsSync(FILE)) {
    return { byWord: new Map(), detail: 'no corpus-agreed meanings recorded' };
  }

  const parsed: unknown = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const words =
    parsed && typeof parsed === 'object' && 'words' in parsed
      ? (parsed as { words: unknown }).words
      : null;

  const byWord = new Map<string, AgreedMeaning>();
  if (words && typeof words === 'object') {
    for (const [key, value] of Object.entries(words as Record<string, unknown>)) {
      if (!value || typeof value !== 'object') continue;
      const row = value as Record<string, unknown>;
      if (typeof row.meaning_en !== 'string' || row.meaning_en.trim().length === 0) continue;
      byWord.set(key, {
        arabic: typeof row.arabic === 'string' ? row.arabic : '',
        meaning_en: row.meaning_en.trim(),
        corpus_gloss: typeof row.corpus_gloss === 'string' ? row.corpus_gloss : '',
        corpus_source: typeof row.corpus_source === 'string' ? row.corpus_source : '',
      });
    }
  }

  return {
    byWord,
    detail: `${byWord.size} meanings chosen with the Corpus dictionary`,
  };
}
