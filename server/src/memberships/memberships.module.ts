import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Injectable,
  Module,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Brackets, DataSource, In, Repository } from 'typeorm';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Matches, Max, Min, ValidateIf } from 'class-validator';
import { Business, CatalogItem, Client, ClientMembership, PaymentMethod, Visit } from '../entities';
import { AuthUser, CurrentUser, Manager } from '../common/auth';
import { addDays, localNow } from '../common/time';
import { orFail } from '../common/util';
import { OrdersModule, OrdersService } from '../orders/orders.module';
import { AuditService } from '../audit/audit.module';

export type MembershipState = 'active' | 'frozen' | 'scheduled' | 'expired' | 'used' | 'cancelled';

export class SellDto {
  @IsInt() clientId: number;
  @IsInt() itemId: number;
  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) startDate?: string;
  @IsIn(['cash', 'card', 'transfer']) method: PaymentMethod;
  @IsOptional() @IsInt() @Min(0) bonusUsed?: number;
  @IsOptional() @IsInt() @Min(0) @Max(100) discountPercent?: number;
}

export class FreezeDto {
  @IsInt() @Min(1) @Max(365) days: number;
}

export class UpdateMembershipDto {
  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) endDate?: string;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsInt() @Min(0) visitsTotal?: number | null;
  @IsOptional() @IsInt() @Min(0) freezeDaysLeft?: number;
  @IsOptional() @IsString() note?: string;
}

export class CheckInDto {
  @IsInt() clientId: number;
  /** Отметить, даже если нет абонемента или клиент уже был сегодня (например, оплатил разовое посещение) */
  @IsOptional() @IsBoolean() force?: boolean;
}

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

/** Состояние абонемента на дату */
export function membershipState(m: ClientMembership, today: string): MembershipState {
  if (m.cancelled) return 'cancelled';
  if (m.startDate > today) return 'scheduled';
  if (m.endDate < today) return 'expired';
  if (m.visitsTotal !== null && m.visitsUsed >= m.visitsTotal) return 'used';
  if (m.frozenFrom && m.frozenUntil && m.frozenFrom <= today && today <= m.frozenUntil) return 'frozen';
  return 'active';
}

export function describe(m: ClientMembership, today: string) {
  const state = membershipState(m, today);
  const daysLeft = Math.max(0, daysBetween(today, m.endDate) + 1);
  const visitsLeft = m.visitsTotal === null ? null : Math.max(0, m.visitsTotal - m.visitsUsed);
  const expiring = state === 'active' && (daysLeft <= 7 || (visitsLeft !== null && visitsLeft <= 2));
  return { ...m, state, daysLeft, visitsLeft, expiring };
}

@Injectable()
export class MembershipsService {
  constructor(
    private readonly ds: DataSource,
    private readonly orders: OrdersService,
    @InjectRepository(ClientMembership) private readonly repo: Repository<ClientMembership>,
    @InjectRepository(Visit) private readonly visits: Repository<Visit>,
    private readonly audit: AuditService,
  ) {}

  private mDetails(m: ClientMembership) {
    return { client: m.client?.name ?? null, name: m.name, endDate: m.endDate, visitsTotal: m.visitsTotal, visitsUsed: m.visitsUsed };
  }

  async today(bid: number) {
    const b = orFail(await this.ds.getRepository(Business).findOneBy({ id: bid }));
    return localNow(b.timezone);
  }

  async list(bid: number, q: { state?: string; clientId?: string; q?: string }) {
    const { date } = await this.today(bid);
    const qb = this.repo.createQueryBuilder('m').leftJoinAndSelect('m.client', 'c').where('m.businessId = :bid', { bid });
    if (q.clientId) qb.andWhere('m.clientId = :cid', { cid: Number(q.clientId) });
    if (q.q?.trim()) qb.andWhere('c.search LIKE :term', { term: `%${q.q.trim().toLowerCase()}%` });
    // грубый фильтр в SQL, точный — по вычисленному состоянию
    if (q.state === 'active' || q.state === 'expiring') qb.andWhere('m.cancelled = :f AND m.endDate >= :d', { f: false, d: date });
    if (q.state === 'expired') qb.andWhere('m.cancelled = :f', { f: false }).andWhere(
      new Brackets((w) => w.where('m.endDate < :d', { d: date }).orWhere('m.visitsTotal IS NOT NULL AND m.visitsUsed >= m.visitsTotal')),
    );
    const rows = (await qb.orderBy('m.endDate', 'ASC').addOrderBy('m.id', 'DESC').take(500).getMany()).map((m) => describe(m, date));
    if (q.state === 'active') return rows.filter((r) => ['active', 'frozen', 'scheduled'].includes(r.state));
    if (q.state === 'expiring') return rows.filter((r) => r.expiring);
    if (q.state === 'expired') return rows.filter((r) => r.state === 'expired' || r.state === 'used').reverse();
    return rows;
  }

