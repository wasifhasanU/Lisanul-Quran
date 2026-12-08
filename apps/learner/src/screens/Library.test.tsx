import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type {
  Feeling,
  FeelingCard,
  Hero,
  PublishedChapter,
  PublishedStory,
} from '@lisanul/shared';
import { FIXTURE_WORDS } from '../data/fixtures.ts';

/**
 * The stories shelf, the jar and the heroes collection.
 *
 * Every fixture below stands in for an expert's published writing: the titles
 * and lines are plainly test strings, and the one piece of Arabic is the
 * basmala — a short, well-known phrase used here only so the Quran font has
 * something to render. None of it is lesson content (CLAUDE.md rule 1).
 */

/** A rendering sample, not lesson content. */
const SAMPLE_ARABIC = 'بِسْمِ ٱللَّهِ';

const story = (patch: Partial<PublishedStory>): PublishedStory =>
  ({
    id: patch.slug ?? 'one',
    slug: 'one',
    title_en: 'A story',
    title_bn: 'একটি গল্প',
    blurb_en: 'One line.',
    blurb_bn: 'এক লাইন।',
    body_en: 'The first part.\n\nThe second part.',
    body_bn: 'প্রথম অংশ।',
    minutes: 3,
    region: null,
    sort_order: 1,
    status: 'published',
    story_ayahs: [],
    sources: {},
    ...patch,
  }) as unknown as PublishedStory;

const feeling = (key: string, label: string, heavy = false, order = 1): Feeling =>
  ({ key, label_en: label, label_bn: label, heavy, sort_order: order }) as unknown as Feeling;

const card = (id: string, forFeeling: string): FeelingCard =>
  ({
    id,
    feeling: forFeeling,
    surah: 1,
    ayah: 1,
    arabic_text: SAMPLE_ARABIC,
    translation_en: 'The meaning an expert recorded.',
    translation_bn: 'অর্থ।',
    lesson_en: 'The short lesson.',
    lesson_bn: 'শিক্ষা।',
    comfort_en: 'The kind line at the end.',
    comfort_bn: 'ভালো কথা।',
    sort_order: 1,
    status: 'published',
    sources: {},
  }) as unknown as FeelingCard;

const hero = (slug: string): Hero =>
  ({
    id: slug,
    slug,
    name_en: 'Someone an expert wrote about',
    name_bn: 'কেউ',
    era_en: 'An era, in words',
    era_bn: 'একটি সময়',
    trait: 'consistency',
    because_en: 'The line Hudhud says.',
    because_bn: 'হুদহুদের কথা।',
    body_en: 'Their story, as written.',
    body_bn: 'তাঁর গল্প।',
    sort_order: 1,
    status: 'published',
    sources: {},
  }) as unknown as Hero;


const chapter = (patch: Partial<PublishedChapter>): PublishedChapter =>
  ({
    id: patch.slug ?? 'one',
    slug: 'one',
    number: 1,
    region: null,
    is_ending: false,
    title_en: 'A chapter',
    title_bn: 'একটি অধ্যায়',
    body_en: 'The scene, as written.',
    body_bn: 'দৃশ্য।',
    status: 'published',
    sources: {},
    ...patch,
  }) as unknown as PublishedChapter;

/** What the library holds for one test. Set before rendering. */
const published = {
  stories: [] as PublishedStory[],
  chapters: [] as PublishedChapter[],
  feelings: [] as Feeling[],
  cards: [] as FeelingCard[],
  heroes: [] as Hero[],
};

vi.mock('../data/words.ts', () => ({
  loadPublishedWords: async () => ({
    words: FIXTURE_WORDS,
    source: 'network' as const,
    lastSyncedAt: new Date().toISOString(),
  }),
  loadSurahs: async () => [],
  loadRegions: async () => [],
}));

vi.mock('../data/content.ts', () => ({
  loadStories: async () => published.stories,
  loadChapters: async () => published.chapters,
  loadFeelings: async () => published.feelings,
  loadFeelingCards: async () => published.cards,
  loadHeroes: async () => published.heroes,
}));

const { Stories } = await import('./Stories.tsx');
const { Jar } = await import('./Jar.tsx');
const { Heroes } = await import('./Heroes.tsx');
const { Storyline } = await import('./Storyline.tsx');
const { AppProvider } = await import('../store/app.tsx');
const { db, meetHero, saveSettings } = await import('../store/db.ts');

beforeEach(async () => {
  await Promise.all([
    db.settings.clear(),
    db.stats.clear(),
    db.metHeroes.clear(),
    db.savedCards.clear(),
    db.stories.clear(),
    db.feelings.clear(),
    db.feelingCards.clear(),
    db.heroes.clear(),
    db.chapters.clear(),
  ]);
  await saveSettings({ language: 'en', onboarded: true });
  published.stories = [];
  published.chapters = [];
  published.feelings = [];
  published.cards = [];
  published.heroes = [];
});

const show = (node: React.ReactElement) => render(<AppProvider>{node}</AppProvider>);

