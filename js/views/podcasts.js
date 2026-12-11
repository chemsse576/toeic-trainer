import * as store from "../store.js";
import { h, toast, fmtDate, renderQuestion } from "../ui.js";
import { player } from "../audio.js";

let cache = null, quizCache = null;
const fmtDur = d => { if (!d) return ""; if (String(d).includes(":")) return d; const n = Number(d); return n >= 60 ? `${Math.floor(n / 60)} min ${String(n % 60).padStart(2, "0")}` : `${n} s`; };
async function loadFeeds() {
  if (cache) return cache;
  const r = await fetch("data/podcasts.json", { cache: "no-cache" });
  cache = await r.json();
  return cache;
}
async function loadQuizzes() {
  if (quizCache) return quizCache;
  try { const r = await fetch("data/podcast-quiz.json", { cache: "no-cache" }); quizCache = (await r.json()).quizzes; } catch { quizCache = []; }
  return quizCache;
}

export async function viewPodcasts(app, feedId = "") {
  player.stop();
  const [data, quizzes] = await Promise.all([loadFeeds(), loadQuizzes()]);
  const s = store.get();
  const listened = s.podcasts || {};
  const wrap = h("div");
  const feed = data.feeds.find(f => f.id === feedId);
  if (!feed) {
    wrap.append(h("h1", {}, "Labo d'écoute : podcasts BBC Learning English"),
      h("div", { class: "notice info" }, "Vrais locuteurs, vraie vitesse. Les épisodes sont lus en direct depuis les serveurs de la BBC (rien n'est copié) ; chaque page BBC propose la transcription. Objectif : 10 minutes par jour pour habituer l'oreille, en complément des exercices au format TOEIC."),
      h("div", { class: "card" }, h("h2", {}, "Comment s'en servir"), h("ol", { class: "small" },
        h("li", {}, "Première écoute sans transcription, à vitesse normale : note en une phrase de quoi parle l'épisode."),
        h("li", {}, "Si l'épisode porte la mention « Quiz », réponds aux 10 questions de compréhension juste après : c'est l'exercice le plus proche de la Part 4."),
        h("li", {}, "Deuxième écoute avec la transcription ouverte (lien « Page BBC ») : repère les mots que tu n'avais pas captés."),
        h("li", {}, "Ajoute 3 à 5 expressions à ton vocabulaire et coche « écouté ». Reviens dessus une semaine plus tard, sans transcription."))));
    const grid = h("div", { class: "grid" });
    for (const f of data.feeds) {
      const done = f.episodes.filter(e => listened[e.mp3]).length;
      const nq = f.episodes.filter(e => quizzes.some(q => q.page === e.page)).length;
      grid.append(h("div", { class: "card" }, h("div", { class: "row between" }, h("h3", {}, f.title), h("span", { class: "pill gray" }, "niveau " + f.level)),
        h("p", { class: "small" }, f.why), h("p", { class: "small muted" }, `${f.episodes.length} épisodes récents · ${done} écoutés`, nq ? ` · ${nq} avec quiz` : ""),
        h("a", { class: "btn primary sm", href: "#/podcasts/" + f.id }, "Voir les épisodes")));
    }
    wrap.append(grid, h("p", { class: "small muted" }, `Liste mise à jour le ${fmtDate(data.updated)} · pour rafraîchir : node tools/fetch-podcasts.mjs`));
    app.append(wrap); return;
  }
  wrap.append(h("p", {}, h("a", { href: "#/podcasts" }, "← Tous les podcasts")), h("h1", {}, feed.title), h("p", { class: "muted" }, feed.why));
  const playerBox = h("div", { class: "card", id: "podPlayer", hidden: true });
  const quizBox = h("div", { class: "card", hidden: true });
  wrap.append(playerBox, quizBox);
  const list = h("div", { class: "card" });
  for (const e of feed.episodes) {
    const st = listened[e.mp3]; const done = !!st;
    const quiz = quizzes.find(q => q.page === e.page);
    const row = h("div", { class: "row between", style: { padding: ".55rem 0", borderTop: "1px solid var(--border)" } },
      h("div", { style: { flex: "1", minWidth: "220px" } }, h("div", {}, done ? "✅ " : "", h("b", {}, e.title), quiz ? h("span", { class: "pill", style: { marginLeft: ".4rem" } }, st?.quiz ? `Quiz ${st.quiz.score}/${st.quiz.total}` : "Quiz") : null), h("div", { class: "small muted" }, [fmtDur(e.duration), e.date ? fmtDate(e.date) : ""].filter(Boolean).join(" · ")), h("div", { class: "small muted" }, (e.summary || "").split(/Find a transcript|https?:\/\//)[0].trim())),
      h("div", { class: "row" }, h("button", { class: "btn sm primary", onclick: () => play(e, quiz) }, "▶ Écouter"), quiz ? h("button", { class: "btn sm", onclick: () => startQuiz(e, quiz) }, "📝 Quiz") : null, e.page ? h("a", { class: "btn sm", href: e.page, target: "_blank", rel: "noopener" }, "Page BBC (transcription)") : null,
        h("button", { class: "btn sm", onclick: () => { store.update(st => { st.podcasts = st.podcasts || {}; if (st.podcasts[e.mp3]) delete st.podcasts[e.mp3]; else st.podcasts[e.mp3] = { date: Date.now() }; }); app.innerHTML = ""; viewPodcasts(app, feedId); } }, done ? "Non écouté" : "Écouté ✓")));
    list.append(row);
  }
  wrap.append(list);
  app.append(wrap);

  function play(e, quiz) {
    playerBox.hidden = false; playerBox.innerHTML = "";
    const audio = h("audio", { controls: true, src: e.mp3, style: { width: "100%" }, preload: "none" });
    audio.volume = Number(s.settings.volume ?? 0.8);
    const speeds = [0.8, 0.9, 1, 1.1, 1.25];
    const chips = h("div", { class: "chips" }, speeds.map(sp => h("button", { class: "chip " + (sp === 1 ? "active" : ""), onclick: ev => { audio.playbackRate = sp; chips.querySelectorAll(".chip").forEach(c => c.classList.remove("active")); ev.target.classList.add("active"); } }, "×" + sp)));
    playerBox.append(h("h3", {}, e.title), audio, h("div", { class: "row", style: { marginTop: ".5rem" } }, h("span", { class: "small muted" }, "Vitesse"), chips, h("button", { class: "btn sm", onclick: () => { audio.currentTime = Math.max(0, audio.currentTime - 10); } }, "↺ 10 s"), h("button", { class: "btn sm", onclick: () => { audio.currentTime += 10; } }, "10 s ↻"),
      quiz ? h("button", { class: "btn sm primary", onclick: () => startQuiz(e, quiz) }, "📝 Quiz après l'écoute") : null));
    audio.play().catch(() => toast("Clique sur lecture pour démarrer l'audio."));
    playerBox.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function startQuiz(e, quiz) {
    let i = 0, score = 0;
    quizBox.hidden = false;
    const draw = (selected = null) => {
      quizBox.innerHTML = "";
      if (i >= quiz.questions.length) {
        store.update(st => { st.podcasts = st.podcasts || {}; st.podcasts[e.mp3] = { ...(st.podcasts[e.mp3] || {}), date: Date.now(), quiz: { score, total: quiz.questions.length, date: Date.now() } }; });
        const acc = score / quiz.questions.length;
        quizBox.append(h("h2", {}, `Quiz terminé : ${score}/${quiz.questions.length}`),
          h("p", { class: "result-moti" }, acc >= .8 ? "Très bonne compréhension d'un vrai podcast à vitesse normale : la Part 4 ne te fera pas peur." : acc >= .5 ? "Bien. Réécoute avec la transcription pour retrouver les passages des questions ratées." : "Normal pour une première écoute à vitesse réelle. Réécoute à ×0.9 avec la transcription, puis refais le quiz dans une semaine."),
          h("div", { class: "row" }, h("a", { class: "btn", href: quiz.transcript || e.page, target: "_blank", rel: "noopener" }, "Transcription BBC"), h("button", { class: "btn", onclick: () => { i = 0; score = 0; draw(); } }, "Refaire le quiz"), h("button", { class: "btn", onclick: () => { quizBox.hidden = true; app.innerHTML = ""; viewPodcasts(app, feedId); } }, "Fermer")));
        return;
      }
      const q = quiz.questions[i];
      const reveal = selected != null;
      quizBox.append(h("div", {}, h("div", { class: "row between" }, h("h3", {}, `Quiz · ${quiz.title}`), h("span", { class: "small muted" }, `${i + 1}/${quiz.questions.length}`)),
        i === 0 && !reveal ? h("p", { class: "small muted" }, quiz.intro) : null,
        renderQuestion({ ...q, id: "pod-" + i }, { number: i + 1, selected, reveal, onSelect: idx => { if (reveal) return; if (idx === q.answer) score++; draw(idx); } }),
        reveal ? h("div", { class: "row", style: { marginTop: ".6rem" } }, h("button", { class: "btn primary", onclick: () => { i++; draw(); } }, i + 1 < quiz.questions.length ? "Question suivante →" : "Voir le résultat")) : null));
      quizBox.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    draw();
  }
}
