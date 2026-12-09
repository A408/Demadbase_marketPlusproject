export const LEAD_TRANSITIONS = {
  New: ['Contacted','Lost'],
  Contacted: ['Qualified','Lost'],
  Qualified: ['Proposal','Lost'],
  Proposal: ['Negotiation','Lost'],
  Negotiation: ['Converted','Lost'],
  Converted: [],
  Lost: []
};

export function canTransitionLead(currentStatus, nextStatus) {
  return LEAD_TRANSITIONS[currentStatus]?.includes(nextStatus) ?? false;
}
