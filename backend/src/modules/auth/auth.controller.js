import bcrypt from 'bcryptjs';
import { Session } from './session.model.js';
import { ACCESS_TOKEN_TTL_SECONDS, createAccessToken } from './auth.tokens.js';
import { User } from '../users/user.model.js';
import { changePasswordSchema, createUserSchema, loginSchema, requestAccessSchema } from './auth.validation.js';

function safeUser(user) {
  return { id: user._id, name: user.name, email: user.email, role: user.role, active: user.active, managerId:user.managerId||null };
}

export async function login(req, res, next) {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Enter a valid email and password', details: parsed.error.issues } });
    const user = await User.findOne({ email: parsed.data.email }).select('+passwordHash');
    if (!user || !user.active || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
      return res.status(401).json({ error: { code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect' } });
    }
    const expiresAt = new Date(Date.now() + ACCESS_TOKEN_TTL_SECONDS * 1000);
    const session = await Session.create({ userId: user._id, expiresAt });
    const accessToken = createAccessToken(user, session._id);
    return res.json({ data: { user: safeUser(user), accessToken, tokenType: 'Bearer', expiresIn: ACCESS_TOKEN_TTL_SECONDS } });
  } catch (error) { return next(error); }
}

export async function createUser(req, res, next) {
  try {
    const parsed = createUserSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'User details are invalid', details: parsed.error.issues } });
    const exists = await User.exists({ email: parsed.data.email });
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
    if (!parsed.success) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Enter a name, valid email and password of at least 12 characters' } });
    }

    const exists = await User.exists({ email: parsed.data.email });
    if (!exists) {
      const passwordHash = await bcrypt.hash(parsed.data.password, 12);
      await User.create({
        name: parsed.data.name,
        email: parsed.data.email,
        passwordHash,
        role: 'Sales Representative',
        active: false,
        managerId: null
      });
    }

    // Keep the response identical for existing and new addresses to avoid account enumeration.
    return res.status(202).json({
      data: { message: 'Your access request has been received. An administrator must approve your account before you can sign in.' }
    });
  } catch (error) {
    return next(error);
  }
}

export async function changePassword(req, res, next) {
  try {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Password details are invalid', details: parsed.error.issues } });
    }
    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!user || !user.active) {
      return res.status(401).json({ error: { code: 'INVALID_SESSION', message: 'This account is unavailable' } });
    }
    const currentPasswordMatches = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
    if (!currentPasswordMatches) {
      return res.status(400).json({ error: { code: 'CURRENT_PASSWORD_INCORRECT', message: 'Current password is incorrect' } });
    }

    // Revoke sessions before changing the hash: if the password save fails,
    // users can sign in again, but previously issued tokens cannot remain active.
    await Session.updateMany(
      { userId: user._id, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    user.passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
    await user.save();

    return res.json({ data: { message: 'Password changed. Please sign in again on your devices.' } });
  } catch (error) {
    return next(error);
  }
}

export function getCurrentUser(req, res) {
  return res.json({ data: { user: safeUser(req.user) } });
}

export async function logout(req, res, next) {
  try {
    await Session.updateOne(
      { _id: req.authSessionId, userId: req.user._id, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    return res.status(200).json({ data: { message: 'Session revoked successfully.' } });
  } catch (error) {
    return next(error);
  }
}
