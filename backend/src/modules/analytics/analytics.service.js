export function percentage(numerator, denominator) {
  if (!denominator) return 0;
  return Number((numerator / denominator * 100).toFixed(1));
}

export function buildLeadPipeline(rows = []) {
  return rows.map((row) => ({
    stage: row._id,
    count: row.count || 0,
    value: row.value || 0
  }));
}

export function buildActivityTrend(rows = [], periodDays = 30, now = new Date()) {
  const byDate = new Map(rows.map((row) => [row._id, row.count || 0]));
  return Array.from({ length: periodDays }, (_, index) => {
    const date = new Date(now);
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCDate(date.getUTCDate() - (periodDays - index - 1));
    const key = date.toISOString().slice(0, 10);
    return { date: key, count: byDate.get(key) || 0 };
  });
}

export function buildCampaignPerformance(campaigns = [], grouped = []) {
  const byCampaign = new Map(grouped.map((row) => [row._id.toString(), row]));
  return campaigns.map((campaign) => {
    const row = byCampaign.get(campaign._id.toString()) || {};
    return {
      id: campaign._id,
      name: campaign.name,
      status: campaign.status,
      totalAccounts: row.totalAccounts || 0,
      responses: row.responses || 0,
      conversions: row.conversions || 0,
      attributedRevenue: row.attributedRevenue || 0
    };
  });
}
