import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DRONE_DETECTION_STATES } from './PlayerDetection.js';
import { DroneLaserSystem } from './DroneLaserSystem.js';

class FakeRay {
  constructor(origin, dir) {
    this.origin = { x: origin.x, y: origin.y, z: origin.z };
    this.dir = { x: dir.x, y: dir.y, z: dir.z };
  }
}

function makeHarness({ visible = true, hit = null, lineOfSight = true, config } = {}) {
  const playerBody = {
    handle: 22,
    isDynamic: () => false,
    mass: () => 70,
  };
  const playerCollider = {
    handle: 23,
    parent: () => playerBody,
    shape: { halfHeight: 0.55, radius: 0.35 },
  };
  const knockbacks = [];
  const player = {
    body: playerBody,
    collider: playerCollider,
    movementController: { addKnockback: value => knockbacks.push(value) },
  };
  const casts = { ray: 0, shape: 0 };
  const physics = {
    RAPIER: {
      Ray: FakeRay,
      QueryFilterFlags: { EXCLUDE_SENSORS: 1 },
      ColliderDesc: { ball: radius => ({ shape: { radius } }) },
    },
    world: {
      castRay() {
        casts.ray++;
        return lineOfSight ? null : { collider: { handle: 99 }, timeOfImpact: 2 };
      },
      castShape() {
        casts.shape++;
        return hit ? { collider: playerCollider, time_of_impact: 0.1 } : null;
      },
    },
    meshFromColliderHandle: () => null,
  };
  const aim = new THREE.Vector3(1, 2, 13);
  let matrixUpdated = false;
  const controller = {
    valid: true,
    studentCreated: false,
    config: { playerDetectionEnabled: true, detectionRange: 20, detectionHorizontalFOV: 90, detectionVerticalFOV: 60 },
    root: { updateMatrixWorld: () => { matrixUpdated = true; } },
    collisionInfo: { body: { handle: 11 }, collider: { handle: 12 } },
    headTracking: {
      enabled: true,
      getMuzzleWorldPose(position, direction) {
        assert.equal(matrixUpdated, true, 'world matrix was updated before reading muzzle pose');
        position.set(1, 2, 3);
        direction.set(0, 0, 1);
        return true;
      },
    },
    detection: {
      detectionState: DRONE_DETECTION_STATES.DETECTED,
      visibleRatio: visible ? 1 : 0.1,
      config: { detectionMinimumVisibleRatio: 0.4 },
      getTargetAimPosition(_player, target) { return target.copy(aim); },
      checkTargetVisibility: () => visible,
    },
    _isInjuredState: () => false,
  };
  const engine = {
    scene: new THREE.Scene(),
    physics,
    player,
    level: { drones: [{ controller }] },
  };
  const system = new DroneLaserSystem(engine, config);
  return { system, engine, controller, player, knockbacks, casts, aim };
}

function assertEveryPoolHasCount(system, expectedCount) {
  const pools = system.getPoolDiagnostics();
  assert.ok(Object.keys(pools).length > 0);
  for (const pool of Object.values(pools)) {
    assert.equal(pool.renderedInstances, expectedCount, `${pool.componentName} rendered count`);
  }
}

function assertEveryPoolInactive(system) {
  for (const pool of Object.values(system.getPoolDiagnostics())) {
    assert.equal(pool.activeEffectCount, 0, `${pool.componentName} active effect count`);
    assert.equal(pool.renderedInstances, 0, `${pool.componentName} rendered count`);
  }
}

test('fires along the articulated muzzle direction and uses pooled glowing instances', () => {
  const h = makeHarness();
  h.system.update(0);
  const projectile = h.system.projectiles.find(item => item.active);
  assert.ok(projectile);
  assert.deepEqual(projectile.position.toArray(), [1, 2, 3]);
  assert.deepEqual(projectile.direction.toArray(), [0, 0, 1]);
  assert.equal(h.system.flashes.some(item => item.active), true);
  assert.ok(h.system._projectileMesh.count > 0);
  h.system.dispose();
});

