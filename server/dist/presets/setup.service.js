"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SetupService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("typeorm");
const bcrypt = __importStar(require("bcryptjs"));
const entities_1 = require("../entities");
const presets_1 = require("./presets");
const time_1 = require("../common/time");
const util_1 = require("../common/util");
let SetupService = class SetupService {
    constructor(ds) {
        this.ds = ds;
    }
    async createBusiness(input) {
        const preset = presets_1.PRESETS[input.type] ?? presets_1.PRESETS.other;
        const locale = input.locale ?? 'uk';
        return this.ds.transaction(async (m) => {
            const slug = await this.uniqueSlug(m, input.businessName);
            const business = await m.save(m.create(entities_1.Business, {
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
            }));
            const owner = await m.save(m.create(entities_1.User, {
                businessId: business.id,
                name: input.ownerName.trim(),
                email: input.email.trim().toLowerCase(),
                passwordHash: await bcrypt.hash(input.password, 10),
                role: 'owner',
                position: (0, presets_1.pick)(['Владелец', 'Власник', 'Owner'], locale),
                color: presets_1.STAFF_COLORS[0],
                bookable: false,
                serviceIds: [],
            }));
            let sort = 0;
            for (const cat of preset.categories) {
                const category = await m.save(m.create(entities_1.Category, { businessId: business.id, name: (0, presets_1.pick)(cat.name, locale), kind: cat.kind, sort: sort++ }));
                let itemSort = 0;
                for (const it of cat.items) {
                    await m.save(m.create(entities_1.CatalogItem, {
                        businessId: business.id,
                        categoryId: category.id,
                        kind: cat.kind,
                        name: (0, presets_1.pick)(it.name, locale),
                        price: it.price * 100,
                        cost: (it.cost ?? 0) * 100,
                        duration: it.duration ?? 0,
                        stock: it.stock ?? null,
                        validDays: it.validDays ?? null,
                        visits: it.visits ?? null,
                        freezeDays: it.freezeDays ?? 0,
                        sort: itemSort++,
                    }));
                }
            }
            if (input.demo)
                await this.seedDemo(m, business, (0, presets_1.pick)(preset.staffPosition, locale), (0, presets_1.pick)(preset.demoStaff, locale), locale);
            return { business, owner };
        });
    }
    async uniqueSlug(m, name) {
        const base = (0, util_1.slugify)(name);
        let slug = base;
        for (let i = 2; await m.exists(entities_1.Business, { where: { slug } }); i++)
            slug = `${base}-${i}`;
        return slug;
    }
    async seedDemo(m, b, position, staffNames, locale) {
        const rnd = mulberry32(b.id * 7919);
        const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
        const bookable = b.modules.schedule;
        const staff = [];
        for (let i = 0; i < staffNames.length; i++) {
            staff.push(await m.save(m.create(entities_1.User, {
                businessId: b.id,
                name: staffNames[i],
                role: 'staff',
                position,
                color: presets_1.STAFF_COLORS[(i + 1) % presets_1.STAFF_COLORS.length],
                commissionPercent: bookable ? 40 : 0,
                bookable,
                serviceIds: [],
            })));
        }
        const { first, last } = DEMO_NAMES[locale];
        const tags = (0, presets_1.pick)([['VIP', 'постоянный'], ['VIP', 'постійний'], ['VIP', 'regular']], locale);
        const sources = ['walk-in', 'walk-in', 'instagram', 'online', 'phone', 'referral'];
        const clients = [];
        const clientCount = b.type === 'gym' ? 40 : 24;
        for (let i = 0; i < clientCount; i++) {
            clients.push(await m.save(m.create(entities_1.Client, {
                businessId: b.id,
                name: `${i < first.length ? first[i] : pick(first)} ${pick(last)}`,
                phone: `+38067${String(1000000 + Math.floor(rnd() * 8999999))}`,
                tags: i % 7 === 0 ? [tags[0]] : i % 5 === 0 ? [tags[1]] : [],
                source: pick(sources),
                birthday: rnd() < 0.5 ? `19${70 + Math.floor(rnd() * 30)}-${pad(1 + Math.floor(rnd() * 12))}-${pad(1 + Math.floor(rnd() * 28))}` : null,
            })));
        }
        const items = await m.find(entities_1.CatalogItem, { where: { businessId: b.id } });
        const services = items.filter((i) => i.kind === 'service');
        const products = items.filter((i) => i.kind === 'product');
        const today = (0, time_1.localNow)(b.timezone);
        const methods = ['card', 'card', 'cash', 'card', 'transfer'];
        let seq = 0;
        const costOf = new Map(items.map((i) => [i.id, i.cost]));
        const saveOrder = async (o, lines) => {
            for (const l of lines)
                l.cost = l.cost ?? costOf.get(l.itemId) ?? 0;
            const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
            const discount = o.discount ?? 0;
            return m.save(m.create(entities_1.Order, {
                businessId: b.id,
                number: ++seq,
                type: 'sale',
                paymentStatus: 'paid',
                status: 'completed',
                subtotal,
                total: subtotal - discount,
                bonusEarned: o.clientId && b.modules.loyalty ? Math.floor(((subtotal - discount) * b.bonusPercent) / 100) : 0,
                ...o,
                items: lines,
            }));
        };
        if (b.type === 'gym') {
            await this.seedGym(m, b, staff, clients, items, rnd, saveOrder);
        }
        else {
            for (let back = 20; back >= 0; back--) {
                const date = (0, time_1.addDays)(today.date, -back);
                const hours = b.workHours[(0, time_1.weekdayOf)(date)];
                if (hours.off)
                    continue;
                const open = (0, time_1.toMinutes)(hours.open);
                const close = (0, time_1.toMinutes)(hours.close);
                const isToday = back === 0;
                if (bookable && services.length) {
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
                            const appt = await m.save(m.create(entities_1.Appointment, {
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
                            }));
                            if (status === 'completed') {
                                const lines = [
                                    { itemId: svc.id, name: svc.name, kind: 'service', price: svc.price, qty: 1, staffId: s.id },
                                ];
                                if (products.length && rnd() < 0.18) {
                                    const p = pick(products);
                                    lines.push({ itemId: p.id, name: p.name, kind: 'product', price: p.price, qty: 1 });
                                }
                                const order = await saveOrder({
                                    clientId: client?.id ?? null,
                                    staffId: s.id,
                                    appointmentId: appt.id,
                                    paymentMethod: pick([...methods]),
                                    localDate: date,
                                    paidAt: `${date}T${hhmm(t + svc.duration)}`,
                                }, lines);
                                appt.orderId = order.id;
                                await m.save(appt);
                            }
                            t += svc.duration + (rnd() < 0.5 ? 15 : 0);
                        }
                    }
                }
                else if (products.length) {
                    const count = 18 + Math.floor(rnd() * 22) + ((0, time_1.weekdayOf)(date) >= 5 ? 12 : 0);
                    for (let k = 0; k < count; k++) {
                        const at = open + Math.floor(rnd() * (close - open));
                        if (isToday && at > today.minutes)
                            continue;
                        const lines = [];
                        const n = 1 + Math.floor(rnd() * 3);
                        for (let j = 0; j < n; j++) {
                            const p = pick(products);
                            const ex = lines.find((l) => l.itemId === p.id);
                            if (ex)
                                ex.qty++;
                            else
                                lines.push({ itemId: p.id, name: p.name, kind: 'product', price: p.price, qty: 1 });
                        }
                        const client = rnd() < 0.35 ? pick(clients) : null;
                        await saveOrder({
                            clientId: client?.id ?? null,
                            staffId: pick(staff).id,
                            type: rnd() < 0.5 ? 'takeaway' : 'dine_in',
                            table: null,
                            paymentMethod: pick([...methods]),
                            localDate: date,
                            paidAt: `${date}T${hhmm(at)}`,
                        }, lines);
                    }
                }
            }
            if (b.modules.kitchen && products.length) {
                const states = ['new', 'new', 'preparing', 'ready'];
                for (const st of states) {
                    const p = pick(products);
                    const p2 = pick(products);
                    await saveOrder({
                        status: st,
                        type: 'dine_in',
                        table: String(1 + Math.floor(rnd() * 12)),
                        paymentStatus: 'unpaid',
                        paymentMethod: null,
                        bonusEarned: 0,
                        staffId: pick(staff).id,
                        localDate: today.date,
                    }, [
                        { itemId: p.id, name: p.name, kind: 'product', price: p.price, qty: 1 },
                        { itemId: p2.id, name: p2.name, kind: 'product', price: p2.price, qty: 2 },
                    ]);
                }
            }
            if (bookable && services.length) {
                for (let fwd = 1; fwd <= 4; fwd++) {
                    const date = (0, time_1.addDays)(today.date, fwd);
                    const hours = b.workHours[(0, time_1.weekdayOf)(date)];
                    if (hours.off)
                        continue;
                    for (const s of staff) {
                        let t = (0, time_1.toMinutes)(hours.open) + 30;
                        const close = (0, time_1.toMinutes)(hours.close);
                        while (t < close - 90) {
                            if (rnd() < 0.5 - fwd * 0.08) {
                                const svc = pick(services);
                                await m.save(m.create(entities_1.Appointment, {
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
                                }));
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
        const stats = await m
            .createQueryBuilder(entities_1.Order, 'o')
            .select('o.clientId', 'clientId')
            .addSelect('COUNT(*)', 'visits')
            .addSelect('SUM(o.total)', 'spent')
            .addSelect('SUM(o.bonusEarned)', 'bonus')
            .addSelect('MAX(o.localDate)', 'last')
            .where('o.businessId = :bid AND o.paymentStatus = :ps AND o.clientId IS NOT NULL', { bid: b.id, ps: 'paid' })
            .groupBy('o.clientId')
            .getRawMany();
        for (const s of stats) {
            await m.update(entities_1.Client, s.clientId, {
                visits: Number(s.visits),
                totalSpent: Number(s.spent),
                bonusBalance: Number(s.bonus),
                lastVisit: s.last,
            });
        }
        if (b.type === 'gym') {
            const last = await m
                .createQueryBuilder(entities_1.Visit, 'v')
                .select('v.clientId', 'clientId')
                .addSelect('MAX(v.date)', 'last')
                .where('v.businessId = :bid', { bid: b.id })
                .groupBy('v.clientId')
                .getRawMany();
            for (const r of last)
                await m.update(entities_1.Client, r.clientId, { lastVisit: r.last });
        }
        await m.update(entities_1.Business, b.id, { orderSeq: b.type === 'gym' ? await m.count(entities_1.Order, { where: { businessId: b.id } }) : seq });
    }
    async seedGym(m, b, staff, clients, items, rnd, saveOrder) {
        const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
        const today = (0, time_1.localNow)(b.timezone);
        const methods = ['card', 'card', 'cash', 'card', 'transfer'];
        const plans = items.filter((i) => i.kind === 'membership' && (i.validDays ?? 0) > 1);
        const single = items.find((i) => i.kind === 'membership' && i.validDays === 1);
        const services = items.filter((i) => i.kind === 'service');
        const bar = items.filter((i) => i.kind === 'product');
        const visits = [];
        const isOpen = (d) => !b.workHours[(0, time_1.weekdayOf)(d)].off;
        const visitTime = (d) => {
            const h = b.workHours[(0, time_1.weekdayOf)(d)];
            const open = (0, time_1.toMinutes)(h.open);
            const close = (0, time_1.toMinutes)(h.close);
            const evening = rnd() < 0.55;
            const t = evening ? 17 * 60 + Math.floor(rnd() * 200) : open + Math.floor(rnd() * Math.max(60, close - open - 90));
            return Math.min(close - 60, Math.max(open, t - (t % 5)));
        };
        for (const [ci, c] of clients.entries()) {
            let start = (0, time_1.addDays)(today.date, -(55 + Math.floor(rnd() * 25)));
            const activity = 0.22 + rnd() * 0.33;
            const dropped = ci % 9 === 4;
            while (start <= today.date) {
                const plan = pick(plans);
                const end = (0, time_1.addDays)(start, (plan.validDays ?? 30) - 1);
                const order = await saveOrder({ clientId: c.id, staffId: staff[0]?.id ?? null, paymentMethod: pick([...methods]), localDate: start, paidAt: `${start}T${hhmm(9 * 60 + Math.floor(rnd() * 600))}` }, [{ itemId: plan.id, name: plan.name, kind: 'membership', price: plan.price, qty: 1 }]);
                const ms = await m.save(m.create(entities_1.ClientMembership, {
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
                }));
                let used = 0;
                for (let d = start; d <= end && d <= today.date; d = (0, time_1.addDays)(d, 1)) {
                    if (ms.visitsTotal !== null && used >= ms.visitsTotal)
                        break;
                    if (dropped && d > (0, time_1.addDays)(start, 12))
                        break;
                    if (!isOpen(d) || rnd() > activity)
                        continue;
                    const minutes = visitTime(d);
                    if (d === today.date && minutes > today.minutes)
                        continue;
                    visits.push(m.create(entities_1.Visit, { businessId: b.id, clientId: c.id, membershipId: ms.id, date: d, minutes, staffId: null }));
                    used++;
                }
                ms.visitsUsed = used;
                await m.save(ms);
                if (dropped || rnd() < 0.2)
                    break;
                start = (0, time_1.addDays)(end, 1 + Math.floor(rnd() * 4));
            }
        }
        if (single) {
            for (let back = 20; back >= 1; back--) {
                const d = (0, time_1.addDays)(today.date, -back);
                if (!isOpen(d))
                    continue;
                for (let k = 0; k < Math.floor(rnd() * 3); k++) {
                    await saveOrder({ paymentMethod: 'cash', localDate: d, paidAt: `${d}T${hhmm(visitTime(d))}` }, [{ itemId: single.id, name: single.name, kind: 'membership', price: single.price, qty: 1 }]);
                }
            }
        }
        await m.save(visits, { chunk: 200 });
        const active = (await m.find(entities_1.ClientMembership, { where: { businessId: b.id } })).filter((x) => x.startDate <= today.date && x.endDate >= (0, time_1.addDays)(today.date, 5) && x.freezeDaysLeft >= 5 && x.visitsTotal === null);
        for (const x of active.slice(0, 2)) {
            const days = Math.min(x.freezeDaysLeft, 7);
            x.frozenFrom = (0, time_1.addDays)(today.date, -2);
            x.frozenUntil = (0, time_1.addDays)(x.frozenFrom, days - 1);
            x.endDate = (0, time_1.addDays)(x.endDate, days);
            x.freezeDaysLeft -= days;
            await m.save(x);
        }
        for (let back = 20; back >= -4; back--) {
            const d = (0, time_1.addDays)(today.date, -back);
            if (!isOpen(d) || !services.length)
                continue;
            for (const s of staff) {
                const count = 1 + Math.floor(rnd() * 3);
                const used = new Set();
                for (let k = 0; k < count; k++) {
                    const h = b.workHours[(0, time_1.weekdayOf)(d)];
                    const slot = (0, time_1.toMinutes)(h.open) + 60 * (1 + Math.floor(rnd() * Math.max(1, ((0, time_1.toMinutes)(h.close) - (0, time_1.toMinutes)(h.open)) / 60 - 2)));
                    if (used.has(slot))
                        continue;
                    used.add(slot);
                    const svc = pick(services);
                    const client = pick(clients);
                    const past = back > 0 || (back === 0 && slot + svc.duration <= today.minutes);
                    const appt = await m.save(m.create(entities_1.Appointment, {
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
                    }));
                    if (appt.status === 'completed') {
                        const order = await saveOrder({ clientId: client.id, staffId: s.id, appointmentId: appt.id, paymentMethod: pick([...methods]), localDate: d, paidAt: `${d}T${hhmm(slot + svc.duration)}` }, [{ itemId: svc.id, name: svc.name, kind: 'service', price: svc.price, qty: 1, staffId: s.id }]);
                        appt.orderId = order.id;
                        await m.save(appt);
                    }
                }
            }
        }
        const GROUPS = [
            { name: ['Функциональный тренинг', 'Функціональний тренінг', 'Functional training'], days: [0, 2, 4], start: 19 * 60, cap: 12, trainer: 0 },
            { name: ['Йога', 'Йога', 'Yoga'], days: [1, 3], start: 10 * 60, cap: 10, trainer: 2 },
            { name: ['Кроссфит', 'Кросфіт', 'CrossFit'], days: [5], start: 11 * 60, cap: 15, trainer: 1 },
            { name: ['Растяжка', 'Розтяжка', 'Stretching'], days: [1, 3], start: 20 * 60, cap: 10, trainer: 2 },
        ];
        const locale = b.locale ?? 'uk';
        for (let back = 14; back >= -14; back--) {
            const d = (0, time_1.addDays)(today.date, -back);
            if (!isOpen(d))
                continue;
            for (const g of GROUPS) {
                if (!g.days.includes((0, time_1.weekdayOf)(d)))
                    continue;
                const session = await m.save(m.create(entities_1.ClassSession, {
                    businessId: b.id,
                    name: g.name[locale === 'uk' ? 1 : locale === 'en' ? 2 : 0],
                    trainerId: staff[g.trainer % staff.length]?.id ?? null,
                    date: d,
                    start: g.start,
                    duration: 60,
                    capacity: g.cap,
                    seriesId: `demo-${g.name[2]}`,
                }));
                const past = back > 0 || (back === 0 && g.start + 60 <= today.minutes);
                const count = Math.min(g.cap, Math.floor(g.cap * (back < -7 ? 0.2 : 0.45 + rnd() * 0.5)));
                const pool = [...clients].sort(() => rnd() - 0.5).slice(0, count);
                for (const c of pool) {
                    await m.save(m.create(entities_1.ClassBooking, {
                        businessId: b.id,
                        sessionId: session.id,
                        clientId: c.id,
                        status: past ? (rnd() < 0.85 ? 'attended' : 'no_show') : 'booked',
                    }));
                }
            }
        }
        for (let back = 20; back >= 0; back--) {
            const d = (0, time_1.addDays)(today.date, -back);
            if (!isOpen(d) || !bar.length)
                continue;
            for (let k = 0; k < 4 + Math.floor(rnd() * 8); k++) {
                const at = visitTime(d) + 60;
                if (back === 0 && at > today.minutes)
                    continue;
                const p = pick(bar);
                const qty = rnd() < 0.2 ? 2 : 1;
                await saveOrder({ clientId: rnd() < 0.4 ? pick(clients).id : null, staffId: staff[0]?.id ?? null, paymentMethod: pick([...methods]), localDate: d, paidAt: `${d}T${hhmm(at)}` }, [{ itemId: p.id, name: p.name, kind: 'product', price: p.price, qty }]);
            }
        }
    }
    async seedAudit(m, b, staff, clients, rnd) {
        const owner = await m.findOneBy(entities_1.User, { businessId: b.id, role: 'owner' });
        const { date: today, minutes: nowMin } = (0, time_1.localNow)(b.timezone);
        const at = (date, min) => `${date}T${hhmm(date === today ? Math.max(0, Math.min(min, nowMin - 1)) : min).slice(0, 5)}:${String(Math.floor(rnd() * 60)).padStart(2, "0")}`;
        const rows = [];
        const add = (date, min, userId, action, details, important = false, entity = null, entityId = null) => rows.push({ businessId: b.id, userId, action, details: details, important, local: at(date, min), entity, entityId });
        for (let i = 6; i >= 0; i--) {
            const date = (0, time_1.addDays)(today, -i);
            const s = staff[i % Math.max(1, staff.length)];
            if (s)
                add(date, 8 * 60 + 40 + Math.floor(rnd() * 15), s.id, 'auth.login', { name: s.name }, false, 'user', s.id);
            if (owner && i % 2 === 0)
                add(date, 11 * 60 + Math.floor(rnd() * 90), owner.id, 'auth.login', { name: owner.name }, false, 'user', owner.id);
        }
        if (staff[1])
            add((0, time_1.addDays)(today, -3), 7 * 60 + 52, staff[1].id, 'auth.failed', { name: staff[1].name, inactive: false }, false, 'user', staff[1].id);
        const item = await m.findOne(entities_1.CatalogItem, { where: { businessId: b.id, active: true }, order: { price: 'DESC' } });
        if (owner && item && item.price > 10000) {
            add(today, 9 * 60 + 5, owner.id, 'item.price', { name: item.name, old: item.price - 5000, new: item.price }, true, 'item', item.id);
        }
        if (b.modules.memberships && staff[0] && clients.length) {
            const c = clients[Math.floor(rnd() * clients.length)];
            add((0, time_1.addDays)(today, -2), 19 * 60 + 20, staff[0].id, 'visit.force', { client: c.name, reason: 'none' }, true, 'client', c.id);
        }
        rows.sort((a, z) => (a.local < z.local ? -1 : 1));
        for (const r of rows)
            await m.save(m.create(entities_1.AuditLog, r));
    }
    async seedExpenses(m, b, rnd) {
        const scale = { barbershop: 1, spa: 1.3, beauty: 1, cafe: 1.6, coffee: 0.8, gym: 0.75, other: 0.7 };
        const k = scale[b.type] ?? 1;
        const today = (0, time_1.localNow)(b.timezone).date;
        const rows = [];
        const add = (date, category, uah, method = 'transfer') => date <= today && rows.push({ businessId: b.id, date, category, amount: Math.round(uah * k) * 100, method });
        for (let back = 0; back <= 60; back++) {
            const d = (0, time_1.addDays)(today, -back);
            const day = Number(d.slice(8));
            if (day === 1)
                add(d, 'rent', 22000);
            if (day === 10)
                add(d, 'utilities', 3500 + Math.round(rnd() * 1500));
            if (day === 5 || day === 20)
                add(d, 'salary', 9000);
            if ((0, time_1.weekdayOf)(d) === 0)
                add(d, 'supplies', 1200 + Math.round(rnd() * 1800), rnd() < 0.5 ? 'cash' : 'card');
            if (day === 15)
                add(d, 'marketing', 2500);
            if (day === 25 && back < 40)
                add(d, 'taxes', 4200);
        }
        await m.save(rows.map((r) => m.create(entities_1.Expense, r)));
    }
};
exports.SetupService = SetupService;
exports.SetupService = SetupService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [typeorm_1.DataSource])
], SetupService);
const DEMO_NAMES = {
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
function pad(n) {
    return String(n).padStart(2, '0');
}
function hhmm(min) {
    return `${pad(Math.floor(min / 60))}:${pad(min % 60)}:00`;
}
function mulberry32(seed) {
    return () => {
        seed |= 0;
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
//# sourceMappingURL=setup.service.js.map