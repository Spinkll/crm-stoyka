import { t } from './i18n';
import { EXPENSE_CATEGORY, fmtDate, hhmm, money, ROLE, Role } from './lib';

export interface AuditEntry {
  id: number;
  userId: number | null;
  user: { id: number; name: string } | null;
  action: string;
  entity: string | null;
  entityId: number | null;
  details: Record<string, any> | null;
  important: boolean;
  local: string;
}

export type AuditGroup = 'money' | 'bookings' | 'memberships' | 'clients' | 'team' | 'auth';

/** К какому разделу фильтра относится событие */
export function auditGroup(action: string): AuditGroup {
  if (action.startsWith('auth.')) return 'auth';
  if (action.startsWith('membership.') || action.startsWith('visit.')) return 'memberships';
  if (action.startsWith('appointment.') || action.startsWith('class.')) return 'bookings';
  if (action === 'client.delete') return 'clients';
  if (action.startsWith('staff.') || action.startsWith('settings.') || action === 'item.hide') return 'team';
  return 'money';
}

export const AUDIT_GROUP_LABEL = (): Record<AuditGroup, string> => ({
  money: t('Деньги'),
  bookings: t('Записи и занятия'),
  memberships: t('Абонементы и входы'),
  clients: t('Клиенты'),
  team: t('Персонал и настройки'),
  auth: t('Входы в систему'),
});

const SETTINGS_KEYS = (): Record<string, string> => ({
  name: t('название'),
  type: t('тип заведения'),
  currency: t('валюта'),
  locale: t('язык'),
  timezone: t('часовой пояс'),
  phone: t('телефон'),
  address: t('адрес'),
  workHours: t('часы работы'),
  modules: t('разделы'),
  bonusPercent: t('процент бонусов'),
  bonusMaxPayPercent: t('оплата бонусами'),
  slotStep: t('шаг записи'),
  templates: t('шаблоны напоминаний'),
});

