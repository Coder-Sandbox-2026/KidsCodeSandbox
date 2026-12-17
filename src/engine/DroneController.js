import * as THREE from 'three';
import { PatrolIdleScheduler } from './PatrolIdleScheduler.js';
import { DroneA } from './DroneA.js';
import { PlayerDetection, DRONE_DETECTION_STATES } from './PlayerDetection.js';
import { DroneHeadTracking, DRONE_HEAD_TRACKING_CONFIG } from './DroneHeadTracking.js';
import { WORLD_COLLISION_GROUPS } from './CollisionGroups.js';

export { DRONE_DETECTION_STATES } from './PlayerDetection.js';
export { DRONE_HEAD_TRACKING_CONFIG } from './DroneHeadTracking.js';

export const DRONE_STATES = Object.freeze({
  IDLE: 'IDLE',
  PATROL: 'PATROL',
  LOCAL_RECOVER: 'LOCAL_RECOVER',
  RECOVER: 'RECOVER',
  STRANDED: 'STRANDED',
});

export const DRONE_VERTICAL_STATES = Object.freeze({
  GROUNDED: 'GROUNDED',
  FALLING: 'FALLING',
  LANDING: 'LANDING',
  INJURED: 'INJURED',
  SETTLED: 'SETTLED',
  RESTORING: 'RESTORING',
});

export const DRONE_CONFIG = Object.freeze({
  movementSpeed: 2,
  hoverHeight: 1.10,
  bobbingAmplitude: 0.04,
  bobbingFrequency: 1,
  rotationSpeed: 5.0,
  // DroneA's authored mesh faces local +Z. Change this only if the imported
  // model variant uses a different forward axis/orientation.
  forwardYawOffset: 0,
  cornerRadius: 0.5,
  pathArcLengthDivisions: 1000,
  loopPath: true,
  movementEnabled: true,
  hoveringEnabled: true,
  groundDetectionEnabled: true,
  groundDetectionRadius: 0.25,
  groundSnapDistance: 0.15,
  maxStepHeight: 0.25,
  maxGroundSlopeDegrees: 50,
  groundFollowSpeed: 4.0,
  groundPredictionLead: 0.25,
  gravity: 9.81,
  airMovementMultiplier: 1.0,
  landingBobAmplitude: 0.12,
  landingBobDuration: 0.4,
  landingImpactThreshold: 0.5,
  landingImpactScale: 0.08,
  groundDebug: false,
  navigationEnabled: true,
  recoverySpeed: 2.0,
  displacementThreshold: 0.15,
  waypointArrivalTolerance: 0.1,
  repathCooldown: 0.5,
  strandedRetryInterval: 5.0,
  strandedDisplacementThreshold: 0.15,
  strandedRotationSpeed: 0.5,
  strandedPlayerTrackingEnabled: true,
  recoveryStuckTimeout: 5.0,
  recoveryMinimumProgress: 0.1,
  navigationDebug: false,
  localRecoveryEnabled: true,
  localRecoveryDistance: 1.5,
  localRecoveryLookAhead: 0.75,
  localRecoverySpeed: 2.0,
  localRecoveryArrivalTolerance: 0.05,
  collisionEnabled: true,
  collisionRadius: 0.45,
  // Player detection. Angles are full horizontal/vertical viewing angles.
  playerDetectionEnabled: true,
  detectionRange: 10.0,
  detectionHorizontalFOV: 90,
  detectionVerticalFOV: 60,
  detectionUpdateRate: 10,
  detectionMinimumVisibleRatio: 0.4,
  detectionAcquireDuration: 0.2,
  detectionLostDuration: 0.5,
  detectionOcclusionEnabled: true,
  detectionEyeOffset: [0, 0.35, 0.55],
  detectionDebug: false,
  caughtCameraRotationDuration: 0.8,
  caughtRedEffectDuration: 4.0,
  caughtPostEffectDelay: 1.0,
  caughtRedFadeInDuration: 0.4,
  caughtRedFadeOutDuration: 0.4,
  caughtRedOverlayOpacity: 0.45,
  caughtDroneTrackingSpeed: 5.0,
  caughtSirenVolume: 0.8,
  caughtMusicVolumeMultiplier: 0.2,
  caughtDroneAudioMultiplier: 0.0,
  caughtAudioFadeDuration: 0.3,
  droneAudioEnabled: true,
  droneAudioVolume: 0.6,
  droneAudioRefDistance: 2.0,
  droneAudioMaxDistance: 15.0,
  droneAudioRolloffFactor: 1.5,
  droneAudioFadeDuration: 0.25,
  droneAudioDirectionalAttenuationEnabled: false,
  droneAudioRearVolumeMultiplier: 0.7,
  // Injured dynamic physics. These are independent of normal falling.
  injuredFallingEnabled: true,
  injuredMass: 25.0,
  injuredRestitution: 0.4,
  injuredFriction: 0.6,
  injuredLinearDamping: 0.3,
  injuredAngularDamping: 0.5,
  injuredTestLaunchSpeed: 8.0,
  injuredTestUpwardSpeed: 10.0,
  injuredTestAngularSpeed: 6.0,
  injuredMinimumDuration: 1.0,
  injuredSettleLinearThreshold: 0.15,
  injuredSettleAngularThreshold: 0.15,
  injuredSettleDuration: 1.0,
  injuredRestoreDuration: 1.5,
  injuredRestoreDelay: 0.5,
  injuredDebug: false,
  // DroneA-specific dynamic-body interaction. These values affect only the
  // kinematic DroneA controller; they do not alter the public object physics.
  dynamicObjectPushingEnabled: true,
  dynamicObjectPushMass: 250.0,
  dynamicObjectMaxPushForce: 500.0,
  dynamicObjectMinMovementMultiplier: 0.25,
  dynamicObjectPushSpeedTransition: 0.2,
  collisionDebug: false,
  debug: false,
});

export const STUDENT_DRONE_SEARCH_CONFIG = Object.freeze({
  continuedPursuitSeconds: 5,
  searchDurationSeconds: 85,
  persistenceSeconds: 90,
  radius: 12,
  moveMinDistance: 2,
  moveMaxDistance: 12,
  speedMultiplier: 0.75,
  idleMinSeconds: 0.25,
  idleMaxSeconds: 1,
  turnMinDegrees: 30,
  turnMaxDegrees: 180,
  turnMinDegreesPerSecond: 45,
  turnMaxDegreesPerSecond: 90,
  turnActivityProbability: 0.4,
  moveActivityProbability: 0.5,
  destinationAttempts: 8,
  centerCandidateCount: 8,
});

export const STUDENT_DRONE_CHASE_CONFIG = Object.freeze({
  speedMultiplier: 1.75,
  rotationSpeed: 8.0,
  chaseRangeMultiplier: 2.5,
  chaseGiveUpSeconds: 90.0,
  chaseLostVisibilitySeconds: STUDENT_DRONE_SEARCH_CONFIG.persistenceSeconds,
  chaseAbsoluteRangeMultiplier: 2.0,
  targetVisibilityCheckSeconds: 0.15,
  preferredDistance: 3,
  resumeDistance: 4,
  giveUpDistance: 25,
  routeRefreshSeconds: 0.5,
  destinationRefreshDistance: 1.5,
  navigationFailureSeconds: 5,
  acceleration: 5,
});

export const STUDENT_DRONE_WANDER_CONFIG = Object.freeze({
  moveMinDistance: 2,
  moveMaxDistance: 6,
  idleMinSeconds: 1,
  idleMaxSeconds: 4,
  turnMinDegrees: 10,
  turnMaxDegrees: 180,
  turnMinDegreesPerSecond: 45,
  turnMaxDegreesPerSecond: 90,
  postTurnMinSeconds: 0.5,
  postTurnMaxSeconds: 2,
  longIdleMinSeconds: 5,
  longIdleMaxSeconds: 10,
  startupIdleMinSeconds: 0.5,
  startupIdleMaxSeconds: 2.5,
  originStabilizeSeconds: 0.5,
  retrySeconds: 2,
  maxCandidates: 8,
});

const STUDENT_WANDER_STATE_FIELDS = Object.freeze({
  origin: 'studentWanderOrigin',
  range: 'studentWanderRange',
  activity: 'studentWanderActivity',
  activityElapsed: 'studentWanderActivityElapsed',
  activityDuration: 'studentWanderActivityDuration',
  destination: 'studentWanderDestination',
  route: 'studentWanderRoute',
  routeIndex: 'studentWanderRouteIndex',
  retryElapsed: 'studentWanderRetryElapsed',
  failedSelections: 'studentWanderFailedSelections',
  lastDestination: 'studentWanderLastDestination',
  turnSign: 'studentWanderTurnSign',
  turnRemaining: 'studentWanderTurnRemaining',
  turnSpeed: 'studentWanderTurnSpeed',
  turnTargetYaw: 'studentWanderTurnTargetYaw',
  returnDestination: 'studentReturnDestination',
  returnReason: 'studentReturnReason',
});

function authoredName(object) {
  return String(object?.userData?.name ?? object?.name ?? '').trim();
}

function sameRapierHandle(first, second) {
  if (!first || !second) return false;
  const firstHandle = typeof first === 'number' ? first : first.handle;
  const secondHandle = typeof second === 'number' ? second : second.handle;
  return firstHandle !== undefined && secondHandle !== undefined
    && firstHandle === secondHandle;
}

function sameRapierCollider(first, second) {
  if (!first || !second) return false;
  if (sameRapierHandle(first, second)) return true;
  return sameRapierHandle(first.parent?.(), second.parent?.());
}

function discoverWaypoints(root, prefix = 'PATH_DroneA_') {
  const prefixPattern = new RegExp(`^${prefix.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\$&')}(\\d+)$`, 'i');
  const found = [];
  root?.traverse(object => {
    const name = authoredName(object);
    const match = name.match(prefixPattern);
    if (!match) return;
    object.visible = false;
    // Empty nodes do not produce meshes/colliders, but this also protects a
    // future authored marker from accidentally becoming visible or physical.
    object.userData ??= {};
    object.userData.noRender = true;
    object.userData.noCollision = true;
    found.push({ object, name, index: Number(match[1]) });
  });
  found.sort((a, b) => a.index - b.index || a.name.localeCompare(b.name));
  return found;
}

function cloneNavigationRoute(route) {
  if (!Array.isArray(route)) return null;
  const clone = route.map(point => point.clone());
  for (const key of ['traversals', 'totalDistance', 'estimatedTraversalCost', 'selectedDropLinks']) {
    if (route[key] === undefined) continue;
    const value = key === 'traversals' ? route[key].map(traversal => ({ ...traversal }))
      : Array.isArray(route[key]) ? [...route[key]] : route[key];
    Object.defineProperty(clone, key, { value, enumerable: false });
  }
  return clone;
}

function visualBounds(root) {
  const box = new THREE.Box3();
  let hasMesh = false;
  root.traverse(object => {
    if (!object.isMesh) return;
    object.geometry?.computeBoundingBox?.();
    if (!object.geometry?.boundingBox) return;
    const meshBox = object.geometry.boundingBox.clone().applyMatrix4(object.matrixWorld);
    box.union(meshBox);
    hasMesh = true;
  });
  if (!hasMesh) return null;
  // The root's local Y origin is the reference needed for the hover offset.
  root.updateMatrixWorld(true);
  const inverse = new THREE.Matrix4().copy(root.matrixWorld).invert();
  return box.applyMatrix4(inverse);
}

/** Resolve one student Drone spawn with the same ground shape and clearance as its controller. */
export function resolveStudentDroneSpawn(root, requestedPosition, {
  physics,
  engine = null,
  config = DRONE_CONFIG,
  snapRange = 2.5,
} = {}) {
  const requested = requestedPosition.isVector3 ? requestedPosition.clone() : new THREE.Vector3(...requestedPosition);
  root.position.copy(requested);
  root.updateMatrixWorld(true);
  const bounds = visualBounds(root);
  const baseLocalY = bounds?.min.y ?? 0;
  const baseWorldY = root.localToWorld(new THREE.Vector3(0, baseLocalY, 0)).y;
  const rootWorldY = root.getWorldPosition(new THREE.Vector3()).y;
  const modelBaseOffsetY = baseWorldY - rootWorldY;
  const radius = Math.max(0.01, Number(config.groundDetectionRadius) || 0.25);
  const RAPIER = physics?.RAPIER;
  const world = physics?.world;
  if (!world?.castShape || !RAPIER?.ColliderDesc || !Number.isFinite(snapRange) || snapRange <= 0) {
    return { position: requested, groundElevation: null, modelBaseOffsetY, snapped: false };
  }

  const player = engine?.player;
  const direction = { x: 0, y: -1, z: 0 };
  const identity = { x: 0, y: 0, z: 0, w: 1 };
  const start = { x: requested.x, y: requested.y + 0.35 + radius, z: requested.z };
  const shape = RAPIER.ColliderDesc.ball(radius).shape;
  const validGround = collider => {
    if (!collider || collider.isSensor?.()) return false;
    if (sameRapierCollider(collider, player?.collider)
      || sameRapierHandle(collider.parent?.(), player?.body)) return false;
    const mesh = physics.meshFromColliderHandle?.(collider.handle);
    if (mesh?.userData?.noCollision || mesh?.userData?.noRender || mesh?.userData?.ignoreNavigation) return false;
    if (/^(?:Student)?DroneA/i.test(String(mesh?.name ?? mesh?.userData?.name ?? ''))) return false;
    if (collider.parent?.()?.isDynamic?.()) return false;
    return true;
  };
  let hit = null;
  try {
    hit = world.castShape(start, identity, direction, shape, 0, snapRange + 0.35, true,
      RAPIER.QueryFilterFlags?.EXCLUDE_SENSORS, undefined, undefined, undefined, validGround);
  } catch { return { position: requested, groundElevation: null, modelBaseOffsetY, snapped: false }; }
  if (!hit?.collider || !hit.normal1) return { position: requested, groundElevation: null, modelBaseOffsetY, snapped: false };
  const minimumUp = Math.cos(THREE.MathUtils.degToRad(Math.max(0, Number(config.maxGroundSlopeDegrees) || 50)));
  const groundElevation = start.y - hit.time_of_impact - radius;
  if (hit.normal1.y < minimumUp || !Number.isFinite(groundElevation)
    || groundElevation > requested.y + 0.35 + 1e-4
    || groundElevation < requested.y - snapRange - 1e-4) {
    return { position: requested, groundElevation: null, modelBaseOffsetY, snapped: false };
  }
  const position = requested.clone();
  position.y = groundElevation + config.hoverHeight - modelBaseOffsetY;
  return { position, groundElevation, modelBaseOffsetY, snapped: true };
}

export class DroneController {
  constructor(root, {
    waypointRoot = root.parent,
    prefix = null,
    droneId = null,
    detectionIndex = 0,
    config = {},
    debug = false,
    navigationManager = null,
    engine = null,
    physics = engine?.physics ?? null,
    studentCreated = false,
    studentBehavior = null,
    headTrackingConfig = DRONE_HEAD_TRACKING_CONFIG,
  } = {}) {
    this.root = root;
    const inferredDroneId = String(prefix ?? '').match(/^PATH_(DroneA\d*)_$/i)?.[1];
    this.droneId = String(droneId ?? inferredDroneId ?? 'DroneA');
    const waypointPrefix = prefix ?? `PATH_${this.droneId}_`;
    this.config = { ...DRONE_CONFIG, ...config, debug: debug || config.debug === true };
    this.engine = engine;
    this.studentCreated = studentCreated;
    this.studentBehavior = studentBehavior;
    this.studentHomePosition = root.getWorldPosition(new THREE.Vector3());
    this.studentConfiguredMovementMode = studentCreated ? 'WANDER' : null;
    this.studentWaypointSystem = null;
    this.studentWaypointIndex = 0;
    this.studentWaypointLastCompletedIndex = -1;
    this.studentWaypointRevision = -1;
    this.studentWaypointRoute = null;
    this.studentWaypointRouteIndex = 1;
    this.studentWaypointRouteTargetId = null;
    this.studentWaypointRetryElapsed = 0;
    this.studentWaypointRouteFailureReason = null;
    this.studentWaypointRouteCompleted = false;
    this.studentWaypointSavedProgress = null;
    this.studentWaypointIdle = new PatrolIdleScheduler(0);
    this.studentWaypointScanRemaining = 0;
    this.studentWaypointScanTarget = null;
    this.studentWaypointScanGap = 2 + Math.random() * 3;
    this.studentPendingWanderOriginReset = false;
    this.studentWanderOrigin = null;
    this.studentWanderOriginInitialized = false;
    this.studentWanderStableElapsed = 0;
    this.studentWanderRange = Math.max(0, Number(studentBehavior?.range) || 0);
    this.studentWanderActivity = 'STARTUP_IDLE';
    this.studentWanderActivityElapsed = 0;
    this.studentWanderActivityDuration = Math.random() * (STUDENT_DRONE_WANDER_CONFIG.startupIdleMaxSeconds - STUDENT_DRONE_WANDER_CONFIG.startupIdleMinSeconds) + STUDENT_DRONE_WANDER_CONFIG.startupIdleMinSeconds;
    this.studentWanderDestination = null;
    this.studentWanderRoute = null;
    this.studentWanderRouteIndex = 1;
    this.studentWanderRetryElapsed = 0;
    this.studentWanderFailedSelections = 0;
    this.studentWanderLastDestination = null;
    this.studentWanderTurnSign = 1;
    this.studentWanderTurnRemaining = 0;
    this.studentWanderTurnSpeed = 0;
    this.studentWanderTurnTargetYaw = null;
    this.studentWanderState = {};
    for (const [field, property] of Object.entries(STUDENT_WANDER_STATE_FIELDS)) {
      Object.defineProperty(this.studentWanderState, field, {
        get: () => this[property],
        set: value => { this[property] = value; },
      });
    }
    this.studentSearchCenter = null;
    this.studentSearchElapsed = 0;
    this.studentSearchState = {
      origin: null,
      range: STUDENT_DRONE_SEARCH_CONFIG.radius,
      activity: 'IDLE',
      activityElapsed: 0,
      activityDuration: 0,
      destination: null,
      route: null,
      routeIndex: 1,
      retryElapsed: STUDENT_DRONE_WANDER_CONFIG.retrySeconds,
      failedSelections: 0,
      lastDestination: null,
      turnSign: 1,
      turnRemaining: 0,
      turnSpeed: 0,
      turnTargetYaw: null,
      returnDestination: null,
      returnReason: null,
    };
    this.studentReturnDestination = null;
    this.studentReturnReason = null;
    this.studentResumeWander = false;
    this.studentMode = 'IDLE';
    this.studentRoute = null;
    this.studentRouteIndex = 1;
    this.studentDropTraversal = null;
    this.studentPendingNavigationDestination = null;
    this.studentChaseTerminationReason = null;
    this.studentRouteInvalidationReason = null;
    this.studentPostLandingRouteRefreshResult = null;
    this.studentDropDiagnostics = {
      downwardDropLinksSupported: true,
      selectedRouteTraversalTypes: [],
      currentRouteDropLinkCount: 0,
      activeDropLinkId: null,
      departurePosition: null,
      landingPosition: null,
      dropHeight: null,
      traversalPhase: 'inactive',
      colliderEdgeClearance: null,
      targetDescentElevation: null,
      groundFollowingOverride: false,
      pendingNavigationDestination: null,
      traversalCompletionReason: null,
    };
    this.studentRouteElapsed = Infinity;
    this.studentChaseRouteAttempted = false;
    this.studentPathfindingSucceeded = null;
    this.studentResolvedNavigationStart = null;
    this.studentResolvedNavigationDestination = null;
    this.studentPlayerProjectionElapsed = Infinity;
    this.studentPlayerNavigationCandidate = null;
    this.studentPlayerProjectionFailureReason = 'not evaluated';
    this.studentPlayerNavigationDiagnostics = {
      trackingPosition: null,
      projectedPosition: null,
      airborne: false,
      projectionSucceeded: null,
      projectionFailureReason: 'not evaluated',
      physicalGroundSurface: null,
      lastValidDestination: null,
      routePreserved: false,
    };
    this.studentMovementSuppressedReason = 'stationary by configuration';
    this.studentRequestedMovementSpeed = 0;
    this.studentActualHorizontalVelocity = new THREE.Vector2();
    this.studentFinalCommandedHorizontalMovement = new THREE.Vector2();
    this.studentMovementDiagnostics = {
      configuredPatrolSpeed: studentBehavior?.patrolSpeed ?? null,
      configuredChaseSpeed: studentBehavior?.chaseSpeed ?? null,
      effectiveBaseMovementSpeed: 0,
      activeSpeedSource: 'none',
      dynamicObjectPushSpeedMultiplier: 1,
      effectiveMovementSpeed: 0,
      requestedHorizontalDisplacement: new THREE.Vector2(),
      collisionAdjustedHorizontalDisplacement: new THREE.Vector2(),
      actualHorizontalDisplacement: new THREE.Vector2(),
      actualMeasuredHorizontalSpeed: 0,
      externalMovementContribution: new THREE.Vector2(),
      recentMovement: [],
      recentMovementDuration: 0,
      rootToColliderHorizontalOffset: new THREE.Vector2(),
      rootToVirtualFeetHorizontalOffset: new THREE.Vector2(),
      currentPhysicalGroundHeight: null,
      upcomingPhysicalGroundHeight: null,
      currentNavMeshElevation: null,
      upcomingNavMeshElevation: null,
      expectedHoverClearance: this.config?.hoverHeight ?? DRONE_CONFIG.hoverHeight,
      actualHoverClearance: null,
      requestedVerticalMovement: 0,
      actualVerticalMovement: 0,
      forwardGroundSamplingDistance: 0,
      ascending: false,
      descending: false,
      maximumSupportedElevationTransition: this.config?.maxStepHeight ?? DRONE_CONFIG.maxStepHeight,
      movementBlockageReason: null,
      waitingForVerticalClearance: false,
    };
    this.studentActiveMovementTarget = null;
    this.studentGiveUpElapsed = 0;
    this.studentOutOfRangeElapsed = 0;
    this.studentLostVisibilityElapsed = 0;
    this.studentVisibilityCheckElapsed = Infinity;
    this.studentTargetVisible = false;
    this.studentTrackingUnreachable = false;
    this.studentGiveUpReason = null;
    this.studentFailureElapsed = 0;
    this.studentApproaching = true;
    this.studentLastDestination = null;
    this.studentDistanceFromPlayer = Infinity;
    this.studentCurrentSpeed = 0;
    this.physics = physics;
    this.characterCollisionSystem = engine?.characterCollisionSystem
      ?? physics?.characterCollisionSystem ?? null;
    this.characterRegistration = null;
    this.visual = new DroneA(root);
    this.headTracking = new DroneHeadTracking(root, headTrackingConfig);
    this._headTargetPosition = new THREE.Vector3();
    this.droneAudio = engine?.audio?.attachDroneAudio?.(root, {
      ...this.config,
      isInjured: () => this._isInjuredState(),
      isCaught: () => this.caughtSequenceActive,
    });
    this.debugRoot = null;
    this.elapsed = 0;
    this.distance = 0;
    this.moving = Boolean(this.config.movementEnabled);
    this.valid = false;
    this.path = null;
    this.pathLength = 0;
    this._pathHorizontalSamples = [];
    this._pathHorizontalLength = 0;
    this.navigationManager = navigationManager;
    this.collisionInfo = null;
    this.collisionDebugRoot = null;
    this._collisionOffsetLocal = new THREE.Vector3();
    this._collisionCenterWorld = new THREE.Vector3();
    this._collisionDesiredCenterWorld = new THREE.Vector3();
    this._collisionPlayerPosition = new THREE.Vector3();
    this._droneCharacterController = null;
    this._droneControllerOffset = 0.03;
    this._droneRadius = 0;
    this._dynamicPushSpeedScale = 1;
    this._dynamicPushTargetScale = 1;
    this._collisionDiagnosticAt = -Infinity;
    this.state = DRONE_STATES.IDLE;
    this.caughtSequenceActive = false;
    this._caughtMovementBefore = false;
    this.recoveryRoute = null;
    this.recoveryDistances = null;
    this.strandedRetryElapsed = 0;
    this.recoveryStuckElapsed = 0;
    this.recoveryProgressReference = 0;
    this.recoveryStuckAttempts = 0;
    this.recoveryDistance = 0;
    this.recoveryTargetIndex = -1;
    this.recoverySegmentIndex = 1;
    this.lastRecoveryAt = -Infinity;
    this.retryRecoveryAt = 0;
    this.recoveryDestinationSelections = 0;
    this.recoveryRouteCalculations = 0;
    this.recoveryRecalculations = 0;
    this._worldPosition = new THREE.Vector3();
    this._lastAppliedWorldPosition = new THREE.Vector3();
    this._desiredWorldPosition = new THREE.Vector3();
    this._chaseFacingDirection = new THREE.Vector3();
    this._verticalPlan = null;
    this._supportedStairDescent = false;
    this.verticalState = DRONE_VERTICAL_STATES.GROUNDED;
    this.virtualFeetWorld = new THREE.Vector3();
    this.groundElevation = 0;
    this.groundNormal = new THREE.Vector3(0, 1, 0);
    this.groundSupported = false;
    this.verticalVelocity = 0;
    this.landingElapsed = 0;
    this.landingAmplitude = 0;
    this._verticalLandedThisFrame = false;
    this._neutralBaseWorldOffsetY = 0;
    this._neutralBaseLocalY = 0;
    this._groundCastShape = null;
    this._groundCastRotation = { x: 0, y: 0, z: 0, w: 1 };
    this._groundCastStart = new THREE.Vector3();
    this._groundCastDirection = new THREE.Vector3(0, -1, 0);
    this._groundSupport = null;
    this._groundDebugRoot = null;
    this._groundDebugFeet = null;
    this._groundDebugSupport = null;
    this._groundDebugCast = null;
    this._groundDebugLine = null;
    this._groundDebugNormal = null;
    this._groundDebugLabel = null;
    this._groundDebugLastLabel = '';
    this._groundDebugLastLabelAt = -Infinity;
    this._idleGroundPoint = new THREE.Vector3();
    this._recoverySample = new THREE.Vector3();
    this._recoveryLookahead = new THREE.Vector3();
    this.recoveryDebugRoot = null;
    this.localRecoveryPath = null;
    this.localRecoverySamples = [];
    this.localRecoveryLength = 0;
    this.localRecoveryDistance = 0;
    this.localRecoveryTargetDistance = 0;
    this.localRecoveryDebugRoot = null;
    this.waypoints = discoverWaypoints(waypointRoot, waypointPrefix);
    this._originOffsetY = 0;
    this._targetQuaternion = new THREE.Quaternion();
    this._rootWorldQuaternion = new THREE.Quaternion();
    this._restoreTargetLocalQuaternion = new THREE.Quaternion();
    this._restoreTargetWorldQuaternion = new THREE.Quaternion();
    this._restoreHeading = new THREE.Vector3(0, 0, 1);
    this._injuryRecoveryAnchor = new THREE.Vector3();
    this._injuryRecoveryFirstMovementReported = false;
    this.injuredElapsed = 0;
    this.injuredSettleElapsed = 0;
    this.injuredRestoreDelayElapsed = 0;
    this.injuredRestoreElapsed = 0;
    this._injuredStateBefore = DRONE_STATES.PATROL;
    this._injuredSupport = null;
    this._tornadoRecoveryBlocked = false;
    this._tornadoFlightVelocity = new THREE.Vector3();
    this._tornadoFlightDamping = 1.8;
    this._pendingInjuredLinearImpulse = null;
    this._pendingInjuredAngularImpulse = null;
    this._pendingInjuredLinearVelocity = null;
    this._pendingInjuredAngularVelocity = null;
    this._pendingInjuredPreserveLinearVelocity = false;
    this._pendingInjuredLaunch = null;
    this.detection = new PlayerDetection({
      root: this.root,
      physics: this.physics,
      playerProvider: () => this.engine?.findPlayer?.() ?? this.engine?.player,
      config: this.config,
      initialDelay: detectionIndex > 0
        ? (detectionIndex % 4) / Math.max(0.1, Number(this.config.detectionUpdateRate) || 10) / 4
        : 0,
      onDetected: () => {
        if (!this.studentCreated || this.studentBehavior?.capture) this.engine?.caughtSequence?.start?.(this);
      },
    });

    this._log('info', 'Drone object found:', authoredName(root) || root.name);
    this._log('info', 'Waypoints discovered:', this.waypoints.length);
    this._log('info', 'Sorted waypoint names:', this.waypoints.map(item => item.name));

    waypointRoot?.updateMatrixWorld(true);
    this.points = this.waypoints.map(({ object, name }) => {
      const position = object.getWorldPosition(new THREE.Vector3());
      this._log('info', `${name} world coordinates:`, position.toArray());
      return position;
    });

    if (this.points.length >= 2 && this.points.every(point => point.x !== undefined && point.y !== undefined && point.z !== undefined)) {
      this.path = this._buildPatrolPath(this.points);
      this._buildHorizontalPathLookup();
      this.pathLength = this._pathHorizontalLength;
      this.valid = Number.isFinite(this.pathLength) && this.pathLength > 0.001;
      this._log('info', 'Total horizontal patrol path length:', this.pathLength);
      if (!this.valid) this._log('warn', 'Generated patrol path is invalid; remaining stationary.');
    } else {
      this._log('warn', 'Missing or invalid waypoints; remaining at authored spawn.');
      if (studentCreated) {
        // Student-created Drones intentionally have no patrol route. Keep the
        // controller active for its normal hover, audio, physics and detection.
        this.valid = true;
        this._setIdleGroundPointFromCurrentPosition();
      }
    }

    root.updateMatrixWorld(true);
    const bounds = visualBounds(root);
    this._originOffsetY = bounds?.min.y ?? 0;
    this._neutralBaseLocalY = this._originOffsetY;
    this._captureNeutralBaseOffset();
    this._resetVerticalStateFromRoot();
    if (this.config.collisionEnabled) this._createCollisionBody(bounds);
    if (this.collisionInfo) this._resetVerticalStateFromRoot();
    this._createGroundCastShape();
    if (this.valid) {
      if (studentCreated) {
        this._setIdleGroundPointFromCurrentPosition();
      } else if (this.config.navigationEnabled && this.navigationManager) {
        this._setIdleGroundPointFromCurrentPosition();
        this._beginRecovery('initial spawn', true);
      } else if (this.config.navigationEnabled) {
        this._log('warn', 'Navigation is enabled but no NavigationManager is available; remaining idle.');
        this._setIdleGroundPointFromCurrentPosition();
      } else {
        this.reset();
      }
      if (this.config.debug) this._createDebugVisualization();
      if (this.config.navigationDebug) this.setNavigationDebug(true);
      if (this.config.groundDebug) this.setGroundDebug(true);
      if (this.config.detectionDebug) this.setDetectionDebug(true);
      this._log('info', 'Successful controller initialization.');
    }
  }

