import { describe, expect, it } from 'vitest';
import {
  ayahFor,
  giftsFor,
  LESSONS_PER_AYAH_CARD,
  LESSONS_PER_WALLPAPER,
  PLACES_PER_GIVEAWAY,
  litTokens,
  newestFirst,
  passport,
  type Finished,
} from './gifts.ts';
import type { LearnerWord } from '../data/types.ts';

/**
 * The Arabic in this file is from Al-Fatihah 1:1 and Al-Ikhlas 112:1, split as
 * the app splits it. It is here as a fixture for the highlighting rules, not as
 * lesson content, and nothing in these tests writes or alters Quranic text
 * (CLAUDE.md rule 1).
 */
const BISMILLAH = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';

const word = (id: string, arabic: string, examples: LearnerWord['examples'] = []): LearnerWord =>
  ({
    id,
    arabic,
    transliteration: null,
    word_type: 'noun',
    root: null,
    quran_count: 1,
    sort_order: 0,
    region: 'hira',
    meanings: [{ language: 'en', meaning: 'x', notes: null }],
    examples,
    audio_url: null,
  }) as unknown as LearnerWord;

const example = (
  surah: number,
  ayah: number,
  text: string,
  position: number | null = null,
): LearnerWord['examples'][number] =>
  ({
    surah,
    ayah,
    arabic_text: text,
    word_position: position,
    translation_en: null,
    translation_bn: null,
  }) as unknown as LearnerWord['examples'][number];

const finished = (patch: Partial<Finished> = {}): Finished => ({
  lessonId: 'region-hira-lesson-1',
  lessonNumber: 1,
  words: [],
  region: 'hira',
  regionName: { en: 'Cave Hira', bn: 'হেরা গুহা' },
  leftTheRegion: false,
  regionNumber: 1,
  regionsInAll: 14,
  perfect: false,
  ...patch,
});

const now = new Date('2026-12-08T09:00:00Z');

