const { PrismaClient } = require('@prisma/client');
const { getContextPrisma } = require('../tenancy/tenantContext');

let cached = global.__tuitionPrisma;
if (!cached) {
  cached = global.__tuitionPrisma = { client: null, promise: null };
}

function createPrismaClient() {
  return new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });
}

async function connectDB() {
  if (cached.client) return cached.client;

  if (!cached.promise) {
    const client = createPrismaClient();
    cached.promise = client.$connect().then(() => {
      console.log('[db] connected');
      cached.client = client;
      return client;
    });
  }

  return cached.promise;
}

function getMasterPrisma() {
  if (!cached.client) {
    cached.client = createPrismaClient();
  }
  return cached.client;
}

function getPrisma() {
  return getContextPrisma() || getMasterPrisma();
}

function makeProxy(getter) {
  return new Proxy(
    {},
    {
      get(_target, prop) {
        const client = getter();
        const value = client[prop];
        return typeof value === 'function' ? value.bind(client) : value;
      },
    }
  );
}

/** Tenant-aware proxy. CRM requests resolve to the tenant client when configured. */
const prisma = makeProxy(getPrisma);
/** Always the UrbanCode / shared master connection. */
const masterPrisma = makeProxy(getMasterPrisma);

module.exports = connectDB;
module.exports.connectDB = connectDB;
module.exports.prisma = prisma;
module.exports.masterPrisma = masterPrisma;
module.exports.getPrisma = getPrisma;
module.exports.getMasterPrisma = getMasterPrisma;
