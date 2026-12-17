import * as THREE from 'three';

/** Safe-reference-point clearances for the DroneA navigation sphere (radius 0.45). */
export const PROCEDURAL_NAV_CLEARANCE = Object.freeze({
  staticObstacle: 0.55,
  boundaryWall: 0.65,
  elevatedEdge: 0.60,
  staircaseSide: 0.60,
  // NavigationManager welds exact authored seams to 1e-5 world-unit precision.
  connectionTolerance: 0.00001,
  minimumCorridorWidth: 1.10,
});

export const PROCEDURAL_NAV_DROP_LINKS = Object.freeze({
  maxDropHeight: 5.0,
  dropLinkSpacing: 2.0,
  agentRadius: 0.45,
  departureClearance: 0.10,
  launchLift: 0.12,
  landingClearance: 0.55,
  landingSearchDistance: 1.5,
  traversalCostMultiplier: 1.35,
  traversalBaseCost: 0.5,
  maxLinks: 32,
  sourceSurfaceTypes: Object.freeze(['elevated']),
});

const TAU = Math.PI * 2;

function circlePolygon({ x, z, radius }, clearance, segments = 16) {
  const expanded = Math.max(0, radius + clearance);
  return Array.from({ length: segments }, (_, index) => {
    const angle = index * TAU / segments;
    return [x + Math.cos(angle) * expanded, z + Math.sin(angle) * expanded];
  });
}

function rectPolygon({ minX, maxX, minZ, maxZ }, clearance = 0) {
  return [
    [minX - clearance, minZ - clearance], [minX - clearance, maxZ + clearance],
    [maxX + clearance, maxZ + clearance], [maxX + clearance, minZ - clearance],
  ];
}

function asVector2([x, z]) { return new THREE.Vector2(x, -z); }

function normalizePolygon(points) {
  const result = points.map(asVector2);
  if (THREE.ShapeUtils.area(result) < 0) result.reverse();
  return result;
}

function normalizeHole(points) {
  const result = points.map(asVector2);
  if (THREE.ShapeUtils.area(result) > 0) result.reverse();
  return result;
}

function rectanglePoints(bounds, clearance = 0) {
  return rectPolygon(bounds, -clearance);
}

function createSurfaceGeometry(surface, obstacles, clearance, warnings) {
  const contour = normalizePolygon(surface.polygon ?? rectanglePoints(surface.bounds, surface.edgeClearance ?? 0));
  const holes = [];
  for (const obstacle of obstacles) {
    let polygon;
    if (obstacle.type === 'circle') polygon = circlePolygon(obstacle, clearance.staticObstacle);
    else if (obstacle.type === 'rectangle') polygon = rectPolygon(obstacle.bounds, clearance.staticObstacle);
    else if (obstacle.type === 'polygon') {
      // The footprint polygon is already transformed into world XZ by the level.
      // Circular expansion is conservative and keeps this reusable without a boolean dependency.
      const center = obstacle.center;
      const radius = Math.max(...obstacle.polygon.map(([x, z]) => Math.hypot(x - center.x, z - center.z)));
      polygon = circlePolygon({ ...center, radius }, clearance.staticObstacle);
    } else continue;
    holes.push(normalizeHole(polygon));
  }
  for (const cutout of surface.cutouts ?? []) {
    if (cutout.kind === 'rectangle') holes.push(normalizeHole(rectPolygon(cutout.bounds, cutout.clearance ?? 0)));
    else if (cutout.kind === 'circle') holes.push(normalizeHole(circlePolygon(cutout, cutout.clearance ?? 0)));
    else if (cutout.kind === 'polygon') holes.push(normalizeHole(cutout.points));
  }

  const triangles = THREE.ShapeUtils.triangulateShape(contour, holes);
  const vertices = [...contour, ...holes.flat()];
  const positions = [];
  let area = 0;
  for (const triangle of triangles) {
    const [a, b, c] = triangle.map(index => vertices[index]);
    const cross = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    if (Math.abs(cross) < 1e-8) { warnings.push(`Degenerate triangle skipped on ${surface.id}.`); continue; }
    // ShapeUtils uses (x,-z) so its CCW winding maps to an upward world normal.
    const ay = surface.heightAt ? surface.heightAt(-a.y) : (surface.height ?? 0);
    const by = surface.heightAt ? surface.heightAt(-b.y) : (surface.height ?? 0);
    const cy = surface.heightAt ? surface.heightAt(-c.y) : (surface.height ?? 0);
    positions.push(a.x, ay, -a.y, b.x, by, -b.y, c.x, cy, -c.y);
    area += Math.abs(cross) / 2;
  }
  if (!positions.length) warnings.push(`No navigation triangles generated for ${surface.id}.`);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return { geometry, area, vertexCount: positions.length / 3, triangleCount: positions.length / 9, cutoutCount: holes.length };
}

