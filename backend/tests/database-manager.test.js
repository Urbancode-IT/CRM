const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  usesDedicatedDatabase,
  expectsDedicatedDatabase,
  assertNotMasterDatabase,
} = require('../src/integrations/database/databaseManager');

describe('tenant database routing', () => {
  it('keeps shared traffic until cutover status is connected', () => {
    assert.equal(usesDedicatedDatabase(null), false);
    assert.equal(
      usesDedicatedDatabase({
        status: 'configured',
        secretRef: { id: 's1' },
      }),
      false
    );
    assert.equal(
      usesDedicatedDatabase({
        status: 'connected',
        secretRef: { id: 's1' },
      }),
      true
    );
  });

  it('fails closed when a tenant was marked connected or error', () => {
    assert.equal(expectsDedicatedDatabase({ status: 'connected' }), true);
    assert.equal(expectsDedicatedDatabase({ status: 'error' }), true);
    assert.equal(expectsDedicatedDatabase({ status: 'configured' }), false);
    assert.equal(expectsDedicatedDatabase({ status: 'disconnected', routingVerifiedAt: new Date() }), true);
    assert.equal(
      usesDedicatedDatabase({
        status: 'connected',
        host: '127.0.0.1',
        databaseName: 'client_a',
        secretRef: null,
      }),
      false
    );
  });

  it('rejects a tenant database that reuses the master database name', () => {
    process.env.DATABASE_URL = 'postgresql://postgres@127.0.0.1:5432/tusion?schema=public';
    assert.throws(
      () => assertNotMasterDatabase({ host: '127.0.0.1', port: 5432, databaseName: 'tusion' }),
      /must not reuse/
    );
  });
});
