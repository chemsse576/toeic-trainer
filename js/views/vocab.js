import * as store from "../store.js";
import { DB } from "../data.js";
import { h, toast, levelPill } from "../ui.js";
import { review, isDue } from "../srs.js";
import { speakWord } from "../audio.js";

const key = (theme, w) => `${theme}:${w.word}`;

export function viewVocab(app, sub = "") {
  const s = store.get();
  const wrap = h("div");
  const allWords = DB.vocab.flatMap(v => v.words.map(w => ({ ...w, theme: v.theme, themeTitle: v.title })));
  const due = allWords.filter(w => isDue(s.vocab[key(w.theme, w)]));
  const learned = allWords.filter(w => (s.vocab[key(w.theme, w)]?.reps || 0) > 0);
  wrap.append(h("div", { class: "hero" }, h("div", {}, h("h1", {}, "Vocabulaire TOEIC"), h("p", { class: "muted" }, `${allWords.length} mots · ${learned.length} vus · ${due.length} à réviser aujourd'hui (répétition espacée)`)),
    h("div", { class: "row" }, h("button", { class: "btn primary", disabled: !due.length, onclick: () => session(due.slice(0, 20)) }, "Réviser 20 mots dus"))));
  if (!DB.vocab.length) wrap.append(h("div", { class: "card" }, h("p", { class: "muted" }, "Aucune liste de vocabulaire chargée.")));
  const grid = h("div", { class: "grid" });
  for (const v of DB.vocab) {
    const words = v.words.map(w => ({ ...w, theme: v.theme }));
    const d = words.filter(w => isDue(s.vocab[key(v.theme, w)]));
    const seen = words.filter(w => s.vocab[key(v.theme, w)]).length;
    grid.append(h("div", { class: "card" }, h("h3", {}, v.title), h("p", { class: "small muted" }, `${words.length} mots · ${seen} vus · ${d.length} dus`),
      h("div", { class: "bar ok" }, h("i", { style: { width: Math.round(100 * seen / words.length) + "%" } })),
      h("div", { class: "row", style: { marginTop: ".6rem" } }, h("button", { class: "btn sm primary", onclick: () => session(d.length ? d.slice(0, 20) : words.slice(0, 20)) }, d.length ? `Réviser (${Math.min(20, d.length)})` : "Apprendre 20"), h("button", { class: "btn sm", onclick: () => list(v) }, "Liste"))));
  }
  wrap.append(grid);
  const listBox = h("div"); wrap.append(listBox);
  app.append(wrap);

  function list(v) {
    listBox.innerHTML = "";
    const t = h("table", { class: "list" }, h("thead", {}, h("tr", {}, h("th", {}, "Mot"), h("th", {}, ""), h("th", {}, "Traduction"), h("th", {}, "Exemple"), h("th", {}, "Niveau"))));
    for (const w of v.words) t.append(h("tr", {}, h("td", {}, h("b", {}, w.word), " ", h("span", { class: "muted small" }, w.pos)), h("td", {}, h("button", { class: "btn sm", title: "Prononcer", onclick: () => speakWord(w.word) }, "🔊")), h("td", {}, w.fr), h("td", { class: "small muted" }, w.example), h("td", {}, levelPill(w.level || 600))));
    listBox.append(h("div", { class: "card" }, h("h2", {}, v.title), t));
    listBox.scrollIntoView({ behavior: "smooth" });
  }

  function session(words) {
    if (!words.length) return;
    let i = 0, flipped = false; const results = { again: 0, ok: 0 };
    const card = h("div", { class: "card" });
    wrap.innerHTML = ""; wrap.append(card);
    const draw = () => {
      card.innerHTML = "";
      if (i >= words.length) {
        card.append(h("h2", {}, "Session terminée"), h("p", {}, `${results.ok} mots acquis ou en progrès, ${results.again} à revoir bientôt.`), h("a", { class: "btn primary", href: "#/vocab", onclick: e => { e.preventDefault(); location.hash = "#/vocab"; viewVocab(app); } }, "Retour"));
        return;
      }
      const w = words[i];
      card.append(h("div", { class: "row between small muted" }, h("span", {}, `${i + 1}/${words.length} · ${w.themeTitle || w.theme}`), levelPill(w.level || 600)));
      const fc = h("div", { class: "flashcard", onclick: () => { flipped = true; draw(); } },
        h("div", { class: "word" }, w.word), h("div", { class: "pos" }, w.pos),
        flipped ? [h("div", { class: "fr" }, w.fr), h("div", { class: "ex" }, w.example)] : h("div", { class: "muted small" }, "Clique pour voir la traduction"));
      card.append(fc);
      card.append(h("div", { class: "row center", style: { justifyContent: "center", marginTop: ".6rem" } }, h("button", { class: "btn sm", onclick: e => { e.stopPropagation(); speakWord(w.word); } }, "🔊 Prononcer"), h("button", { class: "btn sm", onclick: e => { e.stopPropagation(); speakWord(w.example); } }, "🔊 Exemple")));
      if (flipped) card.append(h("div", { class: "row", style: { justifyContent: "center", marginTop: "1rem" } },
        h("button", { class: "btn danger", onclick: () => grade(0) }, "Encore (1)"), h("button", { class: "btn", onclick: () => grade(1) }, "Difficile (2)"), h("button", { class: "btn primary", onclick: () => grade(2) }, "Bien (3)"), h("button", { class: "btn", onclick: () => grade(3) }, "Facile (4)")));
      function grade(g) {
        store.update(st => { st.vocab[key(w.theme, w)] = review(st.vocab[key(w.theme, w)], g); });
        if (g === 0) { results.again++; words.push(w); } else results.ok++;
        i++; flipped = false; draw();
      }
    };
    const keys = e => { if (!flipped && (e.key === " " || e.key === "Enter")) { flipped = true; draw(); } else if (flipped && "1234".includes(e.key) && e.key.length === 1) { card.querySelectorAll(".row .btn")[Number(e.key) + 1]?.click(); } };
    document.addEventListener("keydown", keys);
    draw();
    return { destroy() { document.removeEventListener("keydown", keys); } };
  }
}
