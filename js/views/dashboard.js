import * as store from "../store.js";
import { DB, PART_NAMES, label } from "../data.js";
import { h, pct, fmtDate, levelPill, toast } from "../ui.js";
import { accuracy } from "../scoring.js";
import { weeklyPlan } from "./plan.js";
import { computeBadges, motivation } from "../badges.js";

export function viewDashboard(app) {
  const s = store.get();
  const attempts = s.attempts;
  const cutoff = Date.now() - 30 * 86400000;
  const recent = attempts.filter(a => a.date > cutoff);
  const lastExam = s.exams.filter(e => e.kind === "exam").slice(-1)[0];
  const estimate = lastExam?.scaled.total ?? s.placement.score ?? null;
  const wrap = h("div");
  const todayCount = s.days[store.today()] || 0;
  const dailyGoal = s.settings.dailyGoal || 20;
  const nbDue = Object.values(s.notebook).filter(n => !n.mastered).length;
  const vocabDue = Object.values(s.vocab).filter(c => (c.due || 0) <= Date.now()).length;
  const vocabLearned = Object.keys(s.vocab).length;

  if (!s.onboarded) { wrap.append(onboarding()); app.append(wrap); return; }

  // hero: next step
  const examDate = s.settings.examDate ? new Date(s.settings.examDate) : null;
  const daysLeft = examDate ? Math.ceil((examDate - Date.now()) / 86400000) : null;
  const next = nextStep(s, nbDue, vocabDue, recent);
  wrap.append(h("div", { class: "card hero-card" },
    h("div", { class: "hero" },
      h("div", {}, h("h1", {}, s.settings.name ? `Bonjour ${s.settings.name}` : "Tableau de bord"),
        h("p", { class: "hero-sub" }, estimate != null ? `Score estimé ${estimate} / 990 · objectif ${s.settings.goal}` : "Pas encore de score estimé", daysLeft != null ? ` · examen dans ${daysLeft} jour${daysLeft > 1 ? "s" : ""}` : ""),
        h("p", { class: "hero-moti" }, motivation(s, todayCount, dailyGoal))),
      h("div", { class: "ring-wrap" }, ring(todayCount, dailyGoal), h("div", { class: "small center" }, "aujourd'hui"))),
    h("div", { class: "nextstep" }, h("span", { class: "pill" }, "Prochaine étape"), h("span", {}, next.text), h("a", { class: "btn primary sm", href: next.href }, next.cta)),
    s.session && !s.session.finished ? h("div", { class: "row", style: { marginTop: ".6rem" } }, h("a", { class: "btn sm", href: "#/run" }, "↩ Reprendre la session interrompue : " + (s.session.title || ""))) : null));

  // stats
  wrap.append(h("div", { class: "grid stats" },
    stat("🔥 " + s.streak.current, "jours d'affilée", `record ${s.streak.best}`),
    stat(pct(accuracy(recent)), "précision (30 j)", `${recent.length} questions`),
    stat(levelPill(s.maxLevel), "niveau débloqué", s.placement.done ? `positionnement ${s.placement.score}` : h("a", { href: "#/placement" }, "se positionner")),
    stat(nbDue, "erreurs à revoir", h("a", { href: "#/notebook" }, "carnet")),
    stat(vocabDue, "mots à réviser", h("a", { href: "#/vocab" }, "vocabulaire")),
    stat(attempts.length, "questions au total", `${DB.questions.length} disponibles`)));

  // score curve
  const points = [];
  if (s.placement.done) points.push({ date: s.placement.date, v: s.placement.score, l: "Positionnement" });
  for (const e of s.exams.filter(e => e.kind === "exam")) points.push({ date: e.date, v: e.scaled.total, l: e.title });
  wrap.append(h("div", { class: "card" }, h("h2", {}, "Courbe des scores"), points.length ? chart(points, s.settings.goal) : h("p", { class: "muted" }, "Les scores du positionnement et des examens blancs apparaîtront ici. ", h("a", { href: "#/placement" }, "Faire le test de positionnement"), ".")));

  // per part accuracy + weak points
  const byPart = h("div", { class: "card" }, h("h2", {}, "Précision par partie (30 jours)"));
  for (let p = 1; p <= 7; p++) {
    const arr = recent.filter(a => a.part === p);
    const acc = accuracy(arr);
    const avgMs = arr.length ? arr.reduce((x, a) => x + (a.ms || 0), 0) / arr.length : 0;
    byPart.append(h("div", { class: "barrow" }, h("a", { href: `#/practice?part=${p}` }, PART_NAMES[p].split(" · ")[0]),
      h("div", { class: "bar " + (acc == null ? "" : acc >= .8 ? "ok" : acc >= .6 ? "warn" : "bad") }, h("i", { style: { width: Math.round((acc || 0) * 100) + "%" } })),
      h("span", { class: "small muted" }, acc == null ? "–" : `${pct(acc)} · ${Math.round(avgMs / 1000)} s`)));
  }
  byPart.append(h("p", { class: "small muted" }, "Temps moyen par question. Repères : Part 5 ≈ 20 s, Part 6 ≈ 30 s, Part 7 ≈ 60 s."));
  const tagStats = {};
  for (const a of recent) for (const t of a.tags || []) { if (!tagStats[t]) tagStats[t] = { c: 0, t: 0 }; tagStats[t].t++; if (a.correct) tagStats[t].c++; }
  const weak = Object.entries(tagStats).filter(([, v]) => v.t >= 6).map(([k, v]) => ({ k, acc: v.c / v.t, n: v.t })).sort((a, b) => a.acc - b.acc).slice(0, 6);
  const weakBox = h("div", { class: "card" }, h("h2", {}, "Points faibles"));
  if (!weak.length) weakBox.append(h("p", { class: "muted" }, "Après quelques séries, tes thèmes de grammaire et types de question les moins réussis apparaîtront ici, avec un lien direct pour les travailler."));
  for (const w of weak) weakBox.append(h("div", { class: "barrow" }, h("a", { href: `#/practice?tag=${w.k}` }, label(w.k)), h("div", { class: "bar " + (w.acc >= .8 ? "ok" : w.acc >= .6 ? "warn" : "bad") }, h("i", { style: { width: Math.round(w.acc * 100) + "%" } })), h("span", { class: "small muted" }, `${pct(w.acc)} (${w.n})`)));
  wrap.append(h("div", { class: "grid-2" }, byPart, weakBox));

  wrap.append(weeklyPlan(s));

  // badges
  const badges = computeBadges(s, vocabLearned);
  const earned = badges.filter(b => b.done).length;
  wrap.append(h("div", { class: "card" }, h("h2", {}, `Badges · ${earned}/${badges.length}`),
    h("div", { class: "badges" }, badges.map(b => h("div", { class: "badge " + (b.done ? "done" : ""), title: b.desc }, h("div", { class: "bi" }, b.icon), h("div", { class: "bt" }, b.title), h("div", { class: "bd" }, b.desc))))));

  if (s.exams.length) {
    const t = h("table", { class: "list" }, h("thead", {}, h("tr", {}, h("th", {}, "Date"), h("th", {}, "Type"), h("th", {}, "L"), h("th", {}, "R"), h("th", {}, "Total"))));
    for (const e of s.exams.slice(-5).reverse()) t.append(h("tr", { class: "clickable", onclick: () => location.hash = "#/history/" + e.id }, h("td", {}, fmtDate(e.date)), h("td", {}, e.title), h("td", {}, e.scaled.listening), h("td", {}, e.scaled.reading), h("td", {}, h("b", {}, e.scaled.total))));
    wrap.append(h("div", { class: "card" }, h("h2", {}, "Derniers examens"), t, h("p", {}, h("a", { href: "#/history" }, "Tout l'historique"))));
  }
  app.append(wrap);
}

