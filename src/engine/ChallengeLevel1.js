import * as THREE from 'three';
import { EnvironmentResources } from './EnvironmentResources.js';
import { configureShadowParticipation } from './shadowParticipation.js';
import { NavigationManager } from './NavigationManager.js';
import { ProceduralNavMeshGenerator, PROCEDURAL_NAV_CLEARANCE } from './ProceduralNavMeshGenerator.js';
import { GROUND_NPC_PROXY_COLLISION_GROUPS, GROUND_NPC_REPLACED_SURFACE_GROUPS } from './GroundNPCController.js';

const SIZE = 140;
const COLORS = {
  grass: 0x52b86c, border: 0x326d99, trunk: 0x9e5b24,
  foliage: 0x239951, foliageLight: 0x38b869, rock: 0x8396ae,
  cliff: 0x7186aa, teal: 0x00bed3, yellow: 0xffca28,
};

function convexHull(points) {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [], upper = [];
  for (const point of sorted) {
    while (lower.length >= 2 && cross(lower.at(-2), lower.at(-1), point) <= 0) lower.pop();
    lower.push(point);
  }
  for (const point of sorted.reverse()) {
    while (upper.length >= 2 && cross(upper.at(-2), upper.at(-1), point) <= 0) upper.pop();
    upper.push(point);
  }
  lower.pop(); upper.pop();
  return lower.concat(upper);
}

export class ChallengeLevel1 {
  constructor(scene, physics, resources = new EnvironmentResources(), { sunWorldPosition } = {}) {
    this.scene = scene;
    this.physics = physics;
    this.resources = resources;
    this.sunWorldPosition = sunWorldPosition;
    this.environment = 'day';
    this.meshes = [];
    this.physicsBodies = [];
    this.cloudDescriptors = null;
    this.navObstacles = [];
    this.navigation = null;
    this.navigationRoot = null;
    this.navigationStats = null;
  }

