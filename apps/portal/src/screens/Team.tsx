import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { USER_ROLES, type UserRole } from '@lisanul/shared';
import { useSession } from '../session.tsx';
import {
  inviteMember,
  loadTeam,
  removeMember,
  restoreMember,
  setMemberRole,
  type TeamMember,
} from '../data/team.ts';

/**
 * Who is on the team, and what they may do.
 *
 * Admins only — both here and in the database, which refuses every one of these
 * changes to anybody else. Inviting someone sends them an email; they choose
 * their own password from it and arrive already holding the role they were
 * invited into. No password is ever set, asked for or seen in this app.
 *
 * Taking access away does not delete the account: their name stays on the words
 * they reviewed. See `manage-team` for why.
 */

/** Roles somebody can be invited straight into. `learner` is no role at all. */
const INVITABLE = USER_ROLES.filter((role) => role !== 'learner');

export function Team() {
  const { t, session } = useSession();
  const [team, setTeam] = useState<TeamMember[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setTeam(await loadTeam());
    } catch (error) {
      setFailed(error instanceof Error ? error.message : String(error));
      setTeam([]);
    }
  }, []);

  useEffect(() => {
    void (async () => {
      await refresh();
    })();
  }, [refresh]);

  if (session?.role !== 'admin') {
    return <p className="p-6 text-sm text-ink/60">{t.readOnly}</p>;
  }
  if (team === null) return <p className="p-6 text-sm text-ink/50">{t.loading}</p>;

  /** Runs one change, then re-reads the list rather than guessing at the result. */
  async function act(id: string, change: () => Promise<void>) {
    setBusy(id);
    setFailed(null);
    try {
      await change();
      await refresh();
    } catch (error) {
      setFailed(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6">
      <p className="mb-4 rounded-xl bg-white p-4 text-xs text-ink/60">{t.teamPage.hint}</p>

      <Invite
        onInvited={async (email, role) => {
          await inviteMember(email, role);
          await refresh();
        }}
      />

      {failed && (
        <p className="mb-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {failed}
        </p>
      )}

      {team.length === 0 ? (
        <p className="rounded-xl bg-white px-4 py-6 text-center text-sm text-ink/50">
          {t.teamPage.nobody}
        </p>
      ) : (
        <ul className="space-y-2">
          {team.map((member) => {
            const self = member.id === session.userId;
            const away = member.access_revoked_at !== null;
            const who = member.email ?? member.display_name ?? member.id.slice(0, 8);

            return (
              <li
                key={member.id}
                className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-white px-4 py-3"
              >
                {/* On a phone the address takes the whole line: truncating it to a
                    dozen characters would hide the one thing that says who the
                    row is. The controls wrap underneath. */}
                <span className="min-w-0 flex-1 basis-full sm:basis-0">
                  <span className="block truncate text-sm">
                    {who}
                    {self && (
                      <span className="ms-2 text-[11px] text-ink/40">({t.teamPage.you})</span>
                    )}
                  </span>
                  <span className="block text-[11px] text-ink/40">
                    {away ? (
                      <span className="text-red-700">{t.teamPage.noAccess}</span>
                    ) : (
                      `${t.teamPage.joined} ${new Date(member.created_at).toLocaleDateString()}`
                    )}
                  </span>
                </span>

                <select
                  value={member.role}
                  disabled={busy === member.id || self || away}
                  onChange={(event) =>
                    void act(member.id, () =>
                      setMemberRole(member.id, event.target.value as UserRole),
                    )
                  }
                  aria-label={t.role}
                  className="rounded-lg border border-ink/15 bg-white px-3 py-1.5 text-sm disabled:opacity-50"
                  data-testid={`role-${member.id}`}
                >
                  {USER_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {t.roles[role] ?? role}
                    </option>
                  ))}
                </select>

                {!self &&
                  (away ? (
                    <button
                      type="button"
                      disabled={busy === member.id}
                      onClick={() => void act(member.id, () => restoreMember(member.id))}
                      className="rounded-full border border-ink/15 px-3 py-1.5 text-xs disabled:opacity-50"
                      data-testid={`restore-${member.id}`}
                    >
                      {busy === member.id ? t.teamPage.working : t.teamPage.restore}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy === member.id}
                      onClick={() => {
                        if (!window.confirm(t.teamPage.removeWarning(who))) return;
                        void act(member.id, () => removeMember(member.id));
                      }}
                      className="rounded-full border border-red-200 px-3 py-1.5 text-xs text-red-700 disabled:opacity-50"
                      data-testid={`remove-${member.id}`}
                    >
                      {busy === member.id ? t.teamPage.working : t.teamPage.remove}
                    </button>
                  ))}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/**
 * One address and one role.
 *
 * The invitation itself is sent by the edge function; this only collects the
 * two things it needs and reports what came back.
 */
function Invite({ onInvited }: { onInvited: (email: string, role: UserRole) => Promise<void> }) {
  const { t } = useSession();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('editor');
  const [state, setState] = useState<'idle' | 'working' | 'sent' | 'failed'>('idle');
  const [sentTo, setSentTo] = useState('');
  const [failed, setFailed] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const address = email.trim();
    if (!address) return;

    setState('working');
    setFailed(null);
    try {
      await onInvited(address, role);
      setSentTo(address);
      setEmail('');
      setState('sent');
    } catch (error) {
      setFailed(error instanceof Error ? error.message : t.teamPage.failed);
      setState('failed');
    }
  }

  return (
    <form
      onSubmit={submit}
      className="mb-5 rounded-2xl border border-ink/10 bg-white p-4"
      aria-labelledby="invite-heading"
    >
      <h2 id="invite-heading" className="mb-3 text-sm font-semibold">
        {t.teamPage.invite}
      </h2>

      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-[14rem] flex-1 text-sm">
          <span className="text-ink/60">{t.teamPage.inviteEmail}</span>
          <input
            type="email"
            required
            autoComplete="off"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-1 w-full rounded-lg border border-ink/15 px-3 py-2"
            data-testid="invite-email"
          />
        </label>

        <label className="text-sm">
          <span className="text-ink/60">{t.teamPage.inviteRole}</span>
          <select
            value={role}
            onChange={(event) => setRole(event.target.value as UserRole)}
            className="mt-1 block rounded-lg border border-ink/15 bg-white px-3 py-2"
            data-testid="invite-role"
          >
            {INVITABLE.map((option) => (
              <option key={option} value={option}>
                {t.roles[option] ?? option}
              </option>
            ))}
          </select>
        </label>

        <button
          type="submit"
          disabled={state === 'working'}
          className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          data-testid="invite-send"
        >
          {state === 'working' ? t.sending : t.teamPage.send}
        </button>
      </div>

      {state === 'sent' && (
        <p className="mt-3 text-sm text-ink/70" role="status">
          {t.teamPage.sent(sentTo)}
        </p>
      )}
      {state === 'failed' && (
        <p className="mt-3 text-sm text-red-700" role="alert">
          {failed ?? t.teamPage.failed}
        </p>
      )}
    </form>
  );
}
