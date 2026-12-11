import { Lead } from '../leads/lead.model.js';
import { Task } from '../tasks/task.model.js';
import { Campaign } from '../campaigns/campaign.model.js';
import { Task } from '../tasks/task.model.js';
import { User } from '../users/user.model.js';
import { isFollowUpEligible, runAutomationSweep } from './automation.service.js';

async function teamScope(user) {
  if (user.role === 'Admin') return null;
  if (user.role === 'Sales Manager') {
    return [user._id, ...await User.find({ managerId: user._id, active: true }).distinct('_id')];
  }
  return [user._id];
}

export async function getAutomationOverview(req, res, next) {
  try {
    const now = new Date();
    const scope = await teamScope(req.user);
    const leadFilter = req.user.role === 'Marketing Manager'
      ? { _id: null }
      : scope ? { ownerId: { $in: scope } } : {};
    const taskFilter = scope
      ? { $or: [{ assignedTo: { $in: scope } }, { createdBy: { $in: scope } }] }
      : {};
    const [leads, openTasks, dueSoon, overdueTasks, activeCampaigns] = await Promise.all([
      Lead.find({ ...leadFilter, status: { $in: ['New', 'Contacted'] } }).select('status updatedAt').limit(1000),
      Task.countDocuments({ ...taskFilter, status: { $ne: 'Completed' } }),
      Task.countDocuments({ ...taskFilter, status: { $ne: 'Completed' }, dueAt: { $gte: now, $lte: new Date(now.getTime() + 60 * 60 * 1000) } }),
      Task.countDocuments({ ...taskFilter, status: { $ne: 'Completed' }, dueAt: { $lt: now } }),
      Campaign.countDocuments({ status: 'Active' })
    ]);
    const staleLeads = leads.filter((lead) => isFollowUpEligible(lead, now));
    const openLeadIds = staleLeads.length
      ? await Task.find({ leadId: { $in: staleLeads.map((lead) => lead._id) }, status: { $ne: 'Completed' } }).distinct('leadId')
      : [];
    const openSet = new Set(openLeadIds.map((id) => id.toString()));
    const followUpsReady = staleLeads.filter((lead) => !openSet.has(lead._id.toString())).length;
    return res.json({ data: {
      generatedAt: now,
      automationEnabled: true,
      canRunManually: req.user.role === 'Admin',
      metrics: { followUpsReady, openTasks, dueSoon, overdueTasks, activeCampaigns }
    } });
  } catch (error) {
    return next(error);
  }
}

export async function runAutomations(req, res, next) {
  try {
    if (req.user.role !== 'Admin') {
      return res.status(403).json({ error: { code: 'AUTOMATION_ADMIN_REQUIRED', message: 'Only an administrator can trigger a workspace-wide automation run.' } });
    }
    const result = await runAutomationSweep();
    return res.json({ data: { ...result, completedAt: new Date() } });
  } catch (error) {
    return next(error);
  }
}
