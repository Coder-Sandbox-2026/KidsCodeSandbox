import * as THREE from 'three';

export const TORNADO_PHYSICS_CONFIG = Object.freeze({
  outerAttractionRadius: 6,
  pickupRadius: 3,
  innerVortexRadius: 1.2,
  influenceHeight: 10,
  attractionForce: 48,
  groundNPCSuctionMinimumFactor: 0.3,
  groundNPCSuctionBoundaryFadeStart: 0.9,
  groundNPCAttractionSpinScale: 0.2,
  circulationForce: 32,
  liftForce: 76,
  torque: 12,
  radialFalloffExponent: 2,
  circulationSeconds: Object.freeze({ min: 1.5, max: 3.5 }),
  groundNPCOrbitRotations: Object.freeze({ min: 1, max: 2 }),
  groundNPCMaxCirculationSeconds: 10,
  groundNPCOrbitSpring: 14,
  groundNPCOrbitDamping: 8,
  groundNPCContainmentReleaseRevolutions: 0.25,
  groundNPCContainmentReleaseSeconds: 0.4,
  groundNPCReleaseCooldown: 0.75,
  groundNPCClimbSpeed: 2.5,
  groundNPCClimbAcceleration: 4,
  groundNPCMaxClimbAcceleration: 8,
  groundNPCSpinTorque: 1.25,
  ejectionImpulse: 13,
  ejectionUpwardShare: 0.38,
  recaptureCooldown: 2,
  maxLinearAcceleration: 180,
  maxLinearForce: 3000,
  maxVelocity: 32,
  maxEjectionDeltaVelocity: 16,
  maxAngularVelocity: 18,
  maxAngularAcceleration: 30,
  candidateQueryInterval: 0.12,
  obstructionQueryInterval: 0.28,
  obstructionReleaseDelay: 0.7,
  ownershipSwitchRatio: 1.35,
  ownershipSwitchDelay: 0.35,
  captureMinimumHeight: 0.72,
  captureVerticalSpeed: 0.8,
  targetCirculationSpeed: 5.4,
  radialSpring: 7,
  radialDamping: 5,
  torqueVariation: 0.65,
  movingVortexVelocityShare: 0.18,
  maxVortexSpeed: 18,
  teleportDistanceFactor: 2,
  minMass: 0.05,
  diagnosticsMaxObjects: 64,
  playerForceGain: 14,
  playerForceMultipliers: Object.freeze({
    radialAttraction: 3,
    verticalLift: 4,
    tangentialCirculation: 2.5,
    ejection: 2,
  }),
  playerMaxAcceleration: 140,
  playerMaxVelocity: 36,
  playerMaxEjectionVelocity: 28,
  playerTornadoVelocityDamping: 0.65,
  playerReleasedVelocityDamping: 1.1,
  playerCapturedAuthority: 0.25,
  droneTornadoForceGain: 6,
  droneFlightOverpowerAcceleration: 18,
  droneForceMultipliers: Object.freeze({
    radialAttraction: 16,
    verticalLift: 10,
    tangentialCirculation: 5,
    torque: 2.5,
    ejection: 5,
  }),
  droneCirculationLiftWeight: 0.78,
  dronePickupLiftWeight: 0.9,
  dronePickupRadiusMultiplier: 1.35,
  dronePickupTangentialWeight: 0.35,
  dronePickupRadialDamping: 12,
  dronePickupRadialSpring: 20,
  dronePickupClimbSpeed: 2.5,
  dronePickupClimbAcceleration: 3,
  droneCirculationClimbSpeed: 1.5,
  droneCirculationClimbAcceleration: 2,
  droneTargetCirculationSpeed: 7.5,
  droneCirculationSeconds: Object.freeze({ min: 4, max: 6 }),
  droneTargetOrbitCount: 2,
  droneMaxCirculationSeconds: 8,
  droneMaxCirculationRadialAcceleration: 40,
  droneUpperCirculationStart: 0.65,
  droneUpperCirculationTarget: 0.8,
  dronePickupBoundaryHold: 0.8,
  dronePickupExitGrace: 0.9,
  droneMaxAcceleration: 120,
  droneMaxVelocity: 36,
  droneMaxAngularVelocity: 30,
  droneMaxAngularAcceleration: 60,
  droneMaxEjectionDeltaVelocity: 24,
});

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
// Student-created unit cubes use Rapier's default 1 kg mass. Scaling the
// unchanged primitive force by NPC mass preserves their acceleration.
const GROUND_NPC_REFERENCE_MASS = 1;
const smooth01 = (value) => {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
};
const smoothFalloff = (distance, radius, exponent) => {
  const t = clamp(distance / Math.max(radius, 1e-4), 0, 1);
  return Math.pow(1 - smooth01(t), exponent * 0.5);
};
const magnitude3 = (x, y, z) => Math.hypot(x, y, z);
const NO_TORNADO_MULTIPLIERS = Object.freeze({ radialAttraction: 1, verticalLift: 1, tangentialCirculation: 1, torque: 1 });

function lifecycleStrength(effect) {
  const config = effect.config;
  const time = Math.max(0, effect.phaseTime || 0);
  switch (effect.state) {
    case 'GATHERING':
      return { strength: 0.12 + 0.08 * smooth01(time / Math.max(config.gatheringDuration, 1e-3)), lift: 0, canCapture: false };
    case 'FORMING': {
      const ramp = smooth01(time / Math.max(config.formingDuration, 1e-3));
      return { strength: 0.2 + 0.8 * ramp, lift: ramp, canCapture: ramp > 0.18 };
    }
    case 'SUSTAINED':
      return { strength: 1, lift: 1, canCapture: true };
    case 'DESTABILIZING': {
      const fade = smooth01(time / Math.max(config.destabilizingDuration, 1e-3));
      return { strength: 1 - 0.88 * fade, lift: 1 - fade, canCapture: false };
    }
    case 'DISSIPATING': {
      const fade = smooth01(time / Math.max(config.dissipatingDuration, 1e-3));
      return { strength: 0.12 * (1 - fade), lift: 0, canCapture: false };
    }
    default:
      return { strength: 0, lift: 0, canCapture: false };
  }
}

function eligibleObject(engine, gameObject) {
  if (!gameObject?._tornadoEligible || gameObject._stageOwned || gameObject._destroyed) return null;
  if (!gameObject.physicsEnabled || !gameObject.collisionEnabled) return null;
  const info = gameObject._physicsInfo;
  const body = info?.body;
  if (!body || body.isDynamic?.() !== true || body.isEnabled?.() === false) return null;
  const registered = engine.physics?.bodies?.get(info.id);
  if (!registered || registered.body !== body || gameObject.mesh?._physicsId !== info.id) return null;
  const mass = Number(gameObject.mass);
  if (!Number.isFinite(mass) || mass <= 0) return null;
  const forceResponseScale = body._isGroundNPC ? mass / GROUND_NPC_REFERENCE_MASS : 1;
  return { body, mass: Math.max(TORNADO_PHYSICS_CONFIG.minMass, mass), info, forceResponseScale };
}

function eligibleDrone(engine, droneEntry) {
  const controller = droneEntry?.controller;
  const root = droneEntry?.root;
  if (!root || !controller?.valid || controller.root !== root || !controller.collisionInfo
    || controller.config?.collisionEnabled === false || !controller.collisionInfo.collider) return null;
  const drones = allDroneEntries(engine);
  if (!Array.isArray(drones) || !drones.includes(droneEntry)) return null;
  const { id, body, collider } = controller.collisionInfo;
  if (id === undefined || !body || !collider || body.isEnabled?.() === false
    || collider.isEnabled?.() === false || collider.isSensor?.()) return null;
  const physics = engine.physics;
  const registered = physics?.bodies?.get(id) ?? physics?.kinematics?.get(id);
  if (!registered || registered.body !== body || registered.mesh !== root) return null;
  const configuredMass = Number(controller.config?.injuredMass);
  const bodyMass = Number(body.mass?.());
  const mass = Number.isFinite(configuredMass) && configuredMass > 0
    ? configuredMass
    : bodyMass;
  if (!Number.isFinite(mass) || mass <= 0) return null;
  return { body, mass: Math.max(TORNADO_PHYSICS_CONFIG.minMass, mass), info: { id }, droneEntry, controller };
}

function allDroneEntries(engine) {
  return [...(engine?.level?.drones ?? engine?.drones ?? []), ...(engine?.studentDrones?.getEntries?.() ?? [])];
}

/** Continuous, physics-step Tornado forces for eligible player-created GameObjects. */
export class TornadoPhysicsManager {
  constructor(engine, config = TORNADO_PHYSICS_CONFIG) {
    this.engine = engine;
    this.physics = engine.physics;
    this.config = {
      ...config,
      circulationSeconds: { ...config.circulationSeconds },
      droneCirculationSeconds: { ...(config.droneCirculationSeconds ?? TORNADO_PHYSICS_CONFIG.droneCirculationSeconds) },
    };
    this.fields = new Map();
    this.interactions = new Map();
    this.time = 0;
    this.scanElapsed = 0;
    this.diagnosticsEnabled = false;
    this.lastDiagnostics = { activeFields: 0, eligibleNearbyObjects: 0, attractedObjects: 0, capturedObjects: 0, circulatingObjects: 0, ejectedObjects: 0, recaptureCooldownObjects: 0, processingMs: 0, fields: [], objects: [], playerInteraction: null };
    this._candidateBest = new Map();
    this._fallbackCandidates = [];
    this._queryIdentity = { x: 0, y: 0, z: 0, w: 1 };
    this._obstructionRay = null;
    this._temporaryVector = new THREE.Vector3();
    this._playerForce = { x: 0, y: 0, z: 0 };
    this._droneByRoot = new Map();
    this._droneReleaseEvents = [];
    this._droneFlightAcceleration = { x: 0, y: 0, z: 0 };
    this._droneForceResult = {
      linearMagnitude: 0, torqueMagnitude: 0, requestedForceMagnitude: 0,
      force: { x: 0, y: 0, z: 0 }, radialForce: 0, tangentialForce: 0,
      accelerationCapped: false, velocityCapped: false,
      requestedRadialForce: 0, requestedVerticalAcceleration: 0, appliedVerticalAcceleration: 0,
      tangentialAcceleration: 0, radialDampingContribution: 0, pickupTargetRadius: null,
    };
  }

  addField(visualRecord, effect, { power = 100, radius = 1 } = {}) {
    if (!visualRecord || !effect) return null;
    this.removeField(visualRecord);
    const physicalRadius = Math.max(0.05, Number(radius) || 1);
    const outerRadius = this.config.outerAttractionRadius * physicalRadius;
    const height = this.config.influenceHeight * physicalRadius;
    const RAPIER = this.physics?.RAPIER;
    const field = {
      visualRecord, effect, power: Math.max(0, Number(power) || 0), powerScale: clamp((Number(power) || 0) / 100, 0, 10),
      radius: physicalRadius, outerRadius, pickupRadius: this.config.pickupRadius * physicalRadius,
      innerRadius: this.config.innerVortexRadius * physicalRadius, height,
      queryRadius: Math.hypot(outerRadius, height * 0.5) + physicalRadius * 0.35,
      shape: RAPIER?.Cylinder
        ? new RAPIER.Cylinder(height * 0.5 + physicalRadius * 0.35, outerRadius + physicalRadius * 0.35)
        : (RAPIER?.Ball ? new RAPIER.Ball(Math.hypot(outerRadius, height * 0.5) + physicalRadius * 0.35) : null),
      position: { x: 0, y: 0, z: 0 }, previousPosition: { x: 0, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 },
      lastPositionTime: null, candidates: new Set(), active: true, physicallyStopped: false,
      lastLifecycleState: null, lifecycle: { strength: 0, lift: 0, canCapture: false },
    };
    this._readFieldPosition(field);
    Object.assign(field.previousPosition, field.position);
    this.fields.set(visualRecord, field);
    return field;
  }

