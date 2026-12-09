/**
 * How a thing the learner can tap is standing, and what that looks like.
 *
 * The whole of the lesson's feedback vocabulary is these two functions, so
 * there is one place to read it and one place to change it:
 *
 * - **Right** — an emerald edge and a wash of mint. Approval.
 * - **Waiting** — gold, which in this app means "here": a word that has been
 *   picked and is looking for its pair.
 * - **Wrong** — dimmed, with the right answer lit beside it. Nothing is red
 *   anywhere in a lesson: being wrong is how learning works, and a lesson is
 *   not a test (spec 2.3).
 */

export type OptionState = 'idle' | 'picked' | 'chosen-right' | 'chosen-wrong' | 'reveal';

export type Answered = { value: string; correct: boolean } | null;

export function optionState(value: string, answer: string, answered: Answered): OptionState {
  if (!answered) return 'idle';
  if (value === answered.value) return answered.correct ? 'chosen-right' : 'chosen-wrong';
  // When the learner was wrong, show them the right one rather than hiding it.
  if (!answered.correct && value === answer) return 'reveal';
  return 'idle';
}

export function borderFor(state: OptionState): string {
  switch (state) {
    case 'chosen-right':
    case 'reveal':
      // Emerald edge, a wash of mint inside: approval, not a traffic light.
      return 'border-[color:var(--night-deep)] bg-green-soft';
    case 'picked':
      // Waiting for its other half: gold, which in this app means "here".
      return 'border-[color:var(--gold)] bg-gold-soft';
    case 'chosen-wrong':
      return 'border-line opacity-60';
    default:
      return 'border-line';
  }
}
