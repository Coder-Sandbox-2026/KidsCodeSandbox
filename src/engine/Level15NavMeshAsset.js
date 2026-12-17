import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three';
import { PROCEDURAL_NAV_DROP_LINKS } from './ProceduralNavMeshGenerator.js';

export const level15NavMeshUrl = new URL('../assets/Levels/First Person/Level15_NavMesh.glb', import.meta.url).href;

let template = null;
let loadPromise = null;

export async function prepareLevel15NavMesh({ loader = new GLTFLoader() } = {}) {
  if (template) return template;
  if (!loadPromise) {
    loadPromise = loader.loadAsync(level15NavMeshUrl).then(gltf => {
      const nav = [];
      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse(object => {
        if ((object.userData?.name ?? object.name) === 'NavMesh' && object.isMesh) nav.push(object);
      });
      if (nav.length !== 1) throw new Error(`Level 15 NavMesh asset must contain one mesh named NavMesh; found ${nav.length}.`);
      if ((nav[0].geometry.index?.count ?? nav[0].geometry.attributes.position.count) / 3 !== 344) {
        throw new Error('Level 15 NavMesh asset must contain 344 triangles.');
      }
      template = gltf.scene;
      return template;
    }).catch(error => {
      loadPromise = null;
      throw error;
    });
  }
  return loadPromise;
}

export function cloneLevel15NavMesh() {
  if (!template) throw new Error('Level 15 NavMesh has not been preloaded.');
  template.updateMatrixWorld(true);
  let sourceMesh;
  template.traverse(object => {
    if (object.isMesh && (object.userData?.name ?? object.name) === 'NavMesh') sourceMesh = object;
  });
  const buckets = new Map();
  const regions = [
    { category: 'platform', x: 0, z: 20, width: 12, depth: 10, height: 2 },
    { category: 'platform', x: 0, z: -12, width: 8, depth: 10, height: 6 },
    { category: 'platform', x: 24, z: -12, width: 8, depth: 10, height: 6 },
    { category: 'platform', x: -22, z: -20, width: 8, depth: 8, height: 4 },
    { category: 'bridge', x: 0, z: 4, width: 28, depth: 4, height: 4 },
    { category: 'bridge', x: 12, z: -12, width: 16, depth: 4, height: 6 },
    { category: 'bridge', x: -22, z: -6, width: 4, depth: 20, height: 4 },
  ];
  const position = sourceMesh.geometry.attributes.position;
  const indices = sourceMesh.geometry.index
    ? sourceMesh.geometry.index.array : Array.from({ length: position.count }, (_, index) => index);
  for (let index = 0; index + 2 < indices.length; index += 3) {
    const points = [indices[index], indices[index + 1], indices[index + 2]].map(vertexIndex =>
      sourceMesh.localToWorld(new THREE.Vector3().fromBufferAttribute(position, vertexIndex)));
    const surfaceType = points.every(point => Math.abs(point.y) < 1e-4) ? 'ground' : 'elevated';
    const heights = points.map(point => point.y);
    const rampTriangle = surfaceType === 'elevated' && Math.max(...heights) - Math.min(...heights) > 0.05;
    const center = points.reduce((sum, point) => sum.add(point), new THREE.Vector3()).multiplyScalar(1 / 3);
    const region = regions.find(item => Math.abs(center.y - item.height) < 0.08
      && Math.abs(center.x - item.x) <= item.width / 2 + 0.08
      && Math.abs(center.z - item.z) <= item.depth / 2 + 0.08);
    const surfaceCategory = surfaceType === 'ground' ? 'ground' : rampTriangle ? 'ramp' : region?.category ?? 'platform';
    const key = `${surfaceType}:${surfaceCategory}`;
    if (!buckets.has(key)) buckets.set(key, { surfaceType, surfaceCategory, vertices: [] });
    for (const point of points) buckets.get(key).vertices.push(point.x, point.y, point.z);
  }
  const root = new THREE.Group();
  root.name = 'NavMesh';
  for (const { surfaceType, surfaceCategory, vertices } of buckets.values()) {
    if (!vertices.length) continue;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ visible: false }));
    mesh.name = `NavMesh_${surfaceCategory}`;
    mesh.userData.navSurfaceType = surfaceType;
    mesh.userData.navSurfaceCategory = surfaceCategory;
    mesh.visible = false;
    mesh.raycast = () => {};
    root.add(mesh);
  }
  root.userData.dropLinkGeneration = { ...PROCEDURAL_NAV_DROP_LINKS,
    enabled: true, maxDropHeight: 6.12, maxLinks: 240, dropLinkSpacing: 1.25,
    sourceSurfaceTypes: ['elevated'], landingSurfaceTypes: ['ground', 'elevated'] };
  root.userData.dropLinkBlockers = [];
  return root;
}
