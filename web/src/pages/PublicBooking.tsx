import { t } from '../i18n';
import { FormEvent, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { addDays, api, DayHours, fmtDate, fmtDuration, hhmm, money, todayIn, weekdayShort, weekday } from '../lib';
import { Avatar, Field, Icon, LangSwitch } from '../ui';

interface Info {
  business: {
    name: string;
    address: string | null;
    phone: string | null;
    currency: string;
    timezone: string;
    workHours: DayHours[];
    hasServices: boolean;
    hasClasses: boolean;
  };
  services: { id: number; name: string; description: string | null; price: number; duration: number }[];
  staff: { id: number; name: string; position: string | null; color: string; serviceIds: number[] }[];
}

type Step = 'service' | 'staff' | 'time' | 'contact' | 'done';
const STEPS: Step[] = ['service', 'staff', 'time', 'contact'];

export default function PublicBooking() {
  const { slug } = useParams();
  const [info, setInfo] = useState<Info | null>(null);
  const [error, setError] = useState('');
  const [step, setStep] = useState<Step>('service');
  const [mode, setMode] = useState<'service' | 'classes' | null>(null);
  const [serviceId, setServiceId] = useState<number | null>(null);
  const [staffId, setStaffId] = useState<number | null>(null);
  const [date, setDate] = useState('');
  const [slots, setSlots] = useState<number[] | null>(null);
  const [start, setStart] = useState<number | null>(null);
  const [form, setForm] = useState({ name: '', phone: '', comment: '' });
  const [result, setResult] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<Info>(`/public/${slug}`)
      .then((i) => {
        setInfo(i);
        setDate(todayIn(i.business.timezone));
        document.title = t('Запись — {name}', { name: i.business.name });
      })
      .catch((e) => setError(e.message));
  }, [slug]);

  useEffect(() => {
    if (step !== 'time' || !serviceId) return;
    setSlots(null);
    setStart(null);
    api<number[]>(`/public/${slug}/slots?serviceId=${serviceId}&date=${date}${staffId ? `&staffId=${staffId}` : ''}`)
      .then(setSlots)
      .catch(() => setSlots([]));
  }, [step, date, serviceId, staffId]);

  if (error)
    return (
      <div className="book">
        <div className="empty">
          <div className="empty-title">{error}</div>
          {t('Проверьте ссылку или свяжитесь с заведением.')}
        </div>
      </div>
    );
  if (!info) return <div className="book empty">{t('Загрузка…')}</div>;

  const cur = info.business.currency;
  const service = info.services.find((s) => s.id === serviceId);
  const master = info.staff.find((s) => s.id === staffId);
  const staffForService = info.staff.filter((s) => !s.serviceIds.length || s.serviceIds.includes(serviceId!));
  const today = todayIn(info.business.timezone);
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await api(`/public/${slug}/book`, {
        body: { serviceId, staffId: staffId ?? undefined, date, start, ...form },
      });
      setResult(r);
      setStep('done');
    } catch (err: any) {
      alert(err.message);
      if (err.status === 400) setStep('time');
    } finally {
      setBusy(false);
    }
  };

  const back = () => setStep(STEPS[Math.max(0, STEPS.indexOf(step as any) - 1)]);

  return (
    <div className="book">
      <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 10 }}>
        <LangSwitch />
      </div>
      <div className="book-head">
        <h1>{info.business.name}</h1>
        <div style={{ color: '#b5cdc3', marginTop: 4 }}>
          {[info.business.address, info.business.phone].filter(Boolean).join(', ') || t('Онлайн-запись')}
        </div>
      </div>

      {(() => {
        const both = info.business.hasServices && info.business.hasClasses;
        const m = mode ?? (both ? null : info.business.hasClasses ? 'classes' : 'service');
        if (m === null)
          return (
            <>
              <h2 className="panel-title" style={{ marginBottom: 12 }}>
                {t('Куда записаться?')}
              </h2>
              <button className="opt" onClick={() => setMode('service')}>
                <Icon name="calendar" />
                <div>
                  <div style={{ fontWeight: 600 }}>{t('Индивидуальная услуга')}</div>
                  <div className="small muted">{t('Выберите услугу, мастера и удобное время')}</div>
                </div>
              </button>
              <button className="opt" onClick={() => setMode('classes')}>
                <Icon name="group" />
                <div>
                  <div style={{ fontWeight: 600 }}>{t('Групповое занятие')}</div>
                  <div className="small muted">{t('Расписание групп на две недели и свободные места')}</div>
                </div>
              </button>
            </>
          );
        if (m === 'classes') return <ClassBooking slug={slug!} onBack={both ? () => setMode(null) : undefined} />;
        return null;
      })()}

      {(mode === 'service' || !info.business.hasClasses) && step !== 'done' && (
        <>
          <div className="book-steps" aria-hidden="true">
            {STEPS.map((s, i) => (
              <i key={s} className={i <= STEPS.indexOf(step) ? 'on' : ''} />
            ))}
          </div>
          {(step !== 'service' || (info.business.hasClasses && info.business.hasServices)) && (
            <button className="btn btn-ghost btn-sm" onClick={() => (step === 'service' ? setMode(null) : back())} style={{ marginBottom: 10 }}>
              <Icon name="left" size={16} /> {t('Назад')}
            </button>
          )}
        </>
      )}

      {(mode === 'service' || !info.business.hasClasses) && step === 'service' && (
        <>
          <h2 className="panel-title" style={{ marginBottom: 12 }}>
            {t('Выберите услугу')}
          </h2>
          {info.services.map((s) => (
            <button key={s.id} className="opt" onClick={() => (setServiceId(s.id), setStaffId(null), setStep('staff'))}>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600 }}>{s.name}</div>
                <div className="small muted">{fmtDuration(s.duration)}</div>
              </div>
              <b className="num">{money(s.price, cur)}</b>
            </button>
          ))}
        </>
      )}

      {step === 'staff' && (
        <>
          <h2 className="panel-title" style={{ marginBottom: 12 }}>
            {t('Выберите мастера')}
          </h2>
          <button className="opt" onClick={() => (setStaffId(null), setStep('time'))}>
            <span className="avatar" style={{ background: 'var(--sunk)', color: 'var(--forest)' }}>
              <Icon name="users" size={18} />
            </span>
            <div style={{ fontWeight: 600 }}>{t('Любой свободный мастер')}</div>
          </button>
          {staffForService.map((s) => (
            <button key={s.id} className="opt" onClick={() => (setStaffId(s.id), setStep('time'))}>
              <Avatar name={s.name} color={s.color} />
              <div>
                <div style={{ fontWeight: 600 }}>{s.name}</div>
                {s.position && <div className="small muted">{s.position}</div>}
              </div>
            </button>
          ))}
        </>
      )}

      {step === 'time' && (
        <>
          <h2 className="panel-title" style={{ marginBottom: 12 }}>
            {t('Дата и время')}
          </h2>
          <div className="days">
            {days.map((d) => (
              <button key={d} className={'day' + (d === date ? ' on' : '')} onClick={() => setDate(d)} disabled={info.business.workHours[weekday(d)].off}>
                <small>{weekdayShort(weekday(d))}</small>
                <b>{Number(d.slice(8))}</b>
              </button>
            ))}
          </div>
          {slots === null ? (
            <div className="muted">{t('Ищем свободное время…')}</div>
          ) : !slots.length ? (
            <div className="empty" style={{ padding: 24 }}>
              <div className="empty-title">{t('На {date} свободного времени нет', { date: fmtDate(date) })}</div>
              {master ? t('Выберите другой день или другого мастера.') : t('Выберите другой день.')}
            </div>
          ) : (
            <div className="times">
              {slots.map((tk) => (
                <button key={tk} className={start === tk ? 'on' : ''} onClick={() => (setStart(tk), setStep('contact'))}>
                  {hhmm(tk)}
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {step === 'contact' && service && start !== null && (
        <form className="stack" onSubmit={submit}>
          <div className="panel" style={{ padding: 16 }}>
            <div style={{ fontWeight: 600 }}>{service.name}</div>
            <div className="muted small">
              {fmtDate(date)}, {hhmm(start)}
              {master ? ', ' + t('мастер {name}', { name: master.name }) : ''}
            </div>
            <div style={{ fontWeight: 700, marginTop: 6 }}>{money(service.price, cur)}</div>
          </div>
          <Field label={t('Ваше имя')}>
            <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" required />
          </Field>
          <Field label={t('Телефон')} hint={t('Позвоним или напишем, чтобы подтвердить запись')}>
            <input className="input" inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} autoComplete="tel" placeholder="+380" required />
          </Field>
          <Field label={t('Комментарий')}>
            <input className="input" value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} placeholder={t('Необязательно')} />
          </Field>
          <button className="btn btn-primary btn-lg" disabled={busy}>
            {busy ? t('Записываем…') : t('Записаться')}
          </button>
        </form>
      )}

      {step === 'done' && result && (
        <div className="panel" style={{ textAlign: 'center', padding: 32 }}>
          <div className="done-mark">
            <Icon name="check" size={32} />
          </div>
          <h2 className="page-title" style={{ fontSize: 22 }}>
            {t('Вы записаны')}
          </h2>
          <p className="muted">
            {t('{service}, {date} в {time}', { service: result.service, date: fmtDate(result.date), time: hhmm(result.start) })}
            {result.staff ? ', ' + t('мастер {name}', { name: result.staff }) : ''}. {t('Скоро с вами свяжутся для подтверждения.')}
          </p>
          <button
            className="btn"
            onClick={() => {
              setStep('service');
              setResult(null);
              setStart(null);
            }}
          >
            {t('Записаться ещё')}
          </button>
        </div>
      )}
    </div>
  );
}

interface PublicClass {
  id: number;
  name: string;
  date: string;
  start: number;
  duration: number;
  trainer: string | null;
  free: number;
  capacity: number;
}

/** Запись на групповое занятие: день → занятие → контакты */
function ClassBooking({ slug, onBack }: { slug: string; onBack?: () => void }) {
  const [list, setList] = useState<PublicClass[] | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [picked, setPicked] = useState<PublicClass | null>(null);
  const [form, setForm] = useState({ name: '', phone: '' });
  const [done, setDone] = useState<PublicClass | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () =>
    api<PublicClass[]>(`/public/${slug}/classes`).then((l) => {
      setList(l);
      setDay((d) => d ?? l[0]?.date ?? null);
    });
  useEffect(() => {
    load();
  }, [slug]);

  const days = [...new Set((list ?? []).map((c) => c.date))];
  const shown = (list ?? []).filter((c) => c.date === day);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api(`/public/${slug}/classes/${picked!.id}/book`, { body: form });
      setDone(picked);
      setPicked(null);
      load();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (done)
    return (
      <div className="panel" style={{ textAlign: 'center', padding: 32 }}>
        <div className="done-mark">
          <Icon name="check" size={32} />
        </div>
        <h2 className="page-title" style={{ fontSize: 22 }}>
          {t('Вы записаны')}
        </h2>
        <p className="muted">
          {t('{service}, {date} в {time}', { service: done.name, date: fmtDate(done.date), time: hhmm(done.start) })}
        </p>
        <button className="btn" onClick={() => setDone(null)}>
          {t('Записаться ещё')}
        </button>
      </div>
    );

  if (picked)
    return (
      <form className="stack" onSubmit={submit}>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPicked(null)} style={{ alignSelf: 'flex-start' }}>
          <Icon name="left" size={16} /> {t('Назад')}
        </button>
        <div className="panel" style={{ padding: 16 }}>
          <div style={{ fontWeight: 600 }}>{picked.name}</div>
          <div className="muted small">
            {fmtDate(picked.date)}, {hhmm(picked.start)}–{hhmm(picked.start + picked.duration)}
            {picked.trainer ? `, ${t('тренер {name}', { name: picked.trainer })}` : ''}
          </div>
        </div>
        <Field label={t('Ваше имя')}>
          <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" required />
        </Field>
        <Field label={t('Телефон')}>
          <input className="input" inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} autoComplete="tel" placeholder="+380" required />
        </Field>
        <button className="btn btn-primary btn-lg" disabled={busy}>
          {busy ? t('Записываем…') : t('Записаться')}
        </button>
      </form>
    );

  return (
    <>
      {onBack && (
        <button className="btn btn-ghost btn-sm" onClick={onBack} style={{ marginBottom: 10 }}>
          <Icon name="left" size={16} /> {t('Назад')}
        </button>
      )}
      <h2 className="panel-title" style={{ marginBottom: 12 }}>
        {t('Групповые занятия')}
      </h2>
      {list === null ? (
        <div className="muted">{t('Загрузка…')}</div>
      ) : !list.length ? (
        <div className="empty">{t('В ближайшие две недели занятий нет')}</div>
      ) : (
        <>
          <div className="days">
            {days.map((d) => (
              <button key={d} className={'day' + (d === day ? ' on' : '')} onClick={() => setDay(d)}>
                <small>{weekdayShort(weekday(d))}</small>
                <b>{Number(d.slice(8))}</b>
              </button>
            ))}
          </div>
          {shown.map((c) => (
            <button key={c.id} className="opt" onClick={() => c.free > 0 && setPicked(c)} disabled={c.free === 0} style={{ opacity: c.free === 0 ? 0.55 : 1 }}>
              <span className="time-chip">{hhmm(c.start)}</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600 }}>{c.name}</div>
                <div className="small muted">
                  {c.trainer ? t('тренер {name}', { name: c.trainer }) + ', ' : ''}
                  {t('{n} мин', { n: c.duration })}
                </div>
              </div>
              <span className={'small ' + (c.free <= 2 ? 'delta-down' : 'muted')}>
                {c.free === 0 ? t('мест нет') : t('свободно {n}', { n: c.free })}
              </span>
            </button>
          ))}
        </>
      )}
    </>
  );
}
