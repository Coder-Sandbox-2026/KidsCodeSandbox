import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import * as THREE from 'three';
import { PhysicsManager } from './PhysicsManager.js';
import { StudentDroneManager } from './StudentDroneManager.js';
import { HORSE_MODEL } from './horseConstants.js';
import { DRONE_A_MODEL } from './droneConstants.js';
import { FirstPersonMovementController } from './FirstPersonMovementController.js';
import { EnvironmentResources } from './EnvironmentResources.js';
import { ChallengeLevel1 } from './ChallengeLevel1.js';
import { WaypointManager } from '../api/WaypointSystem.js';
import { applyRadialImpact } from './explosionBlast.js';
import { GameObject } from '../api/GameObject.js';
import { studentCreationOptions, studentObject } from '../api/studentTransforms.js';
import { GROUND_NPC_COLLISION_GROUPS, GROUND_NPC_PROXY_COLLISION_GROUPS,
  GROUND_NPC_REPLACED_SURFACE_GROUPS, WORLD_COLLISION_GROUPS } from './CollisionGroups.js';
import { TornadoPhysicsManager } from './TornadoPhysics.js';

// Node does not implement Vite's ?url imports. Resolve the Horse sound asset
// the same way as the other engine tests that load Vite modules directly.
const assetHook = registerHooks({
  resolve(specifier, context, next) {
    if (specifier.endsWith('?url')) {
      const asset = new URL(specifier, context.parentURL).href;
      return { url: `data:text/javascript,${encodeURIComponent(`export default ${JSON.stringify(asset)}`)}`, shortCircuit: true };
    }
    return next(specifier);
  },
});
const { StudentHorseManager } = await import('./StudentHorseManager.js');
assetHook.deregister();

const CLIP_NAMES = [
  'Attack_Headbutt', 'Attack_Kick', 'Death', 'Eating', 'Gallop', 'Gallop_Jump', 'Idle',
  'Idle_2', 'Idle_Headlow', 'Idle_HitReact_Left', 'Idle_HitReact_Right', 'Jump_toIdle', 'Walk',
];

function fakeClips() {
  return CLIP_NAMES.map(name => new THREE.AnimationClip(name, 1,
    name === 'Idle_HitReact_Left'
      ? [new THREE.QuaternionKeyframeTrack('Torso.quaternion', [0, 1],
        [0, 0, 0, 1, 0, 0, Math.sin(0.25), Math.cos(0.25)])]
      : []));
}

async function fixture(t, { limit = 10, navigation = null, playerPosition = [0, 1, 0] } = {}) {
  const physics = new PhysicsManager();
  await physics.init();
  const floor = physics.world.createRigidBody(physics.RAPIER.RigidBodyDesc.fixed());
  physics.world.createCollider(physics.RAPIER.ColliderDesc.cuboid(80, 0.1, 80).setTranslation(0, -0.1, 0), floor);
  physics.step(1 / 60);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(...playerPosition);
  const player = { position: new THREE.Vector3(...playerPosition) };
  const geometry = new THREE.BoxGeometry(0.35, 1.2, 1.42);
  const material = new THREE.MeshStandardMaterial({ color: 0x806040 });
  const droneGeometry = new THREE.BoxGeometry(0.4, 0.4, 0.4);
  const droneMaterial = new THREE.MeshStandardMaterial({ emissive: 0xffffff });
  let cloneCount = 0;
  const engine = {
    scene, sceneManager: { scene }, camera, player, physics, userMeshes: [], modelFactories: {},
    audio: { attachDroneAudio: () => null, detachDroneAudio() {} },
    vfx: { _tornadoPhysics: { releaseDrone() {} } },
    level: { navigation },
    models: {
      has: model => model === HORSE_MODEL || model === DRONE_A_MODEL,
      clone(model) {
        cloneCount++;
        const root = new THREE.Group();
        if (model === DRONE_A_MODEL) {
          root.add(new THREE.Mesh(droneGeometry, droneMaterial));
          return { root };
        }
        assert.equal(model, HORSE_MODEL);
        root.add(new THREE.Mesh(geometry, material));
        const torso = new THREE.Bone();
        torso.name = 'Torso';
        root.add(torso);
        return { root, animations: fakeClips() };
      },
    },
  };
  const manager = new StudentHorseManager(engine, { limit });
  engine.studentHorses = manager;
  t.after(() => {
    manager.dispose();
    physics.world.free();
    physics._eventQueue?.free?.();
    geometry.dispose();
    material.dispose();
    droneGeometry.dispose();
    droneMaterial.dispose();
  });
  return { engine, manager, physics, scene, player, get cloneCount() { return cloneCount; } };
}

async function stageOneHorseFixture(t, { playerPosition = [100, 1, 100] } = {}) {
  const physics = new PhysicsManager();
  await physics.init();
  const scene = new THREE.Scene();
  const level = new ChallengeLevel1(scene, physics, new EnvironmentResources());
  level.build();
  physics.step(1 / 60);
  const camera = new THREE.PerspectiveCamera();
  const player = { position: new THREE.Vector3(...playerPosition) };
  const geometry = new THREE.BoxGeometry(0.35, 1.2, 1.42);
  const material = new THREE.MeshStandardMaterial({ color: 0x806040 });
  const engine = {
    scene, sceneManager: { scene }, camera, player, physics, level, userMeshes: [],
    characterCollisionSystem: physics.characterCollisionSystem,
    models: { has: id => id === HORSE_MODEL, clone: () => {
      const root = new THREE.Group(); root.add(new THREE.Mesh(geometry, material));
      const torso = new THREE.Bone(); torso.name = 'Torso'; root.add(torso);
      return { root, animations: fakeClips() };
    } },
  };
  const manager = new StudentHorseManager(engine);
  const waypointManager = new WaypointManager({ sceneManager: { scene }, physics, level, player });
  engine.waypointManager = waypointManager;
  t.after(() => {
    waypointManager.dispose(); manager.dispose(); level.clear();
    physics.world?.free(); physics._eventQueue?.free?.(); geometry.dispose(); material.dispose();
  });
  return { engine, manager, physics, level, waypointManager };
}

function tick(manager, physics, dt, count) {
  for (let frame = 0; frame < count; frame++) {
    manager.updateBeforePhysics(dt);
    physics.step(dt);
    manager.update(dt);
  }
}

function useMockTerrain(physics, { sideSlope = 0, forwardSlope = 0, missing = [] } = {}) {
  let sampleIndex = 0;
  physics.world.castRayAndGetNormal = (ray) => {
    const index = sampleIndex++ % 4;
    if (missing.includes(index)) return null;
    const x = ray.origin.x, z = ray.origin.z;
    const y = sideSlope * (x - 5) + forwardSlope * (z - 5);
    const normal = new THREE.Vector3(-sideSlope, 1, -forwardSlope).normalize();
    return { timeOfImpact: ray.origin.y - y, normal, collider: null };
  };
}

test('Horses spawn on ground, register independent dynamic bodies, and return a safe handle', async t => {
  const f = await fixture(t, { limit: 2 });
  const a = f.manager.create({ position: [5, 0, 0], name: 'Clover' });
  const b = f.manager.create({ position: [9, 0, 0] });
  const entryA = f.manager.instances.get(a.id);
  const entryB = f.manager.instances.get(b.id);
  assert.equal(a.name, 'Clover');
  assert.ok(Math.abs(a.position.y) < 0.02, `spawn hoof height ${a.position.y}`);
  assert.equal(entryA.controller.grounded, true);
  assert.equal(f.physics.bodies.size, 2);
  assert.equal(entryA.controller.body.isDynamic(), true);
  assert.equal(entryA.controller.body.isCcdEnabled(), true);
  assert.ok(entryA.controller.body.mass() >= 65);
  entryA.controller.body.applyTorqueImpulse({ x: 20, y: 0, z: 20 }, true);
  f.physics.step(1 / 60);
  assert.ok(Math.abs(entryA.controller.body.angvel().x) < 0.01);
  assert.ok(Math.abs(entryA.controller.body.angvel().z) < 0.01);
  assert.notEqual(entryA.controller.mixer, entryB.controller.mixer);
  assert.notEqual(entryA.root, entryB.root);
  assert.equal(entryA.gameObject._tornadoEligible, true);
  assert.equal(entryA.gameObject.collisionEnabled, true);
  assert.equal(a.mesh, undefined, 'student handle does not expose Three.js mesh');
  assert.equal(a.physics, undefined, 'student handle does not expose Rapier physics');
  assert.equal(f.engine.userMeshes.length, 2);
  assert.ok(f.physics.characterCollisionSystem.characters.has(entryA.controller.characterRegistration.id),
    'ground NPCs participate in the shared character registry');
  assert.equal(f.cloneCount, 2);
  assert.throws(() => f.manager.create(), /up to 2 Horses/);
  for (let attempt = 0; attempt < 1000; attempt++) assert.throws(() => f.manager.create(), /up to 2 Horses/);
  assert.equal(f.cloneCount, 2, 'capacity is rejected before additional model cloning');
  assert.equal(f.engine.studentNPCRegistry.pending.size, 0, 'rejections do not leak reservations');
});

