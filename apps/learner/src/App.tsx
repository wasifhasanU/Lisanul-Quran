import { useMemo, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { dueOrder } from './domain/srs.ts';
import { isTeachable } from './domain/teachable.ts';
import { WORDS_PER_LESSON } from './domain/lesson.ts';
import type { LessonScore } from './domain/xp.ts';
import type { LearnerWord } from './data/types.ts';
import { AppProvider, useApp } from './store/app.tsx';
import { Credits } from './components/Credits.tsx';
import { Home } from './screens/Home.tsx';
import { Lesson } from './screens/Lesson.tsx';
import { LessonComplete } from './screens/LessonComplete.tsx';
import { copy } from './copy.ts';
import { Onboarding } from './screens/Onboarding.tsx';
import { Profile } from './screens/Profile.tsx';
import { Settings } from './screens/Settings.tsx';
import { WordBank } from './screens/WordBank.tsx';
import { Banner } from './ui/Banner.tsx';
import { Screen } from './ui/Screen.tsx';

type Route =
  | { name: 'home' }
  | { name: 'bank' }
  | { name: 'profile' }
  | { name: 'settings' }
  | { name: 'credits' }
  | { name: 'lesson'; lessonId: string; words: LearnerWord[]; review: boolean }
  | { name: 'complete'; score: LessonScore; earnedXp: number };

export function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}

function Shell() {
  const { ready, settings, words, progress, usingFixtures, offline } = useApp();
  const [route, setRoute] = useState<Route>({ name: 'home' });

  const dueWords = useMemo(() => {
    const now = new Date();
    const entries = [...progress.values()].map((p) => ({ ...p, srs: p.srs }));
    const dueIds = new Set(dueOrder(entries, now).map((entry) => entry.wordId));
    // Only teachable words can be reviewed. If an expert removed a meaning
    // after a word was learned, it drops out of review rather than appearing
    // in a question with nothing to show.
    return words.filter((word) => dueIds.has(word.id) && isTeachable(word, settings.language));
  }, [progress, words, settings.language]);

  if (!ready) {
    return (
      <Screen center>
        <p className="text-center text-sm text-muted">…</p>
      </Screen>
    );
  }

  if (!settings.onboarded) return <Onboarding />;

  const language = settings.language;
  const inLesson = route.name === 'lesson' || route.name === 'complete';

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
          />
        )}

        {route.name === 'lesson' && (
          <Lesson
            key={route.lessonId}
            lessonId={route.lessonId}
            words={route.words}
            review={route.review}
            onFinish={(score, earnedXp) => setRoute({ name: 'complete', score, earnedXp })}
            onQuit={() => setRoute({ name: 'home' })}
          />
        )}

        {route.name === 'complete' && (
          <LessonComplete
            key="complete"
            score={route.score}
            earnedXp={route.earnedXp}
            onDone={() => setRoute({ name: 'home' })}
          />
        )}

        {route.name === 'bank' && <WordBank key="bank" />}
        {route.name === 'profile' && <Profile key="profile" />}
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
    ['home', '◎', bn ? 'পথ' : 'Path'],
    ['bank', '▤', bn ? 'শব্দ' : 'Words'],
    ['profile', '◍', bn ? 'প্রোফাইল' : 'Profile'],
    ['settings', '⚙', bn ? 'সেটিংস' : 'Settings'],
  ] as const;

  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-raised/95 backdrop-blur">
      <div
        className="mx-auto flex max-w-md"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        {tabs.map(([name, icon, label]) => (
          <button
            key={name}
            onClick={() => onNavigate(name)}
            aria-current={route === name ? 'page' : undefined}
            className={`flex min-h-[3.5rem] flex-1 flex-col items-center justify-center gap-0.5 text-[10px] ${
              route === name ? 'text-green' : 'text-muted'
            }`}
          >
            <span className="text-lg leading-none">{icon}</span>
            {label}
          </button>
        ))}
      </div>
    </nav>
  );
}
