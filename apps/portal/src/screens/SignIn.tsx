import { useState, type FormEvent } from 'react';
import { supabase } from '../supabase.ts';
import { useSession } from '../session.tsx';

/**
 * Signing in with an email and a password.
 *
 * Accounts are made by an admin in the Supabase dashboard; this screen only
 * takes the password an expert already has. The password is handed straight
 * to Supabase Auth and never stored, logged or sent anywhere else.
 */
export function SignIn() {
  const { t, language, setLanguage, refresh } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [state, setState] = useState<'idle' | 'working' | 'failed'>('idle');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setState('working');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setState('failed');
      return;
    }
    await refresh();
    setState('idle');
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center gap-6 px-4">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setLanguage(language === 'bn' ? 'en' : 'bn')}
          className="rounded-full border border-ink/15 px-3 py-1 text-xs"
        >
          {language === 'bn' ? 'English' : 'বাংলা'}
        </button>
      </div>

      <h1 className="text-center text-lg font-semibold">{t.appName}</h1>

      <form onSubmit={submit} className="space-y-3 rounded-2xl border border-ink/10 bg-white p-5">
        <label className="block text-sm">
          <span className="text-ink/60">{t.email}</span>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-1 w-full rounded-lg border border-ink/15 px-3 py-2"
          />
        </label>

        <label className="block text-sm">
          <span className="text-ink/60">{t.password}</span>
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-1 w-full rounded-lg border border-ink/15 px-3 py-2"
          />
        </label>

        {state === 'failed' && <p className="text-sm text-red-700">{t.signInFailed}</p>}

        <button
          type="submit"
          disabled={state === 'working'}
          className="w-full rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {state === 'working' ? t.signingIn : t.signIn}
        </button>
      </form>
    </main>
  );
}
