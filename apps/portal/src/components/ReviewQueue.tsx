import { useEffect, useState } from 'react';
import type { WordStatus, WordType } from '@lisanul/shared';
import { supabase } from '../supabase.ts';

/**
 * Words still waiting on an expert.
 *
 * The seed import brings words in as published but unreviewed, so "published"
 * and "checked by a human" are shown as separate facts here — a word can be
 * live for learners and still need an expert's eye.
 */

interface QueueWord {
  id: string;
  arabic: string;
  root: string | null;
  word_type: WordType;
  meaning_bn: string | null;
  meaning_en: string | null;
  translit_en: string | null;
  quran_count: number | null;
  status: WordStatus;
  expert_reviewed: boolean;
  sort_order: number;
}

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; words: QueueWord[]; reviewed: number };

export function ReviewQueue() {
  const [state, setState] = useState<LoadState>({ kind: 'loading' });

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      const unreviewed = await supabase
        .from('words')
        .select(
          'id, arabic, root, word_type, meaning_bn, meaning_en, translit_en, quran_count, status, expert_reviewed, sort_order',
        )
        .eq('expert_reviewed', false)
        .order('sort_order', { ascending: true })
        .limit(200);

      const reviewed = await supabase
        .from('words')
        .select('id', { count: 'exact', head: true })
        .eq('expert_reviewed', true);

      if (cancelled) return;

      if (unreviewed.error) {
        setState({ kind: 'error', message: unreviewed.error.message });
        return;
      }

      setState({
        kind: 'ready',
        words: (unreviewed.data ?? []) as QueueWord[],
        reviewed: reviewed.count ?? 0,
      });
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (state.kind === 'loading') {
    return <Shell>Loading…</Shell>;
  }

  if (state.kind === 'error') {
    return (
      <Shell>
        <p className="text-red-700">Could not load words: {state.message}</p>
      </Shell>
    );
  }

  if (state.words.length === 0) {
    return (
      <Shell>
        <p className="text-ink/60">
          Nothing waiting. {state.reviewed} word{state.reviewed === 1 ? '' : 's'} reviewed.
        </p>
      </Shell>
    );
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <header className="mb-6">
        <h1 className="text-xl font-semibold">Not yet expert-reviewed</h1>
        <p className="mt-1 text-sm text-ink/60">
          {state.words.length} word{state.words.length === 1 ? '' : 's'} imported from outside
          sources and not yet checked by an expert. {state.reviewed} reviewed so far.
        </p>
      </header>

      <ul className="space-y-3">
        {state.words.map((word) => (
          <li
            key={word.id}
            className="rounded-xl border border-ink/10 bg-white p-4 shadow-sm"
            data-testid="queue-word"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <p lang="ar" dir="rtl" className="font-quran text-3xl leading-[1.9]">
                {word.arabic}
              </p>
              <div className="flex items-center gap-2 text-[11px]">
                <span className="rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-900">
                  Not reviewed
                </span>
                <span className="rounded-full bg-ink/5 px-2 py-0.5 text-ink/60">{word.status}</span>
                <span className="rounded-full bg-ink/5 px-2 py-0.5 text-ink/60">
                  {word.word_type}
                </span>
              </div>
            </div>

            <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
              <Field label="বাংলা" value={word.meaning_bn} lang="bn" />
              <Field label="English" value={word.meaning_en} />
              <Field label="Transliteration" value={word.translit_en} />
              <Field label="Root" value={word.root} lang="ar" />
              <Field
                label="Occurrences"
                value={word.quran_count === null ? null : String(word.quran_count)}
              />
            </dl>
          </li>
        ))}
      </ul>
    </main>
  );
}

function Field({
  label,
  value,
  lang,
}: {
  label: string;
  value: string | null;
  lang?: 'ar' | 'bn';
}) {
  return (
    <div className="flex gap-2">
      <dt className="shrink-0 text-ink/40">{label}</dt>
      <dd className={value ? '' : 'text-ink/30 italic'} lang={value && lang ? lang : undefined}>
        {value ?? 'empty — for an expert to fill'}
      </dd>
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="mb-4 text-xl font-semibold">Not yet expert-reviewed</h1>
      {children}
    </main>
  );
}
