import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PhysicsManager } from './PhysicsManager.js';
import { DroneController, DRONE_VERTICAL_STATES } from './DroneController.js';
import { TornadoPhysicsManager } from './TornadoPhysics.js';

async function makeScenario({ power = 100 } = {}) {
  const physics = new PhysicsManager();
  await physics.init();
  const floor = physics.world.createRigidBody(physics.RAPIER.RigidBodyDesc.fixed());
  physics.world.createCollider(physics.RAPIER.ColliderDesc.cuboid(30, 0.1, 30).setTranslation(0, -0.1, 0), floor);
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  root.position.set(3.5, 1.4, 0);
  const waypoints = new THREE.Group();
  const first = new THREE.Object3D(); first.name = 'PATH_DroneA_001'; first.position.set(3.5, 1.4, 0);
  const second = new THREE.Object3D(); second.name = 'PATH_DroneA_002'; second.position.set(13.5, 1.4, 0);
  waypoints.add(first, second);
  scene.add(waypoints, root);
  const engine = { physics, scene, level: { drones: [] } };
  const controller = new DroneController(root, {
    waypointRoot: waypoints,
    engine,
    physics,
    config: {
      navigationEnabled: false,
      hoveringEnabled: false,
      movementEnabled: false,
      playerDetectionEnabled: false,
      injuredLinearDamping: 0.3,
      injuredAngularDamping: 0.5,
      injuredMinimumDuration: 0.1,
      injuredSettleDuration: 0.1,
      injuredRestoreDelay: 0.05,
      injuredRestoreDuration: 0.2,
    },
  });
  const drone = { root, controller };
  engine.level.drones.push(drone);
  controller.reset();

  const manager = new TornadoPhysicsManager(engine);
  const tornado = new THREE.Group();
  const effect = {
    object3D: tornado,
    playing: true,
    visible: true,
    state: 'SUSTAINED',
    phaseTime: 1,
    config: { gatheringDuration: 1, formingDuration: 1, destabilizingDuration: 1, dissipatingDuration: 1, rotationDirection: 1 },
  };
  scene.add(tornado);
  const visualRecord = { id: 'drone-test-tornado' };
  manager.addField(visualRecord, effect, { power });
  return { physics, scene, engine, drone, controller, manager, visualRecord };
}

function cleanup(scenario) {
  scenario.manager.clear();
  scenario.controller.clear();
  scenario.physics.world.free();
  scenario.physics._eventQueue.free();
}

test('Tornado promotes a controlled Drone once, circulates it dynamically, and ejects with recovery unblocked', async t => {
  const s = await makeScenario();
  t.after(() => cleanup(s));
  const originalBodyCount = s.physics.world.bodies.len();
  let sawInjury = false;
  let sawCirculation = false;
  let sawAngularMotion = false;
  let sawEjection = false;
  let sawDroneDiagnostic = false;
  s.manager.setDiagnosticsEnabled(true);
  const step = 1 / 60;

  for (let frame = 0; frame < 600; frame++) {
    s.manager.update(step);
    s.physics.step(step);
    s.controller.update(step);
    const interaction = s.manager.interactions.get(s.drone);
    sawInjury ||= s.controller.verticalState === DRONE_VERTICAL_STATES.INJURED;
    sawCirculation ||= interaction?.stage === 'circulating';
    const angular = s.controller.collisionInfo.body.angvel();
    sawAngularMotion ||= Math.hypot(angular.x, angular.y, angular.z) > 0.1;
    sawEjection ||= interaction?.stage === 'cooldown';
    if (interaction?.stage === 'cooldown') {
      const droneDiagnostic = s.manager.getDiagnostics().objects.find(item => item.droneId === s.controller.droneId);
      sawDroneDiagnostic ||= Boolean(droneDiagnostic?.ejectionImpulse && droneDiagnostic?.recoveryRestricted === false);
    }
    if (sawEjection && !interaction) break;
  }

  assert.equal(sawInjury, true);
  assert.equal(sawCirculation, true);
  assert.equal(sawAngularMotion, true);
  assert.equal(sawEjection, true);
  assert.equal(sawDroneDiagnostic, true);
  assert.equal(s.physics.world.bodies.len(), originalBodyCount, 'Drone interaction reused its proxy body');
  assert.equal(s.controller.collisionInfo.body.isDynamic(), true);
  assert.equal(s.controller.getTornadoInteractionState().recoveryRestricted, false);
});

test('power 10 disturbs flight without automatically triggering Drone injury', async t => {
  const s = await makeScenario({ power: 10 });
  t.after(() => cleanup(s));
  const step = 1 / 60;
  for (let frame = 0; frame < 180; frame++) {
    s.manager.update(step);
    s.physics.step(step);
    s.controller.update(step);
  }
  assert.equal(s.controller.collisionInfo.body.isDynamic(), false);
  assert.equal(s.controller.verticalState, DRONE_VERTICAL_STATES.GROUNDED);
});

test('Tornado recovery restriction prevents premature restoration and releases into existing recovery', async t => {
  const s = await makeScenario();
  t.after(() => cleanup(s));
  assert.equal(s.controller.beginTornadoPhysicalInteraction(), true);
  s.controller.setTornadoRecoveryBlocked(true);

  for (let frame = 0; frame < 360; frame++) {
    s.physics.step(1 / 60);
    s.controller.update(1 / 60);
  }
  assert.equal(s.controller.verticalState, DRONE_VERTICAL_STATES.INJURED);
  assert.equal(s.controller.getTornadoInteractionState().recoveryRestricted, true);

  s.controller.setTornadoRecoveryBlocked(false);
  for (let frame = 0; frame < 360 && s.controller.collisionInfo.body.isDynamic(); frame++) {
    s.physics.step(1 / 60);
    s.controller.update(1 / 60);
  }
  for (let frame = 0; frame < 120 && s.controller.verticalState !== DRONE_VERTICAL_STATES.GROUNDED; frame++) {
    s.physics.step(1 / 60);
    s.controller.update(1 / 60);
  }
  assert.equal(s.controller.verticalState, DRONE_VERTICAL_STATES.GROUNDED);
  assert.equal(s.controller.collisionInfo.body.isDynamic(), false);
});