test('all prewarmed laser pools begin inactive and activation synchronizes their render counts', () => {
  const h = makeHarness();
  for (const pool of Object.values(h.system.getPoolDiagnostics())) {
    assert.ok(pool.allocatedCapacity > 0);
    assert.equal(pool.meshVisible, true);
    assert.equal(pool.activeEffectCount, 0);
    assert.equal(pool.activeInstances, 0);
    assert.equal(pool.renderedInstances, 0);
  }
  h.engine.level.drones = [];
  h.system.update(1);
  assertEveryPoolInactive(h.system);
  h.engine.level.drones = [{ controller: h.controller }];
  h.system.update(0);
  assert.ok(Object.values(h.system.getPoolDiagnostics()).some(pool => pool.renderedInstances > 0));
  const diagnostics = h.system.getPoolDiagnostics();
  assert.equal(diagnostics.DroneLaserProjectiles.activeEffectCount, 1);
  assert.equal(diagnostics.DroneLaserProjectiles.renderedInstances, 1);
  assert.equal(diagnostics.DroneLaserMuzzleSparks.activeEffectCount, 8);
  assert.equal(diagnostics.DroneLaserMuzzleSparks.renderedInstances, 8);
  h.system._spawnImpact(new THREE.Vector3(4, 5, 6));
  h.system.update(0);
  assert.equal(h.system.getPoolDiagnostics().DroneLaserImpactSparks.activeEffectCount, 1);
  assert.equal(h.system.getPoolDiagnostics().DroneLaserImpactSparks.renderedInstances,
    h.system.config.impactSparksPerHit);
  h.engine.level.drones = [];
  h.system.update(1.5);
  assertEveryPoolInactive(h.system);
  h.system.dispose();
});

