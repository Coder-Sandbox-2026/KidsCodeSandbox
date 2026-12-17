import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeIdleFrequency, PatrolIdleScheduler } from './PatrolIdleScheduler.js';

test('idle frequency clamps finite numbers and rejects non-numeric values', () => {
  assert.equal(normalizeIdleFrequency(-2), 0);
  assert.equal(normalizeIdleFrequency(120.5), 100);
  assert.equal(normalizeIdleFrequency(25.5), 25.5);
  assert.throws(() => normalizeIdleFrequency('50'), TypeError);
  assert.throws(() => normalizeIdleFrequency(NaN), TypeError);
});

test('frequency zero never rests and higher frequencies shorten patrols and lengthen rests', () => {
  const continuous = new PatrolIdleScheduler(0, () => 0.5);
  assert.equal(continuous.update(1000, { moving: true, eligible: true }), false);
  const low = new PatrolIdleScheduler(1, () => 0);
  const high = new PatrolIdleScheduler(100, () => 0);
  assert.equal(low.movementInterval, 30);
  assert.equal(high.movementInterval, 3);
  low.update(30, { moving: true, eligible: true });
  high.update(3, { moving: true, eligible: true });
  assert.equal(low.active, true);
  assert.equal(high.active, true);
  assert.equal(low.idleRemaining, 1);
  assert.equal(high.idleRemaining, 5);
});

test('patrol time counts only movement and idle time pauses across interruptions', () => {
  const scheduler = new PatrolIdleScheduler(100, () => 0);
  scheduler.update(10, { moving: false, eligible: true });
  assert.equal(scheduler.movementElapsed, 0);
  scheduler.update(3, { moving: true, eligible: false });
  assert.equal(scheduler.movementElapsed, 0);
  scheduler.update(3, { moving: true, eligible: true });
  assert.equal(scheduler.active, true);
  scheduler.update(20, { eligible: true, interrupted: true });
  assert.equal(scheduler.idleRemaining, 5);
  scheduler.update(2, { eligible: true });
  assert.equal(scheduler.idleRemaining, 3);
});
