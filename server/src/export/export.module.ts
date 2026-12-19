import { BadRequestException, Controller, Get, Header, Module, Query, Req } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Between } from 'typeorm';
import { Business, Client, ClientMembership, Expense, Order } from '../entities';
import { AuthUser, CurrentUser, Manager } from '../common/auth';
import { isValidDate, localNow } from '../common/time';
import { Lang, langOf } from '../common/i18n';
import { describe } from '../memberships/memberships.module';

/** Заголовки колонок на трёх языках: [ru, uk, en] */
const H: Record<string, [string, string, string]> = {
  name: ['Имя', 'Ім’я', 'Name'],
  phone: ['Телефон', 'Телефон', 'Phone'],
  email: ['Email', 'Email', 'Email'],
  birthday: ['День рождения', 'День народження', 'Birthday'],
  tags: ['Метки', 'Мітки', 'Tags'],
  source: ['Источник', 'Джерело', 'Source'],
  visits: ['Визиты', 'Візити', 'Visits'],
  spent: ['Потратил', 'Витратив', 'Spent'],
  bonus: ['Бонусы', 'Бонуси', 'Points'],
  discount: ['Скидка, %', 'Знижка, %', 'Discount, %'],
  lastVisit: ['Последний визит', 'Останній візит', 'Last visit'],
  notes: ['Заметка', 'Нотатка', 'Note'],
  created: ['Создан', 'Створено', 'Created'],
  number: ['№', '№', '#'],
  date: ['Дата', 'Дата', 'Date'],
  time: ['Время', 'Час', 'Time'],
  client: ['Клиент', 'Клієнт', 'Client'],
  staff: ['Сотрудник', 'Працівник', 'Staff'],
  items: ['Состав', 'Склад', 'Items'],
  subtotal: ['Сумма', 'Сума', 'Subtotal'],
  discountSum: ['Скидка', 'Знижка', 'Discount'],
  bonusUsed: ['Оплачено бонусами', 'Оплачено бонусами', 'Paid with points'],
  total: ['Итого', 'Разом', 'Total'],
  method: ['Оплата', 'Оплата', 'Payment'],
  status: ['Статус', 'Статус', 'Status'],
  membership: ['Абонемент', 'Абонемент', 'Membership'],
  price: ['Цена', 'Ціна', 'Price'],
  start: ['Начало', 'Початок', 'Start'],
  end: ['Окончание', 'Закінчення', 'End'],
  visitsTotal: ['Посещений всего', 'Відвідувань усього', 'Visits total'],
  visitsUsed: ['Использовано', 'Використано', 'Used'],
  state: ['Состояние', 'Стан', 'State'],
  category: ['Статья', 'Стаття', 'Category'],
  amount: ['Сумма', 'Сума', 'Amount'],
  comment: ['Комментарий', 'Коментар', 'Comment'],
};
const idx = (l: Lang) => (l === 'uk' ? 1 : l === 'en' ? 2 : 0);

/** Значения-коды в человеческом виде */
const V: Record<string, [string, string, string]> = {
  cash: ['Наличные', 'Готівка', 'Cash'],
  card: ['Карта', 'Картка', 'Card'],
  transfer: ['Перевод', 'Переказ', 'Transfer'],
  paid: ['Оплачен', 'Оплачено', 'Paid'],
  unpaid: ['Не оплачен', 'Не оплачено', 'Unpaid'],
  refunded: ['Возврат', 'Повернення', 'Refunded'],
  active: ['Действует', 'Діє', 'Active'],
  frozen: ['Заморожен', 'Заморожено', 'Frozen'],
  scheduled: ['Ещё не начался', 'Ще не почався', 'Not started'],
  expired: ['Закончился', 'Закінчився', 'Expired'],
  used: ['Посещения закончились', 'Відвідування закінчилися', 'No visits left'],
  cancelled: ['Отменён', 'Скасовано', 'Cancelled'],
  'walk-in': ['Пришёл сам', 'Прийшов сам', 'Walk-in'],
  online: ['Онлайн-запись', 'Онлайн-запис', 'Online booking'],
  phone: ['По телефону', 'Телефоном', 'By phone'],
  instagram: ['Instagram', 'Instagram', 'Instagram'],
  referral: ['По рекомендации', 'За рекомендацією', 'Referral'],
  rent: ['Аренда', 'Оренда', 'Rent'],
  salary: ['Зарплата', 'Зарплата', 'Salaries'],
  supplies: ['Закупки и расходники', 'Закупівлі й витратні матеріали', 'Supplies'],
  utilities: ['Коммунальные услуги', 'Комунальні послуги', 'Utilities'],
  marketing: ['Реклама', 'Реклама', 'Marketing'],
  equipment: ['Оборудование и ремонт', 'Обладнання й ремонт', 'Equipment and repairs'],
  taxes: ['Налоги', 'Податки', 'Taxes'],
  other: ['Другое', 'Інше', 'Other'],
};
const val = (l: Lang, code: string | null | undefined) => (code ? (V[code]?.[idx(l)] ?? code) : '');

