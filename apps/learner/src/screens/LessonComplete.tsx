import { Hudhud } from '../ui/hudhud/Hudhud.tsx';
import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { digits } from '../copy.ts';
import { accuracy, type LessonScore } from '../domain/xp.ts';
import { displayedStreak } from '../domain/streak.ts';
import { giftName, type Gift } from '../domain/gifts.ts';
import { feedbackCelebrate } from '../audio/tones.ts';
import { useApp } from '../store/app.tsx';
import { CelebrationFlight } from '../ui/Flight.tsx';
import { Khatam, Tick } from '../ui/Khatam.tsx';
import { GiftFace, ShareGift } from '../ui/GiftView.tsx';
import { HeroMoment } from '../ui/HeroMoment.tsx';
import { HeroStory } from './Heroes.tsx';
import type { Hero } from '@lisanul/shared';

interface Props {
  score: LessonScore;
  earnedXp: number;
  /** What this lesson earned, if anything. Usually nothing. */
  given: Gift[];
  /** Someone this moment reminded Hudhud of. Rarely anyone (spec 3.6). */
  met: Hero | null;
  onDone: () => void;
}

/**
 * The end of a lesson.
 *
 * A gold medal on a night sky, rays around it, and three plain numbers. It is
 * meant to feel like something was earned and finished, without fireworks or
 * noise — the tone of the app is a quiet evening's study, not an arcade.
 */
