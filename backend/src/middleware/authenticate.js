import { Session } from '../modules/auth/session.model.js';
import { verifyAccessToken } from '../modules/auth/auth.tokens.js';
import { User } from '../modules/users/user.model.js';

export async function authenticate(req, res, next) {
  try {
    const header = req.get('authorization') || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) {
      return res.status(401).json({ error: { code: 'AUTH_REQUIRED', message: 'A valid access token is required' } });
    }
    const payload = verifyAccessToken(token);
    if (!payload.jti) {
      return res.status(401).json({ error: { code: 'INVALID_SESSION', message: 'This session is no longer valid' } });
    }
    const session = await Session.findOne({
      _id: payload.jti,
      userId: payload.sub,
      revokedAt: null,
      expiresAt: { $gt: new Date() }
    });
    if (!session) {
      return res.status(401).json({ error: { code: 'INVALID_SESSION', message: 'This session is expired or has been revoked' } });
    }
    const user = await User.findById(payload.sub).select('name email role active managerId');
    if (!user || !user.active) {
      return res.status(401).json({ error: { code: 'INVALID_SESSION', message: 'This account is unavailable' } });
    }
    req.user = user;
    req.authSessionId = session._id;
    return next();
  } catch {
    return res.status(401).json({ error: { code: 'INVALID_TOKEN', message: 'The access token is invalid or expired' } });
  }
}
