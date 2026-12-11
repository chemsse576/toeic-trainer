import * as store from "../store.js";
import { DB, PART_NAMES, GRAMMAR_TAGS, THEME_TAGS, label, itemsFor, pickByQuestionCount } from "../data.js";
import { h, toast, levelPill } from "../ui.js";
import { createSession } from "../runner.js";

const PART_INFO = { 1: ["🖼️", "Décrire une photo"], 2: ["💬", "Répondre du tac au tac"], 3: ["👥", "Suivre une conversation"], 4: ["📢", "Comprendre une annonce"], 5: ["✍️", "Grammaire et vocabulaire"], 6: ["📄", "Texte à compléter"], 7: ["📚", "Lire vite et bien"] };
const QTYPES = { 2: ["wh-question", "yes-no", "tag", "choice", "suggestion", "request", "statement", "negative"], 3: ["main-idea", "detail", "next-action", "intent", "inference", "graphic"], 4: ["main-idea", "detail", "next-action", "intent", "inference", "graphic"], 7: ["main-idea", "detail", "inference", "not-mentioned", "vocabulary-in-context", "sentence-insertion", "intent", "cross-reference"] };

export function viewPractice(app, query = "") {
  const params = new URLSearchParams(query.replace(/^\?/, "") || location.hash.split("?")[1] || "");
  const s = store.get();
  const unlocked = store.unlockedLevels();
  const state = { part: Number(params.get("part")) || 5, level: Number(params.get("level")) || s.maxLevel, tag: params.get("tag") || null, qtype: null, theme: null, accent: s.settings.accent || "all", count: 10 };
  if (!unlocked.includes(state.level)) state.level = s.maxLevel;
  if (state.tag && !GRAMMAR_TAGS.includes(state.tag)) { if (THEME_TAGS.includes(state.tag)) { state.theme = state.tag; } else state.qtype = state.tag; state.tag = null; }
  if (state.tag && ![5, 6].includes(state.part)) state.part = 5;

  const wrap = h("div");
  wrap.append(h("h1", {}, "Entraînement par partie"));
  if (s.session && !s.session.finished) wrap.append(h("div", { class: "notice info row between" }, h("span", {}, "Une session est en cours."), h("a", { class: "btn sm primary", href: "#/run" }, "Reprendre")));
  const card = h("div", { class: "card" });
  wrap.append(card);

  function draw() {
    card.innerHTML = "";
    // parts
    card.append(h("h3", {}, "Partie"));
    card.append(h("div", { class: "chips" }, [1, 2, 3, 4, 5, 6, 7].map(p => h("button", { class: "chip part partcard " + (state.part === p ? "active" : ""), onclick: () => { state.part = p; state.tag = null; state.qtype = null; draw(); } }, h("span", { class: "pi" }, PART_INFO[p][0]), h("span", {}, PART_NAMES[p], h("div", { class: "pd" }, PART_INFO[p][1]))))));
    card.append(h("p", { class: "small muted", style: { marginTop: ".4rem" } }, "Série courte avec correction immédiate : la règle et le piège sont expliqués après chaque réponse. ", h("a", { href: "#/sheets/method-part" + state.part }, "Lire la fiche méthode de cette partie")));
    // levels
    card.append(h("h3", {}, "Niveau"));
    card.append(h("div", { class: "chips" }, [400, 600, 800, 900].map(l => h("button", { class: "chip " + (state.level === l ? "active" : ""), disabled: !unlocked.includes(l), title: unlocked.includes(l) ? "" : "Se débloque à 75 % de réussite sur 40 questions du niveau précédent, ou via un examen blanc", onclick: () => { state.level = l; draw(); } }, l === 900 ? "900+" : l, unlocked.includes(l) ? "" : " 🔒")),
      h("button", { class: "chip " + (state.level === 0 ? "active" : ""), onclick: () => { state.level = 0; draw(); } }, "Tous les niveaux débloqués")));
    // filters
    if ([5, 6].includes(state.part)) {
      card.append(h("h3", {}, "Thème de grammaire"));
      card.append(h("div", { class: "chips" }, h("button", { class: "chip " + (!state.tag ? "active" : ""), onclick: () => { state.tag = null; draw(); } }, "Tous"),
        GRAMMAR_TAGS.filter(t => state.part === 6 || t !== "sentence-insertion").map(t => h("button", { class: "chip " + (state.tag === t ? "active" : ""), onclick: () => { state.tag = t; draw(); } }, label(t)))));
    }
    if (QTYPES[state.part]) {
      card.append(h("h3", {}, "Type de question"));
      card.append(h("div", { class: "chips" }, h("button", { class: "chip " + (!state.qtype ? "active" : ""), onclick: () => { state.qtype = null; draw(); } }, "Tous"),
        QTYPES[state.part].map(t => h("button", { class: "chip " + (state.qtype === t ? "active" : ""), onclick: () => { state.qtype = t; draw(); } }, label(t)))));
    }
    card.append(h("h3", {}, "Thème"));
    card.append(h("div", { class: "chips" }, h("button", { class: "chip " + (!state.theme ? "active" : ""), onclick: () => { state.theme = null; draw(); } }, "Tous"),
      THEME_TAGS.map(t => h("button", { class: "chip " + (state.theme === t ? "active" : ""), onclick: () => { state.theme = t; draw(); } }, label(t)))));
    if (state.part <= 4) {
      card.append(h("h3", {}, "Accent"));
      card.append(h("div", { class: "chips" }, ["all", "US", "UK", "AU", "CA"].map(a => h("button", { class: "chip " + (state.accent === a ? "active" : ""), onclick: () => { state.accent = a; draw(); } }, a === "all" ? "Mixte" : a))));
    }
    // availability
    const levels = state.level ? [state.level] : unlocked;
    const cands = itemsFor({ part: state.part, pool: "practice", levels, tag: state.tag, qtype: state.qtype, theme: state.theme, accent: state.part <= 4 ? state.accent : null });
    const nq = cands.reduce((a, it) => a + it.questions.length, 0);
    card.append(h("p", { class: "small muted", style: { marginTop: "1rem" } }, `${nq} question${nq > 1 ? "s" : ""} disponibles avec ces filtres (${cands.length} éléments).`));
    card.append(h("div", { class: "row" },
      h("label", { class: "field" }, "Longueur de la série", h("select", { onchange: e => state.count = Number(e.target.value) }, [10, 20, 30].map(n => h("option", { value: n, selected: state.count === n }, n + " questions")))),
      h("button", { class: "btn primary lg", disabled: nq === 0, onclick: () => start(cands) }, "Lancer la série")));
  }

  function start(cands) {
    const items = pickByQuestionCount(cands, state.count);
    if (!items.length) return toast("Aucune question pour ces filtres.");
    const session = createSession({ kind: "practice", items, title: `Série ${PART_NAMES[state.part]}`, meta: { part: state.part, level: state.level, tag: state.tag, qtype: state.qtype } });
    location.hash = "#/run";
  }
  draw();
  app.append(wrap);
}
