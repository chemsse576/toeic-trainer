// Session runner shared by practice, notebook review, placement and exams.
import * as store from "./store.js";
import { DB, PART_NAMES, label } from "./data.js";
import { h, renderPassages, renderQuestion, renderTranscript, fmtTime, toast, levelPill } from "./ui.js";
import { player, stepsFor } from "./audio.js";
import { estimateTotal } from "./scoring.js";

export function createSession({ kind, items, meta = {}, readingMinutes = null, title = "" }) {
  const ids = items.map(it => it.id);
  const listening = ids.filter(id => DB.byId.get(id).part <= 4);
  const s = {
    id: "s" + Date.now().toString(36), kind, title, items: ids, index: 0, answers: {}, revealed: {}, times: {},
    startedAt: Date.now(), meta, listeningCount: listening.length,
    readingRemaining: readingMinutes ? readingMinutes * 60 : null, finished: false, elapsedMs: 0
  };
  store.update(st => { st.session = s; });
  return s;
}

export const immediateFeedback = s => s.kind === "practice" || s.kind === "notebook";

export function viewRun(app) {
  const s = store.get().session;
  if (!s || s.finished) { app.append(h("div", { class: "card" }, h("p", {}, "Aucune session en cours."), h("a", { class: "btn primary", href: "#/" }, "Tableau de bord"))); return; }
  const ctx = { s, app, timer: null, questionStart: Date.now(), autoAdvance: null, destroyed: false };
  renderItem(ctx);
  const keyHandler = e => {
    if (e.target.matches("input,textarea,select")) return;
    const k = e.key.toUpperCase();
    if ("ABCD".includes(k) && k.length === 1) { const btns = app.querySelectorAll(".question:not(.answered) .choice:not(:disabled)"); const i = "ABCD".indexOf(k); if (btns[i]) btns[i].click(); }
    if (e.key === "Enter") { const nx = app.querySelector("#nextBtn:not(:disabled)"); nx?.click(); }
  };
  document.addEventListener("keydown", keyHandler);
  return { destroy() { ctx.destroyed = true; clearInterval(ctx.timer); clearTimeout(ctx.autoAdvance); document.removeEventListener("keydown", keyHandler); persist(ctx); } };
}

function persist(ctx) { store.update(st => { st.session = ctx.s; }); }

function currentItem(s) { return DB.byId.get(s.items[s.index]); }
const isListening = it => it.part <= 4;

