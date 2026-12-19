"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReportsModule = exports.ReportsController = exports.ReportsService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const entities_1 = require("../entities");
const memberships_module_1 = require("../memberships/memberships.module");
const auth_1 = require("../common/auth");
const time_1 = require("../common/time");
const util_1 = require("../common/util");
const audit_module_1 = require("../audit/audit.module");
let ReportsService = class ReportsService {
    constructor(businesses, orders, appointments, clients, items, users, visits, memberships, expenses, classes, audit) {
        this.businesses = businesses;
        this.orders = orders;
        this.appointments = appointments;
        this.clients = clients;
        this.items = items;
        this.users = users;
        this.visits = visits;
        this.memberships = memberships;
        this.expenses = expenses;
        this.classes = classes;
        this.audit = audit;
    }
    async gym(bid, date) {
        const [todayVisits, ms] = await Promise.all([
            this.visits.find({ where: { businessId: bid, date }, relations: { client: true, membership: true }, order: { minutes: 'DESC' } }),
            this.memberships.find({ where: { businessId: bid, cancelled: false, endDate: (0, typeorm_2.MoreThanOrEqual)(date) }, relations: { client: true } }),
        ]);
        const described = ms.map((m) => (0, memberships_module_1.describe)(m, date));
        const classesToday = (await this.classes.find({ where: { businessId: bid, date, cancelled: false }, relations: { trainer: true, bookings: true }, order: { start: 'ASC' } })).map(({ bookings, ...c }) => ({ ...c, booked: bookings.length, attended: bookings.filter((x) => x.status === 'attended').length }));
        const active = described.filter((m) => m.state === 'active' || m.state === 'frozen');
        return {
            classesToday,
            visitsToday: todayVisits.length,
            recentVisits: todayVisits.slice(0, 8),
            activeMemberships: active.length,
            frozen: described.filter((m) => m.state === 'frozen').length,
            expiring: described
                .filter((m) => m.expiring)
                .sort((a, z) => a.daysLeft - z.daysLeft)
                .slice(0, 10),
        };
    }
    paid(bid, from, to) {
        return this.orders.find({
            where: { businessId: bid, paymentStatus: 'paid', localDate: (0, typeorm_2.Between)(from, to) },
            relations: { items: true },
        });
    }
    async dashboard(bid, role) {
        const b = (0, util_1.orFail)(await this.businesses.findOneBy({ id: bid }));
        const now = (0, time_1.localNow)(b.timezone);
        const from14 = (0, time_1.addDays)(now.date, -13);
        const from30 = (0, time_1.addDays)(now.date, -29);
        const orders = await this.paid(bid, from30, now.date);
        const sum = (list) => list.reduce((s, o) => s + o.total, 0);
        const today = orders.filter((o) => o.localDate === now.date);
        const yesterday = orders.filter((o) => o.localDate === (0, time_1.addDays)(now.date, -1));
        const sameDayLastWeek = orders.filter((o) => o.localDate === (0, time_1.addDays)(now.date, -7));
        const revenueByDay = (0, time_1.dateRange)(from14, now.date).map((date) => {
            const day = orders.filter((o) => o.localDate === date);
            return { date, revenue: sum(day), orders: day.length };
        });
        const top = new Map();
        for (const o of orders)
            for (const i of o.items) {
                const t = top.get(i.name) ?? { name: i.name, qty: 0, revenue: 0 };
                t.qty += i.qty;
                t.revenue += i.price * i.qty;
                top.set(i.name, t);
            }
        const todayAppointments = b.modules.schedule
            ? await this.appointments.find({
                where: { businessId: bid, date: now.date },
                relations: { client: true, service: true, staff: true },
                order: { start: 'ASC' },
            })
            : [];
        const activeOrders = b.modules.kitchen
            ? await this.orders.count({ where: { businessId: bid, status: (0, typeorm_2.In)(['new', 'preparing', 'ready']) } })
            : 0;
        const weekAgo = new Date(Date.now() - 7 * 864e5);
        const newClients = await this.clients.count({ where: { businessId: bid, createdAt: (0, typeorm_2.MoreThanOrEqual)(weekAgo) } });
        const totalClients = await this.clients.count({ where: { businessId: bid } });
        const lowStock = await this.items.find({
            where: { businessId: bid, active: true, stock: (0, typeorm_2.LessThanOrEqual)(3) },
            order: { stock: 'ASC' },
            take: 8,
        });
        const withBirthday = await this.clients.find({ where: { businessId: bid, birthday: (0, typeorm_2.Not)((0, typeorm_2.IsNull)()) } });
        const upcomingMd = new Set((0, time_1.dateRange)(now.date, (0, time_1.addDays)(now.date, 6)).map((d) => d.slice(5)));
        const birthdays = withBirthday
            .filter((c) => c.birthday && upcomingMd.has(c.birthday.slice(5)))
            .map((c) => ({ id: c.id, name: c.name, phone: c.phone, birthday: c.birthday }))
            .sort((a, z) => (a.birthday.slice(5) < z.birthday.slice(5) ? -1 : 1));
        const gym = b.modules.memberships ? await this.gym(bid, now.date) : null;
        const audit = role === 'owner' ? await this.audit.importantOn(bid, now.date) : null;
        return {
            gym,
            audit,
            date: now.date,
            minutes: now.minutes,
            revenue: { today: sum(today), yesterday: sum(yesterday), lastWeek: sum(sameDayLastWeek) },
            ordersToday: today.length,
            avgCheck: today.length ? Math.round(sum(today) / today.length) : 0,
            revenueByDay,
            topItems: [...top.values()].sort((a, z) => z.revenue - a.revenue).slice(0, 6),
            appointments: todayAppointments,
            activeOrders,
            newClients,
            totalClients,
            lowStock: lowStock.filter((i) => i.stock !== null && i.stock <= 3),
            birthdays,
        };
    }
    async summary(bid, from, to) {
        if (!(0, time_1.isValidDate)(from) || !(0, time_1.isValidDate)(to) || from > to)
            throw new common_1.BadRequestException('Некорректный период');
        const [expenseRows, visitRows, orders, refunds, staff, appts, clientsNew] = await Promise.all([
            this.expenses.find({ where: { businessId: bid, date: (0, typeorm_2.Between)(from, to) } }),
            this.visits.find({ where: { businessId: bid, date: (0, typeorm_2.Between)(from, to) }, select: { id: true, date: true, minutes: true } }),
            this.paid(bid, from, to),
            this.orders.count({ where: { businessId: bid, paymentStatus: 'refunded', localDate: (0, typeorm_2.Between)(from, to) } }),
            this.users.find({ where: { businessId: bid } }),
            this.appointments.find({ where: { businessId: bid, date: (0, typeorm_2.Between)(from, to) } }),
            this.clients
                .createQueryBuilder('c')
                .where('c.businessId = :bid', { bid })
                .andWhere('c.createdAt >= :from AND c.createdAt < :to', {
                from: new Date(from + 'T00:00:00'),
                to: new Date((0, time_1.addDays)(to, 1) + 'T00:00:00'),
            })
                .getCount(),
        ]);
        const revenue = orders.reduce((s, o) => s + o.total, 0);
        const byDay = (0, time_1.dateRange)(from, to).map((date) => {
            const d = orders.filter((o) => o.localDate === date);
            return { date, revenue: d.reduce((s, o) => s + o.total, 0), orders: d.length, visits: visitRows.filter((v) => v.date === date).length };
        });
        const visitsByHour = Array.from({ length: 24 }, (_, h) => visitRows.filter((v) => Math.floor(v.minutes / 60) === h).length);
        const membershipLines = orders.flatMap((o) => o.items.filter((i) => i.kind === 'membership').map((i) => ({ ...i, ratio: o.subtotal ? o.total / o.subtotal : 1 })));
        const byMethod = ['card', 'cash', 'transfer'].map((method) => {
            const list = orders.filter((o) => o.paymentMethod === method);
            return { method, count: list.length, revenue: list.reduce((s, o) => s + o.total, 0) };
        });
        const byHour = Array.from({ length: 24 }, (_, h) => ({ hour: h, orders: 0, revenue: 0 }));
        for (const o of orders) {
            const h = Number(o.paidAt?.slice(11, 13));
            if (!isNaN(h) && byHour[h]) {
                byHour[h].orders++;
                byHour[h].revenue += o.total;
            }
        }
        const items = new Map();
        const staffStats = new Map();
        const st = (id) => {
            if (!staffStats.has(id))
                staffStats.set(id, { orders: 0, revenue: 0, services: 0, servicesRevenue: 0 });
            return staffStats.get(id);
        };
        for (const o of orders) {
            if (o.staffId) {
                st(o.staffId).orders++;
                st(o.staffId).revenue += o.total;
            }
            const ratio = o.subtotal ? o.total / o.subtotal : 1;
            for (const i of o.items) {
                const key = `${i.kind}:${i.name}`;
                const it = items.get(key) ?? { name: i.name, kind: i.kind, qty: 0, revenue: 0 };
                it.qty += i.qty;
                it.revenue += Math.round(i.price * i.qty * ratio);
                items.set(key, it);
                if (i.kind === 'service' && i.staffId) {
                    st(i.staffId).services += i.qty;
                    st(i.staffId).servicesRevenue += Math.round(i.price * i.qty * ratio);
                }
            }
        }
        const byStaff = staff
            .filter((s) => staffStats.has(s.id))
            .map((s) => {
            const x = staffStats.get(s.id);
            return {
                id: s.id,
                name: s.name,
                color: s.color,
                ...x,
                commission: Math.round((x.servicesRevenue * s.commissionPercent) / 100),
                commissionPercent: s.commissionPercent,
            };
        })
            .sort((a, z) => z.revenue + z.servicesRevenue - (a.revenue + a.servicesRevenue));
        const apptStats = {
            total: appts.length,
            completed: appts.filter((a) => a.status === 'completed').length,
            cancelled: appts.filter((a) => a.status === 'cancelled').length,
            noShow: appts.filter((a) => a.status === 'no_show').length,
            online: appts.filter((a) => a.source === 'online').length,
        };
        return {
            from,
            to,
            revenue,
            orders: orders.length,
            avgCheck: orders.length ? Math.round(revenue / orders.length) : 0,
            discounts: orders.reduce((s, o) => s + o.discount, 0),
            bonusUsed: orders.reduce((s, o) => s + o.bonusUsed, 0),
            refunds,
            newClients: clientsNew,
            byDay,
            byMethod,
            byHour,
            byStaff,
            topItems: [...items.values()].sort((a, z) => z.revenue - a.revenue).slice(0, 20),
            appointments: apptStats,
            visits: { total: visitRows.length, byHour: visitsByHour },
            profit: (() => {
                const cogs = orders.reduce((s, o) => s + o.items.reduce((x, i) => x + (i.cost || 0) * i.qty, 0), 0);
                const commissions = byStaff.reduce((s, x) => s + x.commission, 0);
                const expensesTotal = expenseRows.reduce((s, e) => s + e.amount, 0);
                const byCategory = {};
                for (const e of expenseRows)
                    byCategory[e.category] = (byCategory[e.category] ?? 0) + e.amount;
                return {
                    revenue,
                    cogs,
                    commissions,
                    expenses: expensesTotal,
                    expensesByCategory: Object.entries(byCategory)
                        .map(([category, amount]) => ({ category, amount }))
                        .sort((a, z) => z.amount - a.amount),
                    profit: revenue - cogs - commissions - expensesTotal,
                };
            })(),
            memberships: {
                sold: membershipLines.reduce((s, l) => s + l.qty, 0),
                revenue: membershipLines.reduce((s, l) => s + Math.round(l.price * l.qty * l.ratio), 0),
            },
        };
    }
};
exports.ReportsService = ReportsService;
exports.ReportsService = ReportsService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(entities_1.Business)),
    __param(1, (0, typeorm_1.InjectRepository)(entities_1.Order)),
    __param(2, (0, typeorm_1.InjectRepository)(entities_1.Appointment)),
    __param(3, (0, typeorm_1.InjectRepository)(entities_1.Client)),
    __param(4, (0, typeorm_1.InjectRepository)(entities_1.CatalogItem)),
    __param(5, (0, typeorm_1.InjectRepository)(entities_1.User)),
    __param(6, (0, typeorm_1.InjectRepository)(entities_1.Visit)),
    __param(7, (0, typeorm_1.InjectRepository)(entities_1.ClientMembership)),
    __param(8, (0, typeorm_1.InjectRepository)(entities_1.Expense)),
    __param(9, (0, typeorm_1.InjectRepository)(entities_1.ClassSession)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        audit_module_1.AuditService])
], ReportsService);
let ReportsController = class ReportsController {
    constructor(svc) {
        this.svc = svc;
    }
    dashboard(u) {
        return this.svc.dashboard(u.bid, u.role);
    }
    summary(u, from, to) {
        return this.svc.summary(u.bid, from, to);
    }
};
exports.ReportsController = ReportsController;
__decorate([
    (0, common_1.Get)('dashboard'),
    __param(0, (0, auth_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ReportsController.prototype, "dashboard", null);
__decorate([
    (0, auth_1.Manager)(),
    (0, common_1.Get)('summary'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Query)('from')),
    __param(2, (0, common_1.Query)('to')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", void 0)
], ReportsController.prototype, "summary", null);
exports.ReportsController = ReportsController = __decorate([
    (0, common_1.Controller)('reports'),
    __metadata("design:paramtypes", [ReportsService])
], ReportsController);
let ReportsModule = class ReportsModule {
};
exports.ReportsModule = ReportsModule;
exports.ReportsModule = ReportsModule = __decorate([
    (0, common_1.Module)({
        imports: [typeorm_1.TypeOrmModule.forFeature([entities_1.Business, entities_1.Order, entities_1.Appointment, entities_1.Client, entities_1.CatalogItem, entities_1.User, entities_1.Visit, entities_1.ClientMembership, entities_1.Expense, entities_1.ClassSession])],
        controllers: [ReportsController],
        providers: [ReportsService],
    })
], ReportsModule);
//# sourceMappingURL=reports.module.js.map