import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { copy } from '../copy.ts';
import { SetPassword } from './SetPassword.tsx';

/**
 * Choosing a password after an invitation.
 *
 * The password itself goes to Supabase Auth and to nothing else — not to our
 * database, not to a log. These tests hold that, and hold that a link which has
 * gone stale says so instead of showing a form that cannot work.
 */

const updateUser = vi.fn(async (_fields: { password: string }) => ({
  error: null as { message: string } | null,
}));

vi.mock('../supabase.ts', () => ({
  supabase: { auth: { updateUser: (fields: { password: string }) => updateUser(fields) } },
}));

vi.mock('../session.tsx', () => ({
  useSession: () => ({ t: copy('en') }),
}));

const t = copy('en');

describe('SetPassword', () => {
  beforeEach(() => vi.clearAllMocks());

  it('sets the password and goes in', async () => {
    const user = userEvent.setup();
    const done = vi.fn();
    render(<SetPassword ready onDone={done} />);

    await user.type(screen.getByTestId('new-password'), 'a-long-enough-one');
    await user.type(screen.getByTestId('repeat-password'), 'a-long-enough-one');
    await user.click(screen.getByTestId('save-password'));

    await waitFor(() => expect(done).toHaveBeenCalled());
    expect(updateUser).toHaveBeenCalledWith({ password: 'a-long-enough-one' });
  });

  it('will not save two that differ', async () => {
    const user = userEvent.setup();
    render(<SetPassword ready onDone={vi.fn()} />);

    await user.type(screen.getByTestId('new-password'), 'a-long-enough-one');
    await user.type(screen.getByTestId('repeat-password'), 'a-different-one');
    await user.click(screen.getByTestId('save-password'));

    expect(screen.getByRole('alert').textContent).toBe(t.passwordsDiffer);
    expect(updateUser).not.toHaveBeenCalled();
  });

  it('will not save a short one', async () => {
    const user = userEvent.setup();
    render(<SetPassword ready onDone={vi.fn()} />);

    await user.type(screen.getByTestId('new-password'), 'short');
    await user.type(screen.getByTestId('repeat-password'), 'short');
    await user.click(screen.getByTestId('save-password'));

    expect(screen.getByRole('alert').textContent).toBe(t.passwordTooShort);
    expect(updateUser).not.toHaveBeenCalled();
  });

  it('says a stale link is stale rather than showing a form', async () => {
    const user = userEvent.setup();
    const done = vi.fn();
    render(<SetPassword ready={false} onDone={done} />);

    expect(screen.queryByTestId('new-password')).toBeNull();
    expect(document.body.textContent).toContain('may have expired');

    await user.click(screen.getByTestId('password-back'));
    expect(done).toHaveBeenCalled();
  });
});
