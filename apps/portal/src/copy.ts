import type { Locale } from '@lisanul/shared';

/**
 * What the portal says, in both languages.
 *
 * The people who use this are hafiz and alem who may read Bangla far more
 * comfortably than English, so every label has a Bangla reading and the
 * language is theirs to choose. Nothing here is Quranic content: these are
 * the words of the tool, not of the Quran.
 */

export interface PortalCopy {
  appName: string;
  signIn: string;
  signOut: string;
  email: string;
  password: string;
  signingIn: string;
  signInFailed: string;
  signedInAs: string;
  words: string;
  toReview: string;
  buildingBlocks: string;
  variantForms: string;
  missingTransliteration: string;
  surahNames: string;
  users: string;
  search: string;
  searchHint: string;
  filters: string;
  all: string;
  level: string;
  subject: string;
  status: string;
  reviewed: string;
  notReviewed: string;
  flagged: string;
  subjectConfirmed: string;
  subjectUnconfirmed: string;
  exampleAnotherForm: string;
  noTransliteration: string;
  clear: string;
  results: (shown: number, total: number) => string;
  nothingFound: string;
  loading: string;
  /** Word editor. */
  editWord: string;
  arabic: string;
  root: string;
  wordType: string;
  meaningBn: string;
  meaningEn: string;
  translitBn: string;
  translitEn: string;
  expertNote: string;
  preview: string;
  whySuggested: string;
  confirmSubject: string;
  subjectConfirmedOn: string;
  exampleAyah: string;
  audioReference: string;
  surah: string;
  ayah: string;
  wordPosition: string;
  play: string;
  save: string;
  saving: string;
  saved: string;
  saveFailed: string;
  history: string;
  noHistory: string;
  changedBy: string;
  theImport: string;
  markReviewed: string;
  sendBack: string;
  sendBackReason: string;
  commentRequired: string;
  publish: string;
  unpublish: string;
  deleteForever: string;
  deleteWarning: string;
  cancel: string;
  back: string;
  readOnly: string;
  /** Users page. */
  role: string;
  changeRole: string;
  inviteHint: string;
  /** Surah names page. */
  surahNameHint: string;
  banglaName: string;
  /** The content library: stories, feelings cards and heroes. */
  content: ContentCopy;
}

/**
 * The library's own words.
 *
 * Kept apart from the rest so the shape of the library is readable in one
 * place. None of it is Quranic content: these are the labels of the tool.
 */
export interface ContentCopy {
  library: string;
  stories: string;
  feelingCards: string;
  heroes: string;
  chapters: string;
  newStory: string;
  newCard: string;
  newHero: string;
  newChapter: string;
  draft: string;
  readyForReview: string;
  published: string;
  nothingYet: string;
  startHint: string;
  untitled: string;
  slug: string;
  slugHint: string;
  title: string;
  blurb: string;
  body: string;
  bodyHint: string;
  minutes: string;
  unlockedAt: string;
  openFromStart: string;
  feeling: string;
  heavyFeeling: string;
  arabicText: string;
  arabicHint: string;
  translation: string;
  translationSource: string;
  lesson: string;
  comfort: string;
  name: string;
  era: string;
  eraHint: string;
  trait: string;
  because: string;
  becauseHint: string;
  chapterNumber: string;
  chapterNumberHint: string;
  scene: string;
  openedBy: string;
  openedByHint: string;
  isEnding: string;
  isEndingHint: string;
  traits: Record<string, string>;
  source: string;
  sourceHint: string;
  ayahsInStory: string;
  ayahsHint: string;
  addAyah: string;
  removeAyah: string;
  sendForReview: string;
  comments: string;
  noComments: string;
  addComment: string;
  reviewHint: string;
}

