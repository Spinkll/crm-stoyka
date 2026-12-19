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
import { Between, DataSource, In, Not, Repository } from 'typeorm';
import { Type } from 'class-transformer';
import { IsArray, IsIn, IsInt, IsOptional, IsString, Matches, Max, Min, ValidateIf, ValidateNested } from 'class-validator';
import { Appointment, AppointmentStatus, Business, CatalogItem, Client, User } from '../entities';
import { AuthUser, CurrentUser } from '../common/auth';
import { isValidDate, localNow, toMinutes, weekdayOf } from '../common/time';
import { normalizePhone, orFail } from '../common/util';
import { LineDto, OrdersModule, OrdersService, PayDto } from '../orders/orders.module';
import { AuditService } from '../audit/audit.module';

const ACTIVE: AppointmentStatus[] = ['pending', 'confirmed', 'completed'];

export class AppointmentDto {
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsInt() clientId?: number | null;
  /** Быстрое создание нового клиента прямо из записи */
  @IsOptional() @IsString() newClientName?: string;
  @IsOptional() @IsString() newClientPhone?: string;
  @IsOptional() @IsInt() staffId?: number;
  @IsOptional() @IsInt() serviceId?: number;
  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) date?: string;
  @IsOptional() @IsInt() @Min(0) @Max(24 * 60) start?: number;
  @IsOptional() @IsInt() @Min(5) @Max(12 * 60) duration?: number;
  @IsOptional() @IsInt() @Min(0) price?: number;
  @IsOptional() @IsIn(['pending', 'confirmed', 'completed', 'cancelled', 'no_show']) status?: AppointmentStatus;
  @IsOptional() @IsString() comment?: string;
}

export class CompleteDto extends PayDto {
  /** Дополнительные товары/услуги в чек */
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => LineDto) extra?: LineDto[];
  @IsOptional() @IsInt() @Min(0) @Max(100) discountPercent?: number;
}

/** Расчёт свободного времени мастеров */
@Injectable()
export class SlotsService {
  constructor(private readonly ds: DataSource) {}

  canDo(staff: User, serviceId: number) {
    return !staff.serviceIds?.length || staff.serviceIds.includes(serviceId);
  }

  async findConflict(bid: number, staffId: number, date: string, start: number, duration: number, excludeId?: number) {
    const list = await this.ds.getRepository(Appointment).find({
      where: { businessId: bid, staffId, date, status: In(ACTIVE), ...(excludeId ? { id: Not(excludeId) } : {}) },
    });
    return list.find((a) => start < a.start + a.duration && a.start < start + duration) ?? null;
  }

  /** Часы работы сотрудника на дату: личный график, выходные даты, иначе — часы заведения. null — не работает. */
  static hoursFor(b: Business, staff: User, date: string): { open: number; close: number } | null {
    if (staff.daysOff?.includes(date)) return null;
    const day = (staff.schedule?.length === 7 ? staff.schedule : b.workHours)[weekdayOf(date)];
    if (!day || day.off) return null;
    return { open: toMinutes(day.open), close: toMinutes(day.close) };
  }

  /** Свободные слоты на дату. Если staffId не указан — по всем мастерам, которые делают услугу. */
  async slots(b: Business, service: CatalogItem, date: string, staffId?: number) {
    if (!isValidDate(date)) throw new BadRequestException('Некорректная дата');
    const now = localNow(b.timezone);
    if (date < now.date) return [];

    const staffRepo = this.ds.getRepository(User);
    const staff = (
      await staffRepo.find({ where: { businessId: b.id, active: true, bookable: true, ...(staffId ? { id: staffId } : {}) } })
    )
      .filter((s) => this.canDo(s, service.id))
      .map((s) => ({ s, hours: SlotsService.hoursFor(b, s, date) }))
      .filter((x) => x.hours);
    if (!staff.length) return [];

    const appts = await this.ds.getRepository(Appointment).find({
      where: { businessId: b.id, date, status: In(ACTIVE), staffId: In(staff.map((x) => x.s.id)) },
    });
    const step = b.slotStep || 15;
    const duration = service.duration || step;
    const minStart = date === now.date ? now.minutes + 15 : 0;
    const open = Math.min(...staff.map((x) => x.hours.open));
    const close = Math.max(...staff.map((x) => x.hours.close));

    const result: { start: number; staffIds: number[] }[] = [];
    for (let t = open; t + duration <= close; t += step) {
      if (t < minStart) continue;
      const free = staff
        .filter((x) => t >= x.hours.open && t + duration <= x.hours.close)
        .filter((x) => !appts.some((a) => a.staffId === x.s.id && t < a.start + a.duration && a.start < t + duration))
        .map((x) => x.s.id);
      if (free.length) result.push({ start: t, staffIds: free });
    }
    return result;
  }
}

