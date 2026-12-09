import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FIXTURE_WORDS } from '../../data/fixtures.ts';
import type { FlashcardStep } from '../../domain/lesson.ts';
import { Flashcard } from './Flashcard.tsx';

/**
 * The flashcard.
 *
 * The word is a development fixture, which says in its own text that it is
 * not real content (CLAUDE.md rule 1).
 *
 * What is held in place: swiping is never the only way to answer, the meaning
 * is hidden until the learner asks for it, and "learn it again" is offered as
 * plainly as "I know it" — it is not a failure, and nothing on the card says
 * it is.
 */

const step: FlashcardStep = {
  id: 'lesson-1:card',
  kind: 'flashcard',
  word: FIXTURE_WORDS[0]!,
};

function open(showTransliteration = true) {
  const onAnswer = vi.fn();
  render(
    <Flashcard
      step={step}
      language="en"
      showTransliteration={showTransliteration}
      onAnswer={onAnswer}
    />,
  );
  return { onAnswer, user: userEvent.setup({ delay: null }) };
}

describe('a flashcard', () => {
  it('can always be answered by tapping, not only by swiping', async () => {
    const { user, onAnswer } = open();
    await user.click(screen.getByText('I know it', { selector: 'button' }));
    expect(onAnswer).toHaveBeenCalledWith(true);
  });

  it('offers learning it again just as plainly', async () => {
    const { user, onAnswer } = open();
    await user.click(screen.getByText('Learn again'));
    expect(onAnswer).toHaveBeenCalledWith(false);
  });

  it('keeps the meaning back until the learner asks for it', async () => {
    const { user } = open();
    const meaning = step.word.meaning_en!;
    expect(screen.queryByText(meaning)).toBeNull();

    await user.click(screen.getByTestId('show-meaning'));
    expect(screen.getByText(meaning)).toBeTruthy();
  });

  it('shows how it sounds only when that is asked for', () => {
    const { unmount } = render(
      <Flashcard step={step} language="en" showTransliteration={false} onAnswer={vi.fn()} />,
    );
    expect(screen.queryByTestId('transliteration')).toBeNull();
    unmount();

    open();
    expect(screen.getByTestId('transliteration')).toBeTruthy();
  });

  it('asks in the reader’s own language', () => {
    render(<Flashcard step={step} language="bn" showTransliteration onAnswer={vi.fn()} />);
    expect(screen.getByText('জানেন কি?')).toBeTruthy();
  });
});
