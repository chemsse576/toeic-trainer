// Generates MP3 audio for listening items (parts 1-4) with Microsoft Edge neural voices, then concatenates with ffmpeg.
// Usage (from project root, after `cd tools && npm install`):  node tools/gen-audio.mjs [--only p3-prac] [--force]
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { MsEdgeTTS, OUTPUT_FORMAT } = require(join(dirname(fileURLToPath(import.meta.url)), "node_modules", "msedge-tts"));

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const only = args.includes("--only") ? args[args.indexOf("--only") + 1] : null;
const force = args.includes("--force");
const cacheDir = join(root, "audio", "_clips"); mkdirSync(cacheDir, { recursive: true });

// Voice pools per accent and speaker code. Narrator (N) reads instructions and questions.
const VOICES = {
  US: { M1: "en-US-GuyNeural", M2: "en-US-ChristopherNeural", W1: "en-US-JennyNeural", W2: "en-US-AriaNeural", N: "en-US-EricNeural" },
  UK: { M1: "en-GB-RyanNeural", M2: "en-GB-ThomasNeural", W1: "en-GB-SoniaNeural", W2: "en-GB-LibbyNeural", N: "en-GB-ThomasNeural" },
  AU: { M1: "en-AU-WilliamMultilingualNeural", M2: "en-AU-WilliamMultilingualNeural", W1: "en-AU-NatashaNeural", W2: "en-AU-NatashaNeural", N: "en-AU-WilliamMultilingualNeural" },
  CA: { M1: "en-CA-LiamNeural", M2: "en-CA-LiamNeural", W1: "en-CA-ClaraNeural", W2: "en-CA-ClaraNeural", N: "en-CA-LiamNeural" }
};
// Alternate voices so two "M1" items in a row do not sound identical.
const ALT = { "en-US-GuyNeural": ["en-US-GuyNeural", "en-US-AndrewNeural", "en-US-BrianNeural", "en-US-RogerNeural"], "en-US-JennyNeural": ["en-US-JennyNeural", "en-US-AvaNeural", "en-US-EmmaNeural", "en-US-MichelleNeural"] };
const pickVoice = (accent, code, seed) => { const v = (VOICES[accent] || VOICES.US)[code] || VOICES.US.N; const alts = ALT[v]; return alts ? alts[seed % alts.length] : v; };

const tts = new MsEdgeTTS();
let currentVoice = null;
async function synth(text, voice) {
  const key = createHash("md5").update(voice + "|" + text).digest("hex");
  const out = join(cacheDir, key + ".mp3");
  if (existsSync(out) && !force) return out;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      if (currentVoice !== voice) { await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3); currentVoice = voice; }
      const { audioStream } = tts.toStream(text);
      const chunks = [];
      const read = (async () => { for await (const c of audioStream) chunks.push(c); })();
      await Promise.race([read, new Promise((_, rej) => setTimeout(() => rej(new Error("TTS timeout")), 45000))]);
      const buf = Buffer.concat(chunks);
      if (buf.length < 1000) throw new Error("empty audio");
      writeFileSync(out, buf); return out;
    } catch (e) { currentVoice = null; await new Promise(r => setTimeout(r, 1500 * (attempt + 1))); if (attempt === 3) throw e; }
  }
}
function silence(ms) {
  const out = join(cacheDir, `silence-${ms}.mp3`);
  if (!existsSync(out)) execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono", "-t", String(ms / 1000), "-c:a", "libmp3lame", "-b:a", "48k", out]);
  return out;
}
function concat(files, out) {
  const listFile = out + ".txt";
  writeFileSync(listFile, files.map(f => `file '${f.replace(/\\/g, "/").replace(/'/g, "'\\''")}'`).join("\n"));
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", listFile, "-c:a", "libmp3lame", "-b:a", "48k", "-ar", "24000", out]);
  rmSync(listFile);
}

const letters = ["A", "B", "C", "D"];
async function buildItem(it, seed) {
  const dir = join(root, "audio", it.id); mkdirSync(dir, { recursive: true });
  const main = join(dir, "main.mp3");
  const acc = it.accent || "US";
  const todo = [];
  if (!existsSync(main) || force) {
    const seq = [];
    if (it.part === 1) {
      const v = pickVoice(acc, it.speakers?.r || "W1", seed);
      seq.push(await synth(it.stem || "Look at the picture.", pickVoice(acc, "N", seed)), silence(1000));
      for (let i = 0; i < it.choices.length; i++) seq.push(await synth(`${letters[i]}. ${it.choices[i]}`, v), silence(900));
    } else if (it.part === 2) {
      const vq = pickVoice(acc, it.speakers?.q || "W1", seed), vr = pickVoice(acc, it.speakers?.r || "M1", seed);
      seq.push(await synth(it.stem, vq), silence(1200));
      for (let i = 0; i < it.choices.length; i++) seq.push(await synth(`${letters[i]}. ${it.choices[i]}`, vr), silence(900));
    } else {
      for (const l of it.passages[0].lines) seq.push(await synth(l.text, pickVoice(acc, l.speaker, seed)), silence(450));
    }
    concat(seq, main);
  }
  if ([3, 4].includes(it.part)) {
    for (let i = 0; i < it.questions.length; i++) {
      const qf = join(dir, `q${i + 1}.mp3`);
      if (existsSync(qf) && !force) continue;
      const clip = await synth(`Number ${i + 1}. ${it.questions[i].stem}`, pickVoice(acc, "N", seed));
      concat([clip, silence(300)], qf);
    }
  }
}

const files = readdirSync(join(root, "data", "questions")).filter(f => f.endsWith(".json"));
const items = [];
for (const f of files) for (const it of JSON.parse(readFileSync(join(root, "data", "questions", f), "utf8")).items) if (it.part <= 4 && (!only || it.id.startsWith(only))) items.push(it);
console.log(`${items.length} listening items to process`);
let done = 0, failed = 0; const t0 = Date.now();
for (const [i, it] of items.entries()) {
  try { await buildItem(it, i); done++; } catch (e) { failed++; console.error(`FAILED ${it.id}: ${e.message}`); }
  if ((i + 1) % 10 === 0 || i === items.length - 1) console.log(`${i + 1}/${items.length} (${Math.round((Date.now() - t0) / 1000)}s)`);
}
// index of items that have audio
const index = readdirSync(join(root, "audio")).filter(d => !d.startsWith("_") && existsSync(join(root, "audio", d, "main.mp3")));
writeFileSync(join(root, "audio", "index.json"), JSON.stringify({ items: index, generated: new Date().toISOString() }));
console.log(`done: ${done} ok, ${failed} failed, ${index.length} items with audio`);
