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
        setUser(payload.data.user);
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
    const accessToken = payload.data.accessToken;

    const wrongPortal =
      (requiredRole === 'Admin' && signedInUser.role !== 'Admin') ||
      (requiredRole === 'non-admin' && signedInUser.role === 'Admin');

    if (wrongPortal) {
      // The API creates a persisted session before the client checks portal role.
      // Revoke that session immediately so a rejected portal login cannot leave
      // an otherwise valid bearer token/session active on the server.
      try {
        await fetch(`${API_BASE}/auth/logout`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}` }
        });
      } catch {
        // Do not hide the portal-role error if the cleanup request cannot reach the API.
      }

      throw new Error(
        requiredRole === 'Admin'
          ? 'This account does not have administrator access. Use the visitor sign-in instead.'
          : 'Administrator accounts must use the admin portal.'
      );
    }

    sessionStorage.setItem('mp_access_token', accessToken);
    setToken(accessToken);
    setUser(signedInUser);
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
