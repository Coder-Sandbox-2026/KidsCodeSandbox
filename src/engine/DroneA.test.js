import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  DRONE_CAMERA_EMISSIVE_MULTIPLIER,
  DRONE_EMISSIVE_INTENSITY,
  DRONE_EMISSIVE_PULSE_MAX,
  DroneA,
} from './DroneA.js';

function makeDroneRoot() {
  const root = new THREE.Group();
  const glow = new THREE.MeshStandardMaterial({
    name: 'Glow',
    emissive: 0xffffff,
    emissiveIntensity: 5,
  });
  root.add(new THREE.Mesh(new THREE.BufferGeometry(), glow));
  root.add(new THREE.Mesh(new THREE.BufferGeometry(), glow));
  return { root, glow };
}

test('DroneA preserves the model-authored emissive strength', () => {
  const { root, glow } = makeDroneRoot();
  const drone = new DroneA(root);

  assert.notEqual(drone.glowMaterial, glow);
  drone.update(0, 1);
  drone.update(0, 2);
  assert.equal(drone.glowMaterial.emissiveIntensity, DRONE_EMISSIVE_INTENSITY * DRONE_EMISSIVE_PULSE_MAX);
  assert.equal(glow.emissiveIntensity, 5);
});

test('DroneA applies the configured intensity to every emissive material', () => {
  const root = new THREE.Group();
  const first = new THREE.MeshStandardMaterial({ emissive: 0xffffff, emissiveIntensity: 1 });
  const second = new THREE.MeshStandardMaterial({ emissive: 0xffffff, emissiveIntensity: 20 });
  root.add(new THREE.Mesh(new THREE.BufferGeometry(), first));
  root.add(new THREE.Mesh(new THREE.BufferGeometry(), second));

  new DroneA(root);

  assert.equal(root.children[0].material.emissiveIntensity, DRONE_EMISSIVE_INTENSITY);
  assert.equal(root.children[1].material.emissiveIntensity, DRONE_EMISSIVE_INTENSITY);
  assert.equal(first.emissiveIntensity, 1);
  assert.equal(second.emissiveIntensity, 20);
});

test('DroneA boosts the camera emissive material by the configured multiplier', () => {
  const root = new THREE.Group();
  const sharedMaterial = new THREE.MeshStandardMaterial({ emissive: 0xffffff });
  const body = new THREE.Mesh(new THREE.BufferGeometry(), sharedMaterial);
  const camera = new THREE.Mesh(new THREE.BufferGeometry(), sharedMaterial);
  const cameraNode = new THREE.Group();
  cameraNode.name = 'drone-camera';
  cameraNode.add(camera);
  root.add(body, cameraNode);

  new DroneA(root);

  assert.notEqual(camera.material, body.material);
  assert.equal(body.material.emissiveIntensity, DRONE_EMISSIVE_INTENSITY);
  assert.equal(
    camera.material.emissiveIntensity,
    DRONE_EMISSIVE_INTENSITY * DRONE_CAMERA_EMISSIVE_MULTIPLIER,
  );
});

test('DroneA colors only the camera eye blue while unaware and restores its authored red when alert', () => {
  const root = new THREE.Group();
  const sharedMaterial = new THREE.MeshStandardMaterial({ emissive: 0xffffff });
  const sidePanel = new THREE.Mesh(new THREE.BufferGeometry(), sharedMaterial);
  const camera = new THREE.Mesh(new THREE.BufferGeometry(), sharedMaterial);
  const cameraNode = new THREE.Group();
  cameraNode.name = 'drone-camera';
  cameraNode.add(camera);
  root.add(sidePanel, cameraNode);

  const drone = new DroneA(root);
  const blueUniform = camera.material.userData.droneEyeBlueEnabled;
  assert.ok(blueUniform);
  assert.equal(blueUniform.value, 1);
  assert.equal(sidePanel.material.userData.droneEyeBlueEnabled, undefined);

  const shader = { uniforms: {}, fragmentShader: '#include <common>\n#include <map_fragment>\n#include <emissivemap_fragment>' };
  camera.material.onBeforeCompile(shader);
  assert.match(shader.fragmentShader, /droneEyeDiffuseMask/);
  assert.match(shader.fragmentShader, /droneEyeEmissiveMask/);

  drone.setEyeAlert(true);
  assert.equal(blueUniform.value, 0);
  drone.setEyeAlert(false);
  assert.equal(blueUniform.value, 1);
});

test('DroneA does not replace duplicate model materials', () => {
  const root = new THREE.Group();
  const bodyGlow = new THREE.MeshStandardMaterial({ name: 'Glow', emissive: 0xffffff });
  const cameraGlow = new THREE.MeshStandardMaterial({ name: 'Glow', emissive: 0xffffff });
  const body = new THREE.Mesh(new THREE.BufferGeometry(), bodyGlow);
  body.name = 'DroneBody';
  const camera = new THREE.Mesh(new THREE.BufferGeometry(), cameraGlow);
  camera.name = 'Lens';
  root.add(body, camera);

  const drone = new DroneA(root);

  assert.notEqual(body.material, bodyGlow);
  assert.notEqual(camera.material, cameraGlow);
  assert.equal(drone.glowMaterial.uuid, body.material.uuid);
});
