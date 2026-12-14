/**
 * Why this page was opened.
 *
 * An invitation and a forgotten-password link both land here carrying a
 * one-time token and, with it, `type=invite` or `type=recovery`. Supabase turns
 * that token into a session and then wipes it from the address bar, so the
 * reason is read here, once, as this module is first imported — before the
 * client has had a chance to tidy up. What is left afterwards is a signed-in
 * person who has no password yet, which looks exactly like a signed-in person
 * who does; this is the only thing that can tell them apart.
 *
 * A link that has expired comes back with `error` instead, and nothing else.
 */

export interface Arrival {
  /** What the link was for, or null for an ordinary visit. */
  from: 'invite' | 'recovery' | null;
  /** True when the link itself was refused — usually because it is too old. */
  expired: boolean;
}

function read(): Arrival {
  if (typeof window === 'undefined') return { from: null, expired: false };

  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const query = new URLSearchParams(window.location.search);
  const value = (name: string) => hash.get(name) ?? query.get(name);

  const type = value('type');
  const error = value('error') ?? value('error_code');
  const from = type === 'invite' || type === 'recovery' ? type : null;

  return {
    from: from ?? (error ? 'recovery' : null),
    expired: Boolean(error),
  };
}

export const arrival: Arrival = read();
