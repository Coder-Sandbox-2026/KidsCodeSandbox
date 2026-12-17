import * as THREE from 'three';

const EPSILON = 1e-5;

function authoredName(object) {
  return String(object?.userData?.name ?? object?.name ?? '').trim();
}

function edgeKey(a, b) {
  const left = `${a.x.toFixed(5)},${a.y.toFixed(5)},${a.z.toFixed(5)}`;
  const right = `${b.x.toFixed(5)},${b.y.toFixed(5)},${b.z.toFixed(5)}`;
  return left < right ? `${left}|${right}` : `${right}|${left}`;
}

function pointInTriangleXZ(point, triangle, tolerance = 0.05) {
  const { a, b, c } = triangle;
  const denominator = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
  if (Math.abs(denominator) <= EPSILON) return false;
  const u = ((b.z - c.z) * (point.x - c.x) + (c.x - b.x) * (point.z - c.z)) / denominator;
  const v = ((c.z - a.z) * (point.x - c.x) + (a.x - c.x) * (point.z - c.z)) / denominator;
  const w = 1 - u - v;
  return u >= -tolerance && v >= -tolerance && w >= -tolerance;
}

function triangleHeightAtXZ(point, triangle) {
  const { a, b, c } = triangle;
  const denominator = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
  if (Math.abs(denominator) <= EPSILON) return triangle.center.y;
  const u = ((b.z - c.z) * (point.x - c.x) + (c.x - b.x) * (point.z - c.z)) / denominator;
  const v = ((c.z - a.z) * (point.x - c.x) + (a.x - c.x) * (point.z - c.z)) / denominator;
  const w = 1 - u - v;
  return a.y * u + b.y * v + c.y * w;
}

function closestPointOnSegmentXZ(point, start, end) {
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const lengthSq = dx * dx + dz * dz;
  const t = lengthSq <= EPSILON ? 0 : THREE.MathUtils.clamp(((point.x - start.x) * dx + (point.z - start.z) * dz) / lengthSq, 0, 1);
  return new THREE.Vector3(
    start.x + dx * t,
    start.y + (end.y - start.y) * t,
    start.z + dz * t,
  );
}

function closestPointOnTriangleXZ(point, triangle, tolerance = 0.05) {
  if (pointInTriangleXZ(point, triangle, tolerance)) {
    const ab = triangle.b.clone().sub(triangle.a);
    const ac = triangle.c.clone().sub(triangle.a);
    const denominator = ab.x * ac.z - ac.x * ab.z;
    const u = ((point.x - triangle.a.x) * ac.z - (point.z - triangle.a.z) * ac.x) / denominator;
    const v = (ab.x * (point.z - triangle.a.z) - ab.z * (point.x - triangle.a.x)) / denominator;
    return triangle.a.clone().addScaledVector(ab, u).addScaledVector(ac, v);
  }
  return [
    closestPointOnSegmentXZ(point, triangle.a, triangle.b),
    closestPointOnSegmentXZ(point, triangle.b, triangle.c),
    closestPointOnSegmentXZ(point, triangle.c, triangle.a),
  ].reduce((best, candidate) => (
    candidate.distanceToSquared(point) < best.distanceToSquared(point) ? candidate : best
  ));
}

/** Lightweight world-space triangle navigation graph shared by NPC controllers. */
export class NavigationManager {
  constructor(root, { name = 'NavMesh', debug = false, pointTolerance = 0.05, verticalTolerance = Infinity } = {}) {
    this.root = root;
    this.name = name;
    this.pointTolerance = pointTolerance;
    this.verticalTolerance = verticalTolerance;
    this.triangles = [];
    this.adjacency = [];
    this._triangleGridCellSize = 4;
    this._triangleGrid = new Map();
    this.debugRoot = null;
    this.dropLinks = [];
    this.dropLinkById = new Map();
    this.dropLinkDebugRoot = null;
    this.dropLinkConfig = { ...(root?.userData?.dropLinkGeneration ?? { enabled: false }) };
    this.dropBlockers = root?.userData?.dropLinkBlockers ?? [];
    this.proceduralStats = root?.userData?.proceduralNavigationStats ?? null;
    this.dropLinkRejectedCount = 0;
    this.dropLinkCandidateCount = 0;
    this.dropLinkStatsByCategory = {};
    this._build();
    if (debug) this.setDebugEnabled(true);
  }

