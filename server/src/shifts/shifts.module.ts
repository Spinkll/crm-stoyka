import { BadRequestException, Body, Controller, Get, Injectable, Module, Post, Query } from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { DataSource, MoreThanOrEqual, Repository } from 'typeorm';
import { IsIn, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { Business, CashMovement, Expense, Order, Shift } from '../entities';
import { AuthUser, CurrentUser } from '../common/auth';
import { localStamp } from '../common/time';
import { orFail } from '../common/util';
import { AuditService } from '../audit/audit.module';

export class OpenShiftDto {
  @IsInt() @Min(0) openingCash: number;
}
export class CashDto {
  @IsIn(['in', 'out']) type: 'in' | 'out';
  @IsInt() @Min(1) amount: number;
  @IsOptional() @IsString() @MaxLength(200) comment?: string;
}
export class CloseShiftDto {
  @IsInt() @Min(0) closingCash: number;
  @IsOptional() @IsString() @MaxLength(300) comment?: string;
}

@Injectable()
export class ShiftsService {
  constructor(
    private readonly ds: DataSource,
    @InjectRepository(Shift) private readonly shifts: Repository<Shift>,
    @InjectRepository(CashMovement) private readonly moves: Repository<CashMovement>,
    private readonly audit: AuditService,
  ) {}

  private async business(bid: number) {
    return orFail(await this.ds.getRepository(Business).findOneBy({ id: bid }));
  }

  private open(bid: number) {
    return this.shifts.findOne({ where: { businessId: bid, status: 'open' }, relations: { opener: true, movements: true } });
  }

  /** Итоги смены: продажи по способам оплаты, движения наличных, расходы наличными */
  private async totals(s: Shift, untilLocal: string) {
    const orders = (
      await this.ds.getRepository(Order).find({ where: { businessId: s.businessId, paymentStatus: 'paid', paidAt: MoreThanOrEqual(s.openedLocal) } })
    ).filter((o) => o.paidAt <= untilLocal);
    const by = (m: string) => orders.filter((o) => o.paymentMethod === m).reduce((x, o) => x + o.total, 0);
    const moves = s.movements ?? (await this.moves.find({ where: { shiftId: s.id } }));
    const cashIn = moves.filter((m) => m.type === 'in').reduce((x, m) => x + m.amount, 0);
    const cashOut = moves.filter((m) => m.type === 'out').reduce((x, m) => x + m.amount, 0);
    // сравнение времени в JS: точность хранения дат в БД бывает до секунды
    const opened = new Date(s.openedAt).getTime() - 1000;
    const cashExpenses = (
      await this.ds.getRepository(Expense).find({ where: { businessId: s.businessId, method: 'cash', date: MoreThanOrEqual(s.openedLocal.slice(0, 10)) } })
    )
      .filter((e) => new Date(e.createdAt).getTime() >= opened)
      .reduce((x, e) => x + e.amount, 0);
    const cash = by('cash');
    return {
      receipts: orders.length,
      revenue: orders.reduce((x, o) => x + o.total, 0),
      cash,
      card: by('card'),
      transfer: by('transfer'),
      cashIn,
      cashOut,
      cashExpenses,
      expectedCash: s.openingCash + cash + cashIn - cashOut - cashExpenses,
    };
  }

  async current(bid: number) {
    const s = await this.open(bid);
    if (!s) return { shift: null };
    const b = await this.business(bid);
    return { shift: s, totals: await this.totals(s, localStamp(b.timezone)) };
  }

  async openShift(auth: AuthUser, dto: OpenShiftDto) {
    if (await this.open(auth.bid)) throw new BadRequestException('Смена уже открыта');
    const b = await this.business(auth.bid);
    const s = await this.shifts.save(
      this.shifts.create({ businessId: auth.bid, openedBy: auth.sub, openedLocal: localStamp(b.timezone), openingCash: dto.openingCash }),
    );
    await this.audit.log(auth, 'shift.open', 'shift', s.id, { cash: dto.openingCash });
    return this.current(auth.bid);
  }

  async cash(auth: AuthUser, dto: CashDto) {
    const s = await this.open(auth.bid);
    if (!s) throw new BadRequestException('Сначала откройте смену');
    const b = await this.business(auth.bid);
    await this.moves.save(
      this.moves.create({ businessId: auth.bid, shiftId: s.id, type: dto.type, amount: dto.amount, comment: dto.comment || null, staffId: auth.sub, local: localStamp(b.timezone) }),
    );
    await this.audit.log(auth, dto.type === 'out' ? 'cash.out' : 'cash.in', 'shift', s.id, { sum: dto.amount, comment: dto.comment || null });
    return this.current(auth.bid);
  }

  async close(auth: AuthUser, dto: CloseShiftDto) {
    const s = await this.open(auth.bid);
    if (!s) throw new BadRequestException('Открытой смены нет');
    const b = await this.business(auth.bid);
    const now = localStamp(b.timezone);
    const totals = await this.totals(s, now);
    s.status = 'closed';
    s.closedBy = auth.sub;
    s.closedLocal = now;
    s.closingCash = dto.closingCash;
    s.expectedCash = totals.expectedCash;
    s.summary = { ...totals, difference: dto.closingCash - totals.expectedCash };
    s.comment = dto.comment || null;
    s.movements = undefined;
    s.opener = undefined;
    await this.shifts.save(s);
    const diff = s.summary.difference;
    await this.audit.log(
      auth,
      'shift.close',
      'shift',
      s.id,
      { expected: totals.expectedCash, counted: dto.closingCash, diff, comment: s.comment },
      { important: diff !== 0 },
    );
    return this.shifts.findOne({ where: { id: s.id }, relations: { opener: true, closer: true } });
  }

  history(bid: number, limit = 20) {
    return this.shifts.find({
      where: { businessId: bid, status: 'closed' },
      relations: { opener: true, closer: true },
      order: { id: 'DESC' },
      take: Math.min(limit, 100),
    });
  }
}

@Controller('shifts')
export class ShiftsController {
  constructor(private readonly svc: ShiftsService) {}

  @Get('current')
  current(@CurrentUser() u: AuthUser) {
    return this.svc.current(u.bid);
  }

  @Get()
  history(@CurrentUser() u: AuthUser, @Query('limit') limit?: string) {
    return this.svc.history(u.bid, Number(limit) || 20);
  }

  @Post('open')
  open(@CurrentUser() u: AuthUser, @Body() dto: OpenShiftDto) {
    return this.svc.openShift(u, dto);
  }

  @Post('cash')
  cash(@CurrentUser() u: AuthUser, @Body() dto: CashDto) {
    return this.svc.cash(u, dto);
  }

  @Post('close')
  close(@CurrentUser() u: AuthUser, @Body() dto: CloseShiftDto) {
    return this.svc.close(u, dto);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Shift, CashMovement])],
  controllers: [ShiftsController],
  providers: [ShiftsService],
})
export class ShiftsModule {}
