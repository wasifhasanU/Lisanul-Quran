import { useMemo, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { dueOrder } from './domain/srs.ts';
import { finishedLesson, planPath, reachesMilestone } from './domain/path.ts';
import { accuracy } from './domain/xp.ts';
import type { Gift } from './domain/gifts.ts';
import { isTeachable } from './domain/teachable.ts';
import { WORDS_PER_LESSON } from './domain/lesson.ts';
import type { LessonScore } from './domain/xp.ts';
import type { Hero } from '@lisanul/shared';
import type { LearnerWord } from './data/types.ts';
import { AppProvider, useApp } from './store/app.tsx';
import { Credits } from './components/Credits.tsx';
import { Heroes } from './screens/Heroes.tsx';
import { Home } from './screens/Home.tsx';
import { Jar } from './screens/Jar.tsx';
import { Khatam } from './ui/Khatam.tsx';
import { Lesson } from './screens/Lesson.tsx';
import { LessonComplete } from './screens/LessonComplete.tsx';
import { copy } from './copy.ts';
import { Onboarding } from './screens/Onboarding.tsx';
import { Profile } from './screens/Profile.tsx';
import { Circle } from './screens/Circle.tsx';
import { Roots } from './screens/Roots.tsx';
import { Surahs } from './screens/Surahs.tsx';
import { Settings } from './screens/Settings.tsx';
import { Stories } from './screens/Stories.tsx';
import { Milestone } from './screens/Milestone.tsx';
import { Vault } from './screens/Vault.tsx';
import { WordBank } from './screens/WordBank.tsx';
import { HudhudReview } from './screens/HudhudReview.tsx';
import { Banner } from './ui/Banner.tsx';
import { Screen } from './ui/Screen.tsx';

type Route =
  | { name: 'home' }
  /** Development only: every one of Hudhud's acts, playing side by side. */
  | { name: 'hudhud' }
  | { name: 'bank' }
  | { name: 'profile' }
  | { name: 'settings' }
  | { name: 'credits' }
  | { name: 'vault' }
  | { name: 'stories' }
  | { name: 'jar' }
  | { name: 'heroes' }
  | { name: 'roots' }
  | { name: 'circle' }
  | { name: 'surahs' }
  | { name: 'lesson'; lessonId: string; words: LearnerWord[]; review: boolean }
  | {
      name: 'complete';
      lessonId: string;
      score: LessonScore;
      earnedXp: number;
      review: boolean;
      /** What this lesson earned, if anything. Usually nothing. */
      given: Gift[];
      /** Someone this moment reminded Hudhud of. Rarely anyone. */
      met: Hero | null;
    }
  /** A milestone reached: every tenth lesson. */
  | {
      name: 'milestone';
      lessonNumber: number;
      words: number;
      given: Gift[];
      lastOfAll: boolean;
    };

export function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}