const EN_CONTENT: ContentCopy = {
  library: 'Library',
  stories: 'Stories',
  feelingCards: 'Feelings cards',
  heroes: 'Heroes',
  chapters: 'Hudhud’s journey',
  newStory: 'New story',
  newCard: 'New card',
  newHero: 'New hero',
  newChapter: 'New chapter',
  draft: 'Draft',
  readyForReview: 'Ready for review',
  published: 'Published',
  nothingYet: 'Nothing here yet.',
  startHint: 'Start one, and it stays a draft until an alem has read it.',
  untitled: 'Untitled',
  slug: 'Name in the address',
  slugHint: 'Letters and hyphens. It never changes once learners have it.',
  title: 'Title',
  blurb: 'One line for the shelf',
  body: 'The story',
  bodyHint: 'Leave a blank line between paragraphs. Two or three minutes to read.',
  minutes: 'Minutes to read',
  unlockedAt: 'Unlocked at',
  openFromStart: 'Open from the start',
  feeling: 'Feeling',
  heavyFeeling: 'A heavy feeling: the card points gently to someone to talk to.',
  arabicText: 'Ayah, in Arabic',
  arabicHint: 'From Tanzil, with its full harakat. Paste it; never retype it.',
  translation: 'Meaning',
  translationSource: 'Whose translation',
  lesson: 'The short lesson',
  comfort: 'Something positive',
  name: 'Name',
  era: 'When they lived',
  eraHint: 'In words: a companion of the Prophet, a scholar of Bukhara.',
  trait: 'Remembered for',
  because: 'What Hudhud says',
  becauseHint: 'Your consistency reminds me of ___ during ___',
  chapterNumber: 'Chapter number',
  chapterNumberHint: 'Where this scene comes in Hudhud’s story, from 1',
  scene: 'The scene',
  openedBy: 'Opened by finishing',
  openedByHint: 'The place a learner has to finish before this chapter opens',
  isEnding: 'This is the ending',
  isEndingHint: 'Sealed until the whole journey is walked. There is only one.',
  traits: {
    consistency: 'Consistency',
    patience: 'Patience',
    generosity: 'Generosity',
    returning: 'Coming back',
    learning: 'Learning quickly',
  },
  source: 'Where this came from',
  sourceHint:
    'Name the book, the scholar, or the collection, number and grading. Sahih or hasan only.',
  ayahsInStory: 'Ayahs this story quotes',
  ayahsHint:
    'The words a learner already knows are lit inside these, so paste the Arabic exactly as Tanzil has it.',
  addAyah: 'Add an ayah',
  removeAyah: 'Remove',
  sendForReview: 'Send for review',
  comments: 'Review notes',
  noComments: 'No notes yet.',
  addComment: 'Write a note',
  reviewHint: 'Sending work back has to say what needs fixing.',
};

const EN: PortalCopy = {
  appName: 'Lisanul Quran — Expert Portal',
  signIn: 'Sign in',
  signOut: 'Sign out',
  email: 'Email',
  password: 'Password',
  signingIn: 'Signing in…',
  signInFailed: 'That email and password did not work.',
  signedInAs: 'Signed in as',
  words: 'Words',
  toReview: 'To review',
  buildingBlocks: 'Building blocks',
  variantForms: 'Variant forms',
  missingTransliteration: 'No transliteration',
  surahNames: 'Surah names',
  users: 'Users',
  search: 'Search',
  searchHint: 'Arabic, meaning or transliteration',
  filters: 'Filters',
  all: 'All',
  level: 'Level or group',
  subject: 'Subject',
  status: 'Status',
  reviewed: 'Reviewed by an expert',
  notReviewed: 'Not yet reviewed',
  flagged: 'Flagged for an expert',
  subjectConfirmed: 'Subject confirmed',
  subjectUnconfirmed: 'Subject not confirmed',
  exampleAnotherForm: 'Example shows another form',
  noTransliteration: 'No transliteration',
  clear: 'Clear',
  results: (shown, total) => `${shown} of ${total} words`,
  nothingFound: 'No words match these filters.',
  loading: 'Loading…',
  editWord: 'Edit word',
  arabic: 'Arabic',
  root: 'Root',
  wordType: 'Word type',
  meaningBn: 'Meaning (Bangla)',
  meaningEn: 'Meaning (English)',
  translitBn: 'Transliteration (Bangla)',
  translitEn: 'Transliteration (English)',
  expertNote: 'Note for experts',
  preview: 'What the learner sees',
  whySuggested: 'Why this subject',
  confirmSubject: 'Confirm this subject',
  subjectConfirmedOn: 'Subject confirmed',
  exampleAyah: 'Example ayah',
  audioReference: 'Recitation',
  surah: 'Surah',
  ayah: 'Ayah',
  wordPosition: 'Word',
  play: 'Play',
  save: 'Save',
  saving: 'Saving…',
  saved: 'Saved',
  saveFailed: 'Could not save',
  history: 'Changes',
  noHistory: 'No changes recorded yet.',
  changedBy: 'by',
  theImport: 'the import',
  markReviewed: 'Mark as reviewed',
  sendBack: 'Send back',
  sendBackReason: 'What needs fixing?',
  commentRequired: 'Please say what needs fixing.',
  publish: 'Publish',
  unpublish: 'Unpublish',
  deleteForever: 'Delete permanently',
  deleteWarning: 'This cannot be undone. Unpublishing hides the word from learners and keeps it.',
  cancel: 'Cancel',
  back: 'Back',
  readOnly: 'You can read this word but not change it.',
  role: 'Role',
  changeRole: 'Change role',
  inviteHint:
    'New people are invited from the Supabase dashboard (Authentication → Users → Invite). They appear here once they sign in, as a learner, and you can give them a role.',
  surahNameHint:
    'No source names the surahs in Bangla, so these are empty until an expert writes them. The app shows the Latin name until then.',
  banglaName: 'Bangla name',
  content: EN_CONTENT,
};

