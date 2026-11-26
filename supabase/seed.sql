-- Local development seed.
--
-- Deliberately contains NO Quranic content: no Arabic words, no meanings, no
-- translations, no occurrence counts. That content comes only from experts
-- working in the portal, or from listed sources (CLAUDE.md rule 1), and an
-- invented placeholder here would be indistinguishable from real content once
-- it reached a learner.
--
-- What this file does set up is empty course structure, so the portal has
-- somewhere to put words. Level names are navigation labels, not content.

insert into public.levels (number, name_bn, name_en, kind, sort_order)
values
  (0, 'ভিত্তি', 'Foundation', 'foundation', 0),
  (1, 'স্তর ১', 'Level 1', 'core', 1)
on conflict (number) do nothing;

insert into public.units (level_id, number, title_bn, title_en, sort_order)
select l.id, 1, 'ইউনিট ১', 'Unit 1', 1
from public.levels l
where l.number = 0
on conflict (level_id, number) do nothing;

-- To work in the portal locally:
--   1. Sign up in the portal UI (or Studio -> Authentication -> Add user).
--   2. Promote that user:
--        update public.profiles set role = 'admin' where id = '<user-uuid>';
--      Role changes go through the guard_profile_role_change trigger, which
--      only lets an admin make them — run this one directly against the
--      database (psql / Studio SQL editor), where no end user is in the request.
