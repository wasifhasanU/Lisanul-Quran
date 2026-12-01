import { playWord, type PlaybackSpeed } from '../audio/player.ts';
import { hasAudio, type LearnerWord } from '../data/types.ts';
import { Button } from './Button.tsx';

interface Props {
  word: LearnerWord;
}

/**
 * Play controls for a word.
 *
 * No word has audio yet, so this renders nothing at all rather than showing a
 * dead button. The moment `audio_normal_path` is filled in, both speeds appear
 * with no other change.
 */
export function AudioButton({ word }: Props) {
  if (!hasAudio(word)) return null;

  const play = (speed: PlaybackSpeed) => () => void playWord(word, speed);

  return (
    <div className="flex items-center gap-2">
      <Button variant="secondary" onClick={play('normal')} aria-label="Play word">
        ▶ Play
      </Button>
      <Button variant="ghost" onClick={play('slow')} aria-label="Play slowly">
        0.75×
      </Button>
    </div>
  );
}
