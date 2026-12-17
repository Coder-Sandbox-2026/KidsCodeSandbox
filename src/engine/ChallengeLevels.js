import * as THREE from 'three';
import { ChallengeLevel1 } from './ChallengeLevel1.js';
import { PoolWater } from './PoolWater.js';
import { NavigationManager } from './NavigationManager.js';
import { ProceduralNavMeshGenerator, PROCEDURAL_NAV_CLEARANCE, PROCEDURAL_NAV_DROP_LINKS } from './ProceduralNavMeshGenerator.js';
import { DRONE_CONFIG } from './DroneController.js';
import { cloneLevel15NavMesh } from './Level15NavMeshAsset.js';

const COLORS = [0x00bed3, 0xffca28, 0xf06449, 0x9155d9, 0x3284e8];

function convexHull2D(points) {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (origin, a, b) => (a[0] - origin[0]) * (b[1] - origin[1])
    - (a[1] - origin[1]) * (b[0] - origin[0]);
  const lower = [], upper = [];
  for (const point of sorted) {
    while (lower.length >= 2 && cross(lower.at(-2), lower.at(-1), point) <= 0) lower.pop();
    lower.push(point);
  }
  for (const point of [...sorted].reverse()) {
    while (upper.length >= 2 && cross(upper.at(-2), upper.at(-1), point) <= 0) upper.pop();
    upper.push(point);
  }
  lower.pop(); upper.pop();
  return lower.concat(upper);
}

// Shared construction/lifetime helpers; each named level below defines its own
// composition. Immutable GPU resources remain owned by EnvironmentResources.
class ChallengeEnvironment extends ChallengeLevel1 {
  constructor(...args) {
    super(...args);
    this.hills = [];
    this.structures = [];
    this.routes = [];
    this.bridges = [];
  }

  _begin() {
    if (this.meshes.length) return false;
    this._checkerBase(140, 1, 140, 0, -0.5, 0, 0x52b86c);
    const grass = this._mesh(this.resources.checkerGrass(0, 0, 140, 140), this.resources.vertexMaterial(this.environment === 'night' ? 'nightGrass' : 'grass'), 0, 0.002, 0);
    grass.name = 'groundCheckerGrass';
    grass.castShadow = false;
    this._box(140, 3, 1, 0, 1.5, -70, 0x326d99, false);
    this._box(140, 3, 1, 0, 1.5, 70, 0x326d99, false);
    this._box(1, 3, 140, -70, 1.5, 0, 0x326d99, false);
    this._box(1, 3, 140, 70, 1.5, 0, 0x326d99, false);
    return true;
  }

  _fixed(mesh, collider) {
    const RAPIER = this.physics.RAPIER;
    const body = this.physics.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(...mesh.position.toArray()).setRotation(mesh.quaternion));
    this.physics.world.createCollider(collider.setFriction(0.9).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Max), body);
    this.physicsBodies.push(body);
    return body;
  }

  _hill(x, z, w, d, height, accessible = false) {
    const rock = this.resources.terrainMaterial('cliffRock');
    this._box(w, height - 0.4, d, x, (height - 0.4) / 2, z, rock.color.getHex());
    const cap = this._checkerBase(w, 0.4, d, x, height - 0.2, z, rock.color.getHex());
    cap.name = 'hillGrassCap';
    cap.material = [rock, rock, this.resources.terrainMaterial('grassDark'), rock, rock, rock];
    const grass = this._mesh(this.resources.checkerGrass(x, z, w, d), this.resources.vertexMaterial(this.environment === 'night' ? 'nightGrass' : 'grass'), 0, height + 0.002, 0);
    grass.name = 'hillCheckerGrass';
    grass.castShadow = false;
    this._terrainInstances('hillGrassRim', this.resources.terrainMaterial('grassEdge'), [
      [x - w / 2 + 0.4, height + 0.0125, z, 0.6, 0.025, d - 0.2],
      [x + w / 2 - 0.4, height + 0.0125, z, 0.6, 0.025, d - 0.2],
      [x, height + 0.0125, z - d / 2 + 0.4, w - 0.8, 0.025, 0.6],
      [x, height + 0.0125, z + d / 2 - 0.4, w - 0.8, 0.025, 0.6],
    ]);
    this._terrainInstances('hillRockFacets', this.resources.vertexMaterial('rock'), [
      [x - w * 0.25, height * 0.45, z + d / 2 + 0.01, w * 0.2, height * 0.4, 0.04],
      [x + w / 2 + 0.01, height * 0.4, z, 0.04, height * 0.35, d * 0.25],
    ], this.resources.scenery('rock'));
    this.hills.push({ x, z, w, d, height, accessible });
    if (accessible) this._ramp(x, z + d / 2, height);
  }

  _ramp(x, hillFront, height) {
    const run = 20, width = 4, thickness = 0.25;
    const angle = Math.atan2(height, run), length = Math.hypot(height, run);
    const mesh = this._mesh(this.resources.box(1, 1, 1, false), this.resources.material(COLORS[0]), x, height / 2 - thickness / 2 * Math.cos(angle), hillFront + run / 2 - thickness / 2 * Math.sin(angle), [width, thickness, length]);
    mesh.rotation.x = angle;
    mesh.name = 'hillAccessRamp';
    mesh.userData.proceduralNavigationRamp = { x, hillFront, height, run, width, thickness };
    this._fixed(mesh, this.physics.RAPIER.ColliderDesc.cuboid(width / 2, thickness / 2, length / 2));
    this.routes.push(mesh);
  }

  _tower(kind, x, z, w, h, colorIndex, d = w) {
    const geometry = kind === 'cube' ? this.resources.box(1, 1, 1) : this.resources.scenery(kind === 'cone' ? 'structureCone' : 'structureCylinder');
    const mesh = this._mesh(geometry, this.resources.material(COLORS[colorIndex % COLORS.length], 0.45), x, h / 2, z, [w, h, kind === 'cube' ? d : w]);
    mesh.name = `${kind}Structure`;
    const RAPIER = this.physics.RAPIER;
    const collider = kind === 'cube' ? RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2) : kind === 'cone' ? RAPIER.ColliderDesc.cone(h / 2, w) : RAPIER.ColliderDesc.cylinder(h / 2, w);
    const body = this._fixed(mesh, collider);
    this.structures.push({ kind, mesh, body });
    // Keep the navigation footprint aligned with the collider dimensions.
    // Level 2 consumes these descriptors; later challenge levels remain unchanged.
    this.navObstacles.push(kind === 'cube'
      ? { id: `structure-${this.navObstacles.length}`, type: 'rectangle', bounds: {
        minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2,
      } }
      : { id: `structure-${this.navObstacles.length}`, type: 'circle', x, z, radius: w });
    return mesh;
  }

  _platform(x, z, height, colorIndex = 0, w = 4, d = 4) {
    const mesh = this._box(w, 0.5, d, x, height - 0.25, z, COLORS[colorIndex]);
    mesh.name = 'explorationPlatform';
    return mesh;
  }

  _arch(x, z, height, colorIndex) {
    this._tower('cube', x - 4, z, 2, height, colorIndex, 2);
    this._tower('cube', x + 4, z, 2, height, colorIndex, 2);
    const lintel = this._box(10, 1.4, 2, x, height - 0.7, z, COLORS[colorIndex]);
    lintel.name = 'archLintel';
  }

  _finish(trees) {
    const bushes = [], anchors = [];
    for (const [x, z, size = 1] of trees) {
      this._tree(x, z, size, 0);
      anchors.push([x, z, 0]);
      for (const [dx, dz, scale] of [[3, 1, 1], [4, 1.5, 0.7], [2.4, 2, 0.6]]) bushes.push([x + dx, scale * 0.65, z + dz, scale * 1.4, scale * 0.8, scale, x * 0.1]);
      const boulder = this._mesh(this.resources.scenery('rock'), this.resources.vertexMaterial('rock'), x - 3, 0.5, z + 2, [1.4, 0.8, 1]);
      boulder.rotation.y = z * 0.15; // Small decorative rocks need no colliders.
    }
    const bushMesh = this._terrainInstances('bushClusters', this.resources.vertexMaterial('foliage'), bushes, this.resources.scenery('bush'));
    bushMesh.castShadow = true;
    this._sceneryDetails(anchors);
    if (this.environment !== 'day') {
      const night = this.environment === 'night';
      const dawn = this.environment === 'earlyDawn';
      const mesh = this._mesh(this.resources.scenery('celestial'), this.resources.celestialMaterial(dawn ? 'dawnSun' : night ? 'moon' : 'sun'), dawn ? -170 : night ? -95 : -130, dawn ? 28 : night ? 105 : 70, -150, [night ? 10 : 13, night ? 10 : 13, night ? 10 : 13]);
      mesh.name = night ? 'distantMoon' : 'distantSun';
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      if (night) {
        const stars = this.resources.starField();
        this.scene.add(stars);
        this.meshes.push(stars);
      }
    }
  }

  _buildProceduralNavigation({ additionalSurfaces = [], additionalGroundCutouts = [], additionalDropBlockers = [],
    additionalConnections = [],
    hillGroundCutouts = null,
    groundObstacleIds = this.navObstacles.map(obstacle => obstacle.id), mergeOverlappingObstacles = false,
    dropLinks = true, maxLinks = 128, extraDropLinkOptions = {} } = {}) {
    const edge = PROCEDURAL_NAV_CLEARANCE.elevatedEdge;
    const agentRadius = PROCEDURAL_NAV_DROP_LINKS.agentRadius;
    const hillCutouts = this.hills.map(hill => ({ kind: 'rectangle', clearance: edge, bounds: {
      minX: hill.x - hill.w / 2, maxX: hill.x + hill.w / 2,
      minZ: hill.z - hill.d / 2, maxZ: hill.z + hill.d / 2,
    } }));
    const hillSurfaces = [];
    const rampSurfaces = [];
    const rampCutouts = [];
    const hillDropBlockers = [];
    for (let index = 0; index < this.hills.length; index++) {
      const hill = this.hills[index];
      const bounds = { minX: hill.x - hill.w / 2, maxX: hill.x + hill.w / 2,
        minZ: hill.z - hill.d / 2, maxZ: hill.z + hill.d / 2 };
      const minX = bounds.minX + edge, maxX = bounds.maxX - edge;
      const minZ = bounds.minZ + edge, maxZ = bounds.maxZ - edge;
      const id = `hill-${index + 1}`;
      let polygon = [[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ]];
      hillDropBlockers.push({ id: `hill-blocker-${index + 1}`, type: 'box', bounds: {
        ...bounds, minY: 0, maxY: hill.height,
      } });
      if (hill.accessible) {
        const rampMesh = this.routes.find(route => route.name === 'hillAccessRamp'
          && Math.abs(route.userData.proceduralNavigationRamp.x - hill.x) < 1e-5
          && Math.abs(route.userData.proceduralNavigationRamp.height - hill.height) < 1e-5);
        const layout = rampMesh?.userData.proceduralNavigationRamp;
        if (!layout) throw new Error(`Accessible hill ${id} is missing its procedural navigation ramp.`);
        const ramp = { ...layout, minZ: layout.hillFront, maxZ: layout.hillFront + layout.run,
          rise: layout.height };
        const rampMinX = ramp.x - ramp.width / 2 + PROCEDURAL_NAV_CLEARANCE.staircaseSide;
        const rampMaxX = ramp.x + ramp.width / 2 - PROCEDURAL_NAV_CLEARANCE.staircaseSide;
        polygon = [[minX, minZ], [maxX, minZ], [maxX, maxZ],
          [rampMaxX, maxZ], [rampMaxX, bounds.maxZ], [rampMinX, bounds.maxZ],
          [rampMinX, maxZ], [minX, maxZ]];
        const rampAngle = Math.atan2(ramp.rise, ramp.run);
        const requiredUnderRampHeight = DRONE_CONFIG.hoverHeight + agentRadius
          + ramp.thickness * Math.cos(rampAngle);
        const lowClearanceMinZ = Math.max(ramp.minZ,
          ramp.maxZ - requiredUnderRampHeight * ramp.run / ramp.rise);
        const cutoutHalfWidth = ramp.width / 2 + PROCEDURAL_NAV_CLEARANCE.staticObstacle;
        rampCutouts.push({ kind: 'polygon', points: [
          [ramp.x - cutoutHalfWidth, lowClearanceMinZ], [ramp.x + cutoutHalfWidth, lowClearanceMinZ],
          [ramp.x + ramp.width / 2, ramp.maxZ], [ramp.x - ramp.width / 2, ramp.maxZ],
        ] });
        rampSurfaces.push({ id: `${id}-ramp`, type: 'ramp', polygon: [
          [rampMinX, ramp.minZ], [rampMaxX, ramp.minZ],
          [ramp.x + ramp.width / 2, ramp.maxZ], [ramp.x - ramp.width / 2, ramp.maxZ],
        ], slope: ramp.rise / ramp.run,
        heightAt: z => ramp.rise * (ramp.maxZ - z) / ramp.run });
        hillDropBlockers.push({ id: `${id}-ramp-blocker`, type: 'box', departureOnly: true, bounds: {
          minX: ramp.x - ramp.width / 2, maxX: ramp.x + ramp.width / 2,
          minZ: ramp.minZ, maxZ: ramp.maxZ, minY: 0, maxY: ramp.rise,
        } });
      }
      hillSurfaces.push({ id, type: 'elevated', polygon, height: hill.height });
    }
    const maxDropHeight = Math.max(0, ...this.hills.map(hill => hill.height),
      ...additionalSurfaces.map(surface => surface.height ?? 0)) + PROCEDURAL_NAV_DROP_LINKS.launchLift;
    let mergedObstacleCutouts = [];
    if (mergeOverlappingObstacles) {
      const padding = PROCEDURAL_NAV_CLEARANCE.staticObstacle;
      const expanded = this.navObstacles.map(obstacle => {
        let points;
        if (obstacle.type === 'rectangle') {
          const { minX, maxX, minZ, maxZ } = obstacle.bounds;
          points = [[minX - padding, minZ - padding], [maxX + padding, minZ - padding],
            [maxX + padding, maxZ + padding], [minX - padding, maxZ + padding]];
        } else if (obstacle.type === 'circle') {
          const radius = obstacle.radius + padding;
          points = Array.from({ length: 16 }, (_, index) => {
            const angle = index * Math.PI * 2 / 16;
            return [obstacle.x + Math.cos(angle) * radius, obstacle.z + Math.sin(angle) * radius];
          });
        }
        if (!points) return { obstacle, points: null, bounds: null };
        return { obstacle, points, bounds: { minX: Math.min(...points.map(([x]) => x)),
          maxX: Math.max(...points.map(([x]) => x)), minZ: Math.min(...points.map(([, z]) => z)),
          maxZ: Math.max(...points.map(([, z]) => z)) } };
      });
      const parent = expanded.map((_, index) => index);
      const find = index => parent[index] === index ? index : (parent[index] = find(parent[index]));
      for (let i = 0; i < expanded.length; i++) for (let j = i + 1; j < expanded.length; j++) {
        const a = expanded[i].bounds, b = expanded[j].bounds;
        if (!a || !b || a.maxX < b.minX || b.maxX < a.minX || a.maxZ < b.minZ || b.maxZ < a.minZ) continue;
        const left = find(i), right = find(j);
        if (left !== right) parent[right] = left;
      }
      const clusters = new Map();
      expanded.forEach((item, index) => {
        if (!item.points) return;
        const key = find(index);
        const group = clusters.get(key) ?? [];
        group.push(item);
        clusters.set(key, group);
      });
      const mergedIds = new Set();
      const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
      for (const group of clusters.values()) {
        if (group.length < 2) continue;
        const points = group.flatMap(item => item.points).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        const lower = [], upper = [];
        for (const candidate of points) {
          while (lower.length >= 2 && cross(lower.at(-2), lower.at(-1), candidate) <= 0) lower.pop();
          lower.push(candidate);
        }
        for (const candidate of [...points].reverse()) {
          while (upper.length >= 2 && cross(upper.at(-2), upper.at(-1), candidate) <= 0) upper.pop();
          upper.push(candidate);
        }
        lower.pop(); upper.pop();
        mergedObstacleCutouts.push({ kind: 'polygon', points: lower.concat(upper) });
        for (const item of group) mergedIds.add(item.obstacle.id);
      }
      if (mergedIds.size) {
        const merged = new Set(mergedIds);
        groundObstacleIds = groundObstacleIds.filter(id => !merged.has(id));
      }
    }
    const padding = PROCEDURAL_NAV_DROP_LINKS.agentRadius + PROCEDURAL_NAV_DROP_LINKS.departureClearance;
    const padded = blockers => blockers.map(blocker => ({ ...blocker, bounds: {
      ...blocker.bounds,
      minX: blocker.bounds.minX - padding, maxX: blocker.bounds.maxX + padding,
      minZ: blocker.bounds.minZ - padding, maxZ: blocker.bounds.maxZ + padding,
    } }));
    return this._buildProceduralNavMesh({
      surfaces: [
        { id: 'ground', type: 'ground', bounds: { minX: -69.5, maxX: 69.5, minZ: -69.5, maxZ: 69.5 },
          edgeClearance: PROCEDURAL_NAV_CLEARANCE.boundaryWall,
          cutouts: [...(hillGroundCutouts ?? hillCutouts), ...rampCutouts,
            ...additionalGroundCutouts, ...mergedObstacleCutouts],
          obstacleIds: groundObstacleIds },
        ...hillSurfaces, ...additionalSurfaces,
      ],
      obstacles: this.navObstacles,
      connections: [...rampSurfaces, ...additionalConnections],
      dropLinks,
      dropLinkOptions: { maxDropHeight, maxLinks, ...extraDropLinkOptions },
      dropBlockers: padded([...hillDropBlockers, ...additionalDropBlockers]),
    });
  }

  clear() {
    super.clear();
    this.hills = [];
    this.structures = [];
    this.routes = [];
    this.bridges = [];
  }
}

