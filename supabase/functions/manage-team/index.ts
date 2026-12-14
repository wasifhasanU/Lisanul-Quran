/**
 * The three things only an admin may do to the portal's team.
 *
 *   invite   someone, by email, straight into a role
 *   remove   someone's access to the portal
 *   restore  it
 *
 * It exists because each of those needs the project's secret key, and a secret
 * key must never be in a browser (CLAUDE.md). Changing a role does not need it
 * — an admin's own session may write `profiles.role` under Row Level Security —
 * so the portal does that directly and only comes here for these three.
 *
 * **Who may call it:** the caller's own access token is read back from Supabase
 * Auth, their `profiles.role` is looked up, and anything other than `admin` is
 * refused. verify_jwt is on as well, so an unsigned request never arrives; this
 * check is about which signed-in person it is.
 *
 * **Why removing does not delete the account:** every piece of authorship in
 * this database points at `profiles` — who changed a word, who reviewed it, who
 * wrote a story — and all of it is `on delete set null`. Deleting the account
 * would silently un-credit an expert's work on Quranic content. So the account
 * is banned from signing in and the role drops to learner, and the row stays.
 *
 * Nothing here reads or writes a single word of content.
 *
 * Environment: provided by the platform, nothing to set by hand.
 *   SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY)
 */

/** A ban with no end. Supabase takes a duration, so this is "a century". */
const FOREVER = '876000h';

/** Roles somebody can be invited straight into. Not `learner`: that is nobody. */
const INVITABLE = ['editor', 'reviewer', 'admin'];

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info',
  'access-control-allow-methods': 'POST, OPTIONS',
};

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (request.method !== 'POST') return problem(405, 'Use POST.');

  const url = Deno.env.get('SUPABASE_URL');
  const secret =
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Deno.env.get('SUPABASE_SECRET_KEY') ?? '';
  if (!url || !secret) return problem(503, 'This function is not configured.');

  const token = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return problem(401, 'Sign in first.');

  const caller = await callerIfAdmin(url, secret, token);
  if (!caller) return problem(403, 'Only an admin may change the team.');

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return problem(400, 'Send the request as JSON.');
  }

  const action = String(body.action ?? '');

  if (action === 'invite') {
    const email = String(body.email ?? '')
      .trim()
      .toLowerCase();
    const role = String(body.role ?? '');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return problem(400, 'That is not an address.');
    if (!INVITABLE.includes(role)) return problem(400, 'Choose a role to invite them into.');
    return await invite(url, secret, email, role, landingPage(request));
  }

  if (action === 'remove' || action === 'restore') {
    const id = String(body.id ?? '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return problem(400, 'Which person?');
    if (id === caller && action === 'remove') {
      return problem(400, 'You cannot take away your own access.');
    }
    return action === 'remove' ? await remove(url, secret, id) : await restore(url, secret, id);
  }

  return problem(400, 'Unknown action.');
});

/**
 * The calling user's id if they are an admin, otherwise null.
 *
 * Two questions, both asked of the server: who does this token belong to, and
 * what does the database say that person's role is. Nothing is taken from the
 * token's own claims.
 */
async function callerIfAdmin(url: string, secret: string, token: string): Promise<string | null> {
  const who = await fetch(`${url}/auth/v1/user`, {
    headers: { authorization: `Bearer ${token}`, apikey: secret },
  });
  if (!who.ok) return null;

  const user = (await who.json()) as { id?: string };
  if (!user.id) return null;

  const profile = await fetch(
    `${url}/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&select=role`,
    { headers: { authorization: `Bearer ${secret}`, apikey: secret } },
  );
  if (!profile.ok) return null;

  const rows = (await profile.json()) as Array<{ role?: string }>;
  return rows[0]?.role === 'admin' ? user.id : null;
}

