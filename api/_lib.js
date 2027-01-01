import crypto from "node:crypto";

// Settings come only from environment variables (see .env.example). Read at call time, so tests and dev.mjs can set them.
export const token = () => process.env.BOT_TOKEN || "";
export const secret = () => process.env.WEBHOOK_SECRET || "";
// Where order cards go. Without it, orders from Telegram come back to the guest marked "Demo",
// and orders from a plain browser are printed in the server console.
export const manager = () => process.env.MANAGER_CHAT_ID || "";
// Language of the manager's order cards and buttons: ru (default) or uz.
export const managerLang = () => (process.env.MANAGER_LANG === "uz" ? "uz" : "ru");

export async function tg(method, body) {
  if (!token()) return { ok: false, description: "BOT_TOKEN is not set" };
  try {
    const r = await fetch(`https://api.telegram.org/bot${token()}/${method}`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
    });
    return await r.json();
  } catch (e) {
    return { ok: false, description: `telegram not reachable: ${e.message}` };
  }
}

export const esc = (s) => String(s ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);

// Telegram Mini App initData check: https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
export function checkInitData(initData, maxAgeSec = 86400) {
  if (!token() || !initData) return null;
  const p = new URLSearchParams(initData);
  const hash = p.get("hash");
  if (!hash) return null;
  p.delete("hash");
  const dataCheck = [...p.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join("\n");
  const key = crypto.createHmac("sha256", "WebAppData").update(token()).digest();
  const calc = crypto.createHmac("sha256", key).update(dataCheck).digest("hex");
  if (calc.length !== hash.length || !crypto.timingSafeEqual(Buffer.from(calc), Buffer.from(hash))) return null;
  if (Date.now() / 1000 - Number(p.get("auth_date") || 0) > maxAgeSec) return null;
  try { return JSON.parse(p.get("user") || "null"); } catch { return null; }
}

export const baseUrl = (req) => {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const host = req.headers["x-forwarded-host"] || req.headers.host || "localhost";
  return `${/^(localhost|127\.|\[::1\])/.test(host) ? "http" : "https"}://${host}`;
};

export const clientIp = (req) => String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket?.remoteAddress || "?";

export async function readJson(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") return JSON.parse(req.body || "{}");
  let raw = "";
  for await (const chunk of req) { raw += chunk; if (raw.length > 64e3) throw new Error("too large"); }
  return JSON.parse(raw || "{}");
}