function csv(lang: Lang, cols: string[], rows: (string | number | null | undefined)[][]) {
  const cell = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const head = cols.map((c) => H[c]?.[idx(lang)] ?? c);
  // BOM — чтобы Excel открыл кириллицу правильно; «;» — разделитель Excel в uk/ru локали
  return '\uFEFF' + [head, ...rows].map((r) => r.map(cell).join(';')).join('\r\n');
}
const uah = (kop: number) => (kop / 100).toFixed(2).replace('.', ',');

@Manager()
@Controller('export')
export class ExportController {
  constructor(private readonly ds: DataSource) {}

  private range(from: string, to: string) {
    if (!isValidDate(from) || !isValidDate(to)) throw new BadRequestException('Некорректный период');
    return Between(from, to);
  }

  @Get('clients')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  async clients(@CurrentUser() u: AuthUser, @Req() req: any) {
    const l = langOf(req);
    const list = await this.ds.getRepository(Client).find({ where: { businessId: u.bid }, order: { name: 'ASC' } });
    return csv(
      l,
      ['name', 'phone', 'email', 'birthday', 'tags', 'source', 'visits', 'spent', 'bonus', 'discount', 'lastVisit', 'notes', 'created'],
      list.map((c) => [c.name, c.phone, c.email, c.birthday, c.tags.join(', '), val(l, c.source), c.visits, uah(c.totalSpent), uah(c.bonusBalance), c.discountPercent, c.lastVisit, c.notes, new Date(c.createdAt).toISOString().slice(0, 10)]),
    );
  }

  @Get('orders')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  async orders(@CurrentUser() u: AuthUser, @Req() req: any, @Query('from') from: string, @Query('to') to: string) {
    const l = langOf(req);
    const list = await this.ds.getRepository(Order).find({
      where: { businessId: u.bid, localDate: this.range(from, to) },
      relations: { items: true, client: true, staff: true },
      order: { id: 'ASC' },
    });
    return csv(
      l,
      ['number', 'date', 'time', 'client', 'staff', 'items', 'subtotal', 'discountSum', 'bonusUsed', 'total', 'method', 'status'],
      list.map((o) => [
        o.number,
        o.localDate,
        o.paidAt?.slice(11, 16),
        o.client?.name,
        o.staff?.name,
        o.items.map((i) => (i.qty > 1 ? `${i.name} x${i.qty}` : i.name)).join(', '),
        uah(o.subtotal),
        uah(o.discount),
        uah(o.bonusUsed),
        uah(o.total),
        val(l, o.paymentMethod),
        val(l, o.paymentStatus),
      ]),
    );
  }

  @Get('memberships')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  async memberships(@CurrentUser() u: AuthUser, @Req() req: any) {
    const l = langOf(req);
    const b = await this.ds.getRepository(Business).findOneBy({ id: u.bid });
    const today = localNow(b.timezone).date;
    const list = await this.ds.getRepository(ClientMembership).find({ where: { businessId: u.bid }, relations: { client: true }, order: { startDate: 'DESC' } });
    return csv(
      l,
      ['client', 'phone', 'membership', 'price', 'start', 'end', 'visitsTotal', 'visitsUsed', 'state'],
      list.map((m) => [m.client?.name, m.client?.phone, m.name, uah(m.price), m.startDate, m.endDate, m.visitsTotal ?? '∞', m.visitsUsed, val(l, describe(m, today).state)]),
    );
  }

  @Get('expenses')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  async expenses(@CurrentUser() u: AuthUser, @Req() req: any, @Query('from') from: string, @Query('to') to: string) {
    const list = await this.ds.getRepository(Expense).find({ where: { businessId: u.bid, date: this.range(from, to) }, order: { date: 'ASC' } });
    const l = langOf(req);
    return csv(l, ['date', 'category', 'amount', 'method', 'comment'], list.map((e) => [e.date, val(l, e.category), uah(e.amount), val(l, e.method), e.comment]));
  }
}

@Module({ controllers: [ExportController] })
export class ExportModule {}
