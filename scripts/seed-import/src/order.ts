/**
 * The order the words are taught in.
 *
 * One rule: the commonest words first. That is what makes the Quran open up
 * fastest, and it is the whole of the arrangement now - there are no places
 * on the path any more, so nothing pulls a word out of its turn.
 *
 * The one qualification is that pure frequency is unreadable as a course.
 * The top of the list is almost entirely particles and pronouns, because the
 * commonest forty words of the Quran are nearly all of them, and a lesson of
 * five particles teaches a learner nothing they can picture. So the words go
 * into three streams - particles and pronouns, nouns and the rest, verbs -
 * each in frequency order, and the streams are merged proportionally. Every
 * stretch of the path has something to hold on to, and inside each kind of
 * word the commonest still arrives first.
 */

/** A word, as far as this module is concerned: how common it is, and where it came. */
export interface Orderable {
  import_key: string;
  word_type: string;
  quran_count: number;
  sort_order: number;
}

export function learningOrder<T extends Orderable>(words: readonly T[]): T[] {
  const byFrequency = (a: T, b: T) => b.quran_count - a.quran_count || a.sort_order - b.sort_order;
  const ofType = (...types: string[]) =>
    words.filter((word) => types.includes(word.word_type)).sort(byFrequency);

  return interleave([
    ofType('particle', 'pronoun'),
    ofType('noun', 'other'),
    ofType('verb'),
  ]);
}

/**
 * Several ordered streams merged so none of them bunches up: at every step the
 * stream that is furthest behind, as a share of its own length, goes next. The
 * streams all run out together and each keeps its own order.
 */
export function interleave<T>(streams: ReadonlyArray<readonly T[]>): T[] {
  const cursors = streams.map(() => 0);
  const total = streams.reduce((sum, stream) => sum + stream.length, 0);
  const out: T[] = [];

  while (out.length < total) {
    let pick = -1;
    let furthestBehind = Infinity;
    for (let index = 0; index < streams.length; index++) {
      const stream = streams[index]!;
      if (cursors[index]! >= stream.length) continue;
      const progress = cursors[index]! / stream.length;
      if (progress < furthestBehind) {
        furthestBehind = progress;
        pick = index;
      }
    }
    if (pick < 0) break;
    out.push(streams[pick]![cursors[pick]!]!);
    cursors[pick]! += 1;
  }
  return out;
}