test('custom projectile shaders apply instanced transforms and use camera-relative soft falloffs', () => {
  const h = makeHarness();
  const shaders = [
    h.system._envelopeMaterial.vertexShader,
    h.system._projectileHaloMaterial.vertexShader,
    h.system._projectileTrailMaterial.vertexShader,
  ];
  for (const shader of shaders) assert.match(shader, /modelViewMatrix\s*\*\s*instanceMatrix/);
  assert.match(h.system._projectileHaloMaterial.vertexShader, /centerView\s*=\s*modelViewMatrix\s*\*\s*instanceMatrix/);
  assert.match(h.system._projectileHaloMaterial.fragmentShader, /length\(vBillboardCoord\)/);
  assert.match(h.system._projectileTrailMaterial.vertexShader, /instanceMatrix\s*\*\s*vec4\(position/);
  assert.match(h.system._projectileTrailMaterial.fragmentShader, /smoothstep\(0\.0,\s*0\.32,\s*along\)/);
  assert.doesNotMatch(h.system._projectileTrailMaterial.fragmentShader, /vUv\.x/);
  assert.doesNotMatch(h.system._projectileTrailMaterial.fragmentShader, /smoothstep\(1\.0,\s*0\.0/);
  assert.equal(h.system._projectileMesh.material, h.system._envelopeMaterial);
  assert.equal(h.system._envelopeMaterial.transparent, true);
  assert.equal(h.system._envelopeMaterial.depthWrite, false);
  assert.equal(h.system._envelopeMaterial.side, THREE.FrontSide);
  assert.equal(h.system._projectileHaloMaterial.side, THREE.FrontSide);
  h.system.dispose();
});

test('multiple projectiles retain distinct positions, orientations, trail alignment, and inactive pool gaps', () => {
  const h = makeHarness();
  const first = h.system.projectiles[0];
  first.active = true;
  first.position.set(7, 2, 5);
  first.direction.set(0, 0, 1);
  first.visualPhase = 0;
  const third = h.system.projectiles[2];
  third.active = true;
  third.position.set(-3, 8, 11);
  third.direction.set(1, 0, 0);
  third.visualPhase = 0;
  h.system._writeProjectileVisuals(0, first);
  h.system._writeProjectileVisuals(2, third);
  h.system._syncPoolRenderCounts();

  const transforms = (mesh, index) => {
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    mesh.getMatrixAt(index, matrix);
    matrix.decompose(position, quaternion, scale);
    return { position, quaternion, scale };
  };
  const coreAtFirst = transforms(h.system._projectileCoreMesh, 0);
  const coreAtThird = transforms(h.system._projectileCoreMesh, 2);
  assert.deepEqual(coreAtFirst.position.toArray(), [7, 2, 5]);
  assert.deepEqual(coreAtThird.position.toArray(), [-3, 8, 11]);
  assert.ok(new THREE.Vector3(0, 0, 1).applyQuaternion(coreAtThird.quaternion).distanceTo(new THREE.Vector3(1, 0, 0)) < 1e-6);

  const trail = transforms(h.system._projectileTrailMesh, 2);
  const trailForward = new THREE.Vector3(0, 0, 1).applyQuaternion(trail.quaternion);
  const wideEnd = trail.position.clone().addScaledVector(trailForward, trail.scale.z / 2);
  const narrowEnd = trail.position.clone().addScaledVector(trailForward, -trail.scale.z / 2);
  assert.ok(Math.abs(trail.scale.z - h.system.config.trailLength) < 1e-6, 'trail length is on the rotated cylinder Z axis');
  assert.ok(wideEnd.distanceTo(new THREE.Vector3(-3, 8, 11).addScaledVector(third.direction,
    -h.system.config.visualLength / 2 + h.system.config.envelopeDiameter * 0.12)) < 1e-6);
  assert.ok(narrowEnd.distanceTo(wideEnd.clone().addScaledVector(third.direction, -h.system.config.trailLength)) < 1e-6);
  const trailGeometry = h.system._projectileTrailGeometry;
  const positions = trailGeometry.getAttribute('position');
  const uvs = trailGeometry.getAttribute('uv');
  let widestForwardZ = -Infinity;
  let narrowestRearZ = Infinity;
  for (let vertex = 0; vertex < positions.count; vertex++) {
    if (uvs.getY(vertex) === 1) widestForwardZ = Math.max(widestForwardZ, positions.getZ(vertex));
    if (uvs.getY(vertex) === 0) narrowestRearZ = Math.min(narrowestRearZ, positions.getZ(vertex));
  }
  assert.ok(widestForwardZ > 0 && narrowestRearZ < 0, 'wide uv=1 end faces forward and narrow uv=0 end faces backward');

  const hiddenMatrix = new THREE.Matrix4();
  h.system._projectileCoreMesh.getMatrixAt(1, hiddenMatrix);
  assert.equal(h.system._projectileCoreMesh.count, 3, 'highest active slot determines submitted instance count');
  assert.equal(hiddenMatrix.elements[13], -10000);
  assert.ok(hiddenMatrix.elements.slice(0, 12).every(value => value === 0));
  const diagnostic = h.system.getPoolDiagnostics().DroneLaserProjectileCores;
  assert.equal(diagnostic.activeEffectCount, 2);
  assert.equal(diagnostic.activeInstances, 2);
  assert.equal(diagnostic.submittedInstances, 3);
  assert.equal(diagnostic.inactiveSubmittedSlots, 1);
  h.system.dispose();
});

test('direction normalization is safe for velocity vectors and zero length directions', () => {
  const h = makeHarness();
  const matrix = new THREE.Matrix4();
  h.system._writeInstance(h.system._projectileCoreMesh, 0, new THREE.Vector3(1, 2, 3), new THREE.Vector3(0, 0, 9), 1, 1, 2);
  h.system._projectileCoreMesh.getMatrixAt(0, matrix);
  let direction = new THREE.Vector3(0, 0, 1).applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(matrix));
  assert.ok(direction.distanceTo(new THREE.Vector3(0, 0, 1)) < 1e-6);
  h.system._writeInstance(h.system._projectileCoreMesh, 0, new THREE.Vector3(1, 2, 3), new THREE.Vector3(), 1, 1, 2);
  h.system._projectileCoreMesh.getMatrixAt(0, matrix);
  direction = new THREE.Vector3(0, 0, 1).applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(matrix));
  assert.ok(direction.distanceTo(new THREE.Vector3(0, 0, 1)) < 1e-6);
  h.system.dispose();
});