  _build() {
    this.root?.updateMatrixWorld(true);
    let navMeshRoot = null;
    this.root?.traverse(object => {
      if (!navMeshRoot && authoredName(object).toLowerCase() === this.name.toLowerCase()) navMeshRoot = object;
    });
    const meshes = [];
    this.root?.traverse(object => {
      if (object === navMeshRoot) object.visible = false;
      let underNavMesh = false;
      for (let parent = object; parent; parent = parent.parent) {
        if (parent === navMeshRoot) { underNavMesh = true; break; }
      }
      if (object.isMesh && underNavMesh) {
        object.visible = false;
        meshes.push(object);
      }
    });
    if (!navMeshRoot || !meshes.length) {
      console.warn(`[NavigationManager] NavMesh "${this.name}" was not found.`);
      return;
    }

    const edges = new Map();
    const boundaryEdges = [];
    for (const mesh of meshes) {
      const position = mesh.geometry?.attributes?.position;
      if (!position) continue;
      const index = mesh.geometry.index;
      const indices = index ? Array.from(index.array) : Array.from({ length: position.count }, (_, i) => i);
      for (let i = 0; i + 2 < indices.length; i += 3) {
        const vertices = [indices[i], indices[i + 1], indices[i + 2]].map(vertexIndex => (
          new THREE.Vector3().fromBufferAttribute(position, vertexIndex).applyMatrix4(mesh.matrixWorld)
        ));
        const [a, b, c] = vertices;
        if (Math.abs(b.clone().sub(a).cross(c.clone().sub(a)).length()) <= EPSILON) continue;
        const triangle = { a, b, c, center: a.clone().add(b).add(c).multiplyScalar(1 / 3),
          surfaceName: mesh.name, surfaceType: mesh.userData?.navSurfaceType ?? null,
          surfaceCategory: mesh.userData?.navSurfaceCategory ?? null, neighbors: [] };
        const triangleIndex = this.triangles.push(triangle) - 1;
        for (const [start, end] of [[a, b], [b, c], [c, a]]) {
          const key = edgeKey(start, end);
          const other = edges.get(key);
          if (other && !other.paired) {
            const portal = start.clone().add(end).multiplyScalar(0.5);
            this.triangles[other.triangle].neighbors.push({ triangle: triangleIndex, portal });
            triangle.neighbors.push({ triangle: other.triangle, portal });
            other.paired = true;
          } else if (other) {
            // Non-manifold edges are not considered suitable drop departures.
            other.paired = true;
          } else {
            edges.set(key, { triangle: triangleIndex, start: start.clone(), end: end.clone(), paired: false });
          }
        }
      }
    }
    this.adjacency = this.triangles.map(triangle => triangle.neighbors);
    this._buildTriangleSpatialIndex();
    for (const edge of edges.values()) {
      if (!edge.paired) boundaryEdges.push({ triangle: edge.triangle, start: edge.start, end: edge.end });
    }
    this.boundaryEdges = boundaryEdges;
    if (this.dropLinkConfig.enabled) this._generateDownwardLinks();
    console.info('[NavigationManager] NavMesh discovered:', this.name);
    console.info('[NavigationManager] Navigation triangle count:', this.triangles.length);
    console.info('[NavigationManager] Navigation initialized.');
  }

  _insideBlockerXZ(point, bounds) {
    return point.x >= bounds.minX && point.x <= bounds.maxX
      && point.z >= bounds.minZ && point.z <= bounds.maxZ;
  }

  _departurePosition(start, outward) {
    const config = this.dropLinkConfig;
    let outwardDistance = config.agentRadius + config.departureClearance;
    for (const blocker of this.dropBlockers) {
      const bounds = blocker.bounds;
      if (start.y < (bounds?.minY ?? -Infinity) - 0.015
        || start.y > (bounds?.maxY ?? Infinity) + 0.015) continue;
      if (!bounds || !this._insideBlockerXZ(start, bounds)) continue;
      const exits = [];
      if (outward.x > EPSILON) exits.push({ distance: (bounds.maxX - start.x) / outward.x, normalComponent: outward.x });
      else if (outward.x < -EPSILON) exits.push({ distance: (bounds.minX - start.x) / outward.x, normalComponent: -outward.x });
      if (outward.z > EPSILON) exits.push({ distance: (bounds.maxZ - start.z) / outward.z, normalComponent: outward.z });
      else if (outward.z < -EPSILON) exits.push({ distance: (bounds.minZ - start.z) / outward.z, normalComponent: -outward.z });
      const firstExit = exits.filter(exit => exit.distance >= 0).sort((a, b) => a.distance - b.distance)[0];
      if (firstExit) {
        const normalClearance = config.agentRadius + config.departureClearance;
        outwardDistance = Math.max(outwardDistance,
          firstExit.distance + normalClearance / Math.max(EPSILON, firstExit.normalComponent));
      }
    }
    return new THREE.Vector3(start.x + outward.x * outwardDistance,
      start.y + config.launchLift, start.z + outward.z * outwardDistance);
  }

  _physicalDepartureEdge(start, outward, surfaceCategory) {
    let edge = null;
    for (const blocker of this.dropBlockers) {
      const bounds = blocker.bounds;
      if (!bounds || blocker.surfaceCategory !== surfaceCategory
        || start.y < (bounds.minY ?? -Infinity) - 0.015
        || start.y > (bounds.maxY ?? Infinity) + 0.015
        || !this._insideBlockerXZ(start, bounds)) continue;
      const exits = [];
      if (outward.x > EPSILON) exits.push({ distance: (bounds.maxX - start.x) / outward.x, normal: new THREE.Vector3(1, 0, 0) });
      else if (outward.x < -EPSILON) exits.push({ distance: (bounds.minX - start.x) / outward.x, normal: new THREE.Vector3(-1, 0, 0) });
      if (outward.z > EPSILON) exits.push({ distance: (bounds.maxZ - start.z) / outward.z, normal: new THREE.Vector3(0, 0, 1) });
      else if (outward.z < -EPSILON) exits.push({ distance: (bounds.minZ - start.z) / outward.z, normal: new THREE.Vector3(0, 0, -1) });
      const firstExit = exits.filter(value => value.distance >= 0).sort((a, b) => a.distance - b.distance)[0];
      if (firstExit && (!edge || firstExit.distance < edge.distance)) edge = firstExit;
    }
    const distance = edge?.distance ?? 0;
    return {
      position: new THREE.Vector3(start.x + outward.x * distance, start.y, start.z + outward.z * distance),
      normal: edge?.normal ?? outward.clone(),
    };
  }

