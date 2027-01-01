import * as D from "/data.js";
const { fmt, normPhone } = D;

const tg = window.Telegram?.WebApp;
const inTelegram = Boolean(tg?.initData);
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const params = new URLSearchParams(location.search);

/* ---------- category presets ---------- */
// What the order form asks for, by kind of business. The default Demo Cafe uses "cafe".
const MONTHS = {
  ru: ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"],
  uz: ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avg", "sen", "okt", "noy", "dek"],
};
const SLOTS = ["09:00–12:00", "12:00–15:00", "15:00–18:00", "18:00–21:00"];
const PRESETS = {
  cafe: { icon: "☕", group: { ru: "Меню", uz: "Menyu" }, modes: ["take", "here"], when: "soon", service: true, extra: [] },
  bakery: { icon: "🎂", group: { ru: "Торты и выпечка", uz: "Tortlar va pishiriqlar" }, modes: ["take", "delivery"], when: "date", dayFrom: 1, service: false, extra: ["inscription"] },
  flowers: { icon: "💐", group: { ru: "Букеты", uz: "Guldastalar" }, modes: ["delivery", "take"], when: "date", dayFrom: 0, service: false, extra: ["recipient", "postcard"] },
  food: { icon: "🍔", group: { ru: "Меню", uz: "Menyu" }, modes: ["delivery", "take"], when: "soon", service: false, extra: [] },
  clothes: { icon: "👗", group: { ru: "В наличии", uz: "Sotuvda bor" }, modes: ["delivery", "take"], when: "date", dayFrom: 0, service: false, extra: ["size"] },
};

