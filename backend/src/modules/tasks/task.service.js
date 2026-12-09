export const TASK_TRANSITIONS=Object.freeze({
  Pending:['In Progress','Completed'],
  'In Progress':['Pending','Completed'],
  Completed:[]
});
export function canTransitionTask(current,next){
  return current===next||(TASK_TRANSITIONS[current]?.includes(next)??false);
}
export function getTaskDisplayStatus(task,now=new Date()){
  if(task.status!=='Completed'&&new Date(task.dueAt)<now)return 'Overdue';
  return task.status;
}