const BN_CONTENT: ContentCopy = {
  library: 'লাইব্রেরি',
  stories: 'গল্প',
  feelingCards: 'অনুভূতির কার্ড',
  heroes: 'যাঁদের কথা',
  chapters: 'হুদহুদের যাত্রা',
  newStory: 'নতুন গল্প',
  newCard: 'নতুন কার্ড',
  newHero: 'নতুন নাম',
  newChapter: 'নতুন অধ্যায়',
  draft: 'খসড়া',
  readyForReview: 'পর্যালোচনার জন্য',
  published: 'প্রকাশিত',
  nothingYet: 'এখানে এখনও কিছু নেই।',
  startHint: 'শুরু করুন — আলেম না দেখা পর্যন্ত এটি খসড়াই থাকবে।',
  untitled: 'শিরোনামহীন',
  slug: 'ঠিকানার নাম',
  slugHint: 'ইংরেজি অক্ষর ও হাইফেন। শিক্ষার্থীদের কাছে যাওয়ার পর এটি আর বদলায় না।',
  title: 'শিরোনাম',
  blurb: 'এক লাইনের পরিচয়',
  body: 'গল্পটি',
  bodyHint: 'প্যারার মাঝে একটি খালি লাইন দিন। পড়তে দুই-তিন মিনিট।',
  minutes: 'পড়তে কত মিনিট',
  unlockedAt: 'যেখানে খুলবে',
  openFromStart: 'শুরু থেকেই খোলা',
  feeling: 'অনুভূতি',
  heavyFeeling: 'ভারী অনুভূতি: কার্ডটি কাউকে বলার কথা মৃদুভাবে মনে করিয়ে দেবে।',
  arabicText: 'আয়াত, আরবিতে',
  arabicHint: 'তানজিল থেকে, পূর্ণ হরকতসহ। কপি করে বসান, হাতে লিখবেন না।',
  translation: 'অর্থ',
  translationSource: 'কার অনুবাদ',
  lesson: 'সংক্ষিপ্ত শিক্ষা',
  comfort: 'একটি ইতিবাচক কথা',
  name: 'নাম',
  era: 'কোন সময়ের',
  eraHint: 'কথায়: নবীজির একজন সাহাবি, বুখারার একজন আলেম।',
  trait: 'যে গুণের জন্য',
  because: 'হুদহুদ যা বলবে',
  becauseHint: 'তোমার নিয়মিততা আমাকে ___ এর কথা মনে করিয়ে দেয়, যখন ___',
  chapterNumber: 'অধ্যায় নম্বর',
  chapterNumberHint: 'হুদহুদের গল্পে এই দৃশ্যটি কততম, ১ থেকে',
  scene: 'দৃশ্য',
  openedBy: 'যে জায়গা শেষ করলে খুলবে',
  openedByHint: 'এই অধ্যায় খোলার আগে শিক্ষার্থীকে যে জায়গাটি শেষ করতে হবে',
  isEnding: 'এটিই সমাপ্তি',
  isEndingHint: 'পুরো যাত্রা শেষ না হওয়া পর্যন্ত বন্ধ থাকবে। সমাপ্তি একটিই।',
  traits: {
    consistency: 'নিয়মিততা',
    patience: 'ধৈর্য',
    generosity: 'দানশীলতা',
    returning: 'ফিরে আসা',
    learning: 'দ্রুত শেখা',
  },
  source: 'কোথা থেকে নেওয়া',
  sourceHint: 'বইয়ের নাম, আলেমের নাম, বা সংকলন-নম্বর-মান লিখুন। কেবল সহিহ বা হাসান।',
  ayahsInStory: 'গল্পে যে আয়াতগুলো আছে',
  ayahsHint:
    'শিক্ষার্থীর জানা শব্দগুলো এই আয়াতে জ্বলে উঠবে, তাই আরবিটা তানজিল থেকে হুবহু বসান।',
  addAyah: 'আয়াত যোগ করুন',
  removeAyah: 'সরান',
  sendForReview: 'পর্যালোচনায় পাঠান',
  comments: 'পর্যালোচনার নোট',
  noComments: 'এখনও কোনো নোট নেই।',
  addComment: 'একটি নোট লিখুন',
  reviewHint: 'ফেরত পাঠালে কী ঠিক করতে হবে তা লিখতে হবে।',
};

