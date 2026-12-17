import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PhysicsManager } from './PhysicsManager.js';

async function makePhysics() {
  const physics = new PhysicsManager();
  await physics.init();
  const floor = physics.world.createRigidBody(physics.RAPIER.RigidBodyDesc.fixed());
  physics.world.createCollider(
    physics.RAPIER.ColliderDesc.cuboid(20, 0.1, 20).setTranslation(0, -0.1, 0),
    floor,
  );
  return physics;
}

function character(physics, id, position, { radius = 0.45, priority = 10 } = {}) {
  const body = physics.world.createRigidBody(
    physics.RAPIER.RigidBodyDesc.kinematicPositionBased()
      .setTranslation(position.x, position.y, position.z),
  );
  const collider = physics.world.createCollider(physics.RAPIER.ColliderDesc.ball(radius), body);
  const controller = physics.createCharacterController(0.03);
  controller.setSlideEnabled(true);
  controller.setApplyImpulsesToDynamicBodies?.(false);
  const registration = physics.characterCollisionSystem.register({
    id,
    identifier: id,
    body,
    collider,
    controller,
    priority,
    autonomous: true,
    canYield: true,
  });
  return { id, body, collider, controller, registration };
}

function move(physics, actor, direction, dt) {
  const result = physics.characterCollisionSystem.resolveMovement(
    actor.registration,
    direction,
    actor.controller,
    { dt, avoidance: true },
  );
  const current = actor.body.translation();
  actor.body.setTranslation({
    x: current.x + result.movement.x,
    y: current.y + result.movement.y,
    z: current.z + result.movement.z,
  }, true);
  return result;
}

test('registered autonomous characters pass one another without physical overlap', async t => {
  const physics = await makePhysics();
  const first = character(physics, 'first', { x: -1.5, y: 0.45, z: 0 });
  const second = character(physics, 'second', { x: 1.5, y: 0.45, z: 0 });
  physics.world.step();
  t.after(() => { physics.characterCollisionSystem.clear(); physics.world.free(); physics._eventQueue.free(); });

  let sawAvoidance = false;
  const speed = 10;
  for (let frame = 0; frame < 240; frame++) {
    const dt = 1 / 60;
    physics.characterCollisionSystem.beginFrame();
    const firstPosition = first.body.translation();
    const secondPosition = second.body.translation();
    const firstResult = move(physics, first, { x: speed * dt, y: 0, z: 0 }, dt);
    const secondResult = move(physics, second, { x: -speed * dt, y: 0, z: 0 }, dt);
    sawAvoidance ||= firstResult.avoidance || secondResult.avoidance;
    physics.step(dt);
    assert.equal(physics.world.intersectionPair(first.collider, second.collider), false);
    const firstAfter = first.body.translation();
    const secondAfter = second.body.translation();
    assert.ok(firstAfter.x >= firstPosition.x - 0.002);
    assert.ok(secondAfter.x <= secondPosition.x + 0.002);
    if (firstAfter.x > 0.8 && secondAfter.x < -0.8) break;
  }

  assert.equal(sawAvoidance, true);
  assert.ok(first.body.translation().x > 0.8, 'first character did not pass the second');
  assert.ok(second.body.translation().x < -0.8, 'second character did not pass the first');
});

test('avoidance respects vertical clearance and does not move a zero-speed character', async t => {
  const physics = await makePhysics();
  const high = character(physics, 'hovering', { x: 0, y: 3, z: 0 });
  const low = character(physics, 'grounded', { x: 0.8, y: 0.45, z: 0 });
  physics.world.step();
  t.after(() => { physics.characterCollisionSystem.clear(); physics.world.free(); physics._eventQueue.free(); });

  physics.characterCollisionSystem.beginFrame();
  const result = physics.characterCollisionSystem.resolveMovement(
    high.registration,
    { x: 0.02, y: 0, z: 0 },
    high.controller,
    { dt: 1 / 60, avoidance: true },
  );
  assert.equal(result.avoidance, false);

  physics.characterCollisionSystem.beginFrame();
  const stopped = physics.characterCollisionSystem.resolveMovement(
    low.registration,
    { x: 0, y: 0, z: 0 },
    low.controller,
    { dt: 1 / 60, avoidance: true },
  );
  assert.equal(stopped.movement.lengthSq(), 0);
  assert.equal(stopped.avoidance, false);
});

