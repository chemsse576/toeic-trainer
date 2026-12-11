// Validates TOEIC Trainer question files. Usage: node tools/validate.mjs file1.json [file2.json ...]
import { readFileSync } from "node:fs";

const THEMES = new Set(["office","hr","travel","finance","marketing","retail","restaurant","real-estate","manufacturing","technology","events","health","transport","community","education"]);
const GRAMMAR = new Set(["word-form","verb-tense","subject-verb-agreement","prepositions","conjunctions","pronouns","relative-clauses","vocabulary","comparatives","gerund-infinitive","modals","passive","articles-quantifiers","adverbs","sentence-insertion","connectors"]);
const QTYPES = new Set(["main-idea","detail","inference","not-mentioned","vocabulary-in-context","sentence-insertion","intent","next-action","cross-reference","graphic","wh-question","yes-no","tag","choice","suggestion","request","statement","negative"]);
const ACCENTS = new Set(["US","UK","AU","CA"]);
const LEVELS = new Set([400,600,800,900]);
const SPEAKERS = new Set(["M1","M2","W1","W2"]);

let total = 0, errors = 0;
const seen = new Set();
const err = (f, id, msg) => { errors++; console.log(`ERROR ${f} [${id}]: ${msg}`); };
const warn = (f, id, msg) => console.log(`warn  ${f} [${id}]: ${msg}`);
const words = s => (s || "").trim().split(/\s+/).filter(Boolean).length;

function checkQuestion(f, q, part, ctx) {
  const id = q.id || ctx;
  if (!q.id) err(f, ctx, "question without id");
  if (seen.has(q.id)) err(f, id, "duplicate id"); seen.add(q.id);
  if (typeof q.stem !== "string" || !q.stem.trim()) err(f, id, "missing stem");
  const n = part === 2 ? 3 : 4;
  if (!Array.isArray(q.choices) || q.choices.length !== n) err(f, id, `choices must have ${n} entries`);
  else if (q.choices.some(c => typeof c !== "string" || !c.trim())) err(f, id, "empty choice");
  else if (new Set(q.choices.map(c => c.trim().toLowerCase())).size !== n) err(f, id, "duplicate choices");
  if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= n) err(f, id, "answer index out of range");
  if (typeof q.explanation !== "string" || words(q.explanation) < 4) err(f, id, "explanation missing or too short");
  if (typeof q.trap !== "string" || words(q.trap) < 3) err(f, id, "trap missing or too short");
  if (q.qtype && !QTYPES.has(q.qtype)) err(f, id, `unknown qtype ${q.qtype}`);
  if (part === 5 && !q.stem.includes("-------")) err(f, id, "part 5 stem must contain ------- blank");
  if ((part === 6) && q.tags) for (const t of q.tags) if (!GRAMMAR.has(t)) err(f, id, `unknown grammar tag ${t}`);
  if (part === 6 && (!q.tags || q.tags.length !== 1)) err(f, id, "part 6 question needs exactly one grammar tag");
  total++;
}

