import { useCallback, useEffect, useMemo, useState } from 'react';
import { FontCheck } from './components/FontCheck.tsx';
import { Credits } from './components/Credits.tsx';
import { SignIn } from './screens/SignIn.tsx';
import { WordsList } from './screens/WordsList.tsx';
import { WordEditor } from './screens/WordEditor.tsx';
import { ContentLibrary } from './screens/ContentLibrary.tsx';
import { SurahNames } from './screens/SurahNames.tsx';
import { Users } from './screens/Users.tsx';
import { SessionProvider, useSession } from './session.tsx';
import { loadWords, type PortalWord } from './data/words.ts';
import { NO_FILTERS, QUEUES, type WordFilters } from './data/filters.ts';

/**
 * The expert portal.
 *
 * One list of words with the filters an expert needs, one editor, and a few
 * saved filters for the work that has queues of its own. Everything an expert
 * does is a write to the database under their own account, where Row Level
 * Security decides what they may change.
 */

type Page =
  | 'words'
  | 'review'
  | 'blocks'
  | 'variants'
  | 'translit'
  | 'surahs'
  | 'stories'
  | 'feelings'
  | 'heroes'
  | 'chapters'
  | 'users'
  | 'fonts'
  | 'credits';

export function App() {
  return (
    <SessionProvider>
      <Portal />
    </SessionProvider>
  );
}

function Portal() {
  const { session, loading, t, language, setLanguage, signOut } = useSession();
  const [page, setPage] = useState<Page>('review');
  const [filters, setFilters] = useState<WordFilters>(QUEUES.review);
  const [words, setWords] = useState<PortalWord[] | null>(null);
  const [open, setOpen] = useState<PortalWord | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const rows = await loadWords();
      setWords(rows);
      setOpen((current) => (current ? (rows.find((w) => w.id === current.id) ?? null) : null));
    } catch (error) {
      setFailed(error instanceof Error ? error.message : String(error));
    }
  }, []);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;

    void (async () => {
      try {
        const rows = await loadWords();
        if (cancelled) return;
        setWords(rows);
        setOpen((current) => (current ? (rows.find((w) => w.id === current.id) ?? null) : null));
      } catch (error) {
        if (!cancelled) setFailed(error instanceof Error ? error.message : String(error));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [session]);

  const pages = useMemo(
    () =>
      [
        ['review', t.toReview, QUEUES.review],
        ['words', t.words, NO_FILTERS],
        ['blocks', t.buildingBlocks, QUEUES.buildingBlocks],
        ['variants', t.variantForms, QUEUES.variantForms],
        ['translit', t.missingTransliteration, QUEUES.missingTransliteration],
      ] as Array<[Page, string, WordFilters]>,
    [t],
  );

  if (loading) return <p className="p-10 text-center text-sm text-ink/50">{t.loading}</p>;
  if (!session) return <SignIn />;

  return (
    <div className="min-h-screen bg-ink/[0.03]">
      <header className="border-b border-ink/10 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-4 py-3">
          <span className="text-sm font-semibold">{t.appName}</span>

          <nav className="flex flex-wrap gap-1">
            {pages.map(([id, label, preset]) => (
              <Tab
                key={id}
                on={page === id}
                onClick={() => {
                  setPage(id);
                  setFilters(preset);
                  setOpen(null);
                }}
              >
                {label}
              </Tab>
            ))}
            <Tab
              on={page === 'surahs'}
              onClick={() => {
                setPage('surahs');
                setOpen(null);
              }}
            >
              {t.surahNames}
            </Tab>
            {(['stories', 'feelings', 'heroes', 'chapters'] as const).map((id) => (
              <Tab
                key={id}
                on={page === id}
                onClick={() => {
                  setPage(id);
                  setOpen(null);
                }}
              >
                {id === 'chapters'
                  ? t.content.chapters
                  : id === 'stories'
                    ? t.content.stories
                    : id === 'feelings'
                      ? t.content.feelingCards
                      : t.content.heroes}
              </Tab>
            ))}
            {session.role === 'admin' && (
              <Tab
                on={page === 'users'}
                onClick={() => {
                  setPage('users');
                  setOpen(null);
                }}
              >
                {t.users}
              </Tab>
            )}
            <Tab
              on={page === 'fonts'}
              onClick={() => {
                setPage('fonts');
                setOpen(null);
              }}
            >
              Fonts
            </Tab>
            <Tab
              on={page === 'credits'}
              onClick={() => {
                setPage('credits');
                setOpen(null);
              }}
            >
              Credits
            </Tab>
          </nav>

          <div className="ms-auto flex items-center gap-2 text-xs text-ink/50">
            <button
              type="button"
              onClick={() => setLanguage(language === 'bn' ? 'en' : 'bn')}
              className="rounded-full border border-ink/15 px-2.5 py-1"
            >
              {language === 'bn' ? 'English' : 'বাংলা'}
            </button>
            <span>
              {t.signedInAs} {session.displayName ?? session.email} · {session.role}
            </span>
            <button
              type="button"
              onClick={() => void signOut()}
              className="rounded-full border border-ink/15 px-2.5 py-1"
            >
              {t.signOut}
            </button>
          </div>
        </div>
      </header>

      {failed && <p className="mx-auto max-w-5xl px-4 py-3 text-sm text-red-700">{failed}</p>}

      {open ? (
        <WordEditor word={open} onClose={() => setOpen(null)} onSaved={() => void refresh()} />
      ) : page === 'surahs' ? (
        <SurahNames />
      ) : page === 'stories' ? (
        <ContentLibrary key="stories" kind="stories" />
      ) : page === 'feelings' ? (
        <ContentLibrary key="feeling_cards" kind="feeling_cards" />
      ) : page === 'heroes' ? (
        <ContentLibrary key="heroes" kind="heroes" />
      ) : page === 'chapters' ? (
        <ContentLibrary key="chapters" kind="chapters" />
      ) : page === 'users' ? (
        <Users />
      ) : page === 'fonts' ? (
        <FontCheck />
      ) : page === 'credits' ? (
        <Credits />
      ) : words === null ? (
        <p className="p-10 text-center text-sm text-ink/50">{t.loading}</p>
      ) : (
        <WordsList words={words} filters={filters} onFilters={setFilters} onOpen={setOpen} />
      )}
    </div>
  );
}

function Tab({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={on ? 'page' : undefined}
      className={`rounded-full px-3 py-1.5 text-xs transition ${
        on ? 'bg-brand text-white' : 'text-ink/60 hover:bg-ink/5'
      }`}
    >
      {children}
    </button>
  );
}
