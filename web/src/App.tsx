import { t } from './i18n';
import { ReactNode, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth';
import { Icon, LangSwitch, ToastProvider } from './ui';
import { api, ROLE, typeLabel } from './lib';
import { Login } from './pages/Auth';
import Setup from './pages/Setup';
import Dashboard from './pages/Dashboard';
import Schedule from './pages/Schedule';
import Pos from './pages/Pos';
import Orders from './pages/Orders';
import Clients from './pages/Clients';
import Catalog from './pages/Catalog';
import StaffPage from './pages/Staff';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import PublicBooking from './pages/PublicBooking';
import CheckIn from './pages/CheckIn';
import Memberships from './pages/Memberships';
import Expenses from './pages/Expenses';
import Classes from './pages/Classes';
import Reminders from './pages/Reminders';
import Audit from './pages/Audit';

export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#F2F4F0" fillOpacity=".12" />
      <rect x="7" y="17" width="18" height="4" rx="2" fill="#F5C543" />
      <rect x="10" y="9" width="4" height="8" rx="1.5" fill="#F2F4F0" />
      <rect x="18" y="12" width="4" height="5" rx="1.5" fill="#F2F4F0" />
    </svg>
  );
}

function Layout({ children }: { children: ReactNode }) {
  const { user, business, signOut, isManager } = useAuth();
  const [menu, setMenu] = useState(false);
  const [active, setActive] = useState(0);
  const [remind, setRemind] = useState(0);
  const loc = useLocation();
  const m = business!.modules;

  useEffect(() => setMenu(false), [loc.pathname]);
  // счётчик активных заказов для кухни
  useEffect(() => {
    if (!m.kitchen) return;
    const load = () => api<any[]>('/orders?active=1&limit=200').then((l) => setActive(l.length)).catch(() => {});
    load();
    const tk = setInterval(load, 20000);
    return () => clearInterval(tk);
  }, [m.kitchen, loc.pathname]);
  // сколько напоминаний ещё не отправлено (без «давно не были» — это не срочно)
  useEffect(() => {
    api<{ items: { type: string; sentAt: string | null }[] }>('/reminders')
      .then((r) => setRemind(r.items.filter((i) => !i.sentAt && i.type !== 'lapsed').length))
      .catch(() => {});
  }, [loc.pathname]);

  const nav = [
    { to: '/', icon: 'home', label: t('Сегодня'), show: true },
    { to: '/checkin', icon: 'door', label: t('Посещения'), show: !!m.memberships },
    { to: '/memberships', icon: 'ticket', label: t('Абонементы'), show: !!m.memberships },
    { to: '/classes', icon: 'group', label: t('Групповые занятия'), show: !!m.classes },
    { to: '/schedule', icon: 'calendar', label: t('Расписание'), show: m.schedule },
    { to: '/pos', icon: 'register', label: t('Касса'), show: m.pos },
    { to: '/orders', icon: 'board', label: m.kitchen ? t('Заказы') : t('Чеки'), show: true, count: m.kitchen ? active : 0 },
    { to: '/clients', icon: 'users', label: t('Клиенты'), show: true },
    { to: '/reminders', icon: 'bell', label: t('Напоминания'), show: true, count: remind },
    { to: '/catalog', icon: 'tag', label: m.memberships ? t('Каталог') : m.schedule ? t('Услуги и товары') : t('Меню'), show: true },
    { to: '/staff', icon: 'badge', label: t('Персонал'), show: isManager },
    { to: '/reports', icon: 'chart', label: t('Отчёты'), show: isManager },
    { to: '/expenses', icon: 'wallet', label: t('Расходы'), show: isManager },
    { to: '/audit', icon: 'shield', label: t('Журнал действий'), show: user!.role === 'owner' },
    { to: '/settings', icon: 'settings', label: t('Настройки'), show: isManager },
  ];

  return (
    <div className={'app' + (menu ? ' menu-open' : '')}>
      <div className="topbar">
        <button onClick={() => setMenu(true)} aria-label={t('Открыть меню')}>
          <Icon name="menu" />
        </button>
        <strong style={{ fontFamily: 'var(--display)' }}>{business!.name}</strong>
      </div>
      <aside className="sidebar">
        <div className="brand">
          <BrandMark />
          <span className="brand-name">{t('Стойка')}</span>
        </div>
        <div className="biz">
          <div className="biz-name">{business!.name}</div>
          <div className="biz-type">{typeLabel(business!.type)}</div>
        </div>
        <nav className="nav">
          {nav
            .filter((n) => n.show)
            .map((n) => (
              <NavLink key={n.to} to={n.to} end={n.to === '/'}>
                <Icon name={n.icon} />
                {n.label}
                {!!n.count && <span className="nav-count">{n.count}</span>}
              </NavLink>
            ))}
        </nav>
        <LangSwitch dark />
        <div className="me">
          <div style={{ minWidth: 0 }}>
            <div className="me-name">{user!.name}</div>
            <div className="me-role">{ROLE[user!.role]}</div>
          </div>
          <button onClick={signOut} aria-label={t('Выйти')} title={t('Выйти')}>
            <Icon name="logout" />
          </button>
        </div>
      </aside>
      {menu && <div className="overlay" style={{ zIndex: 55, padding: 0 }} onClick={() => setMenu(false)} />}
      <main className="main">{children}</main>
    </div>
  );
}

