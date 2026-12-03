import { motion } from 'motion/react';
import { copy, digits } from '../copy.ts';
import { planPath } from '../domain/path.ts';
import { displayedStreak } from '../domain/streak.ts';
import { goalProgress } from '../domain/xp.ts';
import { isDue } from '../domain/srs.ts';
import type { LearnerWord } from '../data/types.ts';
import { useApp } from '../store/app.tsx';
import { Ring } from '../ui/Ring.tsx';
import { Screen } from '../ui/Screen.tsx';

interface Props {
  onStartLesson: (lessonId: string, words: LearnerWord[]) => void;
  onReview: () => void;
}

export function Home({ onStartLesson, onReview }: Props) {
  const { words, settings, stats, progress } = useApp();
  const now = new Date();
  const language = settings.language;

  // The words already in the learner's bank, so a lesson they have finished
  // stays finished even if the course has been rearranged since.
  const learned = new Set(progress.keys());
  const sections = planPath(words, stats.lessonsCompleted, language, learned);
  const dueCount = [...progress.values()].filter((p) => isDue(p.srs, now)).length;
  const streak = displayedStreak(stats.streak, now);
  const xpToday = stats.xpByDate[new Date().toISOString().slice(0, 10)] ?? 0;

  return (
    <Screen>
      <header className="mb-6 flex items-center justify-between">
        <div>
          <p className="text-2xl font-bold">
            {digits(streak, language)} <span className="text-base font-medium text-muted">🔥</span>
          </p>
          <p className="text-xs text-muted">{language === 'bn' ? 'দিনের ধারা' : 'day streak'}</p>
          <p className="mt-2 text-sm font-semibold text-gold">
            {digits(stats.xp, language)} <span className="text-xs font-medium text-muted">XP</span>
          </p>
        </div>

        <Ring
          progress={goalProgress(xpToday, settings.dailyGoalMinutes)}
          size={76}
          label={`${digits(Math.round(goalProgress(xpToday, settings.dailyGoalMinutes) * 100), language)}%`}
          sublabel={language === 'bn' ? 'আজকের লক্ষ্য' : 'daily goal'}
        />
      </header>

      {dueCount > 0 && (
        <motion.button
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          whileTap={{ scale: 0.99 }}
          onClick={onReview}
          className="card mb-6 flex w-full items-center justify-between px-5 py-4 text-left"
        >
          <span>
            <span className="block text-base font-semibold">
              {language === 'bn' ? 'পুনরাবৃত্তি' : 'Review'}
            </span>
            <span className="text-xs text-muted">
              {digits(dueCount, language)} {language === 'bn' ? 'টি শব্দ প্রস্তুত' : 'words ready'}
            </span>
          </span>
          <span className="text-gold">→</span>
        </motion.button>
      )}

      {sections.length === 0 && (
        <div className="card px-5 py-10 text-center">
          <p className="text-base font-semibold">{copy(language).noWordsTitle}</p>
          <p className="mx-auto mt-2 max-w-xs text-sm text-muted">{copy(language).noWordsBody}</p>
        </div>
      )}

      <div className="space-y-10">
        {sections.map((section) => (
          <section key={section.levelNumber} data-testid={`level-${section.levelNumber}`}>
            <h2
              className="mb-4 text-sm font-bold"
              data-testid={`level-name-${section.levelNumber}`}
            >
              {section.name}
            </h2>

            {section.units.map((unit) => (
              <div key={unit.unitNumber} className="mb-6 last:mb-0">
                {/* The unit's own name: "Unit 3" in the graded levels, the
                    subject in Level 3. A level with one unit says it once. */}
                {section.units.length > 1 && (
                  <h3
                    className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted"
                    data-testid={`unit-name-${section.levelNumber}-${unit.unitNumber}`}
                  >
                    {unit.name}
                  </h3>
                )}

                <ol className="relative space-y-3 ps-7">
                  <span className="absolute inset-y-2 start-3 w-0.5 rounded bg-line" aria-hidden />
                  {unit.lessons.map((lesson) => (
                    <li key={lesson.lessonId} className="relative">
                      <span
                        className={`absolute -start-[1.1rem] top-1/2 h-3 w-3 -translate-y-1/2 rounded-full border-2 ${
                          lesson.state === 'done'
                            ? 'border-green bg-green'
                            : lesson.state === 'current'
                              ? 'border-gold bg-gold'
                              : 'border-line bg-surface'
                        }`}
                        aria-hidden
                      />
                      <motion.button
                        whileTap={lesson.state === 'locked' ? undefined : { scale: 0.98 }}
                        animate={
                          lesson.state === 'current'
                            ? {
                                boxShadow: [
                                  '0 0 0 0 rgba(180,135,58,0)',
                                  '0 0 0 8px rgba(180,135,58,0.14)',
                                  '0 0 0 0 rgba(180,135,58,0)',
                                ],
                              }
                            : {}
                        }
                        transition={
                          lesson.state === 'current'
                            ? { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }
                            : undefined
                        }
                        disabled={lesson.state === 'locked'}
                        onClick={() => onStartLesson(lesson.lessonId, lesson.words)}
                        className={`card flex w-full items-center justify-between px-4 py-3.5 text-left ${
                          lesson.state === 'locked' ? 'opacity-45' : ''
                        } ${lesson.state === 'current' ? 'ring-2 ring-gold' : ''}`}
                        data-testid={`lesson-${lesson.lessonId}`}
                        data-state={lesson.state}
                      >
                        <span>
                          <span className="block text-sm font-semibold">
                            {language === 'bn' ? 'পাঠ' : 'Lesson'}{' '}
                            {digits(lesson.lessonNumber, language)}
                          </span>
                          <span className="text-xs text-muted">
                            {digits(lesson.words.length, language)}{' '}
                            {language === 'bn' ? 'টি শব্দ' : 'words'}
                          </span>
                        </span>
                        <span className="text-xs text-muted">
                          {lesson.state === 'done' ? '✓' : lesson.state === 'locked' ? '🔒' : '▶'}
                        </span>
                      </motion.button>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </section>
        ))}
      </div>
    </Screen>
  );
}
