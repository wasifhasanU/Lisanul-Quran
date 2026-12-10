# Lisanul Quran — Product Spec (v2 vision)

> **For Claude Code:** This spec is already planned and approved. Build it — do not re-plan or ask for approval.
> - Follow the **Build order** in section 8, phase by phase, and keep going unless genuinely blocked.
> - Before changing existing words/levels data, take a backup to `scripts/seed-import/out/` (no dry runs needed).
> - The rules in `CLAUDE.md` still apply: never invent Quranic content, learner shows only published content, full harakat, offline-first.
> - Items marked **(draft)** are examples. Ayah text must come from Tanzil/corpus. Stories/heroes/feelings content is not written by you — build the system and leave content as unpublished drafts.
> - At the end of each phase, commit and give a short report (what was built, what's blocked).

---

## 1. Vision

The best gamified Quran app in the world — "Duolingo for Quranic Arabic", but with meaning at its core.
Fun, beautiful, a little addictive in a healthy way, and above all **accurate**.

- **Price:** free for now. If it ever becomes paid, we lock that down before launch. Long-term model: donations / "sponsor a child's learning". **No ads.**
- **Audience:** mainly kids, but open to everyone — everyday learners and non-native readers, bilingual learners, busy people, beginner-to-intermediate students.

### Learner end goals
1. **Effortless Quran comprehension**
2. **High-impact vocabulary mastery** (most frequent words first)
3. **Mastering word roots** — how 3-letter roots generate word families, so learners recognise words across surahs on their own
4. **Accurate recitation & pronunciation** (pronunciation *scoring* is on hold for now)
5. **A joyful daily habit**

---

## 2. Gamification principles (the rules everything follows)

Based on Octalysis (lead with "White Hat" drives — meaning, accomplishment, ownership; use "Black Hat" drives like loss and urgency only gently) and Self-Determination Theory (autonomy, competence, relatedness).

1. **Epic Meaning first.** Progress is shown as understanding: *"You now understand 40% of the words in Surah Al-Mulk."* Learning is the reward.
2. **Mastery over activity.** XP comes mostly from words mastered (SRS), not from taps or time spent.
3. **A kind streak.** One lesson a day keeps it. No guilt notifications. Broken streaks can be restored with **Hudhud Feathers** (see 3.7).
4. **Cooperative for kids.** Family/friend streaks and team quests. Public leagues are **adults only and optional**.
5. **Collections & ownership.** Root collection book, surahs lighting up, gift vault, Heroes collection.
6. **Never (especially for kids):** fake timers, "Hudhud is sad you left" guilt, pay-to-protect-streak, "share to unlock", any exit dark pattern.

---

## 3. Features

### 3.1 The Path (replaces units)

- **No units, no sections, no levels.** The whole app is **one long continuous path** from
  the first lesson to the last, numbered straight through, so how far along a learner is
  is a single number.
- **Course order: pure frequency.** The commonest words of the Quran come first — that is
  what makes the Quran open up fastest. The one qualification is that the top of a plain
  frequency list is almost entirely particles and pronouns, so the words run in three
  streams (particles and pronouns / nouns and the rest / verbs), each in frequency order,
  merged proportionally. Every stretch of the path has something to picture, and inside
  each kind the commonest still arrives first.
- **The order is frozen.** Once a word's position is written down
  (`scripts/seed-import/data/word-order.json`) it never moves again. A newly published
  word goes on the end of the path, however common it is: a learner who has walked a
  stretch of path keeps it exactly as they left it.
- **Progress belongs to the word, not the lesson.** A lesson counts as finished when it
  was finished under its own id, *or* when every word in it is already in the learner's
  word bank. That is what carries a learner across a change to the course: their place on
  the path is the first lesson that still holds a word they have not learned.
- **Milestones every ten lessons.** A plain special node on the path — larger, ringed in
  gold, with no name and no place attached to it. Reaching one plays a celebration with
  Hudhud there to meet it, and may award a gift (an ayah card, a feather).
- **The look:** the app's own emerald night (`#0B241B`) with the khatam pattern behind it.
  A cream trail, gold-rimmed khatam nodes, and the walked part of the trail in gold.

### 3.2 Hudhud on the path

- Hudhud walks the path with the learner and waits at the lesson they are on.
- **Movement:**
  - **Walks / hops** from one lesson to the next as the learner finishes one.
  - **Celebrates** at a milestone, and does a fly-past on a perfect lesson.
- He says a short line at a stop — general encouragement, never anything Quranic. He does
  not quote, translate, gloss or name a word; everything a learner reads that belongs to
  the Quran comes from the database, written by the people in the portal.
- Mascot art: cut from the finished character drawing (`assets/hudhud/raw/hero.jpeg`) into
  a rigged puppet — see `apps/learner/src/ui/hudhud/`.

### 3.3 Gifts of the Quran

Digital, and always **connected to what the learner just learned**.

- **Ayah cards** — calligraphy card of an ayah containing the words just learned, those words highlighted.
- **Name in calligraphy** — one-time special gift at a big milestone.
- **Wallpapers / posters** — of an ayah they now understand. Downloadable.
- **Certificate** — one, for walking the whole path. Printable PDF with the learner's name, emailed.
- **Gifts to give** — some milestones reward something to send to a friend/family (ayah card, free lesson invite).
- **Hudhud Feathers** (streak restores) can also be gifts — see 3.7.

**Earned by:** reaching milestones, challenges, and good app behaviour (consistency, returning, practising properly).

**Where they live:** an in-app **Gift Vault**. Email is only for big ones (certificates, posters).

**Sharing:**
- Every gift has a **Share** button using the native share sheet (WhatsApp, Messenger, Facebook, Instagram, etc.).
- Cards are designed square / story-size, with a small Lisanul Quran mark + link/QR.
- **Kids' accounts:** sharing goes through the parent, or shows first name only — never full name or age.
- **Never pushy:** no "share to unlock", no "share to keep your streak".
- **Kids' email:** must be a parent's email, collected with consent.

### 3.4 Stories Library

- Real stories from the Quran, seerah, Sahaba, and later Islamic history — motivational, sad, powerful, moving (all of them).
- **Unlock along the path** — one story a milestone, in the stories' own order.
- Short: 2–3 minutes. Read or listen (narration). Illustrated scenes.
- Words the learner has already learned are **highlighted** inside the story's ayahs.

### 3.5 Feelings Jar

- Learner taps how they feel (e.g. sad, anxious, lonely, angry, scared, grateful, happy).
- The jar shakes, a card unfolds: **ayah (Arabic + meaning) → short lesson → something positive.**
- Examples (draft): sad → 94:5–6; anxious → 13:28; lonely → 2:186.
- Learners can **save** favourite cards (they behave like gifts and can be shared).
- **Always open.** Never locked behind streaks or levels.
- **Safety:** for heavy feelings, the card gently suggests talking to a parent or someone they trust. Comfort, not therapy.

### 3.6 "You remind me of…" — Heroes

- Triggered **rarely** (so it stays special) by good behaviour or exceptional performance: long streaks, full stars on hard levels, coming back after a break, helping/gifting a friend, etc.
- Format: short praise line → *"Your consistency reminds me of ___ during ___"* → a 1–2 minute story they can open (read or listen).
- People from all of Islamic history — Sahaba, women of early Islam, scholars, later historical figures. **Not limited to any fixed list**; the roster will be large and researched.
- Build a pool per behaviour type (consistency, patience, generosity, returning, learning fast) so names rarely repeat.
- Each hero unlocked goes into a **Heroes collection**.
- Examples (draft): Imam Bukhari's travels (consistency); Zayd ibn Thabit learning a new script quickly (fast learning); Ka'b ibn Malik's return, honoured in 9:118 (coming back); Abu Bakr's generosity (giving).

### 3.7 Streak + Hudhud Feathers

- One lesson a day keeps the streak.
- **Hudhud Feathers** restore a broken streak (like Snapchat restores):
  - **Earned only** (milestone reached, perfect week, helping a friend, etc.). **Never bought.**
  - Hold max **2–3** at a time.
  - **One feather covers a whole gap of up to ~7 days** (covers illness, travel, menses with a single feather).
  - Must be used **within a few days** of the streak breaking, or the chance expires.
- No guilt notifications, ever.

### 3.8 Existing collection features (keep / extend)

- **Root collection book** — words grouped by 3-letter root; families fill in as you learn.
- **Surahs lighting up** — show % of each surah's words the learner understands.

---

## 4. Content accuracy (non-negotiable)

We do the research; alems are the **final safety check**, not the editors.

- **Every** content item (story, ayah card, feelings card, hero story, word meaning) carries its source:
  - Ayahs: surah:ayah + exact Arabic from Tanzil.
  - Hadith: collection + number + grading. **Sahih/hasan only.**
  - Seerah/history: named book or scholar.
- Weak, fabricated, or "viral" stories are rejected by us before review.
- Content status flow: `draft → ready_for_review → published`. Learner app shows **published only**.
- The portal needs a place for alems to review and approve this new content (not just words).

## 5. Visual rules

- **No faces** for prophets or Sahaba. Use scenes, silhouettes-free compositions, and Hudhud as narrator.
- Keep the current premium design system (emerald / ivory / gold, Amiri Quran for Arabic, Tiro Bangla / Hind Siliguri for Bangla).
- Fun and "superfun" through animation, Hudhud's reactions and celebrations — not through cheap visuals.

## 6. Not in scope right now

- Pronunciation scoring (on hold; record-and-compare may come later).
- Paid plans / donations (later).
- Public leagues for kids (never).

## 7. Backlog ideas (not yet decided — do not build)

Ayah Lens, "Understand your salah" path, placement test, root detective game, daily quests, 2-minute mode, word-of-the-day widget, Ramadan/Jumu'ah events, Arabic letters starter, audio-only commute mode, family circles.

## 8. Build order

**Phase 1 — The path**
- Remove units/sections/levels; one continuous path.
- Order the words by frequency in three interleaved streams, and freeze that order
  (backup first).
- A milestone node every ten lessons, with a celebration on reaching one.
- Hudhud walks and hops from lesson to lesson, celebrates at a milestone, and flies past
  on a perfect lesson.

**Phase 2 — Streak, feathers, gifts**
- Kind streak (one lesson/day, no guilt notifications).
- Hudhud Feathers with the rules in 3.7.
- Gift Vault + gift triggers; ayah cards (words highlighted), milestone feathers, wallpapers.
- Native share sheet on every gift, with kids' sharing rules.

**Phase 3 — Content systems (stories, feelings jar, heroes)**
- Schema with source fields + `draft → ready_for_review → published` status.
- Portal screens to add/review/publish this content.
- Learner UI: Stories library (+ unlock by milestone, learned-word highlighting), Feelings Jar, Heroes collection + "You remind me of…" triggers.
- Learner shows published content only; empty states until content is published.

**Phase 4 — Certificates & email**
- Certificates (PDF with name), name-in-calligraphy gift, posters by email.
- Parent email + consent for kids' accounts.
