import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  buildLesson,
  canReturnToPreviousWord,
  introProgress,
  requeue,
  type LessonStep,
} from '../domain/lesson.ts';
import type { Grade } from '../domain/srs.ts';
import type { LearnerWord } from '../data/types.ts';
import { meaningIn } from '../data/types.ts';
import type { LessonScore } from '../domain/xp.ts';
import {
  feedbackCorrect,
  feedbackNudge,
  feedbackPair,
  feedbackWrong,
  unlockAudio,
} from '../audio/tones.ts';
import { copy, digits } from '../copy.ts';
import { useApp } from '../store/app.tsx';
import { Button } from '../ui/Button.tsx';
import { Feedback, FeedbackShell } from '../ui/Feedback.tsx';
import { isBackSwipe } from '../ui/gestures.ts';
import { Mascot } from '../ui/Mascot.tsx';
import { preloadMascot } from '../ui/mascot.ts';
import { Screen } from '../ui/Screen.tsx';
import { WordCard } from '../ui/WordCard.tsx';
import { ChooseArabic, ChooseMeaning } from './exercises/Choice.tsx';
import { Prompt } from './exercises/parts.tsx';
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
  const { words: allWords, surahs, settings, gradeWord, introduceWord, completeLesson } = useApp();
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
  // Whether the hand-off to the completion screen has been made. A ref
  // rather than state: it decides nothing about what is drawn, and it must be
  // true the instant it is set, not a render later.
  const handedOff = useRef(false);
  // Which way the cards should slide: forward by default, backwards when the
  // learner returns to a word, so going back looks like going back.
  const [direction, setDirection] = useState<1 | -1>(1);
  // Which words have already been counted as new. Going back to a card and
  // forward again must not count the same word twice.
  const counted = useRef<Set<string>>(new Set());

  const step = queue[index];
  const total = queue.length;
  const t = copy(language);

  // The next two drawings are a near certainty here: every answer in this
  // lesson is about to be one or the other. Fetching them now means the
  // moment an answer lands is not spent waiting for a picture of a bird.
  useEffect(() => {
    preloadMascot('celebrate', 64);
    preloadMascot('encourage', 64);
    // And the one at the end of it, which is the same file at either size.
    preloadMascot('excited', 120);
  }, []);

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

  /**
   * Moves on from a word card.
   *
   * Both halves are deliberately tap-proof. A card takes a moment to animate
   * out and its button is still on screen while it does, so an impatient double
   * tap arrives twice from the same card: the word must be counted once, and
   * the second tap must not carry the learner past the next word unseen.
   */
  const leaveIntro = useCallback(
    (wordId: string) => {
      void introduceWord(wordId);
      if (!counted.current.has(wordId)) {
        counted.current.add(wordId);
        setScore((current) => ({ ...current, newWords: current.newWords + 1 }));
      }
      setDirection(1);
      setIndex((current) => {
        const showing = queue[current];
        // Only the card actually on screen may advance the lesson.
        if (showing?.kind !== 'intro' || showing.word.id !== wordId) return current;
        return current + 1;
      });
    },
    [introduceWord, queue],
  );

  const goBackOneWord = useCallback(() => {
    if (!canReturnToPreviousWord(queue, index)) return;
    setDirection(-1);
    setIndex((current) => Math.max(0, current - 1));
  }, [index, queue]);

  const finish = useCallback(async () => {
    const earned = await completeLesson(lessonId, score);
    onFinish(score, earned);
  }, [completeLesson, lessonId, onFinish, score]);

  /**
   * The queue is empty: the lesson is over.
   *
   * This happens in an effect rather than on the way through the render that
   * discovers it. Finishing writes the XP and the streak to the store, and
   * writing to another component while React is in the middle of drawing this
   * one is a real error, not a style point — React says so in the console, and
   * what it warns about is a render that cannot be trusted to be repeatable.
   */
  useEffect(() => {
    if (step || handedOff.current) return;
    handedOff.current = true;
    void finish();
  }, [step, finish]);

  if (!step) {
    return (
      <Screen center>
        <p className="text-center text-sm text-muted">…</p>
      </Screen>
    );
  }

  const progress = total === 0 ? 0 : index / total;
  const introAt = introProgress(queue, index);
  const canGoBack = canReturnToPreviousWord(queue, index);

  return (
    <Screen>
      <header className="mb-6 flex items-center gap-3">
        <button
          onClick={onQuit}
          aria-label={language === 'bn' ? 'বন্ধ করুন' : 'Close'}
          data-testid="lesson-quit"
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
          {digits(Math.min(index + 1, total), language)}/{digits(total, language)}
        </span>
      </header>

      <AnimatePresence mode="wait">
        <motion.div
          key={step.id}
          initial={{ opacity: 0, x: 24 * direction }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 * direction }}
          transition={{ duration: 0.22 }}
          // Swiping right returns to the previous word card, and only there:
          // dragging is off for every exercise, so an answer already given can
          // never be swiped back into view.
          drag={canGoBack ? 'x' : false}
          dragDirectionLock
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={{ top: 0, bottom: 0, left: 0, right: 0.4 }}
          onDragEnd={(_event, info) => {
            if (isBackSwipe(info.offset.x, info.velocity.x)) goBackOneWord();
          }}
        >
          <FeedbackShell state={feedback}>
            {step.kind === 'intro' && (
              <div>
                <div className="relative mb-4 flex flex-col items-center">
                  {canGoBack && (
                    <button
                      onClick={goBackOneWord}
                      aria-label={t.previousWord}
                      data-testid="intro-back"
                      className="absolute -top-1 left-0 flex min-h-[3rem] min-w-[3rem] items-center justify-start text-xl text-muted"
                    >
                      <span aria-hidden="true">←</span>
                    </button>
                  )}
                  <Prompt spaced={false}>{t.newWord}</Prompt>
                  {introAt && (
                    <p
                      className="mt-1 text-xs tabular-nums text-muted"
                      data-testid="intro-progress"
                    >
                      {t.wordOf(
                        digits(introAt.position, language),
                        digits(introAt.total, language),
                      )}
                    </p>
                  )}
                </div>
                {/* He points at it, so there is no doubt what the new
                    word is. */}
                <Mascot pose="point-down" size={72} className="mx-auto mb-1" />
                <WordCard
                  word={step.word}
                  language={language}
                  showTransliteration={settings.showTransliteration}
                  surahs={surahs}
                />
                <Button
                  full
                  className="mt-6"
                  data-testid="intro-continue"
                  onClick={() => leaveIntro(step.word.id)}
                >
                  {t.gotIt}
                </Button>
              </div>
            )}

            {step.kind === 'choose-meaning' && (
              <ChooseMeaning
                step={step}
                language={language}
                showTransliteration={settings.showTransliteration}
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
                // Each pair is heard as it lands; the rise is kept for the end.
                onTry={(pairedUp) => {
                  void unlockAudio();
                  const options = {
                    soundEffects: settings.soundEffects,
                    vibration: settings.vibration,
                  };
                  if (pairedUp) feedbackPair(options);
                  else feedbackNudge(options);
                }}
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
                showTransliteration={settings.showTransliteration}
                surahs={surahs}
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
