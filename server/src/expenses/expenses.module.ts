import { BadRequestException, Body, Controller, Delete, Get, Module, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import { IsIn, IsInt, IsOptional, IsString, Matches, MaxLength, Min } from 'class-validator';
import { Expense, EXPENSE_CATEGORIES, ExpenseCategory } from '../entities';
import { AuthUser, CurrentUser, Manager } from '../common/auth';
import { isValidDate } from '../common/time';
import { orFail } from '../common/util';
import { AuditService } from '../audit/audit.module';

export class ExpenseDto {
  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) date?: string;
  @IsOptional() @IsIn(EXPENSE_CATEGORIES as unknown as string[]) category?: ExpenseCategory;
  /** В копейках */
  @IsOptional() @IsInt() @Min(1) amount?: number;
  @IsOptional() @IsIn(['cash', 'card', 'transfer']) method?: string;
  @IsOptional() @IsString() @MaxLength(300) comment?: string;
}

/** Расходы: только владелец и администратор */
@Manager()
@Controller('expenses')
export class ExpensesController {
  constructor(
    @InjectRepository(Expense) private readonly repo: Repository<Expense>,
    private readonly audit: AuditService,
  ) {}

  private details(e: Expense) {
    return { date: e.date, category: e.category, sum: e.amount, comment: e.comment };
  }

  @Get()
  list(@CurrentUser() u: AuthUser, @Query('from') from: string, @Query('to') to: string) {
    if (!isValidDate(from) || !isValidDate(to)) throw new BadRequestException('Некорректный период');
    return this.repo.find({ where: { businessId: u.bid, date: Between(from, to) }, order: { date: 'DESC', id: 'DESC' } });
  }

  @Post()
  async create(@CurrentUser() u: AuthUser, @Body() dto: ExpenseDto) {
    if (!dto.date || !dto.amount) throw new BadRequestException('Укажите дату и сумму');
    const e = await this.repo.save(this.repo.create({ category: 'other', method: 'cash', ...dto, staffId: u.sub, businessId: u.bid }));
    await this.audit.log(u, 'expense.create', 'expense', e.id, this.details(e));
    return e;
  }

  @Patch(':id')
  async update(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: ExpenseDto) {
    const e = orFail(await this.repo.findOneBy({ id, businessId: u.bid }));
    const before = this.details(e);
    const saved = await this.repo.save(Object.assign(e, dto));
    const after = this.details(saved);
    // важно только изменение суммы; правка комментария или категории — обычное событие
    await this.audit.log(u, 'expense.update', 'expense', id, { ...after, old: before.sum }, { important: before.sum !== after.sum });
    return saved;
  }

  @Delete(':id')
  async remove(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    const e = orFail(await this.repo.findOneBy({ id, businessId: u.bid }));
    await this.repo.delete({ id, businessId: u.bid });
    await this.audit.log(u, 'expense.delete', 'expense', id, this.details(e));
    return { ok: true };
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Expense])],
  controllers: [ExpensesController],
})
export class ExpensesModule {}