// Dawn temples share unit geometry, batched tiers, and simple fixed colliders.
class DawnTempleEnvironment extends ChallengeEnvironment {
  environment = 'earlyDawn';

  _pyramid(x, z, width, tierCount, tierHeight, color = 0xe1bd7b) {
    const tiers = [];
    const height = tierCount * tierHeight;
    const topWidth = width - (tierCount - 1) * 5;
    for (let i = 0; i < tierCount; i++) {
      const size = width - i * 5;
      const y = (i + 0.5) * tierHeight;
      tiers.push([x, y, z, size, tierHeight, size]);
      this.physicsBodies.push(this.physics.addStaticBox(size / 2, tierHeight / 2, size / 2, x, y, z));
    }
    const mesh = this._terrainInstances('steppedPyramid', this.resources.templeMaterial(color), tiers,
      this.resources.templeTierGeometry());
    mesh.castShadow = true;
    // Ramp -> two-unit external landing -> top: adjoining edges, no overlapping tops.
    const end = z + topWidth / 2 + 2;
    const start = z + width / 2 + 22;
    const run = start - end, thickness = 0.3;
    const angle = Math.atan2(height, run), length = Math.hypot(height, run);
    const ramp = this._mesh(this.resources.box(1, 1, 1, false), this.resources.material(0xd8bd8e),
      x, height / 2 - thickness / 2 * Math.cos(angle), (start + end) / 2 - thickness / 2 * Math.sin(angle), [5, thickness, length]);
    ramp.rotation.x = angle;
    ramp.name = 'templeAccessRamp';
    ramp.userData.proceduralNavigationRamp = { x, highZ: end, lowZ: start,
      rise: height, run, width: 5, thickness };
    this._fixed(ramp, this.physics.RAPIER.ColliderDesc.cuboid(2.5, thickness / 2, length / 2));
    const landing = this._mesh(this.resources.box(1, 1, 1, false), this.resources.material(0xd8bd8e),
      x, height - 0.15, z + topWidth / 2 + 1, [5, 0.3, 2]);
    landing.name = 'templeLanding';
    this._fixed(landing, this.physics.RAPIER.ColliderDesc.cuboid(2.5, 0.15, 1));
    this.routes.push(ramp);
    this.structures.push({ kind: 'pyramid', mesh, x, z, width, height, topWidth,
      rampStart: start, ramp, landing });
  }

  _floating(x, z, height, colorIndex, width = 6) {
    const mesh = this._mesh(this.resources.box(1, 1, 1), this.resources.material(COLORS[colorIndex]),
      x, height, z, [width, 0.6, width]);
    mesh.name = 'floatingTemplePlatform';
    const body = this._fixed(mesh, this.physics.RAPIER.ColliderDesc.cuboid(width / 2, 0.3, width / 2));
    this.structures.push({ kind: 'floatingPlatform', mesh, body, x, z, width,
      surfaceHeight: height + 0.3, groundHeight: 0 });
  }

  _buildTempleNavigation() {
    const edge = PROCEDURAL_NAV_CLEARANCE.elevatedEdge;
    const agentRadius = PROCEDURAL_NAV_DROP_LINKS.agentRadius;
    const pyramids = this.structures.filter(structure => structure.kind === 'pyramid');
    const floating = this.structures.filter(structure => structure.kind === 'floatingPlatform');
    const surfaces = [];
    const connections = [];
    const cutouts = [];
    const dropBlockers = [];
    for (let index = 0; index < pyramids.length; index++) {
      const pyramid = pyramids[index];
      const ramp = pyramid.ramp.userData.proceduralNavigationRamp;
      const minX = pyramid.x - pyramid.topWidth / 2 + edge;
      const maxX = pyramid.x + pyramid.topWidth / 2 - edge;
      const topMinZ = pyramid.z - pyramid.topWidth / 2 + edge;
      const topMaxZ = pyramid.z + pyramid.topWidth / 2;
      const landingMinX = pyramid.x - ramp.width / 2 + PROCEDURAL_NAV_CLEARANCE.staircaseSide;
      const landingMaxX = pyramid.x + ramp.width / 2 - PROCEDURAL_NAV_CLEARANCE.staircaseSide;
      surfaces.push({ id: `pyramid-${index + 1}-top`, type: 'elevated', height: pyramid.height,
        polygon: [[minX, topMinZ], [maxX, topMinZ], [maxX, topMaxZ],
          [landingMaxX, topMaxZ], [landingMaxX, ramp.highZ],
          [landingMinX, ramp.highZ], [landingMinX, topMaxZ], [minX, topMaxZ]] });
      const rampMinX = ramp.x - ramp.width / 2 + PROCEDURAL_NAV_CLEARANCE.staircaseSide;
      const rampMaxX = ramp.x + ramp.width / 2 - PROCEDURAL_NAV_CLEARANCE.staircaseSide;
      connections.push({ id: `pyramid-${index + 1}-ramp`, type: 'ramp',
        polygon: [[rampMinX, ramp.highZ], [rampMaxX, ramp.highZ],
          [ramp.x + ramp.width / 2, ramp.lowZ], [ramp.x - ramp.width / 2, ramp.lowZ]],
        slope: ramp.rise / ramp.run,
        heightAt: z => ramp.rise * (ramp.lowZ - z) / ramp.run });
      const rampAngle = Math.atan2(ramp.rise, ramp.run);
      const requiredClearance = DRONE_CONFIG.hoverHeight + agentRadius
        + ramp.thickness * Math.cos(rampAngle);
      const lowClearanceStart = Math.max(ramp.highZ, ramp.lowZ - requiredClearance * ramp.run / ramp.rise);
      const cutoutHalfWidth = ramp.width / 2 + PROCEDURAL_NAV_CLEARANCE.staticObstacle;
      cutouts.push({ kind: 'polygon', points: [
        [ramp.x - cutoutHalfWidth, lowClearanceStart], [ramp.x + cutoutHalfWidth, lowClearanceStart],
        [ramp.x + ramp.width / 2, ramp.lowZ], [ramp.x - ramp.width / 2, ramp.lowZ],
      ] });
      const footprint = { minX: pyramid.x - pyramid.width / 2, maxX: pyramid.x + pyramid.width / 2,
        minZ: pyramid.z - pyramid.width / 2, maxZ: pyramid.z + pyramid.width / 2 };
      cutouts.push({ kind: 'rectangle', clearance: edge, bounds: footprint });
      dropBlockers.push({ id: `pyramid-${index + 1}-solid`, type: 'box', bounds: {
        ...footprint, minY: 0, maxY: pyramid.height,
      } }, { id: `pyramid-${index + 1}-ramp`, type: 'box', departureOnly: true, bounds: {
        minX: ramp.x - ramp.width / 2, maxX: ramp.x + ramp.width / 2,
        minZ: ramp.highZ, maxZ: ramp.lowZ, minY: 0, maxY: ramp.rise,
      } });
    }
    for (let index = 0; index < floating.length; index++) {
      const platform = floating[index];
      surfaces.push({ id: `floating-platform-${index + 1}`, type: 'elevated',
        bounds: { minX: platform.x - platform.width / 2, maxX: platform.x + platform.width / 2,
          minZ: platform.z - platform.width / 2, maxZ: platform.z + platform.width / 2 },
        edgeClearance: edge, height: platform.surfaceHeight });
      dropBlockers.push({ id: `floating-platform-${index + 1}-solid`, type: 'box', bounds: {
        minX: platform.x - platform.width / 2, maxX: platform.x + platform.width / 2,
        minZ: platform.z - platform.width / 2, maxZ: platform.z + platform.width / 2,
        minY: platform.surfaceHeight - 0.6, maxY: platform.surfaceHeight,
      } });
    }
    const maxDropHeight = Math.max(0, ...surfaces.map(surface => surface.height))
      + PROCEDURAL_NAV_DROP_LINKS.launchLift;
    this._buildProceduralNavMesh({
      surfaces: [{ id: 'ground', type: 'ground', bounds: { minX: -69.5, maxX: 69.5,
        minZ: -69.5, maxZ: 69.5 }, edgeClearance: PROCEDURAL_NAV_CLEARANCE.boundaryWall,
      cutouts, obstacleIds: this.navObstacles.filter(obstacle => obstacle.surfaceType !== 'elevated')
        .map(obstacle => obstacle.id) }, ...surfaces],
      connections, obstacles: this.navObstacles, dropLinks: true,
      dropLinkOptions: { maxDropHeight, maxLinks: 128 }, dropBlockers,
    });
  }
}

