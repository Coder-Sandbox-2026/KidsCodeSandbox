import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { NavigationManager } from './NavigationManager.js';
import { ProceduralNavMeshGenerator } from './ProceduralNavMeshGenerator.js';

test('procedural generator creates connected, triangulated surfaces with obstacle holes and a sloped connector', () => {
  const scene = new THREE.Scene();
  const result = new ProceduralNavMeshGenerator().generate({
    surfaces: [
      { id: 'floor-left', type: 'ground', bounds: { minX: -10, maxX: -2, minZ: -8, maxZ: 10 } },
      { id: 'floor-center', type: 'ground', bounds: { minX: -2, maxX: 2, minZ: -8, maxZ: 10 },
        cutouts: [{ kind: 'circle', x: 0, z: 0, radius: 1, clearance: 0.5 }] },
      { id: 'floor-right', type: 'ground', bounds: { minX: 2, maxX: 10, minZ: -8, maxZ: 10 } },
      { id: 'upper', type: 'elevated', polygon: [[-2, -12], [2, -12], [2, -10], [-2, -10]], height: 2 },
    ],
    connections: [{ id: 'ramp', type: 'staircase', polygon: [[-2, -8], [2, -8], [2, -10], [-2, -10]],
      heightAt: z => -z - 8, slope: 1 }],
  });
  scene.add(result.root);
  const navigation = new NavigationManager(result.root);
  assert.ok(result.stats.triangleCount > 0);
  assert.equal(navigation.isPositionNavigable(new THREE.Vector3(0, 0, 0)), false, 'obstacle clearance is cut out');
  assert.equal(navigation.isPositionNavigable(new THREE.Vector3(5, 0, 0)), true, 'open floor remains walkable');
  assert.equal(navigation.isPositionNavigable(new THREE.Vector3(0, 2, -11)), true, 'raised platform surface is walkable');
  assert.equal(navigation.getConnectedComponentCount(), 1, 'floor, ramp, and upper surface share exact edges');
  const diagnostics = navigation.getDiagnostics();
  assert.equal(diagnostics.triangleCount, result.stats.triangleCount);
  for (const triangle of navigation.triangles) {
    const normal = triangle.b.clone().sub(triangle.a).cross(triangle.c.clone().sub(triangle.a));
    assert.ok(normal.length() > 1e-8, 'no degenerate triangle');
    assert.ok(normal.y > 0, 'triangle winding faces up');
  }
  navigation.clear();
  result.root.traverse(object => { if (object.isMesh) { object.geometry.dispose(); object.material.dispose(); } });
});

test('automatic downward links reject drops above their configured height', () => {
  const generated = new ProceduralNavMeshGenerator().generate({
    dropLinks: true,
    dropLinkOptions: { maxDropHeight: 5, dropLinkSpacing: 2 },
    surfaces: [
      { id: 'lower', type: 'ground', bounds: { minX: -8, maxX: 8, minZ: -8, maxZ: 8 },
        cutouts: [{ kind: 'rectangle', bounds: { minX: -2, maxX: 2, minZ: -2, maxZ: 2 } }] },
      { id: 'upper', type: 'elevated', bounds: { minX: -2, maxX: 2, minZ: -2, maxZ: 2 }, height: 6 },
    ],
    dropBlockers: [{ id: 'upper-wall', type: 'box', bounds: {
      minX: -2, maxX: 2, minZ: -2, maxZ: 2, minY: 0, maxY: 6,
    } }],
  });
  const navigation = new NavigationManager(generated.root);
  assert.equal(navigation.dropLinks.length, 0);
  assert.ok(navigation.dropLinkCandidateCount > 0);
  assert.equal(navigation.dropLinkRejectedCount, navigation.dropLinkCandidateCount);
  assert.equal(navigation.getDiagnostics().maxDropHeight, 5);
  navigation.clear();
  generated.root.traverse(object => { if (object.isMesh) { object.geometry.dispose(); object.material.dispose(); } });
});