test('committed drop movement preserves peer avoidance beyond the NavMesh edge', async t => {
  const physics = await makePhysics();
  const drone = character(physics, 'dropper', { x: 0, y: 0.45, z: 0 });
  character(physics, 'peer', { x: 0.8, y: 0.45, z: 0 }, { priority: 100 });
  physics.world.step();
  t.after(() => { physics.characterCollisionSystem.clear(); physics.world.free(); physics._eventQueue.free(); });
  const navigation = { isPositionNavigable() { return false; } };
  const navigationPosition = () => new THREE.Vector3(1, 0, 0);

  physics.characterCollisionSystem.beginFrame();
  const normal = physics.characterCollisionSystem.resolveMovement(
    drone.registration, { x: 0.02, y: 0, z: 0 }, drone.controller,
    { dt: 1 / 60, avoidance: true, navigationManager: navigation, navigationPosition },
  );
  assert.equal(normal.blockage, 'avoidance would leave NavMesh',
    'ordinary movement still rejects a sidestep beyond the navigation boundary');

  physics.characterCollisionSystem.beginFrame();
  const drop = physics.characterCollisionSystem.resolveMovement(
    drone.registration, { x: 0.02, y: 0, z: 0 }, drone.controller,
    { dt: 1 / 60, avoidance: true, navigationManager: navigation, navigationPosition,
      allowNavMeshDeparture: true },
  );
  assert.equal(drop.avoidance, true, 'peer avoidance remains active during the committed departure');
  assert.notEqual(drop.blockage, 'avoidance would leave NavMesh',
    'the intentional drop may cross the NavMesh boundary');
  assert.ok(Math.abs(drop.movement.z) > 0, 'the peer sidestep is preserved');
});

test('registration cleanup and opt-in diagnostics report movement state', async t => {
  const physics = await makePhysics();
  const player = character(physics, 'player', { x: 0, y: 0.45, z: 0 }, { priority: 100 });
  const drone = character(physics, 'drone', { x: 1.1, y: 0.45, z: 0 });
  physics.world.step();
  t.after(() => { physics.characterCollisionSystem.clear(); physics.world.free(); physics._eventQueue.free(); });

  physics.characterCollisionSystem.beginFrame();
  const result = physics.characterCollisionSystem.resolveMovement(
    drone.registration,
    { x: -0.03, y: 0, z: 0 },
    drone.controller,
    { dt: 1 / 60, avoidance: true },
  );
  assert.equal(result.avoidance, true);
  assert.equal(result.yielding, true);
  assert.ok(result.candidateCount > 0);

  assert.equal(physics.characterCollisionSystem.getDiagnostics(), null);
  physics.characterCollisionSystem.setDiagnosticsEnabled(true);
  const diagnostics = physics.characterCollisionSystem.getDiagnostics();
  assert.equal(diagnostics.characters.length, 2);
  assert.equal(diagnostics.characters.find(item => item.id === 'player').priority, 100);
  assert.equal(diagnostics.characters.find(item => item.id === 'drone').yielding, true);
  physics.characterCollisionSystem.unregister(player.registration);
  assert.equal(physics.characterCollisionSystem.getDiagnostics().characters.length, 1);
});

