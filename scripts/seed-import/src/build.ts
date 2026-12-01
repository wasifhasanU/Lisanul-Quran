import fs from 'node:fs';
import { buckwalterToArabic, hasHarakat, looksFullyVowelled } from './buckwalter.ts';
import {
  BUILDING_BLOCK_COUNT,
  DATASET_FILE,
  IMPORT_VERSION,
  OUT_DIR,
  UNIT_SIZE,
  WORD_COUNT,
} from './config.ts';
import { chooseExample } from './example.ts';
import { wordIdentity } from './forms.ts';
import { countVocabulary, type Entry } from './frequency.ts';
import {
  AGREEMENT_THRESHOLD,
  consensusMeaning,
  needsExpertEye,
  type Consensus,
} from './meanings.ts';
import { loadCorpus } from './parse/corpus.ts';
import { loadQulWordTranslations } from './parse/qul.ts';
import { loadTanzil } from './parse/tanzil.ts';
import { stamp } from './sources.ts';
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

/**
 * Which set a word belongs to.
 *
 * `level-1` is taught. The other two are imported unpublished, so a learner
 * never meets them, but an expert can see them in the portal queue: attached
 * prefixes and suffixes that no source describes on their own, and spelling
 * variants of a word that is already in Level 1.
 */
export type WordSet = 'level-1' | 'building-blocks' | 'variant-forms';

export interface SeedWord {
  import_key: string;
  set: WordSet;
  /** Published for Level 1; building blocks stay draft until an expert writes them. */
  status: 'published' | 'draft';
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
  /** Share of occurrences that agreed on the chosen meaning, 0..1. */
  meaning_en_agreement: number | null;
  meaning_bn_agreement: number | null;
  /** True when either language's meaning fell under AGREEMENT_THRESHOLD. */
  low_agreement: boolean;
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

  const all = countVocabulary(segments);

  /** Builds one word record from a corpus entry. */
  const makeWord = (entry: Entry, index: number, set: WordSet): SeedWord => {
    const arabic = buckwalterToArabic(entry.buckwalter);
    const root = entry.root ? buckwalterToArabic(entry.root) : null;
    const example = chooseExample(entry.occurrences, ayahs);

    // Every complete-word occurrence votes on the meaning, rather than taking
    // whichever gloss the example ayah happened to carry.
    const enConsensus = consensusMeaning(entry.occurrences, en.translations, ayahs, arabic);
    const bnConsensus = consensusMeaning(entry.occurrences, bn.translations, ayahs, arabic);

    const partOfWordOnly = !entry.everWholeWord;

    const sources: Record<string, string> = {
      import_key: `${IMPORT_VERSION}:${entry.key}`,
      arabic: `${stamp('corpus')} — ${entry.kind} "${entry.buckwalter}" (${entry.tag}), decoded from Buckwalter`,
      word_type: `${stamp('corpus')} — tag ${entry.tag}`,
      quran_count: `${stamp('corpus')} — counted across all ${segments.length} segments`,
    };
    if (root) sources.root = `${stamp('corpus')} — ROOT ${entry.root}`;
    if (enConsensus.meaning) sources.meaning_en = describe(stamp('qulWbwEn'), enConsensus);
    if (bnConsensus.meaning) sources.meaning_bn = describe(stamp('qulWbwBn'), bnConsensus);
    if (example) sources.example = `${stamp('tanzil')} — ${example.surah}:${example.ayah}`;

    const lowAgreement = needsExpertEye(enConsensus) || needsExpertEye(bnConsensus);

    const notesForExpert: string[] = [];
    if (partOfWordOnly) {
      notesForExpert.push(
        'Attached prefix/suffix: it never appears as a word on its own, so no ' +
          'word-by-word source gives its meaning. An expert needs to supply the ' +
          'meaning and the vowelled form.',
      );
    }
    if (lowAgreement) {
      notesForExpert.push(
        `Occurrences disagreed on the meaning (English ${percent(enConsensus)}, ` +
          `Bangla ${percent(bnConsensus)} agreement). Please confirm the dictionary form.`,
      );
    }

    return {
      import_key: `${IMPORT_VERSION}:${entry.key}`,
      set,
      status: set === 'level-1' ? 'published' : 'draft',
      sort_order: index + 1,
      unit_number: Math.floor(index / UNIT_SIZE) + 1,
      arabic,
      root,
      word_type: entry.wordType,
      meaning_bn: bnConsensus.meaning,
      meaning_en: enConsensus.meaning,
      // No source in this import carries transliteration, so both stay empty.
      translit_bn: null,
      translit_en: null,
      quran_count: entry.count,
      expert_note: notesForExpert.length > 0 ? notesForExpert.join(' ') : null,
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
        : !looksFullyVowelled(arabic)
          ? 'Lemma looks only partly vowelled — please check.'
          : null,
      meaning_en_agreement: enConsensus.meaning ? round(enConsensus.agreement) : null,
      meaning_bn_agreement: bnConsensus.meaning ? round(bnConsensus.agreement) : null,
      low_agreement: lowAgreement,
    };
  };

