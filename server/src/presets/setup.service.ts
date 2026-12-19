import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import {
  Appointment,
  AuditLog,
  Business,
  BusinessModules,
  BusinessType,
  CatalogItem,
  Category,
  ClassBooking,
  ClassSession,
  Expense,
  DayHours,
  Client,
  ClientMembership,
  Order,
  OrderItem,
  User,
  Visit,
} from '../entities';
import { Locale, pick as byLocale, PRESETS, STAFF_COLORS } from './presets';
import { addDays, localNow, weekdayOf, toMinutes } from '../common/time';
import { slugify } from '../common/util';

export interface CreateBusinessInput {
  businessName: string;
  type: BusinessType;
  ownerName: string;
  email: string;
  password: string;
  demo?: boolean;
  timezone?: string;
  currency?: string;
  locale?: Locale;
  /** Переопределения пресета из мастера настройки */
  modules?: BusinessModules;
  workHours?: DayHours[];
  phone?: string;
  address?: string;
}

/** Создание нового заведения: владелец, модули и каталог по пресету, опционально — демо-данные */
@Injectable()
export class SetupService {
  constructor(private readonly ds: DataSource) {}

  async createBusiness(input: CreateBusinessInput): Promise<{ business: Business; owner: User }> {
    const preset = PRESETS[input.type] ?? PRESETS.other;
    const locale: Locale = input.locale ?? 'uk';

    return this.ds.transaction(async (m) => {
      const slug = await this.uniqueSlug(m, input.businessName);
      const business = await m.save(
        m.create(Business, {
          name: input.businessName.trim(),
          slug,
          type: input.type,
          currency: input.currency || 'UAH',
          locale,
          timezone: input.timezone || 'Europe/Kyiv',
          workHours: input.workHours?.length === 7 ? input.workHours : preset.hours,
          modules: { ...preset.modules, ...(input.modules ?? {}) },
          phone: input.phone?.trim() || null,
          address: input.address?.trim() || null,
        }),
      );

      const owner = await m.save(
        m.create(User, {
          businessId: business.id,
          name: input.ownerName.trim(),
          email: input.email.trim().toLowerCase(),
          passwordHash: await bcrypt.hash(input.password, 10),
          role: 'owner',
          position: byLocale(['Владелец', 'Власник', 'Owner'], locale),
          color: STAFF_COLORS[0],
          bookable: false,
          serviceIds: [],
        }),
      );

      let sort = 0;
      for (const cat of preset.categories) {
        const category = await m.save(
          m.create(Category, { businessId: business.id, name: byLocale(cat.name, locale), kind: cat.kind, sort: sort++ }),
        );
        let itemSort = 0;
        for (const it of cat.items) {
          await m.save(
            m.create(CatalogItem, {
              businessId: business.id,
              categoryId: category.id,
              kind: cat.kind,
              name: byLocale(it.name, locale),
              price: it.price * 100,
              cost: (it.cost ?? 0) * 100,
              duration: it.duration ?? 0,
              stock: it.stock ?? null,
              validDays: it.validDays ?? null,
              visits: it.visits ?? null,
              freezeDays: it.freezeDays ?? 0,
              sort: itemSort++,
            }),
          );
        }
      }

      if (input.demo) await this.seedDemo(m, business, byLocale(preset.staffPosition, locale), byLocale(preset.demoStaff, locale), locale);
      return { business, owner };
    });
  }

  private async uniqueSlug(m: EntityManager, name: string) {
    const base = slugify(name);
    let slug = base;
    for (let i = 2; await m.exists(Business, { where: { slug } }); i++) slug = `${base}-${i}`;
    return slug;
  }

