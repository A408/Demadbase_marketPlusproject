import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../modules/users/user.model.js';

let socketServer=null;

export function initializeSocket(httpServer){
  socketServer=new Server(httpServer,{
    cors:{origin:env.corsOrigins,credentials:true},
    transports:['websocket','polling']
  });
  socketServer.use(async(socket,next)=>{
    try{
      const token=socket.handshake.auth?.token;
      if(!token)return next(new Error('Authentication required'));
      const payload=jwt.verify(token,env.JWT_ACCESS_SECRET,{algorithms:['HS256'],issuer:'marketpulse-api',audience:'marketpulse-workspace'});
      const user=await User.findById(payload.sub).select('name email role active managerId');
      if(!user||!user.active)return next(new Error('Account unavailable'));
      socket.data.user=user;
      socket.data.expiresAt=payload.exp*1000;
      return next();
    }catch{return next(new Error('Invalid or expired access token'));}
  });
  socketServer.on('connection',(socket)=>{
    const user=socket.data.user;
    const expiryTimer=setTimeout(()=>socket.disconnect(true),Math.max(0,socket.data.expiresAt-Date.now()));
    socket.on('disconnect',()=>clearTimeout(expiryTimer));
    socket.join(`user:${user._id}`);
    if(user.role==='Admin')socket.join('role:Admin');
    if(user.role==='Marketing Manager')socket.join('role:Marketing Manager');
    if(user.role==='Sales Manager')socket.join(`team:${user._id}`);
    if(user.role==='Sales Representative'&&user.managerId)socket.join(`team:${user.managerId}`);
  });
  return socketServer;
}

export function emitToUser(userId,event,payload){
  socketServer?.to(`user:${userId}`).emit(event,payload);
}
export function emitToTeam(managerId,event,payload){
  socketServer?.to(`team:${managerId}`).emit(event,payload);
}
export function emitToRole(role,event,payload){
  socketServer?.to(`role:${role}`).emit(event,payload);
}
