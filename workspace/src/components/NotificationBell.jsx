import { useCallback,useEffect,useState } from 'react';
import { io } from 'socket.io-client';
import { Bell,CheckCheck } from 'lucide-react';
import { apiRequest } from '../lib/api.js';

const SOCKET_URL=import.meta.env.VITE_SOCKET_URL||'http://localhost:5000';

export default function NotificationBell({token}){
 const [open,setOpen]=useState(false),[items,setItems]=useState([]),[unread,setUnread]=useState(0),[error,setError]=useState('');
 const load=useCallback(async()=>{try{const result=await apiRequest('/notifications?limit=20',{token});setItems(result.data||[]);setUnread(result.meta?.unread||0);setError('');}catch(e){setError(e.message);}},[token]);
 useEffect(()=>{load();},[load]);
 useEffect(()=>{
  if(!token)return;
  const socket=io(SOCKET_URL,{auth:{token},transports:['websocket']});
  socket.on('notification:new',(notification)=>{
   setItems(current=>[notification,...current.filter(item=>item._id!==notification._id)].slice(0,20));
   setUnread(current=>current+1);
  });
  return ()=>socket.disconnect();
 },[token]);
 async function markRead(id){try{await apiRequest('/notifications/'+id+'/read',{token,method:'PATCH'});await load();}catch(e){setError(e.message);}}
 async function markAll(){try{await apiRequest('/notifications/read-all',{token,method:'PATCH'});await load();}catch(e){setError(e.message);}}
 return <div className="notification-wrap"><button className="notification-trigger" onClick={()=>{setOpen(v=>!v);load();}} aria-label="Notifications"><Bell size={18}/>{unread>0&&<span>{unread>99?'99+':unread}</span>}</button>{open&&<div className="notification-popover"><div className="notification-head"><div><strong>Notifications</strong><small>{unread} unread</small></div><button onClick={markAll} disabled={!unread}><CheckCheck size={15}/>Mark all read</button></div>{error&&<div className="notification-error">{error}</div>}<div className="notification-list">{items.length===0?<div className="notification-empty">You're all caught up.</div>:items.map(item=><button className={item.readAt?'notification-item':'notification-item unread'} key={item._id} onClick={()=>!item.readAt&&markRead(item._id)}><span className="notification-dot"/><span><strong>{item.title}</strong><small>{item.message}</small><em>{new Date(item.createdAt).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'})}</em></span></button>)}</div></div>}</div>;
}
