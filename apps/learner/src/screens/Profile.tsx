import { Hudhud } from '../ui/hudhud/Hudhud.tsx';
import { PROPS } from '../ui/hudhud/props.tsx';
import { motion } from 'motion/react';
import { digits } from '../copy.ts';
import { computeCoverage, TOTAL_QURAN_SEGMENTS } from '../domain/coverage.ts';
import { displayedStreak } from '../domain/streak.ts';
import { passport } from '../domain/gifts.ts';
import { placesInOrder } from '../domain/journey.ts';
import { rootBook } from '../domain/roots.ts';
import { useApp } from '../store/app.tsx';
import { Khatam } from '../ui/Khatam.tsx';
import { Screen } from '../ui/Screen.tsx';

export function Profile({
  onVault,
  onStories,
  onJar,
  onHeroes,
  onStoryline,
  onRoots,
  onSurahs,
  onCircle,
}: {
  onVault: () => void;
  onStories: () => void;
  onJar: () => void;
  onHeroes: () => void;
  onStoryline: () => void;
  onRoots: () => void;
  onSurahs: () => void;
  onCircle: () => void;
}) {
  const {
    words,
    progress,
    stats,
    settings,
    gifts,
    regions,
    stories,
    chapters,
    metHeroes,
    savedCards,
    circle,
    circleState,
  } = useApp();
  const language = settings.language;
  const now = new Date();

  const learnedWords = words.filter((word) => progress.has(word.id));
  const coverage = computeCoverage({ counts: learnedWords.map((word) => word.quran_count) });

  const stamped = passport(placesInOrder(regions, language), gifts).filter(
    (stamp) => stamp.gift,
  ).length;

  const roots = rootBook(words, new Set(progress.keys()));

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

      {/* He carries the streak's flag, whatever the number under it says. */}
      <Hudhud act="idle" prop={PROPS.flag} size={104} className="mx-auto mb-4" />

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

      <nav className="mt-6 space-y-3">
        <button
          type="button"
          onClick={onVault}
          data-testid="open-vault"
          className="card flex w-full items-center gap-4 px-5 py-4 text-start"
        >
          <Khatam size={36} fill={gifts.length > 0 ? 'foil' : 'none'} strokeWidth={5} />
          <Label
            title={language === 'bn' ? 'উপহার সংগ্রহ' : 'Gift Vault'}
            note={
              language === 'bn'
                ? `${digits(gifts.length, language)}টি উপহার · পাসপোর্টে ${digits(stamped, language)}টি ছাপ`
                : // Bangla counts without a plural; English does not, and
                  // "1 gifts · 1 passport stamps" reads like a bug.
                  `${digits(gifts.length, language)} ${gifts.length === 1 ? 'gift' : 'gifts'} · ${digits(stamped, language)} passport ${stamped === 1 ? 'stamp' : 'stamps'}`
            }
          />
        </button>

        <button
          type="button"
          onClick={onStoryline}
          data-testid="open-storyline"
          className="card flex w-full items-center gap-4 px-5 py-4 text-start"
        >
          <Mark name="storyline" />
          <Label
            title={language === 'bn' ? 'হুদহুদের যাত্রা' : 'Hudhud’s journey'}
            note={
              chapters.length === 0
                ? language === 'bn'
                  ? 'গল্পটি এখনও লেখা হচ্ছে'
                  : 'The story is still being written'
                : language === 'bn'
                  ? `${digits(chapters.length, language)}টি অধ্যায়`
                  : `${digits(chapters.length, language)} ${chapters.length === 1 ? 'chapter' : 'chapters'}`
            }
          />
        </button>

        <button
          type="button"
          onClick={onStories}
          data-testid="open-stories"
          className="card flex w-full items-center gap-4 px-5 py-4 text-start"
        >
          <Mark name="stories" />
          <Label
            title={language === 'bn' ? 'গল্পের তাক' : 'Stories'}
            note={
              stories.length === 0
                ? language === 'bn'
                  ? 'এখনও কোনো গল্প প্রকাশিত হয়নি'
                  : 'No stories published yet'
                : language === 'bn'
                  ? `${digits(stories.length, language)}টি গল্প`
                  : `${digits(stories.length, language)} ${stories.length === 1 ? 'story' : 'stories'}`
            }
          />
        </button>

        <button
          type="button"
          onClick={onJar}
          data-testid="open-jar"
          className="card flex w-full items-center gap-4 px-5 py-4 text-start"
        >
          <Mark name="jar" />
          <Label
            title={language === 'bn' ? 'অনুভূতির কলস' : 'Feelings Jar'}
            note={
              savedCards.length > 0
                ? language === 'bn'
                  ? `${digits(savedCards.length, language)}টি কার্ড রাখা আছে`
                  : `${digits(savedCards.length, language)} cards kept`
                : language === 'bn'
                  ? 'সবসময় খোলা'
                  : 'Always open'
            }
          />
        </button>

        <button
          type="button"
          onClick={onHeroes}
          data-testid="open-heroes"
          className="card flex w-full items-center gap-4 px-5 py-4 text-start"
        >
          <Mark name="heroes" />
          <Label
            title={language === 'bn' ? 'যাঁদের কথা মনে পড়েছে' : 'Heroes'}
            note={
              metHeroes.length === 0
                ? language === 'bn'
                  ? 'এখনও কেউ নেই'
                  : 'Nobody yet'
                : language === 'bn'
                  ? `${digits(metHeroes.length, language)} জন`
                  : `${digits(metHeroes.length, language)} ${metHeroes.length === 1 ? 'person' : 'people'}`
            }
          />
        </button>
        <button
          type="button"
          onClick={onCircle}
          data-testid="open-circle"
          className="card flex w-full items-center gap-4 px-5 py-4 text-start"
        >
          <Mark name="circle" />
          <Label
            title={language === 'bn' ? 'পরিবারের বৃত্ত' : 'Family circle'}
            note={
              circle && circleState
                ? language === 'bn'
                  ? `${digits(circleState.members.length, language)} জন একসাথে`
                  : `${digits(circleState.members.length, language)} ${circleState.members.length === 1 ? 'person' : 'people'} together`
                : language === 'bn'
                  ? 'একসাথে একটি ধারা রাখুন'
                  : 'Keep a streak together'
            }
          />
        </button>

        <button
          type="button"
          onClick={onRoots}
          data-testid="open-roots"
          className="card flex w-full items-center gap-4 px-5 py-4 text-start"
        >
          <Mark name="roots" />
          <Label
            title={language === 'bn' ? 'শব্দমূলের বই' : 'Root book'}
            note={
              roots.met.length === 0
                ? language === 'bn'
                  ? 'এখনও কোনো পাতা খোলেনি'
                  : 'No pages open yet'
                : language === 'bn'
                  ? `${digits(roots.met.length, language)}টি পরিবার`
                  : `${digits(roots.met.length, language)} ${roots.met.length === 1 ? 'family' : 'families'}`
            }
          />
        </button>
      </nav>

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

        {/* The same figure asked of one surah at a time, which is the version a
            learner can act on (spec 2.1). */}
        <button
          type="button"
          onClick={onSurahs}
          data-testid="open-surahs"
          className="mt-5 min-h-11 text-start text-xs font-semibold text-green"
        >
          {language === 'bn' ? 'সূরা ধরে ধরে দেখুন' : 'See it surah by surah'} →
        </button>
      </section>
    </Screen>
  );
}

