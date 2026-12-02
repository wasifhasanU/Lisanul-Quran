import type { LearnerWord } from '../data/types.ts';
import { resolveAudio } from './wordAudio.ts';

/**
 * Playing a word.
 *
 * The recording is streamed from Quran Foundation's CDN at the moment it is
 * played — their terms do not permit re-hosting, so nothing is stored here.
 * The slow speed is the same file at 0.75x rather than a second recording,
 * with pitch preserved where the browser can.
 */

export type PlaybackSpeed = 'normal' | 'slow';
export const SLOW_RATE = 0.75;

export function rateFor(speed: PlaybackSpeed): number {
  return speed === 'slow' ? SLOW_RATE : 1;
}

let current: HTMLAudioElement | null = null;

/** Stops whatever is playing, so two words never overlap. */
export function stopPlayback(): void {
  if (!current) return;
  current.pause();
  current = null;
}

export async function playUrl(url: string, speed: PlaybackSpeed): Promise<void> {
  stopPlayback();
  const audio = new Audio(url);
  audio.playbackRate = rateFor(speed);
  // Keeps the recitation at its natural pitch when slowed, where supported.
  (audio as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = true;
  current = audio;
  try {
    await audio.play();
  } catch {
    // Autoplay refusal or a network drop mid-stream: silence, not a crash.
    if (current === audio) current = null;
  }
}

/** Resolves the word's URL if needed, then plays it. */
export async function playWord(word: LearnerWord, speed: PlaybackSpeed): Promise<void> {
  const lookup = await resolveAudio(word);
  if (lookup.state !== 'available') return;
  await playUrl(lookup.url, speed);
}
