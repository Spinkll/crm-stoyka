import { useState } from 'react';
import { useAuth } from '../auth';
import { t, tn } from '../i18n';
import { api, Business, fmtDate, fmtPhone, hhmm } from '../lib';
import { Avatar, Empty, Icon, Modal, useAction, useLoad, useToast } from '../ui';

type RType = 'appointment' | 'class' | 'membership' | 'birthday' | 'lapsed';
interface Item {
  type: RType;
  refKey: string;
  client: { id: number; name: string; phone: string };
  data: { date?: string; time?: number; service?: string; staff?: string; membership?: string; visitsLeft?: number | null };
  sentAt: string | null;
  sentVia: string | null;
}
interface Resp {
  today: string;
  tomorrow: string;
  business: { name: string; phone: string | null; address: string | null; templates: Record<string, string> };
  items: Item[];
}

/** Стандартные шаблоны — ключи перевода; свои шаблоны хранятся в настройках заведения как есть */
export const DEFAULT_TEMPLATES: Record<RType, string> = {
  appointment: 'Здравствуйте, {name}! Напоминаем о записи завтра, {date}, в {time}: {service}, мастер {staff}. {business}. Если планы изменились, напишите нам.',
  class: 'Здравствуйте, {name}! Ждём вас завтра, {date}, в {time} на занятии «{service}». {business}.',
  membership: 'Здравствуйте, {name}! Ваш абонемент «{membership}» заканчивается {date}. Продлите его, чтобы не прерывать тренировки. {business}.',
  birthday: 'С днём рождения, {name}! Желаем здоровья и отличного настроения. Ждём вас в гости. {business}.',
  lapsed: 'Здравствуйте, {name}! Давно вас не видели. Будем рады снова встретиться. {business}.',
};

/** Для спортзала запись — это тренировка с тренером */
const GYM_APPOINTMENT = 'Здравствуйте, {name}! Напоминаем о тренировке завтра, {date}, в {time}: {service}, тренер {staff}. {business}. Если планы изменились, напишите нам.';
const defaultTemplate = (type: RType, gym: boolean) => t(gym && type === 'appointment' ? GYM_APPOINTMENT : DEFAULT_TEMPLATES[type]);

const TABS: { id: RType; label: string; hint: string }[] = [
  { id: 'appointment', label: 'Записи на завтра', hint: 'Напомните о визите, чтобы клиент не забыл и не пропустил' },
  { id: 'class', label: 'Группы на завтра', hint: 'Записанные на групповые занятия завтра' },
  { id: 'membership', label: 'Абонементы', hint: 'Заканчиваются в ближайшие 5 дней, а следующий ещё не куплен' },
  { id: 'birthday', label: 'Дни рождения', hint: 'Сегодня и в ближайшие 3 дня' },
  { id: 'lapsed', label: 'Давно не были', hint: 'Последний визит был 30–90 дней назад' },
];

const CHANNELS = [
  { id: 'viber', label: 'Viber' },
  { id: 'telegram', label: 'Telegram' },
  { id: 'whatsapp', label: 'WhatsApp' },
  { id: 'sms', label: 'SMS' },
] as const;

function firstName(name: string) {
  return name.split(/\s+/)[0];
}

export function fillTemplate(tpl: string, item: Item, biz: Resp['business']) {
  const d = item.data;
  const values: Record<string, string> = {
    name: firstName(item.client.name),
    date: d.date ? fmtDate(d.date) : '',
    time: d.time !== undefined ? hhmm(d.time) : '',
    service: d.service ?? '',
    staff: d.staff ?? '',
    membership: d.membership ?? '',
    business: [biz.name, biz.address, biz.phone].filter(Boolean).join(', '),
  };
  return tpl.replace(/\{(\w+)\}/g, (_, k) => values[k] ?? '').replace(/\s+([.,])/g, '$1').replace(/,\s*,/g, ',');
}

function link(channel: string, phone: string, text: string) {
  const digits = phone.replace(/\D/g, '');
  const enc = encodeURIComponent(text);
  if (channel === 'viber') return `viber://chat?number=%2B${digits}`;
  if (channel === 'telegram') return `https://t.me/+${digits}`;
  if (channel === 'whatsapp') return `https://wa.me/${digits}?text=${enc}`;
  return `sms:+${digits}?body=${enc}`;
}

