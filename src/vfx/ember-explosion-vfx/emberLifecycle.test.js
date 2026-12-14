import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EmberExplosionEffect } from './index.js';

const texture = () => new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
const textures = Object.fromEntries(['ember', 'emberSoft', 'spark', 'smoke', 'fireNoise', 'noise'].map(name => [name, texture()]));

test('maximum-quality defaults use the centralized reduced baseline', () => {
  const effect = new EmberExplosionEffect({ textures });
  assert.equal(effect.embers.state.count, 90);
  assert.equal(effect.config.embers.maxActive, 90);
  assert.equal(effect.config.embers.spawnRate, 35);
  assert.equal(effect.config.embers.curveOffsetMin, 0.4);
  assert.equal(effect.config.embers.curveOffsetMax, 0.8);
  const oldBaseline = new EmberExplosionEffect({ textures, emberCount: 360, convergenceDuration: 3, embers: { spawnRate: 140 } });
  assert.ok(Math.abs(effect.core.maxEnergy / effect.config.embers.maxActive - oldBaseline.core.maxEnergy / oldBaseline.config.embers.maxActive) < 1e-9);
  oldBaseline.dispose();
  assert.equal(effect.core.sparkCount, 32);
  assert.equal(effect.sparks.count, 210);
  assert.equal(effect.smoke.count, 110);
  assert.equal(effect.core.inner.geometry.getAttribute('position').count, 60 * 3 ** 2);
  assert.equal(effect.core.shell.geometry.getAttribute('position').count, 60 * 4 ** 2);
  assert.equal(effect.fireball.ball.geometry.getAttribute('position').count, 60 * 4 ** 2);
  assert.equal(effect.fireball.innerGlow.geometry.getAttribute('position').count, 60 * 3 ** 2);
  assert.equal(effect.fireball.hotFlash.geometry.getAttribute('position').count, 60 * 3 ** 2);
  assert.equal(effect.embers.mesh, undefined);
  assert.equal(effect.debugger._resources, null);
  assert.equal(effect.billboards.instanced.instanceMatrix.count, 90);
  assert.equal(effect.billboards.instanced.renderOrder, 6);
  assert.equal(effect.billboards.texturedMaterial.depthTest, true);
  assert.equal(effect.billboards.texturedMaterial.depthWrite, false);
  assert.equal(effect.billboards.fallbackMaterial.depthTest, true);
  assert.equal(effect.billboards.fallbackMaterial.depthWrite, false);
  assert.equal(effect.billboards.instanced.onBeforeRender, new THREE.Mesh().onBeforeRender);
  let instanceBufferDisposed = false;
  effect.billboards.instanced.addEventListener('dispose', () => { instanceBufferDisposed = true; });
  effect.dispose();
  assert.equal(instanceBufferDisposed, true);
});

test('disposing an Explosion visual leaves shared cached textures alive for sibling instances', () => {
  let disposalEvents = 0;
  for (const sharedTexture of Object.values(textures)) sharedTexture.addEventListener('dispose', () => { disposalEvents++; });
  const first = new EmberExplosionEffect({ textures });
  const replacement = new EmberExplosionEffect({ textures });
  assert.equal(first.billboards.texturedMaterial.map, textures.ember);
  assert.equal(replacement.billboards.texturedMaterial.map, textures.ember);
  const textureIds = Object.values(textures).map((texture) => texture.uuid);
  first.dispose();
  assert.equal(disposalEvents, 0, 'per-instance geometry/material cleanup must not dispose shared maps');
  assert.deepEqual(Object.values(textures).map((texture) => texture.uuid), textureIds);
  assert.equal(replacement.billboards.texturedMaterial.map, textures.ember);
  assert.equal(textures.ember.source.data.width, 1);
  assert.equal(textures.ember.source.data.height, 1);
  replacement.dispose();
  assert.equal(disposalEvents, 0, 'natural or forced visual disposal does not own the cache textures');
});

