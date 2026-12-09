import { Session } from '../auth/session.model.js';
import { User, USER_ROLES } from './user.model.js';
import { updateUserSchema } from './user.validation.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listUsers(req, res, next) {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
    const filter = {};

    if (req.query.role) {
      if (!USER_ROLES.includes(req.query.role)) {
        return res.status(400).json({ error: { code: 'INVALID_ROLE_FILTER', message: 'The requested role filter is invalid' } });
      }
      filter.role = req.query.role;
    }

    if (req.query.q !== undefined) {
      const query = String(req.query.q).trim();
      if (query.length > 100) {
        return res.status(400).json({ error: { code: 'INVALID_SEARCH', message: 'Search text must be 100 characters or fewer' } });
      }
      if (query) {
        const safeQuery = new RegExp(escapeRegex(query), 'i');
        filter.$or = [{ name: safeQuery }, { email: safeQuery }];
      }
    }

    const [data, total] = await Promise.all([
      User.find(filter)
        .select('name email role active managerId createdAt')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('managerId', 'name email'),
      User.countDocuments(filter)
    ]);

    return res.json({ data, meta: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) {
    return next(error);
  }
}

export async function updateUser(req, res, next) {
  try {
    const parsed = updateUserSchema.safeParse(req.body);
    if (!parsed.success || !Object.keys(parsed.data || {}).length) {
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'User update is invalid', details: parsed.error?.issues || [] }
      });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ error: { code: 'USER_NOT_FOUND', message: 'User not found' } });
    }

    const isSelf = req.params.id === req.user._id.toString();
    if (isSelf && parsed.data.active === false) {
      return res.status(400).json({ error: { code: 'CANNOT_DEACTIVATE_SELF', message: 'You cannot deactivate your own account' } });
    }
    if (isSelf && parsed.data.role && parsed.data.role !== user.role) {
      return res.status(400).json({ error: { code: 'CANNOT_CHANGE_OWN_ROLE', message: 'You cannot change your own role' } });
    }

    const removingAdminAccess = user.role === 'Admin' && user.active &&
      (parsed.data.role !== undefined && parsed.data.role !== 'Admin' || parsed.data.active === false);
    if (removingAdminAccess) {
      const otherActiveAdmins = await User.countDocuments({
        role: 'Admin',
        active: true,
        _id: { $ne: user._id }
      });
      if (otherActiveAdmins === 0) {
        return res.status(409).json({
          error: { code: 'LAST_ACTIVE_ADMIN', message: 'At least one active Admin must remain in the workspace' }
        });
      }
    }

    const removingManagerRole = user.role === 'Sales Manager' && user.active &&
      (parsed.data.role !== undefined && parsed.data.role !== 'Sales Manager' || parsed.data.active === false);
    if (removingManagerRole) {
      const hasActiveReports = await User.exists({ managerId: user._id, active: true });
      if (hasActiveReports) {
        return res.status(409).json({
          error: { code: 'MANAGER_HAS_ACTIVE_REPRESENTATIVES', message: 'Reassign active Sales Representatives before deactivating or changing this manager role' }
        });
      }
    }

    if (parsed.data.managerId !== undefined) {
      if (parsed.data.managerId === null) {
        user.managerId = null;
      } else {
        if ((parsed.data.role || user.role) !== 'Sales Representative') {
          return res.status(400).json({
            error: { code: 'INVALID_MANAGER', message: 'Only Sales Representatives can be assigned to a manager' }
          });
        }
        const manager = await User.findOne({ _id: parsed.data.managerId, role: 'Sales Manager', active: true });
        if (!manager || manager._id.toString() === user._id.toString()) {
          return res.status(400).json({
            error: { code: 'INVALID_MANAGER', message: 'Manager must be a different active Sales Manager' }
          });
        }
        user.managerId = manager._id;
      }
    }

    if (parsed.data.role && parsed.data.role !== 'Sales Representative') user.managerId = null;
    if (parsed.data.name !== undefined) user.name = parsed.data.name;
    if (parsed.data.role !== undefined) user.role = parsed.data.role;
    if (parsed.data.active !== undefined) user.active = parsed.data.active;

    await user.save();

    if (parsed.data.active === false) {
      await Session.updateMany(
        { userId: user._id, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
    }

    const safe = await User.findById(user._id)
      .select('name email role active managerId')
      .populate('managerId', 'name email');
    return res.json({ data: safe });
  } catch (error) {
    return next(error);
  }
}
