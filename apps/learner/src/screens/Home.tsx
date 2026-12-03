import { Fragment } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { copy, digits } from '../copy.ts';
import { planPath, type SectionPlan, type UnitPlan } from '../domain/path.ts';
import { displayedStreak } from '../domain/streak.ts';
import { goalProgress } from '../domain/xp.ts';
import { isDue } from '../domain/srs.ts';
import type { LearnerWord, Language } from '../data/types.ts';
import { useApp } from '../store/app.tsx';
import { Khatam, Tick } from '../ui/Khatam.tsx';
import { Mascot } from '../ui/Mascot.tsx';

/**
 * The path.
 *
 * A night sky in deep emerald, and the lessons are khatam stars climbing a
 * winding gold trail: solid behind what is finished, dotted ahead. The one
 * star that is lit is the lesson to do next, with a card beside it — the
 * single next step this screen exists to make obvious (CLAUDE.md rule 4).
 */

/** How far a star sits from the middle, cycling as the trail winds. */
const SWING = [0, 54, 0, -54];
const ROW = 108;

interface Props {
  onStartLesson: (lessonId: string, words: LearnerWord[]) => void;
  onReview: () => void;
}

export function Home({ onStartLesson, onReview }: Props) {
  const { words, settings, stats, progress } = useApp();
  const now = new Date();
  const language = settings.language;
  const t = copy(language);

  const learned = new Set(progress.keys());
  const sections = planPath(words, stats.lessonsCompleted, language, learned);
  const dueCount = [...progress.values()].filter((p) => isDue(p.srs, now)).length;
  const streak = displayedStreak(stats.streak, now);
  const xpToday = stats.xpByDate[new Date().toISOString().slice(0, 10)] ?? 0;

  const taught = sections.flatMap((s) => s.units.flatMap((u) => u.lessons.flatMap((l) => l.words)));
  const current = sections
    .flatMap((section) => section.units.map((unit) => ({ section, unit })))
    .find(({ unit }) => unit.lessons.some((lesson) => lesson.state === 'current'));

  return (
    <div className="tone-dark min-h-dvh">
      <div className="night-glow">
        <div className="khatam-dark">
          <div className="mx-auto w-full max-w-md px-4 pb-28 pt-4">
            <Header
              language={language}
              streak={streak}
              xp={stats.xp}
              goal={goalProgress(xpToday, settings.dailyGoalMinutes)}
            />

            {current && (
              <UnitHeading
                language={language}
                section={current.section}
                unit={current.unit}
                learned={learned}
                taught={taught.length}
                learnedCount={learned.size}
              />
            )}

            {dueCount > 0 && (
              <button
                onClick={onReview}
                className="mb-8 flex w-full items-center justify-between rounded-2xl border border-line bg-raised/60 px-5 py-4 text-left"
              >
                <span>
                  <span className="block font-display text-base">
                    {language === 'bn' ? 'পুনরাবৃত্তি' : 'Review'}
                  </span>
                  <span className="text-xs text-muted">
                    {digits(dueCount, language)}{' '}
                    {language === 'bn' ? 'টি শব্দ প্রস্তুত' : 'words ready'}
                  </span>
                </span>
                <span className="text-gold">→</span>
              </button>
            )}

            {sections.length === 0 && (
              <div className="rounded-3xl border border-line bg-raised/50 px-5 py-10 text-center">
                <Mascot pose="sleep" size={96} className="mx-auto mb-4" />
                <p className="font-display text-base">{t.noWordsTitle}</p>
                <p className="mx-auto mt-2 max-w-xs text-sm text-muted">{t.noWordsBody}</p>
              </div>
            )}

            <div className="space-y-10">
              {sections.map((section) => (
                <section key={section.levelNumber} data-testid={`level-${section.levelNumber}`}>
                  <h2
                    className="eyebrow mb-5 text-gold"
                    data-testid={`level-name-${section.levelNumber}`}
                  >
                    {section.name}
                  </h2>

                  {section.units.map((unit) => (
                    <Fragment key={unit.unitNumber}>
                      {section.units.length > 1 && (
                        <p
                          className="eyebrow mb-2 text-muted"
                          data-testid={`unit-name-${section.levelNumber}-${unit.unitNumber}`}
                        >
                          {unit.name}
                        </p>
                      )}
                      <Trail unit={unit} language={language} onStartLesson={onStartLesson} />
                    </Fragment>
                  ))}
                </section>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Header({
  language,
  streak,
  xp,
  goal,
}: {
  language: Language;
  streak: number;
  xp: number;
  goal: number;
}) {
  return (
    <header className="relative mb-8">
      {/* The app's own name, in the script it teaches, barely there. */}
      <p
        lang="ar"
        aria-hidden="true"
        className="pointer-events-none absolute -top-2 right-0 select-none font-quran text-5xl leading-none text-ink opacity-[0.06]"
      >
        لِسَانُ ٱلْقُرْءَانِ
      </p>

      <div className="relative flex items-start justify-between">
        <h1 className="font-display text-xl leading-tight text-gold">
          {language === 'bn' ? 'লিসানুল কুরআন' : 'Lisanul Quran'}
        </h1>

        <div className="flex items-center gap-2">
          <Pill>
            <span className="text-[13px]" style={{ color: 'var(--c-flame)' }}>
              ◆
            </span>
            {digits(streak, language)}
          </Pill>
          <Pill>
            <span className="text-gold">{digits(xp, language)}</span>
            <span className="text-[9px] tracking-widest text-muted">XP</span>
          </Pill>
          <Pill>
            <span className="text-gold">{digits(Math.round(goal * 100), language)}%</span>
          </Pill>
        </div>
      </div>
    </header>
  );
}

function Pill({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-1 text-xs">
      {children}
    </span>
  );
}

/** The unit a learner is in, with how far through the course they are. */
function UnitHeading({
  language,
  section,
  unit,
  taught,
  learnedCount,
}: {
  language: Language;
  section: SectionPlan;
  unit: UnitPlan;
  learned: Set<string>;
  taught: number;
  learnedCount: number;
}) {
  const share = taught === 0 ? 0 : Math.min(learnedCount / taught, 1);
  return (
    <div className="mb-9">
      <p className="eyebrow text-gold">{section.name}</p>
      <h2 className="mt-1 font-display text-[2.25rem] leading-[1.15]">{unit.name}</h2>
      <div className="mt-4 h-0.5 w-full rounded bg-line">
        <motion.div
          className="h-0.5 rounded"
          style={{ backgroundColor: 'var(--gold)' }}
          initial={{ width: 0 }}
          animate={{ width: `${share * 100}%` }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
        />
      </div>
      <p className="mt-2 text-xs text-muted">
        {digits(learnedCount, language)} / {digits(taught, language)}{' '}
        {language === 'bn' ? 'শব্দ' : 'words'}
      </p>
    </div>
  );
}

/** One unit: its lessons as stars on a winding trail. */
function Trail({
  unit,
  language,
  onStartLesson,
}: {
  unit: UnitPlan;
  language: Language;
  onStartLesson: (lessonId: string, words: LearnerWord[]) => void;
}) {
  const stillness = useReducedMotion();
  const lessons = unit.lessons;
  const hasCurrent = lessons.some((lesson) => lesson.state === 'current');
  // Room under the last star for the card beside the current lesson.
  const height = lessons.length * ROW + (hasCurrent ? 56 : 8);
  const centre = 150;
  const at = (index: number) => ({
    x: centre + SWING[index % SWING.length]!,
    y: ROW / 2 + index * ROW,
  });

  const doneUpTo = lessons.findIndex((lesson) => lesson.state !== 'done');
  const solidUntil = doneUpTo === -1 ? lessons.length : doneUpTo;

  return (
    <div className="relative mb-6" style={{ height }}>
      <svg
        viewBox={`0 0 300 ${height}`}
        width="100%"
        height={height}
        className="absolute inset-0"
        aria-hidden="true"
        preserveAspectRatio="none"
      >
        {lessons.slice(1).map((lesson, index) => {
          const from = at(index);
          const to = at(index + 1);
          const walked = index + 1 <= solidUntil;
          return (
            <path
              key={lesson.lessonId}
              d={`M ${from.x} ${from.y} C ${from.x} ${from.y + 40}, ${to.x} ${to.y - 40}, ${to.x} ${to.y}`}
              fill="none"
              stroke="var(--gold)"
              strokeWidth={walked ? 1.6 : 1.2}
              strokeOpacity={walked ? 0.75 : 0.3}
              strokeDasharray={walked ? undefined : '3 7'}
              strokeLinecap="round"
            />
          );
        })}
      </svg>

      {lessons.map((lesson, index) => {
        const spot = at(index);
        const number = digits(lesson.lessonNumber, language);

        return (
          <Fragment key={lesson.lessonId}>
            <div
              className="absolute"
              style={{
                left: `${(spot.x / 300) * 100}%`,
                top: spot.y,
                transform: 'translate(-50%, -50%)',
              }}
            >
              <motion.button
                type="button"
                disabled={lesson.state === 'locked'}
                onClick={() => onStartLesson(lesson.lessonId, lesson.words)}
                data-testid={`lesson-${lesson.lessonId}`}
                data-state={lesson.state}
                whileTap={lesson.state === 'locked' || stillness ? undefined : { scale: 0.95 }}
                className="relative grid place-items-center disabled:cursor-default"
                aria-label={`${language === 'bn' ? 'পাঠ' : 'Lesson'} ${number}`}
              >
                {lesson.state === 'current' && !stillness && (
                  <>
                    <motion.span
                      className="absolute rounded-full border"
                      style={{ borderColor: 'var(--gold)', width: 96, height: 96 }}
                      initial={{ opacity: 0.5, scale: 0.9 }}
                      animate={{ opacity: [0.5, 0.1, 0.5], scale: [0.9, 1.08, 0.9] }}
                      transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                    />
                    <motion.span
                      className="absolute rounded-full border"
                      style={{ borderColor: 'var(--gold)', width: 76, height: 76, opacity: 0.35 }}
                      animate={{ scale: [1, 1.05, 1] }}
                      transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
                    />
                  </>
                )}

                {lesson.state === 'done' && (
                  <Khatam size={56} fill="foil" inner="rgba(11,36,27,0.35)">
                    <Tick size={18} color="#0B241B" />
                  </Khatam>
                )}

                {lesson.state === 'current' && (
                  <Khatam
                    size={72}
                    fill="var(--paper-raised)"
                    stroke="var(--gold)"
                    strokeWidth={2}
                    inner="rgba(217,184,102,0.55)"
                  >
                    <span className="font-display text-lg text-[color:var(--paper-ink)]">
                      {number}
                    </span>
                  </Khatam>
                )}

                {lesson.state === 'locked' && (
                  <Khatam
                    size={52}
                    fill="var(--night-deep)"
                    stroke="var(--night-line)"
                    strokeWidth={1.2}
                  >
                    <span className="text-xs text-muted">{number}</span>
                  </Khatam>
                )}
              </motion.button>
            </div>

            {lesson.state === 'current' && (
              <motion.div
                initial={stillness ? false : { opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.35, ease: 'easeOut' }}
                className="absolute flex max-w-[11rem] items-center gap-2"
                style={
                  // Beside the star, on whichever side has the room, so the
                  // trail below stays clear.
                  // A star in the middle or to the right has room on its
                  // left, and the other way about, so the card never runs off
                  // the edge of a narrow phone.
                  SWING[index % SWING.length]! >= 0
                    ? { right: `${((300 - spot.x) / 300) * 100 + 13}%`, top: spot.y - 34 }
                    : { left: `${(spot.x / 300) * 100 + 13}%`, top: spot.y - 34 }
                }
              >
                <div className="tone-paper w-[9.5rem] rounded-2xl border border-[color:var(--paper-line)] px-3 py-2.5 shadow-lg">
                  <p className="font-display text-[0.8125rem] leading-snug">
                    {language === 'bn' ? 'পাঠ' : 'Lesson'} {number} ·{' '}
                    {digits(lesson.words.length, language)}{' '}
                    {language === 'bn' ? 'টি নতুন শব্দ' : 'new words'}
                  </p>
                  <button
                    type="button"
                    onClick={() => onStartLesson(lesson.lessonId, lesson.words)}
                    className="mt-2 w-full rounded-xl bg-[color:var(--night-deep)] px-4 py-2 text-xs font-semibold text-[color:var(--paper-raised)]"
                    data-testid={`start-${lesson.lessonId}`}
                  >
                    {language === 'bn' ? 'শুরু করুন' : 'Start'}
                  </button>
                </div>
                <Mascot pose="read" size={56} />
              </motion.div>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}
