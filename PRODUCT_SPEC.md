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
5. **Collections & ownership.** Root collection book, surahs lighting up, journey passport, gift vault, Heroes collection.
6. **Never (especially for kids):** fake timers, "Hudhud is sad you left" guilt, pay-to-protect-streak, "share to unlock", any exit dark pattern.

---

## 3. Features

### 3.1 The Journey Map (replaces units)

- **Remove units/sections from the map.** The whole app is **one long continuous path** from first lesson to last.
- The path travels through **regions** — real, named places of Islamic significance (e.g. Cave Hira, the River Nile, Mount Tur).
- **Each region's words match its place.** The place, its story and its ayahs teach the same words.
- Each region has its own look (background, colours, ambient details).
- **Course order:** ignore the old subject groups. **Learning order** (most common / easiest first) decides which words come when; places are chosen to fit those words. The narrative frame (3.2) makes jumping between eras/lands feel natural.
- **Start region:** Cave Hira — اقْرَأْ ("Read") is the first word revealed, and the first lesson of a reading app.

**Region examples (draft — verify every word against the corpus + Tanzil):**

| Region | Why it matters | Anchor ayahs | Example words |
|---|---|---|---|
| Cave Hira (Jabal al-Nour) | First revelation | 96:1–5 | اقْرَأْ، رَبّ، خَلَقَ، عَلَّمَ، قَلَم |
| Cave Thawr | Hijrah — "don't grieve, Allah is with us" | 9:40 | غَار، صَاحِب، حَزِنَ، مَعَ |
| River Nile | Baby Musa placed in the river | 28:7 | أُمّ، يَمّ، أَلْقَى، خَافَ |
| Mount Tur (Sinai) | Musa sees the fire; Allah speaks to him | 20:10, 7:143, 4:164 | جَبَل، نَار، كَلَّمَ |
| The Red Sea | The sea is split; Firaun drowns | 2:50 | بَحْر، فَرَقَ، أَغْرَقَ |
| The Kaaba, Makkah | Ibrahim & Ismail raise its foundations | 2:127 | بَيْت، رَفَعَ، قَوَاعِد |
| Sheba (Saba) | Hudhud's own story | 27:20–44 | نَبَأ، عَرْش، شَمْس |

**Open task for Claude Code:** propose a method for mapping the word list (learning order) onto regions using corpus data (e.g. which region's anchor ayahs contain which words), with a dry run before changing anything.

### 3.2 Storyline — Hudhud's Journey

- The whole app is **Hudhud's journey**, and the learner travels with him.
- Frame: in the Quran, Hudhud is a traveller who brings back news (27:22). In our story he is on a quest to gather "news" from different lands and eras.
- **Each region unlocks the next story chapter** (short scene, visuals, narration).
- **The ending stays hidden** until the learner finishes the whole journey.
- **Movement:**
  - **Walks** along the path between levels inside a region.
  - **Flies** between regions (short cutscene over mountains/desert/river, lands in the new place).
  - **Celebration flights** on big moments (region complete, perfect score).
- Mascot art: Hudhud images are being made by Wasif (Gemini). Use placeholders until assets arrive.

### 3.3 Gifts of the Quran

Digital, and always **connected to what the learner just learned**.

- **Ayah cards** — calligraphy card of an ayah containing the words just learned, those words highlighted.
- **Region souvenirs** — a stamp/postcard per region, collected in a **Journey Passport**.
- **Name in calligraphy** — one-time special gift at a big milestone.
- **Wallpapers / posters** — of an ayah they now understand. Downloadable.
- **Certificates** — region complete / journey complete. Printable PDF with the learner's name, emailed.
- **Gifts to give** — some milestones reward something to send to a friend/family (ayah card, free lesson invite).
- **Hudhud Feathers** (streak restores) can also be gifts — see 3.7.

**Earned by:** completing specific levels/regions, challenges, and good app behaviour (consistency, returning, practising properly).

**Where they live:** an in-app **Gift Vault**. Email is only for big ones (certificates, posters).

**Sharing:**
- Every gift has a **Share** button using the native share sheet (WhatsApp, Messenger, Facebook, Instagram, etc.).
- Cards are designed square / story-size, with a small Lisanul Quran mark + link/QR.
- **Kids' accounts:** sharing goes through the parent, or shows first name only — never full name or age.
- **Never pushy:** no "share to unlock", no "share to keep your streak".
- **Kids' email:** must be a parent's email, collected with consent.

### 3.4 Stories Library

- Real stories from the Quran, seerah, Sahaba, and later Islamic history — motivational, sad, powerful, moving (all of them).
- Also **unlock along the journey** (e.g. reaching the Nile unlocks the story of Musa's mother).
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
  - **Earned only** (region complete, perfect week, helping a friend, etc.). **Never bought.**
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

- **Every** content item (story, ayah card, feelings card, hero story, region pairing) carries its source:
  - Ayahs: surah:ayah + exact Arabic from Tanzil.
  - Hadith: collection + number + grading. **Sahih/hasan only.**
  - Seerah/history: named book or scholar.
- Weak, fabricated, or "viral" stories are rejected by us before review.
- Content status flow: `draft → ready_for_review → published`. Learner app shows **published only**.
- The portal needs a place for alems to review and approve this new content (not just words).

## 5. Visual rules

- **No faces** for prophets or Sahaba. Use scenes, places, silhouettes-free compositions, and Hudhud as narrator.
- Keep the current premium design system (emerald / ivory / gold, Amiri Quran for Arabic, Tiro Bangla / Hind Siliguri for Bangla).
- Fun and "superfun" through animation, Hudhud's reactions and celebrations — not through cheap visuals.

## 6. Not in scope right now

- Pronunciation scoring (on hold; record-and-compare may come later).
- Paid plans / donations (later).
- Public leagues for kids (never).

## 7. Backlog ideas (not yet decided — do not build)

Ayah Lens, "Understand your salah" path, placement test, root detective game, daily quests, 2-minute mode, word-of-the-day widget, Ramadan/Jumu'ah events, Arabic letters starter, audio-only commute mode, family circles.

## 8. Build order

**Phase 1 — Journey map**
- Remove units/sections; one continuous path.
- Regions table (name, place, anchor ayahs, theme/colours) + region backgrounds.
- Reorder words into regions by learning order matched to anchor ayahs (backup first). Start at Cave Hira.
- Hudhud walks between levels, flies between regions (cutscene), celebration flight. Placeholder art until real assets arrive.

**Phase 2 — Streak, feathers, gifts**
- Kind streak (one lesson/day, no guilt notifications).
- Hudhud Feathers with the rules in 3.7.
- Gift Vault + gift triggers; ayah cards (words highlighted), region souvenirs + Journey Passport, wallpapers.
- Native share sheet on every gift, with kids' sharing rules.

**Phase 3 — Content systems (stories, feelings jar, heroes)**
- Schema with source fields + `draft → ready_for_review → published` status.
- Portal screens to add/review/publish this content.
- Learner UI: Stories library (+ unlock by region, learned-word highlighting), Feelings Jar, Heroes collection + "You remind me of…" triggers.
- Learner shows published content only; empty states until content is published.

**Phase 4 — Storyline**
- Story chapters per region (unlock on region complete), hidden ending.
- Built so chapter text/art can be added later from the portal.

**Phase 5 — Certificates & email**
- Certificates (PDF with name), name-in-calligraphy gift, posters by email.
- Parent email + consent for kids' accounts.
