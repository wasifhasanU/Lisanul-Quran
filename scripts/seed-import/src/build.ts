import fs from 'node:fs';
import type { FormMatch } from '@lisanul/shared/arabic';
import { GROUP_SIZE, SUBJECTS, SUBJECTS_TO_FILL, type SubjectSource } from '@lisanul/shared/course';
import { JOURNEYS, REGIONS, type AyahRange, type Region } from '@lisanul/shared/regions';
import {
  buckwalterToArabic,
  hasHarakat,
  looksFullyVowelled,
  withoutHomographIndex,
} from './buckwalter.ts';
import {
  BUILDING_BLOCK_COUNT,
  CANDIDATE_POOL,
  DATASET_FILE,
  IMPORT_VERSION,
  OUT_DIR,
  UNIT_SIZE,
  WORD_COUNT,
  WORDS_PER_LESSON,
} from './config.ts';
import { chooseExample } from './example.ts';
import { readFrozen, settledRegions } from './frozen.ts';
import {
  anchorsFirst,
  anchorWords,
  blockSizes,
  fitRegions,
  learningOrder,
  openingWords,
  placesPerWord,
  type Fit,
} from './journey.ts';
import { skeleton, wordIdentity } from './forms.ts';
import { countVocabulary, type Entry } from './frequency.ts';
import {
  AGREEMENT_THRESHOLD,
  consensusMeaning,
  needsExpertEye,
  type Consensus,
} from './meanings.ts';
import { loadAyahTranslations } from './parse/ayah.ts';
import { loadAgreedMeanings } from './parse/corpus-dictionary.ts';
import { loadExpertMeanings, sameWording } from './parse/expert-meanings.ts';
import { loadCorpus } from './parse/corpus.ts';
import { loadQulWordTranslations } from './parse/qul.ts';
import { loadSurahNames, type SeedSurah } from './parse/surahs.ts';
import { loadTanzil } from './parse/tanzil.ts';
import { chooseRecitation, recitationWarning } from './recitation.ts';
import { stamp } from './sources.ts';
import { loadCorpusConcepts, subjectFor } from './subjects.ts';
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
  /** How the form standing in the ayah compares with the word on the card. */
  form_match: FormMatch;
  translation_bn: string | null;
  translation_en: string | null;
  translation_source: string | null;
}

/**
 * Where the word itself is recited, which is not where it is illustrated.
 *
 * The example ayah is chosen to teach; the word standing in it is usually
 * inflected. This points at a verse that writes the word the way the card
 * does, so a learner hears what they are reading. See recitation.ts.
 */
export interface SeedAudio {
  surah: number;
  ayah: number;
  word_position: number;
  /** The written word at that position. */
  surface_form: string;
  match: FormMatch;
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
  /**
   * Which part of the course this word belongs to — `journey` for the taught
   * words, or the name of one of the two sets that arrive unpublished. It is
   * the key the import makes a database level from.
   */
  section: string;
  /**
   * The region of the journey this word is taught in, and where that region
   * comes in the journey. Empty for the unpublished sets, which are not on
   * the path at all. See journey.ts for how a word gets its region.
   */
  region: string;
  region_number: number;
  /** What the unit inside that section is called — the region's name. */
  unit_name_en: string;
  unit_name_bn: string;
  /**
   * What the word is about, and where that came from. Always unconfirmed:
   * an expert settles it in the portal.
   */
  subject: string;
  subject_source: SubjectSource;
  /** Published for the taught words; the rest stay draft until an expert writes them. */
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
  /** Where the word is recited. Null when no verse writes it at all. */
  audio: SeedAudio | null;
  /** Set when the lemma looks unvowelled — flagged for experts in the sheet. */
  harakat_warning: string | null;
  /**
   * True when the gloss came from occurrences written exactly as the card
   * writes the word. False means the Quran never writes it that way, so the
   * meaning is borrowed from the word's other forms and no transliteration is
   * taken at all.
   */
  from_card_form: boolean;
  /** Share of occurrences that agreed on the chosen meaning, 0..1. */
  meaning_en_agreement: number | null;
  meaning_bn_agreement: number | null;
  /**
   * Share that agreed on the transliteration. A low figure usually means the
   * word carries a different case ending in each verse — قَوْم comes out as
   * qawmun, qawmin or qawma — so the sheet shows it for an expert to settle.
   */
  translit_en_agreement: number | null;
  /** True when either language's meaning fell under AGREEMENT_THRESHOLD. */
  low_agreement: boolean;
}

/**
 * A region of the journey, as the import writes it.
 *
 * The place, its anchor ayahs and its colours come from the shared region
 * list; `number` is where the journey actually goes, which the words decide
 * (journey.ts). The counts record how well the place fits the words it got,
 * so the fit can be read rather than taken on trust.
 */
export interface SeedRegion {
  key: string;
  number: number;
  name_en: string;
  name_bn: string;
  about_en: string;
  about_bn: string;
  anchor_ayahs: AyahRange[];
  theme: Region['theme'];
  /** Which journey this place belongs to, from 1. */
  journey: number;
  /** Taught words in this region. */
  words: number;
  /** How many of them its anchor ayahs contain. */
  anchor_matched: number;
  /** How many of its anchor words the course teaches anywhere. */
  anchor_available: number;
  sources: Record<string, string>;
}

