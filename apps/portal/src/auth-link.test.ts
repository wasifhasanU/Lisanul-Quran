import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * Reading why the page was opened.
 *
 * The link's token is gone from the address bar moments after it arrives, so
 * this is read once at import. Each case therefore sets the address first and
 * imports afterwards, as the browser does.
 */

async function arriveAt(address: string) {
  window.history.replaceState(null, '', address);
  vi.resetModules();
  return (await import('./auth-link.ts')).arrival;
}

describe('arrival', () => {
  afterEach(() => window.history.replaceState(null, '', '/'));

  it('knows an invitation', async () => {
    const arrival = await arriveAt('/#access_token=not-a-real-token&type=invite');
    expect(arrival).toEqual({ from: 'invite', expired: false });
  });

  it('knows a forgotten-password link', async () => {
    const arrival = await arriveAt('/#access_token=not-a-real-token&type=recovery');
    expect(arrival).toEqual({ from: 'recovery', expired: false });
  });

  it('knows a link that has expired', async () => {
    const arrival = await arriveAt('/#error=access_denied&error_code=otp_expired');
    expect(arrival.expired).toBe(true);
    expect(arrival.from).not.toBeNull();
  });

  it('reads it out of the query as well as the hash', async () => {
    const arrival = await arriveAt('/?type=recovery');
    expect(arrival.from).toBe('recovery');
  });

  it('leaves an ordinary visit alone', async () => {
    const arrival = await arriveAt('/');
    expect(arrival).toEqual({ from: null, expired: false });
  });
});
