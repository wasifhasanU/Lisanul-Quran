import { describe, expect, it } from 'vitest';
import { csvCell, toCsv } from './csv.ts';
import type { Dataset } from './build.ts';

const dataset: Dataset = {
  generated_at: '2026-11-26T00:00:00.000Z',
  import_version: 'seed-v1',
  notes: [],
  regions: [],
  surahs: [],
  words: [
    {
      import_key: 'seed-v1:lemma:{ll~ah:PN',
      set: 'level-1',
      section: 'journey',
      region: 'hira',
      region_number: 1,
      unit_name_en: 'Cave Hira',
      unit_name_bn: 'হেরা গুহা',
      subject: 'allah',
      subject_source: 'corpus' as const,
      status: 'published',
      sort_order: 1,
      unit_number: 1,
      arabic: 'ٱللَّه',
      root: null,
      word_type: 'noun',
      meaning_bn: 'আল্লাহ',
      meaning_en: 'Allah',
      translit_bn: null,
      translit_en: null,
      quran_count: 2265,
      expert_note: null,
      sources: { arabic: 'Corpus' },
      example: null,
      audio: null,
      harakat_warning: null,
      meaning_en_agreement: 0.82,
      translit_en_agreement: 0.71,
      meaning_bn_agreement: 0.77,
      low_agreement: false,
      from_card_form: true,
    },
  ],
};

describe('review sheet', () => {
  it('starts with a UTF-8 BOM so Excel reads Bangla and Arabic correctly', () => {
    expect(toCsv(dataset).startsWith('﻿')).toBe(true);
  });

  it('keeps Bangla and Arabic intact', () => {
    const csv = toCsv(dataset);
    expect(csv).toContain('আল্লাহ');
    expect(csv).toContain('ٱللَّه');
  });

  it('quotes cells containing commas, quotes or newlines', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('one\ntwo')).toBe('"one\ntwo"');
    expect(csvCell('plain')).toBe('plain');
  });

  it('defuses values Excel would treat as a formula', () => {
    expect(csvCell('=1+1')).toBe("'=1+1");
    expect(csvCell('-cmd')).toBe("'-cmd");
    expect(csvCell('@x')).toBe("'@x");
  });

  it('uses CRLF line endings', () => {
    expect(toCsv(dataset)).toContain('\r\n');
  });

  it('reports agreement as a percentage', () => {
    const csv = toCsv(dataset);
    expect(csv).toContain('82%');
    expect(csv).toContain('77%');
  });

  it('writes one row per word plus a header', () => {
    expect(toCsv(dataset).trimEnd().split('\r\n')).toHaveLength(2);
  });

  it("shows where the audio is read from, and says when it is not the card's word", () => {
    const [header, row] = toCsv({
      ...dataset,
      words: [
        {
          ...dataset.words[0]!,
          audio: {
            surah: 2,
            ayah: 30,
            word_position: 2,
            surface_form: 'ٱللَّه',
            match: 'closest',
          },
        },
      ],
    })
      .trimEnd()
      .split('\r\n');

    expect(header).toContain('audio_word_position');
    expect(header).toContain('audio_matches_card');
    expect(row).toContain('closest');
  });

  it('says plainly when no verse writes the word as the card does', () => {
    expect(toCsv(dataset)).toContain('no verse writes this word');
  });
});
