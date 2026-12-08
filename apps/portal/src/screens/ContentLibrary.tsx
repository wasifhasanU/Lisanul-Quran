import { useEffect, useState } from 'react';
import { canCreateContent, type ContentStatus } from '@lisanul/shared';
import { useSession } from '../session.tsx';
import {
  createContent,
  loadContent,
  loadFeelings,
  type ContentKind,
  type ContentRow,
  type PortalChapter,
  type PortalFeelingCard,
  type PortalHero,
  type PortalStory,
} from '../data/content.ts';
import { ContentEditor } from './ContentEditor.tsx';

/**
 * The content library: stories, feelings cards and heroes.
 *
 * Three shelves, one workflow. A row starts as a draft, is handed on when the
 * person writing it is done, and only an alem — a reviewer — publishes it.
 * Until then no learner sees it, and that is the database's doing, not this
 * screen's (CLAUDE.md rule 2).
 */
export function ContentLibrary({ kind }: { kind: ContentKind }) {
  const { t, language, session } = useSession();
  const c = t.content;
  const role = session?.role ?? null;

  const [rows, setRows] = useState<ContentRow[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [status, setStatus] = useState<ContentStatus | 'all'>('all');
  const [feelings, setFeelings] = useState<Array<{ key: string; label_en: string }>>([]);
  const [failed, setFailed] = useState<string | null>(null);

  const refresh = async () => {
    try {
      setRows(await loadContent(kind));
    } catch (error) {
      setFailed(error instanceof Error ? error.message : String(error));
    }
  };

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const data = await loadContent(kind);
        if (!cancelled) setRows(data);
      } catch (error) {
        if (!cancelled) setFailed(error instanceof Error ? error.message : String(error));
      }
    })();
    if (kind === 'feeling_cards') {
      void loadFeelings()
        .then((list) => {
          if (!cancelled) setFeelings(list);
        })
        .catch(() => undefined);
    }
    return () => {
      cancelled = true;
    };
  }, [kind]);

  const open = rows?.find((row) => row.id === openId) ?? null;
  if (open) {
    return (
      <ContentEditor
        kind={kind}
        row={open}
        onClose={() => setOpenId(null)}
        onSaved={() => void refresh()}
      />
    );
  }

  const shown = (rows ?? []).filter((row) => status === 'all' || row.status === status);

  async function start() {
    try {
      // Only what the row cannot exist without. Everything a learner would
      // read is left empty for an expert to write (CLAUDE.md rule 1).
      const stamp = Date.now().toString(36);
      const seed =
        kind === 'stories'
          ? { slug: `story-${stamp}` }
          : kind === 'heroes'
            ? { slug: `hero-${stamp}`, trait: 'consistency' }
            : kind === 'chapters'
              ? // The number has to be free, so it goes after the last one.
                { slug: `chapter-${stamp}`, number: nextChapterNumber(rows) }
              : { feeling: feelings[0]?.key ?? 'sad' };
      const id = await createContent(kind, seed);
      await refresh();
      setOpenId(id);
    } catch (error) {
      setFailed(error instanceof Error ? error.message : String(error));
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-lg font-semibold">
          {kind === 'stories'
            ? c.stories
            : kind === 'heroes'
              ? c.heroes
              : kind === 'chapters'
                ? c.chapters
                : c.feelingCards}
        </h1>

        <div className="flex gap-1">
          {(['all', 'draft', 'ready_for_review', 'published'] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setStatus(value)}
              aria-current={status === value ? 'true' : undefined}
              className={`rounded-full px-3 py-1 text-xs ${
                status === value ? 'bg-brand text-white' : 'text-ink/60 hover:bg-ink/5'
              }`}
            >
              {value === 'all' ? t.all : statusLabel(value, t.content)}
            </button>
          ))}
        </div>

        {canCreateContent(role) && (
          <button
            type="button"
            onClick={() => void start()}
            data-testid="new-content"
            className="ms-auto rounded-full bg-brand px-4 py-1.5 text-xs text-white"
          >
            {kind === 'stories'
              ? c.newStory
              : kind === 'heroes'
                ? c.newHero
                : kind === 'chapters'
                  ? c.newChapter
                  : c.newCard}
          </button>
        )}
      </div>

      {failed && <p className="mt-3 text-sm text-red-700">{failed}</p>}

      {rows === null ? (
        <p className="py-10 text-center text-sm text-ink/50">{t.loading}</p>
      ) : shown.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-ink/15 px-6 py-12 text-center">
          <p className="text-sm text-ink/60">{c.nothingYet}</p>
          <p className="mt-1 text-xs text-ink/40">{c.startHint}</p>
        </div>
      ) : (
        <ul className="mt-5 divide-y divide-ink/10 rounded-xl border border-ink/10 bg-white">
          {shown.map((row) => (
            <li key={row.id}>
              <button
                type="button"
                onClick={() => setOpenId(row.id)}
                data-testid={`content-${row.id}`}
                className="flex w-full items-center gap-3 px-4 py-3 text-start hover:bg-ink/[0.02]"
              >
                <span className="flex-1">
                  <span className="block text-sm">{headline(kind, row, language, c.untitled)}</span>
                  <span className="mt-0.5 block text-xs text-ink/50">
                    {subhead(kind, row, feelings)}
                  </span>
                </span>
                <StatusPill status={row.status} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

export function statusLabel(status: ContentStatus, c: { draft: string; readyForReview: string; published: string }) {
  if (status === 'published') return c.published;
  if (status === 'ready_for_review') return c.readyForReview;
  return c.draft;
}

export function StatusPill({ status }: { status: ContentStatus }) {
  const { t } = useSession();
  const tone =
    status === 'published'
      ? 'bg-emerald-50 text-emerald-800'
      : status === 'ready_for_review'
        ? 'bg-amber-50 text-amber-800'
        : 'bg-ink/5 text-ink/60';
  return (
    <span className={`rounded-full px-2.5 py-1 text-[11px] ${tone}`}>
      {statusLabel(status, t.content)}
    </span>
  );
}

/** What a row is called on the shelf, in the language being used. */
function headline(
  kind: ContentKind,
  row: ContentRow,
  language: string,
  untitled: string,
): string {
  const bn = language === 'bn';
  if (kind === 'stories') {
    const story = row as PortalStory;
    return (bn ? story.title_bn : story.title_en).trim() || story.slug || untitled;
  }
  if (kind === 'heroes') {
    const hero = row as PortalHero;
    return (bn ? hero.name_bn : hero.name_en).trim() || hero.slug || untitled;
  }
  if (kind === 'chapters') {
    const chapter = row as PortalChapter;
    return (bn ? chapter.title_bn : chapter.title_en).trim() || chapter.slug || untitled;
  }
  const card = row as PortalFeelingCard;
  return `${card.surah}:${card.ayah}`;
}

/** The one line under it: where it sits, or what it is about. */
function subhead(
  kind: ContentKind,
  row: ContentRow,
  feelings: Array<{ key: string; label_en: string }>,
): string {
  if (kind === 'stories') {
    const story = row as PortalStory;
    return story.region ?? '';
  }
  if (kind === 'heroes') return (row as PortalHero).trait;
  if (kind === 'chapters') {
    const chapter = row as PortalChapter;
    const place = chapter.is_ending ? 'the ending' : (chapter.region ?? 'open from the start');
    return `${chapter.number} · ${place}`;
  }
  const card = row as PortalFeelingCard;
  return feelings.find((f) => f.key === card.feeling)?.label_en ?? card.feeling;
}

/**
 * The next free place in the story.
 *
 * The order is unique, so a new chapter goes after the last one rather than
 * landing on an existing number and being refused.
 */
function nextChapterNumber(rows: ContentRow[] | null): number {
  const taken = (rows ?? []).map((row) => (row as PortalChapter).number ?? 0);
  return taken.length === 0 ? 1 : Math.max(...taken) + 1;
}
