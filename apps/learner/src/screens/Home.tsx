import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { copy, digits } from '../copy.ts';
import {
  allLessons,
  currentStep,
  opensJourney,
  planJourney,
  type LessonPlan,
  type RegionPlan,
} from '../domain/journey.ts';
import { journeyByNumber, journeyName } from '@lisanul/shared/regions';
import { RegionArt } from '../ui/RegionArt.tsx';
import { regionsToKeep, warmRegionArt } from '../ui/regionArt.ts';
import {
  daysBetween,
  daysLeftToRestore,
  displayedStreak,
  isActiveToday,
  restorable,
  toLocalDate,
  type Lapse,
} from '../domain/streak.ts';
import { goalProgress } from '../domain/xp.ts';
import { isDue } from '../domain/srs.ts';
import type { LearnerWord, Language } from '../data/types.ts';
import { useApp } from '../store/app.tsx';
import { Khatam, Tick } from '../ui/Khatam.tsx';
import { Bubble } from '../ui/hudhud/Bubble.tsx';
import { PROPS } from '../ui/hudhud/props.tsx';
import { Hudhud, type Act } from '../ui/hudhud/Hudhud.tsx';
import { says, type Occasion } from '../ui/hudhud/says.ts';

/**
 * The journey.
 *
 * One continuous path, from the first lesson to the last. It winds up through
 * named places — Cave Hira, where the first word was given, and on — and each
 * place colours its own stretch of the night around it. There are no levels
 * and no units: how far along a learner is, is one number.
 *
 * The lessons are khatam stars on a gold trail, solid behind what is finished
 * and dotted ahead. One star is lit, with a card beside it and Hudhud standing
 * at it: the single next step this screen exists to make obvious (CLAUDE.md
 * rule 4).
 */

/** How far a star sits from the middle, cycling as the trail winds. */
const SWING = [0, 54, 0, -54];
const ROW = 108;
/** How far the trail reaches up past the first star, to the region's marker. */
const LEAD_IN = 34;

/**
 * The trail, where it has not been walked yet: ivory, and solid.
 *
 * It used to be a thin dotted gold, which read well enough against a plain
 * dark screen and disappeared the moment there was a painting behind it. A
 * solid light line with a shadow under it reads on a night cave and on a
 * noon desert alike, which is what a path across fourteen different places
 * has to do. Behind, where it has been walked, it is gold.
 *
 * The ivory is the app's own paper, not a colour of its own.
 */
const TRAIL_INK = 'var(--paper-bg)';
const TRAIL_WIDTH = 7;

/** Hudhud on the path, half again the size he walked at before. */
const WALKER = 84;

interface Props {
  onStartLesson: (lessonId: string, words: LearnerWord[]) => void;
  onReview: () => void;
  /** The jar, always within reach — see the note by the link at the foot. */
  onJar: () => void;
}

