import test from 'node:test';
import assert from 'node:assert/strict';
import { TornadoPhysicsManager } from './TornadoPhysics.js';

function makeFixture(stage = 'attracting') {
  const manager = new TornadoPhysicsManager({ physics: {} });
  const control = {
    velocity: { y: 0 },
    knockbackVelocity: { x: 0, z: 0 },
    tornadoVelocity: { x: 0, z: 0 },
    externalMovementAuthority: 1,
    setExternalMovementAuthority(value) { this.externalMovementAuthority = value; },
    addExternalAcceleration(acc, dt, options) {
      this.lastAcceleration = { ...acc };
      this.lastOptions = options;
      this.tornadoVelocity.x += acc.x * dt;
      this.tornadoVelocity.z += acc.z * dt;
      this.velocity.y += acc.y * dt;
    },
    addTornadoVelocity(value) {
      this.tornadoVelocity.x += value.x;
      this.tornadoVelocity.z += value.z;
      this.velocity.y += value.y;
    },
    addKnockback(value) {
      this.knockbackVelocity.x += value.x;
      this.knockbackVelocity.z += value.z;
      this.velocity.y += value.y;
    },
    grounded: true,
    isGrounded() { return this.grounded; },
  };
  const player = {
    body: { translation: () => ({ x: 1, y: 0, z: 0 }) },
    collider: { mass: () => 70 },
    movementController: control,
    isGrounded: () => control.grounded,
  };
  const field = {
    active: true,
    physicallyStopped: false,
    position: { x: 0, y: 0, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    outerRadius: 6, pickupRadius: 3, innerRadius: 1.2, radius: 1, height: 10,
    powerScale: 1,
    lifecycle: { strength: 1, lift: 1, canCapture: true },
    visualRecord: { id: 'test-tornado' },
    effect: { object3D: { visible: true }, playing: true, state: 'SUSTAINED', config: { rotationDirection: 1 } },
  };
  const interaction = {
    object: player, owner: field, stage, randomDuration: 0.5,
    circulationDuration: 2, circulationElapsed: 0, obstructionElapsed: 0,
    obstructedElapsed: 0, obstructed: false, randomX: 0.5, randomY: 0.2, randomZ: -0.3,
    cooldownUntil: 0, movementAuthority: 1,
  };
  manager.engine = { physics: {}, player };
  manager.time = 1;
  manager.interactions.set(player, interaction);
  return { manager, player, field, interaction, control };
}

test('Player attraction feeds bounded controller movement without torque', () => {
  const { manager, player, field, interaction, control } = makeFixture();
  player.body.translation = () => ({ x: 1, y: 0.8, z: 0 });
  control.velocity.y = 1;
  const counts = { attractedObjects: 0, capturedObjects: 0, circulatingObjects: 0, objects: [] };
  manager._updatePlayerInteraction(1 / 60, [field], counts);

  assert.ok(control.lastAcceleration.y > 0);
  assert.equal(control.lastOptions.suppressGroundAdhesion, true);
  assert.ok(control.externalMovementAuthority < 1);
  assert.equal(interaction.stage, 'circulating');
  assert.equal(interaction.lastTorqueMagnitude, 0);
  assert.equal(counts.capturedObjects, 1);
  assert.deepEqual(player.body.rotation, undefined);
});

test('circulation contributes smooth orbit, lift, and captured input authority', () => {
  const { manager, player, field, interaction, control } = makeFixture('circulating');
  interaction.circulationElapsed = 0.5;
  let observedLift = false;
  for (let frame = 0; frame < 60; frame++) {
    manager._updatePlayerInteraction(1 / 60, [field], null);
    observedLift ||= control.lastAcceleration.y > 0;
  }

  assert.ok(observedLift);
  assert.ok(control.velocity.y > 0);
  assert.ok(Math.hypot(control.lastAcceleration.x, control.lastAcceleration.z) > 0);
  assert.ok(control.externalMovementAuthority <= 0.3);
  assert.equal(interaction.lastTorqueMagnitude, 0);
  assert.equal(manager.interactions.get(player), interaction);
});

test('ejection preserves prior movement and starts the shared recapture cooldown', () => {
  const { manager, player, field, interaction, control } = makeFixture('circulating');
  control.tornadoVelocity.x = 3;
  control.velocity.y = 2;
  interaction.circulationElapsed = interaction.circulationDuration;
  manager._updatePlayerInteraction(1 / 60, [field], null);

  assert.ok(control.tornadoVelocity.x > 3);
  assert.ok(control.velocity.y > 2);
  assert.equal(control.externalMovementAuthority, 1);
  assert.equal(control.knockbackVelocity.x, 0);
  assert.equal(interaction.stage, 'cooldown');
  assert.equal(interaction.owner, null);
  assert.equal(interaction.cooldownUntil, manager.time + manager.config.recaptureCooldown);
});
