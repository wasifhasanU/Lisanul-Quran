import { useState, type FormEvent } from 'react';
import { supabase } from '../supabase.ts';
import { useSession } from '../session.tsx';

/**
 * Signing in with an email and a password.
 *
 * Nobody signs themselves up: an admin invites an expert from the Team page and
 * they choose their own password from the email. This screen only takes the
 * password somebody already has, hands it straight to Supabase Auth, and never
 * stores, logs or sends it anywhere else.
 *
 * Forgetting it is ordinary, so there is a way back in that does not need an
 * admin. What it says afterwards is the same sentence whether or not the
 * address has an account here — an unknown address is not something a sign-in
 * page should confirm to whoever typed it.
 */
export function SignIn() {
  const { t, language, setLanguage, refresh } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [state, setState] = useState<'idle' | 'working' | 'failed'>('idle');
  const [forgot, setForgot] = useState(false);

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

      {forgot ? (
        <Forgot email={email} onEmail={setEmail} onBack={() => setForgot(false)} />
      ) : (
        <>
          <form
            onSubmit={submit}
            className="space-y-3 rounded-2xl border border-ink/10 bg-white p-5"
          >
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

          <button
            type="button"
            onClick={() => setForgot(true)}
            className="text-center text-xs text-ink/50 underline underline-offset-4"
            data-testid="forgot"
          >
            {t.forgot}
          </button>
        </>
      )}
    </main>
  );
}

/**
 * Asking for a link to set a new password.
 *
 * The link lands back on this same portal, where the set-password screen is
 * waiting for it.
 */
function Forgot({
  email,
  onEmail,
  onBack,
}: {
  email: string;
  onEmail: (email: string) => void;
  onBack: () => void;
}) {
  const { t } = useSession();
  const [state, setState] = useState<'idle' | 'working' | 'sent'>('idle');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setState('working');
    // Whatever comes back, the answer below is the same: whether an address has
    // an account is not this page's to tell.
    await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: typeof window === 'undefined' ? undefined : window.location.origin,
    });
    setState('sent');
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl border border-ink/10 bg-white p-5">
      <p className="text-xs text-ink/60">{t.forgotHint}</p>

      {state === 'sent' ? (
        <p className="text-sm text-ink/70" role="status" data-testid="reset-sent">
          {t.resetSent}
        </p>
      ) : (
        <>
          <label className="block text-sm">
            <span className="text-ink/60">{t.email}</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => onEmail(event.target.value)}
              className="mt-1 w-full rounded-lg border border-ink/15 px-3 py-2"
              data-testid="reset-email"
            />
          </label>

          <button
            type="submit"
            disabled={state === 'working'}
            className="w-full rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            data-testid="reset-send"
          >
            {state === 'working' ? t.sending : t.sendReset}
          </button>
        </>
      )}

      <button
        type="button"
        onClick={onBack}
        className="w-full rounded-lg border border-ink/15 px-4 py-2 text-sm"
        data-testid="reset-back"
      >
        {t.back}
      </button>
    </form>
  );
}
