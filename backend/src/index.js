import cron from 'node-cron';
import { createServer } from 'node:http';
import { app } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { sweepTaskReminders } from './modules/notifications/notification.service.js';
import { runAutomationSweep } from './modules/automation/automation.service.js';
import { recalculateAllCompanyIntent } from './modules/intent/intent.service.js';
import { configureRealtime } from './realtime/socket.js';
import { registerGracefulShutdown } from './lifecycle/graceful-shutdown.js';

try {
  await connectDatabase();
  await sweepTaskReminders().catch((error) => console.error('Initial task reminder sweep failed:', error.message));

  const reminderTask = cron.schedule('*/10 * * * *', async () => {
    try {
      const result = await sweepTaskReminders();
      if (result.dueSoon || result.overdue) console.info('Task reminders processed:', result);
    } catch (error) {
      console.error('Task reminder sweep failed:', error.message);
    }
  });

  const intentDecayTask = cron.schedule('15 2 * * *', async () => {
    try {
      const result = await recalculateAllCompanyIntent();
      console.info('Daily intent decay recalculation completed:', result);
    } catch (error) {
      console.error('Daily intent decay recalculation failed:', error.message);
    }
  });

  const automationTask = cron.schedule('*/15 * * * *', async () => {
    try {
      const result = await runAutomationSweep();
      if (result.followUpsCreated || result.campaignAccountsEnrolled) console.info('Workflow automations processed:', result);
    } catch (error) {
      console.error('Workflow automation sweep failed:', error.message);
    }
  });

  const server = createServer(app);
  const realtimeServer = configureRealtime(server);
  registerGracefulShutdown({ reminderTask, automationTask, intentDecayTask, realtimeServer, disconnectDatabase });

  server.listen(env.PORT, () => {
    console.info(`MarketPulse API and realtime gateway listening on port ${env.PORT}`);
  });
} catch (error) {
  console.error('Unable to start MarketPulse API:', error.message);
  await disconnectDatabase().catch(() => {});
  process.exit(1);
}