@Injectable()
export class AppointmentsService {
  constructor(
    @InjectRepository(Appointment) private readonly repo: Repository<Appointment>,
    private readonly ds: DataSource,
    private readonly slotsSvc: SlotsService,
    private readonly orders: OrdersService,
    private readonly audit: AuditService,
  ) {}

  private apptDetails(a: Appointment) {
    return { client: a.client?.name ?? null, service: a.service?.name ?? null, staff: a.staff?.name ?? null, date: a.date, time: a.start };
  }

  list(bid: number, from: string, to: string, staffId?: number) {
    return this.repo.find({
      where: { businessId: bid, date: Between(from, to), ...(staffId ? { staffId } : {}) },
      relations: { client: true, service: true },
      order: { date: 'ASC', start: 'ASC' },
    });
  }

  async get(bid: number, id: number) {
    return orFail(
      await this.repo.findOne({ where: { id, businessId: bid }, relations: { client: true, service: true, staff: true } }),
      'Запись не найдена',
    );
  }

  async create(auth: AuthUser, dto: AppointmentDto) {
    if (!dto.staffId || !dto.serviceId || !dto.date || dto.start === undefined) {
      throw new BadRequestException('Укажите мастера, услугу, дату и время');
    }
    const a = this.repo.create({ businessId: auth.bid, status: 'confirmed', source: 'admin' });
    await this.apply(auth.bid, a, dto);
    return this.get(auth.bid, (await this.repo.save(a)).id);
  }

  async update(auth: AuthUser, id: number, dto: AppointmentDto) {
    const a = await this.get(auth.bid, id);
    if (a.status === 'completed' && dto.status && dto.status !== 'completed') {
      throw new BadRequestException('Запись уже оплачена. Чтобы отменить — сделайте возврат чека.');
    }
    if (dto.status === 'completed' && a.status !== 'completed') {
      throw new BadRequestException('Чтобы завершить запись, проведите оплату');
    }
    const wasStatus = a.status;
    const details = this.apptDetails(a);
    a.client = undefined;
    a.service = undefined;
    a.staff = undefined;
    await this.apply(auth.bid, a, dto);
    await this.repo.save(a);
    if (dto.status && dto.status !== wasStatus && (dto.status === 'cancelled' || dto.status === 'no_show')) {
      await this.audit.log(auth, dto.status === 'cancelled' ? 'appointment.cancel' : 'appointment.no_show', 'appointment', id, details);
    }
    return this.get(auth.bid, id);
  }

  async remove(auth: AuthUser, id: number) {
    const a = await this.get(auth.bid, id);
    if (a.orderId) throw new BadRequestException('По записи есть чек — её можно только отменить через возврат');
    await this.repo.delete({ id: a.id });
    await this.audit.log(auth, 'appointment.delete', 'appointment', id, this.apptDetails(a));
    return { ok: true };
  }

  /** Завершить запись: создать оплаченный чек с услугой (+ доп. позиции) */
  async complete(auth: AuthUser, id: number, dto: CompleteDto) {
    return this.ds.transaction(async (m) => {
      const a = orFail(await m.findOne(Appointment, { where: { id, businessId: auth.bid } }), 'Запись не найдена');
      if (a.orderId || a.status === 'completed') throw new BadRequestException('Запись уже оплачена');
      if (a.status === 'cancelled') throw new BadRequestException('Запись отменена');
      const items: LineDto[] = [];
      if (a.serviceId) items.push({ itemId: a.serviceId, qty: 1, staffId: a.staffId, price: a.price });
      items.push(...(dto.extra ?? []));
      if (!items.length) throw new BadRequestException('Нечего оплачивать');

      const order = await this.orders.create(
        auth,
        {
          items,
          clientId: a.clientId,
          staffId: a.staffId,
          appointmentId: a.id,
          type: 'sale',
          discountPercent: dto.discountPercent,
          pay: { method: dto.method, bonusUsed: dto.bonusUsed },
        },
        m,
      );
      a.status = 'completed';
      a.orderId = order.id;
      await m.save(a);
      return { appointment: a, order: await this.orders.get(auth.bid, order.id, m) };
    });
  }