  /** Продать абонемент клиенту: чек + абонемент в одной транзакции */
  async sell(auth: AuthUser, dto: SellDto) {
    const item = orFail(
      await this.ds.getRepository(CatalogItem).findOneBy({ id: dto.itemId, businessId: auth.bid, kind: 'membership' }),
      'Позиция не найдена',
    );
    const order = await this.orders.create(auth, {
      items: [{ itemId: item.id, qty: 1 }],
      clientId: dto.clientId,
      type: 'sale',
      discountPercent: dto.discountPercent,
      membershipStart: dto.startDate,
      pay: { method: dto.method, bonusUsed: dto.bonusUsed },
    });
    return order;
  }

  private async get(bid: number, id: number) {
    return orFail(await this.repo.findOne({ where: { id, businessId: bid }, relations: { client: true } }), 'Абонемент не найден');
  }

  /** Заморозка с сегодняшнего дня: срок продлевается на число дней заморозки */
  async freeze(auth: AuthUser, id: number, days: number) {
    const bid = auth.bid;
    const m = await this.get(bid, id);
    const { date } = await this.today(bid);
    if (membershipState(m, date) !== 'active') throw new BadRequestException('Заморозить можно только действующий абонемент');
    if (days > m.freezeDaysLeft) {
      throw new BadRequestException({ message: 'Можно заморозить не больше чем на {n} дн.', params: { n: m.freezeDaysLeft } });
    }
    m.frozenFrom = date;
    m.frozenUntil = addDays(date, days - 1);
    m.endDate = addDays(m.endDate, days);
    m.freezeDaysLeft -= days;
    const details = { ...this.mDetails(m), days, until: m.frozenUntil };
    m.client = undefined;
    await this.repo.save(m);
    await this.audit.log(auth, 'membership.freeze', 'membership', id, details);
    return describe(await this.get(bid, id), date);
  }

  /** Досрочная разморозка: неиспользованные дни возвращаются */
  async unfreeze(auth: AuthUser, id: number) {
    const bid = auth.bid;
    const m = await this.get(bid, id);
    const { date } = await this.today(bid);
    if (membershipState(m, date) !== 'frozen') throw new BadRequestException('Абонемент не заморожен');
    const unused = daysBetween(date, m.frozenUntil) + 1;
    m.endDate = addDays(m.endDate, -unused);
    m.freezeDaysLeft += unused;
    if (m.frozenFrom === date) {
      m.frozenFrom = null;
      m.frozenUntil = null;
    } else {
      m.frozenUntil = addDays(date, -1);
    }
    const details = { ...this.mDetails(m), returnedDays: unused };
    m.client = undefined;
    await this.repo.save(m);
    await this.audit.log(auth, 'membership.unfreeze', 'membership', id, details);
    return describe(await this.get(bid, id), date);
  }

  async update(auth: AuthUser, id: number, dto: UpdateMembershipDto) {
    const bid = auth.bid;
    const m = await this.get(bid, id);
    const before = this.mDetails(m);
    Object.assign(m, dto);
    const after = this.mDetails(m);
    m.client = undefined;
    await this.repo.save(m);
    if (before.endDate !== after.endDate || before.visitsTotal !== after.visitsTotal) {
      await this.audit.log(auth, 'membership.update', 'membership', id, {
        client: before.client,
        name: before.name,
        fromEnd: before.endDate,
        toEnd: after.endDate,
        fromVisits: before.visitsTotal,
        toVisits: after.visitsTotal,
      });
    }
    return describe(await this.get(bid, id), (await this.today(bid)).date);
  }

