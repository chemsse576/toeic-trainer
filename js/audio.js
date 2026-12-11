// Sequential audio player: plays generated MP3 clips, falls back to browser speech synthesis.
import * as store from "./store.js";
import { hasAudio } from "./data.js";

const VOICE_LANG = { US: "en-US", UK: "en-GB", AU: "en-AU", CA: "en-CA" };

export class Player {
  constructor() { this.audio = new Audio(); this.queue = []; this.playing = false; this.onstate = () => {}; this.token = 0; }
  get speed() { return Number(store.get().settings.speed) || 1; }
  get volume() { const v = Number(store.get().settings.volume); return Number.isFinite(v) ? v : 0.8; }
  stop() {
    this.token++;
    this.audio.pause(); this.audio.src = "";
    if (window.speechSynthesis) speechSynthesis.cancel();
    if (this._timer) clearTimeout(this._timer);
    this.playing = false; this.onstate("stopped");
  }
  // steps: [{src}] | [{text, lang, gender}] | [{pause: ms}]
  async play(steps) {
    this.stop();
    const token = ++this.token;
    this.playing = true; this.onstate("playing");
    for (const st of steps) {
      if (token !== this.token) return false;
      if (st.pause) { await this._wait(st.pause / this.speed, token); continue; }
      if (st.src) {
        const ok = await this._playSrc(st.src, token);
        if (!ok && st.fallbackText) await this._speak(st.fallbackText, st.lang, token);
      } else if (st.text) await this._speak(st.text, st.lang, token);
    }
    if (token === this.token) { this.playing = false; this.onstate("ended"); }
    return token === this.token;
  }
  _wait(ms, token) { return new Promise(res => { this._timer = setTimeout(() => res(token === this.token), ms); }); }
  _playSrc(src, token) {
    return new Promise(res => {
      const a = this.audio;
      a.src = src; a.playbackRate = this.speed; a.volume = this.volume;
      const done = ok => { a.onended = a.onerror = null; res(ok); };
      a.onended = () => done(true);
      a.onerror = () => done(false);
      a.play().then(() => { a.playbackRate = this.speed; }).catch(() => done(false));
      const check = setInterval(() => { if (token !== this.token) { clearInterval(check); done(false); } if (a.ended) clearInterval(check); }, 200);
    });
  }
  _speak(text, lang = "en-US", token) {
    return new Promise(res => {
      if (!window.speechSynthesis) return res(false);
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang; u.rate = this.speed; u.volume = this.volume;
      const voices = speechSynthesis.getVoices().filter(v => v.lang.replace("_", "-").toLowerCase().startsWith(lang.toLowerCase()));
      if (voices.length) u.voice = voices[0];
      u.onend = () => res(true); u.onerror = () => res(false);
      speechSynthesis.speak(u);
      const check = setInterval(() => { if (token !== this.token) { clearInterval(check); speechSynthesis.cancel(); res(false); } }, 200);
    });
  }
}

export const player = new Player();

// Build the playback steps for an item. mode: "main" | "q1".."q3" | "all" (main + questions, exam style)
export function stepsFor(item, mode = "main", { answerGap = 0 } = {}) {
  const lang = VOICE_LANG[item.accent] || "en-US";
  const has = hasAudio(item.id);
  const base = `audio/${item.id}/`;
  const steps = [];
  const letters = ["A", "B", "C", "D"];
  if (mode === "main" || mode === "all") {
    if (has) steps.push({ src: base + "main.mp3", fallbackText: mainText(item), lang });
    else {
      if (item.part === 1) { steps.push({ text: item.stem, lang }, { pause: 600 }); item.choices.forEach((c, i) => steps.push({ text: `${letters[i]}. ${c}`, lang }, { pause: 500 })); }
      else if (item.part === 2) { steps.push({ text: item.stem, lang }, { pause: 900 }); item.choices.forEach((c, i) => steps.push({ text: `${letters[i]}. ${c}`, lang }, { pause: 600 })); }
      else for (const l of item.passages[0].lines) steps.push({ text: l.text, lang }, { pause: 350 });
    }
  }
  if ((mode === "all") && [3, 4].includes(item.part)) {
    item.questions.forEach((q, i) => {
      steps.push({ pause: 700 });
      if (has) steps.push({ src: base + `q${i + 1}.mp3`, fallbackText: q.stem, lang }); else steps.push({ text: q.stem, lang });
      if (answerGap) steps.push({ pause: answerGap });
    });
  } else if (mode === "all" && answerGap) steps.push({ pause: answerGap });
  if (/^q\d$/.test(mode)) {
    const i = Number(mode[1]) - 1; const q = item.questions[i];
    if (has) steps.push({ src: base + `${mode}.mp3`, fallbackText: q.stem, lang }); else steps.push({ text: q.stem, lang });
  }
  return steps;
}

function mainText(item) {
  const letters = ["A", "B", "C", "D"];
  if (item.part <= 2) return `${item.stem}. ` + item.choices.map((c, i) => `${letters[i]}. ${c}`).join(". ");
  return item.passages[0].lines.map(l => l.text).join(" ");
}

export function speakWord(text, lang = "en-US") {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = lang; u.rate = 0.95;
  const voices = speechSynthesis.getVoices().filter(v => v.lang.replace("_", "-").toLowerCase().startsWith(lang.toLowerCase()));
  if (voices.length) u.voice = voices[0];
  speechSynthesis.speak(u);
}
