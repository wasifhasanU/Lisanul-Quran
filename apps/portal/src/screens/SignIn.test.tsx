import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { copy } from '../copy.ts';
import { SignIn } from './SignIn.tsx';

/**
 * Signing in, and the way back when the password is gone.
 *
 * The one thing worth fixing in a test: the answer after asking for a link is
 * the same sentence whatever the address was, so the page cannot be used to
 * find out who has an account here.
 */

const signInWithPassword = vi.fn(async (_credentials: { email: string; password: string }) => ({
  error: null,
}));
const resetPasswordForEmail = vi.fn(async (_email: string, _options?: unknown) => ({
  error: null,
}));

vi.mock('../supabase.ts', () => ({
  supabase: {
    auth: {
      signInWithPassword: (credentials: { email: string; password: string }) =>
        signInWithPassword(credentials),
      resetPasswordForEmail: (email: string, options?: unknown) =>
        resetPasswordForEmail(email, options),
    },
  },
}));

const refresh = vi.fn(async () => undefined);

vi.mock('../session.tsx', () => ({
  useSession: () => ({
    t: copy('en'),
    language: 'en' as const,
    setLanguage: () => {},
    refresh: () => refresh(),
  }),
}));

const t = copy('en');

describe('SignIn', () => {
  beforeEach(() => vi.clearAllMocks());

  it('hands the password straight to Supabase and nowhere else', async () => {
    const user = userEvent.setup();
    render(<SignIn />);

    await user.type(screen.getByLabelText(t.email), 'alem@test.local');
    await user.type(screen.getByLabelText(t.password), 'not-a-real-password');
    await user.click(screen.getByRole('button', { name: t.signIn }));

    expect(signInWithPassword).toHaveBeenCalledWith({
      email: 'alem@test.local',
      password: 'not-a-real-password',
    });
  });

  it('offers a way back in that does not need an admin', async () => {
    const user = userEvent.setup();
    render(<SignIn />);

    await user.click(screen.getByTestId('forgot'));
    await user.type(screen.getByTestId('reset-email'), 'alem@test.local');
    await user.click(screen.getByTestId('reset-send'));

    expect(resetPasswordForEmail).toHaveBeenCalledWith('alem@test.local', expect.anything());
    expect(screen.getByTestId('reset-sent').textContent).toBe(t.resetSent);
  });

  it('says the same thing about an address it has never seen', async () => {
    const user = userEvent.setup();
    resetPasswordForEmail.mockResolvedValueOnce({ error: null });
    render(<SignIn />);

    await user.click(screen.getByTestId('forgot'));
    await user.type(screen.getByTestId('reset-email'), 'nobody@test.local');
    await user.click(screen.getByTestId('reset-send'));

    const said = screen.getByTestId('reset-sent').textContent ?? '';
    expect(said).toBe(t.resetSent);
    expect(said).not.toContain('nobody@test.local');
  });
});