  /** Демо-данные: сотрудники, клиенты, история продаж за 3 недели и записи на ближайшие дни */
  private async seedDemo(m: EntityManager, b: Business, position: string, staffNames: string[], locale: Locale) {
    const rnd = mulberry32(b.id * 7919);
    const pick = <T>(arr: T[]): T => arr[Math.floor(rnd() * arr.length)];
    const bookable = b.modules.schedule;

    const staff: User[] = [];
    for (let i = 0; i < staffNames.length; i++) {
      staff.push(
        await m.save(
          m.create(User, {
            businessId: b.id,
            name: staffNames[i],
            role: 'staff',
            position,
            color: STAFF_COLORS[(i + 1) % STAFF_COLORS.length],
            commissionPercent: bookable ? 40 : 0,
            bookable,
            serviceIds: [],
          }),
        ),
      );
    }

    const { first, last } = DEMO_NAMES[locale];
    const tags = byLocale<string[]>([['VIP', 'постоянный'], ['VIP', 'постійний'], ['VIP', 'regular']], locale);
    const sources = ['walk-in', 'walk-in', 'instagram', 'online', 'phone', 'referral'];

    const clients: Client[] = [];
    const clientCount = b.type === 'gym' ? 40 : 24;
    for (let i = 0; i < clientCount; i++) {
      clients.push(
        await m.save(
          m.create(Client, {
            businessId: b.id,
            name: `${i < first.length ? first[i] : pick(first)} ${pick(last)}`,
            phone: `+38067${String(1000000 + Math.floor(rnd() * 8999999))}`,
            tags: i % 7 === 0 ? [tags[0]] : i % 5 === 0 ? [tags[1]] : [],
            source: pick(sources),
            birthday: rnd() < 0.5 ? `19${70 + Math.floor(rnd() * 30)}-${pad(1 + Math.floor(rnd() * 12))}-${pad(1 + Math.floor(rnd() * 28))}` : null,
          }),
        ),
      );
    }

    const items = await m.find(CatalogItem, { where: { businessId: b.id } });
    const services = items.filter((i) => i.kind === 'service');
    const products = items.filter((i) => i.kind === 'product');
    const today = localNow(b.timezone);
    const methods = ['card', 'card', 'cash', 'card', 'transfer'] as const;
    let seq = 0;

    const costOf = new Map(items.map((i) => [i.id, i.cost]));
    const saveOrder = async (o: Partial<Order>, lines: Partial<OrderItem>[]) => {
      for (const l of lines) l.cost = l.cost ?? costOf.get(l.itemId) ?? 0;
      const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
      const discount = o.discount ?? 0;
      return m.save(
        m.create(Order, {
          businessId: b.id,
          number: ++seq,
          type: 'sale',
          paymentStatus: 'paid',
          status: 'completed',
          subtotal,
          total: subtotal - discount,
          bonusEarned: o.clientId && b.modules.loyalty ? Math.floor(((subtotal - discount) * b.bonusPercent) / 100) : 0,
          ...o,
          items: lines as OrderItem[],
        }),
      );
    };

    if (b.type === 'gym') {
      await this.seedGym(m, b, staff, clients, items, rnd, saveOrder);
    } else {
    for (let back = 20; back >= 0; back--) {
      const date = addDays(today.date, -back);
      const hours = b.workHours[weekdayOf(date)];
      if (hours.off) continue;
      const open = toMinutes(hours.open);
      const close = toMinutes(hours.close);
      const isToday = back === 0;

      if (bookable && services.length) {
        // записи: прошлые — выполнены, сегодняшние — по времени
        for (const s of staff) {
          let t = open + Math.floor(rnd() * 3) * 30;
          while (t < close - 60) {
            if (rnd() < 0.3) {
              t += 30;
              continue;
            }
            const svc = pick(services);
            const client = rnd() < 0.85 ? pick(clients) : null;
            const past = !isToday || t + svc.duration <= today.minutes;
            const status = past ? (rnd() < 0.06 ? 'no_show' : 'completed') : rnd() < 0.7 ? 'confirmed' : 'pending';
            const appt = await m.save(
              m.create(Appointment, {
                businessId: b.id,
                clientId: client?.id ?? null,
                staffId: s.id,
                serviceId: svc.id,
                date,
                start: t,
                duration: svc.duration,
                price: svc.price,
                status,
                source: rnd() < 0.3 ? 'online' : 'admin',
              }),
            );
            if (status === 'completed') {
              const lines: Partial<OrderItem>[] = [
                { itemId: svc.id, name: svc.name, kind: 'service', price: svc.price, qty: 1, staffId: s.id },
              ];
              if (products.length && rnd() < 0.18) {
                const p = pick(products);
                lines.push({ itemId: p.id, name: p.name, kind: 'product', price: p.price, qty: 1 });
              }
              const order = await saveOrder(
                {
                  clientId: client?.id ?? null,
                  staffId: s.id,
                  appointmentId: appt.id,
                  paymentMethod: pick([...methods]),
                  localDate: date,
                  paidAt: `${date}T${hhmm(t + svc.duration)}`,
                },
                lines,
              );
              appt.orderId = order.id;
              await m.save(appt);
            }
            t += svc.duration + (rnd() < 0.5 ? 15 : 0);
          }
        }
      } else if (products.length) {
        // кафе / кофейня: поток чеков в течение дня
        const count = 18 + Math.floor(rnd() * 22) + (weekdayOf(date) >= 5 ? 12 : 0);
        for (let k = 0; k < count; k++) {
          const at = open + Math.floor(rnd() * (close - open));
          if (isToday && at > today.minutes) continue;
          const lines: Partial<OrderItem>[] = [];
          const n = 1 + Math.floor(rnd() * 3);
          for (let j = 0; j < n; j++) {
            const p = pick(products);
            const ex = lines.find((l) => l.itemId === p.id);
            if (ex) ex.qty++;
            else lines.push({ itemId: p.id, name: p.name, kind: 'product', price: p.price, qty: 1 });
          }
          const client = rnd() < 0.35 ? pick(clients) : null;
          await saveOrder(
            {
              clientId: client?.id ?? null,
              staffId: pick(staff).id,
              type: rnd() < 0.5 ? 'takeaway' : 'dine_in',
              table: null,
              paymentMethod: pick([...methods]),
              localDate: date,
              paidAt: `${date}T${hhmm(at)}`,
            },
            lines,
          );
        }
      }
    }

    // активные заказы на доске кухни
    if (b.modules.kitchen && products.length) {
      const states = ['new', 'new', 'preparing', 'ready'] as const;
      for (const st of states) {
        const p = pick(products);
        const p2 = pick(products);
        await saveOrder(
          {
            status: st,
            type: 'dine_in',
            table: String(1 + Math.floor(rnd() * 12)),
            paymentStatus: 'unpaid',
            paymentMethod: null,
            bonusEarned: 0,
            staffId: pick(staff).id,
            localDate: today.date,
          },
          [
            { itemId: p.id, name: p.name, kind: 'product', price: p.price, qty: 1 },
            { itemId: p2.id, name: p2.name, kind: 'product', price: p2.price, qty: 2 },
          ],
        );
      }
    }

    // будущие записи
    if (bookable && services.length) {
      for (let fwd = 1; fwd <= 4; fwd++) {
        const date = addDays(today.date, fwd);
        const hours = b.workHours[weekdayOf(date)];
        if (hours.off) continue;
        for (const s of staff) {
          let t = toMinutes(hours.open) + 30;
          const close = toMinutes(hours.close);
          while (t < close - 90) {
            if (rnd() < 0.5 - fwd * 0.08) {
              const svc = pick(services);
              await m.save(
                m.create(Appointment, {
                  businessId: b.id,
                  clientId: pick(clients).id,
                  staffId: s.id,
                  serviceId: svc.id,
                  date,
                  start: t,
                  duration: svc.duration,
                  price: svc.price,
                  status: rnd() < 0.6 ? 'confirmed' : 'pending',
                  source: rnd() < 0.4 ? 'online' : 'admin',
                }),
              );
              t += svc.duration;
            }
            t += 30;
          }
        }
      }
    }

    }

    await this.seedExpenses(m, b, rnd);
    await this.seedAudit(m, b, staff, clients, rnd);

    // пересчёт статистики клиентов по оплаченным чекам
    const stats = await m
      .createQueryBuilder(Order, 'o')
      .select('o.clientId', 'clientId')
      .addSelect('COUNT(*)', 'visits')
      .addSelect('SUM(o.total)', 'spent')
      .addSelect('SUM(o.bonusEarned)', 'bonus')
      .addSelect('MAX(o.localDate)', 'last')
      .where('o.businessId = :bid AND o.paymentStatus = :ps AND o.clientId IS NOT NULL', { bid: b.id, ps: 'paid' })
      .groupBy('o.clientId')
      .getRawMany();
    for (const s of stats) {
      await m.update(Client, s.clientId, {
        visits: Number(s.visits),
        totalSpent: Number(s.spent),
        bonusBalance: Number(s.bonus),
        lastVisit: s.last,
      });
    }
    if (b.type === 'gym') {
      const last = await m
        .createQueryBuilder(Visit, 'v')
        .select('v.clientId', 'clientId')
        .addSelect('MAX(v.date)', 'last')
        .where('v.businessId = :bid', { bid: b.id })
        .groupBy('v.clientId')
        .getRawMany();
      for (const r of last) await m.update(Client, r.clientId, { lastVisit: r.last });
    }
    await m.update(Business, b.id, { orderSeq: b.type === 'gym' ? await m.count(Order, { where: { businessId: b.id } }) : seq });
  }

