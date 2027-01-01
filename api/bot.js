// Telegram bot: welcome with the Mini App button, contacts, /id, and the manager's order status buttons.
// On a server with https: open /api/bot?setup=<WEBHOOK_SECRET> once to set the webhook and the menu button.
// Locally dev.mjs polls Telegram instead and passes each update here.
import crypto from "node:crypto";
import { CAFE } from "../public/data.js";
import { tg, esc, baseUrl, readJson, secret, token, manager, managerLang } from "./_lib.js";
import { STATUS, stepLabel, statusKeyboard } from "./_status.js";

export const ALLOWED_UPDATES = ["message", "callback_query"];

const langOf = (from) => (String(from?.language_code || "").startsWith("uz") ? "uz" : "ru");

const TXT = {
  uz: {
    hello: (n) => `Assalomu alaykum${n ? `, ${esc(n)}` : ""}!\n\n<b>${CAFE.name.uz}</b> — qahva, nonushta va shirinliklar.\n\nMenyudan tanlang va oldindan buyurtma bering: kelganingizda tayyor bo'ladi.`,
    menu: "☕ Menyu va buyurtma", contacts: "📍 Manzil va aloqa",
    forwarded: "Xabaringizni menejerga yubordik, javob shu yerga keladi.",
    contactText: () => `<b>${CAFE.name.uz}</b>\n📍 ${esc(CAFE.address.uz)}\n🕗 Har kuni ${CAFE.hours}\n📞 ${CAFE.phone}`,
    managerHello: `<b>${CAFE.name.uz}: buyurtmalar</b>\n\nIlovadagi har bir buyurtma shu yerga keladi. Kartadagi tugmalar holatni o'zgartiradi, mehmonga xabar boradi.`,
  },
  ru: {
    hello: (n) => `Здравствуйте${n ? `, ${esc(n)}` : ""}!\n\n<b>${CAFE.name.ru}</b> — кофе, завтраки и десерты.\n\nВыберите из меню и закажите заранее: к вашему приходу всё будет готово.`,
    menu: "☕ Меню и заказ", contacts: "📍 Адрес и контакты",
    forwarded: "Передали ваше сообщение менеджеру, ответ придёт сюда.",
    contactText: () => `<b>${CAFE.name.ru}</b>\n📍 ${esc(CAFE.address.ru)}\n🕗 Ежедневно ${CAFE.hours}\n📞 ${CAFE.phone}`,
    managerHello: `<b>${CAFE.name.ru}: заказы</b>\n\nСюда приходит каждый заказ из приложения. Кнопки под заказом меняют статус, гость получает сообщение.`,
  },
};

async function onMessage(m, app) {
  const text = String(m.text || "");
  const l = langOf(m.from);
  if (text === "/id") return tg("sendMessage", { chat_id: m.chat.id, text: `chat id: <code>${m.chat.id}</code>`, parse_mode: "HTML" });
  if (m.chat.type !== "private") return;
  const isManager = manager() && String(m.chat.id) === String(manager());
  if (isManager && text.startsWith("/start")) return tg("sendMessage", { chat_id: m.chat.id, text: TXT[l].managerHello, parse_mode: "HTML" });
  if (!text && !m.caption) return; // a shared contact or a sticker needs no answer
  // A question from a guest goes to the manager instead of another welcome card.
  if (manager() && !isManager && !text.startsWith("/")) {
    await tg("forwardMessage", { chat_id: manager(), from_chat_id: m.chat.id, message_id: m.message_id });
    return tg("sendMessage", { chat_id: m.chat.id, text: TXT[l].forwarded });
  }
  const hello = TXT[l].hello(m.from?.first_name);
  const contacts = [{ text: TXT[l].contacts, callback_data: `c|${l}` }];
  // Telegram opens Mini Apps only over https: run locally on http, the guest gets the text and contacts.
  const kb = app.startsWith("https://")
    ? [[{ text: TXT[l].menu, web_app: { url: `${app}/app/?s=menu` } }], contacts]
    : [contacts];
  return tg("sendMessage", { chat_id: m.chat.id, text: hello, parse_mode: "HTML", reply_markup: { inline_keyboard: kb } });
}

async function onCallback(q) {
  const [kind, ...rest] = String(q.data || "").split("|");
  if (kind === "c") {
    const l = TXT[rest[0]] ? rest[0] : "ru";
    await tg("answerCallbackQuery", { callback_query_id: q.id });
    return tg("sendMessage", { chat_id: q.from.id, text: TXT[l].contactText(), parse_mode: "HTML" });
  }
  if (kind === "st") {
    const [step, guest, no, lang, mode = "t"] = rest;
    const s = Number(step);
    const l = managerLang();
    const chat = q.message?.chat?.id;
    // Only the manager chat may change a status (or, with no MANAGER_CHAT_ID, the Telegram guest's own demo card).
    const allowed = manager() ? String(chat) === String(manager()) : guest !== "0" && String(chat) === String(guest);
    if (!allowed || !stepLabel(l, s)) return tg("answerCallbackQuery", { callback_query_id: q.id, text: "—" });
    const who = q.from.first_name || "Manager";
    const time = new Date(Date.now() + 5 * 3600e3).toISOString().slice(11, 16); // Tashkent time
    await tg("editMessageText", {
      chat_id: chat, message_id: q.message.message_id,
      text: `${q.message.text}\n${stepLabel(l, s)} — ${who}, ${time}`, entities: q.message.entities || [],
      link_preview_options: { is_disabled: true },
      reply_markup: s === 9 ? { inline_keyboard: [] } : statusKeyboard(s, guest, no, lang, mode, l),
    });
    if (guest !== "0") await tg("sendMessage", { chat_id: guest, text: (STATUS[lang] || STATUS.ru)[s](no, mode), parse_mode: "HTML" });
    return tg("answerCallbackQuery", { callback_query_id: q.id, text: stepLabel(l, s) });
  }
  return tg("answerCallbackQuery", { callback_query_id: q.id });
}

// Called by dev.mjs (polling) and by the webhook handler below.
export async function handleUpdate(u, app) {
  if (u.message) return onMessage(u.message, app);
  if (u.callback_query) return onCallback(u.callback_query);
}

export default async function handler(req, res) {
  if (!token() || !secret()) return res.status(500).send("BOT_TOKEN and WEBHOOK_SECRET are not set");
  const app = baseUrl(req);

  if (req.method === "GET") {
    const setup = new URL(req.url, "http://x").searchParams.get("setup");
    if (setup !== secret()) return res.status(200).send("ok");
    const hook = await tg("setWebhook", { url: `${app}/api/bot`, secret_token: secret(), allowed_updates: ALLOWED_UPDATES, drop_pending_updates: true });
    const extra = await Promise.all([
      tg("setChatMenuButton", { menu_button: { type: "web_app", text: "Menyu", web_app: { url: `${app}/app/?s=menu` } } }),
      tg("setMyCommands", { commands: [{ command: "start", description: "Bosh menyu" }], language_code: "uz" }),
      tg("setMyCommands", { commands: [{ command: "start", description: "Главное меню" }] }),
    ]);
    return res.status(200).json({ webhook: hook, extra: extra.map((r) => r.ok), manager_set: Boolean(manager()) });
  }

  const got = Buffer.from(String(req.headers["x-telegram-bot-api-secret-token"] || ""));
  const want = Buffer.from(secret());
  if (got.length !== want.length || !crypto.timingSafeEqual(got, want)) return res.status(401).send("no");
  try { await handleUpdate(await readJson(req), app); } catch (e) { console.error(e); }
  return res.status(200).send("ok");
}