export class ChallengeLevel10 extends DawnTempleEnvironment {
  build() {
    if (!this._begin()) return;
    this._pyramid(-28, -30, 34, 4, 2);
    this._pyramid(32, 22, 22, 3, 1.5, 0xefdaa2);
    for (const [x, z, height, color] of [[-48, 18, 13, 1], [15, -40, 17, 0], [45, -15, 21, 3]]) {
      this._floating(x, z, height, color);
    }
    this._finish([[-53, -48], [-52, 43], [52, 42], [51, -47], [12, 48]]);
    this._buildTempleNavigation();
  }
}

export class ChallengeLevel11 extends DawnTempleEnvironment {
  build() {
    if (!this._begin()) return;
    this._pyramid(32, -32, 36, 5, 2, 0xe1bd7b);
    this._pyramid(-35, -24, 26, 4, 1.8, 0xefdaa2);
    this._pyramid(-32, 32, 20, 3, 1.6, 0xe1bd7b);
    for (const [x, z, height, color] of [[5, -45, 14, 0], [50, 18, 19, 1], [24, 42, 24, 3], [-52, 5, 16, 2]]) {
      this._floating(x, z, height, color);
    }
    this._finish([[-55, -50], [53, -53], [52, 45], [-53, 49], [0, 52]]);
    this._buildTempleNavigation();
  }
}

export class ChallengeLevel12 extends ChallengeEnvironment {
  build() {
    const centerX = 0, centerZ = -22, width = 34, depth = 24, surfaceY = 1.05;
    if (!this._beginPoolGround(centerX, centerZ, width, depth)) return;
    const shallowBottomY = 0.12, deepBottomY = -3;
    const shelfWidth = 3.5, transitionWidth = 4;
    const halfWidth = width / 2, halfDepth = depth / 2;
    const basinHeightAt = (x, z) => {
      const inset = Math.min(halfWidth - Math.abs(x), halfDepth - Math.abs(z));
      const t = THREE.MathUtils.smoothstep(inset, shelfWidth, shelfWidth + transitionWidth);
      return THREE.MathUtils.lerp(shallowBottomY, deepBottomY, t);
    };
    const waterVolume = Object.freeze({
      id: 'challenge-12-pool',
      minX: centerX - width / 2, maxX: centerX + width / 2,
      minZ: centerZ - depth / 2, maxZ: centerZ + depth / 2,
      surfaceY,
      containsHorizontalPosition(x, z, margin = 0) {
        return x >= this.minX - margin && x <= this.maxX + margin
          && z >= this.minZ - margin && z <= this.maxZ + margin;
      },
      containsPosition(position) {
        return this.containsHorizontalPosition(position.x, position.z)
          && position.y <= this.surfaceY;
      },
      getSurfaceHeight() { return this.surfaceY; },
      getBottomHeight(x, z) { return basinHeightAt(x - centerX, z - centerZ); },
    });
    this.waterVolumes = Object.freeze([waterVolume]);
    this.waterRegion = waterVolume;

    // A single modest-resolution basin mesh supplies both the visible bottom and
    // the static collision surface, keeping the shelf, slope and center aligned.
    this.basinGeometry = new THREE.PlaneGeometry(width, depth, 16, 12);
    const basinPositions = this.basinGeometry.attributes.position;
    const basinColors = [];
    for (let i = 0; i < basinPositions.count; i++) {
      const x = basinPositions.getX(i), z = basinPositions.getY(i);
      basinPositions.setZ(i, basinHeightAt(x, z));
      const broadPatch = Math.sin(x * 0.24 + z * 0.17) * Math.sin(z * 0.29 - x * 0.11);
      const finePatch = Math.sin(x * 0.73 - z * 0.51) * Math.sin(z * 0.91 + x * 0.38);
      const variation = THREE.MathUtils.clamp(0.5 + broadPatch * 0.30 + finePatch * 0.20, 0, 1);
      const sand = new THREE.Color(0xc99652).lerp(new THREE.Color(0xffdda0), variation);
      basinColors.push(sand.r, sand.g, sand.b);
    }
    this.basinGeometry.setAttribute('color', new THREE.Float32BufferAttribute(basinColors, 3));
    this.basinGeometry.computeVertexNormals();
    const basin = this._mesh(this.basinGeometry, this.resources.vertexMaterial('sand'), centerX, 0, centerZ);
    basin.rotation.x = -Math.PI / 2;
    basin.name = 'poolBasin';
    const basinCollider = this.physics.RAPIER.ColliderDesc.trimesh(
      Float32Array.from(basinPositions.array),
      Uint32Array.from(this.basinGeometry.index.array)
    );
    this._fixed(basin, basinCollider);
    const rockGeometry = this.resources.scenery('rock');
    const rockMaterial = this.resources.vertexMaterial('rock');
    this.underwaterRockMaterial = rockMaterial.clone();
    this.underwaterRockMaterial.color.set(0xb9aa94);
    const rockPlacement = (x, z, sx, sy, sz, rotation) =>
      [centerX + x, basinHeightAt(x, z) + sy * 0.72, centerZ + z, sx, sy, sz, rotation];
    this._terrainInstances('underwaterRocks', this.underwaterRockMaterial, [
      rockPlacement(-12.4, -7.8, 0.55, 0.32, 0.45, 0.4),
      rockPlacement(-8.1, 5.4, 0.42, 0.26, 0.50, 1.7),
      rockPlacement(-5.7, -2.8, 0.70, 0.38, 0.55, 2.4),
      rockPlacement(-2.2, 7.1, 0.38, 0.22, 0.34, 0.9),
      rockPlacement(1.8, -6.9, 0.48, 0.30, 0.62, 1.3),
      rockPlacement(4.6, 3.8, 0.62, 0.34, 0.48, 2.8),
      rockPlacement(7.9, -1.4, 0.35, 0.24, 0.42, 0.2),
      rockPlacement(10.8, 7.0, 0.58, 0.31, 0.46, 2.0),
      rockPlacement(12.5, -6.3, 0.44, 0.28, 0.56, 1.0),
      rockPlacement(0.2, 1.1, 0.52, 0.27, 0.40, 2.5),
    ], rockGeometry);
    const emergentRocks = this._terrainInstances('emergentPoolRocks', rockMaterial, [
      rockPlacement(-13.8, 2.0, 1.35, 1.05, 1.10, 0.5),
      rockPlacement(12.8, -2.7, 1.15, 0.92, 1.35, 2.1),
      rockPlacement(-9.6, -8.8, 0.95, 0.82, 1.05, 1.4),
    ], rockGeometry);
    emergentRocks.castShadow = true;
    const bank = this.resources.material(0xdab66e, 0.88);
    for (const [x, z, w, d] of [
      [centerX, centerZ - depth / 2 - 1.5, width + 6, 3],
      [centerX, centerZ + depth / 2 + 1.5, width + 6, 3],
      [centerX - width / 2 - 1.5, centerZ, 3, depth],
      [centerX + width / 2 + 1.5, centerZ, 3, depth],
    ]) {
      const edge = this._box(w, 4.40, d, x, -1.00, z, bank.color.getHex(), false);
      edge.name = 'poolBank';
    }

    this.water = new PoolWater({
      createMesh: (...args) => this._mesh(...args),
      centerX, centerZ, width, depth, surfaceY,
      sunlight: {
        position: this.sunWorldPosition,
        reflection: true,
        waveLighting: true,
      },
      skyReflection: true,
      cloudReflection: {
        enabled: true,
        clouds: this._getCloudDescriptors(),
      },
      caustics: true,
      rippleCenters: [[-13.8, 2.0], [12.8, -2.7], [-9.6, -8.8]],
      quality: this.waterQuality,
      debug: true,
    });
    this.waterSurface = this.water.object3D;

    this._finish([[-38, -32], [39, -31], [-38, 26], [39, 27]]);
  }

  _beginPoolGround(centerX, centerZ, width, depth) {
    if (this.meshes.length) return false;
    const edge = 70;
    const minX = centerX - width / 2, maxX = centerX + width / 2;
    const minZ = centerZ - depth / 2, maxZ = centerZ + depth / 2;
    const slabs = [
      [140, minZ + edge, 0, (minZ - edge) / 2],
      [140, edge - maxZ, 0, (maxZ + edge) / 2],
      [minX + edge, depth, (minX - edge) / 2, centerZ],
      [edge - maxX, depth, (maxX + edge) / 2, centerZ],
    ];
    for (const [w, d, x, z] of slabs) {
      this._checkerBase(w, 1, d, x, -0.5, z, 0x52b86c);
      const grass = this._mesh(
        this.resources.checkerGrass(x, z, w, d),
        this.resources.vertexMaterial('grass'), 0, 0.002, 0
      );
      grass.name = 'groundCheckerGrass';
      grass.castShadow = false;
    }
    this._box(140, 3, 1, 0, 1.5, -edge, 0x326d99, false);
    this._box(140, 3, 1, 0, 1.5, edge, 0x326d99, false);
    this._box(1, 3, 140, -edge, 1.5, 0, 0x326d99, false);
    this._box(1, 3, 140, edge, 1.5, 0, 0x326d99, false);
    return true;
  }

  update(dt) {
    this.water?.update(dt);
  }

  setWaterQuality(quality) {
    this.waterQuality = quality;
    this.water?.setQuality(quality);
  }

  clear() {
    super.clear();
    this.water?.dispose();
    this.basinGeometry?.dispose();
    this.underwaterRockMaterial?.dispose();
    this.water = null;
    this.basinGeometry = null;
    this.underwaterRockMaterial = null;
    this.waterSurface = null;
    this.waterRegion = null;
    this.waterVolumes = [];
  }
}

