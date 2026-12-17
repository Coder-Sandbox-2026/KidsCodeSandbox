import * as THREE from 'three';
import { AnimationMixer, LoopOnce, LoopRepeat } from 'three';
import { GROUND_NPC_COLLISION_GROUPS, GROUND_NPC_CONFIG, GroundNPCController } from './GroundNPCController.js';
import { PlayerDetection, DRONE_DETECTION_STATES } from './PlayerDetection.js';
import { STUDENT_DRONE_CHASE_CONFIG, STUDENT_DRONE_SEARCH_CONFIG } from './DroneController.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const randomBetween = (min, max) => min + Math.random() * (max - min);

export const HORSE_CONFIG = Object.freeze({
  wanderRadius: 8,
  idleMinSeconds: 2,
  idleMaxSeconds: 6,
  destinationAttempts: 14,
  navMaxVerticalDistance: 1.1,
  navProjectionDistance: 0.85,
  blockedTimeout: 0.55,
  walkCrossfade: 0.2,
  locomotionStartSpeed: 0.28,
  locomotionStopSpeed: 0.15,
  locomotionStopDelay: 0.12,
  turnAnimationSpeed: 0.45,
  idleCrossfade: 0.25,
  jumpToIdleSeconds: 1.1,
  detectionRange: 12,
  detectionHorizontalFOV: 110,
  detectionVerticalFOV: 90,
  detectionUpdateRate: 8,
  detectionOriginBoneName: 'Head',
  detectionEyeOffset: [0, 1.65, 0.35],
  detectionAcquireDuration: 0.2,
  detectionLostDuration: 0.5,
  chaseLostGraceSeconds: STUDENT_DRONE_SEARCH_CONFIG.continuedPursuitSeconds,
  chaseStoppingDistance: 1.65,
  chaseResumeDistance: 2.6,
  patrolSpeed: 2,
  chaseSpeed: 6,
  gallopAnimationEnterSpeed: 3.5,
  gallopAnimationExitSpeed: 2.8,
  gallopEnterDistance: 7,
  gallopExitDistance: 5,
  walkAnimationMinSpeed: 0.65,
  walkAnimationMaxSpeed: 1.5,
  gallopAnimationMinSpeed: 0.65,
  gallopAnimationMaxSpeed: 2,
  walkAnimationReferenceSpeed: 1.8,
  gallopAnimationReferenceSpeed: 6,
  animationSpeedSmoothing: 5,
  chaseRouteRefreshSeconds: 1.2,
  chaseRouteRequestInterval: 0.5,
  searchDurationSeconds: 24,
  searchRadius: 5,
});

/** Horse clip selection and peaceful wander behavior on GroundNPCController. */
export class HorseController extends GroundNPCController {
  constructor(root, gameObject, engine, { animations = [], colliderShape, colliderShapes, colliderDimensions, config = {} } = {}) {
    super(root, gameObject, engine, { colliderShape, colliderShapes, colliderDimensions, config });
    this.navigation = engine.level?.navigation ?? engine.level?.navMesh ?? null;
    this.spawnPosition = root.position.clone();
    this.mixer = new AnimationMixer(root);
    this.actions = new Map();
    this.currentAnimation = null;
    this._finishedAnimations = new Set();
    this._hitReactionConsumed = false;
    this._uprightAnimationRecovery = null;
    this._airborneAnimationActive = false;
    this._previousState = null;
    this.horseConfig = { ...HORSE_CONFIG, ...config };
    this.patrolSpeed = Number.isFinite(config.patrolSpeed) ? config.patrolSpeed : this.horseConfig.patrolSpeed;
    this.chaseSpeed = Number.isFinite(config.chaseSpeed) ? config.chaseSpeed : this.horseConfig.chaseSpeed;
    this.chaseEnabled = config.chase === true;
    this.wanderEnabled = true;
    this.pursuitMode = 'IDLE';
    this.searchElapsed = 0;
    this.routeRefreshElapsed = Infinity;
    this.visibilityCheckElapsed = Math.max(0, Number(config.detectionStaggerIndex) || 0) % 8 / 8
      * STUDENT_DRONE_CHASE_CONFIG.targetVisibilityCheckSeconds;
    this.lostVisibilityElapsed = 0;
    this.targetVisible = false;
    this.chaseGait = 'WALK';
    this.animationPlaybackSpeed = 1;
    this._locomotionStopElapsed = 0;
    this._walkResume = null;
    this.pursuitTarget = null;
    this.pursuitHolding = false;
    this.pursuitCandidateIndex = 0;
    this.pursuitRouteRetryElapsed = Infinity;
    this.detection = new PlayerDetection({
      root, physics: engine.physics,
      playerProvider: () => engine.findPlayer?.() ?? engine.player,
      config: {
        playerDetectionEnabled: true,
        detectionRange: this.horseConfig.detectionRange,
        detectionHorizontalFOV: this.horseConfig.detectionHorizontalFOV,
        detectionVerticalFOV: this.horseConfig.detectionVerticalFOV,
        detectionUpdateRate: this.horseConfig.detectionUpdateRate,
        detectionOriginBoneName: this.horseConfig.detectionOriginBoneName,
        detectionMinimumVisibleRatio: 0.4,
        detectionAcquireDuration: this.horseConfig.detectionAcquireDuration,
        detectionLostDuration: this.horseConfig.detectionLostDuration,
        detectionOcclusionEnabled: true,
        detectionEyeOffset: this.horseConfig.detectionEyeOffset,
        detectionDebug: false,
      },
      initialDelay: Math.max(0, Number(this.horseConfig.detectionInitialDelay) || 0),
    });
    this.studentWaypointSystem = null;
    this.studentWaypointRevision = -1;
    this.studentWaypointIndex = 0;
    this.studentWaypointTargetId = null;
    this.studentWaypointAttemptedTargetId = null;
    this.studentWaypointRetryElapsed = 1;
    this.studentWaypointCompleted = false;
    this._patrolRestAnimation = null;
    this._patrolRestRemaining = 0;
    this.idleRemaining = randomBetween(this.horseConfig.idleMinSeconds, this.horseConfig.idleMaxSeconds);
    this.idleAnimationRemaining = randomBetween(4, 7);
    this._wasTravelling = false;
    this._makeActions(animations);
    this.mixer.addEventListener('finished', ({ action }) => {
      for (const [name, candidate] of this.actions) {
        if (candidate === action) this._finishedAnimations.add(name);
      }
    });
    this._play('Idle', this.horseConfig.idleCrossfade, true);
  }

