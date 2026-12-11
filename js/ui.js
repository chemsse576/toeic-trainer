// DOM helpers, question rendering, minimal markdown.
import { label } from "./data.js";

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "html") el.innerHTML = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let toastTimer;
export function toast(msg, ms = 2600) {
  const t = document.getElementById("toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), ms);
}

export const fmtTime = s => { s = Math.max(0, Math.round(s)); const m = Math.floor(s / 60), r = s % 60; return `${m}:${String(r).padStart(2, "0")}`; };
export const fmtDate = ts => new Date(ts).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
export const fmtDateTime = ts => new Date(ts).toLocaleString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
export const pct = x => x == null ? "–" : Math.round(x * 100) + " %";
export const levelPill = l => h("span", { class: `pill lvl-${l}` }, l === 900 ? "900+" : l);

// ---------- passages ----------
function fmtText(text, part) {
  let t = esc(text);
  if (part === 6) t = t.replace(/\[([1-4])\]/g, '<span class="blank">($1)</span>');
  else t = t.replace(/—\s*\[([1-4])\]\s*—/g, '<span class="marker">— [$1] —</span>');
  return t;
}
export function renderPassages(item) {
  const wrap = h("div");
  if (item.part === 1) {
    wrap.append(h("img", { class: "photo", src: item.image, alt: "Photo de la question" }));
    if (item.credit) wrap.append(h("div", { class: "credit" }, "Photo : " + item.credit));
    return wrap;
  }
  for (const p of item.passages || []) {
    const box = h("div", { class: "passage" });
    box.append(h("div", { class: "ptype" }, p.type || ""));
    if (p.heading) box.append(h("div", { class: "heading" }, p.heading));
    box.append(h("div", { html: fmtText(p.text, item.part) }));
    wrap.append(box);
  }
  if (item.graphic) wrap.append(renderGraphic(item.graphic));
  return wrap;
}
export function renderGraphic(g) {
  const t = h("table", { class: "gtable" });
  if (g.title) t.append(h("caption", {}, g.title));
  if (g.columns) t.append(h("thead", {}, h("tr", {}, g.columns.map(c => h("th", {}, c)))));
  t.append(h("tbody", {}, (g.rows || []).map(r => h("tr", {}, r.map(c => h("td", {}, c))))));
  return h("div", { class: "graphic" }, t);
}
export function renderTranscript(item) {
  const box = h("div", { class: "transcript" });
  box.append(h("div", { class: "small muted", style: { marginBottom: ".3rem" } }, "Transcription"));
  if (item.part <= 2) {
    box.append(h("div", {}, h("span", { class: "sp" }, item.part === 1 ? "N" : (item.speakers?.q || "")), item.stem));
    item.choices.forEach((c, i) => box.append(h("div", {}, h("span", { class: "sp" }, "(" + "ABCD"[i] + ")"), c)));
  } else {
    for (const l of item.passages[0].lines) box.append(h("div", {}, h("span", { class: "sp" }, l.speaker), l.text));
    item.questions.forEach((q, i) => box.append(h("div", { class: "muted" }, h("span", { class: "sp" }, "Q" + (i + 1)), q.stem)));
  }
  return box;
}

// ---------- questions ----------
// opts: {number, selected, reveal, onSelect, hideChoiceText}
export function renderQuestion(q, opts = {}) {
  const box = h("div", { class: "question", "data-qid": q.id });
  const stem = h("div", { class: "stem" });
  if (opts.number != null) stem.append(h("span", { class: "qnum" }, opts.number + "."));
  const stemText = q.part === 2 && opts.hideChoiceText ? "Choisis la meilleure réponse." : q.part === 1 ? "Choisis l'énoncé qui décrit le mieux la photo." : q.part === 6 ? "Trou (" + (q.stem.match(/\d/)?.[0] || "") + ")" : q.stem;
  stem.append(stemText);
  box.append(stem);
  const letters = ["A", "B", "C", "D"];
  const choices = h("div", { class: "choices" });
  q.choices.forEach((c, i) => {
    const classes = ["choice"];
    if (opts.selected === i) classes.push("selected");
    if (opts.reveal) { if (i === q.answer) classes.push("correct"); else if (opts.selected === i) classes.push("wrong"); }
    if (opts.hideChoiceText && !opts.reveal) classes.push("hidden-text");
    const btn = h("button", { class: classes.join(" "), type: "button", disabled: !!opts.reveal || !opts.onSelect, onclick: () => opts.onSelect?.(i) },
      h("span", { class: "letter" }, letters[i]),
      h("span", { class: "txt" }, (opts.hideChoiceText && !opts.reveal) ? "(réponse écoutée)" : c));
    choices.append(btn);
  });
  box.append(choices);
  if (opts.reveal) {
    const ok = opts.selected === q.answer;
    const fb = h("div", { class: "feedback " + (ok ? "ok" : "bad") },
      h("div", {}, h("b", {}, ok ? "Correct" : "Faux"), opts.selected == null ? " Pas de réponse. " : "", `Bonne réponse : (${letters[q.answer]}) ${q.choices[q.answer]}`),
      h("div", {}, h("b", {}, "Règle"), q.explanation),
      q.trap ? h("div", {}, h("b", {}, "Piège"), q.trap) : null,
      (q.tags?.length || q.qtype) ? h("div", { class: "small muted", style: { marginTop: ".3rem" } }, [...(q.tags || []), q.qtype].filter(Boolean).map(label).join(" · ")) : null);
    box.append(fb);
  }
  return box;
}

// ---------- markdown (headings, bold, bullets, tables, paragraphs) ----------
export function md(src) {
  const lines = (src || "").split(/\r?\n/);
  let html = "", list = null, table = null, para = [];
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*(.+?)\*/g, "<i>$1</i>");
  const flushP = () => { if (para.length) { html += `<p>${inline(para.join(" "))}</p>`; para = []; } };
  const flushL = () => { if (list) { html += `</${list}>`; list = null; } };
  const flushT = () => { if (table) { html += "</tbody></table>"; table = null; } };
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) { flushP(); flushL(); flushT(); continue; }
    let m;
    if ((m = line.match(/^(#{1,4})\s+(.*)/))) { flushP(); flushL(); flushT(); const lvl = Math.min(4, m[1].length + 1); html += `<h${lvl}>${inline(m[2])}</h${lvl}>`; continue; }
    if ((m = line.match(/^\s*[-*•]\s+(.*)/))) { flushP(); flushT(); if (list !== "ul") { flushL(); list = "ul"; html += "<ul>"; } html += `<li>${inline(m[1])}</li>`; continue; }
    if ((m = line.match(/^\s*\d+[.)]\s+(.*)/))) { flushP(); flushT(); if (list !== "ol") { flushL(); list = "ol"; html += "<ol>"; } html += `<li>${inline(m[1])}</li>`; continue; }
    if (/^\s*\|/.test(line)) {
      flushP(); flushL();
      if (/^\s*\|?\s*:?-{2,}/.test(line)) continue; // separator
      const cells = line.replace(/^\s*\|/, "").replace(/\|\s*$/, "").split("|").map(c => inline(c.trim()));
      if (!table) { table = true; html += `<table><thead><tr>${cells.map(c => `<th>${c}</th>`).join("")}</tr></thead><tbody>`; }
      else html += `<tr>${cells.map(c => `<td>${c}</td>`).join("")}</tr>`;
      continue;
    }
    flushL(); flushT(); para.push(line);
  }
  flushP(); flushL(); flushT();
  return html;
}

export function confirmDlg(msg) { return window.confirm(msg); }
