const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

describe('AI tenant scoping', () => {
  it('loads student stats with tenantId when available', () => {
    const src = fs.readFileSync(path.join(__dirname, '../src/services/aiService.js'), 'utf8');
    assert.match(src, /tenantId/);
    assert.match(src, /relatedStudentId: studentId, tenantId/);
  });

  it('does not send student notes to Gemini', () => {
    const src = fs.readFileSync(path.join(__dirname, '../src/services/aiService.js'), 'utf8');
    assert.doesNotMatch(src, /Notes on file/);
  });
});