test('shared local avoidance recognizes Horse and Drone in both movement directions', async t => {
  const f = await fixture(t);
  const drones = new StudentDroneManager(f.engine);
  f.engine.studentDrones = drones;
  t.after(() => drones.dispose());

  const horse = f.manager.create({ position: [5, 0, 5] });
  const drone = drones.create({ position: [6.3, 0, 5] });
  const secondHorse = f.manager.create({ position: [20, 0, 5] });
  const thirdHorse = f.manager.create({ position: [21.3, 0, 5] });
  const secondDrone = drones.create({ position: [30, 0, 5] });
  const thirdDrone = drones.create({ position: [31.3, 0, 5] });
  const horseController = f.manager.instances.get(horse.id).controller;
  const droneController = drones.instances.get(drone.id).controller;
  const secondHorseController = f.manager.instances.get(secondHorse.id).controller;
  const secondDroneController = drones.instances.get(secondDrone.id).controller;
  const system = f.physics.characterCollisionSystem;
  assert.ok(horseController.characterRegistration, 'Horse controller is registered');
  assert.ok(droneController.characterRegistration, 'Drone controller is registered');
  assert.equal(system.characters.size, 6);
  secondHorseController.body.setTranslation({ x: 20, y: secondHorseController.body.translation().y, z: 5 }, true);
  f.manager.instances.get(thirdHorse.id).controller.body.setTranslation(
    { x: 21.3, y: f.manager.instances.get(thirdHorse.id).controller.body.translation().y, z: 5 }, true);
  secondDroneController.collisionInfo.body.setTranslation(
    { x: 30, y: secondDroneController.collisionInfo.body.translation().y, z: 5 }, true);
  drones.instances.get(thirdDrone.id).controller.collisionInfo.body.setTranslation(
    { x: 31.3, y: drones.instances.get(thirdDrone.id).controller.collisionInfo.body.translation().y, z: 5 }, true);
  f.physics.step(1 / 60);

  system.beginFrame();
  const horseTowardDrone = system.adjustMovementIntent(horseController.characterRegistration,
    { x: 0.04, y: 0, z: 0 }, { dt: 1 / 60, avoidance: true });
  assert.equal(horseTowardDrone.avoidance, true, 'Horse steers around a nearby Drone');
  assert.ok(horseTowardDrone.candidateCount > 0);

  system.beginFrame();
  const droneTowardHorse = droneController._computeDroneMovement(
    new THREE.Vector3(-0.04, 0, 0), 1 / 60, true,
  );
  assert.equal(droneTowardHorse.avoidance, true, 'Drone steers around a nearby Horse');
  assert.ok(droneTowardHorse.candidateCount > 0);

  system.beginFrame();
  const horseTowardHorse = system.adjustMovementIntent(secondHorseController.characterRegistration,
    { x: 0.04, y: 0, z: 0 }, { dt: 1 / 60, avoidance: true });
  assert.equal(horseTowardHorse.avoidance, true, 'Horse steers around another Horse');

  system.beginFrame();
  const droneTowardDrone = secondDroneController._computeDroneMovement(
    new THREE.Vector3(0.04, 0, 0), 1 / 60, true,
  );
  assert.equal(droneTowardDrone.avoidance, true, 'Drone steers around another Drone');
});

test('strong Tornado force lifts and circulates a waypoint Horse, then preserves its route for recovery', async t => {
  const originalRandom = Math.random;
  let randomState = 0x51a7e;
  Math.random = () => {
    randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
    return randomState / 0x100000000;
  };
  t.after(() => { Math.random = originalRandom; });
  const f = await fixture(t);
  const tornado = new TornadoPhysicsManager(f.engine);
  f.engine.vfx = { _tornadoPhysics: tornado };
  const horse = f.manager.create({ position: [0.1, 0, 0] });
  const gameObject = f.manager.instances.get(horse.id).gameObject;
  const controller = f.manager.instances.get(horse.id).controller;
  const playAnimation = controller._play.bind(controller);
  let jumpAnimationStarts = 0;
  controller._play = (name, ...args) => {
    if (name === 'Gallop_Jump' && controller.currentAnimation !== name) jumpAnimationStarts++;
    return playAnimation(name, ...args);
  };
  const waypointSystem = { destroyed: false, revision: 1, count: 2, loop: true, points: [
    { id: 'north', valid: true, resolvedPosition: new THREE.Vector3(8, 0, 0) },
    { id: 'east', valid: true, resolvedPosition: new THREE.Vector3(8, 0, 4) },
  ] };
  controller.followWaypoint(waypointSystem, 0);
  const effectRoot = new THREE.Group();
  f.scene.add(effectRoot);
  const effect = { object3D: effectRoot, playing: true, visible: true, state: 'SUSTAINED', phaseTime: 1,
    config: { gatheringDuration: 1, formingDuration: 1, destabilizingDuration: 1, dissipatingDuration: 1,
      rotationDirection: 1 } };
  tornado.addField({ id: 'ground-npc-baseline' }, effect, { power: 1000 });
  t.after(() => { tornado.clear(); effectRoot.removeFromParent(); });

  let maxHorizontalSpeed = 0;
  let maxHeight = horse.position.y;
  let sawSustainedForce = false;
  let maxForceAcceleration = 0;
  let sawCaptured = false;
  let sawCirculating = false;
  let sawReleased = false;
  let sawRouteResume = false;
  let sawAirborneRestPose = false;
  let previousGrounded = controller.grounded;
  let airborneEpisodes = 0;
  for (let frame = 0; frame < 600; frame++) {
    const dt = 1 / 60;
    f.manager.updateBeforePhysics(dt);
    tornado.update(dt);
    f.physics.step(dt);
    f.manager.update(dt);
    const velocity = f.manager.instances.get(horse.id).controller.body.linvel();
    maxHorizontalSpeed = Math.max(maxHorizontalSpeed, Math.hypot(velocity.x, velocity.z));
    maxHeight = Math.max(maxHeight, horse.position.y);
    maxForceAcceleration = Math.max(maxForceAcceleration, tornado.getGroundNPCForceAcceleration(gameObject));
    sawSustainedForce ||= controller.externalForceActive;
    sawCaptured ||= horse.position.y > 0.72;
    sawCirculating ||= tornado.interactions.get(gameObject)?.stage === 'circulating';
    if (!sawReleased && tornado.interactions.get(gameObject)?.stage === 'cooldown') {
      sawReleased = true;
      effect.playing = false;
      effect.state = 'FINISHED';
    }
    sawAirborneRestPose ||= !controller.grounded && controller.currentAnimation === 'Idle';
    if (!controller.grounded && previousGrounded) airborneEpisodes++;
    previousGrounded = controller.grounded;
    sawRouteResume ||= !controller.externalForceActive && controller.grounded
      && controller.desiredMovementSpeed > 0.1 && controller.route?.length > 0;
  }
  assert.equal(gameObject._tornadoEligible, true);
  assert.equal(sawSustainedForce, true);
  assert.ok(maxForceAcceleration > 1.1, `applied Horse acceleration ${maxForceAcceleration}`);
  assert.ok(maxHorizontalSpeed > 1, `Horse should be physically displaced, speed ${maxHorizontalSpeed}`);
  assert.ok(maxHeight > 0.72, `Horse should be lifted above the capture threshold, height ${maxHeight}`);
  assert.equal(sawCaptured, true);
  assert.equal(sawCirculating, true);
  assert.equal(sawReleased, true);
  assert.ok(controller.grounded, 'Horse should land naturally after the Tornado ends');
  assert.equal(controller.externalForceActive, false, 'ground NPC force recovery should complete');
  assert.equal(sawAirborneRestPose, true, 'the one-shot jump transition should give way to a sustained airborne pose');
  assert.ok(jumpAnimationStarts >= 1 && jumpAnimationStarts <= airborneEpisodes,
    'the one-shot jump transition should never restart within an airborne episode');
  assert.equal(controller.studentWaypointSystem, waypointSystem, 'waypoint assignment remains intact');
  assert.equal(controller.studentWaypointIndex, 0, 'force interaction must not advance the waypoint');
  assert.ok(controller.destination, 'the original waypoint target remains assigned');
  assert.equal(sawRouteResume, true, 'waypoint movement resumes after grounded recovery');
});

