import { motion } from 'motion/react';
import { digits } from '../copy.ts';
import { computeCoverage, TOTAL_QURAN_SEGMENTS } from '../domain/coverage.ts';
import { displayedStreak } from '../domain/streak.ts';
import { useApp } from '../store/app.tsx';
import { Screen } from '../ui/Screen.tsx';

export function Profile() {
  const { words, progress, stats, settings } = useApp();
  const language = settings.language;
  const now = new Date();

  const learnedWords = words.filter((word) => progress.has(word.id));
  const coverage = computeCoverage({ counts: learnedWords.map((word) => word.quran_count) });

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

      {stats.streak.freezes > 0 && (
        <p className="mt-3 text-center text-xs text-muted">
          {stats.streak.freezes}{' '}
          {language === 'bn' ? 'টি স্ট্রিক ফ্রিজ জমা আছে' : 'streak freeze(s) saved'}
        </p>
      )}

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

        <p className="mt-3 text-2xl font-bold text-gold">
          {digits(coverage.percent, language)}%
        </p>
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