/* ---------- brand (sales mockups) ---------- */
// ?brand=<slug> loads mockups/brands/<slug>.json. A mockup never calls the order API and saves nothing.
const brandSlug = (params.get("brand") || "").toLowerCase().replace(/[^a-z0-9-]/g, "");
const brand = brandSlug ? await fetch(`/brands/${brandSlug}.json`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null) : null;
const mock = Boolean(brand);
const hex = (c) => (/^#[0-9a-f]{6}$/i.test(String(c || "")) ? c : null);

function fromBrand(b) {
  const category = PRESETS[b.category] ? b.category : "cafe";
  const p = PRESETS[category];
  const cats = [];
  const menu = (Array.isArray(b.items) ? b.items : []).slice(0, 20).map((it, k) => {
    const ru = it.group || p.group.ru, uz = it.groupUz || (it.group ? it.group : p.group.uz);
    let c = cats.find((x) => x.ru === ru);
    if (!c) cats.push((c = { id: "g" + cats.length, ru, uz }));
    return {
      id: "i" + k, cat: c.id, price: Number.isFinite(it.price) ? Math.round(it.price) : null,
      icon: it.emoji || p.icon, ru: String(it.name || ""), uz: String(it.nameUz || it.name || ""),
      size: it.size ? { ru: it.size, uz: it.sizeUz || it.size } : "",
      desc: { ru: it.desc || "", uz: it.descUz || it.desc || "" },
      sizes: Array.isArray(it.sizes) ? it.sizes.map(String) : [], unit: it.unit === "kg" ? "kg" : "", star: Boolean(it.star),
    };
  });
  const cafe = {
    category, name: { ru: String(b.name || ""), uz: String(b.nameUz || b.name || "") },
    logo: String(b.logoText || b.emoji || ""), tagline: { ru: b.tagline?.ru || "", uz: b.tagline?.uz || b.tagline?.ru || "" },
    hours: b.hours || "", phone: b.phone || "", phoneHref: b.phone ? "tel:" + String(b.phone).replace(/[^\d+]/g, "") : "",
    address: b.address ? { ru: b.address, uz: b.addressUz || b.address } : null,
    servicePct: p.service ? 10 : 0,
  };
  return { CAFE: cafe, CATEGORIES: cats, MENU: menu };
}

const { CAFE, CATEGORIES, MENU } = brand ? fromBrand(brand)
  : { CAFE: { ...D.CAFE, category: "cafe", logo: "", tagline: null }, CATEGORIES: D.CATEGORIES, MENU: D.MENU };
const P = PRESETS[CAFE.category];
const isOpen = () => mock || D.isOpenNow();
const open2 = String(D.CAFE.openH).padStart(2, "0") + ":00";

const T = {
  ru: {
    tabHome: "Главная", tabMenu: "Меню", tabCart: "Корзина",
    heroTitle: "Кофе, завтраки и десерты",
    heroText: "Закажите заранее: к вашему приходу всё будет готово.",
    orderBtn: "Выбрать из меню", repeat: "Повторить прошлый заказ",
    openNow: "Сейчас открыто", closedNow: "Сейчас закрыто", hours: "Ежедневно",
    popular: "Популярное", star: "Хит",
    soum: "сум", kg: "кг", onRequest: "по запросу", add: "Добавить", toCart: "Перейти в корзину",
    cartTitle: "Корзина", cartEmpty: "Корзина пока пустая", toMenu: "Открыть меню",
    how: "Как получите?", take: "С собой", pickup: "Самовывоз", here: "В зале", delivery: "Доставка",
    table: "Номер стола (необязательно)", tableShort: "стол", address: "Адрес доставки",
    when: "К какому времени?", asap: "Как можно скорее", in30: "Через 30 минут", in60: "Через час",
    day: "Дата", slot: "Время", today: "Сегодня", tomorrow: "Завтра",
    atOpen: `К открытию, ${open2}`, closedHint: `Кафе сейчас закрыто: заказ приготовят к ${open2}.`,
    inscription: "Надпись на торте", inscriptionPh: "Например: С днём рождения, мама!",
    recipient: "Получатель", recipientName: "Имя получателя", recipientPhone: "Телефон получателя",
    postcard: "Текст открытки", postcardPh: "Например: С праздником!",
    contact: "Контакты", name: "Ваше имя", phone: "Телефон", phoneTg: "Отправить номер из Telegram",
    commentPh: "Комментарий, например: без сахара",
    subtotal: "Товары", service: (p) => `Обслуживание ${p}%`, total: "Итого",
    askNote: "Цену позиций «по запросу» уточнит менеджер", deliveryNote: "Стоимость доставки уточнит менеджер",
    submit: "Оформить заказ", sending: "Отправляем…",
    errName: "Напишите имя", errPhone: "Напишите номер телефона полностью: +998 XX XXX XX XX",
    errSend: "Заказ не отправился. Проверьте интернет и нажмите ещё раз.", errWait: "Заказ уже отправлен. Подождите несколько секунд.",
    doneTitle: "Заказ отправлен", doneNo: "Номер",
    doneTg: "Каждое изменение статуса придёт сообщением в этот чат.",
    doneDemo: "Это демо: статус меняется сам. В рабочей версии его меняет менеджер кнопкой в Telegram.",
    st: ["Отправлен", "Менеджер принял", "Готовится", "Готово"],
    stSub: ["Заказ дошёл до нас", "Менеджер увидел заказ", "Уже готовим", "Назовите номер при получении"], stHere: "Принесём к вашему столу",
    again: "Заказать ещё", added: "Добавлено в корзину",
    mockMark: "Макет · Izzy Team", order: "Заказ", orders: "заказы", bot: "бот",
    cardLabel: "Так менеджер видит новый заказ в Telegram",
    bAccept: "✅ Принять", bCooking: "👨‍🍳 Готовится", bReady: "🛍 Готов", bOnWay: "🚚 В пути", bCancel: "✖️ Отменить",
  },
  uz: {
    tabHome: "Asosiy", tabMenu: "Menyu", tabCart: "Savat",
    heroTitle: "Qahva, nonushta va shirinliklar",
    heroText: "Oldindan buyurtma bering: kelganingizda tayyor bo'ladi.",
    orderBtn: "Menyudan tanlash", repeat: "Oxirgi buyurtmani takrorlash",
    openNow: "Hozir ochiq", closedNow: "Hozir yopiq", hours: "Har kuni",
    popular: "Ommabop", star: "Xit",
    soum: "so'm", kg: "kg", onRequest: "so'rov bo'yicha", add: "Qo'shish", toCart: "Savatga o'tish",
    cartTitle: "Savat", cartEmpty: "Savat hozircha bo'sh", toMenu: "Menyuni ochish",
    how: "Qanday olasiz?", take: "Olib ketaman", pickup: "O'zim olib ketaman", here: "Zalda", delivery: "Yetkazib berish",
    table: "Stol raqami (ixtiyoriy)", tableShort: "stol", address: "Yetkazish manzili",
    when: "Qachon tayyor bo'lsin?", asap: "Iloji boricha tez", in30: "30 daqiqada", in60: "1 soatda",
    day: "Sana", slot: "Vaqt", today: "Bugun", tomorrow: "Ertaga",
    atOpen: `Ochilishiga, ${open2}`, closedHint: `Kafe hozir yopiq: buyurtma ${open2} ga tayyorlanadi.`,
    inscription: "Tortdagi yozuv", inscriptionPh: "Masalan: Tug'ilgan kuning bilan, onajon!",
    recipient: "Qabul qiluvchi", recipientName: "Qabul qiluvchining ismi", recipientPhone: "Qabul qiluvchining telefoni",
    postcard: "Otkritka matni", postcardPh: "Masalan: Bayramingiz bilan!",
    contact: "Aloqa", name: "Ismingiz", phone: "Telefon", phoneTg: "Telegram raqamimni yuborish",
    commentPh: "Izoh, masalan: shakarsiz",
    subtotal: "Mahsulotlar", service: (p) => `Xizmat ${p}%`, total: "Jami",
    askNote: "«So'rov bo'yicha» narxini menejer aytadi", deliveryNote: "Yetkazish narxini menejer aytadi",
    submit: "Buyurtma berish", sending: "Yuborilmoqda…",
    errName: "Ismingizni yozing", errPhone: "Telefon raqamini to'liq yozing: +998 XX XXX XX XX",
    errSend: "Buyurtma yuborilmadi. Internetni tekshirib, qayta bosing.", errWait: "Buyurtma allaqachon yuborildi. Bir necha soniya kuting.",
    doneTitle: "Buyurtma yuborildi", doneNo: "Raqam",
    doneTg: "Har bir o'zgarish shu chatga xabar bo'lib keladi.",
    doneDemo: "Bu demo: holat o'zi almashadi. Ishchi versiyada uni menejer Telegramda tugma bilan o'zgartiradi.",
    st: ["Yuborildi", "Menejer qabul qildi", "Tayyorlanmoqda", "Tayyor"],
    stSub: ["Buyurtma bizga yetib keldi", "Menejer buyurtmani ko'rdi", "Tayyorlayapmiz", "Olishda raqamni ayting"], stHere: "Stolingizga olib kelamiz",
    again: "Yana buyurtma berish", added: "Savatga qo'shildi",
    mockMark: "Maket · Izzy Team", order: "Buyurtma", orders: "buyurtmalar", bot: "bot",
    cardLabel: "Menejer yangi buyurtmani Telegramda shunday ko'radi",
    bAccept: "✅ Qabul qilish", bCooking: "👨‍🍳 Tayyorlanmoqda", bReady: "🛍 Tayyor", bOnWay: "🚚 Yo'lda", bCancel: "✖️ Bekor qilish",
  },
};

/* ---------- state ---------- */
const store = mock ? { get: (k, d) => d, set() {} } : {
  get(k, d) { try { return JSON.parse(localStorage.getItem("democafe." + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem("democafe." + k, JSON.stringify(v)); } catch {} },
};
const userLang = String(tg?.initDataUnsafe?.user?.language_code || navigator.language || "ru").slice(0, 2);
let lang = T[params.get("lang")] ? params.get("lang")
  : store.get("lang", mock ? (brand.language === "uz" ? "uz" : "ru") : userLang === "uz" ? "uz" : "ru");
if (!T[lang]) lang = "ru";
let cart = store.get("cart", { items: {} });
const FORM0 = { mode: P.modes[0], when: "asap", table: "", address: "", day: "0", slot: "1", inscription: "", recipient: "", rphone: "+998 ", postcard: "",
  name: tg?.initDataUnsafe?.user?.first_name || "", phone: "+998 ", comment: "" };
let form = { ...FORM0, ...store.get("form", {}) };
if (!P.modes.includes(form.mode)) form.mode = P.modes[0];
let lastOrder = null;
// A clothes shop has a catalogue, not a menu, and nothing is cooked there.
const SHOP = {
  ru: { tabMenu: "Каталог", toMenu: "Открыть каталог", bCooking: "📦 Собираем", size: "Размер" },
  uz: { tabMenu: "Katalog", toMenu: "Katalogni ochish", bCooking: "📦 Yig'ilmoqda", size: "O'lcham" },
};
if (CAFE.category === "clothes") for (const code of ["ru", "uz"]) Object.assign(T[code], SHOP[code]);
const t = () => T[lang];
const L = (o) => o[lang] ?? o.ru;
const byId = Object.fromEntries(MENU.map((m) => [m.id, m]));
const save = () => { store.set("cart", cart); store.set("form", form); };
const haptic = (k = "light") => { try { k === "ok" ? tg.HapticFeedback.notificationOccurred("success") : tg.HapticFeedback.impactOccurred(k); } catch {} };
const money = (n) => `${fmt(n)} ${t().soum}`;
const sizeOf = (m) => (typeof m.size === "string" ? m.size : L(m.size));
const qtyText = (m, q) => (m.unit === "kg" ? `${String(q).replace(".", ",")} ${t().kg}` : String(q));
const priceText = (m) => (m.price == null ? t().onRequest : m.unit === "kg" ? `${money(m.price)} / ${t().kg}` : money(m.price));
const chosenSize = (m) => (m.sizes?.length ? (m.sizes.includes(form["size-" + m.id]) ? form["size-" + m.id] : m.sizes[0]) : "");
const lineText = (m, q) => (m.price == null ? t().onRequest : money(Math.round(m.price * q)));
const modeLabel = (v) => (v === "take" ? (CAFE.category === "cafe" ? t().take : t().pickup) : t()[v]);

cart.items = Object.fromEntries(Object.entries(cart.items || {}).filter(([id, q]) => byId[id] && q > 0));
const itemCount = () => Object.entries(cart.items).reduce((a, [id, q]) => a + (byId[id].unit === "kg" ? 1 : q), 0);
const subtotal = () => Object.entries(cart.items).reduce((s, [id, q]) => s + Math.round((byId[id]?.price || 0) * q), 0);
const askPrice = () => Object.keys(cart.items).some((id) => byId[id].price == null);
const serviceFee = () => (P.service && form.mode === "here" ? Math.round(subtotal() * CAFE.servicePct / 100) : 0);

// Sample order for screenshots: ?demo=1 fills the cart and the form.
const DEMO = {
  ru: { name: "Дилноза", address: "ул. Шота Руставели, 12, кв. 5", inscription: "С днём рождения, мама!", recipient: "Мадина", postcard: "С праздником! Ты самая лучшая", comment: "Позвоните за 10 минут", table: "7" },
  uz: { name: "Dilnoza", address: "Shota Rustaveli ko'chasi, 12, 5-xonadon", inscription: "Tug'ilgan kuningiz bilan, onajon!", recipient: "Madina", postcard: "Bayramingiz bilan! Siz eng yaxshisiz", comment: "10 daqiqa oldin qo'ng'iroq qiling", table: "7" },
};
if (mock && params.get("demo") === "1") {
  const priced = MENU.filter((m) => m.price != null);
  const ask = MENU.find((m) => m.price == null);
  const pick = [...priced.slice(0, 2), ...(ask ? [ask] : priced.slice(2, 3))];
  cart = { items: Object.fromEntries(pick.map((m, k) => [m.id, m.unit === "kg" ? (k ? 1 : 1.5) : k ? 1 : 2])) };
  form = { ...form, ...DEMO[lang], phone: "+998 90 123 45 67", rphone: "+998 93 765 43 21", day: String(1 - (P.dayFrom || 0)), slot: "1", when: "asap",
    mode: P.modes.includes("delivery") ? "delivery" : P.modes[0] };
  if (brand.sampleAddress) form.address = brand.sampleAddress;
  if (CAFE.category === "clothes") {
    cart = { items: Object.fromEntries(MENU.slice(0, 2).map((m) => [m.id, 1])) };
    for (const m of MENU) form["size-" + m.id] = m.sizes[1] ?? m.sizes[0];
  }
  if (form.mode !== "delivery") form.address = "";
}

/* ---------- brand colours ---------- */
const lum = (c) => {
  const n = parseInt(c.slice(1), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  return .2126 * r + .7152 * g + .0722 * b;
};
if (brand && hex(brand.primaryColor)) {
  const s = document.documentElement.style, p = brand.primaryColor;
  s.setProperty("--accent", p);
  s.setProperty("--accent-press", `color-mix(in srgb, ${p} 82%, #000)`);
  s.setProperty("--on-accent", lum(p) > .45 ? "#1E1D1B" : "#FFFFFF");
  s.setProperty("--warn", hex(brand.accentColor) || p);
  s.setProperty("--surface-2", `color-mix(in srgb, ${p} 11%, #fff)`);
  s.setProperty("--bg", `color-mix(in srgb, ${p} 4%, #fafafa)`);
  s.setProperty("--tint", `linear-gradient(135deg, color-mix(in srgb, ${p} 14%, #fff), color-mix(in srgb, ${p} 28%, #fff))`);
}

/* ---------- shell ---------- */
const view = $("#view");
let route = "home";
const ROUTES = mock ? ["home", "menu", "cart", "done", "card"] : ["home", "menu", "cart", "done"];

function setChrome() {
  document.documentElement.lang = lang;
  document.title = L(CAFE.name) + (mock ? ` · ${t().mockMark}` : "");
  $("#brand").textContent = (CAFE.logo ? CAFE.logo + " " : "") + L(CAFE.name);
  document.body.classList.toggle("card-mode", route === "card");
  if (mock) $("#mockmark").textContent = t().mockMark;
  document.querySelectorAll("[data-t]").forEach((el) => { el.textContent = t()[el.dataset.t]; });
  document.querySelectorAll("[data-lang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === lang)));
  document.querySelectorAll(".tabs [data-go]").forEach((b) => { if (b.dataset.go === route) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
  updateCartUI(false);
}

function updateCartUI(bump = true) {
  const n = itemCount();
  const badge = $("#badge");
  badge.hidden = n === 0;
  badge.textContent = n;
  if (bump && n) { badge.classList.remove("bump"); void badge.offsetWidth; badge.classList.add("bump"); }
  $("#cartbar").hidden = n === 0 || ["cart", "done", "card"].includes(route);
  $("#cartbar-count").textContent = n;
  $("#cartbar-label").textContent = t().toCart;
  $("#cartbar-sum").textContent = subtotal() ? money(subtotal()) : "";
}

function go(r, { push = true } = {}) {
  route = r;
  if (push && location.hash !== "#" + r) history.pushState(null, "", location.search + "#" + r);
  render();
  window.scrollTo(0, 0);
  if (tg?.BackButton && !mock) { r === "home" ? tg.BackButton.hide() : tg.BackButton.show(); }
}

function render() {
  setChrome();
  const fn = { home: viewHome, menu: viewMenu, cart: viewCart, done: viewDone, card: viewCard }[route] || viewHome;
  view.innerHTML = fn();
  if (!mock) { view.classList.remove("view-in"); void view.offsetWidth; view.classList.add("view-in"); }
  after[route]?.();
}

/* ---------- home ---------- */
function viewHome() {
  const open = isOpen();
  const stars = MENU.filter((m) => m.star);
  const picks = stars.length ? stars : MENU.slice(0, 4);
  const heroIcons = mock ? [...new Set(MENU.map((m) => m.icon))].slice(0, 3) : ["☕", "🥐", "🍰"];
  const title = CAFE.tagline ? L(CAFE.tagline) || L(CAFE.name) : t().heroTitle;
  return `
  <div class="hero" aria-hidden="true">${heroIcons.map((i) => `<span>${i}</span>`).join("")}</div>
  <section class="home-head">
    <h1>${esc(title)}</h1>
    <p>${esc(t().heroText)}</p>
  </section>
  <div class="home-actions">
    ${store.get("last", null) && !itemCount() ? `<button class="btn btn-line" data-repeat>${esc(t().repeat)}</button>` : ""}
    <button class="btn btn-main" data-go="menu">${esc(t().orderBtn)}</button>
  </div>
  <section class="picks">
    <h2>${esc(t().popular)}</h2>
    <div class="rail">
      ${picks.map((m) => `<div class="pick"><div class="ph" aria-hidden="true">${m.icon}</div><b>${esc(L(m))}</b><span>${esc(priceText(m))}</span>
        <button class="btn btn-line btn-sm" data-inc="${m.id}">${esc(t().add)}</button></div>`).join("")}
    </div>
  </section>
  ${CAFE.hours || CAFE.address || CAFE.phone ? `<div class="visit">
    ${CAFE.hours ? `<div><svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 10.4 3.5 2.1-1 1.7L11 13V6h2z"/></svg>
      <span>${mock ? "" : `<span class="open-dot ${open ? "" : "closed"}"></span>${esc(open ? t().openNow : t().closedNow)}. `}${esc(t().hours)} ${esc(CAFE.hours)}</span></div>` : ""}
    ${CAFE.address ? `<div><svg viewBox="0 0 24 24"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5z"/></svg><span>${esc(L(CAFE.address))}</span></div>` : ""}
    ${CAFE.phone ? `<a href="${esc(CAFE.phoneHref)}"><svg viewBox="0 0 24 24"><path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg><span>${esc(CAFE.phone)}</span></a>` : ""}
  </div>` : ""}`;
}

/* ---------- menu ---------- */
function rowRight(m) {
  const q = cart.items[m.id] || 0;
  const ctl = q
    ? `<span class="step"><button data-dec="${m.id}" aria-label="−">−</button><span>${esc(qtyText(m, q))}</span><button data-inc="${m.id}" aria-label="+">+</button></span>`
    : `<button class="add" data-inc="${m.id}" aria-label="${esc(t().add)}: ${esc(L(m))}">+</button>`;
  return `<span class="price">${esc(priceText(m))}</span>${ctl}`;
}
function viewMenu() {
  return `
  ${CATEGORIES.length > 1 ? `<div class="cats" role="group">${CATEGORIES.map((c, i) => `<button data-cat="${c.id}" aria-pressed="${i === 0}">${esc(L(c))}</button>`).join("")}</div>` : ""}
  ${CATEGORIES.map((c) => `
    <section class="menu-sec" id="cat-${c.id}">
      <h2>${esc(L(c))}</h2>
      ${MENU.filter((m) => m.cat === c.id).map((m) => `
        <div class="row" data-row="${m.id}">
          <div class="icon" aria-hidden="true">${m.icon}</div>
          <div class="row-main">
            <div class="row-name">${esc(L(m))}${m.star ? `<span class="star">${esc(t().star)}</span>` : ""}</div>
            <div class="row-sub">${esc([L(m.desc), sizeOf(m)].filter(Boolean).join(" · "))}</div>
          </div>
          <div class="row-right">${rowRight(m)}</div>
        </div>`).join("")}
    </section>`).join("")}`;
}
function refreshRow(id) {
  const el = view.querySelector(`[data-row="${id}"] .row-right`);
  if (el) el.innerHTML = rowRight(byId[id]);
}
function changeQty(id, dir) {
  const m = byId[id];
  if (!m) return;
  const cur = cart.items[id] || 0;
  // Cakes by weight: from 1 kg in steps of 0.5 kg.
  let q = m.unit === "kg" ? (dir > 0 ? (cur ? cur + .5 : 1) : cur > 1 ? cur - .5 : 0) : cur + dir;
  q = Math.min(50, q);
  if (q <= 0) delete cart.items[id]; else cart.items[id] = q;
  save();
  haptic();
  if (route === "menu") refreshRow(id);
  if (route === "cart") { const y = scrollY; render(); scrollTo(0, y); }
  if (route === "home" && dir > 0) toast(t().added);
  updateCartUI(dir > 0);
}
const after = {
  menu() {
    const chips = [...view.querySelectorAll("[data-cat]")];
    if (!chips.length) return;
    const io = new IntersectionObserver((ents) => {
      ents.forEach((e) => {
        if (!e.isIntersecting) return;
        const id = e.target.id.slice(4);
        chips.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.cat === id)));
      });
    }, { rootMargin: "-120px 0px -65% 0px" });
    chips.forEach((b) => { const s = $("#cat-" + b.dataset.cat); if (s) io.observe(s); });
  },
};

/* ---------- cart ---------- */
function dayLabel(i) {
  const k = (P.dayFrom || 0) + Number(i);
  if (k === 0) return t().today;
  if (k === 1) return t().tomorrow;
  // Month names by hand: browsers format uz-Latn dates inconsistently ("M12 18").
  const d = new Date(Date.now() + 5 * 3600e3 + k * 864e5); // Tashkent date
  return `${d.getUTCDate()} ${MONTHS[lang][d.getUTCMonth()]}`;
}
function viewCart() {
  const items = Object.entries(cart.items);
  if (!items.length) {
    return `<h1 class="page-title">${esc(t().cartTitle)}</h1>
      <div class="empty"><p>${esc(t().cartEmpty)}</p><button class="btn btn-main" data-go="menu">${esc(t().toMenu)}</button></div>`;
  }
  const f = form, s = subtotal(), fee = serviceFee();
  const seg = (key, opts, cls = "") => `<div class="seg ${cls}" role="group">${opts.map(([v, label]) => `<button data-form="${key}" data-val="${v}" aria-pressed="${String(f[key]) === String(v)}">${esc(label)}</button>`).join("")}</div>`;
  const input = (key, ph, attrs = "") => `<input class="field" data-input="${key}" placeholder="${esc(ph)}" value="${esc(f[key])}" ${attrs}>`;
  let when;
  if (P.when === "date") {
    when = `<div class="group"><b>${esc(t().day)}</b>${seg("day", [0, 1, 2, 3].map((i) => [String(i), dayLabel(i)]))}</div>
      <div class="group"><b>${esc(t().slot)}</b>${seg("slot", SLOTS.map((x, i) => [String(i), x]), "seg-2")}</div>`;
  } else {
    when = `<div class="group"><b>${esc(t().when)}</b>${isOpen() ? seg("when", [["asap", t().asap], ["30", t().in30], ["60", t().in60]]) : `${seg("when", [["open", t().atOpen]])}<p class="hint">${esc(t().closedHint)}</p>`}</div>`;
  }
  return `
  <h1 class="page-title">${esc(t().cartTitle)}</h1>
  ${items.map(([id, q]) => { const m = byId[id]; return `
    <div class="line"><div class="row-name">${esc(L(m))}</div>
      <div class="row-right"><span class="price">${esc(lineText(m, q))}</span>
      <span class="step"><button data-dec="${id}" aria-label="−">−</button><span>${esc(qtyText(m, q))}</span><button data-inc="${id}" aria-label="+">+</button></span></div>
      <div class="row-sub">${esc([priceText(m), sizeOf(m)].filter(Boolean).join(" · "))}</div>${m.sizes?.length ? `<div class="seg" role="group" aria-label="${esc(t().size)}" style="grid-column:1/-1;margin-top:8px">${m.sizes.map((x) => `<button data-form="size-${id}" data-val="${esc(x)}" aria-pressed="${chosenSize(m) === x}">${esc(x)}</button>`).join("")}</div>` : ""}</div>`; }).join("")}

  <div class="group"><b>${esc(t().how)}</b>${seg("mode", P.modes.map((v) => [v, modeLabel(v)]))}
    ${f.mode === "here" ? `<div style="margin-top:10px">${input("table", t().table, 'inputmode="numeric" maxlength="3"')}</div>` : ""}
    ${f.mode === "delivery" ? `<div style="margin-top:10px">${input("address", t().address, 'autocomplete="street-address" maxlength="120"')}</div>` : ""}</div>
  ${when}
  ${P.extra.includes("inscription") ? `<div class="group"><b>${esc(t().inscription)}</b>${input("inscription", t().inscriptionPh, 'maxlength="60"')}</div>` : ""}
  ${P.extra.includes("recipient") ? `<div class="group stack"><b>${esc(t().recipient)}</b>${input("recipient", t().recipientName, 'maxlength="60"')}${input("rphone", t().recipientPhone, 'type="tel"')}</div>` : ""}
  ${P.extra.includes("postcard") ? `<div class="group"><b>${esc(t().postcard)}</b><textarea class="field" data-input="postcard" maxlength="200" placeholder="${esc(t().postcardPh)}">${esc(f.postcard)}</textarea></div>` : ""}
  <div class="group stack"><b>${esc(t().contact)}</b>
    ${input("name", t().name, 'autocomplete="given-name" maxlength="60"')}
    ${input("phone", t().phone, 'type="tel" autocomplete="tel"')}
    ${inTelegram && !mock && tg.requestContact ? `<button class="btn btn-line" data-contact>${esc(t().phoneTg)}</button>` : ""}
    <textarea class="field" data-input="comment" maxlength="200" placeholder="${esc(t().commentPh)}">${esc(f.comment)}</textarea>
  </div>
  <div class="totals">
    <div><span>${esc(t().subtotal)}</span><span>${money(s)}</span></div>
    ${fee ? `<div><span>${esc(t().service(CAFE.servicePct))}</span><span>${money(fee)}</span></div>` : ""}
    <div class="sum"><span>${esc(t().total)}</span><span>${money(s + fee)}</span></div>
    ${askPrice() ? `<small>${esc(t().askNote)}</small>` : ""}
    ${f.mode === "delivery" ? `<small>${esc(t().deliveryNote)}</small>` : ""}
  </div>
  <div class="submit"><button class="btn btn-main" id="submit">${esc(t().submit)}</button><p class="err" id="err" hidden></p></div>`;
}

async function submitOrder(btn) {
  const err = $("#err");
  const phone = normPhone(form.phone);
  const fail = (m) => { err.hidden = false; err.textContent = m; haptic("rigid"); };
  if (!form.name.trim()) return fail(t().errName);
  if (!phone) return fail(t().errPhone);
  err.hidden = true;
  if (mock) { // a mockup only shows the flow, nothing is sent
    lastOrder = { no: D.orderNo(), live: false, step: 0, total: subtotal() + serviceFee(), mode: form.mode };
    return go("done");
  }
  btn.disabled = true; btn.textContent = t().sending;
  const order = {
    lang, mode: form.mode, when: isOpen() ? (form.when === "open" ? "asap" : form.when) : "open",
    table: form.table.trim(), name: form.name.trim(), phone, comment: form.comment.trim(),
    items: Object.entries(cart.items).map(([id, q]) => ({ id, q })),
  };
  let j;
  try {
    const r = await fetch("/api/order", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ initData: inTelegram ? tg.initData : undefined, order }) });
    j = await r.json().catch(() => ({}));
    if (r.status === 429) { btn.disabled = false; btn.textContent = t().submit; return fail(t().errWait); }
    if (!r.ok || !j.ok) throw new Error(j.error || r.status);
  } catch (e) {
    console.error(e);
    btn.disabled = false; btn.textContent = t().submit;
    return fail(t().errSend);
  }
  // In Telegram the guest gets real status messages from the manager; in a browser the tracker is a demo.
  lastOrder = { no: j.no, live: inTelegram && j.delivered === "telegram", step: 0, total: j.total, mode: form.mode };
  store.set("last", { items: cart.items });
  cart = { items: {} };
  save();
  haptic("ok");
  go("done");
}

/* ---------- done ---------- */
let demoTimer;
function viewDone() {
  if (!lastOrder) return viewHome();
  const o = lastOrder;
  return `<section class="done">
    <h1>${esc(t().doneTitle)}</h1>
    <p>${esc(t().doneNo)} <span class="no">#${esc(o.no)}</span>, ${money(o.total)}</p>
    <ol class="track" id="track">${t().st.map((s, i) => `<li class="${i <= o.step ? "on" : ""} ${i === o.step ? "now" : ""}"><i class="dot"></i><b>${esc(s)}</b>${esc(i === 3 && o.mode === "here" ? t().stHere : t().stSub[i])}</li>`).join("")}</ol>
    <p>${esc(o.live ? t().doneTg : t().doneDemo)}</p>
    <div class="home-actions" style="padding:22px 0 0"><button class="btn btn-line" data-go="menu">${esc(t().again)}</button></div>
  </section>`;
}
after.done = () => {
  clearInterval(demoTimer);
  if (!lastOrder || lastOrder.live) return;
  demoTimer = setInterval(() => {
    if (route !== "done" || lastOrder.step >= 3) return clearInterval(demoTimer);
    lastOrder.step++;
    haptic(lastOrder.step === 3 ? "ok" : "light");
    toast(t().st[lastOrder.step]);
    view.innerHTML = viewDone();
  }, 3200);
};

/* ---------- manager's Telegram card (mockup only: an HTML imitation, not Telegram) ---------- */
function cardHtml() {
  const c = t(), f = form, s = subtotal(), fee = serviceFee();
  const how = f.mode === "delivery" ? `🚚 ${c.delivery}${f.address ? `: ${esc(f.address)}` : ""}`
    : f.mode === "here" ? `🍽 ${c.here}${f.table ? `, ${c.tableShort} ${esc(f.table)}` : ""}` : `🛍 ${esc(modeLabel("take"))}`;
  const when = P.when === "date" ? `📅 ${esc(dayLabel(f.day))}, ${SLOTS[Number(f.slot)] || SLOTS[1]}`
    : `⏱ ${({ asap: c.asap, 30: c.in30, 60: c.in60 })[f.when] || c.asap}`;
  const lines = [
    `🆕 <b>${c.order} #${esc(lastOrder?.no || "K7P4")}</b>`, how, when, "",
    ...Object.entries(cart.items).map(([id, q]) => `${esc(qtyText(byId[id], q))} × ${esc(L(byId[id]))}${byId[id].sizes?.length ? `, ${esc(t().size.toLowerCase())} ${esc(chosenSize(byId[id]))}` : ""} — ${esc(lineText(byId[id], q))}`), "",
    fee ? `${esc(c.service(CAFE.servicePct))}: ${money(fee)}` : null,
    `<b>${c.total}: ${!s && askPrice() ? esc(c.onRequest) : money(s + fee)}</b>`,
    askPrice() ? `<i>${esc(c.askNote)}</i>` : null, "",
    P.extra.includes("inscription") && f.inscription ? `✍️ ${c.inscription}: «${esc(f.inscription)}»` : null,
    P.extra.includes("recipient") && f.recipient ? `🎁 ${c.recipient}: ${esc(f.recipient)}, ${esc(f.rphone)}` : null,
    P.extra.includes("postcard") && f.postcard ? `💌 ${c.postcard}: «${esc(f.postcard)}»` : null,
    `👤 ${esc(f.name)}, ${esc(f.phone)}`,
    f.comment ? `💬 ${esc(f.comment)}` : null,
  ];
  return lines.filter((x) => x !== null).join("<br>");
}
function viewCard() {
  const c = t();
  const b = (x) => `<span>${esc(x)}</span>`;
  const last = form.mode === "delivery" ? c.bOnWay : c.bReady;
  return `<div class="tg">
    <div class="tg-head"><span class="tg-back">‹</span><div class="tg-ava">${esc(CAFE.logo || L(CAFE.name).slice(0, 1))}</div>
      <div class="tg-title"><b>${esc(L(CAFE.name))}: ${esc(c.orders)}</b><small>${esc(c.bot)}</small></div></div>
    <div class="tg-chat">
      <div class="tg-note">${esc(c.cardLabel)}</div>
      <div class="tg-msg">${cardHtml()}<span class="tg-time">12:41</span></div>
      <div class="tg-btns"><div>${b(c.bAccept)}${b(c.bCooking)}${b(last)}</div><div>${b(c.bCancel)}</div></div>
    </div>
  </div>`;
}

/* ---------- toast ---------- */
let toastTimer;
function toast(msg) {
  const el = $("#toast");
  el.textContent = msg; el.classList.add("on");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("on"), 1800);
}

