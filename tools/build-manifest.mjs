// Rebuilds data/manifest.json from the files present. Usage: node tools/build-manifest.mjs
import { readdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const list = (dir) => existsSync(join(root, dir)) ? readdirSync(join(root, dir)).filter(f => f.endsWith(".json")).sort().map(f => `${dir}/${f}`) : [];
const questions = list("data/questions");
const pools = new Set();
for (const f of questions) { try { for (const it of JSON.parse(readFileSync(join(root, f), "utf8")).items) if (it.pool && it.pool !== "practice") pools.add(it.pool); } catch {} }
const exams = [...pools].sort().map((p, i) => ({ id: p, title: `Examen blanc ${i + 1}`, pool: p }));
const manifest = { questions, vocab: list("data/vocab"), sheets: list("data/sheets"), exams };
writeFileSync(join(root, "data/manifest.json"), JSON.stringify(manifest, null, 2));
console.log(`manifest: ${questions.length} question files, ${manifest.vocab.length} vocab, ${manifest.sheets.length} sheets, exams: ${exams.map(e => e.id).join(", ")}`);
