import * as THREE from 'three';

export const WAYPOINT_LIMITS = Object.freeze({
  maxSystems: 8,
  maxPointsPerSystem: 128,
  maxPointsTotal: 256,
  verticalSnapDistance: 3,
  horizontalSnapDistance: 0.75,
  waypointLabelDistance: 3,
  markerHoverOffset: 1.0,
  markerScale: 1.3,
  markerBobAmplitude: 0.08,
  markerRotationPeriod: 4,
  maxDirectionIndicatorsPerSystem: 64,
  pathVisualSurfaceOffset: 0.20,
  pathVisualSampleSpacing: 0.50,
  pathVisualMaxSurfaceCorrection: 0.75,
  maxVisualSamplesPerSystem: 4096,
});

function makeDashedRingGeometry() {
  const positions = [];
  const segments = 8;
  const outer = 0.45, inner = 0.38;
  for (let segment = 0; segment < segments; segment++) {
    const start = (segment + 0.12) * Math.PI * 2 / segments;
    const end = (segment + 0.72) * Math.PI * 2 / segments;
    const steps = 3;
    for (let step = 0; step < steps; step++) {
      const a0 = THREE.MathUtils.lerp(start, end, step / steps);
      const a1 = THREE.MathUtils.lerp(start, end, (step + 1) / steps);
      const p = (radius, angle) => [Math.cos(angle) * radius, 0, Math.sin(angle) * radius];
      const v0 = p(inner, a0), v1 = p(outer, a0), v2 = p(outer, a1), v3 = p(inner, a1);
      positions.push(...v0, ...v1, ...v2, ...v0, ...v2, ...v3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function createResources() {
  const validCrystal = new THREE.MeshStandardMaterial({ color: 0x35ff83, emissive: 0x11b94f,
    emissiveIntensity: 1.35, metalness: 0.16, roughness: 0.24 });
  const invalidCrystal = new THREE.MeshStandardMaterial({ color: 0xff4f62, emissive: 0xcd162b,
    emissiveIntensity: 1.25, metalness: 0.1, roughness: 0.28 });
  const validLine = new THREE.LineDashedMaterial({ color: 0x43ff83, dashSize: 0.26, gapSize: 0.16,
    transparent: true, opacity: 0.92, depthTest: true, depthWrite: false });
  const invalidLine = new THREE.LineDashedMaterial({ color: 0xff354f, dashSize: 0.16, gapSize: 0.14,
    transparent: true, opacity: 0.9, depthTest: true, depthWrite: false });
  const arrowMaterial = new THREE.MeshStandardMaterial({ color: 0x69ff9c, emissive: 0x19bd54,
    emissiveIntensity: 1.4, roughness: 0.3, depthTest: true });
  const validRing = new THREE.MeshStandardMaterial({ color: 0x2cff72, emissive: 0x0a9e40,
    emissiveIntensity: 0.9, roughness: 0.35, side: THREE.DoubleSide });
  const invalidRing = new THREE.MeshStandardMaterial({ color: 0xff4c5c, emissive: 0xb71027,
    emissiveIntensity: 0.9, roughness: 0.35, side: THREE.DoubleSide });
  return {
    markerGeometry: new THREE.OctahedronGeometry(0.28, 0),
    validRingGeometry: new THREE.TorusGeometry(0.415, 0.026, 4, 28),
    invalidRingGeometry: makeDashedRingGeometry(),
    arrowGeometry: new THREE.ConeGeometry(0.085, 0.19, 3),
    validCrystal, invalidCrystal, validLine, invalidLine, arrowMaterial, validRing, invalidRing,
  };
}

function finiteCoordinate(value) { return typeof value === 'number' && Number.isFinite(value); }

function parseLocation(args) {
  let values;
  if (args.length === 3) values = args;
  else if (args.length === 1 && Array.isArray(args[0])) values = args[0];
  else if (args.length === 1 && args[0] && typeof args[0] === 'object') {
    const value = args[0].position ?? args[0];
    values = Array.isArray(value) ? value : [value?.x, value?.y, value?.z];
  }
  if (!Array.isArray(values) || values.length !== 3 || !values.every(finiteCoordinate)) {
    throw new TypeError('addPoint() needs three finite coordinates, like addPoint(0, 0, 5), or one [x, y, z] position.');
  }
  return new THREE.Vector3(values[0], values[1], values[2]);
}

function lineGeometry(vertices) {
  if (!vertices.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  return geometry;
}

function cloneNavigationRoute(route) {
  if (!Array.isArray(route)) return null;
  const copy = route.map(position => position.clone());
  for (const key of ['traversals', 'totalDistance', 'estimatedTraversalCost', 'selectedDropLinks']) {
    if (route[key] === undefined) continue;
    const value = key === 'traversals' ? route[key].map(traversal => ({ ...traversal }))
      : Array.isArray(route[key]) ? [...route[key]] : route[key];
    Object.defineProperty(copy, key, { value, enumerable: false });
  }
  return copy;
}

function addPolyline(vertices, path, lift = 0.035) {
  if (!path || path.length < 2) return;
  for (let index = 1; index < path.length; index++) {
    const a = path[index - 1], b = path[index];
    vertices.push(a.x, a.y + lift, a.z, b.x, b.y + lift, b.z);
  }
}

export class WaypointSystem {
  constructor(manager, id) {
    this.manager = manager;
    this.id = id;
    this.displayName = 'Waypoint';
    this.points = [];
    this.segments = [];
    this.destroyed = false;
    this.revision = 0;
    this._loop = false;
    this._visible = true;
    this._pointId = 0;
    this.group = new THREE.Group();
    this.group.name = `StudentWaypointSystem_${id}`;

    const resources = manager.resources;
    this.validMarkers = this._makeInstances(resources.markerGeometry, resources.validCrystal, WAYPOINT_LIMITS.maxPointsPerSystem);
    this.invalidMarkers = this._makeInstances(resources.markerGeometry, resources.invalidCrystal, WAYPOINT_LIMITS.maxPointsPerSystem);
    this.validRings = this._makeInstances(resources.validRingGeometry, resources.validRing, WAYPOINT_LIMITS.maxPointsPerSystem);
    this.invalidRings = this._makeInstances(resources.invalidRingGeometry, resources.invalidRing, WAYPOINT_LIMITS.maxPointsPerSystem);
    this.arrows = this._makeInstances(resources.arrowGeometry, resources.arrowMaterial, WAYPOINT_LIMITS.maxDirectionIndicatorsPerSystem);
    this.validMarkers.name = 'WaypointMarkers_Valid';
    this.invalidMarkers.name = 'WaypointMarkers_Invalid';
    this.validRings.name = 'WaypointRings_Valid';
    this.invalidRings.name = 'WaypointRings_Invalid';
    this.arrows.name = 'WaypointDirectionIndicators';
    this.group.add(this.validMarkers, this.invalidMarkers, this.validRings, this.invalidRings, this.arrows);
    this._transform = new THREE.Object3D();
    this._up = new THREE.Vector3(0, 1, 0);
    this._direction = new THREE.Vector3();
    this._sample = new THREE.Vector3();
    this._nextSample = new THREE.Vector3();
    this._quaternion = new THREE.Quaternion();
    this._arrowRoutes = [];
    this._validLine = null;
    this._invalidLine = null;
    this._syncInstances();
  }

  _makeInstances(geometry, material, capacity) {
    const mesh = new THREE.InstancedMesh(geometry, material, capacity);
    mesh.count = 0;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    return mesh;
  }

  get count() { return this.points.length; }
  get visible() { return this._visible; }
  set visible(value) {
    if (typeof value !== 'boolean') throw new TypeError('visible must be true or false.');
    this._visible = value;
    this.group.visible = value;
    if (!value) this.manager._hideLabelIfOwnedBy(this);
  }
  get loop() { return this._loop; }
  set loop(value) {
    if (typeof value !== 'boolean') throw new TypeError('loop must be true or false.');
    if (this._loop === value || this.destroyed) return;
    this._loop = value;
    this.revision++;
    this._syncSegments();
    this._rebuildPathVisuals();
  }

  addPoint(...args) {
    if (this.destroyed) throw new Error('This waypoint system has been destroyed.');
    if (this.points.length >= WAYPOINT_LIMITS.maxPointsPerSystem) {
      throw new RangeError(`A waypoint system can hold up to ${WAYPOINT_LIMITS.maxPointsPerSystem} points.`);
    }
    if (this.manager.totalPointCount >= WAYPOINT_LIMITS.maxPointsTotal) {
      throw new RangeError(`You can create up to ${WAYPOINT_LIMITS.maxPointsTotal} waypoints at once. Remove some points first.`);
    }
    const requestedPosition = parseLocation(args);
    const point = {
      id: ++this._pointId,
      index: this.points.length,
      waypointNumber: this.points.length + 1,
      requestedPosition,
      resolvedPosition: null,
      visualAnchor: null,
      valid: false,
      snapped: false,
      snapDistance: null,
      surfaceName: null,
      surfaceType: null,
      triangleIndex: null,
      validationFailureReason: null,
      segmentToNext: null,
    };
    this.manager._resolvePoint(point);
    this.manager._resolveVisualAnchor(point);
    this.points.push(point);
    this.manager.totalPointCount++;
    this.revision++;
    this._syncSegments();
    this._syncInstances();
    this._rebuildPathVisuals();
    return this;
  }

  removePoint(index) {
    if (this.destroyed) return this;
    if (!Number.isInteger(index) || index < 1 || index > this.points.length) {
      throw new RangeError(`removePoint(index) uses one-based waypoint numbers from 1 to ${this.points.length}.`);
    }
    this.points.splice(index - 1, 1);
    this.manager.totalPointCount--;
    this.points.forEach((point, i) => { point.index = i; point.waypointNumber = i + 1; });
    this.revision++;
    this._syncSegments();
    this._syncInstances();
    this._rebuildPathVisuals();
    this.manager._refreshLabel();
    return this;
  }

  clear() {
    if (this.destroyed || !this.points.length) return this;
    this.manager.totalPointCount -= this.points.length;
    this.points = [];
    this.segments = [];
    this.revision++;
    this._syncInstances();
    this._rebuildPathVisuals();
    this.manager._hideLabelIfOwnedBy(this);
    return this;
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.manager?._removeSystem(this);
    this.points = [];
    this.segments = [];
    this.manager = null;
  }

  _syncSegments() {
    const desired = [];
    for (let i = 0; i + 1 < this.points.length; i++) desired.push([this.points[i], this.points[i + 1]]);
    if (this._loop && this.points.length > 1) desired.push([this.points.at(-1), this.points[0]]);
    const existing = new Map(this.segments.map(segment => [`${segment.fromId}:${segment.toId}`, segment]));
    let visualSamples = 0;
    this.segments = desired.map(([from, to]) => {
      const cached = existing.get(`${from.id}:${to.id}`);
      if (cached) {
        cached.fromIndex = from.waypointNumber;
        cached.toIndex = to.waypointNumber;
        visualSamples += cached.visualRoute?.length ?? 0;
        return cached;
      }
      const segment = this.manager._validateSegment(from, to, this.id,
        Math.max(2, WAYPOINT_LIMITS.maxVisualSamplesPerSystem - visualSamples));
      visualSamples += segment.visualRoute?.length ?? 0;
      return segment;
    });
    this.points.forEach(point => { point.segmentToNext = this.segments.find(segment => segment.fromId === point.id) ?? null; });
  }

  _revalidatePoints() {
    for (const point of this.points) {
      this.manager._resolvePoint(point);
      this.manager._resolveVisualAnchor(point);
    }
    this._syncSegments();
    this._rebuildPathVisuals();
  }

  _syncInstances() {
    let validIndex = 0, invalidIndex = 0;
    for (const point of this.points) {
      const base = point.valid ? (point.visualAnchor ?? point.resolvedPosition) : point.requestedPosition;
      const destination = point.valid ? validIndex++ : invalidIndex++;
      const marker = point.valid ? this.validMarkers : this.invalidMarkers;
      const ring = point.valid ? this.validRings : this.invalidRings;
      const ringTurn = point.valid ? 0 : 0;
      this._transform.position.set(base.x, base.y + 0.02, base.z);
      this._transform.rotation.set(point.valid ? -Math.PI / 2 : 0, ringTurn, 0);
      this._transform.scale.setScalar(1);
      this._transform.updateMatrix();
      ring.setMatrixAt(destination, this._transform.matrix);
      this._transform.position.set(base.x, base.y + WAYPOINT_LIMITS.markerHoverOffset, base.z);
      this._transform.rotation.set(0, 0, 0);
      this._transform.scale.setScalar(WAYPOINT_LIMITS.markerScale);
      this._transform.updateMatrix();
      marker.setMatrixAt(destination, this._transform.matrix);
    }
    this.validMarkers.count = validIndex;
    this.invalidMarkers.count = invalidIndex;
    this.validRings.count = validIndex;
    this.invalidRings.count = invalidIndex;
    this.validMarkers.instanceMatrix.needsUpdate = true;
    this.invalidMarkers.instanceMatrix.needsUpdate = true;
    this.validRings.instanceMatrix.needsUpdate = true;
    this.invalidRings.instanceMatrix.needsUpdate = true;
  }

  _rebuildPathVisuals() {
    if (this._validLine) { this.group.remove(this._validLine); this._validLine.geometry.dispose(); this._validLine = null; }
    if (this._invalidLine) { this.group.remove(this._invalidLine); this._invalidLine.geometry.dispose(); this._invalidLine = null; }
    const validVertices = [], invalidVertices = [];
    this._arrowRoutes = [];
    const directionPaths = [];
    for (const segment of this.segments) {
      const points = segment.valid ? segment.visualRoute : [segment.start, segment.end];
      addPolyline(segment.valid ? validVertices : invalidVertices, points, segment.valid ? 0 : 0.035);
      if (segment.valid) {
        for (const traversal of segment.visualTraversals ?? [{ type: 'WALK', startIndex: 0, endIndex: points.length - 1 }]) {
          const path = points.slice(traversal.startIndex, traversal.endIndex + 1);
          let length = 0;
          for (let index = 1; index < path.length; index++) length += path[index - 1].distanceTo(path[index]);
          if (length > 0.1) directionPaths.push({ segment, path, length, traversal });
        }
      }
    }
    for (let index = 0; index < directionPaths.length; index++) {
      const entry = directionPaths[index];
      const remaining = WAYPOINT_LIMITS.maxDirectionIndicatorsPerSystem - this._arrowRoutes.length;
      if (remaining <= 0) continue;
      const routesRemaining = directionPaths.length - index;
      const fairShare = Math.max(1, Math.ceil(remaining / routesRemaining));
      const desired = Math.max(1, Math.floor(entry.length / 2.5));
      const count = Math.min(remaining, fairShare, desired);
      for (let arrowIndex = 0; arrowIndex < count; arrowIndex++) {
        this._arrowRoutes.push({ ownerSystemId: this.id, fromId: entry.segment.fromId, toId: entry.segment.toId,
          path: entry.path, length: entry.length, phase: (arrowIndex + 0.5) / count,
          traversalType: entry.traversal.type, traversalDirection: entry.traversal.traversalDirection ?? 'FORWARD' });
      }
    }
    if (validVertices.length) {
      this._validLine = new THREE.LineSegments(lineGeometry(validVertices), this.manager.resources.validLine);
      this._validLine.computeLineDistances();
      this._validLine.name = 'WaypointPath_Valid';
      this._validLine.frustumCulled = false;
      this._validLine.raycast = () => {};
      this.group.add(this._validLine);
    }
    if (invalidVertices.length) {
      this._invalidLine = new THREE.LineSegments(lineGeometry(invalidVertices), this.manager.resources.invalidLine);
      this._invalidLine.computeLineDistances();
      this._invalidLine.name = 'WaypointPath_Invalid';
      this._invalidLine.frustumCulled = false;
      this._invalidLine.raycast = () => {};
      this.group.add(this._invalidLine);
    }
    this.arrows.count = 0;
  }

  _updateVisuals(time) {
    if (this.destroyed || !this.visible) return;
    let validIndex = 0, invalidIndex = 0;
    for (const point of this.points) {
      const base = point.valid ? point.resolvedPosition : point.requestedPosition;
      const destination = point.valid ? validIndex++ : invalidIndex++;
      const mesh = point.valid ? this.validMarkers : this.invalidMarkers;
      const visualBase = point.valid ? (point.visualAnchor ?? base) : base;
      this._transform.position.set(visualBase.x, visualBase.y + WAYPOINT_LIMITS.markerHoverOffset
        + Math.sin(time * 2.2 + point.index * 0.7) * WAYPOINT_LIMITS.markerBobAmplitude, visualBase.z);
      this._transform.rotation.set(0, time * Math.PI * 2 / WAYPOINT_LIMITS.markerRotationPeriod + point.index * 0.27, 0);
      this._transform.scale.set(WAYPOINT_LIMITS.markerScale, WAYPOINT_LIMITS.markerScale * 1.18, WAYPOINT_LIMITS.markerScale);
      this._transform.updateMatrix();
      mesh.setMatrixAt(destination, this._transform.matrix);
    }
    if (validIndex) this.validMarkers.instanceMatrix.needsUpdate = true;
    if (invalidIndex) this.invalidMarkers.instanceMatrix.needsUpdate = true;

    const count = Math.min(this._arrowRoutes.length, WAYPOINT_LIMITS.maxDirectionIndicatorsPerSystem);
    for (let index = 0; index < count; index++) {
      const arrow = this._arrowRoutes[index];
      const travelDistance = ((time * 0.55 + arrow.phase * arrow.length) % arrow.length);
      this._pointOnPath(arrow.path, travelDistance, this._sample);
      this._pointOnPath(arrow.path, Math.min(arrow.length, travelDistance + 0.04), this._nextSample);
      this._direction.subVectors(this._nextSample, this._sample).normalize();
      if (this._direction.lengthSq() < 1e-8) this._direction.set(0, 0, 1);
      this._quaternion.setFromUnitVectors(this._up, this._direction);
      this._transform.position.copy(this._sample).addScaledVector(this._up, 0.07);
      this._transform.quaternion.copy(this._quaternion);
      this._transform.scale.setScalar(1);
      this._transform.updateMatrix();
      this.arrows.setMatrixAt(index, this._transform.matrix);
    }
    this.arrows.count = count;
    if (count) this.arrows.instanceMatrix.needsUpdate = true;
    if (this._validLine) this._validLine.material.dashOffset = -time * 0.45;
  }

  _pointOnPath(path, distance, target) {
    let remaining = Math.max(0, distance);
    for (let i = 1; i < path.length; i++) {
      const length = path[i - 1].distanceTo(path[i]);
      if (remaining <= length || i === path.length - 1) {
        const t = length > 1e-8 ? THREE.MathUtils.clamp(remaining / length, 0, 1) : 0;
        target.lerpVectors(path[i - 1], path[i], t);
        return target;
      }
      remaining -= length;
    }
    target.copy(path.at(-1));
    return target;
  }

  getNavigationData() {
    return {
      id: this.id,
      displayName: this.displayName,
      destroyed: this.destroyed,
      revision: this.revision,
      loop: this.loop,
      visible: this.visible,
      waypoints: this.points.map(point => ({
        index: point.index,
        waypointNumber: point.waypointNumber,
        position: point.valid ? point.resolvedPosition.clone() : null,
        requestedPosition: point.requestedPosition.clone(),
        valid: point.valid,
        snapped: point.snapped,
        snapDistance: point.snapDistance ? { ...point.snapDistance } : null,
        surfaceName: point.surfaceName,
        surfaceType: point.surfaceType,
        validationFailureReason: point.validationFailureReason,
      })),
      segments: this.segments.map(segment => ({ fromIndex: segment.fromIndex, toIndex: segment.toIndex,
        valid: segment.valid, route: segment.route?.map(point => point.clone()) ?? null,
        visualRoute: segment.visualRoute?.map(point => point.clone()) ?? null,
        traversals: segment.traversals?.map(traversal => ({ ...traversal })) ?? [],
        totalDistance: segment.route?.totalDistance ?? null,
        estimatedTraversalCost: segment.route?.estimatedTraversalCost ?? null,
        selectedDropLinks: segment.route?.selectedDropLinks ?? [],
        validationFailureReason: segment.validationFailureReason })),
    };
  }
}

export class WaypointManager {
  constructor(engine, { promptHost = typeof document !== 'undefined' ? document.getElementById?.('viewport-pane') ?? null : null } = {}) {
    this.engine = engine;
    this.resources = createResources();
    this.systems = new Set();
    this.totalPointCount = 0;
    this._nextId = 0;
    this._time = 0;
    this._activeNavigation = engine.level?.navigation ?? null;
    this._labelOwner = null;
    this._labelText = '';
    this._label = null;
    this._terrainQueryCount = 0;
    if (promptHost && typeof document !== 'undefined') {
      this._label = document.createElement('div');
      this._label.className = 'waypoint-proximity-label hidden';
      this._label.setAttribute('aria-live', 'polite');
      promptHost.appendChild(this._label);
    }
  }

  createSystem() {
    if (this.systems.size >= WAYPOINT_LIMITS.maxSystems) {
      throw new RangeError(`You can create up to ${WAYPOINT_LIMITS.maxSystems} waypoint systems at once.`);
    }
    const system = new WaypointSystem(this, ++this._nextId);
    this.systems.add(system);
    const scene = this.engine.sceneManager?.scene ?? this.engine.scene;
    scene?.add(system.group);
    return system;
  }

  _removeSystem(system) {
    if (!this.systems.delete(system)) return;
    this.totalPointCount -= system.points.length;
    this._hideLabelIfOwnedBy(system);
    system.group.removeFromParent();
    for (const line of [system._validLine, system._invalidLine]) line?.geometry?.dispose();
    for (const object of system.group.children) object.dispose?.();
    system._validLine = null;
    system._invalidLine = null;
  }

  _rayIsBlocked(start, end) {
    const physics = this.engine.physics, RAPIER = physics?.RAPIER;
    if (!physics?.world?.castRay || !RAPIER?.Ray) return false;
    const direction = end.clone().sub(start);
    const distance = direction.length();
    if (distance < 0.08) return false;
    direction.multiplyScalar(1 / distance);
    const ray = new RAPIER.Ray(start, direction);
    const player = this.engine.findPlayer?.() ?? this.engine.player;
    const hit = physics.world.castRay(ray, distance + 0.01, true,
      RAPIER.QueryFilterFlags?.EXCLUDE_SENSORS, undefined, player?.collider, player?.body);
    return Boolean(hit && hit.timeOfImpact < distance - 0.14);
  }

  _resolvePoint(point) {
    point._terrainQueryStart = this._terrainQueryCount;
    const navigation = this.engine.level?.navigation;
    point.resolvedPosition = null;
    point.valid = false;
    point.snapped = false;
    point.snapDistance = null;
    point.surfaceName = null;
    point.surfaceType = null;
    point.triangleIndex = null;
    point.validationFailureReason = null;
    if (!navigation?.triangles?.length) {
      point.validationFailureReason = 'No registered NavMesh is active for this level.';
      return;
    }
    const candidates = navigation.getNearbyPoints(point.requestedPosition, {
      maxVerticalDistance: WAYPOINT_LIMITS.verticalSnapDistance,
      maxHorizontalDistance: WAYPOINT_LIMITS.horizontalSnapDistance,
      limit: 48,
    });
    if (!candidates.length) {
      point.validationFailureReason = 'No NavMesh surface is within the waypoint snapping range.';
      return;
    }
    for (const candidate of candidates) {
      if (this._rayIsBlocked(point.requestedPosition, candidate.position)) continue;
      point.resolvedPosition = candidate.position.clone();
      point.valid = true;
      point.snapped = candidate.distance > 0.01;
      point.snapDistance = { total: candidate.distance,
        horizontal: candidate.horizontalDistance, vertical: candidate.verticalDistance };
      point.surfaceName = candidate.surfaceName;
      point.surfaceType = candidate.surfaceType;
      point.triangleIndex = candidate.triangleIndex;
      return;
    }
    point.validationFailureReason = 'A solid object blocks the snap to the nearby NavMesh.';
  }

  _resolveVisualAnchor(point) {
    if (!point.valid || !point.resolvedPosition) {
      point.visualAnchor = null;
      point.terrainCorrection = null;
      point.terrainQueryFallback = false;
      point.terrainQueryCount = 0;
      return;
    }
    const surface = this._queryStaticSurface(point.resolvedPosition);
    point.visualAnchor = surface
      ? new THREE.Vector3(point.resolvedPosition.x, surface.y + WAYPOINT_LIMITS.pathVisualSurfaceOffset, point.resolvedPosition.z)
      : point.resolvedPosition.clone().add(new THREE.Vector3(0, WAYPOINT_LIMITS.pathVisualSurfaceOffset, 0));
    point.terrainCorrection = surface ? Math.abs(surface.y - point.resolvedPosition.y) : null;
    point.terrainQueryFallback = !surface;
    point.terrainQueryCount = this._terrainQueryCount - (point._terrainQueryStart ?? this._terrainQueryCount);
    delete point._terrainQueryStart;
  }

  _queryStaticSurface(position) {
    const physics = this.engine?.physics;
    const world = physics?.world;
    const RAPIER = physics?.RAPIER;
    if ((!world?.castRayAndGetNormal && !world?.intersectionsWithRay) || !RAPIER?.Ray) return null;
    this._terrainQueryCount++;
    const range = WAYPOINT_LIMITS.pathVisualMaxSurfaceCorrection;
    const cast = (originY, directionY) => {
      const ray = new RAPIER.Ray({ x: position.x, y: originY, z: position.z }, { x: 0, y: directionY, z: 0 });
      let nearest = null;
      world.intersectionsWithRay?.(ray, range * 2, true, hit => {
        if (hit.normal?.y < 0.4) return true;
        const y = originY + directionY * hit.timeOfImpact;
        if (Math.abs(y - position.y) <= range
          && (!nearest || Math.abs(y - position.y) < Math.abs(nearest.y - position.y))) {
          nearest = { y, collider: hit.collider };
        }
        return true;
      }, RAPIER.QueryFilterFlags?.EXCLUDE_SENSORS, undefined, undefined, undefined,
      collider => collider.parent?.()?.isFixed?.() === true);
      return nearest;
    };
    const upper = cast(position.y + range, -1);
    const lower = cast(position.y - range, 1);
    if (!upper) return lower;
    if (!lower) return upper;
    return Math.abs(upper.y - position.y) <= Math.abs(lower.y - position.y) ? upper : lower;
  }

  _makeVisualRoute(route, sampleBudget) {
    if (!route?.length) return { points: [], maxCorrection: 0, fallbackCount: 0 };
    sampleBudget = Math.max(sampleBudget, route.length);
    const points = [];
    const routeNodeIndices = [];
    let maxCorrection = 0, fallbackCount = 0;
    const appendSurface = navigationPoint => {
      if (points.length >= sampleBudget) return;
      const surface = this._queryStaticSurface(navigationPoint);
      let y;
      if (surface) {
        maxCorrection = Math.max(maxCorrection, Math.abs(surface.y - navigationPoint.y));
        y = surface.y + WAYPOINT_LIMITS.pathVisualSurfaceOffset;
      } else {
        fallbackCount++;
        y = navigationPoint.y + WAYPOINT_LIMITS.pathVisualSurfaceOffset;
      }
      const visual = new THREE.Vector3(navigationPoint.x, y, navigationPoint.z);
      if (!points.length || visual.distanceToSquared(points[points.length - 1]) > 1e-8) points.push(visual);
      return points.length - 1;
    };
    const appendRaw = (navigationPoint, lift = 0.05) => {
      const visual = navigationPoint.clone();
      visual.y += lift;
      if (!points.length || visual.distanceToSquared(points[points.length - 1]) > 1e-8) points.push(visual);
      return points.length - 1;
    };
    routeNodeIndices[0] = appendSurface(route[0]);
    for (let index = 1; index < route.length; index++) {
      const start = route[index - 1], end = route[index];
      const dropTraversal = (route.traversals ?? []).find(traversal => traversal.type === 'DROP'
        && index - 1 >= traversal.startIndex && index <= traversal.endIndex);
      if (dropTraversal) {
        routeNodeIndices[index] = index === dropTraversal.endIndex
          ? appendSurface(end)
          : appendRaw(end, 0.05);
        continue;
      }
      const steps = Math.max(1, Math.ceil(start.distanceTo(end) / WAYPOINT_LIMITS.pathVisualSampleSpacing));
      const remainingLegs = route.length - index;
      const available = Math.max(1, sampleBudget - points.length - remainingLegs);
      const boundedSteps = Math.min(steps, available);
      for (let step = 1; step <= boundedSteps; step++) {
        const sample = start.clone().lerp(end, step / boundedSteps);
        routeNodeIndices[index] = appendSurface(sample);
      }
    }
    const visualTraversals = [];
    const drops = (route.traversals ?? []).filter(traversal => traversal.type === 'DROP');
    let cursor = 0;
    for (const drop of drops) {
      const visualStart = routeNodeIndices[drop.startIndex];
      const visualDropEnd = routeNodeIndices[drop.endIndex];
      if (visualStart > routeNodeIndices[cursor]) {
        visualTraversals.push({ type: 'WALK', startIndex: routeNodeIndices[cursor], endIndex: visualStart });
      }
      visualTraversals.push({ type: 'DROP', startIndex: visualStart, endIndex: visualDropEnd,
        linkId: drop.linkId, traversalDirection: drop.traversalDirection });
      cursor = drop.endIndex;
    }
    if (route.length > 1 && routeNodeIndices.at(-1) > routeNodeIndices[cursor]) {
      visualTraversals.push({ type: 'WALK', startIndex: routeNodeIndices[cursor], endIndex: routeNodeIndices.at(-1) });
    }
    if (!visualTraversals.length && points.length > 1) {
      visualTraversals.push({ type: 'WALK', startIndex: 0, endIndex: points.length - 1 });
    }
    return { points, visualTraversals, maxCorrection, fallbackCount };
  }

  _validateSegment(from, to, systemId, sampleBudget = WAYPOINT_LIMITS.maxVisualSamplesPerSystem) {
    const start = from.valid ? from.resolvedPosition : from.requestedPosition;
    const end = to.valid ? to.resolvedPosition : to.requestedPosition;
    if (!from.valid || !to.valid) return { systemId, fromId: from.id, toId: to.id,
      fromIndex: from.waypointNumber, toIndex: to.waypointNumber, valid: false,
      fromPoint: from, toPoint: to,
      start: start.clone(), end: end.clone(), route: null, visualRoute: null, visualLength: 0,
      traversals: [], visualTraversals: [], maxTerrainCorrection: 0, terrainFallbackCount: 0,
      validationFailureReason: 'A route endpoint is invalid.' };
    const navigation = this.engine.level?.navigation;
    const foundRoute = navigation?.findWaypointPath
      ? navigation.findWaypointPath(start, end, { allowDrops: true })
      : navigation?.findPath?.(start, end, { allowDrops: true }) ?? null;
    const route = cloneNavigationRoute(foundRoute);
    const valid = Boolean(route && navigation.isRouteNavigable?.(route));
    const queryStart = this._terrainQueryCount;
    const visual = valid ? this._makeVisualRoute(route, Math.max(2, sampleBudget))
      : { points: [], visualTraversals: [], maxCorrection: 0, fallbackCount: 0 };
    let visualLength = 0;
    for (let index = 1; index < visual.points.length; index++) visualLength += visual.points[index - 1].distanceTo(visual.points[index]);
    return { systemId, fromId: from.id, toId: to.id, fromIndex: from.waypointNumber, toIndex: to.waypointNumber,
      fromPoint: from, toPoint: to, valid, start: start.clone(), end: end.clone(), route: valid ? route : null,
      traversals: valid ? (route.traversals ?? [{ type: 'WALK', startIndex: 0, endIndex: route.length - 1 }]) : [],
      visualRoute: valid ? visual.points : null, visualTraversals: visual.visualTraversals, visualLength,
      maxTerrainCorrection: visual.maxCorrection, terrainFallbackCount: visual.fallbackCount,
      terrainQueryCount: this._terrainQueryCount - queryStart,
      validationFailureReason: valid ? null : 'The active NavMesh has no verified route between these points.' };
  }

  _revalidateAll() {
    for (const system of this.systems) {
      for (const point of system.points) {
        this._resolvePoint(point);
        this._resolveVisualAnchor(point);
      }
      system.revision++;
      system.segments = [];
      system._syncSegments();
      system._syncInstances();
      system._rebuildPathVisuals();
    }
  }

  update(dt = 0) {
    if (!this.engine) return;
    const navigation = this.engine.level?.navigation ?? null;
    if (navigation !== this._activeNavigation) {
      this._activeNavigation = navigation;
      this._revalidateAll();
    }
    this._time += Math.max(0, Math.min(dt, 0.1));
    let nearest = null, nearestDistance = WAYPOINT_LIMITS.waypointLabelDistance;
    const player = this.engine.findPlayer?.() ?? this.engine.player;
    const playerPosition = player?.position;
    for (const system of this.systems) {
      if (!system.visible || system.destroyed) continue;
      system._updateVisuals(this._time);
      if (!playerPosition) continue;
      for (const point of system.points) {
        const position = point.valid ? point.resolvedPosition : point.requestedPosition;
        const distance = playerPosition.distanceTo(position);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearest = { system, point };
        }
      }
    }
    this._showNearestLabel(nearest);
  }

  _showNearestLabel(nearest) {
    if (!this._label) return;
    const doorPromptVisible = Boolean(this._label.parentElement?.querySelector?.('.level-interaction-prompt:not(.hidden)'));
    if (!nearest || doorPromptVisible) {
      this._label.classList.add('hidden');
      this._labelOwner = null;
      this._labelText = '';
      return;
    }
    const text = `${nearest.system.displayName || 'Waypoint'} ${nearest.point.waypointNumber}`;
    if (this._labelText !== text) this._label.textContent = text;
    this._labelText = text;
    this._label.classList.remove('hidden');
    this._labelOwner = nearest.system;
  }

  _hideLabelIfOwnedBy(system) {
    if (this._labelOwner !== system) return;
    this._label?.classList.add('hidden');
    this._labelOwner = null;
    this._labelText = '';
  }

  _refreshLabel() {
    if (!this._labelOwner) return;
    // The next centralized update reselects the nearest surviving point.
    this._label.classList.add('hidden');
  }

  getDiagnostics() {
    const systems = [...this.systems];
    const points = systems.flatMap(system => system.points.map(point => ({
      systemId: system.id,
      displayName: system.displayName,
      index: point.index,
      waypointNumber: point.waypointNumber,
      originalRequestedPosition: point.requestedPosition.toArray(),
      resolvedPosition: point.resolvedPosition?.toArray() ?? null,
      valid: point.valid,
      snapped: point.snapped,
      snapDistance: point.snapDistance ? { ...point.snapDistance } : null,
      surfaceName: point.surfaceName,
      surfaceType: point.surfaceType,
      visualAnchor: point.visualAnchor?.toArray() ?? null,
      terrainElevationCorrection: point.terrainCorrection,
      terrainQueryFallback: point.terrainQueryFallback,
      terrainQueryCount: point.terrainQueryCount ?? 0,
      validationFailureReason: point.validationFailureReason,
    })));
    const ownershipWarnings = [];
    const segments = systems.flatMap(system => system.segments.map(segment => {
      const ownershipValid = segment.systemId === system.id
        && segment.fromPoint === system.points[segment.fromIndex - 1]
        && segment.toPoint === system.points[segment.toIndex - 1];
      const routeEndpointsValid = !segment.valid || (
        segment.route?.[0]?.distanceTo(segment.fromPoint?.resolvedPosition ?? segment.start) < 1e-5
        && segment.route?.at(-1)?.distanceTo(segment.toPoint?.resolvedPosition ?? segment.end) < 1e-5
      );
      if (!ownershipValid) ownershipWarnings.push({
        systemId: system.id, ownerSystemId: segment.systemId,
        fromPointId: segment.fromId, toPointId: segment.toId,
      });
      if (!routeEndpointsValid) ownershipWarnings.push({
        systemId: system.id, ownerSystemId: segment.systemId,
        reason: 'navigation-route-endpoint-mismatch', fromPointId: segment.fromId, toPointId: segment.toId,
      });
      return {
        systemId: system.id,
        ownerSystemId: segment.systemId,
        fromPointId: segment.fromId,
        toPointId: segment.toId,
        fromIndex: segment.fromIndex,
        toIndex: segment.toIndex,
        originalRouteEndpoints: [
          segment.fromPoint?.requestedPosition?.toArray?.() ?? null,
          segment.toPoint?.requestedPosition?.toArray?.() ?? null,
        ],
        resolvedRouteEndpoints: [segment.start?.toArray?.() ?? null, segment.end?.toArray?.() ?? null],
        navigationRouteEndpoints: [segment.route?.[0]?.toArray?.() ?? null, segment.route?.at(-1)?.toArray?.() ?? null],
        routeEndpointsValid,
        navigationRouteSampleCount: segment.route?.length ?? 0,
        visualRouteSampleCount: segment.visualRoute?.length ?? 0,
        routeTraversalTypes: segment.route?.traversals?.map(traversal => traversal.type) ?? ['WALK'],
        selectedDropLinks: segment.route?.selectedDropLinks ?? [],
        totalRouteDistance: segment.route?.totalDistance ?? null,
        estimatedTraversalCost: segment.route?.estimatedTraversalCost ?? null,
        maximumTerrainElevationCorrection: segment.maxTerrainCorrection ?? 0,
        terrainQueryFallbackCount: segment.terrainFallbackCount ?? 0,
        terrainQueryCount: segment.terrainQueryCount ?? 0,
        directionIndicatorCount: system._arrowRoutes.filter(arrow => arrow.fromId === segment.fromId
          && arrow.toId === segment.toId).length,
        valid: segment.valid,
        ownershipValid,
        validationFailureReason: segment.validationFailureReason,
      };
    }));
    const level = this.engine?.level;
    return {
      activeWaypointSystemCount: systems.length,
      totalWaypointCount: points.length,
      visibleWaypointSystemCount: systems.filter(system => system.visible).length,
      visibleWaypointCount: systems.filter(system => system.visible).reduce((sum, system) => sum + system.count, 0),
      validWaypointCount: points.filter(point => point.valid).length,
      invalidWaypointCount: points.filter(point => !point.valid).length,
      validSegmentCount: segments.filter(segment => segment.valid).length,
      invalidSegmentCount: segments.filter(segment => !segment.valid).length,
      points,
      segments,
      routeTraversalTypes: segments.flatMap(segment => segment.routeTraversalTypes),
      selectedDropLinks: [...new Set(segments.flatMap(segment => segment.selectedDropLinks))],
      totalRouteDistance: segments.reduce((sum, segment) => sum + (segment.totalRouteDistance ?? 0), 0),
      estimatedTraversalCost: segments.reduce((sum, segment) => sum + (segment.estimatedTraversalCost ?? 0), 0),
      systems: systems.map(system => ({ id: system.id, displayName: system.displayName, count: system.count, visible: system.visible,
        loop: system.loop, revision: system.revision, destroyed: system.destroyed,
        terrainQueryCount: system.points.reduce((sum, point) => sum + (point.terrainQueryCount ?? 0), 0)
          + system.segments.reduce((sum, segment) => sum + (segment.terrainQueryCount ?? 0), 0),
        directionIndicatorCount: system._arrowRoutes.length,
        directionIndicatorLimitReached: system._arrowRoutes.length >= WAYPOINT_LIMITS.maxDirectionIndicatorsPerSystem })),
      crossSystemOwnershipWarnings: ownershipWarnings,
      terrainSampling: {
        pathVisualSurfaceOffset: WAYPOINT_LIMITS.pathVisualSurfaceOffset,
        pathVisualSampleSpacing: WAYPOINT_LIMITS.pathVisualSampleSpacing,
        pathVisualMaxSurfaceCorrection: WAYPOINT_LIMITS.pathVisualMaxSurfaceCorrection,
        maxVisualSamplesPerSystem: WAYPOINT_LIMITS.maxVisualSamplesPerSystem,
        totalTerrainQueries: this._terrainQueryCount,
      },
      activeNavMeshSource: level?.navigationStats ? 'generated' : level?.navigation ? 'imported' : null,
      visualizationResourceCounts: {
        markerInstances: systems.reduce((sum, system) => sum + system.validMarkers.count + system.invalidMarkers.count, 0),
        groundRingInstances: systems.reduce((sum, system) => sum + system.validRings.count + system.invalidRings.count, 0),
        directionIndicators: systems.reduce((sum, system) => sum + system.arrows.count, 0),
        pathLineMeshes: systems.reduce((sum, system) => sum + Number(Boolean(system._validLine)) + Number(Boolean(system._invalidLine)), 0),
      },
      snappingTolerances: { vertical: WAYPOINT_LIMITS.verticalSnapDistance,
        horizontal: WAYPOINT_LIMITS.horizontalSnapDistance },
      limits: { maxSystems: WAYPOINT_LIMITS.maxSystems,
        maxPointsPerSystem: WAYPOINT_LIMITS.maxPointsPerSystem, maxPointsTotal: WAYPOINT_LIMITS.maxPointsTotal },
    };
  }

  clear() {
    for (const system of [...this.systems]) system.destroy();
    this.totalPointCount = 0;
    this._label?.classList.add('hidden');
    this._labelOwner = null;
  }

  dispose() {
    this.clear();
    this._label?.remove();
    this._label = null;
    for (const value of Object.values(this.resources)) value?.dispose?.();
    this.resources = null;
    this.engine = null;
  }
}

