require('dotenv').config();
const app = require('./app');
const connectDB = require('./config/db');
const { startScheduler } = require('./jobs/scheduler');
const { migrateExistingDataToTenants } = require('./services/migrateTenants');
const { ensurePlans } = require('./services/tenantBootstrap');
const { bootstrapPlatform } = require('./services/platformBootstrap');
const { disconnectAllTenants } = require('./integrations/database/databaseManager');

const PORT = process.env.PORT || 5000;

async function start() {
  await connectDB();
  await ensurePlans();
  await migrateExistingDataToTenants();
  try {
    await bootstrapPlatform();
  } catch (err) {
    console.warn('[platform] bootstrap skipped', err.message);
  }

  if (process.env.VERCEL) {
    console.log('[server] running on Vercel — scheduler disabled (use Vercel Cron)');
    return;
  }

  startScheduler();
  const server = app.listen(PORT, () => console.log(`[server] User API listening on port ${PORT}`));
  const shutdown = async () => {
    await disconnectAllTenants().catch(() => {});
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('[server] failed to start', err);
  process.exit(1);
});
