import { LANGS, lang, setLang, t, tn } from './i18n';
import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { addDays, api, download, APPT_STATUS, ApptStatus, Client, fmtPhone, initials, money } from './lib';

// ---------- Иконки (stroke 1.8, 24×24) ----------
const P: Record<string, ReactNode> = {
  home: <path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z" />,
  calendar: (
    <>
      <rect x="4" y="5.5" width="16" height="14.5" rx="2" />
      <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
    </>
  ),
  register: (
    <>
      <rect x="3.5" y="11" width="17" height="9" rx="1.5" />
      <path d="M6 11V5.5A1.5 1.5 0 0 1 7.5 4h9A1.5 1.5 0 0 1 18 5.5V11M9 7.5h6M8 15.5h2M14 15.5h2" />
    </>
  ),
  board: (
    <>
      <rect x="3.5" y="4" width="5" height="16" rx="1.5" />
      <rect x="9.5" y="4" width="5" height="11" rx="1.5" />
      <rect x="15.5" y="4" width="5" height="7" rx="1.5" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8.5" r="3.5" />
      <path d="M3 19.5c.6-3.2 3-5 6-5s5.4 1.8 6 5M16 5.2a3.5 3.5 0 0 1 0 6.6M18 14.8c1.6.7 2.6 2.4 3 4.7" />
    </>
  ),
  tag: (
    <>
      <path d="M3.5 12.6V4.5a1 1 0 0 1 1-1h8.1l8 8a1.5 1.5 0 0 1 0 2.1l-6.5 6.5a1.5 1.5 0 0 1-2.1 0z" />
      <circle cx="8.5" cy="8.5" r="1.6" />
    </>
  ),
  badge: (
    <>
      <circle cx="12" cy="9" r="4" />
      <path d="M5 20c1-3.5 3.8-5.5 7-5.5s6 2 7 5.5" />
    </>
  ),
  chart: <path d="M4 20V10M10 20V4M16 20v-7M21 20H3" />,
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.8v2.4M12 18.8v2.4M21.2 12h-2.4M5.2 12H2.8M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7M18.5 18.5l-1.7-1.7M7.2 7.2 5.5 5.5" />
    </>
  ),
  logout: <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  left: <path d="m14.5 6-6 6 6 6" />,
  right: <path d="m9.5 6 6 6-6 6" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  copy: (
    <>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2" />
      <path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5" />
    </>
  ),
  link: <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />,
  scissors: (
    <>
      <circle cx="6.5" cy="17" r="2.8" />
      <circle cx="6.5" cy="7" r="2.8" />
      <path d="M8.8 8.6 20 18M8.8 15.4 20 6" />
    </>
  ),
  leaf: <path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14zM5 19l7-7" />,
  sparkle: <path d="M12 3.5 13.8 10l6.7 2-6.7 2L12 20.5 10.2 14l-6.7-2 6.7-2z" />,
  cup: (
    <>
      <path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z" />
      <path d="M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16M9 3.5c-.8 1 .8 2-.1 3.2M12.5 3.5c-.8 1 .8 2-.1 3.2" />
    </>
  ),
  plate: (
    <>
      <circle cx="12" cy="12.5" r="7" />
      <circle cx="12" cy="12.5" r="3.5" />
      <path d="M3 4v6M21 4v16" />
    </>
  ),
  grid: (
    <>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
    </>
  ),
  gift: (
    <>
      <rect x="4" y="9" width="16" height="11" rx="1.5" />
      <path d="M3 9h18M12 9v11M12 9c-1-3-5-4-5-1.5S11 9 12 9zm0 0c1-3 5-4 5-1.5S13 9 12 9z" />
    </>
  ),
  box: <path d="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8" />,
  dumbbell: <path d="M3.5 9.5v5M6.5 7v10M17.5 7v10M20.5 9.5v5M6.5 12h11" />,
  door: (
    <>
      <path d="M5 20.5h14M7 20.5V4.5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v16" />
      <circle cx="14" cy="12.5" r="1" />
    </>
  ),
  ticket: (
    <>
      <path d="M3.5 8a1.5 1.5 0 0 1 1.5-1.5h14A1.5 1.5 0 0 1 20.5 8v2a2 2 0 0 0 0 4v2a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 16v-2a2 2 0 0 0 0-4z" />
      <path d="M14.5 6.5v11" strokeDasharray="2 2" />
    </>
  ),
  group: (
    <>
      <circle cx="8" cy="8" r="2.6" />
      <circle cx="16" cy="8" r="2.6" />
      <circle cx="12" cy="14" r="2.6" />
      <path d="M3.5 15.5c.5-2 2-3 3.8-3M20.5 15.5c-.5-2-2-3-3.8-3M7 21c.6-2.4 2.6-3.8 5-3.8s4.4 1.4 5 3.8" />
    </>
  ),
  bell: <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0" />,
  download: <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14" />,
  wallet: (
    <>
      <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3.5" />
      <rect x="4" y="8" width="16.5" height="11" rx="2" />
      <circle cx="16.5" cy="13.5" r="1.2" />
    </>
  ),
  flag: <path d="M5.5 21V4.5M5.5 4.5h11l-2.2 4 2.2 4h-11" />,
  shield: (
    <>
      <path d="M12 3.5 5 6v5.5c0 4.2 2.9 7.6 7 9 4.1-1.4 7-4.8 7-9V6z" />
      <path d="M9 12.2l2.2 2.2L15.5 10" />
    </>
  ),
  snow: <path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5" />,
};

