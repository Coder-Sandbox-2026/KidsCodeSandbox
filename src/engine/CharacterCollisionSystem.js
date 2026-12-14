import * as THREE from 'three';

const CELL_SIZE = 3;
const AVOIDANCE_LOOKAHEAD = 0.45;
const APPROACH_ANGLE_STEP = Math.PI * (3 - Math.sqrt(5));

function bodyIsDynamic(body) {
  return Boolean(body?.isDynamic?.());
}

function colliderPosition(collider, out) {
  const position = collider?.translation?.();
  if (position) return out.set(position.x, position.y, position.z);
  return out.set(0, 0, 0);
}

function shapeBounds(collider) {
  const shape = collider?.shape;
  const radius = Math.max(0, Number(shape?.radius) || 0);
  const halfHeight = Math.max(0, Number(shape?.halfHeight) || 0);
  const halfExtents = shape?.halfExtents;
  return {
    radius: Math.max(radius, Number(halfExtents?.x) || 0, Number(halfExtents?.z) || 0, 0.05),
    halfHeight: radius + halfHeight || Math.max(0.05, Number(halfExtents?.y) || 0.05),
  };
}

function hashString(value) {
  let hash = 2166136261;
  const text = String(value);
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function cellKey(x, z) {
  return `${Math.floor(x / CELL_SIZE)},${Math.floor(z / CELL_SIZE)}`;
}

/**
 * Shared character registration and movement coordination.
 * Rapier character controllers remain authoritative for physical and world
 * collision; this class adds nearby-character intent and avoidance data.
 */
export class CharacterCollisionSystem {
  constructor(physics) {
    this.physics = physics;
    this.characters = new Map();
    this._grid = new Map();
    this._frameId = 0;
    this.diagnosticsEnabled = false;
    this._diagnosticScratch = [];
  }

  register({
    id,
    body,
    collider,
    controller = null,
    priority = 0,
    autonomous = false,
    canYield = false,
    identifier = null,
  } = {}) {
    if (!body || !collider) return null;
    const key = id ?? `character-${collider.handle ?? this.characters.size}`;
    const previous = this.characters.get(key);
    if (previous) this.unregister(previous);
    const bounds = shapeBounds(collider);
    const record = {
      id: key,
      identifier: String(identifier ?? key),
      body,
      collider,
      controller,
      priority: Number(priority) || 0,
      autonomous: Boolean(autonomous),
      canYield: Boolean(canYield),
      radius: bounds.radius,
      halfHeight: bounds.halfHeight,
      framePosition: new THREE.Vector3(),
      velocity: new THREE.Vector3(),
      frameVelocity: new THREE.Vector3(),
      intended: new THREE.Vector3(),
      adjusted: new THREE.Vector3(),
      resolved: new THREE.Vector3(),
      contacts: [],
      candidates: 0,
      avoidance: false,
      yielding: false,
      blockage: null,
      targetKey: null,
      approachTarget: new THREE.Vector3(),
      approachPosition: null,
      disposed: false,
    };
    colliderPosition(collider, record.framePosition);
    record.frameVelocity.copy(record.velocity);
    this.characters.set(key, record);
    this._insertGridRecord(record);
    return record;
  }

  unregister(recordOrId) {
    const record = typeof recordOrId === 'object'
      ? recordOrId
      : this.characters.get(recordOrId);
    if (!record) return false;
    this.releaseApproachDestination(record);
    record.disposed = true;
    this.characters.delete(record.id);
    return true;
  }

  beginFrame() {
    this._frameId++;
    this._grid.clear();
    for (const record of this.characters.values()) {
      if (!record.collider || !record.body) continue;
      colliderPosition(record.collider, record.framePosition);
      record.frameVelocity.copy(record.velocity);
      record.candidates = 0;
      record.avoidance = false;
      record.yielding = false;
      record.blockage = null;
      this._insertGridRecord(record);
    }
  }

  setDiagnosticsEnabled(enabled) {
    this.diagnosticsEnabled = Boolean(enabled);
  }

  _insertGridRecord(record) {
    const key = cellKey(record.framePosition.x, record.framePosition.z);
    let records = this._grid.get(key);
    if (!records) this._grid.set(key, records = []);
    records.push(record);
  }

  _nearby(record, radius) {
    const found = record._nearby ?? (record._nearby = []);
    found.length = 0;
    const minX = Math.floor((record.framePosition.x - radius) / CELL_SIZE);
    const maxX = Math.floor((record.framePosition.x + radius) / CELL_SIZE);
    const minZ = Math.floor((record.framePosition.z - radius) / CELL_SIZE);
    const maxZ = Math.floor((record.framePosition.z + radius) / CELL_SIZE);
    for (let x = minX; x <= maxX; x++) {
      for (let z = minZ; z <= maxZ; z++) {
        const cell = this._grid.get(`${x},${z}`);
        if (!cell) continue;
        for (const candidate of cell) {
          if (candidate !== record && !candidate.disposed) found.push(candidate);
        }
      }
    }
    return found;
  }

  /** Run one registered character's movement through its existing Rapier KCC. */
  resolveMovement(record, requested, controller, {
    dt = 0,
    avoidance = false,
    trackVelocity = true,
    navigationManager = null,
    navigationPosition = null,
  } = {}) {
    if (!record || !controller || !requested) return null;
    record.intended.set(requested.x, requested.y ?? 0, requested.z);
    record.adjusted.copy(record.intended);
    record.avoidance = false;
    record.yielding = false;
    const dynamic = bodyIsDynamic(record.body);

    if (avoidance && !dynamic && dt > 0) {
      this._adjustForNearbyCharacters(record, dt);
      if (record.avoidance && navigationManager?.isPositionNavigable && navigationPosition) {
        const candidate = navigationPosition(record.adjusted);
        if (candidate && !navigationManager.isPositionNavigable(candidate)) {
          record.adjusted.copy(record.intended);
          record.avoidance = false;
          record.yielding = true;
          record.blockage = 'avoidance would leave NavMesh';
        }
      }
    } else {
      record.candidates = this._nearby(record, 2.4 + record.radius + record.intended.length()).length;
    }

    const movement = { x: record.adjusted.x, y: record.adjusted.y, z: record.adjusted.z };
    controller.computeColliderMovement(
      record.collider,
      movement,
      this.physics?.RAPIER?.QueryFilterFlags?.EXCLUDE_SENSORS,
    );
    const computed = controller.computedMovement();
    record.resolved.set(computed.x, computed.y, computed.z);
    record.contacts.length = 0;
    for (let i = 0; i < controller.numComputedCollisions(); i++) {
      const collision = controller.computedCollision(i);
      if (collision) record.contacts.push(collision);
    }

    const safeDt = Math.max(1e-5, Number(dt) || 0);
    if (!dynamic && trackVelocity) record.velocity.copy(record.resolved).multiplyScalar(1 / safeDt);
    const requestedLength = record.adjusted.length();
    const resolvedLength = record.resolved.length();
    if (requestedLength - resolvedLength > 0.015 && !record.blockage) {
      record.blockage = 'Rapier character query';
    }
    return {
      movement: record.resolved,
      adjusted: record.adjusted,
      contacts: record.contacts,
      candidateCount: record.candidates,
      avoidance: record.avoidance,
      yielding: record.yielding,
      blockage: record.blockage,
    };
  }

  _adjustForNearbyCharacters(record, dt) {
    const desired = record.intended;
    const horizontalSpeed = Math.hypot(desired.x, desired.z) / dt;
    if (horizontalSpeed <= 0.02) return;
    const searchRadius = 2.4 + record.radius + horizontalSpeed * AVOIDANCE_LOOKAHEAD;
    const candidates = this._nearby(record, searchRadius);
    const adjusted = record.adjusted;
    const selfPosition = record.framePosition;
    const selfVelocityX = desired.x / dt;
    const selfVelocityZ = desired.z / dt;
    let strongestUrgency = 0;
    let lateralDirection = null;
    for (const other of candidates) {
      record.candidates++;
      const pairKey = String(record.id) < String(other.id)
        ? `${record.id}|${other.id}` : `${other.id}|${record.id}`;
      const firstInPair = String(record.id) < String(other.id);
      const dx = selfPosition.x - other.framePosition.x;
      const dz = selfPosition.z - other.framePosition.z;
      let distance = Math.hypot(dx, dz);
      const relativeY = Math.abs(selfPosition.y - other.framePosition.y);
      if (relativeY > record.halfHeight + other.halfHeight + Math.abs(desired.y) + 0.15) continue;
      const fallbackAxis = hashString(pairKey) & 1;
      let nx = distance > 1e-6 ? dx / distance : (fallbackAxis ? (firstInPair ? 1 : -1) : 0);
      let nz = distance > 1e-6 ? dz / distance : (fallbackAxis ? 0 : (firstInPair ? 1 : -1));
      if (distance <= 1e-6) distance = 0;
      const clearance = record.radius + other.radius
        + Math.min(0.24, Math.min(record.radius, other.radius) * 0.22);
      const otherDynamic = bodyIsDynamic(other.body);
      const otherVelocityX = otherDynamic ? 0 : other.frameVelocity.x;
      const otherVelocityZ = otherDynamic ? 0 : other.frameVelocity.z;
      const closingSpeed = -((selfVelocityX - otherVelocityX) * nx
        + (selfVelocityZ - otherVelocityZ) * nz);
      const predictedDistance = distance - Math.max(0, closingSpeed) * AVOIDANCE_LOOKAHEAD;
      const warningDistance = clearance + 0.18;
      if (predictedDistance >= warningDistance) continue;

      const urgency = THREE.MathUtils.clamp(
        (warningDistance - predictedDistance) / Math.max(0.18, warningDistance - clearance + 0.18),
        0,
        1,
      );
      const inward = adjusted.x * nx + adjusted.z * nz;
      if (inward < 0) {
        adjusted.x -= inward * nx * urgency;
        adjusted.z -= inward * nz * urgency;
      }

      // The same pair sign gives opposing lateral choices in each character's
      // local frame, preventing mirrored agents from choosing the same side.
      const side = hashString(pairKey) & 1 ? 1 : -1;
      const tangentX = -nz * side;
      const tangentZ = nx * side;
      if (urgency > strongestUrgency) {
        strongestUrgency = urgency;
        lateralDirection = { x: tangentX, z: tangentZ };
      }
      record.avoidance = true;
      record.yielding ||= other.priority > record.priority
        || (other.priority === record.priority && String(record.id) > String(other.id));
    }
    if (lateralDirection) {
      const sidestep = Math.min(horizontalSpeed * 0.6, horizontalSpeed * strongestUrgency * 0.6);
      adjusted.x += lateralDirection.x * sidestep * dt;
      adjusted.z += lateralDirection.z * sidestep * dt;
    }
    const intendedLength = Math.hypot(desired.x, desired.z);
    const adjustedLength = Math.hypot(adjusted.x, adjusted.z);
    if (adjustedLength > intendedLength && adjustedLength > 1e-8) {
      const scale = intendedLength / adjustedLength;
      adjusted.x *= scale;
      adjusted.z *= scale;
    }
  }

  setTarget(record, targetKey) {
    if (!record || record.targetKey === targetKey) return;
    record.targetKey = targetKey ?? null;
    this.releaseApproachDestination(record);
  }

  releaseApproachDestination(record) {
    if (!record) return false;
    record.approachPosition = null;
    record.approachTarget.set(0, 0, 0);
    return true;
  }

  reserveApproachPosition(record, targetPosition, position) {
    if (!record || !targetPosition?.isVector3 || !position?.isVector3) return false;
    record.approachTarget.copy(targetPosition);
    record.approachPosition = position.clone();
    return true;
  }

  isApproachPositionAvailable(record, position) {
    if (!position?.isVector3) return false;
    return !record || this._approachPositionAvailable(record, position);
  }

  /** Use the target directly unless nearby same-target characters need room. */
  getApproachDestination(record, targetKey, targetPosition, navigationManager, {
    preferredDistance = 3,
    resumeDistance = 4,
    forceRefresh = false,
  } = {}) {
    if (!record || !targetKey || !targetPosition || !navigationManager?.getSurfaceHeightAtXZ) {
      return targetPosition?.clone?.() ?? null;
    }
    this.setTarget(record, targetKey);
    const peers = [...this.characters.values()].filter(candidate => candidate !== record
      && candidate.targetKey === targetKey && !candidate.disposed);
    if (!peers.length) {
      record.approachPosition = null;
      record.approachTarget.copy(targetPosition);
      return targetPosition.clone();
    }
    if (record.approachPosition
      && record.approachTarget.distanceTo(targetPosition) < 1.5
      && !forceRefresh
      && navigationManager.isPositionNavigable?.(record.approachPosition) !== false
      && this._approachPositionAvailable(record, record.approachPosition)) {
      return record.approachPosition.clone();
    }

    const count = Math.max(16, Math.min(32, (peers.length + 1) * 3));
    const minimumRadius = Math.max(0.5, Math.max(0, preferredDistance) + 0.1);
    const maximumRadius = Math.max(minimumRadius, Math.min(
      Math.max(preferredDistance, resumeDistance) - 0.1,
      Math.max(0, preferredDistance) + record.radius * 2,
    ));
    const radius = (minimumRadius + maximumRadius) * 0.5;
    const radialBand = Math.min(0.3, Math.max(0, maximumRadius - minimumRadius) * 0.25);
    const phase = (hashString(record.id) / 0xffffffff) * Math.PI * 2;
    const origin = record.framePosition;
    const approachX = origin.x - targetPosition.x;
    const approachZ = origin.z - targetPosition.z;
    const approachLength = Math.hypot(approachX, approachZ);
    const inverseApproachLength = approachLength > 0.5 ? 1 / approachLength : 0;
    const approachDirectionX = approachX * inverseApproachLength;
    const approachDirectionZ = approachZ * inverseApproachLength;
    const originSurface = navigationManager.getSurfaceHeightAtXZ?.(origin.x, origin.z, origin.y);
    const routeOrigin = origin.clone();
    if (Number.isFinite(originSurface?.height)) routeOrigin.y = originSurface.height;
    const candidates = [];
    for (let index = 0; index < count; index++) {
      const angle = phase + index * APPROACH_ANGLE_STEP;
      const radialOffset = ((index * 0.61803398875) % 1) * 2 - 1;
      const sampleRadius = THREE.MathUtils.clamp(
        radius + radialOffset * radialBand,
        minimumRadius,
        maximumRadius,
      );
      const x = targetPosition.x + Math.cos(angle) * sampleRadius;
      const z = targetPosition.z + Math.sin(angle) * sampleRadius;
      // Keep alternatives in the approaching character's local arc where
      // possible, so a group does not send later members through settled peers.
      if (inverseApproachLength
        && (Math.cos(angle) * approachDirectionX + Math.sin(angle) * approachDirectionZ) < -0.35) continue;
      const surface = navigationManager.getSurfaceHeightAtXZ(x, z, targetPosition.y);
      if (!surface || Math.abs(surface.height - targetPosition.y) > 4.5) continue;
      const point = new THREE.Vector3(x, surface.height, z);
      if (navigationManager.isPositionNavigable?.(point) === false) continue;

      let crowdPenalty = 0;
      for (const occupant of this.characters.values()) {
        if (occupant === record || occupant.disposed) continue;
        const clearance = record.radius + occupant.radius
          + Math.min(0.24, Math.min(record.radius, occupant.radius) * 0.65);
        const moving = Math.hypot(occupant.frameVelocity.x, occupant.frameVelocity.z) > 0.1;
        const occupiedPoints = moving ? [] : [occupant.framePosition];
        if (occupant.approachPosition) occupiedPoints.push(occupant.approachPosition);
        for (const occupiedPoint of occupiedPoints) {
          if (Math.abs(point.y - occupiedPoint.y)
            > record.halfHeight + occupant.halfHeight + 0.15) continue;
          const separation = Math.hypot(point.x - occupiedPoint.x, point.z - occupiedPoint.z);
          if (separation < clearance) {
            crowdPenalty += 1000 + (clearance - separation) * 100;
          } else if (separation < clearance + 0.5) {
            crowdPenalty += (clearance + 0.5 - separation) * 2;
          }
        }
      }
      const travelCost = Math.hypot(point.x - origin.x, point.z - origin.z);
      const routeX = point.x - origin.x;
      const routeZ = point.z - origin.z;
      const routeLengthSq = routeX * routeX + routeZ * routeZ;
      if (routeLengthSq > 1e-8) {
        for (const occupant of this.characters.values()) {
          if (occupant === record || occupant.disposed
            || Math.hypot(occupant.frameVelocity.x, occupant.frameVelocity.z) > 0.1
            || Math.abs(point.y - occupant.framePosition.y)
              > record.halfHeight + occupant.halfHeight + 0.15) continue;
          const along = THREE.MathUtils.clamp(
            ((occupant.framePosition.x - origin.x) * routeX
              + (occupant.framePosition.z - origin.z) * routeZ) / routeLengthSq,
            0,
            1,
          );
          const separation = Math.hypot(
            occupant.framePosition.x - (origin.x + routeX * along),
            occupant.framePosition.z - (origin.z + routeZ * along),
          );
          const clearance = record.radius + occupant.radius + 0.6;
          if (separation < clearance) crowdPenalty += (clearance - separation) * 40;
        }
      }
      candidates.push({ point, travelCost, crowdPenalty, preliminaryScore: travelCost + crowdPenalty });
    }

    // Candidate generation and NavMesh route checks happen only when a
    // reservation is missing, stale, occupied, or persistently blocked.
    candidates.sort((a, b) => a.preliminaryScore - b.preliminaryScore);
    const shortlist = [];
    const quadrantCounts = new Map();
    for (const candidate of candidates) {
      const angle = Math.atan2(candidate.point.z - targetPosition.z,
        candidate.point.x - targetPosition.x);
      const quadrant = Math.floor((angle + Math.PI) / (Math.PI / 2)) % 4;
      if ((quadrantCounts.get(quadrant) ?? 0) >= 2) continue;
      shortlist.push(candidate);
      quadrantCounts.set(quadrant, (quadrantCounts.get(quadrant) ?? 0) + 1);
      if (shortlist.length === 8) break;
    }
    for (const candidate of candidates) {
      if (shortlist.length === 8) break;
      if (!shortlist.includes(candidate)) shortlist.push(candidate);
    }
    let best = null;
    let bestScore = Infinity;
    for (const candidate of shortlist) {
      const route = navigationManager.findPath?.(routeOrigin, candidate.point, { allowDrops: true });
      if (navigationManager.findPath && !route?.length) continue;
      let routeCost = candidate.travelCost;
      let routeCrowdPenalty = 0;
      if (route?.length) {
        routeCost = 0;
        for (let index = 1; index < route.length; index++) {
          const start = route[index - 1];
          const end = route[index];
          const segmentLength = start.distanceTo(end);
          routeCost += segmentLength;
          const samples = Math.min(8, Math.max(1, Math.ceil(segmentLength / 0.5)));
          for (let sample = 1; sample <= samples; sample++) {
            const point = start.clone().lerp(end, sample / samples);
            for (const occupant of this.characters.values()) {
              if (occupant === record || occupant.disposed
                || Math.hypot(occupant.frameVelocity.x, occupant.frameVelocity.z) > 0.1
                || Math.abs(point.y - occupant.framePosition.y)
                  > record.halfHeight + occupant.halfHeight + 0.15) continue;
              const clearance = record.radius + occupant.radius + 0.6;
              const separation = Math.hypot(point.x - occupant.framePosition.x,
                point.z - occupant.framePosition.z);
              if (separation < clearance) routeCrowdPenalty += (clearance - separation) * 40;
            }
          }
        }
      }
      if (forceRefresh && record.approachPosition
        && Math.hypot(candidate.point.x - record.approachPosition.x,
          candidate.point.z - record.approachPosition.z) < record.radius * 2 + 0.25) {
        routeCrowdPenalty += 20;
      }
      const score = routeCost + candidate.crowdPenalty + routeCrowdPenalty;
      if (score < bestScore) {
        best = candidate.point;
        bestScore = score;
      }
    }
    if (!best) {
      this.releaseApproachDestination(record);
      return targetPosition.clone();
    }
    record.approachTarget.copy(targetPosition);
    record.approachPosition = best;
    return best.clone();
  }

  _approachPositionAvailable(record, point) {
    for (const occupant of this.characters.values()) {
      if (occupant === record || occupant.disposed) continue;
      const clearance = record.radius + occupant.radius
        + Math.min(0.24, Math.min(record.radius, occupant.radius) * 0.65);
      const occupiedPoints = [];
      const moving = Math.hypot(occupant.frameVelocity.x, occupant.frameVelocity.z) > 0.1;
      if (!moving) occupiedPoints.push(occupant.framePosition);
      if (occupant.approachPosition) occupiedPoints.push(occupant.approachPosition);
      for (const occupiedPoint of occupiedPoints) {
        if (Math.abs(point.y - occupiedPoint.y)
          > record.halfHeight + occupant.halfHeight + 0.15) continue;
        if (Math.hypot(point.x - occupiedPoint.x, point.z - occupiedPoint.z) < clearance) return false;
      }
    }
    return true;
  }

  getDiagnostics() {
    if (!this.diagnosticsEnabled) return null;
    const characters = [...this.characters.values()].map(record => ({
      id: record.identifier,
      position: record.framePosition.toArray(),
      intended: record.intended.toArray(),
      resolved: record.resolved.toArray(),
      nearbyCandidates: record.candidates,
      avoidance: record.avoidance,
      blockage: record.blockage,
      priority: record.priority,
      yielding: record.yielding,
      movementState: bodyIsDynamic(record.body) ? 'dynamic physics' : 'kinematic controller',
    }));
    const overlaps = [];
    const records = [...this.characters.values()];
    for (let first = 0; first < records.length; first++) {
      for (let second = first + 1; second < records.length; second++) {
        const a = records[first];
        const b = records[second];
        if (a.collider?.isSensor?.() || b.collider?.isSensor?.()) continue;
        let overlapping = false;
        try { overlapping = this.physics?.world?.intersectionPair?.(a.collider, b.collider) === true; }
        catch { /* The diagnostic view is best effort during collider removal. */ }
        if (overlapping) overlaps.push([a.identifier, b.identifier]);
      }
    }
    return { frame: this._frameId, characters, overlaps };
  }

  clear() {
    for (const record of this.characters.values()) record.disposed = true;
    this.characters.clear();
    this._grid.clear();
  }
}
