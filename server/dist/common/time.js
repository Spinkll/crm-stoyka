"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.localNow = localNow;
exports.weekdayOf = weekdayOf;
exports.localStamp = localStamp;
exports.addDays = addDays;
exports.toMinutes = toMinutes;
exports.isValidDate = isValidDate;
exports.dateRange = dateRange;
function localNow(timezone, at = new Date()) {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone || 'UTC',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
    }).formatToParts(at);
    const get = (t) => parts.find((p) => p.type === t)?.value ?? '00';
    const date = `${get('year')}-${get('month')}-${get('day')}`;
    return { date, minutes: Number(get('hour')) * 60 + Number(get('minute')), weekday: weekdayOf(date) };
}
function weekdayOf(date) {
    const d = new Date(date + 'T12:00:00Z').getUTCDay();
    return (d + 6) % 7;
}
function localStamp(timezone, at = new Date()) {
    const n = localNow(timezone, at);
    const sec = new Intl.DateTimeFormat('en-GB', { timeZone: timezone || 'UTC', second: '2-digit' }).format(at).padStart(2, '0');
    return `${n.date}T${String(Math.floor(n.minutes / 60)).padStart(2, '0')}:${String(n.minutes % 60).padStart(2, '0')}:${sec}`;
}
function addDays(date, days) {
    const d = new Date(date + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
}
function toMinutes(hhmm) {
    const [h, m] = (hhmm || '0:0').split(':').map(Number);
    return h * 60 + (m || 0);
}
function isValidDate(s) {
    return /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s + 'T00:00:00Z').getTime());
}
function dateRange(from, to) {
    const out = [];
    for (let d = from; d <= to && out.length < 400; d = addDays(d, 1))
        out.push(d);
    return out;
}
//# sourceMappingURL=time.js.map