  _dropPathClearsBlockers(start, departure, landing) {
    for (const blocker of this.dropBlockers) {
      // A sloped ramp is used to move the departure point beyond its footprint,
      // but its broad axis-aligned bounds are not a faithful flight-volume test.
      // Once the departure is outside that footprint, the descent is clear of it.
      if (blocker.departureOnly) continue;
      const bounds = blocker.bounds;
      if (!bounds) continue;
      const samples = 16;
      for (let index = 1; index <= samples; index++) {
        const t = index / samples;
        const point = start.clone().lerp(departure, t);
        if (point.y >= (bounds.minY ?? -Infinity) - 0.015
          && point.y < (bounds.maxY ?? Infinity) - 0.015 && this._insideBlockerXZ(point, bounds)) return false;
      }
      // The vertical descent is outside the blocker footprint by agent clearance.
      if (this._insideBlockerXZ(landing, bounds)
        && landing.y >= (bounds.minY ?? -Infinity) - 0.015
        && landing.y < (bounds.maxY ?? Infinity) - 0.015) return false;
    }
    return true;
  }

  _landingHasClearance(landing, surfaceType) {
    const radius = this.dropLinkConfig.landingClearance;
    const samples = 8;
    for (let index = 0; index < samples; index++) {
      const angle = index * Math.PI * 2 / samples;
      const testPoint = new THREE.Vector3(landing.x + Math.cos(angle) * radius, landing.y,
        landing.z + Math.sin(angle) * radius);
      const triangleIndex = this._findTriangle(testPoint);
      if (triangleIndex < 0 || this.triangles[triangleIndex].surfaceType !== surfaceType) return false;
    }
    return true;
  }

  _generateDownwardLinks() {
    const config = this.dropLinkConfig;
    const maxCandidates = Math.max(config.maxLinks, config.maxLinks * 4);
    const sourceSurfaceTypes = new Set(config.sourceSurfaceTypes ?? ['elevated']);
    const landingSurfaceTypes = new Set(config.landingSurfaceTypes ?? ['ground']);
    const sampled = new Set();
    const candidates = [];
    for (const edge of this.boundaryEdges ?? []) {
      const triangle = this.triangles[edge.triangle];
      if (!sourceSurfaceTypes.has(triangle.surfaceType)) continue;
      const length = edge.start.distanceTo(edge.end);
      if (length < Math.min(0.75, config.dropLinkSpacing * 0.5)) continue;
      const count = Math.max(1, Math.floor(length / config.dropLinkSpacing));
      const centroid = triangle.center;
      const midpoint = edge.start.clone().add(edge.end).multiplyScalar(0.5);
      const outward = new THREE.Vector3(midpoint.x - centroid.x, 0, midpoint.z - centroid.z).normalize();
      for (let index = 0; index < count; index++) {
        const t = (index + 0.5) / count;
        const edgePoint = edge.start.clone().lerp(edge.end, t);
        const source = edgePoint.lerp(centroid, 0.01);
        const key = `${source.x.toFixed(1)}:${source.z.toFixed(1)}`;
        if (sampled.has(key)) continue;
        sampled.add(key);
        candidates.push({ triangleIndex: edge.triangle, source, outward: outward.clone(),
          surfaceCategory: triangle.surfaceCategory ?? triangle.surfaceType ?? 'elevated' });
        if (candidates.length >= maxCandidates) break;
      }
      if (candidates.length >= maxCandidates) break;
    }

    for (const candidate of candidates) {
      this.dropLinkCandidateCount++;
      const categoryStats = this.dropLinkStatsByCategory[candidate.surfaceCategory]
        ??= { candidates: 0, accepted: 0, rejected: 0, rejectionReasons: {} };
      categoryStats.candidates++;
      const sourceTriangle = this.triangles[candidate.triangleIndex];
      const sourcePosition = candidate.source;
      const departurePosition = this._departurePosition(sourcePosition, candidate.outward);
      const physicalEdge = this._physicalDepartureEdge(sourcePosition, candidate.outward,
        candidate.surfaceCategory);
      const nearby = this.getNearbyPoints(departurePosition, {
        maxVerticalDistance: config.maxDropHeight,
        maxHorizontalDistance: config.landingSearchDistance,
        limit: this.triangles.length,
      });
      let sawLowerSurface = false, sawValidDropHeight = false, sawNavigableLanding = false;
      let sawLandingClearance = false;
      const validLandings = nearby.filter(point => {
        if (!landingSurfaceTypes.has(point.surfaceType) || point.position.y >= sourcePosition.y - 0.25) return false;
        sawLowerSurface = true;
        const dropHeight = sourcePosition.y - point.position.y;
        if (dropHeight > config.maxDropHeight || dropHeight <= 0) return false;
        sawValidDropHeight = true;
        const destinationTriangle = this._findTriangle(point.position);
        if (destinationTriangle < 0 || !landingSurfaceTypes.has(this.triangles[destinationTriangle].surfaceType)) return false;
        sawNavigableLanding = true;
        if (!this._landingHasClearance(point.position, point.surfaceType)) return false;
        sawLandingClearance = true;
        if (!this._dropPathClearsBlockers(sourcePosition, departurePosition, point.position)) return false;
        return true;
      });
      // Pick the nearby safe landing with the lowest physical traversal cost.
      // This lets a Drone drop to an intermediate platform when that is shorter
      // than falling all the way to the ground.
      const landingCandidate = validLandings.sort((a, b) => {
        const cost = point => {
          const height = sourcePosition.y - point.position.y;
          return Math.hypot(departurePosition.x - point.position.x,
            departurePosition.z - point.position.z)
            + height * config.traversalCostMultiplier + config.traversalBaseCost;
        };
        return cost(a) - cost(b);
      })[0];
      if (!landingCandidate || this.dropLinks.length >= config.maxLinks) {
        this.dropLinkRejectedCount++;
        categoryStats.rejected++;
        const reason = this.dropLinks.length >= config.maxLinks ? 'link-limit'
          : !sawLowerSurface ? 'no-lower-surface-in-range'
            : !sawValidDropHeight ? 'drop-height-filter'
              : !sawNavigableLanding ? 'landing-not-on-navmesh'
                : !sawLandingClearance ? 'landing-clearance' : 'blocked-trajectory';
        categoryStats.rejectionReasons[reason] = (categoryStats.rejectionReasons[reason] ?? 0) + 1;
        continue;
      }
      const dropHeight = sourcePosition.y - landingCandidate.position.y;
      const horizontalDeparture = Math.hypot(departurePosition.x - sourcePosition.x,
        departurePosition.z - sourcePosition.z);
      const horizontalDescent = Math.hypot(landingCandidate.position.x - departurePosition.x,
        landingCandidate.position.z - departurePosition.z);
      const traversalCost = horizontalDeparture + horizontalDescent + dropHeight * config.traversalCostMultiplier
        + config.traversalBaseCost;
      const link = {
        id: `drop-${this.dropLinks.length + 1}`,
        fromTriangle: candidate.triangleIndex,
        toTriangle: this._findTriangle(landingCandidate.position),
        startPosition: sourcePosition.clone(),
        physicalEdgePosition: physicalEdge.position,
        physicalEdgeNormal: physicalEdge.normal,
        departurePosition: departurePosition.clone(),
        landingPosition: landingCandidate.position.clone(),
        destinationSurface: landingCandidate.surfaceName,
        sourceSurfaceType: sourceTriangle.surfaceType,
        destinationSurfaceType: landingCandidate.surfaceType,
        sourceSurfaceCategory: candidate.surfaceCategory,
        sourceSurface: sourceTriangle.surfaceName,
        dropDistance: dropHeight,
        traversalType: 'DROP',
        traversalDirection: 'DOWN',
        traversalCost,
      };
      this.dropLinks.push(link);
      this.dropLinkById.set(link.id, link);
      categoryStats.accepted++;
    }
    if (this.proceduralStats) {
      this.proceduralStats.dropLinkCandidateCount = this.dropLinkCandidateCount;
      this.proceduralStats.dropLinkCount = this.dropLinks.length;
      this.proceduralStats.dropLinkRejectedCount = this.dropLinkRejectedCount;
    }
  }

