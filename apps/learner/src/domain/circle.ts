import { sharedName, type LearnerDetails } from './learner.ts';
import { daysBetween, toLocalDate } from './streak.ts';

/**
 * Family circles: a streak a family keeps together (spec 2.4).
 *
 * The cooperative rule, and the reason this is not a leaderboard: **a day is
 * kept for everybody when anybody studies.** A grandmother who did her lesson
 * carries a grandchild who was ill, and nobody can be the one who broke it.
 * The opposite rule — everyone, every day — would make a shared streak a way
 * of blaming each other, and this app does not do guilt (spec 2.3, 2.6).
 *
 * Nothing here ranks anyone. The screen shows who is in the circle and who has
 * studied today, as a tick and never as a position, and the only number the
 * circle has of its own is what it did together.
 *
 * What a circle knows about a person is their first name and which days they
 * studied — for a child's account the first name only, the same rule a shared
 * card follows. Nothing else leaves the device, ever.
 */

export interface CircleDay {
  /** A local calendar date, YYYY-MM-DD, as that member's own device reckons it. */
  day: string;
  lessons: number;
}

export interface CircleMember {
  id: string;
  name: string;
  joinedAt: string;
  days: CircleDay[];
}

export interface CircleState {
  circleId: string;
  /** The join code, readable by anyone already inside, and by nobody else. */
  code: string;
  members: CircleMember[];
}

/** What this device holds so it can speak for itself. Kept nowhere else. */
export interface CircleMembership {
  circleId: string;
  memberId: string;
  /** The capability that proves this device is that member. */
  secret: string;
  /** The name this device joined under, so the screen can say "you". */
  name: string;
  joinedAt: string;
}

/** Six characters, from an alphabet with no letters that are misread aloud. */
export const CODE_LENGTH = 6;

/**
 * How a typed code is understood.
 *
 * Case, spaces and dashes are the typist's business, not theirs to get right.
 * The alphabet leaves out I, O, 0 and 1 altogether — so does the code the
 * database makes — which is why a code can be read down a phone line without
 * anybody having to say "that's an oh, not a zero".
 */
export function cleanCode(typed: string): string {
  return typed
    .toUpperCase()
    .replace(/[^A-HJ-NP-Z2-9]/g, '')
    .slice(0, CODE_LENGTH);
}

export function looksLikeCode(typed: string): boolean {
  return cleanCode(typed).length === CODE_LENGTH;
}

/**
 * Whether this device may join a circle at all, and why not when it may not.
 *
 * A name, because a circle of unnamed people is no use to anybody. And for a
 * child's account a parent's agreement, because joining sends the child's
 * first name off the device — the same agreement that governs sending them
 * anything by e-mail (spec 3.3). Withdrawing it leaves the circle.
 */
export type JoinBlocker = 'none' | 'no-name' | 'needs-consent';

export function joinBlocker(details: LearnerDetails): JoinBlocker {
  if (sharedName(details) === '') return 'no-name';
  if (details.age === 'child' && details.consentAt === null) return 'needs-consent';
  return 'none';
}

export function mayJoin(details: LearnerDetails): boolean {
  return joinBlocker(details) === 'none';
}

/** Every day anybody in the circle studied. */
export function daysTogether(state: CircleState): Set<string> {
  const days = new Set<string>();
  for (const member of state.members) {
    for (const day of member.days) days.add(day.day);
  }
  return days;
}

/**
 * The streak the circle is keeping, counting back from today.
 *
 * Today not being done yet is not a break: the count runs back from today when
 * somebody has studied, and from yesterday when nobody has — exactly as a
 * learner's own streak is shown, so the two numbers never contradict each
 * other on the same screen.
 */
export function togetherStreak(state: CircleState, now: Date): number {
  const days = daysTogether(state);
  if (days.size === 0) return 0;

  const today = toLocalDate(now);
  const yesterday = toLocalDate(new Date(now.getTime() - 24 * 60 * 60 * 1000));

  let cursor = days.has(today) ? today : days.has(yesterday) ? yesterday : null;
  if (cursor === null) return 0;

  let run = 0;
  while (days.has(cursor)) {
    run += 1;
    cursor = toLocalDate(new Date(Date.parse(`${cursor}T00:00:00`) - 24 * 60 * 60 * 1000));
  }
  return run;
}

/** How many lessons the circle has done together over the last seven days. */
export function lessonsTogether(state: CircleState, now: Date, within = 7): number {
  const today = toLocalDate(now);
  let total = 0;
  for (const member of state.members) {
    for (const day of member.days) {
      const ago = daysBetween(day.day, today);
      if (ago >= 0 && ago < within) total += day.lessons;
    }
  }
  return total;
}

/** Whether this person has studied today — a tick, never a position. */
export function studiedOn(member: CircleMember, now: Date): boolean {
  const today = toLocalDate(now);
  return member.days.some((day) => day.day === today);
}

/**
 * The circle's people, in the order they joined, with this device first.
 *
 * First because it is the one the learner is looking for, not because it is
 * ahead of anybody: there is no order here to be ahead in.
 */
export function membersWithYouFirst(
  state: CircleState,
  you: string | null,
): Array<{ member: CircleMember; you: boolean }> {
  const people = state.members.map((member) => ({ member, you: member.id === you }));
  return [...people].sort((a, b) => Number(b.you) - Number(a.you));
}
