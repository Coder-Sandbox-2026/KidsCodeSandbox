import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PhysicsManager } from './PhysicsManager.js';
import { StudentDroneManager } from './StudentDroneManager.js';
import { GameAPI } from '../api/GameAPI.js';
import { RunLifecycle } from './RunLifecycle.js';
import { DRONE_A_MODEL } from './droneConstants.js';

if (!globalThis.document) globalThis.document = { pointerLockElement: null, addEventListener() {}, removeEventListener() {} };

test('student source execution can change patrol speed while a Drone is moving', async t => {
  const physics = new PhysicsManager();
  await physics.init();
  const floor = physics.world.createRigidBody(physics.RAPIER.RigidBodyDesc.fixed());
  physics.world.createCollider(physics.RAPIER.ColliderDesc.cuboid(500, 0.1, 500).setTranslation(0, -0.1, 0), floor);
  physics.step(1 / 60);
  const scene = new THREE.Scene();
  const player = { position: new THREE.Vector3(0, 0, 2000) };
  const waypointManager = { systems: new Set() };
  const navigation = {
    getNearbyPoints: position => [{ position: new THREE.Vector3(position.x, 0, position.z) }],
    findPath: (start, destination) => [start.clone(), destination.clone()],
    isRouteNavigable: () => true,
    isPositionNavigable: () => true,
  };
  const geometry = new THREE.BoxGeometry(0.4, 0.4, 0.4);
  const material = new THREE.MeshStandardMaterial();
  const engine = {
    scene, player, physics, waypointManager, level: { navigation }, userUpdateCallbacks: [],
    models: { has: id => id === DRONE_A_MODEL, clone: () => {
      const root = new THREE.Group();
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(0.01, 0, 0.0375);
      root.add(mesh);
      return { root };
    } },
    modelFactories: {},
    audio: { attachDroneAudio: () => null, detachDroneAudio() {} },
    vfx: { _tornadoPhysics: { releaseDrone() {} } },
  };
  const manager = new StudentDroneManager(engine);
  engine.studentDrones = manager;
  const api = new GameAPI(engine, null, () => {}, () => {});
  const lifecycle = new RunLifecycle();
  t.after(() => {
    lifecycle.invalidate();
    manager.dispose();
    physics.world.free();
    physics._eventQueue.free();
    geometry.dispose();
    material.dispose();
  });
  const run = lifecycle.begin();
  const scope = api.buildScope(run);
  let executionError = null;
  await run.execute(`
    const drone = createDrone({ position: [-100, 0, 0], patrolSpeed: 2, range: 3000 });
    let elapsed = 0;
    update(dt => {
      elapsed += dt;
      if (elapsed >= 1) drone.patrolSpeed = 0.1;
    });
  `, scope, { error: error => { executionError = error; } });
  assert.equal(executionError, null);
  assert.equal(manager.instances.size, 1);
  const controller = manager.getEntries()[0].controller;
  controller.studentWanderOrigin = controller.virtualFeetWorld.clone();
  controller.studentWanderOriginInitialized = true;
  controller.studentWanderRange = 3000;
  controller.studentWanderActivity = 'MOVE';
  controller.studentWanderRoute = [
    controller.virtualFeetWorld.clone(),
    controller.virtualFeetWorld.clone().add(new THREE.Vector3(0, 0, 2000)),
  ];
  controller.studentWanderRouteIndex = 1;

  const dt = 1 / 60;
  const start = manager.getEntries()[0].root.getWorldPosition(new THREE.Vector3());
  let positionAfterFirstSecond;
  for (let frame = 0; frame < 120; frame++) {
    physics.step(dt);
    for (const callback of engine.userUpdateCallbacks) callback(dt);
    manager.update(dt);
    if (frame === 59) positionAfterFirstSecond = manager.getEntries()[0].root.getWorldPosition(new THREE.Vector3());
  }
  const end = manager.getEntries()[0].root.getWorldPosition(new THREE.Vector3());
  const firstSecondDistance = Math.hypot(positionAfterFirstSecond.x - start.x, positionAfterFirstSecond.z - start.z);
  const secondSecondDistance = Math.hypot(end.x - positionAfterFirstSecond.x, end.z - positionAfterFirstSecond.z);
  assert.ok(firstSecondDistance > 1.5 && firstSecondDistance < 2.1,
    `first second should be near 2 units (got ${firstSecondDistance}; speed=${controller.studentBehavior.patrolSpeed}; activity=${controller.studentWanderActivity}; reason=${controller.studentMovementSuppressedReason}; callbacks=${engine.userUpdateCallbacks.length})`);
  assert.ok(secondSecondDistance > 0.05 && secondSecondDistance < 0.15, `second second should be near 0.1 units (got ${secondSecondDistance})`);
  assert.equal(controller.studentMovementDiagnostics.configuredPatrolSpeed, 0.1);

});
