import { t } from '../i18n';
import { useMemo, useState } from 'react';
import { useAuth } from '../auth';
import { api, Client, fmtDuration, Item, money, Order, PAY_METHOD, Staff, Category } from '../lib';
import { ClientPicker, Empty, Icon, useAction, useLoad } from '../ui';
import { planSummary } from '../membership';
import { ShiftChip } from '../shift';

interface Line {
  item: Item;
  qty: number;
  staffId: number | null;
}

export default function Pos() {
  const { business, user } = useAuth();
  const b = business!;
  const cur = b.currency;
  const catalogQ = useLoad<{ categories: Category[]; items: Item[] }>('/catalog');
  const staffQ = useLoad<Staff[]>('/staff');
  const [cat, setCat] = useState<number | 'all'>('all');
  const [q, setQ] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  const [client, setClient] = useState<Client | null>(null);
  const [discount, setDiscount] = useState<number | null>(null);
  const [useBonus, setUseBonus] = useState(false);
  const [method, setMethod] = useState<'card' | 'cash' | 'transfer'>('card');
  const [type, setType] = useState<'takeaway' | 'dine_in'>('takeaway');
  const [table, setTable] = useState('');
  const [last, setLast] = useState<Order | null>(null);
  const { busy, run } = useAction();

  const items = (catalogQ.data?.items ?? []).filter((i) => i.active);
  const categories = (catalogQ.data?.categories ?? []).filter((c) => items.some((i) => i.categoryId === c.id));
  const masters = (staffQ.data ?? []).filter((s) => s.active && (s.bookable || s.role === 'staff'));
  const catOrder = (id: number | null) => {
    const i = (catalogQ.data?.categories ?? []).findIndex((c) => c.id === id);
    return i < 0 ? 999 : i;
  };
  const shown = items
    .filter((i) => (cat === 'all' || i.categoryId === cat) && (!q.trim() || i.name.toLowerCase().includes(q.trim().toLowerCase())))
    .sort((a, z) => catOrder(a.categoryId) - catOrder(z.categoryId));

  const add = (item: Item) => {
    setLast(null);
    setLines((ls) => {
      const ex = ls.find((l) => l.item.id === item.id);
      if (ex) return ls.map((l) => (l === ex ? { ...l, qty: l.qty + 1 } : l));
      return [...ls, { item, qty: 1, staffId: item.kind === 'service' ? (user!.bookable ? user!.id : null) : null }];
    });
  };
  const changeQty = (id: number, d: number) =>
    setLines((ls) => ls.map((l) => (l.item.id === id ? { ...l, qty: l.qty + d } : l)).filter((l) => l.qty > 0));

  const pct = discount ?? client?.discountPercent ?? 0;
  const subtotal = lines.reduce((s, l) => s + l.item.price * l.qty, 0);
  const discountSum = Math.round((subtotal * pct) / 100);
  const afterDiscount = subtotal - discountSum;
  const bonusAvail =
    b.modules.loyalty && client ? Math.min(client.bonusBalance, Math.floor((afterDiscount * b.bonusMaxPayPercent) / 100)) : 0;
  const bonus = useBonus ? bonusAvail : 0;
  const total = afterDiscount - bonus;
  const needsClient = !client && lines.some((l) => l.item.kind === 'membership');
  const inCart = useMemo(() => new Map(lines.map((l) => [l.item.id, l.qty])), [lines]);

  const reset = () => {
    setLines([]);
    setClient(null);
    setDiscount(null);
    setUseBonus(false);
    setTable('');
  };

  const submit = (pay: boolean) =>
    run(async () => {
      const order = await api<Order>('/orders', {
        body: {
          items: lines.map((l) => ({ itemId: l.item.id, qty: l.qty, staffId: l.staffId })),
          clientId: client?.id ?? null,
          type: b.modules.kitchen ? type : 'sale',
          table: type === 'dine_in' ? table : undefined,
          discountPercent: pct,
          pay: pay ? { method, bonusUsed: bonus || undefined } : undefined,
        },
      });
      setLast(order);
      reset();
      catalogQ.reload();
    }, pay ? t('Оплата проведена') : t('Заказ отправлен на кухню'));

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t('Касса')}</h1>
          <div style={{ marginTop: 8 }}>
            <ShiftChip />
          </div>
        </div>
        <div className="page-actions" style={{ flex: '1 1 260px', maxWidth: 360 }}>
          <div className="picker" style={{ width: '100%' }}>
            <input className="input" placeholder={t('Поиск по названию')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('Поиск позиции')} />
          </div>
        </div>
      </div>

      <div className="pos">
        <div>
          <div className="chips">
            <button className={'chip' + (cat === 'all' ? ' on' : '')} onClick={() => setCat('all')}>
              {t('Все')}
            </button>
            {categories.map((c) => (
              <button key={c.id} className={'chip' + (cat === c.id ? ' on' : '')} onClick={() => setCat(c.id)}>
                {c.name}
              </button>
            ))}
          </div>
          {!catalogQ.loading && !shown.length ? (
            <div className="panel" style={{ marginTop: 16 }}>
              <Empty title={items.length ? t('Ничего не нашли') : t('Каталог пуст')}>
                {items.length ? t('Попробуйте другое название.') : t('Добавьте услуги и товары в разделе каталога.')}
              </Empty>
            </div>
          ) : (
            <div className="tiles">
              {shown.map((i) => {
                const out = i.kind === 'product' && i.stock !== null && i.stock <= 0;
                return (
                  <button key={i.id} className={'tile' + (out ? ' out' : '')} onClick={() => add(i)} disabled={out}>
                    {inCart.get(i.id) && <span className="tile-in">{inCart.get(i.id)}</span>}
                    <span className="tile-name">{i.name}</span>
                    <span className="tile-meta">
                      <span className="tile-price">{money(i.price, cur)}</span>
                      <span className="small faint">
                        {i.kind === 'service' ? fmtDuration(i.duration) : i.kind === 'membership' ? planSummary(i) : i.stock !== null ? (out ? t('нет') : t('{n} шт.', { n: i.stock })) : ''}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="receipt-wrap">
          <div className="receipt">
            <div className="row">
              <span className="receipt-title">{t('Чек')}</span>
              <span className="spacer" />
              {lines.length > 0 && (
                <button className="btn btn-ghost btn-sm" onClick={reset}>
                  {t('Очистить')}
                </button>
              )}
            </div>
            <hr className="rule" />
            <ClientPicker value={client} onChange={(c) => (setClient(c), setUseBonus(false))} currency={cur} />

            {b.modules.kitchen && (
              <div className="row" style={{ marginTop: 12 }}>
                <div className="seg">
                  <button className={type === 'takeaway' ? 'on' : ''} onClick={() => setType('takeaway')}>
                    {t('С собой')}
                  </button>
                  <button className={type === 'dine_in' ? 'on' : ''} onClick={() => setType('dine_in')}>
                    {t('В зале')}
                  </button>
                </div>
                {type === 'dine_in' && (
                  <input className="input" style={{ width: 100, height: 38 }} placeholder={t('Стол')} value={table} onChange={(e) => setTable(e.target.value)} aria-label={t('Номер стола')} />
                )}
              </div>
            )}

            <hr className="rule" />
            {!lines.length ? (
              last ? (
                <div className="empty" style={{ padding: '18px 0' }}>
                  <div className="empty-title">
                    {last.paymentStatus === 'paid' ? t('Заказ №{n} оплачен', { n: last.number }) : t('Заказ №{n} принят', { n: last.number })}
                  </div>
                  {money(last.total, cur)}
                  {last.bonusEarned > 0 && <div className="small">{t('Начислено бонусов:')} {money(last.bonusEarned, cur)}</div>}
                </div>
              ) : (
                <div className="empty" style={{ padding: '18px 0' }}>
                  {t('Нажмите на позицию слева, чтобы добавить её в чек')}
                </div>
              )
            ) : (
              lines.map((l) => (
                <div className="line" key={l.item.id}>
                  <span className="line-name">{l.item.name}</span>
                  <span className="line-sum">{money(l.item.price * l.qty, cur)}</span>
                  <div className="row" style={{ gridColumn: '1 / -1', gap: 8 }}>
                    <div className="qty">
                      <button onClick={() => changeQty(l.item.id, -1)} aria-label={t('Меньше')}>
                        −
                      </button>
                      <span>{l.qty}</span>
                      <button onClick={() => changeQty(l.item.id, 1)} aria-label={t('Больше')}>
                        +
                      </button>
                    </div>
                    <span className="small faint">× {money(l.item.price, cur)}</span>
                    {l.item.kind === 'service' && masters.length > 0 && (
                      <select
                        className="input"
                        style={{ height: 28, fontSize: 13, marginLeft: 'auto', width: 'auto', padding: '0 6px' }}
                        value={l.staffId ?? ''}
                        onChange={(e) =>
                          setLines((ls) => ls.map((x) => (x === l ? { ...x, staffId: e.target.value ? Number(e.target.value) : null } : x)))
                        }
                        aria-label={t('Мастер')}
                      >
                        <option value="">{t('Мастер')}</option>
                        {masters.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
              ))
            )}

            {lines.length > 0 && (
              <>
                <hr className="rule" />
                <div className="sum-row">
                  <span className="muted">{t('Сумма')}</span>
                  <span>{money(subtotal, cur)}</span>
                </div>
                <div className="sum-row" style={{ alignItems: 'center' }}>
                  <span className="muted">
                    {t('Скидка')}{' '}
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={pct}
                      onChange={(e) => setDiscount(Math.min(100, Math.max(0, Number(e.target.value))))}
                      style={{ width: 52, border: '1px solid var(--line-strong)', borderRadius: 4, padding: '1px 4px' }}
                      aria-label={t('Скидка в процентах')}
                    />{' '}
                    %
                  </span>
                  <span>{discountSum ? '−' + money(discountSum, cur) : '—'}</span>
                </div>
                {bonusAvail > 0 && (
                  <label className="sum-row check" style={{ alignItems: 'center' }}>
                    <span className="row" style={{ gap: 8 }}>
                      <input type="checkbox" checked={useBonus} onChange={(e) => setUseBonus(e.target.checked)} />
                      <span className="muted">{t('Списать бонусы')}</span>
                    </span>
                    <span>{useBonus ? '−' + money(bonus, cur) : <span className="faint">{t('до {sum}', { sum: money(bonusAvail, cur) })}</span>}</span>
                  </label>
                )}
                <div className="sum-total">
                  <span className="muted">{t('К оплате')}</span>
                  <b>{money(total, cur)}</b>
                </div>
                <div className="methods">
                  {(['card', 'cash', 'transfer'] as const).map((m) => (
                    <button key={m} className={method === m ? 'on' : ''} onClick={() => setMethod(m)}>
                      {PAY_METHOD[m]}
                    </button>
                  ))}
                </div>
                {needsClient && <div className="alert" style={{ marginBottom: 8 }}>{t('Абонемент продаётся только клиенту — выберите клиента')}</div>}
                <button className="btn btn-primary btn-lg btn-block" onClick={() => submit(true)} disabled={busy || needsClient}>
                  <Icon name="check" size={18} /> {t('Принять оплату')}
                </button>
                {b.modules.kitchen && type === 'dine_in' && (
                  <button className="btn btn-block" style={{ marginTop: 8 }} onClick={() => submit(false)} disabled={busy}>
                    {t('На кухню, оплата позже')}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