  removeField(visualRecord) {
    const field = this.fields.get(visualRecord);
    if (!field) return false;
    this._releaseFieldInteractions(field, 'forced visual eviction');
    this.fields.delete(visualRecord);
    return true;
  }

  deactivateField(visualRecord) {
    const field = this.fields.get(visualRecord);
    if (!field || field.physicallyStopped) return false;
    field.physicallyStopped = true;
    field.active = false;
    this._releaseFieldInteractions(field, 'tornado stop');
    return true;
  }

  clear() {
    for (const field of this.fields.values()) this._releaseFieldInteractions(field, 'level reset or manager clear');
    for (const interaction of this.interactions.values()) this._restoreCcd(interaction);
    this.fields.clear();
    this.interactions.clear();
    this._candidateBest.clear();
    this._fallbackCandidates.length = 0;
    this._droneReleaseEvents.length = 0;
    this.time = 0;
    this.scanElapsed = 0;
    this.lastDiagnostics = { activeFields: 0, eligibleNearbyObjects: 0, attractedObjects: 0, capturedObjects: 0, circulatingObjects: 0, ejectedObjects: 0, recaptureCooldownObjects: 0, processingMs: 0, fields: [], objects: [], playerInteraction: null };
  }

  setDiagnosticsEnabled(enabled) {
    this.diagnosticsEnabled = Boolean(enabled);
    return this.diagnosticsEnabled;
  }

  getDiagnostics() {
    if (!this.diagnosticsEnabled) return null;
    return {
      ...this.lastDiagnostics,
      fields: this.lastDiagnostics.fields.map((field) => ({ ...field })),
      objects: this.lastDiagnostics.objects.slice(0, this.config.diagnosticsMaxObjects).map((object) => ({ ...object })),
    };
  }

  /** Applied acceleration from an existing generic Tornado interaction; Drone forces use their separate controller path. */
  getGroundNPCForceAcceleration(gameObject) {
    const interaction = this.interactions.get(gameObject);
    if (!interaction || interaction.droneEntry) return 0;
    return interaction.lastForceMagnitude / Math.max(interaction.lastMass, this.config.minMass);
  }

  update(dt) {
    if (!this.fields.size || !this.physics?.ready || !this.physics?.world) return;
    const startedAt = globalThis.performance?.now?.() ?? Date.now();
    const step = clamp(Number(dt) || 0, 0, 1 / 30);
    if (step <= 0) return;
    this.time += step;
    this.scanElapsed += step;

    const activeFields = [];
    for (const field of this.fields.values()) {
      field.active = !field.physicallyStopped
        && this.engine.scene?.children?.includes(field.effect.object3D) !== false
        && field.effect.object3D.visible
        && field.effect.playing
        && field.effect.state !== 'FINISHED';
      if (!field.active) continue;
      this._updateFieldKinematics(field, step);
      field.lifecycle = lifecycleStrength(field.effect);
      if (field.effect.state !== field.lastLifecycleState) {
        if (field.effect.state === 'DESTABILIZING' || field.effect.state === 'DISSIPATING' || field.effect.state === 'FINISHED') {
          this._releaseCapturedInteractions(field);
        }
        field.lastLifecycleState = field.effect.state;
      }
      if (field.powerScale > 0 && field.lifecycle.strength > 0) activeFields.push(field);
    }

    if (this.scanElapsed >= this.config.candidateQueryInterval) {
      this.scanElapsed %= this.config.candidateQueryInterval;
      this._discoverCandidates(activeFields);
      this._discoverPlayerCandidate(activeFields);
    }

    const counts = this.diagnosticsEnabled ? {
      activeFields: activeFields.length, eligibleNearbyObjects: this._candidateBest.size,
      attractedObjects: 0, capturedObjects: 0, circulatingObjects: 0, ejectedObjects: 0,
      recaptureCooldownObjects: 0, processingMs: 0, fields: [], objects: [], playerInteraction: null,
    } : null;
    if (counts && this._droneReleaseEvents.length) counts.objects.push(...this._droneReleaseEvents.splice(0));

    for (const [gameObject, interaction] of this.interactions) {
      if (gameObject === this.engine.player) continue;
      if (interaction.stage === 'cooldown') {
        if (this.time >= interaction.cooldownUntil) {
          this._restoreCcd(interaction);
          this.interactions.delete(gameObject);
        }
        else if (counts) {
          counts.recaptureCooldownObjects++;
          if (interaction.droneEntry) {
            const state = gameObject.controller.getTornadoInteractionState();
            counts.objects.push({
              objectName: `DroneA ${state.droneId}`,
              droneId: state.droneId,
              navigationState: state.navigationState,
              verticalState: state.verticalState,
              stage: 'cooldown',
              ownerVisualId: null,
              effectiveMass: state.mass,
              localStrength: 0,
              attraction: 0,
              tangentialForce: 0,
              verticalLift: 0,
              torque: 0,
              linearVelocity: { ...state.linearVelocity },
              angularVelocity: { ...state.angularVelocity },
              circulationElapsed: interaction.circulationElapsed,
              recaptureCooldown: Math.max(0, interaction.cooldownUntil - this.time),
              flightSuspended: state.flightSuspended,
              recoveryRestricted: state.recoveryRestricted,
              accelerationCapActive: false,
              velocityCapActive: Boolean(interaction.ejectionVelocityCapped),
              ejectionImpulse: interaction.ejectionImpulse ? { ...interaction.ejectionImpulse } : null,
              ejectionAngularSpeed: interaction.ejectionAngularSpeed ?? 0,
              releaseReason: interaction.lastReleaseReason ?? null,
              accumulatedOrbitalAngle: interaction.accumulatedOrbitAngle ?? 0,
              completedOrbitalRotations: interaction.completedOrbitRotations ?? 0,
              randomizedCirculationDuration: interaction.circulationDuration ?? 0,
              circulationExtended: Boolean(interaction.circulationExtended),
            });
          }
        }
        continue;
      }
      const owner = interaction.owner;
      if (owner && !owner.physicallyStopped && owner.effect.object3D.visible && !owner.effect.playing && owner.effect.state !== 'FINISHED') continue;
      if (!owner?.active || !activeFields.includes(owner) || !this._isEligible(gameObject)) {
        interaction.lastReleaseReason = !this._isEligible(gameObject) ? 'Drone deleted or no longer eligible' : 'field became inactive';
        if (interaction.droneEntry) this._releaseDroneInteraction(gameObject, interaction);
        this._restoreCcd(interaction);
        this.interactions.delete(gameObject);
        continue;
      }
      if (owner.effect.state === 'DISSIPATING' || owner.effect.state === 'FINISHED') {
        interaction.lastReleaseReason = 'natural tornado lifecycle release';
        if (interaction.droneEntry) this._releaseDroneInteraction(gameObject, interaction);
        this.interactions.delete(gameObject);
        continue;
      }
      if (interaction.stage === 'circulating' && owner.effect.state === 'DESTABILIZING') {
        interaction.stage = 'released';
        interaction.lastReleaseReason = 'natural tornado destabilization release';
        if (interaction.droneEntry) this._releaseDroneInteraction(gameObject, interaction);
        this.interactions.delete(gameObject);
        continue;
      }
      const eligible = interaction.droneEntry
        ? eligibleDrone(this.engine, gameObject)
        : eligibleObject(this.engine, gameObject);
      if (!eligible) {
        interaction.lastReleaseReason = 'Drone deleted or no longer eligible';
        if (interaction.droneEntry) this._releaseDroneInteraction(gameObject, interaction);
        this._restoreCcd(interaction);
        this.interactions.delete(gameObject);
        continue;
      }
      if (eligible.droneEntry) {
        this._updateDroneInteraction(interaction, eligible, step, counts);
        continue;
      }
      const body = eligible.body;
      const translation = body.translation();
      const dx = translation.x - owner.position.x;
      const dz = translation.z - owner.position.z;
      const horizontalDistance = Math.hypot(dx, dz);
      const height = translation.y - owner.position.y;
      const retainedGroundNPC = body._isGroundNPC && interaction.stage === 'circulating';
      if (!retainedGroundNPC
        && (height < -owner.radius * 0.4 || height > owner.height * 1.15 || horizontalDistance > owner.outerRadius * 1.12)) {
        this._restoreCcd(interaction);
        this.interactions.delete(gameObject);
        continue;
      }
      if (interaction.stage === 'circulating') {
        interaction.circulationElapsed += step;
        if (body._isGroundNPC) this._updateGroundNPCOrbitProgress(interaction, dx, dz);
      }
      const groundNPCOrbitReached = body._isGroundNPC
        && interaction.stage === 'circulating'
        && interaction.accumulatedOrbitAngle >= interaction.targetOrbitAngle;
      const groundNPCRetentionExpired = body._isGroundNPC
        && interaction.stage === 'circulating'
        && interaction.circulationElapsed >= this.config.groundNPCMaxCirculationSeconds;
      if (interaction.stage === 'circulating'
        && (body._isGroundNPC
          ? groundNPCOrbitReached || groundNPCRetentionExpired
          : interaction.circulationElapsed >= interaction.circulationDuration)) {
        this._eject(interaction, eligible, dx, dz, horizontalDistance, step);
        if (counts) counts.ejectedObjects++;
        continue;
      }

      const obstructionPosition = body._isGroundNPC
        ? this._temporaryVector.set(translation.x, translation.y + (body._tornadoInteractionCenterY ?? 0.6), translation.z)
        : translation;
      const force = this._applyFieldForces(interaction, eligible, dx, dz, horizontalDistance, height, step,
        { obstructionPosition, forceResponseScale: eligible.forceResponseScale ?? 1 });
      if (interaction.stage === 'attracting') {
        if (counts) counts.attractedObjects++;
        if (owner.lifecycle.canCapture && this._captureReached(interaction, body, translation, horizontalDistance, height)) {
          interaction.stage = 'circulating';
          interaction.circulationElapsed = 0;
          const circulationWindow = this.config.circulationSeconds;
          interaction.circulationDuration = circulationWindow.min
            + interaction.randomDuration * (circulationWindow.max - circulationWindow.min);
          interaction.capturedAt = this.time;
          if (body._isGroundNPC) {
            const rotations = this.config.groundNPCOrbitRotations;
            const targetRotations = rotations.min + interaction.randomDuration * (rotations.max - rotations.min);
            interaction.targetOrbitAngle = Math.PI * 2 * targetRotations;
            interaction.accumulatedOrbitAngle = 0;
            interaction.completedOrbitRotations = 0;
            interaction.orbitLastAngle = Math.atan2(dz, dx);
            interaction.orbitLastFieldPosition = { x: owner.position.x, z: owner.position.z };
          }
          if (counts) counts.capturedObjects++;
        }
      } else if (interaction.stage === 'circulating' && counts) counts.circulatingObjects++;

      if (this.diagnosticsEnabled) {
        interaction.lastForceMagnitude = force.linearMagnitude;
        interaction.lastTorqueMagnitude = force.torqueMagnitude;
        interaction.lastMass = eligible.mass;
        interaction.lastLifecycleStrength = owner.lifecycle.strength;
        counts.objects.push({
          objectName: gameObject.name || gameObject.mesh?.name || 'player object',
          mass: eligible.mass,
          ownerVisualId: owner.visualRecord.id,
          stage: interaction.stage,
          forceMagnitude: force.linearMagnitude,
          torqueMagnitude: force.torqueMagnitude,
          lifecycleStrength: owner.lifecycle.strength,
        });
      }
    }

    this._updatePlayerInteraction(step, activeFields, counts);

    if (counts) {
      counts.fields = activeFields.map((field) => ({
        visualId: field.visualRecord.id,
        power: field.power,
        strength: field.lifecycle.strength,
        lifecycleState: field.effect.state,
        position: { ...field.position },
        velocity: { ...field.velocity },
        nearbyObjects: field.candidates.size,
      }));
      counts.processingMs = (globalThis.performance?.now?.() ?? Date.now()) - startedAt;
      this.lastDiagnostics = counts;
    }
  }

