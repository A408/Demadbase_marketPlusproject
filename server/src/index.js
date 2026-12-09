import { app } from './app.js';
import { connectDatabase } from './config/database.js';
import { env } from './config/env.js';

try {
  await connectDatabase();
  app.listen(env.PORT, () => console.info(`MarketPulse API listening on port ${env.PORT}`));
} catch (error) {
  console.error('Unable to start MarketPulse API:', error.message);
  process.exit(1);
}
