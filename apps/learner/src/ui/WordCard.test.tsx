import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { Surah } from '@lisanul/shared';
import { FIXTURE_WORDS } from '../data/fixtures.ts';
import type { LearnerWord } from '../data/types.ts';
import { WordCard } from './WordCard.tsx';

const word = (overrides: Partial<LearnerWord> = {}): LearnerWord => ({
  ...FIXTURE_WORDS[0]!,
  examples: [],
  ...overrides,
});

describe('the root chip', () => {
  it('says what it is, in the learner’s language', () => {
    const { unmount } = render(
      <WordCard word={word({ root: 'ج ر ب' })} language="en" showTransliteration />,
    );
    expect(screen.getByTestId('root-chip').textContent).toContain('Root');
    unmount();

    render(<WordCard word={word({ root: 'ج ر ب' })} language="bn" showTransliteration />);
    expect(screen.getByTestId('root-chip').textContent).toContain('মূল');
  });

  it('renders the root in the Quran font, larger than its label', () => {
    render(<WordCard word={word({ root: 'ج ر ب' })} language="en" showTransliteration />);
    const arabic = screen.getByTestId('root-chip').querySelector('[lang="ar"]');
    expect(arabic?.textContent).toBe('ج ر ب');
    // Never a system font for Arabic (CLAUDE.md rule 3), and never at the
    // chip's own 11px, where the harakat vanish.
    expect(arabic?.className).toContain('font-quran');
    expect(arabic?.className).toContain('text-base');
  });

  it('shows no chip at all when the corpus gave no root', () => {
    render(<WordCard word={word({ root: null })} language="en" showTransliteration />);
    expect(screen.queryByTestId('root-chip')).toBeNull();
  });
});

const example = {
  id: 'ex-1',
  word_id: 'w-1',
  surah: 112,
  ayah: 2,
  word_position: 1,
  arabic_text: 'ٱللَّهُ ٱلصَّمَدُ',
  translation_bn: 'আল্লাহ অমুখাপেক্ষী।',
  translation_en: 'Allah, the Eternal Refuge.',
  translation_source: 'test',
  created_at: '2026-12-02T00:00:00.000Z',
  updated_at: '2026-12-02T00:00:00.000Z',
};

const surahs = (name_bn: string | null = null) =>
  new Map<number, Surah>([
    [
      112,
      {
        number: 112,
        name_arabic: 'الإخلاص',
        name_latin: "Al-'Ikhlāş",
        name_simple: 'Al-Ikhlas',
        name_bn,
        sources: {},
        created_at: '2026-12-02T00:00:00.000Z',
        updated_at: '2026-12-02T00:00:00.000Z',
      },
    ],
  ]);

describe('transliteration', () => {
  const sounded = word({ translit_en: 'allāhu', translit_bn: null });

  it('shows under the Arabic for an English learner', () => {
    render(<WordCard word={sounded} language="en" showTransliteration />);
    expect(screen.getByTestId('transliteration').textContent).toBe('allāhu');
  });

  it('shows the English one to a Bangla learner, because no Bangla source exists', () => {
    render(<WordCard word={sounded} language="bn" showTransliteration />);
    expect(screen.getByTestId('transliteration').textContent).toBe('allāhu');
  });

  it('prefers a Bangla transliteration if an expert ever writes one', () => {
    render(
      <WordCard
        word={word({ translit_en: 'allāhu', translit_bn: 'আল্লাহু' })}
        language="bn"
        showTransliteration
      />,
    );
    expect(screen.getByTestId('transliteration').textContent).toBe('আল্লাহু');
  });

  it('respects the show/hide setting', () => {
    render(<WordCard word={sounded} language="en" showTransliteration={false} />);
    expect(screen.queryByTestId('transliteration')).toBeNull();
  });

  it('shows nothing at all when no source gave one', () => {
    render(
      <WordCard
        word={word({ translit_en: null, translit_bn: null })}
        language="en"
        showTransliteration
      />,
    );
    expect(screen.queryByTestId('transliteration')).toBeNull();
  });
});

