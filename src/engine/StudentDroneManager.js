import * as THREE from 'three';
import { DRONE_A_MODEL } from './droneConstants.js';
import { DroneController, resolveStudentDroneSpawn, STUDENT_DRONE_CHASE_CONFIG } from './DroneController.js';
import { configureImportedShadows } from './importedShadows.js';
import { resolveStudentObject } from '../api/studentTransforms.js';
import { STUDENT_NPC_LIMITS, getStudentNPCRegistry } from './StudentNPCRegistry.js';

export const STUDENT_DRONE_LIMIT = STUDENT_NPC_LIMITS.drone;

function vector(value, label) {
  let result;
  if (Array.isArray(value) && value.length >= 3) result = new THREE.Vector3(...value.slice(0, 3));
  else if (value && [value.x, value.y, value.z].every(Number.isFinite)) result = new THREE.Vector3(value.x, value.y, value.z);
  if (!result || ![result.x, result.y, result.z].every(Number.isFinite)) {
    throw new TypeError(`${label} must contain three finite numbers.`);
  }
  return result;
}

/** Owns only student-created instances; authored level Drones stay level-owned. */
export class StudentDroneManager {
  constructor(engine, { limit = STUDENT_DRONE_LIMIT } = {}) {
    this.engine = engine;
    this.limit = limit;
    this.npcRegistry = getStudentNPCRegistry(engine);
    this.instances = new Map();
    this.nextId = 1;
    this.disposed = false;
  }

  _cameraSpawn() {
    const camera = this.engine.camera;
    if (!camera) return (this.engine.player?.position?.clone?.() ?? new THREE.Vector3()).add(new THREE.Vector3(0, 0, 5));
    camera.updateMatrixWorld(true);
    const origin = camera.getWorldPosition(new THREE.Vector3());
    const direction = camera.getWorldDirection(new THREE.Vector3()).normalize();
    return origin.addScaledVector(direction, 5);
  }

  getCameraSpawnPosition() { return this._cameraSpawn(); }

  _resolveSpawn(intended, reservation) {
    const playerPosition = this.engine.player?.position;
    const offsets = [[0, 0, 0]];
    for (let ring = 1; ring <= 5; ring++) {
      const radius = 1.1 * ring;
      const count = ring * 8;
      for (let index = 0; index < count; index++) {
        const angle = index * Math.PI * 2 / count;
        offsets.push([Math.cos(angle) * radius, 0, Math.sin(angle) * radius]);
      }
    }
    const world = this.engine.physics?.world;
    const shape = this.engine.physics?.RAPIER?.ColliderDesc?.ball?.(0.45)?.shape;
    const rotation = { x: 0, y: 0, z: 0, w: 1 };
    for (const offset of offsets) {
      const candidate = intended.clone().add(new THREE.Vector3(...offset));
      if (playerPosition && candidate.distanceTo(playerPosition) < 1.1) continue;
      let blocked = false;
      if (world?.intersectionsWithShape && shape) {
        world.intersectionsWithShape(candidate, rotation, shape, collider => {
          if (!collider?.isSensor?.() && collider.handle !== this.engine.player?.collider?.handle) blocked = true;
          return !blocked;
        });
      }
      if (!blocked && !this.npcRegistry.isPositionReserved(candidate, 0.5, reservation)) {
        this.npcRegistry.setPendingPosition(reservation, candidate, 0.5);
        return candidate;
      }
    }
    throw new Error('There is no safe space to place this Drone near the requested position.');
  }

  create(options = {}) {
    if (this.disposed) throw new Error('Student Drones are unavailable because the game has been disposed.');
    if (!options || typeof options !== 'object' || Array.isArray(options)) throw new TypeError('createDrone() expects an options object.');
    if (!this.engine.models?.has?.(DRONE_A_MODEL)) throw new Error('DroneA is still loading or is unavailable. Try again after the level finishes loading.');

    const reservation = this.npcRegistry.reserve('drone', this.limit);
    try {
      return this._createReserved(options, reservation);
    } catch (error) {
      this.npcRegistry.release(reservation);
      throw error;
    }
  }

