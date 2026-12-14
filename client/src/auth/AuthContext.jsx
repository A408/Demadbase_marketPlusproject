import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const AuthContext = createContext(null);
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';
const TOKEN_KEY = 'mp_access_token';

function readStoredToken() {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
}
function clearStoredToken() {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
}
function storeToken(token, rememberMe) {
  clearStoredToken();
  (rememberMe ? localStorage : sessionStorage).setItem(TOKEN_KEY, token);
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(readStoredToken);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(token));

  useEffect(() => {
    if (!token) {
      setUser(null);
      setLoading(false);
      return undefined;
    }

    let active = true;
    const controller = new AbortController();
    setLoading(true);

    fetch(`${API_BASE}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('Session expired');
        const payload = await response.json();
        if (active) setUser(payload.data.user);
      })
      .catch(() => {
        if (!active) return;
        clearStoredToken();
        setToken(null);
        setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [token]);

  async function login(email, password, requiredRole, rememberMe = false) {
    const response = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, rememberMe })
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error?.message || 'Unable to sign in');
    const signedInUser = payload.data.user;
    const accessToken = payload.data.accessToken;

    const wrongPortal =
      (requiredRole === 'Admin' && signedInUser.role !== 'Admin') ||
      (requiredRole === 'non-admin' && signedInUser.role === 'Admin');

    if (wrongPortal) {
      try {
        await fetch(`${API_BASE}/auth/logout`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}` }
        });
      } catch { /* Preserve the portal-role error if cleanup cannot reach the API. */ }
      throw new Error(requiredRole === 'Admin'
        ? 'This account does not have administrator access. Use the team sign-in instead.'
        : 'Administrator accounts must use the admin portal.');
    }

    storeToken(accessToken, rememberMe);
    setToken(accessToken);
    setUser(signedInUser);
    return signedInUser;
  }

  async function logout() {
    if (token) {
      try { await fetch(`${API_BASE}/auth/logout`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } }); } catch { /* Local logout still proceeds. */ }
    }
    clearStoredToken();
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
