import { describe, expect, it } from 'vitest';
import { regionArtSource, regionArtSrcSet, regionsToKeep } from './regionArt.ts';

/**
 * The paintings are the heaviest thing the app ships — nine megabytes across
 * fourteen places — so what is held here is mostly restraint: which two are
 * worth keeping for a journey with no signal, and nothing more than that.
 */

describe('where a painting lives', () => {
  it('is named for the region, at the size asked for', () => {
    expect(regionArtSource('hira')).toBe('/regions/hira-1080.webp');
    expect(regionArtSource('cave-of-the-sleepers', 720)).toBe(
      '/regions/cave-of-the-sleepers-720.webp',
    );
  });

  it('offers every size, so the screen decides', () => {
    expect(regionArtSrcSet('sheba')).toBe(
      '/regions/sheba-720.webp 720w, /regions/sheba-1080.webp 1080w, /regions/sheba-1530.webp 1530w',
    );
  });
});

describe('which places are kept for offline', () => {
  const journey = [
    { key: 'hira', state: 'done' },
    { key: 'madinah', state: 'done' },
    { key: 'nile', state: 'current' },
    { key: 'judi', state: 'locked' },
    { key: 'aqsa', state: 'locked' },
  ];

  it('is where the learner is, and where they are going', () => {
    expect(regionsToKeep(journey)).toEqual(['nile', 'judi']);
  });

  it('keeps nothing beyond the next place', () => {
    expect(regionsToKeep(journey)).not.toContain('aqsa');
    // Nor anything already walked: those are behind, and the path is forward.
    expect(regionsToKeep(journey)).not.toContain('hira');
  });

  it('starts at the beginning when no place is current yet', () => {
    const fresh = journey.map((region) => ({ ...region, state: 'locked' }));
    expect(regionsToKeep(fresh)).toEqual(['hira', 'madinah']);
  });

  it('wants nothing from an empty path', () => {
    expect(regionsToKeep([])).toEqual([]);
  });

  it('asks for only one where the current place is the last', () => {
    const atTheEnd = [
      { key: 'kaaba', state: 'done' },
      { key: 'sheba', state: 'current' },
    ];
    expect(regionsToKeep(atTheEnd)).toEqual(['sheba']);
  });
});
