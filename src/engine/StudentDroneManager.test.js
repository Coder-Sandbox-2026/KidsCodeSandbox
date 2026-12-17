import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PhysicsManager } from './PhysicsManager.js';
import { StudentDroneManager } from './StudentDroneManager.js';
import { DRONE_A_MODEL } from './droneConstants.js';
import { DRONE_DETECTION_STATES } from './DroneController.js';
import { studentObject } from '../api/studentTransforms.js';

if (!globalThis.document) globalThis.document = { pointerLockElement: null, addEventListener() {}, removeEventListener() {} };

test('student Drone handles validate independent settings and enforce a separate limit', async t => {
  const physics = new PhysicsManager();
  await physics.init();
  const floor = physics.world.createRigidBody(physics.RAPIER.RigidBodyDesc.fixed());
  physics.world.createCollider(physics.RAPIER.ColliderDesc.cuboid(50, 0.1, 50).setTranslation(0, -0.1, 0), floor);
  physics.step(1 / 60);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2, 0);
  const player = { position: new THREE.Vector3(0, 1, 0) };
  const sharedGeometry = new THREE.BoxGeometry(0.4, 0.4, 0.4);
  const sharedMaterial = new THREE.MeshStandardMaterial({ name: 'Glow', emissive: 0xffffff });
  const engine = {
    scene, camera, player, physics,
    models: { has: id => id === DRONE_A_MODEL, clone: () => {
      const root = new THREE.Group(); root.add(new THREE.Mesh(sharedGeometry, sharedMaterial)); return { root };
    } },
    audio: { attachDroneAudio: () => null, detachDroneAudio() {} },
    vfx: { _tornadoPhysics: { releaseDrone() {} } },
  };
  const manager = new StudentDroneManager(engine, { limit: 3 });
  const waypointManager = { systems: new Set() };
  engine.waypointManager = waypointManager;
  t.after(() => { manager.dispose(); physics.world.free(); physics._eventQueue.free(); sharedGeometry.dispose(); sharedMaterial.dispose(); });

  const first = manager.create({ position: [10, 0, 5], capture: true });
  const second = manager.create({ chase: true });
  const airborne = manager.create({ position: [20, 10, 5] });
  assert.deepEqual([first.capture, first.chase, first.attack, first.range], [true, false, false, 10]);
  assert.deepEqual([second.capture, second.chase, second.attack, second.range], [false, true, false, 10]);
  const patrol = { manager: waypointManager, id: 42, destroyed: false, revision: 1, count: 0, points: [], loop: true };
  waypointManager.systems.add(patrol);
  assert.equal(first.movementMode, 'wander');
  first.followWaypoint(patrol);
  assert.equal(first.movementMode, 'waypoint');
  const controller = manager.instances.get(first.id).controller;
  assert.equal(controller.studentWaypointIdle.frequency, 0);
  assert.equal(first.followWaypoint(patrol, 100), first, 'reassigning the same route leaves the handle usable');
  assert.equal(controller.studentWaypointIdle.frequency, 100);
  assert.throws(() => first.followWaypoint(patrol, 'often'), /idleFrequency/);
  assert.throws(() => { first.movementMode = 'wander'; }, TypeError, 'movement mode is read-only');
  assert.throws(() => second.followWaypoint({ ...patrol, manager: {} }), /active waypoint system/);
  first.wander();
  assert.equal(first.movementMode, 'wander');
  first.followWaypoint(patrol);
  first.wander(true);
  assert.equal(first.movementMode, 'wander');
  assert.equal(manager.instances.get(first.id).controller.studentPendingWanderOriginReset, true);
  first.range = 4.5;
  assert.equal(first.range, 4.5);
  assert.equal(second.range, 10);
  assert.ok(Math.abs(manager.instances.get(first.id).spawn.y - 1.3) < 0.05, `model base starts at the 1.10-unit hover clearance (got ${manager.instances.get(first.id).spawn.y})`);
  assert.ok(Math.abs(manager.instances.get(first.id).controller.virtualFeetWorld.y) < 0.05);
  assert.equal(manager.instances.get(first.id).controller.config.groundDetectionEnabled, true);
  assert.equal(manager.instances.get(airborne.id).spawn.y, 10, 'high airborne spawns stay at the requested altitude');
  const airborneController = manager.instances.get(airborne.id).controller;
  assert.equal(airborneController.config.groundDetectionEnabled, true);
  for (let i = 0; i < 240; i++) {
    manager.update(1 / 60);
    physics.step(1 / 60);
  }
  assert.ok(Math.abs(airborneController.virtualFeetWorld.y) < 0.2, 'unsupported spawn falls under gravity and settles at the floor');
  assert.ok(Math.abs(airborneController.root.position.y - 1.3) < 0.2, 'settled Drone resumes its normal 1.10-unit base clearance');
  assert.notEqual(manager.instances.get(first.id).controller.detection, manager.instances.get(second.id).controller.detection);
  assert.notEqual(manager.instances.get(first.id).root.children[0].material, manager.instances.get(second.id).root.children[0].material);
  assert.throws(() => manager.create(), /up to 3 Drones/);
  first.destroy();
  const belowGround = manager.create({ position: [30, -0.2, 5] });
  assert.ok(Math.abs(manager.instances.get(belowGround.id).spawn.y - 1.3) < 0.05, 'below-ground coordinates resolve to normal hover height');
  assert.equal(manager.instances.size, 3);
  assert.equal(manager.getDiagnostics().count, 3);
});

