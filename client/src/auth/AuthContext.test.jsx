// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthProvider, useAuth } from './AuthContext.jsx';

function AuthProbe() {
  const { token, user, loading, login, logout } = useAuth();
  return (
    <div>
      <span data-testid="loading">{String(loading)}</span>
      <span data-testid="token">{token || 'none'}</span>
      <span data-testid="user">{user?.email || 'anonymous'}</span>
      <button onClick={() => login('sales@example.com', 'StrongPassword123!')}>Login</button>
      <button onClick={() => login('sales@example.com', 'StrongPassword123!', 'non-admin', true)}>Remember login</button>
      <button onClick={logout}>Logout</button>
    </div>
  );
}

const user = { id: 'user-1', name: 'Sam Sales', email: 'sales@example.com', role: 'Sales Representative' };

describe('AuthProvider', () => {
  let fetchMock;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    fetchMock = vi.fn(async (url) => {
      if (String(url).endsWith('/auth/login')) {
        return { ok: true, json: async () => ({ data: { accessToken: 'access-token-1', user } }) };
      }
      if (String(url).endsWith('/auth/me')) {
        return { ok: true, json: async () => ({ data: { user } }) };
      }
      return { ok: true, json: async () => ({ data: {} }) };
    });
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('starts unauthenticated without making a session request', () => {
    render(<AuthProvider><AuthProbe /></AuthProvider>);
    expect(screen.getByTestId('loading')).toHaveTextContent('false');
    expect(screen.getByTestId('user')).toHaveTextContent('anonymous');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('stores the access token in session storage by default', async () => {
    const userActions = userEvent.setup();
    render(<AuthProvider><AuthProbe /></AuthProvider>);
    await userActions.click(screen.getByRole('button', { name: 'Login' }));
    await waitFor(() => expect(screen.getByTestId('user')).toHaveTextContent('sales@example.com'));
    expect(sessionStorage.getItem('mp_access_token')).toBe('access-token-1');
    expect(localStorage.getItem('mp_access_token')).toBeNull();
    expect(screen.getByTestId('token')).toHaveTextContent('access-token-1');
  });

  it('stores the access token in local storage when Remember Me is selected', async () => {
    const userActions = userEvent.setup();
    render(<AuthProvider><AuthProbe /></AuthProvider>);
    await userActions.click(screen.getByRole('button', { name: 'Remember login' }));
    await waitFor(() => expect(screen.getByTestId('user')).toHaveTextContent('sales@example.com'));
    expect(localStorage.getItem('mp_access_token')).toBe('access-token-1');
    expect(sessionStorage.getItem('mp_access_token')).toBeNull();
  });

  it('restores a remembered token from local storage', async () => {
    localStorage.setItem('mp_access_token', 'remembered-token');
    render(<AuthProvider><AuthProbe /></AuthProvider>);
    await waitFor(() => expect(screen.getByTestId('user')).toHaveTextContent('sales@example.com'));
    expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/\\/auth\\/me$/), expect.any(Object));
    expect(screen.getByTestId('token')).toHaveTextContent('remembered-token');
  });

  it('clears an expired stored session when the current-user request is rejected', async () => {
    sessionStorage.setItem('mp_access_token', 'expired-token');
    fetchMock.mockImplementation(async () => ({ ok: false, json: async () => ({}) }));
    render(<AuthProvider><AuthProbe /></AuthProvider>);
    await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('false'));
    expect(sessionStorage.getItem('mp_access_token')).toBeNull();
    expect(screen.getByTestId('token')).toHaveTextContent('none');
    expect(screen.getByTestId('user')).toHaveTextContent('anonymous');
  });

  it('revokes the server session and clears local state on logout', async () => {
    sessionStorage.setItem('mp_access_token', 'access-token-1');
    const userActions = userEvent.setup();
    render(<AuthProvider><AuthProbe /></AuthProvider>);
    await waitFor(() => expect(screen.getByTestId('user')).toHaveTextContent('sales@example.com'));
    await userActions.click(screen.getByRole('button', { name: 'Logout' }));
    await waitFor(() => expect(screen.getByTestId('token')).toHaveTextContent('none'));
    expect(sessionStorage.getItem('mp_access_token')).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\\/auth\\/logout$/),
      expect.objectContaining({ method: 'POST', headers: { Authorization: 'Bearer access-token-1' } })
    );
  });
});