test('stationary diagnostic projectile reports world transforms without motion or collision and clears cleanly', () => {
  const h = makeHarness();
  const result = h.system.showVisualTestProjectile([40, 20, -10], [-4, 0, 0]);
  assert.equal(result.ok, true);
  assert.deepEqual(result.worldPosition, [40, 20, -10]);
  assert.equal(result.diagnostic, true);
  assert.equal(h.system.projectiles.some(projectile => projectile.active), false);
  h.engine.level.drones = [];
  const before = h.system.getProjectileVisualDiagnostics().visualTest;
  h.system.update(0.5);
  const after = h.system.getProjectileVisualDiagnostics().visualTest;
  assert.deepEqual(after.worldPosition, before.worldPosition);
  assert.equal(h.casts.shape, 0);
  assert.equal(h.casts.ray, 0);
  assert.equal(h.system.clearVisualTestProjectile(), true);
  assert.equal(h.system.getProjectileVisualDiagnostics().visualTest, null);
  assertEveryPoolInactive(h.system);
  h.system.dispose();
});

test('repeated firing reuses pool slots and clear models a level transition', () => {
  const h = makeHarness();
  h.system.config.shotIntervalSeconds = 0.2;
  h.system.config.projectileLifetimeSeconds = 10;
  for (let frame = 0; frame < 8; frame++) h.system.update(0.1);
  assert.equal(h.system.projectiles.filter(projectile => projectile.active).length, 4);
  assert.equal(h.system.getPoolDiagnostics().DroneLaserProjectiles.activeInstances, 4);
  h.system.clear();
  assertEveryPoolInactive(h.system);
  h.system.update(0.05);
  assert.equal(h.system.projectiles.filter(projectile => projectile.active).length, 0, 'level clear removes every in-flight projectile');
  h.system.update(0.06);
  assert.equal(h.system.projectiles.filter(projectile => projectile.active).length, 1, 'firing resumes when the existing shot interval elapses');
  h.system.dispose();
});

test('clear immediately resets all active effects, retains capacities, and permits later projectiles', () => {
  const h = makeHarness();
  h.system.update(0);
  h.system._spawnImpact(new THREE.Vector3(0, 0, 0));
  h.system.update(0);
  const poolResources = h.system._allPoolMeshes().map(mesh => ({
    name: mesh.name,
    capacity: mesh.userData.allocatedCapacity,
    mesh,
    geometry: mesh.geometry,
    material: mesh.material,
    instanceMatrix: mesh.instanceMatrix,
  }));
  assert.ok(h.system.projectiles.some(projectile => projectile.active));
  assert.ok(h.system.flashes.some(flash => flash.active));
  assert.ok(h.system._muzzleSparks.some(spark => spark.active));
  assert.ok(h.system.impacts.some(impact => impact.active));
  assert.ok(Object.values(h.system.getPoolDiagnostics()).every(pool => pool.renderedInstances > 0));
  h.system._showPlayerDamageFlash();

  h.system.clear();
  assertEveryPoolInactive(h.system);
  assert.equal(h.system._damageOverlay, null);
  assert.equal(h.system._damageFlashElapsed, Infinity);
  assert.equal(h.system._queryProjectile, null);
  for (const pool of poolResources) {
    const mesh = h.system._allPoolMeshes().find(item => item.name === pool.name);
    assert.equal(mesh.userData.allocatedCapacity, pool.capacity);
    assert.equal(mesh, pool.mesh);
    assert.equal(mesh.geometry, pool.geometry);
    assert.equal(mesh.material, pool.material);
    assert.equal(mesh.instanceMatrix, pool.instanceMatrix);
    assert.equal(mesh.parent, h.engine.scene);
  }

  h.system.clear();
  assertEveryPoolInactive(h.system);

  h.engine.level.drones = [];
  h.system.update(0.05);
  h.system.update(0.2);
  assertEveryPoolInactive(h.system);

  h.system.update(1.15);
  assertEveryPoolInactive(h.system);
  h.engine.level.drones = [{ controller: h.controller }];
  h.system.update(0.01);
  const projectile = h.system.projectiles.find(item => item.active);
  assert.ok(projectile, 'a new projectile can be activated after clear');
  assert.deepEqual(projectile.previous.toArray(), [1, 2, 3]);
  assert.ok(h.system.getPoolDiagnostics().DroneLaserProjectiles.renderedInstances > 0);
  h.system.dispose();
  assert.ok(h.system._allPoolMeshes().every(mesh => mesh.parent === null && mesh.count === 0));
});