/** Public Level 12: a lightweight, colorful snow playground. */
export class SnowValleyLevel extends ChallengeLevel1 {
  build() {
    if (this.meshes.length) return;
    const snowDiagnostic = typeof window === 'undefined'
      ? null
      : new URLSearchParams(window.location.search).get('snowDiag');
    const snow = 0xeaf6ff;
    const snowBlue = 0xc8e4f4;
    const ice = 0x32c6d8;
    const lavender = 0x7185d8;
    const coral = 0xf27f91;
    const edge = 70;

    this._checkerBase(140, 1, 140, 0, -0.5, 0, snowBlue);
    const ground = this._mesh(this.resources.snowChecker(0, 0, 140, 140),
      this.resources.vertexMaterial('snowChecker'), 0, 0.002, 0);
    ground.name = 'snowCheckerGround';
    ground.castShadow = false;
    this._box(140, 3, 1, 0, 1.5, -edge, lavender, false);
    this._box(140, 3, 1, 0, 1.5, edge, lavender, false);
    this._box(1, 3, 140, -edge, 1.5, 0, lavender, false);
    this._box(1, 3, 140, edge, 1.5, 0, lavender, false);

    // Broad, ordinary-collision steps lead from the meadow to the lookout.
    for (let i = 0; i < 7; i++) {
      const height = (i + 1) * 0.55;
      this._box(8, height, 3.2, 18, height / 2, -8 - i * 3.2, ice);
      const snowThickness = 0.16;
      const cap = this._mesh(this.resources.box(8, snowThickness, 3.2, true), this.resources.material(snow),
        18, height + snowThickness / 2, -8 - i * 3.2);
      cap.name = 'snowStepCap';
      this._applySnowSurface(cap, 18, -8 - i * 3.2, 8, 3.2, snowThickness, 1.6);
      this._applySnowDiagnostic(cap, 'caps', snowDiagnostic, {
        geometry: this.resources.box(8, snowThickness, 3.2, false),
        material: this.resources.material(snow),
      });
      this._applySnowDiagnostic(cap, `cap-${i}`, snowDiagnostic);
      this._applySnowDiagnostic(this.meshes[this.meshes.length - 2], 'steps', snowDiagnostic);
    }

    // Lookout: solid sides with a broad snow top.
    const lookoutBodyHeight = 0.8;
    const lookoutBodyY = 4.0;
    const lookoutBodyTop = lookoutBodyY + lookoutBodyHeight / 2;
    this._box(18, lookoutBodyHeight, 14, 18, lookoutBodyY, -31, lavender);
    const lookoutSnowThickness = 0.16;
    const lookoutSnowSink = 0.08;
    const lookoutTop = this._mesh(this.resources.box(18, lookoutSnowThickness, 14, true), this.resources.material(snow),
      18, lookoutBodyTop + lookoutSnowThickness / 2 - lookoutSnowSink, -31);
    lookoutTop.name = 'snowLookoutTop';
    this._applySnowSurface(lookoutTop, 18, -31, 18, 14, lookoutSnowThickness, 2.5);
    this._applySnowDiagnostic(lookoutTop, 'lookout-surface', snowDiagnostic);
    this._applySnowDiagnostic(this.meshes[this.meshes.length - 2], 'lookout-body', snowDiagnostic);
    this._tree(25, -33, 0.9, lookoutBodyTop + lookoutSnowThickness);
    this._rock(10, -27, 1.4, snowBlue);
    this._rock(27, -25, 0.9, coral);

    // A simple ice arch landmark in the opposite side of the valley.
    this._box(2.8, 5.5, 2.8, -25, 2.75, 18, ice);
    this._box(2.8, 5.5, 2.8, -15, 2.75, 18, ice);
    this._box(12.8, 1.0, 2.8, -20, 6.25, 18, lavender);
    this._box(3.2, 0.25, 3.2, -25, 5.625, 18, snow);
    this._box(3.2, 0.25, 3.2, -15, 5.625, 18, snow);
    for (const mesh of this.meshes) {
      if (mesh.name === 'snowStepCap' || mesh.name === 'snowLookoutTop') continue;
      if (mesh.position.x < -10 && mesh.position.x > -35 && mesh.position.z > 10 && mesh.position.z < 26) {
        this._applySnowDiagnostic(mesh, 'ice-arch', snowDiagnostic);
      }
    }
    for (const [x, z, size] of [[-32, 13, 1.1], [-10, 23, 0.8], [-31, 27, 0.9], [3, 8, 0.7]]) {
      this._rock(x, z, size, snowBlue);
    }

    for (const [x, z, size] of [[-34, -28, 1], [-42, -8, 0.8], [-34, 36, 1.1], [5, 35, 0.9], [43, 25, 0.8]]) {
      this._tree(x, z, size, 0);
    }
    this._snowDrifts([[-28, -12, 1.4], [-7, -22, 1.1], [35, 4, 1.25], [38, -12, 0.9], [-39, 7, 1.1]]);
    this._buildClouds();
    const steps = Array.from({ length: 7 }, (_, index) => ({
      id: `snow-step-${index + 1}`, x: 18, z: -8 - index * 3.2,
      width: 8, depth: 3.2, height: (index + 1) * 0.55,
    }));
    const lookout = { x: 18, z: -31, width: 18, depth: 14, height: lookoutBodyTop };
    const groundObstacles = this.navObstacles.filter(obstacle => obstacle.surfaceType !== 'elevated');
    const elevatedObstacles = this.navObstacles.filter(obstacle => obstacle.surfaceType === 'elevated');
    const stepMinZ = Math.min(...steps.map(step => step.z - step.depth / 2));
    const stepMaxZ = Math.max(...steps.map(step => step.z + step.depth / 2));
    const stairCutout = { kind: 'rectangle', clearance: PROCEDURAL_NAV_CLEARANCE.staticObstacle,
      bounds: { minX: 18 - 4, maxX: 18 + 4, minZ: stepMinZ, maxZ: stepMaxZ } };
    const padding = PROCEDURAL_NAV_DROP_LINKS.agentRadius + PROCEDURAL_NAV_DROP_LINKS.departureClearance;
    const padBlocker = blocker => ({ ...blocker, bounds: { ...blocker.bounds,
      minX: blocker.bounds.minX - padding, maxX: blocker.bounds.maxX + padding,
      minZ: blocker.bounds.minZ - padding, maxZ: blocker.bounds.maxZ + padding } });
    this._buildProceduralNavMesh({
      surfaces: [
        { id: 'snow-meadow', type: 'ground', bounds: { minX: -69.5, maxX: 69.5,
          minZ: -69.5, maxZ: 69.5 }, edgeClearance: PROCEDURAL_NAV_CLEARANCE.boundaryWall,
        cutouts: [stairCutout], obstacleIds: groundObstacles.map(obstacle => obstacle.id) },
        ...steps.map(step => ({ id: step.id, type: 'elevated', height: step.height,
          bounds: { minX: step.x - step.width / 2, maxX: step.x + step.width / 2,
            minZ: step.z - step.depth / 2, maxZ: step.z + step.depth / 2 },
          edgeClearance: PROCEDURAL_NAV_CLEARANCE.elevatedEdge })),
        { id: 'snow-lookout', type: 'elevated', height: lookout.height,
          bounds: { minX: lookout.x - lookout.width / 2, maxX: lookout.x + lookout.width / 2,
            minZ: lookout.z - lookout.depth / 2, maxZ: lookout.z + lookout.depth / 2 },
          edgeClearance: PROCEDURAL_NAV_CLEARANCE.elevatedEdge,
          obstacleIds: elevatedObstacles.map(obstacle => obstacle.id) },
      ],
      obstacles: this.navObstacles,
      dropLinks: true,
      dropLinkOptions: { maxDropHeight: lookout.height + PROCEDURAL_NAV_DROP_LINKS.launchLift, maxLinks: 128 },
      dropBlockers: [
        ...steps.map(step => padBlocker({ id: step.id, type: 'box', bounds: {
          minX: step.x - step.width / 2, maxX: step.x + step.width / 2,
          minZ: step.z - step.depth / 2, maxZ: step.z + step.depth / 2,
          minY: 0, maxY: step.height,
        } })),
        padBlocker({ id: 'snow-lookout-body', type: 'box', bounds: {
          minX: lookout.x - lookout.width / 2, maxX: lookout.x + lookout.width / 2,
          minZ: lookout.z - lookout.depth / 2, maxZ: lookout.z + lookout.depth / 2,
          minY: lookout.height - lookoutBodyHeight, maxY: lookout.height,
        } }),
      ],
    });
  }

  _rock(x, z, size, color) {
    const rock = this._mesh(this.resources.scenery('rock'), this.resources.material(color), x, size * 0.55, z,
      [size * 1.25, size * 0.8, size]);
    rock.name = 'snowRock';
    rock.rotation.y = x * 0.13;
  }

  _applySnowSurface(mesh, centerX, centerZ, width, depth, thickness, tileSize) {
    mesh.geometry = this.resources.snowCheckerBox(centerX, centerZ, width, depth, thickness, tileSize);
    mesh.material = this.resources.vertexMaterial('snowChecker');
    // The underlying step/platform is the only collision and shadow caster.
    // Keeping this thin visual cap out of the shadow map prevents coplanar
    // cap/body depth from becoming a moving black shadow across the camera.
    mesh.castShadow = false;
    mesh.receiveShadow = false;
  }

  _applySnowDiagnostic(mesh, group, mode, alternatives = {}) {
    if (!mode || !mesh) return;
    const hide = mode === `hide-${group}`;
    const noShadows = mode === `${group}-no-shadows`;
    if (mode === 'caps-simple-material' && group === 'caps' && alternatives.material) {
      mesh.material = alternatives.material;
    }
    if (mode === 'caps-simple-geometry' && group === 'caps' && alternatives.geometry) {
      mesh.geometry = alternatives.geometry;
      mesh.material = alternatives.material;
    }
    if (hide) mesh.visible = false;
    if (noShadows) {
      mesh.castShadow = false;
      mesh.receiveShadow = false;
    }
  }

  _snowDrifts(positions) {
    this._terrainInstances('snowDrifts', this.resources.material(0xf8fdff),
      positions.map(([x, z, size]) => [x, size * 0.28, z, size * 2.2, size * 0.55, size, x * 0.1]),
      this.resources.scenery('cloud'));
  }

  _tree(x, z, size, groundY) {
    const trunk = this._mesh(this.resources.scenery('trunk'), this.resources.material(0x8a5638), x,
      groundY + 1.5 * size, z, [size, size, size]);
    trunk.name = 'snowTreeTrunk';
    const canopy = this._mesh(this.resources.scenery('canopy'), this.resources.material(0x168b83), x,
      groundY + 4 * size, z, [2.3 * size, 2.6 * size, 2.1 * size]);
    canopy.name = 'snowPine';
    canopy.rotation.y = x * 0.13;
    const body = this.physics.world.createRigidBody(this.physics.RAPIER.RigidBodyDesc.fixed()
      .setTranslation(x, groundY + 1.5 * size, z));
    this.physics.world.createCollider(this.physics.RAPIER.ColliderDesc.cylinder(1.5 * size, 0.4 * size)
      .setFriction(0.9), body);
    this.physicsBodies.push(body);
    this.navObstacles.push({ id: `snow-tree-${x}-${z}-${size}`, type: 'circle', x, z,
      radius: 0.4 * size, minY: groundY, maxY: groundY + 3 * size,
      surfaceType: groundY > 0 ? 'elevated' : 'ground' });
  }
}

