import type { UserRole } from '@lisanul/shared';
import { supabase } from '../supabase.ts';

/**
 * The portal's team, as the portal sees it.
 *
 * Reading the list and changing a role are plain table operations: an admin's
 * own session may do both, and Row Level Security plus the
 * `guard_profile_role_change` trigger refuse them for anybody else. The three
 * that need the project's secret key — inviting, removing, restoring — go to
 * the `manage-team` edge function instead, which checks the caller is an admin
 * before it touches anything. The key never comes near the browser.
 */

export interface TeamMember {
  id: string;
  email: string | null;
  display_name: string | null;
  role: UserRole;
  created_at: string;
  /** When an admin took their access away, or null while they have it. */
  access_revoked_at: string | null;
}

export async function loadTeam(): Promise<TeamMember[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, display_name, role, created_at, access_revoked_at')
    .order('created_at', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as TeamMember[];
}

export async function setMemberRole(id: string, role: UserRole): Promise<void> {
  const { error } = await supabase.from('profiles').update({ role }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function inviteMember(email: string, role: UserRole): Promise<void> {
  await ask({ action: 'invite', email, role });
}

export async function removeMember(id: string): Promise<void> {
  await ask({ action: 'remove', id });
}

export async function restoreMember(id: string): Promise<void> {
  await ask({ action: 'restore', id });
}

/**
 * Asks the edge function to do one thing, and says plainly what went wrong.
 *
 * `invoke` reports a failed call as an opaque error with the response tucked
 * inside it, so the function's own sentence — "that address already has an
 * account", "only an admin may change the team" — is dug out and thrown. An
 * admin reading a refusal should read the reason, not a status code.
 */
async function ask(body: Record<string, string>): Promise<void> {
  const { error } = await supabase.functions.invoke('manage-team', { body });
  if (!error) return;

  const context: unknown = (error as { context?: unknown }).context;
  if (context instanceof Response) {
    try {
      const said = (await context.json()) as { error?: string };
      if (said.error) throw new Error(said.error);
    } catch (reading) {
      if (reading instanceof Error && reading.message) throw reading;
    }
  }

  throw new Error(error.message);
}
