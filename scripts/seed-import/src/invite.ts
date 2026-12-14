import { readDbConfig } from './config.ts';

/**
 * Inviting the first admin.
 *
 * Every other invitation goes through the portal's Team page, which needs an
 * admin to already exist. The very first one cannot: there is nobody to send
 * it. So it is sent from here, where the project's secret key already lives,
 * and from nowhere else.
 *
 * No password is set, asked for or seen. The invitation is an email with a
 * one-time link; whoever opens it chooses their own password in the portal.
 */

/** Where the invitation link should land. The portal, in development. */
const PORTAL = process.env.PORTAL_URL ?? 'http://localhost:5174';

export interface InviteResult {
  email: string;
  /** 'invited' when the account was created, 'promoted' when it already was. */
  what: 'invited' | 'promoted';
  landing: string;
}

export async function inviteAdmin(email: string): Promise<InviteResult> {
  const address = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
    throw new Error(`"${email}" is not an email address.`);
  }

  const { url, secretKey } = readDbConfig();
  const auth = {
    authorization: `Bearer ${secretKey}`,
    apikey: secretKey,
    'content-type': 'application/json',
  };

  const sent = await fetch(`${url}/auth/v1/invite?redirect_to=${encodeURIComponent(PORTAL)}`, {
    method: 'POST',
    headers: auth,
    body: JSON.stringify({ email: address }),
  });

  if (sent.ok) {
    const user = (await sent.json()) as { id?: string };
    if (!user.id) throw new Error('The invitation was sent but no account came back.');
    await makeAdmin(url, auth, user.id);
    return { email: address, what: 'invited', landing: PORTAL };
  }

  const said = await reason(sent);
  if (sent.status !== 422 && !/already|registered|exists/i.test(said)) {
    throw new Error(`Supabase refused the invitation (${sent.status}). ${said}`.trim());
  }

  // The address already has an account: give it the role, and send the link
  // that lets them set a password, which is what an invitation would have done.
  const existing = await findByEmail(url, auth, address);
  if (!existing) {
    throw new Error(
      `${address} already has an account, but it could not be found to promote. ` +
        'Promote it from the Supabase dashboard instead.',
    );
  }

  await makeAdmin(url, auth, existing);
  const recovered = await fetch(
    `${url}/auth/v1/recover?redirect_to=${encodeURIComponent(PORTAL)}`,
    {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ email: address }),
    },
  );
  if (!recovered.ok) {
    throw new Error(
      `${address} is now an admin, but the password link could not be sent ` +
        `(${recovered.status}). Use "Forgot your password?" on the sign-in page.`,
    );
  }

  return { email: address, what: 'promoted', landing: PORTAL };
}

async function makeAdmin(url: string, headers: Record<string, string>, id: string): Promise<void> {
  const given = await fetch(`${url}/rest/v1/profiles?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { ...headers, prefer: 'return=minimal' },
    // The role, and nothing else: this has to work against a project the team
    // migration has not reached yet, which is every project the first time.
    body: JSON.stringify({ role: 'admin' }),
  });
  if (!given.ok) {
    throw new Error(`The account exists but the admin role did not save (${given.status}).`);
  }
}

/** The account id behind an address, read from the admin user list. */
async function findByEmail(
  url: string,
  headers: Record<string, string>,
  email: string,
): Promise<string | null> {
  const listed = await fetch(`${url}/auth/v1/admin/users?per_page=1000`, { headers });
  if (!listed.ok) return null;
  const body = (await listed.json()) as { users?: Array<{ id?: string; email?: string }> };
  const found = (body.users ?? []).find((user) => user.email?.toLowerCase() === email);
  return found?.id ?? null;
}

async function reason(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { msg?: string; message?: string; error?: string };
    return body.msg ?? body.message ?? body.error ?? '';
  } catch {
    return '';
  }
}
