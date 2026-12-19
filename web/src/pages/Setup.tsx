import { FormEvent, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { lang, t } from '../i18n';
import { api, BUSINESS_TYPES, BusinessType, CURRENCIES, DayHours, Modules, MODULES, typeLabel, weekdayFull } from '../lib';
import { Field, Icon, LangSwitch, Switch } from '../ui';
import { BrandMark } from '../App';
import { TYPE_ICONS } from './Auth';

interface Preset {
  type: BusinessType;
  modules: Modules;
  hours: DayHours[];
  staffPosition: string;
  categories: { name: string; kind: 'service' | 'product'; count: number; sample: string[] }[];
}

/** Короткое описание отрасли на карточке. Ключи перевода. */
const TYPE_TEXT: Record<BusinessType, string> = {
  barbershop: 'Записи к мастерам, онлайн-запись, продажа косметики',
  spa: 'Сеансы и процедуры по записи, онлайн-запись, продажа косметики',
  beauty: 'Маникюр, брови, волосы: записи к мастерам и онлайн-запись',
  cafe: 'Заказы в зале и с собой, доска для кухни, меню',
  coffee: 'Быстрая касса, заказы для бара, бонусы гостям',
  gym: 'Абонементы, отметка входа, персональные тренировки, бар',
  other: 'Записи и касса без готового каталога, настроите под себя',
};

const STEPS = ['Тип заведения', 'Заведение', 'Разделы', 'Владелец'];

/** Функции, которые есть всегда, независимо от типа */
const ALWAYS = ['Клиентская база', 'Персонал', 'Отчёты'];

export default function Setup() {
  const { signIn, refreshSetup, setup } = useAuth();
  const nav = useNavigate();
  const [presets, setPresets] = useState<Preset[] | null>(null);
  const [step, setStep] = useState(0);
  const [type, setType] = useState<BusinessType>('barbershop');
  const [biz, setBiz] = useState({ name: '', phone: '', address: '', currency: 'UAH' });
  const [hours, setHours] = useState<DayHours[]>([]);
  const [modules, setModules] = useState<Modules | null>(null);
  const [demo, setDemo] = useState(true);
  const [owner, setOwner] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  useEffect(() => {
    api<Preset[]>(`/setup/presets?locale=${lang()}`).then(setPresets);
  }, []);

  const preset = presets?.find((p) => p.type === type);

  // при смене типа — часы и разделы из его пресета
  useEffect(() => {
    if (!preset) return;
    setHours(preset.hours.map((h) => ({ ...h })));
    setModules({ ...preset.modules });
  }, [type, presets]);

  const features = useMemo(() => {
    if (!modules) return [];
    return [
      ...MODULES.map((m) => ({ title: t(m.title), on: modules[m.key] })),
      ...ALWAYS.map((a) => ({ title: t(a), on: true })),
    ].sort((a, z) => Number(z.on) - Number(a.on));
  }, [modules]);

  const canNext = [true, biz.name.trim().length >= 2, true, owner.name.trim().length >= 2 && /\S+@\S+\.\S+/.test(owner.email) && owner.password.length >= 6][step];

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (step < 3) {
      if (canNext) setStep(step + 1);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const r = await api('/auth/register', {
        body: {
          type,
          businessName: biz.name,
          phone: biz.phone,
          address: biz.address,
          currency: biz.currency,
          timezone,
          locale: lang(),
          workHours: hours,
          modules,
          demo,
          ownerName: owner.name,
          email: owner.email,
          password: owner.password,
        },
      });
      signIn(r);
      await refreshSetup();
      nav('/');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const setHour = (i: number, patch: Partial<DayHours>) => setHours((hs) => hs.map((h, j) => (j === i ? { ...h, ...patch } : h)));

  return (
    <div className="setup">
      <header className="setup-top">
        <div className="row">
          <BrandMark size={32} />
          <span className="brand-name" style={{ color: 'var(--forest)', fontSize: 19 }}>
            {t('Стойка')}
          </span>
        </div>
        <span className="spacer" />
        {!setup?.needsSetup && (
          <a className="btn btn-ghost btn-sm" href="/login">
            {t('Уже есть аккаунт? Войти')}
          </a>
        )}
        <LangSwitch />
      </header>

      <ol className="setup-steps" aria-label={t('Шаги настройки')}>
        {STEPS.map((s, i) => (
          <li key={s} className={i === step ? 'on' : i < step ? 'done' : ''}>
            <button type="button" onClick={() => i < step && setStep(i)} disabled={i > step} aria-current={i === step ? 'step' : undefined}>
              <span className="setup-num">{i < step ? <Icon name="check" size={15} /> : i + 1}</span>
              {t(s)}
            </button>
          </li>
        ))}
      </ol>

      <form className="setup-body" onSubmit={submit}>
        {step === 0 && (
          <div className="setup-split">
            <div>
              <h1 className="setup-title">{t('Чем занимается ваше заведение?')}</h1>
              <p className="muted" style={{ margin: '8px 0 22px' }}>
                {t('От этого зависят разделы системы и стартовый каталог. Всё можно поменять позже в настройках.')}
              </p>
              <div className="setup-types" role="radiogroup" aria-label={t('Тип заведения')}>
                {BUSINESS_TYPES.map((bt) => (
                  <button
                    type="button"
                    key={bt.id}
                    role="radio"
                    aria-checked={type === bt.id}
                    className={'setup-type' + (type === bt.id ? ' on' : '')}
                    onClick={() => setType(bt.id)}
                  >
                    <span className="setup-type-icon">
                      <Icon name={TYPE_ICONS[bt.id]} size={24} />
                    </span>
                    <span className="setup-type-name">{bt.label}</span>
                    <span className="setup-type-text">{t(TYPE_TEXT[bt.id])}</span>
                  </button>
                ))}
              </div>
            </div>

            <aside className="setup-preview" aria-live="polite">
              <div className="setup-preview-kicker">{typeLabel(type)}</div>
              <h2 className="setup-preview-title">{t('Что будет в системе')}</h2>
              <ul className="setup-features">
                {features.map((f) => (
                  <li key={f.title} className={f.on ? '' : 'off'}>
                    <Icon name={f.on ? 'check' : 'minus'} size={16} />
                    {f.title}
                  </li>
                ))}
              </ul>
              {preset && preset.categories.some((c) => c.count > 0) && (
                <>
                  <h3 className="setup-preview-sub">{t('Стартовый каталог')}</h3>
                  {preset.categories
                    .filter((c) => c.count > 0)
                    .map((c) => (
                      <div className="setup-cat" key={c.name}>
                        <div className="row" style={{ justifyContent: 'space-between' }}>
                          <b>{c.name}</b>
                          <span className="setup-cat-count">{c.count}</span>
                        </div>
                        <div className="setup-cat-sample">{c.sample.join(', ')}</div>
                      </div>
                    ))}
                </>
              )}
            </aside>
          </div>
        )}

        {step === 1 && (
          <div className="setup-narrow">
            <h1 className="setup-title">{t('Расскажите о заведении')}</h1>
            <p className="muted" style={{ margin: '8px 0 22px' }}>
              {t('Название и контакты увидят клиенты на странице онлайн-записи.')}
            </p>
            <div className="stack">
              <Field label={t('Название')}>
                <input className="input" value={biz.name} onChange={(e) => setBiz({ ...biz, name: e.target.value })} placeholder={t('Например, Борода и Ко')} autoFocus />
              </Field>
              <div className="grid-2">
                <Field label={t('Телефон')}>
                  <input className="input" inputMode="tel" value={biz.phone} onChange={(e) => setBiz({ ...biz, phone: e.target.value })} placeholder="+380" />
                </Field>
                <Field label={t('Валюта')}>
                  <select className="input" value={biz.currency} onChange={(e) => setBiz({ ...biz, currency: e.target.value })}>
                    {CURRENCIES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field label={t('Адрес')}>
                <input className="input" value={biz.address} onChange={(e) => setBiz({ ...biz, address: e.target.value })} />
              </Field>
              <div className="field">
                <span>{t('Часы работы')}</span>
                <div className="panel" style={{ padding: '6px 16px' }}>
                  {hours.map((h, i) => (
                    <div className="hours-row" key={i}>
                      <span style={{ fontWeight: 500 }}>{weekdayFull(i)}</span>
                      <input type="time" className="input" value={h.open} disabled={h.off} onChange={(e) => setHour(i, { open: e.target.value })} aria-label={`${weekdayFull(i)}: ${t('открытие')}`} />
                      <input type="time" className="input" value={h.close} disabled={h.off} onChange={(e) => setHour(i, { close: e.target.value })} aria-label={`${weekdayFull(i)}: ${t('закрытие')}`} />
                      <label className="row small" style={{ gap: 6 }}>
                        <Switch checked={!h.off} onChange={(v) => setHour(i, { off: !v })} label={`${weekdayFull(i)}: ${t('рабочий день')}`} />
                        {h.off ? t('выходной') : t('работаем')}
                      </label>
                    </div>
                  ))}
                </div>
                <small>{t('Часовой пояс: {tz}', { tz: timezone })}</small>
              </div>
            </div>
          </div>
        )}

        {step === 2 && modules && (
          <div className="setup-narrow">
            <h1 className="setup-title">{t('Какие разделы включить?')}</h1>
            <p className="muted" style={{ margin: '8px 0 22px' }}>
              {t('Мы включили то, что обычно нужно заведению типа «{type}». Лишнее можно выключить, меню станет короче.', { type: typeLabel(type) })}
            </p>
            <div className="panel" style={{ padding: '4px 20px' }}>
              {MODULES.map((m) => (
                <div className="module-row" key={m.key}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600 }}>{t(m.title)}</div>
                    <div className="small muted">{t(m.text)}</div>
                  </div>
                  <Switch checked={modules[m.key]} onChange={(v) => setModules({ ...modules, [m.key]: v })} label={t(m.title)} />
                </div>
              ))}
            </div>
            <label className="check panel" style={{ marginTop: 16, padding: 16 }}>
              <input type="checkbox" checked={demo} onChange={(e) => setDemo(e.target.checked)} />
              <span>
                {t('Заполнить демо-данными')}
                <div className="small muted">{t('Сотрудники, клиенты и продажи за 3 недели, чтобы сразу посмотреть отчёты')}</div>
              </span>
            </label>
          </div>
        )}

        {step === 3 && (
          <div className="setup-narrow">
            <h1 className="setup-title">{t('Аккаунт владельца')}</h1>
            <p className="muted" style={{ margin: '8px 0 22px' }}>
              {t('У владельца полный доступ. Сотрудникам вы потом создадите свои входы в разделе «Персонал».')}
            </p>
            <div className="stack">
              <Field label={t('Ваше имя')}>
                <input className="input" value={owner.name} onChange={(e) => setOwner({ ...owner, name: e.target.value })} autoComplete="name" autoFocus />
              </Field>
              <div className="grid-2">
                <Field label="Email">
                  <input className="input" type="email" value={owner.email} onChange={(e) => setOwner({ ...owner, email: e.target.value })} autoComplete="email" />
                </Field>
                <Field label={t('Пароль')} hint={t('Минимум 6 символов')}>
                  <input className="input" type="password" value={owner.password} onChange={(e) => setOwner({ ...owner, password: e.target.value })} autoComplete="new-password" />
                </Field>
              </div>
              <div className="setup-summary">
                <Icon name={TYPE_ICONS[type]} size={22} />
                <div>
                  <b>{biz.name}</b>
                  <div className="small muted">
                    {typeLabel(type)}, {t('разделов включено: {n}', { n: modules ? Object.values(modules).filter(Boolean).length : 0 })}
                    {demo ? `, ${t('с демо-данными')}` : ''}
                  </div>
                </div>
              </div>
              {error && <div className="alert">{error}</div>}
            </div>
          </div>
        )}

        <div className="setup-foot">
          {step > 0 && (
            <button type="button" className="btn btn-lg" onClick={() => setStep(step - 1)}>
              {t('Назад')}
            </button>
          )}
          <span className="spacer" />
          <button className="btn btn-primary btn-lg" disabled={!canNext || busy || !presets}>
            {step < 3 ? t('Дальше') : busy ? t('Создаём…') : t('Запустить систему')}
          </button>
        </div>
      </form>
    </div>
  );
}