/** Public Level 13: a compact, beginner-friendly snowy maze. */
export class SnowMazeLevel extends SnowValleyLevel {
  build() {
    if (this.meshes.length) return;
    const snow = 0xeaf6ff;
    const snowBlue = 0xc8e4f4;
    const ice = 0x32c6d8;
    const lavender = 0x7185d8;
    const wallHeight = 4.5;
    const wallThickness = 1;
    const cellSize = 5;
    const originX = -28;
    const originZ = -14;
    const rows = 5;
    const columns = 5;

    this._checkerBase(140, 1, 140, 0, -0.5, 0, snowBlue);
    const ground = this._mesh(this.resources.snowChecker(0, 0, 140, 140),
      this.resources.vertexMaterial('snowChecker'), 0, 0.002, 0);
    ground.name = 'snowMazeCheckerGround';
    ground.castShadow = false;

    // Keep the surrounding meadow contained while leaving the maze itself open.
    this._mazeWall(140, 1, 0, -70, wallHeight, lavender, snow, false);
    this._mazeWall(140, 1, 0, 70, wallHeight, lavender, snow, false);
    this._mazeWall(1, 140, -70, 0, wallHeight, lavender, snow, false);
    this._mazeWall(1, 140, 70, 0, wallHeight, lavender, snow, false);

    // A deliberate route from the south entrance to the north exit, with
    // short branches that create readable dead ends for new players.
    const route = [
      [0, 4], [0, 3], [1, 3], [1, 2], [2, 2],
      [2, 1], [3, 1], [3, 0], [4, 0],
    ];
    const branches = [
      [[0, 3], [0, 2], [0, 1]],
      [[1, 2], [1, 1]],
      [[2, 2], [2, 3], [3, 3], [3, 4]],
      [[2, 1], [2, 0]],
      [[3, 1], [4, 1], [4, 2]],
    ];
    const openEdges = new Set();
    const edgeKey = (a, b) => {
      const first = `${a[0]},${a[1]}`;
      const second = `${b[0]},${b[1]}`;
      return first < second ? `${first}|${second}` : `${second}|${first}`;
    };
    const openPath = path => {
      for (let i = 1; i < path.length; i++) openEdges.add(edgeKey(path[i - 1], path[i]));
    };
    openPath(route);
    branches.forEach(openPath);

    const vertical = new Map();
    const horizontal = new Map();
    const addSegment = (map, boundary, index) => {
      if (!map.has(boundary)) map.set(boundary, []);
      map.get(boundary).push(index);
    };
    const isOpen = (a, b) => openEdges.has(edgeKey(a, b));

    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const cell = [column, row];
        if (column === 0) addSegment(vertical, 0, row);
        if (column === columns - 1) addSegment(vertical, columns, row);
        if (column < columns - 1 && !isOpen(cell, [column + 1, row])) {
          addSegment(vertical, column + 1, row);
        }
        if (row === 0 && !(column === 4 && row === 0)) addSegment(horizontal, 0, column);
        if (row === rows - 1 && !(column === 0 && row === rows - 1)) {
          addSegment(horizontal, rows, column);
        }
        if (row < rows - 1 && !isOpen(cell, [column, row + 1])) {
          addSegment(horizontal, row + 1, column);
        }
      }
    }

    for (const [boundary, indices] of vertical) {
      this._addMazeRuns(indices, run => {
        const x = originX + boundary * cellSize;
        const z = originZ + (run.start + run.length / 2) * cellSize;
        this._mazeWall(wallThickness, run.length * cellSize, x, z, wallHeight, lavender, snow);
      });
    }
    for (const [boundary, indices] of horizontal) {
      this._addMazeRuns(indices, run => {
        const x = originX + (run.start + run.length / 2) * cellSize;
        const z = originZ + boundary * cellSize;
        this._mazeWall(run.length * cellSize, wallThickness, x, z, wallHeight, ice, snow);
      });
    }

    const entranceZ = originZ + rows * cellSize;
    const exitZ = originZ;
    this._mazeMarker(originX, entranceZ, ice);
    this._mazeMarker(originX + cellSize, entranceZ, ice);
    this._mazeMarker(originX + 4 * cellSize, exitZ, lavender);
    this._mazeMarker(originX + 5 * cellSize, exitZ, lavender);

    // The surrounding meadow remains open so the player approaches the maze
    // from outside and can leave again after reaching the exit.
    for (const [x, z, size] of [[-43, -31, 1], [22, -28, 0.9], [-42, 22, 1.1], [30, 20, 0.8], [35, -5, 1]]) {
      this._tree(x, z, size, 0);
    }
    for (const [x, z, size] of [[-38, -4, 1.2], [19, 3, 0.9], [-5, 27, 1.1], [38, 30, 0.8]]) {
      this._rock(x, z, size, snowBlue);
    }
    this._snowDrifts([[-44, 8, 1.2], [18, -16, 1], [31, 5, 1.3], [-5, 31, 0.9]]);
    this._buildClouds();
    this._buildMazeNavigation({ originX, originZ, rows, columns, cellSize, openEdges, edgeKey,
      entrance: [0, rows - 1], exit: [columns - 1, 0] });
  }

  _addMazeRuns(indices, callback) {
    const sorted = [...new Set(indices)].sort((a, b) => a - b);
    if (!sorted.length) return;
    let start = sorted[0];
    let previous = start;
    for (let i = 1; i <= sorted.length; i++) {
      if (sorted[i] !== previous + 1) {
        callback({ start, length: previous - start + 1 });
        start = sorted[i];
      }
      previous = sorted[i];
    }
  }

  _buildMazeNavigation({ originX, originZ, rows, columns, cellSize, openEdges, edgeKey, entrance, exit }) {
    const inset = 1.05; // half wall thickness plus the Drone's static obstacle clearance
    const join = 0.001;
    const worldMin = -69.5, worldMax = 69.5;
    const surfaces = [];
    const rect = (id, minX, maxX, minZ, maxZ) => {
      if (maxX - minX < 1.1 || maxZ - minZ < 1.1) return;
      surfaces.push({ id, type: 'ground', bounds: { minX, maxX, minZ, maxZ } });
    };
    const opened = (a, b) => openEdges.has(edgeKey(a, b));

    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const x0 = originX + column * cellSize, z0 = originZ + row * cellSize;
        const x1 = x0 + cellSize, z1 = z0 + cellSize;
        rect(`maze-cell-${column}-${row}`, x0 + inset, x1 - inset, z0 + inset, z1 - inset);
        if (column + 1 < columns && opened([column, row], [column + 1, row])) {
          rect(`maze-east-door-${column}-${row}`, x1 - inset, x1 + inset,
            z0 + inset - join, z1 - inset + join);
        }
        if (row + 1 < rows && opened([column, row], [column, row + 1])) {
          rect(`maze-south-door-${column}-${row}`, x0 + inset - join, x1 - inset + join,
            z1 - inset, z1 + inset);
        }
      }
    }

    const entranceX0 = originX + entrance[0] * cellSize + inset;
    const entranceX1 = originX + (entrance[0] + 1) * cellSize - inset;
    const exitX0 = originX + exit[0] * cellSize + inset;
    const exitX1 = originX + (exit[0] + 1) * cellSize - inset;
    rect('maze-entrance', entranceX0, entranceX1, originZ + rows * cellSize - inset,
      originZ + rows * cellSize + inset);
    rect('maze-exit', exitX0, exitX1, originZ - inset, originZ + inset);
    const mazeMinX = originX - inset, mazeMaxX = originX + columns * cellSize + inset;
    const mazeMinZ = originZ - inset, mazeMaxZ = originZ + rows * cellSize + inset;
    const cuts = [...new Set([worldMin, mazeMinX, mazeMaxX, worldMax, entranceX0, entranceX1, exitX0, exitX1])]
      .sort((a, b) => a - b);
    for (let i = 0; i + 1 < cuts.length; i++) {
      rect(`snowfield-north-${i}`, cuts[i], cuts[i + 1], worldMin, mazeMinZ);
      rect(`snowfield-south-${i}`, cuts[i], cuts[i + 1], mazeMaxZ, worldMax);
    }
    rect('snowfield-west', worldMin, mazeMinX, mazeMinZ, mazeMaxZ);
    rect('snowfield-east', mazeMaxX, worldMax, mazeMinZ, mazeMaxZ);

    const trees = this.navObstacles.filter(obstacle => obstacle.surfaceType === 'ground');
    this._buildProceduralNavMesh({ surfaces, obstacles: trees, dropLinks: false });
  }

  _mazeWall(width, depth, x, z, height, color, snow, rounded = true) {
    // Keep each wall's assigned hue while adding depth through vertex colors.
    // The midpoint remains the original color so the existing wall grouping is
    // still immediately recognizable in both maze levels.
    const geometry = this.resources.box(width, height, depth, rounded).clone();
    const base = new THREE.Color(color);
    const hsl = {};
    base.getHSL(hsl);
    const bottom = new THREE.Color().setHSL(hsl.h, hsl.s, THREE.MathUtils.clamp(hsl.l - 0.2, 0, 1));
    const top = new THREE.Color().setHSL(hsl.h, hsl.s, THREE.MathUtils.clamp(hsl.l + 0.2, 0, 1));
    const positions = geometry.attributes.position;
    const colors = [];
    const smoothstep = value => value * value * (3 - 2 * value);
    for (let i = 0; i < positions.count; i++) {
      const heightT = THREE.MathUtils.clamp(positions.getY(i) / height + 0.5, 0, 1);
      const colorAtHeight = heightT < 0.5
        ? bottom.clone().lerp(base, smoothstep(heightT * 2))
        : base.clone().lerp(top, smoothstep((heightT - 0.5) * 2));
      // A restrained deterministic shift along the wall avoids a uniform,
      // painted look without changing the wall's assigned color family.
      const along = width >= depth ? positions.getX(i) / width + 0.5 : positions.getZ(i) / depth + 0.5;
      const edgeShift = Math.sin(THREE.MathUtils.clamp(along, 0, 1) * Math.PI) * Math.abs(heightT - 0.5) * 0.08;
      colorAtHeight.multiplyScalar(1 + edgeShift);
      colors.push(colorAtHeight.r, colorAtHeight.g, colorAtHeight.b);
    }
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const wall = this._mesh(geometry, this.resources.vertexMaterial('mazeWall'), x, height / 2, z);
    wall.name = 'snowMazeWall';
    this.physicsBodies.push(this.physics.addStaticBox(width / 2, height / 2, depth / 2, x, height / 2, z));
    const capHeight = 0.14;
    const cap = this._mesh(this.resources.box(width, capHeight, depth, rounded), this.resources.material(snow),
      x, height + capHeight / 2, z);
    cap.name = 'snowMazeWallCap';
    cap.castShadow = false;
    cap.receiveShadow = false;
  }

  _mazeMarker(x, z, color) {
    this._box(0.8, 4.8, 0.8, x, 2.4, z, color, true);
  }
}

/** Public Level 14: a roof-covered, beginner-friendly frozen labyrinth. */
export class FrozenLabyrinthLevel extends SnowMazeLevel {
  build() {
    if (this.meshes.length) return;
    const snow = 0xeaf6ff;
    const snowBlue = 0xc8e4f4;
    const ice = 0x32c6d8;
    const lavender = 0x7185d8;
    const roofBlue = 0x4d6094;
    const wallHeight = 4.8;
    const wallThickness = 1;
    const cellSize = 5;
    const originX = -17.5;
    const originZ = -17.5;
    const rows = 7;
    const columns = 7;

    this._checkerBase(140, 1, 140, 0, -0.5, 0, snowBlue);
    const ground = this._mesh(this.resources.snowChecker(0, 0, 140, 140),
      this.resources.vertexMaterial('snowChecker'), 0, 0.002, 0);
    ground.name = 'frozenLabyrinthCheckerGround';
    ground.castShadow = false;

    // The perimeter keeps the outdoor play area contained, including the corners.
    this._mazeWall(140, 1, 0, -70, wallHeight, lavender, snow, false);
    this._mazeWall(140, 1, 0, 70, wallHeight, lavender, snow, false);
    this._mazeWall(1, 140, -70, 0, wallHeight, lavender, snow, false);
    this._mazeWall(1, 140, 70, 0, wallHeight, lavender, snow, false);

    // Main route: long straight sections connect the south entrance to the north exit.
    const route = [
      [0, 6], [0, 5], [0, 4], [1, 4], [2, 4], [3, 4],
      [3, 3], [3, 2], [4, 2], [5, 2], [6, 2], [6, 1], [6, 0],
    ];
    // This branch rejoins the route to form an intentional western/central loop.
    const branches = [
      [[0, 4], [0, 3], [1, 3], [2, 3], [2, 2], [2, 1], [3, 1], [4, 1], [4, 2]],
      [[1, 4], [1, 5], [2, 5], [2, 6]],
      [[5, 2], [5, 3], [5, 4], [4, 4]],
      [[6, 1], [5, 1]],
    ];
    const openEdges = new Set();
    const edgeKey = (a, b) => {
      const first = `${a[0]},${a[1]}`;
      const second = `${b[0]},${b[1]}`;
      return first < second ? `${first}|${second}` : `${second}|${first}`;
    };
    const openPath = path => {
      for (let i = 1; i < path.length; i++) openEdges.add(edgeKey(path[i - 1], path[i]));
    };
    openPath(route);
    branches.forEach(openPath);

    const vertical = new Map();
    const horizontal = new Map();
    const addSegment = (map, boundary, index) => {
      if (!map.has(boundary)) map.set(boundary, []);
      map.get(boundary).push(index);
    };
    const isOpen = (a, b) => openEdges.has(edgeKey(a, b));
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const cell = [column, row];
        if (column === 0) addSegment(vertical, 0, row);
        if (column === columns - 1) addSegment(vertical, columns, row);
        if (column < columns - 1 && !isOpen(cell, [column + 1, row])) {
          addSegment(vertical, column + 1, row);
        }
        if (row === 0 && !(column === columns - 1 && row === 0)) addSegment(horizontal, 0, column);
        if (row === rows - 1 && !(column === 0 && row === rows - 1)) {
          addSegment(horizontal, rows, column);
        }
        if (row < rows - 1 && !isOpen(cell, [column, row + 1])) {
          addSegment(horizontal, row + 1, column);
        }
      }
    }
    for (const [boundary, indices] of vertical) {
      this._addMazeRuns(indices, run => {
        this._mazeWall(wallThickness, run.length * cellSize,
          originX + boundary * cellSize,
          originZ + (run.start + run.length / 2) * cellSize,
          wallHeight, lavender, snow);
      });
    }
    for (const [boundary, indices] of horizontal) {
      this._addMazeRuns(indices, run => {
        this._mazeWall(run.length * cellSize, wallThickness,
          originX + (run.start + run.length / 2) * cellSize,
          originZ + boundary * cellSize,
          wallHeight, ice, snow);
      });
    }

    // A single fixed roof slab encloses the maze without adding corridor obstacles.
    const roof = this._box(38, 0.35, 38, 0, 5.0, 0, roofBlue, false);
    roof.name = 'frozenLabyrinthRoof';
    const snowRoof = this._mesh(this.resources.box(39, 0.14, 39, false), this.resources.material(snow), 0, 5.245, 0);
    snowRoof.name = 'frozenLabyrinthSnowRoof';
    snowRoof.castShadow = false;
    snowRoof.receiveShadow = false;

    const entranceZ = originZ + rows * cellSize;
    const exitZ = originZ;
    this._mazeMarker(originX, entranceZ, ice);
    this._mazeMarker(originX + cellSize, entranceZ, ice);
    this._mazeMarker(originX + 6 * cellSize, exitZ, lavender);
    this._mazeMarker(originX + 7 * cellSize, exitZ, lavender);

    // The surrounding snowfield stays open for exploration outside the fortress.
    for (const [x, z, size] of [[-43, -31, 1], [28, -30, 0.9], [-43, 25, 1.1], [35, 24, 0.8], [42, -4, 1]]) {
      this._tree(x, z, size, 0);
    }
    for (const [x, z, size] of [[-38, -5, 1.2], [30, 4, 0.9], [-6, 31, 1.1], [42, 34, 0.8]]) {
      this._rock(x, z, size, snowBlue);
    }
    this._snowDrifts([[-44, 8, 1.2], [27, -16, 1], [39, 10, 1.3], [-7, 34, 0.9]]);
    this._buildClouds();
    this._buildMazeNavigation({ originX, originZ, rows, columns, cellSize, openEdges, edgeKey,
      entrance: [0, rows - 1], exit: [columns - 1, 0] });
  }
}

