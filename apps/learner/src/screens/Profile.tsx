import { motion } from 'motion/react';
import { digits } from '../copy.ts';
import { computeCoverage, TOTAL_QURAN_SEGMENTS } from '../domain/coverage.ts';
import { displayedStreak } from '../domain/streak.ts';
import { passport } from '../domain/gifts.ts';
import { placesInOrder } from '../domain/journey.ts';
import { useApp } from '../store/app.tsx';
import { Khatam } from '../ui/Khatam.tsx';
import { Screen } from '../ui/Screen.tsx';

export function Profile({ onVault }: { onVault: () => void }) {
  const { words, progress, stats, settings, gifts, regions } = useApp();
  const language = settings.language;
  const now = new Date();

  const learnedWords = words.filter((word) => progress.has(word.id));
  const coverage = computeCoverage({ counts: learnedWords.map((word) => word.quran_count) });

  const stamped = passport(placesInOrder(regions, language), gifts).filter(
    (stamp) => stamp.gift,
  ).length;

  const tiles = [
    [language === 'bn' ? 'শেখা শব্দ' : 'Words learned', digits(learnedWords.length, language)],
    [
      language === 'bn' ? 'বর্তমান ধারা' : 'Current streak',
      digits(displayedStreak(stats.streak, now), language),
    ],
    [language === 'bn' ? 'দীর্ঘতম ধারা' : 'Longest streak', digits(stats.streak.longest, language)],
    ['XP', String(stats.xp)],
  ];

  return (
    <Screen>
      <h1 className="mb-5 text-xl font-bold">{language === 'bn' ? 'প্রোফাইল' : 'Profile'}</h1>

      <div className="grid grid-cols-2 gap-3">
        {tiles.map(([label, value]) => (
          <div key={label} className="card px-4 py-5">
            <p className="text-2xl font-bold">{value}</p>
            <p className="mt-1 text-[11px] text-muted">{label}</p>
          </div>
        ))}
      </div>

      {stats.streak.feathers > 0 && (
        <p className="mt-3 text-center text-xs text-muted">
          {digits(stats.streak.feathers, language)}{' '}
          {language === 'bn'
            ? 'টি হুদহুদের পালক জমা আছে'
            : `Hudhud feather${stats.streak.feathers === 1 ? '' : 's'} in hand`}
        </p>
      )}

      <button
        type="button"
        onClick={onVault}
        data-testid="open-vault"
        className="card mt-6 flex w-full items-center gap-4 px-5 py-4 text-start"
      >
        <Khatam size={36} fill={gifts.length > 0 ? 'foil' : 'none'} strokeWidth={5} />
        <span className="flex-1">
          <span className="block text-sm font-semibold">
            {language === 'bn' ? 'উপহার সংগ্রহ' : 'Gift Vault'}
          </span>
          <span className="mt-0.5 block text-[11px] text-muted">
            {language === 'bn'
              ? `${digits(gifts.length, language)}টি উপহার · পাসপোর্টে ${digits(stamped, language)}টি ছাপ`
              : `${digits(gifts.length, language)} gifts · ${digits(stamped, language)} passport stamps`}
          </span>
        </span>
        <span aria-hidden="true" className="text-muted">
          →
        </span>
      </button>

      <section className="card mt-6 px-5 py-6">
        <h2 className="text-sm font-semibold">
          {language === 'bn' ? 'কুরআন কভারেজ' : 'Quran coverage'}
        </h2>
        <p className="mt-1 text-xs text-muted">
          {language === 'bn'
            ? 'শেখা শব্দগুলো কুরআনের মোট শব্দের যত অংশ'
            : 'How much of the Quran’s words your learned words account for'}
        </p>

        <div className="mt-5 h-3 overflow-hidden rounded-full bg-line">
          <motion.div
            className="h-full rounded-full bg-gold"
            initial={{ width: 0 }}
            animate={{
              width: `${Math.max(coverage.fraction * 100, coverage.covered > 0 ? 1.5 : 0)}%`,
            }}
            transition={{ type: 'spring', stiffness: 80, damping: 20 }}
          />
        </div>

        <p className="mt-3 text-2xl font-bold text-gold">{digits(coverage.percent, language)}%</p>
        <p className="mt-1 text-[11px] text-muted">
          {digits(coverage.covered, language)} / {digits(TOTAL_QURAN_SEGMENTS, language)}{' '}
          {language === 'bn' ? 'শব্দাংশ' : 'word parts'}
        </p>

        {coverage.incomplete && (
          <p className="mt-3 text-[11px] text-muted">
            {language === 'bn'
              ? 'কিছু শব্দের সংখ্যা এখনও যোগ হয়নি, তাই প্রকৃত কভারেজ এর চেয়ে বেশি।'
              : 'Some words have no occurrence count yet, so real coverage is higher than shown.'}
          </p>
        )}
      </section>
    </Screen>
  );
}
