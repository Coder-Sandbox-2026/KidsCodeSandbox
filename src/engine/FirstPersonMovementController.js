/**
 * FirstPersonMovementController.js – WASD walk, jump, gravity, and wall slide
 * for a kinematic capsule via Rapier's KinematicCharacterController.
 *
 * Also pushes dynamic objects on contact. Does not own the actor or camera.
 */
import * as THREE from 'three';

const PUSH_ACCEL = 12;
const GROUND_NPC_PUSH_ACCEL = 2.4;
const GROUND_NPC_MAX_PUSH_SPEED = 0.65;
const SWIM_SPEED_SCALE = 0.65;
const SWIM_ENTER_DEPTH = 0.15;
const SWIM_EXIT_MARGIN = 0.25;
const SWIM_MIN_DEPTH = 1.5;
const SWIM_EXIT_DEPTH = 1.35;
const SWIM_CAMERA_CLEARANCE = 0.25;
const SWIM_SPRING = 20;
const SWIM_DAMPING = 2 * Math.sqrt(SWIM_SPRING);
const SWIM_MAX_DOWN_SPEED = 3;
const SWIM_MAX_UP_SPEED = 4;
const SWIM_BOOST = 2.2;

export class FirstPersonMovementController {
  /**
   * @param {object} opts
   * @param {import('./PhysicsManager.js').PhysicsManager} opts.physics
   * @param {*} opts.body  Rapier kinematic rigid body
   * @param {*} opts.collider
   * @param {() => object} opts.getSettings
   */
  constructor({ physics, body, collider, getSettings }) {
    this.physics = physics;
    this.body = body;
    this.collider = collider;
    this.getSettings = getSettings;

    this.velocity = new THREE.Vector3();
    this.horizVelocity = new THREE.Vector3();
    this.knockbackVelocity = new THREE.Vector3();
    this.tornadoVelocity = new THREE.Vector3();
    this.tornadoVelocityDamping = 1.1;
    this.lastTornadoVelocityDamping = { x: 0, z: 0 };
    this.lastInputMovement = new THREE.Vector3();
    this.lastFilteredInputMovement = new THREE.Vector3();
    this.characterCollisionSystem = null;
    this.characterRegistration = null;
    this.grounded = false;
    this._jumpsUsed = 0;
    this._justJumped = false;
    this._contactHandles = new Set();
    this._newContactHandles = [];
    this.activeWaterVolume = null;
    this.externalMovementAuthority = 1;
    this.suppressGroundAdhesion = false;
    // Temporary Level 13 diagnostic input. ChallengeLevel13 consumes this
    // snapshot only when a door contact is present and limits console output.
    this.contactDiagnosticEnabled = false;
    this.lastMovementContactSnapshot = null;

    // Rapier keeps this gap between the capsule and queried obstacles. DroneA
    // uses the same value when calculating a coordinated push.
    this.characterControllerOffset = 0.05;
    this.controller = physics.createCharacterController(this.characterControllerOffset);
    this.controller.enableAutostep(0.4, 0.2, true);
    this.controller.enableSnapToGround(0.3);
    this.controller.setSlideEnabled(true);
    this.controller.setMaxSlopeClimbAngle(Math.PI * 0.35);
  }

