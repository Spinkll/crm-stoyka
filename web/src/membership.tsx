import { useEffect, useState } from 'react';
import { useAuth } from './auth';
import { t } from './i18n';
import { addDays, api, Client, fmtDate, Item, money, Membership, MEMBERSHIP_BADGE, MEMBERSHIP_STATE, PAY_METHOD, todayIn } from './lib';
import { ClientPicker, Field, Icon, Modal, useAction, useLoad } from './ui';

export function MembershipBadge({ m }: { m: Membership }) {
  return <span className={'badge ' + MEMBERSHIP_BADGE[m.state]}>{MEMBERSHIP_STATE[m.state]}</span>;
}

/** «до 15 января, ещё 12 дн.» */
export function membershipPeriod(m: Membership) {
  if (m.state === 'scheduled') return t('с {date}', { date: fmtDate(m.startDate) });
  if (m.state === 'expired' || m.state === 'cancelled') return t('до {date}', { date: fmtDate(m.endDate) });
  if (m.state === 'frozen') return t('заморожен до {date}', { date: fmtDate(m.frozenUntil!) });
  return t('до {date}, ещё {n} дн.', { date: fmtDate(m.endDate), n: m.daysLeft });
}

/** «8 из 12 занятий» / «безлимит» */
export function membershipVisits(m: Membership) {
  if (m.visitsTotal === null) return t('безлимит');
  return t('осталось {left} из {total}', { left: m.visitsLeft ?? 0, total: m.visitsTotal });
}

/** Описание плана: «30 дн., безлимит» */
export function planSummary(i: Item) {
  const days = t('{n} дн.', { n: i.validDays ?? 30 });
  return i.visits ? `${days}, ${t('{n} зан.', { n: i.visits })}` : `${days}, ${t('безлимит')}`;
}