describe('the example ayah', () => {
  const cited = word({ examples: [example] });

  it('cites the surah by name and shows the English translation', () => {
    render(<WordCard word={cited} language="en" showTransliteration surahs={surahs()} />);
    expect(screen.getByTestId('ayah-citation').textContent).toBe('Al-Ikhlas 112:2');
    expect(screen.getByText('Allah, the Eternal Refuge.')).toBeTruthy();
  });

  it('shows the Bangla translation and Bangla digits in Bangla', () => {
    render(<WordCard word={cited} language="bn" showTransliteration surahs={surahs()} />);
    // The name is still Latin: no source names the surahs in Bangla yet.
    expect(screen.getByTestId('ayah-citation').textContent).toBe('Al-Ikhlas ১১২:২');
    expect(screen.getByText('আল্লাহ অমুখাপেক্ষী।')).toBeTruthy();
  });

  it('uses the Bangla surah name once an expert has written it', () => {
    render(<WordCard word={cited} language="bn" showTransliteration surahs={surahs('আল-ইখলাস')} />);
    expect(screen.getByTestId('ayah-citation').textContent).toBe('আল-ইখলাস ১১২:২');
  });

  it('falls back to the number when no names have been loaded', () => {
    render(<WordCard word={cited} language="en" showTransliteration />);
    expect(screen.getByTestId('ayah-citation').textContent).toBe('Surah 112:2');
  });

  it('shows no translation line when the source has none for that ayah', () => {
    render(
      <WordCard
        word={word({ examples: [{ ...example, translation_en: null }] })}
        language="en"
        showTransliteration
        surahs={surahs()}
      />,
    );
    expect(screen.queryByText('Allah, the Eternal Refuge.')).toBeNull();
    expect(screen.getByTestId('ayah-citation').textContent).toBe('Al-Ikhlas 112:2');
  });
});

describe('the word-type chip', () => {
  it('names the kind of word in English', () => {
    render(<WordCard word={word({ word_type: 'verb' })} language="en" showTransliteration />);
    expect(screen.getByTestId('word-type-chip').textContent).toBe('verb');
  });

  it('names it in Bangla for a Bangla learner', () => {
    const { unmount } = render(
      <WordCard word={word({ word_type: 'verb' })} language="bn" showTransliteration />,
    );
    expect(screen.getByTestId('word-type-chip').textContent).toBe('ক্রিয়া');
    unmount();

    render(<WordCard word={word({ word_type: 'particle' })} language="bn" showTransliteration />);
    // No Latin word is left on a Bangla card.
    expect(screen.getByTestId('word-type-chip').textContent).toBe('অব্যয়');
  });
});

describe('when the ayah writes the word in another form', () => {
  // The marker word تَجْرِبَة, bare, with a case ending, and as a plural.
  const CARD = 'تَجْرِبَة';
  const shown = (text: string) =>
    word({ arabic: CARD, examples: [{ ...example, arabic_text: text, word_position: 1 }] });

  it('says which form is standing there', () => {
    render(<WordCard word={shown('تَجَارِب وَاحِد')} language="en" showTransliteration />);
    const note = screen.getByTestId('example-form-note');
    expect(note.textContent).toContain('Here:');
    expect(note.textContent).toContain('تَجَارِب');
    // The Arabic in the note is set in the Quran font, like all Arabic.
    expect(note.querySelector('[lang="ar"]')?.className).toContain('font-quran');
  });

  it('says it in Bangla too', () => {
    render(<WordCard word={shown('تَجَارِب وَاحِد')} language="bn" showTransliteration />);
    expect(screen.getByTestId('example-form-note').textContent).toContain('এখানে:');
  });

  it('says nothing when the ayah writes the word as the card does', () => {
    render(<WordCard word={shown(`${CARD} وَاحِد`)} language="en" showTransliteration />);
    expect(screen.queryByTestId('example-form-note')).toBeNull();
  });

  it('says nothing about a final case vowel, which is the same word', () => {
    render(<WordCard word={shown('تَجْرِبَةٌ وَاحِد')} language="en" showTransliteration />);
    expect(screen.queryByTestId('example-form-note')).toBeNull();
  });
});
