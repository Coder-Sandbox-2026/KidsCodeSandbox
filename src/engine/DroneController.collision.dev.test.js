import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PhysicsManager } from './PhysicsManager.js';
import { Player } from '../api/Player.js';
import { DroneController } from './DroneController.js';

if (!globalThis.document) {
  globalThis.document = {
    pointerLockElement: null,
    activeElement: { closest: () => null },
    addEventListener() {},
    removeEventListener() {},
  };
}

function addFloor(physics) {
  const body = physics.world.createRigidBody(physics.RAPIER.RigidBodyDesc.fixed());
  physics.world.createCollider(
    physics.RAPIER.ColliderDesc.cuboid(20, 0.1, 20).setTranslation(0, -0.1, 0),
    body,
  );
}

function addWall(physics, x) {
  const body = physics.world.createRigidBody(physics.RAPIER.RigidBodyDesc.fixed());
  physics.world.createCollider(
    physics.RAPIER.ColliderDesc.cuboid(0.1, 2, 3).setTranslation(x, 1.4, 0),
    body,
  );
}

async function makeScenario({
  wall = false,
  droneY = 9,
  playerX = 2,
  playerY = 1.4,
  playerZ = 0,
} = {}) {
  const physics = new PhysicsManager();
  await physics.init();
  addFloor(physics);
  if (wall) addWall(physics, 3.2);

  const player = new Player(new THREE.PerspectiveCamera(), physics);
  player.setPlayerPosition([playerX, playerY, playerZ]);
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  root.name = 'DroneA';
  root.position.set(0, 1.4, 0);
  const waypointRoot = new THREE.Group();
  const first = new THREE.Object3D();
  first.name = 'PATH_DroneA_001';
  first.position.set(0, droneY, 0);
  const second = new THREE.Object3D();
  second.name = 'PATH_DroneA_002';
  second.position.set(10, droneY, 0);
  waypointRoot.add(first, second);
  scene.add(waypointRoot, root);
  scene.updateMatrixWorld(true);

  const drone = new DroneController(root, {
    waypointRoot,
    engine: { physics, player },
    physics,
    config: {
      navigationEnabled: false,
      hoveringEnabled: false,
      hoverHeight: 1.4,
      movementSpeed: 2,
      cornerRadius: 0,
    },
  });
  drone.reset();
  return { physics, player, drone, root };
}

function sphereCapsuleSpineDistance(drone, player) {
  const sphere = drone.collisionInfo.collider.translation();
  const capsule = player.collider;
  const shape = capsule.shape;
  const centerRaw = capsule.translation();
  const center = new THREE.Vector3(centerRaw.x, centerRaw.y, centerRaw.z);
  const rotation = capsule.rotation();
  const axis = new THREE.Vector3(0, 1, 0).applyQuaternion(
    new THREE.Quaternion(rotation.x, rotation.y, rotation.z, rotation.w),
  );
  const start = center.clone().addScaledVector(axis, -shape.halfHeight);
  const end = center.clone().addScaledVector(axis, shape.halfHeight);
  const segment = end.sub(start);
  const t = THREE.MathUtils.clamp(
    new THREE.Vector3(sphere.x, sphere.y, sphere.z).sub(start).dot(segment) / segment.lengthSq(),
    0,
    1,
  );
  return new THREE.Vector3(sphere.x, sphere.y, sphere.z)
    .distanceTo(start.addScaledVector(segment, t));
}

function runFrames(scenario, seconds = 5) {
  const frames = Math.round(seconds * 60);
  let positiveMovementFrames = 0;
  let previousX = scenario.root.getWorldPosition(new THREE.Vector3()).x;
  for (let i = 0; i < frames; i++) {
    scenario.physics.characterCollisionSystem.beginFrame();
    scenario.drone.update(1 / 60);
    scenario.physics.step(1 / 60);
    const x = scenario.root.getWorldPosition(new THREE.Vector3()).x;
    if (x > previousX + 1e-7) positiveMovementFrames += 1;
    previousX = x;
  }
  return { positiveMovementFrames };
}

