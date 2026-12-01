/**
 * Deciding when two corpus entries are the same word.
 *
 * The corpus lists هُمْ, هُمُ and هُم as three entries. They are one pronoun
 * written three ways, so letting all three into Level 1 gives a learner three
 * cards reading "they" and a quiz with no single right answer.
 *
 * The tempting rule — compare the forms with all diacritics removed — is wrong,
 * and dangerously so: مِن ("from") and مَن ("who") share the skeleton من, and
 * أَن ("that") and أَنّ ("that", with shadda) are separate words too.
 * Collapsing those would put one word's sourced meaning on another, which is
 * exactly what CLAUDE.md rule 1 forbids.
 *
 * So the corpus decides, not us:
 *
 *   - Where the corpus gives a LEMMA, the lemma is the identity. Two entries
 *     with the same lemma are one dictionary word listed under two parts of
 *     speech (مَا as a relative pronoun and as a negative). Two entries with
 *     different lemmas are different words however alike they look — this is
 *     what keeps مِن and مَن apart.
 *   - Where the corpus gives NO lemma, which is the case for the pronouns and
 *     some particles, there is nothing to go on but the writing. Two such
 *     entries are treated as one word when they share a part of speech and the
 *     same letters once the vowel marks are set aside.
 *
 * The second branch is used only for standalone words, never for the attached
 * prefixes and suffixes: تَ ("you") and تُ ("I") are both unlemmatised PRON
 * segments spelled ت, and merging them would lose one of them. Those have no
 * sourced meaning yet in any case, so every form goes to the experts intact.
 *
 * Nothing here changes stored text. Keys are built from a copy and used only
 * for comparison, so the Arabic keeps its full harakat (CLAUDE.md rule 3).
 */

/**
 * The Arabic characters that are marks rather than letters: harakat, shadda,
 * sukun and tanween, the superscript alef, the Quranic annotation marks, and
 * tatweel. Written as code point ranges rather than a character class so the
 * ranges stay readable — a class of combining marks is unreadable in a text
 * editor and easy to get wrong.
 */
function isMark(codePoint: number): boolean {
  return (
    codePoint === 0x0640 || // tatweel, a typographic stretch
    (codePoint >= 0x064b && codePoint <= 0x065f) || // harakat, shadda, sukun, tanween
    codePoint === 0x0670 || // superscript alef
    (codePoint >= 0x06d6 && codePoint <= 0x06ed) // Quranic annotation marks
  );
}

/** The letters alone, for comparison only — never stored. */
export function skeleton(arabic: string): string {
  let out = '';
  for (const character of arabic) {
    if (!isMark(character.codePointAt(0) ?? 0)) out += character;
  }
  return out;
}

/** What the corpus needs to say about an entry for it to have an identity. */
export interface FormIdentity {
  /** 'lemma' when the corpus gave a lemma for this entry, 'form' when it did not. */
  kind: 'lemma' | 'form';
  /** The Buckwalter lemma or form the entry was counted under. */
  buckwalter: string;
  /** The corpus part-of-speech tag. */
  tag: string;
  /** The Arabic as it will be stored, with its harakat. */
  arabic: string;
}

/**
 * A key that is equal for two entries exactly when they are the same word.
 *
 * `allowUnlemmatisedMerge` turns on the second branch above. It is passed for
 * standalone words and withheld for attached prefixes and suffixes.
 */
export function wordIdentity(entry: FormIdentity, allowUnlemmatisedMerge: boolean): string {
  if (entry.kind === 'lemma') return `lemma:${entry.buckwalter}`;
  if (allowUnlemmatisedMerge) return `written:${entry.tag}:${skeleton(entry.arabic)}`;
  // No lemma and no merging: the entry is only ever itself.
  return `form:${entry.tag}:${entry.buckwalter}`;
}
