import { useCallback, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { buildLesson, requeue, type LessonStep } from '../domain/lesson.ts';
import type { Grade } from '../domain/srs.ts';
import type { LearnerWord } from '../data/types.ts';
import { meaningIn } from '../data/types.ts';
import type { LessonScore } from '../domain/xp.ts';
import { feedbackCorrect, feedbackWrong, unlockAudio } from '../audio/tones.ts';
import { useApp } from '../store/app.tsx';
import { Button } from '../ui/Button.tsx';
import { Feedback, FeedbackShell } from '../ui/Feedback.tsx';
import { Screen } from '../ui/Screen.tsx';
import { WordCard } from '../ui/WordCard.tsx';
import { ChooseArabic, ChooseMeaning } from './exercises/Choice.tsx';
import { Flashcard } from './exercises/Flashcard.tsx';
import { Match } from './exercises/Match.tsx';
import { SpotWord } from './exercises/SpotWord.tsx';

interface Props {
  lessonId: string;
  words: LearnerWord[];
  /** Review sessions skip the intro cards. */
  review?: boolean;
  onFinish: (score: LessonScore, earnedXp: number) => void;
  onQuit: () => void;
}

type FeedbackState = 'idle' | 'right' | 'wrong';

/**
 * Runs one lesson.
 *
 * A wrong answer is never a dead end: the step goes back into the queue a few
 * places later, so the word returns before the lesson ends. Nothing is marked
 * failed and nothing scolds.
 */
export function Lesson({ lessonId, words, review = false, onFinish, onQuit }: Props) {
  const { words: allWords, settings, gradeWord, introduceWord, completeLesson } = useApp();
  const language = settings.language;

  const lesson = useMemo(
    () =>
      buildLesson({
        id: lessonId,
        unitNumber: 1,
        lessonNumber: 1,
        words,
        pool: allWords,
        language,
        skipIntro: review,
      }),
    [lessonId, words, allWords, language, review],
  );

  const [queue, setQueue] = useState<LessonStep[]>(lesson.steps);
  const [index, setIndex] = useState(0);
  const [feedback, setFeedback] = useState<FeedbackState>('idle');
  const [answered, setAnswered] = useState<{ value: string; correct: boolean } | null>(null);
  const [correction, setCorrection] = useState<string | undefined>();
  const [score, setScore] = useState<LessonScore>({ correct: 0, wrong: 0, newWords: 0 });
  const [finishing, setFinishing] = useState(false);

  const step = queue[index];
  const total = queue.length;

  const settle = useCallback(
    (correct: boolean, grade: Grade, stepWords: LearnerWord[], revealText?: string) => {
      void unlockAudio();
      const options = { soundEffects: settings.soundEffects, vibration: settings.vibration };
      if (correct) feedbackCorrect(options);
      else feedbackWrong(options);

      setFeedback(correct ? 'right' : 'wrong');
      setCorrection(correct ? undefined : revealText);
      setScore((current) => ({
        ...current,
        correct: current.correct + (correct ? 1 : 0),
        wrong: current.wrong + (correct ? 0 : 1),
      }));

      for (const word of stepWords) void gradeWord(word.id, grade);

      window.setTimeout(
        () => {
          setFeedback('idle');
          setAnswered(null);
          setCorrection(undefined);

          setQueue((currentQueue) => {
            if (correct) return currentQueue;
            // Put it back a few steps along, so it returns inside this lesson.
            return requeue(currentQueue, index);
          });
          setIndex((current) => (correct ? current + 1 : current));
        },
        correct ? 760 : 1250,
      );
    },
    [gradeWord, index, settings.soundEffects, settings.vibration],
  );

  const finish = useCallback(async () => {
    setFinishing(true);
    const earned = await completeLesson(lessonId, score);
    onFinish(score, earned);
  }, [completeLesson, lessonId, onFinish, score]);

  if (!step) {
    // Queue exhausted — hand off to the completion screen.
    if (!finishing) void finish();
    return (
      <Screen center>
        <p className="text-center text-sm text-muted">…</p>
      </Screen>
    );
  }

  const progress = total === 0 ? 0 : index / total;

  return (
    <Screen>
      <header className="mb-6 flex items-center gap-3">
        <button
          onClick={onQuit}
          aria-label={language === 'bn' ? 'বন্ধ করুন' : 'Close'}
          className="text-xl text-muted"
        >
          ✕
        </button>
        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-line">
          <motion.div
            className="h-full rounded-full bg-green"
            animate={{ width: `${progress * 100}%` }}
            transition={{ type: 'spring', stiffness: 120, damping: 22 }}
          />
        </div>
        <span className="text-xs tabular-nums text-muted">
          {Math.min(index + 1, total)}/{total}
        </span>
      </header>

      <AnimatePresence mode="wait">
        <motion.div
          key={step.id}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.22 }}
        >
          <FeedbackShell state={feedback}>
            {step.kind === 'intro' && (
              <div>
                <p className="mb-4 text-center text-xs font-medium uppercase tracking-wide text-muted">
                  {language === 'bn' ? 'নতুন শব্দ' : 'New word'}
                </p>
                <WordCard
                  word={step.word}
                  language={language}
                  showTransliteration={settings.showTransliteration}
                />
                <Button
                  full
                  className="mt-6"
                  data-testid="intro-continue"
                  onClick={() => {
                    void introduceWord(step.word.id);
                    setScore((c) => ({ ...c, newWords: c.newWords + 1 }));
                    setIndex((c) => c + 1);
                  }}
                >
                  {language === 'bn' ? 'বুঝেছি' : 'Got it'}
                </Button>
              </div>
            )}

            {step.kind === 'choose-meaning' && (
              <ChooseMeaning
                step={step}
                language={language}
                answered={answered}
                onAnswer={(value) => {
                  if (answered) return;
                  const correct = value === step.answer;
                  setAnswered({ value, correct });
                  settle(correct, correct ? 'good' : 'again', [step.word], step.answer);
                }}
              />
            )}

            {step.kind === 'choose-arabic' && (
              <ChooseArabic
                step={step}
                language={language}
                answered={answered}
                onAnswer={(wordId) => {
                  if (answered) return;
                  const correct = wordId === step.word.id;
                  setAnswered({ value: wordId, correct });
                  settle(correct, correct ? 'good' : 'again', [step.word], step.word.arabic);
                }}
              />
            )}

            {step.kind === 'match' && (
              <Match
                step={step}
                language={language}
                onComplete={(mistakes) =>
                  settle(
                    mistakes === 0,
                    mistakes === 0 ? 'good' : 'hard',
                    step.pairs.map((pair) => pair.word),
                  )
                }
              />
            )}

            {step.kind === 'flashcard' && (
              <Flashcard
                step={step}
                language={language}
                showTransliteration={settings.showTransliteration}
                onAnswer={(knew) =>
                  settle(
                    knew,
                    knew ? 'easy' : 'again',
                    [step.word],
                    meaningIn(step.word, language) ?? undefined,
                  )
                }
              />
            )}

            {step.kind === 'spot-word' && (
              <SpotWord
                step={step}
                language={language}
                answered={
                  answered ? { index: Number(answered.value), correct: answered.correct } : null
                }
                onAnswer={(tokenIndex) => {
                  if (answered) return;
                  const correct = tokenIndex === step.answerIndex;
                  setAnswered({ value: String(tokenIndex), correct });
                  settle(correct, correct ? 'good' : 'again', [step.word]);
                }}
              />
            )}
          </FeedbackShell>
        </motion.div>
      </AnimatePresence>

      <Feedback state={feedback} correction={correction} language={language} />
    </Screen>
  );
}
