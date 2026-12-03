import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Mascot, mascotSources } from './Mascot.tsx';

/**
 * Hudhud is not in the repository yet.
 *
 * Until the drawings are added, every screen that asks for the bird has to
 * look exactly as it would without one: no gap, no broken-image icon, no
 * placeholder box. That is what these tests hold.
 */

describe('where the drawings are looked for', () => {
  it('prefers webp and falls back to png', () => {
    expect(mascotSources('cheer')).toEqual([
      '/mascot/hudhud-cheer.webp',
      '/mascot/hudhud-cheer.png',
    ]);
  });
});

describe('when the drawing is missing', () => {
  it('tries the png before giving up', () => {
    render(<Mascot pose="wave" />);
    const image = screen.getByTestId('mascot-wave');
    expect(image.getAttribute('src')).toBe('/mascot/hudhud-wave.webp');

    fireEvent.error(image);
    expect(screen.getByTestId('mascot-wave').getAttribute('src')).toBe('/mascot/hudhud-wave.png');
  });

  it('renders nothing once no file is left to try', () => {
    const { container } = render(<Mascot pose="wave" />);
    fireEvent.error(screen.getByTestId('mascot-wave'));
    fireEvent.error(screen.getByTestId('mascot-wave'));

    expect(screen.queryByTestId('mascot-wave')).toBeNull();
    expect(container.innerHTML).toBe('');
  });

  it('leaves no empty space behind in the page it was part of', () => {
    const { container } = render(
      <p>
        before
        <Mascot pose="sleep" />
        after
      </p>,
    );
    fireEvent.error(screen.getByTestId('mascot-sleep'));
    fireEvent.error(screen.getByTestId('mascot-sleep'));

    expect(container.textContent).toBe('beforeafter');
    expect(container.querySelector('img')).toBeNull();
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

  it('starts again from webp when the pose changes', () => {
    const { rerender } = render(<Mascot pose="wave" />);
    fireEvent.error(screen.getByTestId('mascot-wave'));
    expect(screen.getByTestId('mascot-wave').getAttribute('src')).toBe('/mascot/hudhud-wave.png');

    rerender(<Mascot pose="cheer" />);
    expect(screen.getByTestId('mascot-cheer').getAttribute('src')).toBe(
      '/mascot/hudhud-cheer.webp',
    );
  });
});
