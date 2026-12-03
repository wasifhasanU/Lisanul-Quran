/**
 * What the import must not touch.
 *
 * The import is re-run whenever the sources change or the course is
 * rearranged, and it writes every word it produces. Experts work in the same
 * rows. Without a rule, the next import would quietly undo an evening's work
 * by a hafiz — the worst thing this project could do to the people it depends
 * on.
 *
 * So a field is left alone when any of these is true:
 *
 *   - a person changed it. Every update to a word writes a row to
 *     `word_history` with `changed_by` set to whoever made it; the import runs
 *     with the service key and has no user, so its own rows have no author.
 *     A field that differs across a row with an author was edited by a person.
 *   - the word is marked `expert_reviewed`. Someone has read the whole card
 *     and vouched for it, so none of its content is the import's to replace.
 *   - the subject is confirmed, which protects the subject and its source.
 *
 * What the import still owns is where a word sits — its unit and its order in
 * the course — because that is the course's shape rather than the word's
 * content, and the portal does not offer to change it.
 */

/** Columns the import would write that belong to the word, not to the course. */
export const CONTENT_FIELDS = [
  'arabic',
  'root',
  'word_type',
  'meaning_bn',
  'meaning_en',
  'translit_bn',
  'translit_en',
  'quran_count',
  'expert_note',
  'subject',
  'subject_source',
  'audio_surah',
  'audio_ayah',
  'audio_word_position',
  'audio_form',
  'audio_match',
  'status',
  'sources',
] as const;

/** One row of the audit trail, as the import reads it back. */
export interface HistoryRow {
  word_id: string;
  /** Null when the import made the change; set when a person did. */
  changed_by: string | null;
  old_row: Record<string, unknown> | null;
  new_row: Record<string, unknown> | null;
}

export interface WordState {
  expert_reviewed?: boolean | null;
  subject_confirmed?: boolean | null;
}

/** The fields a person has changed on each word, from the audit trail. */
export function editedByHand(history: readonly HistoryRow[]): Map<string, Set<string>> {
  const byWord = new Map<string, Set<string>>();

  for (const row of history) {
    if (!row.changed_by) continue;
    const before = row.old_row ?? {};
    const after = row.new_row ?? {};

    const fields = byWord.get(row.word_id) ?? new Set<string>();
    for (const field of new Set([...Object.keys(before), ...Object.keys(after)])) {
      if (JSON.stringify(before[field]) !== JSON.stringify(after[field])) fields.add(field);
    }
    byWord.set(row.word_id, fields);
  }

  return byWord;
}

/**
 * The fields this import must leave as they are for one word.
 *
 * `updated_at` and the other columns a trigger maintains are not worth
 * reporting: the import never sends them.
 */
export function protectedFields(state: WordState, edited: ReadonlySet<string>): Set<string> {
  const keep = new Set<string>();

  // A reviewed word's content is the expert's, all of it.
  if (state.expert_reviewed) for (const field of CONTENT_FIELDS) keep.add(field);

  // A confirmed subject stays, even on a word nobody has reviewed yet.
  if (state.subject_confirmed) {
    keep.add('subject');
    keep.add('subject_source');
  }

  for (const field of edited) if (field !== 'updated_at') keep.add(field);

  // Provenance describes the values it was written beside. Where a person has
  // changed one of those values, `sources` would claim a source said
  // something it did not, so it stays as it is too.
  if ([...keep].some((field) => field !== 'sources' && field !== 'status')) keep.add('sources');

  return keep;
}

/** A row to write with the protected fields taken out of it. */
export function withoutProtected<T extends Record<string, unknown>>(
  row: T,
  keep: ReadonlySet<string>,
): Partial<T> {
  return Object.fromEntries(
    Object.entries(row).filter(([field]) => !keep.has(field)),
  ) as Partial<T>;
}