  // --- Level 1: the most frequent words that stand on their own -------------
  //
  // Only lemmas that appear somewhere as a complete written word can be
  // taught, and only if a source gives a meaning in both languages. Candidates
  // are taken in frequency order until there are a hundred, so Level 1 is
  // entirely teachable rather than a hundred rows with gaps.
  const level1: SeedWord[] = [];
  const keptByWriting = new Map<string, SeedWord>();
  const variants: SeedWord[] = [];
  let skippedNoMeaning = 0;

  for (const entry of all) {
    if (level1.length >= WORD_COUNT) break;
    if (!entry.everWholeWord) continue;

    const candidate = makeWord(entry, level1.length, 'level-1');
    if (!candidate.meaning_en || !candidate.meaning_bn) {
      skippedNoMeaning += 1;
      continue;
    }

    // The corpus lists هُمْ, هُمُ and هُم separately, and مَا as both a
    // relative pronoun and a negative. Where two entries are the same word,
    // the more frequent one is taught — `all` is in frequency order, so that is
    // the one already kept — and the other is set aside for an expert rather
    // than becoming a second, indistinguishable card. forms.ts explains how
    // "the same word" is decided from the corpus, and why مِن and مَن are not.
    const key = wordIdentity({ ...entry, arabic: candidate.arabic }, true);
    const kept = keptByWriting.get(key);
    if (kept) {
      variants.push(asVariant(entry, variants.length, kept, makeWord));
      continue;
    }

    keptByWriting.set(key, candidate);
    level1.push(candidate);
  }

  // --- Building blocks: the attached prefixes and suffixes -------------------
  //
  // These are real vocabulary but no source describes them in isolation, so
  // they are imported unpublished for experts to write. Learners never see
  // them; the portal queue does.
  const buildingBlocks = all
    .filter((entry) => !entry.everWholeWord)
    .slice(0, BUILDING_BLOCK_COUNT)
    .map((entry, index) => makeWord(entry, index, 'building-blocks'));

  notes.push(
    `Level 1: ${level1.length} standalone words, published. ` +
      `Skipped ${skippedNoMeaning} with no meaning in both languages; ` +
      `${variants.length} duplicate forms set aside for experts.`,
  );
  notes.push(`Building blocks: ${buildingBlocks.length} attached prefixes/suffixes, unpublished.`);
  notes.push(
    `Variant forms: ${variants.length} duplicates of a word already in Level 1, unpublished: ` +
      (variants.map((v) => v.arabic).join(' ') || 'none'),
  );

  const dataset: Dataset = {
    generated_at: new Date().toISOString(),
    import_version: IMPORT_VERSION,
    words: [...level1, ...buildingBlocks, ...variants],
    notes,
  };

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(DATASET_FILE, JSON.stringify(dataset, null, 2), 'utf8');
  return dataset;
}

