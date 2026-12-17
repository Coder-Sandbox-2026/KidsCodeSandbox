import * as THREE from 'three';
import horseTornadoSound from '../assets/audio/Horse.ogg?url';
import { HORSE_MODEL, HORSE_COLLIDER_REFERENCE_SCALE } from './horseConstants.js';
import { GameObject } from '../api/GameObject.js';
import { configureImportedShadows } from './importedShadows.js';
import { GROUND_NPC_COLLISION_GROUPS, GROUND_NPC_CONFIG } from './GroundNPCController.js';
import { HorseController, HORSE_CONFIG } from './HorseController.js';
import { resolveStudentObject } from '../api/studentTransforms.js';
import { STUDENT_NPC_LIMITS, getStudentNPCRegistry } from './StudentNPCRegistry.js';

export const STUDENT_HORSE_LIMIT = STUDENT_NPC_LIMITS.horse;
export const HORSE_TORNADO_AUDIO_CONFIG = Object.freeze({
  name: 'horse-tornado', url: horseTornadoSound,
  intervalMin: 2, intervalMax: 5, volume: 0.65,
  refDistance: 2, maxDistance: 30, rolloffFactor: 1.5,
});

function vector(value, label) {
  let result;
  if (Array.isArray(value) && value.length >= 3) result = new THREE.Vector3(...value.slice(0, 3));
  else if (value && [value.x, value.y, value.z].every(Number.isFinite)) result = new THREE.Vector3(value.x, value.y, value.z);
  if (!result || ![result.x, result.y, result.z].every(Number.isFinite)) {
    throw new TypeError(`${label} must contain three finite numbers.`);
  }
  return result;
}

function positionHandle(root) {
  const result = {};
  for (const axis of ['x', 'y', 'z']) Object.defineProperty(result, axis, { enumerable: true, get: () => root.position[axis] });
  return result;
}

/** Student-created, physically grounded Horse NPC instances. */
export class StudentHorseManager {
  constructor(engine, { limit = STUDENT_HORSE_LIMIT } = {}) {
    this.engine = engine;
    this.limit = limit;
    this.npcRegistry = getStudentNPCRegistry(engine);
    this.instances = new Map();
    this.nextId = 1;
    this.disposed = false;
    this.colliderVisualization = false;
    this.engine.audio?.registerNPCPositionalSound?.(
      HORSE_TORNADO_AUDIO_CONFIG.name, HORSE_TORNADO_AUDIO_CONFIG.url);
  }

  _cameraSpawn() {
    const camera = this.engine.camera ?? this.engine.sceneManager?.camera;
    const playerPosition = this.engine.player?.position;
    const result = playerPosition?.clone?.() ?? new THREE.Vector3();
    if (camera) {
      camera.updateMatrixWorld(true);
      const direction = camera.getWorldDirection(new THREE.Vector3());
      direction.y = 0;
      if (direction.lengthSq() > 1e-6) result.addScaledVector(direction.normalize(), 5);
    } else result.z += 5;
    return result;
  }

  getCameraSpawnPosition() { return this._cameraSpawn(); }

  _groundAt(x, z, referenceY, maxRise = 0.35) {
    const world = this.engine.physics?.world;
    const RAPIER = this.engine.physics?.RAPIER;
    if (!world?.intersectionsWithRay || !RAPIER?.Ray) return null;
    const originY = referenceY + 0.55;
    const ray = new RAPIER.Ray({ x, y: originY, z }, { x: 0, y: -1, z: 0 });
    let best = null;
    world.intersectionsWithRay(ray, 32, true, hit => {
      if (hit.normal?.y < Math.cos(GROUND_NPC_CONFIG.maxWalkableSlope) - 0.015) return true;
      const y = originY - hit.timeOfImpact;
      if (y > referenceY + maxRise) return true;
      if (!best || y > best.y) best = { y, normal: hit.normal, collider: hit.collider };
      return true;
    }, RAPIER.QueryFilterFlags?.EXCLUDE_SENSORS, GROUND_NPC_COLLISION_GROUPS);
    return best;
  }

  _colliderDescriptors(dimensions) {
    const RAPIER = this.engine.physics.RAPIER;
    return dimensions.parts.map(part => {
      const desc = part.type === 'ball'
        ? RAPIER.ColliderDesc.ball(part.radius)
        : RAPIER.ColliderDesc.roundCuboid(part.halfWidth, part.halfHeight, part.halfLength, part.cornerRadius);
      return desc.setTranslation(0, part.centerY, part.centerZ);
    });
  }

