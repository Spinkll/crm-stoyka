import { BadRequestException, Controller, Get, Injectable, Module, Query } from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Between, In, IsNull, LessThanOrEqual, MoreThanOrEqual, Not, Repository } from 'typeorm';
import { Appointment, Business, CatalogItem, ClassSession, Client, ClientMembership, Expense, Order, User, Visit } from '../entities';
import { describe } from '../memberships/memberships.module';
import { AuthUser, CurrentUser, Manager } from '../common/auth';
import { addDays, dateRange, isValidDate, localNow } from '../common/time';
import { orFail } from '../common/util';
import { AuditService } from '../audit/audit.module';

/**
 * Отчёты считаются в приложении, а не SQL-агрегатами: для небольшого бизнеса объёмы маленькие,
 * а код одинаково работает на SQLite и PostgreSQL.
 */
@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(Business) private readonly businesses: Repository<Business>,
    @InjectRepository(Order) private readonly orders: Repository<Order>,
    @InjectRepository(Appointment) private readonly appointments: Repository<Appointment>,
    @InjectRepository(Client) private readonly clients: Repository<Client>,
    @InjectRepository(CatalogItem) private readonly items: Repository<CatalogItem>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Visit) private readonly visits: Repository<Visit>,
    @InjectRepository(ClientMembership) private readonly memberships: Repository<ClientMembership>,
    @InjectRepository(Expense) private readonly expenses: Repository<Expense>,
    @InjectRepository(ClassSession) private readonly classes: Repository<ClassSession>,
    private readonly audit: AuditService,
  ) {}

  /** Абонементы и посещения для дашборда спортзала */
  private async gym(bid: number, date: string) {
    const [todayVisits, ms] = await Promise.all([
      this.visits.find({ where: { businessId: bid, date }, relations: { client: true, membership: true }, order: { minutes: 'DESC' } }),
      this.memberships.find({ where: { businessId: bid, cancelled: false, endDate: MoreThanOrEqual(date) }, relations: { client: true } }),
    ]);
    const described = ms.map((m) => describe(m, date));
    const classesToday = (
      await this.classes.find({ where: { businessId: bid, date, cancelled: false }, relations: { trainer: true, bookings: true }, order: { start: 'ASC' } })
    ).map(({ bookings, ...c }) => ({ ...c, booked: bookings.length, attended: bookings.filter((x) => x.status === 'attended').length }));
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

  private paid(bid: number, from: string, to: string) {
    return this.orders.find({
      where: { businessId: bid, paymentStatus: 'paid', localDate: Between(from, to) },
      relations: { items: true },
    });
  }

  async dashboard(bid: number, role?: string) {
    const b = orFail(await this.businesses.findOneBy({ id: bid }));
    const now = localNow(b.timezone);
    const from14 = addDays(now.date, -13);
    const from30 = addDays(now.date, -29);
    const orders = await this.paid(bid, from30, now.date);

    const sum = (list: Order[]) => list.reduce((s, o) => s + o.total, 0);
    const today = orders.filter((o) => o.localDate === now.date);
    const yesterday = orders.filter((o) => o.localDate === addDays(now.date, -1));
    const sameDayLastWeek = orders.filter((o) => o.localDate === addDays(now.date, -7));

    const revenueByDay = dateRange(from14, now.date).map((date) => {
      const day = orders.filter((o) => o.localDate === date);
      return { date, revenue: sum(day), orders: day.length };
    });

    const top = new Map<string, { name: string; qty: number; revenue: number }>();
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
      ? await this.orders.count({ where: { businessId: bid, status: In(['new', 'preparing', 'ready']) } })
      : 0;

    const weekAgo = new Date(Date.now() - 7 * 864e5);
    const newClients = await this.clients.count({ where: { businessId: bid, createdAt: MoreThanOrEqual(weekAgo) } });
    const totalClients = await this.clients.count({ where: { businessId: bid } });

    const lowStock = await this.items.find({
      where: { businessId: bid, active: true, stock: LessThanOrEqual(3) },
      order: { stock: 'ASC' },
      take: 8,
    });

    // дни рождения в ближайшие 7 дней
    const withBirthday = await this.clients.find({ where: { businessId: bid, birthday: Not(IsNull()) } });
    const upcomingMd = new Set(dateRange(now.date, addDays(now.date, 6)).map((d) => d.slice(5)));
    const birthdays = withBirthday
      .filter((c) => c.birthday && upcomingMd.has(c.birthday.slice(5)))
      .map((c) => ({ id: c.id, name: c.name, phone: c.phone, birthday: c.birthday }))
      .sort((a, z) => (a.birthday.slice(5) < z.birthday.slice(5) ? -1 : 1));

    const gym = b.modules.memberships ? await this.gym(bid, now.date) : null;
    // «Важное сегодня» из журнала действий — только для владельца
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

  async summary(bid: number, from: string, to: string) {
    if (!isValidDate(from) || !isValidDate(to) || from > to) throw new BadRequestException('Некорректный период');
    const [expenseRows, visitRows, orders, refunds, staff, appts, clientsNew] = await Promise.all([
      this.expenses.find({ where: { businessId: bid, date: Between(from, to) } }),
      this.visits.find({ where: { businessId: bid, date: Between(from, to) }, select: { id: true, date: true, minutes: true } }),
      this.paid(bid, from, to),
      this.orders.count({ where: { businessId: bid, paymentStatus: 'refunded', localDate: Between(from, to) } }),
      this.users.find({ where: { businessId: bid } }),
      this.appointments.find({ where: { businessId: bid, date: Between(from, to) } }),
      this.clients
        .createQueryBuilder('c')
        .where('c.businessId = :bid', { bid })
        .andWhere('c.createdAt >= :from AND c.createdAt < :to', {
          from: new Date(from + 'T00:00:00'),
          to: new Date(addDays(to, 1) + 'T00:00:00'),
        })
        .getCount(),
    ]);

    const revenue = orders.reduce((s, o) => s + o.total, 0);
    const byDay = dateRange(from, to).map((date) => {
      const d = orders.filter((o) => o.localDate === date);
      return { date, revenue: d.reduce((s, o) => s + o.total, 0), orders: d.length, visits: visitRows.filter((v) => v.date === date).length };
    });
    const visitsByHour = Array.from({ length: 24 }, (_, h) => visitRows.filter((v) => Math.floor(v.minutes / 60) === h).length);
    const membershipLines = orders.flatMap((o) => o.items.filter((i) => i.kind === 'membership').map((i) => ({ ...i, ratio: o.subtotal ? o.total / o.subtotal : 1 })));

    const byMethod = (['card', 'cash', 'transfer'] as const).map((method) => {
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

    const items = new Map<string, { name: string; kind: string; qty: number; revenue: number }>();
    const staffStats = new Map<number, { orders: number; revenue: number; services: number; servicesRevenue: number }>();
    const st = (id: number) => {
      if (!staffStats.has(id)) staffStats.set(id, { orders: 0, revenue: 0, services: 0, servicesRevenue: 0 });
      return staffStats.get(id);
    };
    for (const o of orders) {
      if (o.staffId) {
        st(o.staffId).orders++;
        st(o.staffId).revenue += o.total;
      }
      // доля скидки распределяется по строкам пропорционально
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
        const byCategory: Record<string, number> = {};
        for (const e of expenseRows) byCategory[e.category] = (byCategory[e.category] ?? 0) + e.amount;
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
}

@Controller('reports')
export class ReportsController {
  constructor(private readonly svc: ReportsService) {}

  @Get('dashboard')
  dashboard(@CurrentUser() u: AuthUser) {
    return this.svc.dashboard(u.bid, u.role);
  }

  @Manager()
  @Get('summary')
  summary(@CurrentUser() u: AuthUser, @Query('from') from: string, @Query('to') to: string) {
    return this.svc.summary(u.bid, from, to);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Business, Order, Appointment, Client, CatalogItem, User, Visit, ClientMembership, Expense, ClassSession])],
  controllers: [ReportsController],
  providers: [ReportsService],
})
export class ReportsModule {}
