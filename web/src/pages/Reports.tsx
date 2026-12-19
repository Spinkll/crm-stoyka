import { t } from '../i18n';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth';
import { addDays, fmtDate, fmtDayShort, money, moneyShort, PAY_METHOD, todayIn } from '../lib';
import { tn } from '../i18n';
import { BarChart, Empty, Period, PeriodPicker, periodPresets, useLoad } from '../ui';

interface Summary {
  revenue: number;
  orders: number;
  avgCheck: number;
  discounts: number;
  bonusUsed: number;
  refunds: number;
  newClients: number;
  byDay: { date: string; revenue: number; orders: number }[];
  byMethod: { method: string; count: number; revenue: number }[];
  byHour: { hour: number; orders: number; revenue: number }[];
  byStaff: {
    id: number;
    name: string;
    color: string;
    orders: number;
    revenue: number;
    services: number;
    servicesRevenue: number;
    commission: number;
    commissionPercent: number;
  }[];
  topItems: { name: string; kind: string; qty: number; revenue: number }[];
  appointments: { total: number; completed: number; cancelled: number; noShow: number; online: number };
  visits: { total: number; byHour: number[] };
  memberships: { sold: number; revenue: number };
  profit: {
    revenue: number;
    cogs: number;
    commissions: number;
    expenses: number;
    expensesByCategory: { category: string; amount: number }[];
    profit: number;
  };
}