const BN: PortalCopy = {
  appName: 'লিসানুল কুরআন — বিশেষজ্ঞ পোর্টাল',
  signIn: 'সাইন ইন',
  signOut: 'সাইন আউট',
  email: 'ইমেইল',
  password: 'পাসওয়ার্ড',
  signingIn: 'সাইন ইন হচ্ছে…',
  signInFailed: 'এই ইমেইল ও পাসওয়ার্ড মিলল না।',
  signedInAs: 'সাইন ইন করেছেন',
  words: 'শব্দসমূহ',
  toReview: 'পর্যালোচনার অপেক্ষায়',
  buildingBlocks: 'শব্দের অংশ',
  variantForms: 'একই শব্দের ভিন্ন রূপ',
  missingTransliteration: 'উচ্চারণ নেই',
  surahNames: 'সূরার নাম',
  users: 'ব্যবহারকারী',
  search: 'খুঁজুন',
  searchHint: 'আরবি, অর্থ বা উচ্চারণ',
  filters: 'ফিল্টার',
  all: 'সব',
  level: 'স্তর বা গ্রুপ',
  subject: 'বিষয়',
  status: 'অবস্থা',
  reviewed: 'বিশেষজ্ঞ দেখেছেন',
  notReviewed: 'এখনও দেখা হয়নি',
  flagged: 'বিশেষজ্ঞের জন্য চিহ্নিত',
  subjectConfirmed: 'বিষয় নিশ্চিত',
  subjectUnconfirmed: 'বিষয় নিশ্চিত নয়',
  exampleAnotherForm: 'উদাহরণে অন্য রূপ দেখাচ্ছে',
  noTransliteration: 'উচ্চারণ নেই',
  clear: 'মুছুন',
  results: (shown, total) => `${total} টির মধ্যে ${shown} টি শব্দ`,
  nothingFound: 'এই ফিল্টারে কোনো শব্দ নেই।',
  loading: 'লোড হচ্ছে…',
  editWord: 'শব্দ সম্পাদনা',
  arabic: 'আরবি',
  root: 'মূল',
  wordType: 'শব্দের ধরন',
  meaningBn: 'অর্থ (বাংলা)',
  meaningEn: 'অর্থ (ইংরেজি)',
  translitBn: 'উচ্চারণ (বাংলা)',
  translitEn: 'উচ্চারণ (ইংরেজি)',
  expertNote: 'বিশেষজ্ঞদের জন্য নোট',
  preview: 'শিক্ষার্থী যা দেখবে',
  whySuggested: 'এই বিষয় কেন',
  confirmSubject: 'বিষয়টি নিশ্চিত করুন',
  subjectConfirmedOn: 'বিষয় নিশ্চিত হয়েছে',
  exampleAyah: 'উদাহরণ আয়াত',
  audioReference: 'তিলাওয়াত',
  surah: 'সূরা',
  ayah: 'আয়াত',
  wordPosition: 'শব্দ',
  play: 'শুনুন',
  save: 'সংরক্ষণ',
  saving: 'সংরক্ষণ হচ্ছে…',
  saved: 'সংরক্ষিত',
  saveFailed: 'সংরক্ষণ করা যায়নি',
  history: 'পরিবর্তনসমূহ',
  noHistory: 'এখনও কোনো পরিবর্তন নেই।',
  changedBy: 'করেছেন',
  theImport: 'ইমপোর্ট',
  markReviewed: 'দেখা হয়েছে বলে চিহ্নিত করুন',
  sendBack: 'ফেরত পাঠান',
  sendBackReason: 'কী ঠিক করতে হবে?',
  commentRequired: 'কী ঠিক করতে হবে তা লিখুন।',
  publish: 'প্রকাশ করুন',
  unpublish: 'প্রকাশ বন্ধ করুন',
  deleteForever: 'স্থায়ীভাবে মুছুন',
  deleteWarning: 'এটি ফেরানো যাবে না। প্রকাশ বন্ধ করলে শিক্ষার্থীরা দেখবে না, কিন্তু শব্দটি থেকে যাবে।',
  cancel: 'বাতিল',
  back: 'ফিরে যান',
  readOnly: 'আপনি এই শব্দ দেখতে পারেন, পরিবর্তন করতে পারবেন না।',
  role: 'ভূমিকা',
  changeRole: 'ভূমিকা বদলান',
  inviteHint:
    'নতুন কাউকে Supabase ড্যাশবোর্ড থেকে আমন্ত্রণ জানানো হয় (Authentication → Users → Invite)। তিনি একবার সাইন ইন করলে এখানে শিক্ষার্থী হিসেবে দেখা যাবে, তখন ভূমিকা দেওয়া যাবে।',
  surahNameHint:
    'কোনো উৎসে সূরার বাংলা নাম নেই, তাই বিশেষজ্ঞ না লেখা পর্যন্ত এগুলো খালি। ততক্ষণ অ্যাপ ল্যাটিন নাম দেখায়।',
  banglaName: 'বাংলা নাম',
  content: BN_CONTENT,
};

export function copy(language: Locale): PortalCopy {
  return language === 'bn' ? BN : EN;
}