function renderItem(ctx) {
  const { s, app } = ctx;
  clearInterval(ctx.timer); clearTimeout(ctx.autoAdvance); player.stop();
  app.innerHTML = "";
  const item = currentItem(s);
  if (!item) { app.append(h("div", { class: "card" }, h("p", {}, "Question introuvable (fichier supprimé ?)."), h("button", { class: "btn", onclick: () => { s.index++; if (s.index >= s.items.length) finish(ctx); else renderItem(ctx); } }, "Passer"))); return; }
  const listening = isListening(item);
  const feedback = immediateFeedback(s);
  const exam = !feedback;
  ctx.questionStart = Date.now();

  // header
  const done = Object.keys(s.answers).length;
  const total = s.items.reduce((a, id) => a + (DB.byId.get(id)?.questions.length || 0), 0);
  const head = h("div", { class: "progress-top" },
    h("span", { class: "pill gray" }, PART_NAMES[item.part]),
    levelPill(item.level),
    h("div", { class: "bar" }, h("i", { style: { width: Math.round(100 * s.index / s.items.length) + "%" } })),
    h("span", { class: "small muted" }, `${s.index + 1}/${s.items.length} · ${done}/${total} rép.`),
    (!listening && s.readingRemaining != null) ? h("span", { class: "timer", id: "timer" }, fmtTime(s.readingRemaining)) : null,
    h("button", { class: "btn sm", onclick: () => quit(ctx) }, exam ? "Abandonner" : "Quitter"));
  app.append(head);

  const left = h("div"), right = h("div");
  const wrap = h("div", { class: "qwrap " + ((item.part >= 6 || item.part === 1 || item.graphic) ? "two" : "") }, left, right);
  const card = h("div", { class: "card" }, wrap);
  app.append(card);

  // left: passages / audio
  if (listening) {
    const status = h("span", { class: "status" }, "Prêt");
    const bar = h("div", { class: "player" }, h("span", { class: "wave" }), status);
    const playBtn = h("button", { class: "btn sm primary", onclick: () => startAudio(ctx, item, bar, status) }, "▶ Écouter");
    bar.append(playBtn);
    if (feedback) bar.append(h("button", { class: "btn sm", onclick: () => startAudio(ctx, item, bar, status, true) }, "↻ Réécouter"));
    const speed = h("input", { type: "range", min: "0.7", max: "1.3", step: "0.1", value: store.get().settings.speed, title: "Vitesse", oninput: e => { store.update(st => { st.settings.speed = Number(e.target.value); }); spLabel.textContent = "×" + e.target.value; } });
    const spLabel = h("span", { class: "small muted" }, "×" + store.get().settings.speed);
    const vol = h("input", { type: "range", min: "0", max: "1", step: "0.05", value: store.get().settings.volume ?? 0.8, title: "Volume", style: { width: "80px" }, oninput: e => { store.update(st => { st.settings.volume = Number(e.target.value); }); player.audio.volume = Number(e.target.value); } });
    bar.append(h("span", { class: "small muted" }, "Vitesse"), speed, spLabel, h("span", { class: "small muted" }, "🔊"), vol, h("span", { class: "pill gray" }, item.accent || ""));
    left.append(bar);
    if (item.part === 1) left.append(h("div", { style: { marginTop: ".8rem" } }, renderPassages(item)));
    else if (item.graphic) left.append(h("div", { style: { marginTop: ".8rem" } }, renderPassages({ ...item, passages: [] })));
    if (exam) left.append(h("p", { class: "small muted", style: { marginTop: ".6rem" } }, "Conditions d'examen : écoute unique, passage automatique à la question suivante, pas de retour en arrière."));
    ctx.audioBar = { bar, status };
    if (exam || store.get().settings.autoplay !== false) setTimeout(() => !ctx.destroyed && startAudio(ctx, item, bar, status), 400);
  } else {
    left.append(renderPassages(item));
  }

  // right: questions
  const qbox = h("div");
  const base = s.items.slice(0, s.index).reduce((a, id) => a + (DB.byId.get(id)?.questions.length || 0), 0);
  item.questions.forEach((q, qi) => {
    const render = () => {
      const selected = s.answers[q.id];
      const reveal = feedback && s.revealed[q.id];
      const node = renderQuestion(q, {
        number: base + qi + 1, selected, reveal,
        hideChoiceText: item.part <= 2,
        onSelect: reveal ? null : (i) => {
          if (feedback && s.revealed[q.id]) return;
          s.answers[q.id] = i;
          s.times[q.id] = (s.times[q.id] || 0) + (Date.now() - ctx.questionStart);
          ctx.questionStart = Date.now();
          if (feedback) { s.revealed[q.id] = true; recordOne(s, q, i); }
          persist(ctx);
          const fresh = render(); node.replaceWith(fresh);
          updateNext();
        }
      });
      if (reveal) node.classList.add("answered");
      return node;
    };
    qbox.append(render());
  });
  right.append(qbox);

  // transcript after all answered (practice only)
  const footer = h("div", { class: "row between", style: { marginTop: "1rem" } });
  const nextBtn = h("button", { class: "btn primary", id: "nextBtn", onclick: () => next(ctx) }, s.index + 1 >= s.items.length ? "Terminer" : "Suivant →");
  const prevBtn = h("button", { class: "btn", onclick: () => { s.index--; persist(ctx); renderItem(ctx); } }, "← Précédent");
  const canGoBack = exam && !listening && s.index > 0 && !isListening(DB.byId.get(s.items[s.index - 1]));
  footer.append(canGoBack ? prevBtn : h("span"));
  const gridWrap = h("div");
  footer.append(h("div", { class: "row" }, nextBtn));
  right.append(footer);
  if (exam && !listening) right.append(h("div", { style: { marginTop: "1rem" } }, renderGrid(ctx)));
  if (exam && listening) nextBtn.textContent = "Passer →";

  function updateNext() {
    const all = item.questions.every(q => s.answers[q.id] != null);
    if (feedback) {
      nextBtn.disabled = !all;
      if (all && listening && !right.querySelector(".transcript")) right.insertBefore(renderTranscript(item), footer);
    }
    if (exam && !listening) { const g = right.querySelector(".qgrid"); if (g) g.replaceWith(renderGrid(ctx)); }
  }
  updateNext();

  // reading timer
  if (!listening && s.readingRemaining != null) {
    let tick = 0;
    ctx.timer = setInterval(() => {
      s.readingRemaining--; tick++;
      const t = document.getElementById("timer");
      if (t) { t.textContent = fmtTime(s.readingRemaining); t.classList.toggle("low", s.readingRemaining < 300); }
      if (tick % 5 === 0) persist(ctx);
      if (s.readingRemaining <= 0) { clearInterval(ctx.timer); toast("Temps écoulé : section Reading terminée."); finish(ctx); }
    }, 1000);
  }
}

