import { useEffect, useState } from 'react';
import { useAuth } from '../auth';
import { t, tn } from '../i18n';
import { fmtDate, fmtPhone, Membership, money } from '../lib';
import { MembershipBadge, MembershipModal, membershipVisits, SellMembershipModal } from '../membership';
import { Empty, ExportButton, Icon, useLoad } from '../ui';

const TABS = [
  { id: 'active', label: 'Действующие' },
  { id: 'expiring', label: 'Пора продлить' },
  { id: 'expired', label: 'Закончились' },
  { id: 'all', label: 'Все' },
];

export default function Memberships() {
  const { business, isManager } = useAuth();
  const cur = business!.currency;
  const [tab, setTab] = useState('active');
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [open, setOpen] = useState<Membership | null>(null);
  const [selling, setSelling] = useState<Membership['client'] | null | undefined>(undefined);

  useEffect(() => {
    const tm = setTimeout(() => setDebounced(q), 250);
    return () => clearTimeout(tm);
  }, [q]);

  const list = useLoad<Membership[]>(`/memberships?state=${tab}&q=${encodeURIComponent(debounced)}`);
  const rows = list.data ?? [];

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t('Абонементы')}</h1>
          <div className="page-sub">
            {tab === 'expiring'
              ? t('Заканчиваются в ближайшие 7 дней или осталось 1–2 занятия. Позвоните и предложите продление.')
              : tn(rows.length, 'membership')}
          </div>
        </div>
        <div className="page-actions">
          {isManager && <ExportButton path="/export/memberships" filename="memberships.csv" />}
          <button className="btn btn-primary" onClick={() => setSelling(null)}>
            <Icon name="ticket" size={18} /> {t('Продать абонемент')}
          </button>
        </div>
      </div>

      <section className="panel">
        <div className="row row-wrap" style={{ marginBottom: 16 }}>
          <div className="seg">
            {TABS.map((x) => (
              <button key={x.id} className={tab === x.id ? 'on' : ''} onClick={() => setTab(x.id)}>
                {t(x.label)}
              </button>
            ))}
          </div>
          <span className="spacer" />
          <input className="input" style={{ maxWidth: 280 }} placeholder={t('Имя или телефон клиента')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('Поиск клиента')} />
        </div>

        {!list.loading && !rows.length ? (
          <Empty title={tab === 'expiring' ? t('Сейчас никому не нужно продлевать') : t('Абонементов нет')} />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{t('Клиент')}</th>
                  <th>{t('Абонемент')}</th>
                  <th>{t('Период')}</th>
                  <th>{t('Посещения')}</th>
                  <th>{t('Состояние')}</th>
                  {tab === 'expiring' && <th />}
                </tr>
              </thead>
              <tbody>
                {rows.map((m) => (
                  <tr key={m.id} className="clickable" onClick={() => setOpen(m)}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{m.client?.name}</div>
                      <div className="small faint">{fmtPhone(m.client?.phone ?? null)}</div>
                    </td>
                    <td>
                      {m.name}
                      <div className="small faint">{money(m.price, cur)}</div>
                    </td>
                    <td className="small">
                      {fmtDate(m.startDate)} — {fmtDate(m.endDate)}
                      {(m.state === 'active' || m.state === 'frozen') && (
                        <div className={m.daysLeft <= 7 ? 'delta-down' : 'faint'}>{t('ещё {n} дн.', { n: m.daysLeft })}</div>
                      )}
                    </td>
                    <td className="small">{membershipVisits(m)}</td>
                    <td>
                      <MembershipBadge m={m} />
                    </td>
                    {tab === 'expiring' && (
                      <td className="right" onClick={(e) => e.stopPropagation()}>
                        <div className="row" style={{ justifyContent: 'flex-end' }}>
                          {m.client?.phone && (
                            <a className="btn btn-sm" href={`tel:${m.client.phone}`}>
                              {t('Позвонить')}
                            </a>
                          )}
                          <button className="btn btn-sm btn-primary" onClick={() => setSelling(m.client)}>
                            {t('Продлить')}
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {open && <MembershipModal membership={open} onClose={() => setOpen(null)} onChanged={list.reload} />}
      {selling !== undefined && (
        <SellMembershipModal
          client={selling}
          onClose={() => setSelling(undefined)}
          onDone={() => {
            setSelling(undefined);
            list.reload();
          }}
        />
      )}
    </>
  );
}