describe('what a lesson earns', () => {
  it('gives nothing for an ordinary lesson', () => {
    expect(giftsFor(finished({ lessonNumber: 2 }), now)).toEqual([]);
  });

  it('gives a souvenir, a feather and a certificate for walking out of a place', () => {
    const gifts = giftsFor(finished({ lessonNumber: 7, leftTheRegion: true }), now);
    expect(gifts.map((gift) => gift.kind)).toEqual(['souvenir', 'feather', 'certificate']);
    expect(gifts[0]!.id).toBe('souvenir-hira');
    expect(gifts[0]!.because.en).toContain('Cave Hira');
    expect(gifts[0]!.because.bn).toContain('হেরা গুহা');
  });

  it('puts the souvenir first, so that is the one the end of a lesson shows', () => {
    // The screen shows gifts[0] and counts the rest. A stamp for the place is
    // the right thing to hold up there; a certificate is a sheet of paper and
    // waits in the vault, where it can be printed.
    const gifts = giftsFor(finished({ leftTheRegion: true }), now);
    expect(gifts[0]!.kind).toBe('souvenir');
  });

  it('names a gift after what earned it, so it is never given twice', () => {
    const once = giftsFor(finished({ leftTheRegion: true }), now);
    const twice = giftsFor(finished({ leftTheRegion: true }), new Date('2027-01-01T00:00:00Z'));
    expect(once.map((gift) => gift.id)).toEqual(twice.map((gift) => gift.id));
  });

  it('gives an ayah card every fifth lesson', () => {
    const words = [word('w1', 'ٱللَّهِ', [example(1, 1, BISMILLAH, 2)])];
    const gifts = giftsFor(finished({ lessonNumber: LESSONS_PER_AYAH_CARD, words }), now);
    expect(gifts.map((gift) => gift.kind)).toEqual(['ayah-card']);
    expect(gifts[0]!.ayah).toEqual({ surah: 1, ayah: 1, text: BISMILLAH });
  });

  it('gives no ayah card when no word of the lesson has an example', () => {
    const gifts = giftsFor(
      finished({ lessonNumber: LESSONS_PER_AYAH_CARD, words: [word('w1', 'ٱللَّهِ')] }),
      now,
    );
    expect(gifts).toEqual([]);
  });

  it('gives the certificate for the place, and names it after the place', () => {
    const gifts = giftsFor(finished({ leftTheRegion: true }), now);
    const certificate = gifts.find((gift) => gift.kind === 'certificate');
    expect(certificate?.id).toBe('certificate-hira');
    expect(certificate?.because.en).toContain('Cave Hira');
  });

  it('gives one certificate for the whole journey at the very last place', () => {
    const gifts = giftsFor(
      finished({ leftTheRegion: true, regionNumber: 14, regionsInAll: 14 }),
      now,
    );
    const certificate = gifts.find((gift) => gift.kind === 'certificate');
    expect(certificate?.id).toBe('certificate-journey');
    expect(certificate?.because.en).toContain('whole journey');
  });

  it('writes the name in calligraphy once, halfway along', () => {
    const halfway = giftsFor(
      finished({ leftTheRegion: true, regionNumber: 7, regionsInAll: 14 }),
      now,
    );
    expect(halfway.map((gift) => gift.id)).toContain('name-in-calligraphy');

    for (const regionNumber of [1, 6, 8, 14]) {
      const other = giftsFor(
        finished({ leftTheRegion: true, regionNumber, regionsInAll: 14 }),
        now,
      );
      expect(other.map((gift) => gift.id)).not.toContain('name-in-calligraphy');
    }
  });

  it('finds a halfway point in a journey of any length, and none in a journey of one', () => {
    const half = (regionsInAll: number) =>
      [...Array(regionsInAll).keys()]
        .map((index) => index + 1)
        .filter((regionNumber) =>
          giftsFor(finished({ leftTheRegion: true, regionNumber, regionsInAll }), now).some(
            (gift) => gift.kind === 'name',
          ),
        );
    expect(half(1)).toEqual([]);
    expect(half(2)).toEqual([1]);
    expect(half(9)).toEqual([5]);
    expect(half(14)).toEqual([7]);
  });

  it('gives neither a certificate nor a name while a place is unfinished', () => {
    const gifts = giftsFor(finished({ lessonNumber: 7, regionNumber: 7 }), now);
    expect(gifts).toEqual([]);
  });

  it('gives a wallpaper far less often', () => {
    const words = [word('w1', 'ٱللَّهِ', [example(1, 1, BISMILLAH, 2)])];
    const gifts = giftsFor(finished({ lessonNumber: LESSONS_PER_WALLPAPER, words }), now);
    expect(gifts.map((gift) => gift.kind)).toEqual(['ayah-card', 'wallpaper']);
  });
});

describe('the ayah on a card', () => {
  it('takes the shortest ayah already stored against a word of the lesson', () => {
    const long = 'قُلْ هُوَ ٱللَّهُ أَحَدٌ وَٱلْعَصْرِ وَٱلْفَجْرِ';
    const words = [
      word('w1', 'ٱللَّهُ', [example(1, 1, long)]),
      word('w2', 'هُوَ', [example(112, 1, 'قُلْ هُوَ ٱللَّهُ أَحَدٌ')]),
    ];
    expect(ayahFor(words)?.surah).toBe(112);
  });

  it('has nothing to show when nothing is stored', () => {
    expect(ayahFor([word('w1', 'ٱللَّهُ')])).toBeNull();
  });
});

