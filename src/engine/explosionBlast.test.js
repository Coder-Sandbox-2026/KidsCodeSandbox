import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { applyExplosionBlast, applyRadialImpact } from './explosionBlast.js';

function droneAt(x, controller) {
  const body = {
    handle: `drone-${x}`,
    translation: () => ({ x, y: 0, z: 0 }),
    mass: () => 10,
    isDynamic: () => true,
    applyImpulse: () => {},
  };
  controller.collisionInfo = { body };
  return { controller };
}

test('explosions affect only drones inside the radius with distance-scaled impulses', () => {
  const calls = [];
  const inside = droneAt(1, { config: { injuredMass: 25 }, triggerInjuredFall: impulse => calls.push(impulse) });
  const farther = droneAt(4, { config: { injuredMass: 25 }, triggerInjuredFall: impulse => calls.push(impulse) });
  const outside = droneAt(6, { config: { injuredMass: 25 }, triggerInjuredFall: () => calls.push('outside') });
  applyExplosionBlast({ level: { drones: [inside, farther, outside] }, physics: { bodies: new Map() } }, new THREE.Vector3(), 5);
  assert.equal(calls.length, 2);
  assert.ok(calls[0].linearVelocity.x > calls[1].linearVelocity.x);
  assert.equal(calls.some(call => call === 'outside'), false);
});

test('multiple and already injured drones receive independent additional impulses', () => {
  const calls = [];
  const first = droneAt(-1, { triggerInjuredFall: value => calls.push(value) });
  const second = droneAt(1, { triggerInjuredFall: value => calls.push(value) });
  applyExplosionBlast({ level: { drones: [first, second] }, physics: { bodies: new Map() } }, new THREE.Vector3(), 3);
  assert.equal(calls.length, 2);
  assert.ok(calls.every(call => call.linearVelocity.y > 0));
  assert.ok(calls.every(call => call.angularVelocity));
});

test('grounded targets receive upward lift while airborne vertical motion is preserved', () => {
  const impulses = [];
  const grounded = {
    handle: 'grounded',
    isDynamic: () => true,
    translation: () => ({ x: 2, y: 0, z: 0 }),
    mass: () => 4,
    applyImpulse: impulse => impulses.push(impulse),
  };
  const airborne = {
    handle: 'airborne',
    isDynamic: () => true,
    translation: () => ({ x: 0, y: 2, z: 0 }),
    mass: () => 4,
    applyImpulse: impulse => impulses.push(impulse),
  };
  applyExplosionBlast({ physics: { bodies: new Map([
    ['grounded', { body: grounded }],
    ['airborne', { body: airborne }],
  ]) } }, new THREE.Vector3(), 5);
  assert.ok(impulses[0].y > 0, 'grounded target should lift off the ground');
  assert.ok(impulses[1].y > impulses[0].y, 'airborne vertical response should retain its radial component');
});

test('power scales existing falloff, supports zero, and radius reaches 30', () => {
  const results = [];
  const makeBody = (x, name) => ({
    handle: name,
    isDynamic: () => true,
    translation: () => ({ x, y: 0, z: 0 }),
    mass: () => 1,
    applyImpulse: impulse => results.push({ name, impulse }),
  });
  const noPower = makeBody(1, 'zero');
  applyExplosionBlast({ physics: { bodies: new Map([['zero', { body: noPower }]]) } }, new THREE.Vector3(), 3, 0);
  assert.equal(results.length, 0);

  const weak = makeBody(1, 'weak');
  const strong = makeBody(1, 'strong');
  const far = makeBody(29, 'far');
  const outside = makeBody(31, 'outside');
  applyExplosionBlast({ physics: { bodies: new Map([
    ['weak', { body: weak }],
    ['strong', { body: strong }],
    ['far', { body: far }],
    ['outside', { body: outside }],
  ]) } }, new THREE.Vector3(), 30, 50);
  applyExplosionBlast({ physics: { bodies: new Map([['strong', { body: strong }]]) } }, new THREE.Vector3(), 30, 1000);
  assert.ok(results.some(result => result.name === 'far'));
  assert.equal(results.some(result => result.name === 'outside'), false);
  const weakImpulse = results.find(result => result.name === 'weak');
  const strongImpulses = results.filter(result => result.name === 'strong');
  assert.ok(strongImpulses[1].impulse.x > weakImpulse.impulse.x);
});

test('requested power and radius ranges remain physically valid', () => {
  for (const power of [0, 0.5, 25, 50, 100, 250, 500, 1000]) {
    let applied = 0;
    const body = {
      handle: `power-${power}`,
      isDynamic: () => true,
      translation: () => ({ x: 0.5, y: 0, z: 0 }),
      mass: () => 1,
      applyImpulse: impulse => {
        applied++;
        assert.ok(Number.isFinite(impulse.x) && Number.isFinite(impulse.y) && Number.isFinite(impulse.z));
      },
    };
    applyExplosionBlast({ physics: { bodies: new Map([[body.handle, { body }]]) } }, new THREE.Vector3(), 3, power);
    assert.equal(applied, power === 0 ? 0 : 1);
  }

  for (const radius of [3, 10, 20, 30]) {
    let applied = 0;
    const body = {
      handle: `radius-${radius}`,
      isDynamic: () => true,
      translation: () => ({ x: radius - 0.01, y: 0, z: 0 }),
      mass: () => 1,
      applyImpulse: () => { applied++; },
    };
    applyExplosionBlast({ physics: { bodies: new Map([[body.handle, { body }]]) } }, new THREE.Vector3(), radius, 100);
    assert.equal(applied, 1);
  }
});

test('ThunderBolt half-ellipsoid eligibility includes ground-level targets and excludes below and high targets', () => {
  const applied = [];
  const positions = [
    ['ground', { x: 4, y: 0, z: 0 }],
    ['inside', { x: 3, y: 1, z: 0 }],
    ['top', { x: 0, y: 2, z: 0 }],
    ['outside-height', { x: 0, y: 2.01, z: 0 }],
    ['below-ground', { x: 0, y: -0.01, z: 0 }],
    ['outside-horizontal', { x: 5.01, y: 0, z: 0 }],
  ];
  const bodies = new Map(positions.map(([name, position]) => {
    const body = {
      handle: name,
      isDynamic: () => true,
      translation: () => position,
      mass: () => 1,
      applyImpulse: () => applied.push(name),
    };
    return [name, { body }];
  }));
  applyRadialImpact({ physics: { bodies } }, new THREE.Vector3(), {
    radius: 5,
    impactHeight: 2,
    baseKick: 10,
    horizontalMultiplier: 0.5,
    minimumUpwardMultiplier: 0.8,
    distanceFalloff: 0.5,
  }, 100);
  assert.deepEqual(applied.sort(), ['ground', 'inside', 'top']);
});
