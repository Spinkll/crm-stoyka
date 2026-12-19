/**
 * Локализация интерфейса.
 *
 * Ключ перевода — исходная русская строка: t('Расписание'). Переводы лежат в locales/uk.json и locales/en.json.
 * Если перевода нет — показывается ключ. Подстановки: t('Заказ №{n}', { n: 12 }).
 * Числительные: tn(5, 'check') → «5 чеків» / «5 receipts» (формы в PLURALS ниже).
 *
 * При смене языка всё приложение перемонтируется (см. main.tsx), поэтому t() — обычная функция.
 */
import uk from './locales/uk.json';
import en from './locales/en.json';

export type Lang = 'uk' | 'en' | 'ru';
export const LANGS: { id: Lang; short: string; name: string }[] = [
  { id: 'uk', short: 'УКР', name: 'Українська' },
  { id: 'en', short: 'ENG', name: 'English' },
  { id: 'ru', short: 'РУС', name: 'Русский' },
];
const LOCALES: Record<Lang, string> = { uk: 'uk-UA', en: 'en-GB', ru: 'ru-RU' };
const DICTS: Record<Lang, Record<string, string>> = { uk, en, ru: {} };
const KEY = 'stoyka_lang';

function detect(): Lang {
  const saved = localStorage.getItem(KEY) as Lang | null;
  if (saved && saved in DICTS) return saved;
  for (const l of navigator.languages ?? [navigator.language]) {
    const code = l.slice(0, 2).toLowerCase();
    if (code === 'uk' || code === 'en' || code === 'ru') return code;
  }
  return 'en';
}

let current: Lang = detect();
const listeners = new Set<(l: Lang) => void>();
document.documentElement.lang = current;

export const lang = () => current;
export const locale = () => LOCALES[current];

export function setLang(l: Lang) {
  if (l === current) return;
  current = l;
  localStorage.setItem(KEY, l);
  document.documentElement.lang = l;
  listeners.forEach((fn) => fn(l));
}
export function onLangChange(fn: (l: Lang) => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function t(key: string, params?: Record<string, string | number>): string {
  let s = DICTS[current][key] ?? key;
  if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

/** Формы слов после чисел. ru/uk: [one, few, many], en: [one, other] */
const PLURALS: Record<string, Record<Lang, string[]>> = {
  check: { ru: ['чек', 'чека', 'чеков'], uk: ['чек', 'чеки', 'чеків'], en: ['receipt', 'receipts'] },
  refund: { ru: ['возврат', 'возврата', 'возвратов'], uk: ['повернення', 'повернення', 'повернень'], en: ['refund', 'refunds'] },
  client: { ru: ['клиент', 'клиента', 'клиентов'], uk: ['клієнт', 'клієнти', 'клієнтів'], en: ['client', 'clients'] },
  appointment: { ru: ['запись', 'записи', 'записей'], uk: ['запис', 'записи', 'записів'], en: ['appointment', 'appointments'] },
  item: { ru: ['позиция', 'позиции', 'позиций'], uk: ['позиція', 'позиції', 'позицій'], en: ['item', 'items'] },
  visit: { ru: ['визит', 'визита', 'визитов'], uk: ['візит', 'візити', 'візитів'], en: ['visit', 'visits'] },
  membership: { ru: ['абонемент', 'абонемента', 'абонементов'], uk: ['абонемент', 'абонементи', 'абонементів'], en: ['membership', 'memberships'] },
  event: { ru: ['событие', 'события', 'событий'], uk: ['подія', 'події', 'подій'], en: ['event', 'events'] },
};

export function plural(n: number, word: keyof typeof PLURALS | string): string {
  const forms = PLURALS[word]?.[current];
  if (!forms) return word;
  const cat = new Intl.PluralRules(LOCALES[current]).select(n);
  if (current === 'en') return cat === 'one' ? forms[0] : forms[1];
  return cat === 'one' ? forms[0] : cat === 'few' ? forms[1] : forms[2];
}
/** «5 чеків» */
export const tn = (n: number, word: string) => `${n} ${plural(n, word)}`;