  _makeActions(clips) {
    const allowed = new Set([
      'Attack_Headbutt', 'Attack_Kick', 'Death', 'Eating', 'Gallop', 'Gallop_Jump',
      'Idle', 'Idle_2', 'Idle_Headlow', 'Idle_HitReact_Left', 'Idle_HitReact_Right',
      'Jump_toIdle', 'Walk',
    ]);
    for (const clip of clips || []) {
      if (!allowed.has(clip.name)) continue;
      this.actions.set(clip.name, this.mixer.clipAction(clip));
    }
  }

  _play(name, fade = 0.2, repeat = true, timeScale = 1) {
    const next = this.actions.get(name);
    if (!next) return false;
    if (this.currentAnimation === name) {
      next.timeScale = timeScale;
      return true;
    }
    const previous = this.actions.get(this.currentAnimation);
    if (this.currentAnimation === 'Walk' && previous) {
      this._walkResume = { time: previous.time, at: this.mixer.time };
    }
    next.reset();
    if (name === 'Walk' && this._walkResume && this.mixer.time - this._walkResume.at < 0.35) {
      next.time = this._walkResume.time;
    }
    this._finishedAnimations.delete(name);
    next.enabled = true;
    next.clampWhenFinished = !repeat;
    next.setLoop(repeat ? LoopRepeat : LoopOnce, repeat ? Infinity : 1);
    next.timeScale = timeScale;
    next.play();
    if (previous) previous.crossFadeTo(next, Math.max(0, fade), false);
    else next.fadeIn(Math.max(0, fade));
    this.currentAnimation = name;
    return true;
  }

  initializeGrounding() { super.initializeGrounding(); }

  /** Brief horizontal, center-of-mass laser knockback without impact torque. */
  applyLaserKnockback(direction, speed) {
    if (!this.body?.isValid?.() || this.hasSustainedExternalForce()) return false;
    const mass = Math.max(0.1, Number(this.body.mass?.()) || 1);
    this.body.applyImpulse({ x: direction.x * speed * mass, y: 0,
      z: direction.z * speed * mass }, true);
    this.body.setAngvel?.({ x: 0, y: 0, z: 0 }, true);
    this.restoreUprightBodyOrientation();
    this._laserKnockbackRemaining = 0.2;
    return true;
  }

  _steerAndMove(dt) {
    if ((this._laserKnockbackRemaining ?? 0) > 0 && !this.externalForceActive) {
      this._laserKnockbackRemaining = Math.max(0, this._laserKnockbackRemaining - dt);
      const velocity = this.body.linvel();
      this.motorVelocity = { x: velocity.x, z: velocity.z };
      this.body.setAngvel?.({ x: 0, y: 0, z: 0 }, true);
      this.restoreUprightBodyOrientation();
      return;
    }
    this._laserKnockbackRemaining = 0;
    super._steerAndMove(dt);
  }

  beforePhysics(dt) {
    if (!this.chaseEnabled) {
      this._cancelPursuit();
      this.config.walkSpeed = this.patrolSpeed;
    } else {
      this.detection?.update(dt, this.gameObject?._physicsInfo?.collider);
      this._updatePursuit(dt);
      this.config.walkSpeed = this.pursuitMode === 'CHASE' && this.chaseGait === 'GALLOP'
        ? this.chaseSpeed : this.patrolSpeed;
      if (this.pursuitMode === 'CHASE' || this.pursuitMode === 'SEARCH') {
        this._updatePursuitBlocked(dt);
        return;
      }
    }
    if (this.studentWaypointSystem) {
      this.studentWaypointRetryElapsed += dt;
      this._updateWaypointPatrol();
      if (this.destination) this.movementElapsed += dt;
      return;
    }
    if (this.destination) this.movementElapsed += dt;
    if (!this.externalForceActive && this.grounded && this.destination && this.desiredMovementSpeed > 0.7
      && this.movementElapsed > 0.3 && this.actualHorizontalSpeed < 0.24) {
      this.blockedElapsed += dt;
      if (this.blockedElapsed >= this.horseConfig.blockedTimeout) {
        this.destination = null;
        this.route = null;
        this.routeIndex = 0;
        this.blockedElapsed = 0;
        this.idleRemaining = randomBetween(this.horseConfig.idleMinSeconds, this.horseConfig.idleMaxSeconds);
      }
    } else if (this.actualHorizontalSpeed > 0.45) this.blockedElapsed = 0;

    if (this.externalForceActive || !this.grounded || this.landingElapsed > 0) return;
    if (this.destination) {
      this._wasTravelling = true;
      return;
    }
    if (this._wasTravelling) {
      this._wasTravelling = false;
      this.idleRemaining = randomBetween(this.horseConfig.idleMinSeconds, this.horseConfig.idleMaxSeconds);
      this.idleAnimationRemaining = randomBetween(4, 7);
    }
    this.idleRemaining -= dt;
    if (this.idleRemaining <= 0 && this.wanderEnabled && this.horseConfig.wanderRadius > 0) this._chooseWanderDestination();
  }

