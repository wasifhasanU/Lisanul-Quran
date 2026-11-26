import { CONTENT_ROLES, LEARNER_VISIBLE_STATUS } from './constants.js';
import type { UserRole, WordStatus } from './types.js';

/**
 * Mirror of the database's RLS rules, for UI decisions only.
 *
 * The database is the single source of truth: these helpers decide whether to
 * show a button, never whether a row may be read or written. Row Level Security
 * enforces the same rules server-side and cannot be bypassed from a client.
 */

/** Which word statuses a given viewer may read. `null` means logged out. */
export function readableWordStatuses(role: UserRole | null): WordStatus[] {
  if (role === null || role === 'learner') return [LEARNER_VISIBLE_STATUS];
  return ['draft', 'in_review', 'approved', 'published'];
}

/** True if the viewer may read a word in this status. */
export function canReadWordStatus(role: UserRole | null, status: WordStatus): boolean {
  return readableWordStatuses(role).includes(status);
}

export function isContentRole(role: UserRole | null): boolean {
  return role !== null && (CONTENT_ROLES as readonly string[]).includes(role);
}

/** Editors and up may create words; new words start as drafts. */
export function canCreateWord(role: UserRole | null): boolean {
  return isContentRole(role);
}

/**
 * Who may edit a word's content fields while it sits in a given status.
 * Mirrors public.can_write_word() in the database.
 */
export function canEditWord(role: UserRole | null, status: WordStatus): boolean {
  switch (role) {
    case 'admin':
      return true;
    case 'reviewer':
      return status !== 'published';
    case 'editor':
      return status === 'draft';
    default:
      return false;
  }
}

/**
 * Which status a role may leave behind on a word it is updating. An editor may
 * hand a draft on to review even though they cannot edit a word already in
 * review. Mirrors public.can_leave_word_status() in the database.
 */
export function canLeaveWordStatus(role: UserRole | null, status: WordStatus): boolean {
  switch (role) {
    case 'admin':
      return true;
    case 'reviewer':
      return status !== 'published';
    case 'editor':
      return status === 'draft' || status === 'in_review';
    default:
      return false;
  }
}

/** Allowed status transitions, by role. Anything not listed here is denied. */
const TRANSITIONS: Record<Exclude<UserRole, 'learner'>, Array<[WordStatus, WordStatus]>> = {
  editor: [['draft', 'in_review']],
  reviewer: [
    ['draft', 'in_review'],
    ['in_review', 'approved'],
    ['in_review', 'draft'],
    ['approved', 'draft'],
    ['approved', 'in_review'],
  ],
  admin: [
    ['draft', 'in_review'],
    ['in_review', 'approved'],
    ['in_review', 'draft'],
    ['approved', 'published'],
    ['approved', 'draft'],
    ['approved', 'in_review'],
    ['published', 'approved'],
    ['published', 'draft'],
  ],
};

export function canTransitionWord(
  role: UserRole | null,
  from: WordStatus,
  to: WordStatus,
): boolean {
  if (role === null || role === 'learner') return false;
  return TRANSITIONS[role].some(([f, t]) => f === from && t === to);
}

/** Only admins may publish. */
export function canPublishWord(role: UserRole | null): boolean {
  return role === 'admin';
}
