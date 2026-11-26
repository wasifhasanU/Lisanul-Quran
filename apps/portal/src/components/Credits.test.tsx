import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ATTRIBUTIONS } from '@lisanul/shared';
import { Credits } from './Credits.tsx';

describe('Credits', () => {
  it('names and links every required source', () => {
    render(<Credits />);
    for (const source of ATTRIBUTIONS) {
      const link = screen.getByRole('link', { name: source.name });
      expect(link.getAttribute('href')).toBe(source.url);
    }
  });

  it('states a licence for every source', () => {
    render(<Credits />);
    for (const source of ATTRIBUTIONS) {
      expect(screen.getByTestId(`credit-${source.id}`).textContent).toContain(source.licence);
    }
  });

  it('carries the Tanzil and Corpus copyright notices verbatim', () => {
    render(<Credits />);
    const body = document.body.textContent ?? '';
    expect(body).toContain('Tanzil Quran Text Copyright (C) 2007-2021 Tanzil Project');
    expect(body).toContain('Copyright (C) 2011 Kais Dukes');
  });
});
