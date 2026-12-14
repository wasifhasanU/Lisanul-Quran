import { describe, expect, it } from 'vitest';
import { USER_ROLES, WORD_STATUSES } from './constants.js';
import {
  canCreateContent,
  canCreateWord,
  canEditContent,
  canEditWord,
  canLeaveContentStatus,
  canLeaveWordStatus,
  canPublishContent,
  canPublishWord,
  canReadWordStatus,
  canTransitionContent,
  canTransitionWord,
  canUsePortal,
  readableContentStatuses,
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

describe('the content library', () => {
  it('shows a learner, and a visitor, published content only', () => {
    expect(readableContentStatuses(null)).toEqual(['published']);
    expect(readableContentStatuses('learner')).toEqual(['published']);
    expect(readableContentStatuses('reviewer')).toContain('draft');
  });

  it('lets an editor write a draft and hand it on, and no further', () => {
    expect(canCreateContent('editor')).toBe(true);
    expect(canEditContent('editor', 'draft')).toBe(true);
    expect(canEditContent('editor', 'ready_for_review')).toBe(false);
    expect(canTransitionContent('editor', 'draft', 'ready_for_review')).toBe(true);
    expect(canTransitionContent('editor', 'ready_for_review', 'published')).toBe(false);
  });

  it('gives the publishing to the alem, not to the editor', () => {
    expect(canPublishContent('reviewer')).toBe(true);
    expect(canPublishContent('admin')).toBe(true);
    expect(canPublishContent('editor')).toBe(false);
    expect(canTransitionContent('reviewer', 'ready_for_review', 'published')).toBe(true);
  });

  it('never lets a draft jump straight to published', () => {
    for (const role of ['editor', 'reviewer', 'admin'] as const) {
      expect(canTransitionContent(role, 'draft', 'published')).toBe(false);
    }
  });

  it('shuts a learner out of all of it', () => {
    expect(canCreateContent('learner')).toBe(false);
    expect(canEditContent('learner', 'draft')).toBe(false);
    expect(canLeaveContentStatus(null, 'draft')).toBe(false);
    expect(canTransitionContent('learner', 'draft', 'ready_for_review')).toBe(false);
  });
});

describe('who may open the portal at all', () => {
  it('lets the three working roles in', () => {
    expect(canUsePortal('editor')).toBe(true);
    expect(canUsePortal('reviewer')).toBe(true);
    expect(canUsePortal('admin')).toBe(true);
  });

  it('keeps out an account with no role, which is how access is taken away', () => {
    expect(canUsePortal('learner')).toBe(false);
    expect(canUsePortal(null)).toBe(false);
  });
});