  /** Демо для спортзала: абонементы за 2,5 месяца, посещения, персональные тренировки, бар */
  private async seedGym(
    m: EntityManager,
    b: Business,
    staff: User[],
    clients: Client[],
    items: CatalogItem[],
    rnd: () => number,
    saveOrder: SaveOrder,
  ) {
    const pick = <T>(arr: T[]): T => arr[Math.floor(rnd() * arr.length)];
    const today = localNow(b.timezone);
    const methods = ['card', 'card', 'cash', 'card', 'transfer'] as const;
    const plans = items.filter((i) => i.kind === 'membership' && (i.validDays ?? 0) > 1);
    const single = items.find((i) => i.kind === 'membership' && i.validDays === 1);
    const services = items.filter((i) => i.kind === 'service');
    const bar = items.filter((i) => i.kind === 'product');
    const visits: Visit[] = [];
    const isOpen = (d: string) => !b.workHours[weekdayOf(d)].off;
    const visitTime = (d: string) => {
      const h = b.workHours[weekdayOf(d)];
      const open = toMinutes(h.open);
      const close = toMinutes(h.close);
      const evening = rnd() < 0.55;
      const t = evening ? 17 * 60 + Math.floor(rnd() * 200) : open + Math.floor(rnd() * Math.max(60, close - open - 90));
      return Math.min(close - 60, Math.max(open, t - (t % 5)));
    };

    // абонементы и посещения
    for (const [ci, c] of clients.entries()) {
      let start = addDays(today.date, -(55 + Math.floor(rnd() * 25)));
      const activity = 0.22 + rnd() * 0.33;
      const dropped = ci % 9 === 4;
      while (start <= today.date) {
        const plan = pick(plans);
        const end = addDays(start, (plan.validDays ?? 30) - 1);
        const order = await saveOrder(
          { clientId: c.id, staffId: staff[0]?.id ?? null, paymentMethod: pick([...methods]), localDate: start, paidAt: `${start}T${hhmm(9 * 60 + Math.floor(rnd() * 600))}` },
          [{ itemId: plan.id, name: plan.name, kind: 'membership', price: plan.price, qty: 1 }],
        );
        const ms = await m.save(
          m.create(ClientMembership, {
            businessId: b.id,
            clientId: c.id,
            itemId: plan.id,
            name: plan.name,
            price: plan.price,
            startDate: start,
            endDate: end,
            visitsTotal: plan.visits ?? null,
            freezeDaysLeft: plan.freezeDays ?? 0,
            orderId: order.id,
          }),
        );
        let used = 0;
        for (let d = start; d <= end && d <= today.date; d = addDays(d, 1)) {
          if (ms.visitsTotal !== null && used >= ms.visitsTotal) break;
          if (dropped && d > addDays(start, 12)) break;
          if (!isOpen(d) || rnd() > activity) continue;
          const minutes = visitTime(d);
          if (d === today.date && minutes > today.minutes) continue;
          visits.push(m.create(Visit, { businessId: b.id, clientId: c.id, membershipId: ms.id, date: d, minutes, staffId: null }));
          used++;
        }
        ms.visitsUsed = used;
        await m.save(ms);
        if (dropped || rnd() < 0.2) break;
        start = addDays(end, 1 + Math.floor(rnd() * 4));
      }
    }

    // разовые посещения гостей без карты
    if (single) {
      for (let back = 20; back >= 1; back--) {
        const d = addDays(today.date, -back);
        if (!isOpen(d)) continue;
        for (let k = 0; k < Math.floor(rnd() * 3); k++) {
          await saveOrder(
            { paymentMethod: 'cash', localDate: d, paidAt: `${d}T${hhmm(visitTime(d))}` },
            [{ itemId: single.id, name: single.name, kind: 'membership', price: single.price, qty: 1 }],
          );
        }
      }
    }
    await m.save(visits, { chunk: 200 });

    // пара замороженных абонементов
    const active = (await m.find(ClientMembership, { where: { businessId: b.id } })).filter(
      (x) => x.startDate <= today.date && x.endDate >= addDays(today.date, 5) && x.freezeDaysLeft >= 5 && x.visitsTotal === null,
    );
    for (const x of active.slice(0, 2)) {
      const days = Math.min(x.freezeDaysLeft, 7);
      x.frozenFrom = addDays(today.date, -2);
      x.frozenUntil = addDays(x.frozenFrom, days - 1);
      x.endDate = addDays(x.endDate, days);
      x.freezeDaysLeft -= days;
      await m.save(x);
    }

    // персональные тренировки: прошлые — оплачены, будущие — записи
    for (let back = 20; back >= -4; back--) {
      const d = addDays(today.date, -back);
      if (!isOpen(d) || !services.length) continue;
      for (const s of staff) {
        const count = 1 + Math.floor(rnd() * 3);
        const used = new Set<number>();
        for (let k = 0; k < count; k++) {
          const h = b.workHours[weekdayOf(d)];
          const slot = toMinutes(h.open) + 60 * (1 + Math.floor(rnd() * Math.max(1, (toMinutes(h.close) - toMinutes(h.open)) / 60 - 2)));
          if (used.has(slot)) continue;
          used.add(slot);
          const svc = pick(services);
          const client = pick(clients);
          const past = back > 0 || (back === 0 && slot + svc.duration <= today.minutes);
          const appt = await m.save(
            m.create(Appointment, {
              businessId: b.id,
              clientId: client.id,
              staffId: s.id,
              serviceId: svc.id,
              date: d,
              start: slot,
              duration: svc.duration,
              price: svc.price,
              status: past ? (rnd() < 0.05 ? 'no_show' : 'completed') : rnd() < 0.7 ? 'confirmed' : 'pending',
              source: rnd() < 0.3 ? 'online' : 'admin',
            }),
          );
          if (appt.status === 'completed') {
            const order = await saveOrder(
              { clientId: client.id, staffId: s.id, appointmentId: appt.id, paymentMethod: pick([...methods]), localDate: d, paidAt: `${d}T${hhmm(slot + svc.duration)}` },
              [{ itemId: svc.id, name: svc.name, kind: 'service', price: svc.price, qty: 1, staffId: s.id }],
            );
            appt.orderId = order.id;
            await m.save(appt);
          }
        }
      }
    }

    // групповые занятия: 2 недели назад и 2 вперёд
    const GROUPS: { name: [string, string, string]; days: number[]; start: number; cap: number; trainer: number }[] = [
      { name: ['Функциональный тренинг', 'Функціональний тренінг', 'Functional training'], days: [0, 2, 4], start: 19 * 60, cap: 12, trainer: 0 },
      { name: ['Йога', 'Йога', 'Yoga'], days: [1, 3], start: 10 * 60, cap: 10, trainer: 2 },
      { name: ['Кроссфит', 'Кросфіт', 'CrossFit'], days: [5], start: 11 * 60, cap: 15, trainer: 1 },
      { name: ['Растяжка', 'Розтяжка', 'Stretching'], days: [1, 3], start: 20 * 60, cap: 10, trainer: 2 },
    ];
    const locale = (b.locale as 'ru' | 'uk' | 'en') ?? 'uk';
    for (let back = 14; back >= -14; back--) {
      const d = addDays(today.date, -back);
      if (!isOpen(d)) continue;
      for (const g of GROUPS) {
        if (!g.days.includes(weekdayOf(d))) continue;
        const session = await m.save(
          m.create(ClassSession, {
            businessId: b.id,
            name: g.name[locale === 'uk' ? 1 : locale === 'en' ? 2 : 0],
            trainerId: staff[g.trainer % staff.length]?.id ?? null,
            date: d,
            start: g.start,
            duration: 60,
            capacity: g.cap,
            seriesId: `demo-${g.name[2]}`,
          }),
        );
        const past = back > 0 || (back === 0 && g.start + 60 <= today.minutes);
        const count = Math.min(g.cap, Math.floor(g.cap * (back < -7 ? 0.2 : 0.45 + rnd() * 0.5)));
        const pool = [...clients].sort(() => rnd() - 0.5).slice(0, count);
        for (const c of pool) {
          await m.save(
            m.create(ClassBooking, {
              businessId: b.id,
              sessionId: session.id,
              clientId: c.id,
              status: past ? (rnd() < 0.85 ? 'attended' : 'no_show') : 'booked',
            }),
          );
        }
      }
    }

    // бар
    for (let back = 20; back >= 0; back--) {
      const d = addDays(today.date, -back);
      if (!isOpen(d) || !bar.length) continue;
      for (let k = 0; k < 4 + Math.floor(rnd() * 8); k++) {
        const at = visitTime(d) + 60;
        if (back === 0 && at > today.minutes) continue;
        const p = pick(bar);
        const qty = rnd() < 0.2 ? 2 : 1;
        await saveOrder(
          { clientId: rnd() < 0.4 ? pick(clients).id : null, staffId: staff[0]?.id ?? null, paymentMethod: pick([...methods]), localDate: d, paidAt: `${d}T${hhmm(at)}` },
          [{ itemId: p.id, name: p.name, kind: 'product', price: p.price, qty }],
        );
      }
    }
  }

