/**
 * PhysicsManager.js – Initializes Rapier physics world and synchronizes
 * physics bodies with Three.js meshes every frame.
 *
 * Three kinds of moving colliders:
 *   Dynamic   – gravity, bouncing, being pushed (enablePhysics).
 *   Kinematic – follows the mesh. Can be a sensor (detect only, like ITEM_)
 *               or solid (stops the player).
 *   Fixed     – scripted moving solids (MOVCOL_). These are manually moved
 *               with setTranslation/setRotation so the character controller
 *               treats them like the fixed walls used by authored COL_.
 */
import * as THREE from 'three';

import RAPIER from '@dimforge/rapier3d-compat';
import { CharacterCollisionSystem } from './CharacterCollisionSystem.js';
import { WORLD_COLLISION_GROUPS } from './CollisionGroups.js';

export class PhysicsManager {
  constructor() {
    this.world = null;
    this.ready = false;
    /** @type {Map<number, {body: any, mesh: import('three').Object3D, collider: any, colliders: any[]}>} */
    this.bodies = new Map();
    this._nextId = 0;
    /** @type {Map<number, import('three').Object3D>} */
    this._colliderToMesh = new Map();
    /** @type {Map<number, import('./Actor.js').Actor>} */
    this._colliderToActor = new Map();
    /** @type {Map<number, {body: any, mesh: import('three').Object3D, collider: any, colliders: any[]}>} */
    this.kinematics = new Map();
    /** @type {Map<number, {body: any, mesh: import('three').Object3D, collider: any, colliders: any[]}>} */
    this.movingSolids = new Map();
    /** @type {Array<[number, number]>} collider-handle pairs that started contact this step */
    this._pendingCollisionStarts = [];
    this._eventQueue = null;
    this.characterCollisionSystem = null;
  }

  /** @deprecated use kinematics – kept so older loops still work */
  get sensors() {
    return this.kinematics;
  }

  /** Must be called before use – initializes WASM */
  async init() {
    await RAPIER.init();
    this.RAPIER = RAPIER;
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    this._eventQueue = new RAPIER.EventQueue(true);
    this.characterCollisionSystem = new CharacterCollisionSystem(this);
    this.ready = true;
  }

  /** Create a static cuboid collider (no rigid body motion) */
  addStaticBox(hx, hy, hz, px, py, pz) {
    const bodyDesc = this.RAPIER.RigidBodyDesc.fixed().setTranslation(px, py, pz);
    const body = this.world.createRigidBody(bodyDesc);
    const colliderDesc = this.RAPIER.ColliderDesc.cuboid(hx, hy, hz)
      .setFriction(0.9)
      .setFrictionCombineRule(this.RAPIER.CoefficientCombineRule.Max)
      .setCollisionGroups(WORLD_COLLISION_GROUPS);
    this.world.createCollider(colliderDesc, body);
    return body;
  }

  _createColliderOnBody(body, colliderDesc, { sensor = false, friction, frictionCombineRule, restitution } = {}) {
    if (sensor) colliderDesc.setSensor(true);
    if (friction !== undefined) {
      colliderDesc
        .setFriction(friction)
        .setFrictionCombineRule(frictionCombineRule ?? this.RAPIER.CoefficientCombineRule.Max);
    }
    if (restitution !== undefined) colliderDesc.setRestitution(restitution);
    colliderDesc.setCollisionGroups?.(WORLD_COLLISION_GROUPS);
    const col = this.world.createCollider(colliderDesc, body);
    this._enableGameplayCollisions(col);
    return col;
  }

  /**
   * Add a dynamic body tied to a Three.js mesh. Returns an id for cleanup.
   * @param {import('three').Object3D} mesh
   * @param {any} colliderDesc  Rapier ColliderDesc, or the first of several
   * @param {object} [opts]
   * @param {Array<{ desc: any, sensor?: boolean }>} [opts.extraColliders]
   */
  addDynamic(mesh, colliderDesc, opts = {}) {
    const p = mesh.position;
    const friction = opts.friction ?? 0.9;
    const restitution = opts.restitution ?? 0.12;
    const linearDamping = opts.linearDamping ?? 0.5;
    const angularDamping = opts.angularDamping ?? 1.2;

    const bodyDesc = this.RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(p.x, p.y, p.z)
      .setLinearDamping(linearDamping)
      .setAngularDamping(angularDamping)
      .setCanSleep(true);
    if (Array.isArray(opts.enabledRotations) && bodyDesc.enabledRotations) {
      bodyDesc.enabledRotations(...opts.enabledRotations.map(Boolean));
    }
    if (bodyDesc.setCcdEnabled) bodyDesc.setCcdEnabled(Boolean(opts.ccd));
    const body = this.world.createRigidBody(bodyDesc);

    if (opts.mass !== undefined) body.setAdditionalMass(opts.mass);

    const q = mesh.quaternion;
    body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);