  _cancelPursuit() {
    if (this.pursuitMode !== 'IDLE') {
      this.pursuitMode = 'IDLE';
      this.searchElapsed = 0;
      this.pursuitTarget = null;
      this.pursuitHolding = false;
      this.pursuitCandidateIndex = 0;
      this.pursuitRouteRetryElapsed = Infinity;
      this.destination = null;
      this.route = null;
    }
  }

  _reachableNear(center, preferredDistance, angle = 0, attemptCount = 8) {
    const nav = this.navigation;
    const points = [];
    if (!nav?.getNearbyPoints || !nav?.findPath) {
      for (let attempt = 0; attempt < attemptCount; attempt++) {
        const theta = angle + attempt * Math.PI / 4;
        const radius = preferredDistance + (attempt % 2) * 0.45;
        const candidate = new THREE.Vector3(center.x + Math.sin(theta) * radius, center.y,
          center.z + Math.cos(theta) * radius);
        const ground = this.sampleGround(candidate);
        if (!ground || Math.abs(ground.delta) > this.config.maxStepHeight) continue;
        candidate.y += ground.delta;
        if (this._directPathClear(this.position, candidate) && this._clearAt(candidate.x, candidate.y, candidate.z)) {
          return { position: candidate, route: [this.position.clone(), candidate.clone()] };
        }
      }
      return null;
    }
    for (let attempt = 0; attempt < attemptCount; attempt++) {
      const theta = angle + attempt * Math.PI / 4;
      const radius = preferredDistance + (attempt % 2) * 0.45;
      const candidate = new THREE.Vector3(center.x + Math.sin(theta) * radius,
        center.y, center.z + Math.cos(theta) * radius);
      const surfaces = nav?.getNearbyPoints?.(candidate, {
        maxVerticalDistance: this.horseConfig.navMaxVerticalDistance,
        maxHorizontalDistance: this.horseConfig.navProjectionDistance,
        limit: 1,
      }) ?? [];
      for (const surface of surfaces) {
        const route = nav?.findPath?.(this.position, surface.position);
        if (route?.length && !route.selectedDropLinks?.length
          && nav?.isRouteNavigable?.(route) !== false && this._routeHasClearance(route)) {
          points.push({ position: surface.position, route });
        }
      }
    }
    points.sort((a, b) => a.position.distanceToSquared(this.position) - b.position.distanceToSquared(this.position));
    return points[0] ?? null;
  }