  _readFieldPosition(field) {
    const object = field.effect.object3D;
    if (object.parent) {
      object.getWorldPosition(this._temporaryVector);
      field.position.x = this._temporaryVector.x;
      field.position.y = this._temporaryVector.y;
      field.position.z = this._temporaryVector.z;
    } else {
      field.position.x = object.position.x;
      field.position.y = object.position.y;
      field.position.z = object.position.z;
    }
  }

  _updateFieldKinematics(field, dt) {
    Object.assign(field.previousPosition, field.position);
    this._readFieldPosition(field);
    const dx = field.position.x - field.previousPosition.x;
    const dy = field.position.y - field.previousPosition.y;
    const dz = field.position.z - field.previousPosition.z;
    const distance = magnitude3(dx, dy, dz);
    if (distance > field.outerRadius * this.config.teleportDistanceFactor) {
      field.velocity.x = field.velocity.y = field.velocity.z = 0;
    } else {
      const maxDisplacement = this.config.maxVortexSpeed * dt;
      const scale = distance > maxDisplacement && distance > 0 ? maxDisplacement / distance : 1;
      field.velocity.x = dx * scale / dt;
      field.velocity.y = dy * scale / dt;
      field.velocity.z = dz * scale / dt;
    }
  }

  _discoverCandidates(fields) {
    this._candidateBest.clear();
    this._droneByRoot.clear();
    for (const drone of allDroneEntries(this.engine)) {
      if (drone?.controller?.valid && drone.controller?.root === drone.root) this._droneByRoot.set(drone.root, drone);
    }
    for (const field of fields) {
      field.candidates.clear();
      if (!field.shape) {
        this._collectFallbackCandidates(field);
        continue;
      }
      const position = { x: field.position.x, y: field.position.y + field.height * 0.5, z: field.position.z };
      const queryFlags = this.physics.RAPIER.QueryFilterFlags?.EXCLUDE_SENSORS;
      try {
        this.physics.world.intersectionsWithShape(
          position, this._queryIdentity, field.shape,
          (collider) => {
            if (!collider || collider.isSensor?.()) return true;
            const mesh = this.physics.meshFromColliderHandle(collider.handle);
            const object = mesh?.userData?.gameObject;
            const eligible = eligibleObject(this.engine, object);
            if (eligible) this._considerCandidate(field, object, eligible);
            else {
              const drone = this._droneByRoot.get(mesh);
              const droneInfo = eligibleDrone(this.engine, drone);
              if (droneInfo) this._considerDroneCandidate(field, drone, droneInfo);
            }
            return true;
          },
          queryFlags,
          undefined,
          undefined,
          undefined,
          (collider) => !collider?.isSensor?.(),
        );
      } catch {
        this._collectFallbackCandidates(field);
      }
    }
    for (const [object, candidate] of this._candidateBest) {
      let interaction = this.interactions.get(object);
      if (interaction?.stage === 'cooldown') {
        if (this.time < interaction.cooldownUntil) continue;
        this._restoreCcd(interaction);
        this.interactions.delete(object);
        interaction = null;
      }
      if (!interaction) {
        interaction = this._createInteraction(object, candidate.field);
        this.interactions.set(object, interaction);
      } else if (interaction.owner !== candidate.field) {
        const currentScore = this._candidateScore(interaction.owner, object);
        if (!interaction.owner?.active || candidate.score > currentScore * this.config.ownershipSwitchRatio) {
          if (interaction.circulationElapsed && this.time - interaction.lastOwnerChange < this.config.ownershipSwitchDelay) continue;
          interaction.owner = candidate.field;
          interaction.lastOwnerChange = this.time;
        }
      }
    }
  }

  _considerDroneCandidate(field, droneEntry, eligible) {
    if (!field.active || field.powerScale <= 0) return;
    const p = eligible.body.translation();
    const dx = p.x - field.position.x;
    const dz = p.z - field.position.z;
    const distance = Math.hypot(dx, dz);
    const height = p.y - field.position.y;
    if (distance > field.outerRadius || height < -field.radius * 0.4 || height > field.height) return;
    field.candidates.add(droneEntry);
    const existing = this.interactions.get(droneEntry);
    if (existing?.stage === 'cooldown' && this.time < existing.cooldownUntil) return;
    const score = this._candidateScoreAt(field, distance, height);
    const current = this._candidateBest.get(droneEntry);
    if (!current || score > current.score) this._candidateBest.set(droneEntry, { field, score });
  }

  _discoverPlayerCandidate(fields) {
    const player = this.engine.player;
    if (!player?.body || !player.movementController) return;
    const body = player.body;
    const p = body.translation();
    let best = null;
    for (const field of fields) {
      field.candidates.add(player);
      const dx = p.x - field.position.x;
      const dz = p.z - field.position.z;
      const distance = Math.hypot(dx, dz);
      const height = p.y - field.position.y;
      if (distance > field.outerRadius || height < -field.radius * 0.4 || height > field.height) continue;
      const existing = this.interactions.get(player);
      if (existing?.stage === 'cooldown' && this.time < existing.cooldownUntil) continue;
      const score = this._candidateScoreAt(field, distance, height);
      if (!best || score > best.score) best = { field, score };
    }
    if (!best) return;
    let interaction = this.interactions.get(player);
    if (interaction?.stage === 'cooldown') {
      if (this.time < interaction.cooldownUntil) return;
      this.interactions.delete(player);
      interaction = null;
    }
    if (!interaction) {
      this.interactions.set(player, this._createInteraction(player, best.field));
    } else if (interaction.owner !== best.field) {
      const currentScore = this._candidateScore(interaction.owner, player);
      if (!interaction.owner?.active || best.score > currentScore * this.config.ownershipSwitchRatio) {
        if (interaction.circulationElapsed && this.time - interaction.lastOwnerChange < this.config.ownershipSwitchDelay) return;
        interaction.owner = best.field;
        interaction.lastOwnerChange = this.time;
      }
    }
  }