  /**
   * @param {number} dt
   * @param {{ isDown: (code: string) => boolean, consumeJump: () => boolean }} input
   * @param {number} yaw  Camera yaw so movement is look-relative
   */
  update(dt, input, yaw, { waterVolumes = [], eyeHeight = 0.8 } = {}) {
    const settings = this.getSettings();
    const moveAllowed = settings.movementEnabled !== false;
    const pos = this.body.translation();
    this._updateSwimmingState(pos, waterVolumes);
    const swimming = !!this.activeWaterVolume;

    const forward = new THREE.Vector3(0, 0, -1);
    const right = new THREE.Vector3(1, 0, 0);
    const euler = new THREE.Euler(0, yaw, 0, 'YXZ');
    forward.applyEuler(euler);
    right.applyEuler(euler);

    const wish = new THREE.Vector3();
    if (moveAllowed) {
      const axes = input.getMoveAxes?.() ?? {
        x: Number(input.isDown('KeyD')) - Number(input.isDown('KeyA')),
        y: Number(input.isDown('KeyW')) - Number(input.isDown('KeyS')),
      };
      wish.addScaledVector(right, axes.x);
      wish.addScaledVector(forward, axes.y);
    }
    if (wish.lengthSq() > 1) wish.normalize();

    wish.multiplyScalar(this.externalMovementAuthority);

    const moveDir = wish.clone();
    this.lastInputMovement.copy(moveDir);
    const filteredMoveDir = moveDir;
    this.lastFilteredInputMovement.copy(filteredMoveDir);
    const walkSpeed = settings.walkSpeed * (swimming ? SWIM_SPEED_SCALE : 1);
    const targetHoriz = filteredMoveDir.clone().multiplyScalar(walkSpeed);
    if (!this.grounded && !swimming) {
      targetHoriz.multiplyScalar(settings.airControl);
    }

    const hasWish = filteredMoveDir.lengthSq() > 0.0001;
    const rate = swimming
      ? (hasWish ? 6 : 10) * dt
      : (hasWish ? settings.acceleration : settings.deceleration) * dt;
    const t = rate >= 1 ? 1 : Math.max(0, rate);
    this.horizVelocity.lerp(targetHoriz, t);

    let swimJump = false;
    if (swimming) {
      swimJump = moveAllowed && input.consumeJump();
      if (swimJump) this.velocity.y = Math.max(this.velocity.y, SWIM_BOOST);
    }

    const move = this.horizVelocity.clone().add(this.knockbackVelocity).add(this.tornadoVelocity).multiplyScalar(dt);
    this.knockbackVelocity.multiplyScalar(Math.exp(-(swimming ? 7 : 4) * dt));
    const tornadoDamping = Math.exp(-Math.max(0, this.tornadoVelocityDamping) * dt);
    this.lastTornadoVelocityDamping.x = this.tornadoVelocity.x * (1 - tornadoDamping);
    this.lastTornadoVelocityDamping.z = this.tornadoVelocity.z * (1 - tornadoDamping);
    this.tornadoVelocity.multiplyScalar(tornadoDamping);

    if (swimming) {
      const surfaceY = this.activeWaterVolume.getSurfaceHeight(pos.x, pos.z);
      const targetY = surfaceY + SWIM_CAMERA_CLEARANCE - eyeHeight;
      this.velocity.y += ((targetY - pos.y) * SWIM_SPRING
        - this.velocity.y * SWIM_DAMPING) * dt;
      this.velocity.y = Math.max(-SWIM_MAX_DOWN_SPEED,
        Math.min(SWIM_MAX_UP_SPEED, this.velocity.y));
    } else {
      this.velocity.y += -settings.gravity * dt;
      if (this.velocity.y < -settings.maxFallSpeed) {
        this.velocity.y = -settings.maxFallSpeed;
      }
    }
    move.y = this.velocity.y * dt;

    // Walk through sensors (collectibles) so they detect the player without blocking.
    const filter = this.physics.RAPIER.QueryFilterFlags.EXCLUDE_SENSORS;
    this.controller.enableSnapToGround(this.suppressGroundAdhesion ? 0 : 0.3);
    const query = this.characterCollisionSystem?.resolveMovement?.(
      this.characterRegistration,
      move,
      this.controller,
      { dt, avoidance: false },
    );
    if (!query) {
      this.controller.computeColliderMovement(
        this.collider,
        { x: move.x, y: move.y, z: move.z },
        filter,
      );
    }
    const corrected = this.controller.computedMovement();
    this.lastMovementContactSnapshot = null;
    if (this.contactDiagnosticEnabled) {
      this.lastMovementContactSnapshot = {
        requested: { x: move.x, y: move.y, z: move.z },
        corrected: { x: corrected.x, y: corrected.y, z: corrected.z },
        contacts: [],
      };
      for (let i = 0; i < this.controller.numComputedCollisions(); i++) {
        const collision = this.controller.computedCollision(i);
        const collider = collision?.collider;
        if (!collider) continue;
        const body = collider.parent?.();
        const bodyType = body?.isKinematic?.()
          ? 'kinematic'
          : body?.isFixed?.()
            ? 'fixed'
            : body?.isDynamic?.()
              ? 'dynamic'
              : 'unknown';
        this.lastMovementContactSnapshot.contacts.push({
          handle: collider.handle,
          bodyType,
          normal: collision.normal1
            ? [collision.normal1.x, collision.normal1.y, collision.normal1.z]
            : [0, 0, 0],
        });
      }
    }

    this._collectCharacterContacts();
    this._pushDynamicBodies(filteredMoveDir, dt, walkSpeed);
    if (!swimming && this.velocity.y > 0 && this._hasCeilingContact()) {
      this.velocity.y = 0;
    }

    const newPos = {
      x: pos.x + corrected.x,
      y: pos.y + corrected.y,
      z: pos.z + corrected.z,
    };
    this.body.setNextKinematicTranslation(newPos);
    // Keep the current Rapier pose aligned with the pose just accepted by the
    // character controller. The next pose is still submitted for the normal
    // physics step, matching the reference controller's fixed-step behavior.
    this.body.setTranslation(newPos, true);

    this.grounded = this.controller.computedGrounded();
    if (this.grounded && !this._justJumped) {
      this._jumpsUsed = 0;
      if (this.velocity.y < 0) this.velocity.y = 0;
    }
    this._justJumped = false;

    if (!swimming && moveAllowed && input.consumeJump()) {
      this._tryJump(settings);
    } else if (!swimming) {
      input.consumeJump();
    }

    return newPos;
  }