test('adaptive quality scales against the baseline and reduces actual particle draw ranges', () => {
  const effect = new EmberExplosionEffect({ textures });
  const fullEnergy = effect.core.maxEnergy;
  effect.setAdaptiveQuality({ explosionMultiplier: 0.5, explosionSmokeMultiplier: 0.5, explosionShockwave: true });
  assert.equal(effect.config.embers.maxActive, 45);
  assert.equal(effect.config.embers.spawnRate, 17.5);
  assert.equal(effect.core.sparkCount, 16);
  assert.equal(effect.core.sparks.geometry.instanceCount, 16);
  assert.equal(effect.sparks.activeLimit, 105);
  assert.equal(effect.sparks.mesh.geometry.instanceCount, 105);
  assert.equal(effect.smoke.activeLimit, 55);
  assert.equal(effect.smoke.mesh.geometry.instanceCount, 55);
  assert.ok(effect.core.maxEnergy < fullEnergy);

  effect.sparks.alive[200] = 1;
  effect.smoke.alive[100] = 1;
  effect.setAdaptiveQuality({ explosionMultiplier: 0.25, explosionSmokeMultiplier: 0.2, explosionShockwave: false });
  assert.equal(effect.config.embers.maxActive, 22);
  assert.equal(effect.config.embers.spawnRate, 8.75);
  assert.equal(effect.core.sparkCount, 8);
  assert.equal(effect.sparks.activeLimit, 52);
  assert.equal(effect.sparks.mesh.geometry.instanceCount, 52);
  assert.equal(effect.sparks.alive[200], 0);
  assert.equal(effect.smoke.activeLimit, 22);
  assert.equal(effect.smoke.mesh.geometry.instanceCount, 22);
  assert.equal(effect.smoke.alive[100], 0);
  assert.equal(effect.shockwave.qualityEnabled, false);

  effect.setAdaptiveQuality({ explosionMultiplier: 1, explosionSmokeMultiplier: 1, explosionShockwave: true });
  assert.equal(effect.config.embers.maxActive, 90);
  assert.equal(effect.sparks.activeLimit, 210);
  assert.equal(effect.smoke.activeLimit, 110);
  effect.dispose();
});

test('billboards compact living particles and face the camera in world orientation', () => {
  const effect = new EmberExplosionEffect({ textures, position: new THREE.Vector3(4, 2, -3), emberCount: 5 });
  effect.start();
  effect.object3D.rotation.set(0.2, 0.6, -0.1);
  const state = effect.embers.state;
  state.alive[1] = 1;
  state.alive[4] = 0.35;
  state.position.set([0, 0, 0, 3, 4, 5, 0, 0, 0, 0, 0, 0, -2, 1, 6]);
  state.color.set([1, 0.5, 0.1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0.2, 0.3, 1]);
  state.size[1] = 0.5;
  state.size[4] = 0.7;
  state.brightness[1] = 1;
  state.brightness[4] = 1;
  const cameraParent = new THREE.Group();
  cameraParent.rotation.set(-0.3, 0.5, 0.2);
  const camera = new THREE.PerspectiveCamera();
  camera.rotation.set(0.1, -0.2, 0.4);
  cameraParent.add(camera);
  cameraParent.updateMatrixWorld(true);

  effect.billboards.update(camera);
  assert.equal(effect.billboards.instanced.count, 2);
  const first = new THREE.Matrix4().fromArray(effect.billboards.instanced.instanceMatrix.array, 0);
  const second = new THREE.Matrix4().fromArray(effect.billboards.instanced.instanceMatrix.array, 16);
  assert.deepEqual(new THREE.Vector3().setFromMatrixPosition(first).toArray(), [3, 4, 5]);
  assert.deepEqual(new THREE.Vector3().setFromMatrixPosition(second).toArray(), [-2, 1, 6]);
  const localBillboardRotation = new THREE.Quaternion();
  first.decompose(new THREE.Vector3(), localBillboardRotation, new THREE.Vector3());
  const worldBillboardRotation = effect.object3D.quaternion.clone().multiply(localBillboardRotation);
  assert.ok(1 - Math.abs(worldBillboardRotation.dot(camera.getWorldQuaternion(new THREE.Quaternion()))) < 1e-6);

  const centerBeforeCameraMove = new THREE.Vector3().setFromMatrixPosition(first);
  camera.position.set(8, -2, 7);
  effect.billboards.update(camera);
  const centerAfterCameraMove = new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(effect.billboards.instanced.instanceMatrix.array, 0));
  assert.deepEqual(centerAfterCameraMove.toArray(), centerBeforeCameraMove.toArray());

  state.alive[1] = 0;
  state.alive[4] = 0;
  effect.billboards.update(camera);
  assert.equal(effect.billboards.instanced.count, 0);
  effect.dispose();
});