    const colliders = [];
    const first = this._createColliderOnBody(body, colliderDesc, {
      sensor: false,
      friction,
      frictionCombineRule: opts.frictionCombineRule,
      restitution,
    });
    colliders.push(first);
    this._colliderToMesh.set(first.handle, mesh);

    for (const extra of opts.extraColliders || []) {
      const col = this._createColliderOnBody(body, extra.desc, {
        sensor: !!extra.sensor,
        friction,
        frictionCombineRule: opts.frictionCombineRule,
        restitution,
      });
      colliders.push(col);
      this._colliderToMesh.set(col.handle, mesh);
    }

    const id = this._nextId++;
    this.bodies.set(id, { body, mesh, collider: colliders[0], colliders });
    return { id, body, collider: colliders[0], colliders };
  }

  /**
   * Mesh-following body. Sensors detect touches without blocking.
   * Solid kinematic colliders (for example authored COL_ children) stop the
   * player but ignore gravity. Scripted MOVCOL_ solids use addFixedSolid().
   * @param {import('three').Object3D} mesh
   * @param {Array<{ desc: any, sensor?: boolean }>} setups
   */
  addKinematic(mesh, setups, { worldSpace = false } = {}) {
    const list = Array.isArray(setups) ? setups : [{ desc: setups, sensor: true }];
    const p = worldSpace ? mesh.getWorldPosition(new THREE.Vector3()) : mesh.position;
    const q = worldSpace ? mesh.getWorldQuaternion(new THREE.Quaternion()) : mesh.quaternion;
    const bodyDesc = this.RAPIER.RigidBodyDesc.kinematicPositionBased()
      .setTranslation(p.x, p.y, p.z)
      .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w });
    const body = this.world.createRigidBody(bodyDesc);

    const colliders = [];
    for (const setup of list) {
      const col = this._createColliderOnBody(body, setup.desc, {
        sensor: setup.sensor !== false,
      });
      colliders.push(col);
      this._colliderToMesh.set(col.handle, mesh);
    }

    const id = this._nextId++;
    const entry = { body, mesh, collider: colliders[0], colliders, worldSpace };
    this.kinematics.set(id, entry);
    return { id, body, collider: colliders[0], colliders };
  }

  /**
   * Add a persistent, non-sensor moving solid.
   *
   * Scripted MOVCOL_ solids deliberately use a fixed body. The current
   * Rapier character-controller path slides against fixed bodies but can lose
   * tangential movement against a kinematic solid when the player is also
   * kinematic. This is for manually animated solids, not moving platforms.
   */
  addFixedSolid(mesh, colliderDesc, { friction = 0.9 } = {}) {
    colliderDesc
      .setSensor(false)
      .setFriction(friction)
      .setFrictionCombineRule(this.RAPIER.CoefficientCombineRule.Max);
    const p = mesh.position;
    const q = mesh.quaternion;
    const bodyDesc = this.RAPIER.RigidBodyDesc.fixed()
      .setTranslation(p.x, p.y, p.z)
      .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w });
    const body = this.world.createRigidBody(bodyDesc);
    const collider = this._createColliderOnBody(body, colliderDesc, {
      sensor: false,
      friction,
    });
    this._colliderToMesh.set(collider.handle, mesh);

    const id = this._nextId++;
    const entry = { body, mesh, collider, colliders: [collider] };
    this.movingSolids.set(id, entry);
    return { id, body, collider, colliders: [collider] };
  }

  /**
   * Non-blocking sensor collider tied to a mesh. Used so onCollision works
   * without making the object a falling physics body.
   */
  addSensor(mesh, colliderDesc) {
    return this.addKinematic(mesh, [{ desc: colliderDesc, sensor: true }]);
  }

  removeKinematic(id) {
    const entry = this.kinematics.get(id);
    if (!entry) return;
    for (const col of entry.colliders || [entry.collider]) {
      if (!col) continue;
      this._colliderToMesh.delete(col.handle);
      this._colliderToActor.delete(col.handle);
    }
    this.world.removeRigidBody(entry.body);
    this.kinematics.delete(id);
  }

  removeSensor(id) {
    this.removeKinematic(id);
  }

  removeFixedSolid(id) {
    const entry = this.movingSolids.get(id);
    if (!entry) return;
    for (const col of entry.colliders || [entry.collider]) {
      if (!col) continue;
      this._colliderToMesh.delete(col.handle);
      this._colliderToActor.delete(col.handle);
    }
    this.world.removeRigidBody(entry.body);
    this.movingSolids.delete(id);
  }

  /** Sensor colliders (ITEM_* / enableCollision) for overlap checks. */
  getSensorColliders() {
    const list = [];
    for (const entry of this.kinematics.values()) {
      for (const col of entry.colliders || [entry.collider]) {
        if (col && col.isSensor()) list.push(col);
      }
    }
    return list;
  }

  /**
   * Rapier's default collision types skip kinematic↔kinematic and kinematic↔fixed.
   * The player is kinematic, so collectible sensors would never generate events
   * without enabling all body-type pairs.
   */
  _enableGameplayCollisions(collider) {
    collider.setActiveEvents(this.RAPIER.ActiveEvents.COLLISION_EVENTS);
    collider.setActiveCollisionTypes(this.RAPIER.ActiveCollisionTypes.ALL);
  }

  registerActorCollider(collider, actor) {
    if (!collider || !actor) return;
    this._colliderToActor.set(collider.handle, actor);
  }

  unregisterActorCollider(collider) {
    if (!collider) return;
    this._colliderToActor.delete(collider.handle);
  }

  /** Mesh attached to a Rapier collider, if any. */
  meshFromColliderHandle(handle) {
    return this._colliderToMesh.get(handle) ?? null;
  }

  /** Gameplay actor (GameObject or Player) attached to a collider, if any. */
  actorFromColliderHandle(handle) {
    return this._colliderToActor.get(handle) ?? null;
  }

  /** Collision-start pairs from the last step: [handleA, handleB]. */
  consumeCollisionStarts() {
    const pairs = this._pendingCollisionStarts;
    this._pendingCollisionStarts = [];
    return pairs;
  }

  /**
   * Copy kinematic proxy transforms into Rapier before a character query.
   * Position-based kinematics need their current collider pose updated before
   * KinematicCharacterController.computeColliderMovement() runs.
   */
  syncKinematicTransforms(immediate = false) {
    for (const entry of this.kinematics.values()) {
      this._syncKinematicEntry(entry, immediate);
    }
  }

  /** Sync one moving object's current pose before the next character query. */
  syncKinematicTransform(id, immediate = true) {
    const entry = this.kinematics.get(id);
    if (entry) this._syncKinematicEntry(entry, immediate);
  }

  /** Promote an existing kinematic entry without creating another body. */
  promoteKinematicToDynamic(id, {
    mass,
    restitution,
    friction,
    linearDamping,
    angularDamping,
    ccd = false,
  } = {}) {
    const entry = this.kinematics.get(id);
    if (!entry) return null;
    const body = entry.body;
    body.setBodyType(this.RAPIER.RigidBodyType.Dynamic, true);
    body.recomputeMassPropertiesFromColliders();
    if (mass !== undefined) {
      const colliderMass = Math.max(0, Number(body.mass()) || 0);
      body.setAdditionalMass(Math.max(0, Number(mass) - colliderMass), true);
    }
    if (linearDamping !== undefined) body.setLinearDamping(Math.max(0, linearDamping));
    if (angularDamping !== undefined) body.setAngularDamping(Math.max(0, angularDamping));
    if (body.setCcdEnabled) body.setCcdEnabled(Boolean(ccd));
    for (const col of entry.colliders || [entry.collider]) {
      if (!col) continue;
      if (friction !== undefined) col.setFriction(friction);
      if (restitution !== undefined) col.setRestitution(restitution);
    }
    this.kinematics.delete(id);
    this.bodies.set(id, entry);
    return entry;
  }

  /** Demote an existing dynamic entry without creating another body. */
  demoteDynamicToKinematic(id) {
    const entry = this.bodies.get(id);
    if (!entry) return null;
    const body = entry.body;
    body.setBodyType(this.RAPIER.RigidBodyType.KinematicPositionBased, true);
    body.setCcdEnabled?.(false);
    body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.bodies.delete(id);
    this.kinematics.set(id, entry);
    return entry;
  }

  /** Update a scripted fixed solid before the next character query. */
  syncFixedTransform(id) {
    const entry = this.movingSolids.get(id);
    if (!entry) return;
    const p = entry.mesh.position;
    const q = entry.mesh.quaternion;
    entry.body.setTranslation({ x: p.x, y: p.y, z: p.z }, true);
    entry.body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
  }

  _syncKinematicEntry(entry, immediate) {
    const { body, mesh } = entry;
    const p = entry.worldSpace ? mesh.getWorldPosition(new THREE.Vector3()) : mesh.position;
    const q = entry.worldSpace ? mesh.getWorldQuaternion(new THREE.Quaternion()) : mesh.quaternion;
    if (immediate) {
      body.setTranslation({ x: p.x, y: p.y, z: p.z }, true);
      body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
    } else {
      body.setNextKinematicTranslation({ x: p.x, y: p.y, z: p.z });
      body.setNextKinematicRotation({ x: q.x, y: q.y, z: q.z, w: q.w });
    }
  }

  _syncMeshFromBody({ body, mesh, worldSpace = false }) {
    const t = body.translation();
    const r = body.rotation();
    if (!worldSpace || !mesh.parent) {
      mesh.position.set(t.x, t.y, t.z);
      mesh.quaternion.set(r.x, r.y, r.z, r.w);
      return;
    }
    mesh.parent.updateMatrixWorld(true);
    mesh.position.copy(mesh.parent.worldToLocal(new THREE.Vector3(t.x, t.y, t.z)));
    const worldQuaternion = new THREE.Quaternion(r.x, r.y, r.z, r.w);
    const parentQuaternion = mesh.parent.getWorldQuaternion(new THREE.Quaternion());
    mesh.quaternion.copy(parentQuaternion).invert().multiply(worldQuaternion);
  }

  /** Remove a dynamic body by its id */
  removeDynamic(id) {
    const entry = this.bodies.get(id);
    if (!entry) return;
    for (const col of entry.colliders || [entry.collider]) {
      if (!col) continue;
      this._colliderToMesh.delete(col.handle);
      this._colliderToActor.delete(col.handle);
    }
    this.world.removeRigidBody(entry.body);
    this.bodies.delete(id);
  }

  /** Step physics and sync meshes */
  step(dt) {
    if (!this.ready) return;

    // Kinematic bodies (sensors and generic mesh-following colliders) follow
    // their mesh. Scripted MOVCOL_ solids are synchronized immediately by
    // MovingObject before the player query and are not sent kinematic poses.
    this.syncKinematicTransforms();

    this.world.timestep = Math.min(dt, 1 / 30);
    this.world.step(this._eventQueue);

    this._pendingCollisionStarts = [];
    this._eventQueue.drainCollisionEvents((handle1, handle2, started) => {
      if (started) this._pendingCollisionStarts.push([handle1, handle2]);
    });

    // Sync mesh transforms from physics bodies
    for (const entry of this.bodies.values()) this._syncMeshFromBody(entry);
  }

  /** Remove ALL dynamic + kinematic bodies (but keep statics for the level) */
  clearDynamics() {
    for (const [id] of this.bodies) {
      this.removeDynamic(id);
    }
    for (const [id] of this.kinematics) {
      this.removeKinematic(id);
    }
    for (const [id] of this.movingSolids) {
      this.removeFixedSolid(id);
    }
  }

  /** Full reset – rebuilds the world */
  reset() {
    this.characterCollisionSystem?.clear?.();
    if (this.world) {
      this.world.free();
    }
    this.world = new this.RAPIER.World({ x: 0, y: -9.81, z: 0 });
    this.bodies.clear();
    this.kinematics.clear();
    this.movingSolids.clear();
    this._colliderToMesh.clear();
    this._colliderToActor.clear();
    this._pendingCollisionStarts = [];
    this._eventQueue?.clear();
    this._nextId = 0;
  }

  /** Create a character controller for the player */
  createCharacterController(offset) {
    return this.world.createCharacterController(offset);
  }
}