function nextStep(s, nbDue, vocabDue, recent) {
  if (!s.placement.done) return { text: "Estime ton niveau de départ en 25 minutes.", href: "#/placement", cta: "Test de positionnement" };
  const lastExam = s.exams.filter(e => e.kind === "exam").slice(-1)[0];
  const daysSinceExam = lastExam ? (Date.now() - lastExam.date) / 86400000 : 99;
  if (nbDue >= 8) return { text: `${nbDue} erreurs attendent dans le carnet : les revoir rapporte plus que de nouvelles questions.`, href: "#/notebook", cta: "Réviser le carnet" };
  if (daysSinceExam > 14 && s.attempts.length > 60) return { text: "Plus de deux semaines sans examen blanc : vérifie ta progression en conditions réelles.", href: "#/exam", cta: "Examen blanc" };
  const acc = {}; for (let p = 1; p <= 7; p++) { const arr = recent.filter(a => a.part === p); acc[p] = arr.length >= 5 ? arr.filter(a => a.correct).length / arr.length : null; }
  const untested = [1, 2, 3, 4, 5, 6, 7].filter(p => acc[p] == null);
  if (untested.length) return { text: `Tu n'as pas encore travaillé la ${PART_NAMES[untested[0]]} ce mois-ci.`, href: `#/practice?part=${untested[0]}`, cta: "Lancer une série" };
  const weakest = [1, 2, 3, 4, 5, 6, 7].sort((a, b) => acc[a] - acc[b])[0];
  if (vocabDue >= 15) return { text: `${vocabDue} mots sont dus en répétition espacée : 5 minutes suffisent.`, href: "#/vocab", cta: "Réviser le vocabulaire" };
  return { text: `Ta partie la moins réussie est la ${PART_NAMES[weakest]} (${pct(acc[weakest])}).`, href: `#/practice?part=${weakest}`, cta: "Travailler cette partie" };
}