function startAudio(ctx, item, bar, status, replay = false) {
  const s = ctx.s;
  const exam = !immediateFeedback(s);
  if (exam && ctx.played && !replay) return;
  if (exam && replay) return;
  ctx.played = true;
  bar.classList.add("playing"); status.textContent = "Lecture…";
  player.onstate = st => {
    if (ctx.destroyed) return;
    if (st === "ended") { bar.classList.remove("playing"); status.textContent = exam ? "Fin de l'audio" : "Terminé"; if (exam) ctx.autoAdvance = setTimeout(() => !ctx.destroyed && next(ctx), 800); }
    if (st === "stopped") bar.classList.remove("playing");
  };
  const gap = item.part <= 2 ? 5000 : 8000;
  player.play(stepsFor(item, exam ? "all" : (item.part <= 2 ? "main" : "all"), { answerGap: exam ? gap : (item.part <= 2 ? 0 : 1500) }));
}

function renderGrid(ctx) {
  const { s } = ctx;
  const grid = h("div", { class: "qgrid" });
  let n = 0;
  s.items.forEach((id, idx) => {
    const it = DB.byId.get(id); if (!it) return;
    for (const q of it.questions) {
      n++;
      if (it.part <= 4) continue;
      const b = h("button", { class: (s.answers[q.id] != null ? "done" : "") + (idx === s.index ? " cur" : ""), onclick: () => { s.index = idx; persist(ctx); renderItem(ctx); } }, n);
      grid.append(b);
    }
  });
  return grid;
}

function recordOne(s, q, choice) {
  const it = q.item;
  store.recordAttempt({ q: q.id, item: it.id, part: it.part, level: it.level, tags: [...(it.tags || []), ...(q.tags || []), q.qtype].filter(Boolean), correct: choice === q.answer, choice, ms: s.times[q.id] || 0, date: Date.now(), mode: s.kind });
}

function next(ctx) {
  const { s } = ctx;
  clearTimeout(ctx.autoAdvance); player.stop(); ctx.played = false;
  if (s.index + 1 >= s.items.length) return finish(ctx);
  const cur = currentItem(s), nxt = DB.byId.get(s.items[s.index + 1]);
  s.index++;
  persist(ctx);
  if (cur && nxt && isListening(cur) && !isListening(nxt) && !immediateFeedback(s)) {
    sectionBreak(ctx);
  } else renderItem(ctx);
}

function sectionBreak(ctx) {
  const { s, app } = ctx;
  app.innerHTML = "";
  app.append(h("div", { class: "card center" },
    h("h2", {}, "Fin de la section Listening"),
    h("p", {}, "La section Reading commence quand tu cliques. Le chrono démarre à ce moment-là", s.readingRemaining ? ` (${fmtTime(s.readingRemaining)}).` : "."),
    h("p", { class: "muted small" }, "Tu pourras naviguer librement entre les questions des Parts 5, 6 et 7."),
    h("button", { class: "btn primary lg", onclick: () => renderItem(ctx) }, "Commencer le Reading")));
}

