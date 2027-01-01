// POST /api/order. Recomputes prices from data.js and sends the order card to the manager in Telegram
// with status buttons. Two kinds of guests:
//  - Telegram Mini App: initData is checked with the bot token, the guest gets a receipt and status messages;
//  - plain browser (demo link): no Telegram account, the card still goes to the manager.
// Without BOT_TOKEN or MANAGER_CHAT_ID nothing breaks: the card is printed in the server console.
import { CAFE, MENU, fmt, isOpenNow, normPhone, orderNo } from "../public/data.js";
import { tg, esc, checkInitData, readJson, clientIp, manager, managerLang, token } from "./_lib.js";
import { statusKeyboard, STATUS } from "./_status.js";

const byId = Object.fromEntries(MENU.map((m) => [m.id, m]));
const CARD = {
  ru: { title: "Заказ", here: "В зале", table: "стол", take: "С собой",
    when: { asap: "как можно скорее", 30: "через 30 минут", 60: "через час", open: `к открытию, ${String(CAFE.openH).padStart(2, "0")}:00 (заказ сделан, когда кафе закрыто)` },
    sub: "Блюда и напитки", service: "Обслуживание", total: "Итого", soum: "сум", web: "из браузера", demo: "🧪 <i>Демо: это сообщение получает менеджер</i>" },
  uz: { title: "Buyurtma", here: "Zalda", table: "stol", take: "Olib ketadi",
    when: { asap: "iloji boricha tez", 30: "30 daqiqada", 60: "1 soatda", open: `ochilishiga, ${String(CAFE.openH).padStart(2, "0")}:00 (kafe yopiq paytda berilgan)` },
    sub: "Taomlar va ichimliklar", service: "Xizmat", total: "Jami", soum: "so'm", web: "brauzerdan", demo: "🧪 <i>Demo: bu xabar menejerga boradi</i>" },
};
// Against a stuck button and spam. In memory: resets with the server, fine for a demo.
const lastAt = new Map();
const tooSoon = (key, ms) => Date.now() - (lastAt.get(key) || 0) < ms;

export function buildCard(o, { no, user, l = managerLang() }) {
  const c = CARD[l];
  const here = o.mode === "here";
  const table = here ? String(o.table || "").replace(/\D/g, "").slice(0, 3) : "";
  const subtotal = o.items.reduce((s, x) => s + byId[x.id].price * x.q, 0);
  const fee = here ? Math.round(subtotal * CAFE.servicePct / 100) : 0;
  const lines = [
    `🆕 <b>${c.title} #${no}</b>`,
    here ? `🍽 ${c.here}${table ? `, ${c.table} ${table}` : ""}` : `🛍 ${c.take}`,
    `⏱ ${c.when[o.when]}`,
    "",
    ...o.items.map((x) => `${x.q} × ${esc(byId[x.id][l])} — ${fmt(byId[x.id].price * x.q)}`),
    "",
    `${c.sub}: ${fmt(subtotal)} ${c.soum}${fee ? `\n${c.service} ${CAFE.servicePct}%: ${fmt(fee)} ${c.soum}` : ""}`,
    `<b>${c.total}: ${fmt(subtotal + fee)} ${c.soum}</b>`,
    "",
    `👤 ${esc(o.name)}, ${esc(o.phone)}${user?.username ? `, @${esc(user.username)}` : user ? "" : ` (${c.web})`}`,
    o.comment ? `💬 ${esc(o.comment)}` : "",
  ];
  return { text: lines.join("\n").replace(/\n{3,}/g, "\n\n").trim(), total: subtotal + fee, mode: here ? "h" + table : "t" };
}

// Checks and cleans the order sent by the app. Returns { order } or { error }.
export function parseOrder(raw) {
  const o = raw || {};
  const items = (Array.isArray(o.items) ? o.items : [])
    .filter((x) => byId[x?.id] && Number.isInteger(x.q) && x.q > 0 && x.q <= 50).slice(0, 40);
  if (!items.length) return { error: "empty" };
  const name = String(o.name || "").trim().slice(0, 60);
  const phone = normPhone(o.phone);
  if (!name || !phone) return { error: "contact" };
  const when = isOpenNow() ? (["asap", "30", "60"].includes(String(o.when)) ? String(o.when) : "asap") : "open";
  return { order: {
    lang: ["uz", "ru"].includes(o.lang) ? o.lang : "ru",
    mode: o.mode === "here" ? "here" : "take",
    table: String(o.table || ""), when, name, phone, items,
    comment: String(o.comment || "").trim().slice(0, 200),
  } };
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false });
  let body;
  try { body = await readJson(req); } catch { return res.status(400).json({ ok: false, error: "bad json" }); }

  // An app opened inside Telegram sends initData; a wrong one is rejected, a missing one means a browser guest.
  let user = null;
  if (body.initData) {
    user = checkInitData(body.initData);
    if (!user?.id) return res.status(401).json({ ok: false, error: "bad initData" });
  }
  const key = user ? `u${user.id}` : `ip${clientIp(req)}`;
  if (tooSoon(key, user ? 20e3 : 10e3)) return res.status(429).json({ ok: false, error: "wait" });

  const { order: o, error } = parseOrder(body.order);
  if (error) return res.status(400).json({ ok: false, error });

  const no = orderNo();
  const card = buildCard(o, { no, user });
  const target = manager() || user?.id; // no manager chat: a Telegram guest sees the manager's card himself
  let delivered = "console";

  if (token() && target) {
    const r = await tg("sendMessage", {
      chat_id: target,
      text: (manager() ? "" : CARD[managerLang()].demo + "\n\n") + card.text,
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
      reply_markup: statusKeyboard(0, user?.id || 0, no, o.lang, card.mode, managerLang()),
    });
    if (!r.ok) {
      console.error(`[order #${no}] Telegram refused the card: ${r.description || "unknown error"}`);
      return res.status(502).json({ ok: false, error: "telegram" });
    }
    delivered = "telegram";
    if (user) await tg("sendMessage", { chat_id: user.id, text: STATUS[o.lang].sent(no, fmt(card.total)), parse_mode: "HTML" });
  } else {
    // Demo without a bot: the order is not lost, it is shown in the console where `npm start` runs.
    const plain = card.text.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
    console.log(`\n----- new order (not sent: ${token() ? "MANAGER_CHAT_ID is empty" : "BOT_TOKEN is empty"}) -----\n${plain}\n-----------------------------------------\n`);
  }
  lastAt.set(key, Date.now());
  return res.status(200).json({ ok: true, no, total: card.total, delivered });
}
