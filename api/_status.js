// Order statuses. State lives only in callback_data and in the manager's message, so no database is needed.
// callback_data: st|<step>|<guestId or 0>|<orderNo>|<lang>|<mode>
// step: 1 accepted, 2 cooking, 3 ready, 9 cancelled. mode: "t" takeaway or "h<table>" dine-in.
// guestId 0 means the order came from a plain browser: there is nobody in Telegram to notify.
import { CAFE } from "../public/data.js";

export const STATUS = {
  uz: {
    sent: (no, sum) => `✅ <b>Buyurtma #${no} yuborildi</b>\nJami: ${sum} so'm\n\nHolat o'zgarishi bilan shu yerga yozamiz.`,
    1: (no) => `👌 Buyurtma #${no} qabul qilindi.`,
    2: (no) => `👨‍🍳 #${no} tayyorlanmoqda.`,
    3: (no, m) => m?.startsWith("h") ? `🍽 <b>#${no} tayyor!</b> Stolingizga${m.length > 1 ? ` (${m.slice(1)})` : ""} olib kelamiz.` : `🛍 <b>#${no} tayyor!</b> Kassada buyurtma raqamini ayting.`,
    9: (no) => `Buyurtma #${no} bekor qilindi. Savollar bo'lsa: ${CAFE.phone}.`,
  },
  ru: {
    sent: (no, sum) => `✅ <b>Заказ #${no} отправлен</b>\nИтого: ${sum} сум\n\nКак только статус изменится, напишем сюда.`,
    1: (no) => `👌 Заказ #${no} принят.`,
    2: (no) => `👨‍🍳 #${no} готовится.`,
    3: (no, m) => m?.startsWith("h") ? `🍽 <b>#${no} готов!</b> Несём к вашему столу${m.length > 1 ? ` №${m.slice(1)}` : ""}.` : `🛍 <b>#${no} готов!</b> Назовите номер заказа на кассе.`,
    9: (no) => `Заказ #${no} отменён. Если есть вопросы, позвоните: ${CAFE.phone}.`,
  },
};

const LABELS = {
  uz: { step: { 1: "✅ Qabul qilindi", 2: "👨‍🍳 Tayyorlanmoqda", 3: "🛍 Tayyor", 9: "✖️ Bekor qilindi" },
    btn: { 1: "✅ Qabul qilish", 2: "👨‍🍳 Tayyorlanmoqda", 3: "🛍 Tayyor", 9: "✖️ Bekor qilish" } },
  ru: { step: { 1: "✅ Принят", 2: "👨‍🍳 Готовится", 3: "🛍 Готов", 9: "✖️ Отменён" },
    btn: { 1: "✅ Принять", 2: "👨‍🍳 Готовится", 3: "🛍 Готов", 9: "✖️ Отменить" } },
};

export const stepLabel = (l, s) => LABELS[l]?.step[s];

export function statusKeyboard(step, guest, no, lang, mode, l) {
  if (step >= 3) return { inline_keyboard: [] };
  const cb = (s) => `st|${s}|${guest}|${no}|${lang}|${mode}`;
  const next = [1, 2, 3].filter((s) => s > step).map((s) => ({ text: LABELS[l].btn[s], callback_data: cb(s) }));
  return { inline_keyboard: [next, [{ text: LABELS[l].btn[9], callback_data: cb(9) }]] };
}