  _nearestTriangle(point) {
    let best = null;
    let bestDistance = Infinity;
    for (let i = 0; i < this.triangles.length; i++) {
      const triangle = this.triangles[i];
      if (!pointInTriangleXZ(point, triangle, this.pointTolerance)) continue;
      const distance = Math.abs(point.y - triangle.center.y);
      if (distance < bestDistance) best = { index: i, point: closestPointOnTriangleXZ(point, triangle, this.pointTolerance) }, bestDistance = distance;
    }
    if (best) return best;
    for (let i = 0; i < this.triangles.length; i++) {
      const triangle = this.triangles[i];
      const candidate = closestPointOnTriangleXZ(point, triangle, this.pointTolerance);
      const distance = candidate.distanceToSquared(point);
      if (distance < bestDistance) best = { index: i, point: candidate }, bestDistance = distance;
    }
    return best;
  }

  _triangleGridKey(x, z) {
    const size = this._triangleGridCellSize;
    return `${Math.floor(x / size)}:${Math.floor(z / size)}`;
  }

  _buildTriangleSpatialIndex() {
    const size = this._triangleGridCellSize;
    const tolerance = Math.max(0, this.pointTolerance);
    for (let index = 0; index < this.triangles.length; index++) {
      const { a, b, c } = this.triangles[index];
      const minX = Math.floor((Math.min(a.x, b.x, c.x) - tolerance) / size);
      const maxX = Math.floor((Math.max(a.x, b.x, c.x) + tolerance) / size);
      const minZ = Math.floor((Math.min(a.z, b.z, c.z) - tolerance) / size);
      const maxZ = Math.floor((Math.max(a.z, b.z, c.z) + tolerance) / size);
      for (let x = minX; x <= maxX; x++) for (let z = minZ; z <= maxZ; z++) {
        const key = `${x}:${z}`;
        const bucket = this._triangleGrid.get(key) ?? [];
        bucket.push(index);
        this._triangleGrid.set(key, bucket);
      }
    }
  }

  _triangleCandidates(point) {
    return this._triangleGrid.get(this._triangleGridKey(point.x, point.z)) ?? [];
  }

