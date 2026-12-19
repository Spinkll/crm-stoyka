import { t } from '../i18n';
import { useState } from 'react';
import { useAuth } from '../auth';
import { api, Business, BUSINESS_TYPES, CURRENCIES, Modules, MODULES, TIMEZONES, weekdayFull } from '../lib';
import { Field, Icon, Switch, useAction, useToast } from '../ui';


export default function Settings() {
  const { business, setBusiness } = useAuth();
  const [f, setF] = useState<Business>(JSON.parse(JSON.stringify(business)));
  const { busy, run } = useAction();
  const toast = useToast();
  const set = <K extends keyof Business>(k: K, v: Business[K]) => setF((s) => ({ ...s, [k]: v }));
  const setHours = (i: number, patch: any) => set('workHours', f.workHours.map((h, j) => (j === i ? { ...h, ...patch } : h)));
  const setModule = (k: keyof Modules, v: boolean) => set('modules', { ...f.modules, [k]: v });

  const save = () =>
    run(async () => {
      const { id, slug, ...rest } = f as any;
      delete rest.createdAt;
      delete rest.orderSeq;
      const b = await api<Business>('/business', { method: 'PATCH', body: rest });
      setBusiness(b);
      setF(JSON.parse(JSON.stringify(b)));
    }, t('Настройки сохранены'));

  const bookingUrl = `${location.origin}/b/${f.slug}`;
  const dirty = JSON.stringify(f) !== JSON.stringify(business);

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t('Настройки')}</h1>
        </div>
        <div className="page-actions">
          <button className="btn btn-primary" onClick={save} disabled={busy || !dirty}>
            {dirty ? t('Сохранить изменения') : t('Всё сохранено')}
          </button>
        </div>
      </div>

      <div className="settings">
        <div className="stack" style={{ gap: 20 }}>
          <section className="panel stack">
            <h2 className="panel-title">{t('Заведение')}</h2>
            <Field label={t('Название')}>
              <input className="input" value={f.name} onChange={(e) => set('name', e.target.value)} />
            </Field>
            <div className="grid-2">
              <Field label={t('Тип')} hint={t('Меняет подписи; каталог и данные остаются')}>
                <select className="input" value={f.type} onChange={(e) => set('type', e.target.value as any)}>
                  {BUSINESS_TYPES.map((tk) => (
                    <option key={tk.id} value={tk.id}>
                      {tk.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t('Телефон')}>
                <input className="input" value={f.phone ?? ''} onChange={(e) => set('phone', e.target.value)} />
              </Field>
            </div>
            <Field label={t('Адрес')}>
              <input className="input" value={f.address ?? ''} onChange={(e) => set('address', e.target.value)} />
            </Field>
            <div className="grid-2">
              <Field label={t('Валюта')}>
                <select className="input" value={f.currency} onChange={(e) => set('currency', e.target.value)}>
                  {CURRENCIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <Field label={t('Часовой пояс')}>
                <select className="input" value={f.timezone} onChange={(e) => set('timezone', e.target.value)}>
                  {[...new Set([f.timezone, ...TIMEZONES])].map((z) => (
                    <option key={z}>{z}</option>
                  ))}
                </select>
              </Field>
            </div>
          </section>

          <section className="panel">
            <h2 className="panel-title" style={{ marginBottom: 8 }}>
              {t('Часы работы')}
            </h2>
            {f.workHours.map((h, i) => (
              <div className="hours-row" key={i}>
                <span style={{ fontWeight: 500 }}>{weekdayFull(i)}</span>
                <input type="time" className="input" value={h.open} disabled={h.off} onChange={(e) => setHours(i, { open: e.target.value })} aria-label={`${weekdayFull(i)}: ${t('открытие')}`} />
                <input type="time" className="input" value={h.close} disabled={h.off} onChange={(e) => setHours(i, { close: e.target.value })} aria-label={`${weekdayFull(i)}: ${t('закрытие')}`} />
                <label className="row small" style={{ gap: 6 }}>
                  <Switch checked={!h.off} onChange={(v) => setHours(i, { off: !v })} label={`${weekdayFull(i)}: ${t('рабочий день')}`} />
                  {h.off ? t('выходной') : t('работаем')}
                </label>
              </div>
            ))}
            {f.modules.schedule && (
              <Field label={t('Шаг сетки записи')}>
                <select className="input" style={{ maxWidth: 200 }} value={f.slotStep} onChange={(e) => set('slotStep', Number(e.target.value))}>
                  {[5, 10, 15, 20, 30, 60].map((s) => (
                    <option key={s} value={s}>
                      {t('{n} минут', { n: s })}
                    </option>
                  ))}
                </select>
              </Field>
            )}
          </section>
        </div>

        <div className="stack" style={{ gap: 20 }}>
          <section className="panel">
            <h2 className="panel-title" style={{ marginBottom: 4 }}>
              {t('Разделы')}
            </h2>
            <div className="small muted">{t('Включите только то, чем пользуетесь: меню станет короче')}</div>
            {MODULES.map((m) => (
              <div className="module-row" key={m.key}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600 }}>{t(m.title)}</div>
                  <div className="small muted">{t(m.text)}</div>
                </div>
                <Switch checked={f.modules[m.key]} onChange={(v) => setModule(m.key, v)} label={t(m.title)} />
              </div>
            ))}
          </section>

          {f.modules.loyalty && (
            <section className="panel stack">
              <h2 className="panel-title">{t('Бонусная программа')}</h2>
              <div className="grid-2">
                <Field label={t('Начислять с чека, %')}>
                  <input className="input" type="number" min={0} max={50} value={f.bonusPercent} onChange={(e) => set('bonusPercent', Number(e.target.value))} />
                </Field>
                <Field label={t('Оплата бонусами, до % чека')}>
                  <input className="input" type="number" min={0} max={100} value={f.bonusMaxPayPercent} onChange={(e) => set('bonusMaxPayPercent', Number(e.target.value))} />
                </Field>
              </div>
              <div className="small muted">
                {t('Чек на 1000 ₴ принесёт клиенту {n} ₴ бонусов. Бонусами можно оплатить до {pct}% следующей покупки.', { n: f.bonusPercent * 10, pct: f.bonusMaxPayPercent })}
              </div>
            </section>
          )}

          {f.modules.schedule && f.modules.onlineBooking && (
            <section className="panel stack">
              <h2 className="panel-title">{t('Ссылка на онлайн-запись')}</h2>
              <div className="small muted">{t('Разместите в Instagram, Google Maps или отправляйте клиентам в мессенджерах')}</div>
              <div className="row">
                <input className="input" readOnly value={bookingUrl} onFocus={(e) => e.target.select()} aria-label={t('Ссылка на онлайн-запись')} />
                <button
                  className="btn"
                  onClick={() => navigator.clipboard.writeText(bookingUrl).then(() => toast(t('Ссылка скопирована')))}
                >
                  <Icon name="copy" size={17} /> {t('Копировать')}
                </button>
                <a className="btn" href={bookingUrl} target="_blank" rel="noreferrer">
                  {t('Открыть')}
                </a>
              </div>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
