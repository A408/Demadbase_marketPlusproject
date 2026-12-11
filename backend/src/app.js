import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { databaseReady } from './config/database.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import authRoutes from './modules/auth/auth.routes.js';
import userRoutes from './modules/users/user.routes.js';
import companyRoutes from './modules/companies/company.routes.js';
import contactRoutes from './modules/contacts/contact.routes.js';
import leadRoutes from './modules/leads/lead.routes.js';
import trackingRoutes from './modules/activities/activity.routes.js';
import campaignRoutes from './modules/campaigns/campaign.routes.js';
import taskRoutes from './modules/tasks/task.routes.js';
import notificationRoutes from './modules/notifications/notification.routes.js';
import intentRoutes from './modules/intent/intent.routes.js';
import analyticsRoutes from './modules/analytics/analytics.routes.js';
import aiRoutes from './modules/ai/ai.routes.js';
import automationRoutes from './modules/automation/automation.routes.js';

export const app = express();
// Railway terminates the public connection at its trusted proxy before forwarding requests.
// Trust one proxy hop so express-rate-limit can safely identify client IPs from X-Forwarded-For.
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    if (!origin || env.corsOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('Origin is not allowed by CORS'));
  },
  credentials: true
}));
app.use(express.json({ limit: '100kb' }));

app.get('/api/v1/health', (req, res) => {
  res.status(200).json({ status: 'ok', service: 'marketpulse-api', timestamp: new Date().toISOString() });
});

app.get('/api/v1/ready', (req, res) => {
  const ready = databaseReady();
  res.status(ready ? 200 : 503).json({ status: ready ? 'ready' : 'not_ready', database: ready ? 'connected' : 'disconnected' });
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/companies', companyRoutes);
app.use('/api/v1/contacts', contactRoutes);
app.use('/api/v1/leads', leadRoutes);
app.use('/api/v1/tracking', trackingRoutes);
app.use('/api/v1/campaigns', campaignRoutes);
app.use('/api/v1/tasks', taskRoutes);
app.use('/api/v1/notifications', notificationRoutes);
app.use('/api/v1/intent', intentRoutes);
app.use('/api/v1/analytics', analyticsRoutes);
app.use('/api/v1/ai', aiRoutes);
app.use('/api/v1/automation', automationRoutes);
app.use(notFoundHandler);
app.use(errorHandler);
