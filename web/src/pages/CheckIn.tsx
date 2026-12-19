import { useEffect, useRef, useState } from 'react';
import { t, tn } from '../i18n';
import { api, ApiError, Client, fmtPhone, hhmm, Membership, Visit } from '../lib';
import { MembershipBadge, membershipPeriod, membershipVisits, SellMembershipModal } from '../membership';
import { Avatar, Empty, Icon, useLoad, useToast } from '../ui';

interface DeskRow {
  client: Client;
  memberships: Membership[];
  visitedToday: number | null;
}

/** Ресепшн спортзала: найти клиента и отметить вход */
export default function CheckIn() {
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<DeskRow[] | null>(null);
  const [sellFor, setSellFor] = useState<Client | null | undefined>(undefined);
  const [flash, setFlash] = useState<{ name: string; text: string } | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const visits = useLoad<Visit[]>('/visits');
  const toast = useToast();

  const search = async (value: string) => {
    if (!value.trim()) return setRows(null);
    const r = await api<{ clients: DeskRow[] }>(`/visits/desk?q=${encodeURIComponent(value)}`);
    setRows(r.clients);
  };

  useEffect(() => {
    const tm = setTimeout(() => search(q), 200);
    return () => clearTimeout(tm);
  }, [q]);

  const reset = () => {
    setQ('');
    setRows(null);
    input.current?.focus();
  };

  const checkIn = async (row: DeskRow, force = false) => {
    setBusyId(row.client.id);
    try {
      const r = await api<{ membership: Membership | null }>('/visits', { body: { clientId: row.client.id, force } });
      const m = r.membership;
      let text = t('Вход отмечен');
      if (m) {
        if (m.visitsLeft !== null) text += '. ' + t('Осталось занятий: {n}', { n: m.visitsLeft });
        if (m.daysLeft <= 7) text += '. ' + t('Абонемент заканчивается через {n} дн.', { n: m.daysLeft });
      }
      setFlash({ name: row.client.name, text });
      visits.reload();
      reset();
    } catch (e) {
      const err = e as ApiError;
      if (err.code === 'already' && confirm(`${err.message}. ${t('Отметить ещё раз?')}`)) return checkIn(row, true);
      toast(err.message, true);
    } finally {
      setBusyId(null);
    }
  };

  const undo = async (v: Visit) => {
    if (!confirm(t('Отменить отметку {name} в {time}? Занятие вернётся на абонемент.', { name: v.client?.name ?? '', time: hhmm(v.minutes) }))) return;
    await api(`/visits/${v.id}`, { method: 'DELETE' });
    visits.reload();
  };

  const list = visits.data ?? [];

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t('Посещения')}</h1>
          <div className="page-sub">{t('Сегодня в зале: {n}', { n: list.length })}</div>
        </div>
        <div className="page-actions">
          <button className="btn btn-primary" onClick={() => setSellFor(null)}>
            <Icon name="ticket" size={18} /> {t('Продать абонемент')}
          </button>
        </div>
      </div>

      <div className="desk">
        <section>
          <div className="desk-search">
            <Icon name="search" size={22} />
            <input
              ref={input}
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t('Имя или телефон клиента')}
              aria-label={t('Поиск клиента')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && rows?.length === 1) checkIn(rows[0]);
                if (e.key === 'Escape') reset();
              }}
            />
            {q && (
              <button className="btn btn-ghost icon-btn" onClick={reset} aria-label={t('Очистить')}>
                <Icon name="close" />
              </button>
            )}
          </div>

          {flash && !rows && (
            <div className="desk-flash" role="status">
              <span className="done-mark" style={{ width: 44, height: 44, margin: 0 }}>
                <Icon name="check" size={24} />
              </span>
              <div>
                <b>{flash.name}</b>
                <div className="muted">{flash.text}</div>
              </div>
            </div>
          )}

          {rows && !rows.length && (
            <div className="panel">
              <Empty title={t('Никого не нашли')}>
                <button className="btn btn-sm" style={{ marginTop: 10 }} onClick={() => setSellFor(null)}>
                  {t('Новый клиент с абонементом')}
                </button>
              </Empty>
            </div>
          )}

          {rows?.map((row) => {
            const usable = row.memberships.find((m) => m.state === 'active');
            return (
              <div className={'desk-card' + (usable ? '' : ' warn')} key={row.client.id}>
                <div className="row" style={{ alignItems: 'flex-start' }}>
                  <Avatar name={row.client.name} size={44} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 650, fontSize: 17 }}>{row.client.name}</div>
                    <div className="small muted">{fmtPhone(row.client.phone)}</div>
                    {row.client.notes && <div className="small" style={{ marginTop: 4 }}>{row.client.notes}</div>}
                  </div>
                  {row.visitedToday !== null && <span className="badge st-confirmed">{t('Уже был сегодня в {time}', { time: hhmm(row.visitedToday) })}</span>}
                </div>
                <div className="desk-ms">
                  {!row.memberships.length && <div className="muted">{t('Абонемента нет')}</div>}
                  {row.memberships.map((m) => (
                    <div className="desk-m" key={m.id}>
                      <MembershipBadge m={m} />
                      <b>{m.name}</b>
                      <span className="muted small">{membershipPeriod(m)}</span>
                      <span className="spacer" />
                      <span className={'small ' + (m.expiring ? 'delta-down' : 'muted')}>{membershipVisits(m)}</span>
                    </div>
                  ))}
                </div>
                <div className="row row-wrap">
                  {usable ? (
                    <button className="btn btn-primary btn-lg" onClick={() => checkIn(row)} disabled={busyId === row.client.id}>
                      <Icon name="check" size={18} /> {t('Отметить вход')}
                    </button>
                  ) : (
                    <>
                      <button className="btn btn-primary btn-lg" onClick={() => setSellFor(row.client)}>
                        <Icon name="ticket" size={18} /> {t('Продать абонемент')}
                      </button>
                      <button className="btn btn-lg" onClick={() => checkIn(row, true)} disabled={busyId === row.client.id}>
                        {t('Пропустить без абонемента')}
                      </button>
                    </>
                  )}
                  {usable?.expiring && (
                    <button className="btn btn-lg btn-ghost" onClick={() => setSellFor(row.client)}>
                      {t('Продлить')}
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {!rows && !flash && (
            <div className="desk-hint muted">{t('Начните вводить имя или последние цифры телефона. Если найден один клиент, Enter отмечает вход.')}</div>
          )}
        </section>

        <aside className="panel">
          <div className="panel-head">
            <h2 className="panel-title">{t('Сегодня в зале')}</h2>
            <span className="spacer" />
            <span className="badge plain">{list.length}</span>
          </div>
          {!list.length ? (
            <div className="small muted">{t('Пока никто не пришёл')}</div>
          ) : (
            list.map((v) => (
              <div className="list-row" key={v.id}>
                <span className="time-chip">{hhmm(v.minutes)}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v.client?.name}</div>
                  <div className="small muted">{v.membership?.name ?? t('без абонемента')}</div>
                </div>
                <button className="btn btn-ghost icon-btn" onClick={() => undo(v)} aria-label={t('Отменить отметку')} title={t('Отменить отметку')}>
                  <Icon name="close" size={16} />
                </button>
              </div>
            ))
          )}
          {list.length > 0 && <div className="small faint" style={{ marginTop: 8 }}>{tn(list.length, 'visit')}</div>}
        </aside>
      </div>

      {sellFor !== undefined && (
        <SellMembershipModal
          client={sellFor}
          onClose={() => setSellFor(undefined)}
          onDone={() => {
            setSellFor(undefined);
            search(q);
          }}
        />
      )}
    </>
  );
}