  _createReserved(options, reservation) {

    const id = this.nextId++;
    const intendedSpawn = options.position === undefined ? this._cameraSpawn() : vector(options.position, 'position');
    const behavior = {
      chase: false, attack: false, capture: false, range: 10,
      patrolSpeed: 2, chaseSpeed: 2 * STUDENT_DRONE_CHASE_CONFIG.speedMultiplier,
    };
    for (const key of ['chase', 'attack', 'capture']) {
      if (options[key] !== undefined) {
        if (typeof options[key] !== 'boolean') throw new TypeError(`Drone ${key} must be true or false.`);
        behavior[key] = options[key];
      }
    }
    if (options.range !== undefined) {
      if (typeof options.range !== 'number' || !Number.isFinite(options.range) || options.range < 0) throw new TypeError('Drone range must be a finite number that is 0 or greater.');
      behavior.range = options.range;
    }
    for (const key of ['patrolSpeed', 'chaseSpeed']) {
      if (options[key] !== undefined) {
        if (typeof options[key] !== 'number' || !Number.isFinite(options[key]) || options[key] < 0) {
          throw new TypeError(`Drone ${key} must be a finite number that is 0 or greater.`);
        }
        behavior[key] = options[key];
      }
    }

    const { root } = this.engine.models.clone(DRONE_A_MODEL);
    root.name = `StudentDroneA_${id}`;
    root.userData.studentCreatedDrone = true;
    root.position.copy(intendedSpawn);
    root.updateMatrixWorld(true);
    this.engine.scene.add(root);
    let resolved;
    let spawn;
    try {
      resolved = resolveStudentDroneSpawn(root, intendedSpawn, {
        physics: this.engine.physics,
        engine: this.engine,
      });
      spawn = this._resolveSpawn(resolved.position, reservation);
    } catch (error) {
      root.removeFromParent();
      throw error;
    }
    root.position.copy(spawn);
    root.updateMatrixWorld(true);
    configureImportedShadows(root, { scene: this.engine.scene });
    let controller;
    try {
      controller = new DroneController(root, {
        droneId: `StudentDroneA_${id}`,
        engine: this.engine,
        physics: this.engine.physics,
        navigationManager: this.engine.level?.navigation ?? this.engine.level?.navMesh ?? null,
        studentCreated: true,
        studentBehavior: behavior,
        config: {
          movementEnabled: false,
          navigationEnabled: false,
          // The initial height is preserved by spawn resolution, but an
          // unsupported Drone must still fall until DroneA finds a surface.
          groundDetectionEnabled: true,
          playerDetectionEnabled: true,
        },
      });
      if (resolved.snapped) {
        controller.virtualFeetWorld.set(spawn.x, resolved.groundElevation, spawn.z);
        controller.groundElevation = resolved.groundElevation;
        controller.groundSupported = true;
        controller._idleGroundPoint.y = resolved.groundElevation;
        const navPosition = controller.navigationManager?.getNearbyPoints?.(controller.virtualFeetWorld, {
          maxVerticalDistance: 2.5, maxHorizontalDistance: 0.75, limit: 1,
        })?.[0]?.position;
        if (navPosition) controller.setStudentWanderOrigin?.(navPosition);
      }
    } catch (error) {
      root.removeFromParent();
      throw error;
    }
    const record = { id, root, controller, behavior, spawn: spawn.clone(), state: 'ready' };
    this.instances.set(id, record);
    this.npcRegistry.commit(reservation, 'drone', root, spawn, 0.5);
    let destroyed = false;
    const manager = this;
    const handle = {};
    for (const key of ['chase', 'attack', 'capture', 'range', 'patrolSpeed', 'chaseSpeed']) {
      Object.defineProperty(handle, key, {
        enumerable: true,
        get: () => behavior[key],
        set(value) {
          if (key === 'range' || key === 'patrolSpeed' || key === 'chaseSpeed') {
            if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw new TypeError(`Drone ${key} must be a finite number that is 0 or greater.`);
          } else if (typeof value !== 'boolean') throw new TypeError(`Drone ${key} must be true or false.`);
          behavior[key] = value;
        },
      });
    }
    Object.defineProperties(handle, {
      id: { enumerable: true, value: id },
      movementMode: { enumerable: true, get: () => controller.studentConfiguredMovementMode === 'WAYPOINT' ? 'waypoint' : 'wander' },
      followWaypoint: { enumerable: true, value(system, idleFrequency = 0) {
        system = resolveStudentObject(system);
        const activeManager = manager.engine?.waypointManager;
        if (!system || system.destroyed || system.manager !== activeManager
          || !activeManager?.systems?.has?.(system)) {
          throw new TypeError('followWaypoint() needs an active waypoint system created with createWaypoint() in this level.');
        }
        controller.followStudentWaypoint(system, idleFrequency);
        return handle;
      } },
      wander: { enumerable: true, value(resetOrigin = false) {
        if (arguments.length > 1 || typeof resetOrigin !== 'boolean') {
          throw new TypeError('wander() accepts one optional true or false value.');
        }
        controller.wanderStudent(resetOrigin);
        return handle;
      } },
      destroy: { enumerable: true, value() { if (!destroyed) { destroyed = true; manager.destroy(id); } } },
    });
    record.handle = handle;
    return handle;
  }