  _findTriangle(point) {
    for (const i of this._triangleCandidates(point)) {
      const triangle = this.triangles[i];
      if (!pointInTriangleXZ(point, triangle, this.pointTolerance)) continue;
      if (Math.abs(point.y - triangleHeightAtXZ(point, triangle)) > this.verticalTolerance) continue;
      return i;
    }
    return -1;
  }

  _isSegmentNavigable(start, end) {
    const distance = start.distanceTo(end);
    const samples = Math.max(2, Math.ceil(distance / 0.5));
    for (let i = 0; i <= samples; i++) {
      const point = start.clone().lerp(end, i / samples);
      if (this._findTriangle(point) < 0) return false;
    }
    return true;
  }

  /** Validate a sampled line or Curve3 entirely against the traversable mesh. */
  isRouteNavigable(route, divisions = 32) {
    if (!route) return false;
    if (typeof route.getPointAt === 'function') {
      const samples = Math.max(2, divisions);
      for (let i = 0; i <= samples; i++) {
        if (this._findTriangle(route.getPointAt(i / samples, new THREE.Vector3())) < 0) return false;
      }
      return true;
    }
    if (!Array.isArray(route) || !route.length) return false;
    const dropEdges = new Map();
    for (const traversal of route.traversals ?? []) {
      if (traversal.type !== 'DROP') continue;
      const link = this.dropLinkById.get(traversal.linkId);
      if (!link || traversal.traversalDirection !== 'DOWN'
        || traversal.endIndex !== traversal.startIndex + 2
        || traversal.departureIndex !== traversal.startIndex + 1
        || traversal.startIndex < 0 || traversal.endIndex >= route.length
        || route[traversal.startIndex].distanceTo(link.startPosition) > 1e-4
        || route[traversal.departureIndex].distanceTo(link.departurePosition) > 1e-4
        || route[traversal.endIndex].distanceTo(link.landingPosition) > 1e-4) return false;
      for (let index = traversal.startIndex; index < traversal.endIndex; index++) dropEdges.set(index, traversal);
    }
    for (let i = 1; i < route.length; i++) {
      if (dropEdges.has(i - 1)) continue;
      if (!this._isSegmentNavigable(route[i - 1], route[i])) return false;
    }
    return true;
  }

  /** Check whether a world-space position lies on the authored NavMesh. */
  isPositionNavigable(point) {
    return !!point && this._findTriangle(point) >= 0;
  }

  /** Return the NavMesh surface under XZ, preferring the layer nearest referenceY. */
  getSurfaceHeightAtXZ(x, z, referenceY = 0) {
    const point = { x, y: referenceY, z };
    let best = null;
    for (const index of this._triangleCandidates(point)) {
      const triangle = this.triangles[index];
      if (!pointInTriangleXZ(point, triangle, this.pointTolerance)) continue;
      const height = triangleHeightAtXZ(point, triangle);
      const distance = Math.abs(height - referenceY);
      if (!best || distance < best.verticalDistance) {
        best = { height, verticalDistance: distance, triangleIndex: index,
          surfaceName: triangle.surfaceName, surfaceType: triangle.surfaceType };
      }
    }
    return best;
  }

  /** Return nearby surface projections ordered by vertical then horizontal preference. */
  getNearbyPoints(point, { maxVerticalDistance = 3, maxHorizontalDistance = 0.75, limit = 32 } = {}) {
    if (!point || !this.triangles.length) return [];
    const horizontalLimit = Math.max(0, Number(maxHorizontalDistance) || 0);
    const cellSize = this._triangleGridCellSize;
    const minX = Math.floor((point.x - horizontalLimit) / cellSize);
    const maxX = Math.floor((point.x + horizontalLimit) / cellSize);
    const minZ = Math.floor((point.z - horizontalLimit) / cellSize);
    const maxZ = Math.floor((point.z + horizontalLimit) / cellSize);
    const triangleCandidates = new Set();
    for (let x = minX; x <= maxX; x++) {
      for (let z = minZ; z <= maxZ; z++) {
        const bucket = this._triangleGrid.get(`${x}:${z}`);
        if (bucket) for (const index of bucket) triangleCandidates.add(index);
      }
    }
    const candidates = new Map();
    for (const index of triangleCandidates) {
      const triangle = this.triangles[index];
      const resolved = closestPointOnTriangleXZ(point, triangle, Math.min(this.pointTolerance, 0.0001));
      const horizontalDistance = Math.hypot(resolved.x - point.x, resolved.z - point.z);
      if (horizontalDistance > horizontalLimit) continue;
      const verticalDistance = Math.abs(resolved.y - point.y);
      if (verticalDistance > maxVerticalDistance) continue;
      const key = `${resolved.x.toFixed(4)},${resolved.y.toFixed(4)},${resolved.z.toFixed(4)}`;
      const candidate = { position: resolved, horizontalDistance, verticalDistance,
        distance: resolved.distanceTo(point), triangleIndex: index,
        surfaceName: triangle.surfaceName, surfaceType: triangle.surfaceType,
        direct: horizontalDistance <= 1e-4 };
      const previous = candidates.get(key);
      if (!previous || candidate.verticalDistance < previous.verticalDistance) candidates.set(key, candidate);
    }
    return [...candidates.values()].sort((a, b) => Number(b.direct) - Number(a.direct)
      || a.verticalDistance - b.verticalDistance || a.horizontalDistance - b.horizontalDistance)
      .slice(0, Math.max(1, limit));
  }

