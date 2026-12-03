import { useEffect, useState } from 'react';
import { USER_ROLES } from '@lisanul/shared';
import { useSession } from '../session.tsx';
import { loadUsers, setUserRole, type PortalUser } from '../data/words.ts';

/**
 * Who may do what.
 *
 * Roles live in `profiles` and are enforced by the database; this page only
 * changes the row. Creating accounts is not done from here: an invitation
 * sends someone an email and sets a password, which needs the service key,
 * and that key must never be in a browser. Admins invite from the Supabase
 * dashboard, and the person appears here once they have signed in.
 */
export function Users() {
  const { t, session } = useSession();
  const [users, setUsers] = useState<PortalUser[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    void loadUsers()
      .then(setUsers)
      .catch(() => setUsers([]));
  }, []);

  if (session?.role !== 'admin') {
    return <p className="p-6 text-sm text-ink/60">{t.readOnly}</p>;
  }
  if (users === null) return <p className="p-6 text-sm text-ink/50">{t.loading}</p>;

  async function change(id: string, role: string) {
    setBusy(id);
    try {
      await setUserRole(id, role);
      setUsers((current) => (current ?? []).map((u) => (u.id === id ? { ...u, role } : u)));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6">
      <p className="mb-4 rounded-xl bg-white p-4 text-xs text-ink/60">{t.inviteHint}</p>
      <ul className="space-y-2">
        {users.map((user) => (
          <li key={user.id} className="flex items-center gap-3 rounded-xl bg-white px-4 py-3">
            <span className="flex-1 text-sm">
              {user.display_name ?? user.id.slice(0, 8)}
              <span className="ml-2 text-[11px] text-ink/40">
                {new Date(user.created_at).toLocaleDateString()}
              </span>
            </span>
            <select
              value={user.role}
              disabled={busy === user.id || user.id === session.userId}
              onChange={(event) => void change(user.id, event.target.value)}
              className="rounded-lg border border-ink/15 bg-white px-3 py-1.5 text-sm"
              data-testid={`role-${user.id}`}
            >
              {USER_ROLES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </li>
        ))}
      </ul>
    </div>
  );
}
