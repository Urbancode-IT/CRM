const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

describe('report export formats', () => {
  it('supports csv, excel, and pdf branches in the report controller', () => {
    const src = fs.readFileSync(path.join(__dirname, '../src/controllers/reportController.js'), 'utf8');
    assert.match(src, /format === 'csv'/);
    assert.match(src, /xlsx/);
    assert.match(src, /format === 'pdf'/);
  });
});
