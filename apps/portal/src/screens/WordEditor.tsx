import { useEffect, useState } from 'react';
import { SUBJECTS, WORD_TYPES, canEditWord, type WordType } from '@lisanul/shared';
import { useSession } from '../session.tsx';
import { CardPreview } from '../ui/CardPreview.tsx';
import {
  addComment,
  audioUrlFor,
  loadHistory,
  saveExample,
  saveWord,
  type HistoryEntry,
  type PortalWord,
} from '../data/words.ts';

/**
 * One word, with everything an expert can say about it.
 *
 * The card on the right is what a learner will see, in the Quran font, as the
 * fields on the left are typed. What is not here is as deliberate as what is:
 * no field is filled in for the expert, and nothing is suggested in a box
 * they might mistake for a source. The subject the import guessed is shown
 * with the reason it guessed it, to be confirmed or changed.
 */
export function WordEditor({
  word,
  onClose,
  onSaved,
}: {
  word: PortalWord;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t, language, session } = useSession();
  const role = session?.role ?? null;
  const mayEdit = canEditWord(role, word.status);
  const mayReview = role === 'reviewer' || role === 'admin';
  const mayPublish = role === 'admin';

  const [draft, setDraft] = useState<Partial<PortalWord>>({});
  const [example, setExample] = useState(() => {
    const first = word.word_examples[0];
    return {
      surah: first?.surah ?? 0,
      ayah: first?.ayah ?? 0,
      word_position: first?.word_position ?? null,
    };
  });
  const [audio, setAudio] = useState({
    surah: word.audio_surah ?? 0,
    ayah: word.audio_ayah ?? 0,
    word: word.audio_word_position ?? 0,
  });
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');
  const [message, setMessage] = useState('');
  const [history, setHistory] = useState<HistoryEntry[] | null>(null);
  const [comment, setComment] = useState('');
  const [commentWanted, setCommentWanted] = useState(false);

  useEffect(() => {
    void loadHistory(word.id)
      .then(setHistory)
      .catch(() => setHistory([]));
  }, [word.id]);

  const field = <K extends keyof PortalWord>(key: K) =>
    (draft[key] !== undefined ? draft[key] : word[key]) as PortalWord[K];
  const set = <K extends keyof PortalWord>(key: K, value: PortalWord[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  async function save(extra: Partial<PortalWord> = {}) {
    setState('saving');
    setMessage('');
    try {
      const changes = { ...draft, ...extra };
      if (Object.keys(changes).length > 0) await saveWord(word.id, changes);

      const first = word.word_examples[0];
      if (
        first &&
        (first.surah !== example.surah ||
          first.ayah !== example.ayah ||
          first.word_position !== example.word_position)
      ) {
        await saveExample(first.id, example);
      }
      if (
        audio.surah !== (word.audio_surah ?? 0) ||
        audio.ayah !== (word.audio_ayah ?? 0) ||
        audio.word !== (word.audio_word_position ?? 0)
      ) {
        await saveWord(word.id, {
          audio_surah: audio.surah || null,
          audio_ayah: audio.ayah || null,
          audio_word_position: audio.word || null,
        });
      }

      setState('saved');
      setDraft({});
      onSaved();
    } catch (error) {
      setState('failed');
      setMessage(error instanceof Error ? error.message : String(error));
    }
  }

  async function play() {
    if (!audio.surah || !audio.ayah || !audio.word) return;
    const url = await audioUrlFor(audio.surah, audio.ayah, audio.word);
    if (url) void new Audio(url).play();
  }

  async function sendBack() {
    if (comment.trim().length === 0) {
      setCommentWanted(true);
      return;
    }
    await addComment(word.id, comment.trim());
    await save({ status: 'draft', expert_reviewed: false });
    setComment('');
  }

  const subject = SUBJECTS.find((s) => s.key === (field('subject') ?? ''));

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6">
      <button type="button" onClick={onClose} className="mb-4 text-xs text-ink/60">
        ← {t.back}
      </button>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-4">
          {!mayEdit && (
            <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">{t.readOnly}</p>
          )}

          <section className="space-y-3 rounded-2xl border border-ink/10 bg-white p-4">
            <Text
              label={t.arabic}
              value={field('arabic')}
              dir="rtl"
              quran
              disabled={!mayEdit}
              onChange={(v) => set('arabic', v)}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <Text
                label={t.root}
                value={field('root') ?? ''}
                dir="rtl"
                quran
                disabled={!mayEdit}
                onChange={(v) => set('root', v || null)}
              />
              <label className="block text-sm">
                <span className="text-ink/60">{t.wordType}</span>
                <select
                  value={field('word_type')}
                  disabled={!mayEdit}
                  onChange={(event) => set('word_type', event.target.value as WordType)}
                  className="mt-1 w-full rounded-lg border border-ink/15 bg-white px-3 py-2"
                >
                  {WORD_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Text
                label={t.meaningBn}
                value={field('meaning_bn') ?? ''}
                disabled={!mayEdit}
                onChange={(v) => set('meaning_bn', v || null)}
              />
              <Text
                label={t.meaningEn}
                value={field('meaning_en') ?? ''}
                disabled={!mayEdit}
                onChange={(v) => set('meaning_en', v || null)}
              />
              <Text
                label={t.translitBn}
                value={field('translit_bn') ?? ''}
                disabled={!mayEdit}
                onChange={(v) => set('translit_bn', v || null)}
              />
              <Text
                label={t.translitEn}
                value={field('translit_en') ?? ''}
                disabled={!mayEdit}
                onChange={(v) => set('translit_en', v || null)}
              />
            </div>
            <Text
              label={t.expertNote}
              value={field('expert_note') ?? ''}
              disabled={!mayEdit}
              multiline
              onChange={(v) => set('expert_note', v || null)}
            />
          </section>

          <section className="space-y-2 rounded-2xl border border-ink/10 bg-white p-4">
            <h2 className="text-sm font-semibold">{t.subject}</h2>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={field('subject') ?? ''}
                disabled={!mayEdit}
                onChange={(event) => set('subject', event.target.value || null)}
                className="rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm"
                data-testid="subject-select"
              >
                <option value="">—</option>
                {SUBJECTS.map((s) => (
                  <option key={s.key} value={s.key}>
                    {language === 'bn' ? s.name_bn : s.name_en}
                  </option>
                ))}
              </select>
              <span className="text-[11px] text-ink/50">{field('subject_source')}</span>
              {field('subject_confirmed') ? (
                <span className="rounded bg-emerald-100 px-2 py-1 text-[11px] text-emerald-800">
                  {t.subjectConfirmedOn}
                </span>
              ) : (
                mayEdit && (
                  <button
                    type="button"
                    data-testid="confirm-subject"
                    onClick={() =>
                      void save({ subject_confirmed: true, subject: field('subject') })
                    }
                    className="rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    {t.confirmSubject}
                  </button>
                )
              )}
            </div>
            {word.sources.subject && (
              <p className="text-[11px] text-ink/50">
                <span className="font-medium">{t.whySuggested}: </span>
                {word.sources.subject}
              </p>
            )}
            {subject && (
              <p className="text-[11px] text-ink/40">
                {subject.name_en} · {subject.name_bn}
              </p>
            )}
          </section>

          <section className="space-y-3 rounded-2xl border border-ink/10 bg-white p-4">
            <h2 className="text-sm font-semibold">{t.exampleAyah}</h2>
            <Numbers
              t={t}
              value={example}
              disabled={!mayEdit}
              onChange={(next) =>
                setExample({ surah: next.surah, ayah: next.ayah, word_position: next.word })
              }
            />

            <h2 className="pt-2 text-sm font-semibold">{t.audioReference}</h2>
            <div className="flex flex-wrap items-end gap-2">
              <Numbers
                t={t}
                value={{ surah: audio.surah, ayah: audio.ayah, word_position: audio.word }}
                disabled={!mayEdit}
                onChange={(next) =>
                  setAudio({ surah: next.surah, ayah: next.ayah, word: next.word })
                }
              />
              <button
                type="button"
                onClick={() => void play()}
                data-testid="play-audio"
                className="rounded-lg border border-ink/15 px-3 py-2 text-xs"
              >
                ▶ {t.play}
              </button>
              {word.audio_form && (
                <span lang="ar" dir="rtl" className="font-quran text-lg">
                  {word.audio_form}
                </span>
              )}
            </div>
          </section>

          <section className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!mayEdit || state === 'saving'}
              onClick={() => void save()}
              data-testid="save-word"
              className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {state === 'saving' ? t.saving : t.save}
            </button>
            {state === 'saved' && <span className="text-xs text-emerald-700">{t.saved}</span>}
            {state === 'failed' && (
              <span className="text-xs text-red-700">
                {t.saveFailed}: {message}
              </span>
            )}

            {mayReview && !word.expert_reviewed && (
              <button
                type="button"
                data-testid="mark-reviewed"
                onClick={() => void save({ expert_reviewed: true, expert_note: null })}
                className="rounded-lg border border-emerald-600 px-3 py-2 text-xs text-emerald-700"
              >
                {t.markReviewed}
              </button>
            )}

            {mayPublish && (
              <button
                type="button"
                onClick={() =>
                  void save({ status: word.status === 'published' ? 'draft' : 'published' })
                }
                className="rounded-lg border border-ink/15 px-3 py-2 text-xs"
              >
                {word.status === 'published' ? t.unpublish : t.publish}
              </button>
            )}
          </section>

          {mayReview && (
            <section className="space-y-2 rounded-2xl border border-ink/10 bg-white p-4">
              <label className="block text-sm">
                <span className="text-ink/60">{t.sendBackReason}</span>
                <textarea
                  value={comment}
                  onChange={(event) => {
                    setComment(event.target.value);
                    setCommentWanted(false);
                  }}
                  rows={2}
                  className="mt-1 w-full rounded-lg border border-ink/15 px-3 py-2"
                />
              </label>
              {commentWanted && <p className="text-xs text-red-700">{t.commentRequired}</p>}
              <button
                type="button"
                onClick={() => void sendBack()}
                data-testid="send-back"
                className="rounded-lg border border-amber-600 px-3 py-2 text-xs text-amber-700"
              >
                {t.sendBack}
              </button>
            </section>
          )}
        </div>

        <aside className="space-y-4">
          <div>
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink/50">
              {t.preview}
            </h2>
            <CardPreview word={word} language={language} draft={draft} />
          </div>

          <div className="rounded-2xl border border-ink/10 bg-white p-4">
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink/50">
              {t.history}
            </h2>
            {history === null && <p className="text-xs text-ink/40">{t.loading}</p>}
            {history?.length === 0 && <p className="text-xs text-ink/40">{t.noHistory}</p>}
            <ol className="space-y-2 text-[11px]">
              {(history ?? []).map((entry) => (
                <li key={entry.id} className="border-b border-ink/5 pb-2 last:border-0">
                  <p className="text-ink/50">
                    {new Date(entry.changed_at).toLocaleString()} · {t.changedBy}{' '}
                    {entry.author ??
                      (entry.changed_by ? entry.changed_by.slice(0, 8) : t.theImport)}
                  </p>
                  {entry.changes.map((change) => (
                    <p key={change.field} className="text-ink/70">
                      <span className="font-medium">{change.field}</span>:{' '}
                      <span className="line-through opacity-60">
                        {String(change.before ?? '—')}
                      </span>{' '}
                      → {String(change.after ?? '—')}
                    </p>
                  ))}
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Text({
  label,
  value,
  onChange,
  dir,
  quran,
  multiline,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  dir?: 'rtl';
  quran?: boolean;
  multiline?: boolean;
  disabled?: boolean;
}) {
  const className = `mt-1 w-full rounded-lg border border-ink/15 px-3 py-2 ${
    quran ? 'font-quran text-2xl leading-[1.9]' : 'text-sm'
  }`;
  return (
    <label className="block text-sm">
      <span className="text-ink/60">{label}</span>
      {multiline ? (
        <textarea
          rows={2}
          dir={dir}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          className={className}
        />
      ) : (
        <input
          dir={dir}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          className={className}
        />
      )}
    </label>
  );
}

function Numbers({
  t,
  value,
  onChange,
  disabled,
}: {
  t: { surah: string; ayah: string; wordPosition: string };
  value: { surah: number; ayah: number; word_position: number | null };
  onChange: (value: { surah: number; ayah: number; word: number }) => void;
  disabled?: boolean;
}) {
  const number = (label: string, current: number, key: 'surah' | 'ayah' | 'word') => (
    <label className="block text-xs">
      <span className="text-ink/50">{label}</span>
      <input
        type="number"
        min={0}
        value={current}
        disabled={disabled}
        onChange={(event) =>
          onChange({
            surah: key === 'surah' ? Number(event.target.value) : value.surah,
            ayah: key === 'ayah' ? Number(event.target.value) : value.ayah,
            word: key === 'word' ? Number(event.target.value) : (value.word_position ?? 0),
          })
        }
        className="mt-1 w-20 rounded-lg border border-ink/15 px-2 py-1.5"
      />
    </label>
  );

  return (
    <div className="flex gap-2">
      {number(t.surah, value.surah, 'surah')}
      {number(t.ayah, value.ayah, 'ayah')}
      {number(t.wordPosition, value.word_position ?? 0, 'word')}
    </div>
  );
}
