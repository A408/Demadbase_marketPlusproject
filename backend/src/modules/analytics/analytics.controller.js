import { Company } from '../companies/company.model.js';
import { Contact } from '../contacts/contact.model.js';
import { Lead } from '../leads/lead.model.js';
import { Task } from '../tasks/task.model.js';
import { Activity } from '../activities/activity.model.js';
import { Campaign } from '../campaigns/campaign.model.js';
import { CampaignAccount } from '../campaigns/campaign-account.model.js';
import { User } from '../users/user.model.js';
import { buildActivityTrend, buildCampaignPerformance, buildLeadPipeline, percentage } from './analytics.service.js';

const ALLOWED_PERIODS = [7, 30, 90];

async function teamScope(user) {
  if (user.role === 'Admin') return null;
  if (user.role === 'Sales Manager') {
    return [user._id, ...await User.find({ managerId: user._id, active: true }).distinct('_id')];
  }
  return [user._id];
}

export async function getAnalyticsOverview(req, res, next) {
  try {
    const periodDays = Number.parseInt(req.query.period, 10) || 30;
    if (!ALLOWED_PERIODS.includes(periodDays)) {
      return res.status(400).json({ error: { code: 'INVALID_ANALYTICS_PERIOD', message: 'Choose a 7, 30 or 90 day reporting period' } });
    }

    const now = new Date();
    const since = new Date(now.getTime() - periodDays * 24 * 60 * 60 * 1000);
    const team = await teamScope(req.user);
    const companyFilter = ['Admin', 'Marketing Manager'].includes(req.user.role)
      ? {}
      : { ownerId: { $in: team } };
    const leadFilter = req.user.role === 'Marketing Manager'
      ? null
      : team ? { ownerId: { $in: team } } : {};
    const taskFilter = team
      ? { $or: [{ assignedTo: { $in: team } }, { createdBy: { $in: team } }] }
      : {};

    const companyIds = await Company.find(companyFilter).distinct('_id');
    const hasCompanies = companyIds.length > 0;
    const [companyCount, highIntentCount, contactsCount, intentRows, leadRows, openTasks, overdueTasks, completedTasks, activityRows, activityTypeRows, campaigns] = await Promise.all([
      Company.countDocuments(companyFilter),
      Company.countDocuments({ ...companyFilter, intentBand: 'High' }),
      hasCompanies ? Contact.countDocuments({ companyId: { $in: companyIds } }) : 0,
      Company.aggregate([{ $match: companyFilter }, { $group: { _id: '$intentBand', count: { $sum: 1 } } }]),
      leadFilter ? Lead.aggregate([
        { $match: leadFilter },
        { $group: { _id: '$status', count: { $sum: 1 }, value: { $sum: '$estimatedValue' } } }
      ]) : [],
      Task.countDocuments({ ...taskFilter, status: { $ne: 'Completed' } }),
      Task.countDocuments({ ...taskFilter, status: { $ne: 'Completed' }, dueAt: { $lt: now } }),
      Task.countDocuments({ ...taskFilter, status: 'Completed' }),
      hasCompanies ? Activity.aggregate([
        { $match: { companyId: { $in: companyIds }, occurredAt: { $gte: since } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$occurredAt' } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } }
      ]) : [],
      hasCompanies ? Activity.aggregate([
        { $match: { companyId: { $in: companyIds }, occurredAt: { $gte: since } } },
        { $group: { _id: '$eventType', count: { $sum: 1 } } },
        { $sort: { count: -1 } }
      ]) : [],
      ['Admin', 'Marketing Manager'].includes(req.user.role)
        ? Campaign.find().select('name status budget').sort({ updatedAt: -1 })
        : []
    ]);

    const leadsTotal = leadRows.reduce((sum, row) => sum + row.count, 0);
    const convertedLeads = leadRows.find((row) => row._id === 'Converted')?.count || 0;
    const pipelineValue = leadRows
      .filter((row) => !['Converted', 'Lost'].includes(row._id))
      .reduce((sum, row) => sum + (row.value || 0), 0);
    const activityTrend = buildActivityTrend(activityRows, periodDays, now);
    const websiteEvents = activityTypeRows.reduce((sum, row) => sum + row.count, 0);

    let campaignPerformance = [];
    let attributedRevenue = 0;
    if (campaigns.length) {
      const campaignIds = campaigns.map((campaign) => campaign._id);
      const grouped = await CampaignAccount.aggregate([
        { $match: { campaignId: { $in: campaignIds } } },
        { $group: {
          _id: '$campaignId',
          totalAccounts: { $sum: 1 },
          responses: { $sum: { $cond: [{ $in: ['$status', ['Responded', 'Converted']] }, 1, 0] } },
          conversions: { $sum: { $cond: [{ $eq: ['$status', 'Converted'] }, 1, 0] } },
          attributedRevenue: { $sum: '$attributedRevenue' }
        } }
      ]);
      campaignPerformance = buildCampaignPerformance(campaigns, grouped);
      attributedRevenue = campaignPerformance.reduce((sum, item) => sum + item.attributedRevenue, 0);
    }

    return res.json({
      data: {
        periodDays,
        generatedAt: now,
        kpis: {
          companies: companyCount,
          highIntentAccounts: highIntentCount,
          contacts: contactsCount,
          leads: leadsTotal,
          convertedLeads,
          conversionRate: percentage(convertedLeads, leadsTotal),
          pipelineValue,
          openTasks,
          overdueTasks,
          completedTasks,
          websiteEvents,
          campaigns: campaigns.length,
          activeCampaigns: campaigns.filter((campaign) => campaign.status === 'Active').length,
          attributedRevenue
        },
        leadPipeline: buildLeadPipeline(leadRows),
        intentDistribution: intentRows.map((row) => ({ band: row._id || 'Low', count: row.count })),
        activityTrend,
        activityByType: activityTypeRows.map((row) => ({ eventType: row._id, count: row.count })),
        campaignPerformance
      }
    });
  } catch (error) {
    return next(error);
  }
}