function quit(ctx) {
  const { s } = ctx;
  const exam = !immediateFeedback(s);
  if (exam) {
    if (!confirm("Abandonner cet examen ? Tu pourras le reprendre depuis le tableau de bord tant que tu n'en commences pas un autre.")) return;
    persist(ctx); location.hash = "#/";
  } else {
    if (Object.keys(s.answers).length === 0) { store.update(st => { st.session = null; }); location.hash = "#/practice"; return; }
    finish(ctx);
  }
}

export function finish(ctx) {
  const { s, app } = ctx;
  clearInterval(ctx.timer); clearTimeout(ctx.autoAdvance); player.stop();
  const feedback = immediateFeedback(s);
  // compute results
  let lc = 0, lt = 0, rc = 0, rt = 0; const perPart = {}; const review = [];
  for (const id of s.items) {
    const it = DB.byId.get(id); if (!it) continue;
    for (const q of it.questions) {
      const a = s.answers[q.id]; const ok = a === q.answer;
      perPart[it.part] = perPart[it.part] || { c: 0, t: 0, ms: 0 };
      perPart[it.part].t++; if (ok) perPart[it.part].c++; perPart[it.part].ms += s.times[q.id] || 0;
      if (it.part <= 4) { lt++; if (ok) lc++; } else { rt++; if (ok) rc++; }
      review.push({ q: q.id, a, ok });
      if (!feedback) recordOne(s, q, a == null ? -1 : a);
    }
  }
  const scaled = estimateTotal(lc, lt, rc, rt);
  const result = { id: s.id, kind: s.kind, title: s.title, date: Date.now(), items: s.items, answers: s.answers, times: s.times, lc, lt, rc, rt, scaled, perPart, durationMs: Date.now() - s.startedAt, meta: s.meta };
  s.finished = true;
  store.update(st => {
    st.session = null;
    if (!feedback) st.exams.push(result);
    if (s.kind === "placement") {
      st.placement = { done: true, score: scaled.total, level: store.levelForScore(scaled.total), date: Date.now() };
      st.maxLevel = Math.max(st.maxLevel, st.placement.level);
    }
    if (s.kind === "exam" && s.meta?.blueprint === "full") st.maxLevel = Math.max(st.maxLevel, store.levelForScore(scaled.total));
  });
  const unlocked = store.maybeUnlock();
  if (unlocked) toast(`Niveau ${unlocked === 900 ? "900+" : unlocked} débloqué !`, 4000);
  app.innerHTML = "";
  app.append(renderResults(result, { fresh: true }));
}

function practiceFeedback(r) {
  const total = r.lt + r.rt, correct = r.lc + r.rc; const acc = total ? correct / total : 0;
  const prev = store.get().exams; // practice series are not stored as exams; compare with attempts history instead
  const part = r.meta?.part; const att = store.get().attempts.filter(a => a.mode === "practice" && (!part || a.part === part));
  const before = att.slice(0, Math.max(0, att.length - total)).slice(-30);
  const prevAcc = before.length >= 10 ? before.filter(a => a.correct).length / before.length : null;
  let msg = acc >= 0.9 ? "Excellent. Si c’était facile, monte d’un niveau." : acc >= 0.7 ? "Bon niveau. Relis les explications des erreurs : c’est là que se gagnent les points." : acc >= 0.5 ? "La moitié : normal au début d’un nouveau niveau. Les erreurs sont dans le carnet, reviens dessus demain." : "Série difficile. Lis la fiche méthode de cette partie et refais une série au niveau en dessous.";
  if (prevAcc != null) { const d = Math.round((acc - prevAcc) * 100); msg += d > 0 ? ` Progression : +${d} points de précision par rapport à tes 30 dernières questions.` : d < 0 ? ` ${d} points par rapport à tes 30 dernières questions : ça arrive, continue.` : " Précision stable par rapport à tes dernières séries."; }
  return h("p", { class: "result-moti" }, msg);
}

