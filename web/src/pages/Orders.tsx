import { t } from '../i18n';
import { useEffect, useState } from 'react';
import { useAuth } from '../auth';
import { addDays, api, fmtDate, money, Order, ORDER_STATUS, OrderStatus, PAY_METHOD, todayIn } from '../lib';
import { Empty, ExportButton, Modal, useAction, useLoad } from '../ui';

const COLS: { status: OrderStatus; title: string; next?: OrderStatus; action?: string }[] = [
  { status: 'new', title: 'Новые', next: 'preparing', action: 'Начать готовить' },
  { status: 'preparing', title: 'Готовятся', next: 'ready', action: 'Готово' },
  { status: 'ready', title: 'Готовы к выдаче', next: 'completed', action: 'Выдать' },
];

function minutesSince(o: Order) {
  return Math.max(0, Math.round((Date.now() - new Date(o.createdAt).getTime()) / 60000));
}

export default function Orders() {
  const { business, isManager } = useAuth();
  const b = business!;
  const today = todayIn(b.timezone);
  const [from, setFrom] = useState(addDays(today, -6));
  const [to, setTo] = useState(today);
  const [open, setOpen] = useState<Order | null>(null);
  const active = useLoad<Order[]>(b.modules.kitchen ? '/orders?active=1&limit=200' : null);
  const history = useLoad<Order[]>(`/orders?from=${from}&to=${to}&limit=300`);
  const { run } = useAction();
  const [, tick] = useState(0);

  useEffect(() => {
    if (!b.modules.kitchen) return;
    const tk = setInterval(() => {
      active.reload();
      tick((x) => x + 1);
    }, 15000);
    return () => clearInterval(tk);
  }, [b.modules.kitchen]);

  const move = (o: Order, status: OrderStatus) =>
    run(async () => {
      await api(`/orders/${o.id}/status`, { method: 'PATCH', body: { status } });
      active.reload();
      history.reload();
    });

  const refresh = () => {
    setOpen(null);
    active.reload();
    history.reload();
  };

  const orders = history.data ?? [];
  const paid = orders.filter((o) => o.paymentStatus === 'paid');

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{b.modules.kitchen ? t('Заказы') : t('Чеки')}</h1>
          {b.modules.kitchen && <div className="page-sub">{t('Доска обновляется сама каждые 15 секунд')}</div>}
        </div>
      </div>

      {b.modules.kitchen && (
        <div className="board">
          {COLS.map((col) => {
            const list = (active.data ?? []).filter((o) => o.status === col.status).sort((a, z) => a.id - z.id);
            return (
              <div className="board-col" key={col.status}>
                <div className="board-col-head">
                  {t(col.title)}
                  <span className="badge plain">{list.length}</span>
                </div>
                {list.map((o) => {
                  const age = minutesSince(o);
                  return (
                    <div className={'ticket ' + o.status} key={o.id}>
                      <div className="row">
                        <span className="ticket-num">№{o.number}</span>
                        <span className="small muted">{o.type === 'dine_in' ? (o.table ? t('стол {n}', { n: o.table }) : t('в зале')) : t('с собой')}</span>
                        <span className="spacer" />
                        <span className={'age' + (age >= 15 && o.status !== 'ready' ? ' late' : '')}>{t('{n} мин', { n: age })}</span>
                      </div>
                      <ul>
                        {o.items.map((i) => (
                          <li key={i.id}>
                            <b>{i.qty}×</b> {i.name}
                          </li>
                        ))}
                      </ul>
                      {o.comment && <div className="small muted" style={{ marginBottom: 8 }}>{o.comment}</div>}
                      <div className="row">
                        {o.paymentStatus === 'unpaid' ? (
                          <button className="btn btn-sm" onClick={() => setOpen(o)}>
                            {t('Оплатить')} {money(o.total, b.currency)}
                          </button>
                        ) : (
                          <span className="small" style={{ color: 'var(--st-completed)', fontWeight: 600 }}>
                            {t('Оплачен')}
                          </span>
                        )}
                        <span className="spacer" />
                        {col.next && (
                          <button
                            className={'btn btn-sm ' + (col.status === 'ready' ? 'btn-primary' : '')}
                            onClick={() => move(o, col.next!)}
                            disabled={col.next === 'completed' && o.paymentStatus === 'unpaid'}
                            title={col.next === 'completed' && o.paymentStatus === 'unpaid' ? t('Сначала примите оплату') : undefined}
                          >
                            {t(col.action)}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {!list.length && <div className="small faint" style={{ padding: '4px 6px' }}>{t('Пусто')}</div>}
              </div>
            );
          })}
        </div>
      )}

      <section className="panel">
        <div className="panel-head row-wrap">
          <h2 className="panel-title">{t('История')}</h2>
          <span className="small muted">
            {t('{n} оплачено на {sum}', { n: paid.length, sum: money(paid.reduce((s, o) => s + o.total, 0), b.currency) })}
          </span>
          <span className="spacer" />
          <input type="date" className="input" style={{ width: 150 }} value={from} onChange={(e) => setFrom(e.target.value)} aria-label={t('С даты')} />
          <span className="faint">—</span>
          <input type="date" className="input" style={{ width: 150 }} value={to} onChange={(e) => setTo(e.target.value)} aria-label={t('По дату')} />
          {isManager && <ExportButton path={`/export/orders?from=${from}&to=${to}`} filename={`receipts_${from}_${to}.csv`} />}
        </div>
        {!orders.length ? (
          <Empty title={t('За этот период заказов нет')} />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>№</th>
                  <th>{t('Дата')}</th>
                  <th>{t('Состав')}</th>
                  <th>{t('Клиент')}</th>
                  <th>{t('Оплата')}</th>
                  <th className="right">{t('Сумма')}</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} className="clickable" onClick={() => setOpen(o)}>
                    <td className="num" style={{ fontWeight: 600 }}>
                      {o.number}
                    </td>
                    <td className="small">
                      {fmtDate(o.localDate)}
                      {o.paidAt && <span className="faint"> {o.paidAt.slice(11, 16)}</span>}
                    </td>
                    <td style={{ maxWidth: 320 }}>
                      <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {o.items.map((i) => (i.qty > 1 ? `${i.name} ×${i.qty}` : i.name)).join(', ')}
                      </div>
                    </td>
                    <td className="small">{o.client?.name ?? <span className="faint">—</span>}</td>
                    <td>
                      {o.paymentStatus === 'paid' ? (
                        <span className="small">{PAY_METHOD[o.paymentMethod!]}</span>
                      ) : o.paymentStatus === 'refunded' ? (
                        <span className="badge st-no_show">{t('Возврат')}</span>
                      ) : o.status === 'cancelled' ? (
                        <span className="badge st-cancelled">{t('Отменён')}</span>
                      ) : (
                        <span className="badge st-pending">{t('Не оплачен')}</span>
                      )}
                    </td>
                    <td className="right num" style={{ fontWeight: 600, textDecoration: o.paymentStatus === 'refunded' ? 'line-through' : undefined }}>
                      {money(o.total, b.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {open && <OrderModal order={open} onClose={() => setOpen(null)} onChanged={refresh} />}
    </>
  );
}

export function OrderModal({ order, onClose, onChanged }: { order: Order; onClose: () => void; onChanged: () => void }) {
  const { business, isManager } = useAuth();
  const cur = business!.currency;
  const [method, setMethod] = useState<'card' | 'cash' | 'transfer'>('card');
  const { busy, run } = useAction();
  const o = order;

  const pay = () =>
    run(async () => {
      await api(`/orders/${o.id}/pay`, { body: { method } });
      onChanged();
    }, t('Оплата проведена'));
  const refund = () =>
    run(async () => {
      if (!confirm(t('Оформить возврат {sum}? Бонусы и остатки вернутся.', { sum: money(o.total, cur) }))) return;
      await api(`/orders/${o.id}/refund`, { body: {} });
      onChanged();
    }, t('Возврат оформлен'));
  const cancel = () =>
    run(async () => {
      await api(`/orders/${o.id}/status`, { method: 'PATCH', body: { status: 'cancelled' } });
      onChanged();
    }, t('Заказ отменён'));

  return (
    <Modal
      title={t('Заказ №{n}', { n: o.number })}
      onClose={onClose}
      footer={
        o.paymentStatus === 'unpaid' && o.status !== 'cancelled' ? (
          <>
            <button className="btn btn-ghost btn-danger" onClick={cancel} disabled={busy} style={{ marginRight: 'auto' }}>
              {t('Отменить заказ')}
            </button>
            <button className="btn btn-primary" onClick={pay} disabled={busy}>
              {t('Принять')} {money(o.total, cur)}
            </button>
          </>
        ) : o.paymentStatus === 'paid' && isManager ? (
          <button className="btn btn-danger" onClick={refund} disabled={busy}>
            {t('Оформить возврат')}
          </button>
        ) : (
          <button className="btn" onClick={onClose}>
            {t('Закрыть')}
          </button>
        )
      }
    >
      <div className="stack" style={{ gap: 6 }}>
        <div className="row small muted row-wrap">
          <span>{fmtDate(o.localDate)}</span>
          {o.paidAt && <span>{o.paidAt.slice(11, 16)}</span>}
          <span className="badge plain">{ORDER_STATUS[o.status]}</span>
          {o.staff && <span>{t('оформил {name}', { name: o.staff.name })}</span>}
          {o.client && <span>{t('клиент {name}', { name: o.client.name })}</span>}
        </div>
        <hr className="rule" />
        {o.items.map((i) => (
          <div className="sum-row" key={i.id}>
            <span>
              {i.name} {i.qty > 1 && <span className="faint">× {i.qty}</span>}
            </span>
            <span>{money(i.price * i.qty, cur)}</span>
          </div>
        ))}
        <hr className="rule" />
        {o.discount > 0 && (
          <div className="sum-row muted">
            <span>{t('Скидка')}</span>
            <span>−{money(o.discount, cur)}</span>
          </div>
        )}
        {o.bonusUsed > 0 && (
          <div className="sum-row muted">
            <span>{t('Оплачено бонусами')}</span>
            <span>−{money(o.bonusUsed, cur)}</span>
          </div>
        )}
        <div className="sum-total" style={{ margin: '6px 0' }}>
          <span>{t('Итого')}</span>
          <b style={{ fontSize: 24 }}>{money(o.total, cur)}</b>
        </div>
        {o.paymentStatus === 'paid' && (
          <div className="small muted">
            {t('Оплачено:')} {PAY_METHOD[o.paymentMethod!]}
            {o.bonusEarned > 0 && <>, {t('начислено бонусов {sum}', { sum: money(o.bonusEarned, cur) })}</>}
          </div>
        )}
        {o.paymentStatus === 'refunded' && <div className="alert">{t('По заказу оформлен возврат')}</div>}
        {o.paymentStatus === 'unpaid' && o.status !== 'cancelled' && (
          <div className="methods" style={{ marginTop: 8 }}>
            {(['card', 'cash', 'transfer'] as const).map((m) => (
              <button key={m} className={method === m ? 'on' : ''} onClick={() => setMethod(m)}>
                {PAY_METHOD[m]}
              </button>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}

