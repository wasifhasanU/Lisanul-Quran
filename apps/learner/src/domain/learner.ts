/**
 * The only personal details this app holds, and the rules around them.
 *
 * Until now it held none at all: no name, no age, no account, nothing to leak
 * (see the note at the top of `src/share/share.ts`). A certificate has to
 * carry a name and has to be able to reach an inbox, so this phase adds two
 * things and nothing else — a name the learner types, and an email address to
 * send big gifts to.
 *
 * Three rules hold them in place:
 *
 *  1. **They never leave the device by themselves.** They live in IndexedDB
 *     with everything else and are never written to Supabase. A certificate
 *     is drawn on the device, so the name never needs to travel at all; the
 *     one time an address is sent anywhere is when the learner asks for a
 *     gift to be emailed, and then only that gift and that address.
 *  2. **A child's email is a parent's email, taken with consent** (spec 3.3).
 *     Nothing is sent for a child until a parent has given it and said so.
 *  3. **A child's name is a first name** — never a full name, never an age,
 *     wherever a card can leave the device.
 *
 * None of this is an account. There is still nothing to sign in to, nothing
 * is synced, and clearing the app's data takes all of it away.
 */

/** Who is learning, as far as the app needs to know. */
export type LearnerAge = 'unsaid' | 'child' | 'adult';

export interface LearnerDetails {
  /** What the learner would like written on a certificate. Empty by default. */
  name: string;
  /** Whether this is a child's account, which changes what may be shared. */
  age: LearnerAge;
  /** A parent's address, for a child. The learner's own, for an adult. */
  email: string;
  /** When a parent agreed to the app emailing them. Null until they do. */
  consentAt: string | null;
}

export const NO_DETAILS: LearnerDetails = {
  name: '',
  age: 'unsaid',
  email: '',
  consentAt: null,
};

/** The longest a name may be. Long enough for a full name, and no essay. */
export const NAME_LIMIT = 60;

/**
 * A name, tidied but not altered: the spaces around it go, and the inside is
 * left exactly as it was typed. Somebody's name is theirs to spell.
 */
export function cleanName(name: string): string {
  return name.replace(/\s+/g, ' ').trim().slice(0, NAME_LIMIT);
}

/**
 * The name to write on something that can leave the device.
 *
 * For a child that is the first name alone — never the full name, and never
 * an age (spec 3.3). For an adult it is the name as they wrote it. Where no
 * name has been given, nothing is written rather than a placeholder.
 */
export function sharedName(details: LearnerDetails): string {
  const name = cleanName(details.name);
  if (!name) return '';
  if (details.age !== 'child') return name;
  return name.split(' ')[0] ?? '';
}

/**
 * Whether an address looks like one.
 *
 * Deliberately loose: the only honest test of an address is sending to it,
 * and a learner should not be argued with about a perfectly good address this
 * app has not heard of.
 */
export function looksLikeEmail(email: string): boolean {
  const trimmed = email.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

/**
 * Whether a gift may be emailed at all.
 *
 * For a child this is the whole safety rule in one place: there must be an
 * address, and a parent must have agreed to it. For an adult, an address is
 * enough. Either way the learner has to ask each time — nothing is ever sent
 * because something was finished.
 *
 * While nobody has said who is learning, nothing is sent at all: the consent
 * rule cannot be applied to an account that has not said whether it is a
 * child's, and guessing it is an adult's is exactly the wrong way to guess.
 */
export function mayEmail(details: LearnerDetails): boolean {
  return emailBlocker(details) === 'none';
}

/** What is still needed before a gift can be emailed, for the screen to say. */
export type EmailBlocker = 'none' | 'who' | 'address' | 'consent';

export function emailBlocker(details: LearnerDetails): EmailBlocker {
  if (details.age === 'unsaid') return 'who';
  if (!looksLikeEmail(details.email)) return 'address';
  if (details.age === 'child' && details.consentAt === null) return 'consent';
  return 'none';
}

/**
 * Consent, given now.
 *
 * Recorded as a time rather than a tick, because what matters later is when a
 * parent agreed, not merely that a box was once ticked. Withdrawing it clears
 * the time, and clears the address with it.
 */
export function giveConsent(details: LearnerDetails, now: Date): LearnerDetails {
  return { ...details, consentAt: now.toISOString() };
}

export function withdrawConsent(details: LearnerDetails): LearnerDetails {
  return { ...details, consentAt: null, email: '' };
}
