import type { Segment } from './parse/corpus.ts';
import { wordTypeFor, type WordTypeName } from './parse/corpus.ts';

/**
 * Counts vocabulary across the whole Quran.
 *
 * Counted by LEMMA where the segment has one. Segments without a lemma — the
 * attached prefixes like و (and) and ب (with/by) — are counted by their form
 * and part of speech instead, so they appear as vocabulary in their own right
 * rather than vanishing into the words they attach to.
 */

export interface Entry {
  /** Stable identity: `lemma:<LEM>:<POS>` or `form:<FORM>:<POS>`. */
  key: string;
  kind: 'lemma' | 'form';
  /** Buckwalter lemma or form. */
  buckwalter: string;
  tag: string;
  wordType: WordTypeName;
  /** Buckwalter root, from the most common rooted occurrence. */
  root: string | null;
  count: number;
  occurrences: Array<{ surah: number; ayah: number; word: number }>;
}

export function countVocabulary(segments: Segment[]): Entry[] {
  const entries = new Map<string, Entry>();
  const rootVotes = new Map<string, Map<string, number>>();

  for (const seg of segments) {
    const kind: Entry['kind'] = seg.lemma ? 'lemma' : 'form';
    const buckwalter = seg.lemma ?? seg.form;
    if (!buckwalter) continue;

    const key = `${kind}:${buckwalter}:${seg.tag}`;

    let entry = entries.get(key);
    if (!entry) {
      entry = {
        key,
        kind,
        buckwalter,
        tag: seg.tag,
        wordType: wordTypeFor(seg.tag),
        root: null,
        count: 0,
        occurrences: [],
      };
      entries.set(key, entry);
    }

    entry.count += 1;
    entry.occurrences.push({ surah: seg.surah, ayah: seg.ayah, word: seg.word });

    if (seg.root) {
      const votes = rootVotes.get(key) ?? new Map<string, number>();
      votes.set(seg.root, (votes.get(seg.root) ?? 0) + 1);
      rootVotes.set(key, votes);
    }
  }

  // A lemma's root is whichever the corpus gives most often for it. We pick,
  // we never invent: if the corpus never gives a root, it stays null.
  for (const [key, votes] of rootVotes) {
    const best = [...votes.entries()].sort((a, b) => b[1] - a[1])[0];
    if (best) entries.get(key)!.root = best[0];
  }

  return [...entries.values()].sort(
    (a, b) => b.count - a.count || a.buckwalter.localeCompare(b.buckwalter),
  );
}

export function topEntries(segments: Segment[], limit: number): Entry[] {
  return countVocabulary(segments).slice(0, limit);
}