/** Человекочитаемое описание события. Безличная форма — чтобы не зависеть от рода сотрудника. */
export function describeAudit(e: AuditEntry, cur: string): string {
  const d = e.details ?? {};
  const m = (v: number) => money(v ?? 0, cur);
  const when = d.date ? `${fmtDate(d.date)}${typeof d.time === 'number' ? ` ${hhmm(d.time)}` : ''}` : '';
  const withComment = (s: string) => (d.comment ? `${s} — «${d.comment}»` : s);
  const appt = () => [d.client, d.service, when].filter(Boolean).join(', ');
  switch (e.action) {
    case 'order.refund':
      return d.client
        ? t('Возврат чека №{number} на {sum}, клиент {client}', { number: d.number, sum: m(d.sum), client: d.client })
        : t('Возврат чека №{number} на {sum}', { number: d.number, sum: m(d.sum) });
    case 'order.cancel':
      return t('Отмена неоплаченного заказа №{number} на {sum}', { number: d.number, sum: m(d.sum) });
    case 'order.discount':
      return d.client
        ? t('Ручная скидка {pct}% ({sum}) в чеке №{number}, клиент {client}', { pct: d.pct, sum: m(d.sum), number: d.number, client: d.client })
        : t('Ручная скидка {pct}% ({sum}) в чеке №{number}', { pct: d.pct, sum: m(d.sum), number: d.number });
    case 'client.bonus':
      return t('Бонусы клиента {client}: {delta}, на счету {balance}', {
        client: d.client,
        delta: (d.delta >= 0 ? '+' : '−') + m(Math.abs(d.delta)),
        balance: m(d.balance),
      });
    case 'client.delete':
      return t('Удалён клиент {client}', { client: d.client });
    case 'appointment.delete':
      return t('Удалена запись: {what}', { what: appt() });
    case 'appointment.cancel':
      return t('Отменена запись: {what}', { what: appt() });
    case 'appointment.no_show':
      return t('Клиент не пришёл: {what}', { what: appt() });
    case 'membership.cancel':
      return t('Отменён абонемент «{name}», клиент {client}', { name: d.name, client: d.client });
    case 'membership.update': {
      const parts: string[] = [];
      if (d.fromEnd !== d.toEnd) parts.push(t('срок до {from} → {to}', { from: fmtDate(d.fromEnd), to: fmtDate(d.toEnd) }));
      if (d.fromVisits !== d.toVisits) {
        const v = (x: number | null) => (x === null ? t('безлимит') : String(x));
        parts.push(t('занятий {from} → {to}', { from: v(d.fromVisits), to: v(d.toVisits) }));
      }
      return t('Изменён абонемент «{name}», клиент {client}: {changes}', { name: d.name, client: d.client, changes: parts.join(', ') });
    }
    case 'membership.freeze':
      return t('Заморозка абонемента «{name}» на {days} дн., клиент {client}', { name: d.name, days: d.days, client: d.client });
    case 'membership.unfreeze':
      return t('Разморозка абонемента «{name}», клиент {client}', { name: d.name, client: d.client });
    case 'visit.undo':
      return t('Отменена отметка входа: {client}, {when}', { client: d.client, when });
    case 'visit.force':
      return d.reason === 'already'
        ? t('Повторный вход за день в обход правил: {client}', { client: d.client })
        : t('Вход без действующего абонемента: {client}', { client: d.client });
    case 'item.price':
      return t('Цена «{name}»: {old} → {new}', { name: d.name, old: m(d.old), new: m(d.new) });
    case 'item.hide':
      return t('Позиция «{name}» убрана из каталога', { name: d.name });
    case 'staff.create':
      return t('Добавлен сотрудник {name} ({role})', { name: d.name, role: ROLE[d.role as Role] ?? d.role });
    case 'staff.role':
      return t('Роль сотрудника {name}: {old} → {new}', { name: d.name, old: ROLE[d.old as Role] ?? d.old, new: ROLE[d.new as Role] ?? d.new });
    case 'staff.password':
      return t('Сменён пароль сотрудника {name}', { name: d.name });
    case 'staff.deactivate':
      return t('Отключён доступ сотрудника {name}', { name: d.name });
    case 'staff.activate':
      return t('Возвращён доступ сотрудника {name}', { name: d.name });
    case 'shift.open':
      return t('Открыта смена, в кассе {sum}', { sum: m(d.cash) });
    case 'shift.close':
      return withComment(
        d.diff
          ? t('Закрыта смена: должно быть {expected}, пересчитано {counted}, расхождение {diff}', {
              expected: m(d.expected),
              counted: m(d.counted),
              diff: (d.diff > 0 ? '+' : '−') + m(Math.abs(d.diff)),
            })
          : t('Закрыта смена без расхождений, в кассе {sum}', { sum: m(d.counted) }),
      );
    case 'cash.in':
      return withComment(t('Внесение в кассу {sum}', { sum: m(d.sum) }));
    case 'cash.out':
      return withComment(t('Изъятие из кассы {sum}', { sum: m(d.sum) }));
    case 'expense.create':
      return withComment(t('Добавлен расход {sum}: {category}, {date}', { sum: m(d.sum), category: EXPENSE_CATEGORY[d.category] ?? d.category, date: fmtDate(d.date) }));
    case 'expense.update':
      return d.old !== undefined && d.old !== d.sum
        ? t('Изменён расход «{category}» за {date}: {old} → {sum}', { category: EXPENSE_CATEGORY[d.category] ?? d.category, date: fmtDate(d.date), old: m(d.old), sum: m(d.sum) })
        : t('Изменён расход «{category}» за {date} на {sum}', { category: EXPENSE_CATEGORY[d.category] ?? d.category, date: fmtDate(d.date), sum: m(d.sum) });
    case 'expense.delete':
      return t('Удалён расход {sum}: {category}, {date}', { sum: m(d.sum), category: EXPENSE_CATEGORY[d.category] ?? d.category, date: fmtDate(d.date) });
    case 'settings.update': {
      const labels = SETTINGS_KEYS();
      return t('Изменены настройки: {what}', { what: (d.keys ?? []).map((k: string) => labels[k] ?? k).join(', ') });
    }
    case 'class.cancel':
      return t('Отменено занятие «{name}» {when}, записано: {n}', { name: d.name, when, n: d.booked });
    case 'class.restore':
      return t('Возобновлено занятие «{name}» {when}', { name: d.name, when });
    case 'class.delete':
      return t('Удалено занятие «{name}» {when}, записано: {n}', { name: d.name, when, n: d.booked });
    case 'auth.login':
      return t('Вход в систему');
    case 'auth.failed':
      return d.inactive ? t('Попытка входа в отключённый аккаунт') : t('Неудачная попытка входа: неверный пароль');
    default:
      return e.action;
  }
}

/** Время из локальной метки YYYY-MM-DDTHH:mm:ss */
export const auditTime = (local: string) => local.slice(11, 16);
export const auditDate = (local: string) => local.slice(0, 10);