export default function Reports() {
  const { business } = useAuth();
  const b = business!;
  const cur = b.currency;
  const today = todayIn(b.timezone);
  const [range, setRange] = useState<Period>(() => {
    const p = periodPresets(today)[2];
    return { id: p.id, from: p.from, to: p.to };
  });
  const q = useLoad<Summary>(`/reports/summary?from=${range.from}&to=${range.to}`);
  const d = q.data;

  const gym = !!b.modules.memberships;
  const hourSource = gym && d ? d.visits.byHour.map((v, h) => ({ hour: h, orders: v, revenue: 0 })) : d?.byHour ?? [];
  const hours = hourSource.filter((h) => h.orders > 0);
  const hourSpan = hours.length ? hourSource.slice(hours[0].hour, hours[hours.length - 1].hour + 1) : [];
  const methodTotal = Math.max(1, ...(d?.byMethod.map((m) => m.revenue) ?? [1]));
  const showServices = d?.byStaff.some((s) => s.services > 0);

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t('Отчёты')}</h1>
          <div className="page-sub">
            {fmtDate(range.from)} — {fmtDate(range.to)}
          </div>
        </div>
        <div className="page-actions">
          <PeriodPicker value={range} onChange={setRange} today={today} />
        </div>
      </div>

      {q.error && <div className="alert">{q.error}</div>}
      {d && (
        <>
          <div className="kpis">
            <div className="kpi hero">
              <div className="kpi-label">{t('Выручка')}</div>
              <div className="kpi-value">{money(d.revenue, cur)}</div>
              <div className="kpi-note">
                {tn(d.orders, 'check')}
                {d.refunds > 0 && `, ${tn(d.refunds, 'refund')}`}
              </div>
            </div>
            <div className="kpi">
              <div className="kpi-label">{t('Средний чек')}</div>
              <div className="kpi-value">{money(Math.round(d.avgCheck / 100) * 100, cur)}</div>
            </div>
            <div className="kpi">
              <div className="kpi-label">{t('Чистая прибыль')}</div>
              <div className="kpi-value" style={{ color: d.profit.profit < 0 ? 'var(--danger)' : undefined }}>
                {d.profit.profit < 0 ? '−' + money(-d.profit.profit, cur) : money(d.profit.profit, cur)}
              </div>
              <div className="kpi-note">
                {d.discounts + d.bonusUsed > 0 ? t('скидки и бонусы: {sum}', { sum: money(d.discounts + d.bonusUsed, cur) }) : t('после расходов и себестоимости')}
              </div>
            </div>
            <div className="kpi">
              <div className="kpi-label">{t('Новых клиентов')}</div>
              <div className="kpi-value">{d.newClients}</div>
            </div>
          </div>

          <div className="dash">
            <div className="stack" style={{ gap: 20 }}>
              <section className="panel">
                <div className="panel-head">
                  <h2 className="panel-title">{t('Выручка по дням')}</h2>
                </div>
                <BarChart
                  format={moneyShort}
                  data={d.byDay.map((x) => ({
                    label: fmtDayShort(x.date),
                    value: x.revenue,
                    tip: `${fmtDate(x.date)}: ${money(x.revenue, cur)}, ${tn(x.orders, 'check')}`,
                  }))}
                />
              </section>

              <section className="panel">
                <div className="panel-head">
                  <h2 className="panel-title">{t('Сотрудники')}</h2>
                </div>
                {!d.byStaff.length ? (
                  <Empty title={t('Нет данных за период')} />
                ) : (
                  <div className="table-wrap">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>{t('Сотрудник')}</th>
                          <th className="right">{t('Чеков')}</th>
                          <th className="right">{t('Выручка')}</th>
                          {showServices && <th className="right">{t('Услуг')}</th>}
                          {showServices && <th className="right">{t('К выплате')}</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {d.byStaff.map((s) => (
                          <tr key={s.id}>
                            <td>
                              <span className="row" style={{ gap: 8 }}>
                                <span className="dot" style={{ background: s.color }} />
                                {s.name}
                              </span>
                            </td>
                            <td className="right num">{s.orders}</td>
                            <td className="right num">{money(s.revenue, cur)}</td>
                            {showServices && <td className="right num">{s.services}</td>}
                            {showServices && (
                              <td className="right num" style={{ fontWeight: 600 }}>
                                {money(s.commission, cur)}
                                <div className="small faint">{t('{pct}% от {sum}', { pct: s.commissionPercent, sum: money(s.servicesRevenue, cur) })}</div>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className="panel">
                <div className="panel-head">
                  <h2 className="panel-title">{t('Что продаётся')}</h2>
                </div>
                {!d.topItems.length ? (
                  <Empty title={t('Нет продаж за период')} />
                ) : (
                  <div className="table-wrap">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>{t('Позиция')}</th>
                          <th className="right">{t('Продано')}</th>
                          <th className="right">{t('Выручка')}</th>
                          <th className="right">{t('Доля')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {d.topItems.map((tk) => (
                          <tr key={tk.kind + tk.name}>
                            <td>
                              {tk.name}
                              {tk.kind === 'service' && <span className="small faint"> {t('услуга')}</span>}
                            </td>
                            <td className="right num">{tk.qty}</td>
                            <td className="right num">{money(tk.revenue, cur)}</td>
                            <td className="right num muted">{d.revenue ? Math.round((tk.revenue / d.revenue) * 100) : 0}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>

            <div className="stack" style={{ gap: 20 }}>
              <section className="panel">
                <div className="panel-head">
                  <h2 className="panel-title">{t('Прибыль')}</h2>
                  <span className="spacer" />
                  <Link to="/expenses" className="small">
                    {t('Расходы')}
                  </Link>
                </div>
                {[
                  [t('Выручка'), d.profit.revenue, ''],
                  [t('Себестоимость товаров'), -d.profit.cogs, ''],
                  [t('Процент сотрудникам'), -d.profit.commissions, ''],
                  [t('Расходы'), -d.profit.expenses, ''],
                ].map(([label, v]) => (
                  <div className="sum-row" key={label as string} style={{ padding: '5px 0' }}>
                    <span className="muted">{label}</span>
                    <span className="num">{(v as number) < 0 ? '−' + money(-(v as number), cur) : money(Math.abs(v as number), cur)}</span>
                  </div>
                ))}
                <div className="sum-total" style={{ margin: '10px 0 0', borderTop: '1px dashed var(--line-strong)', paddingTop: 10 }}>
                  <span>{t('Чистая прибыль')}</span>
                  <b style={{ fontSize: 24, color: d.profit.profit < 0 ? 'var(--danger)' : undefined }}>
                    {d.profit.profit < 0 ? '−' + money(-d.profit.profit, cur) : money(d.profit.profit, cur)}
                  </b>
                </div>
                {d.profit.revenue > 0 && (
                  <div className="small muted">{t('Рентабельность {n}%', { n: Math.round((d.profit.profit / d.profit.revenue) * 100) })}</div>
                )}
              </section>

              <section className="panel">
                <div className="panel-head">
                  <h2 className="panel-title">{t('Способы оплаты')}</h2>
                </div>
                {d.byMethod.map((m) => (
                  <div className="hbar-row" key={m.method}>
                    <span>
                      {PAY_METHOD[m.method]} <span className="small faint">{m.count}</span>
                    </span>
                    <span className="small num muted">{money(m.revenue, cur)}</span>
                    <div className="hbar-track">
                      <div className="hbar-fill" style={{ width: `${(m.revenue / methodTotal) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </section>

              {gym && (
                <section className="panel">
                  <div className="panel-head">
                    <h2 className="panel-title">{t('Абонементы и посещения')}</h2>
                  </div>
                  {[
                    [t('Продано абонементов'), String(d.memberships.sold)],
                    [t('На сумму'), money(d.memberships.revenue, cur)],
                    [t('Посещений за период'), String(d.visits.total)],
                    [t('В среднем в день'), (d.visits.total / Math.max(1, d.byDay.length)).toFixed(1)],
                  ].map(([label, v]) => (
                    <div className="sum-row" key={label} style={{ padding: '6px 0' }}>
                      <span className="muted">{label}</span>
                      <span style={{ fontWeight: 600 }}>{v}</span>
                    </div>
                  ))}
                </section>
              )}

              {hourSpan.length > 0 && (
                <section className="panel">
                  <div className="panel-head">
                    <h2 className="panel-title">{t('Загрузка по часам')}</h2>
                  </div>
                  <BarChart
                    height={140}
                    format={(v) => String(v)}
                    data={hourSpan.map((h) => ({
                      label: String(h.hour),
                      value: h.orders,
                      tip: gym
                        ? `${h.hour}:00–${h.hour + 1}:00: ${tn(h.orders, 'visit')}`
                        : `${h.hour}:00–${h.hour + 1}:00: ${tn(h.orders, 'check')}, ${money(h.revenue, cur)}`,
                    }))}
                  />
                  <div className="small faint" style={{ marginTop: 8 }}>
                    {gym ? t('Посещения зала за период по часу прихода') : t('Количество чеков за период по часу оплаты')}
                  </div>
                </section>
              )}

              {b.modules.schedule && (
                <section className="panel">
                  <div className="panel-head">
                    <h2 className="panel-title">{t('Записи')}</h2>
                  </div>
                  {[
                    [t('Всего'), d.appointments.total],
                    [t('Состоялись и оплачены'), d.appointments.completed],
                    [t('Отменены'), d.appointments.cancelled],
                    [t('Клиент не пришёл'), d.appointments.noShow],
                    [t('Через онлайн-запись'), d.appointments.online],
                  ].map(([label, v]) => (
                    <div className="sum-row" key={label as string} style={{ padding: '6px 0' }}>
                      <span className="muted">{label}</span>
                      <span style={{ fontWeight: 600 }}>{v}</span>
                    </div>
                  ))}
                </section>
              )}
            </div>
          </div>
        </>
      )}
    </>
  );
}