/** Public Level 15: an open winter playground with elevated ice routes. */
export class FrozenHighlandsLevel extends SnowValleyLevel {
  build() {
    if (this.meshes.length) return;
    this.highlandDropBlockers = [];
    const snow = 0xeaf6ff;
    const snowBlue = 0xc8e4f4;
    const ice = 0x32c6d8;
    const lavender = 0x7185d8;
    const deepIce = 0x326aa8;

    this._checkerBase(140, 1, 140, 0, -0.5, 0, snowBlue);
    const ground = this._mesh(this.resources.snowChecker(0, 0, 140, 140),
      this.resources.vertexMaterial('snowChecker'), 0, 0.002, 0);
    ground.name = 'frozenHighlandsCheckerGround';
    ground.castShadow = false;

    // Keep the large outdoor play area contained without narrowing the routes.
    this._box(140, 3, 1, 0, 1.5, -70, lavender, false);
    this._box(140, 3, 1, 0, 1.5, 70, lavender, false);
    this._box(1, 3, 140, -70, 1.5, 0, lavender, false);
    this._box(1, 3, 140, 70, 1.5, 0, lavender, false);

    // A connected vertical route: ground -> low -> medium -> high lookout.
    this._highlandPlatform(0, 20, 12, 10, 2, ice);
    this._highlandPlatform(0, -12, 8, 10, 6, deepIce);
    this._highlandPlatform(24, -12, 8, 10, 6, lavender);
    this._highlandRamp(0, 25, 14, 8, 0, 2, ice);
    this._highlandRamp(0, 6, 9, 8, 2, 4, lavender);
    this._highlandRamp(0, -7, 9, 8, 4, 6, deepIce);

    // Three broad overpasses leave clear ground-level routes underneath.
    this._highlandBridge(0, 4, 28, 4, 4, ice, 'mainIceOverpass');
    this._highlandBridge(12, -12, 16, 4, 6, lavender, 'crossingIceOverpass');
    this._highlandBridge(-22, -6, 4, 20, 4, deepIce, 'optionalIceOverpass');
    this._highlandPlatform(-22, -20, 8, 8, 4, ice);
    this._highlandRamp(-22, 4, 14, 6, 0, 4, ice);

    // Cylindrical towers form a separate district around the connected routes.
    for (const [x, z, radius, height, color] of [
      [-34, 28, 3, 8, ice], [34, 25, 3.5, 11, lavender],
      [32, -12, 3, 8, deepIce], [-34, -30, 2.7, 7, ice],
    ]) this._highlandTower(x, z, radius, height, color);

    // Large low-poly crystal formations provide silhouettes without blocking paths.
    for (const [x, z, radius, height, color, rotation] of [
      [-45, 3, 2.8, 8, ice, 0.2], [45, 2, 3.2, 10, lavender, -0.3],
      [-43, -22, 2.4, 6, deepIce, 0.4], [43, -28, 2.8, 7, ice, -0.2],
      [14, 27, 2.2, 5, lavender, 0.1],
    ]) this._highlandCrystal(x, z, radius, height, color, rotation);

    for (const [x, z, size] of [[-52, 24, 1], [52, 28, 0.9], [-52, -2, 1.1], [51, -4, 0.8], [8, 34, 0.9]]) {
      this._tree(x, z, size, 0);
    }
    for (const [x, z, size] of [[-48, 15, 1.2], [48, 15, 0.9], [-47, -12, 1], [47, -20, 1.1], [10, -31, 0.8]]) {
      this._rock(x, z, size, snowBlue);
    }
    this._snowDrifts([[-55, 35, 1.2], [55, 35, 1], [-55, -35, 1.1], [52, -35, 0.9], [15, 35, 0.8]]);
    this._buildClouds();
    this._buildImportedHighlandsNavigation();
  }

  _buildImportedHighlandsNavigation() {
    this.navigationRoot = cloneLevel15NavMesh();
    // The external NavMesh only describes walkable surfaces. Keep the existing
    // downward-link generator from proposing flights through Level 15 solids.
    this.navigationRoot.userData.dropLinkBlockers = [
      ...this.highlandDropBlockers,
      ...this.navObstacles.filter(obstacle => obstacle.type === 'circle').map(obstacle => ({
        id: obstacle.id,
        type: 'box',
        surfaceCategory: 'obstacle',
        bounds: {
          minX: obstacle.x - obstacle.radius, maxX: obstacle.x + obstacle.radius,
          minZ: obstacle.z - obstacle.radius, maxZ: obstacle.z + obstacle.radius,
          minY: obstacle.minY, maxY: obstacle.maxY,
        },
      })),
    ];
    this.scene.add(this.navigationRoot);
    const started = globalThis.performance?.now?.() ?? Date.now();
    this.navigation = new NavigationManager(this.navigationRoot, { pointTolerance: 0.0005, verticalTolerance: 0.05 });
    const generationTimeMs = (globalThis.performance?.now?.() ?? Date.now()) - started;
    const diagnostics = this.navigation.getDiagnostics();
    this.navigationStats = { ...diagnostics, source: 'imported', triangleCount: this.navigation.triangles.length,
      connectedComponentCount: this.navigation.getConnectedComponentCount(), generationTimeMs,
      warnings: this.navigation.triangles.length === 344 ? [] : ['Unexpected Level 15 NavMesh triangle count.'] };
    this.navigationClearances = null;
  }

  _highlandGradientGeometry(geometry, color) {
    const result = geometry.clone();
    const positions = result.attributes.position;
    result.computeBoundingBox();
    const minY = result.boundingBox.min.y;
    const height = Math.max(result.boundingBox.max.y - minY, 0.001);
    const base = new THREE.Color(color);
    const hsl = {};
    base.getHSL(hsl);
    const bottom = new THREE.Color().setHSL(hsl.h, hsl.s, THREE.MathUtils.clamp(hsl.l - 0.18, 0, 1));
    const top = new THREE.Color().setHSL(hsl.h, hsl.s, THREE.MathUtils.clamp(hsl.l + 0.18, 0, 1));
    const colors = [];
    for (let i = 0; i < positions.count; i++) {
      const t = THREE.MathUtils.clamp((positions.getY(i) - minY) / height, 0, 1);
      const value = bottom.clone().lerp(top, t * t * (3 - 2 * t));
      colors.push(value.r, value.g, value.b);
    }
    result.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return result;
  }

  _highlandFixed(mesh, collider) {
    const RAPIER = this.physics.RAPIER;
    const body = this.physics.world.createRigidBody(RAPIER.RigidBodyDesc.fixed()
      .setTranslation(...mesh.position.toArray()).setRotation(mesh.quaternion));
    this.physics.world.createCollider(collider.setFriction(0.9)
      .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Max), body);
    this.physicsBodies.push(body);
    return body;
  }

  _highlandMesh(geometry, color, x, y, z, scale, name) {
    const mesh = this._mesh(this._highlandGradientGeometry(geometry, color),
      this.resources.vertexMaterial('highlandIce'), x, y, z, scale);
    mesh.name = name;
    return mesh;
  }

  _highlandPlatform(x, z, width, depth, height, color) {
    this.highlandDropBlockers.push({ type: 'box', surfaceCategory: 'platform', bounds: {
      minX: x - width / 2, maxX: x + width / 2, minZ: z - depth / 2, maxZ: z + depth / 2,
      minY: height - 0.7, maxY: height,
    } });
    const body = this._highlandMesh(this.resources.box(width, 0.7, depth, false), color,
      x, height - 0.35, z, [1, 1, 1], 'highlandPlatformBody');
    this._highlandFixed(body, this.physics.RAPIER.ColliderDesc.cuboid(width / 2, 0.35, depth / 2));
    const snow = this._mesh(this.resources.box(width - 0.12, 0.12, depth - 0.12, false),
      this.resources.material(0xeaf6ff), x, height + 0.06, z);
    snow.name = 'highlandPlatformSnow';
    snow.castShadow = false;
    snow.receiveShadow = false;
  }

  _highlandRamp(x, highZ, run, width, lowY, highY, color) {
    const thickness = 0.28;
    const rise = highY - lowY;
    const angle = Math.atan2(rise, run);
    const length = Math.hypot(run, rise);
    const centerY = lowY + rise / 2 - thickness * 0.5 * Math.cos(angle);
    const centerZ = highZ + run / 2 - thickness * 0.5 * Math.sin(angle);
    const halfZ = length * 0.5 * Math.cos(angle) + thickness * 0.5 * Math.sin(angle);
    this.highlandDropBlockers.push({ type: 'box', surfaceCategory: 'ramp', departureOnly: true, bounds: {
      minX: x - width / 2, maxX: x + width / 2,
      minZ: centerZ - halfZ, maxZ: centerZ + halfZ,
      minY: lowY - thickness, maxY: highY,
    } });
    const mesh = this._highlandMesh(this.resources.box(1, 1, 1, false), color,
      x, centerY, centerZ,
      [width, thickness, length], 'highlandWalkableRamp');
    mesh.rotation.x = angle;
    this._highlandFixed(mesh, this.physics.RAPIER.ColliderDesc.cuboid(width / 2, thickness / 2, length / 2));
  }

  _highlandBridge(x, z, width, depth, height, color, name) {
    this.highlandDropBlockers.push({ type: 'box', surfaceCategory: 'bridge', bounds: {
      minX: x - width / 2, maxX: x + width / 2, minZ: z - depth / 2, maxZ: z + depth / 2,
      minY: height - 0.7, maxY: height,
    } });
    const body = this._highlandMesh(this.resources.box(width, 0.7, depth, false), color,
      x, height - 0.35, z, [1, 1, 1], name);
    this._highlandFixed(body, this.physics.RAPIER.ColliderDesc.cuboid(width / 2, 0.35, depth / 2));
    const snow = this._mesh(this.resources.box(width - 0.12, 0.12, depth - 0.12, false),
      this.resources.material(0xeaf6ff), x, height + 0.06, z);
    snow.name = `${name}Snow`;
    snow.castShadow = false;
    snow.receiveShadow = false;
    for (const supportX of [x - width / 2 + 2, x + width / 2 - 2]) {
      this.highlandDropBlockers.push({ type: 'box', surfaceCategory: 'support', bounds: {
        minX: supportX - 0.6, maxX: supportX + 0.6,
        minZ: z - (depth - 0.4) / 2, maxZ: z + (depth - 0.4) / 2,
        minY: 0, maxY: height - 0.35,
      } });
      this._box(1.2, height - 0.35, depth - 0.4, supportX, (height - 0.35) / 2, z, color, true);
    }
  }

  _highlandTower(x, z, radius, height, color) {
    this.highlandDropBlockers.push({ type: 'box', surfaceCategory: 'obstacle', bounds: {
      minX: x - radius, maxX: x + radius, minZ: z - radius, maxZ: z + radius,
      minY: 0, maxY: height,
    } });
    const geometry = new THREE.CylinderGeometry(radius, radius, height, 12, 3);
    const tower = this._highlandMesh(geometry, color, x, height / 2, z, [1, 1, 1], 'highlandIceTower');
    this._highlandFixed(tower, this.physics.RAPIER.ColliderDesc.cylinder(height / 2, radius));
    const cap = this._mesh(new THREE.CylinderGeometry(radius + 0.12, radius + 0.12, 0.16, 12),
      this.resources.material(0xeaf6ff), x, height + 0.08, z);
    cap.name = 'highlandTowerSnowCap';
    cap.castShadow = false;
    cap.receiveShadow = false;
  }

  _highlandCrystal(x, z, radius, height, color, rotation) {
    const crystal = this._highlandMesh(new THREE.ConeGeometry(radius, height, 6, 2),
      color, x, height / 2, z, [1, 1, 1], 'highlandIceCrystal');
    crystal.rotation.y = rotation;
  }
}

