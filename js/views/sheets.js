import { DB } from "../data.js";
import { h, md } from "../ui.js";

export function viewSheets(app, id = "") {
  const wrap = h("div");
  const sheet = DB.sheets.find(s => s.id === id);
  if (sheet) {
    wrap.append(h("p", {}, h("a", { href: "#/sheets" }, "← Toutes les fiches")));
    wrap.append(h("div", { class: "card md" }, h("h1", {}, sheet.title), h("div", { html: md(sheet.body) })));
    if (sheet.part >= 1 && sheet.part <= 7) wrap.append(h("a", { class: "btn primary", href: `#/practice?part=${sheet.part}` }, `S'entraîner sur la Part ${sheet.part}`));
    app.append(wrap); return;
  }
  wrap.append(h("h1", {}, "Fiches de méthode et de grammaire"));
  const method = DB.sheets.filter(s => s.category === "method").sort((a, b) => (a.part || 99) - (b.part || 99));
  const grammar = DB.sheets.filter(s => s.category === "grammar");
  const block = (title, arr) => h("div", { class: "card" }, h("h2", {}, title), arr.length ? h("div", { class: "stack" }, arr.map(s => h("a", { class: "btn", style: { justifyContent: "flex-start" }, href: "#/sheets/" + s.id }, s.title))) : h("p", { class: "muted" }, "Aucune fiche."));
  wrap.append(h("div", { class: "grid-2" }, block("Méthode par partie", method), block("Grammaire", grammar)));
  app.append(wrap);
}
