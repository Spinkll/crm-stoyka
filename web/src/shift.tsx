import { useEffect, useState } from 'react';
import { useAuth } from './auth';
import { t } from './i18n';
import { api, fmtDate, money, toKop } from './lib';
import { Field, Icon, Modal, useAction } from './ui';

interface Totals {
  receipts: number;
  revenue: number;
  cash: number;
  card: number;
  transfer: number;
  cashIn: number;
  cashOut: number;
  cashExpenses: number;
  expectedCash: number;
  difference?: number;
}
interface Shift {
  id: number;
  status: 'open' | 'closed';
  openedLocal: string;
  closedLocal: string | null;
  openingCash: number;
  closingCash: number | null;
  expectedCash: number | null;
  summary: Totals | null;
  comment: string | null;
  opener: { name: string } | null;
  closer?: { name: string } | null;
}

const time = (local: string) => local.slice(11, 16);

/** Состояние кассовой смены в шапке кассы. Клик открывает управление сменой. */
export function ShiftChip() {
  const [data, setData] = useState<{ shift: Shift | null; totals?: Totals } | null>(null);
  const [open, setOpen] = useState(false);
  const { business } = useAuth();
  const load = () => api<{ shift: Shift | null; totals?: Totals }>('/shifts/current').then(setData).catch(() => {});
  useEffect(() => {
    load();
  }, []);
  if (!data) return null;
  const cur = business!.currency;
  return (
    <>
      <button className={'shift-chip' + (data.shift ? ' open' : '')} onClick={() => setOpen(true)}>
        <span className="dot" />
        {data.shift
          ? t('Смена с {time}, в кассе {sum}', { time: time(data.shift.openedLocal), sum: money(data.totals!.expectedCash, cur) })
          : t('Смена не открыта')}
      </button>
      {open && (
        <ShiftModal
          onClose={() => {
            setOpen(false);
            load();
          }}
        />
      )}
    </>
  );
}

