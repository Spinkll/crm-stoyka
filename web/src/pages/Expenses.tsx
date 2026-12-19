import { FormEvent, useState } from 'react';
import { useAuth } from '../auth';
import { t } from '../i18n';
import { api, Expense, EXPENSE_CATEGORY, fmtDate, fromKop, money, PAY_METHOD, todayIn, toKop } from '../lib';
import { Empty, ExportButton, Field, Icon, Modal, Period, PeriodPicker, periodPresets, useAction, useLoad } from '../ui';

const CATEGORIES = Object.keys(EXPENSE_CATEGORY);

/** Расходы заведения: аренда, зарплаты, закупки — для расчёта чистой прибыли */
export default function Expenses() {
  const { business } = useAuth();
  const cur = business!.currency;
  const today = todayIn(business!.timezone);
  const [range, setRange] = useState<Period>(() => {
    const p = periodPresets(today)[2];
    return { id: p.id, from: p.from, to: p.to };
  });
  const list = useLoad<Expense[]>(`/expenses?from=${range.from}&to=${range.to}`);
  const [form, setForm] = useState({ date: today, category: 'supplies', amount: '', method: 'cash', comment: '' });
  const [edit, setEdit] = useState<Expense | null>(null);
  const { busy, run } = useAction();

  const rows = list.data ?? [];
  const total = rows.reduce((s, e) => s + e.amount, 0);
  const byCat = CATEGORIES.map((c) => ({ c, sum: rows.filter((e) => e.category === c).reduce((s, e) => s + e.amount, 0) }))
    .filter((x) => x.sum > 0)
    .sort((a, z) => z.sum - a.sum);
  const max = Math.max(1, ...byCat.map((x) => x.sum));

  const add = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      await api('/expenses', { body: { ...form, amount: toKop(form.amount) } });
      setForm((f) => ({ ...f, amount: '', comment: '' }));
      list.reload();
    }, t('Расход добавлен'));
  };

  const remove = (x: Expense) =>
    run(async () => {
      if (!confirm(t('Удалить расход {sum}?', { sum: money(x.amount, cur) }))) return;
      await api(`/expenses/${x.id}`, { method: 'DELETE' });
      list.reload();
    }, t('Расход удалён'));

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t('Расходы')}</h1>
          <div className="page-sub">
            {fmtDate(range.from)} — {fmtDate(range.to)}: {money(total, cur)}
          </div>
        </div>
        <div className="page-actions">
          <PeriodPicker value={range} onChange={setRange} today={today} />
          <ExportButton path={`/export/expenses?from=${range.from}&to=${range.to}`} filename={`expenses_${range.from}_${range.to}.csv`} />
        </div>
      </div>

      <form className="panel expense-form" onSubmit={add}>
        <Field label={t('Дата')}>
          <input type="date" className="input" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
        </Field>
        <Field label={t('Статья')}>
          <select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {EXPENSE_CATEGORY[c]}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('Сумма, {unit}', { unit: cur === 'UAH' ? '₴' : cur })}>
          <input className="input" inputMode="decimal" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
        </Field>
        <Field label={t('Оплата')}>
          <select className="input" value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>
            {['cash', 'card', 'transfer'].map((m) => (
              <option key={m} value={m}>
                {PAY_METHOD[m]}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('Комментарий')}>
          <input className="input" value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} placeholder={t('Например, вода и стаканчики')} />
        </Field>
        <button className="btn btn-primary" disabled={busy || !toKop(form.amount)} style={{ alignSelf: 'end', height: 40 }}>
          <Icon name="plus" size={18} /> {t('Добавить расход')}
        </button>
      </form>

      <div className="dash" style={{ marginTop: 20 }}>
        <section className="panel">
          {!rows.length ? (
            <Empty title={t('Расходов за период нет')}>{t('Добавьте аренду, зарплаты и закупки — в отчётах появится чистая прибыль.')}</Empty>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>{t('Дата')}</th>
                    <th>{t('Статья')}</th>
                    <th>{t('Комментарий')}</th>
                    <th>{t('Оплата')}</th>
                    <th className="right">{t('Сумма')}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((x) => (
                    <tr key={x.id} className="clickable" onClick={() => setEdit(x)}>
                      <td className="small">{fmtDate(x.date)}</td>
                      <td>{EXPENSE_CATEGORY[x.category] ?? x.category}</td>
                      <td className="small muted">{x.comment}</td>
                      <td className="small">{PAY_METHOD[x.method]}</td>
                      <td className="right num" style={{ fontWeight: 600 }}>
                        {money(x.amount, cur)}
                      </td>
                      <td className="right" onClick={(e) => e.stopPropagation()}>
                        <button className="btn btn-ghost icon-btn" onClick={() => remove(x)} aria-label={t('Удалить')} title={t('Удалить')}>
                          <Icon name="close" size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2 className="panel-title">{t('По статьям')}</h2>
            <span className="spacer" />
            <b className="num">{money(total, cur)}</b>
          </div>
          {!byCat.length && <div className="small muted">{t('Пока пусто')}</div>}
          {byCat.map((x) => (
            <div className="hbar-row" key={x.c}>
              <span>{EXPENSE_CATEGORY[x.c]}</span>
              <span className="small num muted">
                {money(x.sum, cur)}, {Math.round((x.sum / Math.max(1, total)) * 100)}%
              </span>
              <div className="hbar-track">
                <div className="hbar-fill" style={{ width: `${(x.sum / max) * 100}%` }} />
              </div>
            </div>
          ))}
        </section>
      </div>

      {edit && <EditExpense expense={edit} onClose={() => setEdit(null)} onSaved={() => (setEdit(null), list.reload())} />}
    </>
  );
}

function EditExpense({ expense, onClose, onSaved }: { expense: Expense; onClose: () => void; onSaved: () => void }) {
  const { business } = useAuth();
  const cur = business!.currency;
  const [f, setF] = useState({ ...expense, amount: fromKop(expense.amount), comment: expense.comment ?? '' });
  const { busy, run } = useAction();
  const save = () =>
    run(async () => {
      await api(`/expenses/${expense.id}`, {
        method: 'PATCH',
        body: { date: f.date, category: f.category, amount: toKop(f.amount), method: f.method, comment: f.comment },
      });
      onSaved();
    }, t('Изменения сохранены'));
  return (
    <Modal
      title={t('Расход')}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            {t('Отмена')}
          </button>
          <button className="btn btn-primary" onClick={save} disabled={busy || !toKop(f.amount)}>
            {t('Сохранить')}
          </button>
        </>
      }
    >
      <div className="stack">
        <div className="grid-2">
          <Field label={t('Дата')}>
            <input type="date" className="input" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
          </Field>
          <Field label={t('Статья')}>
            <select className="input" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {EXPENSE_CATEGORY[c]}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('Сумма, {unit}', { unit: cur === 'UAH' ? '₴' : cur })}>
            <input className="input" inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
          </Field>
          <Field label={t('Оплата')}>
            <select className="input" value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}>
              {['cash', 'card', 'transfer'].map((m) => (
                <option key={m} value={m}>
                  {PAY_METHOD[m]}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label={t('Комментарий')}>
          <input className="input" value={f.comment} onChange={(e) => setF({ ...f, comment: e.target.value })} />
        </Field>
      </div>
    </Modal>
  );
}