  _updatePursuit(dt) {
    this.pursuitRouteRetryElapsed += dt;
    const detected = this.detection?.detectionState === DRONE_DETECTION_STATES.DETECTED;
    const player = this.engine?.findPlayer?.() ?? this.engine?.player;
    const playerPosition = this._playerPosition(player);
    const enteredChase = detected && this.pursuitMode !== 'CHASE' && this.pursuitMode !== 'SEARCH';
    if (enteredChase) {
      this.pursuitMode = 'CHASE';
      this.searchElapsed = 0;
      this.lostVisibilityElapsed = 0;
      this.visibilityCheckElapsed = 0;
    }

    if (this.pursuitMode === 'CHASE' || this.pursuitMode === 'SEARCH') {
      this.visibilityCheckElapsed += dt;
      if (this.visibilityCheckElapsed >= STUDENT_DRONE_CHASE_CONFIG.targetVisibilityCheckSeconds) {
        this.visibilityCheckElapsed = 0;
        const activeVisibility = this.detection?.checkTargetVisibility?.({
          range: this.horseConfig.detectionRange * STUDENT_DRONE_CHASE_CONFIG.chaseRangeMultiplier,
          horizontalFOV: 360,
          verticalFOV: Math.min(120, this.horseConfig.detectionVerticalFOV * 2),
        }, this.gameObject?._physicsInfo?.collider, player);
        this.targetVisible = activeVisibility ?? detected;
      }
      if (this.targetVisible) this.lostVisibilityElapsed = 0;
      else this.lostVisibilityElapsed += dt;
    }

    if (this.pursuitMode === 'SEARCH' && this.targetVisible) {
      this.pursuitMode = 'CHASE';
      this.lostVisibilityElapsed = 0;
      this.searchElapsed = 0;
      this.destination = null;
      this.route = null;
      this.routeRefreshElapsed = Infinity;
    } else if (this.pursuitMode === 'CHASE'
      && this.lostVisibilityElapsed >= this.horseConfig.chaseLostGraceSeconds) {
      this.pursuitMode = 'SEARCH';
      this.searchElapsed = 0;
      this.destination = null;
      this.route = null;
      this.routeRefreshElapsed = Infinity;
    }

    const lastKnown = this.detection?.lastKnownPlayerPosition;
    // Match Drone tracking: for the configured grace period, chase the live
    // Player position even when the expanded visibility probe is currently false.
    const chaseTarget = this.pursuitMode === 'CHASE'
      && this.lostVisibilityElapsed < this.horseConfig.chaseLostGraceSeconds
      ? (playerPosition ?? lastKnown) : lastKnown;
    if (this.pursuitMode === 'CHASE' && chaseTarget) {
      this.routeRefreshElapsed += dt;
      const distance = Math.hypot(chaseTarget.x - this.position.x, chaseTarget.z - this.position.z);
      if (this.chaseGait === 'GALLOP') {
        if (distance <= this.horseConfig.gallopExitDistance) this.chaseGait = 'WALK';
      } else if (distance >= this.horseConfig.gallopEnterDistance) this.chaseGait = 'GALLOP';
      if (this.pursuitHolding && distance <= this.horseConfig.chaseResumeDistance) {
        this._faceHeldPlayer(chaseTarget, dt);
        this.destination = null;
        this.route = null;
        return;
      }
      if (distance <= this.horseConfig.chaseStoppingDistance) {
        this.pursuitHolding = true;
        this._faceHeldPlayer(chaseTarget, dt);
        this.destination = null;
        this.route = null;
        this.pursuitTarget = chaseTarget.clone();
        return;
      }
      if (!this.destination && distance <= this.horseConfig.chaseResumeDistance) {
        this.pursuitHolding = true;
        this._faceHeldPlayer(chaseTarget, dt);
        return;
      }
      this.pursuitHolding = false;
      const targetMoved = this.pursuitTarget?.distanceTo(chaseTarget) > 1.25;
      if ((!this.destination || targetMoved)
        && this.pursuitRouteRetryElapsed >= this.horseConfig.chaseRouteRequestInterval) {
        this.pursuitRouteRetryElapsed = 0;
        this.routeRefreshElapsed = 0;
        const slotAngle = (Number(this.root.userData.studentHorseSlot) || 0) * 2.4
          + this.pursuitCandidateIndex * Math.PI / 4;
        const reachable = this._reachableNear(chaseTarget,
          this.horseConfig.chaseStoppingDistance, slotAngle, 1);
        if (reachable) {
          this.setDestination(reachable.position, reachable.route);
          this.pursuitTarget = chaseTarget.clone();
          this.pursuitCandidateIndex = 0;
        } else {
          this.pursuitTarget = chaseTarget.clone();
          this.pursuitCandidateIndex = (this.pursuitCandidateIndex + 1) % 8;
        }
      }
      return;
    }
    if (this.pursuitMode === 'SEARCH') {
      this.searchElapsed += dt;
      if (this.searchElapsed >= this.horseConfig.searchDurationSeconds) {
        this.pursuitMode = 'IDLE';
        this.destination = null;
        this.route = null;
        return;
      }
      this.routeRefreshElapsed += dt;
      if (lastKnown && (!this.destination || this.routeRefreshElapsed >= 2.5)
        && this.pursuitRouteRetryElapsed >= this.horseConfig.chaseRouteRequestInterval) {
        this.pursuitRouteRetryElapsed = 0;
        this.routeRefreshElapsed = 0;
        const angle = Math.random() * Math.PI * 2;
        const radius = Math.random() * this.horseConfig.searchRadius;
        const center = lastKnown.clone().add(new THREE.Vector3(Math.sin(angle) * radius, 0, Math.cos(angle) * radius));
        const reachable = this._reachableNear(center, 0.4, angle);
        if (reachable) this.setDestination(reachable.position, reachable.route);
      }
    }
  }

  _updatePursuitBlocked(dt) {
    if (!this.destination || this.externalForceActive || !this.grounded
      || this.landingElapsed > 0) return;
    this.movementElapsed += dt;
    if (this.desiredMovementSpeed > 0.7 && this.movementElapsed > 0.3
      && this.actualHorizontalSpeed < 0.24) {
      this.blockedElapsed += dt;
      if (this.blockedElapsed >= this.horseConfig.blockedTimeout) {
        this.destination = null;
        this.route = null;
        this.routeIndex = 0;
        this.blockedElapsed = 0;
      }
    } else if (this.actualHorizontalSpeed > 0.45) this.blockedElapsed = 0;
  }

  _playerPosition(player) {
    const position = player?.position ?? player?.getPlayerPosition?.();
    if (!position) return null;
    if (Array.isArray(position)) return new THREE.Vector3(position[0], position[1], position[2]);
    return position.isVector3 ? position : new THREE.Vector3(position.x, position.y, position.z);
  }

