import { useState } from 'react';
import { api, TOKEN_KEY, USER_KEY } from './api';

export default function Auth({ onAuth }) {
  const [mode, setMode] = useState('login');
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const d = await api(`/auth/${mode}`, { method: 'POST', body: f });
      localStorage.setItem(TOKEN_KEY, d.token);
      localStorage.setItem(USER_KEY, JSON.stringify(d.user));
      onAuth(d.user);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const switchMode = () => {
    setMode(mode === 'login' ? 'register' : 'login');
    setErr('');
  };

  return (
    <div className="auth">
      <form className="card auth-card" onSubmit={submit}>
        <div className="brand">💰 Expense Tracker</div>
        <p className="muted">{mode === 'login' ? 'Log in to your account' : 'Create a new account'}</p>
        {mode === 'register' && <input placeholder="Name" autoComplete="name" value={f.name} onChange={set('name')} required />}
        <input type="email" placeholder="Email" autoComplete="email" value={f.email} onChange={set('email')} required />
        <input
          type="password"
          placeholder="Password (min 6)"
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          value={f.password}
          onChange={set('password')}
          required
        />
        {err && <div className="error" role="alert">{err}</div>}
        <button className="primary" disabled={busy}>
          {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Sign up'}
        </button>
        <button type="button" className="link" onClick={switchMode}>
          {mode === 'login' ? 'No account? Sign up' : 'Have an account? Log in'}
        </button>
      </form>
    </div>
  );
}
