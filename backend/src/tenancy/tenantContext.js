const { AsyncLocalStorage } = require('async_hooks');

const storage = new AsyncLocalStorage();

function runWithTenantContext(ctx, fn) {
  return storage.run(ctx, fn);
}

/** Persist tenant context for the rest of this Express request. */
function enterTenantContext(ctx) {
  storage.enterWith(ctx);
}

function getTenantContext() {
  return storage.getStore() || null;
}

function getContextPrisma() {
  return getTenantContext()?.prisma || null;
}

module.exports = {
  runWithTenantContext,
  enterTenantContext,
  getTenantContext,
  getContextPrisma,
};
