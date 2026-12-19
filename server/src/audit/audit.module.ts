import { BadRequestException, Controller, Get, Global, Injectable, Module, Query } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { AuditLog, Business } from '../entities';
import { AuthUser, CurrentUser, Roles } from '../common/auth';
import { addDays, isValidDate, localStamp } from '../common/time';

/** События, которые сами по себе требуют внимания владельца */
const IMPORTANT = new Set([
  'order.refund',
  'order.cancel',
  'order.discount',
  'client.bonus',
  'client.delete',
  'appointment.delete',
  'membership.cancel',
  'membership.update',
  'visit.undo',
  'visit.force',
  'item.price',
  'staff.role',
  'staff.password',
  'staff.deactivate',
  'cash.out',
  'expense.delete',
  'expense.update',
  'class.delete',
]);

type Actor = Pick<AuthUser, 'sub' | 'bid'> | { sub: number | null; bid: number };

@Injectable()
export class AuditService {
  private tz = new Map<number, string>();

  constructor(private readonly ds: DataSource) {}

  /** Сбросить кэш часового пояса после изменения настроек */
  forget(bid: number) {
    this.tz.delete(bid);
  }

  private async timezone(bid: number) {
    if (!this.tz.has(bid)) {
      const b = await this.ds.getRepository(Business).findOneBy({ id: bid });
      this.tz.set(bid, b?.timezone ?? 'UTC');
    }
    return this.tz.get(bid);
  }

  /**
   * Записать событие. Передайте EntityManager транзакции, чтобы запись откатилась вместе с действием.
   * important: true/false переопределяет стандартную важность события.
   */
  async log(
    actor: Actor,
    action: string,
    entity: string | null,
    entityId: number | null,
    details: Record<string, any> = {},
    opts: { m?: EntityManager; important?: boolean } = {},
  ) {
    const repo = (opts.m ?? this.ds.manager).getRepository(AuditLog);
    await repo.save(
      repo.create({
        businessId: actor.bid,
        userId: actor.sub ?? null,
        action,
        entity,
        entityId,
        details,
        important: opts.important ?? IMPORTANT.has(action),
        local: localStamp(await this.timezone(actor.bid)),
      }),
    );
  }

  list(bid: number, q: { from: string; to: string; userId?: string; important?: string; limit?: string }) {
    if (!isValidDate(q.from) || !isValidDate(q.to)) throw new BadRequestException('Некорректный период');
    const qb = this.ds
      .getRepository(AuditLog)
      .createQueryBuilder('a')
      .leftJoinAndSelect('a.user', 'u')
      .where('a.businessId = :bid', { bid })
      .andWhere('a.local >= :from AND a.local < :to', { from: q.from, to: addDays(q.to, 1) });
    if (q.userId) qb.andWhere('a.userId = :uid', { uid: Number(q.userId) });
    if (q.important === '1') qb.andWhere('a.important = :imp', { imp: true });
    return qb
      .orderBy('a.id', 'DESC')
      .take(Math.min(Number(q.limit) || 300, 1000))
      .getMany();
  }

  /** Важное за день — для главного экрана владельца */
  async importantOn(bid: number, date: string) {
    const list = await this.ds
      .getRepository(AuditLog)
      .createQueryBuilder('a')
      .leftJoinAndSelect('a.user', 'u')
      .where('a.businessId = :bid AND a.important = :imp', { bid, imp: true })
      .andWhere('a.local >= :from AND a.local < :to', { from: date, to: addDays(date, 1) })
      .orderBy('a.id', 'DESC')
      .getMany();
    return { count: list.length, items: list.slice(0, 6) };
  }
}

/** Журнал видит только владелец — так администратор не может «подчистить» свои действия */
@Roles('owner')
@Controller('audit')
export class AuditController {
  constructor(private readonly svc: AuditService) {}

  @Get()
  list(@CurrentUser() u: AuthUser, @Query() q: { from: string; to: string; userId?: string; important?: string; limit?: string }) {
    return this.svc.list(u.bid, q);
  }
}

@Global()
@Module({
  controllers: [AuditController],
  providers: [AuditService],
  exports: [AuditService],
})
export class AuditModule {}