  /** Демо-расходы за 2 месяца: аренда, коммуналка, закупки, реклама, зарплата администратора */
  /** Немного истории в журнале действий, чтобы демо-владелец сразу увидел, как он работает */
  private async seedAudit(m: EntityManager, b: Business, staff: User[], clients: Client[], rnd: () => number) {
    const owner = await m.findOneBy(User, { businessId: b.id, role: 'owner' });
    const { date: today, minutes: nowMin } = localNow(b.timezone);
    // события «сегодня» не позже текущего времени
    const at = (date: string, min: number) => `${date}T${hhmm(date === today ? Math.max(0, Math.min(min, nowMin - 1)) : min).slice(0, 5)}:${String(Math.floor(rnd() * 60)).padStart(2, "0")}`;
    const rows: Partial<AuditLog>[] = [];
    const add = (date: string, min: number, userId: number | null, action: string, details: object, important = false, entity: string | null = null, entityId: number | null = null) =>
      rows.push({ businessId: b.id, userId, action, details: details as any, important, local: at(date, min), entity, entityId });

    for (let i = 6; i >= 0; i--) {
      const date = addDays(today, -i);
      const s = staff[i % Math.max(1, staff.length)];
      if (s) add(date, 8 * 60 + 40 + Math.floor(rnd() * 15), s.id, 'auth.login', { name: s.name }, false, 'user', s.id);
      if (owner && i % 2 === 0) add(date, 11 * 60 + Math.floor(rnd() * 90), owner.id, 'auth.login', { name: owner.name }, false, 'user', owner.id);
    }
    // неудачная попытка входа три дня назад
    if (staff[1]) add(addDays(today, -3), 7 * 60 + 52, staff[1].id, 'auth.failed', { name: staff[1].name, inactive: false }, false, 'user', staff[1].id);
    // владелец поднял цену на популярную позицию — сегодня, чтобы было видно на главном
    const item = await m.findOne(CatalogItem, { where: { businessId: b.id, active: true }, order: { price: 'DESC' } });
    if (owner && item && item.price > 10000) {
      add(today, 9 * 60 + 5, owner.id, 'item.price', { name: item.name, old: item.price - 5000, new: item.price }, true, 'item', item.id);
    }
    // в спортзале администратор однажды пропустил клиента без абонемента
    if (b.modules.memberships && staff[0] && clients.length) {
      const c = clients[Math.floor(rnd() * clients.length)];
      add(addDays(today, -2), 19 * 60 + 20, staff[0].id, 'visit.force', { client: c.name, reason: 'none' }, true, 'client', c.id);
    }
    rows.sort((a, z) => (a.local! < z.local! ? -1 : 1));
    for (const r of rows) await m.save(m.create(AuditLog, r));
  }