  _faceHeldPlayer(target, dt) {
    const desired = Math.atan2(target.x - this.position.x, target.z - this.position.z);
    const difference = THREE.MathUtils.euclideanModulo(desired - this.actualHeading + Math.PI, Math.PI * 2) - Math.PI;
    const heading = this.actualHeading + clamp(difference,
      -this.config.turnSpeed * dt, this.config.turnSpeed * dt);
    const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), heading);
    this.body.setRotation({ x: rotation.x, y: rotation.y, z: rotation.z, w: rotation.w }, true);
    this.actualHeading = heading;
  }

  setWanderRange(value) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      throw new TypeError('Horse range must be a finite number that is 0 or greater.');
    }
    this.horseConfig.wanderRadius = value;
    if (!this.studentWaypointSystem && this.pursuitMode === 'IDLE' && this.destination
      && (value === 0 || Math.hypot(this.destination.x - this.spawnPosition.x,
        this.destination.z - this.spawnPosition.z) > value)) this._clearWanderRoute();
  }

  _clearWanderRoute() {
    this.destination = null;
    this.route = null;
    this.routeIndex = 0;
    this.blockedElapsed = 0;
    this.movementElapsed = 0;
    this._wasTravelling = false;
    this.idleRemaining = randomBetween(this.horseConfig.idleMinSeconds, this.horseConfig.idleMaxSeconds);
  }

  wander(resetOrigin = false) {
    if (typeof resetOrigin !== 'boolean') throw new TypeError('wander() accepts one optional true or false value.');
    if (resetOrigin && this.grounded && !this.externalForceActive && this.landingElapsed <= 0) {
      this.spawnPosition.copy(this.position);
    }
    const wasWaypoint = Boolean(this.studentWaypointSystem);
    this.studentWaypointSystem = null;
    this.studentWaypointTargetId = null;
    this.studentWaypointAttemptedTargetId = null;
    this.patrolIdleScheduler?.dispose();
    this.patrolIdleScheduler = null;
    this._patrolRestAnimation = null;
    this._patrolRestRemaining = 0;
    this.wanderEnabled = true;
    if (this.pursuitMode === 'IDLE' && (wasWaypoint || resetOrigin || !this.destination)) this._clearWanderRoute();
    this.idleAnimationRemaining = randomBetween(4, 7);
  }

  setWanderMode(enabled) {
    if (typeof enabled !== 'boolean') throw new TypeError('Horse wander mode must be true or false.');
    if (enabled) this.wander();
    else {
      this.wanderEnabled = false;
      if (!this.studentWaypointSystem && this.pursuitMode === 'IDLE') this._clearWanderRoute();
    }
  }

  followWaypoint(system, idleFrequency = 0) {
    this.setPatrolIdleFrequency(idleFrequency);
    this.studentWaypointSystem = system;
    this.studentWaypointRevision = system.revision;
    this.studentWaypointIndex = 0;
    this.studentWaypointTargetId = null;
    this.studentWaypointAttemptedTargetId = null;
    this.studentWaypointRetryElapsed = 1;
    this.studentWaypointCompleted = false;
    // Waypoint assignment owns locomotion from this point. The general
    // wander/rest clocks are irrelevant until the assignment is cancelled.
    this.idleRemaining = Infinity;
    this.idleAnimationRemaining = Infinity;
    this._wasTravelling = false;
    this._patrolRestAnimation = null;
    this._patrolRestRemaining = 0;
    this.destination = null;
    this.route = null;
    this.routeIndex = 0;
    this.blockedElapsed = 0;
    this.movementElapsed = 0;
    return true;
  }

  _updateWaypointPatrol() {
    const system = this.studentWaypointSystem;
    if (!system || system.destroyed) {
      this.studentWaypointSystem = null;
      this.studentWaypointTargetId = null;
      this.studentWaypointAttemptedTargetId = null;
      this.patrolIdleScheduler?.dispose();
      this.patrolIdleScheduler = null;
      this.idleRemaining = randomBetween(this.horseConfig.idleMinSeconds, this.horseConfig.idleMaxSeconds);
      this.idleAnimationRemaining = randomBetween(4, 7);
      return;
    }
    if (system.revision !== this.studentWaypointRevision) {
      this.studentWaypointRevision = system.revision;
      this.studentWaypointIndex = system.count ? Math.min(this.studentWaypointIndex, system.count - 1) : 0;
      this.studentWaypointTargetId = null;
      this.destination = null;
      this.route = null;
      this.studentWaypointCompleted = false;
    }
    const points = system.points;
    if (!points.length || this.studentWaypointCompleted) { this.destination = null; this.route = null; return; }
    this.studentWaypointIndex = Math.min(this.studentWaypointIndex, points.length - 1);
    let point = points[this.studentWaypointIndex];
    if (!point?.valid || !point.resolvedPosition) { this.destination = null; this.route = null; return; }
    if (this.studentWaypointTargetId === point.id && !this.destination) {
      const reached = Math.hypot(point.resolvedPosition.x - this.position.x,
        point.resolvedPosition.z - this.position.z) <= this.config.arrivalTolerance + 0.15;
      if (!reached) this.studentWaypointTargetId = null;
      else {
        if (points.length === 1 || (!system.loop && this.studentWaypointIndex >= points.length - 1)) {
          this.studentWaypointCompleted = true;
          return;
        }
        this.studentWaypointIndex = (this.studentWaypointIndex + 1) % points.length;
        this.studentWaypointTargetId = null;
        this.studentWaypointAttemptedTargetId = null;
        point = points[this.studentWaypointIndex];
      }
    }
    if (this.destination || !point?.valid || !point.resolvedPosition) return;
    if (this.studentWaypointAttemptedTargetId === point.id && this.studentWaypointRetryElapsed < 1) return;
    this.studentWaypointAttemptedTargetId = point.id;
    this.studentWaypointRetryElapsed = 0;
    const target = point.resolvedPosition;
    let route = this.navigation?.findPath?.(this.position, target);
    if (route?.length && route.selectedDropLinks?.length) route = null;
    if (route?.length && this.navigation?.isRouteNavigable?.(route) === false) route = null;
    if (route?.length && !this._routeHasClearance(route, { ignoreFixed: true })) route = null;
    if (!route?.length) {
      if (this.navigation?.findPath) return;
      if (!this._directPathClear(this.position, target)) return;
      route = [this.position.clone(), target.clone()];
    }
    this.studentWaypointTargetId = point.id;
    this.setDestination(target, route);
  }

  _chooseWanderDestination() {
    if (!this.wanderEnabled || this.horseConfig.wanderRadius <= 0) return false;
    const current = this.position;
    const nav = this.navigation;
    for (let attempt = 0; attempt < this.horseConfig.destinationAttempts; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = randomBetween(Math.min(2.2, this.horseConfig.wanderRadius), this.horseConfig.wanderRadius);
      const candidate = new THREE.Vector3(
        this.spawnPosition.x + Math.cos(angle) * radius,
        current.y,
        this.spawnPosition.z + Math.sin(angle) * radius,
      );
      if (nav?.getNearbyPoints && nav?.findPath) {
        const surfaces = nav.getNearbyPoints(candidate, {
          maxVerticalDistance: this.horseConfig.navMaxVerticalDistance,
          maxHorizontalDistance: this.horseConfig.navProjectionDistance,
          limit: 8,
        });
        for (const surface of surfaces) {
          const destination = surface.position;
          if (Math.hypot(destination.x - this.spawnPosition.x, destination.z - this.spawnPosition.z) > this.horseConfig.wanderRadius + 1e-6) continue;
          const route = nav.findPath(current, destination);
          if (!route?.length || route.selectedDropLinks?.length || !this._routeHasClearance(route)) continue;
          this.setDestination(destination, route);
          return true;
        }
      } else {
        const ground = this.sampleGround(candidate);
        if (!ground || Math.abs(ground.delta) > 0.25) continue;
        candidate.y += ground.delta;
        if (!this._directPathClear(current, candidate)) continue;
        this.setDestination(candidate, [current.clone(), candidate]);
        return true;
      }
    }
    this.idleRemaining = randomBetween(this.horseConfig.idleMinSeconds, this.horseConfig.idleMaxSeconds);
    return false;
  }

  _directPathClear(start, target) {
    const RAPIER = this.physics.RAPIER;
    const delta = new THREE.Vector3(target.x - start.x, 0, target.z - start.z);
    const distance = delta.length();
    if (distance < 0.1) return false;
    const ray = new RAPIER.Ray({ x: start.x, y: start.y + 0.58, z: start.z },
      { x: delta.x / distance, y: 0, z: delta.z / distance });
    const hit = this.physics.world.castRay(ray, distance, true,
      RAPIER.QueryFilterFlags?.EXCLUDE_SENSORS, GROUND_NPC_COLLISION_GROUPS, undefined, this.body);
    return !hit;
  }

  _routeHasClearance(route, { ignoreFixed = true } = {}) {
    if (!route?.length) return false;
    const samples = [route[0]];
    for (let index = 1; index < route.length; index++) {
      const from = route[index - 1], to = route[index];
      const divisions = Math.max(1, Math.ceil(from.distanceTo(to) / 1.25));
      for (let step = 1; step <= divisions; step++) samples.push(from.clone().lerp(to, step / divisions));
    }
    // A NavMesh route already validates fixed level geometry. Its smoothed
    // samples can intersect the side faces of the physical stair boxes even
    // though the ground controller can step across them. Keep this extra
    // shape-clearance pass for moving props and NPCs.
    return samples.every(point => this._clearAt(point.x, point.y, point.z, this.actualHeading,
      { ignoreFixed, ignoreCharacters: true }));
  }

  setMovementDestination(position) {
    const nav = this.navigation;
    const destination = position?.isVector3 ? position.clone() : new THREE.Vector3(position.x, position.y, position.z);
    if (nav?.getNearbyPoints && nav?.findPath) {
      const projected = nav.getNearbyPoints(destination, {
        maxVerticalDistance: this.horseConfig.navMaxVerticalDistance,
        maxHorizontalDistance: this.horseConfig.navProjectionDistance,
        limit: 8,
      });
      for (const candidate of projected) {
        const route = nav.findPath(this.position, candidate.position);
        if (!route?.length || route.selectedDropLinks?.length) continue;
        this.idleRemaining = Infinity;
        return this.setDestination(candidate.position, route);
      }
      throw new Error('The Horse destination is not reachable on the active NavMesh.');
    }
    const ground = this.sampleGround(destination);
    if (!ground) {
      throw new Error('The Horse destination does not have a safe ground surface.');
    }
    destination.y += ground.delta;
    if (!this._clearAt(destination.x, destination.y, destination.z)) {
      throw new Error('The Horse destination overlaps an obstacle.');
    }
    this.idleRemaining = Infinity;
    return this.setDestination(destination, [this.position.clone(), destination]);
  }

  update(dt) {
    const previousDestination = this.destination;
    const previousState = this.state;
    const wasPatrolIdle = this.patrolIdleActive;
    super.update(dt);
    if ((wasPatrolIdle && !this.patrolIdleActive)
      || (!this.patrolIdleActive && (this.externalForceActive || !this.grounded || this.landingElapsed > 0))) {
      this._patrolRestAnimation = null;
      this._patrolRestRemaining = 0;
    }

    if (previousDestination && !this.destination) {
      this._wasTravelling = false;
      this.idleRemaining = randomBetween(this.horseConfig.idleMinSeconds, this.horseConfig.idleMaxSeconds);
    }
    const readyForRecovery = this.isReadyForUprightRecovery();
    if (this._uprightAnimationRecovery && !readyForRecovery) {
      this._cancelUprightAnimationRecovery();
    }
    if (readyForRecovery && !this._uprightAnimationRecovery && this._needsUprightRecovery()) {
      this._beginUprightAnimationRecovery();
    }
    this._selectAnimation(dt, previousState);
  }

  _needsUprightRecovery() {
    const tiltedBody = Math.abs(this.body.rotation().x) > 1e-4 || Math.abs(this.body.rotation().z) > 1e-4;
    const tiltedRoot = Math.abs(this.root.quaternion.x) > 1e-4 || Math.abs(this.root.quaternion.z) > 1e-4;
    const reactionName = /^(Idle_HitReact_|Gallop_Jump$|Jump_toIdle$)/.test(this.currentAnimation || '');
    const retainedPose = ['Idle_HitReact_Left', 'Idle_HitReact_Right', 'Gallop_Jump', 'Jump_toIdle']
      .some(name => {
        const action = this.actions.get(name);
        return action?.enabled && action.getEffectiveWeight() > 0.02
          && (action.isRunning() || action.paused && action.clampWhenFinished);
      });
    return this.externalForceActive || this.landingElapsed > 0 || tiltedBody || tiltedRoot
      || reactionName || retainedPose;
  }

  _beginUprightAnimationRecovery() {
    const velocity = this.body.linvel();
    this.restoreUprightBodyOrientation();
    this.externalForceActive = false;
    this.recoveryElapsed = 0;
    this.stableElapsed = 0;
    this.landingElapsed = 0;
    this.motorVelocity = { x: velocity.x, z: velocity.z };
    this.state = this.destination ? 'WALKING' : 'IDLE';
    this._hitReactionConsumed = false;

    const targetName = this.destination ? 'Walk' : 'Idle';
    const target = this.actions.get(targetName);
    const transition = this.config.uprightRecoveryTransitionSeconds;
    for (const [name, action] of this.actions) {
      if (name !== targetName && action.enabled) action.fadeOut(transition);
    }
    if (target) {
      target.stop();
      target.reset();
      target.enabled = true;
      target.paused = false;
      target.clampWhenFinished = false;
      target.setLoop(LoopRepeat, Infinity);
      target.play();
      target.fadeIn(transition);
      this.currentAnimation = targetName;
    }
    this._uprightAnimationRecovery = { elapsed: 0, duration: transition, targetName };
  }

  _cancelUprightAnimationRecovery() {
    for (const action of this.actions.values()) action.stopFading();
    this._uprightAnimationRecovery = null;
  }

  _advanceUprightAnimationRecovery(dt) {
    const recovery = this._uprightAnimationRecovery;
    if (!recovery) return false;
    recovery.elapsed += dt;
    if (recovery.elapsed >= recovery.duration) {
      const target = this.actions.get(recovery.targetName);
      for (const [name, action] of this.actions) {
        if (name === recovery.targetName) continue;
        action.stop();
        action.enabled = false;
        this._finishedAnimations.delete(name);
      }
      if (target) {
        target.stopFading();
        target.enabled = true;
        target.setEffectiveWeight(1);
      }
      this._uprightAnimationRecovery = null;
    }
    return true;
  }

  _shouldPlayLocomotion(dt) {
    const active = this.currentAnimation === 'Walk' || this.currentAnimation === 'Gallop';
    const turning = this.state === 'TURNING' && Boolean(this.destination);
    const moving = ['WALKING', 'TURNING', 'RUNNING'].includes(this.state)
      && this.actualHorizontalSpeed > (active ? this.horseConfig.locomotionStopSpeed : this.horseConfig.locomotionStartSpeed);
    if (turning || moving) {
      this._locomotionStopElapsed = 0;
      return true;
    }
    this._locomotionStopElapsed += dt;
    return active && Boolean(this.destination)
      && this._locomotionStopElapsed < this.horseConfig.locomotionStopDelay;
  }

  _selectAnimation(dt, previousState) {
    if (this._uprightAnimationRecovery) {
      this._advanceUprightAnimationRecovery(dt);
      this.mixer.update(dt);
      return;
    }
    if (!this.externalForceActive && this.state !== 'RECOVERING') {
      this._hitReactionConsumed = false;
    }
    if (!this.grounded) {
      if (!this._airborneAnimationActive) {
        this._airborneAnimationActive = true;
        this._play('Gallop_Jump', 0.18, false, 1);
      } else if (this.currentAnimation === 'Gallop_Jump'
        && this._finishedAnimations.has('Gallop_Jump')) {
        this._play('Idle', 0.18, true, 1);
      } else if (this.currentAnimation !== 'Gallop_Jump' && this.currentAnimation !== 'Idle') {
        this._play('Idle', 0.18, true, 1);
      }
      this.mixer.update(dt);
      this._previousState = this.state;
      return;
    }
    if (!this.externalForceActive && !this.sustainedExternalForce) this._airborneAnimationActive = false;
    if (this.patrolIdleActive) {
      this._updatePatrolRestAnimation(dt);
      this.mixer.update(dt);
      this._previousState = this.state;
      return;
    }
    if (this.state === 'LANDING') {
      this._play('Jump_toIdle', 0.18, false, 1.45);
      this.mixer.update(dt);
      this._previousState = this.state;
      return;
    }

    const hitNames = ['Idle_HitReact_Left', 'Idle_HitReact_Right'];
    const currentHitReaction = hitNames.includes(this.currentAnimation)
      && !this._finishedAnimations.has(this.currentAnimation);
    const showHitReaction = this.state === 'RECOVERING' && this.grounded
      && this.actualHorizontalSpeed > 1.2 && !this._hitReactionConsumed
      && this.actions.has('Idle_HitReact_Left');
    if (showHitReaction) {
      const name = Math.sin(this.actualHeading) * this.lastLinearVelocity.z
        - Math.cos(this.actualHeading) * this.lastLinearVelocity.x > 0
        ? 'Idle_HitReact_Left' : 'Idle_HitReact_Right';
      this._play(name, 0.12, false, 1);
      this._hitReactionConsumed = true;
    } else if (this.externalForceActive || this.state === 'RECOVERING') {
      // Keep the pose responsive while Rapier alone owns the Horse's motion.
      if (!currentHitReaction) this._play('Idle', 0.2, true, 1);
    } else if (this._shouldPlayLocomotion(dt)) {
      // Visual gait follows measured movement, independently of pursuit decisions.
      const gallopThreshold = this.currentAnimation === 'Gallop'
        ? this.horseConfig.gallopAnimationExitSpeed
        : this.horseConfig.gallopAnimationEnterSpeed;
      const galloping = this.actions.has('Gallop')
        && this.actualHorizontalSpeed >= gallopThreshold;
      if (galloping) {
        this._playLocomotion('Gallop', dt, this.horseConfig.gallopAnimationReferenceSpeed,
          this.horseConfig.gallopAnimationMinSpeed, this.horseConfig.gallopAnimationMaxSpeed);
      } else {
        this._playLocomotion('Walk', dt, this.horseConfig.walkAnimationReferenceSpeed,
          this.horseConfig.walkAnimationMinSpeed, this.horseConfig.walkAnimationMaxSpeed);
      }
    } else if (this.studentWaypointSystem) {
      // A missing route can leave the Horse stationary while it retries. Keep
      // that state visually neutral; grazing belongs to autonomous resting or
      // an explicitly scheduled patrol rest, never a route retry.
      this._play('Idle', 0.25, true, 1);
    } else {
      if (!this.destination) {
        this.idleAnimationRemaining -= dt;
        const isRestingAnimation = ['Idle', 'Idle_2', 'Idle_Headlow', 'Eating'].includes(this.currentAnimation);
        if (this.idleAnimationRemaining <= 0 || !isRestingAnimation) {
          const variants = ['Idle', 'Idle_2', 'Idle_Headlow', 'Eating'];
          const name = variants[Math.floor(Math.random() * variants.length)];
          this._play(name, 0.25, true, 1);
          this.idleAnimationRemaining = name === 'Eating' ? 6 : randomBetween(4, 7);
        }
      } else this._play('Idle', 0.25, true, 1);
    }
    this.mixer.update(dt);
    this._previousState = previousState;
  }

  _playLocomotion(name, dt, referenceSpeed, minimum, maximum) {
    const desired = name === 'Walk' && this.state === 'TURNING'
      && this.actualHorizontalSpeed < this.horseConfig.locomotionStartSpeed
      ? this.horseConfig.turnAnimationSpeed
      : clamp(this.actualHorizontalSpeed / Math.max(0.1, referenceSpeed), minimum, maximum);
    const alpha = 1 - Math.exp(-Math.max(0, dt) / Math.max(0.01, 1 / this.horseConfig.animationSpeedSmoothing));
    this.animationPlaybackSpeed += (desired - this.animationPlaybackSpeed) * alpha;
    this._play(name, this.horseConfig.walkCrossfade, true, this.animationPlaybackSpeed);
  }

  _updatePatrolRestAnimation(dt) {
    const resting = ['Idle', 'Idle_2', 'Idle_Headlow', 'Eating'].filter(name => this.actions.has(name));
    if (!resting.length) return;
    if (!this._patrolRestAnimation || !resting.includes(this._patrolRestAnimation)) {
      this._patrolRestAnimation = resting[Math.floor(Math.random() * resting.length)];
      this._patrolRestRemaining = randomBetween(4, 8);
      this._play(this._patrolRestAnimation, this.horseConfig.idleCrossfade, true);
      return;
    }
    this._patrolRestRemaining -= dt;
    if (this._patrolRestRemaining <= 0 && resting.length > 1) {
      const alternatives = resting.filter(name => name !== this._patrolRestAnimation);
      this._patrolRestAnimation = alternatives[Math.floor(Math.random() * alternatives.length)];
      this._patrolRestRemaining = randomBetween(4, 8);
      this._play(this._patrolRestAnimation, this.horseConfig.idleCrossfade, true);
    }
  }

  setColliderVisible(visible) {
    if (visible && !this._colliderVisual) {
      const dimensions = this.colliderDimensions;
      if (!dimensions?.parts?.length) return false;
      const group = new THREE.Group();
      group.name = 'HorseColliderDiagnostic';
      for (const part of dimensions.parts) {
        const geometry = part.type === 'ball'
          ? new THREE.SphereGeometry(part.radius, 12, 8)
          : new THREE.BoxGeometry(part.halfWidth * 2, part.halfHeight * 2, part.halfLength * 2);
        const visual = new THREE.Mesh(geometry,
          new THREE.MeshBasicMaterial({ color: 0x26d9ff, wireframe: true, depthTest: false, transparent: true, opacity: 0.8 }));
        visual.name = 'HorseColliderPartDiagnostic';
        visual.position.set(0, part.centerY, part.centerZ);
        visual.raycast = () => {};
        visual.castShadow = false;
        visual.receiveShadow = false;
        visual.renderOrder = 10001;
        group.add(visual);
      }
      this.root.add(group);
      this._colliderVisual = group;
    } else if (!visible && this._colliderVisual) {
      this._colliderVisual.traverse(child => {
        child.geometry?.dispose?.();
        child.material?.dispose?.();
      });
      this._colliderVisual.removeFromParent();
      this._colliderVisual = null;
    }
    return Boolean(this._colliderVisual);
  }

  getDiagnostics() {
    return {
      ...super.getDiagnostics(),
      currentAnimation: this.currentAnimation,
      animationActions: Object.fromEntries([...this.actions].map(([name, action]) => [name, {
        weight: action.getEffectiveWeight(), time: action.time,
        enabled: action.enabled, paused: action.paused,
        finished: this._finishedAnimations.has(name) || (action.clampWhenFinished && action.paused),
      }])),
      wanderOrigin: this.spawnPosition.toArray(),
      navigationAvailable: Boolean(this.navigation?.triangles?.length),
      colliderDimensions: this.colliderDimensions ? { ...this.colliderDimensions } : null,
      routeIndex: this.routeIndex,
      blockedElapsed: this.blockedElapsed,
      landingElapsed: this.landingElapsed,
    };
  }

  dispose() {
    super.dispose();
    this.setColliderVisible(false);
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
    this.actions.clear();
  }
}
