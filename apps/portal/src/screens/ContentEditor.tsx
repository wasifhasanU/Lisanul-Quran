import { useEffect, useState } from 'react';
import { canEditContent, canPublishContent, HERO_TRAITS } from '@lisanul/shared';
import { useSession } from '../session.tsx';
import { StatusPill } from './ContentLibrary.tsx';
import {
  addContentComment,
  addStoryAyah,
  deleteContent,
  deleteStoryAyah,
  loadContentComments,
  loadFeelings,
  loadRegionKeys,
  saveContent,
  type ContentKind,
  type ContentRow,
  type PortalContentComment,
  type PortalFeelingCard,
  type PortalHero,
  type PortalStory,
} from '../data/content.ts';

/**
 * One story, feelings card or hero, with everything an expert can say about it.
 *
 * Three shapes, one screen, because the work is the same in each: write it,
 * say where it came from, hand it on, and let an alem publish it. No field is
 * ever filled in for the expert and nothing is suggested in a box that could
 * be mistaken for a source (CLAUDE.md rule 1).
 */

interface Field {
  name: string;
  label: string;
  hint?: string;
  kind: 'text' | 'long' | 'number' | 'arabic' | 'feeling' | 'trait' | 'region' | 'flag';
}

export function ContentEditor({
  kind,
  row,
  onClose,
  onSaved,
}: {
  kind: ContentKind;
  row: ContentRow;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t, session } = useSession();
  const c = t.content;
  const role = session?.role ?? null;
  const mayEdit = canEditContent(role, row.status);
  const mayPublish = canPublishContent(role);

  const [draft, setDraft] = useState<Record<string, unknown>>({});
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');
  const [message, setMessage] = useState('');
  const [comments, setComments] = useState<PortalContentComment[] | null>(null);
  const [note, setNote] = useState('');
  const [noteWanted, setNoteWanted] = useState(false);
  const [feelings, setFeelings] = useState<Array<{ key: string; label_en: string }>>([]);
  const [regions, setRegions] = useState<Array<{ key: string; name_en: string }>>([]);

  useEffect(() => {
    void loadContentComments(kind, row.id)
      .then(setComments)
      .catch(() => setComments([]));
    if (kind === 'feeling_cards') void loadFeelings().then(setFeelings).catch(() => setFeelings([]));
    if (kind === 'stories') void loadRegionKeys().then(setRegions).catch(() => setRegions([]));
  }, [kind, row.id]);

  const value = (name: string): unknown =>
    draft[name] !== undefined ? draft[name] : (row as unknown as Record<string, unknown>)[name];
  const set = (name: string, next: unknown) =>
    setDraft((current) => ({ ...current, [name]: next }));

  async function save(extra: Record<string, unknown> = {}) {
    setState('saving');
    setMessage('');
    try {
      const changes = { ...draft, ...extra };
      if (Object.keys(changes).length > 0) await saveContent(kind, row.id, changes);
      setDraft({});
      setState('saved');
      onSaved();
    } catch (error) {
      setState('failed');
      setMessage(error instanceof Error ? error.message : String(error));
    }
  }

  /** Sending work back has to say what needs fixing. */
  async function sendBack() {
    if (note.trim().length === 0) {
      setNoteWanted(true);
      return;
    }
    await addContentComment(kind, row.id, note.trim());
    setNote('');
    setNoteWanted(false);
    setComments(await loadContentComments(kind, row.id));
    await save({ status: 'draft' });
  }

  async function comment() {
    if (note.trim().length === 0) return;
    await addContentComment(kind, row.id, note.trim());
    setNote('');
    setComments(await loadContentComments(kind, row.id));
  }

  async function remove() {
    if (!window.confirm(t.deleteWarning)) return;
    await deleteContent(kind, row.id);
    onSaved();
    onClose();
  }

  const fields = fieldsFor(kind, c);

  return (
    <main className="mx-auto max-w-3xl px-4 py-6">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={onClose} className="text-sm text-ink/60">
          ← {t.back}
        </button>
        <StatusPill status={row.status} />
        {!mayEdit && <span className="text-xs text-ink/50">{t.readOnly}</span>}
        <span className="ms-auto text-xs text-ink/40">
          {state === 'saving' ? t.saving : state === 'saved' ? t.saved : ''}
        </span>
      </div>

      {message && <p className="mt-3 text-sm text-red-700">{message}</p>}

      <div className="mt-5 space-y-5">
        {fields.map((field) => (
          <section key={field.name} className="rounded-xl border border-ink/10 bg-white p-4">
            <label className="block text-xs font-medium text-ink/70" htmlFor={field.name}>
              {field.label}
            </label>
            {field.hint && <p className="mt-0.5 text-[11px] text-ink/40">{field.hint}</p>}

            <Input
              field={field}
              id={field.name}
              value={value(field.name)}
              disabled={!mayEdit}
              feelings={feelings}
              regions={regions}
              openFromStart={c.openFromStart}
              onChange={(next) => set(field.name, next)}
            />

            <label className="mt-3 block text-[11px] text-ink/50" htmlFor={`src-${field.name}`}>
              {c.source}
            </label>
            <input
              id={`src-${field.name}`}
              type="text"
              disabled={!mayEdit}
              placeholder={c.sourceHint}
              value={String(sourcesOf(value('sources'))[field.name] ?? '')}
              onChange={(event) =>
                set('sources', {
                  ...sourcesOf(value('sources')),
                  [field.name]: event.target.value,
                })
              }
              className="mt-1 w-full rounded-lg border border-ink/10 px-3 py-1.5 text-xs disabled:bg-ink/[0.03]"
            />
          </section>
        ))}

        {kind === 'stories' && (
          <StoryAyahs
            story={row as PortalStory}
            mayEdit={mayEdit}
            onChanged={onSaved}
          />
        )}
      </div>

      {/* What to do with it next. */}
      <div className="mt-6 flex flex-wrap gap-2">
        {mayEdit && (
          <button
            type="button"
            onClick={() => void save()}
            data-testid="save-content"
            className="rounded-full bg-brand px-4 py-2 text-xs text-white"
          >
            {t.save}
          </button>
        )}
        {mayEdit && row.status === 'draft' && (
          <button
            type="button"
            onClick={() => void save({ status: 'ready_for_review' })}
            data-testid="send-for-review"
            className="rounded-full border border-ink/15 px-4 py-2 text-xs"
          >
            {c.sendForReview}
          </button>
        )}
        {mayPublish && row.status === 'ready_for_review' && (
          <button
            type="button"
            onClick={() => void save({ status: 'published' })}
            data-testid="publish-content"
            className="rounded-full bg-emerald-700 px-4 py-2 text-xs text-white"
          >
            {t.publish}
          </button>
        )}
        {mayPublish && row.status !== 'draft' && (
          <button
            type="button"
            onClick={() => void sendBack()}
            data-testid="send-back"
            className="rounded-full border border-ink/15 px-4 py-2 text-xs"
          >
            {t.sendBack}
          </button>
        )}
        {mayEdit && row.status !== 'published' && (
          <button
            type="button"
            onClick={() => void remove()}
            className="ms-auto rounded-full border border-red-200 px-4 py-2 text-xs text-red-700"
          >
            {t.deleteForever}
          </button>
        )}
      </div>

      {/* The review conversation. Learners never see any of this. */}
      <section className="mt-8 rounded-xl border border-ink/10 bg-white p-4">
        <h2 className="text-xs font-medium text-ink/70">{c.comments}</h2>
        <p className="mt-0.5 text-[11px] text-ink/40">{c.reviewHint}</p>

        <textarea
          rows={2}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder={t.sendBackReason}
          className="mt-3 w-full rounded-lg border border-ink/10 px-3 py-2 text-sm"
        />
        {noteWanted && <p className="mt-1 text-xs text-red-700">{t.commentRequired}</p>}
        <button
          type="button"
          onClick={() => void comment()}
          className="mt-2 rounded-full border border-ink/15 px-3 py-1.5 text-xs"
        >
          {c.addComment}
        </button>

        {comments === null ? (
          <p className="mt-4 text-xs text-ink/40">{t.loading}</p>
        ) : comments.length === 0 ? (
          <p className="mt-4 text-xs text-ink/40">{c.noComments}</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {comments.map((one) => (
              <li key={one.id} className="text-sm">
                <p>{one.body}</p>
                <p className="mt-0.5 text-[11px] text-ink/40">
                  {one.author ?? ''} · {new Date(one.created_at).toLocaleString()}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

function Input({
  field,
  id,
  value,
  disabled,
  feelings,
  regions,
  openFromStart,
  onChange,
}: {
  field: Field;
  id: string;
  value: unknown;
  disabled: boolean;
  feelings: Array<{ key: string; label_en: string }>;
  regions: Array<{ key: string; name_en: string }>;
  openFromStart: string;
  onChange: (next: unknown) => void;
}) {
  const { t } = useSession();
  const box =
    'mt-2 w-full rounded-lg border border-ink/10 px-3 py-2 text-sm disabled:bg-ink/[0.03]';

  if (field.kind === 'long') {
    return (
      <textarea
        id={id}
        rows={8}
        disabled={disabled}
        value={String(value ?? '')}
        onChange={(event) => onChange(event.target.value)}
        className={box}
      />
    );
  }

  if (field.kind === 'arabic') {
    // Always the Quran font, right to left, with whatever harakat was pasted
    // in — never normalised, never re-spaced (CLAUDE.md rule 3).
    return (
      <textarea
        id={id}
        rows={3}
        lang="ar"
        dir="rtl"
        disabled={disabled}
        value={String(value ?? '')}
        onChange={(event) => onChange(event.target.value)}
        className={`${box} font-quran text-2xl leading-[2]`}
      />
    );
  }

  if (field.kind === 'number') {
    return (
      <input
        id={id}
        type="number"
        disabled={disabled}
        value={value === null || value === undefined ? '' : String(value)}
        onChange={(event) =>
          onChange(event.target.value === '' ? null : Number(event.target.value))
        }
        className={box}
      />
    );
  }

  if (field.kind === 'feeling') {
    return (
      <select
        id={id}
        disabled={disabled}
        value={String(value ?? '')}
        onChange={(event) => onChange(event.target.value)}
        className={box}
      >
        {feelings.map((feeling) => (
          <option key={feeling.key} value={feeling.key}>
            {feeling.label_en}
          </option>
        ))}
      </select>
    );
  }

  if (field.kind === 'trait') {
    return (
      <select
        id={id}
        disabled={disabled}
        value={String(value ?? '')}
        onChange={(event) => onChange(event.target.value)}
        className={box}
      >
        {HERO_TRAITS.map((trait) => (
          <option key={trait} value={trait}>
            {t.content.traits[trait] ?? trait}
          </option>
        ))}
      </select>
    );
  }

  if (field.kind === 'flag') {
    return (
      <input
        id={id}
        type="checkbox"
        disabled={disabled}
        checked={value === true}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1 h-4 w-4 accent-[color:var(--brand)]"
      />
    );
  }

  if (field.kind === 'region') {
    return (
      <select
        id={id}
        disabled={disabled}
        value={String(value ?? '')}
        onChange={(event) => onChange(event.target.value === '' ? null : event.target.value)}
        className={box}
      >
        <option value="">{openFromStart}</option>
        {regions.map((region) => (
          <option key={region.key} value={region.key}>
            {region.name_en}
          </option>
        ))}
      </select>
    );
  }

  return (
    <input
      id={id}
      type="text"
      disabled={disabled}
      value={String(value ?? '')}
      onChange={(event) => onChange(event.target.value)}
      className={box}
    />
  );
}

/** The ayahs a story quotes, which is what the learner app lights words in. */
function StoryAyahs({
  story,
  mayEdit,
  onChanged,
}: {
  story: PortalStory;
  mayEdit: boolean;
  onChanged: () => void;
}) {
  const { t } = useSession();
  const c = t.content;
  const [adding, setAdding] = useState({ surah: '', ayah: '', arabic_text: '' });
  const ayahs = [...(story.story_ayahs ?? [])].sort((a, b) => a.sort_order - b.sort_order);

  async function add() {
    const surah = Number(adding.surah);
    const ayah = Number(adding.ayah);
    if (!surah || !ayah || adding.arabic_text.trim().length === 0) return;
    await addStoryAyah(story.id, {
      surah,
      ayah,
      arabic_text: adding.arabic_text,
      sort_order: ayahs.length + 1,
    });
    setAdding({ surah: '', ayah: '', arabic_text: '' });
    onChanged();
  }

  return (
    <section className="rounded-xl border border-ink/10 bg-white p-4">
      <h2 className="text-xs font-medium text-ink/70">{c.ayahsInStory}</h2>
      <p className="mt-0.5 text-[11px] text-ink/40">{c.ayahsHint}</p>

      {ayahs.length > 0 && (
        <ul className="mt-3 divide-y divide-ink/10">
          {ayahs.map((one) => (
            <li key={one.id} className="flex items-start gap-3 py-3">
              <span className="w-16 shrink-0 text-xs text-ink/50">
                {one.surah}:{one.ayah}
              </span>
              <p lang="ar" dir="rtl" className="flex-1 font-quran text-xl leading-[2]">
                {one.arabic_text}
              </p>
              {mayEdit && (
                <button
                  type="button"
                  onClick={() =>
                    void deleteStoryAyah(one.id).then(onChanged)
                  }
                  className="text-xs text-red-700"
                >
                  {c.removeAyah}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {mayEdit && (
        <div className="mt-3 flex flex-wrap items-start gap-2">
          <input
            type="number"
            value={adding.surah}
            placeholder={t.surah}
            onChange={(event) => setAdding({ ...adding, surah: event.target.value })}
            className="w-20 rounded-lg border border-ink/10 px-2 py-1.5 text-sm"
          />
          <input
            type="number"
            value={adding.ayah}
            placeholder={t.ayah}
            onChange={(event) => setAdding({ ...adding, ayah: event.target.value })}
            className="w-20 rounded-lg border border-ink/10 px-2 py-1.5 text-sm"
          />
          <textarea
            rows={2}
            lang="ar"
            dir="rtl"
            value={adding.arabic_text}
            onChange={(event) => setAdding({ ...adding, arabic_text: event.target.value })}
            className="min-w-[14rem] flex-1 rounded-lg border border-ink/10 px-3 py-2 font-quran text-xl leading-[2]"
          />
          <button
            type="button"
            onClick={() => void add()}
            className="rounded-full border border-ink/15 px-3 py-1.5 text-xs"
          >
            {c.addAyah}
          </button>
        </div>
      )}
    </section>
  );
}

function sourcesOf(value: unknown): Record<string, string> {
  return (value ?? {}) as Record<string, string>;
}

/** Which fields a kind has, in the order they are worked through. */
function fieldsFor(kind: ContentKind, c: ReturnType<typeof useSession>['t']['content']): Field[] {
  if (kind === 'stories') {
    return [
      { name: 'slug', label: c.slug, hint: c.slugHint, kind: 'text' },
      { name: 'title_en', label: `${c.title} (EN)`, kind: 'text' },
      { name: 'title_bn', label: `${c.title} (বাংলা)`, kind: 'text' },
      { name: 'blurb_en', label: `${c.blurb} (EN)`, kind: 'text' },
      { name: 'blurb_bn', label: `${c.blurb} (বাংলা)`, kind: 'text' },
      { name: 'body_en', label: `${c.body} (EN)`, hint: c.bodyHint, kind: 'long' },
      { name: 'body_bn', label: `${c.body} (বাংলা)`, hint: c.bodyHint, kind: 'long' },
      { name: 'minutes', label: c.minutes, kind: 'number' },
      { name: 'region', label: c.unlockedAt, kind: 'region' },
    ];
  }

  if (kind === 'chapters') {
    return [
      { name: 'slug', label: c.slug, hint: c.slugHint, kind: 'text' },
      { name: 'number', label: c.chapterNumber, hint: c.chapterNumberHint, kind: 'number' },
      { name: 'title_en', label: `${c.title} (EN)`, kind: 'text' },
      { name: 'title_bn', label: `${c.title} (বাংলা)`, kind: 'text' },
      { name: 'body_en', label: `${c.scene} (EN)`, hint: c.bodyHint, kind: 'long' },
      { name: 'body_bn', label: `${c.scene} (বাংলা)`, hint: c.bodyHint, kind: 'long' },
      { name: 'region', label: c.openedBy, hint: c.openedByHint, kind: 'region' },
      { name: 'is_ending', label: c.isEnding, hint: c.isEndingHint, kind: 'flag' },
    ];
  }

  if (kind === 'heroes') {
    return [
      { name: 'slug', label: c.slug, hint: c.slugHint, kind: 'text' },
      { name: 'name_en', label: `${c.name} (EN)`, kind: 'text' },
      { name: 'name_bn', label: `${c.name} (বাংলা)`, kind: 'text' },
      { name: 'trait', label: c.trait, kind: 'trait' },
      { name: 'era_en', label: `${c.era} (EN)`, hint: c.eraHint, kind: 'text' },
      { name: 'era_bn', label: `${c.era} (বাংলা)`, kind: 'text' },
      { name: 'because_en', label: `${c.because} (EN)`, hint: c.becauseHint, kind: 'text' },
      { name: 'because_bn', label: `${c.because} (বাংলা)`, kind: 'text' },
      { name: 'body_en', label: `${c.body} (EN)`, kind: 'long' },
      { name: 'body_bn', label: `${c.body} (বাংলা)`, kind: 'long' },
    ];
  }

  return [
    { name: 'feeling', label: c.feeling, kind: 'feeling' },
    { name: 'surah', label: 'Surah', kind: 'number' },
    { name: 'ayah', label: 'Ayah', kind: 'number' },
    { name: 'arabic_text', label: c.arabicText, hint: c.arabicHint, kind: 'arabic' },
    { name: 'translation_en', label: `${c.translation} (EN)`, kind: 'text' },
    { name: 'translation_bn', label: `${c.translation} (বাংলা)`, kind: 'text' },
    { name: 'translation_source', label: c.translationSource, kind: 'text' },
    { name: 'lesson_en', label: `${c.lesson} (EN)`, kind: 'long' },
    { name: 'lesson_bn', label: `${c.lesson} (বাংলা)`, kind: 'long' },
    { name: 'comfort_en', label: `${c.comfort} (EN)`, kind: 'long' },
    { name: 'comfort_bn', label: `${c.comfort} (বাংলা)`, kind: 'long' },
  ];
}

/** Narrowing helpers for the list screen's headline. */
export type { PortalFeelingCard, PortalHero, PortalStory, ContentRow };
