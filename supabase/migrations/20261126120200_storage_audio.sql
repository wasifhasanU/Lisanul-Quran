-- Lisanul Quran — the `audio` storage bucket.
--
-- Word recordings (normal speed and slow). Anyone may read them; only editors,
-- reviewers and admins may upload, replace or remove them.
--
-- The bucket is public so the learner app can play audio without a session and
-- so the service worker can cache the files for offline use (CLAUDE.md rule 5).
-- `words.audio_normal_path` / `audio_slow_path` store the object path inside
-- this bucket, never a full URL.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'audio',
  'audio',
  true,
  20971520, -- 20 MiB
  array['audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/ogg', 'audio/opus', 'audio/wav', 'audio/webm']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Read: everyone, signed in or not.
create policy "audio: public read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'audio');

-- Write: portal staff only.
create policy "audio: staff upload"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'audio' and public.is_staff());

create policy "audio: staff update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'audio' and public.is_staff())
  with check (bucket_id = 'audio' and public.is_staff());

create policy "audio: staff delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'audio' and public.is_staff());