/**
 * Build a reusable NavMesh group from world-space layout descriptors.
 * Surfaces are rectangles or polygons; obstacle and cutout descriptors are
 * applied only to surfaces that list them. Connection surfaces can be sloped
 * with a heightAt(z) callback. The result contains render-only geometry.
 */
export class ProceduralNavMeshGenerator {
  constructor({ clearances = PROCEDURAL_NAV_CLEARANCE } = {}) {
    this.clearances = Object.freeze({ ...PROCEDURAL_NAV_CLEARANCE, ...clearances });
  }

  generate({ name = 'NavMesh', surfaces = [], obstacles = [], connections = [],
    dropLinks = false, dropLinkOptions = {}, dropBlockers = [] } = {}) {
    const started = globalThis.performance?.now?.() ?? Date.now();
    const root = new THREE.Group();
    root.name = name;
    const warnings = [];
    const stats = { source: 'generated', vertexCount: 0, triangleCount: 0, connectedComponentCount: null,
      surfaceArea: 0, obstacleCutoutCount: 0, groundSurfaceCount: 0, elevatedSurfaceCount: 0,
      staircaseConnectionCount: connections.length, generationTimeMs: 0, warnings,
      dropLinkGenerationEnabled: Boolean(dropLinks), dropLinkCandidateCount: 0,
      dropLinkCount: 0, dropLinkRejectedCount: 0,
      maxDropHeight: dropLinks ? (dropLinkOptions.maxDropHeight ?? PROCEDURAL_NAV_DROP_LINKS.maxDropHeight) : null };
    root.userData.proceduralNavigationStats = stats;
    root.userData.dropLinkGeneration = dropLinks ? {
      ...PROCEDURAL_NAV_DROP_LINKS, ...dropLinkOptions, enabled: true,
    } : { enabled: false };
    root.userData.dropLinkBlockers = dropLinks ? [
      ...dropBlockers.map(blocker => ({ ...blocker, bounds: { ...blocker.bounds } })),
      ...obstacles.map(obstacle => {
        const padding = (dropLinkOptions.agentRadius ?? PROCEDURAL_NAV_DROP_LINKS.agentRadius)
          + (dropLinkOptions.departureClearance ?? PROCEDURAL_NAV_DROP_LINKS.departureClearance);
        let bounds;
        if (obstacle.type === 'circle') {
          const radius = obstacle.radius + padding;
          bounds = { minX: obstacle.x - radius, maxX: obstacle.x + radius,
            minZ: obstacle.z - radius, maxZ: obstacle.z + radius };
        } else if (obstacle.type === 'rectangle') {
          bounds = { minX: obstacle.bounds.minX - padding, maxX: obstacle.bounds.maxX + padding,
            minZ: obstacle.bounds.minZ - padding, maxZ: obstacle.bounds.maxZ + padding };
        } else return null;
        return { id: obstacle.id, type: 'box', bounds: { ...bounds,
          minY: obstacle.minY ?? 0, maxY: obstacle.maxY ?? dropLinkOptions.maxDropHeight
            ?? PROCEDURAL_NAV_DROP_LINKS.maxDropHeight } };
      }).filter(Boolean),
    ] : [];
    for (const surface of [...surfaces, ...connections]) {
      const outline = surface.polygon ?? rectanglePoints(surface.bounds, surface.edgeClearance ?? 0);
      const xs = outline.map(([x]) => x), zs = outline.map(([, z]) => z);
      const width = Math.max(...xs) - Math.min(...xs), depth = Math.max(...zs) - Math.min(...zs);
      if (Math.min(width, depth) < this.clearances.minimumCorridorWidth) {
        warnings.push(`Surface ${surface.id} is narrower than the configured ${this.clearances.minimumCorridorWidth}-unit minimum corridor.`);
      }
      const surfaceObstacles = (surface.obstacleIds
        ? obstacles.filter(obstacle => surface.obstacleIds.includes(obstacle.id)) : []);
      const generated = createSurfaceGeometry(surface, surfaceObstacles, this.clearances, warnings);
      const mesh = new THREE.Mesh(generated.geometry, new THREE.MeshBasicMaterial({ visible: false }));
      mesh.name = `NavMesh_${surface.id}`;
      mesh.userData.navSurfaceType = surface.type ?? 'ground';
      mesh.visible = false;
      mesh.raycast = () => {};
      root.add(mesh);
      stats.vertexCount += generated.vertexCount;
      stats.triangleCount += generated.triangleCount;
      stats.surfaceArea += generated.area * (surface.slope ? Math.sqrt(1 + surface.slope ** 2) : 1);
      stats.obstacleCutoutCount += generated.cutoutCount;
      if (surface.type === 'ground') stats.groundSurfaceCount++;
      else stats.elevatedSurfaceCount++;
    }
    root.updateMatrixWorld(true);
    stats.generationTimeMs = (globalThis.performance?.now?.() ?? Date.now()) - started;
    return { root, stats, clearances: this.clearances };
  }
}

