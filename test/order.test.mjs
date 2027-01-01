// Offline tests: Telegram is replaced by a fake fetch. Run: npm test
import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { CAFE, CATEGORIES, MENU, normPhone } from "../public/data.js";
import order, { parseOrder, buildCard } from "../api/order.js";
import { handleUpdate } from "../api/bot.js";

const realFetch = globalThis.fetch;
let calls;
beforeEach(() => {
  calls = [];
  for (const k of ["BOT_TOKEN", "MANAGER_CHAT_ID", "MANAGER_LANG", "WEBHOOK_SECRET"]) delete process.env[k];
  globalThis.fetch = async (url, init) => {
    calls.push({ method: String(url).split("/").pop(), body: JSON.parse(init.body) });
    return { json: async () => ({ ok: true, result: { message_id: 1 } }) };
  };
});
afterEach(() => { globalThis.fetch = realFetch; });

let ip = 0;
function call(body, headers = {}) {
  const req = { method: "POST", body, headers: { "x-forwarded-for": `10.0.0.${++ip}`, ...headers } };
  const res = { code: 0, data: null, status(c) { this.code = c; return this; }, json(d) { this.data = d; return this; } };
  return order(req, res).then(() => res);
}
const good = { lang: "ru", mode: "take", when: "asap", name: "Ali", phone: "+998 90 123 45 67", items: [{ id: "latte", q: 2 }, { id: "cheesecake", q: 1 }] };

test("menu is small, every item has a valid category, price and both languages", () => {
  assert.ok(MENU.length >= 10 && MENU.length <= 15);
  const cats = new Set(CATEGORIES.map((c) => c.id));
  assert.equal(new Set(MENU.map((m) => m.id)).size, MENU.length);
  for (const m of MENU) {
    assert.ok(cats.has(m.cat), m.id);
    assert.ok(Number.isInteger(m.price) && m.price >= 10000 && m.price <= 300000, m.id);
    assert.ok(m.uz && m.ru && m.desc.uz && m.desc.ru && m.icon && m.size, m.id);
  }
  assert.ok(MENU.some((m) => m.cat === "gift"));
});