test('natural expiration clears projectile, muzzle flash, muzzle spark, and impact pools', () => {
  const h = makeHarness();
  h.system.config.projectileLifetimeSeconds = 0.05;
  h.system.config.muzzleFlashSeconds = 0.05;
  h.system.config.impactEffectSeconds = 0.05;
  h.system.update(0);
  h.system._spawnImpact(new THREE.Vector3(1, 2, 3));
  for (const spark of h.system._muzzleSparks) spark.lifetime = 0.05;
  h.system.update(0);
  assert.ok(Object.values(h.system.getPoolDiagnostics()).some(pool => pool.renderedInstances > 0));

  h.engine.level.drones = [];
  h.system.update(0.06);
  assertEveryPoolInactive(h.system);
  h.system.dispose();
});

test('expired muzzle flash slots hide every layer while later slots remain active', () => {
  const h = makeHarness();
  h.system._muzzlePosition.set(1, 2, 3);
  h.system._forward.set(0, 0, 1);
  h.system._spawnMuzzleFlash();
  h.system._updateFlashes(0);
  h.system.flashes[0].age = h.system.config.muzzleFlashSeconds - 0.01;
  h.system._spawnMuzzleFlash();
  h.system._updateFlashes(0.02);
  h.system._syncPoolRenderCounts();

  for (const mesh of h.system._muzzleFlashVisualMeshes()) {
    assert.equal(mesh.count, 2, `${mesh.name} includes the still active later slot`);
    const matrix = new THREE.Matrix4();
    mesh.getMatrixAt(0, matrix);
    assert.ok(matrix.elements.slice(0, 12).every(value => value === 0), `${mesh.name} recycled slot has zero scale`);
    assert.equal(matrix.elements[13], -10000, `${mesh.name} recycled slot uses the hidden sentinel`);
  }
  assert.equal(h.system.flashes[0].active, false);
  assert.equal(h.system.flashes[1].active, true);
  h.system.dispose();
});

test('a legitimate projectile at world origin remains visible in its pooled instance', () => {
  const h = makeHarness();
  h.system._muzzlePosition.set(0, 0, 0);
  h.system._forward.set(0, 0, 1);
  assert.equal(h.system._spawnProjectile(h.controller), true);
  assert.equal(h.system._projectileMesh.count, 1);
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  h.system._projectileMesh.getMatrixAt(0, matrix);
  matrix.decompose(position, quaternion, scale);
  assert.deepEqual(position.toArray(), [0, 0, 0]);
  assert.ok(scale.lengthSq() > 0, 'world origin is not used as the hidden-instance sentinel');
  h.system.dispose();
});

test('detection hysteresis and pursuit memory do not authorize a shot at a hidden target', () => {
  const h = makeHarness({ visible: false });
  h.controller.detection.detectionState = DRONE_DETECTION_STATES.DETECTED;
  h.system.update(1 / 60);
  assert.equal(h.system.projectiles.some(item => item.active), false);

  h.controller.studentCreated = true;
  h.controller.studentBehavior = { attack: true, chase: true, capture: false };
  h.controller.studentMode = 'SEARCH';
  h.controller.studentTargetVisible = false;
  h.controller.detection.visibleRatio = 1;
  h.system.update(0.2);
  assert.equal(h.system.projectiles.some(item => item.active), false);
  h.system.dispose();
});

test('blocked firing line prevents a shot', () => {
  const h = makeHarness({ lineOfSight: false });
  h.system.update(1 / 60);
  assert.equal(h.casts.ray, 1);
  assert.equal(h.system.projectiles.some(item => item.active), false);
  h.system.dispose();
});

test('swept projectile collision knocks back the player and emits pooled impact sparks', () => {
  const h = makeHarness({ hit: true });
  h.system.update(0.02);
  assert.equal(h.casts.shape, 1);
  assert.equal(h.knockbacks.length, 1);
  assert.ok(h.knockbacks[0].z > 0);
  assert.ok(h.knockbacks[0].y > 0);
  assert.equal(h.system.projectiles.some(item => item.active), false);
  assert.equal(h.system.impacts.some(item => item.active), true);
  h.system.dispose();
});

