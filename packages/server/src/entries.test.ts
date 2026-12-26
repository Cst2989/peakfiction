import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changeOf } from './entries';

test('a save is named by the one thing it changed', () => {
  const was = { status: 'inProgress', progress: 76, score: 10, review: null };
  assert.deepEqual(changeOf(null, was), { change: 'added', from: null });
  assert.deepEqual(changeOf(was, { ...was, progress: 77 }), { change: 'progress', from: 76 });
  assert.deepEqual(changeOf(was, { ...was, progress: 77, status: 'completed' }), { change: 'status', from: null });
  assert.deepEqual(changeOf(was, { ...was, score: 9 }), { change: 'score', from: null });
  assert.deepEqual(changeOf(was, { ...was, review: 'Good.' }), { change: 'review', from: null });
  // The same record arriving a second time changes nothing, so the first wording stays.
  assert.equal(changeOf(was, { ...was }), 'same');
});
