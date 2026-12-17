import * as THREE from 'three';
import { PatrolIdleScheduler, normalizeIdleFrequency } from './PatrolIdleScheduler.js';
import { GROUND_NPC_COLLISION_GROUPS } from './CollisionGroups.js';
import { HORSE_MODEL_SCALE } from './horseConstants.js';
export { GROUND_NPC_COLLISION_GROUPS, GROUND_NPC_GROUP_BIT, GROUND_NPC_PROXY_COLLISION_GROUPS,
  GROUND_NPC_REPLACED_SURFACE_GROUPS } from './CollisionGroups.js';

export const GROUND_NPC_CONFIG = Object.freeze({
  modelScale: HORSE_MODEL_SCALE,
  mass: 65,
  // Overall Horse bounds used for clearance and ground sampling. The physics
  // shape is split into overlapping torso segments plus one rounded contact
  // shape so the elongated body can stay upright on slopes without clipping.
  collider: Object.freeze({ halfWidth: 0.19, halfHeight: 0.59, halfLength: 0.68, centerY: 0.60, centerZ: 0.15, corner: 0.06 }),
  friction: 0.6,
  restitution: 0.02,
  linearDamping: 0.18,
  angularDamping: 1.5,
  walkSpeed: 1.8,
  gallopSpeed: 6,
  acceleration: 3,
  deceleration: 5,
  turnSpeed: Math.PI / 2,
  moveAlignment: 20 * Math.PI / 180,
  maxWalkableSlope: 45 * Math.PI / 180,
  maxStepHeight: 0.35,
  groundSnapDistance: 0.20,
  terrainAlignmentEnabled: true,
  visualElevationSmoothingTime: 0.15,
  maxVisualElevationOffset: 0.15,
  maxVisualPitch: 40 * Math.PI / 180,
  maxVisualRoll: 20 * Math.PI / 180,
  alignmentSmoothingTime: 0.25,
  terrainSampleOffsets: Object.freeze({ front: 0.96, rear: -0.96, side: 0.30 }),
  arrivalTolerance: 0.5,
  impactVelocity: 3.2,
  ordinaryContactVelocity: 6.5,
  impactVerticalVelocity: 1.45,
  recoveryStableSeconds: 0.8,
  recoveryMinimumSeconds: 0.9,
  tornadoForceReleaseAcceleration: 0.55,
  tornadoForceReleaseSeconds: 0.4,
  uprightRecoveryHorizontalSpeed: 2.5,
  uprightRecoveryVerticalSpeed: 0.5,
  uprightRecoveryTransitionSeconds: 0.2,
  groundSamples: Object.freeze([
    Object.freeze([0, 0]), Object.freeze([-0.30, -0.96]), Object.freeze([0.30, -0.96]),
    Object.freeze([-0.30, 0.96]), Object.freeze([0.30, 0.96]),
  ]),
});

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const shortestAngle = (from, to) => THREE.MathUtils.euclideanModulo(to - from + Math.PI, Math.PI * 2) - Math.PI;

function bodyYaw(rotation) {
  return Math.atan2(2 * (rotation.w * rotation.y + rotation.x * rotation.z),
    1 - 2 * (rotation.y * rotation.y + rotation.x * rotation.x));
}