export function Icon({ name, size = 20 }: { name: keyof typeof P | string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {P[name]}
    </svg>
  );
}

// ---------- Выгрузка в Excel ----------
export function ExportButton({ path, filename }: { path: string; filename: string }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <button
      className="btn"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await download(path, filename);
        } catch (e: any) {
          toast(e.message, true);
        } finally {
          setBusy(false);
        }
      }}
      title={t('Скачать таблицу для Excel')}
    >
      <Icon name="download" size={17} /> {t('В Excel')}
    </button>
  );
}

// ---------- Выбор периода ----------
export interface Period {
  id: string;
  from: string;
  to: string;
}
export function periodPresets(today: string) {
  const monthStart = today.slice(0, 8) + '01';
  const prevMonthEnd = addDays(monthStart, -1);
  return [
    { id: '7', label: t('7 дней'), from: addDays(today, -6), to: today },
    { id: '30', label: t('30 дней'), from: addDays(today, -29), to: today },
    { id: 'month', label: t('Этот месяц'), from: monthStart, to: today },
    { id: 'prev', label: t('Прошлый месяц'), from: prevMonthEnd.slice(0, 8) + '01', to: prevMonthEnd },
  ];
}
export function PeriodPicker({ value, onChange, today, days }: { value: Period; onChange: (p: Period) => void; today: string; days?: boolean }) {
  // days — добавить «Сегодня» и «Вчера» (для журнала действий)
  const presets = days
    ? [
        { id: 'today', label: t('Сегодня'), from: today, to: today },
        { id: 'yesterday', label: t('Вчера'), from: addDays(today, -1), to: addDays(today, -1) },
        ...periodPresets(today).slice(0, 2),
      ]
    : periodPresets(today);
  return (
    <>
      <div className="seg">
        {presets.map((p) => (
          <button key={p.id} className={value.id === p.id ? 'on' : ''} onClick={() => onChange({ id: p.id, from: p.from, to: p.to })}>
            {p.label}
          </button>
        ))}
      </div>
      <input type="date" className="input" style={{ width: 150 }} value={value.from} onChange={(e) => e.target.value && onChange({ ...value, id: 'custom', from: e.target.value })} aria-label={t('С даты')} />
      <input type="date" className="input" style={{ width: 150 }} value={value.to} onChange={(e) => e.target.value && onChange({ ...value, id: 'custom', to: e.target.value })} aria-label={t('По дату')} />
    </>
  );
}

