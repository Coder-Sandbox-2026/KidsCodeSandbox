import test from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { PhysicsManager } from './PhysicsManager.js';
import { resolveThunderBoltGroundPosition } from './thunderBoltGroundPlacement.js';

test('ThunderBolt snapping accepts standalone stage colliders and skips student bodies and sensors', async () => {
  await RAPIER.init();
  const physics = new PhysicsManager();
  physics.RAPIER = RAPIER;
  physics.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });

  const addStagePlatform = y => {
    const body = physics.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, y, 0));
    physics.world.createCollider(RAPIER.ColliderDesc.cuboid(1, 0.1, 1), body);
  };
  // DefaultLevel uses standalone colliders for its floor; these have no parent body.
  physics.world.createCollider(RAPIER.ColliderDesc.cuboid(20, 0.1, 20).setTranslation(0, 0, 0));
  addStagePlatform(3);
  const dynamic = physics.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 4, 0));
  physics.world.createCollider(RAPIER.ColliderDesc.cuboid(1, 0.5, 1), dynamic);
  const sensorBody = physics.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, 5, 0));
  physics.world.createCollider(RAPIER.ColliderDesc.cuboid(2, 0.1, 2).setSensor(true), sensorBody);
  physics.world.step();

  for (const y of [3, 5, 10]) {
    const resolved = resolveThunderBoltGroundPosition(physics, { x: 8, y, z: 0 });
    assert.ok(Math.abs(resolved.y - 0.11) < 1e-4, `requested Y=${y} resolves to the same floor`);
  }

  const snapped = resolveThunderBoltGroundPosition(physics, { x: 0.5, y: 5, z: -0.5 });
  assert.equal(snapped.x, 0.5);
  assert.equal(snapped.z, -0.5);
  assert.ok(Math.abs(snapped.y - 3.11) < 1e-4);

  const missed = resolveThunderBoltGroundPosition(physics, { x: 30, y: 5, z: 30 });
  assert.equal(missed.x, 30);
  assert.equal(missed.y, 5);
  assert.equal(missed.z, 30);
  physics.world.free();
});
