import type { LEVEL_KINDS, LOCALES, USER_ROLES, WORD_STATUSES, WORD_TYPES } from './constants.js';

export type UserRole = (typeof USER_ROLES)[number];
export type WordStatus = (typeof WORD_STATUSES)[number];
export type WordType = (typeof WORD_TYPES)[number];
export type LevelKind = (typeof LEVEL_KINDS)[number];
export type Locale = (typeof LOCALES)[number];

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
  quran_count: number | null;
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
