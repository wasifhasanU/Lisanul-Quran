import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WORD_STATUSES } from '@lisanul/shared';
import type { WordStatus } from '@lisanul/shared';
import { config, skipReason } from './env.js';
import { FIXTURE_ARABIC, setUpFixtures, type Fixtures } from './fixtures.js';

const UNPUBLISHED: WordStatus[] = WORD_STATUSES.filter((s) => s !== 'published');

if (!config) {
  // Loud, so a skipped run is never mistaken for a passing one.
  console.warn(`\n[db-tests] SKIPPED: ${skipReason ?? 'no Supabase configuration found.'}\n`);
}

describe.skipIf(!config)('Row Level Security, through the API', () => {
  let fx: Fixtures;

  beforeAll(async () => {
    fx = await setUpFixtures(config!);
  });

  afterAll(async () => {
    await fx?.cleanup();
  });

  // =========================================================================
  // The rule that matters: nobody outside the portal sees unpublished content.
  // =========================================================================

  describe('a logged-out visitor', () => {
    it('reads published words and nothing else', async () => {
      const { data, error } = await fx.anon.from('words').select('id, status');
      expect(error).toBeNull();
      expect(data).not.toBeNull();
      expect(data!.length).toBeGreaterThan(0);
      expect(data!.every((w) => w.status === 'published')).toBe(true);
    });

    it.each(UNPUBLISHED)('cannot fetch a %s word, even by its exact id', async (status) => {
      const { data, error } = await fx.anon
        .from('words')
        .select('id, status, meaning_en')
        .eq('id', fx.wordIds[status]);

      expect(error).toBeNull();
      expect(data).toEqual([]);
    });

    it('can fetch the published word by id', async () => {
      const { data, error } = await fx.anon
        .from('words')
        .select('id, arabic')
        .eq('id', fx.wordIds.published)
        .single();

      expect(error).toBeNull();
      expect(data?.arabic).toBe(FIXTURE_ARABIC);
    });

    it.each(UNPUBLISHED)('cannot filter its way to a %s word', async (status) => {
      const { data, error } = await fx.anon.from('words').select('id').eq('status', status);
      expect(error).toBeNull();
      expect(data).toEqual([]);
    });

    it('cannot reach unpublished words through an embedded example', async () => {
      const { data, error } = await fx.anon
        .from('word_examples')
        .select('id, word_id, words(id, status)');

      expect(error).toBeNull();
      for (const row of data ?? []) {
        expect(row.word_id).toBe(fx.wordIds.published);
      }
    });

    it.each(['review_comments', 'word_history', 'profiles', 'user_progress', 'user_stats'])(
      'is refused outright when reading %s',
      async (table) => {
        const { data, error } = await fx.anon.from(table).select('*');
        expect(error).not.toBeNull();
        expect(data).toBeNull();
      },
    );

    it('cannot create a word', async () => {
      const { error } = await fx.anon
        .from('words')
        .insert({ unit_id: fx.unitId, arabic: FIXTURE_ARABIC, word_type: 'noun' });
      expect(error).not.toBeNull();
    });
  });

  describe('a signed-in learner', () => {
    it('is really a learner', async () => {
      const { data } = await fx.users.learner.client
        .from('profiles')
        .select('role')
        .eq('id', fx.users.learner.id)
        .single();
      expect(data?.role).toBe('learner');
    });

    it('reads published words and nothing else', async () => {
      const { data, error } = await fx.users.learner.client.from('words').select('id, status');
      expect(error).toBeNull();
      expect(data!.length).toBeGreaterThan(0);
      expect(data!.every((w) => w.status === 'published')).toBe(true);
    });

    it.each(UNPUBLISHED)('cannot fetch a %s word, even by its exact id', async (status) => {
      const { data, error } = await fx.users.learner.client
        .from('words')
        .select('id, status, meaning_en, expert_note')
        .eq('id', fx.wordIds[status]);

      expect(error).toBeNull();
      expect(data).toEqual([]);
    });

    it('sees only the examples of published words', async () => {
      const { data, error } = await fx.users.learner.client.from('word_examples').select('word_id');
      expect(error).toBeNull();
      for (const row of data ?? []) {
        expect(row.word_id).toBe(fx.wordIds.published);
      }
    });

    it('sees no review comments and no word history', async () => {
      const comments = await fx.users.learner.client.from('review_comments').select('id');
      expect(comments.error).toBeNull();
      expect(comments.data).toEqual([]);

      const history = await fx.users.learner.client.from('word_history').select('id');
      expect(history.error).toBeNull();
      expect(history.data).toEqual([]);
    });

    it('sees only their own profile', async () => {
      const { data, error } = await fx.users.learner.client.from('profiles').select('id');
      expect(error).toBeNull();
      expect(data).toEqual([{ id: fx.users.learner.id }]);
    });

    it('cannot create or edit a word', async () => {
      const insert = await fx.users.learner.client
        .from('words')
        .insert({ unit_id: fx.unitId, arabic: FIXTURE_ARABIC, word_type: 'noun' });
      expect(insert.error).not.toBeNull();

      // Blocked by the USING clause: no error, but nothing changes either.
      await fx.users.learner.client
        .from('words')
        .update({ meaning_en: 'changed by a learner' })
        .eq('id', fx.wordIds.published);

      const { data } = await fx.service
        .from('words')
        .select('meaning_en')
        .eq('id', fx.wordIds.published)
        .single();
      expect(data?.meaning_en).toBe('RLS FIXTURE published');
    });

    it('cannot promote themselves', async () => {
      const { error } = await fx.users.learner.client
        .from('profiles')
        .update({ role: 'admin' })
        .eq('id', fx.users.learner.id);
      expect(error).not.toBeNull();

      const { data } = await fx.service
        .from('profiles')
        .select('role')
        .eq('id', fx.users.learner.id)
        .single();
      expect(data?.role).toBe('learner');
    });

    it('owns its progress and stats, and nobody else can read them', async () => {
      const own = await fx.users.learner.client
        .from('user_progress')
        .insert({ user_id: fx.users.learner.id, word_id: fx.wordIds.published, strength: 2 });
      expect(own.error).toBeNull();

      const other = await fx.users.learner.client
        .from('user_progress')
        .insert({ user_id: fx.users.editor.id, word_id: fx.wordIds.published, strength: 8 });
      expect(other.error).not.toBeNull();

      const seenByEditor = await fx.users.editor.client.from('user_progress').select('user_id');
      expect(seenByEditor.error).toBeNull();
      expect(seenByEditor.data).toEqual([]);
    });
  });

  // =========================================================================
  // The portal side
  // =========================================================================

  describe('portal roles', () => {
    it('lets an editor see every status', async () => {
      const { data, error } = await fx.users.editor.client.from('words').select('status');
      expect(error).toBeNull();
      const seen = new Set((data ?? []).map((w) => w.status));
      for (const status of WORD_STATUSES) {
        expect(seen.has(status)).toBe(true);
      }
    });

    it('creates editor words as drafts, owned by the editor', async () => {
      const { data, error } = await fx.users.editor.client
        .from('words')
        .insert({ unit_id: fx.unitId, arabic: FIXTURE_ARABIC, word_type: 'noun' })
        .select('id, status, created_by')
        .single();

      expect(error).toBeNull();
      expect(data?.status).toBe('draft');
      expect(data?.created_by).toBe(fx.users.editor.id);

      await fx.service.from('words').delete().eq('id', data!.id);
    });

    it('refuses an editor who tries to create an already-published word', async () => {
      const { error } = await fx.users.editor.client.from('words').insert({
        unit_id: fx.unitId,
        arabic: FIXTURE_ARABIC,
        word_type: 'noun',
        status: 'published',
        published_at: new Date().toISOString(),
      });
      expect(error).not.toBeNull();
    });

    it('refuses a reviewer who tries to publish', async () => {
      const { error } = await fx.users.reviewer.client
        .from('words')
        .update({ status: 'published' })
        .eq('id', fx.wordIds.approved);
      expect(error).not.toBeNull();

      const { data } = await fx.service
        .from('words')
        .select('status')
        .eq('id', fx.wordIds.approved)
        .single();
      expect(data?.status).toBe('approved');
    });

    it('refuses anyone, admin included, who tries to publish a draft directly', async () => {
      const { error } = await fx.users.admin.client
        .from('words')
        .update({ status: 'published' })
        .eq('id', fx.wordIds.draft);
      expect(error).not.toBeNull();

      const { data } = await fx.service
        .from('words')
        .select('status')
        .eq('id', fx.wordIds.draft)
        .single();
      expect(data?.status).toBe('draft');
    });

    it('lets an admin publish an approved word and records the history', async () => {
      const { error } = await fx.users.admin.client
        .from('words')
        .update({ status: 'published' })
        .eq('id', fx.wordIds.approved);
      expect(error).toBeNull();

      const { data } = await fx.service
        .from('words')
        .select('status, published_at')
        .eq('id', fx.wordIds.approved)
        .single();
      expect(data?.status).toBe('published');
      expect(data?.published_at).not.toBeNull();

      const history = await fx.users.admin.client
        .from('word_history')
        .select('new_row, changed_by')
        .eq('word_id', fx.wordIds.approved);
      expect(history.error).toBeNull();
      expect(history.data!.length).toBeGreaterThan(0);
      expect(history.data!.some((h) => h.changed_by === fx.users.admin.id)).toBe(true);
    });

    it('requires a comment before a reviewer sends work back to draft', async () => {
      const refused = await fx.users.reviewer.client
        .from('words')
        .update({ status: 'draft' })
        .eq('id', fx.wordIds.in_review);
      expect(refused.error).not.toBeNull();

      const comment = await fx.users.reviewer.client.from('review_comments').insert({
        word_id: fx.wordIds.in_review,
        author_id: fx.users.reviewer.id,
        body: 'RLS FIXTURE: needs a source',
      });
      expect(comment.error).toBeNull();

      const accepted = await fx.users.reviewer.client
        .from('words')
        .update({ status: 'draft' })
        .eq('id', fx.wordIds.in_review);
      expect(accepted.error).toBeNull();
    });
  });
});
