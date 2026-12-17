import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { StudentNPCRegistry } from './StudentNPCRegistry.js';

test('shared NPC admission enforces per-type and total limits without evicting active instances', () => {
  const registry = new StudentNPCRegistry({ limits: { horse: 2, drone: 2, total: 3 } });
  const h1 = registry.reserve('horse');
  registry.commit(h1, 'horse', {}, new THREE.Vector3(0, 0, 0), 1);
  const h2 = registry.reserve('horse');
  registry.commit(h2, 'horse', {}, new THREE.Vector3(4, 0, 0), 1);
  assert.throws(() => registry.reserve('horse'), /up to 2 Horses/);

  const d1 = registry.reserve('drone');
  registry.commit(d1, 'drone', {}, new THREE.Vector3(8, 0, 0), 0.5);
  assert.throws(() => registry.reserve('drone'), /up to 3 NPCs/);
  assert.equal(registry.instances.size, 3, 'rejected requests leave all existing NPC records registered');
  registry.unregister([...registry.instances.keys()][0]);
  const d2 = registry.reserve('drone');
  registry.commit(d2, 'drone', {}, new THREE.Vector3(12, 0, 0), 0.5);
  assert.throws(() => registry.reserve('drone'), /up to 2 Drones/);
});

test('pending spawn reservations reject overlapping positions and release after failed creation', () => {
  const registry = new StudentNPCRegistry({ limits: { horse: 30, drone: 30, total: 50 } });
  const first = registry.reserve('horse');
  registry.setPendingPosition(first, new THREE.Vector3(3, 0, 4), 1.2);
  assert.equal(registry.isPositionReserved(new THREE.Vector3(4, 0, 4), 0.3), true);
  assert.equal(registry.isPositionReserved(new THREE.Vector3(6, 0, 4), 0.3), false);
  registry.release(first);
  assert.equal(registry.pending.size, 0, 'failed creations leave no capacity or spawn reservation behind');

  const second = registry.reserve('drone');
  assert.equal(registry.isPositionReserved(new THREE.Vector3(3, 0, 4), 1), false);
  registry.release(second);
});
