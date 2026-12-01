import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { money, monthLabel, shortMoney } from './lib/format';

export default function Budgets({ month, categories, refreshKey }) {
  const [budgets, setBudgets] = useState([]);
  const [form, setForm] = useState({ category: '', limit: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const query = month ? `?month=${month}` : '';

  const load = useCallback(async () => {
    try {
      setBudgets(await api(`/budgets${query}`));
      setErr('');
    } catch (e) {
      setErr(e.message);
    }
  }, [query]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const save = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      await api('/budgets', {
        method: 'PUT',
        body: { month: month || new Date().toISOString().slice(0, 7), category: form.category, limit: Number(form.limit) },
      });
      setForm({ category: '', limit: '' });
      await load();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id) => {
    if (!confirm('Remove this budget?')) return;
    try {
      await api(`/budgets/${id}`, { method: 'DELETE' });
      await load();
    } catch (e) {
      setErr(e.message);
    }
  };

  const totalLimit = budgets.reduce((s, b) => s + b.limit, 0);
  const totalSpent = budgets.reduce((s, b) => s + b.spent, 0);

  return (
    <section className="card">
      <div className="section-head">
        <h2>Budgets</h2>
        <span className="muted small">{month ? monthLabel(month) : 'This month'}</span>
      </div>

      <form className="budget-form" onSubmit={save}>
        <input
          list="budget-cats"
          placeholder="Category"
          value={form.category}
          onChange={(e) => setForm({ ...form, category: e.target.value })}
          required
        />
        <datalist id="budget-cats">
          {categories.map((c) => <option key={c} value={c} />)}
        </datalist>
        <input
          type="number"
          min="1"
          step="0.01"
          placeholder="Monthly limit"
          value={form.limit}
          onChange={(e) => setForm({ ...form, limit: e.target.value })}
          required
        />
        <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Set budget'}</button>
      </form>

      {err && <div className="error" role="alert">{err}</div>}

      {budgets.length > 0 && (
        <>
          <div className="budget-total">
            <span className="muted small">Allocated {money(totalLimit)} · spent {money(totalSpent)}</span>
          </div>
          <ul className="budget-list">
            {budgets.map((b) => {
              const pct = Math.min(b.pct, 100);
              const over = b.spent > b.limit;
              return (
                <li key={b._id} className={over ? 'over' : ''}>
                  <div className="budget-head">
                    <strong>{b.category}</strong>
                    <span className="small">
                      {money(b.spent)} <span className="muted">of {shortMoney(b.limit)}</span>
                    </span>
                  </div>
                  <div className="bar" role="progressbar" aria-valuenow={b.pct} aria-valuemin="0" aria-valuemax="100">
                    <div className="bar-fill" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="budget-foot">
                    <span className={over ? 'over-text' : 'ok-text'}>
                      {over ? `Over by ${money(b.spent - b.limit)}` : `${money(b.remaining)} left`}
                    </span>
                    <span className="muted small">{b.pct}%</span>
                    <button className="link danger-text" onClick={() => remove(b._id)}>Remove</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {!budgets.length && !err && (
        <p className="muted small">No budgets for this month. Set one above to track spending by category.</p>
      )}
    </section>
  );
}