export class ChallengeLevel2 extends ChallengeEnvironment {
  build() {
    if (!this._begin()) return;
    const hillWest = { x: -14, z: -20, width: 14, depth: 14, height: 6, accessible: true };
    const hillEast = { x: 10, z: -20, width: 14, depth: 14, height: 6, accessible: false };
    const bridgeLayout = { x: -2, z: -20, width: 10, depth: 4, height: 6 };
    this._hill(hillWest.x, hillWest.z, hillWest.width, hillWest.depth, hillWest.height, hillWest.accessible);
    this._hill(hillEast.x, hillEast.z, hillEast.width, hillEast.depth, hillEast.height, hillEast.accessible);
    const bridge = this._box(bridgeLayout.width, 0.5, bridgeLayout.depth, bridgeLayout.x,
      bridgeLayout.height - 0.25, bridgeLayout.z, 0xc78b45);
    bridge.name = 'hillBridge';
    this.bridges.push({ mesh: bridge, ...bridgeLayout });
    [[-36, -30, 3, 13], [-40, 10, 2, 9], [36, -32, 4, 17], [34, 20, 3, 12], [-22, 28, 2, 6], [14, 32, 3, 10]].forEach(([x,z,w,h], i) => this._tower('cube', x,z,w,h,i));
    this._finish([[-44,-38], [-42,30,1.1], [43,35], [40,-12,0.9]]);

    // Keep each level surface independently navigable: only solid hill blocks
    // and the ramp's low-clearance section are cut out of ground navigation.
    // The bridge and high-clearance ramp sections intentionally overlap the floor.
    const west = hillWest, east = hillEast, bridgeBounds = bridgeLayout;
    const bridgeMinZ = bridgeBounds.z - bridgeBounds.depth / 2;
    const bridgeMaxZ = bridgeBounds.z + bridgeBounds.depth / 2;
    const rampMesh = this.routes.find(route => route.name === 'hillAccessRamp');
    const rampLayout = rampMesh?.userData.proceduralNavigationRamp;
    if (!rampLayout) throw new Error('Level 2 access ramp is missing its procedural navigation layout.');
    const ramp = { ...rampLayout, minZ: rampLayout.hillFront, maxZ: rampLayout.hillFront + rampLayout.run,
      rise: rampLayout.height };
    const edge = PROCEDURAL_NAV_CLEARANCE.elevatedEdge;
    const stairSide = PROCEDURAL_NAV_CLEARANCE.staircaseSide;
    const agentRadius = PROCEDURAL_NAV_DROP_LINKS.agentRadius;
    const bridgeSafeMinZ = bridgeMinZ + edge;
    const bridgeSafeMaxZ = bridgeMaxZ - edge;
    const rampMinX = ramp.x - ramp.width / 2 + stairSide;
    const rampMaxX = ramp.x + ramp.width / 2 - stairSide;
    // Keep ground navigation only where the ramp underside clears the Drone's
    // existing hover height plus collision radius. Include the plate thickness
    // along the surface normal and the shared static obstacle margin laterally.
    const rampAngle = Math.atan2(ramp.rise, ramp.run);
    const requiredUnderRampHeight = DRONE_CONFIG.hoverHeight + agentRadius
      + ramp.thickness * Math.cos(rampAngle);
    const lowClearanceMinZ = Math.max(ramp.minZ, ramp.maxZ - requiredUnderRampHeight * ramp.run / ramp.rise);
    const rampCutoutHalfWidth = ramp.width / 2 + PROCEDURAL_NAV_CLEARANCE.staticObstacle;
    const lowRampCutout = [
      [ramp.x - rampCutoutHalfWidth, lowClearanceMinZ],
      [ramp.x + rampCutoutHalfWidth, lowClearanceMinZ],
      [ramp.x + ramp.width / 2, ramp.maxZ],
      [ramp.x - ramp.width / 2, ramp.maxZ],
    ];
    const hillPolygon = (hill, bridgeSide = null, joinsRamp = false) => {
      const minX = hill.x - hill.width / 2, maxX = hill.x + hill.width / 2;
      const minZ = hill.z - hill.depth / 2, maxZ = hill.z + hill.depth / 2;
      const insetMinX = minX + edge, insetMaxX = maxX - edge;
      const insetMinZ = minZ + edge, insetMaxZ = maxZ - edge;
      const points = [[insetMinX, insetMinZ], [insetMaxX, insetMinZ]];
      if (bridgeSide === 'right') points.push([insetMaxX, bridgeSafeMinZ], [maxX, bridgeSafeMinZ],
        [maxX, bridgeSafeMaxZ], [insetMaxX, bridgeSafeMaxZ]);
      points.push([insetMaxX, insetMaxZ]);
      if (joinsRamp) points.push([rampMaxX, insetMaxZ], [rampMaxX, maxZ], [rampMinX, maxZ], [rampMinX, insetMaxZ]);
      points.push([insetMinX, insetMaxZ]);
      if (bridgeSide === 'left') points.push([insetMinX, bridgeSafeMaxZ], [minX, bridgeSafeMaxZ],
        [minX, bridgeSafeMinZ], [insetMinX, bridgeSafeMinZ]);
      return points;
    };
    const hillCutouts = [west, east].map(hill => ({ kind: 'rectangle', clearance: edge, bounds: {
      minX: hill.x - hill.width / 2, maxX: hill.x + hill.width / 2,
      minZ: hill.z - hill.depth / 2, maxZ: hill.z + hill.depth / 2,
    } }));
    const maxDropHeight = Math.max(west.height, east.height, bridgeBounds.height)
      + PROCEDURAL_NAV_DROP_LINKS.launchLift;
    const dropBlockerPadding = PROCEDURAL_NAV_DROP_LINKS.agentRadius
      + PROCEDURAL_NAV_DROP_LINKS.departureClearance;
    const paddedDropBlocker = (blocker, bounds) => ({ ...blocker, bounds: {
      ...bounds,
      minX: bounds.minX - dropBlockerPadding, maxX: bounds.maxX + dropBlockerPadding,
      minZ: bounds.minZ - dropBlockerPadding, maxZ: bounds.maxZ + dropBlockerPadding,
    } });
    const generated = new ProceduralNavMeshGenerator().generate({
      surfaces: [
        { id: 'ground', type: 'ground', bounds: { minX: -69.5, maxX: 69.5, minZ: -69.5, maxZ: 69.5 },
          edgeClearance: PROCEDURAL_NAV_CLEARANCE.boundaryWall,
          cutouts: [...hillCutouts, { kind: 'polygon', points: lowRampCutout }],
          obstacleIds: this.navObstacles.map(obstacle => obstacle.id) },
        { id: 'west-hill', type: 'elevated', polygon: hillPolygon(west, 'right', true), height: west.height },
        { id: 'east-hill', type: 'elevated', polygon: hillPolygon(east, 'left', false), height: east.height },
        { id: 'bridge', type: 'elevated', polygon: [
          [bridgeBounds.x - bridgeBounds.width / 2, bridgeSafeMinZ],
          [bridgeBounds.x + bridgeBounds.width / 2, bridgeSafeMinZ],
          [bridgeBounds.x + bridgeBounds.width / 2, bridgeSafeMaxZ],
          [bridgeBounds.x - bridgeBounds.width / 2, bridgeSafeMaxZ],
        ], height: bridgeBounds.height },
      ],
      obstacles: this.navObstacles,
      connections: [{ id: 'west-hill-ramp', type: 'ramp', polygon: [
        [rampMinX, ramp.minZ], [rampMaxX, ramp.minZ],
        [ramp.x + ramp.width / 2, ramp.maxZ], [ramp.x - ramp.width / 2, ramp.maxZ],
      ], slope: ramp.rise / (ramp.maxZ - ramp.minZ),
      heightAt: z => ramp.rise * (ramp.maxZ - z) / (ramp.maxZ - ramp.minZ) }],
      dropLinks: true,
      dropLinkOptions: { maxDropHeight, sourceSurfaceTypes: ['elevated', 'ramp'] },
      dropBlockers: [
        ...[west, east].map((hill, index) => paddedDropBlocker({ id: `stage2-hill-${index + 1}`, type: 'box' }, {
          minX: hill.x - hill.width / 2, maxX: hill.x + hill.width / 2,
          minZ: hill.z - hill.depth / 2, maxZ: hill.z + hill.depth / 2,
          minY: 0, maxY: hill.height,
        })),
        paddedDropBlocker({ id: 'stage2-bridge', type: 'box' }, {
          minX: bridgeBounds.x - bridgeBounds.width / 2, maxX: bridgeBounds.x + bridgeBounds.width / 2,
          minZ: bridgeMinZ, maxZ: bridgeMaxZ,
          minY: bridgeBounds.height - 0.5, maxY: bridgeBounds.height,
        }),
        paddedDropBlocker({ id: 'stage2-ramp', type: 'box', departureOnly: true }, {
          minX: ramp.x - ramp.width / 2, maxX: ramp.x + ramp.width / 2,
          minZ: ramp.minZ, maxZ: ramp.maxZ, minY: 0, maxY: ramp.rise,
        }),
      ],
    });
    this.navigationRoot = generated.root;
    this.navigationStats = generated.stats;
    this.navigationClearances = generated.clearances;
    this.scene.add(this.navigationRoot);
    this.navigation = new NavigationManager(this.navigationRoot, { pointTolerance: 0.0005, verticalTolerance: 0.05 });
    this.navigationStats.connectedComponentCount = this.navigation.getConnectedComponentCount();
  }
}

export class ChallengeLevel3 extends ChallengeEnvironment {
  build() {
    if (!this._begin()) return;
    const hills = [
      { id: 'west', x: -30, z: -30, width: 14, depth: 12, height: 8 },
      { id: 'northeast', x: 28, z: -32, width: 18, depth: 14, height: 10 },
      { id: 'southeast', x: 30, z: 28, width: 12, depth: 16, height: 7 },
    ];
    const towers = [[-42,-10,3,14], [-22,25,4,18], [15,-18,2.5,11], [42,8,3.5,17], [-38,36,2,9], [12,35,3,13]];
    for (const hill of hills) this._hill(hill.x, hill.z, hill.width, hill.depth, hill.height);
    towers.forEach(([x,z,r,h], i) => this._tower('cone',x,z,r,h,i));
    this._finish([[-44,-40], [-45,18], [42,-40,1.15], [44,37,0.9]]);

    const edge = PROCEDURAL_NAV_CLEARANCE.elevatedEdge;
    const hillCutouts = hills.map(hill => ({ kind: 'rectangle', clearance: edge, bounds: {
      minX: hill.x - hill.width / 2, maxX: hill.x + hill.width / 2,
      minZ: hill.z - hill.depth / 2, maxZ: hill.z + hill.depth / 2,
    } }));
    const dropPadding = PROCEDURAL_NAV_DROP_LINKS.agentRadius + PROCEDURAL_NAV_DROP_LINKS.departureClearance;
    const dropBlockers = hills.map(hill => ({ id: `stage3-${hill.id}-hill`, type: 'box', bounds: {
      minX: hill.x - hill.width / 2 - dropPadding, maxX: hill.x + hill.width / 2 + dropPadding,
      minZ: hill.z - hill.depth / 2 - dropPadding, maxZ: hill.z + hill.depth / 2 + dropPadding,
      minY: 0, maxY: hill.height,
    } }));
    const maxDropHeight = Math.max(...hills.map(hill => hill.height)) + PROCEDURAL_NAV_DROP_LINKS.launchLift;
    const generated = new ProceduralNavMeshGenerator().generate({
      name: 'NavMesh',
      surfaces: [
        { id: 'ground', type: 'ground', bounds: { minX: -69.5, maxX: 69.5, minZ: -69.5, maxZ: 69.5 },
          edgeClearance: PROCEDURAL_NAV_CLEARANCE.boundaryWall, cutouts: hillCutouts,
          obstacleIds: this.navObstacles.map(obstacle => obstacle.id) },
        ...hills.map(hill => ({ id: `${hill.id}-hill`, type: 'elevated', bounds: {
          minX: hill.x - hill.width / 2, maxX: hill.x + hill.width / 2,
          minZ: hill.z - hill.depth / 2, maxZ: hill.z + hill.depth / 2,
        }, edgeClearance: edge, height: hill.height })),
      ],
      obstacles: this.navObstacles,
      dropLinks: true,
      dropLinkOptions: { maxDropHeight, maxLinks: 96 },
      dropBlockers,
    });
    this.navigationRoot = generated.root;
    this.navigationStats = generated.stats;
    this.navigationClearances = generated.clearances;
    this.scene.add(this.navigationRoot);
    this.navigation = new NavigationManager(this.navigationRoot, { pointTolerance: 0.0005, verticalTolerance: 0.05 });
    this.navigationStats.connectedComponentCount = this.navigation.getConnectedComponentCount();
  }
}

export class ChallengeLevel4 extends ChallengeEnvironment {
  environment = 'sunset';
  build() {
    if (!this._begin()) return;
    const hills = [
      { x: -28, z: -28, w: 20, d: 12, height: 4, accessible: true },
      { x: 32, z: 25, w: 12, d: 18, height: 6, accessible: false },
    ];
    hills.forEach(hill => this._hill(hill.x, hill.z, hill.w, hill.d, hill.height, hill.accessible));
    [[-42,14,2,12], [-29,23,3,18], [-15,30,2.5,9], [25,-20,2,16], [36,-26,3,20], [43,-8,1.5,11]].forEach(([x,z,r,h], i) => this._tower('cylinder',x,z,r,h,i));
    this._finish([[-43,-38], [-42,35], [46,35], [46,-38]]);
    this._buildProceduralNavigation();
  }
}