test('power-100 Tornado lifts and circulates a ground NPC around the vortex before ejection', async t => {
  const f = await fixture(t);
  const tornado = new TornadoPhysicsManager(f.engine);
  f.engine.vfx = { _tornadoPhysics: tornado };
  const horse = f.manager.create({ position: [-2, 0, 0] });
  const horseRecord = f.manager.instances.get(horse.id);
  const horseStartY = horse.position.y;

  const primitiveMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
  primitiveMesh.position.set(22, 0.5, 0);
  f.scene.add(primitiveMesh);
  const primitiveInfo = f.physics.addDynamic(primitiveMesh,
    f.physics.RAPIER.ColliderDesc.cuboid(0.5, 0.5, 0.5),
    { mass: 1, linearDamping: 0.05, angularDamping: 0.05 });
  const primitive = new GameObject(primitiveMesh, f.engine, primitiveInfo,
    { collision: true, tornadoEligible: true });
  const primitiveStartY = primitiveMesh.position.y;
  const effectRoot = new THREE.Group();
  const primitiveEffectRoot = new THREE.Group();
  primitiveEffectRoot.position.set(20, 0, 0);
  f.scene.add(effectRoot);
  f.scene.add(primitiveEffectRoot);
  const effectConfig = {
    object3D: effectRoot, playing: true, visible: true, state: 'SUSTAINED', phaseTime: 1,
    config: { gatheringDuration: 1, formingDuration: 1, destabilizingDuration: 1,
      dissipatingDuration: 1, rotationDirection: 1 },
  };
  tornado.addField({ id: 'horse-power-100' }, effectConfig, { power: 100, radius: 1 });
  tornado.addField({ id: 'primitive-power-100' }, {
    ...effectConfig, object3D: primitiveEffectRoot,
  }, { power: 100, radius: 1 });
  t.after(() => { primitive.destroy(); tornado.clear(); effectRoot.removeFromParent(); primitiveEffectRoot.removeFromParent(); });

  const response = { horse: { rise: 0, inward: 0, tangent: 0, circulating: false },
    primitive: { rise: 0, inward: 0, tangent: 0, circulating: false } };
  let horseTargetOrbitAngle = 0;
  let horseAccumulatedOrbitAngle = 0;
  let horseEjected = false;
  let maxHorseYawSpeed = 0;
  let horseReleaseDebug = null;
  for (let frame = 0; frame < 600; frame++) {
    const dt = 1 / 60;
    f.manager.updateBeforePhysics(dt);
    tornado.update(dt);
    f.physics.step(dt);
    f.manager.update(dt);
    for (const [name, body, mesh, startY, object, centerX] of [
      ['horse', horseRecord.controller.body, horseRecord.root, horseStartY, horseRecord.gameObject, 0],
      ['primitive', primitiveInfo.body, primitiveMesh, primitiveStartY, primitive, 20],
    ]) {
      const p = body.translation();
      const v = body.linvel();
      if (name === 'horse') maxHorseYawSpeed = Math.max(maxHorseYawSpeed, Math.abs(body.angvel().y));
      const distance = Math.hypot(p.x - centerX, p.z);
      const radialX = (p.x - centerX) / Math.max(distance, 1e-4);
      const radialZ = p.z / Math.max(distance, 1e-4);
      response[name].rise = Math.max(response[name].rise, mesh.position.y - startY);
      response[name].inward = Math.max(response[name].inward, -(v.x * radialX + v.z * radialZ));
      response[name].tangent = Math.max(response[name].tangent, Math.abs(-v.x * radialZ + v.z * radialX));
      const interaction = tornado.interactions.get(object);
      response[name].circulating ||= interaction?.stage === 'circulating';
      if (name === 'horse' && interaction) {
        horseTargetOrbitAngle = interaction.targetOrbitAngle ?? horseTargetOrbitAngle;
        horseAccumulatedOrbitAngle = Math.max(horseAccumulatedOrbitAngle, interaction.accumulatedOrbitAngle ?? 0);
        horseEjected ||= interaction.stage === 'cooldown' && interaction.ejectedAt !== undefined;
        if (interaction.stage === 'cooldown' && interaction.ejectedAt !== undefined) {
          horseReleaseDebug = { reason: interaction.lastReleaseReason, elapsed: interaction.circulationElapsed,
            position: { ...body.translation() }, obstructed: interaction.obstructed };
        }
      }
    }
  }
  for (const key of ['rise', 'inward', 'tangent']) {
    assert.ok(response.horse[key] > 0.25, `Horse ${key} response ${response.horse[key]}`);
    assert.ok(response.horse[key] >= response.primitive[key] * 0.5,
      `Horse ${key} should be comparable to primitive: ${response.horse[key]} vs ${response.primitive[key]}`);
  }
  assert.equal(response.horse.circulating, true);
  assert.equal(response.primitive.circulating, true);
  assert.ok(horseTargetOrbitAngle >= 2 * Math.PI && horseTargetOrbitAngle <= 4 * Math.PI,
    `ground NPC target is 1-2 revolutions (${horseTargetOrbitAngle})`);
  assert.ok(horseAccumulatedOrbitAngle >= horseTargetOrbitAngle,
    `Horse accumulated ${horseAccumulatedOrbitAngle} radians before release, target ${horseTargetOrbitAngle}: ${JSON.stringify(horseReleaseDebug)}`);
  assert.equal(horseEjected, true, 'Horse should eject after completing its orbit');
  assert.ok(maxHorseYawSpeed > 0.1, `Horse should spin around its own vertical axis (${maxHorseYawSpeed})`);
  assert.ok(response.horse.rise > 1, `Horse should climb while circulating (${response.horse.rise}m)`);
});

test('power-100 Tornado draws a Horse inward from the outer influence boundary', async t => {
  const f = await fixture(t);
  const tornado = new TornadoPhysicsManager(f.engine);
  f.engine.vfx = { _tornadoPhysics: tornado };
  f.manager.create({ position: [5.4, 0, 0] });
  const controller = [...f.manager.instances.values()][0].controller;
  const body = controller.body;
  const initial = body.translation();
  body.setTranslation({ x: 5.4, y: initial.y, z: 0 }, true);
  const effectRoot = new THREE.Group();
  f.scene.add(effectRoot);
  tornado.addField({ id: 'ground-npc-outer-suction' }, {
    object3D: effectRoot, playing: true, visible: true, state: 'SUSTAINED', phaseTime: 1,
    config: { gatheringDuration: 1, formingDuration: 1, destabilizingDuration: 1,
      dissipatingDuration: 1, rotationDirection: 1 },
  }, { power: 100, radius: 1 });
  t.after(() => { tornado.clear(); effectRoot.removeFromParent(); });

  let closestDistance = 5.4;
  for (let frame = 0; frame < 36; frame++) {
    const dt = 1 / 60;
    f.manager.updateBeforePhysics(dt);
    tornado.update(dt);
    f.physics.step(dt);
    f.manager.update(dt);
    const position = body.translation();
    closestDistance = Math.min(closestDistance, Math.hypot(position.x, position.z));
  }
  assert.ok(closestDistance < 4.5, `Horse should move inward from 5.4 m, closest distance ${closestDistance}`);
});