  _updatePlayerInteraction(dt, activeFields, counts) {
    const player = this.engine.player;
    const controller = player?.movementController;
    const interaction = player && this.interactions.get(player);
    if (!controller) return;
    if (!interaction) {
      controller.setExternalMovementAuthority?.(1);
      controller.suppressGroundAdhesion = false;
      controller.tornadoVelocityDamping = this.config.playerReleasedVelocityDamping;
      return;
    }
    if (interaction.stage === 'cooldown') {
      if (this.time >= interaction.cooldownUntil) this.interactions.delete(player);
      else if (counts) counts.recaptureCooldownObjects++;
      controller.setExternalMovementAuthority?.(1);
      controller.suppressGroundAdhesion = false;
      controller.tornadoVelocityDamping = this.config.playerReleasedVelocityDamping;
      if (counts) counts.playerInteraction = {
        state: 'cooldown', controllingTornado: null, distance: null,
        effectiveAttractionStrength: 0, effectiveVerticalLift: 0,
        tangentialMovementContribution: 0,
        externalVelocityContribution: { x: controller.tornadoVelocity?.x ?? 0, y: controller.velocity.y, z: controller.tornadoVelocity?.z ?? 0 },
        ejectionVelocityContribution: interaction.ejectionVelocityContribution ?? null,
        ejectionVelocityCapActive: interaction.ejectionVelocityCapActive ?? false,
        movementInputAuthority: 1, circulationElapsed: interaction.circulationElapsed,
        remainingRecaptureCooldown: Math.max(0, interaction.cooldownUntil - this.time),
        grounded: Boolean(player.isGrounded?.()), airborne: !player.isGrounded?.(),
      };
      return;
    }
    const field = interaction.owner;
    if (field?.effect?.object3D?.visible && !field.effect.playing && field.effect.state !== 'FINISHED') return;
    if (!field?.active || !activeFields.includes(field) || field.physicallyStopped
      || !field.effect.object3D.visible) {
      this._releasePlayerInteraction(player, interaction);
      return;
    }
    const position = player.body.translation();
    const dx = position.x - field.position.x;
    const dz = position.z - field.position.z;
    const distance = Math.hypot(dx, dz);
    const height = position.y - field.position.y;
    if (distance > field.outerRadius * 1.12 || height < -field.radius * 0.4 || height > field.height * 1.15) {
      this._releasePlayerInteraction(player, interaction);
      return;
    }
    if (interaction.stage === 'circulating') interaction.circulationElapsed += dt;
    if (interaction.stage === 'circulating' && interaction.circulationElapsed >= interaction.circulationDuration) {
      this._ejectPlayer(player, interaction, dx, dz, distance);
      if (counts) counts.ejectedObjects++;
      return;
    }

    const power = field.powerScale;
    const lifecycle = field.lifecycle;
    const pickup = 1 - smooth01(distance / Math.max(field.pickupRadius, 1e-3));
    const falloff = smoothFalloff(distance, field.outerRadius, this.config.radialFalloffExponent);
    const heightWeight = 1 - smooth01(height / Math.max(field.height, 1e-3));
    const weight = lifecycle.strength * heightWeight;
    const dirX = distance > 1e-4 ? dx / distance : interaction.randomX * 0.5;
    const dirZ = distance > 1e-4 ? dz / distance : interaction.randomZ * 0.5;
    const rotation = field.effect.config.rotationDirection >= 0 ? 1 : -1;
    const tanX = -dirZ * rotation;
    const tanZ = dirX * rotation;
    const playerMass = Math.max(1, Number(player.collider?.mass?.()) || 70);
    // The 70 kg collider mass is the Player convention. The gain maps the
    // field's impulse scale to the kinematic controller's movement response.
    const resistance = playerMass / this.config.playerForceGain;
    const velocity = controller.tornadoVelocity;
    controller.tornadoVelocityDamping = this.config.playerTornadoVelocityDamping;
    const radialVelocity = velocity.x * dirX + velocity.z * dirZ;
    const tangentVelocity = velocity.x * tanX + velocity.z * tanZ;
    const multipliers = this.config.playerForceMultipliers;
    let radial = -this.config.attractionForce * power * falloff * weight;
    let tangent = this.config.circulationForce * power * falloff * (0.18 + pickup * 0.82) * weight;
    if (interaction.stage === 'circulating') {
      const ratio = clamp(height / Math.max(field.height, 1e-3), 0, 1);
      const targetRadius = field.innerRadius + field.radius * (0.75 + ratio * 0.55);
      radial = clamp((targetRadius - distance) * this.config.radialSpring - radialVelocity * this.config.radialDamping,
        -this.config.attractionForce * power * 0.55, this.config.attractionForce * power * 0.55) * weight;
      const targetSpeed = this.config.targetCirculationSpeed * Math.sqrt(Math.max(power, 0.01));
      tangent = clamp((targetSpeed - tangentVelocity) * 4.5,
        -this.config.circulationForce * power, this.config.circulationForce * power) * weight;
    }
    radial *= multipliers.radialAttraction;
    tangent *= multipliers.tangentialCirculation;
    const liftPickup = interaction.stage === 'circulating' ? Math.max(pickup, 0.72) : pickup;
    const lift = this.config.liftForce * power * lifecycle.lift * liftPickup * heightWeight
      * multipliers.verticalLift;
    let ax = (dirX * radial + tanX * tangent) / resistance;
    let ay = lift / resistance;
    let az = (dirZ * radial + tanZ * tangent) / resistance;
    if (interaction.stage === 'circulating') {
      ax += clamp((field.velocity.x - velocity.x) * 0.08 * this.config.movingVortexVelocityShare, -8, 8) / resistance;
      az += clamp((field.velocity.z - velocity.z) * 0.08 * this.config.movingVortexVelocityShare, -8, 8) / resistance;
    }
    const requestedForceAcceleration = { x: ax, y: ay, z: az };
    const acc = magnitude3(ax, ay, az);
    if (acc > this.config.playerMaxAcceleration) {
      const scale = this.config.playerMaxAcceleration / acc;
      ax *= scale; ay *= scale; az *= scale;
    }
    const obstructed = this._isObstructed(interaction, player.body, position, distance, dt);
    if (obstructed) {
      interaction.obstructedElapsed += dt;
      ax *= 0.12;
      az *= 0.12;
      ay *= 0.35;
      if (interaction.stage === 'circulating' && interaction.obstructedElapsed >= this.config.obstructionReleaseDelay) {
        this._releasePlayerInteraction(player, interaction);
        return;
      }
    } else interaction.obstructedElapsed = 0;
    const maxVelocity = this.config.playerMaxVelocity;
    const requestedNextX = velocity.x + ax * dt;
    const requestedNextY = controller.velocity.y + ay * dt;
    const requestedNextZ = velocity.z + az * dt;
    const requestedSpeed = magnitude3(requestedNextX, requestedNextY, requestedNextZ);
    const velocityCapActive = requestedSpeed > maxVelocity;
    const velocityScale = velocityCapActive ? maxVelocity / requestedSpeed : 1;
    const nextX = requestedNextX * velocityScale;
    const nextY = requestedNextY * velocityScale;
    const nextZ = requestedNextZ * velocityScale;
    this._playerForce.x = (nextX - velocity.x) / Math.max(dt, 1e-4);
    this._playerForce.y = (nextY - controller.velocity.y) / Math.max(dt, 1e-4);
    this._playerForce.z = (nextZ - velocity.z) / Math.max(dt, 1e-4);

    const targetAuthority = interaction.stage === 'circulating'
      ? this.config.playerCapturedAuthority
      : interaction.stage === 'attracting'
        ? 1 - 0.5 * smooth01(pickup)
        : 1;
    const authorityBlend = 1 - Math.exp(-dt * 5);
    interaction.movementAuthority += (targetAuthority - interaction.movementAuthority) * authorityBlend;
    const movementAuthority = interaction.movementAuthority;
    controller.setExternalMovementAuthority?.(movementAuthority);
    controller.addExternalAcceleration?.(this._playerForce, dt, { suppressGroundAdhesion: ay > 0.05 });
    if (interaction.stage === 'attracting') {
      if (counts) counts.attractedObjects++;
      const rising = controller.velocity.y >= this.config.captureVerticalSpeed;
      const liftedClear = height >= field.radius * this.config.captureMinimumHeight;
      const airborne = !player.isGrounded?.() && height >= field.radius * 1.15;
      if (lifecycle.canCapture && distance <= field.pickupRadius && (liftedClear && rising || airborne)) {
        interaction.stage = 'circulating';
        interaction.circulationElapsed = 0;
        interaction.circulationDuration = this.config.circulationSeconds.min
          + interaction.randomDuration * (this.config.circulationSeconds.max - this.config.circulationSeconds.min);
        interaction.capturedAt = this.time;
        if (counts) counts.capturedObjects++;
      }
    } else if (counts) counts.circulatingObjects++;
    interaction.lastForceMagnitude = magnitude3(ax, ay, az);
    interaction.lastTorqueMagnitude = 0;
    interaction.lastMass = resistance;
    interaction.lastLifecycleStrength = lifecycle.strength;
    if (counts) {
      counts.playerInteraction = {
        state: interaction.stage,
        controllingTornado: field.visualRecord.id,
        distance,
        effectiveAttractionStrength: Math.abs(radial) / resistance,
        effectiveVerticalLift: ay,
        tangentialMovementContribution: Math.abs(tangent) / resistance,
        externalVelocityContribution: { x: velocity.x, y: controller.velocity.y, z: velocity.z },
        ejectionVelocityContribution: interaction.ejectionVelocityContribution ?? null,
        requestedAcceleration: requestedForceAcceleration,
        actualAppliedAcceleration: { ...this._playerForce },
        radialAcceleration: Math.abs(radial) / resistance,
        tangentialAcceleration: Math.abs(tangent) / resistance,
        verticalAcceleration: requestedForceAcceleration.y,
        accelerationCapActive: acc > this.config.playerMaxAcceleration,
        velocityCapActive,
        externalVelocityDamping: {
          rate: controller.tornadoVelocityDamping,
          lastAppliedDelta: controller.lastTornadoVelocityDamping ?? { x: 0, z: 0 },
        },
        movementInputAuthority: movementAuthority,
        circulationElapsed: interaction.circulationElapsed,
        remainingRecaptureCooldown: Math.max(0, interaction.cooldownUntil - this.time),
        grounded: Boolean(player.isGrounded?.()),
        airborne: !player.isGrounded?.(),
      };
      counts.objects.push({
        objectName: 'player', ownerVisualId: field.visualRecord.id, stage: interaction.stage,
        forceMagnitude: interaction.lastForceMagnitude, torqueMagnitude: 0,
        lifecycleStrength: lifecycle.strength,
      });
    }
  }

  _ejectPlayer(player, interaction, dx, dz, distance) {
    const field = interaction.owner;
    const controller = player.movementController;
    const radialX = distance > 1e-4 ? dx / distance : Math.cos(interaction.randomY * 0.75);
    const radialZ = distance > 1e-4 ? dz / distance : Math.sin(interaction.randomY * 0.75);
    const rotation = field.effect.config.rotationDirection >= 0 ? 1 : -1;
    const tangentX = -radialZ * rotation;
    const tangentZ = radialX * rotation;
    const scale = field.powerScale * this.config.playerForceMultipliers.ejection;
    const playerMass = Math.max(1, Number(player.collider?.mass?.()) || 70);
    const magnitude = this.config.ejectionImpulse * scale * this.config.playerForceGain / playerMass;
    const x = magnitude * (radialX * 0.72 + tangentX * 0.42);
    const z = magnitude * (radialZ * 0.72 + tangentZ * 0.42);
    const y = Math.min(10, magnitude * (this.config.ejectionUpwardShare + 0.2));
    let ejectionX = x + field.velocity.x * this.config.movingVortexVelocityShare;
    let ejectionY = y + field.velocity.y * this.config.movingVortexVelocityShare;
    let ejectionZ = z + field.velocity.z * this.config.movingVortexVelocityShare;
    const ejectionSpeed = magnitude3(ejectionX, ejectionY, ejectionZ);
    let ejectionVelocityCapActive = ejectionSpeed > this.config.playerMaxEjectionVelocity;
    if (ejectionSpeed > this.config.playerMaxEjectionVelocity) {
      const cap = this.config.playerMaxEjectionVelocity / ejectionSpeed;
      ejectionX *= cap; ejectionY *= cap; ejectionZ *= cap;
    }
    const currentVelocity = magnitude3(controller.tornadoVelocity?.x ?? 0, controller.velocity.y, controller.tornadoVelocity?.z ?? 0);
    const resultingVelocity = magnitude3(
      (controller.tornadoVelocity?.x ?? 0) + ejectionX,
      controller.velocity.y + ejectionY,
      (controller.tornadoVelocity?.z ?? 0) + ejectionZ,
    );
    if (resultingVelocity > this.config.playerMaxVelocity) {
      ejectionVelocityCapActive = true;
      const availableDelta = Math.max(0, this.config.playerMaxVelocity - currentVelocity);
      const appliedSpeed = magnitude3(ejectionX, ejectionY, ejectionZ);
      const cap = appliedSpeed > 1e-4 ? Math.min(1, availableDelta / appliedSpeed) : 0;
      ejectionX *= cap; ejectionY *= cap; ejectionZ *= cap;
    }
    controller.addTornadoVelocity?.({ x: ejectionX, y: ejectionY, z: ejectionZ });
    interaction.ejectionVelocityContribution = { x: ejectionX, y: ejectionY, z: ejectionZ };
    interaction.ejectionVelocityCapActive = ejectionVelocityCapActive;
    controller.setExternalMovementAuthority?.(1);
    controller.tornadoVelocityDamping = this.config.playerReleasedVelocityDamping;
    controller.suppressGroundAdhesion = false;
    interaction.stage = 'cooldown';
    interaction.owner = null;
    interaction.ejectedAt = this.time;
    interaction.cooldownUntil = this.time + this.config.recaptureCooldown;
    interaction.lastForceMagnitude = 0;
  }

  _releasePlayerInteraction(player, interaction) {
    if (this.interactions.get(player) === interaction) this.interactions.delete(player);
    const controller = player?.movementController;
    controller?.setExternalMovementAuthority?.(1);
    if (controller) {
      controller.suppressGroundAdhesion = false;
      controller.tornadoVelocityDamping = this.config.playerReleasedVelocityDamping;
    }
  }

  releasePlayer() {
    const player = this.engine.player;
    const interaction = player && this.interactions.get(player);
    if (interaction) this._releasePlayerInteraction(player, interaction);
    else {
      player?.movementController?.setExternalMovementAuthority?.(1);
      if (player?.movementController) {
        player.movementController.suppressGroundAdhesion = false;
        player.movementController.tornadoVelocityDamping = this.config.playerReleasedVelocityDamping;
      }
    }
  }

