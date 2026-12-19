import { t } from '../i18n';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth';
import { Appointment, Membership, Visit, fmtDate, fmtDateLong, fmtDayShort, fmtPhone, hhmm, money, moneyShort } from '../lib';
import { tn } from '../i18n';
import { membershipVisits } from '../membership';
import { BarChart, Empty, Icon, StatusBadge, useLoad } from '../ui';
import { AuditEntry } from '../audit';
import { AuditRow } from './Audit';

interface Dash {
  audit: null | { count: number; items: AuditEntry[] };
  gym: null | {
    visitsToday: number;
    classesToday: { id: number; name: string; start: number; duration: number; capacity: number; booked: number; attended: number; trainer: { name: string } | null }[];
    recentVisits: Visit[];
    activeMemberships: number;
    frozen: number;
    expiring: Membership[];
  };
  date: string;
  minutes: number;
  revenue: { today: number; yesterday: number; lastWeek: number };
  ordersToday: number;
  avgCheck: number;
  revenueByDay: { date: string; revenue: number; orders: number }[];
  topItems: { name: string; qty: number; revenue: number }[];
  appointments: Appointment[];
  activeOrders: number;
  newClients: number;
  totalClients: number;
  lowStock: { id: number; name: string; stock: number }[];
  birthdays: { id: number; name: string; phone: string; birthday: string }[];
}

function greeting(min: number) {
  if (min < 5 * 60) return t('Доброй ночи');
  if (min < 12 * 60) return t('Доброе утро');
  if (min < 18 * 60) return t('Добрый день');
  return t('Добрый вечер');
}

function Delta({ now, before, cur }: { now: number; before: number; cur: string }) {
  if (!before) return <span>{t('Неделю назад в этот день продаж не было')}</span>;
  if (!now) return <span>{t('Неделю назад в этот день: {sum}', { sum: money(before, cur) })}</span>;
  const pct = Math.round(((now - before) / before) * 100);
  return (
    <span>
      <span className={pct >= 0 ? 'delta-up' : 'delta-down'}>
        {pct >= 0 ? '+' : '−'}
        {Math.abs(pct)}%
      </span>{' '}
      {t('к прошлой неделе')}
    </span>
  );
}

