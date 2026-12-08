import type { Gift } from './gifts.ts';
import { sharedName, type LearnerDetails } from './learner.ts';
import type { Language } from '../data/types.ts';

/**
 * What a certificate says (spec 3.3).
 *
 * Two of them: one for a place finished, one for the whole journey. The words
 * are the app's own — a certificate is not Quranic content and nothing here
 * writes any (CLAUDE.md rule 1).
 *
 * The name on it comes from the device and is written out by `sharedName`, so
 * a child's certificate carries a first name and never a full one (spec 3.3).
 * Where no name has been given the certificate still prints, with the line for
 * the name left to be written in by hand — an honest blank rather than a
 * stand-in.
 */

export interface CertificateText {
  /** "Certificate of completion", and so on. */
  heading: string;
  /** The line above the name. */
  presentedTo: string;
  /** The name, already made safe to show. May be empty. */
  name: string;
  /** What it is for, in a sentence. */
  forWhat: string;
  /** The place, or the whole journey. */
  place: string;
  /** The day it was earned, written out. */
  date: string;
  /** The app's own name at the foot. */
  mark: string;
  /** True for the one at the end of the whole path. */
  whole: boolean;
}

/** Whether this gift is the certificate for the entire journey. */
export function isWholeJourney(gift: Gift): boolean {
  return gift.id === 'certificate-journey';
}

/**
 * What the last certificate is for.
 *
 * It is earned in the last place on the path, but it is not *for* that place,
 * so neither the sheet nor its card in the vault names one.
 */
export function wholeJourneyName(language: Language): string {
  return language === 'bn' ? 'সম্পূর্ণ যাত্রা' : 'The whole journey';
}

export function certificateText({
  gift,
  details,
  language,
  placeName,
  appName,
}: {
  gift: Gift;
  details: LearnerDetails;
  language: Language;
  /** The place's name in the learner's language, where there is one. */
  placeName: string;
  appName: string;
}): CertificateText {
  const bn = language === 'bn';
  const whole = isWholeJourney(gift);

  return {
    heading: whole
      ? bn
        ? 'যাত্রা সম্পূর্ণ'
        : 'The journey, completed'
      : bn
        ? 'সনদপত্র'
        : 'Certificate of completion',
    presentedTo: bn ? 'এই সনদ দেওয়া হলো' : 'Presented to',
    name: sharedName(details),
    forWhat: whole
      ? bn
        ? 'কুরআনের শব্দ শেখার পুরো পথ হেঁটে আসার জন্য'
        : 'for walking the whole path of learning the words of the Quran'
      : bn
        ? 'এই জায়গার সব শব্দ শেখা শেষ করার জন্য'
        : 'for finishing every word of this place',
    place: whole ? wholeJourneyName(language) : placeName,
    date: writtenDate(gift.earnedAt, language),
    mark: appName,
    whole,
  };
}

/**
 * The day, written out in the learner's own language.
 *
 * `toLocaleDateString` is the device's own, so a Bangla certificate reads in
 * Bangla digits and month names without this file knowing any of them.
 */
export function writtenDate(iso: string, language: Language): string {
  const day = new Date(iso);
  if (Number.isNaN(day.getTime())) return '';
  try {
    return day.toLocaleDateString(language === 'bn' ? 'bn-BD' : 'en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return day.toISOString().slice(0, 10);
  }
}

/** The file a saved or emailed certificate is called. */
export function certificateFilename(gift: Gift): string {
  return `${gift.id}.png`;
}