test('spawned embers follow distinct three-dimensional Bézier paths', () => {
  const effect = new EmberExplosionEffect({ textures, emberCount: 16 });
  const state = effect.embers.state;
  let curved = 0;
  const planes = new Set();
  for (let index = 0; index < state.count; index++) {
    effect.embers._initEmber(index);
    const offset = index * 3;
    const p0 = new THREE.Vector3().fromArray(state.spawnPosition, offset);
    const p1 = new THREE.Vector3().fromArray(state.controlPoint, offset);
    const crossTrack = new THREE.Vector3().crossVectors(p0, p1).normalize();
    if (crossTrack.lengthSq() > 0.9) planes.add(`${Math.round(crossTrack.x * 10)},${Math.round(crossTrack.y * 10)},${Math.round(crossTrack.z * 10)}`);
    const t = (state.lifetime[index] * 0.5 + 0.001) / state.lifetime[index];
    const progress = t * (0.38 + 0.62 * t);
    const inv = 1 - progress;
    const expected = p0.clone().multiplyScalar(inv * inv).addScaledVector(p1, 2 * inv * progress);
    effect.embers.state.age[index] = state.lifetime[index] * t;
    effect.embers.state.alive[index] = 1;
    effect.embers._integrate(0.001, { onEmberArrive() {} });
    const actual = new THREE.Vector3().fromArray(state.position, offset);
    const straight = p0.clone().multiplyScalar(1 - progress);
    assert.ok(actual.distanceTo(expected) < 0.03);
    if (actual.distanceTo(straight) > 0.2) curved++;
  }
  assert.equal(state.controlPoint.length, 16 * 3);
  assert.ok(curved >= 14);
  assert.ok(planes.size >= 8);
  effect.dispose();
});

test('remaining convergence embers fade and clear after detonation for every charge duration', () => {
  for (const duration of [0, 0.1, 0.5, 1, 2, 5]) {
    const effect = new EmberExplosionEffect({ emberCount: 8, chargeDuration: duration, convergenceDuration: 0.2, textures });
    let detonated = false;
    let arrivalsAfterDetonation = 0;
    effect.on('emberArrive', () => { if (detonated) arrivalsAfterDetonation++; });
    effect.on('explode', () => {
      detonated = true;
      if (duration > 0) {
        const state = effect.embers.state;
        state.position.set([5, 0, 0]);
        state.spawnPosition.set([5, 0, 0]);
        state.controlPoint.set([2.5, 1, 0]);
        state.lifetime[0] = 1;
        state.age[0] = 0;
        state.alive[0] = 1;
        state.brightness[0] = 1;
        state.activeCount = 1;
      }
    });
    effect.start();
    if (duration === 0) effect.update(0.05);
    else {
      let elapsed = 0;
      while (effect.state !== 'EXPLODING' && elapsed < duration + 0.2) {
        effect.update(0.05);
        elapsed += 0.05;
      }
    }
    assert.equal(effect.state, 'EXPLODING', `duration ${duration}`);
    if (duration === 0) assert.equal(effect.embers.state.activeCount, 0);
    else {
      const spawnCountAtDetonation = effect.embers.state.spawnedCount;
      const positionAtDetonation = effect.embers.state.position[0];
      effect.update(0.05);
      assert.ok(effect.embers.state.alive[0] > 0);
      assert.ok(effect.embers.state.alive[0] < 1);
      assert.notEqual(effect.embers.state.position[0], positionAtDetonation);
      assert.equal(effect.embers.state.spawnedCount, spawnCountAtDetonation);
      effect.billboards.update();
      assert.ok(effect.billboards._visibleCount > 0);
      effect.update(0.05);
      effect.update(0.05);
      effect.billboards.update();
      assert.equal(effect.embers.state.activeCount, 0);
      assert.equal(effect.embers.state.alive[0], 0);
      assert.equal(effect.billboards._visibleCount, 0);
      assert.equal(effect.billboards.instanced.count, 0);
      assert.equal(effect.trails.material.uniforms.uOpacity.value, 0);
      assert.equal(arrivalsAfterDetonation, 0);
    }
    assert.equal(effect.sparks.active, true);
    assert.equal(effect.smoke.active, true);
    effect.dispose();
  }
});

test('startDetonationAt initializes a late visual at its current phase without restarting it', () => {
  const effect = new EmberExplosionEffect({ textures });
  let explodeEvents = 0;
  effect.on('explode', () => { explodeEvents++; });
  effect.startDetonationAt(1.2);
  assert.equal(effect.state, 'FADING');
  assert.equal(effect._explodeTime, 1.2);
  assert.equal(effect.fireball.elapsed, 1.2);
  assert.equal(effect.shockwave.elapsed, 1.2);
  assert.equal(explodeEvents, 1);
  const aliveAfterStart = Array.from(effect.sparks.alive);
  effect.startDetonationAt(0);
  assert.equal(effect.state, 'FADING');
  assert.equal(effect._explodeTime, 1.2);
  assert.equal(explodeEvents, 1);
  assert.deepEqual(Array.from(effect.sparks.alive), aliveAfterStart);
  effect.dispose();
});