  _clearAt(position, parts, yaw, groundCollider = null) {
    const world = this.engine.physics?.world;
    if (!world?.intersectionsWithShape) return true;
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    for (const part of parts) {
      const center = new THREE.Vector3(0, part.centerY + 0.025, part.centerZ).applyQuaternion(q).add(position);
      let blocked = false;
      world.intersectionsWithShape({ x: center.x, y: center.y, z: center.z },
        { x: q.x, y: q.y, z: q.z, w: q.w }, part.shape, collider => {
          if (collider?.isSensor?.() || (groundCollider && collider?.handle === groundCollider.handle)) return true;
          blocked = true;
          return false;
        }, this.engine.physics.RAPIER.QueryFilterFlags?.EXCLUDE_SENSORS, GROUND_NPC_COLLISION_GROUPS);
      if (blocked) return false;
    }
    return true;
  }

  _clearOfHorses(position, dimensions) {
    const own = dimensions ?? GROUND_NPC_CONFIG.collider;
    const ownRadius = Math.hypot(own.halfWidth, own.halfLength) + Math.abs(own.centerZ ?? 0);
    const ownBottom = position.y + own.centerY - own.halfHeight;
    const ownTop = position.y + own.centerY + own.halfHeight;
    for (const { root, dimensions: other } of this.instances.values()) {
      if (!root.parent) continue;
      const otherRadius = Math.hypot(other.halfWidth, other.halfLength) + Math.abs(other.centerZ ?? 0);
      const otherBottom = root.position.y + other.centerY - other.halfHeight;
      const otherTop = root.position.y + other.centerY + other.halfHeight;
      if (ownBottom >= otherTop || otherBottom >= ownTop) continue;
      if (Math.hypot(position.x - root.position.x, position.z - root.position.z) < ownRadius + otherRadius + 0.05) {
        return false;
      }
    }
    return true;
  }

  _resolveSpawn(intended, { implicit = false, scaleY = GROUND_NPC_CONFIG.modelScale, yaw = 0, dimensions, reservation } = {}) {
    const ground = this._groundAt(intended.x, intended.z, intended.y);
    const hoofOffset = 0.0113 * scaleY;
    let y = intended.y;
    let snapped = false;
    if (ground && (implicit || intended.y - ground.y <= 0.45 || intended.y < ground.y)) {
      y = ground.y + hoofOffset;
      snapped = true;
    }
    const intendedPosition = new THREE.Vector3(intended.x, y, intended.z);
    const parts = this._colliderDescriptors(dimensions).map((desc, index) => ({
      shape: desc.shape, centerY: dimensions.parts[index].centerY, centerZ: dimensions.parts[index].centerZ,
    }));
    const p = this.engine.player?.position;
    const spacing = Math.max(1.5, 2 * Math.hypot(dimensions.halfWidth, dimensions.halfLength) + 0.2);
    const offsets = [[0, 0]];
    for (let ring = 1; ring <= 4; ring++) {
      const radius = spacing * ring;
      const count = ring * 8;
      for (let index = 0; index < count; index++) {
        const angle = index * Math.PI * 2 / count;
        offsets.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
      }
    }
    for (const [dx, dz] of offsets) {
      const candidate = intendedPosition.clone().add(new THREE.Vector3(dx, 0, dz));
      if (p && candidate.distanceTo(p) < 1.35) continue;
      let candidateGround = ground;
      if ((snapped || implicit) && (dx !== 0 || dz !== 0)) {
        const offsetDistance = Math.hypot(dx, dz);
        candidateGround = this._groundAt(candidate.x, candidate.z, candidate.y,
          0.35 + Math.tan(GROUND_NPC_CONFIG.maxWalkableSlope) * offsetDistance);
      }
      if (implicit && !candidateGround) continue;
      if ((snapped || implicit) && candidateGround) {
        candidate.y = candidateGround.y + hoofOffset;
      }
      if (!this._clearOfHorses(candidate, dimensions)) continue;
      const candidateRadius = Math.hypot(dimensions.halfWidth, dimensions.halfLength) + Math.abs(dimensions.centerZ ?? 0);
      if (this.npcRegistry.isPositionReserved(candidate, candidateRadius, reservation)) continue;
      if (!this._clearAt(candidate, parts, yaw, candidateGround?.collider)) continue;
      this.npcRegistry.setPendingPosition(reservation, candidate, candidateRadius);
      const supportedSpawn = snapped || (implicit && Boolean(candidateGround));
      return { position: candidate, groundY: supportedSpawn ? candidateGround?.y ?? candidate.y : null, snapped: supportedSpawn };
    }
    throw new Error('There is no safe space to place this Horse near the requested position.');
  }

