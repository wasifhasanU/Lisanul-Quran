import { Hudhud } from '../ui/hudhud/Hudhud.tsx';
import { useEffect, useState } from 'react';
import { copy, digits } from '../copy.ts';
import {
  cleanCode,
  joinBlocker,
  lessonsTogether,
  looksLikeCode,
  membersWithYouFirst,
  studiedOn,
  togetherStreak,
  CODE_LENGTH,
} from '../domain/circle.ts';
import { sharedName } from '../domain/learner.ts';
import { useApp } from '../store/app.tsx';
import { Screen } from '../ui/Screen.tsx';
import { Tick } from '../ui/Khatam.tsx';

/**
 * The family circle (spec 2.4).
 *
 * Cooperative, and only cooperative: one lesson from anybody keeps the day for
 * everybody, so nobody can be the one who broke it. There is no order here, no
 * position, no score beside anyone's name — a tick for a day studied and a
 * count of what the circle did together, and that is the whole of it. Public
 * leagues are not for children and this is not one (spec 6).
 *
 * It is also the one screen in the app that sends anything about the learner
 * anywhere, so it says what it sends, in the plainest words it can find, above
 * the button that does it.
 */
export function Circle({ onBack }: { onBack: () => void }) {
  const { settings, circle, circleState, startCircle, enterCircle, refreshCircle, exitCircle } =
    useApp();
  const language = settings.language;
  const bn = language === 'bn';
  const now = new Date();

  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);

  // Whatever the circle last said is on screen already; this asks it again.
  useEffect(() => {
    void refreshCircle();
  }, [refreshCircle]);

  const blocker = joinBlocker(settings.details);
  const name = sharedName(settings.details);

  const trouble = (outcome: 'unavailable' | 'no-circle') =>
    setSaid(
      outcome === 'no-circle'
        ? bn
          ? 'এই কোডে কোনো বৃত্ত নেই, অথবা সেটি ভরে গেছে।'
          : 'No circle has that code, or it is already full.'
        : bn
          ? 'এখনই যোগাযোগ করা যাচ্ছে না। পরে আবার চেষ্টা করুন।'
          : 'It cannot be reached right now. Try again later.',
    );

  const start = async () => {
    setBusy(true);
    setSaid(null);
    try {
      const outcome = await startCircle(name);
      if (outcome !== 'ok') trouble(outcome);
    } finally {
      setBusy(false);
    }
  };

  const join = async () => {
    setBusy(true);
    setSaid(null);
    try {
      const outcome = await enterCircle(cleanCode(typed), name);
      if (outcome !== 'ok') trouble(outcome);
      else setTyped('');
    } finally {
      setBusy(false);
    }
  };

  const leave = async () => {
    const sure = window.confirm(
      bn
        ? 'বৃত্ত ছেড়ে যাবেন? আপনার নাম আর দিনগুলো সেখান থেকে মুছে যাবে।'
        : 'Leave the circle? Your name and your days are removed from it.',
    );
    if (!sure) return;

    setBusy(true);
    const heard = await exitCircle();
    setBusy(false);
    setSaid(
      heard
        ? bn
          ? 'বৃত্ত ছাড়া হয়েছে।'
          : 'You have left the circle.'
        : bn
          ? 'এই ডিভাইসে আর নেই, তবে বৃত্তটি এখনও জানে না — নেটওয়ার্ক ফিরলে আবার চেষ্টা করুন।'
          : 'Gone from this device, but the circle has not heard yet — try again when you are back online.',
    );
  };

  return (
    <Screen>
      <button
        type="button"
        onClick={onBack}
        className="mb-4 min-h-11 text-start text-sm text-muted"
      >
        ← {copy(language).back}
      </button>

      <h1 className="font-display text-xl">{bn ? 'পরিবারের বৃত্ত' : 'Family circle'}</h1>
      <p className="mt-1 text-xs leading-relaxed text-muted">
        {bn
          ? 'একজন পড়লেই দিনটি সবার জন্য রক্ষা পায়। কেউ কারও ধারা ভাঙে না।'
          : 'One lesson from anybody keeps the day for everybody. Nobody can break it for anyone.'}
      </p>

      {circle && circleState ? (
        <Inside now={now} onLeave={() => void leave()} busy={busy} language={language} />
      ) : circle ? (
        <p className="mt-10 text-center text-sm text-muted">…</p>
      ) : blocker !== 'none' ? (
        <div className="mt-8" data-testid="circle-blocked">
          <Hudhud act="think" size={88} className="mx-auto" />
          <p className="mt-5 text-center text-sm leading-relaxed text-muted">
            {blocker === 'no-name'
              ? bn
                ? 'প্রথমে সেটিংসে একটি নাম লিখুন — বৃত্তের বাকিরা সেই নামেই আপনাকে দেখবে।'
                : 'Add a name in Settings first — that is the name the circle sees you by.'
              : bn
                ? 'শিশুর অ্যাকাউন্ট থেকে বৃত্তে যোগ দিতে অভিভাবকের সম্মতি দরকার। সেটিংসে সেটি দেওয়া যাবে।'
                : 'A child’s account needs a parent’s agreement before joining. It is given in Settings.'}
          </p>
        </div>
      ) : (
        <div className="mt-8">
          <p className="card px-4 py-4 text-[11px] leading-relaxed text-muted">
            {bn
              ? `বৃত্তে যা যায়: আপনার নাম (“${name}”) আর কোন কোন দিন আপনি পড়েছেন। আর কিছু নয় — শব্দ নয়, নম্বর নয়, ইমেইল নয়।`
              : `What goes to the circle: your name (“${name}”) and which days you studied. Nothing else — no words, no scores, no email.`}
          </p>

          <button
            type="button"
            onClick={() => void start()}
            disabled={busy}
            data-testid="start-circle"
            className="foil mt-6 block w-full rounded-2xl px-5 py-3.5 font-display text-base text-[color:var(--night-bg)] disabled:opacity-60"
          >
            {bn ? 'নতুন বৃত্ত খুলুন' : 'Start a circle'}
          </button>

          <div className="mt-8">
            <p className="text-xs text-muted">
              {bn ? 'অথবা কারও কোড দিয়ে যোগ দিন' : 'Or join one with somebody’s code'}
            </p>
            <div className="mt-2 flex gap-2">
              <input
                value={typed}
                onChange={(event) => setTyped(cleanCode(event.target.value))}
                placeholder={'ABC234'}
                inputMode="text"
                autoCapitalize="characters"
                aria-label={bn ? 'যোগ দেওয়ার কোড' : 'Join code'}
                data-testid="circle-code"
                className="card w-full px-4 py-3 font-display text-lg tracking-[0.3em] outline-none"
              />
              <button
                type="button"
                onClick={() => void join()}
                disabled={busy || !looksLikeCode(typed)}
                data-testid="join-circle"
                className="shrink-0 rounded-2xl border border-line px-5 text-sm font-medium disabled:opacity-40"
              >
                {bn ? 'যোগ দিন' : 'Join'}
              </button>
            </div>
            <p className="mt-2 text-[11px] text-muted">
              {bn
                ? `${digits(CODE_LENGTH, language)}টি অক্ষর। ও, আই, শূন্য বা এক কোডে থাকে না।`
                : `${CODE_LENGTH} characters. No O, I, zero or one, so it can be read aloud.`}
            </p>
          </div>
        </div>
      )}

      {said && (
        <p className="mt-5 text-center text-xs text-muted" data-testid="circle-said">
          {said}
        </p>
      )}
    </Screen>
  );
}

