import * as store from "../store.js";
import { DB, PART_NAMES, label } from "../data.js";
import { h, toast, fmtDate, levelPill, renderQuestion, renderPassages, renderTranscript } from "../ui.js";
import { createSession } from "../runner.js";

export function viewNotebook(app) {
  const s = store.get();
  const entries = Object.entries(s.notebook).map(([qid, n]) => ({ qid, ...n, q: DB.qById.get(qid) })).filter(e => e.q);
  const open = entries.filter(e => !e.mastered).sort((a, b) => (b.wrong || 0) - (a.wrong || 0) || a.last - b.last);
  const mastered = entries.filter(e => e.mastered);
  const wrap = h("div");
  wrap.append(h("div", { class: "hero" }, h("div", {}, h("h1", {}, "Carnet d'erreurs"), h("p", { class: "muted" }, `${open.length} question${open.length > 1 ? "s" : ""} à maîtriser · ${mastered.length} maîtrisée${mastered.length > 1 ? "s" : ""}. Une question est maîtrisée après deux bonnes réponses consécutives.`)),
    h("div", { class: "row" }, h("button", { class: "btn primary", disabled: !open.length, onclick: () => review(open.slice(0, 10)) }, "Réviser 10 erreurs"), h("button", { class: "btn", disabled: open.length < 11, onclick: () => review(open) }, "Tout réviser"))));
  // by part
  const byPart = {};
  for (const e of open) (byPart[e.q.part] = byPart[e.q.part] || []).push(e);
  if (!open.length) wrap.append(h("div", { class: "card" }, h("p", { class: "muted" }, "Rien à revoir. Les questions ratées en entraînement ou en examen arrivent ici automatiquement.")));
  for (const p of Object.keys(byPart).map(Number).sort()) {
    const card = h("div", { class: "card" }, h("div", { class: "row between" }, h("h2", {}, `${PART_NAMES[p]} (${byPart[p].length})`), h("button", { class: "btn sm", onclick: () => review(byPart[p].slice(0, 10)) }, "Réviser cette partie")));
    const list = h("div");
    for (const e of byPart[p].slice(0, 50)) {
      const it = e.q.item;
      const row = h("div", { class: "row between", style: { padding: ".45rem 0", borderTop: "1px solid var(--border)", cursor: "pointer" }, onclick: () => toggle(row, e) },
        h("div", { class: "small" }, levelPill(it.level), " ", h("span", {}, p <= 2 ? (p === 1 ? "Photo " + it.id : it.stem) : e.q.stem)),
        h("div", { class: "small muted" }, `${e.wrong || 1}× raté · série ${e.streak}/2 · ${fmtDate(e.last)}`));
      list.append(row);
    }
    card.append(list);
    wrap.append(card);
  }
  if (mastered.length) wrap.append(h("div", { class: "card" }, h("h2", {}, "Maîtrisées"), h("p", { class: "small muted" }, mastered.map(e => label(e.q.tags?.[0] || e.q.qtype || "")).filter(Boolean).slice(0, 30).join(" · ")),
    h("button", { class: "btn sm", onclick: () => { store.update(st => { for (const e of mastered) delete st.notebook[e.qid]; }); location.reload(); } }, "Vider les maîtrisées")));
  app.append(wrap);

  function toggle(row, e) {
    const next = row.nextElementSibling;
    if (next && next.classList.contains("nb-detail")) { next.remove(); return; }
    const it = e.q.item;
    const d = h("div", { class: "nb-detail", style: { padding: ".5rem 0 1rem" } });
    if (it.part <= 4) d.append(renderTranscript(it), it.part === 1 ? renderPassages(it) : null); else d.append(renderPassages(it));
    d.append(renderQuestion(e.q, { selected: null, reveal: true }));
    row.after(d);
  }
  function review(list) {
    const itemIds = [...new Set(list.map(e => e.q.item.id))];
    const items = itemIds.map(id => DB.byId.get(id));
    createSession({ kind: "notebook", items, title: "Révision du carnet d'erreurs", meta: {} });
    location.hash = "#/run";
  }
}
