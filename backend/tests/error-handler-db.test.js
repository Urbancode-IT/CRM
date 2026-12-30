const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { errorHandler } = require('../src/middleware/errorHandler');

function run(err) {
  const req = { method: 'GET', originalUrl: '/api/students' };
  const res = {
    statusCode: err.statusCode || 500,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  errorHandler(err, req, res, () => {});
  return res;
}

describe('database error responses', () => {
  it('returns a safe 503 when a tenant database is unavailable', () => {
    const err = new Error('Tenant database unavailable');
    err.statusCode = 503;
    const res = run(err);
    assert.equal(res.statusCode, 503);
    assert.equal(res.body.message, 'Tenant database unavailable');
  });

  it('does not echo a connection URL', () => {
    const err = new Error('postgresql://user:secret@127.0.0.1:5432/client');
    err.statusCode = 400;
    const res = run(err);
    assert.equal(res.body.message, 'Request failed');
    assert.doesNotMatch(JSON.stringify(res.body), /secret/);
  });

  it('keeps a safe URL format error', () => {
    const err = new Error('Database URL must start with postgresql://');
    err.statusCode = 400;
    const res = run(err);
    assert.equal(res.body.message, 'Database URL must start with postgresql://');
  });
});