  _mesh(geometry, material, x, y, z, scale = [1, 1, 1]) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(...scale);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    this.meshes.push(mesh);
    return mesh;
  }

  _box(w, h, d, x, y, z, color, rounded = true) {
    const mesh = this._mesh(this.resources.box(w, h, d, rounded), this.resources.material(color), x, y, z);
    this.physicsBodies.push(this.physics.addStaticBox(w / 2, h / 2, d / 2, x, y, z));
    return mesh;
  }

  /** Checker grass supplies the visible top; retain box sides and collision. */
  _checkerBase(w, h, d, x, y, z, color) {
    const mesh = this._box(w, h, d, x, y, z, color, false);
    mesh.geometry = this.resources.boxWithoutTop(w, h, d);
    configureShadowParticipation(mesh);
    return mesh;
  }

  _terrainInstances(name, material, placements, geometry = this.resources.box(1, 1, 1, false)) {
    const mesh = new THREE.InstancedMesh(geometry, material, placements.length);
    const transform = new THREE.Object3D();
    placements.forEach(([x, y, z, w, h, d, angle = 0], i) => {
      transform.position.set(x, y, z);
      transform.scale.set(w, h, d);
      transform.rotation.y = angle;
      transform.updateMatrix();
      mesh.setMatrixAt(i, transform.matrix);
    });
    mesh.name = name;
    mesh.receiveShadow = true;
    // Decorative only: no shadow-map draw and no additional physics bodies.
    this.scene.add(mesh);
    this.meshes.push(mesh);
    return mesh;
  }

  _terrainDetails(cap) {
    const rock = this.resources.terrainMaterial('cliffRock');
    // Box groups: +X, -X, +Y, -Y, +Z, -Z. Only +Y is grass.
    cap.material = [rock, rock, this.resources.terrainMaterial('grassDark'), rock, rock, rock];
    cap.name = 'cliffGrassCap';
    this._terrainInstances('cliffGrassRim', this.resources.terrainMaterial('grassEdge'), [
      [15.4, 4.0125, -23, 0.6, 0.025, 13.8],
      [32.6, 4.0125, -23, 0.6, 0.025, 13.8],
      [24, 4.0125, -16.4, 17.2, 0.025, 0.6],
      [24, 4.0125, -29.6, 17.2, 0.025, 0.6],
    ]);
    this._terrainInstances('cliffRockSections', this.resources.vertexMaterial('rock'), [
      [19, 1.55, -15.99, 4.5, 2.4, 0.04],
      [33.01, 1.7, -24, 0.04, 2.7, 5],
      [14.99, 1.4, -25, 0.04, 2.1, 4],
    ], this.resources.scenery('rock'));

    const grass = this._mesh(this.resources.checkerGrass(24, -23, 18, 14), this.resources.vertexMaterial(), 0, 4.002, 0);
    grass.name = 'cliffCheckerGrass';
    grass.castShadow = false;
  }

  _sceneryDetails(anchors = [[-30, -28, 0], [-38, 18, 0], [32, 24, 0], [-31, -18, 0], [38, 20, 0], [34, -14, 0], [26, -25, 4], [30, -17, 4]]) {
    const tufts = [], flowers = [];
    for (const [x, z, y] of anchors) {
      tufts.push([x + 1.8, y, z + 0.7, 0.9, 0.9, 0.9, 0.3], [x - 1.5, y, z + 1, 0.7, 0.7, 0.7, 1.4]);
      if (flowers.length < 6) flowers.push([x - 1.8, y, z + 1.4, 0.65, 0.65, 0.65, 0.7]);
    }
    this._terrainInstances('grassTufts', this.resources.vertexMaterial('sprout'), tufts, this.resources.scenery('grassTuft'));
    this._terrainInstances('sceneryFlowers', this.resources.vertexMaterial('sprout'), flowers, this.resources.scenery('flower'));

    this._buildClouds();
  }

  /** Shared day-sky clouds, reusable by authored outdoor levels. */
  _buildClouds() {
    // Four clouds, five shared rounded lobes each, batched into one draw.
    const lobes = [];
    const centers = this._getCloudDescriptors();
    for (const { position: [x, y, z], scale: size, angle } of centers) {
      for (const [dx, dy, w, h] of [[-6, 0, 5, 3], [-2, 1, 5, 4], [1, 4, 5.5, 6], [5, 0.5, 5, 3.5], [0, -1, 8, 2.5]]) {
        lobes.push([x + dx * size * Math.cos(angle), y + dy * size, z - dx * size * Math.sin(angle), w * size, h * size, 3 * size, angle]);
      }
    }
    const clouds = this._terrainInstances('distantClouds', this.resources.cloudMaterial(this.environment), lobes, this.resources.scenery('cloud'));
    clouds.receiveShadow = false;
    clouds.userData.cloudCount = centers.length;
  }

  _getCloudDescriptors() {
    if (this.cloudDescriptors) return this.cloudDescriptors;
    const cloudCenters = [[-55, 35, -100, 1.1], [0, 30, -125, 0.8], [75, 40, -100, 1.3], [-95, 38, 35, 1]];
    const centers = this.environment === 'earlyDawn'
      ? [...cloudCenters, [105, 32, 65, 0.9]]
      : this.environment === 'night' ? cloudCenters.slice(0, 2) : cloudCenters;
    this.cloudDescriptors = centers.map(([x, y, z, scale]) => {
      const angle = Math.atan2(x, z);
      return Object.freeze({
        position: Object.freeze([x, y, z]), scale, angle,
        orientation: Object.freeze([Math.cos(angle), -Math.sin(angle)]),
      });
    });
    return this.cloudDescriptors;
  }

  build() {
    if (this.meshes.length) return;
    const groundSize = SIZE;
    const wallThickness = 1;
    this._checkerBase(groundSize, 1, groundSize, 0, -0.5, 0, COLORS.grass);
    const grass = this._mesh(this.resources.checkerGrass(0, 0, SIZE, SIZE), this.resources.vertexMaterial(), 0, 0.002, 0);
    grass.name = 'groundCheckerGrass';
    grass.castShadow = false;
    const edge = groundSize / 2;
    this._box(groundSize, 3, wallThickness, 0, 1.5, -edge, COLORS.border, false);
    this._box(groundSize, 3, wallThickness, 0, 1.5, edge, COLORS.border, false);
    this._box(wallThickness, 3, groundSize, -edge, 1.5, 0, COLORS.border, false);
    this._box(wallThickness, 3, groundSize, edge, 1.5, 0, COLORS.border, false);

    // A modest northeast bluff with a grassy cap. The center/spawn stays open.
    const cliff = { width: 18, depth: 14, centerX: 24, centerZ: -23, top: 4, wallHeight: 3.6, capHeight: 0.4 };
    this._box(cliff.width, cliff.wallHeight, cliff.depth, cliff.centerX, cliff.wallHeight / 2, cliff.centerZ, COLORS.cliff);
    const cap = this._checkerBase(cliff.width, cliff.capHeight, cliff.depth, cliff.centerX,
      cliff.top - cliff.capHeight / 2, cliff.centerZ, COLORS.cliff);
    this._terrainDetails(cap);
    // Broad 0.25-high steps are below the player's existing autostep limit.
    // Each touches the next, giving a walkable route up to the 4-high grass top.
    const staircase = { steps: 16, width: 4, treadDepth: 1.25, rise: 0.25, centerX: 24, firstCenterZ: 3.375 };
    this.stairStepBodies = [];
    for (let i = 0; i < staircase.steps; i++) {
      const height = (i + 1) * staircase.rise;
      this._box(staircase.width, height, staircase.treadDepth, staircase.centerX, height / 2,
        staircase.firstCenterZ - i * staircase.treadDepth, COLORS.teal);
      const stairBody = this.physicsBodies[this.physicsBodies.length - 1];
      this.stairStepBodies.push(stairBody);
      for (let colliderIndex = 0; colliderIndex < stairBody.numColliders(); colliderIndex++) {
        stairBody.collider(colliderIndex).setCollisionGroups(GROUND_NPC_REPLACED_SURFACE_GROUPS);
      }
    }
    const proxyMinZ = staircase.firstCenterZ - staircase.treadDepth / 2 - (staircase.steps - 1) * staircase.treadDepth;
    const proxyMaxZ = staircase.firstCenterZ + staircase.treadDepth / 2;
    const stairHeight = staircase.steps * staircase.rise;
    const stairCenterZ = (proxyMinZ + proxyMaxZ) / 2;
    const stairHalfLength = (proxyMaxZ - proxyMinZ) / 2;
    const stairBody = this.physics.world.createRigidBody(this.physics.RAPIER.RigidBodyDesc.fixed()
      .setTranslation(staircase.centerX, stairHeight / 2, stairCenterZ));
    const rampVertices = new Float32Array([
      -staircase.width / 2, -stairHeight / 2, stairHalfLength,
       staircase.width / 2, -stairHeight / 2, stairHalfLength,
      -staircase.width / 2, -stairHeight / 2, -stairHalfLength,
       staircase.width / 2, -stairHeight / 2, -stairHalfLength,
      -staircase.width / 2,  stairHeight / 2, -stairHalfLength,
       staircase.width / 2,  stairHeight / 2, -stairHalfLength,
    ]);
    const rampCollider = this.physics.RAPIER.ColliderDesc.convexHull(rampVertices);
    if (!rampCollider) throw new Error('Stage 1 stair ramp collider could not be constructed.');
    rampCollider.setFriction(0.9).setCollisionGroups(GROUND_NPC_PROXY_COLLISION_GROUPS);
    this.physics.world.createCollider(rampCollider, stairBody);
    this.physicsBodies.push(stairBody);
    this.stairProxyBody = stairBody;
    this.stairProxyDimensions = { width: staircase.width, length: proxyMaxZ - proxyMinZ,
      rise: stairHeight, run: proxyMaxZ - proxyMinZ, slopeAngle: Math.atan2(stairHeight, proxyMaxZ - proxyMinZ) };
    this._stairProxyDebug = new THREE.LineSegments(new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0x00ffff }));
    this._stairProxyDebug.name = 'Stage1GroundNPCStairProxyDebug';
    this._stairProxyDebug.visible = false;
    const debugEdges = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 4], [3, 5], [4, 5]];
    const debugPositions = [];
    for (const [a, b] of debugEdges) for (const index of [a, b]) {
      debugPositions.push(rampVertices[index * 3] + staircase.centerX,
        rampVertices[index * 3 + 1] + stairHeight / 2,
        rampVertices[index * 3 + 2] + stairCenterZ);
    }
    this._stairProxyDebug.geometry.setAttribute('position', new THREE.Float32BufferAttribute(debugPositions, 3));
    this.scene.add(this._stairProxyDebug);
    this.meshes.push(this._stairProxyDebug);

    const platforms = [
      { x: -18, z: -14, width: 4, depth: 4, height: 0.5, centerY: 0.75, color: COLORS.teal },
      { x: -22, z: -18, width: 4, depth: 4, height: 0.5, centerY: 1.5, color: COLORS.yellow },
      { x: -25, z: -22, width: 4, depth: 4, height: 0.5, centerY: 2.25, color: COLORS.teal },
    ];
    for (const platform of platforms) this._box(platform.width, platform.height, platform.depth,
      platform.x, platform.centerY, platform.z, platform.color);

    for (const [x, z, size] of [[-30, -28, 1], [-38, 18, 1.15], [32, 24, 0.9], [26, -25, 0.85]]) {
      this._tree(x, z, size, x === 26 ? 4 : 0);
    }
    const bushes = [];
    for (const [x, z, size] of [[-26, -25, 1], [-35, -22, 0.8], [-34, 21, 1.2], [29, 27, 1], [36, 22, 0.8], [35, -25, 1]]) {
      for (const [dx, dz, s] of [[0, 0, 1], [1, 0.3, 0.65], [-0.8, 0.5, 0.7]]) bushes.push([x + dx * size, s * size * 0.65, z + dz * size, s * size * 1.4, s * size * 0.8, s * size, x * 0.1]);
    }
    const bushMesh = this._terrainInstances('bushClusters', this.resources.vertexMaterial('foliage'), bushes, this.resources.scenery('bush'));
    bushMesh.castShadow = true;
    for (const [x, z, size, rotation] of [[-31, -18, 1.5, 0.3], [-40, 24, 1, 1.1], [38, 20, 1.8, 0.8], [34, -14, 2, 0.5], [38, -22, 0.8, 1.5]]) {
      const mesh = this._mesh(this.resources.scenery('rock'), this.resources.vertexMaterial('rock'), x, size * 0.55, z, [size * 1.25, size * 0.8, size]);
      mesh.rotation.y = rotation;
      if (size >= 1.5) {
        // Match the faceted silhouette with a cheap fixed convex collider.
        const vertices = Float32Array.from(mesh.geometry.attributes.position.array, (v, i) => v * mesh.scale.getComponent(i % 3));
        const RAPIER = this.physics.RAPIER;
        const body = this.physics.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, mesh.position.y, z).setRotation(mesh.quaternion));
        this.physics.world.createCollider(RAPIER.ColliderDesc.convexHull(vertices).setFriction(0.9), body);
        this.physicsBodies.push(body);
        let footprintRadius = 0;
        const attribute = mesh.geometry.attributes.position;
        const point = new THREE.Vector3();
        for (let index = 0; index < attribute.count; index++) {
          point.fromBufferAttribute(attribute, index).multiply(mesh.scale).applyQuaternion(mesh.quaternion);
          footprintRadius = Math.max(footprintRadius, Math.hypot(point.x, point.z));
        }
        this.navObstacles.push({ id: `rock-${x}-${z}-${size}`, type: 'circle', x, z, radius: footprintRadius,
          minY: mesh.position.y - size * 0.4, maxY: mesh.position.y + size * 0.4 });
      }
    }
    this._sceneryDetails();

    const stairMinZ = staircase.firstCenterZ - staircase.treadDepth / 2 - (staircase.steps - 1) * staircase.treadDepth;
    const stairMaxZ = staircase.firstCenterZ + staircase.treadDepth / 2;
    const stairMinX = staircase.centerX - staircase.width / 2;
    const stairMaxX = staircase.centerX + staircase.width / 2;
    const cliffMinX = cliff.centerX - cliff.width / 2;
    const cliffMaxX = cliff.centerX + cliff.width / 2;
    const cliffMinZ = cliff.centerZ - cliff.depth / 2;
    const cliffMaxZ = cliff.centerZ + cliff.depth / 2;
    const stairSafeMinX = stairMinX + PROCEDURAL_NAV_CLEARANCE.staircaseSide;
    const stairSafeMaxX = stairMaxX - PROCEDURAL_NAV_CLEARANCE.staircaseSide;
    const cliffInset = PROCEDURAL_NAV_CLEARANCE.elevatedEdge;
    const obstacles = [...this.navObstacles, ...platforms.map((platform, index) => ({
      id: `platform-${index}`, type: 'rectangle', minY: 0,
      maxY: platform.centerY + platform.height / 2, bounds: {
        minX: platform.x - platform.width / 2, maxX: platform.x + platform.width / 2,
        minZ: platform.z - platform.depth / 2, maxZ: platform.z + platform.depth / 2,
      },
    }))];
    const platformClearance = PROCEDURAL_NAV_CLEARANCE.staticObstacle;
    const platformHull = convexHull(platforms.flatMap(platform => [
      [platform.x - platform.width / 2 - platformClearance, platform.z - platform.depth / 2 - platformClearance],
      [platform.x - platform.width / 2 - platformClearance, platform.z + platform.depth / 2 + platformClearance],
      [platform.x + platform.width / 2 + platformClearance, platform.z - platform.depth / 2 - platformClearance],
      [platform.x + platform.width / 2 + platformClearance, platform.z + platform.depth / 2 + platformClearance],
    ]));
    const cliffAndStairsFootprint = [
      [cliffMinX, cliffMinZ], [cliffMaxX, cliffMinZ], [cliffMaxX, cliffMaxZ],
      [stairMaxX, cliffMaxZ], [stairMaxX, stairMaxZ], [stairMinX, stairMaxZ],
      [stairMinX, cliffMaxZ], [cliffMinX, cliffMaxZ],
    ];
    const layout = {
      obstacles,
      surfaces: [
        {
          id: 'ground', type: 'ground', bounds: {
            minX: -edge + wallThickness / 2, maxX: edge - wallThickness / 2,
            minZ: -edge + wallThickness / 2, maxZ: edge - wallThickness / 2,
          },
          edgeClearance: PROCEDURAL_NAV_CLEARANCE.boundaryWall,
          cutouts: [
            { kind: 'polygon', points: cliffAndStairsFootprint },
            { kind: 'polygon', points: platformHull },
          ],
          obstacleIds: obstacles.filter(item => item.surfaceType !== 'elevated'
            && (item.id.startsWith('tree-') || item.id.startsWith('rock-'))).map(item => item.id),
        },
        {
          id: 'cliff', type: 'elevated', polygon: [
            [cliffMinX + cliffInset, cliffMinZ + cliffInset], [cliffMaxX - cliffInset, cliffMinZ + cliffInset],
            [cliffMaxX - cliffInset, cliffMaxZ - cliffInset], [stairSafeMaxX, cliffMaxZ - cliffInset],
            [stairSafeMaxX, cliffMaxZ], [stairSafeMinX, cliffMaxZ],
            [stairSafeMinX, cliffMaxZ - cliffInset], [cliffMinX + cliffInset, cliffMaxZ - cliffInset],
          ], height: cliff.top,
          obstacleIds: obstacles.filter(item => item.surfaceType === 'elevated').map(item => item.id),
        },
      ],
      connections: [{
        id: 'staircase', type: 'staircase', polygon: [
          [stairMinX, stairMaxZ], [stairMaxX, stairMaxZ],
          [stairSafeMaxX, stairMaxZ - 0.6], [stairSafeMaxX, stairMinZ],
          [stairSafeMinX, stairMinZ], [stairSafeMinX, stairMaxZ - 0.6],
        ],
        slope: cliff.top / (stairMaxZ - stairMinZ),
        heightAt: z => cliff.top * (stairMaxZ - z) / (stairMaxZ - stairMinZ),
      }],
    };
    const generated = new ProceduralNavMeshGenerator().generate({
      ...layout,
      dropLinks: true,
      dropBlockers: [{ id: 'stage1-cliff-volume', type: 'box',
        bounds: { minX: cliffMinX, maxX: cliffMaxX, minZ: cliffMinZ, maxZ: cliffMaxZ,
          minY: 0, maxY: cliff.top } }],
    });
    this.navigationRoot = generated.root;
    this.navigationStats = generated.stats;
    this.navigationClearances = generated.clearances;
    this.scene.add(this.navigationRoot);
    this.navigation = new NavigationManager(this.navigationRoot, { pointTolerance: 0.0005, verticalTolerance: 0.75 });
    this.navigationStats.connectedComponentCount = this.navigation.getConnectedComponentCount();
  }

  _tree(x, z, size, groundY) {
    const trunk = this._mesh(this.resources.scenery('trunk'), this.resources.material(COLORS.trunk), x, groundY + 1.5 * size, z, [size, size, size]);
    trunk.name = 'treeTrunk';
    const canopy = this._mesh(this.resources.scenery('canopy'), this.resources.vertexMaterial('foliage'), x, groundY + 4 * size, z, [2.3 * size, 2.6 * size, 2.1 * size]);
    canopy.rotation.y = x * 0.13;
    const branch = this._mesh(this.resources.scenery('trunk'), this.resources.material(COLORS.trunk), x + 0.3 * size, groundY + 2.1 * size, z, [0.45 * size, 0.35 * size, 0.45 * size]);
    branch.rotation.z = -0.7;
    // Only the trunk is solid; foliage and bushes have no physics bodies.
    const RAPIER = this.physics.RAPIER;
    const body = this.physics.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, groundY + 1.5 * size, z));
    this.physics.world.createCollider(RAPIER.ColliderDesc.cylinder(1.5 * size, 0.4 * size).setFriction(0.9), body);
    this.physicsBodies.push(body);
    this.navObstacles.push({ id: `tree-${x}-${z}-${size}`, type: 'circle', x, z, radius: 0.4 * size,
      minY: groundY, maxY: groundY + 3 * size,
      surfaceType: groundY > 0 ? 'elevated' : 'ground' });
  }

  _buildProceduralNavMesh({ name = 'NavMesh', surfaces = [], connections = [], obstacles = this.navObstacles,
    dropLinks = false, dropLinkOptions = {}, dropBlockers = [], verticalTolerance = 0.05 } = {}) {
    const generated = new ProceduralNavMeshGenerator().generate({ name, surfaces, connections, obstacles,
      dropLinks, dropLinkOptions, dropBlockers });
    this.navigationRoot = generated.root;
    this.navigationStats = generated.stats;
    this.navigationClearances = generated.clearances;
    this.scene.add(this.navigationRoot);
    this.navigation = new NavigationManager(this.navigationRoot, { pointTolerance: 0.0005, verticalTolerance });
    this.navigationStats.connectedComponentCount = this.navigation.getConnectedComponentCount();
    return generated;
  }

  /** Development aid: show the NPC-only Stage 1 stair collision proxy. */
  setStairProxyVisualization(enabled) {
    if (!this._stairProxyDebug) return false;
    this._stairProxyDebug.visible = Boolean(enabled);
    return this._stairProxyDebug.visible;
  }

  clear() {
    this.navigation?.clear();
    this.navigation = null;
    if (this.navigationRoot) {
      this.scene.remove(this.navigationRoot);
      this.navigationRoot.traverse(object => {
        if (object.isMesh) { object.geometry.dispose(); object.material.dispose(); }
      });
      this.navigationRoot = null;
    }
    for (const mesh of this.meshes) {
      this.scene.remove(mesh);
      // Per-level instance buffers are private; geometry/materials stay cached.
      if (mesh.isInstancedMesh) mesh.dispose();
      if (mesh === this._stairProxyDebug) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    }
    for (const body of this.physicsBodies) this.physics.world.removeRigidBody(body);
    this.meshes = [];
    this._stairProxyDebug = null;
    this.stairStepBodies = [];
    this.stairProxyBody = null;
    this.stairProxyDimensions = null;
    this.physicsBodies = [];
    this.cloudDescriptors = null;
    this.navObstacles = [];
    this.navigationStats = null;
    this.navigationClearances = null;
    // All geometry/materials belong to EnvironmentResources and survive unload.
  }
}