  _captureNeutralBaseOffset() {
    if (!this.root) return;
    this.root.updateMatrixWorld(true);
    const rootWorld = this.root.getWorldPosition(new THREE.Vector3());
    const baseWorld = this.root.localToWorld(new THREE.Vector3(0, this._neutralBaseLocalY, 0));
    this._neutralBaseWorldOffsetY = baseWorld.y - rootWorld.y;
  }

  _resetVerticalStateFromRoot() {
    if (!this.root) return;
    this.root.getWorldPosition(this._worldPosition);
    const physicalPosition = this.collisionInfo?.collider?.translation?.();
    this.virtualFeetWorld.set(
      physicalPosition?.x ?? this._worldPosition.x,
      this._worldPosition.y + this._neutralBaseWorldOffsetY - this.config.hoverHeight,
      physicalPosition?.z ?? this._worldPosition.z,
    );
    this.groundElevation = this.virtualFeetWorld.y;
    this.groundNormal.set(0, 1, 0);
    this.groundSupported = false;
    this.verticalState = DRONE_VERTICAL_STATES.GROUNDED;
    this.verticalVelocity = 0;
    this.landingElapsed = 0;
    this.landingAmplitude = 0;
    this._verticalPlan = null;
  }

  _buildHorizontalPathLookup() {
    this._pathHorizontalSamples = [];
    this._pathHorizontalLength = 0;
    if (!this.path) return;
    const divisions = Math.max(32, Number(this.config.pathArcLengthDivisions) || 1000);
    let previous = this.path.getPointAt(0, new THREE.Vector3());
    this._pathHorizontalSamples.push({ u: 0, distance: 0, point: previous.clone() });
    for (let i = 1; i <= divisions; i++) {
      const u = i / divisions;
      const point = this.path.getPointAt(u, new THREE.Vector3());
      this._pathHorizontalLength += Math.hypot(point.x - previous.x, point.z - previous.z);
      this._pathHorizontalSamples.push({ u, distance: this._pathHorizontalLength, point: point.clone() });
      previous = point;
    }
  }

  _patrolPointAtDistance(distance, target = new THREE.Vector3()) {
    const samples = this._pathHorizontalSamples;
    if (!samples.length) return target.set(0, 0, 0);
    if (this._pathHorizontalLength <= 1e-7) return target.copy(samples[0].point);
    const clamped = this.config.loopPath
      ? ((distance % this._pathHorizontalLength) + this._pathHorizontalLength) % this._pathHorizontalLength
      : THREE.MathUtils.clamp(distance, 0, this._pathHorizontalLength);
    let high = 1;
    while (high < samples.length && samples[high].distance < clamped) high++;
    if (high >= samples.length) return target.copy(samples[samples.length - 1].point);
    const low = samples[high - 1];
    const span = samples[high].distance - low.distance;
    const t = span > 1e-7 ? (clamped - low.distance) / span : 0;
    return target.copy(low.point).lerp(samples[high].point, t);
  }

  _patrolTangentAtDistance(distance, target = new THREE.Vector3()) {
    const epsilon = Math.max(0.01, this._pathHorizontalLength * 0.001);
    const before = this._patrolPointAtDistance(distance - epsilon, new THREE.Vector3());
    const after = this._patrolPointAtDistance(distance + epsilon, new THREE.Vector3());
    return target.copy(after).sub(before).normalize();
  }

  _buildHorizontalCurveLookup(curve, divisions = 64) {
    const samples = [];
    let total = 0;
    let previous = curve.getPointAt(0, new THREE.Vector3());
    samples.push({ u: 0, distance: 0, point: previous.clone() });
    for (let i = 1; i <= divisions; i++) {
      const u = i / divisions;
      const point = curve.getPointAt(u, new THREE.Vector3());
      total += Math.hypot(point.x - previous.x, point.z - previous.z);
      samples.push({ u, distance: total, point: point.clone() });
      previous = point;
    }
    return { samples, length: total };
  }

  _sampleHorizontalLookup(lookup, distance, target = new THREE.Vector3()) {
    if (!lookup?.samples?.length) return target.set(0, 0, 0);
    if (lookup.length <= 1e-7) return target.copy(lookup.samples[0].point);
    const clamped = THREE.MathUtils.clamp(distance, 0, lookup.length);
    let high = 1;
    while (high < lookup.samples.length && lookup.samples[high].distance < clamped) high++;
    if (high >= lookup.samples.length) return target.copy(lookup.samples[lookup.samples.length - 1].point);
    const low = lookup.samples[high - 1];
    const span = lookup.samples[high].distance - low.distance;
    const t = span > 1e-7 ? (clamped - low.distance) / span : 0;
    return target.copy(low.point).lerp(lookup.samples[high].point, t);
  }

  _buildPatrolPath(points) {
    const path = new THREE.CurvePath();
    const divisions = Number(this.config.pathArcLengthDivisions);
    path.arcLengthDivisions = Number.isFinite(divisions) ? Math.max(1, Math.floor(divisions)) : 1000;

    // Remove consecutive duplicates before calculating directions. The authored
    // points remain the source of every coordinate; duplicates simply cannot
    // form a usable line or corner.
    const cleanPoints = [];
    for (const point of points) {
      if (!cleanPoints.length || cleanPoints[cleanPoints.length - 1].distanceToSquared(point) > 1e-10) {
        cleanPoints.push(point.clone());
      }
    }
    if (this.config.loopPath && cleanPoints.length > 1
      && cleanPoints[0].distanceToSquared(cleanPoints[cleanPoints.length - 1]) <= 1e-10) {
      cleanPoints.pop();
    }
    if (cleanPoints.length < 2) return path;

    const count = cleanPoints.length;
    const closed = Boolean(this.config.loopPath);
    const corners = cleanPoints.map(() => null);
    const cornerRadius = Math.max(0, Number(this.config.cornerRadius) || 0);
    const isCorner = (previous, current, next) => {
      const incoming = current.clone().sub(previous);
      const outgoing = next.clone().sub(current);
      if (incoming.lengthSq() <= 1e-10 || outgoing.lengthSq() <= 1e-10) return false;
      incoming.normalize();
      outgoing.normalize();
      // Parallel directions, including a 180-degree reversal, are collinear.
      return Math.abs(incoming.cross(outgoing).length()) > 1e-5;
    };

    const firstCorner = closed ? 0 : 1;
    const lastCorner = closed ? count : count - 1;
    for (let index = firstCorner; index < lastCorner; index++) {
      const previousIndex = (index - 1 + count) % count;
      const nextIndex = (index + 1) % count;
      const previous = cleanPoints[previousIndex];
      const current = cleanPoints[index];
      const next = cleanPoints[nextIndex];
      if (!isCorner(previous, current, next) || cornerRadius <= 0) continue;

      const incomingLength = current.distanceTo(previous);
      const outgoingLength = next.distanceTo(current);
      const distance = Math.min(cornerRadius, incomingLength * 0.5, outgoingLength * 0.5);
      if (distance <= 1e-5) continue;

      const incomingDirection = current.clone().sub(previous).normalize();
      const outgoingDirection = next.clone().sub(current).normalize();
      corners[index] = {
        entry: current.clone().addScaledVector(incomingDirection, -distance),
        control: current.clone(),
        exit: current.clone().addScaledVector(outgoingDirection, distance),
      };
    }

    const entryPoint = index => corners[index]?.entry ?? cleanPoints[index];
    const exitPoint = index => corners[index]?.exit ?? cleanPoints[index];
    const addLine = (start, end) => {
      if (start.distanceToSquared(end) > 1e-10) {
        const curve = new THREE.LineCurve3(start, end);
        curve.arcLengthDivisions = path.arcLengthDivisions;
        path.add(curve);
      }
    };
    const addCorner = index => {
      const corner = corners[index];
      if (corner) {
        const curve = new THREE.QuadraticBezierCurve3(corner.entry, corner.control, corner.exit);
        curve.arcLengthDivisions = path.arcLengthDivisions;
        path.add(curve);
      }
    };

    if (closed) {
      // Start at the first waypoint's outgoing segment. If waypoint 001 is
      // rounded, this is its corner exit, making reset seamless into 002.
      const start = exitPoint(0);
      let previousExit = start;
      for (let step = 1; step < count; step++) {
        const index = step % count;
        addLine(previousExit, entryPoint(index));
        addCorner(index);
        previousExit = exitPoint(index);
      }
      addLine(previousExit, entryPoint(0));
      addCorner(0);
    } else {
      addLine(cleanPoints[0], entryPoint(1));
      addCorner(1);
      for (let index = 2; index < count; index++) {
        addLine(exitPoint(index - 1), entryPoint(index));
        addCorner(index);
      }
      addLine(exitPoint(count - 1), cleanPoints[count - 1]);
    }

    return path;
  }