  private async apply(bid: number, a: Appointment, dto: AppointmentDto) {
    const m = this.ds.manager;
    if (dto.newClientName?.trim()) {
      const phone = normalizePhone(dto.newClientPhone);
      let client = phone ? await m.findOneBy(Client, { businessId: bid, phone }) : null;
      if (!client) {
        client = await m.save(m.create(Client, { businessId: bid, name: dto.newClientName.trim(), phone, tags: [], source: 'phone' }));
      }
      a.clientId = client.id;
    } else if (dto.clientId !== undefined) {
      if (dto.clientId) orFail(await m.findOneBy(Client, { id: dto.clientId, businessId: bid }), 'Клиент не найден');
      a.clientId = dto.clientId;
    }

    if (dto.serviceId !== undefined && dto.serviceId !== a.serviceId) {
      const svc = orFail(await m.findOneBy(CatalogItem, { id: dto.serviceId, businessId: bid }), 'Услуга не найдена');
      a.serviceId = svc.id;
      if (dto.duration === undefined) a.duration = svc.duration || 30;
      if (dto.price === undefined) a.price = svc.price;
    }
    if (dto.staffId !== undefined) {
      orFail(await m.findOneBy(User, { id: dto.staffId, businessId: bid }), 'Сотрудник не найден');
      a.staffId = dto.staffId;
    }
    for (const k of ['date', 'start', 'duration', 'price', 'status', 'comment'] as const) {
      if (dto[k] !== undefined) (a as any)[k] = dto[k];
    }

    if (a.status !== 'cancelled' && a.status !== 'no_show') {
      const conflict = await this.slotsSvc.findConflict(bid, a.staffId, a.date, a.start, a.duration, a.id);
      if (conflict) {
        const t = `${String(Math.floor(conflict.start / 60)).padStart(2, '0')}:${String(conflict.start % 60).padStart(2, '0')}`;
        throw new BadRequestException({ message: 'У мастера уже есть запись на {time} — выберите другое время', params: { time: t } });
      }
    }
  }
}

@Controller('appointments')
export class AppointmentsController {
  constructor(
    private readonly svc: AppointmentsService,
    private readonly slotsSvc: SlotsService,
    private readonly ds: DataSource,
  ) {}

  @Get()
  list(@CurrentUser() u: AuthUser, @Query('from') from: string, @Query('to') to: string, @Query('staffId') staffId?: string) {
    if (!isValidDate(from) || !isValidDate(to)) throw new BadRequestException('Укажите период: from и to в формате YYYY-MM-DD');
    return this.svc.list(u.bid, from, to, staffId ? Number(staffId) : undefined);
  }

  @Get('slots')
  async slots(
    @CurrentUser() u: AuthUser,
    @Query('serviceId') serviceId: string,
    @Query('date') date: string,
    @Query('staffId') staffId?: string,
  ) {
    const b = orFail(await this.ds.getRepository(Business).findOneBy({ id: u.bid }));
    const svc = orFail(await this.ds.getRepository(CatalogItem).findOneBy({ id: Number(serviceId), businessId: u.bid }), 'Услуга не найдена');
    return this.slotsSvc.slots(b, svc, date, staffId ? Number(staffId) : undefined);
  }

  @Get(':id')
  get(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.svc.get(u.bid, id);
  }

  @Post()
  create(@CurrentUser() u: AuthUser, @Body() dto: AppointmentDto) {
    return this.svc.create(u, dto);
  }

  @Patch(':id')
  update(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: AppointmentDto) {
    return this.svc.update(u, id, dto);
  }

  @Post(':id/complete')
  complete(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: CompleteDto) {
    return this.svc.complete(u, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.svc.remove(u, id);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Appointment]), OrdersModule],
  controllers: [AppointmentsController],
  providers: [AppointmentsService, SlotsService],
  exports: [SlotsService],
})
export class AppointmentsModule {}
