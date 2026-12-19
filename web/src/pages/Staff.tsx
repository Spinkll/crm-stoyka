import { t } from '../i18n';
import { useState } from 'react';
import { useAuth } from '../auth';
import { api, fmtDate, fmtPhone, Item, ROLE, Staff, STAFF_COLORS, weekdayFull } from '../lib';
import { Avatar, Field, Icon, Modal, Switch, useAction, useLoad } from '../ui';

export default function StaffPage() {
  const { business } = useAuth();
  const q = useLoad<Staff[]>('/staff');
  const catalog = useLoad<{ items: Item[] }>('/catalog');
  const [edit, setEdit] = useState<Partial<Staff> | null>(null);
  const services = (catalog.data?.items ?? []).filter((i) => i.kind === 'service' && i.active);
  const list = q.data ?? [];

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t('Персонал')}</h1>
          <div className="page-sub">{t('Мастера в расписании, доступы в систему и процент с услуг')}</div>
        </div>
        <div className="page-actions">
          <button
            className="btn btn-primary"
            onClick={() => setEdit({ active: true, bookable: business!.modules.schedule, serviceIds: [], color: STAFF_COLORS[list.length % STAFF_COLORS.length], role: 'staff' })}
          >
            <Icon name="plus" size={18} /> {t('Добавить сотрудника')}
          </button>
        </div>
      </div>

      <div className="staff-grid">
        {list.map((s) => (
          <button key={s.id} className={'staff-card' + (s.active ? '' : ' off')} onClick={() => setEdit(s)}>
            <div className="row">
              <Avatar name={s.name} color={s.color} size={42} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 650, fontSize: 16 }}>{s.name}</div>
                <div className="small muted">{s.position || ROLE[s.role]}</div>
              </div>
            </div>
            <div className="row row-wrap" style={{ gap: 6 }}>
              {s.role !== 'staff' && <span className="badge plain">{ROLE[s.role]}</span>}
              {s.bookable && <span className="badge st-confirmed">{t('В расписании')}</span>}
              {!!s.schedule?.length && <span className="badge plain">{t('Свой график')}</span>}
              {s.email && <span className="badge plain">{t('Есть доступ')}</span>}
              {!s.active && <span className="badge st-cancelled">{t('Отключён')}</span>}
            </div>
            <div className="small muted">
              {s.phone ? fmtPhone(s.phone) : t('Телефон не указан')}
              {s.commissionPercent > 0 && <>, {t('{n}% с услуг', { n: s.commissionPercent })}</>}
            </div>
          </button>
        ))}
      </div>

      {edit && (
        <StaffModal
          staff={edit}
          services={services}
          onClose={() => setEdit(null)}
          onSaved={() => {
            setEdit(null);
            q.reload();
          }}
        />
      )}
    </>
  );
}

