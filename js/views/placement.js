import * as store from "../store.js";
import { h, fmtDate } from "../ui.js";
import { BLUEPRINTS } from "../scoring.js";
import { createSession } from "../runner.js";
import { buildExamItems } from "./exam.js";

export function viewPlacement(app) {
  const s = store.get();
  const card = h("div", { class: "card" },
    h("h1", {}, "Test de positionnement"),
    h("p", {}, "Une trentaine de questions couvrant les 7 parties, à tous les niveaux, en conditions d'examen (écoute unique, chrono de 15 min sur le Reading). À la fin : score estimé sur 990 et niveau de départ."),
    s.placement.done ? h("div", { class: "notice info" }, `Déjà passé le ${fmtDate(s.placement.date)} : ${s.placement.score} / 990, niveau ${s.placement.level === 900 ? "900+" : s.placement.level}. Tu peux le repasser, le meilleur niveau est conservé.`) : null,
    h("p", { class: "small muted" }, "Prévois 20 à 25 minutes au calme avec le son."),
    h("button", { class: "btn primary lg", onclick: start }, s.placement.done ? "Repasser le test" : "Commencer le test"));
  app.append(card);

  function start() {
    if (s.session && !s.session.finished && !confirm("Abandonner la session en cours ?")) return;
    const items = buildExamItems("placement", "practice", [400, 600, 800, 900]);
    createSession({ kind: "placement", items, title: "Test de positionnement", readingMinutes: BLUEPRINTS.placement.readingMinutes, meta: { blueprint: "placement" } });
    location.hash = "#/run";
  }
}
