import { useMemo, useState } from 'react';
import { useAuth } from '../auth';
import { t, tn } from '../i18n';
import { fmtDateLong, Staff, todayIn } from '../lib';
import { AUDIT_GROUP_LABEL, AuditEntry, AuditGroup, auditDate, auditGroup, auditTime, describeAudit } from '../audit';
import { Empty, Icon, Period, PeriodPicker, Switch, useLoad } from '../ui';

/** Журнал действий: кто и когда сделал возврат, удалил запись, отменил абонемент. Только для владельца, только чтение. */
export default function Audit() {
  const { business } = useAuth();
  const cur = business!.currency;
  const m = business!.modules;
  const today = todayIn(business!.timezone);
  const [range, setRange] = useState<Period>({ id: 'today', from: today, to: today });
  const [userId, setUserId] = useState('');
  const [onlyImportant, setOnlyImportant] = useState(false);
  const [group, setGroup] = useState<AuditGroup | ''>('');

  const qs = `from=${range.from}&to=${range.to}&limit=1000${userId ? `&userId=${userId}` : ''}${onlyImportant ? '&important=1' : ''}`;
  const list = useLoad<AuditEntry[]>(`/audit?${qs}`);
  const staff = useLoad<Staff[]>('/staff');

  const groups = useMemo(() => {
    const all: AuditGroup[] = ['money', 'bookings', 'memberships', 'clients', 'team', 'auth'];
    return all.filter((g) => (g === 'memberships' ? m.memberships : g === 'bookings' ? m.schedule || m.classes : true));
  }, [m]);
  const labels = AUDIT_GROUP_LABEL();

  const rows = (list.data ?? []).filter((e) => !group || auditGroup(e.action) === group);
  const importantCount = rows.filter((e) => e.important).length;
  const days = useMemo(() => {
    const map = new Map<string, AuditEntry[]>();
    for (const e of rows) {
      const k = auditDate(e.local);
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(e);
    }
    return [...map.entries()];
  }, [rows]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t('Журнал действий')}</h1>
          <div className="page-sub">{t('Записи нельзя изменить или удалить. Журнал видит только владелец.')}</div>
        </div>
        <div className="page-actions">
          <PeriodPicker value={range} onChange={setRange} today={today} days />
        </div>
      </div>

      <div className="audit-filters">
        <div className="chips">
          <button className={'chip' + (!group ? ' on' : '')} onClick={() => setGroup('')}>
            {t('Все события')}
          </button>
          {groups.map((g) => (
            <button key={g} className={'chip' + (group === g ? ' on' : '')} onClick={() => setGroup(g)}>
              {labels[g]}
            </button>
          ))}
        </div>
        <div className="audit-filters-side">
          <select className="input" value={userId} onChange={(e) => setUserId(e.target.value)} aria-label={t('Сотрудник')}>
            <option value="">{t('Все сотрудники')}</option>
            {(staff.data ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <label className="audit-toggle">
            <Switch checked={onlyImportant} onChange={setOnlyImportant} label={t('Только важное')} />
            {t('Только важное')}
          </label>
        </div>
      </div>

      {list.loading && !list.data ? (
        <div className="empty">{t('Загрузка…')}</div>
      ) : !rows.length ? (
        <div className="panel">
          <Empty title={onlyImportant ? t('Важных событий за этот период нет') : t('За этот период событий нет')} />
        </div>
      ) : (
        <>
          <div className="audit-summary small muted">
            {tn(rows.length, 'event')}
            {importantCount > 0 && (
              <>
                {', '}
                <span className="audit-imp-count">{t('важных: {n}', { n: importantCount })}</span>
              </>
            )}
          </div>
          {days.map(([date, items]) => (
            <section className="panel audit-day" key={date}>
              <h2 className="panel-title audit-day-title">{date === today ? t('Сегодня') : fmtDateLong(date)}</h2>
              {items.map((e) => (
                <AuditRow key={e.id} e={e} cur={cur} />
              ))}
            </section>
          ))}
          {(list.data?.length ?? 0) >= 1000 && <div className="small muted">{t('Показаны последние 1000 событий — сузьте период, чтобы увидеть остальные')}</div>}
        </>
      )}
    </>
  );
}

export function AuditRow({ e, cur, compact }: { e: AuditEntry; cur: string; compact?: boolean }) {
  return (
    <div className={'audit-row' + (e.important ? ' important' : '')}>
      <span className="time-chip">{auditTime(e.local)}</span>
      <div className="audit-text">
        <div>{describeAudit(e, cur)}</div>
        {!compact && <div className="small muted">{e.user?.name ?? t('Сотрудник удалён')}</div>}
      </div>
      {compact ? (
        <span className="small muted audit-who">{e.user?.name}</span>
      ) : (
        e.important && (
          <span className="audit-flag" title={t('Важное')}>
            <Icon name="flag" size={16} />
            <span>{t('Важное')}</span>
          </span>
        )
      )}
    </div>
  );
}
