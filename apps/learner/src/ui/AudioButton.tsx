import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { playUrl, type PlaybackSpeed } from '../audio/player.ts';
import { resolveAudio, type AudioLookup } from '../audio/wordAudio.ts';
import type { Language, LearnerWord } from '../data/types.ts';

interface Props {
  word: LearnerWord;
  language: Language;
}

/**
 * Hear the word, at normal speed or three-quarters.
 *
 * The recording is streamed from Quran Foundation's CDN; nothing is stored
 * here, as their terms require. The URL is looked up once per word per device
 * and remembered, so the control appears instantly on every later visit.
 *
 * Nothing is shown while the lookup is in flight or when the word has no
 * recording — a button that does nothing is worse than no button. When the
 * lookup cannot be made, or the stream will not start, the card says that
 * audio needs a connection rather than failing in silence (CLAUDE.md rule 5).
 */
export function AudioButton({ word, language }: Props) {
  // The lookup is stored with the word it belongs to, rather than being reset
  // when the word changes: clearing state synchronously inside the effect
  // would cost a second render of every card for nothing.
  const [resolved, setResolved] = useState<{ id: string; lookup: AudioLookup } | null>(null);
  const [failedFor, setFailedFor] = useState<string | null>(null);
  const [playing, setPlaying] = useState<PlaybackSpeed | null>(null);

  const lookup = resolved?.id === word.id ? resolved.lookup : null;
  const failed = failedFor === word.id;

  useEffect(() => {
    let cancelled = false;
    void resolveAudio(word).then((result) => {
      if (!cancelled) setResolved({ id: word.id, lookup: result });
    });
    return () => {
      cancelled = true;
    };
  }, [word]);

  if (lookup === null || lookup.state === 'none') return null;

  if (lookup.state === 'offline' || failed) {
    return (
      <p className="text-[11px] text-muted" data-testid="audio-offline">
        {language === 'bn' ? 'অডিও শুনতে ইন্টারনেট লাগবে' : 'Audio needs a connection'}
      </p>
    );
  }

  const play = (speed: PlaybackSpeed) => async () => {
    setPlaying(speed);
    try {
      await playUrl(lookup.url, speed);
    } catch {
      setFailedFor(word.id);
    } finally {
      setPlaying(null);
    }
  };

  return (
    <div className="flex items-center gap-2" data-testid="audio-controls">
      <motion.button
        whileTap={{ scale: 0.96 }}
        onClick={() => void play('normal')()}
        aria-label={language === 'bn' ? 'শব্দটি শুনুন' : 'Play word'}
        data-testid="audio-play"
        className={`inline-flex min-h-[2.5rem] items-center gap-2 rounded-full px-4 text-sm font-semibold ${
          playing === 'normal' ? 'bg-green text-white' : 'bg-green-soft text-green'
        }`}
      >
        <span aria-hidden="true">▶</span>
        {language === 'bn' ? 'শুনুন' : 'Play'}
      </motion.button>

      <motion.button
        whileTap={{ scale: 0.96 }}
        onClick={() => void play('slow')()}
        aria-label={language === 'bn' ? 'ধীরে শুনুন' : 'Play slowly'}
        data-testid="audio-play-slow"
        className={`inline-flex min-h-[2.5rem] items-center rounded-full px-3 text-sm font-medium ${
          playing === 'slow' ? 'bg-gold text-white' : 'bg-line/60 text-muted'
        }`}
      >
        0.75×
      </motion.button>
    </div>
  );
}