/** Продажа абонемента: клиент, план, дата начала, оплата */
export function SellMembershipModal({
  client: initialClient,
  onClose,
  onDone,
}: {
  client?: Client | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const { business } = useAuth();
  const b = business!;
  const cur = b.currency;
  const today = todayIn(b.timezone);
  const catalog = useLoad<{ items: Item[] }>('/catalog');
  const plans = (catalog.data?.items ?? []).filter((i) => i.kind === 'membership' && i.active);
  const [client, setClient] = useState<Client | null>(initialClient ?? null);
  const [planId, setPlanId] = useState<number | null>(null);
  const [start, setStart] = useState(today);
  const [renewal, setRenewal] = useState<Membership | null>(null);

  // продление: новый абонемент начинается на следующий день после окончания текущего
  useEffect(() => {
    setRenewal(null);
    setStart(today);
    if (!client) return;
    api<Membership[]>(`/memberships?clientId=${client.id}`).then((list) => {
      const current = list
        .filter((m) => ['active', 'frozen', 'scheduled'].includes(m.state))
        .sort((a, z) => (a.endDate < z.endDate ? 1 : -1))[0];
      if (current) {
        setRenewal(current);
        setStart(addDays(current.endDate, 1));
      }
    });
  }, [client?.id]);
  const [discount, setDiscount] = useState(initialClient?.discountPercent ?? 0);
  const [method, setMethod] = useState<'card' | 'cash' | 'transfer'>('card');
  const { busy, run } = useAction();
  const plan = plans.find((p) => p.id === planId) ?? null;
  const total = plan ? plan.price - Math.round((plan.price * discount) / 100) : 0;

  const sell = () =>
    run(async () => {
      await api('/memberships/sell', {
        body: { clientId: client!.id, itemId: plan!.id, startDate: start, method, discountPercent: discount },
      });
      onDone();
    }, t('Абонемент продан'));

  return (
    <Modal
      title={t('Продажа абонемента')}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            {t('Отмена')}
          </button>
          <button className="btn btn-primary btn-lg" onClick={sell} disabled={busy || !client || !plan}>
            {plan ? t('Принять {sum}', { sum: money(total, cur) }) : t('Принять оплату')}
          </button>
        </>
      }
    >
      <div className="stack">
        <div className="field">
          <span>{t('Клиент')}</span>
          <ClientPicker value={client} onChange={(c) => (setClient(c), setDiscount(c?.discountPercent ?? 0))} currency={cur} />
        </div>
        <div className="field">
          <span>{t('Абонемент')}</span>
          {!plans.length && !catalog.loading ? (
            <div className="small muted">{t('Добавьте абонементы в каталоге: раздел «Абонементы».')}</div>
          ) : (
            <div className="plan-grid">
              {plans.map((p) => (
                <button key={p.id} type="button" className={'plan' + (planId === p.id ? ' on' : '')} onClick={() => setPlanId(p.id)}>
                  <span className="plan-name">{p.name}</span>
                  <span className="small muted">{planSummary(p)}</span>
                  <b className="num">{money(p.price, cur)}</b>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="grid-2">
          <Field
            label={t('Начало')}
            hint={[
              renewal && start > today ? t('Продление: текущий «{name}» действует до {date}', { name: renewal.name, date: fmtDate(renewal.endDate) }) : '',
              plan ? t('Действует до {date}', { date: fmtDate(addDays(start, (plan.validDays ?? 30) - 1)) }) : '',
            ]
              .filter(Boolean)
              .join('. ')}
          >
            <input type="date" className="input" value={start} onChange={(e) => e.target.value && setStart(e.target.value)} />
          </Field>
          <Field label={t('Скидка, %')}>
            <input type="number" className="input" min={0} max={100} value={discount} onChange={(e) => setDiscount(Math.min(100, Math.max(0, Number(e.target.value))))} />
          </Field>
        </div>
        <div className="field">
          <span>{t('Способ оплаты')}</span>
          <div className="methods" style={{ marginBottom: 0 }}>
            {(['card', 'cash', 'transfer'] as const).map((m) => (
              <button type="button" key={m} className={method === m ? 'on' : ''} onClick={() => setMethod(m)}>
                {PAY_METHOD[m]}
              </button>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}

/** Карточка абонемента: заморозка, продление, отмена */
export function MembershipModal({ membership, onClose, onChanged }: { membership: Membership; onClose: () => void; onChanged: () => void }) {
  const { business, isManager } = useAuth();
  const cur = business!.currency;
  const [m, setM] = useState(membership);
  const [days, setDays] = useState(Math.min(7, membership.freezeDaysLeft) || 1);
  const [edit, setEdit] = useState(false);
  const [endDate, setEndDate] = useState(membership.endDate);
  const [visitsTotal, setVisitsTotal] = useState<string>(membership.visitsTotal === null ? '' : String(membership.visitsTotal));
  const { busy, run } = useAction();

  const act = (path: string, body: any, msg: string) =>
    run(async () => {
      setM(await api<Membership>(`/memberships/${m.id}/${path}`, { body }));
      onChanged();
    }, msg);

  const save = () =>
    run(async () => {
      setM(
        await api<Membership>(`/memberships/${m.id}`, {
          method: 'PATCH',
          body: { endDate, visitsTotal: visitsTotal === '' ? null : Number(visitsTotal) },
        }),
      );
      setEdit(false);
      onChanged();
    }, t('Изменения сохранены'));

  const cancel = () =>
    run(async () => {
      if (!confirm(t('Отменить абонемент? Деньги не возвращаются — для возврата оформите возврат чека.'))) return;
      setM(await api<Membership>(`/memberships/${m.id}/cancel`, { body: {} }));
      onChanged();
    }, t('Абонемент отменён'));

  return (
    <Modal title={m.name} onClose={onClose} footer={<button className="btn" onClick={onClose}>{t('Закрыть')}</button>}>
      <div className="stack">
        <div className="row row-wrap">
          <MembershipBadge m={m} />
          {m.client && <b>{m.client.name}</b>}
          <span className="spacer" />
          <span className="num muted">{money(m.price, cur)}</span>
        </div>
        <div className="stat-strip" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
          <div className="stat">
            <span>{t('Период')}</span>
            <b style={{ fontSize: 15 }}>
              {fmtDate(m.startDate)} — {fmtDate(m.endDate)}
            </b>
          </div>
          <div className="stat">
            <span>{t('Посещения')}</span>
            <b style={{ fontSize: 15 }}>{m.visitsTotal === null ? t('безлимит, было {n}', { n: m.visitsUsed }) : `${m.visitsUsed} / ${m.visitsTotal}`}</b>
          </div>
          <div className="stat">
            <span>{t('Заморозка')}</span>
            <b style={{ fontSize: 15 }}>{t('{n} дн. осталось', { n: m.freezeDaysLeft })}</b>
          </div>
        </div>

        {m.state === 'frozen' && (
          <div className="row panel" style={{ padding: 14 }}>
            <Icon name="snow" size={18} />
            <span style={{ flex: 1 }}>{t('Заморожен до {date}. Срок абонемента сдвинут.', { date: fmtDate(m.frozenUntil!) })}</span>
            <button className="btn btn-sm" onClick={() => act('unfreeze', {}, t('Абонемент разморожен'))} disabled={busy}>
              {t('Разморозить')}
            </button>
          </div>
        )}
        {m.state === 'active' && m.freezeDaysLeft > 0 && (
          <div className="row panel" style={{ padding: 14, flexWrap: 'wrap' }}>
            <Icon name="snow" size={18} />
            <span style={{ flex: 1 }}>{t('Заморозить с сегодняшнего дня на')}</span>
            <input type="number" className="input" style={{ width: 80 }} min={1} max={m.freezeDaysLeft} value={days} onChange={(e) => setDays(Math.max(1, Math.min(m.freezeDaysLeft, Number(e.target.value))))} aria-label={t('Дней заморозки')} />
            <span className="muted">{t('дн.')}</span>
            <button className="btn btn-sm" onClick={() => act('freeze', { days }, t('Абонемент заморожен'))} disabled={busy}>
              {t('Заморозить')}
            </button>
          </div>
        )}

        {isManager && !m.cancelled && (
          <>
            {edit ? (
              <div className="panel stack" style={{ padding: 14 }}>
                <div className="grid-2">
                  <Field label={t('Действует до')}>
                    <input type="date" className="input" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                  </Field>
                  <Field label={t('Всего посещений')} hint={t('Пусто — безлимит')}>
                    <input type="number" className="input" min={0} value={visitsTotal} onChange={(e) => setVisitsTotal(e.target.value)} />
                  </Field>
                </div>
                <div className="row">
                  <button className="btn btn-primary btn-sm" onClick={save} disabled={busy}>
                    {t('Сохранить')}
                  </button>
                  <button className="btn btn-ghost btn-sm" onClick={() => setEdit(false)}>
                    {t('Отмена')}
                  </button>
                </div>
              </div>
            ) : (
              <div className="row">
                <button className="btn btn-sm" onClick={() => setEdit(true)}>
                  {t('Изменить срок или посещения')}
                </button>
                <button className="btn btn-sm btn-ghost btn-danger" onClick={cancel} disabled={busy}>
                  {t('Отменить абонемент')}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