  _createDebugVisualization() {
    const scene = this.root.parent;
    if (!scene || !this.path) return;
    this.debugRoot = new THREE.Group();
    this.debugRoot.name = 'DroneA_DebugPath';
    const samples = Math.max(32, this.points.length * 16);
    const positions = this.path.getPoints(samples).flatMap(point => point.toArray());
    const line = this.config.loopPath ? new THREE.LineLoop(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)),
      new THREE.LineBasicMaterial({ color: 0x36e6ff }),
    ) : new THREE.Line(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)),
      new THREE.LineBasicMaterial({ color: 0x36e6ff }),
    );
    this.debugRoot.add(line);
    for (const point of this.points) {
      const marker = new THREE.Mesh(
        new THREE.SphereGeometry(0.15, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xffc107 }),
      );
      marker.position.copy(point);
      this.debugRoot.add(marker);
    }
    this.directionArrow = new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), new THREE.Vector3(), 1, 0xff3d00);
    this.debugRoot.add(this.directionArrow);
    scene.add(this.debugRoot);
  }

  _setState(nextState) {
    if (this.state === nextState) return;
    this._log('info', `State transition: ${this.state} -> ${nextState}`);
    this.state = nextState;
  }

  _log(level, message, ...args) {
    console[level]?.(`[DroneController][${this.droneId}] ${message}`, ...args);
  }

  _updateHeadTracking(dt) {
    if (!this.headTracking?.enabled) return;
    const detection = this.detection;
    const detected = detection?.detectionState === DRONE_DETECTION_STATES.DETECTED;
    const activelyTracking = this.studentCreated ? this.studentTargetVisible : detected;
    let targetPosition = null;
    if (activelyTracking) {
      const player = this.engine?.findPlayer?.() ?? this.engine?.player;
      const minimumVisibleRatio = Math.max(0, Number(detection?.config?.detectionMinimumVisibleRatio) || 0.4);
      const visibleNow = this.studentCreated
        ? this.studentTargetVisible
        : (Number(detection?.visibleRatio) >= minimumVisibleRatio);
      if (visibleNow) {
        targetPosition = detection?.getTargetAimPosition?.(player, this._headTargetPosition) ?? null;
      } else if (detection?.lastKnownPlayerPosition) {
        // During detection hysteresis, retain only the detector's last known
        // position. Never use the hidden player's live position for DroneA.
        targetPosition = detection.lastKnownPlayerPosition;
      }
    }
    const patrolResting = this.studentCreated && this.studentConfiguredMovementMode === 'WAYPOINT'
      && this.studentMode !== 'CHASE' && this.studentMode !== 'SEARCH'
      && this.studentWaypointIdle.active && !this._isInjuredState() && !activelyTracking;
    if (patrolResting) {
      if (this.studentWaypointScanRemaining > 0) {
        this.studentWaypointScanRemaining = Math.max(0, this.studentWaypointScanRemaining - dt);
        if (this.studentWaypointScanRemaining === 0) {
          this.studentWaypointScanTarget = null;
          this.studentWaypointScanGap = 4 + Math.random() * 4;
        } else targetPosition = this.studentWaypointScanTarget;
      } else {
        this.studentWaypointScanGap -= dt;
        if (this.studentWaypointScanGap <= 0) {
          this.root.getWorldPosition(this._worldPosition);
          const angle = (Math.random() - 0.5) * 1.1;
          this.studentWaypointScanTarget = new THREE.Vector3(
            this._worldPosition.x + Math.sin(angle) * 4,
            this._worldPosition.y + (Math.random() - 0.5) * 0.25,
            this._worldPosition.z + Math.cos(angle) * 4,
          );
          this.studentWaypointScanRemaining = 1.4 + Math.random() * 1.2;
          targetPosition = this.studentWaypointScanTarget;
        }
      }
    } else {
      this.studentWaypointScanRemaining = 0;
      this.studentWaypointScanTarget = null;
      this.studentWaypointScanGap = 4 + Math.random() * 4;
    }
    const suspended = this._isInjuredState();
    this.headTracking.update(dt, targetPosition,
      (activelyTracking || patrolResting) && Boolean(targetPosition), suspended);
    if (this.headTracking.config.debug) {
      this.headTrackingDiagnostics = this.headTracking.getDiagnostics();
    }
  }

  _setRootWorldPosition(position) {
    if (!this.root) return;
    if (this.root.parent) {
      this.root.parent.updateMatrixWorld(true);
      this.root.position.copy(this.root.parent.worldToLocal(position.clone()));
    } else this.root.position.copy(position);
  }

  _setRootWorldQuaternion(quaternion) {
    if (!this.root || !quaternion) return;
    if (this.root.parent) {
      const parentWorld = this.root.parent.getWorldQuaternion(new THREE.Quaternion());
      this.root.quaternion.copy(parentWorld).invert().multiply(quaternion);
    } else this.root.quaternion.copy(quaternion);
  }

  _isInjuredState() {
    return this.verticalState === DRONE_VERTICAL_STATES.INJURED
      || this.verticalState === DRONE_VERTICAL_STATES.SETTLED
      || this.verticalState === DRONE_VERTICAL_STATES.RESTORING;
  }

  /** Small collision-aware flight disturbance before the Tornado defeats stabilization. */
  addTornadoFlightAcceleration(acceleration, dt) {
    if (!this.valid || this._isInjuredState()) return false;
    this._tornadoFlightVelocity.addScaledVector(acceleration, Math.max(0, Number(dt) || 0));
    if (this._tornadoFlightVelocity.length() > 10) this._tornadoFlightVelocity.setLength(10);
    return true;
  }

  /** Laser hits reuse the collision-aware stabilized displacement, never injury. */
  applyLaserKnockback(velocity) {
    if (!this.valid || this._isInjuredState() || this.caughtSequenceActive) return false;
    return this.addTornadoFlightAcceleration(new THREE.Vector3(velocity.x, 0, velocity.z), 1);
  }

  getTornadoControlledVelocity() {
    const body = this._injuredBody();
    if (body?.isDynamic?.()) return body.linvel?.() ?? { x: 0, y: 0, z: 0 };
    const velocity = body?.linvel?.() ?? { x: 0, y: 0, z: 0 };
    let x = velocity.x || 0;
    let y = this.verticalVelocity || velocity.y || 0;
    let z = velocity.z || 0;
    if (this.moving && this.config.movementEnabled && this.state === DRONE_STATES.PATROL && this.pathLength > 0) {
      const tangent = this._patrolTangentAtDistance(this.distance, new THREE.Vector3());
      const speed = Math.max(0, Number(this.config.movementSpeed) || 0)
        * (Number(this._dynamicPushSpeedScale) || 1);
      x = tangent.x * speed;
      z = tangent.z * speed;
    }
    return {
      x: x + this._tornadoFlightVelocity.x,
      y: y + this._tornadoFlightVelocity.y,
      z: z + this._tornadoFlightVelocity.z,
    };
  }

  /** Promote the existing proxy body and reuse DroneA's injury recovery lifecycle. */
  beginTornadoPhysicalInteraction({ reason = 'Tornado requested dynamic interaction' } = {}) {
    const body = this._injuredBody();
    if (!this.valid || !body || !this.collisionInfo?.collider) return false;
    this.endCaughtSequence();
    this._tornadoRecoveryBlocked = true;
    if (this.verticalState === DRONE_VERTICAL_STATES.INJURED && body.isDynamic?.()) {
      body.wakeUp?.();
      return true;
    }

    const linear = body.isDynamic?.()
      ? (body.linvel?.() ?? { x: 0, y: 0, z: 0 })
      : this.getTornadoControlledVelocity();
    const angular = body.angvel?.() ?? { x: 0, y: 0, z: 0 };
    this._lastTornadoTransitionVelocityBefore = { x: linear.x, y: linear.y, z: linear.z };
    this._lastTornadoTransitionReason = reason;
    const transitioned = this.triggerInjuredFall({
      linearVelocity: {
        x: linear.x,
        y: linear.y,
        z: linear.z,
      },
      angularVelocity: { x: angular.x, y: angular.y, z: angular.z },
      preserveLinearVelocity: true,
    });
    if (transitioned) {
      const dynamicVelocity = this._injuredBody()?.linvel?.() ?? linear;
      this._lastTornadoTransitionVelocityAfter = { x: dynamicVelocity.x, y: dynamicVelocity.y, z: dynamicVelocity.z };
      this._lastTornadoMomentumPreserved = Math.hypot(
        dynamicVelocity.x - linear.x,
        dynamicVelocity.y - linear.y,
        dynamicVelocity.z - linear.z,
      ) < 0.25;
      this._tornadoFlightVelocity.set(0, 0, 0);
    }
    return transitioned;
  }

  setTornadoRecoveryBlocked(blocked) {
    const next = Boolean(blocked);
    if (next === this._tornadoRecoveryBlocked) return;
    this._tornadoRecoveryBlocked = next;
    if (!next) {
      this.injuredSettleElapsed = 0;
      this.injuredRestoreDelayElapsed = 0;
    }
  }

  getTornadoInteractionState() {
    const body = this._injuredBody();
    return {
      droneId: this.droneId,
      navigationState: this.state,
      verticalState: this.verticalState,
      rigidBodyType: body?.isDynamic?.() ? 'dynamic' : 'kinematic',
      mass: Number(this.config.injuredMass) || Number(body?.mass?.()) || 25,
      linearVelocity: body?.linvel?.() ?? { x: 0, y: 0, z: 0 },
      angularVelocity: body?.angvel?.() ?? { x: 0, y: 0, z: 0 },
      flightSuspended: Boolean(body?.isDynamic?.()),
      recoveryRestricted: this._tornadoRecoveryBlocked,
      controlledLinearVelocity: this.getTornadoControlledVelocity(),
      transitionReason: this._lastTornadoTransitionReason ?? null,
      transitionVelocityBefore: this._lastTornadoTransitionVelocityBefore ?? null,
      transitionVelocityAfter: this._lastTornadoTransitionVelocityAfter ?? null,
      transitionMomentumPreserved: this._lastTornadoMomentumPreserved ?? null,
    };
  }

  _captureRecoveryHeading() {
    this.root.getWorldQuaternion(this._rootWorldQuaternion);
    this._restoreHeading.set(0, 0, 1).applyQuaternion(this._rootWorldQuaternion).setY(0);
    if (this._restoreHeading.lengthSq() < 1e-8) this._restoreHeading.set(0, 0, 1);
    else this._restoreHeading.normalize();
  }

  _configureRestoreTarget() {
    const yaw = Math.atan2(this._restoreHeading.x, this._restoreHeading.z);
    this._restoreTargetWorldQuaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    if (this.root.parent) {
      const parentWorld = this.root.parent.getWorldQuaternion(new THREE.Quaternion());
      this._restoreTargetLocalQuaternion.copy(parentWorld).invert()
        .multiply(this._restoreTargetWorldQuaternion);
    } else this._restoreTargetLocalQuaternion.copy(this._restoreTargetWorldQuaternion);
  }

  _injuredBody() { return this.collisionInfo?.body ?? null; }

  _promoteToInjuredBody() {
    const id = this.collisionInfo?.id;
    if (id === undefined || !this.physics?.promoteKinematicToDynamic) return false;
    const entry = this.physics.bodies.get(id) ?? this.physics.promoteKinematicToDynamic(id, {
      mass: Math.max(0.01, Number(this.config.injuredMass) || 25),
      restitution: THREE.MathUtils.clamp(Number(this.config.injuredRestitution) || 0.4, 0, 1),
      friction: Math.max(0, Number(this.config.injuredFriction) || 0.6),
      linearDamping: Math.max(0, Number(this.config.injuredLinearDamping) || 0.3),
      angularDamping: Math.max(0, Number(this.config.injuredAngularDamping) || 0.5),
      ccd: true,
    });
    return Boolean(entry);
  }

  _demoteFromInjuredBody() {
    const id = this.collisionInfo?.id;
    if (id === undefined || !this.physics?.demoteDynamicToKinematic) return false;
    const demoted = Boolean(this.physics.demoteDynamicToKinematic(id));
    if (demoted) {
      this._pendingInjuredLinearImpulse = null;
      this._pendingInjuredAngularImpulse = null;
      this._pendingInjuredLinearVelocity = null;
      this._pendingInjuredAngularVelocity = null;
      this._pendingInjuredPreserveLinearVelocity = false;
      this._pendingInjuredLaunch = null;
    }
    return demoted;
  }

  _applyPendingInjuredImpulse() {
    const body = this._injuredBody();
    if (!body?.isDynamic?.()) return false;
    if (this._pendingInjuredLinearVelocity && this._pendingInjuredPreserveLinearVelocity) {
      body.setLinvel?.(this._pendingInjuredLinearVelocity, true);
      this._pendingInjuredLinearVelocity = null;
      this._pendingInjuredPreserveLinearVelocity = false;
    }
    const targetMass = Math.max(0.01, Number(this.config.injuredMass) || 25);
    const mass = Math.max(0, Number(body.mass?.()) || 0);
    // setAdditionalMass is committed by Rapier at the next physics step. Do
    // not apply a launch impulse against the temporary collider-only mass.
    if (mass + 1e-3 < targetMass) return false;

    if (this._pendingInjuredLaunch) {
      const { angle, horizontal, upward, spin } = this._pendingInjuredLaunch;
      body.applyImpulse?.({
        x: Math.cos(angle) * horizontal * mass,
        y: upward * mass,
        z: Math.sin(angle) * horizontal * mass,
      }, true);
      body.applyTorqueImpulse?.({
        x: (Math.random() - 0.5) * spin * mass,
        y: (Math.random() - 0.5) * spin * mass,
        z: (Math.random() - 0.5) * spin * mass,
      }, true);
    } else {
      if (this._pendingInjuredLinearVelocity) {
        const velocity = this._pendingInjuredLinearVelocity;
        body.applyImpulse?.({ x: velocity.x * mass, y: velocity.y * mass, z: velocity.z * mass }, true);
      } else if (this._pendingInjuredLinearImpulse) body.applyImpulse?.(this._pendingInjuredLinearImpulse, true);
      if (this._pendingInjuredAngularVelocity) {
        const angularVelocity = this._pendingInjuredAngularVelocity;
        body.applyTorqueImpulse?.({ x: angularVelocity.x * mass, y: angularVelocity.y * mass, z: angularVelocity.z * mass }, true);
      } else if (this._pendingInjuredAngularImpulse) body.applyTorqueImpulse?.(this._pendingInjuredAngularImpulse, true);
    }
    this._pendingInjuredLinearImpulse = null;
    this._pendingInjuredAngularImpulse = null;
    this._pendingInjuredLinearVelocity = null;
    this._pendingInjuredAngularVelocity = null;
    this._pendingInjuredPreserveLinearVelocity = false;
    this._pendingInjuredLaunch = null;
    return true;
  }

  /** Internal reusable entry point for explosions, impacts, and scripted attacks. */
  triggerInjuredFall({
    linearImpulse = null,
    angularImpulse = null,
    linearVelocity = null,
    angularVelocity = null,
    preserveLinearVelocity = false,
  } = {}) {
    if (!this.config.injuredFallingEnabled || !this.collisionInfo?.body) return false;
    this._cancelStudentDropTraversal('physical injury took control');
    const wasInjured = this._isInjuredState();
    if (!wasInjured) {
      this._injuredStateBefore = this.state;
      this._clearNavigationRecoveryState();
      this._captureRecoveryHeading();
      this._setState(DRONE_STATES.IDLE);
      this.verticalState = DRONE_VERTICAL_STATES.INJURED;
      this.injuredElapsed = 0;
    } else if (this.verticalState === DRONE_VERTICAL_STATES.RESTORING) {
      this.verticalState = DRONE_VERTICAL_STATES.INJURED;
      this.injuredElapsed = 0;
      this.injuredSettleElapsed = 0;
      this.injuredRestoreDelayElapsed = 0;
      this.injuredRestoreElapsed = 0;
      this._promoteToInjuredBody();
    } else if (this.verticalState === DRONE_VERTICAL_STATES.SETTLED) {
      this.verticalState = DRONE_VERTICAL_STATES.INJURED;
      this.injuredSettleElapsed = 0;
      this.injuredRestoreDelayElapsed = 0;
    }
    if (!this._promoteToInjuredBody() && !this.physics.bodies.has(this.collisionInfo.id)) return false;

    const body = this._injuredBody();
    body.wakeUp?.();
    this._pendingInjuredLaunch = null;
    this._pendingInjuredLinearVelocity = linearVelocity
      ? { x: Number(linearVelocity.x) || 0, y: Number(linearVelocity.y) || 0, z: Number(linearVelocity.z) || 0 }
      : null;
    this._pendingInjuredPreserveLinearVelocity = Boolean(preserveLinearVelocity && linearVelocity);
    this._pendingInjuredAngularVelocity = angularVelocity
      ? { x: Number(angularVelocity.x) || 0, y: Number(angularVelocity.y) || 0, z: Number(angularVelocity.z) || 0 }
      : null;
    this._pendingInjuredLinearImpulse = linearImpulse && !linearVelocity
      ? { x: Number(linearImpulse.x) || 0, y: Number(linearImpulse.y) || 0, z: Number(linearImpulse.z) || 0 }
      : null;
    this._pendingInjuredAngularImpulse = angularImpulse && !angularVelocity
      ? { x: Number(angularImpulse.x) || 0, y: Number(angularImpulse.y) || 0, z: Number(angularImpulse.z) || 0 }
      : null;
    this._applyPendingInjuredImpulse();
    this.injuredSettleElapsed = 0;
    this.injuredRestoreDelayElapsed = 0;
    this.injuredRestoreElapsed = 0;
    this.detection?.reset();
    return true;
  }

  triggerTestInjuredFall() {
    if (!this.config.injuredFallingEnabled) return false;
    if (!this.triggerInjuredFall()) return false;
    const angle = Math.random() * Math.PI * 2;
    const horizontal = Math.max(0, Number(this.config.injuredTestLaunchSpeed) || 8);
    const upward = Math.max(0, Number(this.config.injuredTestUpwardSpeed) || 10);
    const spin = Math.max(0, Number(this.config.injuredTestAngularSpeed) || 6);
    this._pendingInjuredLinearImpulse = null;
    this._pendingInjuredAngularImpulse = null;
    this._pendingInjuredLinearVelocity = null;
    this._pendingInjuredAngularVelocity = null;
    this._pendingInjuredPreserveLinearVelocity = false;
    this._pendingInjuredLaunch = { angle, horizontal, upward, spin };
    this._applyPendingInjuredImpulse();
    return true;
  }

  _injuredGroundSupport() {
    const collider = this.collisionInfo?.collider;
    if (!collider) return null;
    const center = collider.translation();
    const radius = Math.max(0.05, Number(collider.shape?.radius) || this._droneRadius || 0.45);
    return this._queryGround(center.x, center.z, center.y - radius, 20, 1);
  }

  _updateInjuredPhysics(dt) {
    const body = this._injuredBody();
    if (!body || !body.isDynamic?.()) return;
    this._applyPendingInjuredImpulse();
    const safeDt = Math.max(0, Number(dt) || 0);
    this.injuredElapsed += safeDt;
    if (this._tornadoRecoveryBlocked) {
      this.injuredSettleElapsed = 0;
      this.injuredRestoreDelayElapsed = 0;
      body.wakeUp?.();
      return;
    }
    const linear = body.linvel?.() ?? { x: 0, y: 0, z: 0 };
    const angular = body.angvel?.() ?? { x: 0, y: 0, z: 0 };
    const linearSpeed = Math.hypot(linear.x, linear.y, linear.z);
    const angularSpeed = Math.hypot(angular.x, angular.y, angular.z);
    this._injuredSupport = this._injuredGroundSupport();
    const linearThreshold = Math.max(0, Number(this.config.injuredSettleLinearThreshold) || 0.15);
    const angularThreshold = Math.max(0, Number(this.config.injuredSettleAngularThreshold) || 0.15);
    const quiet = Boolean(this._injuredSupport)
      && linearSpeed <= linearThreshold && angularSpeed <= angularThreshold;

    if (this.verticalState === DRONE_VERTICAL_STATES.INJURED) {
      if (quiet && this.injuredElapsed >= Math.max(0, Number(this.config.injuredMinimumDuration) || 1)) {
        this.injuredSettleElapsed += safeDt;
        if (this.injuredSettleElapsed >= Math.max(0, Number(this.config.injuredSettleDuration) || 1)) {
          this.verticalState = DRONE_VERTICAL_STATES.SETTLED;
          this.injuredRestoreDelayElapsed = 0;
        }
      } else this.injuredSettleElapsed = 0;
      return;
    }

    if (this.verticalState !== DRONE_VERTICAL_STATES.SETTLED) return;
    if (!quiet) {
      this.verticalState = DRONE_VERTICAL_STATES.INJURED;
      this.injuredSettleElapsed = 0;
      this.injuredRestoreDelayElapsed = 0;
      return;
    }
    this.injuredRestoreDelayElapsed += safeDt;
    if (this.injuredRestoreDelayElapsed >= Math.max(0, Number(this.config.injuredRestoreDelay) || 0.5)) {
      this._beginInjuredRestoration();
    }
  }

  _beginInjuredRestoration() {
    if (this.verticalState !== DRONE_VERTICAL_STATES.SETTLED) return false;
    const body = this.collisionInfo?.body;
    if (!body) return false;
    const translation = body.translation();
    const rotation = body.rotation();
    const dynamicPosition = new THREE.Vector3(translation.x, translation.y, translation.z);
    const dynamicRotation = new THREE.Quaternion(rotation.x, rotation.y, rotation.z, rotation.w);
    this._configureRestoreTarget();
    if (!this._demoteFromInjuredBody()) return false;
    // The dynamic body's final pose is authoritative. Preserve both parts of
    // the pose before any navigation state is rebuilt from the new location.
    this._setRootWorldPosition(dynamicPosition);
    this._setRootWorldQuaternion(dynamicRotation);
    this._syncCollisionBody();
    this._desiredWorldPosition.copy(dynamicPosition);
    this._lastAppliedWorldPosition.copy(dynamicPosition);
    this._reportInjuryRecoveryDiagnostic('initial restoration position', {
      position: dynamicPosition.toArray(),
      rotation: dynamicRotation.toArray(),
    });
    this.verticalState = DRONE_VERTICAL_STATES.RESTORING;
    this.injuredRestoreElapsed = 0;
    this.groundSupported = false;
    this._verticalPlan = null;
    return true;
  }

  _finishInjuredRestoration() {
    this.verticalState = DRONE_VERTICAL_STATES.GROUNDED;
    this.injuredRestoreElapsed = 0;
    this.injuredRestoreDelayElapsed = 0;
    this.injuredSettleElapsed = 0;
    this._injuredSupport = null;
    this.root.getWorldPosition(this._worldPosition);
    const support = this._injuredGroundSupport();
    if (support) {
      this.virtualFeetWorld.set(this._worldPosition.x, support.elevation, this._worldPosition.z);
      this.groundElevation = support.elevation;
      this.groundNormal.copy(support.normal);
      this.groundSupported = true;
    } else {
      this._resetVerticalStateFromRoot();
    }
    this._reportInjuryRecoveryDiagnostic('final restored position', {
      position: this._worldPosition.toArray(),
      virtualFeet: this.virtualFeetWorld.toArray(),
    });
    this.detection?.reset();
    this._setState(DRONE_STATES.IDLE);
    this._prepareInjuryNavigationRecovery();
    if (this.navigationManager && this.config.navigationEnabled) {
      if (!this._beginLocalRecovery('injured restoration', { fromInjury: true })) {
        this._beginRecovery('injured restoration', true);
      }
    } else {
      // Without a navigation manager, remain at the recovered location. A
      // normal patrol update would otherwise consume stale path coordinates.
      this._setIdleGroundPointFromCurrentPosition();
    }
  }

  _updateInjuredRestoration(dt) {
    if (this.verticalState !== DRONE_VERTICAL_STATES.RESTORING) return;
    const support = this._injuredGroundSupport();
    if (!support) {
      this.verticalState = DRONE_VERTICAL_STATES.INJURED;
      this.injuredElapsed = 0;
      this.injuredSettleElapsed = 0;
      this._promoteToInjuredBody();
      return;
    }
    const current = this.root.getWorldPosition(this._worldPosition);
    const target = this._collisionDesiredCenterWorld.set(
      current.x,
      support.elevation + this.config.hoverHeight - this._neutralBaseWorldOffsetY,
      current.z,
    );
    const duration = Math.max(0.001, Number(this.config.injuredRestoreDuration) || 1.5);
    const alpha = THREE.MathUtils.clamp((Math.max(0, Number(dt) || 0)) / duration, 0, 1);
    const step = target.clone().sub(current).multiplyScalar(alpha);
    const query = this._computeDroneMovement(step, dt, false, false);
    const accepted = this._constrainEnvironmentalMovement(step, query.movement);
    const upwardBlocked = step.y > 1e-5 && accepted.y < step.y - 1e-5;
    if (upwardBlocked) return;
    this._setRootWorldPosition(current.clone().add(accepted));
    this._syncCollisionBody();
    this.injuredRestoreElapsed += Math.max(0, Number(dt) || 0);
    const progress = THREE.MathUtils.clamp(this.injuredRestoreElapsed / duration, 0, 1);
    this.root.quaternion.slerp(this._restoreTargetLocalQuaternion, progress);
    const physical = this.collisionInfo.collider.translation();
    const targetPhysicalY = support.elevation
      + this.config.hoverHeight
      - this._neutralBaseWorldOffsetY
      + this._collisionOffsetLocal.y;
    const closeEnough = Math.abs(physical.y - targetPhysicalY) < 0.12;
    if (progress >= 1 && closeEnough) this._finishInjuredRestoration();
  }

  _setIdleGroundPointFromCurrentPosition() {
    this.root.getWorldPosition(this._worldPosition);
    this._idleGroundPoint.copy(this._worldPosition);
    this._idleGroundPoint.y = this.virtualFeetWorld.y;
    this._lastAppliedWorldPosition.copy(this._worldPosition);
  }

  _createGroundCastShape() {
    if (!this.physics?.RAPIER || this._groundCastShape) return;
    const radius = Math.max(0.01, Number(this.config.groundDetectionRadius) || 0.25);
    this._groundCastShape = this.physics.RAPIER.ColliderDesc.ball(radius).shape;
  }

  _groundQueryFilter(collider) {
    if (!collider || collider.isSensor?.()) return false;
    if (sameRapierCollider(collider, this.collisionInfo?.collider)) return false;
    const player = this.engine?.player;
    if (sameRapierCollider(collider, player?.collider)
      || sameRapierHandle(collider.parent?.(), player?.body)) return false;
    const mesh = this.physics?.meshFromColliderHandle?.(collider.handle);
    if (mesh?.userData?.noCollision || mesh?.userData?.noRender || mesh?.userData?.ignoreNavigation) return false;
    if (/^(?:Student)?DroneA/i.test(String(mesh?.name ?? mesh?.userData?.name ?? ''))) return false;
    if (collider.parent?.()?.isDynamic?.()) return false;
    return true;
  }

  _queryGround(x, z, feetY, downwardDistance, upwardDistance = 0) {
    this._groundSupport = null;
    if (!this.config.groundDetectionEnabled || !this.physics?.world || !this._groundCastShape) return null;
    const radius = Math.max(0.01, Number(this.config.groundDetectionRadius) || 0.25);
    const up = Math.max(0, upwardDistance);
    const down = Math.max(0, downwardDistance);
    const maxToi = up + down;
    if (maxToi <= 1e-7) return null;

    this._groundCastStart.set(x, feetY + up + radius, z);
    const maxSlopeNormalY = Math.cos(
      THREE.MathUtils.degToRad(Math.max(0, Number(this.config.maxGroundSlopeDegrees) || 50)),
    );
    const makeSupport = (collider, normal, surfaceY, distance) => {
      if (!collider || !normal || normal.y < maxSlopeNormalY || !Number.isFinite(surfaceY)
        || surfaceY > feetY + up + 1e-4 || surfaceY < feetY - down - 1e-4) return null;
      return {
        elevation: surfaceY,
        x,
        z,
        normal: new THREE.Vector3(normal.x, normal.y, normal.z).normalize(),
        collider,
        colliderHandle: collider.handle,
        bodyHandle: collider.parent?.()?.handle,
        distance,
      };
    };
    const hit = this.physics.world.castShape(
      this._groundCastStart,
      this._groundCastRotation,
      this._groundCastDirection,
      this._groundCastShape,
      0,
      maxToi,
      true,
      this.physics.RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
      WORLD_COLLISION_GROUPS,
      undefined,
      undefined,
      collider => this._groundQueryFilter(collider),
    );
    const shapeSupport = hit?.collider && hit.normal1
      ? makeSupport(hit.collider, hit.normal1, this._groundCastStart.y - hit.time_of_impact - radius,
        hit.time_of_impact)
      : null;
    if (shapeSupport) {
      this._groundSupport = shapeSupport;
      return shapeSupport;
    }

    // A sphere cast can meet a stair riser or its rounded edge before the
    // horizontal tread beneath the Drone. A vertical ray checks the actual
    // support column and avoids treating that side face as lost ground.
    const rayOrigin = { x, y: feetY + up, z };
    const rayHit = this.physics.world.castRayAndGetNormal?.(
      new this.physics.RAPIER.Ray(rayOrigin, { x: 0, y: -1, z: 0 }),
      maxToi,
      true,
      this.physics.RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
      WORLD_COLLISION_GROUPS,
      undefined,
      undefined,
      collider => this._groundQueryFilter(collider),
    );
    const raySupport = rayHit
      ? makeSupport(rayHit.collider, rayHit.normal, rayOrigin.y - rayHit.timeOfImpact, rayHit.timeOfImpact)
      : null;
    if (!raySupport) return null;
    this._groundSupport = raySupport;
    return raySupport;
  }

  _resolvePlayerNavigationSurface(player, playerPosition) {
    const navigation = this.navigationManager;
    if (!navigation || !playerPosition) return { point: null, surface: null, reason: 'navigation or Player position unavailable' };
    const explicitFeet = player?.getFeetPosition?.() ?? player?.movementController?.getFeetPosition?.();
    let feet;
    if (explicitFeet?.isVector3) feet = explicitFeet.clone();
    else if (Array.isArray(explicitFeet) && explicitFeet.length >= 3) feet = new THREE.Vector3(...explicitFeet);
    else if (explicitFeet && Number.isFinite(explicitFeet.x + explicitFeet.y + explicitFeet.z)) {
      feet = new THREE.Vector3(explicitFeet.x, explicitFeet.y, explicitFeet.z);
    } else {
      const shape = player?.collider?.shape;
      const radius = Number(shape?.radius);
      const halfHeight = Number(shape?.halfHeight);
      // Player.position is the capsule center. Rapier exposes capsule dimensions;
      // use those first and retain the game's current 1.8 m capsule as fallback.
      const feetOffset = Number.isFinite(radius) && Number.isFinite(halfHeight)
        ? radius + halfHeight : player?.collider ? 0.9 : 0;
      feet = new THREE.Vector3(playerPosition.x, playerPosition.y - feetOffset, playerPosition.z);
    }

    const maxDrop = Math.max(0, Number(navigation.dropLinkConfig?.maxDropHeight) || 5);
    const physical = this._queryGround(feet.x, feet.z, feet.y, Math.max(8, maxDrop + 3), 0.25);
    if (!physical) return { point: null, surface: null, feet, reason: 'no static physical ground beneath Player' };

    const direct = navigation.getSurfaceHeightAtXZ?.(feet.x, feet.z, physical.elevation);
    let candidate = direct && Math.abs(direct.height - physical.elevation) <= 0.35
      ? { position: new THREE.Vector3(feet.x, direct.height, feet.z), ...direct,
        horizontalDistance: 0, surface: direct }
      : null;
    if (!candidate) {
      const nearby = navigation.getNearbyPoints?.(
        new THREE.Vector3(feet.x, physical.elevation, feet.z),
        { maxVerticalDistance: 0.35, maxHorizontalDistance: 0.75, limit: 8 },
      ) ?? [];
      candidate = nearby.find(point => Math.abs(point.position.y - physical.elevation) <= 0.35) ?? null;
      if (candidate) {
        const candidateGround = this._queryGround(candidate.position.x, candidate.position.z,
          candidate.position.y, 0.35, 0.35);
        if (!candidateGround || Math.abs(candidateGround.elevation - candidate.position.y) > 0.35) candidate = null;
      }
    }
    if (!candidate || !navigation.isPositionNavigable?.(candidate.position)) {
      return { point: null, surface: null, feet, physical, reason: 'physical ground does not match a navigable surface' };
    }
    return {
      point: candidate.position.clone(),
      surface: { name: candidate.surfaceName ?? candidate.surface?.surfaceName ?? direct?.surfaceName ?? null,
        type: candidate.surfaceType ?? candidate.surface?.surfaceType ?? direct?.surfaceType ?? null,
        elevation: candidate.position.y, colliderHandle: physical.colliderHandle },
      feet,
      physical,
      reason: null,
    };
  }

  _landingOffset() {
    if (this.verticalState !== DRONE_VERTICAL_STATES.LANDING) return 0;
    const duration = Math.max(1e-4, Number(this.config.landingBobDuration) || 0.4);
    const progress = THREE.MathUtils.clamp(this.landingElapsed / duration, 0, 1);
    return -this.landingAmplitude * Math.sin(progress * Math.PI * 2) * Math.exp(-2 * progress);
  }

  _verticalVisualOffset() {
    if (this.verticalState === DRONE_VERTICAL_STATES.FALLING) return 0;
    if (this.verticalState === DRONE_VERTICAL_STATES.LANDING) return this._landingOffset();
    if (!this.config.hoveringEnabled) return 0;
    return Math.sin(this.elapsed * Math.PI * 2 * this.config.bobbingFrequency)
      * this.config.bobbingAmplitude;
  }

  _groundProbeTarget(point) {
    const target = { x: point.x, z: point.z };
    if (!this.collisionInfo || !this._droneCharacterController) return target;
    this.root.getWorldPosition(this._worldPosition);
    const delta = new THREE.Vector3(point.x - this._worldPosition.x, 0, point.z - this._worldPosition.z);
    if (delta.lengthSq() <= 1e-12) return target;
    this._syncCollisionBody();
    const environmental = this._computeDroneMovement(delta, 0, false, false);
    const accepted = this._constrainEnvironmentalMovement(delta, environmental.movement);
    target.x = this._worldPosition.x + accepted.x;
    target.z = this._worldPosition.z + accepted.z;
    return target;
  }

  _physicalGroundTarget(rootTarget) {
    if (!this.collisionInfo?.collider) return rootTarget;
    this.root.getWorldPosition(this._worldPosition);
    const physical = this.collisionInfo.collider.translation();
    return {
      x: rootTarget.x + physical.x - this._worldPosition.x,
      z: rootTarget.z + physical.z - this._worldPosition.z,
    };
  }

  _predictUpcomingGround(point, physicalGroundTarget, dt) {
    if (!this.navigationManager || !this.config.groundDetectionEnabled || !this._groundCastShape
      || !this.collisionInfo?.collider || this._tornadoFlightVelocity.lengthSq() > 1e-8) return null;
    const rootPosition = this.root.getWorldPosition(new THREE.Vector3());
    const moveX = point.x - rootPosition.x;
    const moveZ = point.z - rootPosition.z;
    const intendedDistance = Math.hypot(moveX, moveZ);
    if (intendedDistance <= 1e-5) return null;
    const directionX = moveX / intendedDistance;
    const directionZ = moveZ / intendedDistance;
    const radius = Math.max(0.05, Number(this._droneRadius) || Number(this.config.collisionRadius) || 0.45);
    const transitionLimit = Math.max(0, Number(this.config.maxStepHeight) || 0.25);
    const sampleDistance = Math.min(radius * 1.5,
      Math.max(radius, intendedDistance + Math.min(radius * 0.5, Math.max(0, Number(this.studentRequestedMovementSpeed) || 0) * Math.max(0, dt))));
    if (sampleDistance <= 1e-5) return null;
    const currentX = physicalGroundTarget.x;
    const currentZ = physicalGroundTarget.z;
    const currentGround = this.groundElevation;
    const currentNav = this.navigationManager.getSurfaceHeightAtXZ?.(currentX, currentZ, currentGround);
    const aheadX = currentX + directionX * sampleDistance;
    const aheadZ = currentZ + directionZ * sampleDistance;
    const aheadNav = this.navigationManager.getSurfaceHeightAtXZ?.(aheadX, aheadZ,
      currentNav?.height ?? currentGround);
    if (!currentNav || !aheadNav) return null;
    const navRise = aheadNav.height - currentNav.height;
    const predictionLead = THREE.MathUtils.clamp(Number(this.config.groundPredictionLead) || 0, 0, 1);
    const anticipatedHeight = THREE.MathUtils.lerp(currentNav.height, aheadNav.height, predictionLead);
    const maximumSampledRise = Math.tan(THREE.MathUtils.degToRad(
      Math.max(0, Number(this.config.maxGroundSlopeDegrees) || 50),
    )) * sampleDistance + transitionLimit + 0.05;
    const diagnostics = this.studentMovementDiagnostics;
    if (this.studentCreated && diagnostics) {
      diagnostics.currentNavMeshElevation = currentNav.height;
      diagnostics.upcomingNavMeshElevation = aheadNav.height;
      diagnostics.forwardGroundSamplingDistance = sampleDistance;
      diagnostics.maximumSupportedElevationTransition = transitionLimit;
    }
    const navStart = new THREE.Vector3(currentX, currentNav.height, currentZ);
    const navEnd = new THREE.Vector3(aheadX, aheadNav.height, aheadZ);
    if (!this.navigationManager.isRouteNavigable?.([navStart, navEnd], 8)) return null;
    if (Math.abs(navRise) > maximumSampledRise) return null;
    if (navRise < -1e-4) {
      const lowerSupport = this._queryGround(aheadX, aheadZ, currentGround,
        Math.max(Number(this.config.groundSnapDistance) || 0.15, Math.abs(navRise) + 0.1),
        Math.max(Number(this.config.groundSnapDistance) || 0.15, 0.1));
      if (lowerSupport && lowerSupport.elevation < currentGround - 1e-4
        && Math.abs(lowerSupport.elevation - aheadNav.height) <= transitionLimit + 0.1
        && this.studentCreated && diagnostics) {
        diagnostics.upcomingPhysicalGroundHeight = lowerSupport.elevation;
        diagnostics.descending = true;
      }
      if (lowerSupport
        && Math.abs(lowerSupport.elevation - aheadNav.height) <= transitionLimit + 0.1) {
        this._supportedStairDescent = lowerSupport.elevation < currentGround - 1e-4;
        // The physical tread heights are discrete; the validated NavMesh
        // surface between them supplies a continuous hover target.
        return { ...lowerSupport, elevation: anticipatedHeight, terrainDirection: 'DOWN' };
      }
      return null;
    }
    if (navRise <= 1e-4) return null;

    const predictiveRise = Math.max(transitionLimit + 0.05,
      Math.max(0, aheadNav.height - currentGround) + transitionLimit + 0.1);
    const predicted = this._queryGround(aheadX, aheadZ, currentGround,
      Math.max(Number(this.config.groundSnapDistance) || 0.15, 0.1), predictiveRise);
    if (!predicted || predicted.elevation < currentGround - transitionLimit - 1e-4
      || (predicted.elevation <= currentGround + 1e-4
        && this.virtualFeetWorld.y >= predicted.elevation - 0.05)
      || Math.abs(predicted.elevation - aheadNav.height) > transitionLimit + 0.1) return null;
    if (this.studentCreated && diagnostics) {
      diagnostics.upcomingPhysicalGroundHeight = predicted.elevation;
      diagnostics.ascending = predicted.elevation > currentGround + 1e-4
        || this.virtualFeetWorld.y < predicted.elevation - 0.05;
    }
    // Use the validated continuous NavMesh elevation as the hover target while
    // retaining the physical sample as proof that solid terrain supports it.
    return { ...predicted, elevation: anticipatedHeight, terrainDirection: 'UP' };
  }

  _isSmallNavigableGroundTransition(support, targetX, targetZ, currentFeetY) {
    if (this._isInjuredState() || this._tornadoFlightVelocity.lengthSq() > 1e-8) return false;
    if (!support || currentFeetY - support.elevation > Math.max(0, Number(this.config.maxStepHeight) || 0.25) + 0.1) {
      return false;
    }
    const surface = this.navigationManager?.getSurfaceHeightAtXZ?.(targetX, targetZ, support.elevation);
    return Boolean(surface && Math.abs(surface.height - support.elevation)
      <= Math.max(0, Number(this.config.maxStepHeight) || 0.25) + 0.1);
  }

  _updateVertical(dt, targetX, targetZ, referenceY, predictedSupport = null) {
    const safeDt = Math.max(0, Number(dt) || 0);
    this._verticalLandedThisFrame = false;
    const currentFeetY = this.virtualFeetWorld.y;
    let feetY = currentFeetY;
    let support = null;
    const groundEnabled = Boolean(this.config.groundDetectionEnabled);
    const maxStepHeight = Math.max(0, Number(this.config.maxStepHeight) || 0.25);
    const snapDistance = Math.max(0, Number(this.config.groundSnapDistance) || 0.15);

    if (!groundEnabled) {
      this.verticalState = DRONE_VERTICAL_STATES.GROUNDED;
      this.groundSupported = true;
      this.verticalVelocity = 0;
      this.groundElevation = currentFeetY;
    } else if (this.verticalState === DRONE_VERTICAL_STATES.FALLING) {
      const predictedStep = predictedSupport
        && Math.abs(predictedSupport.elevation - currentFeetY) <= maxStepHeight + 0.1;
      if (predictedStep && (predictedSupport.elevation > currentFeetY + 1e-4
        || predictedSupport.terrainDirection === 'DOWN')) {
        support = predictedSupport;
        feetY = THREE.MathUtils.lerp(currentFeetY, support.elevation,
          1 - Math.exp(-Math.max(0, Number(this.config.groundFollowSpeed) || 4) * safeDt));
        this.verticalState = DRONE_VERTICAL_STATES.GROUNDED;
        this.groundSupported = true;
        this.verticalVelocity = 0;
      } else {
      this._integrateUnsupportedFall(safeDt);
      const fallDistance = Math.max(snapDistance, -this.verticalVelocity * safeDt);
      support = this._queryGround(targetX, targetZ, currentFeetY, fallDistance, 0);
      if (!support) {
        // A short unsupported query caused by the drone moving off a tread edge
        // is still a supported stair descent when the next physical tread is
        // within the configured step height. Keep this separate from the
        // normal falling path so cliffs and larger drops retain gravity.
        const stepSupport = this._supportedStairDescent
          ? this._queryGround(targetX, targetZ, currentFeetY, maxStepHeight + 0.05, 0)
          : null;
        if (stepSupport && currentFeetY - stepSupport.elevation <= maxStepHeight + 1e-4) {
          support = stepSupport;
          feetY = THREE.MathUtils.lerp(currentFeetY, support.elevation,
            1 - Math.exp(-Math.max(0, Number(this.config.groundFollowSpeed) || 4) * safeDt));
          this.groundElevation = support.elevation;
          this.groundNormal.copy(support.normal);
          this.groundSupported = true;
          this.verticalState = DRONE_VERTICAL_STATES.GROUNDED;
          this.verticalVelocity = 0;
        }
      }
      if (support && this.verticalVelocity <= 0) {
        const boundedStairDescent = (this._supportedStairDescent
          && currentFeetY - support.elevation <= maxStepHeight + 0.1)
          || this._isSmallNavigableGroundTransition(support, targetX, targetZ, currentFeetY);
        if ((this.verticalState === DRONE_VERTICAL_STATES.GROUNDED && this.groundSupported)
          || boundedStairDescent) {
          // The bounded stair-recovery case above already set a smoothed feet
          // target. Keep a verified one-step descent from becoming a falling
          // and landing snap as the Drone reaches the lower tread.
          feetY = THREE.MathUtils.lerp(currentFeetY, support.elevation,
            1 - Math.exp(-Math.max(0, Number(this.config.groundFollowSpeed) || 4) * safeDt));
          this.groundElevation = support.elevation;
          this.groundNormal.copy(support.normal);
          this.groundSupported = true;
          this.verticalState = DRONE_VERTICAL_STATES.GROUNDED;
          this.verticalVelocity = 0;
        } else {
        this._verticalLandedThisFrame = true;
        feetY = support.elevation;
        this.groundElevation = support.elevation;
        this.groundNormal.copy(support.normal);
        this.groundSupported = true;
        const impactSpeed = Math.abs(this.verticalVelocity);
        this.verticalVelocity = 0;
        if (impactSpeed >= Math.max(0, Number(this.config.landingImpactThreshold) || 0.5)) {
          this.verticalState = DRONE_VERTICAL_STATES.LANDING;
          this.landingElapsed = 0;
          this.landingAmplitude = Math.min(
            Math.max(0, Number(this.config.landingBobAmplitude) || 0.12),
            impactSpeed * Math.max(0, Number(this.config.landingImpactScale) || 0.08),
          );
        } else {
          this.verticalState = DRONE_VERTICAL_STATES.GROUNDED;
          this.landingAmplitude = 0;
        }
        }
      } else {
        feetY = currentFeetY + this.verticalVelocity * safeDt;
        this.groundSupported = false;
      }
      }
    } else {
      // Treat bounded downward risers like supported steps instead of entering
      // the falling state for one frame and snapping onto the next tread.
      const directSupportQuery = this._queryGround(targetX, targetZ, currentFeetY,
        this._supportedStairDescent ? Math.max(snapDistance, maxStepHeight + 0.05) : snapDistance,
        maxStepHeight);
      const directSupport = directSupportQuery
        && directSupportQuery.elevation >= currentFeetY - maxStepHeight - 1e-4
        ? directSupportQuery : null;
      support = directSupport;
      const followingSupport = predictedSupport ?? directSupport;
      if (!followingSupport) {
        this.verticalState = DRONE_VERTICAL_STATES.FALLING;
        this.verticalVelocity = 0;
        this.groundSupported = false;
        this.landingElapsed = 0;
        this.landingAmplitude = 0;
        this._integrateUnsupportedFall(safeDt);
        feetY = currentFeetY + this.verticalVelocity * safeDt;
      } else {
        const followSpeed = Math.max(0, Number(this.config.groundFollowSpeed) || 4);
        const followAlpha = 1 - Math.exp(-followSpeed * safeDt);
        feetY = THREE.MathUtils.lerp(currentFeetY, followingSupport.elevation, followAlpha);
        if (!predictedSupport && Math.abs(feetY - followingSupport.elevation) < 1e-4) feetY = followingSupport.elevation;
        this.groundElevation = directSupport?.elevation ?? followingSupport.elevation;
        this.groundNormal.copy(directSupport?.normal ?? followingSupport.normal);
        this.groundSupported = true;
        this.verticalVelocity = 0;
        if (this.verticalState === DRONE_VERTICAL_STATES.LANDING) {
          this.landingElapsed += safeDt;
          if (this.landingElapsed >= Math.max(0, Number(this.config.landingBobDuration) || 0.4)) {
            this.verticalState = DRONE_VERTICAL_STATES.GROUNDED;
            this.landingAmplitude = 0;
            this.landingElapsed = 0;
          }
        } else {
          this.verticalState = DRONE_VERTICAL_STATES.GROUNDED;
        }
      }
    }

    this.virtualFeetWorld.y = feetY;
    this._verticalPlan = {
      feetY,
      referenceY,
      visualOffset: this._verticalVisualOffset(),
      supported: this.groundSupported,
      state: this.verticalState,
    };
    return this._verticalPlan;
  }

  _integrateUnsupportedFall(dt) {
    const worldGravityY = Number(this.physics?.world?.gravity?.y);
    const configuredGravity = Number(this.config.gravity);
    const gravity = Number.isFinite(worldGravityY) ? Math.abs(worldGravityY)
      : Math.max(0, Number.isFinite(configuredGravity) ? configuredGravity : 9.81);
    this.verticalVelocity -= gravity * Math.max(0, Number(dt) || 0);
  }

  _isDisplaced(threshold = this.config.displacementThreshold) {
    if (!this.root) return false;
    this.root.getWorldPosition(this._worldPosition);
    return Math.hypot(
      this._worldPosition.x - this._lastAppliedWorldPosition.x,
      this._worldPosition.z - this._lastAppliedWorldPosition.z,
    ) > Math.max(0, Number(threshold) || 0);
  }

  _isVerticallyDisplaced() {
    if (!this.root) return false;
    this.root.getWorldPosition(this._worldPosition);
    return Math.abs(this._worldPosition.y - this._lastAppliedWorldPosition.y)
      > Math.max(0, this.config.displacementThreshold);
  }

  _movementSpeed(baseSpeed, dt) {
    this._updateDynamicPushSpeed(dt);
    return Math.max(0, baseSpeed) * this._dynamicPushSpeedScale;
  }

  _recordStudentSpeed(baseSpeed, effectiveSpeed, source) {
    if (!this.studentCreated) return;
    const diagnostics = this.studentMovementDiagnostics;
    diagnostics.configuredPatrolSpeed = this.studentBehavior?.patrolSpeed ?? null;
    diagnostics.configuredChaseSpeed = this.studentBehavior?.chaseSpeed ?? null;
    diagnostics.effectiveBaseMovementSpeed = Number.isFinite(baseSpeed) ? baseSpeed : 0;
    diagnostics.activeSpeedSource = source;
    diagnostics.dynamicObjectPushSpeedMultiplier = this._dynamicPushSpeedScale;
    diagnostics.effectiveMovementSpeed = Number.isFinite(effectiveSpeed) ? effectiveSpeed : 0;
  }

  _updateDynamicPushSpeed(dt, contacts = null, requestedDelta = null) {
    if (!this.config.dynamicObjectPushingEnabled) {
      this._dynamicPushTargetScale = 1;
    } else if (contacts) {
      let target = 1;
      const minMultiplier = THREE.MathUtils.clamp(
        Number(this.config.dynamicObjectMinMovementMultiplier) || 0.25, 0, 1,
      );
      const pushMass = Math.max(0, Number(this.config.dynamicObjectPushMass) || 0);
      const requestedLength = requestedDelta
        ? Math.hypot(requestedDelta.x, requestedDelta.z) : 0;
      for (const collision of contacts) {
        const body = collision?.collider?.parent?.();
        if (!body?.isDynamic?.()) continue;
        const normal = collision.normal1;
        if (!normal || Math.abs(normal.y) > 0.55 || requestedLength <= 1e-8) continue;
        const into = (-normal.x * requestedDelta.x - normal.z * requestedDelta.z) / requestedLength;
        if (into <= 0.05) continue;
        const mass = Math.max(0, Number(body.mass?.()) || 0);
        const ratio = pushMass > 0 ? pushMass / (pushMass + mass) : 0;
        target = Math.min(target, minMultiplier + (1 - minMultiplier) * ratio);
      }
      this._dynamicPushTargetScale = target;
    }
    const transition = Math.max(0, Number(this.config.dynamicObjectPushSpeedTransition) || 0);
    if (transition <= 1e-6) this._dynamicPushSpeedScale = this._dynamicPushTargetScale;
    else {
      this._dynamicPushSpeedScale = THREE.MathUtils.lerp(
        this._dynamicPushSpeedScale,
        this._dynamicPushTargetScale,
        Math.min(1, Math.max(0, Number(dt) || 0) / transition),
      );
    }
  }

  /**
   * Apply one bounded, timestep-scaled force to each contacted dynamic body.
   * The target mass is used only to select resistance; it is never multiplied
   * into the impulse to manufacture equal acceleration.
   */
  _pushDynamicObjects(collisions, requestedDelta, dt) {
    if (!this.config.dynamicObjectPushingEnabled || !this.physics?.RAPIER) return;
    const safeDt = Math.max(1 / 240, Number(dt) || 0);
    const pushMass = Math.max(0, Number(this.config.dynamicObjectPushMass) || 0);
    const maxForce = Math.max(0, Number(this.config.dynamicObjectMaxPushForce) || 0);
    if (pushMass <= 0 || maxForce <= 0) return;
    const requestedLength = Math.hypot(requestedDelta.x, requestedDelta.z);
    if (requestedLength <= 1e-8) return;
    const requestedDirection = new THREE.Vector3(
      requestedDelta.x / requestedLength, 0, requestedDelta.z / requestedLength,
    );

    const seen = new Set();
    for (const collision of collisions || []) {
      const collider = collision?.collider;
      const body = collider?.parent?.();
      if (!body?.isDynamic?.() || seen.has(body.handle)) continue;
      seen.add(body.handle);
      const normal = collision.normal1;
      if (!normal || Math.abs(normal.y) > 0.55) continue;

      // Rapier's normal1 points out of the contacted body in this query path.
      const direction = new THREE.Vector3(-normal.x, 0, -normal.z);
      if (direction.lengthSq() <= 1e-8) continue;
      direction.normalize();
      if (direction.dot(requestedDirection) <= 0.05) continue;

      const mass = Math.max(0, Number(body.mass?.()) || 0);
      const velocity = body.linvel?.() ?? { x: 0, y: 0, z: 0 };
      const outwardSpeed = velocity.x * direction.x + velocity.z * direction.z;
      const desiredSpeed = requestedLength / safeDt;
      const speedError = Math.max(0, desiredSpeed - outwardSpeed);
      if (speedError <= 1e-5) continue;

      // This is a real force over the frame, capped independently of target
      // mass. The target's actual mass remains in Rapier's impulse response.
      const force = Math.min(maxForce, pushMass * speedError);
      const impulse = force * safeDt;
      const impulseVector = {
        x: direction.x * impulse,
        y: 0,
        z: direction.z * impulse,
      };
      const point = collision.point1 || collision.point2 || body.translation?.();
      if (point && typeof body.applyImpulseAtPoint === 'function') {
        body.applyImpulseAtPoint(impulseVector, point, true);
      } else {
        body.applyImpulse?.(impulseVector, true);
      }
    }
  }

  _createCollisionBody(bounds) {
    if (!this.physics?.world || !this.physics.RAPIER || this.collisionInfo) return;
    const center = bounds
      ? bounds.min.clone().add(bounds.max).multiplyScalar(0.5)
      : new THREE.Vector3(0, 0, 0);
    this._collisionOffsetLocal.set(
      center.x * this.root.scale.x,
      center.y * this.root.scale.y,
      center.z * this.root.scale.z,
    );
    const collider = this.physics.RAPIER.ColliderDesc
      .ball(Math.max(0.05, Number(this.config.collisionRadius) || 0.45))
      .setTranslation(...this._collisionOffsetLocal.toArray());
    this.collisionInfo = this.physics.addKinematic(
      this.root,
      [{ desc: collider, sensor: false }],
      { worldSpace: true },
    );
    this.characterRegistration = this.characterCollisionSystem?.register?.({
      id: `drone:${this.droneId}:${this.collisionInfo.collider.handle}`,
      identifier: this.droneId,
      body: this.collisionInfo.body,
      collider: this.collisionInfo.collider,
      controller: this._droneCharacterController,
      priority: 10,
      autonomous: true,
      canYield: true,
    }) ?? null;
    this._droneRadius = Number(this.collisionInfo.collider.shape?.radius) || 0;
    this._createGroundCastShape();
    this._droneCharacterController = this.physics.createCharacterController(this._droneControllerOffset);
    this._droneCharacterController.setSlideEnabled(true);
    // DroneA owns the only dynamic-body impulse path for this controller.
    // Keep Rapier's optional automatic kinematic push disabled if available.
    this._droneCharacterController.setApplyImpulsesToDynamicBodies?.(false);
    this._droneCharacterController.setMaxSlopeClimbAngle(Math.PI * 0.5);
    if (this.characterRegistration) this.characterRegistration.controller = this._droneCharacterController;
    this._log('info', 'Drone collider created.');
    if (this.config.collisionDebug && this.root.parent) {
      this.collisionDebugRoot = new THREE.LineSegments(
        new THREE.WireframeGeometry(new THREE.SphereGeometry(this.config.collisionRadius, 16, 10)),
        new THREE.LineBasicMaterial({ color: 0xff3030 }),
      );
      this.collisionDebugRoot.position.copy(this._collisionOffsetLocal);
      this.root.add(this.collisionDebugRoot);
    }
  }

  _syncCollisionBody() {
    if (this.collisionInfo?.id !== undefined) this.physics?.syncKinematicTransform(this.collisionInfo.id, true);
  }

  _constrainEnvironmentalMovement(requested, accepted) {
    const constrained = new THREE.Vector3(accepted.x, accepted.y, accepted.z);
    const requestedLength = Math.hypot(requested.x, requested.z);
    if (requestedLength > 1e-7) {
      const directionX = requested.x / requestedLength;
      const directionZ = requested.z / requestedLength;
      const along = constrained.x * directionX + constrained.z * directionZ;
      const forward = THREE.MathUtils.clamp(along, 0, requestedLength);
      constrained.x = directionX * forward;
      constrained.z = directionZ * forward;
    } else if (Math.abs(requested.y) > 1e-7) {
      const direction = Math.sign(requested.y);
      const along = constrained.y * direction;
      constrained.y = direction * THREE.MathUtils.clamp(along, 0, Math.abs(requested.y));
    }
    return constrained;
  }

  _computeDroneMovement(delta, dt = 0, avoidance = false, trackVelocity = true, allowNavMeshDeparture = false) {
    const system = this.characterCollisionSystem;
    if (system && this.characterRegistration) {
      return system.resolveMovement(this.characterRegistration, delta, this._droneCharacterController, {
        dt,
        avoidance,
        trackVelocity,
        navigationManager: this.navigationManager,
        navigationPosition: movement => new THREE.Vector3(
          this.virtualFeetWorld.x + movement.x,
          this.virtualFeetWorld.y,
          this.virtualFeetWorld.z + movement.z,
        ),
        allowNavMeshDeparture,
      });
    }

    this._droneCharacterController.computeColliderMovement(
      this.collisionInfo.collider,
      { x: delta.x, y: delta.y, z: delta.z },
      this.physics.RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
    );
    const movement = this._droneCharacterController.computedMovement();
    const contacts = [];
    for (let i = 0; i < this._droneCharacterController.numComputedCollisions(); i++) {
      const collision = this._droneCharacterController.computedCollision(i);
      if (collision) contacts.push(collision);
    }
    return { movement, adjusted: delta, contacts, avoidance: false, yielding: false, blockage: null };
  }

  _resolveCollision(startRoot, desiredRoot, dt = 0, { allowNavMeshDeparture = false } = {}) {
    const delta = desiredRoot.clone().sub(startRoot);
    if (!this.collisionInfo || !this._droneCharacterController) {
      return { position: desiredRoot, fraction: 1 };
    }
    if (delta.lengthSq() <= 1e-14) {
      if (this.characterCollisionSystem && this.characterRegistration) {
        this.characterCollisionSystem.resolveMovement(
          this.characterRegistration,
          delta,
          this._droneCharacterController,
          { dt, avoidance: false },
        );
      }
      return { position: desiredRoot, fraction: 1 };
    }
    this._syncCollisionBody();
    const dynamicMovement = this.collisionInfo.body?.isDynamic?.() === true;
    const externalMovement = this._tornadoFlightVelocity.lengthSq() > 1e-8;
    const autonomous = !dynamicMovement && !externalMovement && !this._isInjuredState()
      && (this.studentCreated
        ? this.studentCurrentSpeed > 0.02 && Boolean(this.studentActiveMovementTarget)
        : this.config.movementEnabled && this.moving && dt > 0);
    const query = this._computeDroneMovement(delta, dt, autonomous, true, allowNavMeshDeparture);
    const accepted = new THREE.Vector3(
      query.movement.x,
      query.movement.y,
      query.movement.z,
    );
    const actualIntent = query.adjusted ?? delta;
    this._updateDynamicPushSpeed(dt, query.contacts, actualIntent);
    this._pushDynamicObjects(query.contacts, actualIntent, dt);

    const horizontalLengthSq = delta.x * delta.x + delta.z * delta.z;
    let fraction = horizontalLengthSq > 1e-12
      ? THREE.MathUtils.clamp(
        (accepted.x * delta.x + accepted.z * delta.z) / horizontalLengthSq,
        0,
        1,
      )
      : Math.abs(delta.y) > 1e-7
        ? THREE.MathUtils.clamp(accepted.y / delta.y, 0, 1)
        : 1;
    if (query.avoidance && accepted.lengthSq() > 1e-8) fraction = 1;
    const position = startRoot.clone().add(accepted);
    return { position, fraction };
  }

  _advancePatrolDistance(distance, amount) {
    const next = distance + amount;
    return this.config.loopPath ? ((next % this.pathLength) + this.pathLength) % this.pathLength
      : THREE.MathUtils.clamp(next, 0, this.pathLength);
  }

  _nearestPatrolDistance(worldPosition) {
    if (!this._pathHorizontalSamples.length) return 0;
    let bestDistance = this._pathHorizontalSamples[0].distance;
    let bestDistanceSq = Infinity;
    for (const sample of this._pathHorizontalSamples) {
      const distanceSq = (sample.point.x - worldPosition.x) ** 2
        + (sample.point.z - worldPosition.z) ** 2;
      if (distanceSq < bestDistanceSq) {
        bestDistanceSq = distanceSq;
        bestDistance = sample.distance;
      }
    }
    return bestDistance;
  }

  _distanceToPatrolPath(worldPosition) {
    if (!this._pathHorizontalSamples.length) return Infinity;
    let bestDistanceSq = Infinity;
    for (const sample of this._pathHorizontalSamples) {
      bestDistanceSq = Math.min(
        bestDistanceSq,
        (sample.point.x - worldPosition.x) ** 2
          + (sample.point.z - worldPosition.z) ** 2,
      );
    }
    return Math.sqrt(bestDistanceSq);
  }

  _clearNavigationRecoveryState() {
    this.recoveryRoute = null;
    this.recoveryDistances = null;
    this.recoveryDistance = 0;
    this.recoveryTargetIndex = -1;
    this.recoverySegmentIndex = 1;
    this.retryRecoveryAt = 0;
    this.recoveryStuckElapsed = 0;
    this.recoveryProgressReference = 0;
    this.recoveryStuckAttempts = 0;
    this._clearLocalRecovery();
    this._clearRecoveryDebug();
  }

  _reportInjuryRecoveryDiagnostic(event, data = {}) {
    if (!this.config.injuredDebug) return;
    this._log('info', `[injured] ${event}`, data);
  }

  _prepareInjuryNavigationRecovery() {
    this.root.getWorldPosition(this._injuryRecoveryAnchor);
    this._lastAppliedWorldPosition.copy(this._injuryRecoveryAnchor);
    this._idleGroundPoint.set(
      this.virtualFeetWorld.x,
      this.virtualFeetWorld.y,
      this.virtualFeetWorld.z,
    );
    this._desiredWorldPosition.copy(this._injuryRecoveryAnchor);
    this.distance = this._nearestPatrolDistance(this.virtualFeetWorld);
    this._clearNavigationRecoveryState();
    this._injuryRecoveryFirstMovementReported = false;
    this._reportInjuryRecoveryDiagnostic('navigation recovery start', {
      position: this._injuryRecoveryAnchor.toArray(),
      virtualFeet: this.virtualFeetWorld.toArray(),
      nearestPatrolDistance: this.distance,
    });
  }

  _clearLocalRecovery() {
    this.localRecoveryPath = null;
    this.localRecoverySamples = [];
    this.localRecoveryLength = 0;
    this.localRecoveryDistance = 0;
    this.localRecoveryTargetDistance = 0;
    this._clearLocalRecoveryDebug();
  }

  _clearLocalRecoveryDebug() {
    this.localRecoveryDebugRoot?.traverse(object => {
      object.geometry?.dispose?.();
      object.material?.dispose?.();
    });
    this.localRecoveryDebugRoot?.removeFromParent();
    this.localRecoveryDebugRoot = null;
  }

  _beginLocalRecovery(reason, { fromInjury = false } = {}) {
    if (!this.navigationManager || !this.config.localRecoveryEnabled || !this.pathLength) return false;
    this.root.getWorldPosition(this._worldPosition);
    const displacement = fromInjury
      ? this._distanceToPatrolPath(this._worldPosition)
      : Math.hypot(
        this._worldPosition.x - this._lastAppliedWorldPosition.x,
        this._worldPosition.z - this._lastAppliedWorldPosition.z,
      );
    if (displacement > this.config.localRecoveryDistance) {
      this._log('info', 'Local recovery fallback:', { reason, displacement, cause: 'distance' });
      return false;
    }

    const targetDistance = this._advancePatrolDistance(this.distance, Math.max(0, this.config.localRecoveryLookAhead));
    const target = this._patrolPointAtDistance(targetDistance, new THREE.Vector3());
    const start = this._worldPosition.clone();
    start.y = this.virtualFeetWorld.y;
    const startTangent = this._patrolTangentAtDistance(this.distance, new THREE.Vector3());
    startTangent.y = 0;
    if (startTangent.lengthSq() > 1e-8) startTangent.normalize();
    const targetTangent = this._patrolTangentAtDistance(targetDistance, new THREE.Vector3());
    targetTangent.y = 0;
    if (targetTangent.lengthSq() > 1e-8) targetTangent.normalize();
    const span = Math.max(start.distanceTo(target), this.config.localRecoveryLookAhead);
    const control = start.clone().addScaledVector(startTangent, span * 0.5)
      .add(target.clone().addScaledVector(targetTangent, -span * 0.5)).multiplyScalar(0.5);
    const curved = new THREE.QuadraticBezierCurve3(start, control, target);
    curved.arcLengthDivisions = 64;
    const direct = new THREE.LineCurve3(start, target);
    direct.arcLengthDivisions = 32;
    const selected = this.navigationManager.isRouteNavigable(curved, 32) ? curved
      : this.navigationManager.isRouteNavigable(direct, 16) ? direct : null;
    if (!selected) {
      this._log('info', 'Local recovery fallback:', { reason, displacement, cause: 'route-invalid' });
      return false;
    }

    this._clearLocalRecovery();
    this.localRecoveryPath = selected;
    const localLookup = this._buildHorizontalCurveLookup(selected, 64);
    this.localRecoverySamples = localLookup.samples;
    this.localRecoveryLength = localLookup.length;
    this.localRecoveryDistance = 0;
    this.localRecoveryTargetDistance = targetDistance;
    this._setState(DRONE_STATES.LOCAL_RECOVER);
    this._log('info', 'Local recovery selected:', {
      reason,
      displacement,
      targetDistance,
      routeLength: this.localRecoveryLength,
    });
    this._updateLocalRecoveryDebug(target);
    return true;
  }

  _updateLocalRecoveryDebug(target) {
    if (!this.config.navigationDebug || !this.root?.parent || !this.localRecoveryPath) return;
    this._clearLocalRecoveryDebug();
    this.localRecoveryDebugRoot = new THREE.Group();
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(this.localRecoveryPath.getPoints(24)),
      new THREE.LineBasicMaterial({ color: 0x308cff }),
    );
    const targetMarker = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    targetMarker.position.copy(target);
    this.localRecoveryDebugRoot.add(line, targetMarker);
    this.root.parent.add(this.localRecoveryDebugRoot);
  }

  _updateLocalRecovery(dt) {
    if (!this.localRecoveryPath || this.localRecoveryLength <= 1e-6) {
      this._clearLocalRecovery();
      this._setState(DRONE_STATES.PATROL);
      return;
    }
    const previousDistance = this.localRecoveryDistance;
    const attemptedDistance = dt * this._movementSpeed(this.config.localRecoverySpeed, dt);
    this.localRecoveryDistance = Math.min(
      this.localRecoveryLength,
      this.localRecoveryDistance + attemptedDistance,
    );
    this._sampleHorizontalLookup(
      { samples: this.localRecoverySamples, length: this.localRecoveryLength },
      this.localRecoveryDistance,
      this._recoverySample,
    );
    const point = this._recoverySample;
    const acceptedFraction = this._applyPosition(point, dt);
    if (acceptedFraction < 1) this.localRecoveryDistance = previousDistance + attemptedDistance * acceptedFraction;
    if (!this._injuryRecoveryFirstMovementReported && this.localRecoveryDistance > 1e-6) {
      this._injuryRecoveryFirstMovementReported = true;
      this._reportInjuryRecoveryDiagnostic('first accepted recovery movement', {
        position: this.root.getWorldPosition(new THREE.Vector3()).toArray(),
        distance: this.localRecoveryDistance,
      });
    }
    this._sampleHorizontalLookup(
      { samples: this.localRecoverySamples, length: this.localRecoveryLength },
      Math.min(this.localRecoveryLength, this.localRecoveryDistance + 0.05),
      this._recoveryLookahead,
    );
    const lookAhead = this._recoveryLookahead;
    this._faceDirection(lookAhead.clone().sub(point), dt);
    if (this.directionArrow) this.directionArrow.position.copy(this._worldPosition);
    this.root.getWorldPosition(this._lastAppliedWorldPosition);
    if (this.localRecoveryDistance >= this.localRecoveryLength - this.config.localRecoveryArrivalTolerance) {
      this.distance = this.localRecoveryTargetDistance;
      this._clearLocalRecovery();
      this._setState(DRONE_STATES.PATROL);
      this.root.getWorldPosition(this._lastAppliedWorldPosition);
      this._log('info', 'Successful local recovery.');
    }
  }

  _patrolDistanceForWaypoint(index) {
    if (!this.path || !this.points[index]) return 0;
    let bestDistanceAlongPath = 0;
    let bestDistance = Infinity;
    for (const sample of this._pathHorizontalSamples) {
      const distance = (sample.point.x - this.points[index].x) ** 2
        + (sample.point.z - this.points[index].z) ** 2;
      if (distance < bestDistance) {
        bestDistance = distance;
        bestDistanceAlongPath = sample.distance;
      }
    }
    return bestDistanceAlongPath;
  }

  _beginRecovery(reason, force = false) {
    if (!this.navigationManager || !this.valid) return false;
    if (!force && this.elapsed < this.lastRecoveryAt + Math.max(0, this.config.repathCooldown)) {
      this.recoveryRoute = null;
      this._setState(DRONE_STATES.IDLE);
      this.retryRecoveryAt = this.lastRecoveryAt + Math.max(0, this.config.repathCooldown);
      return false;
    }

    this.root.getWorldPosition(this._worldPosition);
    this._worldPosition.y = this.virtualFeetWorld.y;
    const lockedIndex = this.state === DRONE_STATES.RECOVER ? this.recoveryTargetIndex : -1;
    const indices = lockedIndex >= 0
      ? [lockedIndex, ...this.points.map((_, index) => index).filter(index => index !== lockedIndex)]
      : this.points.map((_, index) => index);
    const candidates = [];
    for (const index of indices) {
      const candidate = { point: this.points[index], index };
      const route = this.navigationManager.findPath(this._worldPosition, candidate.point);
      if (!route) continue;
      let length = 0;
      for (let i = 1; i < route.length; i++) {
        length += Math.hypot(route[i].x - route[i - 1].x, route[i].z - route[i - 1].z);
      }
      if (lockedIndex === index && route.length >= 2) {
        this._commitRecoveryRoute({ ...candidate, route, length }, reason, true);
        return true;
      }
      if (route.length < 2) {
        if (this._worldPosition.distanceTo(candidate.point) <= Math.max(0, this.config.waypointArrivalTolerance)) {
          candidates.push({ ...candidate, route, length: 0 });
        }
        continue;
      }
      candidates.push({ ...candidate, route, length });
    }

    if (candidates.length) {
      const shortest = candidates.reduce((best, candidate) => {
        const equalLength = Math.abs(candidate.length - best.length) <= 1e-4;
        const lowerSuffix = (this.waypoints[candidate.index]?.index ?? candidate.index)
          < (this.waypoints[best.index]?.index ?? best.index);
        return candidate.length < best.length - 1e-4 || equalLength && lowerSuffix ? candidate : best;
      });
      this._commitRecoveryRoute(shortest, reason, lockedIndex >= 0 && shortest.index === lockedIndex);
      return true;
    }

    this._log('warn', 'No reachable patrol waypoint found.', { reason });
    this._enterStranded(reason);
    return false;
  }

  _enterStranded(reason) {
    this.recoveryRoute = null;
    this.recoveryDistances = null;
    this.recoveryDistance = 0;
    this.recoveryTargetIndex = -1;
    this.recoverySegmentIndex = 1;
    this._clearLocalRecovery();
    this._setIdleGroundPointFromCurrentPosition();
    this.strandedRetryElapsed = 0;
    this.recoveryStuckElapsed = 0;
    this.recoveryProgressReference = 0;
    this.recoveryStuckAttempts = 0;
    this._setState(DRONE_STATES.STRANDED);
    this._log('warn', 'Entered stranded state; scanning for the player.', { reason });
  }

  _commitRecoveryRoute(candidate, reason, destinationWasLocked = false) {
    const previousTargetIndex = this.recoveryTargetIndex;
    this.recoveryRoute = candidate.route;
    this.recoveryDistances = [0];
    for (let i = 1; i < candidate.route.length; i++) {
      this.recoveryDistances.push(
        this.recoveryDistances[i - 1]
        + Math.hypot(
          candidate.route[i].x - candidate.route[i - 1].x,
          candidate.route[i].z - candidate.route[i - 1].z,
        ),
      );
    }
    this.recoveryDistance = 0;
    this.recoverySegmentIndex = 1;
    this.recoveryStuckElapsed = 0;
    this.recoveryProgressReference = 0;
    const destinationChanged = previousTargetIndex >= 0 && previousTargetIndex !== candidate.index;
    this.recoveryTargetIndex = candidate.index;
    this.lastRecoveryAt = this.elapsed;
    this.retryRecoveryAt = 0;
    this.recoveryDestinationSelections += 1;
    this.recoveryRouteCalculations += 1;
    if (reason !== 'initial spawn') this.recoveryRecalculations += 1;
    this._setState(DRONE_STATES.RECOVER);
    this._log('info', 'Selected recovery waypoint:', this.waypoints[candidate.index]?.name ?? candidate.index);
    if (destinationChanged) this._log('info', 'Recovery destination changed:', {
      previous: this.waypoints[previousTargetIndex]?.name,
      next: this.waypoints[candidate.index]?.name,
    });
    this._log('info', 'Recovery route calculated:', {
      reason, locked: destinationWasLocked, points: candidate.route.length,
      distance: this.recoveryDistances[this.recoveryDistances.length - 1],
      routeCalculations: this.recoveryRouteCalculations,
    });
    this._reportInjuryRecoveryDiagnostic('selected recovery route', {
      waypoint: this.waypoints[candidate.index]?.name ?? candidate.index,
      routeLength: this.recoveryDistances[this.recoveryDistances.length - 1],
      points: candidate.route.length,
    });
    this._updateRecoveryDebug();
  }

  _sampleRecoveryRoute(distance, target, advanceSegment = true) {
    if (!this.recoveryRoute?.length || !this.recoveryDistances?.length) return null;
    const total = this.recoveryDistances[this.recoveryDistances.length - 1];
    if (total <= 1e-6) return target.copy(this.recoveryRoute[this.recoveryRoute.length - 1]);
    const clamped = THREE.MathUtils.clamp(distance, 0, total);
    let segment = Math.max(1, this.recoverySegmentIndex);
    while (segment < this.recoveryDistances.length && this.recoveryDistances[segment] < clamped) segment++;
    const startDistance = this.recoveryDistances[segment - 1];
    const span = this.recoveryDistances[segment] - startDistance;
    if (advanceSegment) this.recoverySegmentIndex = segment;
    return target.copy(this.recoveryRoute[segment - 1]).lerp(
      this.recoveryRoute[segment], span > 1e-6 ? (clamped - startDistance) / span : 0,
    );
  }

  _updateRecoveryDebug() {
    if (!this.config.navigationDebug || !this.root?.parent || !this.recoveryRoute) return;
    this._clearRecoveryDebug();
    this.recoveryDebugRoot = new THREE.Group();
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(this.recoveryRoute), new THREE.LineBasicMaterial({ color: 0xff8c00 }));
    const target = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff00ff }));
    target.position.copy(this.recoveryRoute[this.recoveryRoute.length - 1]);
    this.recoveryDebugRoot.add(line, target);
    this.root.parent.add(this.recoveryDebugRoot);
  }

  _clearRecoveryDebug() {
    this.recoveryDebugRoot?.traverse(object => { object.geometry?.dispose?.(); object.material?.dispose?.(); });
    this.recoveryDebugRoot?.removeFromParent();
    this.recoveryDebugRoot = null;
  }

  _finishRecovery() {
    const targetIndex = this.recoveryTargetIndex;
    this._setState(DRONE_STATES.PATROL);
    this.distance = this._patrolDistanceForWaypoint(targetIndex);
    this.recoveryRoute = null;
    this.recoveryDistances = null;
    this.recoveryTargetIndex = -1;
    this._clearRecoveryDebug();
    this.root.getWorldPosition(this._lastAppliedWorldPosition);
    this._log('info', 'Successful return to patrol.');
  }

  _updateRecovery(dt) {
    const total = this.recoveryDistances?.[this.recoveryDistances.length - 1] ?? 0;
    if (!this.recoveryRoute || total <= 1e-6) return this._finishRecovery();
    const previousDistance = this.recoveryDistance;
    const attemptedDistance = dt * this._movementSpeed(this.config.recoverySpeed, dt);
    this.recoveryDistance = Math.min(total, this.recoveryDistance + attemptedDistance);
    const previousSegment = this.recoverySegmentIndex;
    this._sampleRecoveryRoute(this.recoveryDistance, this._recoverySample);
    if (this.recoverySegmentIndex !== previousSegment) this._log('info', 'Recovery segment:', this.recoverySegmentIndex);
    const acceptedFraction = this._applyPosition(this._recoverySample, dt);
    if (acceptedFraction < 1) this.recoveryDistance = previousDistance + attemptedDistance * acceptedFraction;
    const minimumProgress = Math.max(0, Number(this.config.recoveryMinimumProgress) || 0.1);
    if (this.recoveryDistance - this.recoveryProgressReference >= minimumProgress) {
      this.recoveryProgressReference = this.recoveryDistance;
      this.recoveryStuckElapsed = 0;
      this.recoveryStuckAttempts = 0;
    } else {
      this.recoveryStuckElapsed += Math.max(0, Number(dt) || 0);
    }
    if (this.recoveryStuckElapsed >= Math.max(0, Number(this.config.recoveryStuckTimeout) || 5)) {
      this.recoveryStuckAttempts += 1;
      if (this.recoveryStuckAttempts >= 3 || !this._beginRecovery('recovery route physically blocked', true)) return;
      return;
    }
    if (!this._injuryRecoveryFirstMovementReported && this.recoveryDistance > 1e-6) {
      this._injuryRecoveryFirstMovementReported = true;
      this._reportInjuryRecoveryDiagnostic('first accepted recovery movement', {
        position: this.root.getWorldPosition(new THREE.Vector3()).toArray(),
        distance: this.recoveryDistance,
      });
    }
    this._sampleRecoveryRoute(Math.min(total, this.recoveryDistance + 0.05), this._recoveryLookahead, false);
    this._faceDirection(this._recoveryLookahead.clone().sub(this._recoverySample), dt);
    if (this.directionArrow) this.directionArrow.position.copy(this._worldPosition);
    this.root.getWorldPosition(this._lastAppliedWorldPosition);
    if (this.recoveryDistance >= total - Math.max(0, this.config.waypointArrivalTolerance)) this._finishRecovery();
  }

  _createGroundDebugVisualization() {
    if (this._groundDebugRoot || !this.root?.parent) return;
    const root = new THREE.Group();
    root.name = 'DroneA_GroundDebug';

    this._groundDebugFeet = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 10, 6),
      new THREE.MeshBasicMaterial({ color: 0x2cff57 }),
    );
    this._groundDebugSupport = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 10, 6),
      new THREE.MeshBasicMaterial({ color: 0xffd21f }),
    );
    this._groundDebugCast = new THREE.Mesh(
      new THREE.SphereGeometry(Math.max(0.01, Number(this.config.groundDetectionRadius) || 0.25), 12, 8),
      new THREE.MeshBasicMaterial({ color: 0x287bff, wireframe: true }),
    );
    const lineGeometry = new THREE.BufferGeometry().setAttribute(
      'position',
      new THREE.Float32BufferAttribute(new Float32Array(6), 3),
    );
    this._groundDebugLine = new THREE.Line(
      lineGeometry,
      new THREE.LineBasicMaterial({ color: 0x24e8ff }),
    );
    this._groundDebugNormal = new THREE.ArrowHelper(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(),
      0.5,
      0x24e8ff,
    );
    root.add(
      this._groundDebugFeet,
      this._groundDebugSupport,
      this._groundDebugCast,
      this._groundDebugLine,
      this._groundDebugNormal,
    );

    if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 96;
      const texture = new THREE.CanvasTexture(canvas);
      const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true }));
      label.scale.set(1.8, 0.34, 1);
      label.userData.canvas = canvas;
      label.userData.texture = texture;
      this._groundDebugLabel = label;
      root.add(label);
    }
    this.root.parent.add(root);
    this._groundDebugRoot = root;
    this._updateGroundDebug();
  }

  _updateGroundDebug() {
    if (!this._groundDebugRoot) return;
    const feet = this.virtualFeetWorld;
    this._groundDebugFeet.position.copy(feet);
    this._groundDebugFeet.material.color.set(
      this.verticalState === DRONE_VERTICAL_STATES.FALLING ? 0xff3030 : 0x2cff57,
    );
    this._groundDebugSupport.visible = Boolean(this._groundSupport);
    this._groundDebugNormal.visible = Boolean(this._groundSupport);
    if (this._groundSupport) {
      this._groundDebugSupport.position.set(feet.x, this._groundSupport.elevation, feet.z);
      this._groundDebugNormal.position.copy(this._groundDebugSupport.position);
      this._groundDebugNormal.setDirection(this._groundSupport.normal);
    }
    this._groundDebugCast.position.copy(this._groundCastStart);
    const positions = this._groundDebugLine.geometry.getAttribute('position');
    positions.setXYZ(0, feet.x, feet.y, feet.z);
    positions.setXYZ(1, feet.x, feet.y + this.config.hoverHeight, feet.z);
    positions.needsUpdate = true;
    this._groundDebugRoot.userData.verticalState = this.verticalState;
    this._groundDebugRoot.userData.verticalVelocity = this.verticalVelocity;
    this._groundDebugRoot.userData.groundElevation = this.groundElevation;

    if (this._groundDebugLabel && this.elapsed >= this._groundDebugLastLabelAt + 0.1) {
      const label = this._groundDebugLabel;
      const canvas = label.userData.canvas;
      const context = canvas.getContext('2d');
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.font = 'bold 30px monospace';
      context.fillStyle = '#ffffff';
      context.strokeStyle = '#08202b';
      context.lineWidth = 8;
      const injured = this.config.injuredDebug && this._isInjuredState()
        ? this.getInjuredDebugState()
        : null;
      const text = injured
        ? `${injured.verticalState}  v=${Math.hypot(...injured.linearVelocity).toFixed(2)} w=${Math.hypot(...injured.angularVelocity).toFixed(2)} r=${Math.min(1, injured.restorationProgress).toFixed(2)}`
        : `${this.verticalState}  vy=${this.verticalVelocity.toFixed(2)}`;
      context.strokeText(text, 8, 36);
      context.fillText(text, 8, 36);
      label.position.set(feet.x, feet.y + this.config.hoverHeight + 0.55, feet.z);
      label.userData.texture.needsUpdate = true;
      this._groundDebugLastLabel = text;
      this._groundDebugLastLabelAt = this.elapsed;
    }
  }

  setGroundDebug(enabled) {
    this.config.groundDebug = Boolean(enabled);
    if (this.config.groundDebug) {
      this._createGroundDebugVisualization();
      this._updateGroundDebug();
    } else if (this._groundDebugRoot) {
      this._groundDebugRoot.traverse(object => {
        object.geometry?.dispose?.();
        object.material?.map?.dispose?.();
        object.material?.dispose?.();
      });
      this._groundDebugRoot.removeFromParent();
      this._groundDebugRoot = null;
      this._groundDebugFeet = null;
      this._groundDebugSupport = null;
      this._groundDebugCast = null;
      this._groundDebugLine = null;
      this._groundDebugNormal = null;
      this._groundDebugLabel = null;
    }
  }

  toggleGroundDebug() { this.setGroundDebug(!this.config.groundDebug); }

  start() { this.moving = true; }
  stop() { this.moving = false; }

  getNavigationState() { return this.state; }
  getVerticalState() { return this.verticalState; }
  getInjuredDebugState() {
    const body = this._injuredBody();
    const linear = body?.linvel?.() ?? { x: 0, y: 0, z: 0 };
    const angular = body?.angvel?.() ?? { x: 0, y: 0, z: 0 };
    return {
      droneId: this.droneId,
      verticalState: this.verticalState,
      rigidBodyType: body?.bodyType?.()?.toString?.() ?? 'unknown',
      linearVelocity: [linear.x, linear.y, linear.z],
      angularVelocity: [angular.x, angular.y, angular.z],
      settlingTime: this.injuredSettleElapsed,
      restorationProgress: this.injuredRestoreElapsed
        / Math.max(0.001, Number(this.config.injuredRestoreDuration) || 1.5),
      playerDetectionEnabled: !this._isInjuredState() && this.config.playerDetectionEnabled,
    };
  }
  forceRecover() { return this._beginRecovery('manual request', true); }
  displaceTo(worldPosition) {
    const position = worldPosition?.isVector3 ? worldPosition : new THREE.Vector3().fromArray(worldPosition);
    this._setRootWorldPosition(position);
    this._resetVerticalStateFromRoot();
  }
  setNavigationDebug(enabled) {
    this.config.navigationDebug = Boolean(enabled);
    this.navigationManager?.setDebugEnabled(this.config.navigationDebug);
    if (this.config.navigationDebug) {
      if (!this.debugRoot) this._createDebugVisualization();
      this._updateRecoveryDebug();
    } else {
      this._clearRecoveryDebug();
      this._clearLocalRecoveryDebug();
      if (!this.config.debug) {
        this.debugRoot?.traverse(object => { object.geometry?.dispose?.(); object.material?.dispose?.(); });
        this.debugRoot?.removeFromParent();
        this.debugRoot = null;
        this.directionArrow = null;
      }
    }
  }
  toggleNavigationDebug() { this.setNavigationDebug(!this.config.navigationDebug); }

  setCollisionDebug(enabled) {
    this.config.collisionDebug = Boolean(enabled);
    if (this.config.collisionDebug && !this.collisionDebugRoot && this.root?.parent) {
      this.collisionDebugRoot = new THREE.LineSegments(
        new THREE.WireframeGeometry(new THREE.SphereGeometry(this.config.collisionRadius, 16, 10)),
        new THREE.LineBasicMaterial({ color: 0xff3030 }),
      );
      this.collisionDebugRoot.position.copy(this._collisionOffsetLocal);
      this.root.add(this.collisionDebugRoot);
    } else if (!this.config.collisionDebug && this.collisionDebugRoot) {
      this.collisionDebugRoot.geometry?.dispose?.();
      this.collisionDebugRoot.material?.dispose?.();
      this.collisionDebugRoot.removeFromParent();
      this.collisionDebugRoot = null;
    }
  }

  toggleCollisionDebug() { this.setCollisionDebug(!this.config.collisionDebug); }

  getDetectionState() { return this.detection?.detectionState ?? DRONE_DETECTION_STATES.UNAWARE; }
  getDetectionVisibleRatio() { return this.detection?.visibleRatio ?? 0; }
  _updateEyeAlertState() {
    const expiredLostStudentAlert = this.studentCreated && this.studentBehavior?.chase === true
      && Boolean(this.studentGiveUpReason) && !this.studentTargetVisible;
    const alert = (this.getDetectionState() === DRONE_DETECTION_STATES.DETECTED && !expiredLostStudentAlert)
      || this.caughtSequenceActive
      || (this.studentCreated && (this.studentMode === 'CHASE' || this.studentMode === 'SEARCH'));
    this.visual?.setEyeAlert?.(alert);
  }
  setDetectionDebug(enabled) { this.detection?.setDebug(enabled); }
  toggleDetectionDebug() { this.detection?.toggleDebug(); }

  setStudentWanderOrigin(position) {
    if (!this.studentCreated || this.studentWanderOriginInitialized || !position?.isVector3) return false;
    this.studentWanderOrigin = position.clone();
    this.studentWanderOriginInitialized = true;
    this.studentWanderStableElapsed = STUDENT_DRONE_WANDER_CONFIG.originStabilizeSeconds;
    this.studentWanderActivity = 'STARTUP_IDLE';
    this.studentWanderActivityElapsed = 0;
    return true;
  }

  followStudentWaypoint(system, idleFrequency = 0) {
    if (!this.studentCreated) return false;
    this.studentWaypointIdle.setFrequency(idleFrequency);
    this.studentWaypointSystem = system;
    this.studentPendingWanderOriginReset = false;
    this.studentConfiguredMovementMode = 'WAYPOINT';
    this.studentWaypointIndex = 0;
    this.studentWaypointLastCompletedIndex = -1;
    this.studentWaypointRevision = system.revision;
    this.studentWaypointRoute = null;
    this.studentWaypointRouteTargetId = null;
    this.studentWaypointRouteCompleted = false;
    this.studentWaypointRetryElapsed = STUDENT_DRONE_WANDER_CONFIG.retrySeconds;
    this.studentWaypointRouteFailureReason = null;
    this.studentWanderRoute = null;
    this.studentWanderDestination = null;
    this.studentWanderTurnTargetYaw = null;
    this.studentWaypointScanRemaining = 0;
    this.studentWaypointScanTarget = null;
    this.studentWanderActivity = 'IDLE';
    this.studentWanderActivityElapsed = 0;
    this.studentMode = this.studentMode === 'CHASE' ? 'CHASE' : 'IDLE';
    return true;
  }

  wanderStudent(resetOrigin = false) {
    if (!this.studentCreated) return false;
    this.studentConfiguredMovementMode = 'WANDER';
    if (this.studentWaypointSystem) {
      this.studentWaypointSystem = null;
      this.studentWaypointRoute = null;
      this.studentWaypointRouteTargetId = null;
      this.studentWaypointRevision = -1;
      this.studentWaypointIdle.setFrequency(0);
    }
    this.studentPendingWanderOriginReset = resetOrigin;
    if (this.studentMode !== 'CHASE' && !resetOrigin && this.studentWanderOriginInitialized) {
      const current = Math.hypot(this.virtualFeetWorld.x - this.studentWanderOrigin.x,
        this.virtualFeetWorld.z - this.studentWanderOrigin.z);
      if (current <= this.studentWanderRange + 0.05 && this.studentWanderActivity !== 'RETURN') return true;
    }
    this.studentWanderRoute = null;
    this.studentWanderDestination = null;
    this.studentWanderActivity = 'IDLE';
    this.studentWanderActivityElapsed = 0;
    return true;
  }

  _updateStudentWaypoint(dt, holdCurrentGroundPosition) {
    const system = this.studentWaypointSystem;
    if (!system || system.destroyed) {
      this.wanderStudent(false);
      return false;
    }
    if (this._isInjuredState() || this.verticalState === DRONE_VERTICAL_STATES.FALLING
      || this.verticalState === DRONE_VERTICAL_STATES.LANDING || this._tornadoFlightVelocity.lengthSq() > 1e-5) {
      this.studentMovementSuppressedReason = 'physical force or recovery has priority';
      holdCurrentGroundPosition();
      return true;
    }
    const idleEligible = this.groundSupported
      && this.verticalState !== DRONE_VERTICAL_STATES.FALLING
      && this.verticalState !== DRONE_VERTICAL_STATES.LANDING;
    if (this.studentWaypointIdle.active) {
      if (this.studentWaypointIdle.update(dt, { eligible: idleEligible })) {
        this.studentMovementSuppressedReason = 'intentional waypoint rest';
        holdCurrentGroundPosition();
        return true;
      }
    }
    if (system.revision !== this.studentWaypointRevision) {
      this.studentWaypointRevision = system.revision;
      this.studentWaypointRoute = null;
      this.studentWaypointRouteTargetId = null;
      if (!system.count) this.studentWaypointIndex = 0;
      else this.studentWaypointIndex = Math.min(this.studentWaypointIndex, system.count - 1);
      this.studentWaypointRouteCompleted = false;
    }
    const points = system.points;
    if (!points.length) {
      this.studentWaypointRoute = null;
      this.studentWaypointRouteTargetId = null;
      this.studentMovementSuppressedReason = 'assigned waypoint system is empty';
      holdCurrentGroundPosition();
      return true;
    }
    this.studentWaypointIndex = Math.min(this.studentWaypointIndex, points.length - 1);
    const point = points[this.studentWaypointIndex];
    if (!point?.valid || !point.resolvedPosition) {
      this.studentWaypointRouteFailureReason = point?.validationFailureReason ?? 'target waypoint is invalid';
      this.studentMovementSuppressedReason = this.studentWaypointRouteFailureReason;
      holdCurrentGroundPosition();
      return true;
    }
    const targetId = point.id;
    if (this.studentWaypointRouteCompleted && points.length === 1) {
      this.studentMovementSuppressedReason = 'single waypoint reached';
      holdCurrentGroundPosition();
      return true;
    }
    if (this.studentWaypointRouteCompleted && !system.loop) {
      this.studentMovementSuppressedReason = 'waypoint route completed';
      holdCurrentGroundPosition();
      return true;
    }
    if (this.studentWaypointRetryElapsed < STUDENT_DRONE_WANDER_CONFIG.retrySeconds) {
      this.studentWaypointRetryElapsed += dt;
      if (!this.studentWaypointRoute) {
        this.studentMovementSuppressedReason = this.studentWaypointRouteFailureReason ?? 'waiting to retry waypoint route';
        holdCurrentGroundPosition();
        return true;
      }
    }
    if (!this.studentWaypointRoute || this.studentWaypointRouteTargetId !== targetId) {
      this.studentWaypointRetryElapsed = 0;
      const nearby = this.navigationManager?.getNearbyPoints?.(this.virtualFeetWorld, {
        maxVerticalDistance: 2, maxHorizontalDistance: 0.75, limit: 1,
      });
      const start = nearby?.[0]?.position;
      const foundRoute = start && (this.navigationManager?.findWaypointPath
        ? this.navigationManager.findWaypointPath(start, point.resolvedPosition, { allowDrops: true })
        : this.navigationManager?.findPath?.(start, point.resolvedPosition, { allowDrops: true }));
      const route = cloneNavigationRoute(foundRoute);
      this._refreshDropRouteDiagnostics(route);
      if (!route?.length || !this.navigationManager?.isRouteNavigable?.(route)) {
        this.studentWaypointRoute = null;
        this.studentWaypointRouteFailureReason = !start ? 'Drone is not on a supported NavMesh surface'
          : 'No supported NavMesh route reaches the next waypoint';
        this.studentMovementSuppressedReason = this.studentWaypointRouteFailureReason;
        holdCurrentGroundPosition();
        return true;
      }
      this.studentWaypointRoute = route;
      this.studentWaypointRouteIndex = route.length > 1 ? 1 : 0;
      this.studentWaypointRouteTargetId = targetId;
      this.studentWaypointRouteFailureReason = null;
    }
    while (this.studentWaypointRouteIndex < this.studentWaypointRoute.length - 1
      && this.virtualFeetWorld.distanceTo(this.studentWaypointRoute[this.studentWaypointRouteIndex]) < 0.45) {
      this.studentWaypointRouteIndex++;
    }
    const waypointDrop = this.studentWaypointRoute.traversals?.find(traversal => traversal.type === 'DROP'
      && traversal.departureIndex === this.studentWaypointRouteIndex);
    if (waypointDrop && this._beginStudentDropTraversal(this.studentWaypointRoute, waypointDrop, 'waypoint')) {
      this.studentDropTraversal.pendingDestination = point.resolvedPosition.clone();
      this._updateStudentDropTraversal(dt);
      return true;
    }
    const target = this.studentWaypointRoute[this.studentWaypointRouteIndex] ?? point.resolvedPosition;
    const delta = target.clone().sub(this.virtualFeetWorld).setY(0);
    const distance = delta.length();
    if (distance < 0.4) {
      if (this.studentWaypointRouteIndex < this.studentWaypointRoute.length - 1) {
        this.studentWaypointRouteIndex++;
      } else {
        this.studentWaypointLastCompletedIndex = this.studentWaypointIndex;
        if (points.length === 1 || (!system.loop && this.studentWaypointIndex === points.length - 1)) {
          this.studentWaypointRouteCompleted = true;
          this.studentWaypointRoute = null;
        } else {
          this.studentWaypointIndex = (this.studentWaypointIndex + 1) % points.length;
          this.studentWaypointRoute = null;
          this.studentWaypointRetryElapsed = STUDENT_DRONE_WANDER_CONFIG.retrySeconds;
        }
      }
      holdCurrentGroundPosition();
      return true;
    }
    const direction = delta.divideScalar(distance);
    const baseSpeed = this.studentBehavior?.patrolSpeed ?? this.config.movementSpeed;
    const speed = this._movementSpeed(baseSpeed, dt);
    this._recordStudentSpeed(baseSpeed, speed, 'patrol');
    this.studentCurrentSpeed = speed;
    const step = Math.min(distance, this.studentCurrentSpeed * dt);
    this.studentRequestedMovementSpeed = dt > 0 ? step / dt : 0;
    const before = this.root.getWorldPosition(new THREE.Vector3());
    this._applyPosition(this.virtualFeetWorld.clone().addScaledVector(direction, step), dt);
    const after = this.root.getWorldPosition(new THREE.Vector3());
    if (dt > 0) this.studentActualHorizontalVelocity.set((after.x - before.x) / dt, (after.z - before.z) / dt);
    this.studentActiveMovementTarget = target.clone();
    this.studentMovementSuppressedReason = 'waypoint route movement';
    this._faceDirection(direction, dt);
    this.studentWaypointIdle.update(dt, {
      moving: step > 0 && distance > 0.01,
      eligible: idleEligible && !waypointDrop,
    });
    return true;
  }

  _tryInitializeStudentWanderOrigin(dt) {
    if (this.studentWanderOriginInitialized) return true;
    if (!this.groundSupported || this.verticalState === DRONE_VERTICAL_STATES.FALLING
      || this.verticalState === DRONE_VERTICAL_STATES.LANDING || !this.navigationManager) {
      this.studentWanderStableElapsed = 0;
      return false;
    }
    this.studentWanderStableElapsed += Math.max(0, dt);
    this.studentWanderRetryElapsed += Math.max(0, dt);
    if (this.studentWanderStableElapsed < STUDENT_DRONE_WANDER_CONFIG.originStabilizeSeconds) return false;
    if (this.studentWanderRetryElapsed < STUDENT_DRONE_WANDER_CONFIG.retrySeconds) return false;
    this.studentWanderRetryElapsed = 0;
    const nearby = this.navigationManager.getNearbyPoints?.(this.virtualFeetWorld, {
      maxVerticalDistance: 1.5, maxHorizontalDistance: 0.5, limit: 1,
    });
    return Boolean(nearby?.[0]?.position && this.setStudentWanderOrigin(nearby[0].position));
  }

  _wanderRandom(min, max) { return min + Math.random() * Math.max(0, max - min); }

  _wanderRouteStaysInside(route, radius, allowOutsideStart = false, origin = this.studentWanderOrigin) {
    if (!route?.length || !origin) return false;
    const inside = point => Math.hypot(point.x - origin.x, point.z - origin.z) <= radius + 1e-3;
    let previousRadius = Math.hypot(route[0].x - origin.x, route[0].z - origin.z);
    if (!allowOutsideStart && !inside(route[0])) return false;
    for (let i = 1; i < route.length; i++) {
      const steps = Math.max(1, Math.ceil(route[i - 1].distanceTo(route[i]) / 0.5));
      for (let j = 1; j <= steps; j++) {
        const point = route[i - 1].clone().lerp(route[i], j / steps);
        const radial = Math.hypot(point.x - origin.x, point.z - origin.z);
        if (!inside(point) && (!allowOutsideStart || radial > previousRadius + 1e-3)) return false;
        previousRadius = radial;
      }
    }
    return true;
  }

  _selectStudentWanderRoute({
    returning = false,
    state = this.studentWanderState,
    origin = state.origin,
    range = state.range,
    moveMinDistance = STUDENT_DRONE_WANDER_CONFIG.moveMinDistance,
    moveMaxDistance = STUDENT_DRONE_WANDER_CONFIG.moveMaxDistance,
    maxCandidates = STUDENT_DRONE_WANDER_CONFIG.maxCandidates,
  } = {}) {
    const navigation = this.navigationManager;
    const radius = Math.max(0, Number(range) || 0);
    if (!navigation || !origin) return false;
    const startCandidates = navigation.getNearbyPoints?.(this.virtualFeetWorld, {
      maxVerticalDistance: 2, maxHorizontalDistance: 0.75, limit: 1,
    });
    const start = startCandidates?.[0]?.position;
    if (!start) return false;

    for (let attempt = 0; attempt < maxCandidates; attempt++) {
      let candidate;
      if (returning && attempt === 0) {
        candidate = origin.clone();
      } else {
        const angle = Math.random() * Math.PI * 2;
        const maxOffset = returning ? radius : Math.min(radius, moveMaxDistance);
        const minOffset = returning ? 0 : Math.min(moveMinDistance, maxOffset * 0.5);
        const distance = minOffset + Math.sqrt(Math.random()) * Math.max(0, maxOffset - minOffset);
        candidate = new THREE.Vector3(
          (returning ? origin.x : this.virtualFeetWorld.x) + Math.cos(angle) * distance, origin.y,
          (returning ? origin.z : this.virtualFeetWorld.z) + Math.sin(angle) * distance,
        );
      }
      const surfaces = navigation.getNearbyPoints?.(candidate, {
        maxVerticalDistance: 3, maxHorizontalDistance: 0.75, limit: 1,
      }) ?? [];
      for (const surface of surfaces) {
        const destination = surface.position;
        if (Math.hypot(destination.x - origin.x, destination.z - origin.z) > radius + 1e-3) continue;
        if (!returning && state.lastDestination && destination.distanceTo(state.lastDestination) < 1.25) continue;
        if (state === this.studentSearchState
          && this.characterCollisionSystem?.isApproachPositionAvailable?.(this.characterRegistration, destination) === false) continue;
        const route = cloneNavigationRoute(navigation.findPath(start, destination, { allowDrops: true }));
        if (!route?.length || !this._wanderRouteStaysInside(route, radius, returning, origin)) continue;
        if (state === this.studentSearchState) {
          const routeLength = Number.isFinite(route.totalDistance) ? route.totalDistance
            : route.reduce((total, point, index) => index ? total + point.distanceTo(route[index - 1]) : total, 0);
          const directDistance = Math.hypot(destination.x - this.virtualFeetWorld.x,
            destination.z - this.virtualFeetWorld.z);
          if (routeLength > directDistance * 2.5 + 2) continue;
        }
        state.route = route;
        this._refreshDropRouteDiagnostics(route);
        state.routeIndex = route.length > 1 ? 1 : 0;
        state.destination = destination.clone();
        state.lastDestination = destination.clone();
        state.returnDestination = returning ? destination.clone() : null;
        if (state === this.studentSearchState) {
          this.characterCollisionSystem?.reserveApproachPosition?.(
            this.characterRegistration, origin, destination,
          );
        }
        return true;
      }
    }
    state.failedSelections++;
    return false;
  }

  _startStudentWanderActivity(state = this.studentWanderState, { search = false } = {}) {
    const radius = Math.max(0, Number(state.range) || 0);
    const roll = Math.random();
    if (!search && roll < 0.15) {
      state.activity = 'LONG_IDLE';
      state.activityDuration = this._wanderRandom(
        STUDENT_DRONE_WANDER_CONFIG.longIdleMinSeconds,
        STUDENT_DRONE_WANDER_CONFIG.longIdleMaxSeconds,
      );
    } else if (roll < (search ? STUDENT_DRONE_SEARCH_CONFIG.turnActivityProbability : 0.5) || radius === 0) {
      state.activity = 'TURN';
      state.activityElapsed = 0;
      state.turnSign = Math.random() < 0.5 ? -1 : 1;
      const degrees = this._wanderRandom(
        search ? STUDENT_DRONE_SEARCH_CONFIG.turnMinDegrees : STUDENT_DRONE_WANDER_CONFIG.turnMinDegrees,
        search ? STUDENT_DRONE_SEARCH_CONFIG.turnMaxDegrees : STUDENT_DRONE_WANDER_CONFIG.turnMaxDegrees,
      );
      state.turnRemaining = THREE.MathUtils.degToRad(degrees);
      state.turnSpeed = THREE.MathUtils.degToRad(this._wanderRandom(
        search ? STUDENT_DRONE_SEARCH_CONFIG.turnMinDegreesPerSecond : STUDENT_DRONE_WANDER_CONFIG.turnMinDegreesPerSecond,
        search ? STUDENT_DRONE_SEARCH_CONFIG.turnMaxDegreesPerSecond : STUDENT_DRONE_WANDER_CONFIG.turnMaxDegreesPerSecond,
      ));
      const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.root.getWorldQuaternion(new THREE.Quaternion()));
      const yaw = Math.atan2(forward.x, forward.z);
      state.turnTargetYaw = yaw + state.turnSign * state.turnRemaining;
      state.activityDuration = state.turnRemaining / Math.max(0.1, state.turnSpeed);
    } else if (roll < (search
      ? STUDENT_DRONE_SEARCH_CONFIG.turnActivityProbability + STUDENT_DRONE_SEARCH_CONFIG.moveActivityProbability
      : 1) && this._selectStudentWanderRoute({
      state,
      origin: state.origin,
      range: state.range,
      moveMinDistance: search ? STUDENT_DRONE_SEARCH_CONFIG.moveMinDistance : STUDENT_DRONE_WANDER_CONFIG.moveMinDistance,
      moveMaxDistance: search ? STUDENT_DRONE_SEARCH_CONFIG.moveMaxDistance : STUDENT_DRONE_WANDER_CONFIG.moveMaxDistance,
      maxCandidates: search ? STUDENT_DRONE_SEARCH_CONFIG.destinationAttempts : STUDENT_DRONE_WANDER_CONFIG.maxCandidates,
    })) {
      state.activity = 'MOVE';
      state.activityDuration = Infinity;
      return;
    } else {
      state.activity = 'IDLE';
      state.activityDuration = this._wanderRandom(
        search ? STUDENT_DRONE_SEARCH_CONFIG.idleMinSeconds : STUDENT_DRONE_WANDER_CONFIG.idleMinSeconds,
        search ? STUDENT_DRONE_SEARCH_CONFIG.idleMaxSeconds : STUDENT_DRONE_WANDER_CONFIG.idleMaxSeconds,
      );
    }
    state.activityElapsed = 0;
  }

  _updateStudentWander(dt, holdCurrentGroundPosition, { state = this.studentWanderState, search = false } = {}) {
    if (!search) state.range = Math.max(0, Number(this.studentBehavior?.range) || 0);
    if ((!search && !this._tryInitializeStudentWanderOrigin(dt)) || !state.origin) {
      this.studentMovementSuppressedReason = 'waiting for stable valid NavMesh origin';
      holdCurrentGroundPosition();
      return;
    }
    if (this._tornadoFlightVelocity.lengthSq() > 1e-5 || this._isInjuredState()
      || this.verticalState === DRONE_VERTICAL_STATES.FALLING) {
      this.studentMovementSuppressedReason = 'physical force or recovery has priority';
      holdCurrentGroundPosition();
      return;
    }
    const origin = state.origin;
    const currentDistance = Math.hypot(this.virtualFeetWorld.x - origin.x, this.virtualFeetWorld.z - origin.z);
    const outside = currentDistance > state.range + 0.05;
    if (state.route && !this._wanderRouteStaysInside(state.route, state.range,
      state.activity === 'RETURN', origin)) {
      state.route = null;
      state.destination = null;
      if (!outside) state.activity = 'IDLE';
    }
    if (outside && state.activity !== 'RETURN') {
      state.activity = 'RETURN';
      state.returnReason = state.range === 0 ? 'range reduced to zero' : 'outside wander boundary';
      state.route = null;
      state.retryElapsed = STUDENT_DRONE_WANDER_CONFIG.retrySeconds;
    }
    if (state.activity === 'RETURN') {
      state.retryElapsed += dt;
      if (!state.route && state.retryElapsed >= STUDENT_DRONE_WANDER_CONFIG.retrySeconds) {
        state.retryElapsed = 0;
        if (this._selectStudentWanderRoute({ returning: true, state, origin, range: state.range })) state.activity = 'RETURN';
      }
    }
    if (state.activity === 'STARTUP_IDLE') {
      state.activityElapsed += dt;
      if (state.activityElapsed >= state.activityDuration) this._startStudentWanderActivity(state, { search });
      holdCurrentGroundPosition();
      return;
    }
    if (state.activity === 'TURN') {
      state.activityElapsed += dt;
      const yaw = state.turnTargetYaw;
      const direction = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
      this._faceDirection(direction, dt, false, Math.max(1, state.turnSpeed * 5));
      const currentForward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.root.getWorldQuaternion(new THREE.Quaternion()));
      const targetForward = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
      const remaining = Math.acos(THREE.MathUtils.clamp(currentForward.x * targetForward.x + currentForward.z * targetForward.z, -1, 1));
      state.turnRemaining = remaining;
      if (remaining < 0.025 || state.activityElapsed >= state.activityDuration * 1.5) {
        state.activity = 'POST_TURN';
        state.activityElapsed = 0;
        state.activityDuration = this._wanderRandom(
          search ? STUDENT_DRONE_SEARCH_CONFIG.idleMinSeconds : STUDENT_DRONE_WANDER_CONFIG.postTurnMinSeconds,
          search ? STUDENT_DRONE_SEARCH_CONFIG.idleMaxSeconds : STUDENT_DRONE_WANDER_CONFIG.postTurnMaxSeconds,
        );
      }
      this.studentMovementSuppressedReason = 'turning in place';
      holdCurrentGroundPosition();
      return;
    }
    if (state.activity === 'IDLE' || state.activity === 'LONG_IDLE' || state.activity === 'POST_TURN') {
      state.activityElapsed += dt;
      if (state.activityElapsed >= state.activityDuration) this._startStudentWanderActivity(state, { search });
      this.studentMovementSuppressedReason = `${search ? 'search' : 'wander'} ${state.activity.toLowerCase()}`;
      holdCurrentGroundPosition();
      return;
    }
    if ((state.activity === 'MOVE' || state.activity === 'RETURN') && state.route?.length) {
      while (state.routeIndex < state.route.length - 1
        && this.virtualFeetWorld.distanceTo(state.route[state.routeIndex]) < 0.3) state.routeIndex++;
      const wanderDrop = state.route.traversals?.find(traversal => traversal.type === 'DROP'
        && traversal.departureIndex === state.routeIndex);
      if (wanderDrop && this._beginStudentDropTraversal(state.route, wanderDrop, search ? 'search' : 'wander')) {
        this.studentDropTraversal.pendingDestination = state.destination?.clone?.() ?? null;
        this._updateStudentDropTraversal(dt);
        return;
      }
      const target = state.route[state.routeIndex] ?? state.route.at(-1);
      if (this.virtualFeetWorld.distanceTo(target) < 0.35) {
        state.route = null;
        state.destination = null;
        if (state.activity === 'RETURN') {
          state.returnDestination = null;
          state.returnReason = null;
          state.activity = 'IDLE';
          state.activityDuration = this._wanderRandom(0.5, 1.5);
        } else {
          state.activity = 'IDLE';
          state.activityDuration = this._wanderRandom(
            search ? STUDENT_DRONE_SEARCH_CONFIG.idleMinSeconds : STUDENT_DRONE_WANDER_CONFIG.idleMinSeconds,
            search ? STUDENT_DRONE_SEARCH_CONFIG.idleMaxSeconds : STUDENT_DRONE_WANDER_CONFIG.idleMaxSeconds,
          );
        }
        state.activityElapsed = 0;
        holdCurrentGroundPosition();
        return;
      }
      const delta = target.clone().sub(this.virtualFeetWorld).setY(0);
      const distance = delta.length();
      const direction = distance > 1e-6 ? delta.clone().divideScalar(distance) : new THREE.Vector3();
      const baseSpeed = search
        ? (this.studentBehavior?.chaseSpeed ?? this.config.movementSpeed * STUDENT_DRONE_CHASE_CONFIG.speedMultiplier)
          * STUDENT_DRONE_SEARCH_CONFIG.speedMultiplier
        : this.studentBehavior?.patrolSpeed ?? this.config.movementSpeed;
      const speed = this._movementSpeed(baseSpeed, dt);
      this._recordStudentSpeed(baseSpeed, speed, search ? 'search' : state.activity === 'RETURN' ? 'patrol return' : 'patrol');
      this.studentCurrentSpeed = speed;
      const movementStep = Math.min(distance, this.studentCurrentSpeed * dt);
      this.studentRequestedMovementSpeed = dt > 0 ? movementStep / dt : 0;
      const before = this.root.getWorldPosition(new THREE.Vector3());
      this._applyPosition(this.virtualFeetWorld.clone().addScaledVector(direction, movementStep), dt);
      const after = this.root.getWorldPosition(new THREE.Vector3());
      if (dt > 0) this.studentActualHorizontalVelocity.set((after.x - before.x) / dt, (after.z - before.z) / dt);
      this.studentActiveMovementTarget = target.clone();
      this.studentMovementSuppressedReason = search ? 'search route movement' : 'wander route movement';
      if (search && this.studentActualHorizontalVelocity.lengthSq() > 0.04) {
        this._chaseFacingDirection.set(
          this.studentActualHorizontalVelocity.x,
          0,
          this.studentActualHorizontalVelocity.y,
        );
        this._faceDirection(this._chaseFacingDirection, dt);
      } else if (direction.lengthSq() > 1e-8) this._faceDirection(direction, dt);
      return;
    }
    if (state.activity === 'RETURN') {
      this.studentMovementSuppressedReason = `waiting for a reachable ${search ? 'search' : 'wander'} center`;
      holdCurrentGroundPosition();
      return;
    }
    state.retryElapsed += dt;
    if (state.retryElapsed >= STUDENT_DRONE_WANDER_CONFIG.retrySeconds) {
      state.retryElapsed = 0;
      this._startStudentWanderActivity(state, { search });
    }
    holdCurrentGroundPosition();
  }

  _refreshDropRouteDiagnostics(route) {
    const traversals = route?.traversals ?? [];
    this.studentDropDiagnostics.selectedRouteTraversalTypes = traversals.map(item => item.type);
    this.studentDropDiagnostics.currentRouteDropLinkCount = traversals.filter(item => item.type === 'DROP').length;
  }

  _beginStudentDropTraversal(route, traversal, owner) {
    if (this.studentDropTraversal || this.studentCurrentSpeed <= 0 || traversal?.type !== 'DROP'
      || traversal.traversalDirection !== 'DOWN' || !this.navigationManager) return false;
    const link = this.navigationManager.dropLinkById?.get(traversal.linkId);
    const maximumDrop = Number(this.navigationManager.dropLinkConfig?.maxDropHeight);
    if (!link || link.traversalDirection !== 'DOWN' || !Number.isFinite(link.dropDistance)
      || link.dropDistance <= 0 || (Number.isFinite(maximumDrop) && link.dropDistance > maximumDrop + 1e-4)
      || !this.navigationManager.isRouteNavigable?.(route)) return false;
    const collider = this.collisionInfo?.collider;
    if (!collider || !this._droneCharacterController) return false;
    const diagnostics = this.studentDropDiagnostics;
    this.studentDropTraversal = {
      route,
      traversal: { ...traversal },
      link,
      owner,
      phase: 'APPROACH',
      upperElevation: this.groundElevation,
      landingElevation: link.landingPosition.y,
      phaseElapsed: 0,
      blockedElapsed: 0,
      pendingDestination: this.studentLastDestination?.clone?.() ?? null,
      ownerWaypointSystemId: this.studentWaypointSystem?.id ?? null,
      ownerWaypointRevision: this.studentWaypointSystem?.revision ?? null,
    };
    diagnostics.activeDropLinkId = link.id;
    diagnostics.departurePosition = link.departurePosition.toArray();
    diagnostics.landingPosition = link.landingPosition.toArray();
    diagnostics.dropHeight = link.dropDistance;
    diagnostics.traversalPhase = 'APPROACH';
    diagnostics.targetDescentElevation = link.landingPosition.y;
    diagnostics.traversalCompletionReason = null;
    return true;
  }

  _cancelStudentDropTraversal(reason) {
    const traversal = this.studentDropTraversal;
    if (!traversal) return false;
    this.studentDropDiagnostics.traversalPhase = 'CANCELLED';
    this.studentDropDiagnostics.traversalCompletionReason = reason;
    this.studentRouteInvalidationReason = reason;
    this.studentDropDiagnostics.groundFollowingOverride = false;
    this.studentDropDiagnostics.activeDropLinkId = null;
    this.studentDropTraversal = null;
    this.studentRoute = null;
    this.studentRouteElapsed = Infinity;
    this.studentLastDestination = null;
    this.studentWaypointRoute = null;
    this.studentWaypointRouteTargetId = null;
    this.studentWanderRoute = null;
    this.studentWanderRetryElapsed = STUDENT_DRONE_WANDER_CONFIG.retrySeconds;
    return true;
  }

  _dropColliderEdgeClearance(traversal) {
    const collider = this.collisionInfo?.collider;
    if (!collider) return -Infinity;
    const start = traversal.link.startPosition;
    const departure = traversal.link.departurePosition;
    const outward = new THREE.Vector2(departure.x - start.x, departure.z - start.z);
    if (outward.lengthSq() <= 1e-8) return -Infinity;
    outward.normalize();
    const center = collider.translation();
    const radius = Math.max(0.05, Number(collider.shape?.radius) || this._droneRadius || 0.45);
    return (center.x - start.x) * outward.x + (center.z - start.z) * outward.y - radius;
  }

  _dropMovementSpeed(dt) {
    const chase = this.studentMode === 'CHASE';
    const baseSpeed = chase
      ? (this.studentBehavior?.chaseSpeed ?? this.config.movementSpeed * STUDENT_DRONE_CHASE_CONFIG.speedMultiplier)
      : (this.studentBehavior?.patrolSpeed ?? this.config.movementSpeed);
    const speed = this._movementSpeed(baseSpeed, dt);
    this.studentCurrentSpeed = speed;
    this.studentRequestedMovementSpeed = speed;
    this._recordStudentSpeed(baseSpeed, speed, chase ? 'drop traversal chase' : 'drop traversal patrol');
    return speed;
  }

  _moveDuringDrop(targetX, targetZ, targetFeetY, dt, speed,
    { useGroundFollow = false, allowNavMeshDeparture = false } = {}) {
    const delta = new THREE.Vector3(targetX - this.virtualFeetWorld.x, 0,
      targetZ - this.virtualFeetWorld.z);
    const distance = delta.length();
    const step = Math.min(distance, Math.max(0, speed) * Math.max(0, dt));
    if (distance > 1e-7) delta.multiplyScalar(step / distance);
    const point = this.virtualFeetWorld.clone().add(delta);
    if (targetFeetY !== null && targetFeetY !== undefined) point.y = targetFeetY;
    const beforeFeetY = this.virtualFeetWorld.y;
    const before = this.root.getWorldPosition(new THREE.Vector3());
    const fraction = this._applyPosition(point, dt, {
      groundFollowOverride: useGroundFollow ? null : targetFeetY,
      allowNavMeshDeparture,
    });
    const after = this.root.getWorldPosition(new THREE.Vector3());
    if (dt > 0) this.studentActualHorizontalVelocity.set((after.x - before.x) / dt, (after.z - before.z) / dt);
    if (distance > 1e-7 && this.studentMode !== 'CHASE') this._faceDirection(delta, dt);
    return { fraction, horizontalDistance: distance,
      verticalChange: this.virtualFeetWorld.y - beforeFeetY };
  }

  _completeStudentDropTraversal(traversal, support) {
    const diagnostics = this.studentDropDiagnostics;
    const state = this.studentDropTraversal;
    if (!state) return;
    this.groundElevation = support.elevation;
    this.groundNormal.copy(support.normal);
    this.groundSupported = true;
    this.virtualFeetWorld.y = support.elevation;
    this.verticalVelocity = 0;
    this.verticalState = DRONE_VERTICAL_STATES.GROUNDED;
    this._verticalPlan = null;
    diagnostics.traversalPhase = 'COMPLETE';
    diagnostics.traversalCompletionReason = 'validated landing surface reached';
    diagnostics.groundFollowingOverride = false;
    diagnostics.activeDropLinkId = null;
    state.phase = 'COMPLETE';
    const nextIndex = traversal.endIndex + 1;
    if (state.owner === 'waypoint'
      && this.studentWaypointSystem?.id === state.ownerWaypointSystemId
      && this.studentWaypointSystem?.revision === state.ownerWaypointRevision) {
      this.studentWaypointRoute = state.route;
      this.studentWaypointRouteIndex = Math.min(nextIndex, state.route.length - 1);
    } else if (state.owner === 'wander'
      && this.studentConfiguredMovementMode === 'WANDER' && this.studentMode !== 'CHASE') {
      this.studentWanderRoute = state.route;
      this.studentWanderRouteIndex = Math.min(nextIndex, state.route.length - 1);
    }
    if (state.owner === 'chase' || state.owner === 'return') {
      this.studentRoute = null;
      this.studentRouteElapsed = Infinity;
      this.studentLastDestination = null;
      this.studentRouteInvalidationReason = 'drop traversal completed; refresh from the landing surface';
      if (state.owner === 'chase') {
        this.studentChaseRouteAttempted = false;
        this.studentPostLandingRouteRefreshResult = 'pending';
      }
    }
    this.studentPendingNavigationDestination = state.pendingDestination?.clone?.() ?? null;
    if (!this.studentPendingNavigationDestination && state.owner === 'chase') {
      this.studentPendingNavigationDestination = this.studentResolvedNavigationDestination?.clone?.() ?? null;
    }
    if (state.owner === 'chase' && this.studentPendingNavigationDestination) {
      this.studentResolvedNavigationDestination = this.studentPendingNavigationDestination.clone();
      this.studentPlayerNavigationDiagnostics.lastValidDestination = this.studentPendingNavigationDestination.toArray();
    }
    diagnostics.pendingNavigationDestination = this.studentPendingNavigationDestination?.toArray?.() ?? null;
    this.studentDropTraversal = null;
  }

  _updateStudentDropTraversal(dt) {
    const state = this.studentDropTraversal;
    if (!state) return false;
    if (this._isInjuredState()) {
      this._cancelStudentDropTraversal('physical injury took control');
      return false;
    }
    if (this._tornadoFlightVelocity.lengthSq() > 1e-5) {
      this._cancelStudentDropTraversal('external Tornado movement took control');
      return false;
    }
    const { link, traversal } = state;
    const diagnostics = this.studentDropDiagnostics;
    const safeDt = Math.max(0, Number(dt) || 0);
    state.phaseElapsed += safeDt;
    const speed = this._dropMovementSpeed(safeDt);
    diagnostics.traversalPhase = state.phase;
    diagnostics.groundFollowingOverride = state.phase !== 'APPROACH';
    diagnostics.targetDescentElevation = state.landingElevation;
    diagnostics.colliderEdgeClearance = this._dropColliderEdgeClearance(state);
    this.studentMovementSuppressedReason = `controlled drop ${state.phase.toLowerCase()}`;


    if (state.phase === 'APPROACH') {
      const distance = Math.hypot(link.startPosition.x - this.virtualFeetWorld.x,
        link.startPosition.z - this.virtualFeetWorld.z);
      if (distance <= 0.2) {
        const collider = this.collisionInfo.collider.translation();
        const physical = this._queryGround(collider.x, collider.z, this.virtualFeetWorld.y,
          Math.max(0.35, Number(this.config.groundSnapDistance) || 0.15),
          Math.max(0.35, Number(this.config.maxStepHeight) || 0.25));
        state.upperElevation = physical?.elevation ?? this.groundElevation;
        state.phase = 'CLEAR_EDGE';
      } else {
        this._moveDuringDrop(link.startPosition.x, link.startPosition.z, null, safeDt, speed,
          { useGroundFollow: true });
      }
      return true;
    }

    if (state.phase === 'CLEAR_EDGE') {
      const destinationDistance = Math.hypot(link.departurePosition.x - this.virtualFeetWorld.x,
        link.departurePosition.z - this.virtualFeetWorld.z);
      const requiredClearance = Math.max(0, Number(this.navigationManager.dropLinkConfig?.departureClearance) || 0.1);
      const movement = this._moveDuringDrop(link.departurePosition.x, link.departurePosition.z,
        state.upperElevation, safeDt, speed, { allowNavMeshDeparture: true });
      diagnostics.colliderEdgeClearance = this._dropColliderEdgeClearance(state);
      if (diagnostics.colliderEdgeClearance >= requiredClearance) {
        const support = this._queryGround(link.landingPosition.x, link.landingPosition.z,
          link.landingPosition.y, 0.4, 0.4);
        const validLanding = support && Math.abs(support.elevation - link.landingPosition.y) <= 0.35
          && this.navigationManager.isPositionNavigable?.(link.landingPosition);
        if (!validLanding) {
          this._cancelStudentDropTraversal('validated landing surface is no longer available');
          return false;
        }
        state.landingElevation = support.elevation;
        state.phase = 'DESCEND';
        state.phaseElapsed = 0;
        state.blockedElapsed = 0;
        // The existing vertical integrator owns gravity and landing response.
        // Mark the drop as unsupported now that the collider has cleared the edge.
        this.verticalState = DRONE_VERTICAL_STATES.FALLING;
        this.groundSupported = false;
      } else if (movement.fraction < 0.05 && destinationDistance > 0.12) {
        state.blockedElapsed += safeDt;
        if (state.blockedElapsed > 2) {
          this._cancelStudentDropTraversal('departure point is physically obstructed');
          return false;
        }
      } else state.blockedElapsed = 0;
      return true;
    }

    if (state.phase === 'WAIT_LANDING') {
      state.blockedElapsed += safeDt;
      this._moveDuringDrop(this.virtualFeetWorld.x, this.virtualFeetWorld.z,
        this.virtualFeetWorld.y, safeDt, 0);
      if (state.blockedElapsed > 1) {
        this._cancelStudentDropTraversal('landing remained obstructed for one second');
        return false;
      }
      state.phase = 'STABILIZE';
      return true;
    }

    if (state.phase === 'DESCEND') {
      const groundDistance = Math.hypot(link.landingPosition.x - this.virtualFeetWorld.x,
        link.landingPosition.z - this.virtualFeetWorld.z);
      const horizontalStep = Math.min(groundDistance, speed * safeDt);
      const horizontalScale = groundDistance > 1e-7 ? horizontalStep / groundDistance : 0;
      const point = this.virtualFeetWorld.clone();
      point.x += (link.landingPosition.x - point.x) * horizontalScale;
      point.z += (link.landingPosition.z - point.z) * horizontalScale;
      const fraction = this._applyPosition(point, safeDt, { allowNavMeshDeparture: true });
      const afterRoot = this.root.getWorldPosition(new THREE.Vector3());
      if (fraction < 0.05 && Math.hypot(afterRoot.x - point.x, afterRoot.z - point.z) > 0.08
        && !this.groundSupported) {
        state.phase = 'WAIT_LANDING';
        state.blockedElapsed = 0;
        return true;
      }
      if (this.groundSupported && this.virtualFeetWorld.y <= state.landingElevation + 0.35) {
        state.phase = 'STABILIZE';
        state.phaseElapsed = 0;
      }
      return true;
    }

    if (state.phase === 'STABILIZE') {
      const groundDistance = Math.hypot(link.landingPosition.x - this.virtualFeetWorld.x,
        link.landingPosition.z - this.virtualFeetWorld.z);
      const movement = this._moveDuringDrop(link.landingPosition.x, link.landingPosition.z,
        null, safeDt, speed, { useGroundFollow: true });
      const collider = this.collisionInfo.collider.translation();
      const support = this._queryGround(collider.x, collider.z, state.landingElevation,
        0.3, 0.2);
      const navSurface = this.navigationManager.getSurfaceHeightAtXZ?.(collider.x, collider.z,
        state.landingElevation);
      const layerValid = navSurface
        && navSurface.surfaceType === (state.link.destinationSurfaceType ?? 'ground')
        && Math.abs(navSurface.height - state.landingElevation) <= 0.35;
      if (state.phaseElapsed >= 0.22 && groundDistance <= 0.2 && support && layerValid
        && Math.abs(this.virtualFeetWorld.y - support.elevation) < 0.35) {
        this._completeStudentDropTraversal(traversal, support);
        return true;
      }
      if (movement.fraction < 0.05 && groundDistance > 0.2) {
        state.phase = 'WAIT_LANDING';
        state.blockedElapsed = 0;
      }
      return true;
    }

    this._cancelStudentDropTraversal('invalid traversal phase');
    return false;
  }

  _resolveStudentNavigationPosition(worldPosition, horizontalRadius = STUDENT_DRONE_SEARCH_CONFIG.radius, {
    ensureReachable = false,
  } = {}) {
    const navigation = this.navigationManager;
    if (!navigation || !worldPosition) return null;
    const reference = new THREE.Vector3(worldPosition.x, this.virtualFeetWorld.y, worldPosition.z);
    const candidates = navigation.getNearbyPoints?.(reference, {
      maxVerticalDistance: 12,
      maxHorizontalDistance: Math.max(0.75, horizontalRadius),
      limit: STUDENT_DRONE_SEARCH_CONFIG.centerCandidateCount,
    }) ?? [];
    if (!ensureReachable) {
      return candidates.find(candidate => navigation.isPositionNavigable?.(candidate.position) !== false)
        ?.position?.clone?.() ?? null;
    }
    const starts = navigation.getNearbyPoints?.(this.virtualFeetWorld, {
      maxVerticalDistance: 2, maxHorizontalDistance: 0.75, limit: 1,
    });
    const start = starts?.[0]?.position;
    if (!start) return null;
    let best = null;
    let bestScore = Infinity;
    for (const candidate of candidates) {
      if (navigation.isPositionNavigable?.(candidate.position) === false) continue;
      const route = navigation.findPath?.(start, candidate.position, { allowDrops: true });
      if (!route?.length) continue;
      const routeCost = Number.isFinite(route.estimatedTraversalCost) ? route.estimatedTraversalCost
        : route.reduce((total, point, index) => index ? total + point.distanceTo(route[index - 1]) : total, 0);
      const score = candidate.horizontalDistance + candidate.verticalDistance * 0.05 + routeCost * 0.02;
      if (score >= bestScore) continue;
      best = candidate.position.clone();
      bestScore = score;
    }
    return best;
  }

  _clearStudentSearch() {
    this.characterCollisionSystem?.releaseApproachDestination?.(this.characterRegistration);
    this.studentSearchCenter = null;
    this.studentSearchElapsed = 0;
    Object.assign(this.studentSearchState, {
      origin: null,
      range: STUDENT_DRONE_SEARCH_CONFIG.radius,
      activity: 'IDLE',
      activityElapsed: 0,
      activityDuration: 0,
      destination: null,
      route: null,
      routeIndex: 1,
      retryElapsed: STUDENT_DRONE_WANDER_CONFIG.retrySeconds,
      lastDestination: null,
      turnRemaining: 0,
      turnTargetYaw: null,
      returnDestination: null,
      returnReason: null,
    });
  }

  _beginStudentSearch(playerPosition) {
    const sampledPosition = playerPosition?.isVector3
      ? playerPosition.clone()
      : this.detection?.lastKnownPlayerPosition?.clone?.()
        ?? this.root.getWorldPosition(new THREE.Vector3());
    const center = this._resolveStudentNavigationPosition(sampledPosition,
      STUDENT_DRONE_SEARCH_CONFIG.radius, { ensureReachable: true })
      ?? this.navigationManager?.getNearbyPoints?.(this.virtualFeetWorld, {
        maxVerticalDistance: 2, maxHorizontalDistance: 0.75, limit: 1,
      })?.[0]?.position?.clone?.();
    this._clearStudentSearch();
    this.studentMode = 'SEARCH';
    this.studentSearchCenter = center?.clone?.() ?? null;
    this.studentSearchState.origin = this.studentSearchCenter?.clone?.() ?? null;
    this.studentSearchState.range = STUDENT_DRONE_SEARCH_CONFIG.radius;
    this.studentSearchElapsed = 0;
    this.studentRoute = null;
    this.studentRouteElapsed = Infinity;
    this.studentLastDestination = null;
    this.studentChaseRouteAttempted = false;
    this.studentPlayerNavigationCandidate = null;
    this.studentResolvedNavigationDestination = null;
    this.studentPendingNavigationDestination = null;
    this.studentActiveMovementTarget = null;
    this.studentSearchState.activity = 'IDLE';
    this.studentSearchState.activityElapsed = 0;
    this.studentSearchState.activityDuration = 0;
  }

  _finishStudentPursuit(reason) {
    this.studentGiveUpReason = reason;
    this.studentChaseTerminationReason = reason;
    this.studentMode = this.waypoints.length ? 'RETURN' : 'IDLE';
    this.characterCollisionSystem?.setTarget?.(this.characterRegistration, null);
    this.characterCollisionSystem?.releaseApproachDestination?.(this.characterRegistration);
    this._clearStudentSearch();
    this.studentRoute = null;
    this.studentRouteElapsed = Infinity;
    this.studentLastDestination = null;
    this.studentChaseRouteAttempted = false;
    this.studentPlayerNavigationCandidate = null;
    this.studentResolvedNavigationDestination = null;
    this.studentPendingNavigationDestination = null;
    this.studentActiveMovementTarget = null;
    this.studentTrackingUnreachable = false;
    this.studentTargetVisible = false;
    if (!this.waypoints.length) {
      this.studentWanderRoute = null;
      this.studentWanderDestination = null;
      this.studentWanderActivity = 'IDLE';
      this.studentWanderActivityElapsed = 0;
      this.studentWanderActivityDuration = this._wanderRandom(0.5, 1.5);
      this.studentWanderRetryElapsed = 0;
      this.studentResumeWander = true;
    }
  }

  _updateStudentPursuit(dt, player, playerPosition, detected, forceVisibilityCheck = false) {
    if (this.studentMode !== 'CHASE' && this.studentMode !== 'SEARCH') return;
    this.studentVisibilityCheckElapsed += dt;
    if (forceVisibilityCheck
      || this.studentVisibilityCheckElapsed >= STUDENT_DRONE_CHASE_CONFIG.targetVisibilityCheckSeconds) {
      this.studentVisibilityCheckElapsed = 0;
      const activeVisibility = this.detection?.checkTargetVisibility?.({
        range: this.config.detectionRange * STUDENT_DRONE_CHASE_CONFIG.chaseRangeMultiplier,
        horizontalFOV: 360,
        verticalFOV: Math.min(120, this.config.detectionVerticalFOV * 2),
      }, this.collisionInfo?.collider, player);
      this.studentTargetVisible = activeVisibility ?? detected;
    }
    if (this.studentMode === 'SEARCH' && this.studentTargetVisible) {
      this._clearStudentSearch();
      this.studentMode = 'CHASE';
      this.studentChaseTerminationReason = null;
      this.studentOutOfRangeElapsed = 0;
      this.studentLostVisibilityElapsed = 0;
      this.studentGiveUpElapsed = 0;
      this.studentGiveUpReason = null;
      this.studentRoute = null;
      this.studentRouteElapsed = Infinity;
      this.studentLastDestination = null;
      this.studentChaseRouteAttempted = false;
      this.studentPlayerNavigationCandidate = null;
      this.studentPlayerProjectionElapsed = Infinity;
    }
    const distance = playerPosition
      ? Math.hypot(playerPosition.x - this._worldPosition.x, playerPosition.z - this._worldPosition.z)
      : Infinity;
    const chaseRange = this.config.detectionRange * STUDENT_DRONE_CHASE_CONFIG.chaseRangeMultiplier;
    const absoluteGiveUpDistance = chaseRange * STUDENT_DRONE_CHASE_CONFIG.chaseAbsoluteRangeMultiplier;
    this.studentOutOfRangeElapsed = distance > chaseRange ? this.studentOutOfRangeElapsed + dt : 0;
    this.studentLostVisibilityElapsed = this.studentTargetVisible ? 0 : this.studentLostVisibilityElapsed + dt;
    this.studentGiveUpElapsed = Math.max(this.studentOutOfRangeElapsed, this.studentLostVisibilityElapsed);
    if (this.studentMode === 'SEARCH') {
      this.studentSearchElapsed = Math.max(0,
        this.studentLostVisibilityElapsed - STUDENT_DRONE_SEARCH_CONFIG.continuedPursuitSeconds);
    }
    const absoluteRangeExceeded = distance > absoluteGiveUpDistance;
    const pursuitExpired = this.studentLostVisibilityElapsed >= STUDENT_DRONE_SEARCH_CONFIG.persistenceSeconds
      || (this.studentMode === 'SEARCH'
        && this.studentSearchElapsed >= STUDENT_DRONE_SEARCH_CONFIG.searchDurationSeconds);
    if (absoluteRangeExceeded || this.studentOutOfRangeElapsed >= STUDENT_DRONE_CHASE_CONFIG.chaseGiveUpSeconds
      || pursuitExpired) {
      const reason = absoluteRangeExceeded ? 'absolute pursuit distance exceeded'
        : this.studentOutOfRangeElapsed >= STUDENT_DRONE_CHASE_CONFIG.chaseGiveUpSeconds
          ? 'outside chase range for timeout' : 'player out of sight for timeout';
      this._finishStudentPursuit(reason);
      this.studentMovementSuppressedReason = 'player give-up timeout';
    } else if (this.studentMode === 'CHASE'
      && this.studentLostVisibilityElapsed >= STUDENT_DRONE_SEARCH_CONFIG.continuedPursuitSeconds) {
      this._beginStudentSearch(playerPosition);
    }
  }

  _updateStudentBehavior(dt) {
    const behavior = this.studentBehavior ?? {};
    // Detection only costs raycasts while one of its existing responses is active.
    this.config.playerDetectionEnabled = behavior.capture === true
      || behavior.chase === true || behavior.attack === true;
    this.detection?.update(dt, this.collisionInfo?.collider);
    this._updateEyeAlertState();
    if (behavior.attack === true && behavior.chase !== true && behavior.capture !== true) {
      const minimumVisibleRatio = Math.max(0,
        Number(this.config.detectionMinimumVisibleRatio) || 0.4);
      this.studentTargetVisible = this.detection?.detectionState === DRONE_DETECTION_STATES.DETECTED
        && Number(this.detection?.visibleRatio) >= minimumVisibleRatio;
    }
    const position = this.root.getWorldPosition(this._worldPosition);
    const player = this.engine?.findPlayer?.() ?? this.engine?.player;
    const playerPosition = player?.position;
    if (playerPosition) this.studentDistanceFromPlayer = position.distanceTo(playerPosition);
    this.studentMovementSuppressedReason = 'none';
    this.studentRequestedMovementSpeed = 0;
    this.studentActualHorizontalVelocity.set(0, 0);
    this.studentFinalCommandedHorizontalMovement.set(0, 0);
    this.studentActiveMovementTarget = null;
    const currentBaseSpeed = this.studentMode === 'SEARCH'
      ? (behavior.chaseSpeed ?? this.config.movementSpeed * STUDENT_DRONE_CHASE_CONFIG.speedMultiplier)
        * STUDENT_DRONE_SEARCH_CONFIG.speedMultiplier
      : this.studentMode === 'CHASE'
        ? (behavior.chaseSpeed ?? this.config.movementSpeed * STUDENT_DRONE_CHASE_CONFIG.speedMultiplier)
        : (behavior.patrolSpeed ?? this.config.movementSpeed);
    this._recordStudentSpeed(currentBaseSpeed, 0,
      this.studentMode === 'SEARCH' ? 'search' : this.studentMode === 'CHASE' ? 'chase' : 'patrol');
    const holdCurrentGroundPosition = ({ faceChase = true } = {}) => {
      const before = this.root.getWorldPosition(new THREE.Vector3());
      // Keep the current world-space horizontal pose. The Rapier collider can
      // be a frame ahead of virtualFeetWorld, so using its coordinates here
      // would create a small autonomous snap on every idle update.
      const hold = this.virtualFeetWorld.clone();
      hold.x = before.x;
      hold.z = before.z;
      this._idleGroundPoint.copy(hold);
      this._applyPosition(hold, dt);
      const after = this.root.getWorldPosition(new THREE.Vector3());
      if (dt > 0) this.studentActualHorizontalVelocity.set((after.x - before.x) / dt, (after.z - before.z) / dt);
      if (faceChase && this.studentMode === 'CHASE') this._faceChaseMovement(playerPosition, after, dt);
    };

    if (behavior.capture) {
      if (this.studentMode === 'CHASE' || this.studentMode === 'SEARCH') {
        this.studentChaseTerminationReason = 'capture priority took control';
        this.characterCollisionSystem?.setTarget?.(this.characterRegistration, null);
        this._clearStudentSearch();
      }
      this._cancelStudentDropTraversal('capture priority took control');
      this.studentMode = 'CATCH';
      this.studentMovementSuppressedReason = 'capture takes priority';
      this.studentCurrentSpeed = THREE.MathUtils.damp(this.studentCurrentSpeed, 0, STUDENT_DRONE_CHASE_CONFIG.acceleration, dt);
      holdCurrentGroundPosition();
      return;
    }

    // A zero patrol speed is a stationary command, regardless of whether the
    // student Drone is currently following its wander route or a waypoint route.
    if (!behavior.chase && behavior.patrolSpeed === 0 && !this.studentDropTraversal) {
      this.studentCurrentSpeed = 0;
      this.studentRequestedMovementSpeed = 0;
      this.studentMovementSuppressedReason = 'patrol speed is zero';
      this._recordStudentSpeed(0, 0, 'patrol');
      holdCurrentGroundPosition();
      return;
    }

    const detected = this.detection?.detectionState === DRONE_DETECTION_STATES.DETECTED;
    let enteredChase = false;
    if (!behavior.chase) {
      const wasPursuing = this.studentMode === 'CHASE' || this.studentMode === 'SEARCH';
      if (wasPursuing) {
        this.studentChaseTerminationReason = 'chase behavior disabled';
        this.characterCollisionSystem?.setTarget?.(this.characterRegistration, null);
        this._clearStudentSearch();
      }
      this.studentMode = this.waypoints.length && wasPursuing ? 'RETURN' : 'IDLE';
    } else if (detected && this.studentMode !== 'CHASE' && this.studentMode !== 'SEARCH') {
      enteredChase = true;
      this.studentFailureElapsed = 0;
      if (this.studentConfiguredMovementMode === 'WAYPOINT') {
        this.studentWaypointSavedProgress = {
          targetWaypointIndex: this.studentWaypointIndex,
          lastCompletedWaypointIndex: this.studentWaypointLastCompletedIndex,
          routeCompleted: this.studentWaypointRouteCompleted,
        };
      }
      this.studentWanderRoute = null;
      this.studentWanderDestination = null;
      this.studentWanderActivity = 'IDLE';
      this.studentWanderActivityElapsed = 0;
      this.studentMode = 'CHASE';
      this.studentChaseTerminationReason = null;
      this.studentOutOfRangeElapsed = 0;
      this.studentLostVisibilityElapsed = 0;
      this.studentGiveUpElapsed = 0;
      this.studentGiveUpReason = null;
    }

    this._updateStudentPursuit(dt, player, playerPosition, detected, enteredChase);
    const chaseTargetKey = this.studentMode === 'CHASE' && player
      ? `player:${player.body?.handle ?? player.collider?.handle ?? 'player'}`
      : null;
    this.characterCollisionSystem?.setTarget?.(this.characterRegistration, chaseTargetKey);
    const playerNavigationDiagnostics = this.studentPlayerNavigationDiagnostics;
    playerNavigationDiagnostics.trackingPosition = playerPosition
      ? new THREE.Vector3(playerPosition.x, playerPosition.y, playerPosition.z).toArray() : null;
    playerNavigationDiagnostics.airborne = player
      ? !(player.isGrounded?.() ?? player.movementController?.grounded ?? true) : false;
    this.studentPlayerProjectionElapsed += Math.max(0, Number(dt) || 0);
    const continuedPursuit = this.studentMode === 'CHASE' && !this.studentTargetVisible
      && this.studentLostVisibilityElapsed < STUDENT_DRONE_SEARCH_CONFIG.continuedPursuitSeconds;
    if (this.studentMode === 'CHASE' && playerPosition && (this.studentTargetVisible || continuedPursuit)
      && this.studentPlayerProjectionElapsed >= 0.2) {
      this.studentPlayerProjectionElapsed = 0;
      if (this.studentTargetVisible) {
        const projection = this._resolvePlayerNavigationSurface(player, playerPosition);
        this.studentPlayerNavigationCandidate = projection.point;
        this.studentPlayerProjectionFailureReason = projection.reason;
        playerNavigationDiagnostics.projectedPosition = projection.point?.toArray?.() ?? null;
        playerNavigationDiagnostics.projectionSucceeded = Boolean(projection.point);
        playerNavigationDiagnostics.projectionFailureReason = projection.reason;
        playerNavigationDiagnostics.physicalGroundSurface = projection.surface;
        playerNavigationDiagnostics.routePreserved = !projection.point && Boolean(this.studentRoute?.length);
      } else {
        this.studentPlayerNavigationCandidate = this._resolveStudentNavigationPosition(playerPosition, 12);
        this.studentPlayerProjectionFailureReason = this.studentPlayerNavigationCandidate
          ? null : 'no reachable navigation position near the hidden Player';
        playerNavigationDiagnostics.projectedPosition = this.studentPlayerNavigationCandidate?.toArray?.() ?? null;
        playerNavigationDiagnostics.projectionSucceeded = Boolean(this.studentPlayerNavigationCandidate);
        playerNavigationDiagnostics.projectionFailureReason = this.studentPlayerProjectionFailureReason;
        playerNavigationDiagnostics.physicalGroundSurface = null;
        playerNavigationDiagnostics.routePreserved = !this.studentPlayerNavigationCandidate && Boolean(this.studentRoute?.length);
      }
    } else if (this.studentMode === 'CHASE' && !this.studentTargetVisible && !continuedPursuit) {
      this.studentPlayerNavigationCandidate = null;
      playerNavigationDiagnostics.projectionSucceeded = null;
      playerNavigationDiagnostics.projectionFailureReason = 'Player is hidden; continuing pursuit toward reachable current position';
      playerNavigationDiagnostics.routePreserved = Boolean(this.studentRoute?.length);
    } else if (this.studentMode === 'SEARCH') {
      this.studentPlayerNavigationCandidate = null;
      playerNavigationDiagnostics.projectionSucceeded = null;
      playerNavigationDiagnostics.projectionFailureReason = 'Player is hidden; investigating the fixed search area';
      playerNavigationDiagnostics.routePreserved = false;
    }
    playerNavigationDiagnostics.lastValidDestination = this.studentResolvedNavigationDestination?.toArray?.() ?? null;
    if (this.studentMode !== 'CHASE' && this.studentMode !== 'SEARCH') this.studentWaypointSavedProgress = null;

    if (this.studentDropTraversal) {
      if (this.studentMode === 'CHASE' && this.studentPlayerNavigationCandidate) {
        this.studentDropTraversal.pendingDestination = this.studentPlayerNavigationCandidate.clone();
        this.studentPendingNavigationDestination = this.studentPlayerNavigationCandidate.clone();
        this.studentDropDiagnostics.pendingNavigationDestination = this.studentPlayerNavigationCandidate.toArray();
      }
      if (this._updateStudentDropTraversal(dt)) {
        if (this.studentMode === 'CHASE') {
          this._faceChaseMovement(playerPosition, this.root.getWorldPosition(this._worldPosition), dt);
        }
        return;
      }
    }

    if (this._tornadoFlightVelocity.lengthSq() > 1e-5) {
      this.studentMovementSuppressedReason = 'external physical movement has priority';
      this.characterCollisionSystem?.releaseApproachDestination?.(this.characterRegistration);
      if (this.studentMode === 'SEARCH') {
        this.studentSearchState.route = null;
        this.studentSearchState.destination = null;
        this.studentSearchState.activity = 'IDLE';
        this.studentSearchState.activityElapsed = 0;
        this.studentSearchState.activityDuration = 0;
      }
      holdCurrentGroundPosition({ faceChase: false });
      return;
    }

    if (this.studentWaypointSystem?.destroyed) {
      this.wanderStudent(false);
    }
    if (this.studentMode === 'SEARCH') {
      if (this.studentSearchState.activity === 'IDLE' && !this.studentSearchState.route
        && this.studentSearchState.activityDuration === 0) {
        this._startStudentWanderActivity(this.studentSearchState, { search: true });
      }
      this._updateStudentWander(dt, holdCurrentGroundPosition, {
        state: this.studentSearchState,
        search: true,
      });
      return;
    }

    if (this.studentPendingWanderOriginReset && this.studentMode !== 'CHASE' && this.studentMode !== 'SEARCH'
      && this.groundSupported && !this._isInjuredState()
      && this.verticalState !== DRONE_VERTICAL_STATES.FALLING
      && this.verticalState !== DRONE_VERTICAL_STATES.LANDING
      && this._tornadoFlightVelocity.lengthSq() <= 1e-5) {
      const nearby = this.navigationManager?.getNearbyPoints?.(this.virtualFeetWorld, {
        maxVerticalDistance: 1.5, maxHorizontalDistance: 0.5, limit: 1,
      });
      if (nearby?.[0]?.position) {
        this.studentWanderOrigin = nearby[0].position.clone();
        this.studentWanderOriginInitialized = true;
        this.studentPendingWanderOriginReset = false;
        this.studentWanderActivity = 'STARTUP_IDLE';
        this.studentWanderActivityElapsed = 0;
      }
    }

    if (this.studentCreated && this.studentMode !== 'CHASE' && !behavior.capture
      && this.studentConfiguredMovementMode === 'WAYPOINT') {
      if (this._updateStudentWaypoint(dt, holdCurrentGroundPosition)) return;
    }

    if (this.studentCreated && this.studentMode !== 'CHASE' && !behavior.capture
      && this.studentConfiguredMovementMode === 'WANDER') {
      this._updateStudentWander(dt, holdCurrentGroundPosition);
      return;
    }

    // Evaluate stopping hysteresis before path refresh or route traversal so
    // a held Drone cannot receive a fresh pursuit target later this update.
    if (this.studentMode === 'CHASE' && playerPosition && this.studentTargetVisible) {
      const approachRadius = this.characterRegistration?.approachPosition
        ? Math.max(0, Number(this.characterRegistration.radius) || 0) : 0;
      const sharedApproachRadius = approachRadius * 2;
      const sharedApproachHold = Boolean(approachRadius && this.studentTargetVisible
        && this.groundSupported
        && this.navigationManager?.isPositionNavigable?.(this.virtualFeetWorld) !== false);
      const persistentlyBlockedGroupHold = sharedApproachHold
        && this.studentFailureElapsed >= STUDENT_DRONE_CHASE_CONFIG.routeRefreshSeconds;
      const groupHoldScale = persistentlyBlockedGroupHold ? 8 : 6;
      const preferredStopDistance = STUDENT_DRONE_CHASE_CONFIG.preferredDistance
        + (sharedApproachHold ? approachRadius * groupHoldScale : sharedApproachRadius);
      const resumeDistance = sharedApproachHold
        ? Math.max(STUDENT_DRONE_CHASE_CONFIG.resumeDistance, preferredStopDistance + 0.5)
        : STUDENT_DRONE_CHASE_CONFIG.resumeDistance;
      const horizontalDistance = Math.hypot(
        playerPosition.x - position.x,
        playerPosition.z - position.z,
      );
      if (this.studentApproaching && horizontalDistance <= preferredStopDistance) this.studentApproaching = false;
      else if (!this.studentApproaching && horizontalDistance >= resumeDistance) this.studentApproaching = true;
      if (!this.studentApproaching) {
        this.studentMovementSuppressedReason = 'within preferred stopping distance';
        this.studentCurrentSpeed = THREE.MathUtils.damp(this.studentCurrentSpeed, 0, STUDENT_DRONE_CHASE_CONFIG.acceleration, dt);
        this.studentActiveMovementTarget = null;
        holdCurrentGroundPosition();
        return;
      }
    }

    let destination = null;
    if (this.studentMode === 'CHASE') {
      const projectedTarget = this.studentPlayerNavigationCandidate;
      destination = projectedTarget
        ? this.characterCollisionSystem?.getApproachDestination?.(
          this.characterRegistration,
          chaseTargetKey,
          projectedTarget,
          this.navigationManager,
          {
            preferredDistance: STUDENT_DRONE_CHASE_CONFIG.preferredDistance,
            resumeDistance: STUDENT_DRONE_CHASE_CONFIG.resumeDistance,
            forceRefresh: this.studentFailureElapsed >= STUDENT_DRONE_CHASE_CONFIG.routeRefreshSeconds
              && this.studentRouteElapsed >= STUDENT_DRONE_CHASE_CONFIG.routeRefreshSeconds,
          },
        ) ?? projectedTarget
        : this.studentPendingNavigationDestination ?? this.studentResolvedNavigationDestination;
    }
    else if (this.studentMode === 'RETURN' && this.waypoints.length) destination = this.studentHomePosition;
    if (!destination || !this.navigationManager) {
      if (this.studentMode !== 'CHASE') this.studentRoute = null;
      this.studentMode = destination && !this.navigationManager ? 'IDLE' : this.studentMode;
      this.studentCurrentSpeed = THREE.MathUtils.damp(this.studentCurrentSpeed, 0, STUDENT_DRONE_CHASE_CONFIG.acceleration, dt);
      this.studentMovementSuppressedReason = !destination
        ? (this.studentMovementSuppressedReason !== 'none' ? this.studentMovementSuppressedReason
          : this.studentMode === 'CHASE' ? (this.studentPlayerProjectionFailureReason || 'waiting for a supported Player navigation surface')
            : 'no active route destination')
        : 'navigation manager unavailable';
      if (!this.studentRoute?.length) {
        holdCurrentGroundPosition();
        return;
      }
      if (!destination && this.studentMode === 'CHASE') {
        this.studentMovementSuppressedReason = 'preserving the last valid chase route while Player projection is unavailable';
      }
    }

    const routeRefreshDue = this.studentRouteElapsed >= STUDENT_DRONE_CHASE_CONFIG.routeRefreshSeconds;
    const needsRoute = this.studentMode === 'CHASE'
      ? Boolean(destination)
        && (!this.studentChaseRouteAttempted
          || (routeRefreshDue && (!this.studentRoute || !this.studentLastDestination
            || destination.distanceTo(this.studentLastDestination) >= STUDENT_DRONE_CHASE_CONFIG.destinationRefreshDistance
            || this.studentFailureElapsed >= STUDENT_DRONE_CHASE_CONFIG.routeRefreshSeconds)))
      : !this.studentRoute || routeRefreshDue || !this.studentLastDestination
        || destination.distanceTo(this.studentLastDestination) >= STUDENT_DRONE_CHASE_CONFIG.destinationRefreshDistance;
    if (needsRoute) {
      if (this.studentMode === 'CHASE') this.studentChaseRouteAttempted = true;
      const resolveNavigationPoint = point => {
        const nearby = this.navigationManager.getNearbyPoints?.(point, {
          maxVerticalDistance: 4.5,
          maxHorizontalDistance: 0.75,
          limit: 1,
        });
        if (nearby?.length) return nearby[0].position.clone();
        return this.navigationManager.isPositionNavigable?.(point) ? point.clone() : null;
      };
      const start = resolveNavigationPoint(this.virtualFeetWorld);
      const target = this.studentMode === 'CHASE' ? destination.clone() : resolveNavigationPoint(destination);
      this.studentResolvedNavigationStart = start?.clone() ?? null;
      const foundRoute = start && target
        ? this.navigationManager.findPath(start, target, { allowDrops: true })
        : null;
      const route = cloneNavigationRoute(foundRoute);
      const validRoute = route?.every(point => point?.isVector3) ? route : null;
      this.studentRouteElapsed = 0;
      this.studentPathfindingSucceeded = Boolean(validRoute);
      if (validRoute) {
        this._refreshDropRouteDiagnostics(route);
        this.studentRoute = route;
        this.studentRouteIndex = 1;
        this.studentLastDestination = target.clone();
        if (this.studentMode === 'CHASE') {
          this.studentResolvedNavigationDestination = target.clone();
          this.studentPlayerNavigationDiagnostics.lastValidDestination = target.toArray();
          this.studentPlayerNavigationDiagnostics.routePreserved = false;
          this.studentPlayerProjectionFailureReason = null;
        }
        if (this.studentMode !== 'CHASE'
          && this.studentFailureElapsed < STUDENT_DRONE_CHASE_CONFIG.routeRefreshSeconds) {
          this.studentFailureElapsed = 0;
        }
        this.studentTrackingUnreachable = false;
        if (this.studentPostLandingRouteRefreshResult === 'pending') {
          this.studentPostLandingRouteRefreshResult = 'succeeded';
          this.studentRouteInvalidationReason = null;
          this.studentPendingNavigationDestination = null;
          this.studentDropDiagnostics.pendingNavigationDestination = null;
        }
      } else {
        this.studentFailureElapsed += Math.max(dt, 0.016);
        const preserved = this.studentMode === 'CHASE' && Boolean(this.studentRoute?.length);
        this.studentPlayerNavigationDiagnostics.routePreserved = preserved;
        if (this.studentMode === 'CHASE') {
          this.studentPlayerProjectionFailureReason = start
            ? 'projected Player surface has no valid route from the Drone'
            : 'Drone position could not be resolved to NavMesh';
          this.studentPlayerNavigationDiagnostics.projectionSucceeded = false;
          this.studentPlayerNavigationDiagnostics.projectionFailureReason = this.studentPlayerProjectionFailureReason;
          this.studentRouteInvalidationReason = this.studentPlayerProjectionFailureReason;
        }
        if (!preserved) {
          this.studentRoute = null;
          this.studentTrackingUnreachable = this.studentMode === 'CHASE' && this.studentTargetVisible;
          if (this.studentTrackingUnreachable) {
            this.characterCollisionSystem?.releaseApproachDestination?.(this.characterRegistration);
          }
          if (this.studentPostLandingRouteRefreshResult === 'pending') {
            this.studentPostLandingRouteRefreshResult = `failed: ${this.studentPlayerProjectionFailureReason ?? 'no valid route'}`;
          }
        }
      }
    }
    this.studentRouteElapsed += dt;
    if (!this.studentRoute?.length) {
      this.studentMovementSuppressedReason = !this.studentResolvedNavigationStart
        ? 'Drone position could not be resolved to NavMesh'
        : !this.studentResolvedNavigationDestination
          ? 'Player destination could not be resolved to NavMesh'
          : 'NavMesh pathfinding failed';
      if (this.studentTrackingUnreachable) {
        this.studentMovementSuppressedReason = 'visible Player has no supported NavMesh route';
        this.studentCurrentSpeed = THREE.MathUtils.damp(this.studentCurrentSpeed, 0, STUDENT_DRONE_CHASE_CONFIG.acceleration, dt);
        holdCurrentGroundPosition();
        return;
      }
      this.studentCurrentSpeed = THREE.MathUtils.damp(this.studentCurrentSpeed, 0, STUDENT_DRONE_CHASE_CONFIG.acceleration, dt);
      holdCurrentGroundPosition();
      return;
    }

    const chase = this.studentMode === 'CHASE';

    while (this.studentRouteIndex < this.studentRoute.length - 1
      && this.virtualFeetWorld.distanceTo(this.studentRoute[this.studentRouteIndex]) < 0.25) this.studentRouteIndex++;
    const chaseDrop = this.studentRoute.traversals?.find(traversal => traversal.type === 'DROP'
      && traversal.departureIndex === this.studentRouteIndex);
    const routeOwner = this.studentMode === 'CHASE' ? 'chase' : 'return';
    if (chaseDrop && this._beginStudentDropTraversal(this.studentRoute, chaseDrop, routeOwner)) {
      this.studentDropTraversal.pendingDestination = this.studentResolvedNavigationDestination?.clone?.() ?? null;
      this._updateStudentDropTraversal(dt);
      if (chase) this._faceChaseMovement(playerPosition, this.root.getWorldPosition(this._worldPosition), dt);
      return;
    }
    const target = this.studentRoute[this.studentRouteIndex] ?? this.studentRoute.at(-1);
    this.studentActiveMovementTarget = target.clone();
    if (!chase && this.virtualFeetWorld.distanceTo(target) < 0.3) {
      this.studentMode = 'IDLE';
      this.studentRoute = null;
      this.studentMovementSuppressedReason = 'home position reached';
      this.studentCurrentSpeed = THREE.MathUtils.damp(this.studentCurrentSpeed, 0, STUDENT_DRONE_CHASE_CONFIG.acceleration, dt);
      this._applyPosition(this._idleGroundPoint, dt);
      return;
    }
    const delta = target.clone().sub(this.virtualFeetWorld);
    delta.y = 0;
    const distance = delta.length();
    const baseSpeed = chase
      ? (this.studentBehavior?.chaseSpeed ?? this.config.movementSpeed * STUDENT_DRONE_CHASE_CONFIG.speedMultiplier)
      : (this.studentBehavior?.patrolSpeed ?? this.config.movementSpeed);
    const speed = this._movementSpeed(baseSpeed, dt);
    this._recordStudentSpeed(baseSpeed, speed, chase ? 'chase' : 'patrol return');
    const brakingDistance = chase && this.studentTargetVisible && playerPosition
      ? Math.max(0, Math.hypot(playerPosition.x - position.x, playerPosition.z - position.z)
        - STUDENT_DRONE_CHASE_CONFIG.preferredDistance)
      : Infinity;
    const deceleration = Math.max(0.1, STUDENT_DRONE_CHASE_CONFIG.acceleration);
    const desiredSpeed = Math.min(speed, Math.sqrt(2 * deceleration * brakingDistance));
    this.studentCurrentSpeed = desiredSpeed;
    const direction = distance > 1e-6 ? delta.clone().divideScalar(distance) : new THREE.Vector3();
    const toPlayer = chase && playerPosition
      ? new THREE.Vector3(playerPosition.x - position.x, 0, playerPosition.z - position.z).normalize()
      : null;
    const approachFactor = toPlayer ? Math.max(0, direction.dot(toPlayer)) : 0;
    const stopLimitedDistance = approachFactor > 1e-4 ? brakingDistance / approachFactor : Infinity;
    const movementStep = Math.min(distance, this.studentCurrentSpeed * dt, stopLimitedDistance);
    this.studentRequestedMovementSpeed = dt > 0 ? movementStep / dt : 0;
    const next = this.virtualFeetWorld.clone().addScaledVector(direction, movementStep);
    const previousMovementPosition = this._worldPosition.clone();
    const accepted = this._applyPosition(next, dt);
    if (dt > 0) {
      this.root.getWorldPosition(this._worldPosition);
      this.studentFinalCommandedHorizontalMovement.set(
        (this._worldPosition.x - previousMovementPosition.x) / dt,
        (this._worldPosition.z - previousMovementPosition.z) / dt,
      );
      this.studentActualHorizontalVelocity.set(
        (this._worldPosition.x - previousMovementPosition.x) / dt,
        (this._worldPosition.z - previousMovementPosition.z) / dt,
      );
    }
    if (chase) this._faceChaseMovement(playerPosition, this.root.getWorldPosition(this._worldPosition), dt);
    else if (direction.lengthSq() > 1e-8) this._faceDirection(direction, dt);
    const actualChaseSpeed = this.studentActualHorizontalVelocity.length();
    const blockedChaseMovement = chase && this.studentRequestedMovementSpeed > 0.2
      && actualChaseSpeed < this.studentRequestedMovementSpeed * 0.5;
    if (accepted < 0.05 || blockedChaseMovement) {
      this.studentFailureElapsed += dt;
      this.studentMovementSuppressedReason = 'collision or ground controller rejected movement';
    }
    else this.studentFailureElapsed = Math.max(0, this.studentFailureElapsed - dt * 2);
  }

  reset() {
    this.engine?.vfx?._tornadoPhysics?.releaseDrone?.(this);
    this._tornadoRecoveryBlocked = false;
    this._tornadoFlightVelocity.set(0, 0, 0);
    this.endCaughtSequence();
    if (this._isInjuredState()) {
      this._demoteFromInjuredBody();
      this.verticalState = DRONE_VERTICAL_STATES.GROUNDED;
      this.injuredElapsed = 0;
      this.injuredSettleElapsed = 0;
      this.injuredRestoreDelayElapsed = 0;
      this.injuredRestoreElapsed = 0;
    }
    this.distance = 0;
    this.elapsed = 0;
    this.detection?.reset();
    this.recoveryRoute = null;
    this.recoveryDistances = null;
    this.strandedRetryElapsed = 0;
    this.recoveryStuckElapsed = 0;
    this.recoveryProgressReference = 0;
    this.recoveryStuckAttempts = 0;
    this._clearLocalRecovery();
    this._clearRecoveryDebug();
    if (!this.valid) {
      this.visual?.update(safeDt);
      return;
    }
    this._resetVerticalStateFromRoot();
    const point = this._patrolPointAtDistance(0, new THREE.Vector3());
    this._applyPosition(point, 0, { reset: true });
    // Reset is an explicit repositioning operation, so the initial heading
    // should be correct immediately rather than easing from the old heading.
    this._faceDirection(this._patrolTangentAtDistance(0, new THREE.Vector3()), 0, true);
    this._setState(DRONE_STATES.PATROL);
    this.root.getWorldPosition(this._lastAppliedWorldPosition);
  }

  _applyPosition(point, dt = 0, {
    reset = false,
    groundFollowOverride = null,
    allowNavMeshDeparture = false,
  } = {}) {
    const controlledGround = Number.isFinite(groundFollowOverride);
    const groundTarget = controlledGround ? { x: point.x, z: point.z } : this._groundProbeTarget(point);
    const physicalGroundTarget = this._physicalGroundTarget(groundTarget);
    this._supportedStairDescent = false;
    let predictedSupport = null;
    if (this.studentCreated) {
      const diagnostics = this.studentMovementDiagnostics;
      diagnostics.currentPhysicalGroundHeight = this.groundElevation;
      diagnostics.currentNavMeshElevation = this.navigationManager?.getSurfaceHeightAtXZ?.(
        physicalGroundTarget.x, physicalGroundTarget.z, this.groundElevation)?.height ?? null;
      diagnostics.upcomingPhysicalGroundHeight = predictedSupport?.elevation ?? null;
      diagnostics.upcomingNavMeshElevation = null;
      diagnostics.expectedHoverClearance = this.config.hoverHeight;
      diagnostics.forwardGroundSamplingDistance = predictedSupport
        ? Math.hypot(predictedSupport.x - physicalGroundTarget.x, predictedSupport.z - physicalGroundTarget.z) : 0;
      diagnostics.ascending = Boolean(predictedSupport);
      diagnostics.descending = false;
      diagnostics.movementBlockageReason = null;
      diagnostics.waitingForVerticalClearance = false;
    }
    predictedSupport = reset || controlledGround ? null : this._predictUpcomingGround(point, physicalGroundTarget, dt);
    if (reset) {
      this.virtualFeetWorld.x = point.x;
      this.virtualFeetWorld.z = point.z;
      this.groundElevation = this.virtualFeetWorld.y;
      this.groundSupported = false;
      this.verticalState = DRONE_VERTICAL_STATES.GROUNDED;
      this.verticalVelocity = 0;
      this._verticalPlan = {
        feetY: this.virtualFeetWorld.y,
        referenceY: point.y,
        visualOffset: 0,
        supported: false,
        state: this.verticalState,
      };
    } else if (controlledGround) {
      this._verticalLandedThisFrame = false;
      this.verticalState = DRONE_VERTICAL_STATES.GROUNDED;
      this.groundSupported = false;
      this.verticalVelocity = 0;
      this._verticalPlan = {
        feetY: groundFollowOverride,
        referenceY: point.y,
        visualOffset: 0,
        supported: false,
        state: this.verticalState,
      };
    } else {
      this._updateVertical(dt, physicalGroundTarget.x, physicalGroundTarget.z, point.y, predictedSupport);
    }
    const plan = this._verticalPlan ?? this._updateVertical(
      dt,
      physicalGroundTarget.x,
      physicalGroundTarget.z,
      point.y,
      predictedSupport,
    );
    this._desiredWorldPosition.set(
      point.x,
      plan.feetY + this.config.hoverHeight + plan.visualOffset - this._neutralBaseWorldOffsetY,
      point.z,
    );
    const externalMovement = new THREE.Vector2();
    if (!reset && !this._isInjuredState() && this._tornadoFlightVelocity.lengthSq() > 1e-8) {
      const externalDt = Math.max(0, Number(dt) || 0);
      externalMovement.set(this._tornadoFlightVelocity.x * externalDt, this._tornadoFlightVelocity.z * externalDt);
      this._desiredWorldPosition.addScaledVector(this._tornadoFlightVelocity, externalDt);
    }
    this.root.getWorldPosition(this._worldPosition);
    const startRoot = this._worldPosition.clone();
    const requestedHorizontal = new THREE.Vector2(
      this._desiredWorldPosition.x - startRoot.x - externalMovement.x,
      this._desiredWorldPosition.z - startRoot.z - externalMovement.y,
    );
    let resolved = this._resolveCollision(this._worldPosition, this._desiredWorldPosition, dt,
      { allowNavMeshDeparture });
    const requestedVertical = this._desiredWorldPosition.y - startRoot.y;
    const horizontalRequestedLength = Math.hypot(requestedHorizontal.x, requestedHorizontal.y);
    let waitingForClearance = false;
    if (predictedSupport && requestedVertical > 1e-5 && horizontalRequestedLength > 1e-5
      && resolved.fraction < 0.95) {
      const verticalTarget = this._desiredWorldPosition.clone();
      verticalTarget.x = startRoot.x;
      verticalTarget.z = startRoot.z;
      const verticalResolved = this._resolveCollision(startRoot, verticalTarget, dt, { allowNavMeshDeparture });
      if (verticalResolved.position.y > resolved.position.y + 1e-5) {
        resolved = {
          position: new THREE.Vector3(startRoot.x, verticalResolved.position.y, startRoot.z),
          fraction: resolved.fraction,
        };
        waitingForClearance = true;
      }
    }
    this._setRootWorldPosition(resolved.position);
    this._syncCollisionBody();
    this.root.getWorldPosition(this._worldPosition);
    const physicalPosition = this.collisionInfo?.collider?.translation?.();
    this.virtualFeetWorld.set(
      this._worldPosition.x,
      this._worldPosition.y + this._neutralBaseWorldOffsetY
        - this.config.hoverHeight - plan.visualOffset,
      this._worldPosition.z,
    );
    if (this.studentCreated) {
      const diagnostics = this.studentMovementDiagnostics;
      const actual = new THREE.Vector2(this._worldPosition.x - startRoot.x, this._worldPosition.z - startRoot.z);
      const adjusted = new THREE.Vector2(resolved.position.x - startRoot.x, resolved.position.z - startRoot.z);
      diagnostics.requestedHorizontalDisplacement.copy(requestedHorizontal);
      diagnostics.collisionAdjustedHorizontalDisplacement.copy(adjusted);
      diagnostics.actualHorizontalDisplacement.copy(actual);
      diagnostics.requestedVerticalMovement = requestedVertical;
      diagnostics.actualVerticalMovement = this._worldPosition.y - startRoot.y;
      diagnostics.collisionAdjustedVerticalMovement = resolved.position.y - startRoot.y;
      diagnostics.actualHoverClearance = this.virtualFeetWorld.y - this.groundElevation;
      diagnostics.currentPhysicalGroundHeight = this.groundElevation;
      this.studentDropDiagnostics.groundFollowingOverride = controlledGround;
      diagnostics.waitingForVerticalClearance = waitingForClearance;
      if (resolved.fraction < 0.95) diagnostics.movementBlockageReason = 'environmental collision limited horizontal movement';
      else if (waitingForClearance) diagnostics.movementBlockageReason = 'gaining vertical clearance';
      diagnostics.externalMovementContribution.copy(externalMovement);
      diagnostics.rootToVirtualFeetHorizontalOffset.set(
        this.virtualFeetWorld.x - this._worldPosition.x,
        this.virtualFeetWorld.z - this._worldPosition.z,
      );
      if (physicalPosition) diagnostics.rootToColliderHorizontalOffset.set(
        physicalPosition.x - this._worldPosition.x,
        physicalPosition.z - this._worldPosition.z,
      );
      if (dt > 0) {
        diagnostics.recentMovement.push({ dt, distance: actual.length() });
        diagnostics.recentMovementDuration += dt;
        while (diagnostics.recentMovement.length > 1 && diagnostics.recentMovementDuration - diagnostics.recentMovement[0].dt >= 1) {
          diagnostics.recentMovementDuration -= diagnostics.recentMovement.shift().dt;
        }
        const measuredDuration = diagnostics.recentMovementDuration;
        diagnostics.actualMeasuredHorizontalSpeed = measuredDuration > 0
          ? diagnostics.recentMovement.reduce((total, sample) => total + sample.distance, 0) / measuredDuration
          : 0;
      }
    }
    if (this._verticalLandedThisFrame
      && this.navigationManager
      && this.config.navigationEnabled
      && !this.studentDropTraversal
      && !this.navigationManager.isPositionNavigable?.(this.virtualFeetWorld)) {
      this._beginRecovery('post-landing outside NavMesh', true);
    }
    this._updateGroundDebug();
    return resolved.fraction;
  }

  _faceDirection(direction, dt, snap = false, rotationSpeed = this.config.rotationSpeed) {
    const horizontal = new THREE.Vector3(direction.x, 0, direction.z);
    if (horizontal.lengthSq() < 1e-8) return;
    horizontal.normalize();
    // Three.js yaw rotates the local +Z axis as (sin(yaw), 0, cos(yaw)).
    // The imported DroneA mesh was inspected and is authored facing +Z, so
    // there is no implicit 180-degree -Z correction here.
    const desiredYaw = Math.atan2(horizontal.x, horizontal.z) + this.config.forwardYawOffset;
    const worldTarget = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(0, 1, 0),
      desiredYaw,
    );
    // The path is in world space. Convert the world-facing target into the
    // drone parent's local space so rotated/scaled stage parents are handled.
    if (this.root.parent) {
      const parentWorld = this.root.parent.getWorldQuaternion(new THREE.Quaternion());
      this._targetQuaternion.copy(parentWorld).invert().multiply(worldTarget);
    } else {
      this._targetQuaternion.copy(worldTarget);
    }
    const amount = 1 - Math.exp(-Math.max(0, dt) * Math.max(0, Number(rotationSpeed) || 0));
    if (snap) this.root.quaternion.copy(this._targetQuaternion);
    else this.root.quaternion.slerp(this._targetQuaternion, amount);
    this.directionArrow?.setDirection(horizontal);
  }

  _faceChaseTarget(playerPosition, dronePosition, dt) {
    const trackedPosition = this.studentTargetVisible
      ? (playerPosition ?? this.detection?.lastKnownPlayerPosition)
      : (this.detection?.lastKnownPlayerPosition ?? playerPosition);
    if (!trackedPosition) return false;
    const targetX = Array.isArray(trackedPosition) ? trackedPosition[0] : trackedPosition.x;
    const targetZ = Array.isArray(trackedPosition) ? trackedPosition[2] : trackedPosition.z;
    this._chaseFacingDirection.set(targetX - dronePosition.x, 0, targetZ - dronePosition.z);
    if (this._chaseFacingDirection.lengthSq() < 1e-8) return false;
    this._faceDirection(
      this._chaseFacingDirection,
      dt,
      false,
      STUDENT_DRONE_CHASE_CONFIG.rotationSpeed,
    );
    return true;
  }

  _faceChaseMovement(playerPosition, dronePosition, dt) {
    const velocity = this.studentActualHorizontalVelocity;
    if (velocity.lengthSq() > 0.04) {
      this._faceDirection({ x: velocity.x, y: 0, z: velocity.y }, dt);
      return true;
    }
    return this._faceChaseTarget(playerPosition, dronePosition, dt);
  }

  _rotateWorldYaw(angle) {
    if (!this.root || !Number.isFinite(angle) || Math.abs(angle) <= 1e-8) return;
    this.root.getWorldQuaternion(this._rootWorldQuaternion);
    const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), angle);
    this._rootWorldQuaternion.premultiply(yaw);
    this._setRootWorldQuaternion(this._rootWorldQuaternion);
  }

  beginCaughtSequence() {
    if (this._isInjuredState() || this.caughtSequenceActive) return false;
    this.caughtSequenceActive = true;
    this._caughtMovementBefore = this.moving;
    this.moving = false;
    return true;
  }

  endCaughtSequence() {
    if (!this.caughtSequenceActive) return;
    this.caughtSequenceActive = false;
    this.moving = this._caughtMovementBefore;
  }

  updateCaughtSequencePose(dt = 0) {
    if (!this.caughtSequenceActive || this._isInjuredState()) return;
    this.root.getWorldPosition(this._worldPosition);
    this._idleGroundPoint.set(this._worldPosition.x, this.virtualFeetWorld.y, this._worldPosition.z);
    this._applyPosition(this._idleGroundPoint, dt);
    const player = this.engine?.findPlayer?.() ?? this.engine?.player;
    const playerPosition = player?.position ?? player?.getPlayerPosition?.();
    if (!playerPosition) return;
    const playerX = Array.isArray(playerPosition) ? playerPosition[0] : playerPosition.x;
    const playerZ = Array.isArray(playerPosition) ? playerPosition[2] : playerPosition.z;
    this.root.getWorldPosition(this._worldPosition);
    this._faceDirection({
      x: playerX - this._worldPosition.x,
      y: 0,
      z: playerZ - this._worldPosition.z,
    }, dt, false, this.config.caughtDroneTrackingSpeed);
    this.root.getWorldPosition(this._lastAppliedWorldPosition);
  }

  _updateStranded(dt) {
    this._applyPosition(this._idleGroundPoint, dt);
    this.root.getWorldPosition(this._lastAppliedWorldPosition);
    this.detection?.update(dt, this.collisionInfo?.collider);
    this._updateEyeAlertState();

    const tracking = this.config.strandedPlayerTrackingEnabled
      && this.detection?.detectionState === DRONE_DETECTION_STATES.DETECTED;
    const player = this.engine?.findPlayer?.() ?? this.engine?.player;
    if (tracking && player) {
      const playerPosition = player.position ?? player.getPlayerPosition?.();
      if (playerPosition) {
        const playerX = Array.isArray(playerPosition) ? playerPosition[0] : playerPosition.x;
        const playerZ = Array.isArray(playerPosition) ? playerPosition[2] : playerPosition.z;
        this.root.getWorldPosition(this._worldPosition);
        this._faceDirection(
          new THREE.Vector3(
            playerX - this._worldPosition.x,
            0,
            playerZ - this._worldPosition.z,
          ),
          dt,
          false,
          this.config.rotationSpeed,
        );
      }
    } else {
      this._rotateWorldYaw(Math.max(0, Number(this.config.strandedRotationSpeed) || 0) * dt);
    }

    this.strandedRetryElapsed += Math.max(0, Number(dt) || 0);
    if (this.strandedRetryElapsed >= Math.max(0, Number(this.config.strandedRetryInterval) || 5)) {
      this._beginRecovery('stranded periodic retry', true);
    }
  }

  update(dt = 0) {
    const safeDt = Math.max(0, Number(dt) || 0);
    this.elapsed += safeDt;
    this._tornadoFlightVelocity.multiplyScalar(Math.exp(-this._tornadoFlightDamping * safeDt));
    if (!this.valid) return;

    this._updateHeadTracking(safeDt);

    if (this._isInjuredState()) {
      this.characterCollisionSystem?.releaseApproachDestination?.(this.characterRegistration);
      if (this.studentCreated) this.config.groundDetectionEnabled = true;
      if (this.studentCreated && (this.studentMode === 'CHASE' || this.studentMode === 'SEARCH')) {
        const player = this.engine?.findPlayer?.() ?? this.engine?.player;
        const playerPosition = player?.position;
        this.root.getWorldPosition(this._worldPosition);
        this.detection?.update(safeDt, this.collisionInfo?.collider);
        this._updateStudentPursuit(
          safeDt,
          player,
          playerPosition,
          this.detection?.detectionState === DRONE_DETECTION_STATES.DETECTED,
        );
        if (this.studentMode === 'SEARCH') {
          this.studentSearchState.route = null;
          this.studentSearchState.destination = null;
          this.studentSearchState.activity = 'IDLE';
          this.studentSearchState.activityElapsed = 0;
          this.studentSearchState.activityDuration = 0;
        }
      }
      this._updateEyeAlertState();
      if (this.verticalState === DRONE_VERTICAL_STATES.RESTORING) this._updateInjuredRestoration(safeDt);
      else this._updateInjuredPhysics(safeDt);
      return;
    }
    this.visual.update(safeDt);

    // Phase 1 student Drones are passive by default. Detection remains active
    // for the existing capture system, while chase/attack remain configuration
    // placeholders until their movement behavior is enabled in this controller.

    if (this.caughtSequenceActive) {
      this._updateEyeAlertState();
      this.updateCaughtSequencePose(safeDt);
      return;
    }

    if (this.studentCreated) {
      this._updateStudentBehavior(safeDt);
      this._updateEyeAlertState();
      return;
    }

    if (this._isVerticallyDisplaced()) this._resetVerticalStateFromRoot();
    if ((this.state === DRONE_STATES.PATROL || this.state === DRONE_STATES.LOCAL_RECOVER) && this._isDisplaced()) {
      const previousState = this.state;
      if (previousState === DRONE_STATES.LOCAL_RECOVER) this._clearLocalRecovery();
      if (!this._beginLocalRecovery('external displacement')) {
        this._log('info', 'Falling back to full recovery:', { previousState });
        this._beginRecovery('local recovery unavailable', true);
      }
    } else if (this.state === DRONE_STATES.RECOVER && this._isDisplaced()) {
      this._beginRecovery('external displacement');
    } else if (this.state === DRONE_STATES.STRANDED
      && this._isDisplaced(this.config.strandedDisplacementThreshold)) {
      this._beginRecovery('stranded external displacement', true);
    }
    if (this.state === DRONE_STATES.IDLE && this.navigationManager && this.elapsed >= this.retryRecoveryAt) {
      this._beginRecovery('periodic retry');
    }
    if (this.state === DRONE_STATES.LOCAL_RECOVER) {
      this._updateLocalRecovery(safeDt);
      this.detection?.update(safeDt, this.collisionInfo?.collider);
      this._updateEyeAlertState();
      return;
    }
    if (this.state === DRONE_STATES.RECOVER) {
      this._updateRecovery(safeDt);
      this.detection?.update(safeDt, this.collisionInfo?.collider);
      this._updateEyeAlertState();
      return;
    }
    if (this.state === DRONE_STATES.IDLE) {
      this._applyPosition(this._idleGroundPoint, safeDt);
      this.root.getWorldPosition(this._lastAppliedWorldPosition);
      this.detection?.update(safeDt, this.collisionInfo?.collider);
      this._updateEyeAlertState();
      return;
    }
    if (this.state === DRONE_STATES.STRANDED) {
      this._updateStranded(safeDt);
      return;
    }

    const previousDistance = this.distance;
    const movementSpeed = this._movementSpeed(this.config.movementSpeed, safeDt)
      * (this.verticalState === DRONE_VERTICAL_STATES.FALLING
        ? Math.max(0, Number(this.config.airMovementMultiplier) || 1)
        : 1);
    if (this.moving && this.config.movementEnabled && this.pathLength > 0) {
      const nextDistance = this.distance + safeDt * movementSpeed;
      this.distance = this.config.loopPath
        ? nextDistance % this.pathLength
        : Math.min(nextDistance, this.pathLength);
    }
    const point = this._patrolPointAtDistance(this.distance, new THREE.Vector3());
    const patrolMovementActive = this.moving && this.config.movementEnabled && this.pathLength > 0;
    const attemptedDistance = patrolMovementActive ? safeDt * movementSpeed : 0;
    const current = this.root.getWorldPosition(this._worldPosition);
    if (!patrolMovementActive) {
      point.x = current.x;
      point.z = current.z;
    } else if (attemptedDistance > 0) {
      const towardPathX = point.x - current.x;
      const towardPathZ = point.z - current.z;
      const correctionDistance = Math.hypot(towardPathX, towardPathZ);
      if (correctionDistance > attemptedDistance) {
        const scale = attemptedDistance / correctionDistance;
        point.x = current.x + towardPathX * scale;
        point.z = current.z + towardPathZ * scale;
      }
    }
    const acceptedFraction = this._applyPosition(point, safeDt);
    if (acceptedFraction < 1) {
      this.distance = this._advancePatrolDistance(previousDistance, attemptedDistance * acceptedFraction);
    }
    this._faceDirection(this._patrolTangentAtDistance(this.distance, new THREE.Vector3()), safeDt);
    if (this.directionArrow) this.directionArrow.position.copy(this._worldPosition);
    this.root.getWorldPosition(this._lastAppliedWorldPosition);
    this.detection?.update(safeDt, this.collisionInfo?.collider);
    this._updateEyeAlertState();
  }

  clear() {
    this.studentWaypointSystem = null;
    this.studentWaypointRoute = null;
    this.studentWaypointSavedProgress = null;
    this.studentWaypointIdle.dispose();
    this.studentWaypointScanTarget = null;
    this.studentWaypointScanRemaining = 0;
    this.engine?.vfx?._tornadoPhysics?.releaseDrone?.(this);
    this.endCaughtSequence();
    this.engine?.audio?.detachDroneAudio?.(this.droneAudio);
    this.droneAudio = null;
    this.characterCollisionSystem?.unregister?.(this.characterRegistration);
    this.characterRegistration = null;
    this.debugRoot?.traverse(object => {
      object.geometry?.dispose?.();
      object.material?.dispose?.();
    });
    this.debugRoot?.removeFromParent();
    this.debugRoot = null;
    this.setGroundDebug(false);
    this._clearRecoveryDebug();
    this._clearLocalRecovery();
    if (this.collisionInfo?.id !== undefined) {
      if (this.physics?.bodies?.has(this.collisionInfo.id)) this.physics.removeDynamic(this.collisionInfo.id);
      else this.physics?.removeKinematic(this.collisionInfo.id);
    }
    this.collisionInfo = null;
    this._droneCharacterController = null;
    this._groundCastShape = null;
    this.detection?.dispose();
    this.detection = null;
    this._verticalPlan = null;
    this.verticalState = DRONE_VERTICAL_STATES.GROUNDED;
    this.verticalVelocity = 0;
    this.groundSupported = false;
    if (this.collisionDebugRoot) {
      this.collisionDebugRoot.geometry?.dispose?.();
      this.collisionDebugRoot.material?.dispose?.();
      this.collisionDebugRoot.removeFromParent();
      this.collisionDebugRoot = null;
    }
    if (this.config.collisionEnabled) this._log('info', 'Drone collider destroyed.');
    this.navigationManager = null;
    this.visual?.clear();
    this.visual = null;
    this.headTracking?.dispose();
    this.headTracking = null;
    this.path = null;
    this._pathHorizontalSamples = [];
    this._pathHorizontalLength = 0;
    this.waypoints = [];
    this.points = [];
    this.root = null;
  }
}