export class ChallengeLevel5 extends ChallengeEnvironment {
  environment = 'sunset';
  build() {
    if (!this._begin()) return;
    const hills = [
      { x: 28, z: -28, w: 18, d: 14, height: 4, accessible: true },
      { x: -34, z: 26, w: 14, d: 12, height: 5, accessible: false },
    ];
    const arches = [[-26,-22,9,0], [30,22,12,2], [-28,12,7,4]];
    const platforms = [
      { x: -20, z: -14, height: 1, color: 0, width: 4, depth: 4 },
      { x: -23, z: -18, height: 1.75, color: 1, width: 4, depth: 4 },
      { x: -26, z: -22, height: 2.5, color: 0, width: 4, depth: 4 },
      { x: 22, z: 20, height: 1, color: 1, width: 4, depth: 4 },
    ];
    hills.forEach(hill => this._hill(hill.x, hill.z, hill.w, hill.d, hill.height, hill.accessible));
    arches.forEach(([x,z,height,color]) => this._arch(x,z,height,color));
    platforms.forEach(platform => this._platform(platform.x, platform.z, platform.height,
      platform.color, platform.width, platform.depth));
    this._finish([[-44,-35], [-44,38], [43,34], [43,-39]]);
    const platformBounds = platform => ({ minX: platform.x - platform.width / 2, maxX: platform.x + platform.width / 2,
      minZ: platform.z - platform.depth / 2, maxZ: platform.z + platform.depth / 2 });
    const lowPlatforms = platforms.filter(platform => platform.height - 0.5
      < DRONE_CONFIG.hoverHeight + PROCEDURAL_NAV_DROP_LINKS.agentRadius);
    const platformCutoutBounds = platform => {
      const bounds = platformBounds(platform), clearance = PROCEDURAL_NAV_CLEARANCE.staticObstacle;
      return { minX: bounds.minX - clearance, maxX: bounds.maxX + clearance,
        minZ: bounds.minZ - clearance, maxZ: bounds.maxZ + clearance };
    };
    const stair1 = platformCutoutBounds(platforms[0]), stair2 = platformCutoutBounds(platforms[1]);
    const stairUnion = { kind: 'polygon', points: [
      [stair2.minX, stair2.minZ], [stair2.maxX, stair2.minZ],
      [stair2.maxX, stair1.minZ], [stair1.maxX, stair1.minZ],
      [stair1.maxX, stair1.maxZ], [stair1.minX, stair1.maxZ],
      [stair1.minX, stair2.maxZ], [stair2.minX, stair2.maxZ],
    ] };
    const stairArch = arches[0];
    const stairArchPost = this.navObstacles.find(obstacle => obstacle.type === 'rectangle'
      && Math.abs((obstacle.bounds.minX + obstacle.bounds.maxX) / 2 - (stairArch[0] + 4)) < 1e-5
      && Math.abs((obstacle.bounds.minZ + obstacle.bounds.maxZ) / 2 - stairArch[1]) < 1e-5);
    const stairPost = stairArchPost?.bounds;
    const postClearance = PROCEDURAL_NAV_CLEARANCE.staticObstacle;
    const stairPostUnion = stairPost ? { kind: 'polygon', points: [
      [stairPost.minX - postClearance, stairPost.minZ - postClearance],
      [stairPost.maxX + postClearance, stairPost.minZ - postClearance],
      [stair2.maxX, stair2.minZ], [stair2.maxX, stair1.minZ],
      [stair1.maxX, stair1.minZ], [stair1.maxX, stair1.maxZ],
      [stair1.minX, stair1.maxZ], [stair1.minX, stair2.maxZ],
      [stair2.minX, stair2.maxZ], [stair2.minX, stair2.minZ],
      [stairPost.minX - postClearance, stair2.minZ],
    ] } : stairUnion;
    const platformArch = arches[1];
    const platformArchPost = this.navObstacles.find(obstacle => obstacle.type === 'rectangle'
      && Math.abs((obstacle.bounds.minX + obstacle.bounds.maxX) / 2 - (platformArch[0] - 4)) < 1e-5
      && Math.abs((obstacle.bounds.minZ + obstacle.bounds.maxZ) / 2 - platformArch[1]) < 1e-5);
    const lastPlatform = platforms[3];
    const platform4 = platformCutoutBounds(lastPlatform);
    const post = platformArchPost?.bounds;
    const platformPostUnion = post ? { kind: 'polygon', points: [
      [platform4.minX, platform4.minZ], [platform4.maxX, platform4.minZ],
      [post.maxX + postClearance, post.minZ - postClearance], [post.maxX + postClearance, post.maxZ + postClearance],
      [post.minX - postClearance, post.maxZ + postClearance], [post.minX - postClearance, platform4.maxZ],
      [platform4.minX, platform4.maxZ],
    ] } : { kind: 'rectangle', bounds: platformBounds(lastPlatform), clearance: postClearance };
    const clearanceCutouts = lowPlatforms.filter(platform => platform !== platforms[0]
      && platform !== platforms[1] && platform !== lastPlatform).map(platform => ({
      kind: 'rectangle', clearance: PROCEDURAL_NAV_CLEARANCE.staticObstacle,
      bounds: platformBounds(platform),
    }));
    const extraSurfaces = platforms.map((platform, index) => ({
      id: `platform-${index + 1}`, type: 'elevated', bounds: platformBounds(platform),
      edgeClearance: PROCEDURAL_NAV_CLEARANCE.elevatedEdge, height: platform.height,
    }));
    const extraDropBlockers = platforms.map((platform, index) => ({ id: `platform-blocker-${index + 1}`,
      type: 'box', bounds: { ...platformBounds(platform), minY: platform.height - 0.5, maxY: platform.height } }));
    const groundObstacleIds = this.navObstacles.filter(obstacle => obstacle.id !== stairArchPost?.id
      && obstacle.id !== platformArchPost?.id)
      .map(obstacle => obstacle.id);
    this._buildProceduralNavigation({ additionalSurfaces: extraSurfaces,
      additionalGroundCutouts: [...clearanceCutouts, stairPostUnion, platformPostUnion],
      additionalDropBlockers: extraDropBlockers, groundObstacleIds });
  }
}

export class ChallengeLevel6 extends ChallengeEnvironment {
  environment = 'sunsetStrong';
  build() {
    if (!this._begin()) return;
    const hills = [
      { x: 0, z: -38, w: 24, d: 12, height: 5, accessible: true },
      { x: 38, z: 28, w: 12, d: 12, height: 7, accessible: false },
    ];
    const towerGroups = [[-30,-20], [30,-18], [-26,28]];
    hills.forEach(hill => this._hill(hill.x, hill.z, hill.w, hill.d, hill.height, hill.accessible));
    for (const [x,z] of towerGroups) {
      this._tower('cube',x-4,z,2,18,3);
      this._tower('cylinder',x+3,z+2,1.7,12,0);
      this._tower('cone',x,z-4,2.2,22,1);
    }
    this._finish([[-45,-35], [-44,38], [46,-36], [48,38]]);
    this._buildProceduralNavigation({ mergeOverlappingObstacles: true });
  }
}

export class ChallengeLevel7 extends ChallengeEnvironment {
  environment = 'night';
  build() {
    if (!this._begin()) return;
    const hills = [
      { x: -34, z: -32, w: 16, d: 14, height: 4, accessible: true },
      { x: 34, z: 30, w: 14, d: 12, height: 5, accessible: false },
    ];
    const arch = { x: 28, z: -24, height: 10, color: 4 };
    const towers = [
      { kind: 'cube', x: -30, z: 20, width: 4, depth: 4, height: 12, color: 3 },
      { kind: 'cube', x: -23, z: 20, width: 3, depth: 3, height: 7, color: 0 },
      { kind: 'cube', x: -34, z: 28, width: 5, depth: 5, height: 4, color: 1 },
      { kind: 'cube', x: 35, z: -20, width: 3, depth: 3, height: 6, color: 2 },
    ];
    const platform = { x: 22, z: 22, width: 4, depth: 4, height: 1.25, color: 0 };
    hills.forEach(hill => this._hill(hill.x, hill.z, hill.w, hill.d, hill.height, hill.accessible));
    this._arch(arch.x, arch.z, arch.height, arch.color);
    towers.forEach(tower => this._tower(tower.kind, tower.x, tower.z, tower.width,
      tower.height, tower.color, tower.depth));
    this._platform(platform.x, platform.z, platform.height, platform.color, platform.width, platform.depth);
    this._finish([[-48,-42], [-45,36], [44,-36], [48,38]]);
    const platformBounds = { minX: platform.x - platform.width / 2, maxX: platform.x + platform.width / 2,
      minZ: platform.z - platform.depth / 2, maxZ: platform.z + platform.depth / 2 };
    this._buildProceduralNavigation({
      additionalSurfaces: [{ id: 'platform', type: 'elevated', bounds: platformBounds,
        edgeClearance: PROCEDURAL_NAV_CLEARANCE.elevatedEdge, height: platform.height }],
      additionalGroundCutouts: [{ kind: 'rectangle', clearance: PROCEDURAL_NAV_CLEARANCE.staticObstacle,
        bounds: platformBounds }],
      additionalDropBlockers: [{ id: 'platform-blocker', type: 'box', bounds: {
        ...platformBounds, minY: platform.height - 0.5, maxY: platform.height,
      } }],
    });
  }
}

export class ChallengeLevel8 extends ChallengeEnvironment {
  environment = 'night';
  build() {
    if (!this._begin()) return;
    const hills = [
      { x: -36, z: 0, w: 12, d: 22, height: 4, accessible: true },
      { x: 0, z: -40, w: 20, d: 10, height: 6, accessible: false },
    ];
    const towerGroups = [[-26,28], [28,22], [30,-24]];
    hills.forEach(hill => this._hill(hill.x, hill.z, hill.w, hill.d, hill.height, hill.accessible));
    for (const [x,z] of towerGroups) {
      this._tower('cylinder',x-4,z,2,10,0);
      this._tower('cylinder',x+3,z+3,2.5,17,3);
      this._tower('cylinder',x+3,z-4,1.5,7,1);
    }
    this._finish([[-48,-28], [-44,40], [45,38], [46,-38]]);
    this._buildProceduralNavigation();
  }
}

export class ChallengeLevel9 extends ChallengeEnvironment {
  environment = 'night';
  build() {
    if (!this._begin()) return;
    const hills = [
      { x: -28, z: 26, w: 20, d: 16, height: 5, accessible: true },
      { x: 32, z: -32, w: 14, d: 14, height: 7, accessible: false },
    ];
    hills.forEach(hill => this._hill(hill.x, hill.z, hill.w, hill.d, hill.height, hill.accessible));
    this._arch(-28,-26,12,0);
    this._tower('cube',-38,-22,3,17,3);
    this._tower('cone',24,24,3,18,1);
    this._tower('cone',32,30,2,12,2);
    this._tower('cylinder',36,-12,2.5,16,4);
    this._tower('cylinder',44,-18,2,10,0);
    const platforms = [
      { x: -18, z: 15, height: 1, color: 0, width: 4, depth: 4 },
      { x: -23, z: 17, height: 2, color: 1, width: 4, depth: 4 },
      { x: -28, z: 19, height: 3, color: 0, width: 4, depth: 4 },
    ];
    platforms.forEach(platform => this._platform(platform.x, platform.z, platform.height,
      platform.color, platform.width, platform.depth));
    this._finish([[-46,-38], [-44,42], [46,40], [48,-40]]);
    const bounds = platform => ({ minX: platform.x - platform.width / 2, maxX: platform.x + platform.width / 2,
      minZ: platform.z - platform.depth / 2, maxZ: platform.z + platform.depth / 2 });
    const low = platforms.filter(platform => platform.height - 0.5
      < DRONE_CONFIG.hoverHeight + PROCEDURAL_NAV_DROP_LINKS.agentRadius);
    const clearance = PROCEDURAL_NAV_CLEARANCE.staticObstacle;
    const expanded = low.map(platform => {
      const box = bounds(platform);
      return { minX: box.minX - clearance, maxX: box.maxX + clearance,
        minZ: box.minZ - clearance, maxZ: box.maxZ + clearance };
    });
    const firstHill = this.hills[0];
    const hillCut = { minX: firstHill.x - firstHill.w / 2 - PROCEDURAL_NAV_CLEARANCE.elevatedEdge,
      maxX: firstHill.x + firstHill.w / 2 + PROCEDURAL_NAV_CLEARANCE.elevatedEdge,
      minZ: firstHill.z - firstHill.d / 2 - PROCEDURAL_NAV_CLEARANCE.elevatedEdge,
      maxZ: firstHill.z + firstHill.d / 2 + PROCEDURAL_NAV_CLEARANCE.elevatedEdge };
    const stairCutouts = expanded.length >= 2 ? [{ kind: 'polygon', points: [
      [expanded[0].minX, expanded[0].minZ], [expanded[0].maxX, expanded[0].minZ],
      [expanded[0].maxX, hillCut.minZ], [hillCut.maxX, hillCut.minZ],
      [hillCut.maxX, hillCut.maxZ], [hillCut.minX, hillCut.maxZ],
      [hillCut.minX, hillCut.minZ], [expanded[1].minX, hillCut.minZ],
      [expanded[1].minX, expanded[1].minZ], [expanded[0].minX, expanded[1].minZ],
    ] }] : expanded.map(box => ({ kind: 'rectangle', bounds: box }));
    const groundHillCutouts = this.hills.map(hill => ({ kind: 'rectangle', clearance: PROCEDURAL_NAV_CLEARANCE.elevatedEdge,
      bounds: { minX: hill.x - hill.w / 2, maxX: hill.x + hill.w / 2,
        minZ: hill.z - hill.d / 2, maxZ: hill.z + hill.d / 2 } }));
    groundHillCutouts[0] = stairCutouts[0];
    this._buildProceduralNavigation({
      additionalSurfaces: [],
      hillGroundCutouts: groundHillCutouts,
      additionalDropBlockers: platforms.map((platform, index) => ({ id: `platform-${index + 1}-blocker`,
        type: 'box', bounds: { ...bounds(platform), minY: platform.height - 0.25, maxY: platform.height } })),
    });
  }
}