  update(dt) {
    if (this.disposed) return;
    for (const { controller } of this.instances.values()) controller.update(dt);
  }

  destroy(id) {
    const record = this.instances.get(id);
    if (!record) return false;
    this.instances.delete(id);
    this.npcRegistry.unregister(record.root);
    record.controller.clear();
    record.root.removeFromParent();
    return true;
  }

  clear() { for (const id of [...this.instances.keys()]) this.destroy(id); }

  getEntries() { return [...this.instances.values()]; }

  getDiagnostics() {
    const player = this.engine.player?.position;
    return {
      count: this.instances.size, pending: 0, limit: this.limit,
      totalCount: this.npcRegistry.instances.size, totalLimit: this.npcRegistry.limits.total,
      activeControllerCount: [...this.instances.values()].filter(({ controller }) => controller.valid).length,
      drones: [...this.instances.values()].map(({ id, root, controller, behavior, spawn }) => ({
        id, spawn: spawn.toArray(), home: controller.studentWanderOrigin?.toArray?.() ?? spawn.toArray(), position: root.getWorldPosition(new THREE.Vector3()).toArray(),
        chase: behavior.chase, attack: behavior.attack, capture: behavior.capture, range: behavior.range,
        configuredPatrolSpeed: behavior.patrolSpeed,
        configuredChaseSpeed: behavior.chaseSpeed,
        assignedWaypointCount: controller.studentWaypointSystem?.count ?? controller.waypoints.length,
        configuredMovementMode: controller.studentConfiguredMovementMode === 'WAYPOINT' ? 'waypoint' : 'wander',
        activeBehavior: ['INJURED', 'SETTLED', 'RESTORING'].includes(controller.verticalState) ? 'physical recovery'
          : controller.verticalState === 'FALLING' ? 'falling'
          : controller.studentMode === 'CATCH' ? 'capture'
          : controller.studentMode === 'CHASE' ? 'chase'
          : controller.studentConfiguredMovementMode === 'WAYPOINT'
            ? (controller.studentWaypointRouteCompleted ? 'waypoint complete' : 'following waypoint')
            : controller.studentWanderActivity?.toLowerCase?.() ?? 'idle',
        assignedWaypointSystemId: controller.studentWaypointSystem?.id ?? null,
        waypointSystemRevision: controller.studentWaypointSystem?.revision ?? null,
        waypointLoop: controller.studentWaypointSystem?.loop ?? null,
        targetWaypointIndex: controller.studentWaypointSystem ? controller.studentWaypointIndex : null,
        lastCompletedWaypointIndex: controller.studentWaypointSystem ? controller.studentWaypointLastCompletedIndex : null,
        waypointRouteCompleted: controller.studentWaypointRouteCompleted,
        waypointNavigationDestination: controller.studentWaypointSystem?.points?.[controller.studentWaypointIndex]?.resolvedPosition?.toArray?.() ?? null,
        waypointRouteValid: Boolean(controller.studentWaypointRoute?.length),
        waypointRouteFailureReason: controller.studentWaypointRouteFailureReason,
        savedWaypointProgressDuringChase: controller.studentWaypointSavedProgress,
        pendingModeTransition: null,
        pendingWanderOriginReset: controller.studentPendingWanderOriginReset,
        wanderOriginInitialized: controller.studentWanderOriginInitialized,
        wanderOrigin: controller.studentWanderOrigin?.toArray?.() ?? null,
        wanderRange: behavior.range,
        horizontalDistanceFromWanderOrigin: controller.studentWanderOrigin
          ? Math.hypot(controller.virtualFeetWorld.x - controller.studentWanderOrigin.x,
            controller.virtualFeetWorld.z - controller.studentWanderOrigin.z) : null,
        insideWanderBoundary: controller.studentWanderOrigin
          ? Math.hypot(controller.virtualFeetWorld.x - controller.studentWanderOrigin.x,
            controller.virtualFeetWorld.z - controller.studentWanderOrigin.z) <= behavior.range + 0.05 : false,
        wanderDestination: controller.studentWanderDestination?.toArray?.() ?? null,
        wanderRouteValid: Boolean(controller.studentWanderRoute?.length),
        wanderRouteInsideBoundary: controller.studentWanderRoute
          ? controller._wanderRouteStaysInside(controller.studentWanderRoute, behavior.range,
            controller.studentWanderActivity === 'RETURN') : null,
        wanderActivityTimer: controller.studentWanderActivityElapsed,
        turnDirection: controller.studentWanderTurnSign,
        remainingTurnAngle: controller.studentWanderTurnRemaining,
        returnDestination: controller.studentReturnDestination?.toArray?.() ?? null,
        returnReason: controller.studentReturnReason,
        failedDestinationSelections: controller.studentWanderFailedSelections,
        behaviorState: controller.studentMode, controllerState: controller.state,
        chaseActive: behavior.chase && controller.studentMode === 'CHASE',
        normalDetectionRange: controller.config.detectionRange,
        effectiveChaseRange: controller.config.detectionRange * STUDENT_DRONE_CHASE_CONFIG.chaseRangeMultiplier,
        absoluteGiveUpDistance: controller.config.detectionRange * STUDENT_DRONE_CHASE_CONFIG.chaseRangeMultiplier
          * STUDENT_DRONE_CHASE_CONFIG.chaseAbsoluteRangeMultiplier,
        activeTargetVisible: controller.studentTargetVisible,
        headTracking: controller.headTracking?.getDiagnostics?.() ?? { enabled: false },
        engagementBehavior: controller.studentTrackingUnreachable ? 'TRACK_UNREACHABLE'
          : controller.studentMode === 'CHASE' && !controller.studentApproaching ? 'CHASE_HOLD' : controller.studentMode,
        playerReachable: controller.studentPathfindingSucceeded,
        outOfRangeTimer: controller.studentOutOfRangeElapsed,
        lostVisibilityTimer: controller.studentLostVisibilityElapsed,
        giveUpTimeout: STUDENT_DRONE_CHASE_CONFIG.chaseGiveUpSeconds,
        lostVisibilityTimeout: STUDENT_DRONE_CHASE_CONFIG.chaseLostVisibilitySeconds,
        remainingPursuitTime: controller.studentMode === 'CHASE' ? Math.max(0, Math.min(
          STUDENT_DRONE_CHASE_CONFIG.chaseGiveUpSeconds - controller.studentOutOfRangeElapsed,
          STUDENT_DRONE_CHASE_CONFIG.chaseLostVisibilitySeconds - controller.studentLostVisibilityElapsed,
        )) : null,
        chaseGiveUpReason: controller.studentGiveUpReason,
        chaseTerminationReason: controller.studentChaseTerminationReason,
        routeInvalidationReason: controller.studentRouteInvalidationReason,
        postLandingRouteRefreshResult: controller.studentPostLandingRouteRefreshResult,
        behavioralIntent: controller.studentMode,
        lastKnownPlayerPosition: controller.detection?.lastKnownPlayerPosition?.toArray?.() ?? null,
        observationPosition: controller.studentObservationPosition?.toArray?.() ?? null,
        observationSearchResult: controller.studentObservationSearchResult ?? null,
        captureEnabled: behavior.capture,
        movementSpeed: controller.studentCurrentSpeed,
        requestedMovementSpeed: controller.studentRequestedMovementSpeed,
        effectiveBaseMovementSpeed: controller.studentMovementDiagnostics.effectiveBaseMovementSpeed,
        activeSpeedSource: controller.studentMovementDiagnostics.activeSpeedSource,
        dynamicObjectPushSpeedMultiplier: controller.studentMovementDiagnostics.dynamicObjectPushSpeedMultiplier,
        effectiveMovementSpeed: controller.studentMovementDiagnostics.effectiveMovementSpeed,
        requestedHorizontalDisplacement: controller.studentMovementDiagnostics.requestedHorizontalDisplacement.toArray(),
        collisionAdjustedHorizontalDisplacement: controller.studentMovementDiagnostics.collisionAdjustedHorizontalDisplacement.toArray(),
        actualHorizontalDisplacement: controller.studentMovementDiagnostics.actualHorizontalDisplacement.toArray(),
        actualMeasuredHorizontalSpeed: controller.studentMovementDiagnostics.actualMeasuredHorizontalSpeed,
        currentMovementMode: controller.studentConfiguredMovementMode === 'WAYPOINT' ? 'waypoint' : 'wander',
        currentActiveBehavior: controller.studentMode === 'CHASE'
          ? controller.studentApproaching ? 'chase' : 'chase hold'
          : controller.studentConfiguredMovementMode === 'WAYPOINT'
            ? (controller.studentWaypointRouteCompleted ? 'waypoint complete' : 'following waypoint')
            : controller.studentWanderActivity === 'RETURN' ? 'return to wander area'
              : controller.studentWanderActivity?.toLowerCase?.() ?? 'idle',
        rootToColliderHorizontalOffset: controller.studentMovementDiagnostics.rootToColliderHorizontalOffset.toArray(),
        rootToVirtualFeetWorldHorizontalOffset: controller.studentMovementDiagnostics.rootToVirtualFeetHorizontalOffset.toArray(),
        externalMovementContribution: controller.studentMovementDiagnostics.externalMovementContribution.toArray(),
        actualHorizontalVelocity: controller.studentActualHorizontalVelocity?.toArray?.() ?? [0, 0],
        finalCommandedHorizontalMovement: controller.studentFinalCommandedHorizontalMovement?.toArray?.() ?? [0, 0],
        activeMovementTarget: controller.studentActiveMovementTarget?.toArray?.() ?? null,
        chaseHoldActive: controller.studentMode === 'CHASE' && !controller.studentApproaching,
        resumeDistance: STUDENT_DRONE_CHASE_CONFIG.resumeDistance,
        movementSource: controller.verticalState === 'INJURED' || controller.verticalState === 'SETTLED'
          ? 'injury physics' : controller.studentMode === 'CHASE' && controller.studentApproaching
            ? 'student chase' : controller._tornadoFlightVelocity?.lengthSq?.() > 1e-8
              ? 'external Tornado force' : 'hover and ground following',
        movementSuppressedReason: controller.studentMovementSuppressedReason,
        wanderOrigin: controller.studentWanderOrigin?.toArray?.() ?? null,
        wanderRange: behavior.range,
        playerDetected: controller.getDetectionState?.() === 'DETECTED',
        distanceFromPlayer: player ? Math.hypot(
          root.getWorldPosition(new THREE.Vector3()).x - player.x,
          root.getWorldPosition(new THREE.Vector3()).z - player.z,
        ) : null,
        threeDimensionalDistanceFromPlayer: player ? root.getWorldPosition(new THREE.Vector3()).distanceTo(player) : null,
        preferredStoppingDistance: STUDENT_DRONE_CHASE_CONFIG.preferredDistance,
        lastKnownPlayerPosition: controller.detection?.lastKnownPlayerPosition?.toArray?.() ?? null,
        playerTrackingPosition: controller.studentPlayerNavigationDiagnostics.trackingPosition,
        projectedPlayerNavigationPosition: controller.studentPlayerNavigationDiagnostics.projectedPosition,
        playerAirborne: controller.studentPlayerNavigationDiagnostics.airborne,
        playerNavigationProjectionSucceeded: controller.studentPlayerNavigationDiagnostics.projectionSucceeded,
        playerNavigationProjectionFailureReason: controller.studentPlayerNavigationDiagnostics.projectionFailureReason,
        selectedPlayerPhysicalGroundSurface: controller.studentPlayerNavigationDiagnostics.physicalGroundSurface,
        lastValidChaseDestination: controller.studentPlayerNavigationDiagnostics.lastValidDestination,
        chaseRoutePreservedDuringProjectionFailure: controller.studentPlayerNavigationDiagnostics.routePreserved,
        navigationDestination: controller.studentLastDestination?.toArray?.() ?? null,
        resolvedDroneNavigationPosition: controller.studentResolvedNavigationStart?.toArray?.() ?? null,
        resolvedPlayerNavigationPosition: controller.studentResolvedNavigationDestination?.toArray?.() ?? null,
        pathfindingSucceeded: controller.studentPathfindingSucceeded,
        routePointCount: controller.studentRoute?.length ?? 0,
        activeController: controller.verticalState === 'INJURED' || controller.verticalState === 'SETTLED'
          ? 'injury physics' : controller.studentMode === 'CHASE' ? 'student chase' : 'student hover',
        activeControllerCount: controller.valid ? 1 : 0,
        assignedWaypoint: controller.waypoints.length > 0,
        idleTransitionReason: controller.studentMovementSuppressedReason,
        currentRouteIndex: controller.studentRouteIndex,
        routeRefreshSeconds: STUDENT_DRONE_CHASE_CONFIG.routeRefreshSeconds,
        routeAdvancementState: controller.studentRoute ? `${controller.studentRouteIndex}/${controller.studentRoute.length}` : 'inactive',
        physicalGroundHeight: controller.groundElevation,
        upcomingPhysicalGroundHeight: controller.studentMovementDiagnostics.upcomingPhysicalGroundHeight,
        currentNavMeshElevation: controller.studentMovementDiagnostics.currentNavMeshElevation,
        upcomingNavMeshElevation: controller.studentMovementDiagnostics.upcomingNavMeshElevation,
        navMeshHeight: controller.studentResolvedNavigationStart?.y ?? null,
        expectedHoverClearance: controller.config.hoverHeight,
        actualHoverClearance: controller.virtualFeetWorld.y - controller.groundElevation,
        requestedVerticalMovement: controller.studentMovementDiagnostics.requestedVerticalMovement,
        actualVerticalMovement: controller.studentMovementDiagnostics.actualVerticalMovement,
        requestedHorizontalMovement: controller.studentMovementDiagnostics.requestedHorizontalDisplacement.toArray(),
        collisionAdjustedHorizontalMovement: controller.studentMovementDiagnostics.collisionAdjustedHorizontalDisplacement.toArray(),
        forwardGroundSamplingDistance: controller.studentMovementDiagnostics.forwardGroundSamplingDistance,
        ascending: controller.studentMovementDiagnostics.ascending,
        descending: controller.studentMovementDiagnostics.descending,
        maximumSupportedElevationTransition: controller.studentMovementDiagnostics.maximumSupportedElevationTransition,
        movementBlockageReason: controller.studentMovementDiagnostics.movementBlockageReason,
        waitingForVerticalClearance: controller.studentMovementDiagnostics.waitingForVerticalClearance,
        downwardDropLinksSupported: controller.studentDropDiagnostics.downwardDropLinksSupported,
        selectedRouteTraversalTypes: controller.studentDropDiagnostics.selectedRouteTraversalTypes,
        currentRouteDropLinkCount: controller.studentDropDiagnostics.currentRouteDropLinkCount,
        activeDropLinkId: controller.studentDropDiagnostics.activeDropLinkId,
        dropDeparturePosition: controller.studentDropDiagnostics.departurePosition,
        dropLandingPosition: controller.studentDropDiagnostics.landingPosition,
        dropHeight: controller.studentDropDiagnostics.dropHeight,
        dropTraversalPhase: controller.studentDropDiagnostics.traversalPhase,
        dropColliderEdgeClearance: controller.studentDropDiagnostics.colliderEdgeClearance,
        targetDescentElevation: controller.studentDropDiagnostics.targetDescentElevation,
        groundFollowingOverride: controller.studentDropDiagnostics.groundFollowingOverride,
        pendingNavigationDestination: controller.studentDropDiagnostics.pendingNavigationDestination,
        traversalCompletionReason: controller.studentDropDiagnostics.traversalCompletionReason,
        verticalMovementTarget: controller._verticalPlan?.feetY ?? null,
        orientation: root.getWorldQuaternion(new THREE.Quaternion()).toArray(),
        targetOrientation: controller._targetQuaternion?.toArray?.() ?? null,
        angularVelocity: controller.collisionInfo?.body?.angvel?.() ?? null,
        physicsBodyCount: controller.collisionInfo?.body ? 1 : 0,
        visibleModelRepresentationCount: root.visible ? 1 : 0,
        materialStates: (() => {
          const materials = new Set();
          root.traverse(object => {
            if (Array.isArray(object.material)) object.material.forEach(material => materials.add(material));
            else if (object.material) materials.add(object.material);
          });
          return [...materials].map(material => ({ name: material.name, opacity: material.opacity, transparent: material.transparent }));
        })(),
        navigationRoute: controller.studentRoute?.map?.(point => point.toArray()) ?? null,
        chaseGiveUpTimer: controller.studentGiveUpElapsed,
        returning: controller.studentMode === 'RETURN', injuryState: controller.verticalState,
        physicsBodyValid: Boolean(controller.collisionInfo?.body), audioSource: Boolean(controller.droneAudio), assetState: 'ready',
      })),
    };
  }

  dispose() { this.clear(); this.disposed = true; this.engine = null; }
}
