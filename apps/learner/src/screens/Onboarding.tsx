import { useState } from 'react';
import { motion } from 'motion/react';
import { DAILY_GOALS, type DailyGoalMinutes } from '../domain/xp.ts';
import type { Language } from '../data/types.ts';
import { useApp } from '../store/app.tsx';
import { Button } from '../ui/Button.tsx';
import { Screen } from '../ui/Screen.tsx';

/** Two questions, one per step. Nothing else on the screen. */
export function Onboarding() {
  const { updateSettings } = useApp();
  const [step, setStep] = useState<'language' | 'goal'>('language');
  const [language, setLanguage] = useState<Language>('bn');

  if (step === 'language') {
    return (
      <Screen center>
        <h1 className="text-center text-2xl font-bold">লিসানুল কুরআন</h1>
        <p className="mt-2 text-center text-sm text-muted">Lisanul Quran</p>

        <p className="mt-10 text-center text-base font-semibold">
          ভাষা বেছে নিন / Choose your language
        </p>

        <div className="mt-6 space-y-3">
          {(
            [
              ['bn', 'বাংলা', 'Bangla'],
              ['en', 'English', 'English'],
            ] as const
          ).map(([value, title, subtitle]) => (
            <motion.button
              key={value}
              whileTap={{ scale: 0.98 }}
              onClick={() => setLanguage(value)}
              className={`card flex w-full items-center justify-between px-5 py-4 text-left ${
                language === value ? 'ring-2 ring-green' : ''
              }`}
            >
              <span>
                <span lang={value} className="block text-lg font-semibold">
                  {title}
                </span>
                <span className="text-xs text-muted">{subtitle}</span>
              </span>
              {language === value && <span className="text-green">✓</span>}
            </motion.button>
          ))}
        </div>

        <Button full className="mt-8" onClick={() => setStep('goal')}>
          {language === 'bn' ? 'পরবর্তী' : 'Next'}
        </Button>
      </Screen>
    );
  }

  const choose = (minutes: DailyGoalMinutes) => async () => {
    await updateSettings({ language, dailyGoalMinutes: minutes, onboarded: true });
  };

  return (
    <Screen center>
      <p className="text-center text-base font-semibold">
        {language === 'bn' ? 'প্রতিদিন কত সময়?' : 'How long each day?'}
      </p>
      <p className="mt-2 text-center text-xs text-muted">
        {language === 'bn' ? 'যেকোনো সময় পরিবর্তন করা যাবে' : 'You can change this at any time'}
      </p>

      <div className="mt-8 space-y-3">
        {DAILY_GOALS.map((minutes) => (
          <motion.button
            key={minutes}
            whileTap={{ scale: 0.98 }}
            onClick={choose(minutes)}
            className="card flex w-full items-center justify-between px-5 py-4 text-left"
          >
            <span className="text-lg font-semibold">
              {minutes} {language === 'bn' ? 'মিনিট' : 'minutes'}
            </span>
            <span className="text-xs text-muted">
              {minutes === 5
                ? language === 'bn'
                  ? 'হালকা'
                  : 'Light'
                : minutes === 10
                  ? language === 'bn'
                    ? 'নিয়মিত'
                    : 'Steady'
                  : language === 'bn'
                    ? 'নিবিড়'
                    : 'Serious'}
            </span>
          </motion.button>
        ))}
      </div>

      <button
        onClick={() => setStep('language')}
        className="mx-auto mt-8 block text-xs text-muted underline underline-offset-4"
      >
        {language === 'bn' ? 'ফিরে যান' : 'Back'}
      </button>
    </Screen>
  );
}
