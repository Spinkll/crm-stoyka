import { lang, locale, t } from './i18n';

// ---------- API ----------
const BASE = (import.meta.env.VITE_API_URL as string) || '/api';
const TOKEN_KEY = 'stoyka_token';

export const token = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (tk: string) => localStorage.setItem(TOKEN_KEY, tk),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  status: number;
  /** Машинный код ошибки от сервера, если есть (например, already, frozen) */
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function api<T = any>(path: string, opts: { method?: string; body?: any } = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', 'Accept-Language': lang() };
  const tk = token.get();
  if (tk) headers.Authorization = `Bearer ${tk}`;
  const res = await fetch(BASE + path, {
    method: opts.method || (opts.body ? 'POST' : 'GET'),
    headers,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    if (res.status === 401 && tk && !path.startsWith('/auth/')) {
      token.clear();
      location.href = '/login';
    }
    const msg = Array.isArray(data?.message) ? data.message[0] : data?.message;
    throw new ApiError(msg || t('Не удалось выполнить запрос'), res.status, data?.code);
  }
  return data as T;
}

/** Скачать файл с сервера (с токеном) и сохранить его на устройстве */
export async function download(path: string, filename: string) {
  const headers: Record<string, string> = { 'Accept-Language': lang() };
  const tk = token.get();
  if (tk) headers.Authorization = `Bearer ${tk}`;
  const res = await fetch(BASE + path, { headers });
  if (!res.ok) throw new ApiError(t('Не удалось выполнить запрос'), res.status);
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// ---------- Типы ----------
export type BusinessType = 'barbershop' | 'spa' | 'beauty' | 'cafe' | 'coffee' | 'gym' | 'other';
export interface Modules {
  schedule: boolean;
  pos: boolean;
  kitchen: boolean;
  loyalty: boolean;
  onlineBooking: boolean;
  memberships?: boolean;
  classes?: boolean;
}
export interface DayHours {
  open: string;
  close: string;
  off: boolean;
}
export interface Business {
  id: number;
  name: string;
  slug: string;
  type: BusinessType;
  currency: string;
  timezone: string;
  phone: string | null;
  address: string | null;
  workHours: DayHours[];
  modules: Modules;
  bonusPercent: number;
  bonusMaxPayPercent: number;
  slotStep: number;
  templates?: Record<string, string> | null;
}
export type Role = 'owner' | 'admin' | 'staff';

/** Часы работы сотрудника на дату (личный график → выходные → часы заведения). null — не работает. */
export function staffHours(b: { workHours: DayHours[] }, s: { schedule?: DayHours[] | null; daysOff?: string[] | null }, date: string) {
  if (s.daysOff?.includes(date)) return null;
  const day = (s.schedule?.length === 7 ? s.schedule : b.workHours)[weekday(date)];
  if (!day || day.off) return null;
  return { open: toMin(day.open), close: toMin(day.close) };
}
export interface Staff {
  id: number;
  name: string;
  email: string | null;
  role: Role;
  position: string | null;
  phone: string | null;
  color: string;
  commissionPercent: number;
  bookable: boolean;
  active: boolean;
  serviceIds: number[];
  schedule?: DayHours[] | null;
  daysOff?: string[] | null;
}
export interface Client {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  birthday: string | null;
  notes: string | null;
  tags: string[];
  source: string;
  bonusBalance: number;
  discountPercent: number;
  visits: number;
  totalSpent: number;
  lastVisit: string | null;
  createdAt: string;
}
export interface Category {
  id: number;
  name: string;
  kind: ItemKind;
  sort: number;
}
export type ItemKind = 'service' | 'product' | 'membership';
export interface Item {
  id: number;
  categoryId: number | null;
  kind: ItemKind;
  name: string;
  description: string | null;
  price: number;
  cost: number;
  duration: number;
  stock: number | null;
  active: boolean;
  validDays: number | null;
  visits: number | null;
  freezeDays: number;
}
export type ApptStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'no_show';
export interface Appointment {
  id: number;
  clientId: number | null;
  client: Client | null;
  staffId: number;
  staff?: Staff;
  serviceId: number | null;
  service: Item | null;
  date: string;
  start: number;
  duration: number;
  price: number;
  status: ApptStatus;
  source: string;
  comment: string | null;
  orderId: number | null;
}
export interface OrderLine {
  id: number;
  itemId: number | null;
  name: string;
  kind: string;
  price: number;
  qty: number;
  staffId: number | null;
}
export type OrderStatus = 'new' | 'preparing' | 'ready' | 'completed' | 'cancelled';
export interface Order {
  id: number;
  number: number;
  clientId: number | null;
  client: Client | null;
  staffId: number | null;
  staff: Staff | null;
  type: 'sale' | 'dine_in' | 'takeaway';
  table: string | null;
  status: OrderStatus;
  paymentStatus: 'unpaid' | 'paid' | 'refunded';
  paymentMethod: 'cash' | 'card' | 'transfer' | null;
  subtotal: number;
  discount: number;
  bonusUsed: number;
  bonusEarned: number;
  total: number;
  comment: string | null;
  localDate: string;
  createdAt: string;
  paidAt: string | null;
  items: OrderLine[];
}

export type MembershipState = 'active' | 'frozen' | 'scheduled' | 'expired' | 'used' | 'cancelled';
export interface Membership {
  id: number;
  clientId: number;
  client?: Client;
  itemId: number | null;
  name: string;
  price: number;
  startDate: string;
  endDate: string;
  visitsTotal: number | null;
  visitsUsed: number;
  freezeDaysLeft: number;
  frozenFrom: string | null;
  frozenUntil: string | null;
  cancelled: boolean;
  orderId: number | null;
  note: string | null;
  state: MembershipState;
  daysLeft: number;
  visitsLeft: number | null;
  expiring: boolean;
}
export interface Visit {
  id: number;
  clientId: number;
  client?: Client;
  membershipId: number | null;
  membership?: Membership | null;
  date: string;
  minutes: number;
}

// ---------- Справочники ----------
// Значения — русские ключи перевода; при чтении они переводятся на текущий язык.
const translated = <T extends Record<string, string>>(o: T): T =>
  new Proxy(o, { get: (target, k) => (typeof target[k as string] === 'string' ? t(target[k as string]) : (target as any)[k]) });

const TYPE_LABELS: Record<BusinessType, string> = {
  barbershop: 'Барбершоп',
  spa: 'SPA-салон',
  beauty: 'Салон красоты',
  cafe: 'Кафе',
  coffee: 'Кофейня',
  gym: 'Спортзал',
  other: 'Другое',
};
export const BUSINESS_TYPES: { id: BusinessType; label: string }[] = (Object.keys(TYPE_LABELS) as BusinessType[]).map((id) => ({
  id,
  get label() {
    return t(TYPE_LABELS[id]);
  },
}));
export const typeLabel = (type: BusinessType) => t(TYPE_LABELS[type] ?? type);

export const APPT_STATUS: Record<ApptStatus, string> = translated({
  pending: 'Ожидает подтверждения',
  confirmed: 'Подтверждена',
  completed: 'Оплачена',
  cancelled: 'Отменена',
  no_show: 'Не пришёл',
});
export const ORDER_STATUS: Record<OrderStatus, string> = translated({
  new: 'Новый',
  preparing: 'Готовится',
  ready: 'Готов',
  completed: 'Выдан',
  cancelled: 'Отменён',
});
export const MEMBERSHIP_STATE: Record<MembershipState, string> = translated({
  active: 'Действует',
  frozen: 'Заморожен',
  scheduled: 'Ещё не начался',
  expired: 'Закончился',
  used: 'Посещения закончились',
  cancelled: 'Отменён',
});
/** Класс бейджа для состояния абонемента */
export const MEMBERSHIP_BADGE: Record<MembershipState, string> = {
  active: 'st-completed',
  frozen: 'st-confirmed',
  scheduled: 'st-pending',
  expired: 'st-cancelled',
  used: 'st-cancelled',
  cancelled: 'st-no_show',
};
export const EXPENSE_CATEGORY: Record<string, string> = translated({
  rent: 'Аренда',
  salary: 'Зарплата',
  supplies: 'Закупки и расходники',
  utilities: 'Коммунальные услуги',
  marketing: 'Реклама',
  equipment: 'Оборудование и ремонт',
  taxes: 'Налоги',
  other: 'Другое',
});
export interface Expense {
  id: number;
  date: string;
  category: string;
  amount: number;
  method: string;
  comment: string | null;
}
export const PAY_METHOD: Record<string, string> = translated({ cash: 'Наличные', card: 'Карта', transfer: 'Перевод' });
export const ROLE: Record<Role, string> = translated({ owner: 'Владелец', admin: 'Администратор', staff: 'Сотрудник' });
export const SOURCES: Record<string, string> = translated({
  'walk-in': 'Пришёл сам',
  online: 'Онлайн-запись',
  phone: 'По телефону',
  instagram: 'Instagram',
  referral: 'По рекомендации',
});
/** Разделы системы. Тексты — ключи перевода: выводить через t() */
export const MODULES: { key: keyof Modules; title: string; text: string }[] = [
  { key: 'schedule', title: 'Расписание и записи', text: 'Сетка по мастерам, записи клиентов и их статусы' },
  { key: 'onlineBooking', title: 'Онлайн-запись', text: 'Публичная страница, где клиенты сами выбирают услугу, мастера и время' },
  { key: 'pos', title: 'Касса', text: 'Продажа услуг и товаров, скидки, способы оплаты' },
  { key: 'kitchen', title: 'Доска заказов', text: 'Для кафе и кофеен: заказы проходят этапы «новый — готовится — готов»' },
  { key: 'loyalty', title: 'Бонусная программа', text: 'Клиенты копят бонусы с каждого чека и оплачивают ими часть покупки' },
  { key: 'classes', title: 'Групповые занятия', text: 'Расписание групп на неделю, лимит мест, запись клиентов и отметка присутствия' },
  { key: 'memberships', title: 'Абонементы и посещения', text: 'Продажа абонементов, отметка входа, заморозка, список тех, кому пора продлить' },
];
export const CURRENCIES = ['UAH', 'USD', 'EUR', 'PLN', 'KZT', 'GEL', 'MDL'];
export const TIMEZONES = ['Europe/Kyiv', 'Europe/Warsaw', 'Europe/Berlin', 'Europe/Chisinau', 'Asia/Tbilisi', 'Asia/Almaty', 'Europe/London', 'America/New_York'];

export const STAFF_COLORS = ['#3D6FD9', '#E0812B', '#2F9E6B', '#B84FC2', '#D64545', '#1F9BB0', '#8A6D3B', '#5B5FC7'];

// ---------- Форматирование (по текущему языку) ----------
const fmtCache = new Map<string, Intl.NumberFormat | Intl.DateTimeFormat>();
function cached<T>(key: string, make: () => T): T {
  const k = locale() + key;
  if (!fmtCache.has(k)) fmtCache.set(k, make() as any);
  return fmtCache.get(k) as T;
}

/** Сумма в копейках → «1 250 ₴» */
export function money(kop: number, currency = 'UAH') {
  const whole = kop % 100 === 0;
  return cached(`money:${currency}:${whole}`, () =>
    new Intl.NumberFormat(locale(), {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
      minimumFractionDigits: whole ? 0 : 2,
      maximumFractionDigits: whole ? 0 : 2,
    }),
  ).format(kop / 100);
}
/** Компактно для осей графиков: 12,5 тыс. / 12.5K */
export function moneyShort(kop: number) {
  return cached('compact', () => new Intl.NumberFormat(locale(), { notation: 'compact', maximumFractionDigits: 1 })).format(
    kop / 100,
  );
}
export const toKop = (v: string | number) => Math.round(Number(String(v).replace(',', '.')) * 100) || 0;
export const fromKop = (k: number) => (k / 100).toString();

export const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
export const toMin = (s: string) => {
  const [h, m] = s.split(':').map(Number);
  return h * 60 + (m || 0);
};

const d = (iso: string) => new Date(iso.slice(0, 10) + 'T12:00:00');
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const dtf = (key: string, o: Intl.DateTimeFormatOptions) => cached(key, () => new Intl.DateTimeFormat(locale(), o));

/** «19 грудня» / «19 December» */
export const fmtDate = (iso: string) => dtf('date', { day: 'numeric', month: 'long' }).format(d(iso));
/** «Субота, 19 грудня» */
export const fmtDateLong = (iso: string) =>
  capitalize(dtf('dateLong', { weekday: 'long', day: 'numeric', month: 'long' }).format(d(iso)));
/** «19.12» */
export const fmtDayShort = (iso: string) => dtf('dayShort', { day: '2-digit', month: '2-digit' }).format(d(iso));
/** 0 = понедельник */
export const weekday = (iso: string) => (d(iso).getDay() + 6) % 7;
const MONDAY = new Date('2024-01-01T12:00:00');
const nthDay = (i: number) => new Date(MONDAY.getTime() + i * 864e5);
/** «Пн» для i = 0 (понедельник) */
export const weekdayShort = (i: number) => capitalize(dtf('wdShort', { weekday: 'short' }).format(nthDay(i)).replace('.', ''));
/** «Понеділок» */
export const weekdayFull = (i: number) => capitalize(dtf('wdLong', { weekday: 'long' }).format(nthDay(i)));

export function todayIn(tz: string) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
export function nowMinutesIn(tz: string) {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .format(new Date())
    .split(':');
  return Number(p[0]) * 60 + Number(p[1]);
}
export function addDays(iso: string, n: number) {
  const x = new Date(iso + 'T12:00:00Z');
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

export const fmtDuration = (min: number) =>
  min >= 60
    ? t('{n} ч', { n: Math.floor(min / 60) }) + (min % 60 ? ' ' + t('{n} мин', { n: min % 60 }) : '')
    : t('{n} мин', { n: min });
export const fmtPhone = (p: string | null) => {
  if (!p) return '';
  const m = p.match(/^\+?(38)?(0\d{2})(\d{3})(\d{2})(\d{2})$/);
  return m ? `+38 ${m[2]} ${m[3]} ${m[4]} ${m[5]}` : p;
};
