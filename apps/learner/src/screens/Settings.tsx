import { useState } from 'react';
import { digits } from '../copy.ts';
import {
  cleanName,
  giveConsent,
  looksLikeEmail,
  NAME_LIMIT,
  withdrawConsent,
  type LearnerAge,
  type LearnerDetails,
} from '../domain/learner.ts';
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

      <Details />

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

/**
 * Who is learning, and where a gift may be sent (spec 3.3).
 *
 * This is the only place in the app that asks for anything personal, and it
 * asks for the least it can: a name to write on a certificate, whether this
 * is a child's account, and an address for the two gifts that are too big to
 * share from a phone. All three stay on the device — see the note at the top
 * of `domain/learner.ts` — and every one of them can be left empty. A
 * certificate prints without a name; the app simply leaves the line blank.
 *
 * For a child the address is a parent's and is only usable once a parent has
 * said so. Taking that back takes the address with it, so there is nothing
 * left behind that could be sent to.
 */
function Details() {
  const { settings, updateSettings, circle, exitCircle } = useApp();
  const language = settings.language;
  const t = (bn: string, en: string) => (language === 'bn' ? bn : en);
  const details = settings.details;
  const child = details.age === 'child';

  // Typed into, rather than saved on every keystroke: a half-written name is
  // not a name, and a half-written address is not one either.
  const [name, setName] = useState(details.name);
  const [email, setEmail] = useState(details.email);

  // The device is the source of truth, and it answers after the screen is
  // already up: settings arrive a moment later, a reset empties them, and
  // withdrawing consent clears the address. Whenever what is stored differs
  // from what these boxes were last given, they follow it — but a value the
  // learner is in the middle of typing is left alone, because only the stored
  // value is compared.
  const [shown, setShown] = useState({ name: details.name, email: details.email });
  if (shown.name !== details.name || shown.email !== details.email) {
    setShown({ name: details.name, email: details.email });
    if (shown.name !== details.name) setName(details.name);
    if (shown.email !== details.email) setEmail(details.email);
  }

  const save = (next: LearnerDetails) => void updateSettings({ details: next });

  const setAge = (age: LearnerAge) => {
    // Becoming a child's account drops any consent given for an adult's
    // address, because it was not a parent's to give — and a circle joined
    // under that consent goes with it (spec 2.4, 3.3).
    if (age === 'child') {
      if (circle) void exitCircle();
      save({ ...details, age, consentAt: null });
      return;
    }
    save({ ...details, age });
  };

  /**
   * Taking the agreement back takes everything it allowed.
   *
   * The address goes, and so does the family circle: the circle holds the
   * child's first name, and a parent who has withdrawn their agreement has
   * withdrawn it from that too.
   */
  const setConsent = (agreed: boolean) => {
    if (agreed) {
      save(giveConsent(details, new Date()));
      return;
    }
    if (circle) void exitCircle();
    save(withdrawConsent(details));
  };

  const badAddress = email.trim() !== '' && !looksLikeEmail(email);

  return (
    <Group label={t('আপনি', 'You')}>
      <div className="card divide-y divide-line">
        <label className="block px-4 py-3">
          <span className="text-xs text-muted">{t('নাম', 'Name')}</span>
          <input
            value={name}
            maxLength={NAME_LIMIT}
            onChange={(event) => setName(event.target.value)}
            onBlur={() => {
              const tidy = cleanName(name);
              setName(tidy);
              if (tidy !== details.name) save({ ...details, name: tidy });
            }}
            placeholder={t('সনদে যে নাম থাকবে', 'The name on your certificate')}
            data-testid="learner-name"
            className="mt-1 w-full bg-transparent text-base outline-none"
          />
        </label>

        <div className="px-4 py-3">
          <span className="text-xs text-muted">{t('কে শিখছে', 'Who is learning')}</span>
          <div className="mt-2">
            <Choices
              value={details.age}
              options={
                [
                  ['child', t('একজন শিশু', 'A child')],
                  ['adult', t('একজন বড়', 'An adult')],
                ] as Array<readonly [LearnerAge, string]>
              }
              onChange={setAge}
            />
          </div>
        </div>

        <label className="block px-4 py-3">
          <span className="text-xs text-muted">
            {child ? t('অভিভাবকের ইমেইল', "A parent's email") : t('ইমেইল', 'Email')}
          </span>
          <input
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            onBlur={() => {
              const tidy = email.trim();
              setEmail(tidy);
              if (tidy !== details.email) save({ ...details, email: tidy });
            }}
            placeholder={t('বড় উপহার পাঠানোর জন্য', 'For sending the big gifts')}
            data-testid="learner-email"
            className="mt-1 w-full bg-transparent text-base outline-none"
          />
          {badAddress && (
            <span className="mt-1 block text-[11px] text-muted" data-testid="email-not-right">
              {t('এটি ইমেইল ঠিকানার মতো নয়।', 'That does not look like an address.')}
            </span>
          )}
        </label>

        {child && (
          <Toggle
            label={t('অভিভাবক সম্মতি দিয়েছেন', 'A parent agrees to this')}
            checked={details.consentAt !== null}
            // Withdrawing takes the address with it, and the circle too; the
            // box above empties itself, because it follows what is stored.
            onChange={setConsent}
          />
        )}
      </div>

      <p className="mt-2 px-1 text-[11px] leading-relaxed text-muted">
        {child
          ? t(
              'শিশুর অ্যাকাউন্টে কিছু পাঠানোর আগে অভিভাবকের সম্মতি দরকার, আর কার্ডে কেবল প্রথম নামটি যায়। সম্মতি তুলে নিলে ঠিকানা মুছে যায় এবং বৃত্ত থেকেও বেরিয়ে আসা হয়।',
              'Nothing is sent for a child until a parent agrees, and a card carries the first name only. Taking the agreement back removes the address, and leaves any family circle.',
            )
          : t(
              'এগুলো এই ডিভাইসেই থাকে। আপনি নিজে কোনো উপহার পাঠাতে বললেই কেবল ঠিকানাটি ব্যবহার করা হয়।',
              'These stay on this device. The address is used only when you ask for a gift to be sent.',
            )}
      </p>
    </Group>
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