// ---------- Переключатель языка ----------
export function LangSwitch({ dark }: { dark?: boolean }) {
  const current = lang();
  return (
    <div className={'lang-switch' + (dark ? ' dark' : '')} role="group" aria-label="Language / Мова">
      {LANGS.map((l) => (
        <button key={l.id} type="button" className={l.id === current ? 'on' : ''} onClick={() => setLang(l.id)} title={l.name} aria-pressed={l.id === current}>
          {l.short}
        </button>
      ))}
    </div>
  );
}

// ---------- Уведомления ----------
type Toast = { id: number; text: string; error?: boolean };
const ToastCtx = createContext<(text: string, error?: boolean) => void>(() => {});
export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const push = useCallback((text: string, error = false) => {
    const id = Date.now() + Math.random();
    setList((l) => [...l, { id, text, error }]);
    setTimeout(() => setList((l) => l.filter((tk) => tk.id !== id)), error ? 5000 : 2800);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {list.map((tk) => (
          <div key={tk.id} className={'toast' + (tk.error ? ' error' : '')}>
            {tk.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

// ---------- Загрузка данных ----------
export function useLoad<T>(path: string | null, deps: any[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!path) return;
    let alive = true;
    setLoading(true);
    api<T>(path)
      .then((d) => alive && (setData(d), setError(null)))
      .catch((e) => alive && setError(e.message))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [path, tick, ...deps]);
  return { data, setData, loading, error, reload: () => setTick((tk) => tk + 1) };
}

/** Обёртка для действий: блокирует кнопку, показывает ошибку */
export function useAction() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = useCallback(
    async <T,>(fn: () => Promise<T>, success?: string): Promise<T | undefined> => {
      setBusy(true);
      try {
        const r = await fn();
        if (success) toast(success);
        return r;
      } catch (e: any) {
        toast(e.message || t('Ошибка'), true);
        return undefined;
      } finally {
        setBusy(false);
      }
    },
    [toast],
  );
  return { busy, run };
}

// ---------- Модальное окно ----------
/** Стек открытых окон: Esc закрывает только верхнее */
const overlayStack: number[] = [];
let overlaySeq = 0;
function useEscape(onClose: () => void) {
  const ref = useRef(onClose);
  ref.current = onClose;
  useEffect(() => {
    const id = ++overlaySeq;
    overlayStack.push(id);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && overlayStack[overlayStack.length - 1] === id) ref.current();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      overlayStack.splice(overlayStack.indexOf(id), 1);
    };
  }, []);
}

export function Modal({
  title,
  onClose,
  children,
  footer,
  wide,
}: {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  useEscape(onClose);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={'modal' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined}>
        <div className="modal-head">
          <div className="modal-title">{title}</div>
          <span className="spacer" />
          <button className="btn btn-ghost icon-btn" onClick={onClose} aria-label={t('Закрыть')}>
            <Icon name="close" />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function Drawer({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  useEscape(onClose);
  return (
    <div className="overlay drawer-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="drawer" role="dialog" aria-modal="true">
        {children}
      </div>
    </div>
  );
}

// ---------- Поля ----------
export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <label className="switch" title={label}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-label={label} />
      <i />
    </label>
  );
}

export function StatusBadge({ status }: { status: ApptStatus }) {
  return <span className={'badge st-' + status}>{APPT_STATUS[status]}</span>;
}

export function Avatar({ name, color = '#1e5c4b', size }: { name: string; color?: string; size?: number }) {
  return (
    <span className="avatar" style={{ background: color, ...(size ? { width: size, height: size, fontSize: size * 0.38 } : {}) }}>
      {initials(name)}
    </span>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-title">{title}</div>
      {children}
    </div>
  );
}

// ---------- Столбчатая диаграмма (одна серия) ----------
export function BarChart({
  data,
  format,
  accentLast,
  height = 180,
}: {
  data: { label: string; value: number; tip: string }[];
  format: (v: number) => string;
  accentLast?: boolean;
  height?: number;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const step = niceStep(max);
  const top = Math.ceil(max / step) * step;
  const lines = Array.from({ length: Math.round(top / step) }, (_, i) => (i + 1) * step);
  const every = Math.ceil(data.length / 12);
  return (
    <div>
      <div className="bars" style={{ height }}>
        <div className="gridlines">
          {lines.map((v) => (
            <div key={v} style={{ bottom: `${(v / top) * 100}%` }}>
              <span>{format(v)}</span>
            </div>
          ))}
        </div>
        {data.map((d, i) => (
          <div
            key={i}
            className={'bar-col' + (accentLast && i === data.length - 1 ? ' accent' : '')}
            tabIndex={0}
            aria-label={d.tip}
          >
            <div className="bar" style={{ height: `${(d.value / top) * 100}%` }} />
            <div className="tip">{d.tip}</div>
          </div>
        ))}
      </div>
      <div className="bars-axis">
        {data.map((d, i) => (
          <span key={i}>{i % every === 0 ? d.label : ''}</span>
        ))}
      </div>
    </div>
  );
}
function niceStep(max: number) {
  const raw = max / 4;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
}

// ---------- Выбор клиента ----------
export function ClientPicker({
  value,
  onChange,
  currency,
  allowCreate = true,
}: {
  value: Client | null;
  onChange: (c: Client | null) => void;
  currency: string;
  allowCreate?: boolean;
}) {
  const [q, setQ] = useState('');
  const [list, setList] = useState<Client[]>([]);
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [phone, setPhone] = useState('');
  const toast = useToast();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const tk = setTimeout(() => {
      api<{ items: Client[] }>(`/clients?limit=8&q=${encodeURIComponent(q)}`).then((r) => setList(r.items));
    }, 180);
    return () => clearTimeout(tk);
  }, [q, open]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  if (value) {
    return (
      <div className="client-card">
        <Avatar name={value.name} size={32} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontWeight: 600 }}>{value.name}</div>
          <div className="small muted">
            {fmtPhone(value.phone)}
            {value.bonusBalance > 0 && <>, {t('бонусы {sum}', { sum: money(value.bonusBalance, currency) })}</>}
            {value.discountPercent > 0 && <>, {t('скидка {n}%', { n: value.discountPercent })}</>}
          </div>
        </div>
        <button type="button" className="btn btn-ghost icon-btn" onClick={() => onChange(null)} aria-label={t('Убрать клиента')}>
          <Icon name="close" size={18} />
        </button>
      </div>
    );
  }

  const create = async () => {
    try {
      const c = await api<Client>('/clients', { body: { name: q.trim(), phone } });
      onChange(c);
      setCreating(false);
      setQ('');
      setPhone('');
    } catch (e: any) {
      toast(e.message, true);
    }
  };

  if (creating) {
    return (
      <div className="stack" style={{ gap: 8 }}>
        <input className="input" placeholder={t('Имя клиента')} value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
        <input className="input" placeholder={t('Телефон')} value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" />
        <div className="row">
          <button type="button" className="btn btn-primary btn-sm" onClick={create} disabled={!q.trim()}>
            {t('Добавить клиента')}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCreating(false)}>
            {t('Отмена')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="picker" ref={ref}>
      <input
        className="input"
        placeholder={t('Найти клиента по имени или телефону')}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => setOpen(true)}
      />
      {open && (
        <div className="picker-list">
          {list.map((c) => (
            <button
              type="button"
              key={c.id}
              className="picker-item"
              onClick={() => {
                onChange(c);
                setOpen(false);
                setQ('');
              }}
            >
              <Avatar name={c.name} size={28} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 500 }}>{c.name}</div>
                <div className="small faint">{fmtPhone(c.phone) || t('без телефона')}</div>
              </span>
              {c.visits > 0 && <span className="small faint">{tn(c.visits, 'visit')}</span>}
            </button>
          ))}
          {!list.length && <div className="small faint" style={{ padding: '8px 10px' }}>{t('Никого не нашли')}</div>}
          {allowCreate && (
            <button type="button" className="picker-item" onClick={() => (setCreating(true), setOpen(false))} style={{ color: 'var(--forest-2)', fontWeight: 600 }}>
              <Icon name="plus" size={18} /> {t('Новый клиент')}{q.trim() ? `: ${q.trim()}` : ''}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
