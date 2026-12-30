const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { parsePostgresUrl, maskDatabaseName } = require('../src/integrations/database/postgresAdapter');

describe('postgres URL parsing', () => {
  it('parses a postgresql URL without exposing it in the mask helper', () => {
    const parsed = parsePostgresUrl('postgresql://client:secret@127.0.0.1:5432/tenant_a?sslmode=disable');
    assert.equal(parsed.host, '127.0.0.1');
    assert.equal(parsed.databaseName, 'tenant_a');
    assert.equal(parsed.username, 'client');
    assert.equal(maskDatabaseName('tenant_a'), 't******a');
  });

  it('rejects a non-postgres URL', () => {
    assert.throws(() => parsePostgresUrl('mysql://localhost/db'), /postgresql/);
  });
});