export function LessonComplete({ score, earnedXp, given, met, onDone }: Props) {
  const { settings, stats } = useApp();
  const [reading, setReading] = useState(false);
  const language = settings.language;
  const bn = language === 'bn';
  const streak = displayedStreak(stats.streak, new Date());
  const stillness = useReducedMotion();
  // Where motion is unwelcome the number is simply there from the start.
  const [shown, setShown] = useState(() => (stillness ? earnedXp : 0));

  useEffect(() => {
    feedbackCelebrate({ soundEffects: settings.soundEffects, vibration: settings.vibration });
  }, [settings.soundEffects, settings.vibration]);

  // The XP counts up rather than appearing, so the number is watched.
  useEffect(() => {
    if (stillness) return;
    let frame = 0;
    const started = performance.now();
    const tick = (time: number) => {
      // Clamped at both ends. A frame's timestamp and `performance.now()` do
      // not always share an origin, and a negative share would count the XP
      // *down* from zero in front of the learner before it ever counted up.
      const share = Math.min(Math.max((time - started) / 700, 0), 1);
      setShown(Math.round(earnedXp * share));
      if (share < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [earnedXp, stillness]);

  // Nothing missed: Hudhud takes a lap over the top of the screen.
  const perfect = accuracy(score) === 1;

  // Their story, read here and now rather than remembered for later: the
  // medal is still behind it, and the back arrow comes straight back to it.
  if (reading && met) {
    return <HeroStory hero={met} language={language} onBack={() => setReading(false)} />;
  }

  return (
    <div className="tone-dark relative min-h-dvh overflow-hidden">
      {perfect && <CelebrationFlight />}
      <div className="night-glow">
        <div className="khatam-dark flex min-h-dvh flex-col items-center justify-center px-5 py-10">
          {/* Nothing missed is a bigger thing than a lesson done, and he
              shows it. */}
          <Hudhud act={perfect ? 'celebrate' : 'celebrate'} size={120} className="mb-2" />

          <motion.div
            initial={stillness ? false : { scale: 0.5, y: -24, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 170, damping: 13 }}
            className="relative grid place-items-center"
          >
            <Rays stillness={Boolean(stillness)} />
            <Khatam size={132} fill="foil" inner="rgba(11,36,27,0.3)">
              <Tick size={44} color="#0B241B" />
            </Khatam>
          </motion.div>

          <h1 className="mt-8 font-display text-[1.75rem] text-[color:var(--gold)]">
            {bn ? 'পাঠ সম্পূর্ণ' : 'Lesson complete'}
          </h1>

          <p className="mt-2 font-display text-4xl" data-testid="earned-xp">
            +{digits(shown, language)} <span className="text-base text-muted">XP</span>
          </p>

          <div className="mt-9 flex w-full max-w-xs items-stretch text-center">
            {[
              [bn ? 'নতুন' : 'New', digits(score.newWords, language)],
              [bn ? 'সঠিক' : 'Accuracy', `${digits(Math.round(accuracy(score) * 100), language)}%`],
              [bn ? 'ধারা' : 'Streak', digits(streak, language)],
            ].map(([label, value], index) => (
              <div key={label} className={`flex-1 px-2 ${index > 0 ? 'border-s border-line' : ''}`}>
                <p className="font-display text-xl">{value}</p>
                <p className="eyebrow mt-1 text-[10px] text-muted">{label}</p>
              </div>
            ))}
          </div>

          {given.length > 0 && <Given gifts={given} language={language} />}

          {met && <HeroMoment hero={met} language={language} onRead={() => setReading(true)} />}

          <button
            type="button"
            onClick={onDone}
            data-testid="lesson-done"
            className="foil mt-10 w-full max-w-xs rounded-2xl px-5 py-3.5 font-display text-base text-[color:var(--night-bg)]"
          >
            {bn ? 'চালিয়ে যান' : 'Continue'}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * What the lesson earned.
 *
 * One gift is shown, because one thing on a screen is the rule and because a
 * row of three would make each of them worth less. Anything else earned at the
 * same moment is counted in a line and waits in the vault.
 */
function Given({ gifts, language }: { gifts: Gift[]; language: 'en' | 'bn' }) {
  const { words } = useApp();
  const bn = language === 'bn';
  const first = gifts[0]!;
  const taught = words.filter((word) => first.wordIds.includes(word.id));

  return (
    <section className="mt-10 w-full max-w-xs" data-testid="lesson-gifts">
      <p className="eyebrow text-center text-[10px] text-[color:var(--gold)]">
        {bn ? 'একটি উপহার' : 'A gift for you'}
      </p>
      <div className="mt-3">
        <GiftFace gift={first} words={taught} language={language} />
      </div>
      <p className="mt-3 text-center font-display text-base text-[color:var(--paper-bg)]">
        {giftName(first.kind, language)}
      </p>
      {gifts.length > 1 && (
        <p className="mt-1 text-center text-xs text-[color:var(--night-muted)]">
          {bn
            ? `আরও ${digits(gifts.length - 1, language)}টি উপহার সংগ্রহে রাখা হয়েছে।`
            : `${digits(gifts.length - 1, language)} more waiting in your Gift Vault.`}
        </p>
      )}
      <div className="mt-4">
        <ShareGift gift={first} words={taught} language={language} />
      </div>
    </section>
  );
}

/** A ring of alternating long and short rays, turning slowly. */
function Rays({ stillness }: { stillness: boolean }) {
  const rays = Array.from({ length: 24 }, (_, index) => index);
  return (
    <motion.svg
      viewBox="0 0 200 200"
      width={230}
      height={230}
      aria-hidden="true"
      className="absolute"
      animate={stillness ? undefined : { rotate: 360 }}
      transition={{ duration: 90, repeat: Infinity, ease: 'linear' }}
    >
      <circle
        cx="100"
        cy="100"
        r="92"
        fill="none"
        stroke="var(--gold)"
        strokeOpacity="0.35"
        strokeWidth="1"
        strokeDasharray="2 6"
      />
      {rays.map((index) => {
        const angle = (index / rays.length) * Math.PI * 2;
        const long = index % 2 === 0;
        const from = 68;
        const to = long ? 84 : 76;
        return (
          <line
            key={index}
            x1={100 + Math.cos(angle) * from}
            y1={100 + Math.sin(angle) * from}
            x2={100 + Math.cos(angle) * to}
            y2={100 + Math.sin(angle) * to}
            stroke="var(--gold)"
            strokeOpacity={long ? 0.6 : 0.3}
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        );
      })}
    </motion.svg>
  );
}
