import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The sounds a lesson makes, and when it stays quiet.
 *
 * The rules worth holding here are about volume and restraint, because this
 * is the one part of the app that can reach somebody who is not looking at it:
 *
 * - Being corrected is never the loudest thing in the room.
 * - A pair landing is lighter still, because there are five of them.
 * - Nothing plays at all when the learner has turned it off.
 * - Nothing throws where a device has no audio and no haptics, which is most
 *   of the devices this app is built for.
 */

interface Played {
  frequency: number;
  peak: number;
  duration: number;
}

const played: Played[] = [];

/**
 * A stand-in for the Web Audio API that records what it was asked to play.
 *
 * The gain node and the oscillator are made separately but belong together,
 * so the note being built is held as `pending` while both are set up, exactly
 * as `play()` builds them.
 */
class FakeContext {
  state: AudioContextState = 'running';
  currentTime = 0;
  destination = {} as AudioDestinationNode;
  resumed = 0;
  private pending: Played | null = null;

  async resume() {
    this.resumed += 1;
    this.state = 'running';
  }

  createOscillator() {
    const spec: Played = { frequency: 0, peak: 0, duration: 0 };
    this.pending = spec;
    let startedAt = 0;
    return {
      type: 'sine' as OscillatorType,
      frequency: {
        setValueAtTime: (value: number) => {
          spec.frequency = value;
        },
      },
      connect: () => ({ connect: () => undefined }),
      start: (at: number) => {
        startedAt = at;
        played.push(spec);
      },
      stop: (at: number) => {
        spec.duration = at - startedAt;
      },
    } as unknown as OscillatorNode;
  }

  createGain() {
    const spec = this.pending;
    return {
      gain: {
        setValueAtTime: () => undefined,
        exponentialRampToValueAtTime: (value: number) => {
          if (spec && value > spec.peak) spec.peak = value;
        },
      },
      connect: () => undefined,
    } as unknown as GainNode;
  }
}

let context: FakeContext;
const vibrations: Array<number | number[]> = [];

/**
 * Swaps the window's audio constructor for one that records what it played.
 *
 * Assigned rather than defined, and not through `vi.stubGlobal`: jsdom has no
 * Web Audio, so `vitest.setup.ts` already puts a silent stub on the window as
 * writable but not configurable — it can be replaced, never redefined.
 */
interface WithAudio {
  AudioContext?: unknown;
}

const realAudio = (window as WithAudio).AudioContext;

function useAudio(make: () => FakeContext) {
  (window as WithAudio).AudioContext = function AudioContextStub() {
    return make();
  };
}

function useNoAudio() {
  (window as WithAudio).AudioContext = undefined;
}

beforeEach(() => {
  played.length = 0;
  vibrations.length = 0;
  context = new FakeContext();
  useAudio(() => context);
  vi.stubGlobal('navigator', {
    vibrate: (pattern: number | number[]) => {
      vibrations.push(pattern);
      return true;
    },
  });
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllGlobals();
  (window as WithAudio).AudioContext = realAudio;
});

const tones = async () => import('./tones.ts');

/** The loudest note a sound reaches. */
const loudest = () => Math.max(...played.map((note) => note.peak));

describe('the sounds themselves', () => {
  it('answers a right answer with a rise, not a fanfare', async () => {
    const { playCorrect } = await tones();
    playCorrect();
    expect(played).toHaveLength(2);
    // Two notes going up.
    expect(played[1]!.frequency).toBeGreaterThan(played[0]!.frequency);
  });

  it('never lets being corrected be the loudest thing in the room', async () => {
    const { playCorrect, playWrong } = await tones();

    playCorrect();
    const right = loudest();
    played.length = 0;

    playWrong();
    expect(loudest()).toBeLessThan(right);
  });

  it('keeps a pair landing lighter than a right answer, and a nudge lighter still', async () => {
    const { playCorrect, playPair, playNudge } = await tones();

    playCorrect();
    const right = loudest();
    played.length = 0;

    // Five of these happen in a row in one matching exercise.
    playPair();
    expect(played).toHaveLength(1);
    const pair = loudest();
    expect(pair).toBeLessThan(right);
    played.length = 0;

    playNudge();
    expect(loudest()).toBeLessThan(pair);
  });
});

describe('what the learner has asked for', () => {
  it('plays and buzzes nothing at all when both are turned off', async () => {
    const { feedbackCorrect, feedbackWrong, feedbackPair, feedbackNudge, feedbackCelebrate } =
      await tones();
    const off = { soundEffects: false, vibration: false };

    feedbackCorrect(off);
    feedbackWrong(off);
    feedbackPair(off);
    feedbackNudge(off);
    feedbackCelebrate(off);

    expect(played).toEqual([]);
    expect(vibrations).toEqual([]);
  });

  it('can be felt without being heard', async () => {
    const { feedbackCorrect } = await tones();
    feedbackCorrect({ soundEffects: false, vibration: true });
    expect(played).toEqual([]);
    expect(vibrations).toEqual([18]);
  });

  it('can be heard without being felt', async () => {
    const { feedbackPair } = await tones();
    feedbackPair({ soundEffects: true, vibration: false });
    expect(played).toHaveLength(1);
    expect(vibrations).toEqual([]);
  });
});

describe('devices that cannot do it', () => {
  it('says nothing and throws nothing where there is no vibration', async () => {
    vi.stubGlobal('navigator', {});
    const { feedbackCorrect } = await tones();
    expect(() => feedbackCorrect({ soundEffects: false, vibration: true })).not.toThrow();
  });

  it('carries on where a device refuses to vibrate', async () => {
    vi.stubGlobal('navigator', {
      vibrate: () => {
        throw new Error('not allowed here');
      },
    });
    const { vibrate } = await tones();
    expect(() => vibrate(10)).not.toThrow();
  });

  it('throws nothing where the browser has no Web Audio at all', async () => {
    useNoAudio();
    const { playCorrect } = await tones();
    expect(() => playCorrect()).not.toThrow();
    expect(played).toEqual([]);
  });
});

describe('an audio context that starts asleep', () => {
  it('is woken on the first tap, as iOS insists', async () => {
    context.state = 'suspended';
    const { unlockAudio } = await tones();
    await unlockAudio();
    expect(context.resumed).toBe(1);
    expect(context.state).toBe('running');
  });

  it('is left alone once it is already awake', async () => {
    const { unlockAudio } = await tones();
    await unlockAudio();
    expect(context.resumed).toBe(0);
  });

  it('is made once and kept, however many sounds are played', async () => {
    const made: FakeContext[] = [];
    useAudio(() => {
      const fresh = new FakeContext();
      made.push(fresh);
      return fresh;
    });
    const { playCorrect, playPair, playCelebrate } = await tones();
    playCorrect();
    playPair();
    playCelebrate();
    expect(made).toHaveLength(1);
  });
});
