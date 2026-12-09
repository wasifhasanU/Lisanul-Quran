import { useState } from 'react';
import { motion } from 'motion/react';
import { APP_NAME, copy } from '../copy.ts';
import { DAILY_GOALS, type DailyGoalMinutes } from '../domain/xp.ts';
import type { Language } from '../data/types.ts';
import { useApp } from '../store/app.tsx';
import { Button } from '../ui/Button.tsx';
import { Mascot } from '../ui/Mascot.tsx';
import { Screen } from '../ui/Screen.tsx';

/**
 * Two questions, one per step, and nothing else on either screen.
 *
 * The language question is the only place both languages appear at once —
 * it has to, because the learner has not chosen yet. From the moment they
 * choose, every word on screen is in that language, this screen included.
 */
export function Onboarding() {
  const { updateSettings } = useApp();
  const [step, setStep] = useState<'language' | 'goal'>('language');
  const [language, setLanguage] = useState<Language>('bn');
  const [goal, setGoal] = useState<DailyGoalMinutes>(10);

  if (step === 'language') {
    return (
      <Screen center>
        <Mascot pose="wave" size={120} className="mx-auto mb-2" eager />
        <LanguageTitle selected={language} />

        <p className="mt-10 text-center text-base font-semibold">{copy(language).languagePrompt}</p>
        <p className="mt-2 text-center text-xs text-muted">{copy(language).languageHint}</p>

        <div className="mt-6 space-y-3">
          {(
            [
              ['bn', 'বাংলা'],
              ['en', 'English'],
            ] as const
          ).map(([value, native]) => (
            <motion.button
              key={value}
              whileTap={{ scale: 0.98 }}
              onClick={() => setLanguage(value)}
              aria-pressed={language === value}
              data-testid={`choose-language-${value}`}
              className={`card flex min-h-[3.5rem] w-full items-center justify-between px-5 py-4 text-left ${
                language === value ? 'ring-2 ring-green' : ''
              }`}
            >
              <span lang={value} className="text-lg font-semibold">
                {native}
              </span>
              {language === value && <span className="text-green">✓</span>}
            </motion.button>
          ))}
        </div>

        <Button full className="mt-8" onClick={() => setStep('goal')}>
          {copy(language).next}
        </Button>
      </Screen>
    );
  }

  const t = copy(language);

  return (
    <Screen center>
      <div className="mb-6">
        <button
          onClick={() => setStep('language')}
          data-testid="goal-back"
          className="-ml-2 inline-flex min-h-[3rem] items-center gap-2 rounded-xl px-2 text-sm text-muted"
        >
          <span aria-hidden="true">←</span>
          {t.back}
        </button>
      </div>

      <h1 className="text-balance text-center text-xl font-bold leading-snug">{t.goalTitle}</h1>
      <p className="mx-auto mt-3 max-w-sm text-center text-sm text-muted">{t.goalSubtitle}</p>

      <div className="mt-8 space-y-3">
        {DAILY_GOALS.map((minutes) => {
          const option = t.goals[minutes];
          const chosen = goal === minutes;
          return (
            <motion.button
              key={minutes}
              whileTap={{ scale: 0.98 }}
              onClick={() => setGoal(minutes)}
              aria-pressed={chosen}
              data-testid={`choose-goal-${minutes}`}
              className={`card flex w-full items-center justify-between px-5 py-4 text-left ${
                chosen ? 'ring-2 ring-green' : ''
              }`}
            >
              <span>
                <span className="block text-lg font-semibold">{option.minutes}</span>
                <span className="text-xs text-muted">{option.description}</span>
              </span>
              {chosen && <span className="text-green">✓</span>}
            </motion.button>
          );
        })}
      </div>

      <Button
        full
        className="mt-8"
        onClick={() => {
          void updateSettings({ language, dailyGoalMinutes: goal, onboarded: true });
        }}
      >
        {t.begin}
      </Button>
    </Screen>
  );
}

/**
 * The app's name in both languages, the chosen one large and the other small.
 *
 * Tapping the other language swaps them: the two names trade places and sizes
 * rather than cutting, so it is visible that one choice became the other. The
 * order of the children is what drives it — Motion's layout animation moves
 * each name from where it was to where it now belongs.
 *
 * `data-role` says which name is currently the large one, so the swap can be
 * asserted in a test without measuring animated font sizes.
 */
function LanguageTitle({ selected }: { selected: Language }) {
  const order: Language[] = selected === 'bn' ? ['bn', 'en'] : ['en', 'bn'];

  return (
    // One heading: the app's name, which happens to be written two ways.
    <h1 className="flex flex-col items-center gap-1" aria-label="Lisanul Quran">
      {order.map((language, position) => {
        const primary = position === 0;
        return (
          <motion.span
            key={language}
            layout
            lang={language}
            data-testid={`app-name-${language}`}
            data-role={primary ? 'primary' : 'secondary'}
            animate={{
              fontSize: primary ? '1.75rem' : '0.875rem',
              opacity: primary ? 1 : 0.6,
              fontWeight: primary ? 700 : 500,
            }}
            transition={{ type: 'spring', stiffness: 280, damping: 26 }}
            className="block text-center leading-tight"
          >
            {APP_NAME[language]}
          </motion.span>
        );
      })}
    </h1>
  );
}
