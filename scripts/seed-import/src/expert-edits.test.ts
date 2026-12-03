import { describe, expect, it } from 'vitest';
import {
  CONTENT_FIELDS,
  editedByHand,
  protectedFields,
  withoutProtected,
  type HistoryRow,
} from './expert-edits.ts';

/**
 * The promise this file holds the import to: an expert's work survives the
 * next import. Everything below is a way of asking that question.
 */

const EXPERT = '00000000-0000-0000-0000-00000000e001';

const change = (
  word: string,
  by: string | null,
  before: Record<string, unknown>,
  after: Record<string, unknown>,
): HistoryRow => ({ word_id: word, changed_by: by, old_row: before, new_row: after });

describe('reading the audit trail', () => {
  it('notices the fields a person changed', () => {
    const edited = editedByHand([
      change(
        'w1',
        EXPERT,
        { meaning_bn: 'পুরোনো', root: 'ق و ل' },
        { meaning_bn: 'নতুন', root: 'ق و ل' },
      ),
    ]);
    expect([...edited.get('w1')!]).toEqual(['meaning_bn']);
  });

  it('ignores what the import itself changed', () => {
    // The import runs with no user, so its rows have no author.
    const edited = editedByHand([change('w1', null, { meaning_en: 'old' }, { meaning_en: 'new' })]);
    expect(edited.has('w1')).toBe(false);
  });

  it('gathers every field across several edits', () => {
    const edited = editedByHand([
      change('w1', EXPERT, { meaning_en: 'a' }, { meaning_en: 'b' }),
      change('w1', null, { translit_en: 'x' }, { translit_en: 'y' }),
      change('w1', EXPERT, { expert_note: null }, { expert_note: 'checked the root' }),
    ]);
    expect([...edited.get('w1')!].sort()).toEqual(['expert_note', 'meaning_en']);
  });

  it('keeps words apart', () => {
    const edited = editedByHand([
      change('w1', EXPERT, { arabic: 'a' }, { arabic: 'b' }),
      change('w2', EXPERT, { root: 'r' }, { root: 's' }),
    ]);
    expect([...edited.get('w1')!]).toEqual(['arabic']);
    expect([...edited.get('w2')!]).toEqual(['root']);
  });
});

describe('what the import may write', () => {
  it('leaves a field a person edited', () => {
    const keep = protectedFields({}, new Set(['meaning_bn']));
    expect(keep.has('meaning_bn')).toBe(true);
    expect(keep.has('meaning_en')).toBe(false);
  });

  it('leaves every part of a word an expert has reviewed', () => {
    const keep = protectedFields({ expert_reviewed: true }, new Set());
    for (const field of CONTENT_FIELDS) expect(keep.has(field)).toBe(true);
  });

  it('leaves a confirmed subject, reviewed or not', () => {
    const keep = protectedFields({ subject_confirmed: true }, new Set());
    expect(keep.has('subject')).toBe(true);
    expect(keep.has('subject_source')).toBe(true);
    // Nothing else is protected by confirming a subject.
    expect(keep.has('meaning_en')).toBe(false);
  });

  it('leaves provenance alone once a value beside it was edited by hand', () => {
    // `sources` says where meaning_en came from; if a person rewrote the
    // meaning, the old provenance must not be written back over their work.
    expect(protectedFields({}, new Set(['meaning_en'])).has('sources')).toBe(true);
  });

  it('writes everything on a word nobody has touched', () => {
    expect(protectedFields({}, new Set()).size).toBe(0);
  });

  it('is not confused by the timestamps a trigger maintains', () => {
    expect(protectedFields({}, new Set(['updated_at'])).size).toBe(0);
  });
});

describe('the row that actually goes to the database', () => {
  const row = {
    arabic: 'قَالَ',
    meaning_bn: 'বলেছে',
    meaning_en: 'He said',
    subject: 'speech',
    unit_id: 'u1',
    sort_order: 7,
  };

  it('drops the protected fields and keeps the rest', () => {
    const written = withoutProtected(row, protectedFields({}, new Set(['meaning_bn'])));
    expect(written).toEqual({
      arabic: 'قَالَ',
      meaning_en: 'He said',
      subject: 'speech',
      unit_id: 'u1',
      sort_order: 7,
    });
  });

  it('still moves a reviewed word to where the course now puts it', () => {
    // Where a word sits is the course's shape, not the word's content.
    const written = withoutProtected(row, protectedFields({ expert_reviewed: true }, new Set()));
    expect(written).toEqual({ unit_id: 'u1', sort_order: 7 });
  });

  it('writes nothing at all when a reviewed word was also edited by hand', () => {
    const keep = protectedFields({ expert_reviewed: true }, new Set(['arabic', 'unit_id']));
    expect(withoutProtected(row, keep)).toEqual({ sort_order: 7 });
  });
});
