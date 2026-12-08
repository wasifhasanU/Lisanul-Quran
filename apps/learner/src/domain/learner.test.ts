import { describe, expect, it } from 'vitest';
import {
  cleanName,
  emailBlocker,
  giveConsent,
  looksLikeEmail,
  mayEmail,
  NAME_LIMIT,
  NO_DETAILS,
  sharedName,
  withdrawConsent,
  type LearnerDetails,
} from './learner.ts';

const details = (patch: Partial<LearnerDetails> = {}): LearnerDetails => ({
  ...NO_DETAILS,
  ...patch,
});

describe('the name', () => {
  it('starts empty, because the app has never asked for one', () => {
    expect(NO_DETAILS.name).toBe('');
    expect(NO_DETAILS.email).toBe('');
    expect(NO_DETAILS.consentAt).toBeNull();
  });

  it('tidies the spaces around a name and leaves the spelling alone', () => {
    expect(cleanName('  Abdur   Rahman  ')).toBe('Abdur Rahman');
    expect(cleanName('মুহাম্মাদ')).toBe('মুহাম্মাদ');
  });

  it('does not run on forever', () => {
    expect(cleanName('a'.repeat(200)).length).toBe(NAME_LIMIT);
  });
});

describe('what may leave the device with a card', () => {
  it('writes an adult’s name as they wrote it', () => {
    expect(sharedName(details({ name: 'Abdur Rahman', age: 'adult' }))).toBe('Abdur Rahman');
  });

  it('writes a child’s first name and nothing more', () => {
    expect(sharedName(details({ name: 'Abdur Rahman', age: 'child' }))).toBe('Abdur');
  });

  it('writes nothing at all where no name was given', () => {
    expect(sharedName(details({ age: 'adult' }))).toBe('');
  });

  it('writes the name as typed while nobody has said who is learning', () => {
    // A name is only here because the learner typed it to be written, and
    // what it is written on — a certificate — is theirs. The caution that
    // 'unsaid' calls for is about sending, not about printing: see
    // `mayEmail`, which sends nothing until somebody has said.
    expect(sharedName(details({ name: 'Abdur Rahman' }))).toBe('Abdur Rahman');
  });
});

describe('an address', () => {
  it('accepts anything shaped like one', () => {
    expect(looksLikeEmail('a@b.co')).toBe(true);
    expect(looksLikeEmail(' parent@example.com ')).toBe(true);
  });

  it('turns away what plainly is not one', () => {
    expect(looksLikeEmail('')).toBe(false);
    expect(looksLikeEmail('nobody')).toBe(false);
    expect(looksLikeEmail('a@b')).toBe(false);
  });
});

describe('whether anything may be emailed', () => {
  it('needs an address, always', () => {
    expect(mayEmail(details({ age: 'adult' }))).toBe(false);
    expect(mayEmail(details({ age: 'adult', email: 'me@example.com' }))).toBe(true);
  });

  it('sends nothing while nobody has said who is learning', () => {
    // The consent rule cannot be applied to an account that has not said
    // whether it is a child's, so nothing goes until it has.
    expect(mayEmail(details({ email: 'me@example.com' }))).toBe(false);
  });

  it('agrees with what it says is missing, so a screen never shows both', () => {
    const cases = [
      details(),
      details({ email: 'me@example.com' }),
      details({ age: 'adult' }),
      details({ age: 'adult', email: 'me@example.com' }),
      details({ age: 'child', email: 'parent@example.com' }),
      giveConsent(details({ age: 'child', email: 'parent@example.com' }), new Date()),
    ];
    for (const one of cases) {
      expect(mayEmail(one)).toBe(emailBlocker(one) === 'none');
    }
  });

  it('needs a parent’s agreement for a child, however good the address is', () => {
    const child = details({ age: 'child', email: 'parent@example.com' });
    expect(mayEmail(child)).toBe(false);
    expect(mayEmail(giveConsent(child, new Date()))).toBe(true);
  });

  it('says what is still missing, so the screen can ask for it', () => {
    expect(emailBlocker(details())).toBe('who');
    expect(emailBlocker(details({ age: 'child' }))).toBe('address');
    expect(emailBlocker(details({ age: 'child', email: 'parent@example.com' }))).toBe('consent');
    expect(
      emailBlocker(giveConsent(details({ age: 'child', email: 'parent@example.com' }), new Date())),
    ).toBe('none');
  });
});

describe('consent', () => {
  it('is kept as the time it was given, not merely as a tick', () => {
    const given = giveConsent(details({ age: 'child' }), new Date('2026-12-09T10:00:00Z'));
    expect(given.consentAt).toBe('2026-12-09T10:00:00.000Z');
  });

  it('takes the address with it when it is withdrawn', () => {
    const given = giveConsent(details({ age: 'child', email: 'parent@example.com' }), new Date());
    const gone = withdrawConsent(given);
    expect(gone.consentAt).toBeNull();
    expect(gone.email).toBe('');
    expect(mayEmail(gone)).toBe(false);
  });
});
