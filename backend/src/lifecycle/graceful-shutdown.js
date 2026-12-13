export function registerGracefulShutdown({
  reminderTask,
  automationTask,
  intentDecayTask,
  realtimeServer,
  disconnectDatabase,
  processRef = process,
  logger = console
}) {
  let shutdownPromise;

  const shutdown = (signal) => {
    if (shutdownPromise) return shutdownPromise;

    shutdownPromise = (async () => {
      logger.info(`Received ${signal}; starting graceful shutdown.`);
      const failures = [];

      for (const task of [reminderTask, automationTask, intentDecayTask].filter(Boolean)) {
        try {
          await task.destroy();
        } catch (error) {
          failures.push(error);
        }
      }

      try {
        await new Promise((resolve) => realtimeServer.close(resolve));
      } catch (error) {
        failures.push(error);
      }

      try {
        await disconnectDatabase();
      } catch (error) {
        failures.push(error);
      }

      if (failures.length) {
        processRef.exitCode = 1;
        const error = new AggregateError(failures, 'One or more shutdown steps failed.');
        logger.error(error);
        throw error;
      }

      logger.info('MarketPulse shutdown completed.');
    })();

    return shutdownPromise;
  };

  processRef.once('SIGTERM', () => { void shutdown('SIGTERM').catch(() => {}); });
  processRef.once('SIGINT', () => { void shutdown('SIGINT').catch(() => {}); });

  return shutdown;
}
