// Light SM-2 spaced repetition for vocabulary. grade: 0 again, 1 hard, 2 good, 3 easy
export function review(card, grade) {
  const c = { interval: 0, ease: 2.5, reps: 0, due: 0, ...card };
  const day = 86400000;
  if (grade === 0) { c.interval = 0; c.reps = 0; c.ease = Math.max(1.3, c.ease - 0.2); c.due = Date.now() + 10 * 60000; return c; }
  if (c.reps === 0) c.interval = grade === 1 ? 1 : grade === 2 ? 1 : 3;
  else if (c.reps === 1) c.interval = grade === 1 ? 2 : grade === 2 ? 4 : 7;
  else c.interval = Math.round(c.interval * (grade === 1 ? 1.2 : grade === 2 ? c.ease : c.ease * 1.4));
  c.ease = Math.max(1.3, c.ease + (grade === 1 ? -0.15 : grade === 3 ? 0.15 : 0));
  c.reps += 1; c.due = Date.now() + c.interval * day;
  return c;
}
export const isDue = card => !card || (card.due || 0) <= Date.now();