function Shell() {
  const {
    ready,
    settings,
    words,
    stats,
    progress,
    usingFixtures,
    offline,
    awardGifts,
    markMoment,
  } = useApp();
  // Development only: /?hudhud opens the mascot review straight away, so
  // an animation can be watched without first walking the app to it.
  const [route, setRoute] = useState<Route>(() =>
    import.meta.env.DEV &&
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).has('hudhud')
      ? { name: 'hudhud' }
      : { name: 'home' },
  );

  const dueWords = useMemo(() => {
    const now = new Date();
    const entries = [...progress.values()].map((p) => ({ ...p, srs: p.srs }));
    const dueIds = new Set(dueOrder(entries, now).map((entry) => entry.wordId));
    // Only teachable words can be reviewed. If an expert removed a meaning
    // after a word was learned, it drops out of review rather than appearing
    // in a question with nothing to show.
    return words.filter((word) => dueIds.has(word.id) && isTeachable(word, settings.language));
  }, [progress, words, settings.language]);

  // The path, for one question: does finishing this lesson reach a milestone?
  // Everything else about the path is the Home screen's business.
  const path = useMemo(
    () => planPath(words, stats.lessonsCompleted, settings.language, new Set(progress.keys())),
    [words, stats.lessonsCompleted, settings.language, progress],
  );

  if (!ready) {
    return (
      <Screen center>
        <p className="text-center text-sm text-muted">…</p>
      </Screen>
    );
  }

  if (!settings.onboarded) return <Onboarding />;

  const language = settings.language;
  const inLesson =
    route.name === 'lesson' || route.name === 'complete' || route.name === 'milestone';

  return (
    <div className="min-h-dvh">
      {!inLesson && usingFixtures && (
        <div className="pt-3">
          <Banner tone="warn">
            {language === 'bn'
              ? 'ডেমো ডেটা — এগুলো কুরআনের শব্দ নয়। প্রকৃত শব্দ শীঘ্রই যোগ হবে।'
              : 'Demo data — these are not Quranic words. Real words are imported separately.'}
          </Banner>
        </div>
      )}
      {!inLesson && offline && !usingFixtures && (
        <div className="pt-3">
          <Banner tone="info">
            {language === 'bn'
              ? 'অফলাইন — সংরক্ষিত শব্দ দেখানো হচ্ছে।'
              : 'Offline — showing saved words.'}
          </Banner>
        </div>
      )}

      <AnimatePresence mode="wait">
        {route.name === 'home' && (
          <Home
            key="home"
            onStartLesson={(lessonId, lessonWords) =>
              setRoute({ name: 'lesson', lessonId, words: lessonWords, review: false })
            }
            onReview={() =>
              setRoute({
                name: 'lesson',
                lessonId: `review-${new Date().toISOString().slice(0, 10)}`,
                words: dueWords.slice(0, WORDS_PER_LESSON * 2),
                review: true,
              })
            }
            onJar={() => setRoute({ name: 'jar' })}
          />
        )}

        {route.name === 'lesson' && (
          <Lesson
            key={route.lessonId}
            lessonId={route.lessonId}
            words={route.words}
            review={route.review}
            onFinish={(score, earnedXp) => {
              const lessonId = route.lessonId;
              const review = route.review;
              void (async () => {
                // A review earns no gifts: they are for ground just covered,
                // and review covers ground already walked.
                const finished = review
                  ? null
                  : finishedLesson(path, lessonId, accuracy(score) === 1);
                const given = finished ? await awardGifts(finished) : [];
                // Who, if anyone, this moment reminded Hudhud of. Nearly
                // always nobody, which is what keeps it worth something.
                const met = await markMoment(score);
                setRoute({ name: 'complete', lessonId, score, earnedXp, review, given, met });
              })();
            }}
            onQuit={() => setRoute({ name: 'home' })}
          />
        )}

        {route.name === 'complete' && (
          <LessonComplete
            key="complete"
            score={route.score}
            earnedXp={route.earnedXp}
            given={route.given}
            met={route.met}
            onDone={() => {
              // A milestone: Hudhud is waiting at it, and the moment is its
              // own screen rather than a line on this one. A review reaches
              // nothing — it covers ground already walked.
              const lesson = route.review
                ? null
                : path.find((one) => one.lessonId === route.lessonId);
              if (lesson && reachesMilestone(path, route.lessonId)) {
                setRoute({
                  name: 'milestone',
                  lessonNumber: lesson.lessonNumber,
                  words: path
                    .filter((one) => one.lessonNumber <= lesson.lessonNumber)
                    .reduce((total, one) => total + one.words.length, 0),
                  given: route.given,
                  lastOfAll: path.at(-1)?.lessonId === route.lessonId,
                });
              } else {
                setRoute({ name: 'home' });
              }
            }}
          />
        )}

        {route.name === 'milestone' && (
          <Milestone
            key="milestone"
            lessonNumber={route.lessonNumber}
            words={route.words}
            language={language}
            given={route.given}
            lastOfAll={route.lastOfAll}
            onDone={() => setRoute({ name: 'home' })}
          />
        )}

        {import.meta.env.DEV && route.name === 'hudhud' && (
          <HudhudReview key="hudhud" onBack={() => setRoute({ name: 'home' })} />
        )}

        {route.name === 'bank' && <WordBank key="bank" />}
        {route.name === 'profile' && (
          <Profile
            key="profile"
            onVault={() => setRoute({ name: 'vault' })}
            onStories={() => setRoute({ name: 'stories' })}
            onJar={() => setRoute({ name: 'jar' })}
            onHeroes={() => setRoute({ name: 'heroes' })}
            onRoots={() => setRoute({ name: 'roots' })}
            onSurahs={() => setRoute({ name: 'surahs' })}
            onCircle={() => setRoute({ name: 'circle' })}
          />
        )}
        {route.name === 'vault' && (
          <Vault key="vault" onBack={() => setRoute({ name: 'profile' })} />
        )}
        {route.name === 'stories' && (
          <Stories key="stories" onBack={() => setRoute({ name: 'profile' })} />
        )}
        {route.name === 'jar' && <Jar key="jar" onBack={() => setRoute({ name: 'profile' })} />}
        {route.name === 'heroes' && (
          <Heroes key="heroes" onBack={() => setRoute({ name: 'profile' })} />
        )}
        {route.name === 'circle' && (
          <Circle key="circle" onBack={() => setRoute({ name: 'profile' })} />
        )}
        {route.name === 'roots' && (
          <Roots key="roots" onBack={() => setRoute({ name: 'profile' })} />
        )}
        {route.name === 'surahs' && (
          <Surahs key="surahs" onBack={() => setRoute({ name: 'profile' })} />
        )}
        {route.name === 'settings' && (
          <Settings key="settings" onCredits={() => setRoute({ name: 'credits' })} />
        )}
        {route.name === 'credits' && (
          <div key="credits">
            <button
              onClick={() => setRoute({ name: 'settings' })}
              className="mx-auto block w-full max-w-md px-4 pt-4 text-start text-sm text-muted"
            >
              ← {copy(language).back}
            </button>
            <Credits />
          </div>
        )}
      </AnimatePresence>

      {!inLesson && (
        <TabBar route={route.name} onNavigate={(name) => setRoute({ name } as Route)} />
      )}
    </div>
  );
}

