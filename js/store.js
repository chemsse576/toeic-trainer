// Persistent state in localStorage. One key, one JSON blob, saved on every mutation.
const KEY = "toeic-trainer-v1";

const defaults = () => ({
  version: 1,
  settings: { theme: "auto", goal: 800, examDate: null, speed: 1, volume: 0.8, accent: "all", name: "", autoplay: true, dailyGoal: 20 },
  onboarded: false,
  placement: { done: false, score: null, level: null, date: null },
  maxLevel: 400,
  attempts: [],          // {q, item, part, level, tags, correct, choice, ms, date, mode}
  exams: [],             // finished exams
  notebook: {},          // qid -> {streak, added, last, mastered, wrong}
  vocab: {},             // key -> {interval, ease, due, reps}
  streak: { current: 0, best: 0, lastDay: null },
  days: {},              // day -> number of answered questions
  session: null,         // resumable in-progress session
  userItems: [],         // questions added or imported by the user
  seen: {}               // itemId -> last seen timestamp (to vary picks)
});

let state = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaults();
    const parsed = JSON.parse(raw);
    return { ...defaults(), ...parsed, settings: { ...defaults().settings, ...(parsed.settings || {}) } };
  } catch { return defaults(); }
}

export function get() { return state; }
export function save() { localStorage.setItem(KEY, JSON.stringify(state)); }
export function update(fn) { fn(state); save(); return state; }
export function reset() { state = defaults(); save(); }
export function replaceAll(obj) { state = { ...defaults(), ...obj }; save(); }

export const today = () => new Date().toISOString().slice(0, 10);

export function levelForScore(score) {
  if (score == null) return 400;
  if (score >= 850) return 900;
  if (score >= 700) return 800;
  if (score >= 500) return 600;
  return 400;
}

export function recordAttempt(a) {
  update(s => {
    s.attempts.push(a);
    if (s.attempts.length > 20000) s.attempts.splice(0, s.attempts.length - 20000);
    const d = today();
    s.days[d] = (s.days[d] || 0) + 1;
    // streak
    if (s.streak.lastDay !== d) {
      const y = new Date(); y.setDate(y.getDate() - 1);
      const yd = y.toISOString().slice(0, 10);
      s.streak.current = s.streak.lastDay === yd ? s.streak.current + 1 : 1;
      s.streak.lastDay = d;
      s.streak.best = Math.max(s.streak.best, s.streak.current);
    }
    // notebook
    const nb = s.notebook[a.q];
    if (!a.correct) {
      if (nb) { nb.streak = 0; nb.mastered = false; nb.wrong = (nb.wrong || 0) + 1; nb.last = Date.now(); }
      else s.notebook[a.q] = { streak: 0, added: Date.now(), last: Date.now(), mastered: false, wrong: 1 };
    } else if (nb && !nb.mastered) {
      nb.streak += 1; nb.last = Date.now();
      if (nb.streak >= 2) nb.mastered = true;
    }
    if (a.item) s.seen[a.item] = Date.now();
  });
}

export function unlockedLevels() {
  const s = state;
  const levels = [400, 600, 800, 900];
  return levels.filter(l => l <= s.maxLevel);
}

// Unlock the next level when the last 40 practice attempts at the current max level reach 75 %.
export function maybeUnlock() {
  const s = state;
  const order = [400, 600, 800, 900];
  const idx = order.indexOf(s.maxLevel);
  if (idx === order.length - 1) return null;
  const recent = s.attempts.filter(a => a.level === s.maxLevel && a.mode !== "placement").slice(-40);
  if (recent.length >= 40) {
    const acc = recent.filter(a => a.correct).length / recent.length;
    if (acc >= 0.75) { update(st => { st.maxLevel = order[idx + 1]; }); return order[idx + 1]; }
  }
  return null;
}
