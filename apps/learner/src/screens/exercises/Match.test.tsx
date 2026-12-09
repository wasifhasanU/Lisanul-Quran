import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FIXTURE_WORDS } from '../../data/fixtures.ts';
import type { MatchStep } from '../../domain/lesson.ts';
import { Match } from './Match.tsx';

/**
 * Matching pairs.
 *
 * The words below are the development fixtures, which say in their own text
 * that they are not real content: no Quranic word, meaning or ayah appears in
 * this file (CLAUDE.md rule 1).
 *
 * What is held in place: a pair that found each other settles and stays
 * legible, a pair that did not is counted and left exactly as it was, and the
 * exercise ends only when everything is matched.
 */

const pairs = FIXTURE_WORDS.slice(0, 3).map((word) => ({
  word,
  meaning: word.meaning_en ?? '',
}));

const step: MatchStep = { id: 'lesson-1:match', kind: 'match', pairs };

const open = (onComplete = vi.fn(), onTry = vi.fn()) => {
  render(<Match step={step} language="en" onComplete={onComplete} onTry={onTry} />);
  return { onComplete, onTry, user: userEvent.setup({ delay: null }) };
};

const word = (index: number) => screen.getByTestId(`match-word-${pairs[index]!.word.id}`);
const meaning = (index: number) => screen.getByTestId(`match-meaning-${pairs[index]!.word.id}`);

describe('matching a pair', () => {
  it('marks a word that is waiting for its other half', async () => {
    const { user } = open();
    await user.click(word(0));
    // Gold is this app's word for "here": picked, not yet right or wrong.
    expect(word(0).className).toContain('gold');
  });

  it('settles a pair that found each other, and leaves it readable', async () => {
    const { user } = open();
    await user.click(word(1));
    await user.click(meaning(1));

    expect(word(1).className).toContain('bg-green-soft');
    expect(meaning(1).className).toContain('bg-green-soft');
    expect((word(1) as HTMLButtonElement).disabled).toBe(true);
    // Settled, not faded away: the learner can still read what they put
    // together.
    expect(word(1).textContent).toContain(pairs[1]!.word.arabic);
  });

  it('counts a pair that did not, and colours nothing', async () => {
    const { user, onComplete } = open();
    await user.click(word(0));
    await user.click(meaning(2));

    expect(meaning(2).className).not.toMatch(/red|bg-green-soft/);
    expect((meaning(2) as HTMLButtonElement).disabled).toBe(false);
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('ends only once everything is matched, and says what it cost', async () => {
    const { user, onComplete } = open();

    // One wrong guess, then all three pairs.
    await user.click(word(0));
    await user.click(meaning(1));
    expect(onComplete).not.toHaveBeenCalled();

    for (const index of [0, 1, 2]) {
      await user.click(word(index));
      await user.click(meaning(index));
    }

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith(1);
  });

  it('says so on every try, so each pair can be heard as it lands', async () => {
    const { user, onTry } = open();

    await user.click(word(0));
    await user.click(meaning(1));
    expect(onTry).toHaveBeenLastCalledWith(false);

    await user.click(word(0));
    await user.click(meaning(0));
    expect(onTry).toHaveBeenLastCalledWith(true);
  });

  it('does not announce the last pair twice', async () => {
    const { user, onTry, onComplete } = open();

    for (const index of [0, 1, 2]) {
      await user.click(word(index));
      await user.click(meaning(index));
    }

    // Finishing has its own sound; the final pair does not also get the tap.
    expect(onTry).toHaveBeenCalledTimes(2);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('asks in the reader’s own language', () => {
    render(<Match step={step} language="bn" onComplete={vi.fn()} />);
    expect(screen.getByText('জোড়া মেলান')).toBeTruthy();
  });
});