function TabBar({
  route,
  onNavigate,
}: {
  route: Route['name'];
  onNavigate: (name: 'home' | 'bank' | 'profile' | 'settings') => void;
}) {
  const { settings } = useApp();
  const bn = settings.language === 'bn';

  const tabs = [
    ['home', bn ? 'পথ' : 'Path'],
    ['bank', bn ? 'শব্দ' : 'Words'],
    ['profile', bn ? 'প্রোফাইল' : 'Profile'],
    ['settings', bn ? 'সেটিংস' : 'Settings'],
  ] as const;

  // Learn is the khatam itself; the rest are thin line marks drawn here so
  // the app owes nothing to an icon set.
  const icon = (name: string, active: boolean) => {
    const colour = active ? 'var(--gold)' : 'currentColor';
    if (name === 'home') {
      return <Khatam size={20} stroke={colour} strokeWidth={4} fill={active ? 'foil' : 'none'} />;
    }
    const paths: Record<string, string> = {
      bank: 'M5 4.5h9.5A2.5 2.5 0 0 1 17 7v12.5H7.5A2.5 2.5 0 0 1 5 17V4.5Zm12 0h2v15',
      profile: 'M12 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM5 20c.8-3.2 3.6-5 7-5s6.2 1.8 7 5',
      settings:
        'M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Zm8-3.2-1.6-.6a6.6 6.6 0 0 0-.6-1.5l.7-1.6-1.8-1.8-1.6.7a6.6 6.6 0 0 0-1.5-.6L12.9 4h-2.5l-.6 1.6a6.6 6.6 0 0 0-1.5.6l-1.6-.7L4.9 7.3l.7 1.6a6.6 6.6 0 0 0-.6 1.5L3.4 11v2.5l1.6.6c.15.53.35 1.03.6 1.5l-.7 1.6 1.8 1.8 1.6-.7c.47.25.97.45 1.5.6l.6 1.6h2.5l.6-1.6a6.6 6.6 0 0 0 1.5-.6l1.6.7 1.8-1.8-.7-1.6c.25-.47.45-.97.6-1.5l1.6-.6V12Z',
    };
    return (
      <svg viewBox="0 0 24 24" width={20} height={20} fill="none" aria-hidden="true">
        <path
          d={paths[name]}
          stroke={colour}
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  };

  return (
    <nav className="tone-dark fixed inset-x-0 bottom-0 z-20 border-t border-line/80">
      <div
        className="mx-auto flex max-w-md"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        {tabs.map(([name, label]) => {
          const active = route === name;
          return (
            <button
              key={name}
              onClick={() => onNavigate(name)}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-[3.5rem] flex-1 flex-col items-center justify-center gap-1 text-[10px] tracking-wide ${
                active ? 'text-gold' : 'text-muted'
              }`}
            >
              {icon(name, active)}
              {label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
