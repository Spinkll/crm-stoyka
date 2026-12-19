/** Утилиты для работы с локальным временем заведения */

export interface LocalNow {
  date: string; // YYYY-MM-DD
  minutes: number; // минут от полуночи
  weekday: number; // 0 = понедельник … 6 = воскресенье
}

export function localNow(timezone: string, at: Date = new Date()): LocalNow {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone || 'UTC',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  const date = `${get('year')}-${get('month')}-${get('day')}`;
  return { date, minutes: Number(get('hour')) * 60 + Number(get('minute')), weekday: weekdayOf(date) };
}

/** 0 = понедельник … 6 = воскресенье */
export function weekdayOf(date: string): number {
  const d = new Date(date + 'T12:00:00Z').getUTCDay(); // 0 = воскресенье
  return (d + 6) % 7;
}

/** Локальная метка времени YYYY-MM-DDTHH:mm:ss */
export function localStamp(timezone: string, at: Date = new Date()): string {
  const n = localNow(timezone, at);
  const sec = new Intl.DateTimeFormat('en-GB', { timeZone: timezone || 'UTC', second: '2-digit' }).format(at).padStart(2, '0');
  return `${n.date}T${String(Math.floor(n.minutes / 60)).padStart(2, '0')}:${String(n.minutes % 60).padStart(2, '0')}:${sec}`;
}

export function addDays(date: string, days: number): string {
  const d = new Date(date + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function toMinutes(hhmm: string): number {
  const [h, m] = (hhmm || '0:0').split(':').map(Number);
  return h * 60 + (m || 0);
}

export function isValidDate(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s + 'T00:00:00Z').getTime());
}

/** Список дат от from до to включительно */
export function dateRange(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to && out.length < 400; d = addDays(d, 1)) out.push(d);
  return out;
}
