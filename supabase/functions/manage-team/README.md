# manage-team

The three things only an admin may do to the portal's team: invite somebody,
take their access away, and give it back.

Each one needs the project's secret key — inviting and banning are Supabase
Admin API calls — and a secret key must never be in a browser (CLAUDE.md). So
the portal posts here instead, with the admin's own access token, and this
function holds the key.

Changing a role does **not** come through here. An admin's own session may
write `profiles.role` under Row Level Security, and the `guard_profile_role_change`
trigger refuses it for anybody else, so the portal does that directly.

## What it does

```
POST /functions/v1/manage-team     (application/json, Authorization: Bearer <the admin's token>)

  { "action": "invite",  "email": "…", "role": "editor" | "reviewer" | "admin" }
  { "action": "remove",  "id": "<profile uuid>" }
  { "action": "restore", "id": "<profile uuid>" }

→ { "ok": true }  |  { "error": "…" } with 4xx/5xx
```

`invite` sends the Supabase Auth invitation email and sets the new profile's
role in the same breath. The person follows the link, chooses their own
password, and arrives in the portal already holding that role. No password is
ever set, asked for or seen here.

`remove` bans the auth account and drops the role to `learner`, which is no
access to anything. It does **not** delete the account: every piece of
authorship in this database points at `profiles` and is `on delete set null`, so
deleting would quietly un-credit an expert's past work on Quranic content. The
row stays, marked with `access_revoked_at`, and the portal shows it as having no
access. A session already open keeps working until its access token expires —
within the hour — and the role is gone immediately in any case.

`restore` lifts the ban and clears the mark. The person comes back as a learner;
an admin then gives them a role in the list.

## Who may call it

`verify_jwt` is on, so an unsigned request never reaches the code. The function
then reads the caller's token back from Supabase Auth, looks up their
`profiles.role`, and refuses anything that is not `admin`. Nothing is taken from
the token's own claims, and an admin cannot remove their own access.

## Where the invitation lands

The portal's origin, taken from the request, unless `PORTAL_URL` is set as a
secret. Supabase checks it against the project's allowed redirect URLs and falls
back to the site URL if it is not on the list, so add the portal's address under
**Authentication → URL Configuration → Redirect URLs** in the dashboard.

## Deploying

```
supabase functions deploy manage-team
```

Nothing to set with `supabase secrets set`: `SUPABASE_URL` and the secret key
are provided to every function by the platform. `PORTAL_URL` is optional.
