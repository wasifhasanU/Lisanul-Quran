import { CONTENT_ROLES, LEARNER_VISIBLE_STATUS } from './constants.js';
import type { ContentStatus, UserRole, WordStatus } from './types.js';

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

/**
 * Who may open the expert portal at all.
 *
 * A learner holds no portal role: an account with that role can sign in and
 * see nothing, which is how access is taken away without deleting anybody or
 * un-crediting the work they did. The same roles the database calls staff.
 */
export function canUsePortal(role: UserRole | null): boolean {
  return isContentRole(role);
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

// ---------------------------------------------------------------------------
// The content library: stories, feelings cards and heroes
//
// One stage shorter than a word's flow, and one difference that matters: the
// reviewer — the alem — is the one who publishes, because this content is
// checked rather than typed by the portal's editors. Mirrors
// public.can_write_content() and friends in the database.
// ---------------------------------------------------------------------------

/** Which content statuses a given viewer may read. `null` means logged out. */
export function readableContentStatuses(role: UserRole | null): ContentStatus[] {
  if (role === null || role === 'learner') return [LEARNER_VISIBLE_STATUS];
  return ['draft', 'ready_for_review', 'published'];
}

/** Editors and up may write content; it always starts as a draft. */
export function canCreateContent(role: UserRole | null): boolean {
  return isContentRole(role);
}

/** Who may edit a row while it sits in a given status. */
export function canEditContent(role: UserRole | null, status: ContentStatus): boolean {
  switch (role) {
    case 'admin':
    case 'reviewer':
      return true;
    case 'editor':
      return status === 'draft';
    default:
      return false;
  }
}

/** Which status a role may leave behind on a row it is updating. */
export function canLeaveContentStatus(role: UserRole | null, status: ContentStatus): boolean {
  switch (role) {
    case 'admin':
    case 'reviewer':
      return true;
    case 'editor':
      return status === 'draft' || status === 'ready_for_review';
    default:
      return false;
  }
}

const CONTENT_TRANSITIONS: Record<
  Exclude<UserRole, 'learner'>,
  Array<[ContentStatus, ContentStatus]>
> = {
  editor: [['draft', 'ready_for_review']],
  reviewer: [
    ['draft', 'ready_for_review'],
    ['ready_for_review', 'published'],
    ['ready_for_review', 'draft'],
    ['published', 'draft'],
    ['published', 'ready_for_review'],
  ],
  admin: [
    ['draft', 'ready_for_review'],
    ['ready_for_review', 'published'],
    ['ready_for_review', 'draft'],
    ['published', 'draft'],
    ['published', 'ready_for_review'],
  ],
};

export function canTransitionContent(
  role: UserRole | null,
  from: ContentStatus,
  to: ContentStatus,
): boolean {
  if (role === null || role === 'learner') return false;
  return CONTENT_TRANSITIONS[role].some(([f, t]) => f === from && t === to);
}

/** A reviewer or an admin publishes; an editor never does. */
export function canPublishContent(role: UserRole | null): boolean {
  return role === 'reviewer' || role === 'admin';
}