export default function Dashboard() {
  const { business, user } = useAuth();
  const { data: d, loading } = useLoad<Dash>('/reports/dashboard');
  const cur = business!.currency;
  const m = business!.modules;

  if (loading && !d) return <div className="empty">{t('Загрузка…')}</div>;
  if (!d) return null;

  const upcoming = d.appointments.filter((a) => a.status !== 'cancelled');
  const pending = d.appointments.filter((a) => a.status === 'pending').length;
  const maxTop = Math.max(1, ...d.topItems.map((tk) => tk.revenue));

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">
            {greeting(d.minutes)}, {user!.name.split(' ')[0]}
          </h1>
          <div className="page-sub">{fmtDateLong(d.date)}</div>
        </div>
        <div className="page-actions">
          {m.memberships && (
            <Link className="btn btn-primary" to="/checkin">
              <Icon name="door" size={18} /> {t('Отметить вход')}
            </Link>
          )}
          {m.schedule && !m.memberships && (
            <Link className="btn" to="/schedule">
              <Icon name="calendar" size={18} /> {t('Записать клиента')}
            </Link>
          )}
          {m.pos && (
            <Link className={'btn ' + (m.memberships ? '' : 'btn-primary')} to="/pos">
              <Icon name="register" size={18} /> {t('Открыть кассу')}
            </Link>
          )}
        </div>
      </div>

      <div className="kpis">
        <div className="kpi hero">
          <div className="kpi-label">{t('Выручка сегодня')}</div>
          <div className="kpi-value">{money(d.revenue.today, cur)}</div>
          <div className="kpi-note">
            <Delta now={d.revenue.today} before={d.revenue.lastWeek} cur={cur} />
          </div>
        </div>
        <div className="kpi">
          <div className="kpi-label">{t('Чеков')}</div>
          <div className="kpi-value">{d.ordersToday}</div>
          <div className="kpi-note">{t('вчера выручка {sum}', { sum: money(d.revenue.yesterday, cur) })}</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">{t('Средний чек')}</div>
          <div className="kpi-value">{d.avgCheck ? money(Math.round(d.avgCheck / 100) * 100, cur) : '—'}</div>
          <div className="kpi-note">{t('за сегодня')}</div>
        </div>
        {d.gym ? (
          <div className="kpi">
            <div className="kpi-label">{t('В зале сегодня')}</div>
            <div className="kpi-value">{d.gym.visitsToday}</div>
            <div className="kpi-note">
              {t('активных абонементов: {n}', { n: d.gym.activeMemberships })}
              {d.gym.frozen > 0 && `, ${t('заморожено: {n}', { n: d.gym.frozen })}`}
            </div>
          </div>
        ) : m.schedule ? (
          <div className="kpi">
            <div className="kpi-label">{t('Записей сегодня')}</div>
            <div className="kpi-value">{upcoming.length}</div>
            <div className="kpi-note">{pending ? t('Ждут подтверждения: {n}', { n: pending }) : t('все подтверждены')}</div>
          </div>
        ) : (
          <div className="kpi">
            <div className="kpi-label">{t('Заказов в работе')}</div>
            <div className="kpi-value">{d.activeOrders}</div>
            <div className="kpi-note">
              <Link to="/orders">{t('открыть доску')}</Link>
            </div>
          </div>
        )}
      </div>

      <div className="dash">
        <div className="stack" style={{ gap: 20 }}>
          <section className="panel">
            <div className="panel-head">
              <h2 className="panel-title">{t('Выручка за 2 недели')}</h2>
              <span className="spacer" />
              <span className="small muted">{money(d.revenueByDay.reduce((s, x) => s + x.revenue, 0), cur)}</span>
            </div>
            <BarChart
              accentLast
              format={moneyShort}
              data={d.revenueByDay.map((x) => ({
                label: fmtDayShort(x.date),
                value: x.revenue,
                tip: `${fmtDate(x.date)}: ${money(x.revenue, cur)}, ${tn(x.orders, 'check')}`,
              }))}
            />
          </section>

          {d.gym && (
            <section className="panel">
              <div className="panel-head">
                <h2 className="panel-title">{t('Пора продлить')}</h2>
                <span className="spacer" />
                <Link to="/memberships" className="small">
                  {t('Все абонементы')}
                </Link>
              </div>
              {!d.gym.expiring.length ? (
                <Empty title={t('Сейчас никому не нужно продлевать')} />
              ) : (
                d.gym.expiring.map((x) => (
                  <div className="list-row" key={x.id}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600 }}>{x.client?.name}</div>
                      <div className="small muted">
                        {x.name}, {membershipVisits(x)}
                      </div>
                    </div>
                    <span className={'small ' + (x.daysLeft <= 3 ? 'delta-down' : 'muted')}>{t('ещё {n} дн.', { n: x.daysLeft })}</span>
                    {x.client?.phone && (
                      <a className="btn btn-sm" href={`tel:${x.client.phone}`}>
                        {fmtPhone(x.client.phone)}
                      </a>
                    )}
                  </div>
                ))
              )}
            </section>
          )}

          {m.schedule && (
            <section className="panel">
              <div className="panel-head">
                <h2 className="panel-title">{t('Записи на сегодня')}</h2>
                <span className="spacer" />
                <Link to="/schedule" className="small">
                  {t('Всё расписание')}
                </Link>
              </div>
              {!upcoming.length ? (
                <Empty title={t('На сегодня записей нет')}>{t('Добавьте запись в расписании или поделитесь ссылкой на онлайн-запись.')}</Empty>
              ) : (
                upcoming.map((a) => {
                  const past = a.start + a.duration <= d.minutes;
                  return (
                    <div className="list-row" key={a.id} style={{ opacity: past && a.status !== 'pending' ? 0.6 : 1 }}>
                      <span className="time-chip">{hhmm(a.start)}</span>
                      <span className="dot" style={{ background: a.staff?.color }} title={a.staff?.name} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 600 }}>{a.client?.name ?? t('Без клиента')}</div>
                        <div className="small muted">
                          {t('{service}, мастер {staff}', { service: a.service?.name ?? '', staff: a.staff?.name ?? '' })}
                        </div>
                      </div>
                      <StatusBadge status={a.status} />
                    </div>
                  );
                })
              )}
            </section>
          )}
        </div>

        <div className="stack" style={{ gap: 20 }}>
          {d.audit && (
            <section className={'panel audit-today' + (d.audit.count ? ' has' : '')}>
              <div className="panel-head">
                <h2 className="panel-title">{t('Важное сегодня')}</h2>
                <span className="spacer" />
                <Link to="/audit" className="small">
                  {t('Журнал действий')}
                </Link>
              </div>
              {!d.audit.count ? (
                <div className="audit-calm">
                  <Icon name="shield" size={18} />
                  <span>{t('Возвратов, удалений и расхождений в кассе сегодня не было')}</span>
                </div>
              ) : (
                <>
                  {d.audit.items.map((e) => (
                    <AuditRow key={e.id} e={e} cur={cur} compact />
                  ))}
                  {d.audit.count > d.audit.items.length && (
                    <Link to="/audit" className="small audit-more">
                      {t('И ещё {n} — открыть журнал', { n: d.audit.count - d.audit.items.length })}
                    </Link>
                  )}
                </>
              )}
            </section>
          )}
          {d.gym && d.gym.classesToday.length > 0 && (
            <section className="panel">
              <div className="panel-head">
                <h2 className="panel-title">{t('Группы сегодня')}</h2>
                <span className="spacer" />
                <Link to="/classes" className="small">
                  {t('Расписание групп')}
                </Link>
              </div>
              {d.gym.classesToday.map((c) => (
                <div className="list-row" key={c.id}>
                  <span className="time-chip">{hhmm(c.start)}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>{c.name}</div>
                    {c.trainer && <div className="small muted">{c.trainer.name}</div>}
                  </div>
                  <span className={'small ' + (c.booked >= c.capacity ? 'delta-down' : 'muted')}>{t('{n} из {cap}', { n: c.booked, cap: c.capacity })}</span>
                </div>
              ))}
            </section>
          )}
          {d.gym && (
            <section className="panel">
              <div className="panel-head">
                <h2 className="panel-title">{t('Сегодня в зале')}</h2>
                <span className="spacer" />
                <Link to="/checkin" className="small">
                  {t('Отметить вход')}
                </Link>
              </div>
              {!d.gym.recentVisits.length ? (
                <div className="small muted">{t('Пока никто не пришёл')}</div>
              ) : (
                d.gym.recentVisits.map((v) => (
                  <div className="list-row" key={v.id}>
                    <span className="time-chip">{hhmm(v.minutes)}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>{v.client?.name}</div>
                    <span className="small faint">{v.membership?.name}</span>
                  </div>
                ))
              )}
            </section>
          )}
          <section className="panel">
            <div className="panel-head">
              <h2 className="panel-title">{t('Популярное за 30 дней')}</h2>
            </div>
            {!d.topItems.length ? (
              <Empty title={t('Пока нет продаж')} />
            ) : (
              d.topItems.map((tk) => (
                <div className="hbar-row" key={tk.name}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{tk.name}</span>
                  <span className="small num muted">{money(tk.revenue, cur)}</span>
                  <div className="hbar-track">
                    <div className="hbar-fill" style={{ width: `${(tk.revenue / maxTop) * 100}%` }} />
                  </div>
                </div>
              ))
            )}
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2 className="panel-title">{t('Клиенты')}</h2>
              <span className="spacer" />
              <Link to="/clients" className="small">
                {t('База')}
              </Link>
            </div>
            <div className="row" style={{ gap: 24, marginBottom: d.birthdays.length ? 14 : 0 }}>
              <div>
                <div className="kpi-value" style={{ fontSize: 22 }}>{d.totalClients}</div>
                <div className="small muted">{t('в базе')}</div>
              </div>
              <div>
                <div className="kpi-value" style={{ fontSize: 22 }}>+{d.newClients}</div>
                <div className="small muted">{t('за неделю')}</div>
              </div>
            </div>
            {d.birthdays.length > 0 && (
              <>
                <div className="row small" style={{ fontWeight: 600, marginBottom: 4 }}>
                  <Icon name="gift" size={17} /> {t('Дни рождения на этой неделе')}
                </div>
                {d.birthdays.map((b) => (
                  <div className="list-row" key={b.id}>
                    <div style={{ flex: 1 }}>{b.name}</div>
                    <span className="small muted">{fmtDate(b.birthday)}</span>
                    <span className="small faint">{fmtPhone(b.phone)}</span>
                  </div>
                ))}
              </>
            )}
          </section>

          {d.lowStock.length > 0 && (
            <section className="panel">
              <div className="panel-head">
                <Icon name="box" size={18} />
                <h2 className="panel-title">{t('Заканчивается')}</h2>
              </div>
              {d.lowStock.map((i) => (
                <div className="list-row" key={i.id}>
                  <div style={{ flex: 1 }}>{i.name}</div>
                  <span className={i.stock <= 0 ? 'badge st-no_show' : 'badge st-pending'}>
                    {i.stock <= 0 ? t('нет в наличии') : t('осталось {n}', { n: i.stock })}
                  </span>
                </div>
              ))}
            </section>
          )}
        </div>
      </div>
    </>
  );
}
