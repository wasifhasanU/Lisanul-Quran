/**
 * Every external source this import uses, with its licence and how to obtain it.
 *
 * `sources` on each imported word records which of these supplied each field,
 * by id and version, so provenance survives into the database and the review
 * sheet (CLAUDE.md rule 1).
 */

export type Obtain = 'auto' | 'manual';

export interface SourceDef {
  readonly id: string;
  readonly name: string;
  /** Version or edition, recorded per field in words.sources. */
  readonly version: string;
  readonly url: string;
  readonly licence: string;
  readonly obtain: Obtain;
  /** Local filename under data/raw. */
  readonly file: string;
  /** Direct download, when it can be fetched without an account. */
  readonly downloadUrl?: string;
  /** Shown when a manual file is missing. */
  readonly instructions?: string;
}

export const SOURCES = {
  tanzil: {
    id: 'tanzil-uthmani',
    name: 'Tanzil Project — Uthmani text',
    version: '1.1',
    url: 'https://tanzil.net',
    licence: 'Creative Commons Attribution 3.0; verbatim only, attribution + link required',
    obtain: 'auto',
    file: 'quran-uthmani.txt',
    downloadUrl:
      'https://tanzil.net/pub/download/index.php?quranType=uthmani&outType=txt-2&agree=true',
  },
  corpus: {
    id: 'quranic-arabic-corpus',
    name: 'Quranic Arabic Corpus — morphology',
    version: '0.4',
    url: 'https://corpus.quran.com',
    licence: 'GNU GPL; FAQ restricts to non-commercial research; attribution + link required',
    obtain: 'manual',
    file: 'quranic-corpus-morphology-0.4.txt',
    instructions: [
      'The Corpus download asks for a contact e-mail, so it cannot be fetched unattended.',
      '  1. Open https://corpus.quran.com/download/',
      '  2. Enter your own e-mail and accept the GNU licence terms',
      '  3. Unzip the download and place the morphology .txt file at:',
      '     scripts/seed-import/data/raw/quranic-corpus-morphology-0.4.txt',
    ].join('\n'),
  },
  qulWbwEn: {
    id: 'qul-wbw-en-92',
    name: 'QUL — English word-by-word translation',
    version: 'resource 92',
    url: 'https://qul.tarteel.ai/resources/translation/92',
    licence: 'QUL states: "We don\'t have copyright information for this resource."',
    obtain: 'manual',
    file: 'qul-wbw-en-92.json',
    instructions: [
      'QUL requires a signed-in account to download, so this cannot be fetched unattended.',
      '  1. Sign in at https://qul.tarteel.ai and open resource 92',
      '  2. Download the JSON export',
      '  3. Place it at: scripts/seed-import/data/raw/qul-wbw-en-92.json',
    ].join('\n'),
  },
  qulWbwBn: {
    id: 'qul-wbw-bn-94',
    name: 'QUL — Bengali word-by-word translation',
    version: 'resource 94',
    url: 'https://qul.tarteel.ai/resources/translation/94',
    licence: 'QUL states: "We don\'t have copyright information for this resource."',
    obtain: 'manual',
    file: 'qul-wbw-bn-94.json',
    instructions: [
      'QUL requires a signed-in account to download, so this cannot be fetched unattended.',
      '  1. Sign in at https://qul.tarteel.ai and open resource 94',
      '  2. Download the JSON export',
      '  3. Place it at: scripts/seed-import/data/raw/qul-wbw-bn-94.json',
    ].join('\n'),
  },
  qulTranslitEn: {
    id: 'qul-wbw-translit-en-71',
    name: 'QUL — English word-by-word transliteration',
    version: 'resource 71',
    url: 'https://qul.tarteel.ai/resources/transliteration/71',
    licence: 'QUL states: "We don\'t have copyright information for this resource."',
    obtain: 'manual',
    file: 'qul-wbw-translit-en-71.json',
    instructions: [
      'QUL requires a signed-in account to download, so this cannot be fetched unattended.',
      '  1. Sign in at https://qul.tarteel.ai and open resource 71',
      '  2. Download the JSON export',
      '  3. Place it at: scripts/seed-import/data/raw/qul-wbw-translit-en-71.json',
      '',
      'QUL has no Bangla transliteration at any level, so translit_bn stays empty',
      'and Bangla learners are shown the English transliteration.',
    ].join('\n'),
  },
  qulAyahEn: {
    id: 'qul-ayah-en-193',
    name: 'QUL — Saheeh International, English translation',
    version: 'resource 193',
    url: 'https://qul.tarteel.ai/resources/translation/193',
    licence: 'QUL states: "We don\'t have copyright information for this resource."',
    obtain: 'manual',
    file: 'qul-ayah-en-193.json',
    instructions: [
      'QUL requires a signed-in account to download, so this cannot be fetched unattended.',
      '  1. Sign in at https://qul.tarteel.ai and open resource 193',
      '  2. Download the simple.json export',
      '  3. Place it at: scripts/seed-import/data/raw/qul-ayah-en-193.json',
    ].join('\n'),
  },
  qulAyahBn: {
    id: 'qul-ayah-bn-200',
    name: 'QUL — Dr. Abu Bakr Muhammad Zakaria, Bengali translation',
    version: 'resource 200',
    url: 'https://qul.tarteel.ai/resources/translation/200',
    licence: 'QUL states: "We don\'t have copyright information for this resource."',
    obtain: 'manual',
    file: 'qul-ayah-bn-200.json',
    instructions: [
      'QUL requires a signed-in account to download, so this cannot be fetched unattended.',
      '  1. Sign in at https://qul.tarteel.ai and open resource 200',
      '  2. Download the simple.json export',
      '  3. Place it at: scripts/seed-import/data/raw/qul-ayah-bn-200.json',
    ].join('\n'),
  },
  qulSurahNames: {
    id: 'qul-surah-names-70',
    name: 'QUL — Surah names',
    version: 'resource 70',
    url: 'https://qul.tarteel.ai/resources/quran-metadata/70',
    licence: 'QUL states: "We don\'t have copyright information for this resource."',
    obtain: 'manual',
    file: 'qul-surah-names-70.json',
    instructions: [
      'QUL requires a signed-in account to download, so this cannot be fetched unattended.',
      '  1. Sign in at https://qul.tarteel.ai and open resource 70',
      '  2. Download the JSON export',
      '  3. Place it at: scripts/seed-import/data/raw/qul-surah-names-70.json',
      '',
      'This resource names the surahs in Arabic and in Latin letters only. QUL has',
      'no Bangla surah names, so name_bn is left for an expert to fill in the portal.',
    ].join('\n'),
  },
} as const satisfies Record<string, SourceDef>;

export type SourceKey = keyof typeof SOURCES;

/** Provenance stamp for a single field, as stored in words.sources. */
export function stamp(key: SourceKey): string {
  const s = SOURCES[key];
  return `${s.name} (${s.version})`;
}
