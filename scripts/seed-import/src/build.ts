import fs from 'node:fs';
import { buckwalterToArabic, hasHarakat, looksFullyVowelled } from './buckwalter.ts';
import { DATASET_FILE, IMPORT_VERSION, OUT_DIR, UNIT_SIZE, WORD_COUNT } from './config.ts';
import { chooseExample } from './example.ts';
import { topEntries } from './frequency.ts';
import { loadCorpus } from './parse/corpus.ts';
import { loadQulWordTranslations } from './parse/qul.ts';
import { loadTanzil } from './parse/tanzil.ts';
import { SOURCES, stamp } from './sources.ts';
import type { WordTypeName } from './parse/corpus.ts';

/**
 * Assembles the dataset. Every field is either taken from a source and stamped
 * with that source in `sources`, or left empty. Nothing is written here that an
 * expert did not already say somewhere (CLAUDE.md rule 1).
 */

export interface SeedExample {
  surah: number;
  ayah: number;
  word_position: number;
  arabic_text: string;
  surface_form: string;
  translation_bn: string | null;
  translation_en: string | null;
  translation_source: string | null;
}

export interface SeedWord {
  import_key: string;
  sort_order: number;
  unit_number: number;
  arabic: string;
  root: string | null;
  word_type: WordTypeName;
  meaning_bn: string | null;
  meaning_en: string | null;
  translit_bn: string | null;
  translit_en: string | null;
  quran_count: number;
  expert_note: string | null;
  sources: Record<string, string>;
  example: SeedExample | null;
  /** Set when the lemma looks unvowelled — flagged for experts in the sheet. */
  harakat_warning: string | null;
}

export interface Dataset {
  generated_at: string;
  import_version: string;
  words: SeedWord[];
  notes: string[];
}

export function buildDataset(): Dataset {
  const notes: string[] = [];

  const ayahs = loadTanzil();
  notes.push(`Tanzil: ${ayahs.size} ayahs loaded.`);

  const segments = loadCorpus();
  notes.push(`Corpus: ${segments.length} morphological segments loaded.`);

  const en = loadQulWordTranslations('qulWbwEn');
  const bn = loadQulWordTranslations('qulWbwBn');
  notes.push(`English word meanings: ${en.detail}`);
  notes.push(`Bangla word meanings: ${bn.detail}`);

  const entries = topEntries(segments, WORD_COUNT);
  notes.push(`Top ${entries.length} vocabulary items by occurrence.`);

  const words: SeedWord[] = entries.map((entry, index) => {
    const arabic = buckwalterToArabic(entry.buckwalter);
    const root = entry.root ? buckwalterToArabic(entry.root) : null;
    const example = chooseExample(entry.occurrences, ayahs);

    // Word-by-word translations describe a WHOLE written word. Taking one for a
    // prefix or suffix segment would attach the meaning of وَٱلْجِبَالَ
    // ("and the mountains") to the bare conjunction وَ — false, and worse than
    // an empty field (CLAUDE.md rule 1). A meaning is therefore taken only when
    // the chosen occurrence is the complete word.
    const locationKey =
      example && example.isWholeWord
        ? `${example.surah}:${example.ayah}:${example.wordPosition}`
        : null;

    const meaning_en = locationKey ? (en.translations.get(locationKey) ?? null) : null;
    const meaning_bn = locationKey ? (bn.translations.get(locationKey) ?? null) : null;

    // Items that never stand alone — the attached prefixes and suffixes — get
    // no meaning from any source, and say so for the expert who will fill it.
    const partOfWordOnly = !entry.everWholeWord;

    const sources: Record<string, string> = {
      import_key: `${IMPORT_VERSION}:${entry.key}`,
      arabic: `${stamp('corpus')} — ${entry.kind} "${entry.buckwalter}" (${entry.tag}), decoded from Buckwalter`,
      word_type: `${stamp('corpus')} — tag ${entry.tag}`,
      quran_count: `${stamp('corpus')} — counted across all ${segments.length} segments`,
    };
    if (root) sources.root = `${stamp('corpus')} — ROOT ${entry.root}`;
    if (meaning_en) sources.meaning_en = stamp('qulWbwEn');
    if (meaning_bn) sources.meaning_bn = stamp('qulWbwBn');
    if (example) sources.example = `${stamp('tanzil')} — ${example.surah}:${example.ayah}`;

    const vowelled = looksFullyVowelled(arabic);
    return {
      import_key: `${IMPORT_VERSION}:${entry.key}`,
      sort_order: index + 1,
      unit_number: Math.floor(index / UNIT_SIZE) + 1,
      arabic,
      root,
      word_type: entry.wordType,
      meaning_bn,
      meaning_en,
      // No source in this import carries transliteration, so both stay empty.
      translit_bn: null,
      translit_en: null,
      quran_count: entry.count,
      expert_note: partOfWordOnly
        ? 'Attached prefix/suffix: it never appears as a word on its own, so no ' +
          'word-by-word source gives its meaning. An expert needs to supply the ' +
          'meaning and the vowelled form.'
        : null,
      sources,
      example: example
        ? {
            surah: example.surah,
            ayah: example.ayah,
            word_position: example.wordPosition,
            arabic_text: example.text,
            surface_form: example.surfaceForm,
            translation_bn: null,
            translation_en: null,
            translation_source: null,
          }
        : null,
      harakat_warning: !hasHarakat(arabic)
        ? 'Lemma has no harakat at all — an expert must supply the vowelled form.'
        : !vowelled
          ? 'Lemma looks only partly vowelled — please check.'
          : null,
    };
  });

  const dataset: Dataset = {
    generated_at: new Date().toISOString(),
    import_version: IMPORT_VERSION,
    words,
    notes,
  };

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(DATASET_FILE, JSON.stringify(dataset, null, 2), 'utf8');
  return dataset;
}

export function summarise(dataset: Dataset): string[] {
  const lines = [...dataset.notes];
  const empty = (pick: (w: SeedWord) => unknown) => dataset.words.filter((w) => !pick(w)).length;

  lines.push('');
  lines.push('Fields left empty:');
  const partials = dataset.words.filter((w) => w.expert_note).length;
  lines.push(
    `  meaning_bn:  ${empty((w) => w.meaning_bn)} of ${dataset.words.length}` +
      ` (${partials} are attached prefixes/suffixes with no standalone meaning)`,
  );
  lines.push(`  meaning_en:  ${empty((w) => w.meaning_en)} of ${dataset.words.length}`);
  lines.push(
    `  translit_en: ${dataset.words.length} of ${dataset.words.length} (no source carries it)`,
  );
  lines.push(
    `  translit_bn: ${dataset.words.length} of ${dataset.words.length} (no source carries it)`,
  );
  lines.push(`  root:        ${empty((w) => w.root)} of ${dataset.words.length}`);
  lines.push(`  example:     ${empty((w) => w.example)} of ${dataset.words.length}`);
  lines.push(
    `  audio:       ${dataset.words.length} of ${dataset.words.length} (re-hosting not permitted — see ${SOURCES.tanzil.url ? 'CREDITS' : ''})`,
  );

  const flagged = dataset.words.filter((w) => w.harakat_warning);
  lines.push('');
  lines.push(`Harakat flagged for expert check: ${flagged.length}`);
  return lines;
}
