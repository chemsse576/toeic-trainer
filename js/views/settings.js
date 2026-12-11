import * as store from "../store.js";
import { DB, addUserItems, removeUserItem, normalizeItem, PART_NAMES, GRAMMAR_TAGS, THEME_TAGS, label } from "../data.js";
import { h, toast, levelPill } from "../ui.js";

export function viewSettings(app) {
  const s = store.get();
  const wrap = h("div", {}, h("h1", {}, "Réglages"));

  // profile
  const name = h("input", { type: "text", value: s.settings.name, placeholder: "Prénom (optionnel)" });
  const goal = h("input", { type: "number", min: 10, max: 990, step: 5, value: s.settings.goal });
  const daily = h("input", { type: "number", min: 5, max: 200, step: 5, value: s.settings.dailyGoal || 20 });
  const date = h("input", { type: "date", value: s.settings.examDate || "" });
  const speed = h("input", { type: "range", min: "0.7", max: "1.3", step: "0.1", value: s.settings.speed });
  const volume = h("input", { type: "range", min: "0", max: "1", step: "0.05", value: s.settings.volume ?? 0.8 });
  const theme = h("select", {}, [["auto", "Automatique"], ["light", "Clair"], ["dark", "Sombre"]].map(([v, l]) => h("option", { value: v, selected: s.settings.theme === v }, l)));
  const autoplay = h("input", { type: "checkbox", checked: s.settings.autoplay !== false });
  wrap.append(h("div", { class: "card" }, h("h2", {}, "Objectif et profil"),
    h("div", { class: "grid" }, h("label", { class: "field" }, "Prénom", name), h("label", { class: "field" }, "Score visé (/990)", goal), h("label", { class: "field" }, "Objectif quotidien (questions)", daily), h("label", { class: "field" }, "Date d'examen", date), h("label", { class: "field" }, "Thème", theme)),
    h("div", { class: "row", style: { marginTop: ".8rem" } }, h("label", { class: "field" }, "Vitesse audio par défaut", h("div", { class: "row" }, speed, h("span", { id: "spv" }, "×" + s.settings.speed))), h("label", { class: "field" }, "Volume", h("div", { class: "row" }, volume, h("span", { id: "vov" }, Math.round((s.settings.volume ?? 0.8) * 100) + " %"))), h("label", { class: "row small" }, autoplay, " Lancer l'audio automatiquement en entraînement")),
    h("div", { style: { marginTop: ".8rem" } }, h("button", { class: "btn primary", onclick: () => { store.update(st => { st.settings.name = name.value.trim(); st.settings.goal = Number(goal.value) || 800; st.settings.dailyGoal = Number(daily.value) || 20; st.settings.examDate = date.value || null; st.settings.speed = Number(speed.value); st.settings.volume = Number(volume.value); st.settings.theme = theme.value; st.settings.autoplay = autoplay.checked; }); toast("Réglages enregistrés."); location.reload(); } }, "Enregistrer"))));
  speed.oninput = () => wrap.querySelector("#spv").textContent = "×" + speed.value;
  volume.oninput = () => wrap.querySelector("#vov").textContent = Math.round(volume.value * 100) + " %";

  // data export / import
  const file = h("input", { type: "file", accept: "application/json" });
  wrap.append(h("div", { class: "card" }, h("h2", {}, "Sauvegarde de la progression"),
    h("p", { class: "small muted" }, "Tout est stocké dans ce navigateur. Exporte un fichier JSON pour changer d'appareil ou faire une sauvegarde, puis importe-le ailleurs."),
    h("div", { class: "row" }, h("button", { class: "btn", onclick: exportState }, "Exporter la progression"), h("label", { class: "btn" }, "Importer une progression", file),
      h("button", { class: "btn danger", onclick: () => { if (confirm("Effacer toute la progression (scores, carnet, vocabulaire) ? Les questions ajoutées sont conservées.")) { const ui = store.get().userItems; store.reset(); store.update(st => { st.userItems = ui; }); location.reload(); } } }, "Réinitialiser"))));
  file.onchange = async () => {
    const f = file.files[0]; if (!f) return;
    try { const obj = JSON.parse(await f.text()); if (!obj.attempts || !obj.settings) throw new Error("fichier inattendu"); if (confirm("Remplacer la progression actuelle par celle du fichier ?")) { store.replaceAll(obj); location.reload(); } }
    catch (e) { toast("Import impossible : " + e.message); }
  };

  // user questions
  const qfile = h("input", { type: "file", accept: "application/json" });
  const userBox = h("div", { class: "card" }, h("h2", {}, "Mes questions"),
    h("p", { class: "small muted" }, `Ajoute tes propres questions au format de l'appli (voir CONTENT_GUIDE.md) : elles rejoignent la banque d'entraînement. ${s.userItems.length} question(s) personnelle(s) actuellement.`),
    h("div", { class: "row" }, h("label", { class: "btn" }, "Importer un fichier JSON de questions", qfile), h("button", { class: "btn", onclick: () => addForm.hidden = !addForm.hidden }, "Saisir une question")));
  qfile.onchange = async () => {
    const f = qfile.files[0]; if (!f) return;
    try { const obj = JSON.parse(await f.text()); const items = Array.isArray(obj) ? obj : obj.items; if (!Array.isArray(items)) throw new Error("attendu {items:[...]}"); const bad = items.find(it => !it.id || !it.part || !it.level); if (bad) throw new Error("item sans id/part/level"); const n = addUserItems(items); toast(`${n} question(s) ajoutée(s).`); location.reload(); }
    catch (e) { toast("Import impossible : " + e.message); }
  };
  const addForm = buildAddForm(); addForm.hidden = true;
  userBox.append(addForm);
  if (s.userItems.length) {
    const list = h("div", { style: { marginTop: ".8rem" } });
    for (const it of s.userItems) list.append(h("div", { class: "row between small", style: { borderTop: "1px solid var(--border)", padding: ".3rem 0" } }, h("span", {}, levelPill(it.level), " ", PART_NAMES[it.part], " · ", (it.stem || it.questions?.[0]?.stem || it.id).slice(0, 80)), h("button", { class: "btn sm danger", onclick: () => { removeUserItem(it.id); location.reload(); } }, "✕")));
    userBox.append(list);
  }
  wrap.append(userBox);

  wrap.append(h("div", { class: "card" }, h("h2", {}, "À propos"), h("p", { class: "small muted" }, `${DB.items.length} éléments et ${DB.questions.length} questions chargées. Questions originales au format TOEIC ; les questions officielles ETS sont protégées et ne sont pas incluses. Audio généré par synthèse vocale neuronale (fichiers MP3), avec repli sur la voix du navigateur si un fichier manque. Le score est une estimation.`)));
  app.append(wrap);

  function exportState() {
    const blob = new Blob([JSON.stringify(store.get(), null, 1)], { type: "application/json" });
    const a = h("a", { href: URL.createObjectURL(blob), download: `toeic-trainer-progression-${store.today()}.json` }); document.body.append(a); a.click(); a.remove();
  }

  function buildAddForm() {
    const part = h("select", {}, [[5, "Part 5 (phrase à trou)"], [2, "Part 2 (question-réponse, voix du navigateur)"], [7, "Part 7 (texte + 1 question)"]].map(([v, l]) => h("option", { value: v }, l)));
    const level = h("select", {}, [400, 600, 800, 900].map(v => h("option", { value: v }, v)));
    const gtag = h("select", {}, GRAMMAR_TAGS.map(t => h("option", { value: t }, label(t))));
    const theme = h("select", {}, THEME_TAGS.map(t => h("option", { value: t }, label(t))));
    const accent = h("select", {}, ["US", "UK", "AU", "CA"].map(a => h("option", { value: a }, a)));
    const passage = h("textarea", { placeholder: "Texte du passage (Part 7 uniquement)" });
    const stem = h("input", { type: "text", placeholder: "Phrase avec ------- (P5), question entendue (P2) ou question (P7)" });
    const choices = [0, 1, 2, 3].map(i => h("input", { type: "text", placeholder: "Choix " + "ABCD"[i] }));
    const answer = h("select", {}, ["A", "B", "C", "D"].map((l, i) => h("option", { value: i }, l)));
    const expl = h("textarea", { placeholder: "Explication (règle) en français" });
    const trap = h("input", { type: "text", placeholder: "Piège (une phrase)" });
    const form = h("div", { class: "stack", style: { marginTop: "1rem" } },
      h("div", { class: "grid" }, h("label", { class: "field" }, "Partie", part), h("label", { class: "field" }, "Niveau", level), h("label", { class: "field" }, "Grammaire (P5)", gtag), h("label", { class: "field" }, "Thème", theme), h("label", { class: "field" }, "Accent (P2)", accent)),
      passage, stem, h("div", { class: "grid" }, ...choices), h("label", { class: "field" }, "Bonne réponse", answer), expl, trap,
      h("button", { class: "btn primary", onclick: submit }, "Ajouter la question"));
    function submit() {
      const p = Number(part.value); const ch = choices.map(c => c.value.trim()).filter(Boolean);
      if (!stem.value.trim() || ch.length < (p === 2 ? 3 : 4) || !expl.value.trim()) return toast("Remplis l'énoncé, les choix et l'explication.");
      const id = `user-p${p}-${Date.now().toString(36)}`;
      const base = { id, part: p, level: Number(level.value), pool: "practice", tags: p === 5 ? [gtag.value, theme.value] : [theme.value] };
      let item;
      if (p === 5) item = { ...base, stem: stem.value.trim(), choices: ch.slice(0, 4), answer: Number(answer.value), explanation: expl.value.trim(), trap: trap.value.trim() || "—" };
      else if (p === 2) item = { ...base, accent: accent.value, speakers: { q: "W1", r: "M1" }, qtype: "wh-question", stem: stem.value.trim(), choices: ch.slice(0, 3), answer: Math.min(2, Number(answer.value)), explanation: expl.value.trim(), trap: trap.value.trim() || "—" };
      else item = { ...base, passages: [{ type: "text", text: passage.value.trim() }], questions: [{ id: id + "-q1", qtype: "detail", stem: stem.value.trim(), choices: ch.slice(0, 4), answer: Number(answer.value), explanation: expl.value.trim(), trap: trap.value.trim() || "—" }] };
      addUserItems([item]); toast("Question ajoutée."); location.reload();
    }
    return form;
  }
}
