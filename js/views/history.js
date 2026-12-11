import * as store from "../store.js";
import { h, fmtDateTime, fmtTime } from "../ui.js";
import { renderResults } from "../runner.js";

export function viewHistory(app, id = "") {
  const s = store.get();
  if (id) {
    const ex = s.exams.find(e => e.id === id);
    if (!ex) { app.append(h("p", {}, "Examen introuvable.")); return; }
    app.append(h("p", {}, h("a", { href: "#/history" }, "← Historique")), renderResults(ex));
    return;
  }
  const wrap = h("div", {}, h("h1", {}, "Historique des examens"));
  if (!s.exams.length) wrap.append(h("div", { class: "card" }, h("p", { class: "muted" }, "Aucun examen blanc terminé pour l'instant.")));
  else {
    const t = h("table", { class: "list" }, h("thead", {}, h("tr", {}, h("th", {}, "Date"), h("th", {}, "Type"), h("th", {}, "Questions"), h("th", {}, "Listening"), h("th", {}, "Reading"), h("th", {}, "Total"), h("th", {}, "Durée"), h("th", {}, ""))));
    for (const e of s.exams.slice().reverse()) t.append(h("tr", { class: "clickable", onclick: () => location.hash = "#/history/" + e.id },
      h("td", {}, fmtDateTime(e.date)), h("td", {}, e.title), h("td", {}, `${e.lc + e.rc}/${e.lt + e.rt}`), h("td", {}, e.scaled.listening), h("td", {}, e.scaled.reading), h("td", {}, h("b", {}, e.scaled.total)), h("td", {}, fmtTime(e.durationMs / 1000)),
      h("td", {}, h("button", { class: "btn sm danger", onclick: ev => { ev.stopPropagation(); if (confirm("Supprimer cet examen de l'historique ?")) { store.update(st => { st.exams = st.exams.filter(x => x.id !== e.id); }); location.reload(); } } }, "✕"))));
    wrap.append(h("div", { class: "card" }, t));
  }
  // activity calendar (last 8 weeks)
  const days = []; for (let i = 55; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); const k = d.toISOString().slice(0, 10); days.push({ k, n: s.days[k] || 0 }); }
  const max = Math.max(1, ...days.map(d => d.n));
  const cal = h("div", { style: { display: "grid", gridTemplateColumns: "repeat(14, 1fr)", gap: "4px" } }, days.map(d => h("div", { title: `${d.k} : ${d.n} questions`, style: { height: "18px", borderRadius: "4px", background: d.n ? `rgba(37,99,235,${0.25 + 0.75 * d.n / max})` : "var(--bg)", border: "1px solid var(--border)" } })));
  wrap.append(h("div", { class: "card" }, h("h2", {}, "Activité des 8 dernières semaines"), cal, h("p", { class: "small muted" }, `Série actuelle : ${s.streak.current} jour(s) · record : ${s.streak.best}`)));
  app.append(wrap);
}