  _validateOptions(options) {
    if (!options || typeof options !== 'object' || Array.isArray(options)) throw new TypeError('createHorse() expects an options object.');
    // Keep accepting legacy scale fields, but Horse size is species-defined.
    const scaleVector = new THREE.Vector3(GROUND_NPC_CONFIG.modelScale,
      GROUND_NPC_CONFIG.modelScale, GROUND_NPC_CONFIG.modelScale);
    let yaw = 0;
    if (options.rotation !== undefined) {
      const rotation = vector(options.rotation, 'rotation');
      if (Math.abs(rotation.x) > 1e-4 || Math.abs(rotation.z) > 1e-4) {
        throw new RangeError('Horse rotation can only change the Y heading so it stays upright.');
      }
      yaw = rotation.y;
    }
    if (options.name !== undefined && typeof options.name !== 'string') throw new TypeError('Horse name must be text.');
    if (options.chase !== undefined && typeof options.chase !== 'boolean') {
      throw new TypeError('Horse chase must be true or false.');
    }
    const patrolSpeed = this._validateSpeed('patrolSpeed', options.patrolSpeed ?? HORSE_CONFIG.patrolSpeed, 10);
    const defaultChaseSpeed = Math.max(HORSE_CONFIG.chaseSpeed, patrolSpeed + 1);
    const chaseSpeed = this._validateSpeed('chaseSpeed', options.chaseSpeed ?? defaultChaseSpeed, 15);
    const range = options.range === undefined ? HORSE_CONFIG.wanderRadius : options.range;
    if (typeof range !== 'number' || !Number.isFinite(range) || range < 0) {
      throw new TypeError('Horse range must be a finite number that is 0 or greater.');
    }
    return { scaleVector, yaw, behavior: { chase: options.chase ?? false, patrolSpeed, chaseSpeed, range } };
  }