function runContinuousPlayerInput(
  scenario,
  seconds = 5,
  fps = 60,
  axes = { x: -1, y: 0 },
  { jumpFrame = -1 } = {},
) {
  const dt = 1 / fps;
  let frame = -1;
  let jumpConsumed = false;
  const input = {
    getMoveAxes: () => typeof axes === 'function' ? axes(frame) : axes,
    isDown: () => false,
    consumeJump: () => {
      if (frame !== jumpFrame || jumpConsumed) return false;
      jumpConsumed = true;
      return true;
    },
  };
  let positiveMovementFrames = 0;
  let previousX = scenario.root.getWorldPosition(new THREE.Vector3()).x;
  let previousPlayer = scenario.player.position.clone();
  let maximumPlayerStep = 0;
  const frameCount = Math.round(seconds * fps);
  for (let i = 0; i < frameCount; i++) {
    frame = i;
    jumpConsumed = false;
    scenario.physics.characterCollisionSystem.beginFrame();
    const newPlayerPosition = scenario.player.movementController.update(dt, input, 0);
    scenario.player.cameraController.applyToActor(newPlayerPosition);
    scenario.player._position.set(
      newPlayerPosition.x,
      newPlayerPosition.y,
      newPlayerPosition.z,
    );
    scenario.physics.step(dt);
    scenario.drone.update(dt);
    maximumPlayerStep = Math.max(maximumPlayerStep,
      Math.hypot(scenario.player.position.x - previousPlayer.x, scenario.player.position.z - previousPlayer.z));
    previousPlayer.copy(scenario.player.position);
    const x = scenario.root.getWorldPosition(new THREE.Vector3()).x;
    if (x > previousX + 1e-7) positiveMovementFrames += 1;
    previousX = x;
  }
  return { positiveMovementFrames, maximumPlayerStep, frameCount };
}

function cleanup({ physics, player, drone }) {
  drone.clear();
  player.dispose();
  physics.world.free();
}

test('DroneA yields around a stationary Player without pushing or overlapping', async () => {
  const scenario = await makeScenario();
  const startPlayer = scenario.player.position.clone();
  const { positiveMovementFrames } = runFrames(scenario);
  const geometry = scenario.drone.collisionInfo.collider.shape;
  const playerShape = scenario.player.collider.shape;
  const separation = sphereCapsuleSpineDistance(scenario.drone, scenario.player);
  const required = geometry.radius + playerShape.radius
    + scenario.drone._droneControllerOffset
    + scenario.player.movementController.characterControllerOffset;

  assert.ok(scenario.root.position.x > 7, `drone did not pass the Player: ${scenario.root.position.x}`);
  assert.ok(scenario.player.position.distanceTo(startPlayer) < 1e-5, 'autonomous movement corrected the Player');
  assert.ok(positiveMovementFrames > 180, 'drone did not resume forward progress after yielding');
  assert.ok(separation >= required - 1e-3, `sphere/capsule separation ${separation} < ${required}`);
  assert.equal(scenario.physics.world.intersectionPair(
    scenario.drone.collisionInfo.collider,
    scenario.player.collider,
  ), false);
  cleanup(scenario);
});

test('DroneA yields to the Player and remains constrained by a wall', async () => {
  const scenario = await makeScenario({ wall: true });
  const { positiveMovementFrames } = runFrames(scenario);
  const playerX = scenario.player.position.x;
  const separation = sphereCapsuleSpineDistance(scenario.drone, scenario.player);

  assert.ok(scenario.root.position.x < 2.8, `drone advanced through the blocked route to ${scenario.root.position.x}`);
  assert.ok(playerX < 2.9, `player moved through the wall to ${playerX}`);
  assert.ok(positiveMovementFrames > 50, 'drone never made committed forward progress before the wall');
  assert.equal(scenario.physics.world.intersectionPair(
    scenario.drone.collisionInfo.collider,
    scenario.player.collider,
  ), false);
  assert.ok(separation >= 0.45 + 0.35 - 1e-3, 'drone and player geometry penetrated');
  cleanup(scenario);
});

