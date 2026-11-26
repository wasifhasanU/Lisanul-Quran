import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { FontCheck } from './FontCheck.tsx';

describe('FontCheck', () => {
  it('renders the Arabic sample with its harakat untouched', () => {
    render(<FontCheck />);
    const arabic = screen.getAllByText('رَبِّ الْعَالَمِينَ');
    expect(arabic.length).toBeGreaterThan(0);

    // Fatha, kasra, shadda and sukun must all survive into the DOM.
    const text = arabic[0]!.textContent ?? '';
    for (const harakat of ['َ', 'ِ', 'ّ', 'ْ']) {
      expect(text).toContain(harakat);
    }
  });

  it('renders the Bangla sample', () => {
    render(<FontCheck />);
    expect(screen.getAllByText('প্রতিপালক').length).toBeGreaterThan(0);
  });

  it('marks Arabic as rtl and in the Quran font', () => {
    render(<FontCheck />);
    const arabic = screen.getAllByText('رَبِّ الْعَالَمِينَ')[0]!;
    expect(arabic.getAttribute('lang')).toBe('ar');
    expect(arabic.getAttribute('dir')).toBe('rtl');
    expect(arabic.className).toContain('font-quran');
  });

  it('marks Bangla with its own language and font', () => {
    render(<FontCheck />);
    const bangla = screen.getAllByText('প্রতিপালক')[0]!;
    expect(bangla.getAttribute('lang')).toBe('bn');
    expect(bangla.className).toContain('font-bangla');
  });
});