test('weak Tornado influence leaves a grounded Horse in normal control', async t => {
  const f = await fixture(t);
  const tornado = new TornadoPhysicsManager(f.engine);
  f.engine.vfx = { _tornadoPhysics: tornado };
  const drones = new StudentDroneManager(f.engine);
  f.engine.studentDrones = drones;
  const horse = f.manager.create({ position: [1, 0, 0] });
  const secondHorse = f.manager.create({ position: [3, 0, 0] });
  const drone = drones.create({ position: [1, 0, 3] });
  const gameObject = f.manager.instances.get(horse.id).gameObject;
  const secondHorseObject = f.manager.instances.get(secondHorse.id).gameObject;
  const controller = f.manager.instances.get(horse.id).controller;
  controller.followWaypoint({ destroyed: false, revision: 1, count: 2, loop: true, points: [
    { id: 'weak-east', valid: true, resolvedPosition: new THREE.Vector3(10, 0, 0) },
    { id: 'weak-north', valid: true, resolvedPosition: new THREE.Vector3(10, 0, 5) },
  ] }, 0);
  const effectRoot = new THREE.Group();
  f.scene.add(effectRoot);
  tornado.addField({ id: 'weak-ground-npc-test' }, {
    object3D: effectRoot, playing: true, visible: true, state: 'SUSTAINED', phaseTime: 1,
    config: { gatheringDuration: 1, formingDuration: 1, destabilizingDuration: 1, dissipatingDuration: 1,
      rotationDirection: 1 },
  }, { power: 10 });
  t.after(() => { tornado.clear(); drones.dispose(); effectRoot.removeFromParent(); });

  for (let frame = 0; frame < 180; frame++) {
    const dt = 1 / 60;
    f.manager.updateBeforePhysics(dt);
    tornado.update(dt);
    f.physics.step(dt);
    drones.update(dt);
    f.manager.update(dt);
  }
  assert.ok(tornado.interactions.has(gameObject), 'weak physical influence is still applied');
  assert.ok(tornado.interactions.has(secondHorseObject), 'one Tornado query can include multiple ground NPCs');
  assert.ok(tornado.interactions.has(drones.instances.get(drone.id)), 'mixed Drone interaction uses its existing path');
  assert.equal(drones.instances.get(drone.id).controller.collisionInfo.body.isDynamic(), false,
    'weak force leaves existing Drone flight control intact');
  assert.equal(controller.sustainedExternalForce, false);
  assert.equal(controller.externalForceActive, false, 'weak force must not suspend normal control');
  assert.ok(controller.desiredMovementSpeed > 0.1, 'waypoint movement remains commanded under weak influence');
  assert.ok(horse.position.x > 1.1, `Horse should continue along its waypoint (x=${horse.position.x})`);
  assert.ok(controller.grounded);
});

test('default camera-forward spawn is grounded and blocked spawns move to a safe nearby location', async t => {
  const f = await fixture(t);
  const implicit = f.manager.create();
  assert.ok(Math.abs(implicit.position.y) < 0.02);
  assert.ok(Math.abs(implicit.position.z + 5) < 0.1, `default spawn z=${implicit.position.z}`);

  const wall = f.physics.world.createRigidBody(f.physics.RAPIER.RigidBodyDesc.fixed().setTranslation(10, 0.6, 0));
  f.physics.world.createCollider(f.physics.RAPIER.ColliderDesc.cuboid(1, 0.6, 1), wall);
  f.physics.step(1 / 60);
  const blocked = f.manager.create({ position: [10, 0, 0] });
  assert.ok(Math.hypot(blocked.position.x - 10, blocked.position.z) > 1,
    `overlapping request should shift to a free position: ${blocked.position.x},${blocked.position.y},${blocked.position.z}`);
});

test('Horses created in one script frame receive non-overlapping spawn positions', async t => {
  const f = await fixture(t);
  const first = f.manager.create({ position: [5, 0, 5] });
  const second = f.manager.create({ position: [5, 0, 5] });
  const distance = Math.hypot(first.position.x - second.position.x, first.position.z - second.position.z);
  assert.ok(distance > 1.7, `same-frame Horses should be separated, got ${distance}`);
});

test('repeated scale-50 Horses find supported, non-overlapping positions within the expanded spawn search', async t => {
  for (const count of [5, 10, 20]) {
    const f = await fixture(t, { limit: 30 });
    const horses = [];
    for (let index = 0; index < count; index++) {
      horses.push(f.manager.create({ position: [15, 0, 15], scale: 0.5 }));
    }
    assert.equal(horses.length, count);
    assert.equal(f.manager.instances.size, count);
    for (let a = 0; a < horses.length; a++) {
      const first = f.manager.instances.get(horses[a].id);
      assert.ok(Math.abs(first.spawn.y) < 0.02, `Horse ${a} should be grounded`);
      for (let b = a + 1; b < horses.length; b++) {
        const second = f.manager.instances.get(horses[b].id);
        const separation = Math.hypot(first.spawn.x - second.spawn.x, first.spawn.z - second.spawn.z);
        assert.ok(separation > 2.4, `scale-50 Horse spawn overlap: ${separation}`);
      }
    }
  }
});

test('Horse and Drone managers coexist in either creation order and when alternating', async t => {
  const f = await fixture(t, { limit: 30 });
  const drones = new StudentDroneManager(f.engine, { limit: 30 });
  f.engine.studentDrones = drones;
  t.after(() => drones.dispose());

  for (let index = 0; index < 10; index++) f.manager.create({ position: [12, 0, 12] });
  for (let index = 0; index < 5; index++) drones.create({ position: [12, 1.3, 12] });
  assert.equal(f.manager.instances.size, 10);
  assert.equal(drones.instances.size, 5);

  drones.clear();
  f.manager.clear();
  for (let index = 0; index < 5; index++) drones.create({ position: [-12, 1.3, -12] });
  for (let index = 0; index < 10; index++) f.manager.create({ position: [-12, 0, -12] });
  assert.equal(f.manager.instances.size, 10);
  assert.equal(drones.instances.size, 5);

  drones.clear();
  f.manager.clear();
  for (let index = 0; index < 4; index++) {
    f.manager.create({ position: [0, 0, 18] });
    drones.create({ position: [0, 1.3, 18] });
  }
  assert.equal(f.manager.instances.size, 4);
  assert.equal(drones.instances.size, 4);
  assert.equal(f.engine.studentNPCRegistry.instances.size, 8);

  drones.clear();
  f.manager.clear();
  f.engine.studentNPCRegistry.limits.total = 3;
  f.manager.create({ position: [20, 0, 20] });
  f.manager.create({ position: [20, 0, 20] });
  drones.create({ position: [20, 1.3, 20] });
  const cloneCountAtLimit = f.cloneCount;
  assert.throws(() => drones.create({ position: [20, 1.3, 20] }), /up to 3 NPCs/);
  assert.equal(f.cloneCount, cloneCountAtLimit, 'global capacity rejects before model cloning');
  assert.equal(f.manager.instances.size, 2);
  assert.equal(drones.instances.size, 1, 'capacity rejection preserves the existing mixed population');
  drones.clear();
  f.manager.clear();
  assert.equal(f.engine.studentNPCRegistry.instances.size, 0, 'level cleanup unregisters both NPC types');
});

test('a nearby unreachable-free destination moves forward without strafing', async t => {
  const f = await fixture(t);
  const horse = f.manager.create({ position: [5, 0, 5] });
  const start = [horse.position.x, horse.position.y, horse.position.z];
  f.manager.setDestination(horse.id, [5, 0, 12]);
  tick(f.manager, f.physics, 1 / 60, 60);
  assert.ok(horse.position.z > start[2] + 0.7, `forward displacement=${horse.position.z - start[2]}`);
  assert.ok(Math.abs(horse.position.x - start[0]) < 0.06, `side drift=${horse.position.x - start[0]}`);
  assert.equal(f.manager.instances.get(horse.id).controller.currentAnimation, 'Walk',
    JSON.stringify(f.manager.instances.get(horse.id).controller.getDiagnostics()));
});

test('Horse follows assigned waypoint routes and records the requested idle frequency', async t => {
  const navigation = {
    findPath: (from, to) => [from.clone(), to.clone()],
  };
  const f = await fixture(t, { navigation });
  const waypointManager = { systems: new Set() };
  f.engine.waypointManager = waypointManager;
  const patrol = { manager: waypointManager, id: 1, destroyed: false, revision: 1, count: 1, loop: true,
    points: [{ id: 'point-1', valid: true, resolvedPosition: new THREE.Vector3(5, 0, 10) }] };
  waypointManager.systems.add(patrol);
  const horse = f.manager.create({ position: [5, 0, 5] });
  assert.equal(horse.followWaypoint(patrol, 0), horse);
  const controller = f.manager.instances.get(horse.id).controller;
  assert.equal(controller.patrolIdleScheduler.frequency, 0);
  tick(f.manager, f.physics, 1 / 60, 60);
  assert.ok(horse.position.z > 5.8, `Horse should make patrol progress, z=${horse.position.z}`);
  horse.followWaypoint(patrol, 50);
  assert.equal(controller.patrolIdleScheduler.frequency, 50);
  assert.throws(() => horse.followWaypoint(patrol, 'often'), /idleFrequency/);
});

