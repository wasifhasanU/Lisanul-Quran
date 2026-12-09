/**
 * The journey: the places the path travels through.
 *
 * The course is one continuous walk rather than a list of units, and it goes
 * somewhere — from the cave where the first word of the Quran was read, to
 * the valley of Sheba where a hoopoe brought back news. Each region is a real
 * place named in the Quran or in the seerah, anchored to the ayahs that tell
 * what happened there.
 *
 * What is here is a reference and a palette: the place, the ayahs it is
 * anchored to, and the colours its stretch of the path is drawn in. Not one
 * word of Quranic text is written here. The ayahs are named by number, and
 * their text — and which of our words appear in them — is read from Tanzil
 * and the morphology corpus at import time (CLAUDE.md rule 1).
 *
 * The order is the order a learner travels in, and it opens at Cave Hira,
 * where the first word is اقْرَأْ: read.
 */

/** A range of ayahs within one surah, from `first` to `last` inclusive. */
export interface AyahRange {
  surah: number;
  first: number;
  last: number;
}

export interface Region {
  /** Stable key, used in the database and in the path. */
  key: string;
  /** Which journey this place belongs to, from 1. */
  journey: number;
  /** Where it comes in the journey, from 1. */
  number: number;
  name_en: string;
  name_bn: string;
  /** What happened here, in one line, for the region's card. */
  about_en: string;
  about_bn: string;
  /** The ayahs that tell it. Their words are what the region teaches. */
  anchors: AyahRange[];
  /** The region's own colouring, over the emerald night of the path. */
  theme: {
    /** The glow behind the top of the region. */
    glow: string;
    /** The ground the path is drawn on. */
    ground: string;
    /** A single accent, used sparingly beside the gold. */
    accent: string;
  };
}

const range = (surah: number, first: number, last = first): AyahRange => ({ surah, first, last });

export const REGIONS: Region[] = [
  {
    key: 'hira',
    journey: 1,
    number: 1,
    name_en: 'Cave Hira',
    name_bn: 'হেরা গুহা',
    about_en: 'Where the first words of the Quran were given: read.',
    about_bn: 'যেখানে কুরআনের প্রথম বাণী নাজিল হয়: পড়ো।',
    anchors: [range(96, 1, 5)],
    theme: { glow: '#1E4B3A', ground: '#0B241B', accent: '#D9B866' },
  },
  {
    key: 'thawr',
    journey: 1,
    number: 2,
    name_en: 'Cave Thawr',
    name_bn: 'ছাওর গুহা',
    about_en: 'Two in a cave on the way to Madinah: do not grieve.',
    about_bn: 'মদিনার পথে গুহায় দুজন: চিন্তা করো না।',
    anchors: [range(9, 40)],
    theme: { glow: '#1C4436', ground: '#0A2019', accent: '#C9A961' },
  },
  {
    key: 'kaaba',
    journey: 1,
    number: 3,
    name_en: 'The Kaaba, Makkah',
    name_bn: 'কাবা, মক্কা',
    about_en: 'Ibrahim and Ismail raising the foundations of the House.',
    about_bn: 'ইবরাহীম ও ইসমাঈল ঘরের ভিত্তি তুলছেন।',
    anchors: [range(2, 125, 129), range(3, 96, 97)],
    theme: { glow: '#20503C', ground: '#0B241B', accent: '#E0C178' },
  },
  {
    key: 'nile',
    journey: 1,
    number: 4,
    name_en: 'The River Nile',
    name_bn: 'নীল নদ',
    about_en: 'A mother casts her child into the river, and is told not to fear.',
    about_bn: 'এক মা তাঁর শিশুকে নদীতে ভাসিয়ে দেন, ভয় না করতে বলা হয়।',
    anchors: [range(28, 7, 13), range(20, 38, 40)],
    theme: { glow: '#154A47', ground: '#09211F', accent: '#8FC7C2' },
  },
  {
    key: 'tur',
    journey: 1,
    number: 5,
    name_en: 'Mount Tur',
    name_bn: 'তূর পর্বত',
    about_en: 'A fire on the mountainside, and Allah speaks to Musa.',
    about_bn: 'পাহাড়ের পাশে আগুন, আল্লাহ মূসার সাথে কথা বলেন।',
    anchors: [range(20, 9, 16), range(7, 142, 145)],
    theme: { glow: '#3B4030', ground: '#15190F', accent: '#E39A4F' },
  },
  {
    key: 'red-sea',
    journey: 1,
    number: 6,
    name_en: 'The Red Sea',
    name_bn: 'লোহিত সাগর',
    about_en: 'The sea parts, and a people walk through it.',
    about_bn: 'সাগর দ্বিধা হয়ে যায়, একটি জাতি তার মধ্য দিয়ে চলে যায়।',
    anchors: [range(2, 49, 50), range(26, 60, 68)],
    theme: { glow: '#123F55', ground: '#071C27', accent: '#79B8D1' },
  },
  {
    key: 'well-of-yusuf',
    journey: 1,
    number: 7,
    name_en: 'The Well, and Egypt',
    name_bn: 'কূপ ও মিশর',
    about_en: 'A brother is lowered into a well, and rises to rule a land.',
    about_bn: 'এক ভাইকে কূপে ফেলা হয়, পরে তিনি দেশের ভার পান।',
    anchors: [range(12, 7, 20), range(12, 54, 57)],
    theme: { glow: '#4A3A1E', ground: '#1C1509', accent: '#E8C06B' },
  },
  {
    key: 'judi',
    journey: 1,
    number: 8,
    name_en: 'Mount Judi',
    name_bn: 'জুদি পর্বত',
    about_en: 'The water goes down, and the ark comes to rest.',
    about_bn: 'পানি নেমে যায়, নৌকা স্থির হয়।',
    anchors: [range(11, 36, 44)],
    theme: { glow: '#1B4440', ground: '#0A1F1D', accent: '#9CC4B4' },
  },
  {
    key: 'cave-of-the-sleepers',
    journey: 1,
    number: 9,
    name_en: 'The Cave of the Sleepers',
    name_bn: 'গুহার সঙ্গীরা',
    about_en: 'Young men take refuge in a cave, and sleep for years.',
    about_bn: 'কয়েকজন যুবক গুহায় আশ্রয় নেন, বছরের পর বছর ঘুমিয়ে থাকেন।',
    anchors: [range(18, 9, 22)],
    theme: { glow: '#2A3A4A', ground: '#0C151D', accent: '#A9BBD0' },
  },
  {
    key: 'aqsa',
    journey: 1,
    number: 10,
    name_en: 'Masjid al-Aqsa',
    name_bn: 'মসজিদুল আকসা',
    about_en: 'A night journey from the sacred mosque to the farthest one.',
    about_bn: 'মসজিদুল হারাম থেকে সুদূর মসজিদ পর্যন্ত রাতের সফর।',
    anchors: [range(17, 1, 9)],
    theme: { glow: '#2B3B63', ground: '#0B1329', accent: '#A8B4E0' },
  },
  {
    key: 'badr',
    journey: 1,
    number: 11,
    name_en: 'Badr',
    name_bn: 'বদর',
    about_en: 'A small company, outnumbered, and helped.',
    about_bn: 'ছোট একটি দল, সংখ্যায় কম, আর সাহায্যপ্রাপ্ত।',
    anchors: [range(3, 123, 127), range(8, 5, 12)],
    theme: { glow: '#4A2E2E', ground: '#1C0F0F', accent: '#D99A8A' },
  },
  {
    key: 'madinah',
    journey: 1,
    number: 12,
    name_en: 'Madinah',
    name_bn: 'মদিনা',
    about_en: 'The city that took them in, and the believers who shared what they had.',
    about_bn: 'যে শহর তাঁদের আশ্রয় দিল, আর যারা নিজেদের যা ছিল ভাগ করে নিল।',
    anchors: [range(59, 8, 10), range(9, 100, 100)],
    theme: { glow: '#1F4A3E', ground: '#0A211B', accent: '#CFE0C8' },
  },
  {
    key: 'arafah',
    journey: 1,
    number: 13,
    name_en: 'Arafah',
    name_bn: 'আরাফাহ',
    about_en: 'The plain where the pilgrims stand together.',
    about_bn: 'যে ময়দানে হাজিরা একসাথে দাঁড়ান।',
    anchors: [range(2, 197, 203)],
    theme: { glow: '#4A4124', ground: '#1B1709', accent: '#E8D08A' },
  },
  {
    key: 'sheba',
    journey: 1,
    number: 14,
    name_en: 'Sheba',
    name_bn: 'সাবা',
    about_en: 'Where Hudhud himself brought back news of a throne and a sun.',
    about_bn: 'যেখান থেকে হুদহুদ নিজেই এক সিংহাসন ও সূর্যের খবর এনেছিল।',
    anchors: [range(27, 20, 44)],
    theme: { glow: '#3E2A4A', ground: '#170D1C', accent: '#C9A3D9' },
  },
];

