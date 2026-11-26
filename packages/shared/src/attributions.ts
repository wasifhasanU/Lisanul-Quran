/**
 * Required attributions for every data source we use.
 *
 * These are licence obligations, not decoration: Tanzil and the Quranic Arabic
 * Corpus both require that the source is named and linked wherever the data is
 * used. Both apps render this list on their Credits screen.
 *
 * When a source is added to the import, add it here in the same change.
 */

export interface Attribution {
  readonly id: string;
  /** What we use it for, in plain words. */
  readonly used_for: string;
  readonly name: string;
  readonly url: string;
  /** Licence as stated by the source. */
  readonly licence: string;
  /** Anything the licence obliges us to say. */
  readonly notice?: string;
  /** Set when the rights position is unresolved — shown as a caveat. */
  readonly pending?: string;
}

export const ATTRIBUTIONS: readonly Attribution[] = [
  {
    id: 'tanzil',
    used_for: 'Arabic Quran text',
    name: 'Tanzil Project',
    url: 'https://tanzil.net',
    licence: 'Creative Commons Attribution 3.0',
    notice:
      'Tanzil Quran Text Copyright (C) 2007-2021 Tanzil Project. Used verbatim and unmodified.',
  },
  {
    id: 'quranic-arabic-corpus',
    used_for: 'Lemmas, roots, word types and occurrence counts',
    name: 'The Quranic Arabic Corpus',
    url: 'https://corpus.quran.com',
    licence: 'GNU General Public License (morphology data, version 0.4)',
    notice: 'Copyright (C) 2011 Kais Dukes. Morphological annotation used with attribution.',
  },
  {
    id: 'qul',
    used_for: 'Word-by-word meanings and ayah translations',
    name: 'Quranic Universal Library (Tarteel)',
    url: 'https://qul.tarteel.ai',
    licence: 'Varies by resource; see each resource page',
    pending:
      'Rights for the word-by-word meanings are being confirmed with the publishers. Until then this content is for internal evaluation only.',
  },
];

/** Sources whose rights position is still being confirmed. */
export const PENDING_ATTRIBUTIONS = ATTRIBUTIONS.filter((a) => a.pending);