  addKnockback(velocity) {
    this.knockbackVelocity.x += velocity.x;
    this.knockbackVelocity.z += velocity.z;
    this.velocity.y += velocity.y;
  }

  /** Continuous external velocity input used by collision-aware force fields. */
  addExternalAcceleration(acceleration, dt, { suppressGroundAdhesion = false } = {}) {
    const step = Math.max(0, Number(dt) || 0);
    this.suppressGroundAdhesion = Boolean(suppressGroundAdhesion && acceleration.y > 0.05);
    this.tornadoVelocity.x += acceleration.x * step;
    this.tornadoVelocity.z += acceleration.z * step;
    this.velocity.y += acceleration.y * step;
    if (acceleration.y > 0.05) {
      this.grounded = false;
      this._justJumped = true;
    }
  }

  /** Tornado ejection adds momentum without changing ordinary knockback drag. */
  addTornadoVelocity(velocity) {
    this.tornadoVelocity.x += velocity.x;
    this.tornadoVelocity.z += velocity.z;
    this.velocity.y += velocity.y;
  }

  setExternalMovementAuthority(value = 1) {
    this.externalMovementAuthority = Math.max(0, Math.min(1, Number(value) || 0));
  }

  get swimming() {
    return !!this.activeWaterVolume;
  }

  _updateSwimmingState(position, waterVolumes) {
    const active = this.activeWaterVolume;
    if (active) {
      const surfaceY = active.getSurfaceHeight(position.x, position.z);
      const bottomY = active.getBottomHeight?.(position.x, position.z);
      const depth = surfaceY - bottomY;
      const insideExitBounds = active.containsHorizontalPosition(
        position.x, position.z, SWIM_EXIT_MARGIN
      );
      if (!insideExitBounds || !(depth >= SWIM_EXIT_DEPTH)
        || (this.grounded && position.y > surfaceY + 0.05)) {
        this.clearSwimming();
      }
      return;
    }

    for (const volume of waterVolumes) {
      if (!volume?.containsHorizontalPosition?.(position.x, position.z, 0)) continue;
      const surfaceY = volume.getSurfaceHeight(position.x, position.z);
      const bottomY = volume.getBottomHeight?.(position.x, position.z);
      if (!(surfaceY - bottomY >= SWIM_MIN_DEPTH)) continue;
      if (position.y <= surfaceY - SWIM_ENTER_DEPTH) {
        this.activeWaterVolume = volume;
        this._jumpsUsed = 0;
        this._justJumped = false;
        break;
      }
    }
  }

  clearSwimming(resetMotion = false) {
    const wasSwimming = !!this.activeWaterVolume;
    this.activeWaterVolume = null;
    if (resetMotion && wasSwimming) {
      this.velocity.set(0, 0, 0);
      this.horizVelocity.set(0, 0, 0);
      this.knockbackVelocity.set(0, 0, 0);
    }
  }

