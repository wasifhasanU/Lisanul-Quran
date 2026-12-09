import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Mascot, MascotFlap } from './Mascot.tsx';
import { forgetPreloads, mascotSource, preloadMascot } from './mascot.ts';

/**
 * Hudhud, on the screen and off it.
 *
 * The drawings are square, all at one scale, with the poses on the ground
 * sharing a baseline — so what these tests mostly hold is that swapping one
 * for another changes nothing else, that a file that is somehow missing
 * leaves no gap behind, and that a phone is never sent more pixels than it
 * can show.
 */

afterEach(() => {
  cleanup();
  forgetPreloads();
});

describe('which file is asked for', () => {
  it('takes the smallest drawing that still covers the space', () => {
    expect(mascotSource('wave', 96)).toBe('/mascot/hudhud-wave-256.webp');
    expect(mascotSource('wave', 256)).toBe('/mascot/hudhud-wave-256.webp');
    expect(mascotSource('wave', 257)).toBe('/mascot/hudhud-wave-512.webp');
  });

  it('counts the screen density in, and stops at the largest there is', () => {
    expect(mascotSource('streak-flag', 200)).toBe('/mascot/hudhud-streak-flag-256.webp');
    expect(mascotSource('streak-flag', 200, 2)).toBe('/mascot/hudhud-streak-flag-512.webp');
    expect(mascotSource('streak-flag', 900, 2)).toBe('/mascot/hudhud-streak-flag-1024.webp');
  });
});

describe('fetching a pose before it is needed', () => {
  it('asks for each one once and no more', () => {
    const asked: string[] = [];
    class Spy {
      decoding = '';
      set src(value: string) {
        asked.push(value);
      }
    }
    const real = window.Image;
    window.Image = Spy as unknown as typeof Image;
    try {
      preloadMascot('celebrate', 64);
      preloadMascot('celebrate', 64);
      preloadMascot('encourage', 64);
    } finally {
      window.Image = real;
    }

    expect(asked).toEqual([
      '/mascot/hudhud-celebrate-256.webp',
      '/mascot/hudhud-encourage-256.webp',
    ]);
  });
});

describe('when the drawing is missing', () => {
  it('renders nothing at all', () => {
    const { container } = render(<Mascot pose="wave" />);
    fireEvent.error(screen.getByTestId('mascot-wave'));

    expect(screen.queryByTestId('mascot-wave')).toBeNull();
    expect(container.innerHTML).toBe('');
  });

  it('leaves no empty space behind in the page it was part of', () => {
    const { container } = render(
      <p>
        before
        <Mascot pose="rest" />
        after
      </p>,
    );
    fireEvent.error(screen.getByTestId('mascot-rest'));

    expect(container.textContent).toBe('beforeafter');
    expect(container.querySelector('img')).toBeNull();
  });

  it('tries again when the pose changes, rather than staying quiet for good', () => {
    const { rerender } = render(<Mascot pose="wave" />);
    fireEvent.error(screen.getByTestId('mascot-wave'));
    expect(screen.queryByTestId('mascot-wave')).toBeNull();

    rerender(<Mascot pose="think" />);
    expect(screen.getByTestId('mascot-think')).toBeTruthy();
  });
});

describe('when it is there', () => {
  it('is decoration unless the caller gives it something to say', () => {
    const { rerender } = render(<Mascot pose="think" />);
    const quiet = screen.getByTestId('mascot-think');
    expect(quiet.getAttribute('alt')).toBe('');
    expect(quiet.getAttribute('aria-hidden')).toBe('true');

    rerender(<Mascot pose="think" label="হুদহুদ ভাবছে" />);
    const speaking = screen.getByTestId('mascot-think');
    expect(speaking.getAttribute('alt')).toBe('হুদহুদ ভাবছে');
    expect(speaking.getAttribute('aria-hidden')).toBeNull();
  });

  it('is square, so one pose can take another one’s place without a jump', () => {
    render(<Mascot pose="walk-1" size={56} />);
    const image = screen.getByTestId('mascot-walk-1');
    expect(image.getAttribute('width')).toBe('56');
    expect(image.getAttribute('height')).toBe('56');
  });

  it('waits its turn unless the screen opens on it', () => {
    const { rerender } = render(<Mascot pose="gift" />);
    expect(screen.getByTestId('mascot-gift').getAttribute('loading')).toBe('lazy');

    rerender(<Mascot pose="gift" eager />);
    expect(screen.getByTestId('mascot-gift').getAttribute('loading')).toBe('eager');
  });
});

describe('two drawings, one after the other', () => {
  it('goes between them, for a walk or a wingbeat', () => {
    vi.useFakeTimers();
    try {
      render(<MascotFlap poses={['walk-1', 'walk-2']} every={300} size={56} />);
      expect(screen.getByTestId('mascot-walk-1')).toBeTruthy();

      act(() => void vi.advanceTimersByTime(300));
      expect(screen.getByTestId('mascot-walk-2')).toBeTruthy();

      act(() => void vi.advanceTimersByTime(300));
      expect(screen.getByTestId('mascot-walk-1')).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });
});
