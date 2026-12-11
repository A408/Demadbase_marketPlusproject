import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
export const REMEMBERED_SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;

export function createAccessToken(user, sessionId, ttlSeconds = ACCESS_TOKEN_TTL_SECONDS) {
  return jwt.sign(
    { role: user.role },
    env.JWT_ACCESS_SECRET,
    {
      subject: user._id.toString(),
      jwtid: sessionId.toString(),
      expiresIn: ttlSeconds,
      algorithm: 'HS256',
      issuer: 'marketpulse-api',
      audience: 'marketpulse-workspace'
    }
  );
}

export function verifyAccessToken(token) {
  return jwt.verify(token, env.JWT_ACCESS_SECRET, {
    algorithms: ['HS256'],
    issuer: 'marketpulse-api',
    audience: 'marketpulse-workspace'
  });
}