export interface Dataset {
  generated_at: string;
  import_version: string;
  words: SeedWord[];
  /** The journey's regions, in the order the path travels through them. */
  regions: SeedRegion[];
  /** The 114 surah names, so a card can cite "Al-Ikhlas 112:2". */
  surahs: SeedSurah[];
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

  // Transliteration is word-by-word and keyed by position, exactly like the
  // meanings, so it is chosen the same way: by vote across the occurrences
  // written as the lemma is written. Taking it from whichever ayah supplied the
  // example would give قَالَ the transliteration of qālū or yaqūlu.
  const translitEn = loadQulWordTranslations('qulTranslitEn');
  notes.push(`English transliteration: ${translitEn.detail}`);
  notes.push(
    'Bangla transliteration: no source exists — QUL has none at any level, so ' +
      'translit_bn is left empty and Bangla learners see the English transliteration.',
  );

  const ayahEn = loadAyahTranslations('qulAyahEn');
  const ayahBn = loadAyahTranslations('qulAyahBn');
  notes.push(`English ayah translations: ${ayahEn.detail}`);
  notes.push(`Bangla ayah translations: ${ayahBn.detail}`);

  const surahNames = loadSurahNames();
  notes.push(`Surah names: ${surahNames.detail}`);

  // Where the vote's winner disagrees with the Corpus dictionary and the
  // source itself offers a gloss the Corpus agrees with, that gloss is taken
  // instead. The decision is recorded word by word in data/, with the Corpus
  // gloss that settled it; see parse/corpus-dictionary.ts.
  const agreed = loadAgreedMeanings();
  notes.push(`Corpus cross-check: ${agreed.detail}`);
  let agreedApplied = 0;
  let agreedStale = 0;

  // And above both of those: a meaning an expert has settled. It is still the
  // source's own wording — the loader refuses anything the source no longer
  // offers — but which of the source's wordings a card carries is a judgement,
  // and a judgement is theirs to make, not a vote's.
  const settled = loadExpertMeanings();
  notes.push(`Expert decisions on meanings: ${settled.detail}`);
  let settledApplied = 0;
  let settledStale = 0;

  const all = countVocabulary(segments);

