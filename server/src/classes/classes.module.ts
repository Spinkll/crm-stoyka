import { BadRequestException, Body, Controller, Delete, Get, Injectable, Module, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Between, DataSource, Repository } from 'typeorm';
import { IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength, ValidateIf } from 'class-validator';
import { randomUUID } from 'crypto';
import { BookingStatus, ClassBooking, ClassSession, Client, User, Visit } from '../entities';
import { AuthUser, CurrentUser, Manager } from '../common/auth';
import { addDays, isValidDate } from '../common/time';
import { orFail } from '../common/util';
import { AuditService } from '../audit/audit.module';
import { MembershipsModule, MembershipsService } from '../memberships/memberships.module';

export class ClassDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(80) name?: string;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsInt() trainerId?: number | null;
  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) date?: string;
  @IsOptional() @IsInt() @Min(0) @Max(24 * 60) start?: number;
  @IsOptional() @IsInt() @Min(10) @Max(300) duration?: number;
  @IsOptional() @IsInt() @Min(1) @Max(200) capacity?: number;
  @IsOptional() @IsString() note?: string;
  /** Повторять каждую неделю: сколько недель всего (1 — без повтора) */
  @IsOptional() @IsInt() @Min(1) @Max(26) repeatWeeks?: number;
  /** Применить изменения ко всем будущим занятиям серии */
  @IsOptional() applyToSeries?: boolean;
}

export class BookDto {
  @IsInt() clientId: number;
}

export class BookingStatusDto {
  @IsIn(['booked', 'attended', 'no_show']) status: BookingStatus;
  /** Отметить присутствие, даже если у клиента нет действующего абонемента */
  @IsOptional() force?: boolean;
}

@Injectable()
export class ClassesService {
  constructor(
    private readonly ds: DataSource,
    private readonly memberships: MembershipsService,
    @InjectRepository(ClassSession) private readonly sessions: Repository<ClassSession>,
    @InjectRepository(ClassBooking) private readonly bookings: Repository<ClassBooking>,
    private readonly audit: AuditService,
  ) {}

  list(bid: number, from: string, to: string) {
    if (!isValidDate(from) || !isValidDate(to)) throw new BadRequestException('Некорректный период');
    return this.sessions.find({
      where: { businessId: bid, date: Between(from, to) },
      relations: { trainer: true, bookings: { client: true } },
      order: { date: 'ASC', start: 'ASC' },
    });
  }

  async get(bid: number, id: number) {
    return orFail(
      await this.sessions.findOne({ where: { id, businessId: bid }, relations: { trainer: true, bookings: { client: true } } }),
      'Занятие не найдено',
    );
  }

  async create(bid: number, dto: ClassDto) {
    if (!dto.name?.trim() || !dto.date || dto.start === undefined) throw new BadRequestException('Укажите название, дату и время');
    if (dto.trainerId) orFail(await this.ds.getRepository(User).findOneBy({ id: dto.trainerId, businessId: bid }), 'Сотрудник не найден');
    const weeks = dto.repeatWeeks ?? 1;
    const seriesId = weeks > 1 ? randomUUID() : null;
    const created: ClassSession[] = [];
    for (let w = 0; w < weeks; w++) {
      created.push(
        await this.sessions.save(
          this.sessions.create({
            businessId: bid,
            name: dto.name.trim(),
            trainerId: dto.trainerId ?? null,
            date: addDays(dto.date, w * 7),
            start: dto.start,
            duration: dto.duration ?? 60,
            capacity: dto.capacity ?? 12,
            note: dto.note || null,
            seriesId,
          }),
        ),
      );
    }
    return created;
  }

  async update(bid: number, id: number, dto: ClassDto) {
    const s = await this.get(bid, id);
    const { applyToSeries, repeatWeeks, date, ...rest } = dto;
    const targets =
      applyToSeries && s.seriesId
        ? (await this.sessions.find({ where: { businessId: bid, seriesId: s.seriesId } })).filter((x) => x.date >= s.date)
        : [s];
    for (const x of targets) {
      Object.assign(x, rest);
      if (x.id === s.id && date) x.date = date;
      x.bookings = undefined;
      x.trainer = undefined;
      await this.sessions.save(x);
    }
    return this.get(bid, id);
  }

