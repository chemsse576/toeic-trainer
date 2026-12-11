import * as store from "../store.js";
import { DB, itemsFor, pickItems, shuffle } from "../data.js";
import { h, toast, fmtDate } from "../ui.js";
import { BLUEPRINTS } from "../scoring.js";
import { createSession } from "../runner.js";

export function buildExamItems(blueprintKey, pool, levels) {
  const bp = BLUEPRINTS[blueprintKey];
  const out = [];
  const take = (part, n, extra = {}) => {
    const cands = itemsFor({ part, pool, levels: pool === "practice" ? levels : null, ...extra });
    const picked = pool === "practice" ? pickItems(cands, n) : cands.slice(0, n);
    // exam pools are authored in order: keep order; practice: sort by level for a realistic ramp
    const arr = pool === "practice" ? picked.sort((a, b) => a.level - b.level) : picked.sort((a, b) => a.id.localeCompare(b.id));
    out.push(...arr);
    return arr.length;
  };
  for (const p of [1, 2, 3, 4, 5, 6]) take(p, bp.parts[p]);
  const p7 = bp.parts[7];
  const singles = itemsFor({ part: 7, pool, levels: pool === "practice" ? levels : null }).filter(it => it.passages.length === 1);
  const doubles = itemsFor({ part: 7, pool, levels: pool === "practice" ? levels : null }).filter(it => it.passages.length === 2);
  const triples = itemsFor({ part: 7, pool, levels: pool === "practice" ? levels : null }).filter(it => it.passages.length >= 3);
  const pick = (arr, n) => pool === "practice" ? pickItems(arr, n).sort((a, b) => a.level - b.level) : arr.sort((a, b) => a.id.localeCompare(b.id)).slice(0, n);
  out.push(...pick(singles, p7.single), ...pick(doubles, p7.double), ...pick(triples, p7.triple));
  return out;
}

export function viewExam(app) {
  const s = store.get();
  const wrap = h("div");
  wrap.append(h("h1", {}, "Examens blancs"));
  if (s.session && !s.session.finished) wrap.append(h("div", { class: "notice info row between" }, h("span", {}, `Session en cours : ${s.session.title || s.session.kind}. Lancer un nouvel examen l'abandonnera.`), h("a", { class: "btn sm primary", href: "#/run" }, "Reprendre")));

  // authored exams
  const authored = h("div", { class: "card" }, h("h2", {}, "Examens complets"));
  for (const ex of DB.exams) {
    const done = s.exams.filter(e => e.meta?.examId === ex.id);
    const n = itemsFor({ pool: ex.pool }).reduce((a, it) => a + it.questions.length, 0);
    authored.append(h("div", { class: "row between", style: { padding: ".5rem 0", borderBottom: "1px solid var(--border)" } },
      h("div", {}, h("b", {}, ex.title), h("div", { class: "small muted" }, `${n} questions · Listening ≈ 45 min, Reading 75 min` + (done.length ? ` · déjà passé ${done.length} fois (dernier : ${done.slice(-1)[0].scaled.total})` : ""))),
      h("button", { class: "btn primary", onclick: () => launch("full", ex.pool, ex.title, { examId: ex.id }) }, done.length ? "Repasser" : "Commencer")));
  }
  authored.append(h("div", { class: "row between", style: { padding: ".5rem 0" } },
    h("div", {}, h("b", {}, "Examen complet aléatoire"), h("div", { class: "small muted" }, "200 questions tirées de la banque d'entraînement, aux niveaux débloqués (ou moins si la banque est trop petite).")),
    h("button", { class: "btn", onclick: () => launch("full", "practice", "Examen aléatoire") }, "Commencer")));
  wrap.append(authored);

  const mini = h("div", { class: "card" }, h("h2", {}, "Mini-examens"), h("p", { class: "small muted" }, "Mêmes conditions (écoute unique, chrono), format réduit. Score extrapolé sur 990."));
  for (const k of ["mini30", "mini60"]) {
    mini.append(h("div", { class: "row between", style: { padding: ".5rem 0", borderBottom: "1px solid var(--border)" } },
      h("div", {}, h("b", {}, BLUEPRINTS[k].label), h("div", { class: "small muted" }, `Reading : ${BLUEPRINTS[k].readingMinutes} min`)),
      h("button", { class: "btn", onclick: () => launch(k, "practice", BLUEPRINTS[k].label) }, "Commencer")));
  }
  wrap.append(mini);

  wrap.append(h("div", { class: "card" }, h("h2", {}, "Avant de commencer"), h("ul", { class: "small" },
    h("li", {}, "Casque ou enceintes : chaque audio n'est joué qu'une fois, puis la question suivante arrive automatiquement."),
    h("li", {}, "Section Reading : chrono affiché, navigation libre, soumission automatique à la fin du temps."),
    h("li", {}, "Si tu dois t'interrompre, « Abandonner » garde l'examen en pause : il se reprend depuis le tableau de bord."),
    h("li", {}, "Raccourcis : touches A, B, C, D pour répondre, Entrée pour passer à la suite."))));
  app.append(wrap);

  function launch(bpKey, pool, title, meta = {}) {
    if (s.session && !s.session.finished && !confirm("Abandonner la session en cours ?")) return;
    const levels = store.unlockedLevels();
    const lv = levels.length ? levels.concat(levels.includes(900) ? [] : [Math.min(900, levels[levels.length - 1] + 200)]) : [400, 600];
    const items = buildExamItems(bpKey, pool, lv);
    if (items.length < 5) return toast("Pas assez de questions disponibles.");
    createSession({ kind: "exam", items, title, readingMinutes: BLUEPRINTS[bpKey].readingMinutes, meta: { blueprint: bpKey, pool, ...meta } });
    location.hash = "#/run";
  }
}