  /** Builds one word record from a corpus entry. */
  const makeWord = (entry: Entry, index: number, set: WordSet): SeedWord => {
    const arabic = buckwalterToArabic(withoutHomographIndex(entry.buckwalter));
    const root = entry.root ? buckwalterToArabic(withoutHomographIndex(entry.root)) : null;
    const example = chooseExample(arabic, entry.occurrences, ayahs);

    // Audio is looked up at its own position, not the example's: قَالَ is
    // taught with a verse that writes يَقُولُ, and that is what would play.
    const recitation = chooseRecitation(
      arabic,
      entry.occurrences,
      ayahs,
      example ? { surah: example.surah, ayah: example.ayah, word: example.wordPosition } : null,
    );

    // Every complete-word occurrence votes on the meaning, rather than taking
    // whichever gloss the example ayah happened to carry.
    const enConsensus = consensusMeaning(entry.occurrences, en.translations, ayahs, arabic);
    const bnConsensus = consensusMeaning(entry.occurrences, bn.translations, ayahs, arabic);
    const translitConsensus = consensusMeaning(
      entry.occurrences,
      translitEn.translations,
      ayahs,
      arabic,
    );

    // A gloss the Corpus agreed with, where one was recorded for this word.
    const importKey = `${IMPORT_VERSION}:${entry.key}`;
    const chosen = agreed.byWord.get(importKey);
    const chosenIsStillOffered =
      chosen !== undefined && enConsensus.candidates.some((c) => c.meaning === chosen.meaning_en);
    if (chosen !== undefined) {
      if (chosenIsStillOffered) agreedApplied += 1;
      else agreedStale += 1;
    }
    let meaningEn = chosenIsStillOffered ? chosen.meaning_en : enConsensus.meaning;
    const meaningEnVotes = chosenIsStillOffered
      ? (enConsensus.candidates.find((c) => c.meaning === chosen.meaning_en)?.votes ?? 0)
      : enConsensus.agreeing;

    // An expert's decision, where the source still offers that wording.
    const decided = settled.byWord.get(importKey);
    const decidedEn = decided?.meaning_en
      ? enConsensus.candidates.find((c) => sameWording(decided.meaning_en!, c.meaning))
      : undefined;
    const decidedBn = decided?.meaning_bn
      ? bnConsensus.candidates.find((c) => sameWording(decided.meaning_bn!, c.meaning))
      : undefined;
    if (decided) {
      if (decidedEn || decidedBn) settledApplied += 1;
      else settledStale += 1;
    }
    let meaningBn = bnConsensus.meaning;
    if (decidedEn) meaningEn = decided!.meaning_en;
    if (decidedBn) meaningBn = decided!.meaning_bn;

    const partOfWordOnly = !entry.everWholeWord;

    const sources: Record<string, string> = {
      import_key: `${IMPORT_VERSION}:${entry.key}`,
      arabic: `${stamp('corpus')} — ${entry.kind} "${entry.buckwalter}" (${entry.tag}), decoded from Buckwalter`,
      word_type: `${stamp('corpus')} — tag ${entry.tag}`,
      quran_count: `${stamp('corpus')} — counted across all ${segments.length} segments`,
    };
    if (root) sources.root = `${stamp('corpus')} — ROOT ${entry.root}`;
    if (meaningEn) {
      sources.meaning_en = chosenIsStillOffered
        ? `${describe(stamp('qulWbwEn'), enConsensus)}; of those glosses, "${meaningEn}" ` +
          `(${meaningEnVotes}) was taken because the Quranic Arabic Corpus dictionary gives ` +
          `"${chosen.corpus_gloss}" (${chosen.corpus_source})`
        : describe(stamp('qulWbwEn'), enConsensus);
      if (decidedEn) {
        sources.meaning_en =
          `${decided!.taken_from.meaning_en ?? stamp('qulWbwEn')} — settled by an expert on ` +
          `${decided!.decided} over the vote's "${enConsensus.meaning}": ${decided!.because}`;
      }
    }
    if (meaningBn) sources.meaning_bn = describe(stamp('qulWbwBn'), bnConsensus);
    if (decidedBn) {
      sources.meaning_bn =
        `${decided!.taken_from.meaning_bn ?? stamp('qulWbwBn')} — settled by an expert on ` +
        `${decided!.decided} over the vote's "${bnConsensus.meaning}": ${decided!.because}`;
    }
    // A transliteration is only taken from the word as the card writes it. A
    // meaning borrowed from another form still tells a learner what the word
    // means; a pronunciation borrowed from another form is a different word
    // spoken aloud — قَتَلَ read as "qutila" — so it is left for an expert.
    const fromCardForm = translitConsensus.fromLemmaForm;
    const translit = fromCardForm ? translitConsensus.meaning : null;
    if (translit) sources.translit_en = describe(stamp('qulTranslitEn'), translitConsensus);
    if (example) {
      sources.example =
        `${stamp('tanzil')} — ${example.surah}:${example.ayah}, word ${example.wordPosition}, ` +
        `written ${example.surfaceForm} (${example.match} match for the card's ${arabic}); ` +
        'chosen for showing this word, then for being short and well known';
    }
    if (recitation) {
      sources.audio_reference =
        `${stamp('corpus')} / ${stamp('tanzil')} — ${recitation.surah}:${recitation.ayah} ` +
        `word ${recitation.wordPosition}, written ${recitation.surfaceForm} ` +
        `(${recitation.match} match for the card's ${arabic}); the recitation itself is ` +
        'streamed from Quran Foundation at that position and never stored here';
    }

    const lowAgreement = needsExpertEye(enConsensus) || needsExpertEye(bnConsensus);

    const notesForExpert: string[] = [];
    if (partOfWordOnly) {
      notesForExpert.push(
        'Attached prefix/suffix: it never appears as a word on its own, so no ' +
          'word-by-word source gives its meaning. An expert needs to supply the ' +
          'meaning and the vowelled form.',
      );
    }
    const audioWarning = recitation ? recitationWarning(arabic, recitation) : null;
    if (audioWarning) notesForExpert.push(audioWarning);
    if (!fromCardForm && entry.everWholeWord) {
      notesForExpert.push(
        `No verse writes this word as ${arabic}, so its meaning is the commonest ` +
          'gloss across the forms that do appear, and no transliteration has been ' +
          'taken: a pronunciation borrowed from another form would be a different ' +
          'word said aloud. Please confirm the dictionary form and supply how it ' +
          'is pronounced.',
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
      // Where it sits is decided once every candidate is known: for the
      // taught words by composeCourse below, and for the other two sets by
      // the plain units of ten they keep.
      section: set === 'level-1' ? '' : set,
      region: '',
      region_number: 0,
      unit_name_en: '',
      unit_name_bn: '',
      subject: '',
      subject_source: 'suggested',
      status: set === 'level-1' ? 'published' : 'draft',
      sort_order: index + 1,
      unit_number: set === 'level-1' ? 0 : Math.floor(index / UNIT_SIZE) + 1,
      arabic,
      root,
      word_type: entry.wordType,
      meaning_bn: meaningBn,
      meaning_en: meaningEn,
      // No source transliterates into Bangla script, so translit_bn stays
      // empty and the app shows the English transliteration to everyone. The
      // alternative would be transliterating by hand, which rule 1 forbids.
      translit_bn: null,
      translit_en: translit,
      quran_count: entry.count,
      expert_note: notesForExpert.length > 0 ? notesForExpert.join(' ') : null,
      sources,
      example: example ? describeExample(example, ayahEn, ayahBn) : null,
      audio: recitation
        ? {
            surah: recitation.surah,
            ayah: recitation.ayah,
            word_position: recitation.wordPosition,
            surface_form: recitation.surfaceForm,
            match: recitation.match,
          }
        : null,
      harakat_warning: !hasHarakat(arabic)
        ? 'Lemma has no harakat at all — an expert must supply the vowelled form.'
        : !looksFullyVowelled(arabic)
          ? 'Lemma looks only partly vowelled — please check.'
          : null,
      meaning_en_agreement: meaningEn
        ? round(enConsensus.considered > 0 ? meaningEnVotes / enConsensus.considered : 0)
        : null,
      meaning_bn_agreement: bnConsensus.meaning ? round(bnConsensus.agreement) : null,
      from_card_form: fromCardForm,
      translit_en_agreement: translit ? round(translitConsensus.agreement) : null,
      low_agreement: lowAgreement,
    };
  };

  // --- the words we could teach, in frequency order ------------------------
  //
  // Only lemmas that appear somewhere as a complete written word can be
  // taught, and only if a source gives a meaning in both languages. More are
  // gathered than the course publishes, so a subject that runs thin can be
  // filled from further down the list rather than left half empty.
  const pool: SeedWord[] = [];
  const keptByWriting = new Map<string, SeedWord>();
  const variants: SeedWord[] = [];
  let skippedNoMeaning = 0;

  for (const entry of all) {
    if (pool.length >= CANDIDATE_POOL) break;
    if (!entry.everWholeWord) continue;

    const candidate = makeWord(entry, pool.length, 'level-1');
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
    pool.push(candidate);
  }

  // Which words are taught, where on the journey they sit, and what they are
  // about. The anchors come straight from the corpus: which of a region's
  // ayahs hold which lemma.
  const anchors = anchorWords(all, IMPORT_VERSION);
  const course = composeJourney(pool, anchors);
  const level1 = course.words;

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
    `Expert-settled meanings applied: ${settledApplied}` +
      (settledStale > 0
        ? `; ${settledStale} ignored because the source no longer offers that wording`
        : ''),
  );
  notes.push(
    `Corpus-agreed meanings applied: ${agreedApplied}` +
      (agreedStale > 0
        ? `; ${agreedStale} ignored because the source no longer offers that gloss`
        : ''),
  );
  notes.push(
    `Candidates gathered: ${pool.length} standalone words with a meaning in both ` +
      `languages. Skipped ${skippedNoMeaning} with a meaning missing; ` +
      `${variants.length} duplicate forms set aside for experts.`,
  );
  notes.push(...course.notes);
  notes.push(`Building blocks: ${buildingBlocks.length} attached prefixes/suffixes, unpublished.`);
  notes.push(
    `Variant forms: ${variants.length} duplicates of a word already in Level 1, unpublished: ` +
      (variants.map((v) => v.arabic).join(' ') || 'none'),
  );