  _tryJump(settings) {
    const maxJumps = Math.max(0, settings.jumpCount);
    if (this._jumpsUsed >= maxJumps) return;
    if (this._jumpsUsed === 0 && !this.grounded) return;

    this.velocity.y = settings.jumpForce;
    this.grounded = false;
    this._jumpsUsed += 1;
    this._justJumped = true;
    this.onJump?.();
  }

  _collectCharacterContacts() {
    const current = new Set();
    const num = this.controller.numComputedCollisions();
    for (let i = 0; i < num; i++) {
      const collision = this.controller.computedCollision(i);
      if (!collision || !collision.collider) continue;
      current.add(collision.collider.handle);
    }

    this._newContactHandles = [];
    for (const handle of current) {
      if (!this._contactHandles.has(handle)) {
        this._newContactHandles.push(handle);
      }
    }
    this._contactHandles = current;
  }

  consumeNewContactHandles() {
    const handles = this._newContactHandles;
    this._newContactHandles = [];
    return handles;
  }

  _hasCeilingContact() {
    const num = this.controller.numComputedCollisions();
    for (let i = 0; i < num; i++) {
      const normal = this.controller.computedCollision(i)?.normal1;
      // normal1 points out from the obstacle: the underside of a ceiling points down.
      if (normal?.y < -0.5) return true;
    }
    return false;
  }

  _pushDynamicBodies(moveDir, dt, walkSpeed) {
    const walking = moveDir.lengthSq() > 0.01;
    const numCollisions = this.controller.numComputedCollisions();

    for (let i = 0; i < numCollisions; i++) {
      const collision = this.controller.computedCollision(i);
      if (!collision || !collision.collider) continue;

      const hitBody = collision.collider.parent();
      if (!hitBody || !hitBody.isDynamic()) continue;

      const n = collision.normal1;
      if (!n) continue;

      if (Math.abs(n.y) > 0.55) {
        const v = hitBody.linvel();
        if (v.y > 0.2) {
          hitBody.setLinvel({ x: v.x, y: v.y * 0.25, z: v.z }, true);
        }
        continue;
      }

      if (!walking) continue;

      let px = -n.x;
      let pz = -n.z;
      const plen = Math.hypot(px, pz);
      if (plen < 0.15) continue;
      px /= plen;
      pz /= plen;

      const into = moveDir.x * px + moveDir.z * pz;
      if (into <= 0.05) continue;

      const objVel = hitBody.linvel();
      const objAlong = objVel.x * px + objVel.z * pz;
      const groundNpc = hitBody._isGroundNPC === true;
      const targetAlong = groundNpc
        ? Math.min(GROUND_NPC_MAX_PUSH_SPEED, walkSpeed * into)
        : walkSpeed * into;
      const deltaV = targetAlong - objAlong;
      if (deltaV <= 0) continue;

      const mass = Math.max(hitBody.mass(), 0.2);
      const acceleration = groundNpc ? GROUND_NPC_PUSH_ACCEL : PUSH_ACCEL;
      const impulse = mass * Math.min(deltaV, acceleration * dt);

      hitBody.applyImpulse({ x: px * impulse, y: 0, z: pz * impulse }, true);

      const after = hitBody.linvel();
      if (after.y > 0.15) {
        hitBody.setLinvel({ x: after.x, y: Math.min(after.y, 0.15), z: after.z }, true);
      }
    }
  }

  reset(spawn) {
    this.body.setNextKinematicTranslation(spawn);
    this.body.setTranslation(spawn, true);
    this.velocity.set(0, 0, 0);
    this.horizVelocity.set(0, 0, 0);
    this.knockbackVelocity.set(0, 0, 0);
    this.tornadoVelocity.set(0, 0, 0);
    this.tornadoVelocityDamping = 1.1;
    this.lastTornadoVelocityDamping.x = 0;
    this.lastTornadoVelocityDamping.z = 0;
    this.grounded = false;
    this._jumpsUsed = 0;
    this._justJumped = false;
    this.externalMovementAuthority = 1;
    this.suppressGroundAdhesion = false;
    this._contactHandles.clear();
    this._newContactHandles = [];
    this.clearSwimming();
  }
}
