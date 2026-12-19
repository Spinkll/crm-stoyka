import {
  BadRequestException,
  Body,
  Controller,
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
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsIn, IsInt, IsOptional, IsString, Matches, Max, Min, ValidateIf, ValidateNested } from 'class-validator';
import {
  Business,
  CatalogItem,
  Client,
  ClientMembership,
  Order,
  OrderItem,
  OrderStatus,
  OrderType,
  PaymentMethod,
} from '../entities';
import { AuthUser, CurrentUser, Manager } from '../common/auth';
import { addDays, localNow, localStamp } from '../common/time';
import { orFail } from '../common/util';
import { AuditService } from '../audit/audit.module';

export class LineDto {
  @IsInt() itemId: number;
  @IsInt() @Min(1) @Max(999) qty: number;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsInt() staffId?: number | null;
  /** Цена из записи (только внутреннее использование — из HTTP-запроса поле отбрасывается валидатором) */
  price?: number;
}

export class PayDto {
  @IsIn(['cash', 'card', 'transfer']) method: PaymentMethod;
  /** Сколько бонусов списать, в копейках */
  @IsOptional() @IsInt() @Min(0) bonusUsed?: number;
}

export class CreateOrderDto {
  @IsArray() @ArrayMinSize(1, { message: 'Добавьте хотя бы одну позицию' }) @ValidateNested({ each: true }) @Type(() => LineDto)
  items: LineDto[];
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsInt() clientId?: number | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsInt() staffId?: number | null;
  @IsOptional() @IsIn(['sale', 'dine_in', 'takeaway']) type?: OrderType;
  @IsOptional() @IsString() table?: string;
  @IsOptional() @IsString() comment?: string;
  /** Скидка в процентах. Если не указана — берётся персональная скидка клиента. */
  @IsOptional() @IsInt() @Min(0) @Max(100) discountPercent?: number;
  /** Оплатить сразу */
  @IsOptional() @ValidateNested() @Type(() => PayDto) pay?: PayDto;
  @IsOptional() @IsInt() appointmentId?: number;
  /** Дата начала абонементов из этого чека (по умолчанию — сегодня) */
  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) membershipStart?: string;
}

export class UpdateItemsDto {
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => LineDto) items: LineDto[];
  @IsOptional() @IsInt() @Min(0) @Max(100) discountPercent?: number;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsInt() clientId?: number | null;
  @IsOptional() @IsString() table?: string;
  @IsOptional() @IsString() comment?: string;
}

export class StatusDto {
  @IsIn(['new', 'preparing', 'ready', 'completed', 'cancelled']) status: OrderStatus;
}

const RELATIONS = { items: true, client: true, staff: true };

@Injectable()
export class OrdersService {
  constructor(
    private readonly ds: DataSource,
    @InjectRepository(Order) private readonly orders: Repository<Order>,
    private readonly audit: AuditService,
  ) {}

  get(bid: number, id: number, m: EntityManager = this.ds.manager) {
    return m.findOne(Order, { where: { id, businessId: bid }, relations: RELATIONS }).then((o) => orFail(o, 'Заказ не найден'));
  }

  list(bid: number, q: { status?: string; active?: string; from?: string; to?: string; limit?: string }) {
    const qb = this.orders
      .createQueryBuilder('o')
      .leftJoinAndSelect('o.items', 'i')
      .leftJoinAndSelect('o.client', 'c')
      .leftJoinAndSelect('o.staff', 's')
      .where('o.businessId = :bid', { bid });
    if (q.active === '1') qb.andWhere('o.status IN (:...st)', { st: ['new', 'preparing', 'ready'] });
    if (q.status) qb.andWhere('o.status = :status', { status: q.status });
    if (q.from) qb.andWhere('o.localDate >= :from', { from: q.from });
    if (q.to) qb.andWhere('o.localDate <= :to', { to: q.to });
    return qb
      .orderBy('o.id', 'DESC')
      .take(Math.min(Number(q.limit) || 100, 500))
      .getMany();
  }

  /** Строки заказа по каталогу: цены берутся на сервере, не с клиента */
  private async buildLines(m: EntityManager, bid: number, lines: LineDto[]) {
    const ids = [...new Set(lines.map((l) => l.itemId))];
    const catalog = await m.find(CatalogItem, { where: { businessId: bid, id: In(ids) } });
    return lines.map((l) => {
      const it = catalog.find((c) => c.id === l.itemId);
      if (!it) throw new BadRequestException('Позиция каталога не найдена');
      return m.create(OrderItem, {
        itemId: it.id,
        name: it.name,
        kind: it.kind,
        price: l.price ?? it.price,
        cost: it.cost,
        qty: l.qty,
        staffId: l.staffId ?? null,
      });
    });
  }

  private async discountPercent(m: EntityManager, bid: number, clientId: number | null, explicit?: number) {
    if (explicit !== undefined) return explicit;
    if (!clientId) return 0;
    const c = await m.findOneBy(Client, { id: clientId, businessId: bid });
    return c?.discountPercent ?? 0;
  }

