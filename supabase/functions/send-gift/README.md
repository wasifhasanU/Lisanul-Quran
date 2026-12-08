# send-gift

Emails one big gift — a certificate or a poster — to one address.

The learner app draws the picture on the device and posts it here. This
function holds the email provider's key, because a provider key must never be
in a client app and never in this repository (CLAUDE.md).

## What it does

```
POST /functions/v1/send-gift        (multipart/form-data)
  kind      certificate | poster
  to        the address the learner typed
  subject   what the message is called
  language  en | bn — which language the covering line is written in
  file      the gift, as a PNG

→ { "ok": true }
```

## What it is given, and nothing else

An address, a picture, a subject and a language. There is no account in this
app, so there is no identifier to send, and none is accepted. **Nothing is
written to the database**: the address addresses the message and is then gone.
The learner's name is only ever inside the picture, which they made and asked
to send.

A child's account needs a parent's address and a parent's consent before the
app will offer this at all. That rule lives in the app, in
`apps/learner/src/domain/learner.ts`, and the address that arrives here is
already the parent's.

## What it refuses

- anything that is not a PNG, or is over 4 MB
- an address that is not shaped like one
- more than five gifts to one address in an hour

## Not configured yet

**This function has no provider key set, so nothing is being sent today.** With
`GIFT_EMAIL_API_KEY` or `GIFT_EMAIL_FROM` missing it answers `503`, and the app
says plainly that the gift cannot be sent right now and offers to save it
instead. An honest "not now" is right; pretending to have sent something is not.

To turn it on:

```bash
supabase secrets set GIFT_EMAIL_API_KEY=... GIFT_EMAIL_FROM="Lisanul Quran <gifts@yourdomain>"
supabase functions deploy send-gift
```

`GIFT_EMAIL_FROM` has to be an address at a domain verified with the provider,
or the provider will refuse it.

`GIFT_EMAIL_ENDPOINT` is optional and defaults to Resend's. Resend is the
default only because it takes an attachment in one JSON request — swapping
providers means changing `send()` and nothing else.

Never put any of these in a `.env` that is committed.