  // Find a shorter visible polyline inside the selected corridor. Portal
  // midpoints alone can force large detours around polygon corners, so include
  // corridor vertices as visibility-graph candidates and validate every edge.
  _stringPullRoute(route, triangleIndices = []) {
    if (route.length <= 2) return route;
    const goal = route.length - 1;
    const candidates = [];
    const add = point => {
      if (!candidates.some(existing => existing.distanceToSquared(point) < 1e-8)) candidates.push(point.clone());
    };
    route.forEach(add);
    for (const index of triangleIndices) {
      const triangle = this.triangles[index];
      if (triangle) { add(triangle.a); add(triangle.b); add(triangle.c); }
      if (candidates.length >= 96) break;
    }
    const count = candidates.length;
    const costs = Array(count).fill(Infinity), parents = Array(count).fill(-1), visited = new Set();
    costs[0] = 0;
    while (visited.size < count) {
      let current = -1;
      for (let index = 0; index < count; index++) {
        if (!visited.has(index) && (current < 0 || costs[index] < costs[current])) current = index;
      }
      if (current < 0 || !Number.isFinite(costs[current]) || current === goal) break;
      visited.add(current);
      for (let next = 1; next < count; next++) {
        if (visited.has(next) || next === current
          || !this._isSegmentNavigable(candidates[current], candidates[next])) continue;
        const cost = costs[current] + candidates[current].distanceTo(candidates[next]);
        if (cost < costs[next]) { costs[next] = cost; parents[next] = current; }
      }
    }
    if (!Number.isFinite(costs[goal])) return route;
    const result = [];
    for (let index = goal; index >= 0; index = parents[index]) {
      result.push(candidates[index]);
      if (index === 0) break;
      if (parents[index] < 0) return route;
    }
    return result.reverse();
  }

  /**
   * Waypoint paths prefer the shortest physical walk when an optional drop
   * link is selected only because its traversal penalty makes its graph cost
   * appear cheaper. Drops remain available when they produce a shorter route.
   */
  findWaypointPath(start, target, { allowDrops = true } = {}) {
    const route = this.findPath(start, target, { allowDrops });
    if (!route?.length || !allowDrops || !route.selectedDropLinks?.length) return route;
    const walkingRoute = this.findPath(start, target);
    if (!walkingRoute?.length) return route;
    const distance = candidate => Number.isFinite(candidate.totalDistance)
      ? candidate.totalDistance
      : candidate.slice(1).reduce((sum, point, index) => sum + point.distanceTo(candidate[index]), 0);
    return distance(walkingRoute) < distance(route) ? walkingRoute : route;
  }

