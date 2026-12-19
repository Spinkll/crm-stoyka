import { t, tn } from '../i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../auth';
import {
  addDays,
  api,
  Appointment,
  Client,
  fmtDateLong,
  fmtDuration,
  fmtPhone,
  fromKop,
  hhmm,
  Item,
  money,
  nowMinutesIn,
  PAY_METHOD,
  Staff,
  staffHours,
  todayIn,
  toKop,
  toMin,
  weekday,
} from '../lib';
import { Avatar, ClientPicker, Empty, Field, Icon, Modal, StatusBadge, useAction, useLoad } from '../ui';

const PPM = 1.6; // пикселей на минуту

export default function Schedule() {
  const { business } = useAuth();
  const b = business!;
  const today = todayIn(b.timezone);
  const [date, setDate] = useState(today);
  const [edit, setEdit] = useState<Partial<Appointment> | null>(null);
  const [now, setNow] = useState(nowMinutesIn(b.timezone));
  const scroller = useRef<HTMLDivElement>(null);

  const staffQ = useLoad<Staff[]>('/staff');
  const catalogQ = useLoad<{ items: Item[] }>('/catalog');
  const apptQ = useLoad<Appointment[]>(`/appointments?from=${date}&to=${date}`);

  const staff = (staffQ.data ?? []).filter((s) => s.active && s.bookable);
  const services = (catalogQ.data?.items ?? []).filter((i) => i.kind === 'service' && i.active);
  const appts = apptQ.data ?? [];

  const hours = b.workHours[weekday(date)];
  const dayOff = hours.off;
  // диапазон сетки: от самого раннего начала до самого позднего конца среди заведения и мастеров
  const ranges = [dayOff ? null : { open: toMin(hours.open), close: toMin(hours.close) }, ...staff.map((s) => staffHours(b, s, date))].filter(Boolean);
  const open = Math.floor(Math.min(...(ranges.length ? ranges.map((r) => r!.open) : [9 * 60])) / 60) * 60;
  const close = Math.ceil(Math.max(...(ranges.length ? ranges.map((r) => r!.close) : [20 * 60])) / 60) * 60;
  const height = (close - open) * PPM;

  useEffect(() => {
    const tk = setInterval(() => setNow(nowMinutesIn(b.timezone)), 60000);
    return () => clearInterval(tk);
  }, [b.timezone]);

  // прокрутить к текущему времени
  useEffect(() => {
    if (date === today && scroller.current) scroller.current.scrollTop = Math.max(0, (now - open - 60) * PPM);
  }, [date, staff.length]);

  const onColClick = (e: React.MouseEvent<HTMLDivElement>, s: Staff) => {
    if ((e.target as HTMLElement).closest('.appt')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const minute = open + (e.clientY - rect.top) / PPM;
    const start = Math.floor(minute / b.slotStep) * b.slotStep;
    setEdit({ staffId: s.id, date, start, status: 'confirmed' });
  };

  const stats = useMemo(() => {
    const live = appts.filter((a) => a.status !== 'cancelled' && a.status !== 'no_show');
    return { count: live.length, sum: live.reduce((s, a) => s + a.price, 0) };
  }, [appts]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t('Расписание')}</h1>
          <div className="page-sub">
            {t('{appts} на сумму {sum}', { appts: tn(stats.count, 'appointment'), sum: money(stats.sum, b.currency) })}
          </div>
        </div>
        <div className="page-actions">
          <button className="btn btn-primary" onClick={() => setEdit({ date, status: 'confirmed', staffId: staff[0]?.id })} disabled={!staff.length}>
            <Icon name="plus" size={18} /> {t('Новая запись')}
          </button>
        </div>
      </div>

      <div className="sched-bar">
        <button className="btn icon-btn" onClick={() => setDate(addDays(date, -1))} aria-label={t('Предыдущий день')}>
          <Icon name="left" />
        </button>
        <button className="btn icon-btn" onClick={() => setDate(addDays(date, 1))} aria-label={t('Следующий день')}>
          <Icon name="right" />
        </button>
        <span className="sched-date">{fmtDateLong(date)}</span>
        {date !== today && (
          <button className="btn btn-sm" onClick={() => setDate(today)}>
            {t('Сегодня')}
          </button>
        )}
        <span className="spacer" />
        {dayOff && <span className="badge st-cancelled">{t('Выходной по графику')}</span>}
        <input type="date" className="input" style={{ width: 160 }} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label={t('Выбрать дату')} />
      </div>

      {!staffQ.loading && !staff.length ? (
        <div className="panel">
          <Empty title={t('Нет мастеров в расписании')}>
            {t('Добавьте сотрудника в разделе «Персонал» и включите ему «Принимает записи».')}
          </Empty>
        </div>
      ) : (
        <div className="sched" ref={scroller}>
          <div className="sched-grid" style={{ gridTemplateColumns: `56px repeat(${staff.length}, minmax(180px, 1fr))` }}>
            <div className="sched-corner" />
            {staff.map((s) => {
              const mine = appts.filter((a) => a.staffId === s.id && a.status !== 'cancelled' && a.status !== 'no_show');
              return (
                <div className="sched-head" key={s.id}>
                  <Avatar name={s.name} color={s.color} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>{s.name}</div>
                    <div className="small faint">
                      {(() => {
                        const h = staffHours(b, s, date);
                        return h ? `${hhmm(h.open)}–${hhmm(h.close)}, ${tn(mine.length, 'appointment')}` : t('выходной');
                      })()}
                    </div>
                  </div>
                </div>
              );
            })}

            <div className="sched-gutter" style={{ height }}>
              {Array.from({ length: (close - open) / 60 + 1 }, (_, i) => (
                <div key={i} style={{ top: i * 60 * PPM, transform: i === 0 ? 'translateY(4px)' : undefined }}>
                  {i * 60 + open < close ? hhmm(open + i * 60) : ''}
                </div>
              ))}
            </div>
            {staff.map((s) => (
              <div className="sched-col" key={s.id} style={{ height }} onClick={(e) => onColClick(e, s)}>
                {Array.from({ length: (close - open) / 60 }, (_, i) => (
                  <div key={i}>
                    <div className="hour" style={{ top: i * 60 * PPM }} />
                    <div className="half" style={{ top: (i * 60 + 30) * PPM }} />
                  </div>
                ))}
                {(() => {
                  // нерабочее время мастера — затенено
                  const h = staffHours(b, s, date);
                  if (!h) return <div className="sched-off" style={{ top: 0, height }} />;
                  return (
                    <>
                      {h.open > open && <div className="sched-off" style={{ top: 0, height: (h.open - open) * PPM }} />}
                      {h.close < close && <div className="sched-off" style={{ top: (h.close - open) * PPM, height: (close - h.close) * PPM }} />}
                    </>
                  );
                })()}
                {appts
                  .filter((a) => a.staffId === s.id)
                  .map((a) => (
                    <button
                      key={a.id}
                      className={'appt s-' + a.status}
                      style={{
                        top: (a.start - open) * PPM + 1,
                        height: Math.max(a.duration * PPM - 2, 26),
                        background: tint(s.color, 0.14),
                        borderColor: tint(s.color, 0.45),
                        borderLeftColor: s.color,
                      }}
                      onClick={() => setEdit(a)}
                      title={`${hhmm(a.start)}–${hhmm(a.start + a.duration)} ${a.client?.name ?? ''}, ${a.service?.name ?? ''}`}
                    >
                      <div className="appt-client">
                        <span className="appt-time">{hhmm(a.start)}</span> {a.client?.name ?? t('Без клиента')}
                      </div>
                      <div className="appt-svc">{a.service?.name}</div>
                      {a.duration >= 50 && <div className="appt-svc faint">{t('до {time}', { time: hhmm(a.start + a.duration) })}</div>}
                      {a.status === 'completed' && (
                        <span className="appt-flag" style={{ color: 'var(--st-completed)' }}>
                          <Icon name="check" size={14} />
                        </span>
                      )}
                      {a.status === 'pending' && (
                        <span className="appt-flag" style={{ color: 'var(--st-pending)' }} title={t('Ожидает подтверждения')}>
                          {a.source === 'online' ? t('онлайн') : '?'}
                        </span>
                      )}
                    </button>
                  ))}
                {date === today && now >= open && now <= close && <div className="now-line" style={{ top: (now - open) * PPM }} />}
              </div>
            ))}
          </div>
        </div>
      )}

      {edit && (
        <AppointmentModal
          initial={edit}
          staff={staff}
          services={services}
          onClose={() => setEdit(null)}
          onSaved={() => {
            setEdit(null);
            apptQ.reload();
          }}
        />
      )}
    </>
  );
}

