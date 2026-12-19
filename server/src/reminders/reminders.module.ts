import { Body, Controller, Get, Module, Post } from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Between, DataSource, In, IsNull, Not, Repository } from 'typeorm';
import { IsIn, IsInt, IsString, MaxLength } from 'class-validator';
import { Appointment, Business, ClassBooking, ClassSession, Client, ClientMembership, ReminderLog, ReminderType } from '../entities';
import { AuthUser, CurrentUser } from '../common/auth';
import { addDays, dateRange, localNow } from '../common/time';
import { orFail } from '../common/util';
import { describe } from '../memberships/memberships.module';

export class SentDto {
  @IsIn(['appointment', 'class', 'membership', 'birthday', 'lapsed']) type: ReminderType;
  @IsString() @MaxLength(60) refKey: string;
  @IsInt() clientId: number;
  @IsIn(['viber', 'telegram', 'whatsapp', 'sms', 'copy']) channel: string;
}

const pickClient = (c: Client) => ({ id: c.id, name: c.name, phone: c.phone });

/** Кому и о чём напомнить сегодня. Тексты собирает фронтенд по шаблонам. */
@Controller('reminders')
export class RemindersController {
  constructor(
    private readonly ds: DataSource,
    @InjectRepository(ReminderLog) private readonly logs: Repository<ReminderLog>,
  ) {}

  @Get()
  async list(@CurrentUser() u: AuthUser) {
    const b = orFail(await this.ds.getRepository(Business).findOneBy({ id: u.bid }));
    const today = localNow(b.timezone).date;
    const tomorrow = addDays(today, 1);

    const appointments = b.modules.schedule
      ? await this.ds.getRepository(Appointment).find({
          where: { businessId: u.bid, date: tomorrow, status: In(['pending', 'confirmed']), clientId: Not(IsNull()) },
          relations: { client: true, service: true, staff: true },
          order: { start: 'ASC' },
        })
      : [];

    const classBookings = b.modules.classes
      ? await this.ds.getRepository(ClassBooking).find({
          where: { businessId: u.bid, status: 'booked', session: { date: tomorrow, cancelled: false } },
          relations: { client: true, session: { trainer: true } },
        })
      : [];

    const memberships = b.modules.memberships
      ? (
          await this.ds.getRepository(ClientMembership).find({
            where: { businessId: u.bid, cancelled: false, endDate: Between(today, addDays(today, 5)) },
            relations: { client: true },
          })
        )
          .map((m) => describe(m, today))
          .filter((m) => m.state === 'active' || m.state === 'frozen')
      : [];
    // у кого уже есть следующий абонемент — напоминать не нужно
    const renewed = new Set(
      (
        await this.ds.getRepository(ClientMembership).find({
          where: { businessId: u.bid, cancelled: false, clientId: In(memberships.map((m) => m.clientId).concat(-1)) },
        })
      )
        .filter((m) => m.startDate > today)
        .map((m) => m.clientId),
    );

    const clients = await this.ds.getRepository(Client).find({ where: { businessId: u.bid } });
    const md = new Set(dateRange(today, addDays(today, 3)).map((d) => d.slice(5)));
    const birthdays = clients.filter((c) => c.birthday && md.has(c.birthday.slice(5)) && c.phone);
    const lapsed = clients
      .filter((c) => c.phone && c.lastVisit && c.lastVisit <= addDays(today, -30) && c.lastVisit >= addDays(today, -90))
      .sort((a, z) => (a.lastVisit < z.lastVisit ? 1 : -1))
      .slice(0, 30);

    const items = [
      ...appointments.map((a) => ({
        type: 'appointment' as const,
        refKey: String(a.id),
        client: pickClient(a.client),
        data: { date: a.date, time: a.start, service: a.service?.name ?? '', staff: a.staff?.name ?? '' },
      })),
      ...classBookings.map((x) => ({
        type: 'class' as const,
        refKey: String(x.id),
        client: pickClient(x.client),
        data: { date: x.session.date, time: x.session.start, service: x.session.name, staff: x.session.trainer?.name ?? '' },
      })),
      ...memberships
        .filter((m) => !renewed.has(m.clientId))
        .map((m) => ({
          type: 'membership' as const,
          refKey: `${m.id}`,
          client: pickClient(m.client),
          data: { date: m.endDate, membership: m.name, visitsLeft: m.visitsLeft },
        })),
      ...birthdays.map((c) => ({
        type: 'birthday' as const,
        refKey: `${c.id}:${today.slice(0, 4)}`,
        client: pickClient(c),
        data: { date: c.birthday },
      })),
      ...lapsed.map((c) => ({
        type: 'lapsed' as const,
        refKey: `${c.id}:${c.lastVisit}`,
        client: pickClient(c),
        data: { date: c.lastVisit },
      })),
    ].filter((i) => i.client.phone);

    const sent = await this.logs.find({ where: { businessId: u.bid, refKey: In(items.map((i) => i.refKey).concat('-')) } });
    return {
      today,
      tomorrow,
      business: { name: b.name, phone: b.phone, address: b.address, templates: b.templates ?? {} },
      items: items.map((i) => {
        const log = sent.find((s) => s.type === i.type && s.refKey === i.refKey);
        return { ...i, sentAt: log ? log.createdAt : null, sentVia: log?.channel ?? null };
      }),
    };
  }

  @Post('sent')
  async sent(@CurrentUser() u: AuthUser, @Body() dto: SentDto) {
    const existing = await this.logs.findOneBy({ businessId: u.bid, type: dto.type, refKey: dto.refKey });
    if (existing) return existing;
    return this.logs.save(this.logs.create({ ...dto, businessId: u.bid, staffId: u.sub }));
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([ReminderLog])],
  controllers: [RemindersController],
})
export class RemindersModule {}
