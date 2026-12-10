import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const AuthContext = createContext(null);
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => sessionStorage.getItem('mp_access_token'));
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(token));

  useEffect(() => {
    if (!token) { setLoading(false); return; }
    fetch(`${API_BASE}/auth/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        if (!response.ok) throw new Error('Session expired');
        const payload = await response.json();
        setUser(signedInUser);
      })
      .catch(() => { sessionStorage.removeItem('mp_access_token'); setToken(null); setUser(null); })
      .finally(() => setLoading(false));
  }, [token]);

  async function login(email, password, requiredRole) {
    const response = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error?.message || 'Unable to sign in');
    const signedInUser = payload.data.user;
    if (requiredRole === 'Admin' && signedInUser.role !== 'Admin') {
      throw new Error('This account does not have administrator access. Use the visitor sign-in instead.');
    }
    if (requiredRole === 'non-admin' && signedInUser.role === 'Admin') {
      throw new Error('Administrator accounts must use the admin portal.');
    }
    sessionStorage.setItem('mp_access_token', payload.data.accessToken);
    setToken(payload.data.accessToken);
    setUser(payload.data.user);
  }

  async function logout() {
    if (token) {
      try { await fetch(`${API_BASE}/auth/logout`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } }); } catch { /* local logout still proceeds */ }
    }
    sessionStorage.removeItem('mp_access_token');
    setToken(null);
    setUser(null);
  }

  const value = useMemo(() => ({ token, user, loading, login, logout }), [token, user, loading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
