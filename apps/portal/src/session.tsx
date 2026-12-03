import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Locale, UserRole } from '@lisanul/shared';
import { supabase } from './supabase.ts';
import { copy, type PortalCopy } from './copy.ts';

/**
 * Who is signed in, what they may do, and which language they read.
 *
 * The role comes from `profiles`, which the database writes when an account is
 * created and an admin changes afterwards. It is used here only to decide what
 * to show: every write is checked again by Row Level Security, so a tampered
 * role in the browser buys nothing (CLAUDE.md rule 2 is about the learner app,
 * and the same principle holds here — the database is the authority).
 */

export interface Session {
  userId: string;
  email: string;
  role: UserRole;
  displayName: string | null;
}

interface SessionValue {
  session: Session | null;
  loading: boolean;
  language: Locale;
  setLanguage: (language: Locale) => void;
  t: PortalCopy;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

const LANGUAGE_KEY = 'lisanul-portal-language';

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [language, setLanguageState] = useState<Locale>(() => {
    const saved = typeof localStorage === 'undefined' ? null : localStorage.getItem(LANGUAGE_KEY);
    return saved === 'en' ? 'en' : 'bn';
  });

  /**
   * Who is signed in, asked of Supabase rather than kept in sync by hand.
   * Returns null when nobody is, which is the signed-out state.
   */
  const read = useMemo(
    () => async (): Promise<Session | null> => {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;
      if (!user) return null;

      const { data: profile } = await supabase
        .from('profiles')
        .select('role, display_name')
        .eq('id', user.id)
        .maybeSingle();

      return {
        userId: user.id,
        email: user.email ?? '',
        role: (profile?.role as UserRole | undefined) ?? 'learner',
        displayName: (profile?.display_name as string | null | undefined) ?? null,
      };
    },
    [],
  );

  const load = useMemo(
    () => async () => {
      const next = await read();
      setSession(next);
      setLoading(false);
    },
    [read],
  );

  useEffect(() => {
    let cancelled = false;

    const apply = async () => {
      const next = await read();
      if (cancelled) return;
      setSession(next);
      setLoading(false);
    };

    void apply();
    const { data } = supabase.auth.onAuthStateChange(() => {
      void apply();
    });

    return () => {
      cancelled = true;
      data.subscription.unsubscribe();
    };
  }, [read]);

  const value: SessionValue = {
    session,
    loading,
    language,
    setLanguage: (next) => {
      setLanguageState(next);
      try {
        localStorage.setItem(LANGUAGE_KEY, next);
      } catch {
        // A browser with storage switched off still works; the choice just
        // lasts for this visit.
      }
    },
    t: copy(language),
    signOut: async () => {
      await supabase.auth.signOut();
      setSession(null);
    },
    refresh: load,
  };

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside a SessionProvider');
  return value;
}
