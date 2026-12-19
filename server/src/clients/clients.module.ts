import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Module,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import { IsArray, IsEmail, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength, ValidateIf } from 'class-validator';
import { Appointment, Client, Order } from '../entities';
import { AuthUser, CurrentUser, Manager } from '../common/auth';
import { normalizePhone, orFail } from '../common/util';
import { AuditService } from '../audit/audit.module';

export class ClientDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(100) name?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @ValidateIf((_, v) => !!v) @IsEmail({}, { message: 'Укажите корректный email' }) email?: string;
  @IsOptional() @ValidateIf((_, v) => !!v) @IsString() birthday?: string;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) tags?: string[];
  @IsOptional() @IsString() source?: string;
  @IsOptional() @IsInt() @Min(0) @Max(100) discountPercent?: number;
}

export class BonusDto {
  /** Изменение баланса в копейках: положительное — начислить, отрицательное — списать */
  @IsInt() delta: number;
}

const SORTS: Record<string, [string, 'ASC' | 'DESC']> = {
  recent: ['c.lastVisit', 'DESC'],
  spent: ['c.totalSpent', 'DESC'],
  visits: ['c.visits', 'DESC'],
  name: ['c.name', 'ASC'],
  new: ['c.createdAt', 'DESC'],
};

@Controller('clients')
export class ClientsController {
  constructor(
    @InjectRepository(Client) private readonly clients: Repository<Client>,
    @InjectRepository(Appointment) private readonly appointments: Repository<Appointment>,
    @InjectRepository(Order) private readonly orders: Repository<Order>,
    private readonly audit: AuditService,
  ) {}

  @Get()
  async list(
    @CurrentUser() u: AuthUser,
    @Query('q') q?: string,
    @Query('tag') tag?: string,
    @Query('sort') sort = 'recent',
    @Query('limit') limit = '50',
    @Query('offset') offset = '0',
  ) {
    const qb = this.clients.createQueryBuilder('c').where('c.businessId = :bid', { bid: u.bid });
    if (q?.trim()) {
      const term = `%${q.trim().toLowerCase()}%`;
      const digits = q.replace(/\D/g, '');
      qb.andWhere(
        new Brackets((w) => {
          w.where('c.search LIKE :term', { term });
          if (digits.length >= 3) w.orWhere('c.phone LIKE :digits', { digits: `%${digits}%` });
        }),
      );
    }
    if (tag) qb.andWhere('c.tags LIKE :tag', { tag: `%"${tag}"%` });
    const [col, dir] = SORTS[sort] ?? SORTS.recent;
    qb.orderBy(col, dir, dir === 'DESC' ? 'NULLS LAST' : undefined).addOrderBy('c.id', 'DESC');
    qb.take(Math.min(Number(limit) || 50, 200)).skip(Number(offset) || 0);
    const [items, total] = await qb.getManyAndCount();
    return { items, total };
  }

  @Get(':id')
  async get(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    const client = orFail(await this.clients.findOneBy({ id, businessId: u.bid }), 'Клиент не найден');
    const [appointments, orders] = await Promise.all([
      this.appointments.find({
        where: { businessId: u.bid, clientId: id },
        relations: { service: true, staff: true },
        order: { date: 'DESC', start: 'DESC' },
        take: 50,
      }),
      this.orders.find({
        where: { businessId: u.bid, clientId: id },
        relations: { items: true },
        order: { id: 'DESC' },
        take: 50,
      }),
    ]);
    return { client, appointments, orders };
  }

  @Post()
  async create(@CurrentUser() u: AuthUser, @Body() dto: ClientDto) {
    if (!dto.name?.trim()) throw new BadRequestException('Укажите имя клиента');
    const phone = normalizePhone(dto.phone);
    if (phone) {
      const existing = await this.clients.findOneBy({ businessId: u.bid, phone });
      if (existing) throw new BadRequestException({ message: 'Клиент с этим телефоном уже есть: {name}', params: { name: existing.name } });
    }
    return this.clients.save(this.clients.create({ tags: [], ...dto, phone, businessId: u.bid }));
  }

  @Patch(':id')
  async update(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: ClientDto) {
    const c = orFail(await this.clients.findOneBy({ id, businessId: u.bid }), 'Клиент не найден');
    if (dto.phone !== undefined) dto.phone = normalizePhone(dto.phone);
    return this.clients.save(Object.assign(c, dto));
  }

  @Manager()
  @Post(':id/bonus')
  async bonus(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: BonusDto) {
    const c = orFail(await this.clients.findOneBy({ id, businessId: u.bid }), 'Клиент не найден');
    const before = c.bonusBalance;
    c.bonusBalance = Math.max(0, c.bonusBalance + dto.delta);
    const saved = await this.clients.save(c);
    await this.audit.log(u, 'client.bonus', 'client', c.id, { client: c.name, delta: c.bonusBalance - before, balance: c.bonusBalance });
    return saved;
  }

  @Manager()
  @Delete(':id')
  async remove(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    const c = orFail(await this.clients.findOneBy({ id, businessId: u.bid }), 'Клиент не найден');
    await this.clients.delete({ id, businessId: u.bid });
    await this.audit.log(u, 'client.delete', 'client', id, { client: c.name, phone: c.phone, spent: c.totalSpent });
    return { ok: true };
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Client, Appointment, Order])],
  controllers: [ClientsController],
})
export class ClientsModule {}
