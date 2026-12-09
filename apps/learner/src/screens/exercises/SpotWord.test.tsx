import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FIXTURE_WORDS } from '../../data/fixtures.ts';
import type { SpotWordStep } from '../../domain/lesson.ts';
import { SpotWord } from './SpotWord.tsx';

/**
 * Finding a word inside an ayah.
 *
 * The "ayah" here is four development fixture words in a row — they say in
 * their own text that they are not real content, and no Quranic text appears
 * in this file (CLAUDE.md rule 1).
 *
 * What is held in place: the word is lit from behind rather than repainted,
 * so its harakat stay as legible as they were (rule 3); a wrong tap steps
 * back instead of turning red; and the right word is always shown.
 */

const [target, ...others] = FIXTURE_WORDS.slice(0, 4);

const step: SpotWordStep = {
  id: 'lesson-1:spot',
  kind: 'spot-word',
  word: target!,
  tokens: [others[0]!.arabic, target!.arabic, others[1]!.arabic, others[2]!.arabic],
  answerIndex: 1,
  surah: 1,
  ayah: 1,
};

function open(answered: { index: number; correct: boolean } | null = null) {
  const onAnswer = vi.fn();
  render(
    <SpotWord
      step={step}
      language="en"
      showTransliteration
      answered={answered}
      onAnswer={onAnswer}
    />,
  );
  return { onAnswer, user: userEvent.setup({ delay: null }) };
}

describe('spotting the word', () => {
  it('answers with the word that was tapped', async () => {
    const { user, onAnswer } = open();
    await user.click(screen.getByTestId('token-2'));
    expect(onAnswer).toHaveBeenCalledWith(2);
  });

  it('lights the word from behind, keeping its own ink and harakat', () => {
    open({ index: 1, correct: true });
    const found = screen.getByTestId('token-1');
    expect(found.className).toContain('bg-green-soft');
    // Never repainted white on green: the diacritics have to survive.
    expect(found.className).not.toMatch(/text-white/);
    expect(found.textContent).toBe(step.tokens[1]);
  });

  it('shows the right word to somebody who tapped another', () => {
    open({ index: 3, correct: false });
    expect(screen.getByTestId('token-1').className).toContain('bg-green-soft');
    // The one they tapped steps back; nothing is reddened or struck out.
    expect(screen.getByTestId('token-3').className).toContain('opacity');
    expect(screen.getByTestId('token-3').className).not.toMatch(/red|line-through/);
  });

  it('takes no more answers once one has been given', async () => {
    const { user, onAnswer } = open({ index: 1, correct: true });
    await user.click(screen.getByTestId('token-0'));
    expect(onAnswer).not.toHaveBeenCalled();
  });

  it('cites the ayah it is showing', () => {
    open();
    expect(screen.getByTestId('ayah-citation').textContent).toContain('1:1');
  });

  it('shows how the word sounds only when that is asked for', () => {
    const { unmount } = render(
      <SpotWord
        step={step}
        language="en"
        showTransliteration={false}
        answered={null}
        onAnswer={vi.fn()}
      />,
    );
    expect(screen.queryByTestId('transliteration')).toBeNull();
    unmount();

    open();
    expect(screen.getByTestId('transliteration')).toBeTruthy();
  });
});