test('an active waypoint assignment owns locomotion and suppresses autonomous grazing during route retries', async t => {
  const navigation = { findPath: () => null };
  const f = await fixture(t, { navigation });
  const waypointManager = { systems: new Set() };
  f.engine.waypointManager = waypointManager;
  const patrol = { manager: waypointManager, id: 51, destroyed: false, revision: 1, count: 1, loop: true,
    points: [{ id: 'retry-target', valid: true, resolvedPosition: new THREE.Vector3(5, 0, 20) }] };
  waypointManager.systems.add(patrol);
  const horse = f.manager.create({ position: [5, 0, 5] });
  const controller = f.manager.instances.get(horse.id).controller;
  horse.followWaypoint(patrol, 0);
  let autonomousCalls = 0;
  controller._chooseWanderDestination = () => { autonomousCalls++; return false; };
  controller.idleRemaining = 0;
  controller.idleAnimationRemaining = 0;
  for (let i = 0; i < 180; i++) {
    controller.updateBeforePhysics(1 / 60);
    f.physics.step(1 / 60);
    controller.update(1 / 60);
  }
  assert.equal(controller.studentWaypointSystem, patrol, 'failed route acquisition retains waypoint ownership');
  assert.equal(controller.studentWaypointTargetId, null, 'failed route is retried without claiming an active path');
  assert.equal(controller.patrolIdleScheduler.frequency, 0);
  assert.equal(autonomousCalls, 0, 'autonomous wandering never takes ownership during retries');
  assert.equal(controller.currentAnimation, 'Idle', 'route retry does not select a grazing animation');
});

test('fixed half-size Horse physical controller climbs and descends the Stage 1 staircase', async t => {
  const f = await stageOneHorseFixture(t);
  const lower = new THREE.Vector3(24.05, 0, 11.44);
  const upper = new THREE.Vector3(24.05, 4, -20.45);
  for (const scale of [0.25, 0.5]) {
    const horse = f.manager.create({ position: lower, scale });
    const controller = f.manager.instances.get(horse.id).controller;
    tick(f.manager, f.physics, 1 / 60, 10);
    controller.setDestination(upper, [controller.position.clone(), upper.clone()]);
    let reachedUpper = false;
    let maxVisualOffset = 0;
    for (let frame = 0; frame < 1800; frame++) {
      tick(f.manager, f.physics, 1 / 60, 1);
      maxVisualOffset = Math.max(maxVisualOffset,
        Math.abs(controller.visualLayer.position.y * controller.root.scale.y));
      if (controller.position.distanceTo(upper) < 0.48) { reachedUpper = true; break; }
    }
    assert.equal(reachedUpper, true, `scale ${scale}: direct ascent did not reach the platform`);
    assert.ok(maxVisualOffset > 0.001, 'stair corrections should be softened on the visual model');
    assert.ok(maxVisualOffset <= controller.config.maxVisualElevationOffset
      * controller.root.scale.y / controller.config.modelScale + 1e-4,
      'visual elevation smoothing should stay within its scale-adjusted limit');
    assert.ok(horse.position.z < -19.5 && horse.position.y > 3.75 && Math.abs(horse.position.x - 24.05) < 0.6,
      `scale ${scale}: direct ascent stalled at ${horse.position.x},${horse.position.y},${horse.position.z}, ${JSON.stringify(controller.getDiagnostics())}`);
    controller.setDestination(lower, [controller.position.clone(), lower.clone()]);
    let reachedLower = false;
    for (let frame = 0; frame < 1800; frame++) {
      tick(f.manager, f.physics, 1 / 60, 1);
      if (controller.position.distanceTo(lower) < 0.48) { reachedLower = true; break; }
    }
    assert.equal(reachedLower, true, `scale ${scale}: direct descent did not reach the lower ground`);
    assert.ok(horse.position.z > 10.8 && Math.abs(horse.position.y) < 0.15,
      `scale ${scale}: direct descent stalled at ${horse.position.x},${horse.position.y},${horse.position.z}, ${JSON.stringify(controller.getDiagnostics())}`);
    horse.destroy();
  }
});

test('Horse starting beside the Stage 1 cliff follows the efficient route into the staircase', async t => {
  const f = await stageOneHorseFixture(t);
  const horse = f.manager.create({ position: [14, 0, -20] });
  const controller = f.manager.instances.get(horse.id).controller;
  const destination = new THREE.Vector3(24, 4, -20);
  f.manager.setDestination(horse.id, destination.toArray());
  assert.ok(controller.route?.length > 2, 'the route should include the supported approach and staircase');
  assert.ok(controller.route.at(1).distanceTo(new THREE.Vector3(15, 0, -16)) < 0.2,
    `first movement target should go around the nearby cliff corner, route=${JSON.stringify(controller.route.map(p => p.toArray()))}`);
  let movedTowardStair = false;
  let reachedPlatform = false;
  for (let frame = 0; frame < 9000; frame++) {
    tick(f.manager, f.physics, 1 / 60, 1);
    if (horse.position.x > 14.5 && horse.position.z > -17) movedTowardStair = true;
    if (controller.position.distanceTo(destination) < 0.55) { reachedPlatform = true; break; }
  }
  assert.equal(movedTowardStair, true);
  assert.equal(reachedPlatform, true,
    `Horse should traverse route instead of circling; pos=${controller.position.toArray()}, ${JSON.stringify(controller.getDiagnostics())}`);
});

test('Stage 1 Horse support queries use the isolated smooth stair proxy', async t => {
  const f = await stageOneHorseFixture(t);
  const horse = f.manager.create({ position: [24, 1.9, -5.5] });
  const controller = f.manager.instances.get(horse.id).controller;
  const support = controller.sampleGround(new THREE.Vector3(24, 1.9, -5.5));
  assert.ok(support && support.supportCount >= 2);
  assert.ok(Math.abs(support.y - 1.9) < 0.05, `proxy height should be 1.9m, got ${support.y}`);
  assert.ok(support.normal.y < 0.995, `support should be the sloped proxy, normal=${support.normal.y}`);
  assert.equal(f.level.stairStepBodies.length, 16);
  const npcBit = 1 << 14;
  const horseGroups = controller.body.collider(0).collisionGroups();
  const replacedFilter = f.level.stairStepBodies[0].collider(0).collisionGroups() & 0xffff;
  const proxyGroups = f.level.stairProxyBody.collider(0).collisionGroups();
  assert.equal(replacedFilter & npcBit, 0, 'original stair treads filter out ground NPCs');
  assert.notEqual((proxyGroups >>> 16) & npcBit, 0, 'proxy belongs to the ground NPC collision group');
  assert.notEqual((proxyGroups & 0xffff) & npcBit, 0, 'proxy accepts ground NPC collisions');
  assert.notEqual((horseGroups >>> 16) & npcBit, 0, 'Horse collider belongs to the ground NPC group');
  const collides = (a, b) => Boolean(((a >>> 16) & (b & 0xffff)) && ((b >>> 16) & (a & 0xffff)));
  assert.equal(collides(GROUND_NPC_COLLISION_GROUPS, GROUND_NPC_PROXY_COLLISION_GROUPS), true);
  assert.equal(collides(GROUND_NPC_COLLISION_GROUPS, GROUND_NPC_REPLACED_SURFACE_GROUPS), false);
  assert.equal(collides(WORLD_COLLISION_GROUPS, GROUND_NPC_REPLACED_SURFACE_GROUPS), true,
    'players and ordinary physics objects retain stair contacts');
  assert.equal(collides(WORLD_COLLISION_GROUPS, GROUND_NPC_PROXY_COLLISION_GROUPS), false,
    'players and ordinary physics objects do not contact the NPC proxy');
  assert.equal(f.level.stairProxyDimensions.width, 4);
  assert.equal(f.level.stairProxyDimensions.length, 20);
  assert.ok(Math.abs(f.level.stairProxyDimensions.slopeAngle - Math.atan(0.2)) < 1e-8);
  assert.equal(f.level.setStairProxyVisualization(true), true);
  assert.equal(f.level.setStairProxyVisualization(false), false);
});

test('Stage 1 Horse cannot snap upward onto the staircase from its side', async t => {
  const f = await stageOneHorseFixture(t);
  const horse = f.manager.create({ position: [20, 0, -6], scale: 0.5 });
  const controller = f.manager.instances.get(horse.id).controller;
  const startY = controller.position.y;
  assert.ok(startY < 0.4, `side spawn should remain at ground level: y=${startY}`);
  const destination = new THREE.Vector3(24, 4, -20);
  f.manager.setDestination(horse.id, destination.toArray());
  assert.ok(controller.route?.length > 1, 'the elevated destination should have a routed approach');
  assert.ok(controller.route.some(point => point.z > 3 && point.y < 0.4),
    'the route should approach the lower staircase entrance before ascending');

  let maximumRise = 0;
  let sawAirborneState = false;
  for (let frame = 0; frame < 180; frame++) {
    tick(f.manager, f.physics, 1 / 60, 1);
    maximumRise = Math.max(maximumRise, controller.position.y - startY);
    sawAirborneState ||= !controller.grounded;
  }

  assert.ok(maximumRise < 0.4,
    `side approach should not lift the Horse onto a stair tread: rise=${maximumRise}, position=${controller.position.toArray()}`);
  assert.equal(sawAirborneState, false, 'a blocked side approach must not launch the walking Horse');
  assert.notEqual(controller.currentAnimation, 'Gallop_Jump',
    'walking-only route movement must not select the airborne animation');
});

