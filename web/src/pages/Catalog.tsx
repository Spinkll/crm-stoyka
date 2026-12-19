import { t, tn } from '../i18n';
import { useState } from 'react';
import { useAuth } from '../auth';
import { api, ItemKind, Category, fmtDuration, fromKop, Item, money, toKop } from '../lib';
import { Empty, Field, Icon, Modal, Switch, useAction, useLoad } from '../ui';
import { planSummary } from '../membership';

type Kind = ItemKind;

export default function Catalog() {
  const { business, isManager } = useAuth();
  const b = business!;
  const hasServices = b.modules.schedule;
  const q = useLoad<{ categories: Category[]; items: Item[] }>('/catalog');
  const hasMemberships = !!b.modules.memberships || (q.data?.items ?? []).some((i) => i.kind === 'membership');
  const [kind, setKind] = useState<Kind>(b.modules.memberships ? 'membership' : hasServices ? 'service' : 'product');
  const [cat, setCat] = useState<number | 'all'>('all');
  const [showHidden, setShowHidden] = useState(false);
  const [edit, setEdit] = useState<Partial<Item> | null>(null);
  const [editCat, setEditCat] = useState<Partial<Category> | null>(null);

  const categories = (q.data?.categories ?? []).filter((c) => c.kind === kind);
  const items = (q.data?.items ?? []).filter(
    (i) => i.kind === kind && (showHidden || i.active) && (cat === 'all' || i.categoryId === cat),
  );
  const count = (id: number) => (q.data?.items ?? []).filter((i) => i.categoryId === id && i.active).length;
  const productWord = b.modules.kitchen ? t('Меню') : t('Товары');

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{hasMemberships ? t('Каталог') : hasServices ? t('Услуги и товары') : t('Меню')}</h1>
        </div>
        <div className="page-actions">
          {(hasServices || hasMemberships || (q.data?.items ?? []).some((i) => i.kind === 'service')) && (
            <div className="seg">
              {hasMemberships && (
                <button className={kind === 'membership' ? 'on' : ''} onClick={() => (setKind('membership'), setCat('all'))}>
                  {t('Абонементы')}
                </button>
              )}
              <button className={kind === 'service' ? 'on' : ''} onClick={() => (setKind('service'), setCat('all'))}>
                {t('Услуги')}
              </button>
              <button className={kind === 'product' ? 'on' : ''} onClick={() => (setKind('product'), setCat('all'))}>
                {productWord}
              </button>
            </div>
          )}
          {isManager && (
            <button className="btn btn-primary" onClick={() => setEdit({ kind, categoryId: cat === 'all' ? categories[0]?.id ?? null : cat, active: true })}>
              <Icon name="plus" size={18} /> {kind === 'service' ? t('Добавить услугу') : kind === 'membership' ? t('Добавить абонемент') : t('Добавить позицию')}
            </button>
          )}
        </div>
      </div>

      <div className="cat-layout">
        <div>
          <div className="cat-list">
            <button className={cat === 'all' ? 'on' : ''} onClick={() => setCat('all')}>
              {t('Все категории')}
            </button>
            {categories.map((c) => (
              <button key={c.id} className={cat === c.id ? 'on' : ''} onClick={() => setCat(c.id)} onDoubleClick={() => isManager && setEditCat(c)}>
                <span>{c.name}</span>
                <span className="small faint">{count(c.id)}</span>
              </button>
            ))}
          </div>
          {isManager && (
            <div className="row" style={{ marginTop: 10, gap: 4 }}>
              <button className="btn btn-ghost btn-sm" onClick={() => setEditCat({ kind, name: '' })}>
                <Icon name="plus" size={16} /> {t('Категория')}
              </button>
              {cat !== 'all' && (
                <button className="btn btn-ghost btn-sm" onClick={() => setEditCat(categories.find((c) => c.id === cat)!)}>
                  {t('Переименовать')}
                </button>
              )}
            </div>
          )}
        </div>

        <section className="panel">
          <div className="row" style={{ marginBottom: 8 }}>
            <span className="muted small">{tn(items.length, 'item')}</span>
            <span className="spacer" />
            <label className="row small muted" style={{ gap: 8 }}>
              <Switch checked={showHidden} onChange={setShowHidden} label={t('Показывать скрытые')} /> {t('Показывать скрытые')}
            </label>
          </div>
          {!items.length ? (
            <Empty title={t('Здесь пока пусто')}>
              {isManager ? t('Добавьте первую позицию кнопкой вверху.') : t('Попросите администратора заполнить каталог.')}
            </Empty>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>{t('Название')}</th>
                    <th>{t('Категория')}</th>
                    <th>{kind === 'service' ? t('Длительность') : kind === 'membership' ? t('Условия') : t('Остаток')}</th>
                    <th className="right">{t('Цена')}</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((i) => (
                    <tr key={i.id} className={isManager ? 'clickable' : ''} onClick={() => isManager && setEdit(i)} style={{ opacity: i.active ? 1 : 0.5 }}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{i.name}</div>
                        {i.description && <div className="small faint">{i.description}</div>}
                      </td>
                      <td className="small muted">{q.data!.categories.find((c) => c.id === i.categoryId)?.name ?? '—'}</td>
                      <td className="small">
                        {kind === 'service' ? (
                          fmtDuration(i.duration)
                        ) : kind === 'membership' ? (
                          <>
                            {planSummary(i)}
                            {i.freezeDays > 0 && <div className="faint">{t('заморозка до {n} дн.', { n: i.freezeDays })}</div>}
                          </>
                        ) : i.stock === null ? (
                          <span className="faint">{t('не учитывается')}</span>
                        ) : i.stock <= 3 ? (
                          <span className={i.stock <= 0 ? 'badge st-no_show' : 'badge st-pending'}>{t('{n} шт.', { n: i.stock })}</span>
                        ) : (
                          t('{n} шт.', { n: i.stock })
                        )}
                      </td>
                      <td className="right num" style={{ fontWeight: 600 }}>
                        {money(i.price, b.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {edit && (
        <ItemModal
          item={edit}
          categories={(q.data?.categories ?? []).filter((c) => c.kind === (edit.kind ?? kind))}
          onClose={() => setEdit(null)}
          onSaved={() => {
            setEdit(null);
            q.reload();
          }}
        />
      )}
      {editCat && (
        <CategoryModal
          category={editCat}
          onClose={() => setEditCat(null)}
          onSaved={() => {
            setEditCat(null);
            setCat('all');
            q.reload();
          }}
        />
      )}
    </>
  );
}

function ItemModal({ item, categories, onClose, onSaved }: { item: Partial<Item>; categories: Category[]; onClose: () => void; onSaved: () => void }) {
  const { business } = useAuth();
  const isNew = !item.id;
  const kind = item.kind ?? 'service';
  const [f, setF] = useState({
    name: item.name ?? '',
    description: item.description ?? '',
    categoryId: item.categoryId ?? null,
    price: item.price !== undefined ? fromKop(item.price) : '',
    cost: item.cost ? fromKop(item.cost) : '',
    duration: item.duration ?? 60,
    trackStock: item.stock !== null && item.stock !== undefined,
    stock: item.stock ?? 0,
    active: item.active ?? true,
    validDays: item.validDays ?? 30,
    visits: item.visits ? String(item.visits) : '',
    freezeDays: item.freezeDays ?? 0,
  });
  const set = (k: keyof typeof f, v: any) => setF((s) => ({ ...s, [k]: v }));
  const { busy, run } = useAction();
  const unit = business!.currency === 'UAH' ? '₴' : business!.currency;

  const save = () =>
    run(async () => {
      const body: any = {
        kind,
        name: f.name.trim(),
        description: f.description,
        categoryId: f.categoryId,
        price: toKop(f.price),
        cost: toKop(f.cost),
        active: f.active,
      };
      if (kind === 'service') body.duration = Number(f.duration) || 0;
      else if (kind === 'membership') {
        body.validDays = Math.max(1, Number(f.validDays) || 30);
        body.visits = f.visits === '' ? null : Math.max(1, Number(f.visits));
        body.freezeDays = Math.max(0, Number(f.freezeDays) || 0);
      } else body.stock = f.trackStock ? Number(f.stock) : null;
      if (isNew) await api('/catalog/items', { body });
      else await api(`/catalog/items/${item.id}`, { method: 'PATCH', body });
      onSaved();
    }, isNew ? t('Позиция добавлена') : t('Изменения сохранены'));

  const margin = toKop(f.price) && toKop(f.cost) ? Math.round(((toKop(f.price) - toKop(f.cost)) / toKop(f.price)) * 100) : null;

  return (
    <Modal
      title={isNew ? (kind === 'service' ? t('Новая услуга') : kind === 'membership' ? t('Новый абонемент') : t('Новая позиция')) : f.name || t('Позиция')}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            {t('Отмена')}
          </button>
          <button className="btn btn-primary" onClick={save} disabled={busy || !f.name.trim()}>
            {isNew ? t('Добавить') : t('Сохранить')}
          </button>
        </>
      }
    >
      <div className="stack">
        <Field label={t('Название')}>
          <input className="input" value={f.name} onChange={(e) => set('name', e.target.value)} autoFocus />
        </Field>
        <Field label={t('Категория')}>
          <select className="input" value={f.categoryId ?? ''} onChange={(e) => set('categoryId', e.target.value ? Number(e.target.value) : null)}>
            <option value="">{t('Без категории')}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid-3">
          <Field label={t('Цена, {unit}', { unit })}>
            <input className="input" inputMode="decimal" value={f.price} onChange={(e) => set('price', e.target.value)} />
          </Field>
          <Field label={t('Себестоимость, {unit}', { unit })} hint={margin !== null ? t('Наценка {n}%', { n: margin }) : undefined}>
            <input className="input" inputMode="decimal" value={f.cost} onChange={(e) => set('cost', e.target.value)} />
          </Field>
          {kind === 'membership' ? null : kind === 'service' ? (
            <Field label={t('Длительность, мин')}>
              <input className="input" type="number" min={5} step={5} value={f.duration} onChange={(e) => set('duration', e.target.value)} />
            </Field>
          ) : (
            <Field label={t('Остаток, шт.')}>
              <input className="input" type="number" value={f.stock} onChange={(e) => set('stock', e.target.value)} disabled={!f.trackStock} />
            </Field>
          )}
        </div>
        {kind === 'membership' && (
          <div className="grid-3">
            <Field label={t('Срок действия, дней')}>
              <input className="input" type="number" min={1} value={f.validDays} onChange={(e) => set('validDays', e.target.value)} />
            </Field>
            <Field label={t('Посещений')} hint={t('Пусто — безлимит')}>
              <input className="input" type="number" min={1} value={f.visits} onChange={(e) => set('visits', e.target.value)} />
            </Field>
            <Field label={t('Заморозка, дней')} hint={t('0 — без заморозки')}>
              <input className="input" type="number" min={0} value={f.freezeDays} onChange={(e) => set('freezeDays', e.target.value)} />
            </Field>
          </div>
        )}
        {kind === 'product' && (
          <label className="check">
            <input type="checkbox" checked={f.trackStock} onChange={(e) => set('trackStock', e.target.checked)} />
            <span>
              {t('Вести учёт остатков')}
              <div className="small muted">{t('Остаток уменьшается при продаже и возвращается при возврате')}</div>
            </span>
          </label>
        )}
        <Field label={t('Описание')}>
          <textarea className="input" value={f.description} onChange={(e) => set('description', e.target.value)} style={{ minHeight: 60 }} />
        </Field>
        <label className="row" style={{ gap: 10 }}>
          <Switch checked={f.active} onChange={(v) => set('active', v)} label={t('Доступно для продажи')} />
          <span>{f.active ? t('Доступно для продажи и записи') : t('Скрыто из кассы и онлайн-записи')}</span>
        </label>
      </div>
    </Modal>
  );
}

function CategoryModal({ category, onClose, onSaved }: { category: Partial<Category>; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(category.name ?? '');
  const { busy, run } = useAction();
  const isNew = !category.id;
  const save = () =>
    run(async () => {
      if (isNew) await api('/catalog/categories', { body: { name, kind: category.kind } });
      else await api(`/catalog/categories/${category.id}`, { method: 'PATCH', body: { name } });
      onSaved();
    }, isNew ? t('Категория создана') : t('Категория переименована'));
  const remove = () =>
    run(async () => {
      if (!confirm(t('Удалить категорию? Позиции останутся без категории.'))) return;
      await api(`/catalog/categories/${category.id}`, { method: 'DELETE' });
      onSaved();
    }, t('Категория удалена'));
  return (
    <Modal
      title={isNew ? t('Новая категория') : t('Категория')}
      onClose={onClose}
      footer={
        <>
          {!isNew && (
            <button className="btn btn-ghost btn-danger" onClick={remove} disabled={busy} style={{ marginRight: 'auto' }}>
              {t('Удалить')}
            </button>
          )}
          <button className="btn btn-primary" onClick={save} disabled={busy || !name.trim()}>
            {t('Сохранить')}
          </button>
        </>
      }
    >
      <Field label={t('Название')}>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus onKeyDown={(e) => e.key === 'Enter' && name.trim() && save()} />
      </Field>
    </Modal>
  );
}
