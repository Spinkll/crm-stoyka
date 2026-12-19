import { addDays, dateRange, localNow, localStamp, toMinutes, weekdayOf } from '../src/common/time';
import { normalizePhone, slugify } from '../src/common/util';
import { langOf, tr } from '../src/common/i18n';
import { describe as describeMembership, membershipState } from '../src/memberships/memberships.module';
import { SlotsService } from '../src/appointments/appointments.module';
import type { Business, ClientMembership, User } from '../src/entities';

describe('время заведения', () => {
  it('переводит UTC в локальную дату и минуты', () => {
    // 22:30 UTC 31 декабря — уже 1 января в Киеве (UTC+2)
    const n = localNow('Europe/Kyiv', new Date('2026-12-31T22:30:00Z'));
    expect(n.date).toBe('2027-01-01');
    expect(n.minutes).toBe(30);
  });

  it('localStamp даёт секунды и сортируется как строка', () => {
    const a = localStamp('Europe/Kyiv', new Date('2026-12-19T10:00:05Z'));
    const b = localStamp('Europe/Kyiv', new Date('2026-12-19T10:00:06Z'));
    expect(a).toBe('2026-12-19T12:00:05');
    expect(a < b).toBe(true);
  });

  it('weekdayOf: 0 — понедельник', () => {
    expect(weekdayOf('2026-12-21')).toBe(0);
    expect(weekdayOf('2026-12-27')).toBe(6);
  });

  it('addDays через границу месяца и года', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });

  it('dateRange включает обе границы', () => {
    expect(dateRange('2026-12-30', '2027-01-01')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01']);
  });

  it('toMinutes', () => {
    expect(toMinutes('09:30')).toBe(570);
  });
});

describe('утилиты', () => {
  it('нормализует телефон', () => {
    expect(normalizePhone('+38 (067) 123-45-67')).toBe('+380671234567');
    expect(normalizePhone('067 123 45 67')).toBe('+380671234567');
    expect(normalizePhone('380671234567')).toBe('+380671234567');
    expect(normalizePhone('+48 600 100 200')).toBe('+48600100200');
    expect(normalizePhone('   ')).toBeNull();
  });

  it('slugify понимает украинский', () => {
    expect(slugify('Залізо Їжак')).toBe('zalizo-yizhak');
  });
});

describe('переводы сообщений API', () => {
  it('выбирает язык из Accept-Language', () => {
    expect(langOf({ headers: { 'accept-language': 'uk-UA,uk;q=0.9' } })).toBe('uk');
    expect(langOf({ headers: { 'accept-language': 'de-DE' } })).toBe('en');
  });

  it('переводит и форматирует даты в подстановках', () => {
    expect(tr('uk', 'Абонемент закончился {date}', { date: '2026-11-18' })).toBe('Абонемент закінчився 18 листопада');
    expect(tr('en', 'Абонемент закончился {date}', { date: '2026-11-18' })).toBe('The membership expired on 18 November');
    expect(tr('ru', 'Неизвестная строка')).toBe('Неизвестная строка');
  });
});

describe('состояние абонемента', () => {
  const base = {
    startDate: '2026-12-01',
    endDate: '2026-12-30',
    visitsTotal: 12,
    visitsUsed: 0,
    frozenFrom: null,
    frozenUntil: null,
    cancelled: false,
  } as ClientMembership;

  it.each([
    [{}, '2026-12-10', 'active'],
    [{}, '2026-11-30', 'scheduled'],
    [{}, '2026-12-31', 'expired'],
    [{ visitsUsed: 12 }, '2026-12-10', 'used'],
    [{ frozenFrom: '2026-12-09', frozenUntil: '2026-12-12' }, '2026-12-10', 'frozen'],
    [{ frozenFrom: '2026-12-09', frozenUntil: '2026-12-12' }, '2026-12-13', 'active'],
    [{ cancelled: true }, '2026-12-10', 'cancelled'],
  ])('%j на %s → %s', (patch, today, state) => {
    expect(membershipState({ ...base, ...patch } as ClientMembership, today)).toBe(state);
  });

  it('«пора продлить»: меньше недели или 1–2 занятия', () => {
    expect(describeMembership({ ...base } as ClientMembership, '2026-12-25').expiring).toBe(true);
    expect(describeMembership({ ...base, visitsUsed: 10 } as ClientMembership, '2026-12-05').expiring).toBe(true);
    expect(describeMembership({ ...base } as ClientMembership, '2026-12-05').expiring).toBe(false);
    expect(describeMembership({ ...base, visitsTotal: null } as ClientMembership, '2026-12-05').visitsLeft).toBeNull();
  });
});

describe('часы работы сотрудника', () => {
  const week = (open: string, close: string) => Array.from({ length: 7 }, (_, i) => ({ open, close, off: i === 6 }));
  const b = { workHours: week('09:00', '21:00') } as Business;

  it('без личного графика — часы заведения', () => {
    expect(SlotsService.hoursFor(b, { schedule: null, daysOff: null } as User, '2026-12-22')).toEqual({ open: 540, close: 1260 });
  });

  it('личный график важнее часов заведения', () => {
    const s = { schedule: week('14:00', '20:00'), daysOff: [] } as User;
    expect(SlotsService.hoursFor(b, s, '2026-12-22')).toEqual({ open: 840, close: 1200 });
    expect(SlotsService.hoursFor(b, s, '2026-12-27')).toBeNull(); // воскресенье выходное
  });

  it('выходной на дату', () => {
    expect(SlotsService.hoursFor(b, { schedule: null, daysOff: ['2026-12-22'] } as User, '2026-12-22')).toBeNull();
  });
});