  async cancel(auth: AuthUser, id: number) {
    const bid = auth.bid;
    const m = await this.get(bid, id);
    const details = { ...this.mDetails(m), price: m.price };
    m.cancelled = true;
    m.client = undefined;
    await this.repo.save(m);
    await this.audit.log(auth, 'membership.cancel', 'membership', id, details);
    return describe(await this.get(bid, id), (await this.today(bid)).date);
  }

  // ---------- Посещения ----------

  /** Поиск на ресепшене по имени или телефону: клиенты с текущими абонементами и отметкой «сегодня был» */
  async desk(bid: number, q: string) {
    const { date } = await this.today(bid);
    const term = q.trim().toLowerCase();
    if (!term) return { clients: [] };
    const digits = q.replace(/\D/g, '');
    const clients = await this.ds
      .getRepository(Client)
      .createQueryBuilder('c')
      .where('c.businessId = :bid', { bid })
      .andWhere(
        new Brackets((w) => {
          w.where('c.search LIKE :t', { t: `%${term}%` });
          if (digits.length >= 3) w.orWhere('c.phone LIKE :d', { d: `%${digits}%` });
        }),
      )
      .orderBy('c.lastVisit', 'DESC', 'NULLS LAST')
      .take(8)
      .getMany();
    return { clients: await this.withStatus(bid, clients, date) };
  }

  private async withStatus(bid: number, clients: Client[], date: string) {
    if (!clients.length) return [];
    const ids = clients.map((c) => c.id);
    const [ms, todays] = await Promise.all([
      this.repo.find({ where: { businessId: bid, clientId: In(ids), cancelled: false }, order: { endDate: 'DESC' } }),
      this.visits.find({ where: { businessId: bid, clientId: In(ids), date } }),
    ]);
    return clients.map((c) => {
      const mine = ms.filter((m) => m.clientId === c.id).map((m) => describe(m, date));
      // текущие + последний закончившийся, чтобы было видно «закончился 3 дня назад»
      const current = mine.filter((m) => ['active', 'frozen', 'scheduled'].includes(m.state));
      const lastEnded = mine.find((m) => m.state === 'expired' || m.state === 'used');
      const visit = todays.find((v) => v.clientId === c.id);
      return { client: c, memberships: lastEnded && !current.some((m) => m.state === 'active') ? [...current, lastEnded] : current, visitedToday: visit ? visit.minutes : null };
    });
  }

  async checkIn(auth: AuthUser, dto: CheckInDto) {
    return this.ds.transaction(async (tm) => {
      const b = orFail(await tm.findOneBy(Business, { id: auth.bid }));
      const now = localNow(b.timezone);
      const client = orFail(await tm.findOneBy(Client, { id: dto.clientId, businessId: auth.bid }), 'Клиент не найден');
      const already = await tm.findOneBy(Visit, { businessId: auth.bid, clientId: client.id, date: now.date });
      if (already && !dto.force) {
        const t = `${String(Math.floor(already.minutes / 60)).padStart(2, '0')}:${String(already.minutes % 60).padStart(2, '0')}`;
        throw new BadRequestException({ message: 'Клиент уже отмечен сегодня в {time}', params: { time: t }, code: 'already' });
      }
      const all = (await tm.find(ClientMembership, { where: { businessId: auth.bid, clientId: client.id, cancelled: false } })).map(
        (m) => describe(m, now.date),
      );
      const usable = all.filter((m) => m.state === 'active').sort((a, z) => (a.endDate < z.endDate ? -1 : 1))[0];
      // пропуск в обход правил — в журнал
      if (dto.force && (already || !usable)) {
        await this.audit.log(auth, 'visit.force', 'client', client.id, { client: client.name, reason: already ? 'already' : 'none' }, { m: tm });
      }
      if (!usable && !dto.force) {
        const frozen = all.find((m) => m.state === 'frozen');
        const ended = all.filter((m) => m.state === 'expired' || m.state === 'used').sort((a, z) => (a.endDate < z.endDate ? 1 : -1))[0];
        const scheduled = all.find((m) => m.state === 'scheduled');
        if (frozen) throw new BadRequestException({ message: 'Абонемент заморожен до {date}', params: { date: frozen.frozenUntil }, code: 'frozen' });
        if (scheduled) throw new BadRequestException({ message: 'Абонемент начнёт действовать {date}', params: { date: scheduled.startDate }, code: 'scheduled' });
        if (ended?.state === 'used') throw new BadRequestException({ message: 'Посещения по абонементу закончились', code: 'used' });
        if (ended) throw new BadRequestException({ message: 'Абонемент закончился {date}', params: { date: ended.endDate }, code: 'expired' });
        throw new BadRequestException({ message: 'У клиента нет абонемента', code: 'none' });
      }
      if (usable) {
        await tm.increment(ClientMembership, { id: usable.id }, 'visitsUsed', 1);
      }
      const visit = await tm.save(
        tm.create(Visit, {
          businessId: auth.bid,
          clientId: client.id,
          membershipId: usable?.id ?? null,
          date: now.date,
          minutes: now.minutes,
          staffId: auth.sub,
        }),
      );
      await tm.update(Client, { id: client.id }, { lastVisit: now.date });
      const membership = usable ? describe(await tm.findOneBy(ClientMembership, { id: usable.id }), now.date) : null;
      return { visit, client, membership };
    });
  }

