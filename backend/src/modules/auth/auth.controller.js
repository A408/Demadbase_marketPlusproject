import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import { Session } from './session.model.js';
import { PasswordReset } from './password-reset.model.js';
import { ACCESS_TOKEN_TTL_SECONDS, REMEMBERED_SESSION_TTL_SECONDS, createAccessToken } from './auth.tokens.js';
import { User } from '../users/user.model.js';
import { env } from '../../config/env.js';
import {
  changePasswordSchema, createUserSchema, loginSchema, requestAccessSchema,
  forgotPasswordSchema, resetPasswordSchema
} from './auth.validation.js';

function safeUser(user) {
  return { id: user._id, name: user.name, email: user.email, role: user.role, active: user.active, managerId:user.managerId||null };
}
const hashResetToken = (token) => createHash('sha256').update(token).digest('hex');

export async function login(req, res, next) {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Enter a valid email and password', details: parsed.error.issues } });
    const user = await User.findOne({ email: parsed.data.email }).collation({ locale: 'en', strength: 2 }).select('+passwordHash');
    if (!user || !user.active || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
      return res.status(401).json({ error: { code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect' } });
    }
    const sessionTtlSeconds = parsed.data.rememberMe ? REMEMBERED_SESSION_TTL_SECONDS : ACCESS_TOKEN_TTL_SECONDS;
    const expiresAt = new Date(Date.now() + sessionTtlSeconds * 1000);
    const session = await Session.create({ userId: user._id, expiresAt });
    const accessToken = createAccessToken(user, session._id, sessionTtlSeconds);
    return res.json({ data: { user: safeUser(user), accessToken, tokenType: 'Bearer', expiresIn: sessionTtlSeconds } });
  } catch (error) { return next(error); }
}

export async function createUser(req, res, next) {
  try {
    const parsed = createUserSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'User details are invalid', details: parsed.error.issues } });
    const exists = await User.exists({ email: parsed.data.email }).collation({ locale: 'en', strength: 2 });
    if (exists) return res.status(409).json({ error: { code: 'EMAIL_IN_USE', message: 'A user with this email already exists' } });
    let managerId=null;
    if(parsed.data.managerId){
      if(parsed.data.role!=='Sales Representative')return res.status(400).json({error:{code:'INVALID_MANAGER',message:'Only Sales Representatives can be assigned to a Sales Manager'}});
      const manager=await User.findOne({_id:parsed.data.managerId,role:'Sales Manager',active:true});
      if(!manager)return res.status(400).json({error:{code:'INVALID_MANAGER',message:'Selected manager must be an active Sales Manager'}});
      managerId=manager._id;
    }
    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const {managerId:ignored,...userData}=parsed.data;
    const user = await User.create({ ...userData, managerId, passwordHash });
    return res.status(201).json({ data: { user: safeUser(user) } });
  } catch (error) { return next(error); }
}

export async function requestAccess(req, res, next) {
  try {
    const parsed = requestAccessSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Enter a name, valid email and password of at least 8 characters' } });
    const exists = await User.exists({ email: parsed.data.email }).collation({ locale: 'en', strength: 2 });
    if (exists) return res.status(409).json({ error: { code: 'EMAIL_IN_USE', message: 'An account with this email already exists. Sign in instead.' } });
    // Public registration always receives the least-privileged team role.
    // Administrator accounts are provisioned separately by the project owner.
    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const user = await User.create({
      name: parsed.data.name, email: parsed.data.email, passwordHash,
      role: 'Sales Representative', active: true, managerId: null
    });
    const session = await Session.create({
      userId: user._id,
      expiresAt: new Date(Date.now() + ACCESS_TOKEN_TTL_SECONDS * 1000)
    });
    const accessToken = createAccessToken(user, session._id, ACCESS_TOKEN_TTL_SECONDS);
    return res.status(201).json({ data: {
      message: 'Your MarketPulse account has been created. Sign in with your email and password to continue.',
      user: safeUser(user), accessToken, tokenType: 'Bearer', expiresIn: ACCESS_TOKEN_TTL_SECONDS
    } });
  } catch (error) { return next(error); }
}

