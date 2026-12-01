import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
import Budgets from './Budgets';
import { Donut, TrendBars } from './Charts';
import { currentMonth, downloadTransactionsCsv, money, monthLabel, today } from './lib/format';

const emptyForm = () => ({ type: 'expense', amount: '', category: '', description: '', date: today() });
const EMPTY_SUMMARY = { income: 0, expense: 0, balance: 0, expenseByCategory: {} };

export default function Dashboard({ user, onLogout }) {
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [cats, setCats] = useState([]);
  const [trend, setTrend] = useState([]);
  const [filters, setFilters] = useState({ month: currentMonth(), category: '', type: '' });
  const [form, setForm] = useState(emptyForm);
  const [editId, setEditId] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const formRef = useRef(null);

  const q = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString();

  const load = useCallback(
    async (signal) => {
      try {
        const [list, sum, categories] = await Promise.all([
          api(`/transactions?${q}`, { signal }),
          api(`/transactions/summary?${q}`, { signal }),
          api('/transactions/categories', { signal }),
        ]);
        setItems(list);
        setSummary(sum);
        setCats(categories);
        setErr('');
      } catch (e) {
        if (e.name !== 'AbortError') setErr(e.message);
      }
    },
    [q]
  );

  // Abort in-flight requests when filters change so a slow old response can't
  // overwrite newer results.
  useEffect(() => {
    const ctrl = new AbortController();
    load(ctrl.signal);
    return () => ctrl.abort();
  }, [load, refreshKey]);

  useEffect(() => {
    const ctrl = new AbortController();
    api('/transactions/trend?months=6', { signal: ctrl.signal })
      .then(setTrend)
      .catch((e) => { if (e.name !== 'AbortError') setErr(e.message); });
    return () => ctrl.abort();
  }, [refreshKey]);

  const bump = () => setRefreshKey((k) => k + 1);

  const save = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const body = { ...form, amount: Number(form.amount) };
      if (editId) await api(`/transactions/${editId}`, { method: 'PUT', body });
      else await api('/transactions', { method: 'POST', body });
      setForm(emptyForm());
      setEditId(null);
      bump();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const edit = (t) => {
    setEditId(t._id);
    setForm({ type: t.type, amount: t.amount, category: t.category, description: t.description || '', date: t.date.slice(0, 10) });
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const cancelEdit = () => {
    setEditId(null);
    setForm(emptyForm());
  };

  const del = async (id) => {
    if (!confirm('Delete this entry?')) return;
    try {
      await api(`/transactions/${id}`, { method: 'DELETE' });
      if (editId === id) cancelEdit();
      bump();
    } catch (e) {
      setErr(e.message);
    }
  };

  const sf = (k) => (e) => setFilters({ ...filters, [k]: e.target.value });
  const ff = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const saved = summary.income - summary.expense;

  return (
    <div className="container">
      <header>
        <div className="brand">💰 Expense &amp; Budget Tracker</div>
        <div className="user-box">
          <span className="muted">Hi, {user.name}</span>
          <button onClick={onLogout}>Log out</button>
        </div>
      </header>

      <section className="cards">
        <div className="card stat income"><span>Income</span><b>{money(summary.income)}</b></div>
        <div className="card stat expense"><span>Expenses</span><b>{money(summary.expense)}</b></div>
        <div className={'card stat ' + (summary.balance >= 0 ? 'income' : 'expense')}>
          <span>Balance</span><b>{money(summary.balance)}</b>
          <em className="small muted">{filters.month ? monthLabel(filters.month) : 'All time'}</em>
        </div>
      </section>

      <div className="split">
        <section className="card" ref={formRef}>
          <div className="section-head">
            <h2>{editId ? 'Edit entry' : 'Add entry'}</h2>
            {editId && <span className="pill">editing</span>}
          </div>
          <form className="grid" onSubmit={save}>
            <select value={form.type} onChange={ff('type')} aria-label="Type">
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
            <input type="number" step="0.01" min="0.01" placeholder="Amount" value={form.amount} onChange={ff('amount')} required />
            <input list="cats" placeholder="Category" value={form.category} onChange={ff('category')} required />
            <datalist id="cats">{cats.map((c) => <option key={c} value={c} />)}</datalist>
            <input placeholder="Description (optional)" value={form.description} onChange={ff('description')} />
            <input type="date" value={form.date} onChange={ff('date')} required />
            <div className="row">
              <button className="primary" disabled={busy}>{busy ? 'Saving…' : editId ? 'Update' : 'Add'}</button>
              {editId && <button type="button" onClick={cancelEdit}>Cancel</button>}
            </div>
          </form>
          {err && <div className="error" role="alert">{err}</div>}
        </section>

        <section className="card">
          <div className="section-head">
            <h2>Spending breakdown</h2>
            <span className="muted small">{filters.month ? monthLabel(filters.month) : 'All time'}</span>
          </div>
          <Donut data={summary.expenseByCategory} />
        </section>
      </div>

      <section className="card">
        <div className="section-head">
          <h2>Last 6 months</h2>
          <span className="muted small">Net {money(trend.reduce((s, t) => s + t.income - t.expense, 0))}</span>
        </div>
        <TrendBars data={trend} />
      </section>

      <Budgets month={filters.month || currentMonth()} categories={cats} refreshKey={refreshKey} />

      <section className="card">
        <div className="filters">
          <h2>Transactions</h2>
          <input type="month" value={filters.month} onChange={sf('month')} aria-label="Month" />
          <select value={filters.category} onChange={sf('category')} aria-label="Category">
            <option value="">All categories</option>
            {cats.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select value={filters.type} onChange={sf('type')} aria-label="Type filter">
            <option value="">All types</option>
            <option value="income">Income</option>
            <option value="expense">Expense</option>
          </select>
          <div className="row">
            <button onClick={() => setFilters({ month: '', category: '', type: '' })}>Clear</button>
            <button onClick={() => downloadTransactionsCsv(items, `transactions-${today()}.csv`)} disabled={!items.length}>
              Export CSV
            </button>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Date</th><th>Category</th><th>Description</th><th className="num">Amount</th><th /></tr>
            </thead>
            <tbody>
              {items.map((t) => (
                <tr key={t._id}>
                  <td>{t.date.slice(0, 10)}</td>
                  <td><span className={'tag ' + t.type}>{t.category}</span></td>
                  <td className="muted">{t.description}</td>
                  <td className={'num ' + t.type}>{t.type === 'income' ? '+' : '-'}{money(t.amount)}</td>
                  <td className="actions">
                    <button onClick={() => edit(t)}>Edit</button>
                    <button className="danger" onClick={() => del(t._id)}>Delete</button>
                  </td>
                </tr>
              ))}
              {!items.length && (
                <tr><td colSpan="5" className="muted center">No transactions found</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="table-foot muted small">
          {items.length} {items.length === 1 ? 'entry' : 'entries'} · net {saved >= 0 ? '+' : ''}{money(saved)}
        </div>
      </section>
    </div>
  );
}