test('ThunderBolt radial impact reaches a ground NPC on flat terrain', async t => {
  const f = await fixture(t);
  const horse = f.manager.create({ position: [5, 0, 5] });
  const controller = f.manager.instances.get(horse.id).controller;
  applyRadialImpact(f.engine, new THREE.Vector3(5, 0.01, 5), {
    radius: 1.5, impactHeight: 2, baseKick: 10, horizontalMultiplier: 0.5,
    minimumUpwardMultiplier: 0.8, distanceFalloff: 0.5,
  });
  assert.ok(controller.body.linvel().y > 1, 'the shared ThunderBolt impulse should lift the Horse on flat ground');
  f.manager.update(1 / 60);
  assert.equal(controller.externalForceActive, true);
});

test('Horse waypoint loop traverses the supplied Stage 1 stair route', async t => {
  const f = await stageOneHorseFixture(t);
  const patrol = f.waypointManager.createSystem();
  patrol.loop = true;
  patrol.visible = false;
  patrol.addPoint(24.06, 4.95, -20.45);
  patrol.addPoint(24.05, 0.95, 11.44);
  assert.ok(patrol.points.every(point => point.valid));
  assert.deepEqual(patrol.segments.map(segment => segment.route.selectedDropLinks), [[], []]);
  for (const scale of [0.25, 0.5]) {
    const horse = f.manager.create({ position: [24.06, 4, -20.45], scale });
    const controller = f.manager.instances.get(horse.id).controller;
    horse.followWaypoint(patrol, 0);
    let phase = 0;
    for (let frame = 0; frame < 10000 && phase < 3; frame++) {
      tick(f.manager, f.physics, 1 / 60, 1);
      if (phase === 0 && horse.position.z > 10.6 && horse.position.y < 0.2) phase = 1;
      else if (phase === 1 && horse.position.z < -19.8 && horse.position.y > 3.8) phase = 2;
      else if (phase === 2 && horse.position.z > 10.6 && horse.position.y < 0.2) phase = 3;
    }
    assert.equal(phase, 3,
      `scale=${scale}: Horse should complete two descents and one ascent, pos=${horse.position.x},${horse.position.y},${horse.position.z}, ${JSON.stringify(controller.getDiagnostics())}`);
    horse.destroy();
  }
});

test('Horse global waypoint route remains valid around a registered player character on the stairs', async t => {
  const f = await stageOneHorseFixture(t);
  const horse = f.manager.create({ position: [24.3, 4, -19], scale: 0.5 });
  const controller = f.manager.instances.get(horse.id).controller;
  const body = f.physics.world.createRigidBody(f.physics.RAPIER.RigidBodyDesc.kinematicPositionBased()
    .setTranslation(24.3, 1.6, -3));
  const collider = f.physics.world.createCollider(f.physics.RAPIER.ColliderDesc.cuboid(0.35, 0.8, 0.35), body);
  const characterController = f.physics.createCharacterController(0.01);
  const registration = f.physics.characterCollisionSystem.register({ id: 'test-stationary-player', identifier: 'Player',
    body, collider, controller: characterController });
  t.after(() => {
    f.physics.characterCollisionSystem.unregister(registration);
    f.physics.world.removeCollider(collider, true);
    f.physics.world.removeRigidBody(body);
  });
  const route = f.level.navigation.findPath(controller.position, new THREE.Vector3(24.05, 0, 11.44));
  assert.ok(route?.length && f.level.navigation.isRouteNavigable(route), 'environmental route remains valid');
  assert.equal(controller._routeHasClearance(route, { ignoreFixed: true }), true,
    'a character standing on a distant stair segment must not reject the global route');
  assert.equal(f.physics.characterCollisionSystem.isCharacterCollider(collider), true);
});

test('Horse enters the Stage 1 waypoint loop from the lower platform and completes five round trips', async t => {
  const f = await stageOneHorseFixture(t);
  const patrol = f.waypointManager.createSystem();
  patrol.loop = true;
  patrol.visible = false;
  patrol.addPoint(24.06, 4.95, -20.45);
  patrol.addPoint(24.05, 0.95, 11.44);
  const horse = f.manager.create({ position: [24.05, 0.01, 11.44], scale: 0.5 });
  const controller = f.manager.instances.get(horse.id).controller;
  horse.followWaypoint(patrol, 0);
  let arrivals = 0;
  let lastIndex = controller.studentWaypointIndex;
  for (let frame = 0; frame < 30000 && arrivals < 10; frame++) {
    tick(f.manager, f.physics, 1 / 60, 1);
    if (controller.studentWaypointIndex !== lastIndex) {
      arrivals++;
      lastIndex = controller.studentWaypointIndex;
    }
  }
  assert.equal(arrivals, 10, `expected 10 waypoint advances, got ${arrivals}: ${JSON.stringify({
    index: controller.studentWaypointIndex, targetId: controller.studentWaypointTargetId,
    retryElapsed: controller.studentWaypointRetryElapsed, destination: controller.destination?.toArray(),
    routeIndex: controller.routeIndex, position: controller.position.toArray(),
    diagnostics: controller.getDiagnostics(),
  })}`);
});

test('Horse spawned on Stage 1 ground advances past waypoint one and keeps looping uphill and downhill', async t => {
  const f = await stageOneHorseFixture(t, { playerPosition: [0, 1, 0] });
  const patrol = studentObject(f.waypointManager.createSystem());
  patrol.loop = true;
  patrol.visible = false;
  patrol.addPoint(24.06, 4.95, -20.45);
  patrol.addPoint(24.05, 0.95, 11.44);
  const horse = studentObject(f.manager.create(studentCreationOptions({ scale: 50 })));
  const controller = f.manager.instances.get(horse.id).controller;
  horse.followWaypoint(patrol, 0);
  assert.equal(controller.patrolIdleScheduler.frequency, 0, 'zero idleFrequency remains zero');
  const findPath = f.level.navigation.findPath.bind(f.level.navigation);
  const requests = [];
  f.level.navigation.findPath = (start, end, options) => {
    const route = findPath(start, end, options);
    requests.push({ start: start.clone(), end: end.clone(), succeeded: Boolean(route?.length) });
    return route;
  };
  let arrivals = 0;
  let lastIndex = controller.studentWaypointIndex;
  let sawArrivalAtTop = false;
  const arrivalPositions = [];
  for (let frame = 0; frame < 30000 && arrivals < 10; frame++) {
    tick(f.manager, f.physics, 1 / 60, 1);
    if (controller.studentWaypointIndex !== lastIndex) {
      arrivals++;
      lastIndex = controller.studentWaypointIndex;
      if (lastIndex === 1) sawArrivalAtTop = true;
      arrivalPositions.push(controller.position.clone());
    }
  }
  assert.equal(sawArrivalAtTop, true);
  assert.equal(requests.length >= 10, true, `each loop leg should acquire a route (${requests.length} requests)`);
  assert.equal(requests.every(request => request.succeeded), true, 'uphill and downhill route acquisitions should succeed');
  assert.ok(requests.some(({ start, end }) => start.y < 1 && end.y > 3.5), 'an uphill route should be acquired');
  assert.ok(requests.some(({ start, end }) => start.y > 3.5 && end.y < 1), 'a downhill route should be acquired');
  assert.equal(arrivals, 10, `full loop stalled after ${arrivals} arrivals: ${JSON.stringify({
    index: controller.studentWaypointIndex, targetId: controller.studentWaypointTargetId,
    attemptedTargetId: controller.studentWaypointAttemptedTargetId,
    retryElapsed: controller.studentWaypointRetryElapsed, destination: controller.destination?.toArray(),
    routeIndex: controller.routeIndex, position: controller.position.toArray(),
    diagnostics: controller.getDiagnostics(),
  })}`);
  for (let index = 0; index < arrivalPositions.length; index++) {
    const position = arrivalPositions[index];
    if (index % 2 === 0) assert.ok(position.y > 3.5 && Math.abs(position.z + 20.45) < 0.8,
      `upper waypoint arrival ${index} should be on the platform: ${position.toArray()}`);
    else assert.ok(position.y < 0.5 && Math.abs(position.z - 11.44) < 0.8,
      `lower waypoint arrival ${index} should be on the ground: ${position.toArray()}`);
  }
});

