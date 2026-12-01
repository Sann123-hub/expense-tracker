import { useEffect, useState } from 'react';
import Auth from './Auth';
import Dashboard from './Dashboard';
import { api, clearSession, getToken, SESSION_EXPIRED, USER_KEY } from './api';

function readCachedUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY));
  } catch {
    return null;
  }
}

export default function App() {
  const [user, setUser] = useState(readCachedUser);
  const [checking, setChecking] = useState(() => Boolean(getToken()));

  // Verify a stored token with the API before trusting it, so an expired or
  // revoked session shows the login screen instead of a broken dashboard.
  useEffect(() => {
    if (!getToken()) return;
    api('/auth/me')
      .then(setUser)
      .catch(() => {
        clearSession();
        setUser(null);
      })
      .finally(() => setChecking(false));
  }, []);

  useEffect(() => {
    const onExpired = () => setUser(null);
    window.addEventListener(SESSION_EXPIRED, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED, onExpired);
  }, []);

  const logout = () => {
    clearSession();
    setUser(null);
  };

  if (checking) return <div className="auth"><p className="muted">Loading…</p></div>;
  return user ? <Dashboard user={user} onLogout={logout} /> : <Auth onAuth={setUser} />;
}
