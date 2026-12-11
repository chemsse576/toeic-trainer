import * as store from "../store.js";
import { h } from "../ui.js";

// Weekly plan generated from exam date, goal and current estimate. Checks are based on today's real activity.
export function weeklyPlan(s) {
  const box = h("div", { class: "card" }, h("h2", {}, "Plan de révision de la semaine"));
  const lastExam = s.exams.filter(e => e.kind === "exam").slice(-1)[0];
  const estimate = lastExam?.scaled.total ?? s.placement.score ?? null;
  const examDate = s.settings.examDate ? new Date(s.settings.examDate) : null;
  const weeksLeft = examDate ? Math.max(0, Math.ceil((examDate - Date.now()) / (7 * 86400000))) : null;
  const gap = estimate != null ? s.settings.goal - estimate : null;
  let intensity = "normal";
  if (gap != null && weeksLeft != null) { const perWeek = weeksLeft ? gap / weeksLeft : gap; intensity = perWeek > 25 ? "intensif" : perWeek > 10 ? "soutenu" : "normal"; }
  const sessionsPerDay = intensity === "intensif" ? 3 : intensity === "soutenu" ? 2 : 1;
  const summary = [];
  if (estimate != null) summary.push(`Écart à l'objectif : ${gap > 0 ? "+" + gap : gap} points`);
  if (weeksLeft != null) summary.push(`${weeksLeft} semaine${weeksLeft > 1 ? "s" : ""} restante${weeksLeft > 1 ? "s" : ""}`);
  summary.push(`rythme ${intensity} (${sessionsPerDay} série${sessionsPerDay > 1 ? "s" : ""} + vocabulaire par jour)`);
  box.append(h("p", { class: "small muted" }, summary.join(" · ")));
  if (!s.settings.examDate) box.append(h("p", { class: "small" }, h("a", { href: "#/settings" }, "Renseigne la date d'examen et l'objectif"), " pour adapter le plan."));

  // weakest parts drive the plan
  const cutoff = Date.now() - 14 * 86400000;
  const recent = s.attempts.filter(a => a.date > cutoff);
  const acc = {}; for (let p = 1; p <= 7; p++) { const arr = recent.filter(a => a.part === p); acc[p] = arr.length >= 5 ? arr.filter(a => a.correct).length / arr.length : 0.5; }
  const weakParts = [1, 2, 3, 4, 5, 6, 7].sort((a, b) => acc[a] - acc[b]);
  const w1 = weakParts[0], w2 = weakParts[1];
  const weekNo = Math.floor(Date.now() / (7 * 86400000));
  const days = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
  const plan = [
    [`Part 5 + Part 6 (2 séries)`, "vocabulaire"],
    [`Listening : Part 2 + Part 3`, "vocabulaire"],
    [`Part 7 (1 série longue)`, `carnet d'erreurs`],
    [`Point faible : Part ${w1}`, "vocabulaire"],
    [weekNo % 2 ? "Mini-examen 60 min" : "Mini-examen 30 min", "correction détaillée"],
    [`Point faible : Part ${w2} + fiche de grammaire`, "carnet d'erreurs"],
    [weekNo % 2 ? "Examen blanc complet (2 h)" : "Repos ou révision légère du vocabulaire", ""]
  ];
  if (weeksLeft === 1 || weeksLeft === 0) { plan[0][0] = "Examen blanc complet (2 h) + correction"; plan[6][0] = "Veille d'examen : fiches de méthode, pas de nouvel examen"; }
  const todayIdx = (new Date().getDay() + 6) % 7;
  const ul = h("ul", { class: "plan", style: { listStyle: "none", padding: 0, margin: 0 } });
  const doneToday = s.days[store.today()] || 0;
  plan.forEach((p, i) => {
    const isToday = i === todayIdx;
    const li = h("li", { class: isToday && doneToday >= 10 ? "done" : "" }, h("span", { class: "day" }, isToday ? "→ " + days[i] : days[i]), h("span", {}, p[0], p[1] ? h("span", { class: "muted" }, " · " + p[1]) : null));
    ul.append(li);
  });
  box.append(ul);
  return box;
}
