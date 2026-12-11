// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LandingPage from './LandingPage.jsx';

const { apiRequestMock } = vi.hoisted(() => ({ apiRequestMock: vi.fn() }));
vi.mock('../services/api.js', () => ({ apiRequest: apiRequestMock }));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  apiRequestMock.mockReset();
});

describe('public MarketPulse landing page', () => {
  it('explains the platform and opens the sign-in flow', async () => {
    const onSignIn = vi.fn();
    const user = userEvent.setup();
    render(<LandingPage onSignIn={onSignIn} />);

    expect(screen.getByRole('heading', { name: /Good decisions/i })).toBeInTheDocument();
    expect(screen.getByText('Account intelligence')).toBeInTheDocument();
    expect(screen.getByText('DEMO VIEW')).toBeInTheDocument();
    expect(screen.getByText('marketpulse-client.vercel.app/login')).toBeInTheDocument();
    expect(screen.getByText('marketpulse-client.vercel.app/admin')).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: /Sign in/i })[0]);
    expect(onSignIn).toHaveBeenCalledTimes(1);
  });

  it('lets visitors select a chapter and pause or resume the tour', async () => {
    const user = userEvent.setup();
    render(<LandingPage onSignIn={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: /Performance/i }));
    expect(screen.getByText('Understand what moves forward')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Performance/i })).toHaveAttribute('aria-pressed', 'true');

    const play = screen.getByRole('button', { name: /Play product tour/i });
    await user.click(play);
    expect(screen.getByRole('button', { name: /Pause tour/i })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: /Pause tour/i }));
    expect(screen.getByRole('button', { name: /Play product tour/i })).toHaveAttribute('aria-pressed', 'false');
  });

  it('shows the sign-in walkthrough with safe example credentials', async () => {
    const user = userEvent.setup();
    render(<LandingPage onSignIn={vi.fn()} />);
    await user.click(screen.getAllByRole('button').find(button => button.textContent.includes('04') && button.textContent.includes('Sign in')));
    expect(screen.getAllByText('team.demo@example.test').length).toBeGreaterThan(0);
    expect(screen.getByText('Sample credentials only · not a live account')).toBeInTheDocument();
    expect(screen.getByText('/admin')).toBeInTheDocument();
  });

  it('automatically advances while the product tour is playing', () => {
    vi.useFakeTimers();
    render(<LandingPage onSignIn={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Play product tour/i }));

    act(() => { vi.advanceTimersByTime(3200); });
    expect(screen.getByText('Focus on the right opportunities')).toBeInTheDocument();
  });
});


describe('landing registration form', () => {
  it('submits valid details and displays the admin approval response', async () => {
    apiRequestMock.mockResolvedValue({ data: { message: 'Your access request has been received. An administrator must approve your account before you can sign in.' } });
    const user = userEvent.setup();
    render(<LandingPage onSignIn={vi.fn()} onAdminSignIn={vi.fn()} />);
    await user.type(screen.getByLabelText('Full name'), 'Taylor Team');
    await user.type(screen.getByLabelText('Work email'), 'taylor@example.com');
    await user.type(screen.getByLabelText('Password', { exact: true }), 'StrongPass123!');
    await user.type(screen.getByLabelText('Confirm password'), 'StrongPass123!');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(apiRequestMock).toHaveBeenCalledWith('/auth/request-access', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ name: 'Taylor Team', email: 'taylor@example.com', password: 'StrongPass123!' })
    }));
    expect(await screen.findByRole('status')).toHaveTextContent('administrator must approve');
  });

  it('rejects mismatched passwords without calling the API', async () => {
    const user = userEvent.setup();
    render(<LandingPage onSignIn={vi.fn()} onAdminSignIn={vi.fn()} />);
    await user.type(screen.getByLabelText('Full name'), 'Taylor Team');
    await user.type(screen.getByLabelText('Work email'), 'taylor@example.com');
    await user.type(screen.getByLabelText('Password', { exact: true }), 'StrongPass123!');
    await user.type(screen.getByLabelText('Confirm password'), 'DifferentPass123!');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('passwords do not match');
    expect(apiRequestMock).not.toHaveBeenCalled();
  });

  it('rejects passwords shorter than eight characters without calling the API', async () => {
    const user = userEvent.setup();
    render(<LandingPage onSignIn={vi.fn()} onAdminSignIn={vi.fn()} />);
    await user.type(screen.getByLabelText('Full name'), 'Taylor Team');
    await user.type(screen.getByLabelText('Work email'), 'taylor@example.com');
    await user.type(screen.getByLabelText('Password', { exact: true }), 'short');
    await user.type(screen.getByLabelText('Confirm password'), 'short');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('at least 8 characters');
    expect(apiRequestMock).not.toHaveBeenCalled();
  });

  it('links the landing navigation directly to the registration section', () => {
    render(<LandingPage onSignIn={vi.fn()} onAdminSignIn={vi.fn()} />);
    expect(screen.getByRole('link', { name: 'Create account' })).toHaveAttribute('href', '#register');
    expect(document.getElementById('register')).toBeInTheDocument();
  });
});
