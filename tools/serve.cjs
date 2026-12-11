// Minimal static server (no dependencies). Usage: node tools/serve.cjs [port]
const http = require("http"), fs = require("fs"), path = require("path");
const root = path.resolve(__dirname, "..");
const port = Number(process.argv[2]) || 8787;
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".mp3": "audio/mpeg", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".md": "text/markdown; charset=utf-8" };
http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]);
  if (p === "/") p = "/index.html";
  const file = path.join(root, path.normalize(p));
  if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end("Not found"); }
    const ext = path.extname(file).toLowerCase();
    const headers = { "Content-Type": types[ext] || "application/octet-stream", "Content-Length": st.size, "Cache-Control": "no-cache", "Accept-Ranges": "bytes" };
    const range = req.headers.range;
    if (range && ext === ".mp3") {
      const m = /bytes=(\d*)-(\d*)/.exec(range); const start = m[1] ? Number(m[1]) : 0; const end = m[2] ? Number(m[2]) : st.size - 1;
      res.writeHead(206, { ...headers, "Content-Length": end - start + 1, "Content-Range": `bytes ${start}-${end}/${st.size}` });
      return fs.createReadStream(file, { start, end }).pipe(res);
    }
    res.writeHead(200, headers); fs.createReadStream(file).pipe(res);
  });
}).listen(port, "127.0.0.1", () => console.log(`TOEIC Trainer : http://localhost:${port}  (Ctrl+C pour arrêter)`));
