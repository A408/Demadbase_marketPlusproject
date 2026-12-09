import cron from 'node-cron';
import { createServer } from 'node:http';
import { app } from './app.js';
import { connectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { sweepTaskReminders } from './modules/notifications/notification.service.js';
import { configureRealtime } from './realtime/socket.js';

try {
  await connectDatabase();
  await sweepTaskReminders().catch((error)=>console.error('Initial task reminder sweep failed:',error.message));
  cron.schedule('*/10 * * * *',async()=>{
    try{const result=await sweepTaskReminders();if(result.dueSoon||result.overdue)console.info('Task reminders processed:',result);}
    catch(error){console.error('Task reminder sweep failed:',error.message);}
  });
  const server = createServer(app);
  configureRealtime(server);
  server.listen(env.PORT, () => console.info(`MarketPulse API and realtime gateway listening on port ${env.PORT}`));
} catch (error) {
  console.error('Unable to start MarketPulse API:', error.message);
  process.exit(1);
}
