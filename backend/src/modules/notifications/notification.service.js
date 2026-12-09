import { Notification } from './notification.model.js';
import { Task } from '../tasks/task.model.js';
import { emitUserNotification } from '../../realtime/socket.js';

export async function createNotification(input){
  try {
    const notification = await Notification.create(input);
    emitUserNotification(notification.userId, notification);
    return notification;
  } catch (error) {
    if (error.code === 11000) return null;
    throw error;
  }
}

export async function sweepTaskReminders(){
  const now=new Date();
  const soon=new Date(now.getTime()+60*60*1000);
  const dueSoon=await Task.find({status:{$ne:'Completed'},dueAt:{$gte:now,$lte:soon},reminderSentAt:null}).limit(500);
  for(const task of dueSoon){
    await createNotification({userId:task.assignedTo,type:'task_reminder',title:'Task due soon',message:`“${task.title}” is due within the next hour.`,resourceType:'Task',resourceId:task._id,dedupeKey:`task-reminder:${task._id}`});
    await Task.updateOne({_id:task._id,reminderSentAt:null},{$set:{reminderSentAt:now}});
  }
  const overdue=await Task.find({status:{$ne:'Completed'},dueAt:{$lt:now},overdueNotifiedAt:null}).limit(500);
  for(const task of overdue){
    await createNotification({userId:task.assignedTo,type:'task_overdue',title:'Task is overdue',message:`“${task.title}” is overdue. Update its status or due date.`,resourceType:'Task',resourceId:task._id,dedupeKey:`task-overdue:${task._id}`});
    await Task.updateOne({_id:task._id,overdueNotifiedAt:null},{$set:{overdueNotifiedAt:now}});
  }
  return {dueSoon:dueSoon.length,overdue:overdue.length};
}