function Private({ children, manager, owner, module }: { children: ReactNode; manager?: boolean; owner?: boolean; module?: string }) {
  const { user, business, loading, isManager, setup } = useAuth();
  if (loading) return <div className="empty">{t('Загрузка…')}</div>;
  if (!user) return <Navigate to={setup?.needsSetup ? '/setup' : '/login'} replace />;
  if (manager && !isManager) return <Navigate to="/" replace />;
  if (owner && user.role !== 'owner') return <Navigate to="/" replace />;
  if (module && !(business!.modules as any)[module]) return <Navigate to="/" replace />;
  return <Layout>{children}</Layout>;
}

function Guest({ children, setupPage }: { children: ReactNode; setupPage?: boolean }) {
  const { user, loading, setup } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/" replace />;
  // При первом запуске любая страница ведёт в мастер настройки; после него мастер доступен только в режиме сервиса
  if (!setupPage && setup?.needsSetup) return <Navigate to="/setup" replace />;
  if (setupPage && !setup?.allowSignup) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Guest><Login /></Guest>} />
            <Route path="/setup" element={<Guest setupPage><Setup /></Guest>} />
            <Route path="/register" element={<Navigate to="/setup" replace />} />
            <Route path="/b/:slug" element={<PublicBooking />} />
            <Route path="/" element={<Private><Dashboard /></Private>} />
            <Route path="/schedule" element={<Private module="schedule"><Schedule /></Private>} />
            <Route path="/pos" element={<Private module="pos"><Pos /></Private>} />
            <Route path="/checkin" element={<Private module="memberships"><CheckIn /></Private>} />
            <Route path="/memberships" element={<Private module="memberships"><Memberships /></Private>} />
            <Route path="/orders" element={<Private><Orders /></Private>} />
            <Route path="/clients" element={<Private><Clients /></Private>} />
            <Route path="/catalog" element={<Private><Catalog /></Private>} />
            <Route path="/staff" element={<Private manager><StaffPage /></Private>} />
            <Route path="/reports" element={<Private manager><Reports /></Private>} />
            <Route path="/expenses" element={<Private manager><Expenses /></Private>} />
            <Route path="/classes" element={<Private module="classes"><Classes /></Private>} />
            <Route path="/reminders" element={<Private><Reminders /></Private>} />
            <Route path="/settings" element={<Private manager><Settings /></Private>} />
            <Route path="/audit" element={<Private owner><Audit /></Private>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