/** The title and one line under it, the same shape on every row of the hub. */
function Label({ title, note }: { title: string; note: string }) {
  return (
    <>
      <span className="flex-1">
        <span className="block text-sm font-semibold">{title}</span>
        <span className="mt-0.5 block text-[11px] text-muted">{note}</span>
      </span>
      <span aria-hidden="true" className="text-muted">
        →
      </span>
    </>
  );
}

/**
 * The small marks on the hub: an open book, a jar, a star.
 *
 * Drawn here in the same thin line as the tab bar's, so the app owes nothing
 * to an icon set and the four rows read as one set of things.
 */
function Mark({ name }: { name: 'storyline' | 'stories' | 'jar' | 'heroes' | 'roots' | 'circle' }) {
  const paths: Record<typeof name, string> = {
    // A path with a bird above it: the journey itself.
    storyline:
      'M4 19.5c3-.6 4.6-2.4 6-4.6 1.6-2.5 3.6-4.6 6.6-5.2M14.2 5.6l2.8 1.2 2.8-1.2-1.1 2.7 1.1 2.7-2.8-1.2-2.8 1.2 1.1-2.7-1.1-2.7Z',
    stories:
      'M12 6.5C10.5 5.2 8.4 4.6 6 4.6V17c2.4 0 4.5.6 6 1.9 1.5-1.3 3.6-1.9 6-1.9V4.6c-2.4 0-4.5.6-6 1.9Zm0 0v12.4',
    jar: 'M9 4.5h6M8.5 7.2h7A2.5 2.5 0 0 1 18 9.7V17a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 6 17V9.7a2.5 2.5 0 0 1 2.5-2.5Zm-2 6h11',
    heroes: 'M12 4.5l1.9 4.4 4.6.4-3.5 3 1 4.6L12 14.5l-3.9 2.4 1-4.6-3.5-3 4.6-.4L12 4.5Z',
    // Three letters and what grows out of them: a stem with two branches.
    roots: 'M12 20V7m0 6-3.6-3.2M12 13l3.6-3.2M12 7 9 4.6M12 7l3-2.4',
    // Three standing together, inside one round.
    circle:
      'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17ZM8.6 11a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm6.8 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM12 16.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z',
  };

  return (
    <span
      aria-hidden="true"
      className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gold-soft/50"
    >
      <svg viewBox="0 0 24 24" width={19} height={19} fill="none">
        <path
          d={paths[name]}
          stroke="var(--gold)"
          strokeWidth={1.4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