  private recalc(o: Order, pct: number) {
    o.subtotal = o.items.reduce((s, i) => s + i.price * i.qty, 0);
    o.discount = Math.round((o.subtotal * pct) / 100);
    o.total = o.subtotal - o.discount - (o.bonusUsed || 0);
  }

  async create(auth: AuthUser, dto: CreateOrderDto, outer?: EntityManager) {
    const run = async (m: EntityManager) => {
      const b = orFail(await m.findOneBy(Business, { id: auth.bid }));
      if (dto.clientId) orFail(await m.findOneBy(Client, { id: dto.clientId, businessId: auth.bid }), 'Клиент не найден');
      const lines = await this.buildLines(m, b.id, dto.items);
      if (!dto.clientId && lines.some((l) => l.kind === 'membership')) {
        throw new BadRequestException('Абонемент продаётся только клиенту — выберите клиента');
      }
      await m.increment(Business, { id: b.id }, 'orderSeq', 1);
      const { orderSeq } = await m.findOneBy(Business, { id: b.id });

      const order = m.create(Order, {
        businessId: b.id,
        number: orderSeq,
        clientId: dto.clientId ?? null,
        staffId: dto.staffId ?? auth.sub,
        appointmentId: dto.appointmentId ?? null,
        type: dto.type ?? 'sale',
        table: dto.table || null,
        comment: dto.comment || null,
        status: 'new',
        paymentStatus: 'unpaid',
        localDate: localNow(b.timezone).date,
        items: lines,
      });
      this.recalc(order, await this.discountPercent(m, b.id, order.clientId, dto.discountPercent));
      const saved = await m.save(order);
      if (dto.pay) await this.payIn(m, b, saved, dto.pay, dto.membershipStart);
      // ручная скидка (не персональная скидка клиента) — в журнал
      if (saved.discount > 0 && dto.discountPercent !== undefined) {
        const client = saved.clientId ? await m.findOneBy(Client, { id: saved.clientId }) : null;
        if (dto.discountPercent !== (client?.discountPercent ?? 0)) {
          await this.audit.log(
            auth,
            'order.discount',
            'order',
            saved.id,
            { number: saved.number, pct: dto.discountPercent, sum: saved.discount, client: client?.name ?? null },
            { m },
          );
        }
      }
      return this.get(b.id, saved.id, m);
    };
    return outer ? run(outer) : this.ds.transaction(run);
  }

  async updateItems(bid: number, id: number, dto: UpdateItemsDto) {
    return this.ds.transaction(async (m) => {
      const o = await this.get(bid, id, m);
      if (o.paymentStatus !== 'unpaid') throw new BadRequestException('Оплаченный заказ нельзя изменить');
      if (dto.clientId !== undefined) o.clientId = dto.clientId;
      if (dto.table !== undefined) o.table = dto.table || null;
      if (dto.comment !== undefined) o.comment = dto.comment || null;
      await m.delete(OrderItem, { orderId: o.id });
      o.items = await this.buildLines(m, bid, dto.items);
      o.client = undefined;
      this.recalc(o, await this.discountPercent(m, bid, o.clientId, dto.discountPercent));
      await m.save(o);
      return this.get(bid, id, m);
    });
  }

  async pay(bid: number, id: number, dto: PayDto) {
    return this.ds.transaction(async (m) => {
      const b = orFail(await m.findOneBy(Business, { id: bid }));
      const o = await this.get(bid, id, m);
      await this.payIn(m, b, o, dto);
      return this.get(bid, id, m);
    });
  }

  /** Оплата: бонусы, статистика клиента, списание остатков */
  private async payIn(m: EntityManager, b: Business, o: Order, dto: PayDto, membershipStart?: string) {
    if (o.paymentStatus !== 'unpaid') throw new BadRequestException('Заказ уже оплачен');
    if (o.status === 'cancelled') throw new BadRequestException('Заказ отменён');

    const client = o.clientId ? await m.findOneBy(Client, { id: o.clientId, businessId: b.id }) : null;
    const afterDiscount = o.subtotal - o.discount;

    let bonusUsed = 0;
    if (client && b.modules.loyalty && dto.bonusUsed) {
      const cap = Math.floor((afterDiscount * b.bonusMaxPayPercent) / 100);
      bonusUsed = Math.min(dto.bonusUsed, client.bonusBalance, cap);
    }
    o.bonusUsed = bonusUsed;
    o.total = afterDiscount - bonusUsed;
    o.bonusEarned = client && b.modules.loyalty ? Math.floor((o.total * b.bonusPercent) / 100) : 0;
    o.paymentStatus = 'paid';
    o.paymentMethod = dto.method;
    const now = localNow(b.timezone);
    o.localDate = now.date;
    o.paidAt = localStamp(b.timezone);
    // Без кухни заказ закрывается сразу; с кухней — уходит на доску, если ещё не выдан
    if (!b.modules.kitchen || o.type === 'sale' || o.appointmentId) {
      o.status = 'completed';
    }

    if (client) {
      client.visits += 1;
      client.totalSpent += o.total;
      client.bonusBalance += o.bonusEarned - bonusUsed;
      client.lastVisit = o.localDate;
      await m.save(client);
    }
    await this.moveStock(m, o, -1);
    const items = o.items;
    delete o.items;
    o.client = undefined;
    o.staff = undefined;
    await m.save(o);
    o.items = items;
    await this.issueMemberships(m, o, membershipStart || o.localDate);
  }