  /** Return a world-space route, or null when the two positions are disconnected. */
  findPath(start, target, { allowDrops = false } = {}) {
    if (!this.triangles.length) return null;
    const startInfo = this._nearestTriangle(start);
    const targetInfo = this._nearestTriangle(target);
    if (!startInfo || !targetInfo) return null;

    const startInside = this._findTriangle(start) >= 0;
    const targetInside = this._findTriangle(target) >= 0;
    if (!startInside && !this._isSegmentNavigable(start, startInfo.point)) return null;
    if (!targetInside && !this._isSegmentNavigable(target, targetInfo.point)) return null;

    const startIndex = startInfo.index;
    const targetIndex = targetInfo.index;
    const open = new Set([startIndex]);
    const cameFrom = new Map();
    const cost = new Map([[startIndex, 0]]);
    // Keep the A* heuristic in the same linear-distance units as edge costs.
    // Edge costs are linear world distances; match them with an admissible
    // Euclidean heuristic so long paths do not overvalue distant branches.
    const estimate = index => this.triangles[index].center.distanceTo(this.triangles[targetIndex].center);
    const score = new Map([[startIndex, allowDrops ? 0 : estimate(startIndex)]]);
    while (open.size) {
      let current = null;
      let currentScore = Infinity;
      for (const index of open) {
        if (score.get(index) < currentScore) current = index, currentScore = score.get(index);
      }
      if (current === targetIndex) break;
      open.delete(current);
      const edges = (this.adjacency[current] ?? []).map(link => ({
        index: link.triangle,
        type: 'WALK',
        portal: link.portal,
        cost: this.triangles[current].center.distanceTo(this.triangles[link.triangle].center),
      }));
      if (allowDrops) {
        for (const drop of this.dropLinks) {
          if (drop.fromTriangle !== current) continue;
          edges.push({ index: drop.toTriangle, type: 'DROP', dropLink: drop,
            cost: this.triangles[current].center.distanceTo(drop.startPosition)
              + drop.traversalCost + drop.landingPosition.distanceTo(this.triangles[drop.toTriangle].center) });
        }
      }
      for (const edge of edges) {
        const nextCost = cost.get(current) + edge.cost;
        if (nextCost >= (cost.get(edge.index) ?? Infinity)) continue;
        cameFrom.set(edge.index, { index: current, edge });
        cost.set(edge.index, nextCost);
        score.set(edge.index, nextCost + (allowDrops ? 0 : estimate(edge.index)));
        open.add(edge.index);
      }
    }
    if (startIndex !== targetIndex && !cameFrom.has(targetIndex)) return null;

    const transitions = [];
    for (let current = targetIndex; current !== startIndex;) {
      const previous = cameFrom.get(current);
      transitions.push(previous.edge);
      current = previous.index;
    }
    transitions.reverse();

    const route = [];
    const traversals = [];
    const pushUnique = point => {
      if (!route.length || point.distanceToSquared(route.at(-1)) > 1e-8) route.push(point.clone());
    };
    let walking = [start.clone()];
    let walkingTriangles = [startIndex];
    if (!startInside) walking.push(startInfo.point.clone());
    const flushWalking = () => {
      const compact = [walking[0]];
      for (let index = 1; index < walking.length; index++) {
        if (walking[index].distanceToSquared(compact.at(-1)) > 1e-8) compact.push(walking[index]);
      }
      const pulled = this._stringPullRoute(compact, walkingTriangles);
      const routeStart = route.length ? route.length - 1 : 0;
      for (const point of pulled) pushUnique(point);
      const routeEnd = route.length - 1;
      if (routeEnd > routeStart) traversals.push({ type: 'WALK', startIndex: routeStart, endIndex: routeEnd });
    };

    for (const edge of transitions) {
      if (edge.type === 'WALK') {
        walking.push(edge.portal);
        walkingTriangles.push(edge.index);
        continue;
      }
      const drop = edge.dropLink;
      walking.push(drop.startPosition);
      flushWalking();
      const startRouteIndex = route.length - 1;
      pushUnique(drop.departurePosition);
      pushUnique(drop.landingPosition);
      const endRouteIndex = route.length - 1;
      traversals.push({ type: 'DROP', startIndex: startRouteIndex, departureIndex: startRouteIndex + 1,
        endIndex: endRouteIndex, linkId: drop.id, traversalDirection: drop.traversalDirection,
        dropDistance: drop.dropDistance, destinationSurface: drop.destinationSurface,
        traversalCost: drop.traversalCost });
      walking = [drop.landingPosition.clone()];
      walkingTriangles = [drop.toTriangle];
    }
    walking.push(targetInside ? target.clone() : targetInfo.point.clone());
    walkingTriangles.push(targetIndex);
    flushWalking();
    if (!route.length) pushUnique(start);
    let distance = 0, estimatedCost = 0;
    const dropByEdge = new Map();
    for (const traversal of traversals) {
      if (traversal.type === 'DROP') {
        for (let index = traversal.startIndex; index < traversal.endIndex; index++) dropByEdge.set(index, traversal);
      }
    }
    const costedDrops = new Set();
    for (let index = 1; index < route.length; index++) {
      const length = route[index - 1].distanceTo(route[index]);
      distance += length;
      const dropTraversal = dropByEdge.get(index - 1);
      if (dropTraversal) {
        if (!costedDrops.has(dropTraversal)) {
          estimatedCost += dropTraversal.traversalCost;
          costedDrops.add(dropTraversal);
        }
      } else estimatedCost += length;
    }
    Object.defineProperties(route, {
      traversals: { value: traversals, enumerable: false },
      totalDistance: { value: distance, enumerable: false },
      estimatedTraversalCost: { value: estimatedCost, enumerable: false },
      selectedDropLinks: { value: traversals.filter(traversal => traversal.type === 'DROP').map(traversal => traversal.linkId), enumerable: false },
    });
    return route;
  }