describe('the stories shelf', () => {
  it('says plainly that nothing is published yet', async () => {
    show(<Stories onBack={() => undefined} />);
    expect(await screen.findByTestId('stories-empty')).toBeTruthy();
  });

  it('opens a published story and shows what the expert wrote', async () => {
    published.stories = [story({ slug: 'open' })];
    const user = userEvent.setup();
    show(<Stories onBack={() => undefined} />);

    await user.click(await screen.findByTestId('story-open'));
    expect(screen.getByTestId('story-body').textContent).toContain('The first part.');
    expect(screen.getByTestId('story-body').textContent).toContain('The second part.');
  });

  it('shows a story that is still ahead without letting it be read', async () => {
    published.stories = [story({ slug: 'ahead', region: 'nowhere-reached' })];
    show(<Stories onBack={() => undefined} />);

    const row = await screen.findByTestId('story-ahead');
    expect(row.getAttribute('disabled')).not.toBeNull();
    // Still named: seeing there is something waiting is the whole pull.
    expect(row.textContent).toContain('A story');
  });

  it('says when a story has not been written in this language', async () => {
    published.stories = [story({ slug: 'one', body_en: '' })];
    const user = userEvent.setup();
    show(<Stories onBack={() => undefined} />);

    await user.click(await screen.findByTestId('story-one'));
    expect(screen.getByTestId('story-unwritten')).toBeTruthy();
  });
});

describe('the feelings jar', () => {
  it('is open even with nothing published behind it', async () => {
    published.feelings = [feeling('sad', 'Sad')];
    const user = userEvent.setup();
    show(<Jar onBack={() => undefined} />);

    await user.click(await screen.findByTestId('feeling-sad'));
    expect(screen.getByTestId('feeling-empty')).toBeTruthy();
  });

  it('unfolds the card an expert published', async () => {
    published.feelings = [feeling('sad', 'Sad')];
    published.cards = [card('card-1', 'sad')];
    const user = userEvent.setup();
    show(<Jar onBack={() => undefined} />);

    await user.click(await screen.findByTestId('feeling-sad'));
    const card1 = screen.getByTestId('feeling-card');
    expect(card1.textContent).toContain('The meaning an expert recorded.');
    expect(card1.textContent).toContain('The short lesson.');
    expect(card1.textContent).toContain('The kind line at the end.');
  });

  it('points a heavy feeling gently towards someone to talk to', async () => {
    published.feelings = [feeling('sad', 'Sad', true), feeling('happy', 'Happy', false, 2)];
    published.cards = [card('heavy', 'sad'), card('light', 'happy')];
    const user = userEvent.setup();
    show(<Jar onBack={() => undefined} />);

    await user.click(await screen.findByTestId('feeling-sad'));
    expect(screen.getByTestId('heavy-note')).toBeTruthy();

    await user.click(screen.getByTestId('feeling-happy'));
    expect(screen.queryByTestId('heavy-note')).toBeNull();
  });

  it('keeps a card, and lets it go again', async () => {
    published.feelings = [feeling('sad', 'Sad')];
    published.cards = [card('card-1', 'sad')];
    const user = userEvent.setup();
    show(<Jar onBack={() => undefined} />);

    await user.click(await screen.findByTestId('feeling-sad'));
    await user.click(screen.getByTestId('keep-card'));
    expect(await screen.findByText('Kept')).toBeTruthy();
    expect(await db.savedCards.get('card-1')).toBeTruthy();

    await user.click(screen.getByTestId('keep-card'));
    expect(await screen.findByText('Keep')).toBeTruthy();
    expect(await db.savedCards.get('card-1')).toBeUndefined();
  });
});

describe('the heroes collection', () => {
  it('holds nobody until Hudhud has mentioned someone', async () => {
    published.heroes = [hero('someone')];
    show(<Heroes onBack={() => undefined} />);
    expect(await screen.findByTestId('heroes-empty')).toBeTruthy();
  });

  it('keeps the people a learner has been told about', async () => {
    published.heroes = [hero('someone')];
    await meetHero('someone', 'consistency');
    const user = userEvent.setup();
    show(<Heroes onBack={() => undefined} />);

    const row = await screen.findByTestId('hero-someone');
    expect(row.textContent).toContain('Someone an expert wrote about');
    expect(row.textContent).toContain('The line Hudhud says.');

    await user.click(row);
    expect(screen.getByTestId('hero-body').textContent).toContain('Their story, as written.');
  });

  it('leaves out someone whose writing has been withdrawn for review', async () => {
    published.heroes = [];
    await meetHero('withdrawn', 'consistency');
    show(<Heroes onBack={() => undefined} />);
    expect(await screen.findByTestId('heroes-empty')).toBeTruthy();
  });
});

describe('Hudhud’s journey', () => {
  it('says the story is still being written while nothing is published', async () => {
    show(<Storyline onBack={() => undefined} />);
    expect(await screen.findByTestId('storyline-empty')).toBeTruthy();
  });

  it('opens the scene that needs no place behind it', async () => {
    published.chapters = [chapter({ slug: 'opening' })];
    const user = userEvent.setup();
    show(<Storyline onBack={() => undefined} />);

    await user.click(await screen.findByTestId('chapter-opening'));
    expect(screen.getByTestId('chapter-scene').textContent).toContain('The scene, as written.');
  });

  it('keeps a sealed chapter’s title back, because a title gives the scene away', async () => {
    // Nothing has been finished, so a chapter hung on a place is still sealed.
    published.chapters = [chapter({ slug: 'later', number: 2, region: 'hira' })];
    show(<Storyline onBack={() => undefined} />);

    const row = await screen.findByTestId('chapter-later');
    expect(row.getAttribute('disabled')).not.toBeNull();
    expect(row.textContent).not.toContain('A chapter');
    expect(row.textContent).toContain('Still sealed');
  });

  it('names the ending as the ending and nothing more, until the journey is walked', async () => {
    published.chapters = [
      chapter({ slug: 'last', number: 9, is_ending: true, region: 'hira', title_en: 'Home' }),
    ];
    show(<Storyline onBack={() => undefined} />);

    const row = await screen.findByTestId('chapter-last');
    expect(row.textContent).toContain('The ending');
    expect(row.textContent).not.toContain('Home');
    expect(row.getAttribute('disabled')).not.toBeNull();
  });
});