  const dataset: Dataset = {
    generated_at: new Date().toISOString(),
    import_version: IMPORT_VERSION,
    words: [...level1, ...buildingBlocks, ...variants],
    regions: course.regions,
    surahs: surahNames.surahs,
    notes,
  };

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(DATASET_FILE, JSON.stringify(dataset, null, 2), 'utf8');
  return dataset;
}

/**
 * Puts the taught words on the journey.
 *
 * There are no levels or units any more: the course is one continuous path
 * through named places (spec 3.1). What decides when a word is taught is still
 * how common and how simple it is; what decides where it is taught is which
 * place's ayahs hold it. journey.ts explains the method and does the work —
 * this function feeds it the words and writes the result onto them.
 *
 * Nothing here reads or changes a word's content. It decides which region a
 * word sits in and in what order, and what it is about — and the subject is
 * always stored unconfirmed, for an expert to settle.
 */
/** One place on the path, with the words it teaches. */
interface Stretch {
  region: Region;
  /** Where it comes on the path, from 1. */
  number: number;
  words: SeedWord[];
  openingKeys: Set<string>;
  /**
   * How this run matched the place to its words. Absent for a stretch read
   * back from the frozen path, which is never matched again.
   */
  fit: Fit | null;
}

function composeJourney(
  pool: SeedWord[],
  anchors: ReadonlyMap<string, ReadonlySet<string>>,
): { words: SeedWord[]; regions: SeedRegion[]; notes: string[] } {
  const notes: string[] = [];
  const concepts = loadCorpusConcepts();

  for (const word of pool) {
    const choice = subjectFor(word.import_key, word.meaning_en, concepts);
    word.subject = choice.subject;
    word.subject_source = choice.source;
    word.sources.subject = choice.because;
  }

  const byFrequency = (a: SeedWord, b: SeedWord) =>
    b.quran_count - a.quran_count || a.sort_order - b.sort_order;

  // --- which words are taught ----------------------------------------------

  let taught = pool.slice(0, WORD_COUNT);
  const spare = pool.slice(WORD_COUNT);
  /** Words that left the course to make room for one the journey needs. */
  const dropped: SeedWord[] = [];

  // The journey opens at Cave Hira, where the first word given was اقْرَأْ, so
  // the word for reading is taught whatever its frequency rank — it is the
  // 719th commonest, well below the cut. The least frequent word in the course
  // stands down to keep the count where it was. Its card still says only what
  // the sources say: the corpus lemma, and the gloss the occurrences voted on.
  const reading = spare.find((w) => w.sources.arabic?.includes('"qara>a"'));
  if (reading) {
    const standingDown = [...taught].sort(byFrequency).at(-1);
    if (standingDown) dropped.push(standingDown);
    taught = taught.filter((w) => w.import_key !== standingDown?.import_key);
    taught.push(reading);
    notes.push(
      `Brought in for Cave Hira: ${reading.arabic} (${reading.quran_count} occurrences, ` +
        `rank ${pool.indexOf(reading) + 1}) — the journey opens on the first word given. ` +
        (standingDown ? `${standingDown.arabic} (${standingDown.quran_count}) stood down.` : ''),
    );
  } else {
    notes.push(
      'WARNING: the corpus lemma for reading (qara>a) is not among the candidates, ' +
        'so Cave Hira cannot open on it. An expert should be asked.',
    );
  }

  // A subject with only a handful of words is filled from further down the
  // frequency list, and the least frequent everyday words make way, so the
  // course stays the size it was. The subject no longer groups the path, but
  // it is still what the root book and the portal sort by.
  const taken = new Set<string>();
  const added: SeedWord[] = [];

  for (const key of SUBJECTS_TO_FILL) {
    const have = taught.filter((w) => w.subject === key).length;
    if (have >= GROUP_SIZE) continue;
    const extra = spare
      .filter((w) => w.subject === key && !taken.has(w.import_key) && w !== reading)
      .sort(byFrequency)
      .slice(0, GROUP_SIZE - have);
    for (const word of extra) taken.add(word.import_key);
    taught.push(...extra);
    added.push(...extra);

    const everyday = taught.filter((w) => w.subject === 'everyday').sort(byFrequency);
    const giving = new Set(everyday.slice(-extra.length).map((w) => w.import_key));
    dropped.push(...taught.filter((w) => giving.has(w.import_key)));
    taught = taught.filter((w) => !giving.has(w.import_key));
  }

  // --- each place's own opening lesson -------------------------------------
  //
  // One lesson of the words that belong to this place and hardly anywhere
  // else. They are picked from every candidate the sources could gloss, not
  // only from the five hundred frequency would have taught, because a place's
  // own words are nearly always rare ones — so some are brought into the
  // course here, and the least frequent everyday words stand down to keep the
  // course the size it is.
  const places = placesPerWord(anchors);
  const opening = new Map<string, SeedWord[]>();
  const claimed = new Set<string>();
  if (reading) claimed.add(reading.import_key);

  for (const region of REGIONS) {
    const chosen = openingWords(
      region.key,
      anchors,
      places,
      pool,
      claimed,
      region.key === REGIONS[0]!.key && reading ? WORDS_PER_LESSON - 1 : WORDS_PER_LESSON,
    );
    // Cave Hira opens the journey, and اقْرَأْ opens Cave Hira.
    const lesson = region.key === REGIONS[0]!.key && reading ? [reading, ...chosen] : chosen;
    for (const word of lesson) claimed.add(word.import_key);
    opening.set(region.key, lesson);
  }

  const broughtIn = [...opening.values()]
    .flat()
    .filter((word) => !taught.includes(word) && word !== reading);
  if (broughtIn.length > 0) {
    const everyday = taught
      .filter((w) => w.subject === 'everyday' && !claimed.has(w.import_key))
      .sort(byFrequency);
    const giving = new Set(everyday.slice(-broughtIn.length).map((w) => w.import_key));
    dropped.push(...taught.filter((w) => giving.has(w.import_key)));
    taught = taught.filter((w) => !giving.has(w.import_key));
    taught.push(...broughtIn);
    notes.push(
      `Brought in for the places' own opening lessons: ${broughtIn.length} — ` +
        broughtIn.map((w) => w.arabic).join(' '),
    );
  }

  // --- the order the rest are met in ---------------------------------------

  // ٱللَّه leads what is left, found by its letters so that the spelling of the
  // alef cannot miss it.
  const openers = ['ٱللَّه', 'رَبّ']
    .map((arabic) => taught.find((w) => skeleton(w.arabic) === skeleton(arabic)))
    .filter((w): w is SeedWord => w !== undefined && !claimed.has(w.import_key));

  const rest = taught.filter((w) => !claimed.has(w.import_key));
  const order = learningOrder(rest, openers);

  // --- cut into regions ----------------------------------------------------
  //
  // Only the places no frozen file has settled are arranged here. Once a
  // stretch of path is written down in data/journey-order.json it is read back
  // as it stands, because a learner has walked it (see frozen.ts).

  const frozen = readFrozen();
  const settled = settledRegions(frozen);
  const openRegions = REGIONS.filter((region) => !settled.has(region.key));
  const byKey = new Map(taught.map((word) => [word.import_key, word]));

  const stretches: Stretch[] = [];

  if (frozen) {
    for (const place of frozen.regions) {
      const region = REGIONS.find((r) => r.key === place.key);
      if (!region) {
        notes.push(`The frozen path names a place this build does not have: ${place.key}.`);
        continue;
      }
      const mine = Object.entries(frozen.words)
        .filter(([, where]) => where.region === place.key)
        .sort(([, a], [, b]) => a.sort_order - b.sort_order)
        .map(([key]) => byKey.get(key))
        .filter((word): word is SeedWord => word !== undefined);
      stretches.push({
        region,
        number: place.number,
        words: mine,
        openingKeys: new Set((opening.get(place.key) ?? []).map((w) => w.import_key)),
        fit: null,
      });
    }
  }

  // Whatever the frozen path does not name is free to be arranged — but only
  // into places it has not settled. With no new place to go to, a newly
  // published word waits off the path rather than displacing anyone.
  const free = order.filter((word) => !frozen || !(word.import_key in frozen.words));

  if (openRegions.length > 0) {
    const sizes = blockSizes(free.length, openRegions.length, WORDS_PER_LESSON);
    const blocks: SeedWord[][] = [];
    let cursor = 0;
    for (const size of sizes) {
      blocks.push(free.slice(cursor, cursor + size));
      cursor += size;
    }

    // A journey's first and last places are chosen, not computed: the path
    // opens where the first word was read and closes where Hudhud flew home
    // with the news. Everything between them is settled by the words.
    //
    // The pins are on the open stretch as a whole — its first block and its
    // last — which is exactly right while one journey is being arranged at a
    // time, and is the only way it is used.
    const pinned = new Map<number, string>();
    const startsHere = JOURNEYS.find((j) => openRegions.some((r) => r.key === j.opens));
    const endsHere = JOURNEYS.find((j) => openRegions.some((r) => r.key === j.closes));
    if (startsHere) pinned.set(0, startsHere.opens);
    if (endsHere) pinned.set(blocks.length - 1, endsHere.closes);

    const fits = fitRegions(blocks, anchors, openRegions, pinned, taught);
    const from = stretches.length;
    for (const fit of fits) {
      const region = REGIONS.find((r) => r.key === fit.regionKey)!;
      const anchored = anchors.get(region.key) ?? new Set<string>();
      const lesson = opening.get(region.key) ?? [];
      stretches.push({
        region,
        number: from + fit.block + 1,
        words: [...lesson, ...anchorsFirst(blocks[fit.block]!, anchored)],
        openingKeys: new Set(lesson.map((w) => w.import_key)),
        fit,
      });
    }
  } else if (free.length > 0) {
    notes.push(
      `${free.length} word(s) are published but not on the path: every place is settled, and ` +
        'a settled place never takes a new word (see src/frozen.ts). They go on the path when ' +
        'a new region or journey is added.',
    );
  }

  // --- write it onto the words ---------------------------------------------

  let position = 0;
  const regions: SeedRegion[] = [];

  for (const stretch of stretches) {
    const { region, number, words, openingKeys, fit } = stretch;
    const anchored = anchors.get(region.key) ?? new Set<string>();
    const lesson = opening.get(region.key) ?? [];

    for (const word of words) {
      word.section = 'journey';
      word.region = region.key;
      word.region_number = number;
      word.unit_number = number;
      word.unit_name_en = region.name_en;
      word.unit_name_bn = region.name_bn;
      word.sort_order = ++position;
      word.sources.region =
        `${stamp('corpus')} / ${stamp('tanzil')} — taught at ${region.name_en} ` +
        (openingKeys.has(word.import_key)
          ? `in the place's own opening lesson: the corpus puts this word in ` +
            `${region.anchors.map(describeRange).join(', ')}, and in few of the journey's ` +
            `other places`
          : anchored.has(word.import_key)
            ? `because the corpus puts this word in its anchor ayahs ` +
              `(${region.anchors.map(describeRange).join(', ')})`
            : `because its place in the learning order falls in that stretch of the path; ` +
              `the place was chosen for the words around it`) +
        (fit
          ? ''
          : `; the path was settled on ${frozen!.frozen_at.slice(0, 10)} and does not move`);
    }

    // For a settled stretch there is no fresh match to quote, so what it holds
    // of its own anchor vocabulary is counted from the words themselves.
    const here = words.filter((word) => anchored.has(word.import_key)).length;
    const reach = [...anchored].filter((key) => byKey.has(key)).length;

    regions.push({
      key: region.key,
      number,
      name_en: region.name_en,
      name_bn: region.name_bn,
      about_en: region.about_en,
      about_bn: region.about_bn,
      anchor_ayahs: region.anchors,
      theme: region.theme,
      words: words.length,
      journey: region.journey,
      anchor_matched: fit ? fit.matched + lesson.length : here,
      anchor_available: fit ? fit.available : reach,
      sources: {
        anchor_ayahs: `${stamp('tanzil')} — ${region.anchors.map(describeRange).join(', ')}`,
        opening_lesson:
          `${stamp('corpus')} — ${lesson.length} words the corpus puts in these ayahs and in ` +
          "few of the journey's other places, taught as this place's first lesson: " +
          lesson.map((w) => w.arabic).join(' '),
        fit: fit
          ? `${stamp('corpus')} — of the ${fit.available} words the course teaches that stand ` +
            `in these ayahs, ${fit.matched + lesson.length} are taught here ` +
            `(the rest of the stretch matched this place at ${Math.round(fit.share * 100)}% of ` +
            'its weighted anchor vocabulary); past the opening lesson the words were not moved ' +
            'to suit the place'
          : `${stamp('corpus')} — settled on ${frozen!.frozen_at.slice(0, 10)} and authored ` +
            `since: ${here} of the ${reach} words the course teaches that stand in these ayahs ` +
            'are taught here. Nothing on this stretch moves again, because learners have ' +
            'walked it (see src/frozen.ts).',
      },
    });
  }

  const words = [...taught].sort((a, b) => a.sort_order - b.sort_order);

  const count = (type: string) => words.filter((w) => w.word_type === type).length;
  notes.push(
    `The journey: ${words.length} words in ${regions.length} regions, one continuous path of ` +
      `${Math.ceil(words.length / WORDS_PER_LESSON)} lessons. No levels, no units.`,
  );
  notes.push(
    `  word kinds, interleaved so no stretch is all particles: ` +
      `${count('particle') + count('pronoun')} particles and pronouns, ${count('noun')} nouns, ` +
      `${count('verb')} verbs, ${count('other')} other.`,
  );
  for (const region of regions) {
    notes.push(
      `  ${String(region.number).padStart(2)}. ${region.name_en.padEnd(26)} ` +
        `${String(region.words).padStart(3)} words, ` +
        `${region.anchor_matched} of its ${region.anchor_available} anchor words here`,
    );
  }
  notes.push(
    `Subjects: ${words.filter((w) => w.subject_source === 'corpus').length} from the Corpus ` +
      `ontology, ${words.filter((w) => w.subject_source === 'suggested').length} suggested from ` +
      'the meaning. None is confirmed; an expert settles them in the portal. They no longer ' +
      'group the path — the regions do — but the root book and the portal still sort by them.',
  );
  if (added.length > 0) {
    notes.push(
      `Brought in to fill thin subjects: ${added.length} — ${added.map((w) => w.arabic).join(' ')}`,
    );
    notes.push(
      `Least frequent everyday words set aside to make room: ${dropped.length} — ` +
        dropped.map((w) => w.arabic).join(' '),
    );
  }

  return { words, regions, notes };
}

