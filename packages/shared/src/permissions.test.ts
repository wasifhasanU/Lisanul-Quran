import { describe, expect, it } from 'vitest';
import { USER_ROLES, WORD_STATUSES } from './constants.js';
import {
  canCreateWord,
  canEditWord,
  canLeaveWordStatus,
  canPublishWord,
  canReadWordStatus,
  canTransitionWord,
  readableWordStatuses,
} from './permissions.js';
import type { UserRole, WordStatus } from './types.js';

const NON_PUBLISHED: WordStatus[] = ['draft', 'in_review', 'approved'];
const VIEWERS: Array<UserRole | null> = [null, 'learner'];

describe('learner-visible content', () => {
  it('lets logged-out users and learners read only published words', () => {
    for (const viewer of VIEWERS) {
      expect(readableWordStatuses(viewer)).toEqual(['published']);
    }
  });

  it.each(VIEWERS)('never exposes a non-published word to %s', (viewer) => {
    for (const status of NON_PUBLISHED) {
      expect(canReadWordStatus(viewer, status)).toBe(false);
    }
    expect(canReadWordStatus(viewer, 'published')).toBe(true);
  });

  it('lets portal roles read every status', () => {
    for (const role of ['editor', 'reviewer', 'admin'] as const) {
      for (const status of WORD_STATUSES) {
        expect(canReadWordStatus(role, status)).toBe(true);
      }
    }
  });
});

describe('authoring', () => {
  it('allows only editors and above to create words', () => {
    expect(canCreateWord(null)).toBe(false);
    expect(canCreateWord('learner')).toBe(false);
    expect(canCreateWord('editor')).toBe(true);
    expect(canCreateWord('reviewer')).toBe(true);
    expect(canCreateWord('admin')).toBe(true);
  });

  it('limits editors to drafts', () => {
    expect(canEditWord('editor', 'draft')).toBe(true);
    expect(canEditWord('editor', 'in_review')).toBe(false);
    expect(canEditWord('editor', 'approved')).toBe(false);
    expect(canEditWord('editor', 'published')).toBe(false);
  });

  it('lets an editor hand a draft on to review without editing reviewed work', () => {
    expect(canLeaveWordStatus('editor', 'in_review')).toBe(true);
    expect(canLeaveWordStatus('editor', 'approved')).toBe(false);
    expect(canLeaveWordStatus('editor', 'published')).toBe(false);
  });

  it('never lets anyone but an admin leave a word published', () => {
    expect(canLeaveWordStatus('reviewer', 'published')).toBe(false);
    expect(canLeaveWordStatus('learner', 'published')).toBe(false);
    expect(canLeaveWordStatus(null, 'published')).toBe(false);
    expect(canLeaveWordStatus('admin', 'published')).toBe(true);
  });

  it('stops learners and logged-out users from editing anything', () => {
    for (const viewer of VIEWERS) {
      for (const status of WORD_STATUSES) {
        expect(canEditWord(viewer, status)).toBe(false);
      }
    }
  });
});

describe('status transitions', () => {
  it('lets editors send drafts to review but nothing else', () => {
    expect(canTransitionWord('editor', 'draft', 'in_review')).toBe(true);
    expect(canTransitionWord('editor', 'in_review', 'approved')).toBe(false);
    expect(canTransitionWord('editor', 'in_review', 'draft')).toBe(false);
    expect(canTransitionWord('editor', 'approved', 'published')).toBe(false);
  });

  it('lets reviewers approve or send back to draft, but not publish', () => {
    expect(canTransitionWord('reviewer', 'in_review', 'approved')).toBe(true);
    expect(canTransitionWord('reviewer', 'in_review', 'draft')).toBe(true);
    expect(canTransitionWord('reviewer', 'approved', 'published')).toBe(false);
  });

  it('lets only admins publish', () => {
    expect(canTransitionWord('admin', 'approved', 'published')).toBe(true);
    for (const role of USER_ROLES) {
      expect(canPublishWord(role)).toBe(role === 'admin');
    }
    expect(canPublishWord(null)).toBe(false);
  });

  it('never lets a draft jump straight to published', () => {
    for (const role of USER_ROLES) {
      expect(canTransitionWord(role, 'draft', 'published')).toBe(false);
      expect(canTransitionWord(role, 'in_review', 'published')).toBe(false);
    }
  });
});