test('a single chaser keeps the direct reachable pursuit destination', async t => {
  const physics = await makePhysics();
  const actor = character(physics, 'solo-chaser', { x: -10, y: 0.45, z: 0 });
  const target = new THREE.Vector3(0, 0, 0);
  const navigation = {
    getSurfaceHeightAtXZ() { return { height: 0 }; },
    isPositionNavigable() { return true; },
  };
  physics.characterCollisionSystem.setTarget(actor.registration, 'player');
  const destination = physics.characterCollisionSystem.getApproachDestination(
    actor.registration, 'player', target, navigation,
    { preferredDistance: 3, resumeDistance: 4 },
  );
  t.after(() => { physics.characterCollisionSystem.clear(); physics.world.free(); physics._eventQueue.free(); });

  assert.ok(destination.distanceTo(target) < 1e-8);
  assert.equal(actor.registration.approachPosition, null);
});

test('shared pursuit reservations stay distinct, stable, and release occupied destinations', async t => {
  const physics = await makePhysics();
  const first = character(physics, 'first-reservation', { x: -8, y: 0.45, z: 0 });
  const second = character(physics, 'second-reservation', { x: -10, y: 0.45, z: 0 });
  const target = new THREE.Vector3(0, 0, 0);
  const navigation = {
    getSurfaceHeightAtXZ() { return { height: 0 }; },
    isPositionNavigable() { return true; },
  };
  physics.characterCollisionSystem.setTarget(first.registration, 'player');
  physics.characterCollisionSystem.setTarget(second.registration, 'player');
  const firstDestination = physics.characterCollisionSystem.getApproachDestination(
    first.registration, 'player', target, navigation,
  );
  let secondDestination = physics.characterCollisionSystem.getApproachDestination(
    second.registration, 'player', target, navigation,
  );
  const personalSpace = first.registration.radius + second.registration.radius + 0.2;
  assert.ok(firstDestination.distanceTo(secondDestination) >= personalSpace,
    'the second Drone should reserve a separate nearby approach position');
  const stable = physics.characterCollisionSystem.getApproachDestination(
    second.registration, 'player', target, navigation,
  );
  assert.ok(stable.distanceTo(secondDestination) < 1e-8,
    'a valid reservation should remain stable between route refreshes');

  const redirected = physics.characterCollisionSystem.getApproachDestination(
    second.registration, 'player', target, navigation, { forceRefresh: true },
  );
  assert.ok(redirected.distanceTo(secondDestination) > personalSpace,
    'a persistently blocked reservation should shift to a nearby local alternative');
  secondDestination = redirected;

  first.registration.framePosition.set(secondDestination.x, 0.45, secondDestination.z);
  const replacement = physics.characterCollisionSystem.getApproachDestination(
    second.registration, 'player', target, navigation,
  );
  assert.ok(replacement.distanceTo(secondDestination) > personalSpace,
    'a physically occupied reservation should be replaced');
  physics.characterCollisionSystem.unregister(first.registration);
  assert.equal(physics.characterCollisionSystem.characters.has(first.registration.id), false,
    'unregistering a character releases its destination reservation');
  t.after(() => { physics.characterCollisionSystem.clear(); physics.world.free(); physics._eventQueue.free(); });
});

test('search destinations use the existing shared reservation availability and release APIs', async t => {
  const physics = await makePhysics();
  t.after(() => { physics.world?.free(); physics._eventQueue?.free(); });
  const first = character(physics, 'search-a', new THREE.Vector3(0, 0.45, 0));
  const second = character(physics, 'search-b', new THREE.Vector3(5, 0.45, 0));
  const system = physics.characterCollisionSystem;
  const target = new THREE.Vector3(0, 0, 0);
  const reserved = new THREE.Vector3(3, 0, 0);
  assert.equal(system.reserveApproachPosition(first.registration, target, reserved), true);
  assert.deepEqual(first.registration.approachPosition.toArray(), reserved.toArray());
  assert.equal(system.isApproachPositionAvailable(second.registration, new THREE.Vector3(3.5, 0, 0)), false,
    'another Drone should reject a search destination within reserved character clearance');
  assert.equal(system.isApproachPositionAvailable(second.registration, new THREE.Vector3(6, 0, 0)), true);
  system.releaseApproachDestination(first.registration);
  assert.equal(system.isApproachPositionAvailable(second.registration, new THREE.Vector3(3.5, 0, 0)), true,
    'reacquisition or pursuit expiration should free the Search reservation');
});