describe('lighting the words just learned', () => {
  const ayah = { surah: 1, ayah: 1, text: BISMILLAH };

  it('lights the word at the position the example records', () => {
    const words = [word('w1', 'ٱللَّهِ', [example(1, 1, BISMILLAH, 2)])];
    const { tokens, lit } = litTokens(ayah, words);
    expect(tokens).toHaveLength(4);
    expect([...lit]).toEqual([1]);
  });

  it('lights a word that reads the same even without a position', () => {
    const words = [word('w1', 'ٱلرَّحِيمِ')];
    expect([...litTokens(ayah, words).lit]).toEqual([3]);
  });

  it('leaves a form it cannot recognise dark rather than guessing', () => {
    // ٱلرَّحْمَة does not stand in this ayah; ٱلرَّحْمَٰن does. Lighting the
    // latter for the former would teach the learner something untrue.
    const words = [word('w1', 'ٱلرَّحْمَة')];
    expect([...litTokens(ayah, words).lit]).toEqual([]);
  });

  it('ignores an example from a different ayah', () => {
    const words = [word('w1', 'قُلْ', [example(112, 1, 'قُلْ هُوَ ٱللَّهُ أَحَدٌ', 1)])];
    expect([...litTokens(ayah, words).lit]).toEqual([]);
  });
});

describe('the passport', () => {
  const places = [{ key: 'hira' }, { key: 'thawr' }, { key: 'kaaba' }];

  it('has a page for every place, stamped or not', () => {
    const [souvenir] = giftsFor(finished({ leftTheRegion: true, region: 'thawr' }), now);
    const stamps = passport(places, [souvenir!]);
    expect(stamps.map((stamp) => stamp.region.key)).toEqual(['hira', 'thawr', 'kaaba']);
    expect(stamps.filter((stamp) => stamp.gift).map((stamp) => stamp.region.key)).toEqual([
      'thawr',
    ]);
  });

  it('is stamped by souvenirs alone, not by every gift', () => {
    const words = [word('w1', 'ٱللَّهِ', [example(1, 1, BISMILLAH, 2)])];
    const gifts = giftsFor(finished({ lessonNumber: 5, region: 'hira', words }), now);
    expect(passport(places, gifts).every((stamp) => stamp.gift === null)).toBe(true);
  });
});

describe('the vault', () => {
  it('reads newest first', () => {
    const early = giftsFor(finished({ leftTheRegion: true, region: 'hira' }), now);
    const later = giftsFor(
      finished({ leftTheRegion: true, region: 'thawr' }),
      new Date('2026-12-20T09:00:00Z'),
    );
    const order = newestFirst([...early, ...later]).map((gift) => gift.region);
    expect(order[0]).toBe('thawr');
  });
});

describe('something to give away', () => {
  const withAyah = (patch: Partial<Finished>) =>
    finished({
      leftTheRegion: true,
      words: [word('w', 'ٱللَّهِ', [example(1, 1, BISMILLAH, 2)])],
      ...patch,
    });

  const kinds = (one: Finished) => giftsFor(one, now).map((gift) => gift.kind);

  it('comes with the second place, and then every third', () => {
    expect(kinds(withAyah({ regionNumber: 2 }))).toContain('to-give');
    expect(kinds(withAyah({ regionNumber: 5 }))).toContain('to-give');
    expect(kinds(withAyah({ regionNumber: 8 }))).toContain('to-give');
    expect(PLACES_PER_GIVEAWAY).toBe(3);
  });

  it('does not come with the places in between', () => {
    expect(kinds(withAyah({ regionNumber: 3 }))).not.toContain('to-give');
    expect(kinds(withAyah({ regionNumber: 4 }))).not.toContain('to-give');
  });

  it('comes only on walking out of a place, never mid-way through one', () => {
    expect(kinds(withAyah({ regionNumber: 2, leftTheRegion: false }))).not.toContain('to-give');
  });

  it('is not given at all where no word of the lesson carries an ayah', () => {
    // There would be nothing on the card, and an empty card is worse than
    // none: no ayah is ever written to fill one (CLAUDE.md rule 1).
    expect(kinds(finished({ leftTheRegion: true, regionNumber: 2, words: [] }))).not.toContain(
      'to-give',
    );
  });

  it('carries the ayah and the words that were just learned', () => {
    const one = giftsFor(withAyah({ regionNumber: 2 }), now).find(
      (gift) => gift.kind === 'to-give',
    )!;
    expect(one.ayah?.text).toBe(BISMILLAH);
    expect(one.wordIds).toEqual(['w']);
    expect(one.id).toBe('to-give-hira');
  });
});