test("no trace of the original cafe in the sources", async () => {
  const { readdirSync, readFileSync, statSync } = await import("node:fs");
  const { join } = await import("node:path");
  const root = new URL("..", import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1");
  const walk = (d) => readdirSync(d).flatMap((f) => {
    if (f === "node_modules" || f === ".git") return [];
    const p = join(d, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
  const needle = ["par", "varda"].join(""); // split so this test does not find itself
  for (const f of walk(root)) assert.ok(!readFileSync(f, "utf8").toLowerCase().includes(needle), f);
});

test("phone numbers", () => {
  assert.equal(normPhone("+998 90 123 45 67"), "+998901234567");
  assert.equal(normPhone("901234567"), "+998901234567");
  assert.equal(normPhone("+998 90 123"), null);
});

test("parseOrder drops unknown items and checks contacts", () => {
  assert.equal(parseOrder({ ...good, items: [{ id: "nope", q: 1 }] }).error, "empty");
  assert.equal(parseOrder({ ...good, phone: "123" }).error, "contact");
  assert.equal(parseOrder({ ...good, name: " " }).error, "contact");
  const { order: o } = parseOrder({ ...good, items: [...good.items, { id: "latte", q: 0 }, { id: "x", q: 1 }] });
  assert.equal(o.items.length, 2);
});

test("totals come from data.js, dine-in adds the service charge", () => {
  const { order: o } = parseOrder({ ...good, mode: "here", table: "7" });
  const latte = MENU.find((m) => m.id === "latte").price, cake = MENU.find((m) => m.id === "cheesecake").price;
  const card = buildCard(o, { no: "AB23", user: null, l: "ru" });
  const sub = latte * 2 + cake;
  assert.equal(card.total, sub + Math.round(sub * CAFE.servicePct / 100));
  assert.equal(card.mode, "h7");
  assert.match(card.text, /стол 7/);
  assert.match(buildCard(o, { no: "AB23", user: null, l: "uz" }).text, /stol 7/);
});

test("without a bot token the order is accepted and printed, nothing goes to Telegram", async () => {
  const log = console.log; let printed = "";
  console.log = (s) => { printed += s; };
  try {
    const r = await call({ order: { ...good, items: [{ id: "latte", q: 1, price: 1 }] } });
    assert.equal(r.code, 200);
    assert.equal(r.data.delivered, "console");
    assert.equal(r.data.total, MENU.find((m) => m.id === "latte").price); // the browser's price is ignored
    assert.match(printed, new RegExp(`#${r.data.no}`));
  } finally { console.log = log; }
  assert.equal(calls.length, 0);
});

test("browser order with a token and manager chat goes to the manager with status buttons", async () => {
  process.env.BOT_TOKEN = "123:TEST";
  process.env.MANAGER_CHAT_ID = "555";
  const r = await call({ order: good });
  assert.equal(r.code, 200);
  assert.equal(r.data.delivered, "telegram");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].method, "sendMessage");
  assert.equal(calls[0].body.chat_id, "555");
  assert.match(calls[0].body.text, /Латте/);
  assert.match(calls[0].body.reply_markup.inline_keyboard[0][0].callback_data, new RegExp(`^st\\|1\\|0\\|${r.data.no}\\|ru\\|t$`));
});

test("a forged Telegram initData is rejected", async () => {
  process.env.BOT_TOKEN = "123:TEST";
  const r = await call({ initData: "user=%7B%22id%22%3A1%7D&auth_date=9999999999&hash=abc", order: good });
  assert.equal(r.code, 401);
});

test("a valid Telegram initData: the guest gets a receipt", async () => {
  process.env.BOT_TOKEN = "123:TEST";
  process.env.MANAGER_CHAT_ID = "555";
  const p = new URLSearchParams({ user: JSON.stringify({ id: 42, first_name: "Ali" }), auth_date: String(Math.floor(Date.now() / 1000)) });
  const check = [...p.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join("\n");
  const key = crypto.createHmac("sha256", "WebAppData").update("123:TEST").digest();
  p.set("hash", crypto.createHmac("sha256", key).update(check).digest("hex"));
  const r = await call({ initData: p.toString(), order: good });
  assert.equal(r.code, 200);
  assert.deepEqual(calls.map((c) => c.body.chat_id), ["555", 42]);
});

test("the same browser cannot send orders back to back", async () => {
  const log = console.log; console.log = () => {};
  try {
    const h = { "x-forwarded-for": "10.9.9.9" };
    const req = (body) => { const res = { status(c) { this.code = c; return this; }, json(d) { this.data = d; return this; } }; return order({ method: "POST", body, headers: h }, res).then(() => res); };
    assert.equal((await req({ order: good })).code, 200);
    assert.equal((await req({ order: good })).code, 429);
  } finally { console.log = log; }
});

test("only the manager chat can press status buttons; browser orders notify nobody else", async () => {
  process.env.BOT_TOKEN = "123:TEST";
  process.env.MANAGER_CHAT_ID = "555";
  const q = (chat) => ({ callback_query: { id: "q", data: "st|1|0|AB23|ru|t", from: { first_name: "Mia" },
    message: { message_id: 9, chat: { id: chat }, text: "card", entities: [] } } });
  await handleUpdate(q(777), "http://localhost");
  assert.deepEqual(calls.map((c) => c.method), ["answerCallbackQuery"]);
  calls = [];
  await handleUpdate(q(555), "http://localhost");
  assert.deepEqual(calls.map((c) => c.method), ["editMessageText", "answerCallbackQuery"]);
  assert.match(calls[0].body.text, /Принят — Mia/);
});