test('Horse follows a 40-degree ramp without losing support', async t => {
  const f = await fixture(t);
  const slopeAngle = 40 * Math.PI / 180;
  const rampRotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -slopeAngle);
  const ramp = f.physics.world.createRigidBody(
    f.physics.RAPIER.RigidBodyDesc.fixed().setTranslation(0, 4, 0)
      .setRotation({ x: rampRotation.x, y: rampRotation.y, z: rampRotation.z, w: rampRotation.w }),
  );
  f.physics.world.createCollider(f.physics.RAPIER.ColliderDesc.cuboid(5, 0.1, 5), ramp);
  f.physics.step(1 / 60);
  const horse = f.manager.create({ position: [0, 4.1, 0] });
  const controller = f.manager.instances.get(horse.id).controller;
  assert.equal(controller.grounded, true, 'Horse should spawn grounded on the incline');
  f.manager.setDestination(horse.id, [0, 4.1 + Math.tan(slopeAngle) * 2, 2]);
  tick(f.manager, f.physics, 1 / 60, 120);
  assert.ok(horse.position.z > 0.6, `Horse should climb the ramp, z=${horse.position.z}`);
  assert.ok(horse.position.y > 4.2, `Horse should follow the rising ramp, y=${horse.position.y}`);
  assert.equal(controller.grounded, true);
  const downhillDestination = new THREE.Vector3(0, 4.1 + Math.tan(slopeAngle) * -2, -2);
  controller.setDestination(downhillDestination, [controller.position.clone(), downhillDestination]);
  tick(f.manager, f.physics, 1 / 60, 300);
  assert.ok(horse.position.z < -1.5, `Horse should descend the ramp, z=${horse.position.z}`);
  assert.equal(controller.grounded, true, 'Horse should remain supported on the downhill ramp');
});

test('terrain alignment follows current slope samples and returns to neutral when samples are incomplete or flat', async t => {
  const f = await fixture(t);
  const horse = f.manager.create({ position: [5, 0, 5] });
  const controller = f.manager.instances.get(horse.id).controller;
  const orient = () => new THREE.Euler().setFromQuaternion(controller.visualLayer.quaternion, 'YXZ');
  const settle = () => { for (let i = 0; i < 90; i++) controller._updateTerrainAlignment(1 / 60); };

  useMockTerrain(f.physics, { forwardSlope: 0.35 });
  settle();
  assert.ok(orient().x < -0.2, `uphill pitch=${orient().x}`);

  useMockTerrain(f.physics, { forwardSlope: -0.35 });
  settle();
  assert.ok(orient().x > 0.2, `downhill pitch=${orient().x}`);

  useMockTerrain(f.physics, { sideSlope: 0.3 });
  settle();
  assert.ok(orient().z > 0.15, `sideways roll=${orient().z}`);

  // A single invalid ray used to make alignment return early and retain its
  // previous quaternion. The three remaining flat samples must neutralize it.
  useMockTerrain(f.physics, { missing: [3] });
  settle();
  assert.ok(Math.abs(orient().x) < 0.01 && Math.abs(orient().z) < 0.01,
    `flat target should restore neutral pitch and roll: ${orient().toArray()}`);

  controller.visualLayer.rotation.set(-0.35, 0, 0);
  useMockTerrain(f.physics, { missing: [1, 2] });
  settle();
  assert.ok(Math.abs(orient().x) < 0.01 && Math.abs(orient().z) < 0.01,
    `insufficient support samples should also restore neutral: ${orient().toArray()}`);
});

test('Horse uses its airborne and landing animations after a physical launch', async t => {
  const f = await fixture(t);
  const horse = f.manager.create({ position: [5, 0, 5] });
  const controller = f.manager.instances.get(horse.id).controller;
  controller.body.applyImpulse({ x: 0, y: 130, z: 0 }, true);
  tick(f.manager, f.physics, 1 / 60, 1);
  assert.equal(controller.currentAnimation, 'Gallop_Jump');
  let sawLanding = false;
  for (let frame = 0; frame < 120; frame++) {
    tick(f.manager, f.physics, 1 / 60, 1);
    if (controller.currentAnimation === 'Jump_toIdle') sawLanding = true;
  }
  assert.equal(sawLanding, true, 'impact recovery should select Jump_toIdle');
  assert.equal(controller.grounded, true);
  assert.equal(controller.externalForceActive, false);
});

test('grounded external motion can select a directional hit reaction', async t => {
  const f = await fixture(t);
  const horse = f.manager.create({ position: [5, 0, 5] });
  const controller = f.manager.instances.get(horse.id).controller;
  controller.state = 'RECOVERING';
  controller.externalForceActive = true;
  controller.grounded = true;
  controller.actualHorizontalSpeed = 1.5;
  controller.lastLinearVelocity = { x: -1.5, y: 0, z: 0 };
  controller._selectAnimation(1 / 60, 'RECOVERING');
  assert.equal(controller.currentAnimation, 'Idle_HitReact_Left');
});

test('repeated hit reactions advance once, finish cleanly, and restore a resting pose', async t => {
  const f = await fixture(t);
  const horse = f.manager.create({ position: [5, 0, 5] });
  const c = f.manager.instances.get(horse.id).controller;
  c.state = 'RECOVERING';
  c.externalForceActive = true;
  c.grounded = true;
  c.actualHorizontalSpeed = 1.5;
  c.lastLinearVelocity = { x: -1.5, y: 0, z: 0 };
  c._selectAnimation(1 / 60, 'RECOVERING');
  const firstAction = c.actions.get('Idle_HitReact_Left');
  const timeAfterStart = firstAction.time;

  // Changing impact direction while the reaction is active must not restart or
  // crossfade back and forth between two clamped one-shot poses.
  for (let hit = 0; hit < 8; hit++) {
    c.lastLinearVelocity.x *= -1;
    c._selectAnimation(1 / 60, 'RECOVERING');
  }
  assert.equal(c.currentAnimation, 'Idle_HitReact_Left');
  assert.ok(firstAction.time > timeAfterStart, 'the active reaction keeps advancing');

  c.actualHorizontalSpeed = 0;
  for (let frame = 0; frame < 90; frame++) c._selectAnimation(1 / 60, 'RECOVERING');
  assert.ok(['Idle', 'Idle_2', 'Idle_Headlow', 'Eating'].includes(c.currentAnimation),
    `finished reaction should transition to a resting animation, got ${c.currentAnimation}`);
  assert.equal(c.getDiagnostics().animationActions.Idle_HitReact_Left.finished, true);
  c.externalForceActive = false;
  c.state = 'IDLE';
  const diagnostics = c.getDiagnostics();
  assert.equal(diagnostics.rigidBodyRotation.length, 4);
  assert.ok(diagnostics.visualRootRotation);
  assert.equal(diagnostics.skeletalRootRotation.name, 'Torso');
  assert.equal(diagnostics.skeletalTorsoRotation.name, 'Torso');
});

test('grounded Horse force-recovers its skeletal pose below configured speed limits without dropping momentum', async t => {
  const f = await fixture(t);
  const horse = f.manager.create({ position: [5, 0, 5] });
  const c = f.manager.instances.get(horse.id).controller;
  const torso = c.root.getObjectByName('Torso');
  c.externalForceActive = true;
  c.state = 'RECOVERING';
  c.grounded = true;
  c.landingElapsed = 0.7;
  c.actualHorizontalSpeed = 2;
  c.lastLinearVelocity = { x: -2, y: 0.1, z: 0 };
  c.body.setLinvel({ x: 2, y: 0.1, z: 0 }, true);
  c.setDestination(new THREE.Vector3(5, 0, 15));
  const yaw = 0.4;
  const tilted = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, yaw, -0.15));
  c.body.setRotation({ x: tilted.x, y: tilted.y, z: tilted.z, w: tilted.w }, true);
  c.root.quaternion.copy(tilted);
  c._selectAnimation(0.12, 'RECOVERING');
  assert.ok(Math.abs(torso.rotation.z) > 0.05, 'reaction clip animates the skeletal torso');

  const interactions = new Map([[c.gameObject, {}]]);
  f.engine.vfx = { _tornadoPhysics: { interactions } };
  c.update(1 / 60);
  assert.equal(c._uprightAnimationRecovery, null, 'sustained tornado contact blocks recovery');
  interactions.clear();
  c.update(1 / 60);
  assert.ok(c._uprightAnimationRecovery, 'grounded speed below threshold starts recovery immediately');
  for (let frame = 0; frame < 18; frame++) c.update(1 / 60);

  const orientation = c.body.rotation();
  assert.ok(Math.abs(orientation.x) < 1e-4 && Math.abs(orientation.z) < 1e-4,
    'rigid body returns upright while retaining yaw');
  assert.ok(Math.abs(2 * Math.atan2(orientation.y, orientation.w) - yaw) < 0.02);
  assert.ok(Math.abs(torso.rotation.x) < 1e-4 && Math.abs(torso.rotation.y) < 1e-4
    && Math.abs(torso.rotation.z) < 1e-3, `skeletal pose restored: ${torso.rotation.toArray()}`);
  assert.equal(c.currentAnimation, 'Walk');
  assert.equal(c.externalForceActive, false);
  assert.equal(c.landingElapsed, 0);
  assert.ok(Math.abs(c.body.linvel().x - 2) < 1e-6, 'recovery preserves residual horizontal momentum');
  assert.equal(c._uprightAnimationRecovery, null);
  assert.ok(c.getDiagnostics().animationActions.Idle_HitReact_Left.weight <= 0.001,
    'reaction action no longer contributes to the pose');
});