function tint(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255,
    g = (n >> 8) & 255,
    bl = n & 255;
  const mix = (c: number) => Math.round(c * alpha + 255 * (1 - alpha));
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(bl)})`;
}

function AppointmentModal({
  initial,
  staff,
  services,
  onClose,
  onSaved,
}: {
  initial: Partial<Appointment>;
  staff: Staff[];
  services: Item[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { business } = useAuth();
  const b = business!;
  const isNew = !initial.id;
  const [client, setClient] = useState<Client | null>(initial.client ?? null);
  const [f, setF] = useState({
    staffId: initial.staffId ?? staff[0]?.id,
    serviceId: initial.serviceId ?? undefined,
    date: initial.date!,
    start: initial.start ?? toMin(b.workHours[weekday(initial.date!)].open),
    duration: initial.duration ?? 0,
    price: initial.price !== undefined ? fromKop(initial.price) : '',
    comment: initial.comment ?? '',
  });
  const [paying, setPaying] = useState(false);
  const { busy, run } = useAction();
  const locked = initial.status === 'completed';
  const set = (k: keyof typeof f, v: any) => setF((s) => ({ ...s, [k]: v }));

  const master = staff.find((s) => s.id === f.staffId);
  const available = services.filter((s) => !master?.serviceIds?.length || master.serviceIds.includes(s.id));

  const pickService = (id: number) => {
    const svc = services.find((s) => s.id === id);
    setF((s) => ({ ...s, serviceId: id, duration: svc?.duration || 30, price: svc ? fromKop(svc.price) : s.price }));
  };

  const times = useMemo(() => {
    const out: number[] = [];
    for (let tk = 6 * 60; tk < 23 * 60; tk += b.slotStep) out.push(tk);
    if (!out.includes(f.start)) out.push(f.start);
    return out.sort((a, z) => a - z);
  }, [b.slotStep, f.start]);

  const save = (status?: string) =>
    run(async () => {
      const body: any = {
        clientId: client?.id ?? null,
        staffId: f.staffId,
        serviceId: f.serviceId,
        date: f.date,
        start: f.start,
        duration: f.duration || undefined,
        price: f.price !== '' ? toKop(f.price) : undefined,
        comment: f.comment,
      };
      if (status) body.status = status;
      if (isNew) await api('/appointments', { body });
      else await api(`/appointments/${initial.id}`, { method: 'PATCH', body });
      onSaved();
    }, isNew ? t('Запись создана') : t('Запись сохранена'));

  const setStatus = (status: string, msg: string) =>
    run(async () => {
      await api(`/appointments/${initial.id}`, { method: 'PATCH', body: { status } });
      onSaved();
    }, msg);

  const remove = () =>
    run(async () => {
      if (!confirm(t('Удалить запись без следа в истории?'))) return;
      await api(`/appointments/${initial.id}`, { method: 'DELETE' });
      onSaved();
    }, t('Запись удалена'));

  if (paying) {
    return (
      <CompleteModal
        appt={{ ...(initial as Appointment), client, price: toKop(f.price) }}
        onClose={() => setPaying(false)}
        onDone={onSaved}
      />
    );
  }

  const canPay = !isNew && !locked && initial.status !== 'cancelled' && initial.status !== 'no_show';

  return (
    <Modal
      title={isNew ? t('Новая запись') : t('Запись на {time}', { time: hhmm(initial.start!) })}
      onClose={onClose}
      footer={
        locked ? (
          <button className="btn" onClick={onClose}>
            {t('Закрыть')}
          </button>
        ) : (
          <>
            {!isNew && (
              <button className="btn btn-ghost btn-danger" onClick={remove} disabled={busy} style={{ marginRight: 'auto' }}>
                {t('Удалить')}
              </button>
            )}
            <button className="btn" onClick={() => save()} disabled={busy || !f.serviceId || !f.staffId}>
              {isNew ? t('Создать запись') : t('Сохранить')}
            </button>
            {canPay && (
              <button className="btn btn-primary" onClick={() => setPaying(true)} disabled={busy}>
                {t('Оплатить')} {f.price ? money(toKop(f.price), b.currency) : ''}
              </button>
            )}
          </>
        )
      }
    >
      <div className="stack">
        {!isNew && (
          <div className="row row-wrap">
            <StatusBadge status={initial.status!} />
            {initial.source === 'online' && <span className="badge plain">{t('Онлайн-запись')}</span>}
            <span className="spacer" />
            {initial.status === 'pending' && (
              <button className="btn btn-sm" onClick={() => setStatus('confirmed', t('Запись подтверждена'))} disabled={busy}>
                <Icon name="check" size={16} /> {t('Подтвердить')}
              </button>
            )}
            {canPay && (
              <>
                <button className="btn btn-sm btn-ghost" onClick={() => setStatus('no_show', t('Отмечено: клиент не пришёл'))} disabled={busy}>
                  {t('Не пришёл')}
                </button>
                <button className="btn btn-sm btn-ghost btn-danger" onClick={() => setStatus('cancelled', t('Запись отменена'))} disabled={busy}>
                  {t('Отменить')}
                </button>
              </>
            )}
            {(initial.status === 'cancelled' || initial.status === 'no_show') && (
              <button className="btn btn-sm" onClick={() => setStatus('confirmed', t('Запись восстановлена'))} disabled={busy}>
                {t('Восстановить')}
              </button>
            )}
          </div>
        )}

        <div className="field">
          <span>{t('Клиент')}</span>
          {locked ? (
            <div>{client?.name ?? t('Без клиента')}</div>
          ) : (
            <ClientPicker value={client} onChange={setClient} currency={b.currency} />
          )}
          {client?.notes && <small>{t('Заметка:')} {client.notes}</small>}
        </div>

        <div className="grid-2">
          <Field label={t('Мастер')}>
            <select className="input" value={f.staffId} onChange={(e) => set('staffId', Number(e.target.value))} disabled={locked}>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('Услуга')}>
            <select className="input" value={f.serviceId ?? ''} onChange={(e) => pickService(Number(e.target.value))} disabled={locked}>
              <option value="" disabled>
                {t('Выберите услугу')}
              </option>
              {available.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}, {fmtDuration(s.duration)}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="grid-3">
          <Field label={t('Дата')}>
            <input type="date" className="input" value={f.date} onChange={(e) => set('date', e.target.value)} disabled={locked} />
          </Field>
          <Field label={t('Время')}>
            <select className="input" value={f.start} onChange={(e) => set('start', Number(e.target.value))} disabled={locked}>
              {times.map((tk) => (
                <option key={tk} value={tk}>
                  {hhmm(tk)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('Длительность, мин')}>
            <input type="number" className="input" min={5} step={5} value={f.duration || ''} onChange={(e) => set('duration', Number(e.target.value))} disabled={locked} />
          </Field>
        </div>

        <div className="grid-2">
          <Field label={t('Стоимость, {unit}', { unit: b.currency === 'UAH' ? '₴' : b.currency })}>
            <input className="input" inputMode="decimal" value={f.price} onChange={(e) => set('price', e.target.value)} disabled={locked} />
          </Field>
          <Field label={t('Комментарий')}>
            <input className="input" value={f.comment} onChange={(e) => set('comment', e.target.value)} disabled={locked} placeholder={t('Пожелания клиента')} />
          </Field>
        </div>
      </div>
    </Modal>
  );
}

/** Оплата записи: способ, скидка, бонусы, доп. товары */
function CompleteModal({ appt, onClose, onDone }: { appt: Appointment; onClose: () => void; onDone: () => void }) {
  const { business } = useAuth();
  const b = business!;
  const [method, setMethod] = useState<'card' | 'cash' | 'transfer'>('card');
  const [discount, setDiscount] = useState(appt.client?.discountPercent ?? 0);
  const [useBonus, setUseBonus] = useState(false);
  const [extra, setExtra] = useState<{ item: Item; qty: number }[]>([]);
  const catalogQ = useLoad<{ items: Item[] }>('/catalog');
  const products = (catalogQ.data?.items ?? []).filter((i) => i.kind === 'product' && i.active);
  const { busy, run } = useAction();

  const subtotal = appt.price + extra.reduce((s, e) => s + e.item.price * e.qty, 0);
  const afterDiscount = subtotal - Math.round((subtotal * discount) / 100);
  const bonusAvail = b.modules.loyalty && appt.client ? Math.min(appt.client.bonusBalance, Math.floor((afterDiscount * b.bonusMaxPayPercent) / 100)) : 0;
  const bonus = useBonus ? bonusAvail : 0;
  const total = afterDiscount - bonus;

  const pay = () =>
    run(async () => {
      await api(`/appointments/${appt.id}/complete`, {
        body: {
          method,
          discountPercent: discount,
          bonusUsed: bonus || undefined,
          extra: extra.map((e) => ({ itemId: e.item.id, qty: e.qty })),
        },
      });
      onDone();
    }, t('Оплачено {sum}', { sum: money(total, b.currency) }));

  return (
    <Modal
      title={t('Оплата записи')}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            {t('Назад')}
          </button>
          <button className="btn btn-primary btn-lg" onClick={pay} disabled={busy}>
            {t('Принять')} {money(total, b.currency)}
          </button>
        </>
      }
    >
      <div className="stack">
        <div className="line" style={{ padding: 0 }}>
          <div>
            <div className="line-name">{appt.service?.name}</div>
            <div className="small muted">{appt.client?.name ?? t('Без клиента')}</div>
          </div>
          <div className="line-sum">{money(appt.price, b.currency)}</div>
        </div>
        {extra.map((e, i) => (
          <div className="line" style={{ padding: 0 }} key={e.item.id}>
            <div className="row">
              <span className="line-name">{e.item.name}</span>
              <div className="qty">
                <button onClick={() => setExtra((x) => x.map((y, j) => (j === i ? { ...y, qty: y.qty - 1 } : y)).filter((y) => y.qty > 0))} aria-label={t('Меньше')}>
                  −
                </button>
                <span>{e.qty}</span>
                <button onClick={() => setExtra((x) => x.map((y, j) => (j === i ? { ...y, qty: y.qty + 1 } : y)))} aria-label={t('Больше')}>
                  +
                </button>
              </div>
            </div>
            <div className="line-sum">{money(e.item.price * e.qty, b.currency)}</div>
          </div>
        ))}
        {products.length > 0 && (
          <Field label={t('Добавить товар в чек')}>
            <select
              className="input"
              value=""
              onChange={(e) => {
                const it = products.find((p) => p.id === Number(e.target.value));
                if (it) setExtra((x) => (x.some((y) => y.item.id === it.id) ? x : [...x, { item: it, qty: 1 }]));
              }}
            >
              <option value="">{t('Выберите товар')}</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}, {money(p.price, b.currency)}
                </option>
              ))}
            </select>
          </Field>
        )}
        <hr className="rule" style={{ margin: 0 }} />
        <div className="grid-2">
          <Field label={t('Скидка, %')}>
            <input type="number" className="input" min={0} max={100} value={discount} onChange={(e) => setDiscount(Math.min(100, Math.max(0, Number(e.target.value))))} />
          </Field>
          {bonusAvail > 0 && (
            <div className="field">
              <span>{t('Бонусы клиента')}</span>
              <label className="check" style={{ height: 40, alignItems: 'center' }}>
                <input type="checkbox" checked={useBonus} onChange={(e) => setUseBonus(e.target.checked)} />
                {t('Списать')} {money(bonusAvail, b.currency)}
              </label>
            </div>
          )}
        </div>
        <div className="field">
          <span>{t('Способ оплаты')}</span>
          <div className="methods" style={{ marginBottom: 0 }}>
            {(['card', 'cash', 'transfer'] as const).map((m) => (
              <button key={m} className={method === m ? 'on' : ''} onClick={() => setMethod(m)}>
                {PAY_METHOD[m]}
              </button>
            ))}
          </div>
        </div>
        {appt.client && b.modules.loyalty && (
          <div className="small muted">
            {t('Клиенту начислится {sum} бонусов.', { sum: money(Math.floor((total * b.bonusPercent) / 100), b.currency) })} {fmtPhone(appt.client.phone)}
          </div>
        )}
      </div>
    </Modal>
  );
}
