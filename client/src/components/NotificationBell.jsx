import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { Bell, CheckCheck } from 'lucide-react';
import { apiRequest } from '../services/api.js';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || API_BASE.replace(/\/api\/v1\/?$/, '');

export default function NotificationBell({ token }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState('');
  const knownIds = useRef(new Set());

  const load = useCallback(async () => {
    try {
      const result = await apiRequest('/notifications?limit=20', { token });
      const nextItems = result.data || [];
      nextItems.forEach((item) => knownIds.current.add(String(item._id)));
      setItems(nextItems);
      setUnread(result.meta?.unread || 0);
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!token) return undefined;
    const socket = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true
    });

    socket.on('notification', (notification) => {
      const id = String(notification._id);
      if (!knownIds.current.has(id)) {
        knownIds.current.add(id);
        if (!notification.readAt) setUnread((current) => current + 1);
      }
      setItems((current) => [
        notification,
        ...current.filter((item) => String(item._id) !== id)
      ].slice(0, 20));
    });

    return () => { socket.disconnect(); };
  }, [token]);

  async function markRead(id) {
    try {
      await apiRequest('/notifications/' + id + '/read', { token, method: 'PATCH' });
      await load();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function markAll() {
    try {
      await apiRequest('/notifications/read-all', { token, method: 'PATCH' });
      await load();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <div className="notification-wrap">
      <button className="notification-trigger" onClick={() => { setOpen((value) => !value); load(); }} aria-label="Notifications">
        <Bell size={18} />
        {unread > 0 && <span>{unread > 99 ? '99+' : unread}</span>}
      </button>
      {open && (
        <div className="notification-popover">
          <div className="notification-head">
            <div><strong>Notifications</strong><small>{unread} unread · live updates</small></div>
            <button onClick={markAll} disabled={!unread}><CheckCheck size={15} />Mark all read</button>
          </div>
          {error && <div className="notification-error">{error}</div>}
          <div className="notification-list">
            {items.length === 0 ? <div className="notification-empty">You're all caught up.</div> :
              items.map((item) => (
                <button className={item.readAt ? 'notification-item' : 'notification-item unread'} key={item._id} onClick={() => !item.readAt && markRead(item._id)}>
                  <span className="notification-dot" />
                  <span><strong>{item.title}</strong><small>{item.message}</small><em>{new Date(item.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</em></span>
                </button>
              ))
            }
          </div>
        </div>
      )}
    </div>
  );
}