for (const f of process.argv.slice(2)) {
  let data;
  try { data = JSON.parse(readFileSync(f, "utf8")); } catch (e) { err(f, "-", "invalid JSON: " + e.message); continue; }
  if (!Array.isArray(data.items)) { err(f, "-", "root must be {items:[...]}"); continue; }
  for (const it of data.items) {
    const id = it.id || "?";
    if (!it.id) err(f, "?", "item without id");
    if (![1,2,3,4,5,6,7].includes(it.part)) err(f, id, "bad part");
    if (!LEVELS.has(it.level)) err(f, id, `bad level ${it.level}`);
    if (!it.pool) err(f, id, "missing pool");
    if (!Array.isArray(it.tags) || !it.tags.length) err(f, id, "missing tags");
    else for (const t of it.tags) {
      if (it.part === 5) { if (!GRAMMAR.has(t) && !THEMES.has(t)) err(f, id, `unknown tag ${t}`); }
      else if (!THEMES.has(t)) err(f, id, `unknown theme tag ${t}`);
    }
    if (it.part === 5 && !it.tags?.some(t => GRAMMAR.has(t))) err(f, id, "part 5 needs a grammar tag");
    const listening = it.part <= 4;
    if (listening && !ACCENTS.has(it.accent)) err(f, id, "listening item needs accent US|UK|AU|CA");
    if ([1,2,5].includes(it.part)) {
      if (seen.has(it.id)) err(f, id, "duplicate id"); seen.add(it.id);
      checkQuestion(f, { ...it, id: it.id + "#q" }, it.part, id);
      seen.delete(it.id + "#q");
      if (it.part === 2) {
        if (!it.speakers?.q || !it.speakers?.r || !SPEAKERS.has(it.speakers.q) || !SPEAKERS.has(it.speakers.r)) err(f, id, "part 2 needs speakers {q,r}");
        if (!it.qtype) warn(f, id, "part 2 without qtype");
      }
      if (it.part === 1) {
        if (!it.image) err(f, id, "part 1 needs image");
        if (!it.speakers?.r) err(f, id, "part 1 needs speakers.r");
      }
    } else {
      if (!Array.isArray(it.passages) || !it.passages.length) { err(f, id, "missing passages"); continue; }
      if (!Array.isArray(it.questions) || !it.questions.length) { err(f, id, "missing questions"); continue; }
      if ([3,4].includes(it.part)) {
        if (it.questions.length !== 3) err(f, id, "parts 3/4 need exactly 3 questions");
        const p = it.passages[0];
        if (!Array.isArray(p.lines) || p.lines.length < 1) err(f, id, "passage needs lines");
        else {
          for (const l of p.lines) if (!SPEAKERS.has(l.speaker) || !l.text?.trim()) err(f, id, "bad line " + JSON.stringify(l).slice(0, 60));
          const wc = p.lines.reduce((a, l) => a + words(l.text), 0);
          const sp = new Set(p.lines.map(l => l.speaker));
          if (it.part === 3 && (sp.size < 2 || sp.size > 3)) err(f, id, "part 3 needs 2 or 3 speakers");
          if (it.part === 4 && sp.size !== 1) err(f, id, "part 4 needs exactly 1 speaker");
          if (it.part === 3 && (wc < 60 || wc > 150)) warn(f, id, `conversation ${wc} words (target 80-120)`);
          if (it.part === 4 && (wc < 75 || wc > 160)) warn(f, id, `talk ${wc} words (target 90-130)`);
          for (const q of it.questions) {
            const m = q.stem.match(/[“"]([^”"]+)[”"]/);
            if (q.qtype === "intent" && m && !p.lines.some(l => l.text.includes(m[1]))) err(f, q.id, `quoted phrase not found verbatim in lines: ${m[1]}`);
            if (q.qtype === "graphic" && !it.graphic) err(f, q.id, "graphic question without graphic");
          }
        }
        if (it.graphic && (!Array.isArray(it.graphic.rows) || !Array.isArray(it.graphic.columns))) err(f, id, "graphic needs columns and rows");
      }
      if (it.part === 6) {
        if (it.questions.length !== 4) err(f, id, "part 6 needs exactly 4 questions");
        const t = it.passages[0].text || "";
        for (let i = 1; i <= 4; i++) if (!t.includes(`[${i}]`)) err(f, id, `text missing blank [${i}]`);
        if (!it.questions.some(q => q.tags?.includes("sentence-insertion"))) err(f, id, "part 6 needs one sentence-insertion question");
        const wc = words(t);
        if (wc < 70 || wc > 170) warn(f, id, `text ${wc} words (target 90-140)`);
      }
      if (it.part === 7) {
        const n = it.passages.length;
        if (n === 1 && (it.questions.length < 2 || it.questions.length > 4)) err(f, id, "single passage needs 2-4 questions");
        if (n >= 2 && it.questions.length !== 5) err(f, id, "double/triple passage needs 5 questions");
        if (n >= 2 && it.questions.filter(q => q.qtype === "cross-reference").length < 2) warn(f, id, "multi-passage should have >=2 cross-reference questions");
        for (const p of it.passages) { if (!p.type || !p.text) err(f, id, "passage needs type and text"); }
        for (const q of it.questions) if (q.qtype === "sentence-insertion" && !it.passages.some(p => /\[1\]/.test(p.text) && /\[4\]/.test(p.text))) err(f, q.id, "sentence-insertion needs [1]..[4] markers in a passage");
      }
      for (const q of it.questions) checkQuestion(f, q, it.part, id);
    }
  }
  console.log(`${f}: ${data.items.length} items`);
}
console.log(errors ? `FAILED with ${errors} error(s), ${total} questions` : `OK — ${total} questions, 0 errors`);
process.exit(errors ? 1 : 0);