  _updateDroneInteraction(interaction, eligible, dt, counts) {
    const droneEntry = eligible.droneEntry;
    const controller = eligible.controller;
    const field = interaction.owner;
    const body = eligible.body;
    const position = body.translation();
    const dx = position.x - field.position.x;
    const dz = position.z - field.position.z;
    const distance = Math.hypot(dx, dz);
    const height = position.y - field.position.y;
    const beyondPickupBounds = interaction.stage === 'attracting'
      && distance > field.outerRadius * 1.12
      && distance <= field.outerRadius * (1 + this.config.dronePickupBoundaryHold);
    let boundaryRecoveryActive = false;
    if (beyondPickupBounds) {
      interaction.pickupExitElapsed = (interaction.pickupExitElapsed || 0) + dt;
      if (interaction.pickupExitElapsed <= this.config.dronePickupExitGrace) {
        boundaryRecoveryActive = true;
      }
    } else {
      interaction.pickupExitElapsed = 0;
    }
    if ((distance > field.outerRadius * 1.12 && !beyondPickupBounds)
      || interaction.pickupExitElapsed > this.config.dronePickupExitGrace
      || height < -field.radius * 0.4 || height > field.height * 1.15) {
      interaction.lastReleaseReason = distance > field.outerRadius * 1.12
        ? 'pickup boundary grace expired or Drone escaped held boundary'
        : (height < -field.radius * 0.4 ? 'below lower interaction height' : 'above tornado influence height');
      if (counts) counts.objects.push({
        objectName: `DroneA ${controller.droneId ?? ''}`,
        droneId: controller.droneId,
        stage: 'released',
        distanceFromCenter: distance,
        heightAboveBase: height,
        releaseReason: interaction.lastReleaseReason,
        boundaryRecoveryActive,
        dynamic: body.isDynamic?.() === true,
      });
      this._releaseDroneInteraction(droneEntry, interaction);
      return;
    }
    if (interaction.stage === 'circulating') {
      interaction.circulationElapsed += dt;
      interaction.circulationBlend = Math.min(1, (interaction.circulationBlend || 0) + dt / 0.35);
      this._updateDroneOrbitProgress(interaction, dx, dz);
      const targetOrbitAngle = Math.PI * 2 * this.config.droneTargetOrbitCount;
      const orbitTargetApplies = field.powerScale >= 0.95;
      const orbitTargetReached = !orbitTargetApplies || interaction.accumulatedOrbitAngle >= targetOrbitAngle;
      const durationReached = interaction.circulationElapsed >= interaction.circulationDuration;
      const maximumReached = interaction.circulationElapsed >= this.config.droneMaxCirculationSeconds;
      interaction.circulationExtended = durationReached && !orbitTargetReached && !maximumReached;
      if (maximumReached || (durationReached && orbitTargetReached)) {
        interaction.lastReleaseReason = 'normal timed Drone ejection';
        this._eject(interaction, eligible, dx, dz, distance, dt);
        if (counts) counts.ejectedObjects++;
        return;
      }
    }

    let dynamic = body.isDynamic?.() === true;
    if (dynamic) {
      if (controller.verticalState !== 'INJURED') controller.beginTornadoPhysicalInteraction();
      controller.setTornadoRecoveryBlocked(true);
      if (body.isSleeping?.()) body.wakeUp?.();
    }
    if (boundaryRecoveryActive) {
      const inwardX = -dx / Math.max(distance, 1e-4);
      const inwardZ = -dz / Math.max(distance, 1e-4);
      const recoveryAcceleration = 10;
      if (dynamic) {
        const correction = recoveryAcceleration * dt * eligible.mass;
        body.applyImpulse({ x: inwardX * correction, y: 0, z: inwardZ * correction }, true);
      } else {
        controller.addTornadoFlightAcceleration({ x: inwardX * recoveryAcceleration, y: 0, z: inwardZ * recoveryAcceleration }, dt);
      }
    }
    let force = this._applyFieldForces(interaction, eligible, dx, dz, distance, height, dt, {
      drone: true,
      applyPhysics: dynamic && Math.max(0, Number(body.mass?.()) || 0) >= eligible.mass - 0.1,
    });
    if (!this.interactions.has(droneEntry)) return;
    const localStrength = this._candidateScoreAt(field, distance, height);
    let forceAcceleration = magnitude3(force.force.x, force.force.y, force.force.z)
      / eligible.mass * this.config.droneTornadoForceGain;
    const controlledVelocity = controller.getTornadoControlledVelocity?.() ?? body.linvel();
    const availableVerticalAcceleration = Math.max(0, force.force.y / Math.max(eligible.mass, 1e-4));
    const sufficientVerticalSupport = availableVerticalAcceleration >= 9.81
      || (height >= field.radius * 0.8 && controlledVelocity.y >= 0.5);
    const captureTransitionReady = !dynamic
      && field.lifecycle.canCapture
      && distance <= field.pickupRadius * 1.2
      && localStrength >= 0.1
      && sufficientVerticalSupport
      && (height >= field.radius * 0.4 || controlledVelocity.y >= -0.5);
    interaction.transitionBlockReason = !field.lifecycle.canCapture
      ? 'Tornado lifecycle is gathering or forming'
      : distance > field.pickupRadius * 1.2
        ? 'Drone has not reached pickup region'
        : !sufficientVerticalSupport
          ? 'available Tornado lift cannot support dynamic transition'
          : localStrength < 0.1
            ? 'local Tornado strength is insufficient'
            : null;

    if (captureTransitionReady) {
      interaction.transitionReason = 'pickup region reached with sufficient vertical lift';
      interaction.availableVerticalAccelerationAtTransition = availableVerticalAcceleration;
      interaction.verticalVelocityBeforeTransition = controlledVelocity.y;
      if (controller.beginTornadoPhysicalInteraction({ reason: interaction.transitionReason })) {
        dynamic = body.isDynamic?.() === true;
        if (dynamic) {
          controller.setTornadoRecoveryBlocked(true);
          const transitioned = eligibleDrone(this.engine, droneEntry);
          if (transitioned) {
            eligible.body = transitioned.body;
            eligible.mass = transitioned.mass;
          }
          force = this._applyFieldForces(interaction, eligible, dx, dz, distance, height, dt, {
            drone: true,
            applyPhysics: Math.max(0, Number(eligible.body.mass?.()) || 0) >= eligible.mass - 0.1,
          });
          if (!this.interactions.has(droneEntry)) return;
          forceAcceleration = magnitude3(force.force.x, force.force.y, force.force.z)
            / eligible.mass * this.config.droneTornadoForceGain;
          interaction.verticalVelocityAfterTransition = eligible.body.linvel().y;
          interaction.transitionMomentumPreserved = controller._lastTornadoMomentumPreserved ?? null;
        }
      }
    }

    if (!dynamic) {
      const gain = this.config.droneTornadoForceGain / eligible.mass;
      const requestedX = force.force.x * gain;
      const requestedY = force.force.y * gain;
      const requestedZ = force.force.z * gain;
      this._droneFlightAcceleration.x = requestedX;
      this._droneFlightAcceleration.y = requestedY;
      this._droneFlightAcceleration.z = requestedZ;
      const requestedAcceleration = magnitude3(requestedX, requestedY, requestedZ);
      interaction.flightAccelerationCapped = requestedAcceleration > this.config.droneMaxAcceleration;
      if (interaction.stage === 'attracting') {
        this._droneFlightAcceleration.y = Math.min(Math.max(0, requestedY), this.config.droneMaxAcceleration);
        const horizontalBudget = Math.sqrt(Math.max(0,
          this.config.droneMaxAcceleration ** 2 - this._droneFlightAcceleration.y ** 2));
        const horizontalMagnitude = Math.hypot(requestedX, requestedZ);
        const scale = horizontalMagnitude > horizontalBudget && horizontalMagnitude > 0
          ? horizontalBudget / horizontalMagnitude
          : 1;
        this._droneFlightAcceleration.x *= scale;
        this._droneFlightAcceleration.z *= scale;
      } else {
        const capped = Math.min(requestedAcceleration, this.config.droneMaxAcceleration);
        const scale = requestedAcceleration > 0 ? capped / requestedAcceleration : 1;
        this._droneFlightAcceleration.x *= scale;
        this._droneFlightAcceleration.y *= scale;
        this._droneFlightAcceleration.z *= scale;
      }
      interaction.appliedVerticalAcceleration = this._droneFlightAcceleration.y;
      controller.addTornadoFlightAcceleration(this._droneFlightAcceleration, dt);
    }
    if (!this.interactions.has(droneEntry)) return;
    const appliedTorqueMagnitude = dynamic ? force.torqueMagnitude : 0;

    const captureEligible = interaction.stage === 'attracting'
      && field.lifecycle.canCapture
      && dynamic
      && this._captureReached(interaction, body, position, distance, height);
    if (interaction.stage === 'attracting') {
      if (counts) counts.attractedObjects++;
      if (captureEligible) {
        interaction.stage = 'circulating';
        interaction.circulationElapsed = 0;
        interaction.circulationBlend = 0;
        interaction.circulationDuration = this.config.droneCirculationSeconds.min
          + interaction.randomDuration * (this.config.droneCirculationSeconds.max - this.config.droneCirculationSeconds.min);
        interaction.capturedAt = this.time;
        interaction.accumulatedOrbitAngle = 0;
        interaction.completedOrbitRotations = 0;
        interaction.orbitLastAngle = Math.atan2(dz, dx);
        interaction.orbitLastFieldPosition = { x: field.position.x, z: field.position.z };
        interaction.circulationExtended = false;
        if (counts) counts.capturedObjects++;
      }
    } else if (interaction.stage === 'circulating' && counts) counts.circulatingObjects++;

    interaction.lastForceMagnitude = force.linearMagnitude;
    interaction.lastTorqueMagnitude = appliedTorqueMagnitude;
    interaction.lastMass = eligible.mass;
    interaction.lastLifecycleStrength = field.lifecycle.strength;
    if (counts) {
      const state = controller.getTornadoInteractionState();
      counts.objects.push({
        objectName: `DroneA ${state.droneId}`,
        droneId: state.droneId,
        navigationState: state.navigationState,
        verticalState: state.verticalState,
        stage: interaction.stage,
        ownerVisualId: field.visualRecord.id,
        effectiveMass: eligible.mass,
        localStrength,
        attraction: Math.abs(force.radialForce),
        tangentialForce: Math.abs(force.tangentialForce),
        verticalLift: Math.abs(force.force.y),
        torque: appliedTorqueMagnitude,
        linearVelocity: { ...state.linearVelocity },
        angularVelocity: { ...state.angularVelocity },
        circulationElapsed: interaction.circulationElapsed,
        recaptureCooldown: Math.max(0, interaction.cooldownUntil - this.time),
        flightSuspended: state.flightSuspended,
        recoveryRestricted: state.recoveryRestricted,
        accelerationCapActive: force.accelerationCapped,
        velocityCapActive: force.velocityCapped || controller._tornadoFlightVelocity.length() >= 9.99,
        flightAccelerationCapActive: Boolean(interaction.flightAccelerationCapped),
        flightOverpowered: forceAcceleration >= this.config.droneFlightOverpowerAcceleration,
        distanceFromCenter: distance,
        heightAboveBase: height,
        radialVelocity: distance > 1e-4 ? (state.linearVelocity.x * dx + state.linearVelocity.z * dz) / distance : 0,
        tangentialVelocity: distance > 1e-4 ? (state.linearVelocity.x * -dz + state.linearVelocity.z * dx) / distance : 0,
        verticalVelocity: state.linearVelocity.y,
        requestedRadialForce: force.requestedRadialForce,
        appliedRadialForce: force.radialForce,
        appliedForceVector: { ...force.force },
        requestedVerticalAcceleration: dynamic
          ? force.requestedVerticalAcceleration
          : force.force.y * this.config.droneTornadoForceGain / Math.max(eligible.mass, 1e-4),
        appliedVerticalAcceleration: dynamic
          ? force.appliedVerticalAcceleration
          : interaction.appliedVerticalAcceleration,
        tangentialAcceleration: force.tangentialAcceleration,
        radialDampingContribution: force.radialDampingContribution,
        pickupTargetRadius: force.pickupTargetRadius,
        boundaryRecoveryActive,
        captureEligible,
        dynamic,
        motionMode: dynamic ? 'dynamic rigid body' : 'controlled flight',
        transitionReason: interaction.transitionReason ?? interaction.transitionBlockReason,
        availableVerticalAccelerationBeforeTransition: interaction.availableVerticalAccelerationAtTransition
          ?? availableVerticalAcceleration,
        verticalVelocityBeforeTransition: interaction.verticalVelocityBeforeTransition ?? controlledVelocity.y,
        verticalVelocityAfterTransition: interaction.verticalVelocityAfterTransition ?? null,
        flightMomentumPreserved: interaction.transitionMomentumPreserved ?? null,
        pickupTargetClimbSpeed: this.config.dronePickupClimbSpeed,
        circulationTargetClimbSpeed: interaction.targetClimbSpeed ?? this.config.droneCirculationClimbSpeed,
        nominalCirculationTargetClimbSpeed: this.config.droneCirculationClimbSpeed,
        targetTangentialSpeed: interaction.targetTangentialSpeed ?? null,
        targetOrbitRadius: force.pickupTargetRadius,
        actualOrbitRadius: distance,
        requiredCentripetalAcceleration: interaction.requiredCentripetalAcceleration ?? 0,
        appliedCentripetalAcceleration: interaction.appliedCentripetalAcceleration ?? 0,
        accumulatedOrbitalAngle: interaction.accumulatedOrbitAngle ?? 0,
        completedOrbitalRotations: interaction.completedOrbitRotations ?? 0,
        randomizedCirculationDuration: interaction.circulationDuration,
        circulationExtended: Boolean(interaction.circulationExtended),
        upperHeightSlowdownActive: Boolean(interaction.upperHeightSlowdownActive),
        releaseReason: interaction.lastReleaseReason ?? null,
      });
    }
  }