  private async seedExpenses(m: EntityManager, b: Business, rnd: () => number) {
    const scale: Record<string, number> = { barbershop: 1, spa: 1.3, beauty: 1, cafe: 1.6, coffee: 0.8, gym: 0.75, other: 0.7 };
    const k = scale[b.type] ?? 1;
    const today = localNow(b.timezone).date;
    const rows: Partial<Expense>[] = [];
    const add = (date: string, category: Expense['category'], uah: number, method = 'transfer') =>
      date <= today && rows.push({ businessId: b.id, date, category, amount: Math.round(uah * k) * 100, method });
    for (let back = 0; back <= 60; back++) {
      const d = addDays(today, -back);
      const day = Number(d.slice(8));
      if (day === 1) add(d, 'rent', 22000);
      if (day === 10) add(d, 'utilities', 3500 + Math.round(rnd() * 1500));
      if (day === 5 || day === 20) add(d, 'salary', 9000);
      if (weekdayOf(d) === 0) add(d, 'supplies', 1200 + Math.round(rnd() * 1800), rnd() < 0.5 ? 'cash' : 'card');
      if (day === 15) add(d, 'marketing', 2500);
      if (day === 25 && back < 40) add(d, 'taxes', 4200);
    }
    await m.save(rows.map((r) => m.create(Expense, r)));
  }
}