function onboarding() {
  const s = store.get();
  const name = h("input", { type: "text", placeholder: "Ton prénom (optionnel)" });
  const goal = h("select", {}, [600, 700, 750, 800, 850, 900, 950].map(v => h("option", { value: v, selected: v === 800 }, v + " points")));
  const date = h("input", { type: "date" });
  return h("div", { class: "card onboard" },
    h("h1", {}, "Bienvenue sur TOEIC Trainer"),
    h("p", { class: "lead" }, "Un entraîneur complet pour le TOEIC Listening & Reading : questions au format exact de l'examen, correction expliquée, examens blancs chronométrés et suivi de ta progression. Tout reste sur cet appareil."),
    h("div", { class: "steps" },
      step("1", "Positionne-toi", "Un test de 30 questions estime ton score et débloque ton niveau de départ."),
      step("2", "Entraîne-toi par partie", "Des séries de 10 questions avec, à chaque fois, la règle et le piège expliqués."),
      step("3", "Corrige tes erreurs", "Chaque question ratée revient jusqu'à être maîtrisée. Le vocabulaire se révise en répétition espacée."),
      step("4", "Simule l'examen", "Examens blancs en conditions réelles, score estimé sur 990, correction détaillée.")),
    h("h3", {}, "Ton objectif"),
    h("div", { class: "grid" }, h("label", { class: "field" }, "Prénom", name), h("label", { class: "field" }, "Score visé", goal), h("label", { class: "field" }, "Date de l'examen (si connue)", date)),
    h("p", { class: "small muted" }, "Tu pourras modifier tout ça dans Réglages. L'objectif quotidien est de 20 questions : dix minutes par jour."),
    h("div", { class: "row", style: { marginTop: "1rem" } },
      h("button", { class: "btn primary lg", onclick: () => { save(); location.hash = "#/placement"; } }, "Commencer par le test de positionnement"),
      h("button", { class: "btn lg", onclick: () => { save(); location.reload(); } }, "Explorer d'abord")));
  function save() { store.update(st => { st.onboarded = true; st.settings.name = name.value.trim(); st.settings.goal = Number(goal.value); st.settings.examDate = date.value || null; }); }
  function step(n, t, d) { return h("div", { class: "step" }, h("div", { class: "stepn" }, n), h("div", {}, h("b", {}, t), h("div", { class: "small muted" }, d))); }
}

function stat(v, l, sub) { return h("div", { class: "card stat" }, h("div", { class: "v" }, v), h("div", { class: "l" }, l), sub ? h("div", { class: "small muted" }, sub) : null); }

function ring(done, goal) {
  const r = 34, c = 2 * Math.PI * r, p = Math.min(1, done / goal);
  return h("div", { class: "ring", html: `<svg viewBox="0 0 80 80"><circle class="bg" cx="40" cy="40" r="${r}"/><circle class="fg" cx="40" cy="40" r="${r}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}"/><text x="40" y="37" text-anchor="middle" class="big">${done}</text><text x="40" y="52" text-anchor="middle" class="sm">/ ${goal}</text></svg>` });
}

function chart(points, goal) {
  const W = 600, H = 200, pad = 36;
  const xs = points.map((_, i) => pad + (W - 2 * pad) * (points.length === 1 ? 0.5 : i / (points.length - 1)));
  const minV = 10, maxV = 990;
  const Y = v => H - 24 - (H - 48) * ((v - minV) / (maxV - minV));
  let svg = `<svg class="svgchart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">`;
  for (const g of [200, 400, 600, 800, 990]) svg += `<line class="axis" x1="${pad}" x2="${W - pad}" y1="${Y(g)}" y2="${Y(g)}"/><text x="4" y="${Y(g) + 4}">${g}</text>`;
  if (goal) svg += `<line class="goal" x1="${pad}" x2="${W - pad}" y1="${Y(goal)}" y2="${Y(goal)}"/><text x="${W - pad + 2}" y="${Y(goal) + 4}">obj.</text>`;
  svg += `<polyline class="line" points="${points.map((p, i) => `${xs[i]},${Y(p.v)}`).join(" ")}"/>`;
  points.forEach((p, i) => { svg += `<circle class="dot" cx="${xs[i]}" cy="${Y(p.v)}" r="4"><title>${p.l} : ${p.v}</title></circle><text x="${xs[i]}" y="${Y(p.v) - 8}" text-anchor="middle">${p.v}</text><text x="${xs[i]}" y="${H - 6}" text-anchor="middle">${new Date(p.date).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" })}</text>`; });
  svg += "</svg>";
  return h("div", { html: svg });
}
