import { useEffect } from 'react';
import { motion } from 'motion/react';
import { digits } from '../copy.ts';
import { accuracy, type LessonScore } from '../domain/xp.ts';
import { displayedStreak } from '../domain/streak.ts';
import { feedbackCelebrate } from '../audio/tones.ts';
import { useApp } from '../store/app.tsx';
import { Button } from '../ui/Button.tsx';
import { Screen } from '../ui/Screen.tsx';

interface Props {
  score: LessonScore;
  earnedXp: number;
  onDone: () => void;
}

export function LessonComplete({ score, earnedXp, onDone }: Props) {
  const { settings, stats } = useApp();
  const language = settings.language;
  const streak = displayedStreak(stats.streak, new Date());

  useEffect(() => {
    feedbackCelebrate({ soundEffects: settings.soundEffects, vibration: settings.vibration });
  }, [settings.soundEffects, settings.vibration]);

  return (
    <Screen center>
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 180, damping: 16 }}
        className="text-center"
      >
        <motion.div
          initial={{ rotate: -12, scale: 0.6 }}
          animate={{ rotate: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 160, damping: 11, delay: 0.1 }}
          className="mx-auto grid h-24 w-24 place-items-center rounded-full bg-green-soft text-4xl"
        >
          ✦
        </motion.div>

        <h1 className="mt-6 text-2xl font-bold">
          {language === 'bn' ? 'পাঠ শেষ' : 'Lesson complete'}
        </h1>

        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="mt-3 text-4xl font-bold text-gold"
        >
          +{digits(earnedXp, language)} XP
        </motion.p>
      </motion.div>

      <div className="mt-10 grid grid-cols-3 gap-3 text-center">
        {[
          [language === 'bn' ? 'নতুন' : 'New', digits(score.newWords, language)],
          [
            language === 'bn' ? 'সঠিক' : 'Correct',
            `${digits(Math.round(accuracy(score) * 100), language)}%`,
          ],
          [language === 'bn' ? 'ধারা' : 'Streak', `${digits(streak, language)} 🔥`],
        ].map(([label, value]) => (
          <motion.div
            key={label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 }}
            className="card px-2 py-4"
          >
            <p className="text-lg font-bold">{value}</p>
            <p className="mt-1 text-[11px] text-muted">{label}</p>
          </motion.div>
        ))}
      </div>

      <Button full className="mt-10" onClick={onDone} data-testid="lesson-done">
        {language === 'bn' ? 'চালিয়ে যান' : 'Continue'}
      </Button>
    </Screen>
  );
}
