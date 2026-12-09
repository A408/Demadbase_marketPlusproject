import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { User } from '../users/user.model.js';
import { createUserSchema, loginSchema } from './auth.validation.js';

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
    const accessToken = jwt.sign({ role: user.role }, env.JWT_ACCESS_SECRET, {
      subject: user._id.toString(), expiresIn: '15m', algorithm: 'HS256', issuer: 'marketpulse-api', audience: 'marketpulse-workspace'
    });
    return res.json({ data: { user: safeUser(user), accessToken, tokenType: 'Bearer', expiresIn: 900 } });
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

export function getCurrentUser(req, res) {
  return res.json({ data: { user: safeUser(req.user) } });
}

export function logout(req, res) {
  // Access tokens are stateless; the client must discard this short-lived token.
  return res.status(200).json({ data: { message: 'Logged out. Discard the access token on the client.' } });
}