  _validateSpeed(name, value, maximum) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > maximum) {
      throw new RangeError(`Horse ${name} must be a number from 0 to ${maximum}.`);
    }
    return value;
  }

  create(options = {}) {
    if (this.disposed) throw new Error('Student Horses are unavailable because the game has been disposed.');
    if (!this.engine.models?.has?.(HORSE_MODEL)) throw new Error('Horse is still loading or unavailable. Try again after the level finishes loading.');
    const { scaleVector, yaw, behavior } = this._validateOptions(options);
    const reservation = this.npcRegistry.reserve('horse', this.limit);
    try {
      return this._createReserved(options, scaleVector, yaw, reservation, behavior);
    } catch (error) {
      this.npcRegistry.release(reservation);
      throw error;
    }
  }

  _createReserved(options, scaleVector, yaw, reservation, behavior) {
    const implicit = options.position === undefined;
    const intended = implicit ? this._cameraSpawn() : vector(options.position, 'position');
    const c = GROUND_NPC_CONFIG.collider;
    const scaleFactor = new THREE.Vector3(
      // Collider constants are authored for the original quarter-scale Horse.
      scaleVector.x / HORSE_COLLIDER_REFERENCE_SCALE,
      scaleVector.y / HORSE_COLLIDER_REFERENCE_SCALE,
      scaleVector.z / HORSE_COLLIDER_REFERENCE_SCALE,
    );
    const dimensions = {
      halfWidth: c.halfWidth * scaleFactor.x,
      halfHeight: c.halfHeight * scaleFactor.y,
      halfLength: c.halfLength * scaleFactor.z,
      centerY: c.centerY * scaleFactor.y,
      centerZ: c.centerZ * scaleFactor.z,
      cornerRadius: c.corner * Math.min(scaleFactor.x, scaleFactor.y, scaleFactor.z),
      parts: [
        { type: 'cuboid', halfWidth: 0.19 * scaleFactor.x, halfHeight: 0.30 * scaleFactor.y,
          halfLength: 0.53 * scaleFactor.z, centerY: 0.88 * scaleFactor.y,
          centerZ: 0.10 * scaleFactor.z, cornerRadius: 0.06 * Math.min(scaleFactor.x, scaleFactor.y, scaleFactor.z) },
        { type: 'cuboid', halfWidth: 0.16 * scaleFactor.x, halfHeight: 0.17 * scaleFactor.y,
          halfLength: 0.24 * scaleFactor.z, centerY: 0.50 * scaleFactor.y,
          centerZ: 0.15 * scaleFactor.z, cornerRadius: 0.05 * Math.min(scaleFactor.x, scaleFactor.y, scaleFactor.z) },
        { type: 'ball', radius: 0.16 * Math.min(scaleFactor.x, scaleFactor.y, scaleFactor.z),
          centerY: 0.16 * scaleFactor.y, centerZ: 0 },
      ],
    };
    const resolved = this._resolveSpawn(intended, { implicit, scaleY: scaleVector.y, yaw, dimensions, reservation });
    const id = this.nextId++;
    const { root, animations = [] } = this.engine.models.clone(HORSE_MODEL);
    root.name = options.name || `StudentHorse_${id}`;
    root.userData.studentCreatedHorse = true;
    root.userData.studentHorseSlot = this.instances.size;
    root.position.copy(resolved.position);
    root.scale.copy(scaleVector);
    root.rotation.set(0, yaw, 0);
    root.updateMatrixWorld(true);
    this.engine.scene.add(root);
    configureImportedShadows(root, { scene: this.engine.scene });

    let gameObject = null;
    let controller = null;
    try {
      const colliderDescs = this._colliderDescriptors(dimensions);
      for (const desc of colliderDescs) desc.setCollisionGroups?.(GROUND_NPC_COLLISION_GROUPS);
      const colliderDesc = colliderDescs[0]
        .setFriction(GROUND_NPC_CONFIG.friction)
        .setRestitution(GROUND_NPC_CONFIG.restitution);
      const info = this.engine.physics.addDynamic(root, colliderDesc, {
        extraColliders: colliderDescs.slice(1).map(desc => ({ desc })),
        mass: GROUND_NPC_CONFIG.mass,
        friction: GROUND_NPC_CONFIG.friction,
        frictionCombineRule: this.engine.physics.RAPIER.CoefficientCombineRule.Min,
        restitution: GROUND_NPC_CONFIG.restitution,
        linearDamping: GROUND_NPC_CONFIG.linearDamping,
        angularDamping: GROUND_NPC_CONFIG.angularDamping,
        enabledRotations: [false, true, false],
        ccd: true,
      });
      for (let colliderIndex = 0; colliderIndex < info.body.numColliders(); colliderIndex++) {
        info.body.collider(colliderIndex).setCollisionGroups(GROUND_NPC_COLLISION_GROUPS);
      }
      // Rapier recomputes mass properties as each collider is attached; reapply
      // the configured NPC mass after addDynamic has finished creating them.
      info.body.setAdditionalMass(GROUND_NPC_CONFIG.mass, true);
      info.body.recomputeMassPropertiesFromColliders();
      gameObject = new GameObject(root, this.engine, info, {
        ownsGeometry: false,
        ownsMaterials: false,
        collision: true,
        tornadoEligible: true,
        onDestroy: () => {
          this.instances.delete(id);
          this.npcRegistry.unregister(root);
          this.engine.audio?.releaseNPCPositionalSound?.(gameObject);
          controller?.dispose();
        },
      });
      controller = new HorseController(root, gameObject, this.engine, {
        animations,
        config: {
          chase: behavior.chase, patrolSpeed: behavior.patrolSpeed, chaseSpeed: behavior.chaseSpeed, wanderRadius: behavior.range,
          detectionStaggerIndex: root.userData.studentHorseSlot,
          detectionInitialDelay: (root.userData.studentHorseSlot % 8) / (8 * HORSE_CONFIG.detectionUpdateRate),
        },
        colliderShape: info.collider.shape,
        colliderShapes: colliderDescs.map((desc, index) => ({ shape: desc.shape,
          centerY: dimensions.parts[index].centerY, centerZ: dimensions.parts[index].centerZ })),
        colliderDimensions: { halfWidth: dimensions.halfWidth, halfHeight: dimensions.halfHeight,
          halfLength: dimensions.halfLength, center: [0, dimensions.centerY, dimensions.centerZ],
          cornerRadius: dimensions.cornerRadius, parts: dimensions.parts.map(part => ({ ...part })) },
      });
      controller.initializeGrounding();
      if (resolved.snapped && controller.grounded) controller.spawnPosition.y = resolved.groundY;
    } catch (error) {
      if (gameObject) gameObject.destroy();
      else {
        root.removeFromParent();
        const idOnMesh = root._physicsId;
        if (idOnMesh !== undefined) this.engine.physics.removeDynamic(idOnMesh);
      }
      throw error;
    }

    const record = { id, root, gameObject, controller, dimensions, spawn: resolved.position.clone() };
    this.instances.set(id, record);
    this.npcRegistry.commit(reservation, 'horse', root, resolved.position,
      Math.hypot(dimensions.halfWidth, dimensions.halfLength) + Math.abs(dimensions.centerZ ?? 0));
    const manager = this;
    let destroyed = false;
    const position = positionHandle(root);
    const handle = {
      get id() { return id; },
      get name() { return gameObject.name; },
      get position() { return position; },
      get destroyed() { return destroyed || gameObject._destroyed; },
      get chase() { return controller.chaseEnabled; },
      set chase(value) {
        if (typeof value !== 'boolean') throw new TypeError('Horse chase must be true or false.');
        controller.chaseEnabled = value;
        if (!controller.chaseEnabled) {
          controller._cancelPursuit();
          controller.detection?.reset?.();
          controller.targetVisible = false;
          controller.lostVisibilityElapsed = 0;
        }
      },
      get range() { return controller.horseConfig.wanderRadius; },
      set range(value) { controller.setWanderRange(value); },
      get movementMode() { return controller.studentWaypointSystem ? 'waypoint' : controller.wanderEnabled ? 'wander' : 'idle'; },
      wander(resetOrigin = false) { controller.wander(resetOrigin); return handle; },
      setWanderRange(value) { controller.setWanderRange(value); return handle; },
      setWanderMode(enabled) { controller.setWanderMode(enabled); return handle; },
      get patrolSpeed() { return controller.patrolSpeed; },
      set patrolSpeed(value) { controller.patrolSpeed = manager._validateSpeed('patrolSpeed', value, 10); },
      get chaseSpeed() { return controller.chaseSpeed; },
      set chaseSpeed(value) { controller.chaseSpeed = manager._validateSpeed('chaseSpeed', value, 15); },
      destroy() { if (!destroyed) { destroyed = true; manager.destroy(id); } },
      followWaypoint(system, idleFrequency = 0) {
        system = resolveStudentObject(system);
        const activeManager = manager.engine?.waypointManager;
        if (!system || system.destroyed || system.manager !== activeManager
          || !activeManager?.systems?.has?.(system)) {
          throw new TypeError('followWaypoint() needs an active waypoint system created with createWaypoint() in this level.');
        }
        controller.followWaypoint(system, idleFrequency);
        return handle;
      },
      move(direction, force) { gameObject.move(direction, force); return handle; },
    };
    record.handle = handle;
    if (this.colliderVisualization) controller.setColliderVisible?.(true);
    return handle;
  }

  updateBeforePhysics(dt) {
    if (this.disposed) return;
    for (const { controller } of this.instances.values()) controller.updateBeforePhysics(dt);
  }

  update(dt) {
    if (this.disposed) return;
    const tornadoInteractions = this.engine.vfx?._tornadoPhysics?.interactions;
    for (const { controller, root, gameObject } of this.instances.values()) {
      controller.update(dt);
      const stage = tornadoInteractions?.get?.(gameObject)?.stage;
      this.engine.audio?.updateNPCPositionalSound?.(gameObject, root,
        stage === 'attracting' || stage === 'circulating', dt, HORSE_TORNADO_AUDIO_CONFIG);
    }
  }

  destroy(id) {
    const record = this.instances.get(id);
    if (!record) return false;
    record.gameObject.destroy();
    return true;
  }

  clear() { for (const id of [...this.instances.keys()]) this.destroy(id); }

  setDestination(id, position) {
    const record = this.instances.get(Number(id));
    if (!record) throw new Error(`No active student Horse has id ${id}.`);
    return record.controller.setMovementDestination(vector(position, 'destination'));
  }

  setColliderVisualization(enabled) {
    this.colliderVisualization = Boolean(enabled);
    for (const { controller } of this.instances.values()) controller.setColliderVisible?.(this.colliderVisualization);
    return this.colliderVisualization;
  }

  getEntries() { return [...this.instances.values()]; }

  getDiagnostics() {
    return {
      count: this.instances.size, limit: this.limit,
      totalCount: this.npcRegistry.instances.size, totalLimit: this.npcRegistry.limits.total,
      horses: [...this.instances.values()].map(({ id, root, controller, spawn }) => ({
        id, name: root.name, spawn: spawn.toArray(), position: root.position.toArray(), ...controller.getDiagnostics(),
      })),
    };
  }

  dispose() { this.clear(); this.disposed = true; }
}