/** Sends the invitation, then puts the person in the role they were invited to. */
async function invite(
  url: string,
  secret: string,
  email: string,
  role: string,
  redirectTo: string | null,
): Promise<Response> {
  const query = redirectTo ? `?redirect_to=${encodeURIComponent(redirectTo)}` : '';
  const sent = await fetch(`${url}/auth/v1/invite${query}`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${secret}`,
      apikey: secret,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ email, data: { invited_role: role } }),
  });

  if (!sent.ok) {
    const detail = await reason(sent);
    if (sent.status === 422 || /already/i.test(detail)) {
      return problem(409, 'That address already has an account. Give it a role in the list.');
    }
    return problem(502, detail || 'The invitation could not be sent.');
  }

  const invited = (await sent.json()) as { id?: string };
  if (!invited.id) return problem(502, 'The invitation went out but the account came back empty.');

  // The profile row already exists: the on_auth_user_created trigger wrote it,
  // as a learner, inside the insert above.
  const given = await fetch(`${url}/rest/v1/profiles?id=eq.${encodeURIComponent(invited.id)}`, {
    method: 'PATCH',
    headers: {
      authorization: `Bearer ${secret}`,
      apikey: secret,
      'content-type': 'application/json',
      prefer: 'return=minimal',
    },
    body: JSON.stringify({ role, email, access_revoked_at: null }),
  });

  if (!given.ok) {
    return problem(
      502,
      'The invitation was sent, but the role did not save. Set it in the list once they appear.',
    );
  }

  return ok();
}

/**
 * Bars the account from signing in and leaves it with no portal role.
 *
 * A session already open keeps working until its access token expires, within
 * the hour; the refresh after that fails, and the role is gone meanwhile.
 */
async function remove(url: string, secret: string, id: string): Promise<Response> {
  const banned = await ban(url, secret, id, FOREVER);
  if (!banned) return problem(502, 'The account could not be barred.');

  const marked = await mark(url, secret, id, {
    role: 'learner',
    access_revoked_at: new Date().toISOString(),
  });
  if (!marked) return problem(502, 'The account was barred but the list did not update.');

  return ok();
}

async function restore(url: string, secret: string, id: string): Promise<Response> {
  const lifted = await ban(url, secret, id, 'none');
  if (!lifted) return problem(502, 'The ban could not be lifted.');

  const marked = await mark(url, secret, id, { access_revoked_at: null });
  if (!marked) return problem(502, 'The ban was lifted but the list did not update.');

  // They come back as a learner, which is no access to anything. An admin picks
  // the role next, in the list, where the change is visible and recorded.
  return ok();
}

async function ban(url: string, secret: string, id: string, duration: string): Promise<boolean> {
  const response = await fetch(`${url}/auth/v1/admin/users/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: {
      authorization: `Bearer ${secret}`,
      apikey: secret,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ ban_duration: duration }),
  });
  return response.ok;
}

async function mark(
  url: string,
  secret: string,
  id: string,
  fields: Record<string, string | null>,
): Promise<boolean> {
  const response = await fetch(`${url}/rest/v1/profiles?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: {
      authorization: `Bearer ${secret}`,
      apikey: secret,
      'content-type': 'application/json',
      prefer: 'return=minimal',
    },
    body: JSON.stringify(fields),
  });
  return response.ok;
}

/**
 * Where the invitation link should land: the portal that asked for it.
 *
 * Supabase checks this against the project's own list of allowed redirect URLs
 * and falls back to the site URL if it is not on it, so an origin cannot send
 * somebody somewhere the project has not approved.
 */
function landingPage(request: Request): string | null {
  const configured = Deno.env.get('PORTAL_URL');
  if (configured) return configured;
  const origin = request.headers.get('origin');
  return origin && /^https?:\/\//.test(origin) ? origin : null;
}

async function reason(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { msg?: string; message?: string; error?: string };
    return body.msg ?? body.message ?? body.error ?? '';
  } catch {
    return '';
  }
}

function ok(): Response {
  return new Response(JSON.stringify({ ok: true }), {
    headers: { ...CORS, 'content-type': 'application/json' },
  });
}

function problem(status: number, detail: string): Response {
  return new Response(JSON.stringify({ error: detail }), {
    status,
    headers: { ...CORS, 'content-type': 'application/json' },
  });
}