  _releaseDroneInteraction(droneEntry, interaction = null) {
    const controller = droneEntry?.controller;
    controller?.setTornadoRecoveryBlocked?.(false);
    if (controller) controller._tornadoFlightDamping = 1.8;
    const active = interaction ?? this.interactions.get(droneEntry);
    if (active && this.diagnosticsEnabled && !active.releaseDiagnosticRecorded) {
      active.releaseDiagnosticRecorded = true;
      this._droneReleaseEvents.push({
        objectName: `DroneA ${controller?.droneId ?? ''}`,
        droneId: controller?.droneId,
        stage: 'released',
        releaseReason: active.lastReleaseReason ?? 'Tornado interaction released',
        circulationElapsed: active.circulationElapsed ?? 0,
        accumulatedOrbitalAngle: active.accumulatedOrbitAngle ?? 0,
        completedOrbitalRotations: active.completedOrbitRotations ?? 0,
      });
    }
    if (active && this.interactions.get(droneEntry) === active) this.interactions.delete(droneEntry);
  }

  _updateDroneOrbitProgress(interaction, dx, dz) {
    if (Math.hypot(dx, dz) < 0.25) return;
    const field = interaction.owner;
    const angle = Math.atan2(dz, dx);
    const previousCenter = interaction.orbitLastFieldPosition;
    const centerJump = previousCenter
      ? Math.hypot(field.position.x - previousCenter.x, field.position.z - previousCenter.z)
      : 0;
    interaction.orbitLastFieldPosition = { x: field.position.x, z: field.position.z };
    if (centerJump > field.radius * this.config.teleportDistanceFactor) {
      interaction.orbitLastAngle = angle;
      return;
    }
    if (!Number.isFinite(interaction.orbitLastAngle)) {
      interaction.orbitLastAngle = angle;
      return;
    }
    const difference = angle - interaction.orbitLastAngle;
    const wrappedDelta = Math.atan2(Math.sin(difference), Math.cos(difference));
    interaction.orbitLastAngle = angle;
    if (Math.abs(wrappedDelta) < 0.015 || Math.abs(wrappedDelta) > 1.5) return;
    const direction = field.effect.config.rotationDirection >= 0 ? 1 : -1;
    const directedDelta = wrappedDelta * direction;
    if (directedDelta > 0) {
      interaction.accumulatedOrbitAngle += directedDelta;
      interaction.completedOrbitRotations = Math.floor(interaction.accumulatedOrbitAngle / (Math.PI * 2));
    }
  }

  _updateGroundNPCOrbitProgress(interaction, dx, dz) {
    if (Math.hypot(dx, dz) < 0.25) return;
    const field = interaction.owner;
    const angle = Math.atan2(dz, dx);
    const previousCenter = interaction.orbitLastFieldPosition;
    const centerJump = previousCenter
      ? Math.hypot(field.position.x - previousCenter.x, field.position.z - previousCenter.z)
      : 0;
    interaction.orbitLastFieldPosition = { x: field.position.x, z: field.position.z };
    if (centerJump > field.radius * this.config.teleportDistanceFactor) {
      interaction.orbitLastAngle = angle;
      return;
    }
    if (!Number.isFinite(interaction.orbitLastAngle)) {
      interaction.orbitLastAngle = angle;
      return;
    }
    const difference = angle - interaction.orbitLastAngle;
    const wrappedDelta = Math.atan2(Math.sin(difference), Math.cos(difference));
    interaction.orbitLastAngle = angle;
    if (Math.abs(wrappedDelta) < 0.015 || Math.abs(wrappedDelta) > 1.5) return;
    const direction = field.effect.config.rotationDirection >= 0 ? 1 : -1;
    if (wrappedDelta * direction > 0) {
      interaction.accumulatedOrbitAngle += wrappedDelta * direction;
      interaction.completedOrbitRotations = Math.floor(interaction.accumulatedOrbitAngle / (Math.PI * 2));
    }
  }

  releaseDrone(droneController) {
    for (const [droneEntry, interaction] of this.interactions) {
      if (droneEntry?.controller !== droneController) continue;
      this._releaseDroneInteraction(droneEntry, interaction);
    }
  }

  _collectFallbackCandidates(field) {
    for (const entry of this.physics.bodies.values()) {
      const object = entry.mesh?.userData?.gameObject;
      const eligible = eligibleObject(this.engine, object);
      if (eligible) this._considerCandidate(field, object, eligible);
    }
    for (const drone of this._droneByRoot.values()) {
      const eligible = eligibleDrone(this.engine, drone);
      if (eligible) this._considerDroneCandidate(field, drone, eligible);
    }
  }

  _considerCandidate(field, object, eligible) {
    if (!field.active || field.powerScale <= 0) return;
    const p = eligible.body.translation();
    const dx = p.x - field.position.x;
    const dz = p.z - field.position.z;
    const distance = Math.hypot(dx, dz);
    const height = p.y - field.position.y;
    if (distance > field.outerRadius || height < -field.radius * 0.4 || height > field.height) return;
    field.candidates.add(object);
    const existing = this.interactions.get(object);
    if (existing?.stage === 'cooldown' && this.time < existing.cooldownUntil) return;
    const score = this._candidateScoreAt(field, distance, height);
    const current = this._candidateBest.get(object);
    if (!current || score > current.score) this._candidateBest.set(object, { field, score });
  }

  _candidateScore(field, object) {
    if (!field?.active) return 0;
    const body = object?.body ?? object?.controller?.collisionInfo?.body ?? object?._physicsInfo?.body;
    if (!body) return 0;
    const p = body.translation();
    const d = Math.hypot(p.x - field.position.x, p.z - field.position.z);
    return this._candidateScoreAt(field, d, p.y - field.position.y);
  }

  _candidateScoreAt(field, distance, height) {
    return field.powerScale * field.lifecycle.strength * smoothFalloff(distance, field.outerRadius, this.config.radialFalloffExponent)
      * clamp(1 - height / Math.max(field.height, 1e-3), 0.2, 1);
  }

  _createInteraction(object, owner) {
    const seed = Math.random();
    return {
      object, owner, stage: 'attracting', randomDuration: seed,
      droneEntry: Boolean(object?.controller?.beginTornadoPhysicalInteraction),
      circulationDuration: 0, circulationElapsed: 0, capturedAt: null,
      circulationBlend: 0,
      movementAuthority: 1,
      lastOwnerChange: this.time, obstructionElapsed: Math.random() * this.config.obstructionQueryInterval,
      obstructedElapsed: 0, obstructed: false, cooldownUntil: 0,
      randomX: Math.random() * 2 - 1, randomY: Math.random() * 2 - 1, randomZ: Math.random() * 2 - 1,
      lastForceMagnitude: 0, lastTorqueMagnitude: 0, lastMass: 0, lastLifecycleStrength: 0,
      originalCcd: null,
    };
  }

  _isEligible(object) {
    return Boolean(object?.controller?.beginTornadoPhysicalInteraction
      ? eligibleDrone(this.engine, object)
      : eligibleObject(this.engine, object));
  }

  _captureReached(interaction, body, position, distance, height) {
    const field = interaction.owner;
    if (distance > field.pickupRadius || height > field.height) return false;
    const velocity = body.linvel();
    const pickup = 1 - smooth01(distance / Math.max(field.pickupRadius, 1e-3));
    const nearGroundLifting = height >= field.radius * this.config.captureMinimumHeight && pickup > 0.12;
    const alreadyAirborne = height >= field.radius * 1.15 && pickup > 0.05;
    return alreadyAirborne || (nearGroundLifting && velocity.y >= this.config.captureVerticalSpeed);
  }

