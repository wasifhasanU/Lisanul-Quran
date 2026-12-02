import { digits } from '../copy.ts';
import { DAILY_GOALS } from '../domain/xp.ts';
import type { TextSize, ThemePreference } from '../store/db.ts';
import { useApp } from '../store/app.tsx';
import { Screen } from '../ui/Screen.tsx';

interface Props {
  onCredits: () => void;
}

export function Settings({ onCredits }: Props) {
  const { settings, updateSettings, resetEverything } = useApp();
  const language = settings.language;
  const t = (bn: string, en: string) => (language === 'bn' ? bn : en);

  return (
    <Screen>
      <h1 className="mb-5 text-xl font-bold">{t('সেটিংস', 'Settings')}</h1>

      <Group label={t('ভাষা', 'Language')}>
        <Choices
          value={settings.language}
          options={[
            ['bn', 'বাংলা'],
            ['en', 'English'],
          ]}
          onChange={(value) => void updateSettings({ language: value })}
        />
      </Group>

      <Group label={t('দৈনিক লক্ষ্য', 'Daily goal')}>
        <Choices
          value={settings.dailyGoalMinutes}
          options={DAILY_GOALS.map(
            (m) => [m, `${digits(m, language)} ${t('মিনিট', 'min')}`] as const,
          )}
          onChange={(value) => void updateSettings({ dailyGoalMinutes: value })}
        />
      </Group>

      <Group label={t('চেহারা', 'Appearance')}>
        <Choices
          value={settings.theme}
          options={
            [
              ['light', t('হালকা', 'Light')],
              ['dark', t('গাঢ়', 'Dark')],
              ['system', t('সিস্টেম', 'System')],
            ] as Array<readonly [ThemePreference, string]>
          }
          onChange={(value) => void updateSettings({ theme: value })}
        />
      </Group>

      <Group label={t('লেখার আকার', 'Text size')}>
        <Choices
          value={settings.textSize}
          options={
            [
              ['small', t('ছোট', 'Small')],
              ['medium', t('মাঝারি', 'Medium')],
              ['large', t('বড়', 'Large')],
            ] as Array<readonly [TextSize, string]>
          }
          onChange={(value) => void updateSettings({ textSize: value })}
        />
      </Group>

      <div className="card mt-4 divide-y divide-line">
        <Toggle
          label={t('উচ্চারণ দেখান', 'Show transliteration')}
          checked={settings.showTransliteration}
          onChange={(value) => void updateSettings({ showTransliteration: value })}
        />
        <Toggle
          label={t('শব্দ', 'Sound effects')}
          checked={settings.soundEffects}
          onChange={(value) => void updateSettings({ soundEffects: value })}
        />
        <Toggle
          label={t('কম্পন', 'Vibration')}
          checked={settings.vibration}
          onChange={(value) => void updateSettings({ vibration: value })}
        />
      </div>

      <button
        onClick={onCredits}
        className="card mt-4 w-full px-4 py-4 text-start text-sm font-medium"
      >
        {t('কৃতজ্ঞতা স্বীকার', 'Credits')} →
      </button>

      <button
        onClick={() => {
          const message = t(
            'সব অগ্রগতি মুছে যাবে। চালিয়ে যাবেন?',
            'This erases all progress on this device. Continue?',
          );
          if (window.confirm(message)) void resetEverything();
        }}
        className="mt-6 w-full px-4 py-3 text-center text-xs text-muted underline underline-offset-4"
      >
        {t('অগ্রগতি মুছুন', 'Reset progress')}
      </button>
    </Screen>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section className="mb-4">
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{label}</h2>
      {children}
    </section>
  );
}

function Choices<T extends string | number>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: ReadonlyArray<readonly [T, string]>;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex gap-2">
      {options.map(([optionValue, label]) => (
        <button
          key={String(optionValue)}
          onClick={() => onChange(optionValue)}
          aria-pressed={value === optionValue}
          className={`min-h-[2.75rem] flex-1 rounded-2xl px-3 text-sm font-medium transition-colors ${
            value === optionValue ? 'bg-green text-white' : 'card text-ink'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex min-h-[3.25rem] cursor-pointer items-center justify-between px-4">
      <span className="text-sm">{label}</span>
      <button
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 rounded-full transition-colors ${
          checked ? 'bg-green' : 'bg-line'
        }`}
      >
        <span
          className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${
            checked ? 'start-6' : 'start-1'
          }`}
        />
      </button>
    </label>
  );
}
