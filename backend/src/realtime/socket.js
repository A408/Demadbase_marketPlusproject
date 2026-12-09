import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { verifyAccessToken } from '../modules/auth/auth.tokens.js';
import { Session } from '../modules/auth/session.model.js';
import { User } from '../modules/users/user.model.js';

let realtimeServer = null;

export function userNotificationRoom(userId) {
  return `user:${userId.toString()}`;
}

export function configureRealtime(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: env.corsOrigins,
      credentials: true
    }
  });

  io.use(async (socket, next) => {
    try {
      const suppliedToken = socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization ||
        '';
      const token = String(suppliedToken).replace(/^Bearer\s+/i, '');
      if (!token) return next(new Error('Unauthorized'));

      const payload = verifyAccessToken(token);
      if (!payload.jti) return next(new Error('Unauthorized'));

      const session = await Session.findOne({
        _id: payload.jti,
        userId: payload.sub,
        revokedAt: null,
        expiresAt: { $gt: new Date() }
      });
      if (!session) return next(new Error('Unauthorized'));

      const user = await User.findById(payload.sub).select('_id active');
      if (!user || !user.active) return next(new Error('Unauthorized'));

      socket.data.userId = user._id.toString();
      return next();
    } catch {
      return next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    // The room is derived only from the verified database user, never from client input.
    socket.join(userNotificationRoom(socket.data.userId));
  });

  realtimeServer = io;
  return io;
}

export function emitUserNotification(userId, notification) {
  if (!realtimeServer) return false;
  const payload = notification?.toObject ? notification.toObject() : notification;
  realtimeServer.to(userNotificationRoom(userId)).emit('notification', payload);
  return true;
}
