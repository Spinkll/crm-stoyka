import { useState } from 'react';
import { useAuth } from '../auth';
import { t } from '../i18n';
import { addDays, api, ApiError, Client, fmtDate, fmtPhone, hhmm, Staff, todayIn, toMin, weekday, weekdayShort } from '../lib';
import { Avatar, ClientPicker, Empty, Field, Icon, Modal, Switch, useAction, useLoad, useToast } from '../ui';

export interface ClassBooking {
  id: number;
  clientId: number;
  client: Client;
  status: 'booked' | 'attended' | 'no_show';
}
export interface ClassSession {
  id: number;
  name: string;
  trainerId: number | null;
  trainer: Staff | null;
  date: string;
  start: number;
  duration: number;
  capacity: number;
  note: string | null;
  seriesId: string | null;
  cancelled: boolean;
  bookings: ClassBooking[];
}

const mondayOf = (d: string) => addDays(d, -weekday(d));

/** Групповые занятия: неделя по дням, запись участников и отметка присутствия */
export default function Classes() {
  const { business, isManager } = useAuth();
  const today = todayIn(business!.timezone);
  const [week, setWeek] = useState(mondayOf(today));
  const [open, setOpen] = useState<ClassSession | null>(null);
  const [form, setForm] = useState<Partial<ClassSession> | null>(null);
  const q = useLoad<ClassSession[]>(`/classes?from=${week}&to=${addDays(week, 6)}`);
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const sessions = q.data ?? [];
  const total = sessions.filter((s) => !s.cancelled).reduce((n, s) => n + s.bookings.length, 0);

  const refresh = async (id?: number) => {
    q.reload();
    if (id) setOpen(await api<ClassSession>(`/classes/${id}`));
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t('Групповые занятия')}</h1>
          <div className="page-sub">
            {fmtDate(week)} — {fmtDate(addDays(week, 6))}: {t('записей на неделю: {n}', { n: total })}
          </div>
        </div>
        <div className="page-actions">
          <button className="btn icon-btn" onClick={() => setWeek(addDays(week, -7))} aria-label={t('Предыдущая неделя')}>
            <Icon name="left" />
          </button>
          {week !== mondayOf(today) && (
            <button className="btn" onClick={() => setWeek(mondayOf(today))}>
              {t('Эта неделя')}
            </button>
          )}
          <button className="btn icon-btn" onClick={() => setWeek(addDays(week, 7))} aria-label={t('Следующая неделя')}>
            <Icon name="right" />
          </button>
          {isManager && (
            <button className="btn btn-primary" onClick={() => setForm({ date: today < week ? week : today, start: 18 * 60, duration: 60, capacity: 12 })}>
              <Icon name="plus" size={18} /> {t('Новое занятие')}
            </button>
          )}
        </div>
      </div>

      {!q.loading && !sessions.length ? (
        <div className="panel">
          <Empty title={t('На этой неделе занятий нет')}>
            {isManager ? t('Создайте занятие и включите повтор, чтобы расписание заполнилось на несколько недель вперёд.') : ''}
          </Empty>
        </div>
      ) : (
        <div className="week">
          {days.map((d) => {
            const list = sessions.filter((s) => s.date === d);
            return (
              <div className={'week-day' + (d === today ? ' today' : '')} key={d}>
                <div className="week-day-head">
                  <span>{weekdayShort(weekday(d))}</span>
                  <b>{Number(d.slice(8))}</b>
                </div>
                {list.map((s) => {
                  const pct = Math.min(100, (s.bookings.length / s.capacity) * 100);
                  const full = s.bookings.length >= s.capacity;
                  return (
                    <button key={s.id} className={'class-card' + (s.cancelled ? ' cancelled' : '')} onClick={() => setOpen(s)}>
                      <span className="class-time">
                        {hhmm(s.start)}–{hhmm(s.start + s.duration)}
                      </span>
                      <span className="class-name">{s.name}</span>
                      {s.trainer && <span className="small muted">{s.trainer.name}</span>}
                      {s.cancelled ? (
                        <span className="badge st-cancelled">{t('Отменено')}</span>
                      ) : (
                        <>
                          <span className="class-fill">
                            <i style={{ width: `${pct}%`, background: full ? 'var(--danger)' : undefined }} />
                          </span>
                          <span className={'small ' + (full ? 'delta-down' : 'muted')}>
                            {full ? t('мест нет') : t('{n} из {cap}', { n: s.bookings.length, cap: s.capacity })}
                          </span>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}

      {open && (
        <ClassModal
          session={open}
          onClose={() => setOpen(null)}
          onChanged={(id) => refresh(id)}
          onEdit={() => {
            setForm(open);
            setOpen(null);
          }}
          onDeleted={() => {
            setOpen(null);
            q.reload();
          }}
        />
      )}
      {form && (
        <ClassForm
          initial={form}
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null);
            q.reload();
          }}
        />
      )}
    </>
  );
}

function ClassModal({
  session: s,
  onClose,
  onChanged,
  onEdit,
  onDeleted,
}: {
  session: ClassSession;
  onClose: () => void;
  onChanged: (id: number) => void;
  onEdit: () => void;
  onDeleted: () => void;
}) {
  const { business, isManager } = useAuth();
  const [picked, setPicked] = useState<Client | null>(null);
  const { busy, run } = useAction();
  const toast = useToast();
  const free = s.capacity - s.bookings.length;

  const book = (c: Client | null) => {
    setPicked(c);
    if (!c) return;
    run(async () => {
      await api(`/classes/${s.id}/bookings`, { body: { clientId: c.id } });
      setPicked(null);
      onChanged(s.id);
    }, t('Клиент записан'));
  };

  const setStatus = async (b: ClassBooking, status: ClassBooking['status'], force = false) => {
    try {
      await api(`/classes/bookings/${b.id}`, { method: 'PATCH', body: { status, force } });
      onChanged(s.id);
    } catch (e) {
      const err = e as ApiError;
      if (status === 'attended' && !force && confirm(`${err.message}. ${t('Отметить без абонемента?')}`)) return setStatus(b, status, true);
      if (force || status !== 'attended') toast(err.message, true);
    }
  };

  const unbook = (b: ClassBooking) =>
    run(async () => {
      await api(`/classes/bookings/${b.id}`, { method: 'DELETE' });
      onChanged(s.id);
    });

  const toggleCancel = () =>
    run(async () => {
      await api(`/classes/${s.id}/${s.cancelled ? 'restore' : 'cancel'}`, { body: {} });
      onChanged(s.id);
    }, s.cancelled ? t('Занятие восстановлено') : t('Занятие отменено'));

  const remove = () =>
    run(async () => {
      if (!confirm(t('Удалить занятие «{name}» {date}?', { name: s.name, date: fmtDate(s.date) }))) return;
      await api(`/classes/${s.id}`, { method: 'DELETE' });
      onDeleted();
    }, t('Занятие удалено'));

  return (
    <Modal
      wide
      title={s.name}
      onClose={onClose}
      footer={
        isManager ? (
          <>
            <button className="btn btn-ghost btn-danger" onClick={remove} disabled={busy} style={{ marginRight: 'auto' }}>
              {t('Удалить')}
            </button>
            <button className="btn" onClick={toggleCancel} disabled={busy}>
              {s.cancelled ? t('Восстановить') : t('Отменить занятие')}
            </button>
            <button className="btn btn-primary" onClick={onEdit}>
              {t('Редактировать')}
            </button>
          </>
        ) : (
          <button className="btn" onClick={onClose}>
            {t('Закрыть')}
          </button>
        )
      }
    >
      <div className="stack">
        <div className="row row-wrap muted">
          <span>
            {fmtDate(s.date)}, {hhmm(s.start)}–{hhmm(s.start + s.duration)}
          </span>
          {s.trainer && <span>{t('тренер {name}', { name: s.trainer.name })}</span>}
          <span className="spacer" />
          {s.cancelled ? <span className="badge st-cancelled">{t('Отменено')}</span> : <b className="num">{t('{n} из {cap}', { n: s.bookings.length, cap: s.capacity })}</b>}
        </div>
        {s.note && <div className="small">{s.note}</div>}

        {!s.cancelled && (free > 0 ? <ClientPicker value={picked} onChange={book} currency={business!.currency} /> : <div className="alert">{t('Мест нет')}</div>)}

        {!s.bookings.length ? (
          <div className="muted">{t('Пока никто не записан')}</div>
        ) : (
          <div>
            {s.bookings.map((b) => (
              <div className="list-row" key={b.id}>
                <Avatar name={b.client.name} size={32} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600 }}>{b.client.name}</div>
                  <div className="small faint">{fmtPhone(b.client.phone)}</div>
                </div>
                <div className="seg">
                  <button className={b.status === 'attended' ? 'on ok' : ''} onClick={() => setStatus(b, 'attended')} disabled={s.cancelled}>
                    {t('Был')}
                  </button>
                  <button className={b.status === 'no_show' ? 'on bad' : ''} onClick={() => setStatus(b, 'no_show')} disabled={s.cancelled}>
                    {t('Не пришёл')}
                  </button>
                </div>
                <button className="btn btn-ghost icon-btn" onClick={() => unbook(b)} aria-label={t('Убрать из списка')} title={t('Убрать из списка')}>
                  <Icon name="close" size={16} />
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="small faint">{t('Отметка «Был» списывает занятие с абонемента, как вход на ресепшене.')}</div>
      </div>
    </Modal>
  );
}

function ClassForm({ initial, onClose, onSaved }: { initial: Partial<ClassSession>; onClose: () => void; onSaved: () => void }) {
  const isNew = !initial.id;
  const staffQ = useLoad<Staff[]>('/staff');
  const staff = (staffQ.data ?? []).filter((s) => s.active);
  const [f, setF] = useState({
    name: initial.name ?? '',
    trainerId: initial.trainerId ?? null,
    date: initial.date!,
    start: hhmm(initial.start ?? 18 * 60),
    duration: initial.duration ?? 60,
    capacity: initial.capacity ?? 12,
    note: initial.note ?? '',
    repeat: false,
    weeks: 8,
    applyToSeries: false,
  });
  const set = (k: keyof typeof f, v: any) => setF((s) => ({ ...s, [k]: v }));
  const { busy, run } = useAction();

  const save = () =>
    run(async () => {
      const body: any = {
        name: f.name,
        trainerId: f.trainerId,
        date: f.date,
        start: toMin(f.start),
        duration: Number(f.duration),
        capacity: Number(f.capacity),
        note: f.note,
      };
      if (isNew) await api('/classes', { body: { ...body, repeatWeeks: f.repeat ? Number(f.weeks) : 1 } });
      else await api(`/classes/${initial.id}`, { method: 'PATCH', body: { ...body, applyToSeries: f.applyToSeries } });
      onSaved();
    }, isNew ? t('Занятие создано') : t('Изменения сохранены'));

  return (
    <Modal
      title={isNew ? t('Новое занятие') : t('Редактировать занятие')}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            {t('Отмена')}
          </button>
          <button className="btn btn-primary" onClick={save} disabled={busy || !f.name.trim()}>
            {isNew ? t('Создать') : t('Сохранить')}
          </button>
        </>
      }
    >
      <div className="stack">
        <div className="grid-2">
          <Field label={t('Название')}>
            <input className="input" value={f.name} onChange={(e) => set('name', e.target.value)} placeholder={t('Например, Йога')} autoFocus />
          </Field>
          <Field label={t('Тренер')}>
            <select className="input" value={f.trainerId ?? ''} onChange={(e) => set('trainerId', e.target.value ? Number(e.target.value) : null)}>
              <option value="">{t('Без тренера')}</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="grid-2">
          <Field label={t('Дата')}>
            <input type="date" className="input" value={f.date} onChange={(e) => set('date', e.target.value)} />
          </Field>
          <Field label={t('Время')}>
            <input type="time" className="input" value={f.start} onChange={(e) => set('start', e.target.value)} />
          </Field>
        </div>
        <div className="grid-2">
          <Field label={t('Длительность, мин')}>
            <input type="number" className="input" min={10} step={5} value={f.duration} onChange={(e) => set('duration', e.target.value)} />
          </Field>
          <Field label={t('Мест')}>
            <input type="number" className="input" min={1} value={f.capacity} onChange={(e) => set('capacity', e.target.value)} />
          </Field>
        </div>
        <Field label={t('Комментарий')}>
          <input className="input" value={f.note} onChange={(e) => set('note', e.target.value)} placeholder={t('Например, взять коврик')} />
        </Field>
        {isNew ? (
          <label className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
            <Switch checked={f.repeat} onChange={(v) => set('repeat', v)} label={t('Повторять каждую неделю')} />
            <span>{t('Повторять каждую неделю')}</span>
            {f.repeat && (
              <>
                <input type="number" className="input" style={{ width: 80 }} min={2} max={26} value={f.weeks} onChange={(e) => set('weeks', e.target.value)} aria-label={t('Сколько недель')} />
                <span className="muted">{t('недель')}</span>
              </>
            )}
          </label>
        ) : (
          initial.seriesId && (
            <label className="check">
              <input type="checkbox" checked={f.applyToSeries} onChange={(e) => set('applyToSeries', e.target.checked)} />
              <span>{t('Применить ко всем следующим занятиям серии')}</span>
            </label>
          )
        )}
      </div>
    </Modal>
  );
}
