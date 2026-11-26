import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { UserRole, WordStatus } from '@lisanul/shared';
import { WORD_STATUSES } from '@lisanul/shared';
import type { DbTestConfig } from './env.js';

/**
 * Test fixtures.
 *
 * The Arabic string below is the word "tajriba" (an experiment), used purely as
 * a test marker. No Quranic text, meaning or translation appears anywhere in
 * these tests — that content only ever comes from experts or listed sources
 * (CLAUDE.md rule 1).
 */
export const FIXTURE_ARABIC = 'تَجْرِبَة';
const PASSWORD = 'test-password-not-a-real-secret';

export interface TestUser {
  id: string;
  email: string;
  role: UserRole;
  client: SupabaseClient;
}

export interface Fixtures {
  service: SupabaseClient;
  anon: SupabaseClient;
  users: Record<UserRole, TestUser>;
  levelId: string;
  unitId: string;
  /** One word id per status. */
  wordIds: Record<WordStatus, string>;
  cleanup: () => Promise<void>;
}

function serviceClient(config: DbTestConfig): SupabaseClient {
  return createClient(config.url, config.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function anonClient(config: DbTestConfig): SupabaseClient {
  return createClient(config.url, config.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function createUser(
  config: DbTestConfig,
  service: SupabaseClient,
  role: UserRole,
  suffix: string,
): Promise<TestUser> {
  const email = `rls-${role}-${suffix}@test.local`;

  const { data, error } = await service.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
  });
  if (error || !data.user) throw new Error(`creating ${role}: ${error?.message}`);

  // The on_auth_user_created trigger made a learner profile; promote if needed.
  if (role !== 'learner') {
    const { error: roleError } = await service
      .from('profiles')
      .update({ role })
      .eq('id', data.user.id);
    if (roleError) throw new Error(`promoting ${role}: ${roleError.message}`);
  }

  // Each user gets their own anon-key client with their own session — the same
  // client the apps use. The service role key is never used for assertions.
  const client = anonClient(config);
  const { error: signInError } = await client.auth.signInWithPassword({
    email,
    password: PASSWORD,
  });
  if (signInError) throw new Error(`signing in ${role}: ${signInError.message}`);

  return { id: data.user.id, email, role, client };
}

export async function setUpFixtures(config: DbTestConfig): Promise<Fixtures> {
  const service = serviceClient(config);
  const suffix = Date.now().toString(36);

  const roles: UserRole[] = ['learner', 'editor', 'reviewer', 'admin'];
  const users = {} as Record<UserRole, TestUser>;
  for (const role of roles) {
    users[role] = await createUser(config, service, role, suffix);
  }

  const { data: level, error: levelError } = await service
    .from('levels')
    .insert({
      number: 9000 + Number(Date.now() % 900),
      name_bn: 'পরীক্ষা',
      name_en: `RLS test level ${suffix}`,
      kind: 'core',
      sort_order: 9000,
    })
    .select('id')
    .single();
  if (levelError || !level) throw new Error(`level: ${levelError?.message}`);

  const { data: unit, error: unitError } = await service
    .from('units')
    .insert({
      level_id: level.id,
      number: 1,
      title_bn: 'পরীক্ষা',
      title_en: 'RLS test unit',
      sort_order: 1,
    })
    .select('id')
    .single();
  if (unitError || !unit) throw new Error(`unit: ${unitError?.message}`);

  // One word per status, so "only published is visible" can be checked against
  // every other status at once.
  const wordIds = {} as Record<WordStatus, string>;
  for (const [index, status] of WORD_STATUSES.entries()) {
    const { data: word, error: wordError } = await service
      .from('words')
      .insert({
        unit_id: unit.id,
        sort_order: index + 1,
        arabic: FIXTURE_ARABIC,
        word_type: 'noun',
        status,
        published_at: status === 'published' ? new Date().toISOString() : null,
        meaning_en: `RLS FIXTURE ${status}`,
      })
      .select('id')
      .single();
    if (wordError || !word) throw new Error(`word (${status}): ${wordError?.message}`);
    wordIds[status] = word.id;

    const { error: exampleError } = await service.from('word_examples').insert({
      word_id: word.id,
      surah: 1,
      ayah: 1,
      arabic_text: FIXTURE_ARABIC,
      translation_en: 'RLS FIXTURE',
      translation_source: 'RLS FIXTURE',
    });
    if (exampleError) throw new Error(`example (${status}): ${exampleError.message}`);
  }

  const cleanup = async () => {
    // Words, units and examples cascade from the level.
    await service.from('levels').delete().eq('id', level.id);
    for (const user of Object.values(users)) {
      await user.client.auth.signOut();
      await service.auth.admin.deleteUser(user.id);
    }
  };

  return {
    service,
    anon: anonClient(config),
    users,
    levelId: level.id,
    unitId: unit.id,
    wordIds,
    cleanup,
  };
}
