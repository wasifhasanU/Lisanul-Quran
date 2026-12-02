/**
 * Buckwalter transliteration -> Arabic script.
 *
 * The Quranic Arabic Corpus stores lemmas and roots in an extended Buckwalter
 * encoding. Converting it back to Arabic is a fixed character-for-character
 * mapping — a decoding step, not a translation, and certainly not a judgement
 * about what the word should look like (CLAUDE.md rule 1).
 *
 * Any character we do not have a mapping for is an ERROR, never a silent drop.
 * Dropping an unknown byte would quietly mangle Quranic text, which is the one
 * failure mode this project cannot have.
 */

/** Extended Buckwalter, as used by the Quranic Arabic Corpus. */
const MAP: Readonly<Record<string, string>> = {
  "'": 'ء', // ء hamza
  '|': 'آ', // آ alef with madda
  '>': 'أ', // أ alef with hamza above
  '&': 'ؤ', // ؤ waw with hamza
  '<': 'إ', // إ alef with hamza below
  '}': 'ئ', // ئ yeh with hamza
  A: 'ا', // ا alef
  b: 'ب', // ب
  p: 'ة', // ة teh marbuta
  t: 'ت', // ت
  v: 'ث', // ث
  j: 'ج', // ج
  H: 'ح', // ح
  x: 'خ', // خ
  d: 'د', // د
  '*': 'ذ', // ذ
  r: 'ر', // ر
  z: 'ز', // ز
  s: 'س', // س
  $: 'ش', // ش
  S: 'ص', // ص
  D: 'ض', // ض
  T: 'ط', // ط
  Z: 'ظ', // ظ
  E: 'ع', // ع
  g: 'غ', // غ
  _: 'ـ', // ـ tatweel
  f: 'ف', // ف
  q: 'ق', // ق
  k: 'ك', // ك
  l: 'ل', // ل
  m: 'م', // م
  n: 'ن', // ن
  h: 'ه', // ه
  w: 'و', // و
  Y: 'ى', // ى alef maksura
  y: 'ي', // ي

  // Harakat and other marks
  F: 'ً', // ً fathatan
  N: 'ٌ', // ٌ dammatan
  K: 'ٍ', // ٍ kasratan
  a: 'َ', // َ fatha
  u: 'ُ', // ُ damma
  i: 'ِ', // ِ kasra
  '~': 'ّ', // ّ shadda
  o: 'ْ', // ْ sukun
  '^': 'ٓ', // ٓ maddah above
  '#': 'ٔ', // ٔ hamza above
  '`': 'ٰ', // ٰ superscript alef
  '{': 'ٱ', // ٱ alef wasla

  // Quranic annotation marks used in the corpus encoding
  ':': 'ۜ', // ۜ small high seen
  '@': '۟', // ۟ small high rounded zero
  '"': 'ۢ', // ۢ small high meem isolated form
  '[': 'ۣ', // ۣ small low seen
  ';': 'ۦ', // ۦ small waw / yeh
  ',': 'ۥ', // ۥ small waw
  '.': 'ۨ', // ۨ small high noon
  '!': '۠', // ۠ small high upright rectangular zero
  '-': '۪', // ۪ empty centre low stop
  '+': 'ۧ', // ۧ small high yeh
  '%': '۞', // ۞ start of rub el hizb
};

export class BuckwalterError extends Error {
  readonly input: string;
  readonly char: string;
  readonly index: number;

  constructor(input: string, char: string, index: number) {
    super(
      `Unmapped Buckwalter character ${JSON.stringify(char)} at index ${index} of ${JSON.stringify(input)}. ` +
        'Refusing to guess — add it to the mapping table instead.',
    );
    this.name = 'BuckwalterError';
    this.input = input;
    this.char = char;
    this.index = index;
  }
}

/**
 * A corpus lemma without the number that tells two homographs apart.
 *
 * The corpus writes `EaAd2` for the tribe عَاد (root Ewd) and `EaAd` for the
 * participle عَاد (root Edw): the same letters, two different words, so the
 * annotation numbers the second one. The digit is an index into the corpus's
 * own lemma list, not a letter, and it is dropped before decoding — but never
 * from the lemma itself, which stays the word's identity so the two never
 * merge into one card.
 *
 * Only a trailing run of digits goes. A digit anywhere else is not a homograph
 * index and still reaches the decoder, which refuses it.
 */
export function withoutHomographIndex(lemma: string): string {
  return lemma.replace(/[0-9]+$/, '');
}

/** Decodes Buckwalter to Arabic script. Throws on anything unmapped. */
export function buckwalterToArabic(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const char = input[i]!;
    const mapped = MAP[char];
    if (mapped === undefined) throw new BuckwalterError(input, char, i);
    out += mapped;
  }
  return out;
}

/** Unicode combining marks — the harakat we must never lose. */
const COMBINING = /\p{Mn}/u;

/** True if the Arabic string carries at least one diacritic. */
export function hasHarakat(arabic: string): boolean {
  return COMBINING.test(arabic);
}

/**
 * Letters that can carry a vowel mark, used to judge whether a lemma is fully
 * vowelled. Deliberately approximate: it flags words for an expert to check,
 * it never edits them.
 */
export function looksFullyVowelled(arabic: string): boolean {
  const letters = [...arabic].filter((c) => /[ء-يٱ]/u.test(c));
  const marks = [...arabic].filter((c) => COMBINING.test(c));
  // A fully vowelled word carries roughly one mark per consonant, minus the
  // final letter and any long vowels. Half is a generous floor.
  return letters.length > 0 && marks.length >= Math.ceil((letters.length - 1) / 2);
}
