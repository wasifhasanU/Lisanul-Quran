import type { FormMatch } from './arabic.js';
import type { AyahRange, Region } from './regions.js';
import type { SubjectSource } from './course.js';
import type {
  CONTENT_STATUSES,
  HERO_TRAITS,
  LEVEL_KINDS,
  LOCALES,
  USER_ROLES,
  WORD_STATUSES,
  WORD_TYPES,
} from './constants.js';

export type UserRole = (typeof USER_ROLES)[number];
export type WordStatus = (typeof WORD_STATUSES)[number];
export type WordType = (typeof WORD_TYPES)[number];
export type LevelKind = (typeof LEVEL_KINDS)[number];
export type ContentStatus = (typeof CONTENT_STATUSES)[number];
export type HeroTrait = (typeof HERO_TRAITS)[number];
export type Locale = (typeof LOCALES)[number];

/** A region's colouring: the glow, the ground and one accent, as hex. */
export type RegionTheme = Region['theme'];

export type Uuid = string;
/** ISO 8601 timestamp string, as returned by PostgREST. */
export type Timestamp = string;

export interface Profile {
  id: Uuid;
  display_name: string | null;
  role: UserRole;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface Level {
  id: Uuid;
  number: number;
  name_bn: string;
  name_en: string;
  kind: LevelKind;
  sort_order: number;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface Unit {
  id: Uuid;
  level_id: Uuid;
  number: number;
  title_bn: string;
  title_en: string;
  sort_order: number;
  created_at: Timestamp;
  updated_at: Timestamp;
}

/**
 * Where each field of a word came from. Keys are `words` column names,
 * values describe the source (a book, an expert, a dictionary entry).
 * Never populated by generated guesses — see CLAUDE.md.
 */
export type WordSources = Record<string, string>;

/**
 * How closely the recording matches the word on the card: the same three tiers
 * the rest of the app compares written forms with (see arabic.ts). `closest`
 * means no verse writes the word the way the card does, so a learner hears
 * something else and an expert has to settle it.
 */
export type AudioMatch = FormMatch;

export interface Word {
  id: Uuid;
  unit_id: Uuid;
  sort_order: number;
  /** Arabic with full harakat. Never normalised or stripped. */
  arabic: string;
  root: string | null;
  word_type: WordType;
  meaning_bn: string | null;
  meaning_en: string | null;
  translit_bn: string | null;
  translit_en: string | null;
  audio_normal_path: string | null;
  audio_slow_path: string | null;
  /**
   * Where the word itself is recited: a verse that writes it as the card does,
   * which is usually NOT the example ayah — the example is chosen to teach and
   * the word standing in it is normally inflected. Null when no verse writes
   * it, in which case there is nothing to play.
   */
  audio_surah: number | null;
  audio_ayah: number | null;
  audio_word_position: number | null;
  /** The written word at that position — what a learner actually hears. */
  audio_form: string | null;
  audio_match: AudioMatch | null;
  quran_count: number | null;
  /**
   * What the word is about, one of the course subjects, with where that came
   * from. Organisation only — it never affects what the word means — and
   * never confirmed by the import: an expert settles it in the portal.
   */
  subject: string | null;
  subject_source: SubjectSource | null;
  subject_confirmed: boolean;
  /**
   * Which place on the journey this word is taught at — a `regions.key`, or
   * null for a word that is not on the path at all (an attached prefix, a
   * spelling variant, or a word an expert is still writing). Where on the
   * path is `sort_order`, which runs from the first word to the last.
   */
  region: string | null;
  expert_note: string | null;
  status: WordStatus;
  /**
   * True once a hafiz/alem has checked this word's content. Imported seed words
   * start false. Being published does not imply being reviewed — see the
   * 20261126130000 migration.
   */
  expert_reviewed: boolean;
  created_by: Uuid | null;
  reviewed_by: Uuid | null;
  published_at: Timestamp | null;
  created_at: Timestamp;
  updated_at: Timestamp;
  sources: WordSources;
}

export interface WordExample {
  id: Uuid;
  word_id: Uuid;
  surah: number;
  ayah: number;
  word_position: number | null;
  arabic_text: string;
  translation_bn: string | null;
  translation_en: string | null;
  translation_source: string | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

/**
 * A surah's name, so an example can be cited as "Al-Ikhlas 112:2".
 *
 * `name_bn` is nullable because no source names the surahs in Bengali: it is
 * imported empty for an expert to write in the portal, and until one does the
 * app shows `name_simple` to a Bangla learner. Nothing here is transliterated
 * by hand (CLAUDE.md rule 1).
 */
export interface Surah {
  number: number;
  /** Arabic script, as the source gives it. */
  name_arabic: string;
  /** Latin spelling with diacritics, e.g. "Al-'Ikhlāş". */
  name_latin: string;
  /** Plainer Latin spelling, e.g. "Al-Ikhlas". */
  name_simple: string;
  name_bn: string | null;
  sources: WordSources;
  created_at: Timestamp;
  updated_at: Timestamp;
}

/**
 * A region of the journey, as the database holds it.
 *
 * Course structure, readable by everyone: the place, the ayahs it is anchored
 * to and the colours its stretch of the path is drawn in. No Quranic text is
 * stored here — `anchor_ayahs` names verses by number — and nothing here
 * affects what a word means. The learner app falls back to the bundled REGIONS
 * list when it cannot reach the database, so the path still has its names and
 * colours offline (regions.ts).
 */
export interface JourneyRegion {
  key: string;
  /** Which journey this place belongs to, from 1. */
  journey: number;
  /** Where the place comes in the journey, from 1. */
  number: number;
  name_en: string;
  name_bn: string;
  about_en: string;
  about_bn: string;
  anchor_ayahs: AyahRange[];
  theme: RegionTheme;
  /** Where the drawing of this place lives, or null until there is one. */
  background_path: string | null;
  sources: WordSources;
  created_at: Timestamp;
  updated_at: Timestamp;
}

/**
 * The content library: stories, feelings cards and heroes.
 *
 * Three kinds of writing that are not words, sharing one workflow
 * (`draft -> ready_for_review -> published`) and one rule: the learner app
 * reads published rows only, and that is enforced by Row Level Security, not
 * by these types (CLAUDE.md rule 2).
 *
 * Every one of them carries `sources`: an ayah says surah:ayah and keeps the
 * Arabic exactly as Tanzil has it, a hadith names its collection, number and
 * grading, and anything from the seerah names the book or the scholar.
 */
interface ContentRow {
  id: Uuid;
  status: ContentStatus;
  created_by: Uuid | null;
  reviewed_by: Uuid | null;
  published_at: Timestamp | null;
  created_at: Timestamp;
  updated_at: Timestamp;
  sources: WordSources;
}

/** A story from the Quran, the seerah or Islamic history (spec 3.4). */
export interface Story extends ContentRow {
  slug: string;
  title_en: string;
  title_bn: string;
  /** One line, for the shelf. */
  blurb_en: string;
  blurb_bn: string;
  /** The story itself. Paragraphs separated by a blank line. */
  body_en: string;
  body_bn: string;
  /** How long it takes to read. Short, by design. */
  minutes: number | null;
  /** The place that unlocks it, or null when it is open from the start. */
  region: string | null;
  sort_order: number;
  narration_path: string | null;
  illustration_path: string | null;
}

/** An ayah a story quotes, exactly as stored. */
export interface StoryAyah {
  id: Uuid;
  story_id: Uuid;
  surah: number;
  ayah: number;
  /** Arabic with full harakat, from Tanzil. Never normalised. */
  arabic_text: string;
  translation_en: string | null;
  translation_bn: string | null;
  translation_source: string | null;
  sort_order: number;
  created_at: Timestamp;
  updated_at: Timestamp;
}

/** A story with the ayahs it quotes — how the learner app reads one. */
export interface PublishedStory extends Story {
  status: 'published';
  story_ayahs: StoryAyah[];
}

/**
 * A chapter of Hudhud's own journey (spec 3.2).
 *
 * One per place on the path, opened by finishing that place, plus an ending
 * that stays sealed until the whole journey is walked.
 */
export interface Chapter extends ContentRow {
  slug: string;
  /** Where this chapter comes in the story, from 1. */
  number: number;
  /** The place whose completion opens it. Null means open from the start. */
  region: string | null;
  /** The ending. There is only ever one. */
  is_ending: boolean;
  title_en: string;
  title_bn: string;
  /** The scene itself. Paragraphs separated by a blank line. */
  body_en: string;
  body_bn: string;
  scene_path: string | null;
  narration_path: string | null;
}

/** A chapter as the learner app reads one. */
export interface PublishedChapter extends Chapter {
  status: 'published';
}

/** One of the words on the jar. A label, not content (spec 3.5). */
export interface Feeling {
  key: string;
  label_en: string;
  label_bn: string;
  /** A heavy feeling: the card points gently towards someone to talk to. */
  heavy: boolean;
  sort_order: number;
  created_at: Timestamp;
  updated_at: Timestamp;
}

/** What a feeling opens: an ayah, what it teaches, something positive. */
export interface FeelingCard extends ContentRow {
  feeling: string;
  surah: number;
  ayah: number;
  /** Arabic with full harakat, from Tanzil. Never normalised. */
  arabic_text: string;
  translation_en: string;
  translation_bn: string;
  translation_source: string | null;
  lesson_en: string;
  lesson_bn: string;
  comfort_en: string;
  comfort_bn: string;
  sort_order: number;
}

/** Someone a learner is told they remind Hudhud of (spec 3.6). */
export interface Hero extends ContentRow {
  slug: string;
  name_en: string;
  name_bn: string;
  /** When they lived, in words. */
  era_en: string;
  era_bn: string;
  trait: HeroTrait;
  /** The line Hudhud says. */
  because_en: string;
  because_bn: string;
  /** The story behind it, one or two minutes. */
  body_en: string;
  body_bn: string;
  narration_path: string | null;
  illustration_path: string | null;
  sort_order: number;
}

/** A note a reviewer left on a story, a feelings card or a hero. */
export interface ContentComment {
  id: Uuid;
  /** The table the comment is about. */
  kind: 'stories' | 'feeling_cards' | 'heroes' | 'chapters';
  target_id: Uuid;
  author_id: Uuid | null;
  body: string;
  created_at: Timestamp;
}

export interface ReviewComment {
  id: Uuid;
  word_id: Uuid;
  author_id: Uuid | null;
  body: string;
  created_at: Timestamp;
}

export interface WordHistoryEntry {
  id: Uuid;
  word_id: Uuid;
  changed_by: Uuid | null;
  changed_at: Timestamp;
  old_row: Record<string, unknown> | null;
  new_row: Record<string, unknown> | null;
}

export interface UserProgress {
  user_id: Uuid;
  word_id: Uuid;
  strength: number;
  due_at: Timestamp | null;
  last_seen_at: Timestamp | null;
  correct_count: number;
  wrong_count: number;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface UserStats {
  user_id: Uuid;
  xp: number;
  current_streak: number;
  longest_streak: number;
  streak_freezes: number;
  daily_goal_minutes: number;
  last_active_date: string | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

/** A published word with its examples — the only shape the learner app reads. */
export interface PublishedWord extends Word {
  status: 'published';
  word_examples: WordExample[];
}
