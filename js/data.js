// Loads all question / vocab / sheet files listed in data/manifest.json and normalises them.
import * as store from "./store.js";

export const DB = { items: [], byId: new Map(), questions: [], qById: new Map(), vocab: [], sheets: [], exams: [], manifest: null };

export const PART_NAMES = {
  1: "Part 1 · Photos", 2: "Part 2 · Questions-réponses", 3: "Part 3 · Conversations", 4: "Part 4 · Annonces",
  5: "Part 5 · Phrases à trous", 6: "Part 6 · Textes à trous", 7: "Part 7 · Compréhension"
};
export const TAG_LABELS = {
  "word-form": "Nature des mots", "verb-tense": "Temps verbaux", "subject-verb-agreement": "Accord sujet-verbe", "prepositions": "Prépositions",
  "conjunctions": "Conjonctions", "pronouns": "Pronoms", "relative-clauses": "Relatives", "vocabulary": "Vocabulaire", "comparatives": "Comparatifs",
  "gerund-infinitive": "Gérondif / infinitif", "modals": "Modaux", "passive": "Passif", "articles-quantifiers": "Articles / quantifieurs", "adverbs": "Adverbes",
  "sentence-insertion": "Insertion de phrase", "connectors": "Connecteurs",
  office: "Bureau", hr: "RH", travel: "Voyage", finance: "Finance", marketing: "Marketing", retail: "Commerce", restaurant: "Restauration",
  "real-estate": "Immobilier", manufacturing: "Industrie", technology: "Technologie", events: "Événements", health: "Santé", transport: "Transport",
  community: "Vie locale", education: "Formation",
  "main-idea": "Idée principale", detail: "Détail", inference: "Inférence", "not-mentioned": "NOT / non mentionné", "vocabulary-in-context": "Mot en contexte",
  intent: "Intention du locuteur", "next-action": "Action suivante", "cross-reference": "Croisement de textes", graphic: "Avec graphique",
  "wh-question": "Question en WH", "yes-no": "Oui / non", tag: "Question tag", choice: "Choix (or)", suggestion: "Suggestion", request: "Demande", statement: "Affirmation", negative: "Question négative"
};
export const GRAMMAR_TAGS = ["word-form","adverbs","verb-tense","subject-verb-agreement","passive","prepositions","conjunctions","connectors","pronouns","relative-clauses","vocabulary","comparatives","gerund-infinitive","modals","articles-quantifiers","sentence-insertion"];
export const THEME_TAGS = ["office","hr","travel","finance","marketing","retail","restaurant","real-estate","manufacturing","technology","events","health","transport","community","education"];
export const label = t => TAG_LABELS[t] || t;

async function fetchJSON(path) {
  const r = await fetch(path, { cache: "no-cache" });
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
  return r.json();
}

export function normalizeItem(raw, source = "builtin") {
  const it = { ...raw, source };
  if ([1, 2, 5].includes(it.part)) {
    it.questions = [{
      id: it.id, stem: it.stem, choices: it.choices, answer: it.answer, explanation: it.explanation, trap: it.trap,
      qtype: it.qtype, tags: it.tags
    }];
  } else {
    it.questions = (it.questions || []).map(q => ({ ...q, tags: q.tags || [] }));
  }
  for (const q of it.questions) { Object.defineProperty(q, "item", { value: it, enumerable: false }); q.part = it.part; q.level = it.level; }
  return it;
}

function addItem(raw, source) {
  if (DB.byId.has(raw.id)) return;
  const it = normalizeItem(raw, source);
  DB.items.push(it); DB.byId.set(it.id, it);
  for (const q of it.questions) { DB.questions.push(q); DB.qById.set(q.id, q); }
}

export async function loadAll() {
  const manifest = await fetchJSON("data/manifest.json");
  DB.manifest = manifest;
  const results = await Promise.allSettled((manifest.questions || []).map(fetchJSON));
  results.forEach((r, i) => {
    if (r.status === "fulfilled") for (const it of r.value.items || []) addItem(it, "builtin");
    else console.warn("Fichier ignoré", manifest.questions[i], r.reason);
  });
  for (const it of store.get().userItems || []) { try { addItem(it, "user"); } catch (e) { console.warn("user item", e); } }
  const vocab = await Promise.allSettled((manifest.vocab || []).map(fetchJSON));
  DB.vocab = vocab.filter(r => r.status === "fulfilled").map(r => r.value);
  const sheets = await Promise.allSettled((manifest.sheets || []).map(fetchJSON));
  DB.sheets = sheets.filter(r => r.status === "fulfilled").map(r => r.value);
  DB.exams = manifest.exams || [];
  DB.audioIndex = new Set();
  try { const idx = await fetchJSON("audio/index.json"); DB.audioIndex = new Set(idx.items || []); } catch { /* no audio generated yet */ }
}

export function addUserItems(items) {
  const added = [];
  store.update(s => {
    for (const raw of items) {
      if (DB.byId.has(raw.id) || s.userItems.some(u => u.id === raw.id)) continue;
      s.userItems.push(raw); added.push(raw);
    }
  });
  for (const raw of added) addItem(raw, "user");
  return added.length;
}

export function removeUserItem(id) {
  store.update(s => { s.userItems = s.userItems.filter(u => u.id !== id); });
  const it = DB.byId.get(id);
  if (it) {
    DB.items = DB.items.filter(x => x.id !== id); DB.byId.delete(id);
    for (const q of it.questions) { DB.qById.delete(q.id); }
    DB.questions = DB.questions.filter(q => q.item.id !== id);
  }
}

// ---------- selection helpers ----------
export function itemsFor({ part, pool = "practice", levels = null, tag = null, qtype = null, accent = null, theme = null, excludeIds = null }) {
  return DB.items.filter(it => {
    if (part && it.part !== part) return false;
    if (pool && (it.pool || "practice") !== pool && !(pool === "practice" && it.source === "user")) return false;
    if (levels && !levels.includes(it.level)) return false;
    if (accent && accent !== "all" && it.part <= 4 && it.accent !== accent) return false;
    if (theme && !(it.tags || []).includes(theme)) return false;
    if (tag) {
      const inItem = (it.tags || []).includes(tag);
      const inQ = it.questions.some(q => (q.tags || []).includes(tag));
      if (!inItem && !inQ) return false;
    }
    if (qtype && !it.questions.some(q => q.qtype === qtype)) return false;
    if (excludeIds && excludeIds.has(it.id)) return false;
    return true;
  });
}

export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Prefer items not seen recently.
export function pickItems(candidates, n) {
  const seen = store.get().seen || {};
  const sorted = shuffle(candidates).sort((a, b) => (seen[a.id] || 0) - (seen[b.id] || 0));
  // take from the least recently seen half, randomised
  const poolSize = Math.max(n, Math.ceil(sorted.length * 0.6));
  return shuffle(sorted.slice(0, poolSize)).slice(0, n);
}

export function pickByQuestionCount(candidates, nQuestions) {
  const out = []; let count = 0;
  for (const it of pickItems(candidates, candidates.length)) {
    if (count >= nQuestions) break;
    out.push(it); count += it.questions.length;
  }
  return out;
}

export function hasAudio(itemId) { return DB.audioIndex?.has(itemId); }
