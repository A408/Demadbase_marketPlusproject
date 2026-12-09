// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import NotificationBell from './NotificationBell.jsx';

const mocks = vi.hoisted(() => {
  const handlers = {};
  const socket = {
    on: vi.fn((event, callback) => { handlers[event] = callback; return socket; }),
    disconnect: vi.fn()
  };
  return { apiRequest: vi.fn(), io: vi.fn(() => socket), socket, handlers };
});

vi.mock('socket.io-client', () => ({ io: mocks.io }));
vi.mock('../services/api.js', () => ({ apiRequest: mocks.apiRequest }));

const firstNotification = {
  _id: 'notification-1',
  title: 'New high-intent account',
  message: 'Acme visited the pricing page.',
  createdAt: '2026-12-09T10:00:00.000Z',
  readAt: null
};

describe('NotificationBell', () => {
  beforeEach(() => {
    mocks.apiRequest.mockReset();
    mocks.io.mockClear();
    mocks.socket.on.mockClear();
    mocks.socket.disconnect.mockClear();
    mocks.handlers.notification = undefined;
    mocks.apiRequest.mockResolvedValue({ data: [firstNotification], meta: { unread: 1 } });
  });

  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  it('loads notifications and connects the socket with the access token', async () => {
    render(<NotificationBell token="access-token" />);

    await waitFor(() => expect(mocks.apiRequest).toHaveBeenCalledWith(
      '/notifications?limit=20',
      { token: 'access-token' }
    ));
    expect(mocks.io).toHaveBeenCalledWith(
      'http://localhost:5000',
      expect.objectContaining({ auth: { token: 'access-token' }, reconnection: true })
    );

    await userEvent.click(screen.getByRole('button', { name: 'Notifications' }));
    expect(await screen.findByText('New high-intent account')).toBeInTheDocument();
    expect(screen.getByText('1 unread · live updates')).toBeInTheDocument();
  });

  it('marks an individual notification as read and refreshes the list', async () => {
    let isRead = false;
    mocks.apiRequest.mockImplementation(async (path) => {
      if (path.endsWith('/read')) {
        isRead = true;
        return null;
      }
      return {
        data: [{ ...firstNotification, readAt: isRead ? '2026-12-09T10:05:00.000Z' : null }],
        meta: { unread: isRead ? 0 : 1 }
      };
    });
    const user = userEvent.setup();
    render(<NotificationBell token="access-token" />);

    await user.click(screen.getByRole('button', { name: 'Notifications' }));
    await user.click(await screen.findByText('New high-intent account'));

    await waitFor(() => expect(mocks.apiRequest).toHaveBeenCalledWith(
      '/notifications/notification-1/read',
      { token: 'access-token', method: 'PATCH' }
    ));
    expect(await screen.findByText('0 unread · live updates')).toBeInTheDocument();
  });

  it('increments unread count only once for a repeated realtime notification', async () => {
    render(<NotificationBell token="access-token" />);
    await waitFor(() => expect(mocks.handlers.notification).toBeTypeOf('function'));
    await userEvent.click(screen.getByRole('button', { name: 'Notifications' }));
    await screen.findByText('New high-intent account');

    const incoming = {
      _id: 'notification-2',
      title: 'Lead assigned',
      message: 'A new lead was assigned to you.',
      createdAt: '2026-12-09T10:10:00.000Z',
      readAt: null
    };

    await act(async () => {
      mocks.handlers.notification(incoming);
      mocks.handlers.notification(incoming);
    });

    expect(await screen.findByText('2 unread · live updates')).toBeInTheDocument();
    expect(screen.getByText('Lead assigned')).toBeInTheDocument();
  });

  it('disconnects the realtime socket when unmounted', async () => {
    const view = render(<NotificationBell token="access-token" />);
    await waitFor(() => expect(mocks.io).toHaveBeenCalled());
    view.unmount();
    expect(mocks.socket.disconnect).toHaveBeenCalledOnce();
  });
});