  async undoVisit(auth: AuthUser, id: number) {
    return this.ds.transaction(async (tm) => {
      const v = orFail(await tm.findOne(Visit, { where: { id, businessId: auth.bid }, relations: { client: true } }), 'Не найдено');
      if (v.membershipId) await tm.decrement(ClientMembership, { id: v.membershipId }, 'visitsUsed', 1);
      await tm.delete(Visit, { id: v.id });
      await this.audit.log(auth, 'visit.undo', 'client', v.clientId, { client: v.client?.name ?? null, date: v.date, time: v.minutes }, { m: tm });
      return { ok: true };
    });
  }

  async visitsOn(bid: number, date?: string) {
    const d = date || (await this.today(bid)).date;
    return this.visits.find({
      where: { businessId: bid, date: d },
      relations: { client: true, membership: true },
      order: { minutes: 'DESC', id: 'DESC' },
    });
  }

  async clientVisits(bid: number, clientId: number) {
    return this.visits.find({
      where: { businessId: bid, clientId },
      relations: { membership: true },
      order: { date: 'DESC', minutes: 'DESC' },
      take: 60,
    });
  }
}

@Controller('memberships')
export class MembershipsController {
  constructor(private readonly svc: MembershipsService) {}

  @Get()
  list(@CurrentUser() u: AuthUser, @Query() q: { state?: string; clientId?: string; q?: string }) {
    return this.svc.list(u.bid, q);
  }

  @Post('sell')
  sell(@CurrentUser() u: AuthUser, @Body() dto: SellDto) {
    return this.svc.sell(u, dto);
  }

  @Post(':id/freeze')
  freeze(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: FreezeDto) {
    return this.svc.freeze(u, id, dto.days);
  }

  @Post(':id/unfreeze')
  unfreeze(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.svc.unfreeze(u, id);
  }

  @Manager()
  @Patch(':id')
  update(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateMembershipDto) {
    return this.svc.update(u, id, dto);
  }

  @Manager()
  @Post(':id/cancel')
  cancel(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.svc.cancel(u, id);
  }
}

@Controller('visits')
export class VisitsController {
  constructor(private readonly svc: MembershipsService) {}

  @Get()
  list(@CurrentUser() u: AuthUser, @Query('date') date?: string) {
    return this.svc.visitsOn(u.bid, date);
  }

  @Get('desk')
  desk(@CurrentUser() u: AuthUser, @Query('q') q = '') {
    return this.svc.desk(u.bid, q);
  }

  @Get('client/:id')
  client(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.svc.clientVisits(u.bid, id);
  }

  @Post()
  checkIn(@CurrentUser() u: AuthUser, @Body() dto: CheckInDto) {
    return this.svc.checkIn(u, dto);
  }

  @Delete(':id')
  undo(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.svc.undoVisit(u, id);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([ClientMembership, Visit]), OrdersModule],
  controllers: [MembershipsController, VisitsController],
  providers: [MembershipsService],
  exports: [MembershipsService],
})
export class MembershipsModule {}