/** The circle as it stands: what it has kept, who is in it, and its code. */
function Inside({
  now,
  onLeave,
  busy,
  language,
}: {
  now: Date;
  onLeave: () => void;
  busy: boolean;
  language: 'en' | 'bn';
}) {
  const { circle, circleState, offline } = useApp();
  const bn = language === 'bn';
  if (!circleState || !circle) return null;

  const streak = togetherStreak(circleState, now);
  const lessons = lessonsTogether(circleState, now);
  const people = membersWithYouFirst(circleState, circle.memberId);

  return (
    <>
      <section className="card mt-7 px-5 py-6 text-center" data-testid="circle-streak">
        <p className="font-display text-4xl text-gold">{digits(streak, language)}</p>
        <p className="mt-1 text-xs text-muted">
          {bn ? 'দিন একসাথে, পরপর' : `day${streak === 1 ? '' : 's'} in a row, together`}
        </p>
        <p className="mt-4 text-[11px] text-muted" data-testid="circle-week">
          {bn
            ? `এই সপ্তাহে একসাথে ${digits(lessons, language)}টি পাঠ`
            : `${digits(lessons, language)} ${lessons === 1 ? 'lesson' : 'lessons'} together this week`}
        </p>
      </section>

      <ul className="mt-6 space-y-2" data-testid="circle-people">
        {people.map(({ member, you }) => {
          const today = studiedOn(member, now);
          return (
            <li key={member.id} className="card flex items-center justify-between gap-3 px-4 py-3">
              <span className="min-w-0 truncate text-sm">
                {member.name}
                {you && (
                  <span className="ms-2 text-[11px] text-muted">{bn ? '(আপনি)' : '(you)'}</span>
                )}
              </span>
              {today ? (
                <span
                  className="flex items-center gap-1.5 text-[11px] text-green"
                  data-testid={`studied-${member.id}`}
                >
                  <Tick size={14} />
                  {bn ? 'আজ পড়েছেন' : 'studied today'}
                </span>
              ) : (
                // Said as nothing at all, not as a cross: a day is not over
                // until it is over, and nobody is marked for it either way.
                <span className="text-[11px] text-muted/60">—</span>
              )}
            </li>
          );
        })}
      </ul>

      <section className="mt-7">
        <p className="text-xs text-muted">
          {bn ? 'কাউকে ডাকতে এই কোডটি দিন' : 'Read this out to invite somebody'}
        </p>
        <p
          className="card mt-2 px-4 py-4 text-center font-display text-2xl tracking-[0.35em] text-gold"
          data-testid="circle-code-shown"
        >
          {circleState.code}
        </p>
      </section>

      {offline && (
        <p className="mt-4 text-center text-[11px] text-muted" data-testid="circle-offline">
          {bn
            ? 'অফলাইন — সর্বশেষ যা জানা ছিল তাই দেখানো হচ্ছে।'
            : 'Offline — showing what the circle last said.'}
        </p>
      )}

      <button
        type="button"
        onClick={onLeave}
        disabled={busy}
        data-testid="leave-circle"
        className="mt-8 w-full px-4 py-3 text-center text-xs text-muted underline underline-offset-4 disabled:opacity-60"
      >
        {bn ? 'বৃত্ত ছেড়ে যান' : 'Leave the circle'}
      </button>
    </>
  );
}