test('Vertical separation does not trigger unnecessary avoidance', async () => {
  const scenario = await makeScenario({ droneY: 3, playerY: 3 });
  const startPlayer = scenario.player.position.clone();
  runFrames(scenario, 2);
  assert.ok(scenario.player.position.distanceTo(startPlayer) < 1e-5);
  cleanup(scenario);
});

test('Player contact remains smooth across frame rates while DroneA yields', async () => {
  for (const fps of [30, 60, 120]) {
    const scenario = await makeScenario();
    const startPlayer = scenario.player.position.clone();
    const { positiveMovementFrames, maximumPlayerStep, frameCount } = runContinuousPlayerInput(scenario, 5, fps);
    const separation = sphereCapsuleSpineDistance(scenario.drone, scenario.player);
    const required = scenario.drone.collisionInfo.collider.shape.radius
      + scenario.player.collider.shape.radius
      + scenario.drone._droneControllerOffset
      + scenario.player.movementController.characterControllerOffset;

    assert.ok(scenario.root.position.x > 7, `${fps} FPS drone did not yield and pass`);
    assert.ok(scenario.player.position.distanceTo(startPlayer) > 0.5, `${fps} FPS Player input was blocked unnecessarily`);
    assert.ok(
      positiveMovementFrames > frameCount * 0.65,
      `${fps} FPS drone did not resume movement after contact`,
    );
    assert.ok(maximumPlayerStep <= 0.4, `${fps} FPS Player had an abrupt ${maximumPlayerStep} unit contact correction`);
    assert.ok(separation >= required - 1e-3, `${fps} FPS sphere/capsule separation ${separation} < ${required}`);
    cleanup(scenario);
  }
});

test('Player run, diagonal movement, escape, and jump keep their movement intent', async () => {
  const running = await makeScenario();
  running.player.setWalkSpeed(6);
  const runningResult = runContinuousPlayerInput(running, 5, 60);
  assert.ok(running.root.position.x > 7, `running Player prevented DroneA yielding: ${running.root.position.x}`);
  assert.ok(runningResult.positiveMovementFrames > 180, 'running input left DroneA permanently blocked');
  cleanup(running);

  const diagonal = await makeScenario();
  runContinuousPlayerInput(diagonal, 5, 60, { x: -1, y: 1 });
  assert.ok(diagonal.root.position.x > 7, 'diagonal input left DroneA permanently blocked');
  assert.ok(diagonal.player.position.z < -0.5, 'diagonal tangential movement was removed');
  cleanup(diagonal);

  const escape = await makeScenario();
  runContinuousPlayerInput(
    escape,
    5,
    60,
    frame => frame < 90 ? { x: -1, y: 0 } : { x: 0, y: 1 },
  );
  assert.ok(escape.root.position.x > 7, 'sideways escape caused DroneA to remain blocked');
  assert.ok(escape.player.position.z < -0.5, 'sideways escape was not preserved');
  cleanup(escape);

  const jumping = await makeScenario();
  const jumpResult = runContinuousPlayerInput(jumping, 5, 60, { x: -1, y: 0 }, { jumpFrame: 90 });
  assert.ok(jumping.root.position.x > 7, 'jumping input left DroneA permanently blocked');
  assert.ok(jumpResult.positiveMovementFrames > 180, 'jumping input left DroneA permanently blocked');
  cleanup(jumping);
});

test('Near-side contact does not unnecessarily reduce DroneA patrol speed', async () => {
  const scenario = await makeScenario({ playerX: 0.4, playerZ: 0.75 });
  const { positiveMovementFrames } = runFrames(scenario, 5);
  assert.ok(scenario.root.position.x > 8.8, `side contact reduced DroneA movement to ${scenario.root.position.x}`);
  assert.ok(positiveMovementFrames > 280, 'side contact caused unexpected stopped frames');
  cleanup(scenario);
});