test('dynamic objects receive full knockback while NPC actors receive reduced knockback', () => {
  const h = makeHarness();
  const impulses = [];
  const makeBody = handle => ({
    handle,
    isDynamic: () => true,
    mass: () => 4,
    applyImpulseAtPoint: (impulse, point) => impulses.push({ impulse, point }),
  });
  const normalBody = makeBody(40);
  const npcBody = makeBody(41);
  const normalCollider = { handle: 42, parent: () => normalBody };
  const npcCollider = { handle: 43, parent: () => npcBody };
  h.engine.physics.actorFromColliderHandle = handle => handle === 43 ? { isNPC: true } : null;
  const projectile = { direction: new THREE.Vector3(0, 0, 1), shooter: h.controller };
  const impactPoint = new THREE.Vector3(1, 2, 3);
  h.system._applyHit(projectile, normalCollider, impactPoint);
  h.system._applyHit(projectile, npcCollider, impactPoint);
  assert.equal(impulses.length, 2);
  assert.ok(impulses[0].impulse.z > impulses[1].impulse.z);
  assert.deepEqual(impulses[0].point, { x: 1, y: 2, z: 3 });
  h.system.dispose();
});

test('uses the camera attachment when a controller lacks the muzzle pose helper', () => {
  const h = makeHarness();
  const root = new THREE.Group();
  const camera = new THREE.Group();
  camera.name = 'drone-camera';
  const eyeGeometry = new THREE.BoxGeometry(0.2, 0.2, 0.2);
  const eye = new THREE.Mesh(eyeGeometry, new THREE.MeshBasicMaterial());
  eye.position.z = 0.5;
  camera.add(eye);
  root.add(camera);
  h.controller.root = root;
  h.controller.headTracking = { enabled: true };
  root.updateMatrixWorld(true);
  const muzzle = h.system._resolveMuzzle(h.controller);
  muzzle.getWorldPosition(h.aim).add(new THREE.Vector3(0, 0, 10));
  h.system.update(0);
  assert.equal(muzzle.parent, camera);
  assert.equal(h.system.projectiles.some(item => item.active), true);
  assert.equal(h.system._resolveMuzzle(h.controller), muzzle, 'fallback hierarchy lookup is cached per controller');
  eyeGeometry.dispose();
  h.system.dispose();
});

test('a model without a camera attachment skips firing instead of throwing', () => {
  const h = makeHarness();
  h.controller.root = new THREE.Group();
  h.controller.headTracking = { enabled: true };
  assert.doesNotThrow(() => h.system.update(1 / 60));
  assert.equal(h.system.projectiles.some(item => item.active), false);
  h.system.dispose();
});

 test('laser hits on drones request horizontal knockback without injury', () => {
  const h = makeHarness();
  const hits = [];
  const target = { collisionInfo: { collider: { handle: 81 }, body: { handle: 82 } },
    applyLaserKnockback: velocity => hits.push(velocity),
    triggerInjuredFall: () => assert.fail('laser must not injure drone') };
  h.system._controllers.push(target);
  h.system._applyHit({ direction: new THREE.Vector3(0, 0.5, 1), shooter: h.controller },
    { handle: 81, parent: () => target.collisionInfo.body }, new THREE.Vector3());
  assert.deepEqual(hits, [{ x: 0, y: 0, z: 1.5 }]);
  h.system.dispose();
});

test('horse laser hits use the horse knockback handler, not point impulse', () => {
  const h = makeHarness();
  const hits = [];
  const body = { handle: 83, isDynamic: () => true,
    applyImpulseAtPoint: () => assert.fail('laser must not apply torque to horse') };
  h.engine.studentHorses = { instances: new Map([[1, { controller: { body,
    applyLaserKnockback: (direction, speed) => hits.push({ direction, speed }) } }]]) };
  const direction = new THREE.Vector3(0, 0, 1);
  h.system._applyHit({ direction, shooter: h.controller },
    { handle: 84, parent: () => body }, new THREE.Vector3());
  assert.equal(hits.length, 1);
  assert.equal(hits[0].speed, 3.5 * 0.35);
  h.system.dispose();
});
