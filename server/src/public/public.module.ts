import { BadRequestException, Body, Controller, Get, Module, NotFoundException, Param, Post, Query } from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { IsInt, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { Appointment, Business, CatalogItem, ClassBooking, ClassSession, Client, User } from '../entities';
import { Public } from '../common/auth';
import { normalizePhone } from '../common/util';
import { addDays, localNow } from '../common/time';
import { Between } from 'typeorm';
import { AppointmentsModule, SlotsService } from '../appointments/appointments.module';

export class ClassBookDto {
  @IsString() @MinLength(2, { message: 'Укажите имя' }) @MaxLength(80) name: string;
  @IsString() @MinLength(7, { message: 'Укажите телефон' }) phone: string;
}

export class BookDto {
  @IsInt() serviceId: number;
  @IsOptional() @IsInt() staffId?: number;
  @Matches(/^\d{4}-\d{2}-\d{2}$/) date: string;
  @IsInt() start: number;
  @IsString() @MinLength(2, { message: 'Укажите имя' }) @MaxLength(80) name: string;
  @IsString() @MinLength(7, { message: 'Укажите телефон' }) phone: string;
  @IsOptional() @IsString() @MaxLength(500) comment?: string;
}

/** Публичная страница онлайн-записи: /api/public/:slug */
@Public()
@Controller('public')
export class PublicController {
  constructor(
    @InjectRepository(Business) private readonly businesses: Repository<Business>,
    @InjectRepository(CatalogItem) private readonly items: Repository<CatalogItem>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Client) private readonly clients: Repository<Client>,
    @InjectRepository(Appointment) private readonly appointments: Repository<Appointment>,
    @InjectRepository(ClassSession) private readonly sessions: Repository<ClassSession>,
    @InjectRepository(ClassBooking) private readonly bookings: Repository<ClassBooking>,
    private readonly slotsSvc: SlotsService,
  ) {}

  private async business(slug: string) {
    const b = await this.businesses.findOneBy({ slug });
    if (!b || !b.modules.onlineBooking || !(b.modules.schedule || b.modules.classes)) {
      throw new NotFoundException('Онлайн-запись для этого заведения не найдена');
    }
    return b;
  }

  @Get(':slug')
  async info(@Param('slug') slug: string) {
    const b = await this.business(slug);
    const [services, staff] = await Promise.all([
      this.items.find({ where: { businessId: b.id, kind: 'service', active: true }, order: { sort: 'ASC', id: 'ASC' } }),
      this.users.find({ where: { businessId: b.id, bookable: true, active: true }, order: { id: 'ASC' } }),
    ]);
    return {
      business: {
        name: b.name,
        type: b.type,
        address: b.address,
        phone: b.phone,
        currency: b.currency,
        timezone: b.timezone,
        workHours: b.workHours,
        hasServices: !!b.modules.schedule,
        hasClasses: !!b.modules.classes,
      },
      services: services.map(({ id, name, description, price, duration, categoryId }) => ({
        id, name, description, price, duration, categoryId,
      })),
      staff: staff.map(({ id, name, position, color, serviceIds }) => ({ id, name, position, color, serviceIds })),
    };
  }

  /** Групповые занятия на 2 недели вперёд: без имён записанных, только свободные места */
  @Get(':slug/classes')
  async classes(@Param('slug') slug: string) {
    const b = await this.business(slug);
    if (!b.modules.classes) return [];
    const now = localNow(b.timezone);
    const list = await this.sessions.find({
      where: { businessId: b.id, cancelled: false, date: Between(now.date, addDays(now.date, 13)) },
      relations: { trainer: true, bookings: true },
      order: { date: 'ASC', start: 'ASC' },
    });
    return list
      .filter((s) => s.date > now.date || s.start > now.minutes)
      .map((s) => ({
        id: s.id,
        name: s.name,
        date: s.date,
        start: s.start,
        duration: s.duration,
        trainer: s.trainer?.name ?? null,
        free: Math.max(0, s.capacity - s.bookings.length),
        capacity: s.capacity,
      }));
  }

  @Post(':slug/classes/:id/book')
  async bookClass(@Param('slug') slug: string, @Param('id') id: string, @Body() dto: ClassBookDto) {
    const b = await this.business(slug);
    const s = await this.sessions.findOne({ where: { id: Number(id), businessId: b.id, cancelled: false }, relations: { bookings: true } });
    if (!s) throw new NotFoundException('Занятие не найдено');
    const now = localNow(b.timezone);
    if (s.date < now.date || (s.date === now.date && s.start <= now.minutes)) throw new BadRequestException('Занятие уже началось');
    const phone = normalizePhone(dto.phone);
    let client = await this.clients.findOneBy({ businessId: b.id, phone });
    if (!client) {
      client = await this.clients.save(this.clients.create({ businessId: b.id, name: dto.name.trim(), phone, tags: [], source: 'online' }));
    }
    if (s.bookings.some((x) => x.clientId === client.id)) throw new BadRequestException('Вы уже записаны на это занятие');
    if (s.bookings.length >= s.capacity) throw new BadRequestException('Свободных мест не осталось');
    await this.bookings.save(this.bookings.create({ businessId: b.id, sessionId: s.id, clientId: client.id }));
    return { id: s.id, name: s.name, date: s.date, start: s.start };
  }

  @Get(':slug/slots')
  async slots(
    @Param('slug') slug: string,
    @Query('serviceId') serviceId: string,
    @Query('date') date: string,
    @Query('staffId') staffId?: string,
  ) {
    const b = await this.business(slug);
    const svc = await this.items.findOneBy({ id: Number(serviceId), businessId: b.id, kind: 'service', active: true });
    if (!svc) throw new NotFoundException('Услуга не найдена');
    const slots = await this.slotsSvc.slots(b, svc, date, staffId ? Number(staffId) : undefined);
    return slots.map((s) => s.start);
  }

  @Post(':slug/book')
  async book(@Param('slug') slug: string, @Body() dto: BookDto) {
    const b = await this.business(slug);
    const svc = await this.items.findOneBy({ id: dto.serviceId, businessId: b.id, kind: 'service', active: true });
    if (!svc) throw new NotFoundException('Услуга не найдена');

    const free = await this.slotsSvc.slots(b, svc, dto.date, dto.staffId);
    const slot = free.find((s) => s.start === dto.start);
    if (!slot) throw new BadRequestException('Это время уже занято — выберите другое');
    const staffId = dto.staffId ?? slot.staffIds[0];

    const phone = normalizePhone(dto.phone);
    let client = await this.clients.findOneBy({ businessId: b.id, phone });
    if (!client) {
      client = await this.clients.save(
        this.clients.create({ businessId: b.id, name: dto.name.trim(), phone, tags: [], source: 'online' }),
      );
    }

    const appt = await this.appointments.save(
      this.appointments.create({
        businessId: b.id,
        clientId: client.id,
        staffId,
        serviceId: svc.id,
        date: dto.date,
        start: dto.start,
        duration: svc.duration || b.slotStep,
        price: svc.price,
        status: 'pending',
        source: 'online',
        comment: dto.comment || null,
      }),
    );
    const staff = await this.users.findOneBy({ id: staffId });
    return { id: appt.id, date: appt.date, start: appt.start, service: svc.name, staff: staff?.name };
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Business, CatalogItem, User, Client, Appointment, ClassSession, ClassBooking]), AppointmentsModule],
  controllers: [PublicController],
})
export class PublicModule {}