export function Home({ onStartLesson, onReview, onJar }: Props) {
  const { words, regions, settings, stats, progress, restoreStreak } = useApp();
  // The offer to spend a feather, put away for this visit. It passes on its
  // own after a few days; nothing is lost either way.
  const [askedAlready, setAskedAlready] = useState(false);
  const now = new Date();
  const language = settings.language;
  const t = copy(language);

  const learned = new Set(progress.keys());
  const journey = planJourney(words, stats.lessonsCompleted, language, learned, regions);
  const dueCount = [...progress.values()].filter((p) => isDue(p.srs, now)).length;
  const streak = displayedStreak(stats.streak, now);
  const xpToday = stats.xpByDate[new Date().toISOString().slice(0, 10)] ?? 0;

  const taught = allLessons(journey).reduce((total, lesson) => total + lesson.words.length, 0);
  const here = currentStep(journey);
  const waiting = askedAlready ? null : restorable(stats.streak, now);
  // Today's share is already done. Nothing closes and nothing is pushed —
  // Hudhud simply sits down, and the path is still there to walk on.
  const goal = goalProgress(xpToday, settings.dailyGoalMinutes);
  // Back after a few days away. He is glad to see you and that is all: no
  // count of what was missed, no apology asked for (spec 2.6).
  const away = stats.streak.lastActiveDate
    ? daysBetween(stats.streak.lastActiveDate, toLocalDate(now))
    : 0;
  const back = away >= 2 && !isActiveToday(stats.streak, now);
  const mood: WalkerMood = goal >= 1 ? 'resting' : back ? 'welcome' : 'walking';

  // The place the learner is in, and the one after it. Those two paintings
  // are fetched at once and kept, so a walk that carries on with no network
  // still arrives somewhere painted (CLAUDE.md rule 5). The rest of the path
  // loads as it is scrolled to, which is nine megabytes not spent.
  const keep = useMemo(() => regionsToKeep(journey), [journey]);
  const painted = useMemo(() => new Set(keep), [keep]);

  useEffect(() => {
    for (const key of keep) warmRegionArt(key);
  }, [keep]);

  return (
    <div className="tone-dark min-h-dvh">
      <div className="night-glow">
        <div className="khatam-dark">
          <div className="mx-auto w-full max-w-md px-4 pb-28 pt-4">
            <Header language={language} streak={streak} xp={stats.xp} goal={goal} />

            {waiting && (
              <Restore
                language={language}
                lapse={waiting}
                now={now}
                onUse={() => void restoreStreak()}
                onLater={() => setAskedAlready(true)}
              />
            )}

            {here && (
              <Standing
                language={language}
                region={here.region}
                lesson={here.lesson}
                lessons={allLessons(journey).length}
                taught={taught}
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

            {journey.length === 0 && (
              <div className="rounded-3xl border border-line bg-raised/50 px-5 py-10 text-center">
                <Hudhud act="idle" size={96} className="mx-auto mb-4" />
                <p className="font-display text-base">{t.noWordsTitle}</p>
                <p className="mx-auto mt-2 max-w-xs text-sm text-muted">{t.noWordsBody}</p>
              </div>
            )}

            {journey.map((region, at) => (
              <Fragment key={region.key}>
                {opensJourney(journey, at) && (
                  <JourneyLabel number={region.journey} language={language} />
                )}
                <Region
                  region={region}
                  language={language}
                  mood={mood}
                  painted={painted.has(region.key)}
                  onStartLesson={onStartLesson}
                />
              </Fragment>
            ))}

            {journey.length > 0 && <TrailEnd language={language} />}

            {/*
              One quiet line, always there, whatever kind of day it is: the
              jar is never behind a streak, a level or a lesson (spec 3.5), so
              it does not wait at the end of anything. It is written small
              because the path is the point of this screen.
            */}
            <button
              type="button"
              onClick={onJar}
              data-testid="home-jar"
              className="mx-auto mt-10 block min-h-11 text-center text-xs text-muted underline decoration-line underline-offset-4"
            >
              {language === 'bn' ? 'আজ কেমন লাগছে?' : 'How are you feeling today?'}
            </button>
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

/** Where the learner is standing: the place, and how far along the path. */
/**
 * The streak that is waiting, and the feather that would bring it back.
 *
 * Said once, plainly, and only while the chance is still there (spec 3.7).
 * There is no countdown ticking down on screen, no "don't lose it!", and no
 * way to buy a feather — this card can only ever spend one that was earned.
 * "Not now" puts it away without argument.
 */
function Restore({
  language,
  lapse,
  now,
  onUse,
  onLater,
}: {
  language: Language;
  lapse: Lapse;
  now: Date;
  onUse: () => void;
  onLater: () => void;
}) {
  const bn = language === 'bn';
  const days = digits(lapse.length, language);
  const left = digits(daysLeftToRestore(lapse, now), language);

  return (
    <section
      data-testid="restore-streak"
      className="mb-8 rounded-3xl border border-gold/35 bg-raised/50 px-5 py-5"
    >
      <div className="flex items-start gap-4">
        {/* The feather is his to give, and it is already in his hand. */}
        <Hudhud act="idle" prop={PROPS.feather} size={56} className="-mt-2 shrink-0" />
        <div className="flex-1">
          <p className="font-display text-base">
            {bn ? `${days} দিনের ধারাটি অপেক্ষা করছে` : `Your ${days}-day streak is waiting`}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            {bn
              ? `হুদহুদের একটি পালক দিলে ধারাটি ফিরে আসবে। আরও ${left} দিন সুযোগ আছে।`
              : `A Hudhud feather will bring it back. The chance is here for ${left} more ${daysLeftToRestore(lapse, now) === 1 ? 'day' : 'days'}.`}
          </p>
        </div>
      </div>

      <div className="mt-4 flex gap-3">
        <button
          type="button"
          onClick={onUse}
          data-testid="use-feather"
          className="foil min-h-11 flex-1 rounded-2xl px-4 py-2.5 font-display text-sm text-[color:var(--night-bg)]"
        >
          {bn ? 'একটি পালক দিন' : 'Use a feather'}
        </button>
        <button
          type="button"
          onClick={onLater}
          className="min-h-11 rounded-2xl border border-line px-4 py-2.5 text-sm text-muted"
        >
          {bn ? 'এখন নয়' : 'Not now'}
        </button>
      </div>
    </section>
  );
}

function Standing({
  language,
  region,
  lesson,
  lessons,
  taught,
  learnedCount,
}: {
  language: Language;
  region: RegionPlan;
  lesson: LessonPlan;
  lessons: number;
  taught: number;
  learnedCount: number;
}) {
  const share = taught === 0 ? 0 : Math.min(learnedCount / taught, 1);
  return (
    <div className="mb-9">
      <p className="eyebrow text-gold">
        {language === 'bn' ? 'পাঠ' : 'Lesson'} {digits(lesson.lessonNumber, language)}{' '}
        <span className="text-muted">/ {digits(lessons, language)}</span>
      </p>
      <h2 className="mt-1 font-display text-[2.25rem] leading-[1.15]" data-testid="standing-region">
        {region.name}
      </h2>
      {region.about && <p className="mt-1.5 max-w-xs text-sm text-muted">{region.about}</p>}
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

/**
 * One place on the path: its name across the night, its own colour behind it,
 * and its lessons winding up out of it.
 *
 * The glow is the place's; everything else is the app's. A region cannot
 * recolour the gold or the ivory, so fourteen places cannot make fourteen
 * different-looking apps.
 */
function Region({
  region,
  language,
  mood,
  painted,
  onStartLesson,
}: {
  region: RegionPlan;
  language: Language;
  mood: WalkerMood;
  /** Whether this place's painting is wanted at once rather than on approach. */
  painted: boolean;
  onStartLesson: (lessonId: string, words: LearnerWord[]) => void;
}) {
  const stillness = useReducedMotion();
  const walked = region.state === 'done';

  return (
    <section data-testid={`region-${region.key}`} data-state={region.state} className="relative">
      {/* The place itself, painted. First in the section, so everything after
          it — the glow, the name, the trail, Hudhud — paints on top. */}
      <RegionArt regionKey={region.key} eager={painted} />

      {/*
        The place's own light, behind its stretch of the path.

        Its centre used to sit on the box's own top edge, which meant the
        colour was at full strength exactly where the box began. Over the
        plain night that was invisible; over a painting it drew a line across
        the path at every region. So the light is centred inside its box now
        and faded out at both ends, and it is quieter than it was, because a
        painted place already has light of its own.
      */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-10 h-72 opacity-45"
        style={{
          background: `radial-gradient(65% 60% at 50% 38%, ${region.theme.glow} 0%, transparent 72%)`,
          maskImage:
            'linear-gradient(to bottom, transparent 0%, black 38%, black 72%, transparent 100%)',
          WebkitMaskImage:
            'linear-gradient(to bottom, transparent 0%, black 38%, black 72%, transparent 100%)',
        }}
      />

      <motion.div
        initial={stillness ? false : { opacity: 0, y: 10 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="over-art relative pb-3 pt-6 text-center"
      >
        <p className="eyebrow text-muted">
          {language === 'bn' ? 'অঞ্চল' : 'Region'} {digits(region.number, language)}
        </p>
        <h3
          className="mt-1 font-display text-lg"
          style={{ color: walked ? 'var(--gold)' : undefined }}
          data-testid={`region-name-${region.key}`}
        >
          {region.name}
        </h3>
        <div className="mx-auto mt-2 flex items-center justify-center gap-2">
          <span className="h-px w-8" style={{ backgroundColor: region.theme.accent }} />
          <Khatam
            size={10}
            fill={region.state === 'locked' ? 'var(--night-line)' : region.theme.accent}
          />
          <span className="h-px w-8" style={{ backgroundColor: region.theme.accent }} />
        </div>
      </motion.div>

      <Trail region={region} language={language} mood={mood} onStartLesson={onStartLesson} />
    </section>
  );
}

/** One place's lessons, as stars on a winding trail. */
function Trail({
  region,
  language,
  mood,
  onStartLesson,
}: {
  region: RegionPlan;
  language: Language;
  mood: WalkerMood;
  onStartLesson: (lessonId: string, words: LearnerWord[]) => void;
}) {
  const stillness = useReducedMotion();
  const lessons = region.lessons;
  const hasCurrent = lessons.some((lesson) => lesson.state === 'current');

  // What he is saying, if anything. One line at a time, gone on its own:
  // nothing here is a dialog and nothing here waits for an answer.
  const [said, setSaid] = useState<string | null>(null);
  const turn = useRef(0);
  const hush = useRef<number | undefined>(undefined);
  const speak = useCallback(
    (occasion: Occasion) => {
      turn.current += 1;
      setSaid(says(occasion, language, { region: region.key, turn: turn.current }));
      window.clearTimeout(hush.current);
      hush.current = window.setTimeout(() => setSaid(null), 3400);
    },
    [language, region.key],
  );
  useEffect(() => () => window.clearTimeout(hush.current), []);
  // Room under the last star for the card beside the current lesson.
  const height = lessons.length * ROW + (hasCurrent ? 56 : 8);
  const centre = 150;
  const at = (index: number) => ({
    x: centre + SWING[index % SWING.length]!,
    y: ROW / 2 + index * ROW,
  });

  const doneUpTo = lessons.findIndex((lesson) => lesson.state !== 'done');
  const solidUntil = doneUpTo === -1 ? lessons.length : doneUpTo;

  // Hudhud goes to the next star rather than appearing at it. When the
  // lesson he is standing on changes, he is put back where he was and hops
  // across, so finishing one and starting the next is one movement along
  // the path instead of a cut.
  const box = useRef<HTMLDivElement | null>(null);
  const standingAt = lessons.findIndex((lesson) => lesson.state === 'current');
  const wasAt = useRef<number | null>(null);
  const [hop, setHop] = useState<{ dx: number; dy: number; run: number } | null>(null);
  const hops = useRef(0);

  useEffect(() => {
    const before = wasAt.current;
    wasAt.current = standingAt;
    if (before === null || before === standingAt || before < 0 || standingAt < 0) return;
    if (stillness) {
      speak('arrive');
      return;
    }
    // SWING is in the trail's own 300 units; the column it is drawn in is
    // whatever the screen gives, so the sideways part of the hop has to be
    // measured rather than assumed. The drop is already in pixels.
    const wide = box.current?.clientWidth ?? 300;
    const across = SWING[before % SWING.length]! - SWING[standingAt % SWING.length]!;
    hops.current += 1;
    setHop({
      dx: (across * wide) / 300,
      dy: (before - standingAt) * ROW,
      run: hops.current,
    });
  }, [standingAt, stillness, speak]);

  return (
    <div className="relative mb-2" ref={box} style={{ height }}>
      <svg
        viewBox={`0 0 300 ${height}`}
        width="100%"
        height={height}
        className="absolute inset-0 overflow-visible"
        aria-hidden="true"
        preserveAspectRatio="none"
        /* The shadow is on the whole path at once: drawn per segment it
           would pile up at every join and read as a dark bead there. */
        style={{ filter: 'drop-shadow(0 2px 3px rgba(6,20,15,0.55))' }}
      >
        {/* The trail comes down out of the place's own marker above it, so
            one region runs into the next without a break in the path. */}
        <path
          d={`M ${at(0).x} ${-LEAD_IN} C ${at(0).x} ${-10}, ${at(0).x} ${10}, ${at(0).x} ${at(0).y}`}
          fill="none"
          stroke={solidUntil > 0 ? 'var(--gold)' : TRAIL_INK}
          strokeWidth={TRAIL_WIDTH}
          strokeOpacity={solidUntil > 0 ? 0.9 : 0.75}
          strokeLinecap="round"
          // The stroke is in screen pixels, not in the viewBox: this svg is
          // stretched to the column's width with preserveAspectRatio="none",
          // so a stroke measured in user units comes out thicker across than
          // along, and a different thickness on every screen.
          vectorEffect="non-scaling-stroke"
        />
        {lessons.slice(1).map((lesson, index) => {
          const from = at(index);
          const to = at(index + 1);
          const walked = index + 1 <= solidUntil;
          return (
            <path
              key={lesson.lessonId}
              d={`M ${from.x} ${from.y} C ${from.x} ${from.y + 40}, ${to.x} ${to.y - 40}, ${to.x} ${to.y}`}
              fill="none"
              stroke={walked ? 'var(--gold)' : TRAIL_INK}
              strokeWidth={TRAIL_WIDTH}
              strokeOpacity={walked ? 0.95 : 0.8}
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          );
        })}
      </svg>

      {lessons.map((lesson, index) => {
        const spot = at(index);
        const number = digits(lesson.lessonNumber, language);
        /** True when the card goes against the left edge. */
        const cardAt = SWING[index % SWING.length]! >= 0;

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
                // A locked star is not dead: tapping it gets an answer from
                // Hudhud rather than nothing at all, which is the difference
                // between a path with a gate on it and a path that is broken.
                aria-disabled={lesson.state === 'locked' || undefined}
                onClick={() => {
                  if (lesson.state === 'locked') {
                    speak('locked');
                    return;
                  }
                  onStartLesson(lesson.lessonId, lesson.words);
                }}
                data-testid={`lesson-${lesson.lessonId}`}
                data-state={lesson.state}
                whileTap={stillness ? undefined : { scale: 0.95 }}
                className="relative grid place-items-center"
                aria-label={`${language === 'bn' ? 'পাঠ' : 'Lesson'} ${number}`}
              >
                {lesson.state === 'current' && !stillness && (
                  <>
                    <motion.span
                      className="absolute rounded-full border"
                      style={{ borderColor: 'var(--gold)', width: 112, height: 112 }}
                      initial={{ opacity: 0.5, scale: 0.9 }}
                      animate={{ opacity: [0.5, 0.1, 0.5], scale: [0.9, 1.08, 0.9] }}
                      transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                    />
                    <motion.span
                      className="absolute rounded-full border"
                      style={{ borderColor: 'var(--gold)', width: 92, height: 92, opacity: 0.35 }}
                      animate={{ scale: [1, 1.05, 1] }}
                      transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
                    />
                  </>
                )}

                {lesson.state === 'done' && (
                  <Khatam
                    size={66}
                    fill="foil"
                    inner="rgba(11,36,27,0.35)"
                    className="[filter:var(--star-shadow)]"
                  >
                    <Tick size={21} color="#0B241B" />
                  </Khatam>
                )}

                {lesson.state === 'current' && (
                  <Khatam
                    size={84}
                    fill="var(--night-bg)"
                    stroke="var(--gold)"
                    strokeWidth={3}
                    inner="rgba(217,184,102,0.45)"
                    className="[filter:var(--star-shadow)]"
                  >
                    <span className="font-display text-xl text-[color:var(--paper-raised)]">
                      {number}
                    </span>
                  </Khatam>
                )}

                {lesson.state === 'locked' && (
                  // Still clearly a star on the path, and clearly not yet
                  // open: the rim is the same gold, held well back.
                  <Khatam
                    size={62}
                    fill="rgba(11,36,27,0.86)"
                    stroke="rgba(217,184,102,0.45)"
                    strokeWidth={2}
                    className="[filter:var(--star-shadow)]"
                  >
                    <span className="text-sm font-semibold text-[color:rgba(244,238,225,0.72)]">
                      {number}
                    </span>
                  </Khatam>
                )}
              </motion.button>
            </div>

            {lesson.state === 'current' && (
              <>
                {/*
                  The card goes against whichever edge the star leaves room
                  for — a star in the middle or to the right has its room on
                  the left, and the other way about — and it is anchored to
                  that edge rather than measured out from the star, so on the
                  narrowest phone it cannot be pushed off the screen.
                */}
                <motion.div
                  initial={stillness ? false : { opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.35, ease: 'easeOut' }}
                  className="tone-paper absolute w-[8.5rem] rounded-2xl border border-[color:var(--paper-line)] px-3 py-2.5 shadow-lg"
                  style={cardAt ? { left: 0, top: spot.y - 34 } : { right: 0, top: spot.y - 34 }}
                >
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
                </motion.div>

                {/* Hudhud is standing at this lesson, on the far side of
                    the star from the card — and he got here by hopping from
                    the last one rather than appearing. */}
                <motion.div
                  key={hop ? `hop-${hop.run}` : 'stood'}
                  className="absolute"
                  initial={hop ? { x: hop.dx, y: hop.dy } : false}
                  animate={{ x: 0, y: 0 }}
                  transition={{ duration: 0.72, ease: [0.3, 0.9, 0.4, 1] }}
                  onAnimationComplete={() => {
                    if (!hop) return;
                    setHop(null);
                    speak('arrive');
                  }}
                  style={
                    cardAt
                      ? { left: `calc(${(spot.x / 300) * 100}% + 2.9rem)`, top: spot.y - 46 }
                      : {
                          right: `calc(${((300 - spot.x) / 300) * 100}% + 2.9rem)`,
                          top: spot.y - 46,
                        }
                  }
                >
                  <div className="relative">
                    {/* He stands on the far side of the star from the card,
                        so the bubble opens back towards the middle of the
                        screen or it hangs off the edge of a phone. */}
                    <Bubble say={said} side={cardAt ? 'left' : 'right'} />
                    <Walker
                      mood={mood}
                      travelling={Boolean(hop)}
                      facing={cardAt ? 'right' : 'left'}
                      onPoke={() => speak('poke')}
                      language={language}
                    />
                  </div>
                </motion.div>
              </>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}

/**
 * Hudhud, where the learner is.
 *
 * He takes a step on the spot — a walk, rather than the bob he does when he is
 * only watching — because the next thing on this screen is to go on. Once the
 * day's share is done he sits down at the same star instead: the path is still
 * open, and he is not asking for more. And after a few days away he is simply
 * pleased you came back.
 */
type WalkerMood = 'walking' | 'resting' | 'welcome';

function Walker({
  mood,
  travelling,
  facing,
  onPoke,
  language,
}: {
  mood: WalkerMood;
  /** Mid-hop, on his way to the next star. */
  travelling: boolean;
  facing: 'left' | 'right';
  onPoke: () => void;
  language: Language;
}) {
  const stillness = useReducedMotion();
  // Tapped, he does a little turn and then goes back to whatever he was
  // doing. The timer is cleared on the way out so a tap on the last star
  // before a screen change cannot set state on a walker that has gone.
  const [pleased, setPleased] = useState(false);
  const settle = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(settle.current), []);

  const act: Act = travelling
    ? 'hop'
    : pleased
      ? 'celebrate'
      : mood === 'resting'
        ? 'idle'
        : mood === 'welcome'
          ? 'wave'
          : 'walk';

  return (
    <Hudhud
      act={act}
      size={WALKER}
      facing={facing}
      label={language === 'bn' ? 'হুদহুদ' : 'Hudhud'}
      onClick={() => {
        onPoke();
        if (stillness) return;
        setPleased(true);
        window.clearTimeout(settle.current);
        settle.current = window.setTimeout(() => setPleased(false), 1100);
      }}
    />
  );
}

/**
 * Which journey this stretch of path belongs to.
 *
 * Said once, where the journey opens, and not again: the path is still one
 * walk, and a label over every place would turn it back into a list of units.
 */
function JourneyLabel({ number, language }: { number: number; language: Language }) {
  const journey = journeyByNumber(number);
  if (!journey) return null;

  return (
    <p
      className="over-art eyebrow mb-5 text-center text-[11px] text-gold"
      data-testid={`journey-${number}`}
    >
      {journeyName(journey, language)}
    </p>
  );
}

/** Where the path runs out, for now. */
function TrailEnd({ language }: { language: Language }) {
  return (
    <div className="pb-4 pt-2 text-center">
      <Khatam size={14} fill="var(--night-line)" />
      <p className="mt-3 text-xs text-muted">
        {language === 'bn' ? 'পথ এখানেই শেষ — আরও আসছে' : 'The path ends here — for now'}
      </p>
    </div>
  );
}