  /** Абонементы из оплаченного чека: по одному на каждую единицу позиции */
  private async issueMemberships(m: EntityManager, o: Order, start: string) {
    for (const line of o.items.filter((l) => l.kind === 'membership')) {
      if (!o.clientId) throw new BadRequestException('Абонемент продаётся только клиенту — выберите клиента');
      const plan = line.itemId ? await m.findOneBy(CatalogItem, { id: line.itemId }) : null;
      const days = Math.max(1, plan?.validDays ?? 30);
      for (let i = 0; i < line.qty; i++) {
        await m.save(
          m.create(ClientMembership, {
            businessId: o.businessId,
            clientId: o.clientId,
            itemId: line.itemId,
            name: line.name,
            price: line.price,
            startDate: start,
            endDate: addDays(start, days - 1),
            visitsTotal: plan?.visits ?? null,
            freezeDaysLeft: plan?.freezeDays ?? 0,
            orderId: o.id,
          }),
        );
      }
    }
  }

  /** Возврат оплаченного заказа: откат статистики, бонусов и остатков */
  async refund(bid: number, id: number) {
    return this.ds.transaction(async (m) => {
      const o = await this.get(bid, id, m);
      if (o.paymentStatus !== 'paid') throw new BadRequestException('Возврат возможен только для оплаченного заказа');
      if (o.clientId) {
        const c = await m.findOneBy(Client, { id: o.clientId, businessId: bid });
        if (c) {
          c.visits = Math.max(0, c.visits - 1);
          c.totalSpent = Math.max(0, c.totalSpent - o.total);
          c.bonusBalance = Math.max(0, c.bonusBalance - o.bonusEarned + o.bonusUsed);
          await m.save(c);
        }
      }
      await this.moveStock(m, o, +1);
      await m.update(ClientMembership, { orderId: o.id }, { cancelled: true });
      await m.update(Order, { id: o.id }, { paymentStatus: 'refunded', status: 'cancelled' });
      return this.get(bid, id, m);
    });
  }

  async setStatus(bid: number, id: number, status: OrderStatus) {
    const o = await this.get(bid, id);
    if (status === 'cancelled' && o.paymentStatus === 'paid') {
      throw new BadRequestException('Оплаченный заказ отменяется через возврат');
    }
    await this.orders.update({ id: o.id }, { status });
    return this.get(bid, id);
  }

  private async moveStock(m: EntityManager, o: Order, sign: 1 | -1) {
    for (const line of o.items) {
      if (line.kind !== 'product' || !line.itemId) continue;
      await m
        .createQueryBuilder()
        .update(CatalogItem)
        .set({ stock: () => `stock + ${sign * line.qty}` })
        .where('id = :id AND stock IS NOT NULL', { id: line.itemId })
        .execute();
    }
  }
}

@Controller('orders')
export class OrdersController {
  constructor(
    private readonly svc: OrdersService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  list(
    @CurrentUser() u: AuthUser,
    @Query() q: { status?: string; active?: string; from?: string; to?: string; limit?: string },
  ) {
    return this.svc.list(u.bid, q);
  }

  @Get(':id')
  get(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.svc.get(u.bid, id);
  }

  @Post()
  create(@CurrentUser() u: AuthUser, @Body() dto: CreateOrderDto) {
    return this.svc.create(u, dto);
  }

  @Patch(':id/items')
  updateItems(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateItemsDto) {
    return this.svc.updateItems(u.bid, id, dto);
  }

  @Patch(':id/status')
  async status(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: StatusDto) {
    const o = await this.svc.setStatus(u.bid, id, dto.status);
    if (dto.status === 'cancelled') await this.audit.log(u, 'order.cancel', 'order', o.id, { number: o.number, sum: o.total });
    return o;
  }

  @Post(':id/pay')
  pay(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: PayDto) {
    return this.svc.pay(u.bid, id, dto);
  }

  @Manager()
  @Post(':id/refund')
  async refund(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    const o = await this.svc.refund(u.bid, id);
    await this.audit.log(u, 'order.refund', 'order', o.id, { number: o.number, sum: o.total, client: o.client?.name ?? null, method: o.paymentMethod });
    return o;
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Order, OrderItem, CatalogItem, Client, Business, ClientMembership])],
  controllers: [OrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