  _applyFieldForces(interaction, eligible, dx, dz, distance, height, dt,
    { drone = false, applyPhysics = true, obstructionPosition = null, forceResponseScale = 1 } = {}) {
    const field = interaction.owner;
    const body = eligible.body;
    const config = this.config;
    const lifecycle = field.lifecycle;
    const directionX = distance > 1e-4 ? dx / distance : interaction.randomX * 0.5;
    const directionZ = distance > 1e-4 ? dz / distance : interaction.randomZ * 0.5;
    const rotation = field.effect.config.rotationDirection >= 0 ? 1 : -1;
    const tangentX = -directionZ * rotation;
    const tangentZ = directionX * rotation;
    const radialFalloff = smoothFalloff(distance, field.outerRadius, config.radialFalloffExponent);
    const dronePickupRadius = field.pickupRadius * config.dronePickupRadiusMultiplier;
    const pickupWeight = 1 - smooth01(distance / Math.max(drone ? dronePickupRadius : field.pickupRadius, 1e-3));
    const heightWeight = 1 - smooth01(height / Math.max(field.height, 1e-3));
    const power = field.powerScale;
    const multipliers = drone ? config.droneForceMultipliers : NO_TORNADO_MULTIPLIERS;
    const strength = lifecycle.strength * heightWeight;
    const groundNPCCirculating = !drone && body._isGroundNPC && interaction.stage === 'circulating';
    const circulationStrength = groundNPCCirculating
      ? lifecycle.strength * Math.max(heightWeight, 0.35)
      : strength;
    const position = body.translation();
    const velocity = body.linvel();
    const radialVelocity = velocity.x * directionX + velocity.z * directionZ;
    const tangentVelocity = velocity.x * tangentX + velocity.z * tangentZ;

    let pickupTargetRadius = null;
    let radialDampingContribution = 0;
    let radialForce;
    if (drone && interaction.stage === 'attracting') {
      pickupTargetRadius = field.innerRadius + field.radius * 0.45;
      radialDampingContribution = -radialVelocity * config.dronePickupRadialDamping;
      radialForce = clamp((pickupTargetRadius - distance) * config.dronePickupRadialSpring + radialDampingContribution,
        -config.attractionForce * power * 0.9, config.attractionForce * power * 0.9) * strength;
    } else if (interaction.stage === 'circulating') {
      const verticalRatio = clamp(height / Math.max(field.height, 1e-3), 0, 1);
      const targetRadius = field.innerRadius + field.radius * (0.75 + verticalRatio * 0.55);
      pickupTargetRadius = drone ? targetRadius : null;
      radialDampingContribution = -radialVelocity * (drone ? config.dronePickupRadialDamping : config.radialDamping);
      radialForce = clamp((targetRadius - distance) * (drone ? config.dronePickupRadialSpring : config.radialSpring) + radialDampingContribution,
        -config.attractionForce * power * 0.55, config.attractionForce * power * 0.55) * strength;
      if (drone && targetRadius > 0) interaction.requiredCentripetalAcceleration = tangentVelocity * tangentVelocity / targetRadius;
    } else if (distance < field.innerRadius) {
      const innerBlend = 1 - smooth01(distance / Math.max(field.innerRadius, 1e-3));
      radialForce = (config.attractionForce * power * radialFalloff * (1 - innerBlend)
        + (field.innerRadius - distance) * config.radialSpring * innerBlend) * strength;
    } else {
      let suctionFalloff = radialFalloff;
      if (!drone && body._isGroundNPC && interaction.stage === 'attracting') {
        const normalizedDistance = distance / Math.max(field.outerRadius, 1e-3);
        const fadeStart = clamp(config.groundNPCSuctionBoundaryFadeStart, 0, 0.999);
        const boundaryFade = 1 - smooth01((normalizedDistance - fadeStart) / (1 - fadeStart));
        suctionFalloff = Math.max(suctionFalloff,
          config.groundNPCSuctionMinimumFactor * boundaryFade);
      }
      radialForce = -config.attractionForce * power * suctionFalloff * strength;
    }
    const requestedRadialForce = radialForce * multipliers.radialAttraction;
    if (drone && interaction.stage === 'attracting') {
      radialForce = clamp(radialForce * multipliers.radialAttraction,
        -eligible.mass * 10, eligible.mass * 10);
    } else if (drone && interaction.stage === 'circulating') {
      radialForce *= multipliers.radialAttraction;
      const requestedCentripetalForce = eligible.mass * Math.min(
        interaction.requiredCentripetalAcceleration || 0,
        config.droneMaxCirculationRadialAcceleration,
      );
      radialForce -= requestedCentripetalForce * strength;
      radialForce = clamp(radialForce,
        -eligible.mass * config.droneMaxCirculationRadialAcceleration,
        eligible.mass * config.droneMaxCirculationRadialAcceleration);
      interaction.appliedCentripetalAcceleration = Math.min(
        requestedCentripetalForce / eligible.mass,
        config.droneMaxCirculationRadialAcceleration,
      ) * strength;
    } else {
      radialForce *= multipliers.radialAttraction;
    }
    if (!drone && body._isGroundNPC && interaction.stage === 'circulating') {
      const verticalRatio = clamp(height / Math.max(field.height, 1e-3), 0, 1);
      const orbitRadius = field.innerRadius + field.radius * (0.55 + verticalRatio * 0.45);
      const releaseWindow = Math.min(this.config.groundNPCContainmentReleaseSeconds,
        interaction.circulationDuration * 0.5);
      const remainingOrbit = Math.max(0, interaction.targetOrbitAngle - interaction.accumulatedOrbitAngle);
      const revolutionReleaseProgress = 1 - smooth01(remainingOrbit
        / Math.max(this.config.groundNPCContainmentReleaseRevolutions * Math.PI * 2, 1e-3));
      const fallbackReleaseProgress = releaseWindow > 0
        ? smooth01((interaction.circulationElapsed
          - (this.config.groundNPCMaxCirculationSeconds - releaseWindow)) / releaseWindow)
        : 1;
      const releaseProgress = Math.max(revolutionReleaseProgress, fallbackReleaseProgress);
      const containment = 1 - releaseProgress;
      const correction = (orbitRadius - distance) * this.config.groundNPCOrbitSpring
        - radialVelocity * this.config.groundNPCOrbitDamping;
      const radialLimit = config.attractionForce * power * 0.55;
      radialForce = clamp(correction * power * circulationStrength * containment, -radialLimit, radialLimit);
    }
    const droneCirculationWeight = drone
      ? (interaction.stage === 'circulating'
        ? config.dronePickupTangentialWeight + (1 - config.dronePickupTangentialWeight) * smooth01(interaction.circulationBlend || 0)
        : config.dronePickupTangentialWeight)
      : 1;
    let circulationForce = config.circulationForce * power * radialFalloff
      * (0.18 + pickupWeight * 0.82) * circulationStrength * droneCirculationWeight;
    if (interaction.stage === 'circulating') {
      const nominalSpeed = drone
        ? config.droneTargetCirculationSpeed * Math.sqrt(Math.max(power, 0.01))
        : config.targetCirculationSpeed * Math.sqrt(Math.max(power, 0.01));
      const availableRadialAcceleration = drone ? config.droneMaxCirculationRadialAcceleration * 0.9 : Infinity;
      const targetOrbitRadius = pickupTargetRadius ?? field.radius;
      const desiredSpeed = drone
        ? Math.min(nominalSpeed, Math.sqrt(Math.max(0, availableRadialAcceleration * targetOrbitRadius)))
        : nominalSpeed;
      interaction.targetTangentialSpeed = desiredSpeed;
      circulationForce = clamp((desiredSpeed - tangentVelocity) * 4.5, -config.circulationForce * power, config.circulationForce * power)
        * circulationStrength;
    }
    circulationForce *= multipliers.tangentialCirculation;
    const droneLiftWeight = drone && distance <= dronePickupRadius
      ? Math.max(pickupWeight, interaction.stage === 'circulating'
        ? config.droneCirculationLiftWeight
        : config.dronePickupLiftWeight)
      : pickupWeight;
    const liftWeight = lifecycle.lift * droneLiftWeight * heightWeight;
    let liftForce = config.liftForce * power * liftWeight * multipliers.verticalLift;
    if (drone && interaction.stage === 'attracting') {
      const climbAcceleration = clamp(
        (config.dronePickupClimbSpeed - velocity.y) * config.dronePickupClimbAcceleration,
        -9.81,
        6,
      );
      liftForce = Math.min(liftForce, eligible.mass * (9.81 + climbAcceleration));
      interaction.targetClimbSpeed = config.dronePickupClimbSpeed;
      interaction.upperHeightSlowdownActive = false;
    }
    if (drone && interaction.stage === 'circulating') {
      const heightRatio = clamp(height / Math.max(field.height, 1e-3), 0, 1);
      const upperProgress = smooth01((heightRatio - config.droneUpperCirculationStart)
        / Math.max(1e-3, config.droneUpperCirculationTarget - config.droneUpperCirculationStart));
      const targetClimbSpeed = config.droneCirculationClimbSpeed * (1 - upperProgress);
      const climbAcceleration = clamp(
        (targetClimbSpeed - velocity.y) * config.droneCirculationClimbAcceleration,
        -9.81,
        6,
      );
      const circulationLiftTarget = eligible.mass * (9.81 + climbAcceleration);
      liftForce = Math.min(liftForce, circulationLiftTarget);
      interaction.targetClimbSpeed = targetClimbSpeed;
      interaction.upperHeightSlowdownActive = upperProgress > 0;
    }
    if (!drone && body._isGroundNPC && interaction.stage === 'circulating') {
      const heightRatio = clamp(height / Math.max(field.height, 1e-3), 0, 1);
      const upperProgress = smooth01((heightRatio - 0.55) / 0.35);
      const targetClimbSpeed = config.groundNPCClimbSpeed * Math.sqrt(Math.max(power, 0.01))
        * (1 - upperProgress);
      const climbAcceleration = clamp(
        (targetClimbSpeed - velocity.y) * config.groundNPCClimbAcceleration,
        -9.81,
        config.groundNPCMaxClimbAcceleration * Math.sqrt(Math.max(power, 0.01)) * (1 - upperProgress),
      );
      // Expressed per reference kilogram; forceResponseScale below preserves
      // this acceleration for heavier ground NPCs without altering their mass.
      liftForce = Math.max(liftForce, 9.81 + climbAcceleration);
      interaction.targetClimbSpeed = targetClimbSpeed;
    }
    let forceX = (directionX * radialForce + tangentX * circulationForce) * forceResponseScale;
    let forceY = liftForce * forceResponseScale;
    let forceZ = (directionZ * radialForce + tangentZ * circulationForce) * forceResponseScale;
    let appliedRadialForce = radialForce;
    let appliedTangentialForce = circulationForce;

    if (interaction.stage === 'circulating') {
      const vortexVelocityShare = config.movingVortexVelocityShare;
      forceX += clamp((field.velocity.x - velocity.x) * eligible.mass * 0.08 * vortexVelocityShare, -8, 8);
      forceZ += clamp((field.velocity.z - velocity.z) * eligible.mass * 0.08 * vortexVelocityShare, -8, 8);
    }

    let obstructed = this._isObstructed(interaction, body, obstructionPosition ?? position, distance, dt);
    if (obstructed) {
      interaction.obstructedElapsed += dt;
      const horizontalFactor = 0.12;
      forceX *= horizontalFactor;
      forceZ *= horizontalFactor;
      forceY *= 0.35;
      appliedRadialForce *= horizontalFactor;
      appliedTangentialForce *= horizontalFactor;
      if (interaction.obstructedElapsed >= config.obstructionReleaseDelay && interaction.stage === 'circulating') {
        if (drone) {
          interaction.lastReleaseReason = 'obstruction release';
          this._releaseDroneInteraction(interaction.object, interaction);
        } else if (!body._isGroundNPC) this.interactions.delete(interaction.object);
        return { linearMagnitude: 0, torqueMagnitude: 0 };
      }
    } else {
      interaction.obstructedElapsed = 0;
    }

    const desiredX = forceX;
    const desiredY = forceY;
    const desiredZ = forceZ;
    const forceMagnitude = magnitude3(forceX, forceY, forceZ);
    const accelerationLimit = drone ? config.droneMaxAcceleration : config.maxLinearAcceleration;
    const absoluteForceLimit = drone
      ? eligible.mass * accelerationLimit
      : (body._isGroundNPC
        ? eligible.mass * accelerationLimit
        : Math.min(config.maxLinearForce, eligible.mass * accelerationLimit));
    const accelerationCapped = forceMagnitude > absoluteForceLimit;
    if (drone && interaction.stage === 'attracting') {
      // Pickup lift gets first claim on the acceleration budget; horizontal force uses the remainder.
      forceY = Math.min(Math.max(0, forceY), absoluteForceLimit);
      const horizontalBudget = Math.sqrt(Math.max(0, absoluteForceLimit * absoluteForceLimit - forceY * forceY));
      const horizontalMagnitude = Math.hypot(forceX, forceZ);
      if (horizontalMagnitude > horizontalBudget && horizontalMagnitude > 0) {
        const scale = horizontalBudget / horizontalMagnitude;
        forceX *= scale; forceZ *= scale;
        appliedRadialForce *= scale;
        appliedTangentialForce *= scale;
      }
    } else if (forceMagnitude > absoluteForceLimit && forceMagnitude > 0) {
      const scale = absoluteForceLimit / forceMagnitude;
      forceX *= scale; forceY *= scale; forceZ *= scale;
      appliedRadialForce *= scale;
      appliedTangentialForce *= scale;
    }
    if (applyPhysics && magnitude3(forceX, forceY, forceZ) > 0.05) {
      if (body.isSleeping?.()) body.wakeUp();
      body.applyImpulse({ x: forceX * dt, y: forceY * dt, z: forceZ * dt }, true);
      if (drone) {
        const currentVelocity = body.linvel();
        const speed = magnitude3(currentVelocity.x, currentVelocity.y, currentVelocity.z);
        if (speed > config.droneMaxVelocity) {
          const scale = config.droneMaxVelocity / speed;
          body.setLinvel({ x: currentVelocity.x * scale, y: currentVelocity.y * scale, z: currentVelocity.z * scale }, true);
        }
      }
    }

    const torqueScale = (interaction.stage === 'circulating' ? 1 : 0.42 + pickupWeight * 0.58)
      * power * lifecycle.strength * heightWeight * multipliers.torque
      * (drone ? 1 : forceResponseScale);
    const torqueX = config.torque * torqueScale * (0.35 + interaction.randomX * config.torqueVariation);
    let torqueY = config.torque * torqueScale * (0.18 + interaction.randomY * config.torqueVariation);
    if (!drone && body._isGroundNPC && interaction.stage === 'attracting') {
      torqueY *= config.groundNPCAttractionSpinScale;
    }
    if (!drone && body._isGroundNPC && interaction.stage === 'circulating') {
      torqueY += config.torque * power * lifecycle.strength * config.groundNPCSpinTorque
        * rotation * forceResponseScale;
    }
    const torqueZ = config.torque * torqueScale * (0.35 + interaction.randomZ * config.torqueVariation);
    const torqueMagnitude = magnitude3(torqueX, torqueY, torqueZ);
    if (applyPhysics) this._applyBoundedTorque(body, torqueX, torqueY, torqueZ, dt, drone ? {
      maxAngularVelocity: config.droneMaxAngularVelocity,
      maxAngularAcceleration: config.droneMaxAngularAcceleration,
    } : null);

    if (!this.diagnosticsEnabled) {
      interaction.lastForceMagnitude = magnitude3(forceX, forceY, forceZ);
      interaction.lastTorqueMagnitude = torqueMagnitude;
      interaction.lastMass = eligible.mass;
      interaction.lastLifecycleStrength = lifecycle.strength;
    }
    if (drone) {
      const result = this._droneForceResult;
      result.linearMagnitude = magnitude3(forceX, forceY, forceZ);
      result.torqueMagnitude = torqueMagnitude;
      result.requestedForceMagnitude = magnitude3(desiredX, desiredY, desiredZ);
      result.force.x = forceX; result.force.y = forceY; result.force.z = forceZ;
      result.radialForce = appliedRadialForce;
      result.tangentialForce = appliedTangentialForce;
      result.accelerationCapped = accelerationCapped;
      result.requestedRadialForce = requestedRadialForce;
      result.requestedVerticalAcceleration = liftForce / Math.max(eligible.mass, 1e-4);
      result.appliedVerticalAcceleration = forceY / Math.max(eligible.mass, 1e-4);
      result.tangentialAcceleration = appliedTangentialForce / Math.max(eligible.mass, 1e-4);
      result.radialDampingContribution = radialDampingContribution * multipliers.radialAttraction;
      result.pickupTargetRadius = pickupTargetRadius;
      const currentVelocity = body.linvel();
      result.velocityCapped = magnitude3(currentVelocity.x, currentVelocity.y, currentVelocity.z) >= config.droneMaxVelocity;
      return result;
    }
    return {
      linearMagnitude: magnitude3(forceX, forceY, forceZ),
      torqueMagnitude,
      requestedForceMagnitude: magnitude3(desiredX, desiredY, desiredZ),
    };
  }

