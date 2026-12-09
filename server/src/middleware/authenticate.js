import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../modules/users/user.model.js';

export async function authenticate(req, res, next) {
  try {
    const header = req.get('authorization') || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) {
      return res.status(401).json({ error: { code: 'AUTH_REQUIRED', message: 'A valid access token is required' } });
    }
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      algorithms: ['HS256'], issuer: 'marketpulse-api', audience: 'marketpulse-workspace'
    });
    const user = await User.findById(payload.sub).select('name email role active managerId');
    if (!user || !user.active) {
      return res.status(401).json({ error: { code: 'INVALID_SESSION', message: 'This account is unavailable' } });
    }
    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ error: { code: 'INVALID_TOKEN', message: 'The access token is invalid or expired' } });
  }
}