/** Напоминания клиентам: готовый текст и кнопки мессенджеров, без платных SMS-сервисов */
export default function Reminders() {
  const { business, isManager } = useAuth();
  const q = useLoad<Resp>('/reminders');
  const [tab, setTab] = useState<RType | null>(null);
  const [editing, setEditing] = useState(false);
  const toast = useToast();
  const items = q.data?.items ?? [];
  const counts = Object.fromEntries(TABS.map((x) => [x.id, items.filter((i) => i.type === x.id && !i.sentAt).length]));
  const visibleTabs = TABS.filter(
    (x) => (x.id !== 'class' || business!.modules.classes) && (x.id !== 'membership' || business!.modules.memberships) && (x.id !== 'appointment' || business!.modules.schedule),
  );
  const active = tab ?? visibleTabs.find((x) => counts[x.id] > 0)?.id ?? visibleTabs[0]?.id;
  const list = items.filter((i) => i.type === active).sort((a, z) => Number(!!a.sentAt) - Number(!!z.sentAt));
  const templates = { ...q.data?.business.templates };
  const gym = business!.type === 'gym';
  const tplFor = (type: RType) => templates[type]?.trim() || defaultTemplate(type, gym);

  const send = async (item: Item, channel: string) => {
    const text = fillTemplate(tplFor(item.type), item, q.data!.business);
    try {
      await navigator.clipboard.writeText(text);
      if (channel === 'viber' || channel === 'telegram') toast(t('Текст скопирован — вставьте его в чат'));
    } catch {
      /* буфер обмена недоступен — ссылка всё равно откроется */
    }
    const url = link(channel, item.client.phone, text);
    if (url.startsWith('http')) window.open(url, '_blank', 'noopener');
    else window.location.href = url;
    await api('/reminders/sent', { body: { type: item.type, refKey: item.refKey, clientId: item.client.id, channel } });
    q.reload();
  };

  const markSent = async (item: Item) => {
    await api('/reminders/sent', { body: { type: item.type, refKey: item.refKey, clientId: item.client.id, channel: 'copy' } });
    q.reload();
  };

  const context = (i: Item) => {
    const d = i.data;
    if (i.type === 'appointment' || i.type === 'class') return `${hhmm(d.time!)} ${d.service}${d.staff ? `, ${d.staff}` : ''}`;
    if (i.type === 'membership') return `${d.membership}, ${t('до {date}', { date: fmtDate(d.date!) })}`;
    if (i.type === 'birthday') return fmtDate(d.date!);
    return t('последний визит {date}', { date: fmtDate(d.date!) });
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t('Напоминания')}</h1>
          <div className="page-sub">{t('Текст копируется и открывается чат клиента. Отправленные отмечаются, чтобы никому не написать дважды.')}</div>
        </div>
        {isManager && (
          <div className="page-actions">
            <button className="btn" onClick={() => setEditing(true)}>
              {t('Шаблоны сообщений')}
            </button>
          </div>
        )}
      </div>

      <div className="seg" style={{ marginBottom: 16, flexWrap: 'wrap' }}>
        {visibleTabs.map((x) => (
          <button key={x.id} className={active === x.id ? 'on' : ''} onClick={() => setTab(x.id)}>
            {t(x.label)}
            {counts[x.id] > 0 && <span className="nav-count" style={{ marginLeft: 6 }}>{counts[x.id]}</span>}
          </button>
        ))}
      </div>

      <section className="panel">
        <div className="small muted" style={{ marginBottom: 10 }}>
          {t(TABS.find((x) => x.id === active)?.hint ?? '')}
        </div>
        {!list.length ? (
          <Empty title={t('Здесь пока никого')} />
        ) : (
          list.map((i) => {
            const text = fillTemplate(tplFor(i.type), i, q.data!.business);
            return (
              <div className={'reminder' + (i.sentAt ? ' sent' : '')} key={i.type + i.refKey}>
                <Avatar name={i.client.name} size={36} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                    <b>{i.client.name}</b>
                    <span className="small faint">{fmtPhone(i.client.phone)}</span>
                    {i.sentAt && (
                      <span className="badge st-completed">
                        {t('Отправлено')}, {i.sentVia === 'copy' ? t('вручную') : CHANNELS.find((c) => c.id === i.sentVia)?.label ?? i.sentVia}
                      </span>
                    )}
                  </div>
                  <div className="small muted">{context(i)}</div>
                  <div className="reminder-text">{text}</div>
                </div>
                <div className="reminder-actions">
                  {CHANNELS.map((c) => (
                    <button key={c.id} className="btn btn-sm" onClick={() => send(i, c.id)}>
                      {c.label}
                    </button>
                  ))}
                  {!i.sentAt && (
                    <button className="btn btn-sm btn-ghost" onClick={() => markSent(i)} title={t('Отметить как отправленное')}>
                      <Icon name="check" size={16} />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
        {list.length > 0 && <div className="small faint" style={{ marginTop: 10 }}>{tn(list.length, 'client')}</div>}
      </section>

      {editing && q.data && (
        <TemplatesModal
          templates={q.data.business.templates}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            q.reload();
          }}
        />
      )}
    </>
  );
}

function TemplatesModal({ templates, onClose, onSaved }: { templates: Record<string, string>; onClose: () => void; onSaved: () => void }) {
  const { setBusiness, business } = useAuth();
  const gym = business!.type === 'gym';
  const [f, setF] = useState<Record<string, string>>(() =>
    Object.fromEntries(TABS.map((x) => [x.id, templates[x.id]?.trim() || defaultTemplate(x.id, gym)])),
  );
  const { busy, run } = useAction();
  const save = () =>
    run(async () => {
      // совпадающие со стандартными не сохраняем — тогда они переводятся вместе с языком интерфейса
      const custom = Object.fromEntries(Object.entries(f).filter(([k, v]) => v.trim() && v.trim() !== defaultTemplate(k as RType, gym)));
      setBusiness(await api<Business>('/business', { method: 'PATCH', body: { templates: custom } }));
      onSaved();
    }, t('Шаблоны сохранены'));
  return (
    <Modal
      wide
      title={t('Шаблоны сообщений')}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            {t('Отмена')}
          </button>
          <button className="btn btn-primary" onClick={save} disabled={busy}>
            {t('Сохранить')}
          </button>
        </>
      }
    >
      <div className="stack">
        <div className="small muted">
          {t('Подстановки: {name} — имя клиента, {date}, {time}, {service} — услуга или занятие, {staff} — мастер, {membership} — абонемент, {business} — название, адрес и телефон заведения.')}
        </div>
        {TABS.map((x) => (
          <label className="field" key={x.id}>
            <span className="row">
              {t(x.label)}
              <span className="spacer" />
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setF({ ...f, [x.id]: defaultTemplate(x.id, gym) })}>
                {t('Вернуть стандартный')}
              </button>
            </span>
            <textarea className="input" value={f[x.id]} onChange={(e) => setF({ ...f, [x.id]: e.target.value })} style={{ minHeight: 70 }} />
          </label>
        ))}
      </div>
    </Modal>
  );
}
