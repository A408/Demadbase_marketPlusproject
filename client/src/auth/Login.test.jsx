// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Login from './Login.jsx';

const { loginMock } = vi.hoisted(() => ({ loginMock: vi.fn() }));
vi.mock('./AuthContext.jsx', () => ({ useAuth: () => ({ login: loginMock }) }));

describe('Login', () => {
  afterEach(() => {
    cleanup();
    loginMock.mockReset();
  });

  it('submits the entered work email and password', async () => {
    loginMock.mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<Login />);

    await user.type(screen.getByLabelText('Work email'), 'sales@example.com');
    await user.type(screen.getByLabelText('Password'), 'StrongPassword123!');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(loginMock).toHaveBeenCalledWith('sales@example.com', 'StrongPassword123!', 'non-admin');
  });

  it('requests administrator access in the admin portal', async () => {
    loginMock.mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<Login requiredRole="Admin" />);
    await user.type(screen.getByLabelText('Work email'), 'admin@example.com');
    await user.type(screen.getByLabelText('Password'), 'AdminPassword123!');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(loginMock).toHaveBeenCalledWith('admin@example.com', 'AdminPassword123!', 'Admin');
  });

  it('shows the authentication error returned by the provider', async () => {
    loginMock.mockRejectedValue(new Error('Invalid email or password'));
    const user = userEvent.setup();
    render(<Login />);

    await user.type(screen.getByLabelText('Work email'), 'sales@example.com');
    await user.type(screen.getByLabelText('Password'), 'incorrect');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });

  it('allows the password visibility control to toggle input type', async () => {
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
