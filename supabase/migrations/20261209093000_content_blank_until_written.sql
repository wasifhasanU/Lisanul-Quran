-- ---------------------------------------------------------------------------
-- A content row starts blank, and may only be published once it is written
--
-- The library's tables asked for an ayah the moment a feelings card was
-- created. That is backwards: an expert opens an empty card and fills it in,
-- and an empty field is the correct state until they do — a placeholder put
-- there to satisfy a constraint is exactly the plausible-looking invented
-- value CLAUDE.md rule 1 forbids.
--
-- So the emptiness moves to where it belongs: nothing is required to start,
-- and everything a learner would read is required to publish. A row that says
-- nothing can no longer reach the learner app, whatever the portal does.
-- ---------------------------------------------------------------------------

alter table public.feeling_cards
  alter column surah drop not null,
  alter column ayah drop not null,
  alter column arabic_text drop not null,
  alter column arabic_text set default '';

alter table public.feeling_cards
  drop constraint if exists feeling_cards_arabic_text_check;

-- A card is about an ayah; it cannot be published without one, nor without
-- what it teaches.
alter table public.feeling_cards
  add constraint feeling_cards_published_is_written check (
    status <> 'published'
    or (
      surah is not null
      and ayah is not null
      and length(btrim(coalesce(arabic_text, ''))) > 0
      and length(btrim(lesson_en || lesson_bn)) > 0
    )
  );

-- A story needs a title and a body in at least one language before anyone
-- reads it.
alter table public.stories
  add constraint stories_published_is_written check (
    status <> 'published'
    or (
      length(btrim(title_en || title_bn)) > 0
      and length(btrim(body_en || body_bn)) > 0
    )
  );

-- A hero needs a name and the line Hudhud says about them.
alter table public.heroes
  add constraint heroes_published_is_written check (
    status <> 'published'
    or (
      length(btrim(name_en || name_bn)) > 0
      and length(btrim(because_en || because_bn)) > 0
    )
  );
