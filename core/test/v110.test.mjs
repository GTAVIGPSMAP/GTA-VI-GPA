import test from 'node:test';
import assert from 'node:assert/strict';
import { buildShare } from '../../testride.js';
const q = { ms: 6, turnMs: 3, turning: false };
test('budowanie miasta: płynnie na szybkim telefonie, pilnie, gdy auto wyjeżdża', () => {
  assert.equal(buildShare({ ...q, frame: 16, behind: 100 }), 6);
  assert.equal(buildShare({ ...q, frame: 16, behind: 100, turning: true }), 3);
  assert.ok(buildShare({ ...q, frame: 16, behind: 450 }) < 10);
  assert.ok(buildShare({ ...q, frame: 150, behind: 450 }) >= 90);
  assert.equal(buildShare({ ...q, frame: undefined, behind: 0 }), 6);
});
