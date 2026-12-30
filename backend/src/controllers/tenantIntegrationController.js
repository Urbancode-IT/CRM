const asyncHandler = require('../utils/asyncHandler');
const { listTenantIntegrations } = require('../integrations/tenantIntegrations');

/** A business sees that something is connected, not the account behind it. */
const listMine = asyncHandler(async (req, res) => {
  const rows = await listTenantIntegrations(req.tenantId);
  res.json({
    integrations: rows.map(({ type, provider, status, lastTestedAt }) => ({ type, provider, status, lastTestedAt })),
  });
});

const rejectClientWrite = asyncHandler(async (_req, res) => {
  res.status(403);
  throw new Error('Integrations are configured by the platform');
});

module.exports = { listMine, rejectClientWrite };
