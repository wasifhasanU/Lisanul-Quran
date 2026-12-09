/**
 * Feedback tones, synthesised with the Web Audio API — no audio files.
 *
 * Deliberately soft: a warm two-note rise for correct, a low gentle note for
 * wrong. Nothing buzzes or scolds. The wrong tone is quieter than the right
 * one, because being corrected should not be the loudest thing in the room.
 */

let context: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ??
    (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  context ??= new Ctor();
  return context;
}

/**
 * iOS Safari starts the audio context suspended and only lets it resume inside
 * a user gesture, so this is called on the first tap.
 */
export async function unlockAudio(): Promise<void> {
  const ctx = getContext();
  if (ctx && ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      // Nothing to do: sound simply stays off.
    }
  }
}

interface ToneSpec {
  frequency: number;
  startAt: number;
  duration: number;
  peak: number;
  type?: OscillatorType;
}

function play(specs: readonly ToneSpec[]): void {
  const ctx = getContext();
  if (!ctx || ctx.state === 'closed') return;
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {});

  const now = ctx.currentTime;
  for (const spec of specs) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = spec.type ?? 'sine';
    osc.frequency.setValueAtTime(spec.frequency, now + spec.startAt);

    // Short fade in and out; a hard start or stop clicks.
    const start = now + spec.startAt;
    const end = start + spec.duration;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(spec.peak, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(end + 0.02);
  }
}

/** A rising major third: settled, not triumphant. */
export function playCorrect(): void {
  play([
    { frequency: 587.33, startAt: 0, duration: 0.12, peak: 0.12 },
    { frequency: 880.0, startAt: 0.1, duration: 0.22, peak: 0.1 },
  ]);
}

/** One low, soft note. Quieter than the correct tone, and it does not buzz. */
export function playWrong(): void {
  play([
    { frequency: 311.13, startAt: 0, duration: 0.18, peak: 0.07 },
    { frequency: 261.63, startAt: 0.12, duration: 0.24, peak: 0.055 },
  ]);
}

/**
 * One soft note for a pair that found each other.
 *
 * Lighter than the correct tone on purpose: matching is five of these in a
 * row, and five full rises would be a fanfare for arranging some cards. The
 * rise stays for the end of the exercise, where it means something.
 */
export function playPair(): void {
  play([{ frequency: 783.99, startAt: 0, duration: 0.1, peak: 0.065 }]);
}

/**
 * The quietest thing in here: a pair that did not match.
 *
 * Barely a sound — the learner has already seen the shake, and a pair that
 * did not match is not a wrong answer, it is a guess that is still being made.
 */
export function playNudge(): void {
  play([{ frequency: 329.63, startAt: 0, duration: 0.11, peak: 0.04 }]);
}

/** A short arpeggio for finishing a lesson. */
export function playCelebrate(): void {
  play([
    { frequency: 523.25, startAt: 0, duration: 0.14, peak: 0.1 },
    { frequency: 659.25, startAt: 0.11, duration: 0.14, peak: 0.1 },
    { frequency: 783.99, startAt: 0.22, duration: 0.14, peak: 0.1 },
    { frequency: 1046.5, startAt: 0.33, duration: 0.3, peak: 0.09 },
  ]);
}

/** Vibration, where the device and browser support it (not iOS Safari). */
export function vibrate(pattern: number | number[]): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Ignored: haptics are a nicety.
  }
}

export interface FeedbackOptions {
  soundEffects: boolean;
  vibration: boolean;
}

export function feedbackCorrect({ soundEffects, vibration }: FeedbackOptions): void {
  if (soundEffects) playCorrect();
  if (vibration) vibrate(18);
}

export function feedbackWrong({ soundEffects, vibration }: FeedbackOptions): void {
  if (soundEffects) playWrong();
  if (vibration) vibrate([14, 60, 14]);
}

/** A pair found. A tap of a thing landing in place, and nothing more. */
export function feedbackPair({ soundEffects, vibration }: FeedbackOptions): void {
  if (soundEffects) playPair();
  if (vibration) vibrate(10);
}

/** A pair that did not match: the gentlest answer this app gives. */
export function feedbackNudge({ soundEffects, vibration }: FeedbackOptions): void {
  if (soundEffects) playNudge();
  if (vibration) vibrate(8);
}

export function feedbackCelebrate({ soundEffects, vibration }: FeedbackOptions): void {
  if (soundEffects) playCelebrate();
  if (vibration) vibrate([12, 40, 12, 40, 24]);
}
