// Refreshes data/podcasts.json from the official BBC Learning English podcast feeds (streamed, nothing is copied).
// Usage: node tools/fetch-podcasts.mjs
import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const FEEDS = [
  { id: "work", url: "https://podcasts.files.bbci.co.uk/p0h6ffwg.rss", why: "Anglais professionnel : le plus proche des situations TOEIC (réunions, e-mails, clients).", level: "600-800" },
  { id: "6min", url: "https://podcasts.files.bbci.co.uk/p02pc9tn.rss", why: "Deux présentateurs, un sujet, du vocabulaire expliqué : idéal pour la Part 3.", level: "600-800" },
  { id: "news", url: "https://podcasts.files.bbci.co.uk/p05hw4bq.rss", why: "Vocabulaire de l'actualité et débit naturel : bon entraînement pour la Part 4.", level: "800+" },
  { id: "conversations", url: "https://podcasts.files.bbci.co.uk/p02pc9zn.rss", why: "Expressions de tous les jours, format court.", level: "400-600" },
  { id: "vocab", url: "https://podcasts.files.bbci.co.uk/p02pc9xz.rss", why: "Un mot ou une expression par épisode, très court.", level: "400-600" },
  { id: "grammar", url: "https://podcasts.files.bbci.co.uk/p02pc9wq.rss", why: "Points de grammaire expliqués à l'oral : utile pour les Parts 5 et 6.", level: "600" },
  { id: "easy", url: "https://podcasts.files.bbci.co.uk/p0hsrwv5.rss", why: "Débit lent et vocabulaire simple : pour démarrer en douceur.", level: "400" },
  { id: "stories", url: "https://podcasts.files.bbci.co.uk/p02pc9s1.rss", why: "Histoires racontées : endurance d'écoute et plaisir.", level: "600-800" }
];
const g = (x, r) => { const m = x.match(r); return m ? m[1].trim() : ""; };
const clean = s => s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').trim();
const out = [];
for (const f of FEEDS) {
  const xml = await (await fetch(f.url, { headers: { "User-Agent": "Mozilla/5.0" } })).text();
  const title = clean(g(xml, /<channel>[\s\S]*?<title>([\s\S]*?)<\/title>/));
  const desc = clean(g(xml, /<channel>[\s\S]*?<description>([\s\S]*?)<\/description>/));
  const image = g(xml, /<itunes:image[^>]*href="([^"]+)"/);
  const episodes = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 40).map(m => {
    const x = m[1];
    return { title: clean(g(x, /<title>([\s\S]*?)<\/title>/)), mp3: g(x, /<enclosure[^>]*url="([^"]+)"/), page: clean(g(x, /<link>([\s\S]*?)<\/link>/)), duration: g(x, /<itunes:duration>([^<]+)/), date: g(x, /<pubDate>([^<]+)/), summary: clean(g(x, /<description>([\s\S]*?)<\/description>/)).slice(0, 300) };
  }).filter(e => e.mp3);
  out.push({ ...f, title, description: desc, image, episodes });
  console.log(title, episodes.length);
}
writeFileSync(join(root, "data", "podcasts.json"), JSON.stringify({ updated: new Date().toISOString(), feeds: out }, null, 1));
console.log("written data/podcasts.json");