  _applyBoundedTorque(body, torqueX, torqueY, torqueZ, dt, limits = null) {
    if (!body.applyTorqueImpulse || magnitude3(torqueX, torqueY, torqueZ) <= 1e-4) return;
    const angularVelocity = body.angvel?.();
    const speed = angularVelocity ? magnitude3(angularVelocity.x, angularVelocity.y, angularVelocity.z) : 0;
    const maxAngularVelocity = limits?.maxAngularVelocity ?? this.config.maxAngularVelocity;
    const maxAngularAcceleration = limits?.maxAngularAcceleration ?? this.config.maxAngularAcceleration;
    if (speed >= maxAngularVelocity) return;
    const inertia = body.principalInertia?.();
    const principalMinimum = inertia ? Math.max(0.01, Math.min(Math.abs(inertia.x), Math.abs(inertia.y), Math.abs(inertia.z))) : 0.12;
    const remainingAngularSpeed = Math.max(0, maxAngularVelocity - speed);
    const impulseLimit = Math.min(principalMinimum * maxAngularAcceleration * dt, principalMinimum * remainingAngularSpeed);
    const torqueImpulse = magnitude3(torqueX, torqueY, torqueZ) * dt;
    const scale = torqueImpulse > impulseLimit && torqueImpulse > 0 ? impulseLimit / torqueImpulse : 1;
    if (body.isSleeping?.()) body.wakeUp();
    body.applyTorqueImpulse({ x: torqueX * dt * scale, y: torqueY * dt * scale, z: torqueZ * dt * scale }, true);
  }

  _isObstructed(interaction, body, targetPosition, distance, dt) {
    interaction.obstructionElapsed += dt;
    if (interaction.obstructionElapsed < this.config.obstructionQueryInterval) return interaction.obstructed;
    interaction.obstructionElapsed = 0;
    const world = this.physics.world;
    const RAPIER = this.physics.RAPIER;
    if (!world?.castRay || !RAPIER?.Ray || distance < 0.15) {
      interaction.obstructed = false;
      return false;
    }
    const origin = { x: interaction.owner.position.x, y: targetPosition.y, z: interaction.owner.position.z };
    const deltaX = targetPosition.x - origin.x;
    const deltaZ = targetPosition.z - origin.z;
    const length = Math.hypot(deltaX, deltaZ);
    if (length < 0.15) {
      interaction.obstructed = false;
      return false;
    }
    const ray = this._obstructionRay || (this._obstructionRay = new RAPIER.Ray(origin, { x: 1, y: 0, z: 0 }));
    ray.origin.x = origin.x; ray.origin.y = origin.y; ray.origin.z = origin.z;
    ray.dir.x = deltaX / length; ray.dir.y = 0; ray.dir.z = deltaZ / length;
    const flags = RAPIER.QueryFilterFlags?.EXCLUDE_SENSORS;
    try {
      const hit = world.castRay(ray, length, true, flags, undefined, undefined, undefined,
        (collider) => !collider?.isSensor?.() && collider.parent?.() !== body);
      interaction.obstructed = Boolean(hit && hit.timeOfImpact < length - 0.12);
    } catch {
      interaction.obstructed = false;
    }
    return interaction.obstructed;
  }

  _eject(interaction, eligible, dx, dz, distance, dt) {
    const field = interaction.owner;
    const body = eligible.body;
    if (eligible.droneEntry) interaction.lastReleaseReason = 'normal timed Drone ejection';
    const randomAngle = interaction.randomY * 0.75;
    const radialX = distance > 1e-4 ? dx / distance : Math.cos(randomAngle);
    const radialZ = distance > 1e-4 ? dz / distance : Math.sin(randomAngle);
    const rotation = field.effect.config.rotationDirection >= 0 ? 1 : -1;
    const tangentX = -radialZ * rotation;
    const tangentZ = radialX * rotation;
    const radialShare = 0.7 + interaction.randomX * 0.18;
    const tangentialShare = 0.48 + interaction.randomZ * 0.2;
    const verticalShare = this.config.ejectionUpwardShare + interaction.randomY * 0.12;
    const drone = Boolean(eligible.droneEntry);
    const droneMultipliers = this.config.droneForceMultipliers;
    const ejectionScale = drone
      ? droneMultipliers.ejection
      : (body._isGroundNPC ? (eligible.forceResponseScale ?? 1) : 1);
    let impulseX = this.config.ejectionImpulse * field.powerScale * ejectionScale * (radialX * radialShare + tangentX * tangentialShare)
      + field.velocity.x * this.config.movingVortexVelocityShare * eligible.mass;
    let impulseY = this.config.ejectionImpulse * field.powerScale * ejectionScale * verticalShare
      + field.velocity.y * this.config.movingVortexVelocityShare * eligible.mass;
    let impulseZ = this.config.ejectionImpulse * field.powerScale * ejectionScale * (radialZ * radialShare + tangentZ * tangentialShare)
      + field.velocity.z * this.config.movingVortexVelocityShare * eligible.mass;
    const deltaVelocity = magnitude3(impulseX, impulseY, impulseZ) / eligible.mass;
    const maxEjectionDeltaVelocity = drone ? this.config.droneMaxEjectionDeltaVelocity : this.config.maxEjectionDeltaVelocity;
    if (deltaVelocity > maxEjectionDeltaVelocity) {
      const scale = maxEjectionDeltaVelocity / deltaVelocity;
      impulseX *= scale; impulseY *= scale; impulseZ *= scale;
    }
    if (body.isSleeping?.()) body.wakeUp();
    body.applyImpulse({ x: impulseX, y: impulseY, z: impulseZ }, true);
    let ejectionVelocityCapped = false;
    if (drone) {
      const velocity = body.linvel();
      const speed = magnitude3(velocity.x, velocity.y, velocity.z);
      if (speed > this.config.droneMaxVelocity) {
        const scale = this.config.droneMaxVelocity / speed;
        body.setLinvel({ x: velocity.x * scale, y: velocity.y * scale, z: velocity.z * scale }, true);
        ejectionVelocityCapped = true;
      }
    }
    const angular = body.angvel?.();
    const torqueImpulse = this.config.torque * field.powerScale * 0.42 * (drone ? droneMultipliers.torque : 1);
    this._applyBoundedTorque(body,
      torqueImpulse * (0.4 + interaction.randomX) / dt,
      torqueImpulse * (0.25 + interaction.randomY) / dt,
      torqueImpulse * (0.4 + interaction.randomZ) / dt,
      dt,
      drone ? { maxAngularVelocity: this.config.droneMaxAngularVelocity, maxAngularAcceleration: this.config.droneMaxAngularAcceleration } : null);
    interaction.originalCcd = body.isCcdEnabled?.() ?? false;
    if (body.setCcdEnabled && !interaction.originalCcd) {
      body.setCcdEnabled(true);
      interaction.ccdWasChanged = true;
    }
    interaction.stage = 'cooldown';
    interaction.owner = null;
    interaction.ejectedAt = this.time;
    interaction.cooldownUntil = this.time + (body._isGroundNPC
      ? this.config.groundNPCReleaseCooldown : this.config.recaptureCooldown);
    interaction.lastForceMagnitude = 0;
    interaction.lastTorqueMagnitude = torqueImpulse;
    interaction.lastMass = eligible.mass;
    interaction.lastLifecycleStrength = field.lifecycle.strength;
    interaction.ejectionImpulse = { x: impulseX, y: impulseY, z: impulseZ };
    interaction.ejectionVelocityCapped = ejectionVelocityCapped;
    if (drone) eligible.controller.setTornadoRecoveryBlocked(false);
    if (Number.isFinite(angular?.x)) interaction.ejectionAngularSpeed = magnitude3(angular.x, angular.y, angular.z);
  }

  _restoreCcd(interaction) {
    if (!interaction?.ccdWasChanged) return;
    const body = interaction.object?._physicsInfo?.body;
    if (body?.isValid?.() !== false) body?.setCcdEnabled?.(Boolean(interaction.originalCcd));
    interaction.ccdWasChanged = false;
  }

  _releaseCapturedInteractions(field) {
    for (const [object, interaction] of this.interactions) {
      if (interaction.owner !== field || interaction.stage !== 'circulating') continue;
      if (interaction.droneEntry) interaction.lastReleaseReason = 'natural tornado lifecycle release';
      if (interaction.droneEntry) this._releaseDroneInteraction(object, interaction);
      this._restoreCcd(interaction);
      if (object === this.engine.player) this.releasePlayer();
      this.interactions.delete(object);
    }
  }

  _releaseFieldInteractions(field, reason = 'field interaction release') {
    for (const [object, interaction] of this.interactions) {
      if (interaction.owner !== field) continue;
      interaction.lastReleaseReason = reason;
      if (interaction.droneEntry) this._releaseDroneInteraction(object, interaction);
      this._restoreCcd(interaction);
      if (object === this.engine.player) this.releasePlayer();
      this.interactions.delete(object);
    }
    field.candidates.clear();
  }
}
