import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { NPCNavigationDiagnostics } from './NPCNavigationDiagnostics.js';

test('navigation snapshots are opt-in, serializable, and preserve a complete stall snapshot', () => {
  const diagnostics = new NPCNavigationDiagnostics();
  const controller = { position: new THREE.Vector3(), destination: new THREE.Vector3(5, 0, 0), route: [new THREE.Vector3(), new THREE.Vector3(5, 0, 0)], routeIndex: 1,
    studentWaypointSystem: { id: 7, loop: true, points: [{ id: 1, resolvedPosition: new THREE.Vector3(5, 0, 0) }] }, studentWaypointIndex: 0,
    desiredHeading: 0, actualHeading: 0, desiredMovementSpeed: 1, actualHorizontalSpeed: 0,
    body: { linvel: () => ({ x: 0, y: 0, z: 0 }) }, grounded: true, state: 'IDLE', blockedElapsed: 0,
    patrolIdleActive: false, externalForceActive: false };
  const manager = { getEntries: () => [{ id: 1, controller }] };
  assert.deepEqual(diagnostics.snapshot([['horse', manager]]), [], 'disabled diagnostics do not sample NPC state');
  diagnostics.setEnabled(true);
  diagnostics.snapshot([['horse', manager]]);
  const before = performance.now();
  while (performance.now() - before < 5010) diagnostics.snapshot([['horse', manager]], 1 / 60);
  const history = diagnostics.getHistory();
  assert.ok(history.some(event => event.event === 'stall-detected'));
  assert.doesNotThrow(() => JSON.stringify({ snapshot: diagnostics.snapshot([['horse', manager]]), history }));
  controller.position.x = 1;
  diagnostics.snapshot([['horse', manager]]);
  assert.ok(diagnostics.getHistory().some(event => event.event === 'stall-resolved'));
});