/**
 * A journey: one arc of the path, with a beginning and an end.
 *
 * The path is not an endless corridor of places. It is cut into journeys, and
 * a journey goes somewhere and arrives: the first opens in the cave where the
 * first word was read, and closes in the valley of Sheba, which is where
 * Hudhud himself flew home with news of a throne and a sun. A learner who
 * reaches the end of one has finished something, not merely stopped.
 *
 * `opens` and `closes` are pinned: the place a journey starts at and the place
 * it ends at are chosen, not computed. Everything between them is settled by
 * the words — see scripts/seed-import/src/journey.ts — and then frozen, so it
 * never moves under a learner who has already walked it.
 */
export interface Journey {
  number: number;
  name_en: string;
  name_bn: string;
  /** The region this journey opens at. */
  opens: string;
  /** The region it ends at: its finale. */
  closes: string;
}

export const JOURNEYS: Journey[] = [
  {
    number: 1,
    name_en: 'Journey 1',
    name_bn: 'যাত্রা ১',
    opens: 'hira',
    closes: 'sheba',
  },
];

export const REGION_KEYS = REGIONS.map((region) => region.key);

export function journeyByNumber(number: number): Journey | undefined {
  return JOURNEYS.find((journey) => journey.number === number);
}

/** The places of one journey, in the order the path travels through them. */
export function regionsOfJourney(number: number, regions: readonly Region[] = REGIONS): Region[] {
  return regions.filter((region) => region.journey === number).sort((a, b) => a.number - b.number);
}

/** A journey's name in the language being learned. */
export function journeyName(journey: Journey, language: 'bn' | 'en'): string {
  return language === 'bn' ? journey.name_bn : journey.name_en;
}

export function regionByKey(key: string | null | undefined): Region | undefined {
  return REGIONS.find((region) => region.key === key);
}

/** Every ayah a region is anchored to, as `surah:ayah`. */
export function anchorKeys(region: Region): string[] {
  const keys: string[] = [];
  for (const anchor of region.anchors) {
    for (let ayah = anchor.first; ayah <= anchor.last; ayah++) {
      keys.push(`${anchor.surah}:${ayah}`);
    }
  }
  return keys;
}

/** A region's name in the language being learned. */
export function regionName(region: Region, language: 'bn' | 'en'): string {
  return language === 'bn' ? region.name_bn : region.name_en;
}

export function regionAbout(region: Region, language: 'bn' | 'en'): string {
  return language === 'bn' ? region.about_bn : region.about_en;
}
