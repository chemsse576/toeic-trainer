import * as store from "./store.js";
import { loadAll, DB } from "./data.js";
import { h, toast } from "./ui.js";
import { player } from "./audio.js";
import { viewDashboard } from "./views/dashboard.js";
import { viewPractice } from "./views/practice.js";
import { viewExam } from "./views/exam.js";
import { viewNotebook } from "./views/notebook.js";
import { viewVocab } from "./views/vocab.js";
import { viewSheets } from "./views/sheets.js";
import { viewHistory } from "./views/history.js";
import { viewSettings } from "./views/settings.js";
import { viewPlacement } from "./views/placement.js";
import { viewRun } from "./runner.js";
import { viewPodcasts } from "./views/podcasts.js";
import { viewGuide } from "./views/guide.js";

const routes = { "": viewDashboard, practice: viewPractice, exam: viewExam, notebook: viewNotebook, vocab: viewVocab, sheets: viewSheets, history: viewHistory, settings: viewSettings, placement: viewPlacement, run: viewRun, podcasts: viewPodcasts, guide: viewGuide };

export function navigate(path) { location.hash = "#/" + path; }

function applyTheme() {
  const t = store.get().settings.theme;
  const dark = t === "dark" || (t === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
}

let current = null;
async function render() {
  player.stop();
  if (current?.destroy) { try { current.destroy(); } catch {} }
  const hash = location.hash.replace(/^#\/?/, "").split("?")[0];
  const [route, ...rest] = hash.split("/");
  const view = routes[route] || viewDashboard;
  const app = document.getElementById("app");
  app.innerHTML = "";
  document.querySelectorAll("#nav a, #tabbar a").forEach(a => a.classList.toggle("active", a.dataset.route === route));
  document.getElementById("nav").classList.remove("open");
  try {
    current = await view(app, rest.join("/"));
  } catch (e) {
    console.error(e);
    app.append(h("div", { class: "card" }, h("h2", {}, "Erreur"), h("p", {}, String(e.message || e)), h("a", { class: "btn", href: "#/" }, "Retour au tableau de bord")));
  }
  window.scrollTo(0, 0);
}

async function boot() {
  applyTheme();
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme);
  document.getElementById("themeBtn").onclick = () => {
    const cur = document.documentElement.dataset.theme;
    store.update(s => { s.settings.theme = cur === "dark" ? "light" : "dark"; });
    applyTheme();
  };
  document.getElementById("menuBtn").onclick = () => document.getElementById("nav").classList.toggle("open");
  document.getElementById("moreBtn").onclick = () => document.getElementById("nav").classList.toggle("open");
  try {
    await loadAll();
  } catch (e) {
    document.getElementById("app").innerHTML = `<div class="card"><h2>Impossible de charger les données</h2><p>${e.message}</p><p>Lance l'application avec <code>start.bat</code> (serveur local) plutôt qu'en ouvrant le fichier directement.</p></div>`;
    return;
  }
  if (window.speechSynthesis) speechSynthesis.getVoices();
  window.addEventListener("hashchange", render);
  render();
  console.log(`TOEIC Trainer : ${DB.items.length} items, ${DB.questions.length} questions`);
}
boot();
export { toast };