export async function forgotPassword(req, res, next) {
  try {
    const parsed = forgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Enter a valid email address.' } });
    const genericMessage = 'If an active account exists for that email, password reset instructions will be sent shortly.';
    const user = await User.findOne({ email: parsed.data.email, active: true }).collation({ locale: 'en', strength: 2 });
    // Never reveal whether an email is registered. Do not generate unusable links if mail is not configured.
    if (user && env.RESEND_API_KEY && env.EMAIL_FROM) {
      const rawToken = randomBytes(32).toString('hex');
      await PasswordReset.deleteMany({ userId: user._id });
      await PasswordReset.create({
        userId: user._id,
        tokenHash: hashResetToken(rawToken),
        expiresAt: new Date(Date.now() + 15 * 60 * 1000)
      });
      const resetUrl = new URL('/reset-password', env.APP_URL);
      resetUrl.searchParams.set('token', rawToken);
      const safeName = user.name.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
      try {
      const mailResponse = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: env.EMAIL_FROM,
          to: [user.email],
          subject: 'Reset your MarketPulse password',
          html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#172b25"><div style="background:#12352c;padding:24px;color:#fff;border-radius:14px 14px 0 0"><h1 style="margin:0;font-size:22px">MarketPulse</h1><p style="margin:8px 0 0;color:#bce8d9">Account security</p></div><div style="padding:28px;border:1px solid #e4ece8;border-top:0;border-radius:0 0 14px 14px"><h2 style="font-size:20px">Reset your password</h2><p>Hello ${safeName}, we received a request to reset your MarketPulse password.</p><p><a href="${resetUrl.toString()}" style="display:inline-block;background:#0d967b;color:#fff;text-decoration:none;padding:13px 20px;border-radius:8px;font-weight:bold">Create a new password</a></p><p>This secure link expires in 15 minutes and can be used only once. If you did not request this, you can ignore this email.</p></div></div>`
        })
      });
      if (!mailResponse.ok) {
        await PasswordReset.deleteMany({ userId: user._id });
        console.error('Password reset email delivery failed with status:', mailResponse.status);
      }
      } catch (mailError) {
        await PasswordReset.deleteMany({ userId: user._id });
        console.error('Password reset email delivery failed:', mailError.message);
      }
    }
    return res.json({ data: { message: genericMessage } });
  } catch (error) { return next(error); }
}

export async function resetPassword(req, res, next) {
  try {
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'The reset link or new password is invalid.' } });
    const reset = await PasswordReset.findOneAndDelete({
      tokenHash: hashResetToken(parsed.data.token),
      expiresAt: { $gt: new Date() }
    });
    if (!reset) return res.status(400).json({ error: { code: 'RESET_LINK_INVALID', message: 'This reset link is invalid or has expired. Request a new one.' } });
    const user = await User.findOne({ _id: reset.userId, active: true }).select('+passwordHash');
    if (!user) return res.status(400).json({ error: { code: 'RESET_LINK_INVALID', message: 'This reset link is invalid or has expired. Request a new one.' } });
    user.passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
    await user.save();
    await Promise.all([
      Session.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } }),
      PasswordReset.deleteMany({ userId: user._id })
    ]);
    return res.json({ data: { message: 'Your password has been reset. You can now sign in with your new password.' } });
  } catch (error) { return next(error); }
}

export async function changePassword(req, res, next) {
  try {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Password details are invalid', details: parsed.error.issues } });
    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!user || !user.active) return res.status(401).json({ error: { code: 'INVALID_SESSION', message: 'This account is unavailable' } });
    const currentPasswordMatches = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
    if (!currentPasswordMatches) return res.status(400).json({ error: { code: 'CURRENT_PASSWORD_INCORRECT', message: 'Current password is incorrect' } });
    user.passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
    await user.save();
    await Session.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
    await PasswordReset.deleteMany({ userId: user._id });
    return res.json({ data: { message: 'Password changed. Please sign in again on your devices.' } });
  } catch (error) { return next(error); }
}

export function getCurrentUser(req, res) {
  return res.json({ data: { user: safeUser(req.user) } });
}

export async function logout(req, res, next) {
  try {
    await Session.updateOne({ _id: req.authSessionId, userId: req.user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
    return res.status(200).json({ data: { message: 'Session revoked successfully.' } });
  } catch (error) { return next(error); }
}
