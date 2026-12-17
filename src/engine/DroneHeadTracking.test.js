import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DroneHeadTracking } from './DroneHeadTracking.js';

function makeDrone({ nestedCamera = false } = {}) {
  const root = new THREE.Group();
  root.name = 'Drone';
  const head = new THREE.Mesh(new THREE.BoxGeometry(1, 0.8, 0.7), new THREE.MeshBasicMaterial());
  head.name = 'DroneHead';
  head.position.set(0, 0.4, 0.25);
  const camera = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), new THREE.MeshBasicMaterial());
  camera.name = 'drone-camera';
  camera.position.set(0, 0.45, 0.5);
  if (nestedCamera) head.add(camera);
  const sides = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.4, 0.4), new THREE.MeshBasicMaterial());
  sides.name = 'DroneSides';
  root.add(head, ...(nestedCamera ? [] : [camera]), sides);
  root.updateMatrixWorld(true);
  return { root, head, camera, sides };
}

test('head and camera retain their authored neutral transforms while sides stay outside the pitch pivot', () => {
  const drone = makeDrone();
  const headMatrix = drone.head.matrixWorld.clone();
  const cameraMatrix = drone.camera.matrixWorld.clone();
  const sidesMatrix = drone.sides.matrixWorld.clone();
  const tracking = new DroneHeadTracking(drone.root);
  drone.root.updateMatrixWorld(true);
  assert.equal(tracking.enabled, true);
  assert.equal(drone.head.parent, tracking.pivot);
  assert.equal(drone.camera.parent, tracking.pivot);
  assert.equal(drone.sides.parent, drone.root);
  assert.ok(drone.head.matrixWorld.elements.every((value, index) => Math.abs(value - headMatrix.elements[index]) < 1e-6));
  assert.ok(drone.camera.matrixWorld.elements.every((value, index) => Math.abs(value - cameraMatrix.elements[index]) < 1e-6));

  tracking.update(1 / 60, new THREE.Vector3(0, 4, 5), true);
  drone.root.updateMatrixWorld(true);
  assert.notDeepEqual(drone.head.matrixWorld.elements, headMatrix.elements);
  assert.deepEqual(drone.sides.matrixWorld.elements, sidesMatrix.elements);
  assert.equal(drone.camera.parent, drone.head.parent);
});

test('head tracks elevations smoothly, clamps pitch, and returns to neutral faster', () => {
  const drone = makeDrone();
  const tracking = new DroneHeadTracking(drone.root);
  tracking.update(0.1, new THREE.Vector3(0, 10, 1), true);
  assert.equal(tracking.desiredPitchDegrees > 60, true);
  assert.equal(tracking.targetPitchDegrees, 60);
  assert.equal(tracking.pitchDegrees, 24);
  assert.equal(tracking.atPitchLimit, true);
  tracking.update(1, new THREE.Vector3(0, -10, 1), true);
  assert.equal(tracking.targetPitchDegrees, -60);
  assert.equal(tracking.pitchDegrees, -60);
  tracking.update(0.1, null, false);
  assert.equal(tracking.pitchDegrees, -24);
  assert.equal(tracking.returningToNeutral, true);
});

test('a camera nested under the head is not reparented and therefore cannot double rotate', () => {
  const drone = makeDrone({ nestedCamera: true });
  const tracking = new DroneHeadTracking(drone.root);
  assert.equal(tracking.enabled, true);
  assert.equal(drone.camera.parent, drone.head);
  tracking.update(1 / 60, new THREE.Vector3(0, 2, 2), true);
  assert.notEqual(tracking.pivot.rotation.x, 0);
  assert.equal(drone.camera.parent, drone.head);
});

test('older models without named head parts disable articulation gracefully', () => {
  const root = new THREE.Group();
  const tracking = new DroneHeadTracking(root);
  assert.equal(tracking.enabled, false);
  assert.equal(tracking.getDiagnostics().enabled, false);
});

test('muzzle attachment uses the camera geometry front bounds and follows the articulated camera', () => {
  const drone = makeDrone();
  drone.camera.geometry = new THREE.BoxGeometry(0.2, 0.2, 0.6);
  drone.camera.position.set(0, 0.45, 0.5);
  drone.root.updateMatrixWorld(true);
  const cameraBefore = drone.camera.matrixWorld.clone();
  const tracking = new DroneHeadTracking(drone.root);
  assert.equal(tracking.muzzle.parent, drone.camera);
  assert.ok(tracking.muzzle.position.z > 0.3);
  assert.ok(drone.camera.matrixWorld.elements.every((value, index) => Math.abs(value - cameraBefore.elements[index]) < 1e-6));
  tracking.update(0.1, new THREE.Vector3(0, 4, 3), true);
  drone.root.updateMatrixWorld(true);
  const position = new THREE.Vector3();
  const direction = new THREE.Vector3();
  assert.equal(tracking.getMuzzleWorldPose(position, direction), true);
  assert.ok(position.y > 0.45);
  assert.ok(direction.y > 0);
  assert.ok(Math.abs(direction.length() - 1) < 1e-6);
});
