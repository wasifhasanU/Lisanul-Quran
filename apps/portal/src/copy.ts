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
}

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
};

export function copy(language: Locale): PortalCopy {
  return language === 'bn' ? BN : EN;
}
