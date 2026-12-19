import { lang, t } from '../i18n';
import { FormEvent, ReactNode, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { api, BUSINESS_TYPES, BusinessType } from '../lib';
import { Field, Icon, LangSwitch } from '../ui';
import { BrandMark } from '../App';

export const TYPE_ICONS: Record<BusinessType, string> = {
  barbershop: 'scissors',
  spa: 'leaf',
  beauty: 'sparkle',
  cafe: 'plate',
  coffee: 'cup',
  gym: 'dumbbell',
  other: 'grid',
};

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="auth">
      <div className="auth-side">
        <div className="row">
          <BrandMark size={38} />
          <span className="brand-name" style={{ fontSize: 22 }}>{t('Стойка')}</span>
        </div>
        <div>
          <div className="auth-claim">{t('Записи, касса и клиенты в одном окне')}</div>
          <p style={{ maxWidth: 420, color: '#b5cdc3', marginTop: 18 }}>
            {t('Для небольших заведений, где один администратор успевает всё: принять гостя, записать на завтра и пробить чек.')}
          </p>
        </div>
        <div className="auth-kinds">
          {BUSINESS_TYPES.filter((tk) => tk.id !== 'other').map((tk) => (
            <span key={tk.id}>{tk.label}</span>
          ))}
        </div>
      </div>
      <div className="auth-form">
        <div className="auth-lang">
          <LangSwitch />
        </div>
        <div className="auth-card">{children}</div>
      </div>
    </div>
  );
}

export function Login() {
  const { signIn, setup } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      signIn(await api('/auth/login', { body: { email, password } }));
      nav('/');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell>
      <h1 className="page-title">{t('Вход')}</h1>
      <p className="page-sub" style={{ marginBottom: 24 }}>
        {setup?.allowSignup ? (
          <>
            {t('Нет аккаунта?')} <Link to="/setup">{t('Подключить заведение')}</Link>
          </>
        ) : (
          t('Войдите с email и паролем, которые выдал владелец заведения.')
        )}
      </p>
      <form className="stack" onSubmit={submit}>
        <Field label="Email">
          <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required autoFocus />
        </Field>
        <Field label={t('Пароль')}>
          <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </Field>
        {error && <div className="alert">{error}</div>}
        <button className="btn btn-primary btn-lg" disabled={busy}>
          {busy ? t('Входим…') : t('Войти')}
        </button>
      </form>
    </Shell>
  );
}