/** Ground movement shared by animated non-flying NPCs. The physics body owns all translation. */
export class GroundNPCController {
  constructor(root, gameObject, engine, { config = {}, colliderShape, colliderShapes, colliderDimensions } = {}) {
    this.root = root;
    this.visualLayer = new THREE.Group();
    this.visualLayer.name = 'GroundNPCVisualAlignment';
    while (root.children.length) this.visualLayer.add(root.children[0]);
    root.add(this.visualLayer);
    this.gameObject = gameObject;
    this.engine = engine;
    this.physics = engine.physics;
    this.body = gameObject._physicsInfo.body;
    // Player movement applies a gentle contact-push policy to ground NPCs
    // without changing interaction with physics props or Drones.
    this.body._isGroundNPC = true;
    this.body._tornadoInteractionCenterY = colliderDimensions?.center?.[1]
      ?? GROUND_NPC_CONFIG.collider.centerY;
    this.characterCollisionSystem = engine.characterCollisionSystem
      ?? this.physics?.characterCollisionSystem ?? null;
    this.config = { ...GROUND_NPC_CONFIG, ...config };
    this.navigation = engine.level?.navigation ?? engine.level?.navMesh ?? null;
    this.colliderShape = colliderShape;
    this.colliderShapes = colliderShapes ?? (colliderShape ? [{ shape: colliderShape, centerY: GROUND_NPC_CONFIG.collider.centerY,
      centerZ: GROUND_NPC_CONFIG.collider.centerZ }] : []);
    this.colliderDimensions = colliderDimensions;
    const registrationCenter = this.colliderShapes[0] ?? {};
    const registrationBounds = this.colliderDimensions;
    const registrationRadius = registrationBounds
      ? Math.hypot(registrationBounds.halfWidth,
        registrationBounds.halfLength + Math.abs((registrationBounds.center?.[2] ?? 0) - (registrationCenter.centerZ ?? 0)))
      : undefined;
    const registrationHalfHeight = registrationBounds
      ? registrationBounds.halfHeight + Math.abs((registrationBounds.center?.[1] ?? 0) - (registrationCenter.centerY ?? 0))
      : undefined;
    this.characterRegistration = this.characterCollisionSystem?.register?.({
      id: `ground-npc:${gameObject._physicsInfo.collider?.handle ?? this.body.translation().x}`,
      identifier: root.name || 'ground NPC',
      body: this.body,
      collider: gameObject._physicsInfo.collider,
      radius: registrationRadius,
      halfHeight: registrationHalfHeight,
      priority: 10,
      autonomous: true,
      canYield: true,
    }) ?? null;
    this.grounded = false;
    this.everGrounded = false;
    this.state = 'IDLE';
    this.destination = null;
    this.route = null;
    this.routeIndex = 0;
    this.steeringTarget = null;
    this.desiredHeading = bodyYaw(this.body.rotation());
    this.actualHeading = this.desiredHeading;
    this.desiredMovementSpeed = 0;
    this.actualHorizontalSpeed = 0;
    this.motorVelocity = { x: 0, z: 0 };
    this.externalForceActive = false;
    this.sustainedExternalForce = false;
    this.tornadoInteractionActive = false;
    this.tornadoDampingReduced = false;
    this.tornadoForceReleaseElapsed = 0;
    this.tornadoForceAcceleration = 0;
    this.recoveryElapsed = 0;
    this.stableElapsed = 0;
    this.wasAirborne = false;
    this.airborneElapsed = 0;
    this.landingElapsed = 0;
    this.blockedElapsed = 0;
    this.movementElapsed = 0;
    this.lastLinearVelocity = { x: 0, y: 0, z: 0 };
    this.groundInfo = null;
    this._disposed = false;
    this._stepTargetY = null;
    this._smoothedVisualBodyY = null;
    this.patrolIdleScheduler = null;
    this.navigationRecoveryPending = false;
    this.navigationRecoveryRetryElapsed = 0;
  }

  get position() { return this.root.position; }
  get patrolIdleActive() {
    return Boolean(this.patrolIdleScheduler?.active && !this.externalForceActive
      && this.grounded && this.landingElapsed <= 0);
  }

  setPatrolIdleFrequency(value = 0) {
    const frequency = normalizeIdleFrequency(value);
    this.patrolIdleScheduler?.dispose();
    this.patrolIdleScheduler = new PatrolIdleScheduler(frequency);
    return frequency;
  }

  /** Ray-sample the elongated footprint. The model origin is at hoof height. */
  sampleGround(position = this.root.position) {
    const world = this.physics.world;
    const RAPIER = this.physics.RAPIER;
    if (!world?.castRayAndGetNormal || !RAPIER?.Ray) return null;
    const q = this.root.quaternion;
    const hits = [];
    const sampleExtent = Math.max(...this.config.groundSamples.map(([x, z]) => Math.hypot(x, z)));
    const rayHeight = 0.36 + Math.tan(this.config.maxWalkableSlope) * sampleExtent;
    for (const [x, z] of this.config.groundSamples) {
      const local = new THREE.Vector3(x, 0, z).applyQuaternion(q);
      const origin = { x: position.x + local.x, y: position.y + rayHeight, z: position.z + local.z };
      const ray = new RAPIER.Ray(origin, { x: 0, y: -1, z: 0 });
      const hit = world.castRayAndGetNormal(ray, 1.0 + rayHeight, true,
        RAPIER.QueryFilterFlags?.EXCLUDE_SENSORS, GROUND_NPC_COLLISION_GROUPS, undefined, this.body);
      if (!hit || hit.normal.y < Math.cos(this.config.maxWalkableSlope) - 0.015) continue;
      const y = origin.y - hit.timeOfImpact;
      const delta = y - position.y;
      const slopeRise = Math.tan(this.config.maxWalkableSlope) * Math.hypot(x, z);
      if (delta < -this.config.groundSnapDistance - slopeRise - 0.02
        || delta > this.config.maxStepHeight + slopeRise + 0.02) continue;
      hits.push({ y, delta, normal: hit.normal, collider: hit.collider });
    }
    if (!hits.length) return null;
    hits.sort((a, b) => a.y - b.y);
    const supported = hits.length >= 2 || hits.some(hit => Math.abs(hit.delta) < 0.035);
    const selected = hits[Math.floor(hits.length / 2)];
    return supported ? { ...selected, supportCount: hits.length,
      supportColliders: hits.map(hit => hit.collider).filter(Boolean) } : null;
  }

