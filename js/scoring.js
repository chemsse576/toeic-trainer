// Approximate raw -> scaled conversion (ETS does not publish tables; these anchors follow commonly observed conversions).
const L = [[0,5],[10,35],[20,90],[30,145],[40,200],[50,255],[60,310],[70,365],[80,420],[90,475],[96,490],[100,495]];
const R = [[0,5],[10,30],[20,80],[30,130],[40,185],[50,235],[60,285],[70,340],[80,395],[90,450],[97,490],[100,495]];

function interp(table, x) {
  x = Math.max(0, Math.min(100, x));
  for (let i = 1; i < table.length; i++) {
    const [x0, y0] = table[i - 1], [x1, y1] = table[i];
    if (x <= x1) return Math.round((y0 + (y1 - y0) * (x - x0) / (x1 - x0)) / 5) * 5;
  }
  return table[table.length - 1][1];
}
// raw correct and total for the section; result scaled to a 100-question equivalent first.
export const listeningScaled = (correct, total) => total ? interp(L, 100 * correct / total) : 0;
export const readingScaled = (correct, total) => total ? interp(R, 100 * correct / total) : 0;

export function estimateTotal(lc, lt, rc, rt) {
  const l = listeningScaled(lc, lt), r = readingScaled(rc, rt);
  return { listening: l, reading: r, total: l + r };
}

export function accuracy(attempts) {
  if (!attempts.length) return null;
  return attempts.filter(a => a.correct).length / attempts.length;
}

// Blueprints: number of ITEMS per part (sets for 3/4/6/7). readingMinutes is the Reading timer.
export const BLUEPRINTS = {
  full:   { label: "Examen complet (200 questions, ~2 h)", parts: { 1: 6, 2: 25, 3: 13, 4: 10, 5: 30, 6: 4, 7: { single: 10, double: 2, triple: 3 } }, readingMinutes: 75 },
  mini60: { label: "Mini-examen 60 min (~85 questions)", parts: { 1: 3, 2: 10, 3: 5, 4: 4, 5: 15, 6: 2, 7: { single: 4, double: 1, triple: 1 } }, readingMinutes: 34 },
  mini30: { label: "Mini-examen 30 min (~45 questions)", parts: { 1: 2, 2: 6, 3: 2, 4: 2, 5: 8, 6: 1, 7: { single: 2, double: 1, triple: 0 } }, readingMinutes: 17 },
  placement: { label: "Test de positionnement (~30 questions)", parts: { 1: 2, 2: 5, 3: 1, 4: 1, 5: 8, 6: 1, 7: { single: 2, double: 0, triple: 0 } }, readingMinutes: 15 }
};
