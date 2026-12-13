import { Company } from '../companies/company.model.js';
import { User } from '../users/user.model.js';
import { IntentSnapshot } from './intent-snapshot.model.js';
import { INTENT_HALF_LIFE_DAYS } from './intent.service.js';

export async function getCompanyIntent(req, res, next) {
  try {
    const companyId = String(req.params.companyId || '');
    if (!/^[a-f\d]{24}$/i.test(companyId)) {
      return res.status(400).json({ error: { code: 'INVALID_COMPANY_ID', message: 'Company ID is invalid' } });
    }

    let filter = { _id: companyId };
    if (!['Admin', 'Marketing Manager'].includes(req.user.role)) {
      const owners = req.user.role === 'Sales Manager'
        ? [req.user._id, ...await User.find({ managerId: req.user._id, active: true }).distinct('_id')]
        : [req.user._id];
      filter = { ...filter, ownerId: { $in: owners } };
    }

    const company = await Company.findOne(filter).select('name intentScore intentBand');
    if (!company) return res.status(404).json({ error: { code: 'COMPANY_NOT_FOUND', message: 'Company not found' } });

    const [latest, history] = await Promise.all([
      IntentSnapshot.findOne({ companyId }).sort({ createdAt: -1 }),
      IntentSnapshot.find({ companyId }).sort({ createdAt: -1 }).limit(30)
    ]);

    return res.json({
      data: {
        company,
        score: company.intentScore || 0,
        band: company.intentBand || 'Low',
        breakdown: latest?.breakdown || {},
        calculatedAt: latest?.updatedAt || latest?.createdAt || null,
        halfLifeDays: INTENT_HALF_LIFE_DAYS,
        history
      }
    });
  } catch (error) {
    return next(error);
  }
}