  initializeGrounding() {
    const velocity = this.body.linvel();
    const ground = this.sampleGround();
    if (ground && ground.delta >= -this.config.groundSnapDistance && ground.delta <= 0.035
      && velocity.y <= 0.2) {
      this.body.setTranslation({ x: this.root.position.x, y: this.root.position.y + ground.delta, z: this.root.position.z }, true);
      this.body.setLinvel({ x: velocity.x, y: Math.min(velocity.y, 0), z: velocity.z }, true);
      this.grounded = this.everGrounded = true;
      this.groundInfo = ground;
    }
  }

  _refreshGrounding(dt) {
    const velocity = this.body.linvel();
    const ground = this.sampleGround();
    const normal = ground?.normal;
    const expectedGroundY = normal?.y > 0.2 ? -(normal.x * velocity.x + normal.z * velocity.z) / normal.y : 0;
    const wasGrounded = this.grounded;
    const ascending = velocity.y - expectedGroundY > 0.32;
    const airborneSnapDistance = wasGrounded ? this.config.groundSnapDistance
      : Math.min(0.08, this.config.groundSnapDistance);
    const steppingUp = this._stepTargetY !== null && this.position.y < this._stepTargetY - 0.005;
    this.grounded = Boolean(steppingUp || (ground && !ascending
      && ground.delta >= -airborneSnapDistance - 0.02
      && ground.delta <= this.config.maxStepHeight + 0.02));
    this.groundInfo = this.grounded ? ground : null;

    // Adhesion is limited to an already supported body moving down.
    if (this.grounded && wasGrounded && !steppingUp && !this.externalForceActive
      && velocity.y <= 0.12 && ground) {
      // Upward terrain changes are handled by the clearance-tested step-up
      // path. Ground adhesion may follow terrain down, but must never lift the
      // body onto a higher surface found only by a footprint sample.
      const correction = clamp(ground.delta, -this.config.groundSnapDistance, 0);
      if (Math.abs(correction) > 0.015 && this._clearAt(this.position.x, ground.y, this.position.z)) {
        this.body.setTranslation({ x: this.position.x, y: ground.y, z: this.position.z }, true);
        if (velocity.y < 0) this.body.setLinvel({ x: velocity.x, y: 0, z: velocity.z }, true);
      }
    }

    if (this.grounded) {
      this.everGrounded = true;
      this.airborneElapsed = 0;
    } else {
      this.airborneElapsed += dt;
    }
    return { wasGrounded, velocity };
  }

  _clearAt(x, y, z, yaw = this.actualHeading, { ignoreFixed = false, ignoreCharacters = false } = {}) {
    const world = this.physics.world;
    if (!world?.intersectionsWithShape || !this.colliderShapes.length) return true;
    const c = this.config.collider;
    const dimensions = this.colliderDimensions;
    const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    const q = { x: rotation.x, y: rotation.y, z: rotation.z, w: rotation.w };
    const ground = this.sampleGround(new THREE.Vector3(x, y, z));
    const groundColliders = new Set((ground?.supportColliders ?? [ground?.collider]).filter(Boolean)
      .map(collider => collider.handle));
    for (const part of this.colliderShapes) {
      const center = new THREE.Vector3(0, (part.centerY ?? dimensions?.center?.[1] ?? c.centerY) + 0.025,
        part.centerZ ?? dimensions?.center?.[2] ?? c.centerZ).applyQuaternion(rotation).add(new THREE.Vector3(x, y, z));
      let blocked = false;
      world.intersectionsWithShape({ x: center.x, y: center.y, z: center.z }, q, part.shape, collider => {
        if (collider?.parent?.() === this.body || collider?.isSensor?.()
          || (ignoreFixed && collider?.parent?.()?.isFixed?.())
          || (ignoreCharacters && this.engine.characterCollisionSystem?.isCharacterCollider?.(collider))
          || groundColliders.has(collider?.handle)) return true;
        blocked = true;
        return false;
      }, this.physics.RAPIER.QueryFilterFlags?.EXCLUDE_SENSORS, GROUND_NPC_COLLISION_GROUPS);
      if (blocked) return false;
    }
    return true;
  }

