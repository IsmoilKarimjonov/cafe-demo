// Demo Cafe: menu, prices and contacts. The single source of truth for the web app and the server
// (the server recomputes every total from here, the prices sent by the browser are ignored).
// Everything below is fictional sample data. To adapt the demo for a real cafe, edit only this file.

export const CAFE = {
  name: { uz: "Demo Kafe", ru: "Demo Cafe" },
  phone: "+998 71 000 00 00",
  phoneHref: "tel:+998710000000",
  hours: "08:00–22:00",
  openH: 8,
  closeH: 22,
  address: {
    uz: "Toshkent, Namuna ko'chasi, 1",
    ru: "Ташкент, ул. Примерная, 1",
  },
  servicePct: 10, // dine-in service charge, applied to food and drinks
};

export const CATEGORIES = [
  { id: "coffee", uz: "Qahva", ru: "Кофе" },
  { id: "tea", uz: "Choy", ru: "Чай" },
  { id: "breakfast", uz: "Nonushta", ru: "Завтраки" },
  { id: "dessert", uz: "Shirinliklar", ru: "Десерты" },
  { id: "gift", uz: "Sovg'alar", ru: "Подарки" },
];

// id, category, price in UZS, emoji placeholder instead of a photo, names, size and a short description.
// size: a string, or { uz, ru } when it has words.
const i = (id, cat, price, icon, uz, ru, size, desc, extra = {}) => ({ id, cat, price, icon, uz, ru, size, desc, ...extra });

export const MENU = [
  i("espresso", "coffee", 22000, "☕", "Espresso", "Эспрессо", "40 ml",
    { uz: "Qisqa va quyuq", ru: "Короткий и плотный" }),
  i("americano", "coffee", 25000, "☕", "Americano", "Американо", "250 ml",
    { uz: "Espresso va issiq suv", ru: "Эспрессо и горячая вода" }),
  i("cappuccino", "coffee", 30000, "☕", "Cappuccino", "Капучино", "300 ml",
    { uz: "Sut ko'pigi bilan", ru: "С молочной пенкой" }, { star: true }),
  i("latte", "coffee", 32000, "🥛", "Latte", "Латте", "350 ml",
    { uz: "Ko'p sut, yumshoq ta'm", ru: "Больше молока, мягкий вкус" }),

  i("tea-pot", "tea", 18000, "🫖", "Ko'k yoki qora choy", "Зелёный или чёрный чай", "600 ml",
    { uz: "Choynakda", ru: "Чайник" }),
  i("ginger-tea", "tea", 30000, "🍋", "Zanjabil va limonli choy", "Чай с имбирём и лимоном", "600 ml",
    { uz: "Asal bilan", ru: "С мёдом" }),

  i("omelette", "breakfast", 42000, "🍳", "Pishloqli omlet", "Омлет с сыром", "250 g",
    { uz: "Non va salat bilan", ru: "С хлебом и салатом" }, { star: true }),
  i("syrniki", "breakfast", 39000, "🥞", "Sirniki", "Сырники", { uz: "3 dona", ru: "3 шт." },
    { uz: "Smetana va murabbo bilan", ru: "Со сметаной и вареньем" }),
  i("granola", "breakfast", 36000, "🥣", "Granola va yogurt", "Гранола с йогуртом", "220 g",
    { uz: "Mevalar bilan", ru: "С фруктами" }),

  i("croissant", "dessert", 22000, "🥐", "Kruassan", "Круассан", { uz: "1 dona", ru: "1 шт." },
    { uz: "Sariyog'li", ru: "Сливочный" }),
  i("cheesecake", "dessert", 38000, "🍰", "Chizkeyk", "Чизкейк", { uz: "1 bo'lak", ru: "1 кусок" },
    { uz: "Klassik", ru: "Классический" }, { star: true }),
  i("medovik", "dessert", 35000, "🍯", "Medovik", "Медовик", { uz: "1 bo'lak", ru: "1 кусок" },
    { uz: "Asalli tort", ru: "Медовый торт" }),

  i("gift-box", "gift", 120000, "🎁", "Shirinliklar sovg'a qutisi", "Подарочная коробка сладостей", { uz: "9 dona", ru: "9 шт." },
    { uz: "Makaruns va pirojniylar assortisi", ru: "Ассорти из макарон и пирожных" }),
];

// Tashkent is UTC+5 all year.
export const isOpenNow = (d = new Date()) => { const h = (d.getUTCHours() + 5) % 24; return h >= CAFE.openH && h < CAFE.closeH; };
// Uzbek mobile number → "+998XXXXXXXXX", or null.
export const normPhone = (s) => { const raw = String(s || "").trim(); let d = raw.replace(/\D/g, ""); if (d.length === 9 && !raw.startsWith("+")) d = "998" + d; return /^998\d{9}$/.test(d) ? "+" + d : null; };
// Order numbers without look-alike characters (no 0/O, 1/I/L).
export const orderNo = () => Array.from({ length: 4 }, () => "23456789ABCDEFGHJKMNPQRSTUVWXYZ"[Math.floor(Math.random() * 31)]).join("");

export const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