/** "96:1–5", or "9:40" where the range is one ayah. */
function describeRange(range: AyahRange): string {
  return range.first === range.last
    ? `${range.surah}:${range.first}`
    : `${range.surah}:${range.first}–${range.last}`;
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

/**
 * The example ayah with its translations attached.
 *
 * A translation is taken only where the source has that exact ayah. A missing
 * one leaves the field empty and the card shows the Arabic alone.
 */
function describeExample(
  example: {
    surah: number;
    ayah: number;
    wordPosition: number;
    text: string;
    surfaceForm: string;
    match: FormMatch;
  },
  ayahEn: { translations: Map<string, string> },
  ayahBn: { translations: Map<string, string> },
): SeedExample {
  const key = `${example.surah}:${example.ayah}`;
  const translationEn = ayahEn.translations.get(key) ?? null;
  const translationBn = ayahBn.translations.get(key) ?? null;

  const used: string[] = [];
  if (translationBn) used.push(stamp('qulAyahBn'));
  if (translationEn) used.push(stamp('qulAyahEn'));

  return {
    surah: example.surah,
    ayah: example.ayah,
    word_position: example.wordPosition,
    arabic_text: example.text,
    surface_form: example.surfaceForm,
    form_match: example.match,
    translation_bn: translationBn,
    translation_en: translationEn,
    translation_source: used.length > 0 ? used.join(' / ') : null,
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
  lines.push('The journey — one path, no levels or units:');
  for (const region of dataset.regions) {
    const mine = level1.filter((w) => w.region === region.key);
    const first = mine[0];
    lines.push(
      `  ${String(region.number).padStart(2)}. ${region.name_en.padEnd(26)} ` +
        `${region.name_bn.padEnd(22)} ${String(mine.length).padStart(3)} words, ` +
        `lessons ${Math.floor((first?.sort_order ?? 1) / 5) + 1}–` +
        `${Math.ceil((mine.at(-1)?.sort_order ?? 1) / 5)}, ` +
        `anchors ${region.anchor_ayahs.map((a) => (a.first === a.last ? `${a.surah}:${a.first}` : `${a.surah}:${a.first}-${a.last}`)).join(' ')} ` +
        `(${region.anchor_matched}/${region.anchor_available} of its words taught here)`,
    );
    lines.push(
      `      opens on ${mine
        .slice(0, 6)
        .map((w) => w.arabic)
        .join(' ')}`,
    );
  }

  lines.push('');
  lines.push('Subjects:');
  for (const subject of SUBJECTS) {
    const mine = level1.filter((w) => w.subject === subject.key);
    if (mine.length === 0) continue;
    const corpus = mine.filter((w) => w.subject_source === 'corpus').length;
    lines.push(
      `  ${subject.name_en.padEnd(32)} ${String(mine.length).padStart(3)}` +
        (corpus > 0 ? `  (${corpus} from the Corpus ontology)` : ''),
    );
  }

  lines.push('');
  lines.push(`Taught words — ${level1.length}, published:`);
  lines.push(`  meaning_bn empty:  ${empty(level1, (w) => w.meaning_bn)}`);
  lines.push(`  meaning_en empty:  ${empty(level1, (w) => w.meaning_en)}`);
  lines.push(`  root empty:        ${empty(level1, (w) => w.root)}`);
  lines.push(`  example empty:     ${empty(level1, (w) => w.example)}`);
  lines.push(
    `  translit_en empty: ${empty(level1, (w) => w.translit_en)} ` +
      '(no verse writes those words as the card does)',
  );
  lines.push(
    `  meaning taken from the word's own form: ${level1.filter((w) => w.from_card_form).length}, ` +
      `from its other forms: ${level1.filter((w) => !w.from_card_form).length}`,
  );
  lines.push(`  translit_bn empty: ${level1.length} (no Bangla source exists)`);
  lines.push(
    `  example translation empty: bn ${empty(level1, (w) => w.example?.translation_bn)}, ` +
      `en ${empty(level1, (w) => w.example?.translation_en)}`,
  );
  const byMatch = (words: SeedWord[], match: FormMatch) =>
    words.filter((w) => w.audio?.match === match).length;
  lines.push(
    `  audio read from the card's own form: ${byMatch(level1, 'exact')} exactly, ` +
      `${byMatch(level1, 'case-ending')} differing only in the case ending, ` +
      `${byMatch(level1, 'closest')} closest-form only (flagged), ` +
      `${empty(level1, (w) => w.audio)} with no verse to read from`,
  );
  lines.push('  audio files stored: 0 (re-hosting not permitted; streamed at play)');
  const exampleShows = (words: SeedWord[], match: FormMatch) =>
    words.filter((w) => w.example?.form_match === match).length;
  lines.push(
    `  example shows the card's word: ${exampleShows(level1, 'exact')} exactly, ` +
      `${exampleShows(level1, 'case-ending')} with a different case ending, ` +
      `${exampleShows(level1, 'closest')} only in another form (the card says so)`,
  );
  lines.push(
    `  flagged, meaning agreement under ${Math.round(AGREEMENT_THRESHOLD * 100)}%: ` +
      `${level1.filter((w) => w.low_agreement).length}`,
  );
  lines.push(`  flagged, harakat:  ${level1.filter((w) => w.harakat_warning).length}`);

  lines.push('');
  lines.push(`Building blocks — ${blocks.length} words, unpublished:`);
  lines.push(`  all awaiting an expert to write their meanings`);

  lines.push('');
  lines.push(
    `Surah names — ${dataset.surahs.length} imported, ` +
      `${dataset.surahs.filter((s) => s.name_simple).length} with a Latin name, ` +
      '0 with a Bangla name (no source; experts fill name_bn in the portal).',
  );

  const moved = movedAudio(dataset).filter((row) => row.set === 'level-1');
  lines.push('');
  lines.push(
    `Audio moved off the example position — ${moved.length} of ${level1.length} Level 1 words:`,
  );
  for (const row of moved) {
    lines.push(
      `  ${row.arabic}: was ${row.from} (${row.wasForm}) -> now ${row.to} ` +
        `(${row.nowForm}, ${row.match})`,
    );
  }

  lines.push('');
  lines.push(`Variant forms — ${variants.length} words, unpublished:`);
  for (const variant of variants) {
    lines.push(`  ${variant.arabic} (${variant.quran_count}) — awaiting a merge decision`);
  }

  return lines;
}

/** A word whose recitation is not read from its example ayah, and why. */
export interface MovedAudio {
  set: WordSet;
  arabic: string;
  from: string;
  wasForm: string;
  to: string;
  nowForm: string;
  match: FormMatch;
}

/**
 * Every word whose audio now comes from somewhere other than its example.
 *
 * This is the list of words a learner would previously have heard wrongly: the
 * example's position held an inflected form, and that is what played.
 */
export function movedAudio(dataset: Dataset): MovedAudio[] {
  const moved: MovedAudio[] = [];
  for (const word of dataset.words) {
    const { audio, example } = word;
    if (!audio || !example) continue;
    const same =
      audio.surah === example.surah &&
      audio.ayah === example.ayah &&
      audio.word_position === example.word_position;
    if (same) continue;
    moved.push({
      set: word.set,
      arabic: word.arabic,
      from: `${example.surah}:${example.ayah} w${example.word_position}`,
      wasForm: example.surface_form,
      to: `${audio.surah}:${audio.ayah} w${audio.word_position}`,
      nowForm: audio.surface_form,
      match: audio.match,
    });
  }
  return moved;
}
