import { Lead } from '../leads/lead.model.js';
import { Task } from '../tasks/task.model.js';
import { Campaign } from '../campaigns/campaign.model.js';
import { CampaignAccount } from '../campaigns/campaign-account.model.js';
import { Company } from '../companies/company.model.js';
import { createNotification, sweepTaskReminders } from '../notifications/notification.service.js';

const FOLLOW_UP_AFTER_MS = 24 * 60 * 60 * 1000;
const FOLLOW_UP_DUE_IN_MS = 24 * 60 * 60 * 1000;

export function isFollowUpEligible(lead, now = new Date()) {
  return ['New', 'Contacted'].includes(lead.status) &&
    new Date(lead.updatedAt).getTime() <= now.getTime() - FOLLOW_UP_AFTER_MS;
}

export function buildCampaignAudienceFilter(rules = {}) {
  return {
    ...(rules.industry ? { industry: rules.industry } : {}),
    ...(rules.lifecycle ? { lifecycle: rules.lifecycle } : {}),
    ...(rules.intentBand ? { intentBand: rules.intentBand } : {})
  };
}

export async function runAutomationSweep({ now = new Date() } = {}) {
  const cutoff = new Date(now.getTime() - FOLLOW_UP_AFTER_MS);
  const staleLeads = await Lead.find({
    status: { $in: ['New', 'Contacted'] },
    updatedAt: { $lte: cutoff }
  }).sort({ updatedAt: 1 }).limit(500).populate('companyId', 'name');

  const leadIds = staleLeads.map((lead) => lead._id);
  const openLeadIds = leadIds.length
    ? await Task.find({ leadId: { $in: leadIds }, status: { $ne: 'Completed' } }).distinct('leadId')
    : [];
  const openSet = new Set(openLeadIds.map((id) => id.toString()));
  let followUpsCreated = 0;

  for (const lead of staleLeads) {
    if (!isFollowUpEligible(lead, now) || openSet.has(lead._id.toString())) continue;
    const automationKey = `auto-follow-up:${lead._id}:${new Date(lead.updatedAt).getTime()}`;
    const task = {
      title: `Follow up: ${lead.companyId?.name || 'B2B lead'}`.slice(0, 160),
      description: 'Automatically created because this lead has had no activity for 24 hours. Review the account context and record your next action.',
      assignedTo: lead.ownerId,
      createdBy: lead.ownerId,
      companyId: lead.companyId?._id || lead.companyId || null,
      leadId: lead._id,
      dueAt: new Date(now.getTime() + FOLLOW_UP_DUE_IN_MS),
      status: 'Pending',
      automationKey
    };
    try {
      const result = await Task.updateOne(
        { automationKey },
        { $setOnInsert: task },
        { upsert: true }
      );
      if (result.upsertedCount) {
        followUpsCreated += 1;
        const created = await Task.findOne({ automationKey }).select('_id');
        if (created) {
          await createNotification({
            userId: lead.ownerId,
            type: 'task_assigned',
            title: 'Automatic follow-up created',
            message: `A follow-up task was created for ${lead.companyId?.name || 'a lead'} after 24 hours without activity.`,
            resourceType: 'Task',
            resourceId: created._id,
            dedupeKey: `automation-follow-up-notification:${created._id}`
          });
        }
      }
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
  }

  const activeCampaigns = await Campaign.find({
    status: 'Active',
    $and: [
      { $or: [{ startAt: null }, { startAt: { $lte: now } }] },
      { $or: [{ endAt: null }, { endAt: { $gte: now } }] }
    ]
  }).limit(100);

  let campaignAccountsEnrolled = 0;
  for (const campaign of activeCampaigns) {
    const companies = await Company.find(buildCampaignAudienceFilter(campaign.audienceRules))
      .select('_id').sort({ intentScore: -1, name: 1 }).limit(500);
    if (!companies.length) continue;
    const operations = companies.map((company) => ({
      updateOne: {
        filter: { campaignId: campaign._id, companyId: company._id },
        update: { $setOnInsert: { campaignId: campaign._id, companyId: company._id, addedBy: campaign.createdBy } },
        upsert: true
      }
    }));
    const result = await CampaignAccount.bulkWrite(operations, { ordered: false });
    const enrolled = result.upsertedCount || 0;
    campaignAccountsEnrolled += enrolled;
    if (enrolled) {
      await createNotification({
        userId: campaign.createdBy,
        type: 'campaign_milestone',
        title: 'Campaign audience updated',
        message: `${enrolled} matching account(s) were automatically added to “${campaign.name}”.`,
        resourceType: 'Campaign',
        resourceId: campaign._id,
        dedupeKey: `automation-campaign-audience:${campaign._id}:${now.toISOString().slice(0, 10)}`
      });
    }
  }

  const reminders = await sweepTaskReminders();
  return { followUpsCreated, campaignAccountsEnrolled, reminders };
}