function StaffModal({ staff, services, onClose, onSaved }: { staff: Partial<Staff>; services: Item[]; onClose: () => void; onSaved: () => void }) {
  const { user, business } = useAuth();
  const isNew = !staff.id;
  const isOwner = staff.role === 'owner';
  const [f, setF] = useState({
    name: staff.name ?? '',
    position: staff.position ?? '',
    phone: staff.phone ?? '',
    color: staff.color ?? STAFF_COLORS[0],
    commissionPercent: staff.commissionPercent ?? 0,
    bookable: staff.bookable ?? false,
    active: staff.active ?? true,
    serviceIds: staff.serviceIds ?? [],
    ownSchedule: !!staff.schedule?.length,
    schedule: (staff.schedule?.length === 7 ? staff.schedule : business!.workHours).map((h) => ({ ...h })),
    daysOff: [...(staff.daysOff ?? [])].sort(),
    newDayOff: '',
    role: staff.role ?? 'staff',
    access: !!staff.email,
    email: staff.email ?? '',
    password: '',
  });
  const set = (k: keyof typeof f, v: any) => setF((s) => ({ ...s, [k]: v }));
  const { busy, run } = useAction();

  const save = () =>
    run(async () => {
      const body: any = {
        name: f.name.trim(),
        position: f.position,
        phone: f.phone,
        color: f.color,
        commissionPercent: Number(f.commissionPercent) || 0,
        bookable: f.bookable,
        serviceIds: f.serviceIds,
        schedule: f.ownSchedule ? f.schedule : null,
        daysOff: f.daysOff,
      };
      if (!isOwner) {
        body.role = f.role;
        body.active = f.active;
        body.email = f.access ? f.email : '';
      }
      if (f.access && f.password) body.password = f.password;
      if (isNew) await api('/staff', { body });
      else await api(`/staff/${staff.id}`, { method: 'PATCH', body });
      onSaved();
    }, isNew ? t('Сотрудник добавлен') : t('Изменения сохранены'));

  const toggleSvc = (id: number) =>
    set('serviceIds', f.serviceIds.includes(id) ? f.serviceIds.filter((x) => x !== id) : [...f.serviceIds, id]);

  return (
    <Modal
      wide
      title={isNew ? t('Новый сотрудник') : f.name}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            {t('Отмена')}
          </button>
          <button className="btn btn-primary" onClick={save} disabled={busy || !f.name.trim() || (f.access && isNew && !f.password)}>
            {isNew ? t('Добавить') : t('Сохранить')}
          </button>
        </>
      }
    >
      <div className="stack">
        <div className="grid-3">
          <Field label={t('Имя')}>
            <input className="input" value={f.name} onChange={(e) => set('name', e.target.value)} autoFocus />
          </Field>
          <Field label={t('Должность')}>
            <input className="input" value={f.position} onChange={(e) => set('position', e.target.value)} placeholder={t('Барбер, бариста…')} />
          </Field>
          <Field label={t('Телефон')}>
            <input className="input" inputMode="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} />
          </Field>
        </div>

        <div className="grid-2">
          <div className="field">
            <span>{t('Цвет в расписании')}</span>
            <div className="swatches">
              {STAFF_COLORS.map((c) => (
                <button key={c} type="button" className={f.color === c ? 'on' : ''} style={{ background: c }} onClick={() => set('color', c)} aria-label={t('Цвет ') + c} />
              ))}
            </div>
          </div>
          <Field label={t('Процент с услуг')} hint={t('Считается в отчёте по сотрудникам')}>
            <input className="input" type="number" min={0} max={100} value={f.commissionPercent} onChange={(e) => set('commissionPercent', e.target.value)} />
          </Field>
        </div>

        <label className="row" style={{ gap: 12 }}>
          <Switch checked={f.bookable} onChange={(v) => set('bookable', v)} label={t('Принимает записи')} />
          <span>
            <b style={{ fontWeight: 600 }}>{t('Принимает записи')}</b>
            <div className="small muted">{t('Появится колонкой в расписании и в онлайн-записи')}</div>
          </span>
        </label>

        {f.bookable && services.length > 0 && (
          <div className="field">
            <span>{t('Какие услуги выполняет')} {f.serviceIds.length === 0 && <i className="faint">{t('(сейчас — все)')}</i>}</span>
            <div className="svc-pick">
              {services.map((s) => (
                <label key={s.id} className="check small">
                  <input type="checkbox" checked={f.serviceIds.includes(s.id)} onChange={() => toggleSvc(s.id)} />
                  {s.name}
                </label>
              ))}
            </div>
          </div>
        )}

        {f.bookable && (
          <div className="stack" style={{ gap: 10 }}>
            <label className="row" style={{ gap: 12 }}>
              <Switch checked={f.ownSchedule} onChange={(v) => set('ownSchedule', v)} label={t('Свой график работы')} />
              <span>
                <b style={{ fontWeight: 600 }}>{t('Свой график работы')}</b>
                <div className="small muted">{f.ownSchedule ? t('Онлайн-запись предлагает только эти часы') : t('Работает по часам заведения')}</div>
              </span>
            </label>
            {f.ownSchedule && (
              <div className="panel" style={{ padding: '4px 14px' }}>
                {f.schedule.map((h, i) => (
                  <div className="hours-row" key={i}>
                    <span style={{ fontWeight: 500 }}>{weekdayFull(i)}</span>
                    <input type="time" className="input" value={h.open} disabled={h.off} onChange={(e) => set('schedule', f.schedule.map((x, j) => (j === i ? { ...x, open: e.target.value } : x)))} aria-label={`${weekdayFull(i)}: ${t('открытие')}`} />
                    <input type="time" className="input" value={h.close} disabled={h.off} onChange={(e) => set('schedule', f.schedule.map((x, j) => (j === i ? { ...x, close: e.target.value } : x)))} aria-label={`${weekdayFull(i)}: ${t('закрытие')}`} />
                    <label className="row small" style={{ gap: 6 }}>
                      <Switch checked={!h.off} onChange={(v) => set('schedule', f.schedule.map((x, j) => (j === i ? { ...x, off: !v } : x)))} label={`${weekdayFull(i)}: ${t('рабочий день')}`} />
                      {h.off ? t('выходной') : t('работает')}
                    </label>
                  </div>
                ))}
              </div>
            )}
            <div className="field">
              <span>{t('Выходные и отпуск')}</span>
              <div className="row" style={{ flexWrap: 'wrap' }}>
                <input type="date" className="input" style={{ width: 170 }} value={f.newDayOff} onChange={(e) => set('newDayOff', e.target.value)} aria-label={t('Дата выходного')} />
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={!f.newDayOff || f.daysOff.includes(f.newDayOff)}
                  onClick={() => setF((s) => ({ ...s, daysOff: [...s.daysOff, s.newDayOff].sort(), newDayOff: '' }))}
                >
                  {t('Добавить день')}
                </button>
                {f.daysOff.map((d) => (
                  <span className="chip-x" key={d}>
                    {fmtDate(d)}
                    <button type="button" onClick={() => set('daysOff', f.daysOff.filter((x) => x !== d))} aria-label={t('Убрать')}>
                      <Icon name="close" size={13} />
                    </button>
                  </span>
                ))}
              </div>
              <small>{t('В эти дни мастер не появится в онлайн-записи, а его колонка в расписании будет затенена.')}</small>
            </div>
          </div>
        )}

        <hr className="rule" style={{ margin: '4px 0' }} />

        {isOwner ? (
          <div className="small muted">{t('Это владелец заведения: полный доступ, email {email}.', { email: staff.email ?? '' })}</div>
        ) : (
          <>
            <label className="row" style={{ gap: 12 }}>
              <Switch checked={f.access} onChange={(v) => set('access', v)} label={t('Доступ в систему')} />
              <span>
                <b style={{ fontWeight: 600 }}>{t('Доступ в систему')}</b>
                <div className="small muted">{t('Сотрудник сможет входить со своего устройства')}</div>
              </span>
            </label>
            {f.access && (
              <div className="grid-3">
                <Field label={t('Email для входа')}>
                  <input className="input" type="email" value={f.email} onChange={(e) => set('email', e.target.value)} />
                </Field>
                <Field label={isNew || !staff.email ? t('Пароль') : t('Новый пароль')} hint={!isNew && staff.email ? t('Оставьте пустым, чтобы не менять') : t('Минимум 6 символов')}>
                  <input className="input" type="password" value={f.password} onChange={(e) => set('password', e.target.value)} autoComplete="new-password" />
                </Field>
                <Field label={t('Роль')} hint={f.role === 'admin' ? t('Отчёты, настройки, персонал') : t('Расписание, касса, клиенты')}>
                  <select className="input" value={f.role} onChange={(e) => set('role', e.target.value)} disabled={user!.role !== 'owner'}>
                    <option value="staff">{t('Сотрудник')}</option>
                    <option value="admin">{t('Администратор')}</option>
                  </select>
                </Field>
              </div>
            )}
            {!isNew && staff.id !== user!.id && (
              <label className="row" style={{ gap: 12 }}>
                <Switch checked={f.active} onChange={(v) => set('active', v)} label={t('Работает')} />
                <span>{f.active ? t('Работает') : t('Отключён: не виден в расписании и не может войти')}</span>
              </label>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
