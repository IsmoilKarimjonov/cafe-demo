// Local server: serves public/, runs api/*.js handlers and, when a bot token is set, talks to Telegram by polling.
// Run: npm start  →  http://localhost:3200/app/
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { readFileSync, existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { join, extname, normalize } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));

// .env → process.env (variables already set in the shell win). Values are never printed.
if (existsSync(join(root, ".env"))) {
  for (const line of readFileSync(join(root, ".env"), "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  }
}
const TOKEN = process.env.BOT_TOKEN || "";
// Polling is the local way to receive button presses; it needs a secret only to sign the fake webhook calls.
if (TOKEN && !process.env.WEBHOOK_SECRET) process.env.WEBHOOK_SECRET = randomBytes(16).toString("hex");

const pub = join(root, "public");
const PORT = Number(process.env.PORT || 3200);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json", ".ico": "image/x-icon" };
const isFile = async (f) => f.startsWith(pub) && (await stat(f).then((s) => s.isFile(), () => false));

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/") { res.writeHead(302, { location: "/app/" }); return res.end(); }
  // Brand configs for sales mockups (/app/?brand=<slug>). Served only by this local server, never deployed with public/.
  const bm = url.pathname.match(/^\/brands\/([a-z0-9-]+)\.json$/);
  if (bm) {
    try {
      const body = await readFile(join(root, "mockups", "brands", bm[1] + ".json"));
      res.setHeader("content-type", "application/json; charset=utf-8");
      res.setHeader("cache-control", "no-store");
      return res.end(body);
    } catch { res.statusCode = 404; return res.end("not found"); }
  }
  if (url.pathname.startsWith("/api/")) {
    const name = url.pathname.slice(5).replace(/[^a-z0-9-]/gi, "");
    let mod;
    try { mod = await import(pathToFileURL(join(root, "api", name + ".js")).href); }
    catch { res.statusCode = 404; return res.end("not found"); }
    req.query = Object.fromEntries(url.searchParams);
    res.status = (c) => { res.statusCode = c; return res; };
    res.send = (b) => res.end(typeof b === "string" ? b : JSON.stringify(b));
    res.json = (b) => { res.setHeader("content-type", "application/json"); res.end(JSON.stringify(b)); };
    try { return await mod.default(req, res); }
    catch (e) { console.error(e); if (!res.headersSent) { res.statusCode = 500; res.end("error"); } return; }
  }
  const p = decodeURIComponent(url.pathname);
  let file = normalize(join(pub, p));
  if (!(await isFile(file))) file = normalize(join(pub, p, "index.html"));
  if (!(await isFile(file))) { res.statusCode = 404; return res.end("not found"); }
  res.setHeader("content-type", TYPES[extname(file)] || "application/octet-stream");
  res.setHeader("cache-control", "no-store");
  res.end(await readFile(file));
});
server.listen(PORT, () => {
  console.log(`Demo Cafe: http://localhost:${PORT}/app/`);
  if (!TOKEN) console.log("BOT_TOKEN is empty: orders will be printed here instead of going to Telegram.");
  else console.log(`Telegram bot on (polling), manager chat ${process.env.MANAGER_CHAT_ID ? "set" : "NOT set: send /id to the bot and put the number into MANAGER_CHAT_ID"}.`);
});

// A webhook cannot reach a laptop, so with a token the server asks Telegram for updates itself.
// Note: this removes any webhook set for the same bot, so use a separate demo bot, not a bot that is live elsewhere.
if (TOKEN && process.env.POLL !== "0") {
  const api = (m, b) => fetch(`https://api.telegram.org/bot${TOKEN}/${m}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) }).then((r) => r.json());
  const { handleUpdate, ALLOWED_UPDATES } = await import(pathToFileURL(join(root, "api", "bot.js")).href);
  const app = process.env.APP_URL || `http://localhost:${PORT}`;
  for (;;) {
    try { await api("deleteWebhook", {}); break; }
    catch (e) { console.error("Telegram not reachable, retrying:", e.message); await new Promise((r) => setTimeout(r, 5000)); }
  }
  let offset = 0;
  for (;;) {
    try {
      const r = await api("getUpdates", { offset, timeout: 25, allowed_updates: ALLOWED_UPDATES });
      if (!r.ok) { console.error("Telegram:", r.description); await new Promise((res) => setTimeout(res, 5000)); continue; }
      for (const u of r.result || []) {
        offset = u.update_id + 1;
        handleUpdate(u, app).catch((e) => console.error(e));
      }
    } catch (e) { console.error("poll:", e.message); await new Promise((res) => setTimeout(res, 3000)); }
  }
}