test('shared approach scoring avoids long NavMesh detours with bounded route checks', async t => {
  const physics = await makePhysics();
  const actor = character(physics, 'route-aware-chaser', { x: 3.5, y: 0.45, z: 0 });
  const peer = character(physics, 'route-peer', { x: 20, y: 0.45, z: 20 });
  const target = new THREE.Vector3(0, 0, 0);
  let routeChecks = 0;
  const navigation = {
    getSurfaceHeightAtXZ() { return { height: 0 }; },
    isPositionNavigable() { return true; },
    findPath(start, end) {
      routeChecks++;
      return end.x > 0
        ? [start.clone(), new THREE.Vector3(start.x, 0, 100), end.clone()]
        : [start.clone(), end.clone()];
    },
  };
  physics.characterCollisionSystem.setTarget(actor.registration, 'player');
  physics.characterCollisionSystem.setTarget(peer.registration, 'player');
  const destination = physics.characterCollisionSystem.getApproachDestination(
    actor.registration, 'player', target, navigation,
  );
  t.after(() => { physics.characterCollisionSystem.clear(); physics.world.free(); physics._eventQueue.free(); });

  assert.ok(destination.x < 0,
    'a slightly farther candidate should win when the nearer side requires a long route');
  assert.ok(routeChecks > 0 && routeChecks <= 8,
    `route candidate evaluation should stay bounded (checked ${routeChecks})`);
});

test('shared target approach destinations stay on the NavMesh and spread for 2, 5, and 10 chasers', async t => {
  const physics = await makePhysics();
  const groups = [2, 5, 10].map((count, groupIndex) => {
    const targetX = groupIndex * 30;
    return {
      count,
      target: { x: targetX, y: 0, z: 0 },
      actors: Array.from({ length: count }, (_, index) => {
        const angle = index * Math.PI * 2 / count;
        return character(physics, `chaser-${count}-${index}`, {
          x: targetX + Math.cos(angle) * 3.5,
          y: 0.45,
          z: Math.sin(angle) * 3.5,
        });
      }),
    };
  });
  const navigation = {
    getSurfaceHeightAtXZ() { return { height: 0 }; },
    isPositionNavigable() { return true; },
  };
  physics.characterCollisionSystem.beginFrame();
  t.after(() => { physics.characterCollisionSystem.clear(); physics.world.free(); physics._eventQueue.free(); });

  for (const group of groups) {
    const targetKey = `player-${group.count}`;
    for (const actor of group.actors) physics.characterCollisionSystem.setTarget(actor.registration, targetKey);
    const destinations = group.actors.map(actor => physics.characterCollisionSystem.getApproachDestination(
      actor.registration,
      targetKey,
      group.target,
      navigation,
      { preferredDistance: 3, resumeDistance: 4 },
    ));
    for (const destination of destinations) {
      const radius = Math.hypot(destination.x - group.target.x, destination.z - group.target.z);
      assert.ok(radius >= 3.1 && radius <= 3.9, `${group.count} chasers: approach distance ${radius} left the preferred/resume band`);
      assert.equal(navigation.isPositionNavigable(destination), true);
    }
    let closestSeparation = Infinity;
    for (let first = 0; first < destinations.length; first++) {
      for (let second = first + 1; second < destinations.length; second++) {
        closestSeparation = Math.min(closestSeparation, destinations[first].distanceTo(destinations[second]));
      }
    }
    const radius = group.actors[0].registration.radius;
    const personalSpace = radius * 2 + Math.min(0.24, radius * 0.65);
    assert.ok(closestSeparation >= personalSpace - 0.01,
      `${group.count} approach points clustered at ${closestSeparation} units (need about ${personalSpace})`);
  }
});
