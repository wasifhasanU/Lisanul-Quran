import { useState, type FormEvent } from 'react';
import { supabase } from '../supabase.ts';
import { useSession } from '../session.tsx';

/** Shorter than this is not a password. Supabase refuses under six. */
const SHORTEST = 8;

/**
 * Choosing a password, after an invitation or a forgotten-password link.
 *
 * The link signed this person in already; all that is missing is a password to
 * come back with. It is typed twice, handed straight to Supabase Auth, and goes
 * nowhere else — never to our database, never to a log, never to us.
 *
 * `ready` is false when the link itself was refused, which in practice means it
 * sat too long: there is nobody signed in to set a password for, and the honest
 * thing is to say so and let them ask for another.
 */
export function SetPassword({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const { t } = useSession();
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [state, setState] = useState<'idle' | 'working' | 'failed'>('idle');
  const [wrong, setWrong] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();

    if (password.length < SHORTEST) {
      setWrong(t.passwordTooShort);
      return;
    }
    if (password !== again) {
      setWrong(t.passwordsDiffer);
      return;
    }

    setWrong(null);
    setState('working');
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setState('failed');
      return;
    }
    onDone();
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center gap-6 px-4">
      <h1 className="text-center text-lg font-semibold">{t.choosePassword}</h1>

      {!ready ? (
        <div className="rounded-2xl border border-ink/10 bg-white p-5 text-sm">
          <p className="text-red-700">{t.passwordFailed}</p>
          <button
            type="button"
            onClick={onDone}
            className="mt-4 w-full rounded-lg border border-ink/15 px-4 py-2 text-sm"
            data-testid="password-back"
          >
            {t.back}
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3 rounded-2xl border border-ink/10 bg-white p-5">
          <p className="text-xs text-ink/60">{t.choosePasswordHint}</p>

          <label className="block text-sm">
            <span className="text-ink/60">{t.newPassword}</span>
            <input
              type="password"
              required
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1 w-full rounded-lg border border-ink/15 px-3 py-2"
              data-testid="new-password"
            />
          </label>

          <label className="block text-sm">
            <span className="text-ink/60">{t.repeatPassword}</span>
            <input
              type="password"
              required
              autoComplete="new-password"
              value={again}
              onChange={(event) => setAgain(event.target.value)}
              className="mt-1 w-full rounded-lg border border-ink/15 px-3 py-2"
              data-testid="repeat-password"
            />
          </label>

          {wrong && (
            <p className="text-sm text-red-700" role="alert">
              {wrong}
            </p>
          )}
          {state === 'failed' && (
            <p className="text-sm text-red-700" role="alert">
              {t.passwordFailed}
            </p>
          )}

          <button
            type="submit"
            disabled={state === 'working'}
            className="w-full rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            data-testid="save-password"
          >
            {state === 'working' ? t.saving : t.savePassword}
          </button>
        </form>
      )}
    </main>
  );
}
