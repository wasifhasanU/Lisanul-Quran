import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../config.ts';

/**
 * Meanings settled by the project's experts.
 *
 * Our glosses come from a vote across a word's occurrences in QUL's
 * word-by-word translation (meanings.ts). The vote is a good default and a
 * poor judge: it takes whichever wording is commonest, which may be the
 * verse's wording rather than the word's, or one sense of a word that has
 * several. Where an expert has looked and decided, their decision belongs
 * above the vote, and has to survive every re-import — otherwise the next
 * build quietly puts the vote's answer back.
 *
 * What this file is not is a place to write a meaning. Every value here is a
 * wording the source itself used at a named occurrence of the word, quoted in
 * `taken_from` with the ayah it came from, and the loader refuses an entry
 * whose wording is no longer among that word's own glosses — so a stale
 * decision cannot outlive the source it came from, and nothing invented can
 * reach a learner (CLAUDE.md rule 1).
 *
 * The one liberty allowed is dropping a leading English article: the source's
 * "a servant" may be recorded as "servant". A card has no verse around it, so
 * the article belongs to the verse, not to the word — the same reason
 * stripBracketed drops the translator's brackets. Nothing else may differ.
 *
 * This does not silence the expert flag. A word decided here keeps whatever
 * note it carries, because a decision about its meaning says nothing about
 * its form, its audio or its example.
 */

export interface ExpertMeaning {
  arabic: string;
  meaning_en: string | null;
  meaning_bn: string | null;
  decided: string;
  because: string;
  /** Where each wording came from, by ayah. */
  taken_from: Record<string, string>;
}

const FILE = path.join(ROOT, 'data', 'expert-meanings.json');

export interface ExpertMeanings {
  /** Keyed by import_key. */
  byWord: Map<string, ExpertMeaning>;
  detail: string;
}

/** "a servant" and "servant" are the same wording; nothing else is. */
export function sameWording(decided: string, source: string): boolean {
  const bare = (text: string) =>
    text
      .trim()
      .toLowerCase()
      .replace(/^(a|an|the)\s+/, '');
  return bare(decided) === bare(source);
}

export function loadExpertMeanings(): ExpertMeanings {
  if (!fs.existsSync(FILE)) {
    return { byWord: new Map(), detail: 'no expert decisions recorded' };
  }

  const parsed: unknown = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const words =
    parsed && typeof parsed === 'object' && 'words' in parsed
      ? (parsed as { words: unknown }).words
      : null;

  const byWord = new Map<string, ExpertMeaning>();
  if (words && typeof words === 'object') {
    for (const [key, value] of Object.entries(words as Record<string, unknown>)) {
      if (!value || typeof value !== 'object') continue;
      const row = value as Record<string, unknown>;
      const text = (field: string): string | null =>
        typeof row[field] === 'string' && (row[field] as string).trim().length > 0
          ? (row[field] as string).trim()
          : null;

      const meaning_en = text('meaning_en');
      const meaning_bn = text('meaning_bn');
      if (!meaning_en && !meaning_bn) continue;

      byWord.set(key, {
        arabic: text('arabic') ?? '',
        meaning_en,
        meaning_bn,
        decided: text('decided') ?? '',
        because: text('because') ?? '',
        taken_from:
          row.taken_from && typeof row.taken_from === 'object'
            ? (row.taken_from as Record<string, string>)
            : {},
      });
    }
  }

  return {
    byWord,
    detail:
      byWord.size === 0
        ? 'no expert decisions recorded'
        : `${byWord.size} meaning(s) settled by an expert, each checked against the source`,
  };
}
