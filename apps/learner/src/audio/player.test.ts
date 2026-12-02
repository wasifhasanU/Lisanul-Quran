import { describe, expect, it } from 'vitest';
import { rateFor, SLOW_RATE } from './player.ts';

describe('playback speed', () => {
  it('plays at full speed normally', () => {
    expect(rateFor('normal')).toBe(1);
  });

  it('plays at three-quarters when slowed', () => {
    expect(rateFor('slow')).toBe(SLOW_RATE);
    expect(SLOW_RATE).toBe(0.75);
  });
});
