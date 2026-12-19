import { t } from '../i18n';
import { useEffect, useState } from 'react';
import { useAuth } from '../auth';
import { addDays, api, Appointment, Client, fmtDate, fmtPhone, hhmm, Membership, money, Order, SOURCES, todayIn, toKop, Visit } from '../lib';
import { MembershipBadge, MembershipModal, membershipPeriod, membershipVisits, SellMembershipModal } from '../membership';
import { tn } from '../i18n';
import { Avatar, Drawer, Empty, ExportButton, Field, Icon, Modal, StatusBadge, useAction, useLoad } from '../ui';

const SORTS = [
  { id: 'recent', label: 'Недавние визиты' },
  { id: 'spent', label: 'Больше потратили' },
  { id: 'visits', label: 'Чаще приходят' },
  { id: 'new', label: 'Новые' },
  { id: 'name', label: 'По имени' },
];

export default function Clients() {
  const { business, isManager } = useAuth();
  const cur = business!.currency;
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [sort, setSort] = useState('recent');
  const [openId, setOpenId] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const tk = setTimeout(() => setDebounced(q), 250);
    return () => clearTimeout(tk);
  }, [q]);

  const list = useLoad<{ items: Client[]; total: number }>(`/clients?q=${encodeURIComponent(debounced)}&sort=${sort}&limit=100`);

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t('Клиенты')}</h1>
          <div className="page-sub">
            {tn(list.data?.total ?? 0, 'client')}
          </div>
        </div>
        <div className="page-actions">
          {isManager && <ExportButton path="/export/clients" filename="clients.csv" />}
          <button className="btn btn-primary" onClick={() => setCreating(true)}>
            <Icon name="plus" size={18} /> {t('Новый клиент')}
          </button>
        </div>
      </div>

      <section className="panel">
        <div className="row row-wrap" style={{ marginBottom: 16 }}>
          <input className="input" style={{ maxWidth: 340 }} placeholder={t('Имя, телефон или email')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('Поиск клиента')} />
          <span className="spacer" />
          <select className="input" style={{ width: 'auto' }} value={sort} onChange={(e) => setSort(e.target.value)} aria-label={t('Сортировка')}>
            {SORTS.map((s) => (
              <option key={s.id} value={s.id}>
                {t(s.label)}
              </option>
            ))}
          </select>
        </div>
        {!list.loading && !list.data?.items.length ? (
          <Empty title={debounced ? t('Никого не нашли') : t('Клиентов пока нет')}>
            {debounced ? t('Проверьте написание или поищите по номеру телефона.') : t('Клиенты появятся после первой записи или продажи. Можно добавить вручную.')}
          </Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{t('Клиент')}</th>
                  <th>{t('Телефон')}</th>
                  <th className="right">{t('Визиты')}</th>
                  <th className="right">{t('Потратил')}</th>
                  {business!.modules.loyalty && <th className="right">{t('Бонусы')}</th>}
                  <th>{t('Последний визит')}</th>
                </tr>
              </thead>
              <tbody>
                {list.data?.items.map((c) => (
                  <tr key={c.id} className="clickable" onClick={() => setOpenId(c.id)}>
                    <td>
                      <div className="row">
                        <Avatar name={c.name} size={32} />
                        <div>
                          <div style={{ fontWeight: 600 }}>{c.name}</div>
                          <div className="row" style={{ gap: 4 }}>
                            {c.tags.map((tk) => (
                              <span className="tag" key={tk}>
                                {tk}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="small num">{fmtPhone(c.phone)}</td>
                    <td className="right num">{c.visits}</td>
                    <td className="right num">{money(c.totalSpent, cur)}</td>
                    {business!.modules.loyalty && <td className="right num muted">{money(c.bonusBalance, cur)}</td>}
                    <td className="small muted">{c.lastVisit ? fmtDate(c.lastVisit) : t('ещё не был')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {creating && (
        <ClientForm
          onClose={() => setCreating(false)}
          onSaved={(c) => {
            setCreating(false);
            list.reload();
            setOpenId(c.id);
          }}
        />
      )}
      {openId && <ClientDrawer id={openId} onClose={() => setOpenId(null)} onChanged={list.reload} />}
    </>
  );
}

function ClientForm({ client, onClose, onSaved }: { client?: Client; onClose: () => void; onSaved: (c: Client) => void }) {
  const [f, setF] = useState({
    name: client?.name ?? '',
    phone: client?.phone ?? '',
    email: client?.email ?? '',
    birthday: client?.birthday ?? '',
    source: client?.source ?? 'walk-in',
    tags: (client?.tags ?? []).join(', '),
    discountPercent: client?.discountPercent ?? 0,
    notes: client?.notes ?? '',
  });
  const set = (k: keyof typeof f, v: any) => setF((s) => ({ ...s, [k]: v }));
  const { busy, run } = useAction();

  const save = () =>
    run(async () => {
      const body = {
        ...f,
        tags: f.tags
          .split(',')
          .map((tk) => tk.trim())
          .filter(Boolean),
        discountPercent: Number(f.discountPercent) || 0,
      };
      const c = client
        ? await api<Client>(`/clients/${client.id}`, { method: 'PATCH', body })
        : await api<Client>('/clients', { body });
      onSaved(c);
    }, client ? t('Изменения сохранены') : t('Клиент добавлен'));

  return (
    <Modal
      title={client ? t('Редактировать клиента') : t('Новый клиент')}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            {t('Отмена')}
          </button>
          <button className="btn btn-primary" onClick={save} disabled={busy || !f.name.trim()}>
            {client ? t('Сохранить') : t('Добавить клиента')}
          </button>
        </>
      }
    >
      <div className="stack">
        <Field label={t('Имя')}>
          <input className="input" value={f.name} onChange={(e) => set('name', e.target.value)} autoFocus />
        </Field>
        <div className="grid-2">
          <Field label={t('Телефон')}>
            <input className="input" inputMode="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} />
          </Field>
          <Field label="Email">
            <input className="input" type="email" value={f.email} onChange={(e) => set('email', e.target.value)} />
          </Field>
        </div>
        <div className="grid-2">
          <Field label={t('День рождения')}>
            <input className="input" type="date" value={f.birthday} onChange={(e) => set('birthday', e.target.value)} />
          </Field>
          <Field label={t('Откуда узнал')}>
            <select className="input" value={f.source} onChange={(e) => set('source', e.target.value)}>
              {Object.entries(SOURCES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="grid-2">
          <Field label={t('Метки')} hint={t('Через запятую: VIP, постоянный')}>
            <input className="input" value={f.tags} onChange={(e) => set('tags', e.target.value)} />
          </Field>
          <Field label={t('Персональная скидка, %')}>
            <input className="input" type="number" min={0} max={100} value={f.discountPercent} onChange={(e) => set('discountPercent', e.target.value)} />
          </Field>
        </div>
        <Field label={t('Заметка')} hint={t('Видна при записи и в кассе')}>
          <textarea className="input" value={f.notes} onChange={(e) => set('notes', e.target.value)} placeholder={t('Аллергия, предпочтения, любимый мастер')} />
        </Field>
      </div>
    </Modal>
  );
}

function ClientDrawer({ id, onClose, onChanged }: { id: number; onClose: () => void; onChanged: () => void }) {
  const { business, isManager } = useAuth();
  const cur = business!.currency;
  const q = useLoad<{ client: Client; appointments: Appointment[]; orders: Order[] }>(`/clients/${id}`);
  const gym = !!business!.modules.memberships;
  const ms = useLoad<Membership[]>(gym ? `/memberships?clientId=${id}` : null);
  const visits = useLoad<Visit[]>(gym ? `/visits/client/${id}` : null);
  const [openM, setOpenM] = useState<Membership | null>(null);
  const [selling, setSelling] = useState(false);
  const [editing, setEditing] = useState(false);
  const [bonusDelta, setBonusDelta] = useState('');
  const { busy, run } = useAction();

  if (!q.data) return <Drawer onClose={onClose}><div className="empty">{t('Загрузка…')}</div></Drawer>;
  const { client: c, appointments, orders } = q.data;
  const avg = c.visits ? Math.round(c.totalSpent / c.visits / 100) * 100 : 0;
  const upcoming = appointments.filter((a) => a.status === 'confirmed' || a.status === 'pending');

  const adjustBonus = (sign: 1 | -1) =>
    run(async () => {
      await api(`/clients/${c.id}/bonus`, { body: { delta: sign * toKop(bonusDelta) } });
      setBonusDelta('');
      q.reload();
      onChanged();
    }, sign > 0 ? t('Бонусы начислены') : t('Бонусы списаны'));

  const remove = () =>
    run(async () => {
      if (!confirm(t('Удалить клиента {name}? История продаж останется без привязки к клиенту.', { name: c.name }))) return;
      await api(`/clients/${c.id}`, { method: 'DELETE' });
      onChanged();
      onClose();
    }, t('Клиент удалён'));

  return (
    <Drawer onClose={onClose}>
      <div style={{ padding: 24 }}>
        <div className="row" style={{ alignItems: 'flex-start', marginBottom: 20 }}>
          <Avatar name={c.name} size={52} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2 className="page-title" style={{ fontSize: 22 }}>
              {c.name}
            </h2>
            <div className="muted">
              {fmtPhone(c.phone)}
              {c.email && <>, {c.email}</>}
            </div>
            <div className="row" style={{ gap: 4, marginTop: 6, flexWrap: 'wrap' }}>
              {c.tags.map((tk) => (
                <span className="tag" key={tk}>
                  {tk}
                </span>
              ))}
              <span className="small faint">{SOURCES[c.source] ?? c.source}</span>
            </div>
          </div>
          <button className="btn btn-ghost icon-btn" onClick={onClose} aria-label={t('Закрыть')}>
            <Icon name="close" />
          </button>
        </div>

        <div className="stat-strip" style={{ marginBottom: 16 }}>
          {gym ? (
            <div className="stat">
              <span>{t('Посещений за 30 дней')}</span>
              <b>{visits.data ? visits.data.filter((v) => v.date >= addDays(todayIn(business!.timezone), -29)).length : '—'}</b>
            </div>
          ) : (
            <div className="stat">
              <span>{t('Визиты')}</span>
              <b>{c.visits}</b>
            </div>
          )}
          <div className="stat">
            <span>{t('Потратил')}</span>
            <b>{money(c.totalSpent, cur)}</b>
          </div>
          <div className="stat">
            <span>{t('Средний чек')}</span>
            <b>{avg ? money(avg, cur) : '—'}</b>
          </div>
          {business!.modules.loyalty ? (
            <div className="stat">
              <span>{t('Бонусы')}</span>
              <b>{money(c.bonusBalance, cur)}</b>
            </div>
          ) : (
            <div className="stat">
              <span>{t('Последний визит')}</span>
              <b style={{ fontSize: 15 }}>{c.lastVisit ? fmtDate(c.lastVisit) : '—'}</b>
            </div>
          )}
        </div>

        <div className="row" style={{ marginBottom: 20, flexWrap: 'wrap' }}>
          <button className="btn" onClick={() => setEditing(true)}>
            {t('Редактировать')}
          </button>
          {c.phone && (
            <a className="btn" href={`tel:${c.phone}`}>
              {t('Позвонить')}
            </a>
          )}
          {isManager && (
            <button className="btn btn-ghost btn-danger" onClick={remove} disabled={busy}>
              {t('Удалить')}
            </button>
          )}
        </div>

        {(c.notes || c.birthday || c.discountPercent > 0) && (
          <div className="panel" style={{ marginBottom: 16, padding: 16 }}>
            {c.birthday && <div>{t('День рождения:')} {fmtDate(c.birthday)}</div>}
            {c.discountPercent > 0 && <div>{t('Персональная скидка:')} {c.discountPercent}%</div>}
            {c.notes && <div style={{ whiteSpace: 'pre-wrap', marginTop: 4 }}>{c.notes}</div>}
          </div>
        )}

        {isManager && business!.modules.loyalty && (
          <div className="panel" style={{ marginBottom: 16, padding: 16 }}>
            <div className="panel-title" style={{ marginBottom: 10 }}>
              {t('Бонусы вручную')}
            </div>
            <div className="row">
              <input className="input" style={{ maxWidth: 140 }} inputMode="decimal" placeholder={t('Сумма')} value={bonusDelta} onChange={(e) => setBonusDelta(e.target.value)} aria-label={t('Сумма бонусов')} />
              <button className="btn btn-sm" onClick={() => adjustBonus(1)} disabled={busy || !toKop(bonusDelta)}>
                {t('Начислить')}
              </button>
              <button className="btn btn-sm btn-ghost" onClick={() => adjustBonus(-1)} disabled={busy || !toKop(bonusDelta)}>
                {t('Списать')}
              </button>
            </div>
          </div>
        )}

        {gym && (
          <>
            <div className="row" style={{ margin: '8px 0 10px' }}>
              <h3 className="panel-title">{t('Абонементы')}</h3>
              <span className="spacer" />
              <button className="btn btn-sm btn-primary" onClick={() => setSelling(true)}>
                <Icon name="ticket" size={16} /> {t('Продать абонемент')}
              </button>
            </div>
            {!ms.data?.length ? (
              <div className="muted small" style={{ marginBottom: 12 }}>
                {t('Абонементов нет')}
              </div>
            ) : (
              ms.data.map((m) => (
                <button key={m.id} className="history-item row" style={{ width: '100%', textAlign: 'left', cursor: 'pointer', font: 'inherit' }} onClick={() => setOpenM(m)}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600 }}>{m.name}</div>
                    <div className="small muted">
                      {membershipPeriod(m)}, {membershipVisits(m)}
                    </div>
                  </div>
                  <MembershipBadge m={m} />
                </button>
              ))
            )}
            {!!visits.data?.length && (
              <div className="small muted" style={{ margin: '6px 0 14px' }}>
                {t('Последнее посещение: {date} в {time}', { date: fmtDate(visits.data[0].date), time: hhmm(visits.data[0].minutes) })}
              </div>
            )}
          </>
        )}

        {upcoming.length > 0 && (
          <>
            <h3 className="panel-title" style={{ margin: '8px 0 10px' }}>
              {t('Предстоящие записи')}
            </h3>
            {upcoming.map((a) => (
              <div className="history-item row" key={a.id}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600 }}>
                    {fmtDate(a.date)}, {hhmm(a.start)}
                  </div>
                  <div className="small muted">
                    {t('{service}, мастер {staff}', { service: a.service?.name ?? '', staff: a.staff?.name ?? '' })}
                  </div>
                </div>
                <StatusBadge status={a.status} />
              </div>
            ))}
          </>
        )}

        <h3 className="panel-title" style={{ margin: '18px 0 10px' }}>
          {t('Покупки')}
        </h3>
        {!orders.length ? (
          <div className="muted small">{t('Покупок пока нет')}</div>
        ) : (
          orders.map((o) => (
            <div className="history-item" key={o.id}>
              <div className="row">
                <span style={{ fontWeight: 600 }}>{fmtDate(o.localDate)}</span>
                <span className="small faint">{t('чек №{n}', { n: o.number })}</span>
                <span className="spacer" />
                <span className="num" style={{ fontWeight: 600, textDecoration: o.paymentStatus === 'refunded' ? 'line-through' : undefined }}>
                  {money(o.total, cur)}
                </span>
              </div>
              <div className="small muted">{o.items.map((i) => (i.qty > 1 ? `${i.name} ×${i.qty}` : i.name)).join(', ')}</div>
            </div>
          ))
        )}
      </div>
      {openM && (
        <MembershipModal
          membership={{ ...openM, client: c }}
          onClose={() => setOpenM(null)}
          onChanged={() => {
            ms.reload();
            visits.reload();
          }}
        />
      )}
      {selling && (
        <SellMembershipModal
          client={c}
          onClose={() => setSelling(false)}
          onDone={() => {
            setSelling(false);
            ms.reload();
            q.reload();
            onChanged();
          }}
        />
      )}
      {editing && (
        <ClientForm
          client={c}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            q.reload();
            onChanged();
          }}
        />
      )}
    </Drawer>
  );
}

