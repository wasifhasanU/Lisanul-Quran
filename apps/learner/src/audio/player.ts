import { AUDIO_BUCKET } from '@lisanul/shared';
import { supabase } from '../supabase.ts';
import type { LearnerWord } from '../data/types.ts';

/**
 * Word audio.
 *
 * No word has audio yet, so every play control is hidden rather than disabled
 * (see `hasAudio`). The player is written so that the day `audio_normal_path`
 * is filled in, playback works with no further change — including the 0.75x
 * slow speed, which is done with playbackRate rather than a second file.
 */

export type PlaybackSpeed = 'normal' | 'slow';
export const SLOW_RATE = 0.75;

/** Resolves a stored bucket path to a playable URL. */
export function audioUrl(word: LearnerWord, speed: PlaybackSpeed): string | null {
  // A dedicated slow recording wins when one exists; otherwise the normal
  // recording is slowed down at playback time.
  const path =
    speed === 'slow' ? (word.audio_slow_path ?? word.audio_normal_path) : word.audio_normal_path;
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  return supabase.storage.from(AUDIO_BUCKET).getPublicUrl(path).data.publicUrl;
}

/** True when a dedicated slow file exists, so playbackRate is not needed. */
export function hasDedicatedSlow(word: LearnerWord): boolean {
  return Boolean(word.audio_slow_path);
}

export async function playWord(word: LearnerWord, speed: PlaybackSpeed): Promise<void> {
  const url = audioUrl(word, speed);
  if (!url) return;

  const audio = new Audio(url);
  audio.playbackRate = speed === 'slow' && !hasDedicatedSlow(word) ? SLOW_RATE : 1;
  // Keeps pitch natural when slowed, where the browser supports it.
  (audio as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = true;
  try {
    await audio.play();
  } catch {
    // Autoplay refusal or a missing file: silence is the right fallback.
  }
}