test('turning is gradual and 30, 60 and 100 FPS motion stays close', async t => {
  const distances = [];
  for (const fps of [30, 60, 100]) {
    const f = await fixture(t);
    const horse = f.manager.create({ position: [5, 0, 5] });
    f.manager.setDestination(horse.id, [5, 0, 30]);
    tick(f.manager, f.physics, 1 / fps, fps);
    distances.push(horse.position.z - 5);
    f.manager.destroy(horse.id);
  }
  assert.ok(Math.max(...distances) - Math.min(...distances) < 0.22, `frame-rate samples ${distances}`);

  const f = await fixture(t);
  const horse = f.manager.create({ position: [5, 0, 5] });
  f.manager.setDestination(horse.id, [12, 0, 5]);
  tick(f.manager, f.physics, 1 / 60, 24);
  const c = f.manager.instances.get(horse.id).controller;
  assert.ok(c.actualHeading > 0.4 && c.actualHeading < 0.8, `turn should remain gradual, yaw=${c.actualHeading}`);
  assert.ok(Math.abs(horse.position.z - 5) < 0.08, 'a large 90-degree turn turns in place first');
  assert.equal(c.currentAnimation, 'Walk', 'turn-in-place uses a slowed Walk cycle');
});

test('blocked locomotion stops its walk animation and abandons the obstructed destination', async t => {
  const f = await fixture(t);
  const wall = f.physics.world.createRigidBody(f.physics.RAPIER.RigidBodyDesc.fixed().setTranslation(5, 0.9, 6.4));
  f.physics.world.createCollider(f.physics.RAPIER.ColliderDesc.cuboid(2, 0.9, 0.25), wall);
  f.physics.step(1 / 60);
  const horse = f.manager.create({ position: [5, 0, 5] });
  const controller = f.manager.instances.get(horse.id).controller;
  f.manager.setDestination(horse.id, [5, 0, 15]);
  tick(f.manager, f.physics, 1 / 60, 150);
  assert.equal(controller.destination, null);
  assert.notEqual(controller.currentAnimation, 'Walk', 'a stationary blocked Horse must leave locomotion animation');
});

test('external impulses stay in Rapier, cause airborne and recovery states, and ground snap preserves lift', async t => {
  const f = await fixture(t);
  const horse = f.manager.create({ position: [5, 0, 5] });
  const c = f.manager.instances.get(horse.id).controller;
  c.idleRemaining = 1000;
  const y0 = horse.position.y;
  c.body.applyImpulse({ x: 130, y: 195, z: 0 }, true); // about 2 m/s horizontal and 3 m/s up at the configured mass.
  tick(f.manager, f.physics, 1 / 60, 1);
  assert.equal(c.grounded, false);
  assert.equal(c.state, 'AIRBORNE');
  assert.ok(c.body.linvel().y > 2.5, 'upward impulse remains intact');
  tick(f.manager, f.physics, 1 / 60, 12);
  assert.ok(horse.position.y > y0 + 0.25, 'ground snap does not pull the airborne Horse down');
  assert.equal(c.externalForceActive, true);
  assert.equal(c.currentAnimation, 'Gallop_Jump');

  // Keep applying a smaller horizontal impulse while it descends: recovery cannot
  // restart locomotion until the external motion has stopped and the body settles.
  for (let i = 0; i < 20; i++) {
    c.body.applyImpulse({ x: 32, y: 0, z: 0 }, true);
    tick(f.manager, f.physics, 1 / 60, 1);
  }
  assert.equal(c.externalForceActive, true);
  tick(f.manager, f.physics, 1 / 60, 720);
  assert.equal(c.grounded, true);
  assert.equal(c.externalForceActive, false);
  assert.notEqual(c.state, 'RECOVERING');
  assert.ok(Math.abs(horse.position.y) < 0.08);
  assert.notEqual(c.currentAnimation, 'Gallop_Jump');
  const recoveredPosition = new THREE.Vector3(horse.position.x, horse.position.y, horse.position.z);
  f.manager.setDestination(horse.id, [recoveredPosition.x, recoveredPosition.y, recoveredPosition.z + 8]);
  tick(f.manager, f.physics, 1 / 60, 120);
  assert.ok(Math.hypot(horse.position.x - recoveredPosition.x,
    horse.position.y - recoveredPosition.y, horse.position.z - recoveredPosition.z) > 0.2,
    `normal locomotion resumes after recovery: ${JSON.stringify(c.getDiagnostics())}`);
});

test('level cleanup and destruction unregister Horse colliders, actors and visuals', async t => {
  const f = await fixture(t);
  const horse = f.manager.create({ position: [5, 0, 5] });
  const id = horse.id;
  assert.equal(f.physics.actorFromColliderHandle(f.manager.instances.get(id).controller.gameObject._physicsInfo.collider.handle).name, horse.name);
  horse.destroy();
  horse.destroy();
  assert.equal(f.manager.instances.size, 0);
  assert.equal(f.physics.bodies.size, 0);
  assert.equal(f.engine.userMeshes.length, 0);
  assert.equal(f.scene.children.length, 0);

  const next = f.manager.create({ position: [7, 0, 5] });
  f.manager.clear();
  assert.equal(next.destroyed, true);
  assert.equal(f.manager.instances.size, 0);
  assert.equal(f.physics.bodies.size, 0);
});

test('real player movement only gives ground NPCs a limited contact push and preserves external momentum', async t => {
  const f = await fixture(t);
  const horse = f.manager.create({ position: [0, 0, 0] });
  const npc = f.manager.instances.get(horse.id).controller;
  const RAPIER = f.physics.RAPIER;
  const playerBody = f.physics.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased()
    .setTranslation(0, 1, -1.35));
  const playerCollider = f.physics.world.createCollider(
    RAPIER.ColliderDesc.capsule(0.55, 0.35), playerBody);
  const movement = new FirstPersonMovementController({ physics: f.physics, body: playerBody,
    collider: playerCollider, getSettings: () => ({ walkSpeed: 7, gravity: 25,
      airControl: 1, maxFallSpeed: 80, acceleration: 1000, deceleration: 1000,
      movementEnabled: true, jumpCount: 1, jumpForce: 7 }) });
  const input = { getMoveAxes: () => ({ x: 0, y: 1 }), isDown: () => false, consumeJump: () => false };
  t.after(() => { f.physics.world.removeRigidBody(playerBody); });

  for (let frame = 0; frame < 90; frame++) {
    movement.update(1 / 60, input, 0);
    f.manager.updateBeforePhysics(1 / 60);
    f.physics.step(1 / 60);
    f.manager.update(1 / 60);
  }
  const contactSpeed = Math.hypot(npc.body.linvel().x, npc.body.linvel().z);
  assert.ok(contactSpeed < 1.1, `player contact speed ${contactSpeed}`);

  npc.body.applyImpulse({ x: 520, y: 45, z: 0 }, true);
  const impulseSpeed = Math.hypot(npc.body.linvel().x, npc.body.linvel().z);
  assert.ok(impulseSpeed > 1.5, 'external impulse remains effective');
  const afterImpulse = npc.body.linvel();
  for (let frame = 0; frame < 6; frame++) {
    movement.update(1 / 60, input, 0);
    f.manager.updateBeforePhysics(1 / 60);
    f.physics.step(1 / 60);
    f.manager.update(1 / 60);
  }
  assert.equal(npc.externalForceActive, true);
  assert.ok(npc.body.linvel().x > 1, 'player contact does not cancel horizontal external momentum');
  assert.ok(afterImpulse.y > 0);
});