  _tryStepUp(direction, dt) {
    if (!this.grounded || !this.colliderShapes.length) return false;
    const distance = Math.max(0.12, (this.config.collider?.halfLength ?? 0.5) * 0.72);
    const x = this.position.x + direction.x * distance;
    const z = this.position.z + direction.z * distance;
    const forwardGround = this.sampleGround(new THREE.Vector3(x, this.position.y, z));
    if (!forwardGround) { this._stepTargetY = null; return false; }
    const rise = forwardGround.y - this.position.y;
    if (rise < 0.045 || rise > this.config.maxStepHeight + 0.015) { this._stepTargetY = null; return false; }
    const targetY = forwardGround.y;
    // forwardGround is the destination support sample: it must be an upward
    // facing, walkable surface within the configured step height.
    if (!this._clearAt(this.position.x, targetY, this.position.z)
      || !this._clearAt(x, targetY, z)) { this._stepTargetY = null; return false; }
    if (!this._stepTransitionIsNavigable(x, z, targetY)) { this._stepTargetY = null; return false; }
    this._stepTargetY = targetY;
    const nextY = Math.min(targetY, this.position.y + Math.max(0.025, 2.4 * dt));
    if (!this._clearAt(this.position.x, nextY, this.position.z)) {
      this._stepTargetY = null;
      return false;
    }
    const velocity = this.body.linvel();
    this.body.setTranslation({ x: this.position.x, y: nextY, z: this.position.z }, true);
    this.body.setLinvel({ x: velocity.x, y: 0, z: velocity.z }, true);
    return true;
  }

  _stepTransitionIsNavigable(x, z, targetY) {
    const navigation = this.navigation;
    if (!navigation?.getSurfaceHeightAtXZ || !navigation?.isRouteNavigable) return true;
    const start = navigation.getSurfaceHeightAtXZ(this.position.x, this.position.z, this.position.y);
    const end = navigation.getSurfaceHeightAtXZ(x, z, targetY);
    // Some levels have no NavMesh coverage for small local terrain changes;
    // retain the physics-validated step behavior there.
    if (!start || !end) return true;
    const tolerance = this.config.maxStepHeight + 0.1;
    if (Math.abs(start.height - this.position.y) > tolerance
      || Math.abs(end.height - targetY) > tolerance
      || Math.abs(end.height - start.height) > tolerance) return false;
    return navigation.isRouteNavigable([
      new THREE.Vector3(this.position.x, start.height, this.position.z),
      new THREE.Vector3(x, end.height, z),
    ], 8);
  }