test('student Drone patrol and chase speeds produce quantitative movement at 30, 60, and 100 FPS', async t => {
  const physics = new PhysicsManager();
  await physics.init();
  const floor = physics.world.createRigidBody(physics.RAPIER.RigidBodyDesc.fixed());
  // The fake NavMesh below routes 2 km toward the target; keep the matching
  // physical floor beneath that path so airborne target projection validates it.
  physics.world.createCollider(physics.RAPIER.ColliderDesc.cuboid(3000, 0.1, 3000).setTranslation(0, -0.1, 0), floor);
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
    scene, player, physics, waypointManager,
    level: { navigation },
    models: { has: id => id === DRONE_A_MODEL, clone: () => {
      const root = new THREE.Group();
      const mesh = new THREE.Mesh(geometry, material);
      // DroneA's glTF bounds are slightly forward of its root origin; keep a
      // similar offset here so collider/root synchronization is exercised.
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
  const tick = (dt, count) => {
    for (let frame = 0; frame < count; frame++) {
      physics.step(dt);
      manager.update(dt);
    }
  };
  const speeds = [0, 0.0001, 0.001, 0.01, 0.1, 0.5, 1, 2, 5, 10];
  const frameRates = [30, 60, 100];
  const modes = ['wander', 'waypoint', 'chase'];
  const measured = [];
  t.after(() => {
    manager.dispose();
    physics.world.free();
    physics._eventQueue.free();
    geometry.dispose();
    material.dispose();
  });

  for (const mode of modes) {
    for (const fps of frameRates) {
      const dt = 1 / fps;
      for (const speed of speeds) {
        const drone = studentObject(manager.create({
          position: [-100, 0, 0],
          chase: mode === 'chase',
          patrolSpeed: speed,
          chaseSpeed: speed,
          range: 3000,
        }));
        const record = manager.instances.get(drone.id);
        const controller = record.controller;
        if (mode === 'wander') {
          controller.studentWanderOrigin = controller.virtualFeetWorld.clone();
          controller.studentWanderOriginInitialized = true;
          controller.studentWanderRange = 3000;
          controller.studentWanderActivity = 'MOVE';
          controller.studentWanderRoute = [controller.virtualFeetWorld.clone(), controller.virtualFeetWorld.clone().add(new THREE.Vector3(0, 0, 2000))];
          controller.studentWanderRouteIndex = 1;
        } else if (mode === 'waypoint') {
          const destination = controller.virtualFeetWorld.clone().add(new THREE.Vector3(0, 0, 2000));
          const system = {
            manager: waypointManager, id: 100000 + fps, destroyed: false, revision: 1, count: 1, loop: true,
            points: [{ id: 1, valid: true, resolvedPosition: destination }],
          };
          waypointManager.systems.add(system);
          drone.followWaypoint(system);
        } else {
          controller.config.detectionRange = 10000;
          controller.detection = {
            detectionState: DRONE_DETECTION_STATES.DETECTED,
            lastKnownPlayerPosition: new THREE.Vector3(-100, 0, 2000),
            update() {}, dispose() {}, checkTargetVisibility: () => true,
          };
        }
        // Prime mode/path setup outside the measured interval, then measure
        // exactly ten seconds of active route traversal.
        tick(dt, 1);
        const start = record.root.getWorldPosition(new THREE.Vector3());
        tick(dt, fps * 10);
        const end = record.root.getWorldPosition(new THREE.Vector3());
        const displacement = Math.hypot(end.x - start.x, end.z - start.z);
        const expected = speed * 10;
        measured.push({ mode, fps, speed, displacement });
        const tolerance = speed === 0 ? 2e-4 : Math.max(2e-4, expected * 0.02);
        assert.ok(Math.abs(displacement - expected) <= tolerance,
          `${mode} at ${fps} FPS with ${speed} units/s moved ${displacement}, expected ${expected} ± ${tolerance}`);
        assert.ok(controller.studentMovementDiagnostics.rootToVirtualFeetHorizontalOffset.length() < 1e-9,
          'navigation feet coordinates remain synchronized to the root even when the collider is offset');
        assert.ok(controller.studentMovementDiagnostics.rootToColliderHorizontalOffset.length() > 0.005,
          `the fixture retains a nonzero collider/root offset (${controller.studentMovementDiagnostics.rootToColliderHorizontalOffset.toArray()})`);
        if (mode === 'chase') assert.equal(controller.studentMode, 'CHASE');
        const diagnostic = manager.getDiagnostics().drones[0];
        assert.equal(diagnostic.configuredPatrolSpeed, speed);
        assert.equal(diagnostic.configuredChaseSpeed, speed);
        assert.equal(diagnostic.activeSpeedSource, mode === 'chase' ? 'chase' : 'patrol');
        assert.ok(Number.isFinite(diagnostic.actualMeasuredHorizontalSpeed));
        drone.destroy();
      }
      for (const system of waypointManager.systems) waypointManager.systems.delete(system);
    }
  }

  t.diagnostic(`Measured patrol/chase speed summary (mean across Wander, Waypoint, Chase at 30/60/100 FPS): ${JSON.stringify(
    speeds.map(speed => {
      const values = measured.filter(sample => sample.speed === speed).map(sample => sample.displacement / 10);
      return { configured: speed, measured: values.reduce((sum, value) => sum + value, 0) / values.length,
        min: Math.min(...values), max: Math.max(...values) };
    }),
  )}`);
  t.diagnostic(`Ten-unit/s samples: ${JSON.stringify(measured.filter(sample => sample.speed === 10))}`);

  // Exercise live API setters while a route is already active.
  const runtimeDrone = studentObject(manager.create({ position: [-100, 0, 0], patrolSpeed: 2, range: 1000 }));
  const runtimeRecord = manager.instances.get(runtimeDrone.id);
  const runtimeController = runtimeRecord.controller;
  runtimeController.studentWanderOrigin = runtimeController.virtualFeetWorld.clone();
  runtimeController.studentWanderOriginInitialized = true;
  runtimeController.studentWanderRange = 1000;
  runtimeController.studentWanderActivity = 'MOVE';
  runtimeController.studentWanderRoute = [runtimeController.virtualFeetWorld.clone(), runtimeController.virtualFeetWorld.clone().add(new THREE.Vector3(0, 0, 100))];
  runtimeController.studentWanderRouteIndex = 1;
  tick(1 / 60, 60);
  const firstRuntimeSpeed = runtimeController.studentMovementDiagnostics.actualMeasuredHorizontalSpeed;
  runtimeDrone.patrolSpeed = 0.1;
  tick(1 / 60, 60);
  const secondRuntimeSpeed = runtimeController.studentMovementDiagnostics.actualMeasuredHorizontalSpeed;
  assert.ok(firstRuntimeSpeed > 1.5, `initial runtime speed should be near 2 (got ${firstRuntimeSpeed})`);
  assert.ok(secondRuntimeSpeed < 0.3, `changed runtime speed should be near 0.1 (got ${secondRuntimeSpeed})`);
  assert.equal(runtimeController.studentMovementDiagnostics.configuredPatrolSpeed, 0.1);
  runtimeDrone.destroy();

  const runtimeChaser = studentObject(manager.create({
    position: [-100, 0, 0], chase: true, chaseSpeed: 2,
  }));
  const chaseController = manager.instances.get(runtimeChaser.id).controller;
  chaseController.config.detectionRange = 10000;
  chaseController.detection = {
    detectionState: DRONE_DETECTION_STATES.DETECTED,
    lastKnownPlayerPosition: new THREE.Vector3(-100, 0, 2000),
    update() {}, dispose() {}, checkTargetVisibility: () => true,
  };
  tick(1 / 60, 60);
  const firstChaseSpeed = chaseController.studentMovementDiagnostics.actualMeasuredHorizontalSpeed;
  runtimeChaser.chaseSpeed = 0.1;
  tick(1 / 60, 60);
  const secondChaseSpeed = chaseController.studentMovementDiagnostics.actualMeasuredHorizontalSpeed;
  assert.ok(firstChaseSpeed > 1.5, `initial chase speed should be near 2 (got ${firstChaseSpeed})`);
  assert.ok(secondChaseSpeed < 0.3, `changed chase speed should be near 0.1 (got ${secondChaseSpeed})`);
  assert.equal(chaseController.studentMovementDiagnostics.configuredChaseSpeed, 0.1);
  runtimeChaser.destroy();
  assert.equal(measured.length, modes.length * frameRates.length * speeds.length);
});