  async cancel(auth: AuthUser, id: number, cancelled: boolean) {
    const bid = auth.bid;
    const s = await this.get(bid, id);
    await this.sessions.update({ id, businessId: bid }, { cancelled });
    if (s.cancelled !== cancelled) {
      await this.audit.log(auth, cancelled ? 'class.cancel' : 'class.restore', 'class', id, {
        name: s.name,
        date: s.date,
        time: s.start,
        booked: s.bookings.length,
      });
    }
    return this.get(bid, id);
  }

  async remove(auth: AuthUser, id: number) {
    const bid = auth.bid;
    const s = await this.get(bid, id);
    if (s.bookings.some((b) => b.status === 'attended')) throw new BadRequestException('На занятии уже отмечены посетители — его можно только отменить');
    await this.sessions.delete({ id, businessId: bid });
    await this.audit.log(auth, 'class.delete', 'class', id, {
      name: s.name,
      date: s.date,
      time: s.start,
      booked: s.bookings.length,
    });
    return { ok: true };
  }

  async book(bid: number, id: number, clientId: number) {
    const s = await this.get(bid, id);
    if (s.cancelled) throw new BadRequestException('Занятие отменено');
    orFail(await this.ds.getRepository(Client).findOneBy({ id: clientId, businessId: bid }), 'Клиент не найден');
    if (s.bookings.some((b) => b.clientId === clientId)) throw new BadRequestException('Клиент уже записан на это занятие');
    if (s.bookings.length >= s.capacity) throw new BadRequestException({ message: 'Мест нет: все {n} заняты', params: { n: s.capacity } });
    await this.bookings.save(this.bookings.create({ businessId: bid, sessionId: s.id, clientId }));
    return this.get(bid, id);
  }

  /** Отметка присутствия списывает занятие с абонемента (как вход на ресепшене) */
  async setStatus(auth: AuthUser, bookingId: number, dto: BookingStatusDto) {
    const b = orFail(await this.bookings.findOne({ where: { id: bookingId, businessId: auth.bid }, relations: { session: true } }), 'Не найдено');
    if (dto.status === 'attended' && b.status !== 'attended') {
      const visitedToday = await this.ds.getRepository(Visit).findOneBy({ businessId: auth.bid, clientId: b.clientId, date: b.session.date });
      if (!visitedToday) {
        try {
          await this.memberships.checkIn(auth, { clientId: b.clientId, force: !!dto.force });
        } catch (e: any) {
          // «уже отмечен сегодня» — не ошибка для группового занятия
          if (e?.response?.code !== 'already') throw e;
        }
      }
    }
    b.status = dto.status;
    b.session = undefined;
    await this.bookings.save(b);
    return this.get(auth.bid, b.sessionId);
  }

  async unbook(bid: number, bookingId: number) {
    const b = orFail(await this.bookings.findOneBy({ id: bookingId, businessId: bid }), 'Не найдено');
    await this.bookings.delete({ id: b.id });
    return this.get(bid, b.sessionId);
  }
}

@Controller('classes')
export class ClassesController {
  constructor(private readonly svc: ClassesService) {}

  @Get()
  list(@CurrentUser() u: AuthUser, @Query('from') from: string, @Query('to') to: string) {
    return this.svc.list(u.bid, from, to);
  }

  @Get(':id')
  get(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.svc.get(u.bid, id);
  }

  @Manager()
  @Post()
  create(@CurrentUser() u: AuthUser, @Body() dto: ClassDto) {
    return this.svc.create(u.bid, dto);
  }

  @Manager()
  @Patch(':id')
  update(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: ClassDto) {
    return this.svc.update(u.bid, id, dto);
  }

  @Manager()
  @Post(':id/cancel')
  cancel(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.svc.cancel(u, id, true);
  }

  @Manager()
  @Post(':id/restore')
  restore(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.svc.cancel(u, id, false);
  }

  @Manager()
  @Delete(':id')
  remove(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.svc.remove(u, id);
  }

  @Post(':id/bookings')
  book(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: BookDto) {
    return this.svc.book(u.bid, id, dto.clientId);
  }

  @Patch('bookings/:bid')
  status(@CurrentUser() u: AuthUser, @Param('bid', ParseIntPipe) bid: number, @Body() dto: BookingStatusDto) {
    return this.svc.setStatus(u, bid, dto);
  }

  @Delete('bookings/:bid')
  unbook(@CurrentUser() u: AuthUser, @Param('bid', ParseIntPipe) bid: number) {
    return this.svc.unbook(u.bid, bid);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([ClassSession, ClassBooking]), MembershipsModule],
  controllers: [ClassesController],
  providers: [ClassesService],
})
export class ClassesModule {}