export function ShiftModal({ onClose }: { onClose: () => void }) {
  const { business } = useAuth();
  const cur = business!.currency;
  const unit = cur === 'UAH' ? '₴' : cur;
  const [data, setData] = useState<{ shift: Shift | null; totals?: Totals } | null>(null);
  const [history, setHistory] = useState<Shift[]>([]);
  const [opening, setOpening] = useState('');
  const [move, setMove] = useState({ type: 'out' as 'in' | 'out', amount: '', comment: '' });
  const [closing, setClosing] = useState('');
  const [closeComment, setCloseComment] = useState('');
  const [closed, setClosed] = useState<Shift | null>(null);
  const { busy, run } = useAction();

  const load = async () => {
    setData(await api('/shifts/current'));
    setHistory(await api('/shifts?limit=7'));
  };
  useEffect(() => {
    load();
  }, []);

  const openShift = () =>
    run(async () => {
      setData(await api('/shifts/open', { body: { openingCash: toKop(opening) } }));
    }, t('Смена открыта'));

  const addMove = () =>
    run(async () => {
      setData(await api('/shifts/cash', { body: { type: move.type, amount: toKop(move.amount), comment: move.comment } }));
      setMove({ ...move, amount: '', comment: '' });
    }, move.type === 'in' ? t('Внесение записано') : t('Изъятие записано'));

  const close = () =>
    run(async () => {
      const s = await api<Shift>('/shifts/close', { body: { closingCash: toKop(closing), comment: closeComment } });
      setClosed(s);
      await load();
    }, t('Смена закрыта'));

  const diff = (v: number) => (
    <span className={v === 0 ? 'delta-up' : 'delta-down'}>
      {v === 0 ? t('без расхождений') : (v > 0 ? '+' : '−') + money(Math.abs(v), cur)}
    </span>
  );

  const s = data?.shift;
  const tt = data?.totals;

  return (
    <Modal wide title={t('Кассовая смена')} onClose={onClose} footer={<button className="btn" onClick={onClose}>{t('Закрыть')}</button>}>
      {!data ? (
        <div className="muted">{t('Загрузка…')}</div>
      ) : (
        <div className="stack">
          {closed && closed.summary && (
            <div className="panel" style={{ padding: 16 }}>
              <div className="row">
                <Icon name="check" />
                <b>{t('Смена закрыта')}</b>
                <span className="spacer" />
                {diff(closed.summary.difference ?? 0)}
              </div>
              <div className="small muted" style={{ marginTop: 6 }}>
                {t('Должно быть {expected}, пересчитано {counted}', { expected: money(closed.expectedCash ?? 0, cur), counted: money(closed.closingCash ?? 0, cur) })}
              </div>
            </div>
          )}

          {!s ? (
            <div className="panel stack" style={{ padding: 16 }}>
              <b>{t('Открыть смену')}</b>
              <div className="row" style={{ alignItems: 'flex-end', flexWrap: 'wrap' }}>
                <Field label={t('Наличные в кассе на начало, {unit}', { unit })}>
                  <input className="input" inputMode="decimal" value={opening} onChange={(e) => setOpening(e.target.value)} style={{ maxWidth: 200 }} autoFocus />
                </Field>
                <button className="btn btn-primary" onClick={openShift} disabled={busy}>
                  {t('Открыть смену')}
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="row row-wrap muted">
                <span>{t('Открыта в {time}', { time: time(s.openedLocal) })}</span>
                {s.opener && <span>{t('кассир {name}', { name: s.opener.name })}</span>}
                <span>{t('На начало {sum}', { sum: money(s.openingCash, cur) })}</span>
              </div>
              <div className="stat-strip">
                <div className="stat">
                  <span>{t('Чеков')}</span>
                  <b>{tt!.receipts}</b>
                </div>
                <div className="stat">
                  <span>{t('Наличные')}</span>
                  <b>{money(tt!.cash, cur)}</b>
                </div>
                <div className="stat">
                  <span>{t('Карта')}</span>
                  <b>{money(tt!.card, cur)}</b>
                </div>
                <div className="stat">
                  <span>{t('Перевод')}</span>
                  <b>{money(tt!.transfer, cur)}</b>
                </div>
              </div>
              <div className="panel" style={{ padding: '10px 16px' }}>
                {[
                  [t('На начало смены'), s.openingCash],
                  [t('Наличные продажи'), tt!.cash],
                  [t('Внесения'), tt!.cashIn],
                  [t('Изъятия'), -tt!.cashOut],
                  [t('Расходы наличными'), -tt!.cashExpenses],
                ].map(([label, v]) => (
                  <div className="sum-row" key={label as string} style={{ padding: '4px 0' }}>
                    <span className="muted">{label}</span>
                    <span className="num">{(v as number) < 0 ? '−' + money(-(v as number), cur) : money(Math.abs(v as number), cur)}</span>
                  </div>
                ))}
                <div className="sum-total" style={{ margin: '6px 0 0' }}>
                  <span>{t('Должно быть в кассе')}</span>
                  <b style={{ fontSize: 22 }}>{money(tt!.expectedCash, cur)}</b>
                </div>
              </div>

              <div className="grid-2">
                <div className="panel stack" style={{ padding: 16 }}>
                  <b>{t('Внесение или изъятие')}</b>
                  <div className="seg" style={{ alignSelf: 'flex-start' }}>
                    <button className={move.type === 'in' ? 'on' : ''} onClick={() => setMove({ ...move, type: 'in' })}>
                      {t('Внесение')}
                    </button>
                    <button className={move.type === 'out' ? 'on' : ''} onClick={() => setMove({ ...move, type: 'out' })}>
                      {t('Изъятие')}
                    </button>
                  </div>
                  <input className="input" inputMode="decimal" placeholder={t('Сумма, {unit}', { unit })} value={move.amount} onChange={(e) => setMove({ ...move, amount: e.target.value })} />
                  <input className="input" placeholder={t('Например, сдача из банка или инкассация')} value={move.comment} onChange={(e) => setMove({ ...move, comment: e.target.value })} />
                  <button className="btn" onClick={addMove} disabled={busy || !toKop(move.amount)}>
                    {t('Записать')}
                  </button>
                </div>
                <div className="panel stack" style={{ padding: 16 }}>
                  <b>{t('Закрыть смену')}</b>
                  <Field label={t('Пересчитали наличных, {unit}', { unit })}>
                    <input className="input" inputMode="decimal" value={closing} onChange={(e) => setClosing(e.target.value)} />
                  </Field>
                  {closing !== '' && (
                    <div className="small">
                      {t('Расхождение')}: {diff(toKop(closing) - tt!.expectedCash)}
                    </div>
                  )}
                  <input className="input" placeholder={t('Комментарий')} value={closeComment} onChange={(e) => setCloseComment(e.target.value)} />
                  <button className="btn btn-primary" onClick={close} disabled={busy || closing === ''}>
                    {t('Закрыть смену')}
                  </button>
                </div>
              </div>
            </>
          )}

          {history.length > 0 && (
            <div>
              <b>{t('Последние смены')}</b>
              <div className="table-wrap" style={{ marginTop: 8 }}>
                <table className="table">
                  <thead>
                    <tr>
                      <th>{t('Дата')}</th>
                      <th>{t('Кассир')}</th>
                      <th className="right">{t('Выручка')}</th>
                      <th className="right">{t('Должно быть')}</th>
                      <th className="right">{t('Пересчитано')}</th>
                      <th className="right">{t('Расхождение')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((h) => (
                      <tr key={h.id}>
                        <td className="small">
                          {fmtDate(h.openedLocal)}, {time(h.openedLocal)}–{h.closedLocal ? time(h.closedLocal) : ''}
                        </td>
                        <td className="small">{h.opener?.name}</td>
                        <td className="right num">{money(h.summary?.revenue ?? 0, cur)}</td>
                        <td className="right num">{money(h.expectedCash ?? 0, cur)}</td>
                        <td className="right num">{money(h.closingCash ?? 0, cur)}</td>
                        <td className="right small">{diff(h.summary?.difference ?? 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
