export const CAMPAIGN_TRANSITIONS=Object.freeze({
  Draft:['Planned','Active'],
  Planned:['Active','Paused'],
  Active:['Paused','Completed'],
  Paused:['Active','Completed'],
  Completed:[]
});
export function canTransitionCampaign(current,next){
  return current===next||(CAMPAIGN_TRANSITIONS[current]?.includes(next)??false);
}
