// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Login from './Login.jsx';

const { loginMock } = vi.hoisted(() => ({ loginMock: vi.fn() }));
vi.mock('./AuthContext.jsx', () => ({ useAuth: () => ({ login: loginMock }) }));

describe('Login', () => {
  afterEach(() => { cleanup(); loginMock.mockReset(); });

  it('submits credentials and the remember-me preference', async () => {
    loginMock.mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<Login />);
    await user.type(screen.getByLabelText('Username or Email'), 'sales@example.com');
    await user.type(screen.getByLabelText('Password'), 'StrongPassword123!');
    await user.click(screen.getByLabelText('Remember Me'));
    await user.click(screen.getByRole('button', { name: 'Sign In' }));
    expect(loginMock).toHaveBeenCalledWith('sales@example.com', 'StrongPassword123!', 'non-admin', true);
  });

  it('shows registration, Google sign-in and policy links for team login', () => {
    render(<Login onRequestAccess={vi.fn()}/>);
    expect(screen.getByRole('button', { name: 'Register Now' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Continue with Google/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', 'https://www.geeksforgeeks.org/privacy-policy/');
    expect(screen.getByRole('link', { name: 'Cookie Policy' })).toBeInTheDocument();
  });

  it('does not expose team registration or Google sign-in on the admin portal', () => {
    render(<Login requiredRole="Admin" />);
    expect(screen.queryByRole('button', { name: 'Register Now' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Continue with Google/ })).not.toBeInTheDocument();
  });

  it('shows authentication errors returned by the provider', async () => {
    loginMock.mockRejectedValue(new Error('Invalid email or password'));
    const user = userEvent.setup();
    render(<Login />);
    await user.type(screen.getByLabelText('Username or Email'), 'sales@example.com');
    await user.type(screen.getByLabelText('Password'), 'incorrect');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });

  it('toggles password visibility', async () => {
    const user = userEvent.setup();
    render(<Login />);
    const password = screen.getByLabelText('Password');
    expect(password).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(password).toHaveAttribute('type', 'password');
  });
});
