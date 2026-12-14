import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { copy } from '../copy.ts';
import { Team } from './Team.tsx';
import type { TeamMember } from '../data/team.ts';

/**
 * The Team page.
 *
 * What is being fixed here is who may do what, and that taking access away is
 * never silent: it asks first, and it says what it will and will not do.
 */

const ME = '00000000-0000-0000-0000-00000000000a';
const MATE = '00000000-0000-0000-0000-00000000000b';
const GONE = '00000000-0000-0000-0000-00000000000c';

const TEAM: TeamMember[] = [
  {
    id: ME,
    email: 'admin@test.local',
    display_name: null,
    role: 'admin',
    created_at: '2026-01-01T00:00:00Z',
    access_revoked_at: null,
  },
  {
    id: MATE,
    email: 'alem@test.local',
    display_name: null,
    role: 'reviewer',
    created_at: '2026-02-01T00:00:00Z',
    access_revoked_at: null,
  },
  {
    id: GONE,
    email: 'left@test.local',
    display_name: null,
    role: 'learner',
    created_at: '2026-03-01T00:00:00Z',
    access_revoked_at: '2026-04-01T00:00:00Z',
  },
];

const loadTeam = vi.fn(async (): Promise<TeamMember[]> => TEAM);
const inviteMember = vi.fn(async (_email: string, _role: string): Promise<void> => undefined);
const removeMember = vi.fn(async (_id: string): Promise<void> => undefined);
const restoreMember = vi.fn(async (_id: string): Promise<void> => undefined);
const setMemberRole = vi.fn(async (_id: string, _role: string): Promise<void> => undefined);

vi.mock('../data/team.ts', () => ({
  loadTeam: () => loadTeam(),
  inviteMember: (email: string, role: string) => inviteMember(email, role),
  removeMember: (id: string) => removeMember(id),
  restoreMember: (id: string) => restoreMember(id),
  setMemberRole: (id: string, role: string) => setMemberRole(id, role),
}));

const t = copy('en');
let role = 'admin';

vi.mock('../session.tsx', () => ({
  useSession: () => ({
    t: copy('en'),
    session: { userId: ME, email: 'admin@test.local', role, displayName: null },
  }),
}));

describe('Team', () => {
  beforeEach(() => {
    role = 'admin';
    vi.clearAllMocks();
  });

  it('shows nothing to anybody but an admin', async () => {
    role = 'reviewer';
    render(<Team />);
    expect(await screen.findByText(t.readOnly)).toBeTruthy();
    expect(screen.queryByTestId('invite-send')).toBeNull();
  });

  it('lists the team by the address each account is known by', async () => {
    render(<Team />);
    expect(await screen.findByText('alem@test.local')).toBeTruthy();
    expect(screen.getByText('left@test.local')).toBeTruthy();
  });

  it('invites one address into one role', async () => {
    const user = userEvent.setup();
    render(<Team />);
    await screen.findByTestId('invite-send');

    await user.type(screen.getByTestId('invite-email'), 'new@test.local');
    await user.selectOptions(screen.getByTestId('invite-role'), 'reviewer');
    await user.click(screen.getByTestId('invite-send'));

    await waitFor(() => expect(inviteMember).toHaveBeenCalledWith('new@test.local', 'reviewer'));
    expect(screen.getByRole('status').textContent).toContain('new@test.local');
  });

  it('never offers to invite somebody as nobody', async () => {
    render(<Team />);
    const roles = await screen.findByTestId('invite-role');
    const offered = [...roles.querySelectorAll('option')].map((option) => option.value);
    expect(offered).toEqual(['editor', 'reviewer', 'admin']);
  });

  it('asks before it takes access away, and says what stays', async () => {
    const user = userEvent.setup();
    const asked = vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(<Team />);

    await user.click(await screen.findByTestId(`remove-${MATE}`));

    expect(asked).toHaveBeenCalledTimes(1);
    expect(asked.mock.calls[0]?.[0]).toContain('will not be able to sign in');
    expect(removeMember).not.toHaveBeenCalled();
    asked.mockRestore();
  });

  it('takes access away once that is confirmed', async () => {
    const user = userEvent.setup();
    const asked = vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(<Team />);

    await user.click(await screen.findByTestId(`remove-${MATE}`));

    await waitFor(() => expect(removeMember).toHaveBeenCalledWith(MATE));
    asked.mockRestore();
  });

  it('offers to give it back to somebody it was taken from', async () => {
    const user = userEvent.setup();
    render(<Team />);

    const give = await screen.findByTestId(`restore-${GONE}`);
    expect(screen.queryByTestId(`remove-${GONE}`)).toBeNull();

    await user.click(give);
    await waitFor(() => expect(restoreMember).toHaveBeenCalledWith(GONE));
  });

  it('never lets an admin lock themselves out', async () => {
    render(<Team />);
    await screen.findByText('admin@test.local');
    expect(screen.queryByTestId(`remove-${ME}`)).toBeNull();
    expect(screen.getByTestId(`role-${ME}`).hasAttribute('disabled')).toBe(true);
  });

  it('changes a role in place', async () => {
    const user = userEvent.setup();
    render(<Team />);

    await user.selectOptions(await screen.findByTestId(`role-${MATE}`), 'editor');

    await waitFor(() => expect(setMemberRole).toHaveBeenCalledWith(MATE, 'editor'));
  });

  it('repeats the reason a refusal came back with', async () => {
    const user = userEvent.setup();
    inviteMember.mockRejectedValueOnce(new Error('That address already has an account.'));
    render(<Team />);

    await user.type(await screen.findByTestId('invite-email'), 'taken@test.local');
    await user.click(screen.getByTestId('invite-send'));

    expect((await screen.findByRole('alert')).textContent).toContain('already has an account');
  });
});
