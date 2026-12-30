const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

describe('integrations are platform-only to configure', () => {
  it('blocks client writes and keeps platform write routes', () => {
    const clientRoutes = fs.readFileSync(path.join(__dirname, '../src/routes/systemSettingsRoutes.js'), 'utf8');
    const platformRoutes = fs.readFileSync(path.join(__dirname, '../src/routes/platformRoutes.js'), 'utf8');
    assert.match(clientRoutes, /rejectClientWrite/);
    assert.doesNotMatch(clientRoutes, /tenantIntegrations\.saveSmtp/);
    assert.match(platformRoutes, /clients\/:id\/integrations\/messaging/);
    assert.match(platformRoutes, /clients\/:id\/integrations\/smtp/);
    assert.match(platformRoutes, /clients\/:id\/integrations\/gemini/);
  });
});