  setDebugEnabled(enabled) {
    if (enabled && !this.debugRoot && this.triangles.length && this.root?.parent) {
      this.debugRoot = new THREE.Group();
      this.debugRoot.name = 'NavMesh_Debug';
      const positions = [];
      const edges = new Set();
      const edgePositions = [];
      for (const triangle of this.triangles) {
        positions.push(...triangle.a.toArray(), ...triangle.b.toArray(), ...triangle.c.toArray());
        for (const [start, end] of [[triangle.a, triangle.b], [triangle.b, triangle.c], [triangle.c, triangle.a]]) {
          const key = edgeKey(start, end);
          if (edges.has(key)) continue;
          edges.add(key);
          edgePositions.push(start.x, start.y + 0.025, start.z, end.x, end.y + 0.025, end.z);
        }
      }
      for (let i = 1; i < positions.length; i += 3) positions[i] += 0.015;
      const surface = new THREE.Mesh(
        new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)),
        new THREE.MeshBasicMaterial({ color: 0x31b84a, transparent: true, opacity: 0.24,
          side: THREE.DoubleSide, depthTest: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }),
      );
      surface.raycast = () => {};
      this.debugRoot.add(surface);
      const edgeGeometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(edgePositions, 3));
      const lineSegments = new THREE.LineSegments(edgeGeometry, new THREE.LineBasicMaterial({ color: 0x145a20, depthTest: true }));
      lineSegments.raycast = () => {};
      this.debugRoot.add(lineSegments);
      this.root.parent.add(this.debugRoot);
    } else if (!enabled) {
      this.debugRoot?.traverse(object => { object.geometry?.dispose?.(); object.material?.dispose?.(); });
      this.debugRoot?.removeFromParent();
      this.debugRoot = null;
    }
  }

  setDropLinksDebugEnabled(enabled) {
    if (enabled && !this.dropLinkDebugRoot && this.dropLinks.length && this.root?.parent) {
      const group = new THREE.Group();
      group.name = 'NavMesh_DropLinks_Debug';
      const positionsByCategory = new Map();
      const physicalEdgePositions = [];
      for (const link of this.dropLinks) {
        const positions = positionsByCategory.get(link.sourceSurfaceCategory)
          ?? (positionsByCategory.set(link.sourceSurfaceCategory, []), positionsByCategory.get(link.sourceSurfaceCategory));
        positions.push(...link.startPosition.toArray(), ...link.departurePosition.toArray(),
          ...link.departurePosition.toArray(), ...link.landingPosition.toArray());
        if (link.physicalEdgePosition) physicalEdgePositions.push(...link.startPosition.toArray(),
          ...link.physicalEdgePosition.toArray());
      }
      const colors = { ramp: 0xffa72b, platform: 0x26b5ff, bridge: 0xd56bff, elevated: 0x26b5ff };
      for (const [category, positions] of positionsByCategory) {
        const lines = new THREE.LineSegments(
          new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)),
          new THREE.LineBasicMaterial({ color: colors[category] ?? 0xff8a24, depthTest: true, depthWrite: false }),
        );
        lines.name = `NavMesh_DropLinks_${category}_DebugLines`;
        lines.frustumCulled = false;
        lines.raycast = () => {};
        group.add(lines);
      }
      const physicalEdges = new THREE.LineSegments(
        new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(physicalEdgePositions, 3)),
        new THREE.LineBasicMaterial({ color: 0xffffff, depthTest: true, depthWrite: false }),
      );
      physicalEdges.name = 'NavMesh_DropLinks_PhysicalEdges_DebugLines';
      physicalEdges.frustumCulled = false;
      physicalEdges.raycast = () => {};
      group.add(physicalEdges);
      const geometry = new THREE.ConeGeometry(0.12, 0.30, 5);
      const direction = new THREE.Vector3(0, -1, 0);
      for (const link of this.dropLinks) {
        const arrow = new THREE.Mesh(geometry,
          new THREE.MeshBasicMaterial({ color: colors[link.sourceSurfaceCategory] ?? 0xff8a24,
            depthTest: true, depthWrite: false }));
        arrow.position.copy(link.departurePosition).lerp(link.landingPosition, 0.5);
        arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
        arrow.name = `NavMesh_DropLinkArrow_${link.id}`;
        arrow.raycast = () => {};
        group.add(arrow);
      }
      this.root.parent.add(group);
      this.dropLinkDebugRoot = group;
    } else if (!enabled) {
      this.dropLinkDebugRoot?.traverse(object => {
        if (object.isMesh || object.isLineSegments) object.geometry?.dispose?.();
        object.material?.dispose?.();
      });
      this.dropLinkDebugRoot?.removeFromParent();
      this.dropLinkDebugRoot = null;
    }
    return Boolean(this.dropLinkDebugRoot);
  }

  clear() {
    this.setDebugEnabled(false);
    this.setDropLinksDebugEnabled(false);
    this.triangles = [];
    this.adjacency = [];
    this._triangleGrid.clear();
    this.dropLinks = [];
    this.dropLinkById.clear();
    this.boundaryEdges = [];
    this.root = null;
  }

  getConnectedComponentCount() {
    const visited = new Uint8Array(this.triangles.length);
    let components = 0;
    for (let start = 0; start < this.triangles.length; start++) {
      if (visited[start]) continue;
      components++;
      const queue = [start];
      visited[start] = 1;
      while (queue.length) {
        const current = queue.pop();
        for (const edge of this.adjacency[current] ?? []) {
          if (visited[edge.triangle]) continue;
          visited[edge.triangle] = 1;
          queue.push(edge.triangle);
        }
      }
    }
    return components;
  }

  getDiagnostics() {
    let surfaceArea = 0;
    for (const { a, b, c } of this.triangles) surfaceArea += b.clone().sub(a).cross(c.clone().sub(a)).length() * 0.5;
    return {
      registered: this.triangles.length > 0,
      vertexCount: this.triangles.length * 3,
      triangleCount: this.triangles.length,
      connectedComponentCount: this.getConnectedComponentCount(),
      surfaceArea,
      debugVisible: Boolean(this.debugRoot),
      dropLinkDebugVisible: Boolean(this.dropLinkDebugRoot),
      dropLinkGenerationEnabled: Boolean(this.dropLinkConfig.enabled),
      generatedDropLinkCount: this.dropLinks.length,
      validDropLinkCount: this.dropLinks.length,
      rejectedDropLinkCount: this.dropLinkRejectedCount,
      dropLinkCandidateCount: this.dropLinkCandidateCount,
      dropLinkStatsByCategory: structuredClone(this.dropLinkStatsByCategory),
      maxDropHeight: this.dropLinkConfig.enabled ? this.dropLinkConfig.maxDropHeight : null,
      dropLinks: this.dropLinks.map(link => ({
        id: link.id,
        startPosition: link.startPosition.toArray(),
        physicalEdgePosition: link.physicalEdgePosition?.toArray?.() ?? null,
        physicalEdgeNormal: link.physicalEdgeNormal?.toArray?.() ?? null,
        departurePosition: link.departurePosition.toArray(),
        landingPosition: link.landingPosition.toArray(),
        destinationSurface: link.destinationSurface,
        dropDistance: link.dropDistance,
        traversalType: link.traversalType,
        traversalDirection: link.traversalDirection,
        traversalCost: link.traversalCost,
        sourceSurfaceCategory: link.sourceSurfaceCategory,
        sourceTriangle: link.fromTriangle,
        destinationTriangle: link.toTriangle,
      })),
    };
  }
}
