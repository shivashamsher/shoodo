/** Instant feedback while a change is saving. The database makes the real decision with the same integer math. */
export function computeDay(total: number, completed: number, threshold: number) {
  return {
    pct: total === 0 ? 0 : Math.floor((completed * 100) / total),
    secured: total > 0 && completed * 100 >= threshold * total,
    perfect: total > 0 && completed === total,
    needed: Math.max(0, Math.ceil((threshold * total) / 100) - completed),
  };
}
/** 0 = no tasks, 1 = under half, 2 = half or more, 4 = perfect. Steps 3 and 4 are only reached by days that counted. */
export function heatLevel(d: { total_tasks: number; completion_pct: number; streak_eligible: boolean; is_perfect: boolean } | undefined): 0 | 1 | 2 | 3 | 4 {
  if (!d || d.total_tasks === 0) return 0;
  if (d.is_perfect) return 4;
  if (d.streak_eligible) return 3;
  return d.completion_pct >= 50 ? 2 : 1;
}