/**
 * A spelling variant of a word Level 1 already teaches.
 *
 * It keeps its own sourced meaning and count — nothing is copied across from
 * the word that was kept — and carries a note naming that word, so an expert
 * can merge the two or decide they are different after all.
 */
function asVariant(
  entry: Entry,
  index: number,
  kept: SeedWord,
  makeWord: (entry: Entry, index: number, set: WordSet) => SeedWord,
): SeedWord {
  const variant = makeWord(entry, index, 'variant-forms');
  const difference =
    entry.kind === 'lemma'
      ? `the same corpus lemma (${entry.buckwalter}), listed separately under a ` +
        `different part of speech (${entry.tag} here, ${keptTag(kept)} there)`
      : `the same letters and the same part of speech (${entry.tag}), differing ` +
        'only in vowel marks, and the corpus gives neither form a lemma';
  const note =
    `Duplicate of ${kept.arabic}, which Level 1 teaches: ${difference}. ` +
    `${kept.arabic} occurs ${kept.quran_count} times against this form's ` +
    `${variant.quran_count}, so the more frequent one is taught and this one is ` +
    `held back — two cards a learner cannot tell apart would be worse than one. ` +
    `Please either merge the two or say how a learner should tell them apart.`;
  return {
    ...variant,
    expert_note: variant.expert_note ? `${note} ${variant.expert_note}` : note,
  };
}

/** The corpus tag recorded in a kept word's provenance, for the variant note. */
function keptTag(kept: SeedWord): string {
  return /tag (\S+)/.exec(kept.sources.word_type ?? '')?.[1] ?? 'unknown';
}

/** How the source line reads in `words.sources`. */
function describe(source: string, consensus: Consensus): string {
  return (
    `${source} — most common gloss across ${consensus.considered} ` +
    `${consensus.fromLemmaForm ? 'occurrences of this form' : 'complete-word occurrences'}; ` +
    `${consensus.agreeing} of ${consensus.considered} agreed (${percent(consensus)})`
  );
}

function percent(consensus: Consensus): string {
  return consensus.meaning ? `${Math.round(consensus.agreement * 100)}%` : 'n/a';
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function summarise(dataset: Dataset): string[] {
  const lines = [...dataset.notes];
  const level1 = dataset.words.filter((w) => w.set === 'level-1');
  const blocks = dataset.words.filter((w) => w.set === 'building-blocks');
  const variants = dataset.words.filter((w) => w.set === 'variant-forms');
  const empty = (words: SeedWord[], pick: (w: SeedWord) => unknown) =>
    words.filter((w) => !pick(w)).length;

  lines.push('');
  lines.push(`Level 1 — ${level1.length} words, published:`);
  lines.push(`  meaning_bn empty:  ${empty(level1, (w) => w.meaning_bn)}`);
  lines.push(`  meaning_en empty:  ${empty(level1, (w) => w.meaning_en)}`);
  lines.push(`  root empty:        ${empty(level1, (w) => w.root)}`);
  lines.push(`  example empty:     ${empty(level1, (w) => w.example)}`);
  lines.push(`  translit empty:    ${level1.length} (no source carries it)`);
  lines.push(`  audio empty:       ${level1.length} (re-hosting not permitted)`);
  lines.push(
    `  flagged, meaning agreement under ${Math.round(AGREEMENT_THRESHOLD * 100)}%: ` +
      `${level1.filter((w) => w.low_agreement).length}`,
  );
  lines.push(`  flagged, harakat:  ${level1.filter((w) => w.harakat_warning).length}`);

  lines.push('');
  lines.push(`Building blocks — ${blocks.length} words, unpublished:`);
  lines.push(`  all awaiting an expert to write their meanings`);

  lines.push('');
  lines.push(`Variant forms — ${variants.length} words, unpublished:`);
  for (const variant of variants) {
    lines.push(`  ${variant.arabic} (${variant.quran_count}) — awaiting a merge decision`);
  }

  return lines;
}