/* ---------- events ---------- */
document.addEventListener("click", (e) => {
  const el = e.target.closest("button");
  if (!el) return;
  const d = el.dataset;
  if (d.go) return go(d.go);
  if (d.lang) { lang = d.lang; store.set("lang", lang); const y = scrollY; render(); scrollTo(0, y); return; }
  if (d.inc) return changeQty(d.inc, 1);
  if (d.dec) return changeQty(d.dec, -1);
  if (d.cat) { $("#cat-" + d.cat)?.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
  if (d.repeat !== undefined) {
    const last = store.get("last", null);
    if (last) { cart = { items: Object.fromEntries(Object.entries(last.items || {}).filter(([id]) => byId[id])) }; save(); haptic("medium"); updateCartUI(); go("cart"); }
    return;
  }
  if (d.form) { form[d.form] = d.val; save(); haptic(); const y = scrollY; render(); scrollTo(0, y); return; }
  if (d.contact !== undefined) {
    tg.requestContact((ok, res) => {
      const p = res?.responseUnsafe?.contact?.phone_number;
      if (ok && p) { form.phone = p.startsWith("+") ? p : "+" + p; save(); const inp = view.querySelector('[data-input="phone"]'); if (inp) inp.value = form.phone; }
    });
    return;
  }
  if (el.id === "submit") return submitOrder(el);
});
document.addEventListener("input", (e) => {
  const k = e.target.dataset.input;
  if (k) { form[k] = e.target.value; save(); }
});
window.addEventListener("popstate", () => {
  const r = location.hash.slice(1);
  go(ROUTES.includes(r) ? r : "home", { push: false });
});

/* ---------- boot ---------- */
if (mock) {
  const mark = document.createElement("div");
  mark.id = "mockmark"; mark.className = "mockmark";
  document.body.appendChild(mark);
  document.body.classList.add("is-mock");
}
if (tg && !mock) {
  tg.ready();
  tg.expand();
  try { tg.setHeaderColor("#F7F5F2"); tg.setBackgroundColor("#F7F5F2"); tg.setBottomBarColor?.("#FFFFFF"); tg.disableVerticalSwipes?.(); } catch {}
  tg.BackButton?.onClick(() => go("home"));
}
// Deep links: ?s=menu|cart (?view= in mockups). QR on a table: t.me/<bot>/<app>?startapp=t5 (or ?startapp=t5 in a browser) → dine-in at table 5.
const sp = String(tg?.initDataUnsafe?.start_param || params.get("startapp") || "");
const tableFromQr = P.modes.includes("here") ? sp.match(/^t(\d{1,3})$/)?.[1] : null;
if (tableFromQr) { form.mode = "here"; form.table = tableFromQr; save(); }
const start = tableFromQr ? "menu" : params.get("view") || params.get("s") || location.hash.slice(1) || "home";
go(ROUTES.includes(start) ? start : "home", { push: false });
