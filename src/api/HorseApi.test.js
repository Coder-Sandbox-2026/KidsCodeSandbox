import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import * as nodeModule from 'node:module';
import { PhysicsManager } from '../engine/PhysicsManager.js';
import { HORSE_MODEL } from '../engine/horseConstants.js';

let hook;
if (nodeModule.registerHooks) {
  hook = nodeModule.registerHooks({ resolve(specifier, context, next) {
    if (specifier.endsWith('?url')) return {
      url: `data:text/javascript,${encodeURIComponent(`export default ${JSON.stringify(new URL(specifier, context.parentURL).href)}`)}`,
      shortCircuit: true,
    };
    return next(specifier, context);
  } });
} else {
  await nodeModule.register(new URL('../engine/viteUrlLoader.js', import.meta.url), import.meta.url);
  hook = { deregister() {} };
}
const { GameAPI } = await import('./GameAPI.js');
const { StudentHorseManager } = await import('../engine/StudentHorseManager.js');
hook.deregister();

test('createHorse is available to student programs and cleanup removes the NPC', async t => {
  const savedDocument = globalThis.document;
  globalThis.document = new EventTarget();
  const physics = new PhysicsManager();
  await physics.init();
  const floor = physics.world.createRigidBody(physics.RAPIER.RigidBodyDesc.fixed());
  physics.world.createCollider(physics.RAPIER.ColliderDesc.cuboid(50, 0.1, 50).setTranslation(0, -0.1, 0), floor);
  physics.step(1 / 60);
  const scene = new THREE.Scene();
  const geometry = new THREE.BoxGeometry(0.35, 1.2, 1.42);
  const material = new THREE.MeshStandardMaterial();
  const engine = {
    scene, sceneManager: { scene }, physics, userMeshes: [], modelFactories: {},
    camera: new THREE.PerspectiveCamera(), player: { position: new THREE.Vector3(0, 1, 0) },
    models: { has: name => name === HORSE_MODEL, clone: () => ({ root: new THREE.Group(), animations: [] }) },
  };
  const manager = new StudentHorseManager(engine);
  engine.studentHorses = manager;
  const api = new GameAPI(engine, { innerHTML: '' }, () => {});
  const run = { active: true, assertActive() {}, bind: fn => fn, callback: fn => fn };
  const calls = [];
  t.after(() => {
    api.reset();
    manager.dispose();
    physics.world.free();
    physics._eventQueue?.free?.();
    geometry.dispose();
    material.dispose();
    if (savedDocument === undefined) delete globalThis.document;
    else globalThis.document = savedDocument;
  });

  const scope = api.buildScope(run, { onCall: name => calls.push(name) });
  const horse = scope.createHorse({ position: [5, 0, 0], name: 'Clover', scale: 25,
    chase: true, patrolSpeed: 2.5, chaseSpeed: 6.5, range: 12 });
  assert.equal(horse.name, 'Clover');
  assert.equal(horse.id, 1);
  assert.ok(Math.abs(horse.position.y) < 0.02);
  assert.equal(horse.position.isVector3, undefined);
  assert.equal(horse.mesh, undefined);
  assert.equal(horse.physics, undefined);
  assert.equal(horse.chase, true);
  assert.equal(horse.patrolSpeed, 2.5);
  assert.equal(horse.chaseSpeed, 6.5);
  assert.equal(horse.range, 12);
  assert.equal(horse.movementMode, 'wander');
  assert.equal(horse.setWanderRange(3), horse);
  assert.equal(horse.range, 3);
  assert.throws(() => { horse.range = -1; }, TypeError);
  assert.throws(() => horse.setWanderMode('false'), TypeError);
  horse.setWanderMode(false);
  assert.equal(horse.movementMode, 'idle');
  assert.equal(horse.wander(), horse);
  assert.equal(horse.movementMode, 'wander');
  horse.range = 8;
  assert.deepEqual(manager.instances.get(horse.id).root.scale.toArray(), [0.5, 0.5, 0.5]);
  assert.ok(manager.instances.get(horse.id).dimensions.halfLength > 1,
    'collider clearance should match the fixed half-size model');
  horse.chase = false;
  assert.equal(horse.chase, false);
  horse.chase = true;
  const controller = manager.instances.get(horse.id).controller;
  engine.player.position.set(8, 0, 0);
  controller.detection = {
    detectionState: 'DETECTED', lastKnownPlayerPosition: new THREE.Vector3(8, 0, 0), lostElapsed: 0,
    checkTargetVisibility() { return false; },
  };
  controller._updatePursuit(1 / 60);
  assert.equal(controller.pursuitMode, 'CHASE');
  assert.ok(controller.destination, 'a detected player should produce a reachable ground destination');
  assert.ok(Math.hypot(controller.destination.x - 8, controller.destination.z) <= 2.2,
    'Horse should approach to its close stopping distance');
  engine.player.position.set(10, 0, 0);
  controller.routeRefreshElapsed = Infinity;
  controller._updatePursuit(0.5);
  assert.equal(controller.pursuitMode, 'CHASE', 'loss of visibility must retain the Drone grace period');
  assert.equal(controller.pursuitTarget.x, 10, 'during grace, update the pursuit target from the live Player position');
  controller.lostVisibilityElapsed = 4.99;
  controller._updatePursuit(0.02);
  assert.equal(controller.pursuitMode, 'SEARCH', 'search starts after the shared five-second Drone grace period');

  let animationSelection = null;
  controller._play = (name, _fade, _repeat, timeScale) => { animationSelection = { name, timeScale }; };
  controller.grounded = true;
  controller.externalForceActive = false;
  controller.landingElapsed = 0;
  controller.state = 'WALKING';
  controller.actualHorizontalSpeed = 12;
  controller.pursuitMode = 'CHASE';
  controller.chaseGait = 'GALLOP';
  controller._selectAnimation(0.1, 'WALKING');
  assert.equal(animationSelection.name, 'Gallop');
  assert.ok(animationSelection.timeScale > 1 && animationSelection.timeScale < 2,
    'Gallop playback should smoothly track actual speed and respect the 2x cap');
  horse.patrolSpeed = 3;
  horse.chaseSpeed = 8;
  assert.equal(horse.patrolSpeed, 3);
  assert.equal(horse.chaseSpeed, 8);
  horse.chase = false;
  assert.ok(calls.includes('createHorse'));
  assert.equal(api._objects.length, 1);
  assert.equal(physics.bodies.size, 1);

  horse.destroy();
  assert.equal(horse.destroyed, true);
  assert.equal(api._objects.length, 0);
  assert.equal(physics.bodies.size, 0);
});
