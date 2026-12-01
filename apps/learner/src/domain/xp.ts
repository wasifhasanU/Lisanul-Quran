/**
 * XP and the daily goal.
 *
 * Deliberately simple and generous: effort is rewarded, mistakes are not
 * punished with negative XP.
 */

export const XP_PER_CORRECT = 10;
export const XP_PER_NEW_WORD = 5;
export const XP_LESSON_COMPLETE = 20;
/** Awarded once per day, the first time the daily goal is met. */
export const XP_DAILY_GOAL = 30;

export interface LessonScore {
  correct: number;
  wrong: number;
  newWords: number;
}

export function lessonXp(score: LessonScore): number {
  return score.correct * XP_PER_CORRECT + score.newWords * XP_PER_NEW_WORD + XP_LESSON_COMPLETE;
}

/** Accuracy as 0..1. A lesson with no answers counts as perfect, not as zero. */
export function accuracy(score: LessonScore): number {
  const total = score.correct + score.wrong;
  return total === 0 ? 1 : score.correct / total;
}

export type DailyGoalMinutes = 5 | 10 | 15;
export const DAILY_GOALS: readonly DailyGoalMinutes[] = [5, 10, 15];

/**
 * The goal is set in minutes but tracked in XP, because XP is what we can
 * actually measure. A minute of study is roughly one short exercise set.
 */
export const XP_PER_GOAL_MINUTE = 20;

export function goalXp(minutes: DailyGoalMinutes): number {
  return minutes * XP_PER_GOAL_MINUTE;
}

/** 0..1 for the daily-goal ring. Caps at 1 so the ring never overflows. */
export function goalProgress(xpToday: number, minutes: DailyGoalMinutes): number {
  const target = goalXp(minutes);
  if (target <= 0) return 1;
  return Math.min(1, xpToday / target);
}

export function goalMet(xpToday: number, minutes: DailyGoalMinutes): boolean {
  return xpToday >= goalXp(minutes);
}
