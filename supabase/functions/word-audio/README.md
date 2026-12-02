# word-audio

Returns the URL where one word's recitation can be streamed from.

Quran Foundation's Developer Terms do not permit re-hosting their audio, so
nothing is ever written to our storage bucket. This function holds the client
secret, asks their Content API where the word's recording is, and hands the
learner app back a URL on their own CDN.

## What it does

```
GET /functions/v1/word-audio?surah=1&ayah=2&word=3
→ { "url": "https://audio.qurancdn.com/wbw/001_002_003.mp3", "verse_key": "1:2",
    "word": 3, "environment": "prelive",
    "attribution": "Quran data provided by Quran Foundation." }
```

`url` is `null` when that word has no recording — including every word outside
Al-Fatihah and Al-Baqarah while we are on pre-live. The app hides the play
button rather than showing one that does nothing.

### Caching

A found URL is sent with `cache-control: public, max-age=86400`, because a
word's audio URL does not change. A `null` is sent with `no-store`, because
"this word has no recording" is only true of the dataset that said so: when
this function moved from pre-live to production, browsers holding a cached
pre-live `null` went on reporting silence for every word outside the first two
surahs. Every reply, silent or not, names the `environment` that gave it, so a
client can tell whose answer it is holding.

## Secrets

| Name | Required | Notes |
| --- | --- | --- |
| `QF_CLIENT_ID` | yes | From the Quran Foundation Developer Console |
| `QF_CLIENT_SECRET` | yes | Never leaves this function |
| `QF_ENV` | no | `prelive` (default) or `production` |
| `QF_SCOPE` | no | Defaults to `content.quran.read` |

Set them with `supabase secrets set`, never in a file.

## Going to production

When Quran Foundation approves production access, one secret changes:

```
supabase secrets set QF_ENV=production
```

That switches both the token host and the API host together —
`prelive-oauth2` → `oauth2`, `apis-prelive` → `apis`. A pre-live token is not
accepted by the production API and vice versa, which is why they move as a
pair. No code change and no redeploy is needed.

Two things to check on the day:

- **Credentials.** The console issues separate pre-live and production
  credentials. If yours differ, set `QF_CLIENT_ID` and `QF_CLIENT_SECRET` too.
- **Scope.** A client still holding the old umbrella scope wants
  `QF_SCOPE=content`. A new backend client holds the granular scopes and
  `content.quran.read` is the right one: the word's `audio_url` arrives inside
  the verse, from the Verses endpoint. The scopes are flat, so
  `content.quran.read` does not imply `content.audio.read`, and asking for
  `content` on a granular client returns `invalid_scope`.

After switching, all 100 words have audio instead of 5.

## Where the shape of this comes from

Every URL and header is documented, none inferred:

- Token — `POST {auth}/oauth2/token`, HTTP Basic, `grant_type=client_credentials`
  ([manual authentication](https://api-docs.quran.foundation/docs/quickstart/manual-authentication/))
- Verse — `GET {api}/content/api/v4/verses/by_key/{s}:{a}?words=true`, headers
  `x-auth-token` and `x-client-id`
  ([by verse key](https://api-docs.quran.foundation/docs/content_apis_versioned/4.0.0/verses-by-verse-key/))
- Word audio — each word carries `audio_url`, a relative `wbw/...` path (same
  page, the `with_words_translation_tafsir_audio` example)
- CDN — "Resolve it against `https://audio.qurancdn.com/` before playing it in
  the browser" ([Audio API](https://api-docs.quran.foundation/docs/sdk/javascript/audio/))

## Not covered

Their API does not name the reciter of the word-by-word recordings, and the
docs do not either. The Credits screen says so rather than naming a guess.