export function renderResults(r, { fresh = false } = {}) {
  const wrap = h("div");
  const total = r.lt + r.rt, correct = r.lc + r.rc;
  const isExam = !["practice", "notebook"].includes(r.kind);
  const head = h("div", { class: "card" },
    h("div", { class: "hero" },
      h("div", {}, h("h1", {}, r.title || (isExam ? "Résultat" : "Série terminée")), h("p", { class: "muted" }, `${correct}/${total} bonnes réponses · ${fmtTime(r.durationMs / 1000)}`)),
      isExam ? h("div", { class: "row", style: { gap: "1.5rem" } },
        h("div", { class: "stat" }, h("div", { class: "v" }, r.scaled.listening), h("div", { class: "l" }, "Listening /495")),
        h("div", { class: "stat" }, h("div", { class: "v" }, r.scaled.reading), h("div", { class: "l" }, "Reading /495")),
        h("div", { class: "stat" }, h("div", { class: "v", style: { color: "var(--primary)" } }, r.scaled.total), h("div", { class: "l" }, "Score estimé /990"))) : null),
    !isExam ? practiceFeedback(r) : null,
    isExam && r.kind !== "placement" ? h("p", { class: "small muted" }, (r.lt + r.rt) < 200 ? "Score extrapolé à partir d'un examen partiel : indicatif." : "Estimation : la conversion exacte d'ETS n'est pas publique, compte ± 50 points.") : null,
    r.kind === "placement" ? h("div", { class: "notice info" }, `Niveau conseillé : ${store.levelForScore(r.scaled.total) === 900 ? "900+" : store.levelForScore(r.scaled.total)}. Les niveaux inférieurs sont débloqués, le suivant se débloque à 75 % de réussite sur 40 questions.`) : null);
  wrap.append(head);
  // per part
  const pp = h("div", { class: "card" }, h("h2", {}, "Par partie"));
  for (const p of Object.keys(r.perPart).map(Number).sort()) {
    const v = r.perPart[p]; const acc = v.c / v.t;
    pp.append(h("div", { class: "barrow" }, h("span", {}, PART_NAMES[p].split(" · ")[0]), h("div", { class: "bar " + (acc >= .8 ? "ok" : acc >= .6 ? "warn" : "bad") }, h("i", { style: { width: Math.round(acc * 100) + "%" } })), h("span", { class: "small" }, `${v.c}/${v.t}`)));
  }
  wrap.append(pp);
  // review
  const rev = h("div", { class: "card" }, h("h2", {}, "Correction détaillée"));
  const onlyWrong = h("input", { type: "checkbox", checked: true, onchange: () => draw() });
  rev.append(h("label", { class: "row small" }, onlyWrong, " Afficher seulement les erreurs"));
  const list = h("div"); rev.append(list);
  const draw = () => {
    list.innerHTML = "";
    let n = 0;
    for (const id of r.items) {
      const it = DB.byId.get(id); if (!it) continue;
      const qs = it.questions.map((q, i) => ({ q, n: n + i + 1 })); n += it.questions.length;
      const shown = qs.filter(({ q }) => !onlyWrong.checked || r.answers[q.id] !== q.answer);
      if (!shown.length) continue;
      const box = h("div", { style: { marginTop: "1rem", paddingTop: ".6rem", borderTop: "2px solid var(--border)" } }, h("div", { class: "row small muted" }, PART_NAMES[it.part], levelPill(it.level), it.accent ? h("span", { class: "pill gray" }, it.accent) : null));
      if (it.part <= 4) box.append(renderTranscript(it), it.part === 1 ? renderPassages(it) : (it.graphic ? renderPassages({ ...it, passages: [] }) : null));
      else box.append(renderPassages(it));
      for (const { q, n: num } of shown) box.append(renderQuestion(q, { number: num, selected: r.answers[q.id], reveal: true }));
      list.append(box);
    }
    if (!list.children.length) list.append(h("p", { class: "muted" }, "Aucune erreur. Bravo."));
  };
  draw();
  wrap.append(rev);
  wrap.append(h("div", { class: "row" }, h("a", { class: "btn primary", href: "#/" }, "Tableau de bord"), h("a", { class: "btn", href: isExam ? "#/exam" : "#/practice" }, isExam ? "Examens blancs" : "Nouvelle série"), h("a", { class: "btn", href: "#/notebook" }, "Carnet d'erreurs")));
  return wrap;
}
