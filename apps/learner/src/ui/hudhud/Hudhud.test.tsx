import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ACTS, Hudhud } from './Hudhud.tsx';
import { PARTS } from './parts.ts';
import { CANVAS, ORDER, RIG, type Joint } from './rig.ts';
import { PROPS } from './props.tsx';
import { lineCount, says } from './says.ts';

describe('the parts he is cut from', () => {
  it('has a drawing for every joint the rig places', () => {
    for (const joint of Object.keys(RIG) as Joint[]) {
      const placed = RIG[joint];
      // The beak is swapped between two drawings, so both have to be there.
      expect(PARTS[placed.part]).toBeDefined();
    }
    expect(PARTS['beak-open']).toBeDefined();
    expect(PARTS['beak-closed']).toBeDefined();
  });

  it('draws every joint exactly once', () => {
    expect([...ORDER].sort()).toEqual((Object.keys(RIG) as Joint[]).sort());
  });

  it('nails every joint to a point on the canvas', () => {
    for (const joint of Object.keys(RIG) as Joint[]) {
      const [x, y] = RIG[joint].pivot;
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(CANVAS.w);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(CANVAS.h);
    }
  });

  it('gives every shape a colour, never a gradient or a stroke', () => {
    for (const part of Object.values(PARTS)) {
      for (const shape of part.shapes) {
        expect(shape.fill).toMatch(/^#[0-9A-F]{6}$/);
        expect(shape.d.length).toBeGreaterThan(8);
      }
    }
  });
});

describe('Hudhud', () => {
  it('says what he is doing, so the stylesheet can move him', () => {
    for (const act of ACTS) {
      const { unmount } = render(<Hudhud act={act} />);
      expect(screen.getByTestId('hudhud').getAttribute('data-act')).toBe(act);
      unmount();
    }
  });

  it('is decoration unless he is given something to be called', () => {
    const { rerender } = render(<Hudhud act="idle" />);
    expect(screen.getByTestId('hudhud').getAttribute('aria-hidden')).toBe('true');
    rerender(<Hudhud act="idle" label="হুদহুদ" />);
    const named = screen.getByTestId('hudhud');
    expect(named.getAttribute('role')).toBe('img');
    expect(named.getAttribute('aria-label')).toBe('হুদহুদ');
  });

  it('is one drawing, never a swapped file', () => {
    const { container } = render(<Hudhud act="walk" />);
    expect(container.querySelectorAll('img')).toHaveLength(0);
    expect(container.querySelectorAll('svg')).toHaveLength(1);
  });

  it('mirrors rather than keeping a second set of drawings', () => {
    const { container } = render(<Hudhud act="walk" facing="left" />);
    const flipped = container.querySelector(`g[transform="translate(${CANVAS.w} 0) scale(-1 1)"]`);
    expect(flipped).not.toBeNull();
  });

  it('holds out what he is given', () => {
    const { container } = render(<Hudhud act="idle" prop={PROPS.feather} />);
    expect(container.querySelectorAll('path').length).toBeGreaterThan(
      render(<Hudhud act="idle" />).container.querySelectorAll('path').length,
    );
  });

  it('is a button only when tapping him does something', () => {
    const { container, rerender } = render(<Hudhud act="idle" label="Hudhud" />);
    expect(container.querySelector('button')).toBeNull();
    rerender(<Hudhud act="idle" label="Hudhud" onClick={() => undefined} />);
    expect(container.querySelector('button')).not.toBeNull();
  });
});

describe('what he says', () => {
  it('has a line for every occasion, in both languages', () => {
    for (const occasion of ['arrive', 'poke', 'locked', 'region', 'rested'] as const) {
      expect(says(occasion, 'en')).not.toBe('');
      expect(says(occasion, 'bn')).not.toBe('');
      expect(lineCount(occasion)).toBeGreaterThan(0);
    }
  });

  it('does not repeat itself while there is another line to use', () => {
    const first = says('poke', 'en', { turn: 0 });
    const second = says('poke', 'en', { turn: 1 });
    expect(first).not.toBe(second);
  });

  it('falls back to the general lines for a place with none of its own', () => {
    expect(says('arrive', 'en', { region: 'hira' })).toBe(says('arrive', 'en'));
  });

  it('carries no Arabic: anything Quranic comes from the database', () => {
    for (const occasion of ['arrive', 'poke', 'locked', 'region', 'rested'] as const) {
      for (const language of ['en', 'bn'] as const) {
        for (let turn = 0; turn < lineCount(occasion); turn += 1) {
          expect(says(occasion, language, { turn })).not.toMatch(/[؀-ۿ]/);
        }
      }
    }
  });
});