type SaveOrder = (o: Partial<Order>, lines: Partial<OrderItem>[]) => Promise<Order>;

const DEMO_NAMES: Record<Locale, { first: string[]; last: string[] }> = {
  ru: {
    first: ['Андрей', 'Мария', 'Игорь', 'Наталья', 'Сергей', 'Юлия', 'Алексей', 'Виктория', 'Денис', 'Оксана', 'Роман', 'Ирина',
      'Павел', 'Татьяна', 'Евгений', 'Дарья', 'Николай', 'Анастасия', 'Богдан', 'Кристина', 'Владимир', 'Алина', 'Михаил', 'Полина'],
    last: ['Ковальчук', 'Бондаренко', 'Шевченко', 'Мельник', 'Ткаченко', 'Кравченко', 'Олейник', 'Лысенко', 'Савченко', 'Руденко', 'Марченко', 'Петренко'],
  },
  uk: {
    first: ['Андрій', 'Марія', 'Ігор', 'Наталія', 'Сергій', 'Юлія', 'Олексій', 'Вікторія', 'Денис', 'Оксана', 'Роман', 'Ірина',
      'Павло', 'Тетяна', 'Євген', 'Дарина', 'Микола', 'Анастасія', 'Богдан', 'Христина', 'Володимир', 'Аліна', 'Михайло', 'Поліна'],
    last: ['Ковальчук', 'Бондаренко', 'Шевченко', 'Мельник', 'Ткаченко', 'Кравченко', 'Олійник', 'Лисенко', 'Савченко', 'Руденко', 'Марченко', 'Петренко'],
  },
  en: {
    first: ['Andrii', 'Mariia', 'Ihor', 'Nataliia', 'Serhii', 'Yuliia', 'Oleksii', 'Viktoriia', 'Denys', 'Oksana', 'Roman', 'Iryna',
      'Pavlo', 'Tetiana', 'Yevhen', 'Daryna', 'Mykola', 'Anastasiia', 'Bohdan', 'Khrystyna', 'Volodymyr', 'Alina', 'Mykhailo', 'Polina'],
    last: ['Kovalchuk', 'Bondarenko', 'Shevchenko', 'Melnyk', 'Tkachenko', 'Kravchenko', 'Oliinyk', 'Lysenko', 'Savchenko', 'Rudenko', 'Marchenko', 'Petrenko'],
  },
};

function pad(n: number) {
  return String(n).padStart(2, '0');
}
function hhmm(min: number) {
  return `${pad(Math.floor(min / 60))}:${pad(min % 60)}:00`;
}
/** Детерминированный генератор случайных чисел — демо-данные одинаковы при каждом запуске */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