  _updateTerrainAlignment(dt) {
    if (!this.config.terrainAlignmentEnabled || !this.visualLayer) return;
    const world = this.physics.world, RAPIER = this.physics.RAPIER;
    if (!world?.castRayAndGetNormal || !RAPIER?.Ray) return;
    const offsets = this.config.terrainSampleOffsets;
    const points = [[0, offsets.front], [0, offsets.rear], [-offsets.side, 0], [offsets.side, 0]];
    const yawQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.actualHeading);
    const samples = points.flatMap(([x, z]) => {
      const p = new THREE.Vector3(x, 0, z).applyQuaternion(yawQ).add(this.position);
      const origin = { x: p.x, y: this.position.y + this.config.maxStepHeight + 0.35, z: p.z };
      const hit = world.castRayAndGetNormal(new RAPIER.Ray(origin, { x: 0, y: -1, z: 0 }),
        this.config.maxStepHeight + this.config.groundSnapDistance + 0.7, true,
        RAPIER.QueryFilterFlags?.EXCLUDE_SENSORS, GROUND_NPC_COLLISION_GROUPS, undefined, this.body);
      if (!hit || hit.normal.y < Math.cos(this.config.maxWalkableSlope) - 0.015) return [];
      return [{ x, z, y: origin.y - hit.timeOfImpact }];
    });
    // Fit one plane through the current footprint. Missing or steep samples
    // are excluded; an under-supported set deliberately targets neutral so a
    // prior ramp or stair angle cannot persist after the terrain changes.
    let pitch = 0, roll = 0;
    if (samples.length >= 3) {
      const meanX = samples.reduce((sum, sample) => sum + sample.x, 0) / samples.length;
      const meanZ = samples.reduce((sum, sample) => sum + sample.z, 0) / samples.length;
      const meanY = samples.reduce((sum, sample) => sum + sample.y, 0) / samples.length;
      let xx = 0, xz = 0, zz = 0, xy = 0, zy = 0;
      for (const sample of samples) {
        const x = sample.x - meanX, z = sample.z - meanZ, y = sample.y - meanY;
        xx += x * x; xz += x * z; zz += z * z;
        xy += x * y; zy += z * y;
      }
      const determinant = xx * zz - xz * xz;
      if (determinant > 1e-8) {
        const sideSlope = (xy * zz - zy * xz) / determinant;
        const forwardSlope = (zy * xx - xy * xz) / determinant;
        pitch = clamp(Math.atan(-forwardSlope), -this.config.maxVisualPitch, this.config.maxVisualPitch);
        roll = clamp(Math.atan(sideSlope), -this.config.maxVisualRoll, this.config.maxVisualRoll);
      }
    }
    const terrainQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, this.actualHeading, roll, 'YXZ'));
    const localQ = yawQ.invert().multiply(terrainQ);
    const alpha = 1 - Math.exp(-dt / Math.max(0.01, this.config.alignmentSmoothingTime));
    this.visualLayer.quaternion.slerp(localQ, alpha);
  }

  _updateVisualElevation(dt) {
    if (!this.visualLayer) return;
    // Stair step corrections are real physics movement. Smooth only the model
    // while supported; airborne motion and external impacts remain immediate.
    if (!this.grounded || this.externalForceActive || this.landingElapsed > 0) {
      this._smoothedVisualBodyY = this.position.y;
      this.visualLayer.position.y = 0;
      return;
    }
    if (this._smoothedVisualBodyY === null) this._smoothedVisualBodyY = this.position.y;
    const alpha = 1 - Math.exp(-dt / Math.max(0.01, this.config.visualElevationSmoothingTime));
    this._smoothedVisualBodyY += (this.position.y - this._smoothedVisualBodyY) * alpha;
    const scale = Math.max(1e-4, Math.abs(this.root.scale.y));
    const referenceScale = this.config.modelScale || GROUND_NPC_CONFIG.modelScale;
    const maxOffset = this.config.maxVisualElevationOffset * scale / referenceScale;
    const worldOffset = clamp(this._smoothedVisualBodyY - this.position.y, -maxOffset, maxOffset);
    this.visualLayer.position.y = worldOffset / scale;
  }

  _readExternalMotion(dt, advanceRecovery = true) {
    this._updateSustainedExternalForce(dt, advanceRecovery);
    const v = this.body.linvel();
    const horizontal = Math.hypot(v.x, v.z);
    const sideways = Math.abs(v.x * Math.cos(this.actualHeading) - v.z * Math.sin(this.actualHeading));
    const normal = this.grounded ? this.groundInfo?.normal : null;
    const expectedGroundY = normal?.y > 0.2 ? -(normal.x * v.x + normal.z * v.z) / normal.y : 0;
    const verticalResidual = v.y - expectedGroundY;
    const disruptive = verticalResidual > this.config.impactVerticalVelocity
      || verticalResidual < -Math.max(8, this.config.impactVelocity * 2.5)
      || horizontal > this.config.ordinaryContactVelocity
      || (this.destination && sideways > this.config.ordinaryContactVelocity * 0.7);
    if (disruptive) {
      this.externalForceActive = true;
      this.recoveryElapsed = 0;
      this.stableElapsed = 0;
    }
    if (this.sustainedExternalForce) {
      this.externalForceActive = true;
      this.stableElapsed = 0;
    }
    if (this.tornadoInteractionActive) {
      this.externalForceActive = true;
      this.recoveryElapsed = 0;
      this.stableElapsed = 0;
      return v;
    }
    if (this.externalForceActive) {
      if (!this.grounded) this.body.wakeUp?.();
      if (advanceRecovery) {
        this.recoveryElapsed += dt;
        if (!this.sustainedExternalForce && this.grounded && horizontal < 0.75 && Math.abs(v.y) < 0.4) this.stableElapsed += dt;
        else this.stableElapsed = 0;
      }
      if (!this.sustainedExternalForce && this.stableElapsed >= this.config.recoveryStableSeconds
        && this.recoveryElapsed >= this.config.recoveryMinimumSeconds) {
        this.externalForceActive = false;
        this.stableElapsed = 0;
        if (this.tornadoDampingReduced) {
          this.body.setLinearDamping?.(this.config.linearDamping);
          this.tornadoDampingReduced = false;
        }
        this.motorVelocity = { x: v.x, z: v.z };
        this.state = this.grounded ? 'IDLE' : 'AIRBORNE';
        this._prepareNavigationRecovery();
      }
    }
    return v;
  }

  _updateSustainedExternalForce(dt, advanceTimer) {
    const tornado = this.engine.vfx?._tornadoPhysics;
    const interaction = tornado?.interactions?.get?.(this.gameObject);
    this.tornadoInteractionActive = Boolean(interaction);
    if (interaction) {
      // Yield translation as soon as Tornado applies an interaction, before
      // locomotion or ground adhesion can overwrite the physics impulses.
      this.externalForceActive = true;
      this.recoveryElapsed = 0;
      this.stableElapsed = 0;
      this.sustainedExternalForce = interaction.stage === 'attracting' || interaction.stage === 'circulating';
      this.tornadoForceReleaseElapsed = 0;
      if (!this.tornadoDampingReduced) {
        this.body.setLinearDamping?.(0.05);
        this.tornadoDampingReduced = true;
      }
      this.body.wakeUp?.();
      this._keepBodyUprightDuringExternalForce();
      return this.sustainedExternalForce;
    }
    this.tornadoForceAcceleration = tornado?.getGroundNPCForceAcceleration?.(this.gameObject) ?? 0;
    if (this.sustainedExternalForce && advanceTimer) {
      if (this.tornadoForceAcceleration <= this.config.tornadoForceReleaseAcceleration) {
        this.tornadoForceReleaseElapsed += Math.max(0, Number(dt) || 0);
        if (this.tornadoForceReleaseElapsed >= this.config.tornadoForceReleaseSeconds) {
          this.sustainedExternalForce = false;
          this.tornadoForceReleaseElapsed = 0;
          this._keepBodyUprightDuringExternalForce();
          // A ground NPC can have gone to sleep after leaving the Tornado's
          // force radius. Wake it without changing the velocity so gravity
          // completes the fall naturally.
          this.body.wakeUp?.();
        }
      } else this.tornadoForceReleaseElapsed = 0;
    }
    if (this.sustainedExternalForce) this._keepBodyUprightDuringExternalForce();
    return this.sustainedExternalForce;
  }

  _keepBodyUprightDuringExternalForce() {
    const rotation = this.body.rotation();
    if (Math.abs(rotation.x) > 1e-4 || Math.abs(rotation.z) > 1e-4) {
      this.restoreUprightBodyOrientation();
    }
  }

  _prepareNavigationRecovery() {
    if (!this.destination) return;
    this.route = null;
    this.routeIndex = 0;
    this.navigationRecoveryPending = true;
    this.navigationRecoveryRetryElapsed = Infinity;
    this._tryNavigationRecovery();
  }

  _tryNavigationRecovery() {
    if (!this.destination) {
      this.navigationRecoveryPending = false;
      return true;
    }
    const start = this.position.clone();
    let route = null;
    if (this.navigation?.findPath) {
      route = this.navigation.findPath(start, this.destination);
      if (!route?.length || route.selectedDropLinks?.length
        || this.navigation.isRouteNavigable?.(route) === false
        || this._routeHasClearance?.(route, { ignoreFixed: true }) === false) route = null;
    } else if (this._directPathClear?.(start, this.destination) !== false) {
      route = [start, this.destination.clone()];
    }
    if (!route?.length) return false;
    this.route = route;
    this.routeIndex = route.length > 1 ? 1 : 0;
    this.navigationRecoveryPending = false;
    return true;
  }

  _updateNavigationRecovery(dt) {
    if (!this.navigationRecoveryPending || this.externalForceActive || !this.grounded || this.landingElapsed > 0) return;
    this.navigationRecoveryRetryElapsed += dt;
    if (this.navigationRecoveryRetryElapsed >= 0.5) {
      this.navigationRecoveryRetryElapsed = 0;
      this._tryNavigationRecovery();
    }
  }

  _advanceRoute() {
    if (!this.destination) return;
    const target = this.route?.[this.routeIndex] ?? this.destination;
    if (!target) return;
    const distance = Math.hypot(target.x - this.position.x, target.z - this.position.z);
    const final = this.routeIndex >= (this.route?.length ?? 1) - 1;
    if (distance <= (final ? this.config.arrivalTolerance : 0.6)) {
      if (!final) this.routeIndex++;
      else {
        this.destination = null;
        this.route = null;
        this.routeIndex = 0;
        this.blockedElapsed = 0;
      }
    }
  }

  _steerAndMove(dt) {
    if (this.externalForceActive || this.landingElapsed > 0 || this.navigationRecoveryPending) {
      this.state = !this.grounded ? 'AIRBORNE'
        : (this.externalForceActive ? 'RECOVERING' : (this.landingElapsed > 0 ? 'LANDING' : 'RECOVERING'));
      return;
    }
    const v = this.body.linvel();
    const current = this.body.rotation();
    this.actualHeading = bodyYaw(current);
    this._advanceRoute();
    const target = this.route?.[this.routeIndex] ?? this.destination;
    let speed = 0;
    let turning = false;
    if (target && this.grounded && !this.externalForceActive && this.landingElapsed <= 0) {
      const dx = target.x - this.position.x;
      const dz = target.z - this.position.z;
      const distance = Math.hypot(dx, dz);
      if (distance > 0.12) {
        this.desiredHeading = Math.atan2(dx, dz);
        const difference = shortestAngle(this.actualHeading, this.desiredHeading);
        const threshold = this.state === 'TURNING' ? 12 * Math.PI / 180 : this.config.moveAlignment;
        turning = Math.abs(difference) > threshold;
        const maxTurn = this.config.turnSpeed * dt;
        const yaw = this.actualHeading + clamp(difference, -maxTurn, maxTurn);
        const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
        this.body.setRotation({ x: rotation.x, y: rotation.y, z: rotation.z, w: rotation.w }, true);
        this.actualHeading = yaw;
        const sharplyTurn = Math.abs(difference) > 45 * Math.PI / 180;
        speed = sharplyTurn ? 0 : this.config.walkSpeed * clamp(1 - Math.abs(difference) / (Math.PI / 2) * 0.55, 0.3, 1);
        if (distance < this.config.arrivalTolerance) speed *= clamp(distance / this.config.arrivalTolerance, 0, 1);
      }
    }
    if (this.patrolIdleActive) { speed = 0; turning = false; }
    this.desiredMovementSpeed = speed;

    if (!this.grounded) {
      this.state = !this.grounded ? 'AIRBORNE' : (this.externalForceActive ? 'RECOVERING' : 'LANDING');
      return;
    }

    const forward = new THREE.Vector3(Math.sin(this.actualHeading), 0, Math.cos(this.actualHeading));
    let targetX = forward.x * speed;
    let targetZ = forward.z * speed;
    if (speed > 0.1 && this.characterRegistration) {
      const result = this.characterCollisionSystem?.adjustMovementIntent?.(
        this.characterRegistration,
        { x: targetX * dt, y: 0, z: targetZ * dt },
        {
          dt,
          avoidance: true,
          navigationManager: this.navigation,
          navigationPosition: movement => new THREE.Vector3(
            this.position.x + movement.x, this.position.y, this.position.z + movement.z,
          ),
        },
      );
      if (result?.movement) {
        targetX = result.movement.x / dt;
        targetZ = result.movement.z / dt;
      }
    }
    const movementLength = Math.hypot(targetX, targetZ);
    if (movementLength > 1e-5 && this._tryStepUp(
      new THREE.Vector3(targetX / movementLength, 0, targetZ / movementLength), dt,
    )) {
      this.state = 'WALKING';
      return;
    }
    const diffX = targetX - this.motorVelocity.x;
    const diffZ = targetZ - this.motorVelocity.z;
    const diff = Math.hypot(diffX, diffZ);
    const maxDelta = (speed < Math.hypot(this.motorVelocity.x, this.motorVelocity.z)
      ? this.config.deceleration : this.config.acceleration) * dt;
    const amount = diff > maxDelta && diff > 1e-6 ? maxDelta / diff : 1;
    const nextX = this.motorVelocity.x + diffX * amount;
    const nextZ = this.motorVelocity.z + diffZ * amount;
    this.motorVelocity = { x: nextX, z: nextZ };
    if (diff > 0.01 || this.grounded) {
      const normal = this.grounded ? this.groundInfo?.normal : null;
      const nextY = normal?.y > 0.2 ? -(normal.x * nextX + normal.z * nextZ) / normal.y : v.y;
      this.body.setLinvel({ x: nextX, y: nextY, z: nextZ }, true);
    }

    if (this.patrolIdleActive) this.state = 'IDLE';
    else if (target && turning) this.state = 'TURNING';
    else if (speed > 0.2 && !turning) {
      this.state = this.actualHorizontalSpeed > this.config.walkSpeed * 1.55 ? 'RUNNING' : 'WALKING';
    }
    else this.state = 'IDLE';
  }

  updateBeforePhysics(dt) {
    if (this._disposed || !this.body?.isValid?.()) return;
    dt = clamp(Number(dt) || 0, 0, 1 / 30);
    this._readExternalMotion(dt);
    this._updateNavigationRecovery(dt);
    if (!this.externalForceActive && this.grounded && this.landingElapsed <= 0
      && !this.navigationRecoveryPending) this.beforePhysics(dt);
    this._steerAndMove(dt);
  }

  beforePhysics(_dt) {}

  update(dt) {
    if (this._disposed || !this.body?.isValid?.()) return;
    dt = clamp(Number(dt) || 0, 0, 1 / 30);
    const airborneDuration = this.airborneElapsed;
    const { wasGrounded, velocity } = this._refreshGrounding(dt);
    this.lastLinearVelocity = { x: velocity.x, y: velocity.y, z: velocity.z };
    this.actualHorizontalSpeed = Math.hypot(velocity.x, velocity.z);
    this._readExternalMotion(dt, false);
    if (!this.grounded && (wasGrounded || !this.everGrounded)) this.wasAirborne = true;
    if (!this.grounded && this.wasAirborne) this.state = 'AIRBORNE';
    if (this.grounded && this.wasAirborne) {
      this.wasAirborne = false;
      if (Math.abs(velocity.y) > 2.1 || airborneDuration > 0.25) this.landingElapsed = 1.1;
    }
    if (this.landingElapsed > 0) {
      this.landingElapsed = Math.max(0, this.landingElapsed - dt);
      if (this.landingElapsed > 0) this.state = 'LANDING';
      else this.state = 'RECOVERING';
    }
    if (!this.grounded && !this.externalForceActive) this.state = 'AIRBORNE';
    if (this.externalForceActive) this.state = this.grounded
      ? (this.landingElapsed > 0 ? 'LANDING' : 'RECOVERING') : 'AIRBORNE';
    this.afterPhysics(dt);
    if (this.patrolIdleScheduler) {
      const safeSupport = (this.groundInfo?.supportCount ?? 0) >= 2;
      this.patrolIdleScheduler.update(dt, {
        moving: this.actualHorizontalSpeed > 0.25 && this.desiredMovementSpeed > 0.1,
        eligible: this.grounded && safeSupport && this._stepTargetY === null && this.landingElapsed <= 0,
        interrupted: this.externalForceActive || !this.grounded || this.landingElapsed > 0,
      });
    }
    this._updateVisualElevation(dt);
    this._updateTerrainAlignment(dt);
  }

  hasSustainedExternalForce() {
    return this.sustainedExternalForce
      || Boolean(this.engine.vfx?._tornadoPhysics?.interactions?.has?.(this.gameObject));
  }

  isReadyForUprightRecovery(velocity = this.body.linvel()) {
    return this.grounded
      && Math.hypot(velocity.x, velocity.z) < this.config.uprightRecoveryHorizontalSpeed
      && Math.abs(velocity.y) < this.config.uprightRecoveryVerticalSpeed
      && !this.hasSustainedExternalForce();
  }

  restoreUprightBodyOrientation() {
    const rotation = this.body.rotation();
    const yaw = bodyYaw(rotation);
    if (Math.abs(rotation.x) > 1e-4 || Math.abs(rotation.z) > 1e-4) {
      const upright = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      this.body.setRotation({ x: upright.x, y: upright.y, z: upright.z, w: upright.w }, true);
    }
    const corrected = this.body.rotation();
    this.root.quaternion.set(corrected.x, corrected.y, corrected.z, corrected.w);
  }

  afterPhysics(_dt) {}

  setDestination(destination, route = null) {
    if (!destination || ![destination.x, destination.y, destination.z].every(Number.isFinite)) {
      throw new TypeError('Destination must contain three finite world coordinates.');
    }
    this.destination = new THREE.Vector3(destination.x, destination.y, destination.z);
    this.route = route?.map(point => new THREE.Vector3(point.x, point.y, point.z)) ?? null;
    this.routeIndex = this.route?.length > 1 ? 1 : 0;
    this.blockedElapsed = 0;
    this.movementElapsed = 0;
    return this.destination;
  }

  getDiagnostics() {
    return {
      state: this.state, grounded: this.grounded,
      desiredHeading: this.desiredHeading, actualHeading: this.actualHeading,
      linearVelocity: { ...this.lastLinearVelocity },
      desiredMovementSpeed: this.desiredMovementSpeed,
      actualHorizontalSpeed: this.actualHorizontalSpeed,
      destination: this.destination?.toArray?.() ?? null,
      externalForceActive: this.externalForceActive,
      sustainedExternalForce: this.sustainedExternalForce,
      tornadoForceAcceleration: this.tornadoForceAcceleration,
      tornadoForceReleaseElapsed: this.tornadoForceReleaseElapsed,
      navigationRecoveryPending: this.navigationRecoveryPending,
      sustainedExternalForce: this.hasSustainedExternalForce(),
      recoveryElapsed: this.recoveryElapsed, stableElapsed: this.stableElapsed,
      collider: { ...this.config.collider },
      effectiveMass: this.body.mass(),
      rigidBodyRotation: (() => {
        const rotation = this.body.rotation();
        return new THREE.Euler().setFromQuaternion(
          new THREE.Quaternion(rotation.x, rotation.y, rotation.z, rotation.w), 'YXZ').toArray();
      })(),
      visualRootRotation: this.root.rotation.toArray(),
      terrainVisualRotation: this.visualLayer?.rotation.toArray() ?? null,
      skeletalRootRotation: (() => {
        let bone = null;
        this.root.traverse?.(node => { if (!bone && node.isBone) bone = node; });
        return bone ? { name: bone.name, rotation: bone.rotation.toArray() } : null;
      })(),
      skeletalTorsoRotation: (() => {
        let torso = null;
        this.root.traverse?.(node => {
          if (!torso && node.isBone && /spine|torso|chest|body/i.test(node.name)) torso = node;
        });
        return torso ? { name: torso.name, rotation: torso.rotation.toArray() } : null;
      })(),
      angularVelocity: { ...this.body.angvel() },
    };
  }

  dispose() {
    this._disposed = true;
    this.patrolIdleScheduler?.dispose();
    this.characterCollisionSystem?.unregister?.(this.characterRegistration);
    this.characterRegistration = null;
    this.destination = null;
    this.route = null;
  }
}
