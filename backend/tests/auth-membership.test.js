const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

describe('auth middleware source rules', () => {
  it('requires membership and does not grant Super Admin CRM bypass', () => {
    const src = fs.readFileSync(path.join(__dirname, '../src/middleware/auth.js'), 'utf8');
    assert.match(src, /if \(!membership\)/);
    assert.doesNotMatch(src, /membership\?\.role \|\| \(req\.isSuperAdmin \? 'owner'/);
  });
});
