import { supabase } from '../supabase.ts';
import type { CircleMembership, CircleState } from '../domain/circle.ts';
import { NETWORK_TIMEOUT_MS } from './words.ts';

/**
 * Talking to a family circle (spec 2.4).
 *
 * The only part of the learner app that writes anything to the database, and
 * the only one that sends anything about the person using it — a first name,
 * and the dates they studied. There is still no sign-in: joining hands this
 * device a member id and a secret, and every call below carries that pair.
 * The short code only ever opens a join; it can read nothing.
 *
 * Everything goes through functions in the database rather than through the
 * tables, because the tables are closed to this app entirely — see the
 * `20261209140000_family_circles` migration, which explains why a policy
 * would have been the weaker choice.
 *
 * Offline is not an error here, it is Tuesday. Every call answers
 * `'unavailable'` rather than throwing, and the screen above shows what the
 * circle last said (CLAUDE.md rule 5).
 */

export type CircleFailure = 'unavailable' | 'no-circle';

function withTimeout<T>(work: PromiseLike<T>, ms = NETWORK_TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    Promise.resolve(work).then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error(String(error)));
      },
    );
  });
}

interface MadeCircle {
  circle_id: string;
  code?: string;
  member_id: string;
  member_secret: string;
}

/** Starts one, and hands back everything this device needs to speak for itself. */
export async function createCircle(
  name: string,
  now = new Date(),
): Promise<CircleMembership | CircleFailure> {
  try {
    const { data, error } = await withTimeout(supabase.rpc('create_circle', { member_name: name }));
    if (error) throw new Error(error.message);
    const made = first(data);
    if (!made) return 'unavailable';
    return {
      circleId: made.circle_id,
      memberId: made.member_id,
      secret: made.member_secret,
      name,
      joinedAt: now.toISOString(),
    };
  } catch {
    return 'unavailable';
  }
}

/**
 * Joins one with a code.
 *
 * A code that belongs to nobody and a circle that is already full answer the
 * same way, by design: a wrong code cannot be told apart from a full one, so
 * codes cannot be probed for.
 */
export async function joinCircle(
  code: string,
  name: string,
  now = new Date(),
): Promise<CircleMembership | CircleFailure> {
  try {
    const { data, error } = await withTimeout(
      supabase.rpc('join_circle', { join_code: code, member_name: name }),
    );
    if (error) {
      // The database says 22023 for a code that opens nothing. Anything else
      // is the network or the server, and is not the learner's mistake.
      return error.code === '22023' ? 'no-circle' : 'unavailable';
    }
    const joined = first(data);
    if (!joined) return 'no-circle';
    return {
      circleId: joined.circle_id,
      memberId: joined.member_id,
      secret: joined.member_secret,
      name,
      joinedAt: now.toISOString(),
    };
  } catch {
    return 'unavailable';
  }
}

/** What the circle looks like now: its people, and the days they studied. */
export async function fetchCircleState(
  membership: CircleMembership,
): Promise<CircleState | CircleFailure> {
  try {
    const { data, error } = await withTimeout(
      supabase.rpc('circle_state', {
        for_member: membership.memberId,
        member_secret: membership.secret,
      }),
    );
    if (error) {
      // 28000 is the database saying this device is no longer a member —
      // somebody left, or the circle is gone. That is not a network problem.
      return error.code === '28000' ? 'no-circle' : 'unavailable';
    }
    return data as CircleState;
  } catch {
    return 'unavailable';
  }
}

/** Tells the circle that this member studied on that day. */
export async function pushCircleDay(
  membership: CircleMembership,
  day: string,
  lessons: number,
): Promise<boolean> {
  try {
    const { error } = await withTimeout(
      supabase.rpc('circle_studied', {
        for_member: membership.memberId,
        member_secret: membership.secret,
        on_day: day,
        lesson_count: lessons,
      }),
    );
    return !error;
  } catch {
    return false;
  }
}

/**
 * Leaves, taking every day this member recorded with them.
 *
 * Answers true only when the circle has actually heard. A device that cannot
 * reach it says so rather than pretending: a parent withdrawing agreement
 * deserves to know whether the child's name has really gone.
 */
export async function leaveCircle(membership: CircleMembership): Promise<boolean> {
  try {
    const { error } = await withTimeout(
      supabase.rpc('leave_circle', {
        for_member: membership.memberId,
        member_secret: membership.secret,
      }),
    );
    return !error;
  } catch {
    return false;
  }
}

function first(data: unknown): MadeCircle | null {
  if (Array.isArray(data)) return (data[0] as MadeCircle | undefined) ?? null;
  return (data as MadeCircle | null) ?? null;
}
