import { applyExplosionBlast, applyRadialImpact } from './explosionBlast.js';
/**
 * VFXManager.js – Owns live visual effects, ticks them in the engine loop,
 * and wraps bundled VFX so kid code can call playExplosion(), playThunderBolt(), and playTornado().
 */
import * as THREE from 'three';
import {
  EXPLOSION_BASELINE,
  EMBER_EXPLOSION_PHASES,
  disposeVfxTextures,
  loadVfxTextures,
  playEmberExplosion,
} from '../vfx/ember-explosion-vfx/index.js';
import { TornadoEffect, TORNADO_CONFIG } from '../vfx/tornado-vfx/index.js';
import { ParticleLightManager, ThunderBoltSystem, ThunderBoltDefaults } from '../vfx/thunderbolt-vfx/ThunderBolt.js';
import thunderBoltGlow from '../vfx/thunderbolt-vfx/textures/glow.png?url';
import thunderBoltImpact from '../vfx/thunderbolt-vfx/textures/impact_flash.png?url';
import thunderBoltSmoke from '../vfx/thunderbolt-vfx/textures/smoke_atlas.png?url';
import { resolveThunderBoltGroundPosition } from './thunderBoltGroundPlacement.js';
import { TornadoPhysicsManager } from './TornadoPhysics.js';

const _forward = new THREE.Vector3();

/** Internal timing / density defaults sized for the first-person playground. */
const PLAYGROUND_DEFAULTS = {
  emberCount: EXPLOSION_BASELINE.emberCount,
  convergenceDuration: 3.0,
  chargeDuration: 1.2,
  explosionDuration: 2.0,
};

const DEFAULT_RADIUS = 3;
const MAX_RADIUS = 10;
const MAX_TORNADO_RADIUS = 10;
const MIN_TORNADO_RADIUS = 0.05;
const DEFAULT_TORNADO_RADIUS = 1;
const DEFAULT_TORNADO_POWER = 100;
const TORNADO_VISUAL_COST = 3;
const THUNDERBOLT_DEFAULTS = Object.freeze({ duration: 2, power: 100, radiusMultiplier: 1, scale: 1, speed: 1 });
const THUNDERBOLT_IMPACT = Object.freeze({
  radius: ThunderBoltDefaults.impactRadius,
  impactHeight: 2,
  pulseInterval: 0.25,
  baseKick: 10,
  horizontalMultiplier: 0.5,
  minimumUpwardMultiplier: 0.8,
  distanceFalloff: 0.5,
});
const VFX_LIMITS = Object.freeze({
  maxActiveGameplayEffects: 30,
  globalVisualBudget: 30,
  maxActiveVisualEffects: 10,
  maxSpawnsPerSecond: 10,
  costs: Object.freeze({ thunderbolt: 3, explosion: 3, tornado: TORNADO_VISUAL_COST }),
});
const VISUAL_PRIORITIES = Object.freeze({
  residualSmoke: 10,
  dissipating: 20,
  explosionCharging: 40,
  thunderboltGathering: 50,
  thunderboltSustained: 70,
  tornado: 30,
  explosionDetonation: 100,
});
const VFX_QUALITY_TIERS = Object.freeze({
  FULL: Object.freeze({ smokeMultiplier: 1, particleMultiplier: 1, branchMultiplier: 1, groundArcMultiplier: 1, maxDynamicLights: 4, secondaryEffects: 'FULL', tornadoSecondaryEffects: 'FULL', explosionMultiplier: 1, explosionSmokeMultiplier: 1, explosionShockwave: true }),
  REDUCED: Object.freeze({ smokeMultiplier: 0.5, particleMultiplier: 0.5, branchMultiplier: 0.6, groundArcMultiplier: 0.5, maxDynamicLights: 2, secondaryEffects: 'REDUCED', tornadoSecondaryEffects: 'REDUCED', explosionMultiplier: 0.5, explosionSmokeMultiplier: 0.5, explosionShockwave: true }),
  MINIMUM: Object.freeze({ smokeMultiplier: 0.2, particleMultiplier: 0.25, branchMultiplier: 0.3, groundArcMultiplier: 0.25, maxDynamicLights: 0, secondaryEffects: 'MINIMAL', tornadoSecondaryEffects: 'MINIMUM', explosionMultiplier: 0.25, explosionSmokeMultiplier: 0.2, explosionShockwave: false }),
});
const VFX_QUALITY_THRESHOLDS = Object.freeze({
  reduced: 0.4,
  minimum: 0.8,
  minimumRecovery: 0.6,
  fullRecovery: 0.2,
  recoverySeconds: 2,
});
const QUALITY_RANK = Object.freeze({ FULL: 0, REDUCED: 1, MINIMUM: 2 });
const INACTIVE_THUNDERBOLT_HANDLE = Object.freeze({
  stop() {}, pause() {}, resume() {}, setPosition() {}, isFinished() { return true; }, dispose() {},
});
const INACTIVE_EXPLOSION_HANDLE = Object.freeze({
  stop() {}, pause() {}, resume() {}, setPosition() {}, isFinished() { return true; }, dispose() {},
});
const INACTIVE_TORNADO_HANDLE = Object.freeze({
  stop() {}, pause() {}, resume() {}, setPosition() {}, isFinished() { return true; }, dispose() {},
});
const MAX_DEFERRED_EVICTION_DISPOSALS = 20;
const MAX_DETONATION_ONLY_VISUALS = 10;
const MAX_RETAINED_EXPLOSION_SHADER_MATERIALS = 16;
const MAX_RETAINED_EXPLOSION_SHADER_VARIANTS = 32;
const DETONATION_ONLY_QUALITY = Object.freeze({ explosionMultiplier: 0.25, explosionSmokeMultiplier: 0, explosionShockwave: true });

const EFFECT_MODULES = {
  loadVfxTextures,
  createTornadoRuntime: (options) => new TornadoEffect(options),
  playEmberExplosion,
};

export class VFXManager {
  constructor(engine, effects = EFFECT_MODULES) {
    this.engine = engine;
    this._modules = effects;
    this._effects = new Set();
    this._deferredEvictionDisposals = [];
    this._evictionDisposalMode = parseEvictionDisposalMode(new URLSearchParams(globalThis.location?.search || '').get('vfxDeferEvictionDisposal'));
    this._gameplayRecords = new Map();
    this._visualRecords = [];
    this._detonationVisualRecords = [];
    this._pruningVisualRecords = false;
    this._chargingVisualCount = 0;
    this._texturesPromise = null;
    this._explosionTextureGeneration = 0;
    this._explosionTextureStatus = 'empty';
    this._tornadoRuntimePromise = null;
    this._tornadoRuntime = null;
    this._retainedTornadoShaderMaterials = [];
    this._thunderBoltSystem = null;
    this._spawnTimes = [];
    this._spawnSequence = 0;
    this._simulationTime = 0;
    this._lightManager = engine.scene ? ParticleLightManager.forScene(engine.scene, { budget: 4 }) : null;
    this._explosionTextures = null;
    this._retainedExplosionMaterials = [];
    this._retainedExplosionShaderVariants = new Set();
    this._acceptedSpawnCount = 0;
    this._rejectedSpawnCount = 0;
    this._gameplayCapacityRejections = 0;
    this._rateLimitedRejections = 0;
    this._visualAllocationRejections = 0;
    this._visualInitializationFailures = 0;
    this._vfxDebugEnabled = false;
    this._vfxDebugHistory = [];
    this._vfxDebugComparison = { initialVolley: null, replacementVolley: null, resourceEvents: [], isolationResults: [], inconsistencies: [] };
    this._vfxVolleySequence = 0;
    this._vfxCurrentVolley = null;
    this._vfxInitialDiagnosticVolleyId = null;
    this._vfxIsolationOverride = null;
    this._visualEvictions = 0;
    this._fallbackFrameId = 0;
    this._qualityTier = 'FULL';
    this._adaptiveQualityEnabled = true;
    this._qualityOverride = null;
    this._qualityRecoveryElapsed = 0;
    this._tornadoPhysics = new TornadoPhysicsManager(engine);
    this._thunderBoltReady = this._initThunderBolt();
    this._loadExplosionTextures();
    this.ready = this._thunderBoltReady;
  }

  _loadExplosionTextures() {
    const generation = ++this._explosionTextureGeneration;
    this._explosionTextureStatus = 'loading';
    const promise = this._modules.loadVfxTextures().then((textures) => {
      if (generation !== this._explosionTextureGeneration) return null;
      this._explosionTextures = textures;
      this._explosionTextureStatus = textures ? 'loaded' : 'empty';
      return textures;
    }).catch((err) => {
      if (generation === this._explosionTextureGeneration) {
        this._explosionTextureStatus = 'failed';
        console.warn('[vfx] Could not load explosion textures:', err);
      }
      return null;
    });
    this._texturesPromise = promise;
    return promise;
  }

  async _initThunderBolt() {
    const scene = this.engine.scene;
    if (!scene) return null;
    let system = null;
    try {
      system = new ThunderBoltSystem({ scene, camera: this.engine.camera, lightManager: this._lightManager });
      // Let Vite own these URLs so production builds emit and fingerprint the assets.
      system.textureUrls = {
        glow: thunderBoltGlow,
        impact: thunderBoltImpact,
        smoke: thunderBoltSmoke,
      };
      this._thunderBoltSystem = system;
      await system.preload();
      system.setAdaptiveQuality(this._qualitySettingsForCurrentTier());
      return system;
    } catch (err) {
      console.warn('[vfx] Could not initialize ThunderBolt:', err);
      system?.dispose();
      if (this._thunderBoltSystem === system) this._thunderBoltSystem = null;
      return null;
    }
  }

  /** Load and retain Tornado's shared textures until the next level reset. */
  retainTornadoRuntime() {
    if (!this._tornadoRuntimePromise) {
      const runtime = this._modules.createTornadoRuntime({ scene: this.engine.scene, camera: this.engine.camera });
      this._tornadoRuntime = runtime;
      this._tornadoRuntimePromise = runtime.init().then(() => runtime).catch((err) => {
        console.warn('[vfx] Could not load Tornado textures:', err);
        runtime.dispose();
        if (this._tornadoRuntime === runtime) this._tornadoRuntime = null;
        this._tornadoRuntimePromise = null;
        return null;
      });
    }
    return this._tornadoRuntimePromise;
  }

  retainTyphoonTextures() { return this.retainTornadoRuntime(); }

  /** Existing engine reset hook: release all level scoped visual resources. */
  releaseTyphoonTextures() {
    this.clear();
    this._releaseTornadoRuntime();
    this._releaseTornadoShaderMaterials();
    this._releaseExplosionResources();
    this._resetThunderBoltSystem();
  }

  _releaseTornadoRuntime() {
    this._tornadoRuntimePromise = null;
    this._tornadoRuntime?.dispose();
    this._tornadoRuntime = null;
  }

  _releaseExplosionResources() {
    this._explosionTextureGeneration += 1;
    this._releaseRetainedExplosionMaterials();
    disposeVfxTextures();
    this._explosionTextures = null;
    this._loadExplosionTextures();
  }

  /** Release shared lightning textures at level/reset boundaries, then preload for the next level. */
  _resetThunderBoltSystem() {
    this._thunderBoltSystem?.dispose();
    this._thunderBoltSystem = null;
    if (this._lightManager) {
      this._lightManager.dispose();
      this._lightManager = null;
    }
    if (this.engine.scene) this._lightManager = ParticleLightManager.forScene(this.engine.scene, { budget: 4 });
    this._thunderBoltReady = this._initThunderBolt();
    this.ready = this._thunderBoltReady;
  }

  /**
   * Play the ember explosion. Position can be omitted (in front of the camera),
   * a [x, y, z] array, a Vector3, a { x, y, z } object, or a game object / player.
   * Options objects support position, radius (default 3, max 30), chargeDuration, and power.
   */
  playEmberExplosion(options, run = null) {
    if (run && !run.active) return null;
    if (!this.engine.scene) return null;

    const config = normalizePlayOptions(options);
    const explosionRadius = resolveRadius(config.radius);
    const chargeDuration = resolveChargeDuration(config.chargeDuration);
    const power = resolvePower(config.power);
    const position = toVector3(config.position) || inFrontOfCamera(this.engine.camera);
    if (!this._admitGameplay('explosion', getMonotonicTime())) return INACTIVE_EXPLOSION_HANDLE;
    const record = {
      id: `explosion:${this._spawnSequence++}`,
      type: 'explosion', position, chargeDuration, elapsed: 0, power, radius: explosionRadius,
      detonated: false, detonatedAt: null, paused: false, cancelled: false, gameplayFinished: false, run,
      visual: null, visualRecord: null, chargeAudioActive: false,
    };
    if (this._vfxDebugEnabled) this._assignDiagnosticVolley(record, getMonotonicTime());
    this._gameplayRecords.set(record.id, record);
    this._requestExplosionVisual(record, VISUAL_PRIORITIES.explosionCharging);
    if (record.chargeDuration > 0) this._startChargingAudio(record, this._chargingFrameGroupId());
    return this._createExplosionHandle(record);
  }

  /** Play the exported lightning effect at the resolved impact point. */
  playThunderBolt(options, run = null) {
    if ((run && !run.active) || !this.engine.scene) return INACTIVE_THUNDERBOLT_HANDLE;
    const config = normalizePlayOptions(options);
    const duration = resolveThunderBoltDuration(config.duration);
    const power = resolveThunderBoltPower(config.power);
    const requestedPosition = toVector3(config.position) || inFrontOfCamera(this.engine.camera);
    let position;
    const acceptedAt = getMonotonicTime();
    const accepted = this._admitGameplay('thunderbolt', acceptedAt, () => {
      try {
        position = resolveThunderBoltGroundPosition(this.engine.physics, requestedPosition);
        return true;
      } catch {
        this._rejectedSpawnCount += 1;
        return false;
      }
    });
    if (!accepted) return INACTIVE_THUNDERBOLT_HANDLE;
    const record = {
      id: `thunderbolt:${this._spawnSequence++}`,
      type: 'thunderbolt', position, duration, elapsed: 0, power,
      initialImpactDone: false, sustainedElapsed: 0,
      paused: false, cancelled: false, gameplayFinished: false, run,
      visual: null, visualRecord: null,
    };
    this._gameplayRecords.set(record.id, record);
    this._requestThunderBoltVisual(record);
    return this._createThunderBoltHandle(record);
  }

  /** Spawn the imported Tornado at a grounded world position. */
  playTornado(options, run = null) {
    if ((run && !run.active) || !this.engine.scene) return INACTIVE_TORNADO_HANDLE;
    const config = normalizePlayOptions(options);
    const requestedPosition = toVector3(config.position) || inFrontOfCameraOnGround(this.engine.camera);
    const power = resolveTornadoPower(config.power);
    const radius = resolveTornadoRadius(config.radius);
    let position;
    const accepted = this._admitGameplay('tornado', getMonotonicTime(), () => {
      if (!this._planVisualEvictions({ type: 'tornado' }, 'tornado', VISUAL_PRIORITIES.tornado)) {
        this._visualAllocationRejections += 1;
        this._rejectedSpawnCount += 1;
        return false;
      }
      try {
        position = resolveThunderBoltGroundPosition(this.engine.physics, requestedPosition);
        return true;
      } catch {
        this._rejectedSpawnCount += 1;
        return false;
      }
    });
    if (!accepted) return INACTIVE_TORNADO_HANDLE;
    const record = {
      id: `tornado:${this._spawnSequence++}`, type: 'tornado', position,
      power, radius, paused: false, cancelled: false, gameplayFinished: false, run,
      visual: null, visualRecord: null,
    };
    this._gameplayRecords.set(record.id, record);
    // Run the now-guaranteed reservation only after placement has succeeded.
    const visualRecord = this._requestVisual(record, 'tornado', VISUAL_PRIORITIES.tornado);
    if (!visualRecord) {
      record.gameplayFinished = true;
      this._gameplayRecords.delete(record.id);
      return this._createTornadoHandle(record);
    }
    this._createTornadoVisual(record, visualRecord);
    return this._createTornadoHandle(record);
  }

  _createTornadoHandle(record) {
    return Object.freeze({
      stop: () => {
        if (record.cancelled) return;
        if (!record.visual) { this._cancelGameplayRecord(record); return; }
        record.gameplayFinished = true;
        this._gameplayRecords.delete(record.id);
        this.engine.audio?.releaseLoopingPositionalSound?.(record);
        this._tornadoPhysics.deactivateField(record.visualRecord);
        record.visual.stop?.();
      },
      dispose: () => this._cancelGameplayRecord(record),
      pause: () => { if (!record.cancelled) { record.paused = true; record.visual?.pause?.(); } },
      resume: () => { if (!record.cancelled) { record.paused = false; record.visual?.resume?.(); } },
      setPosition: (x, y, z) => this._setGameplayPosition(record, x, y, z),
      isFinished: () => record.cancelled || (record.gameplayFinished && !record.visualRecord),
    });
  }

  async _createTornadoVisual(record, visualRecord) {
    try {
      const runtime = await this.retainTornadoRuntime();
      if (!this._visualRecords.includes(visualRecord) || record.cancelled || (record.run && !record.run.active)) {
        if (this._visualRecords.includes(visualRecord)) this._removeVisual(visualRecord, false, false);
        return;
      }
      if (!runtime) { this._removeVisual(visualRecord, false, false); return; }
      const effect = runtime.spawnTornado(
        record.position.x, record.position.y, record.position.z,
        TORNADO_CONFIG.sustainedDuration, record.radius, 1, 1,
      );
      visualRecord.effect = effect;
      visualRecord.pending = false;
      record.visual = effect;
      this._tornadoPhysics.addField(visualRecord, effect, { power: record.power, radius: record.radius });
      if (record.paused) effect.pause();
      this._applyTornadoQuality(effect, this._qualitySettingsForCurrentTier());
    } catch (err) {
      this._visualInitializationFailures += 1;
      if (this._visualRecords.includes(visualRecord)) this._removeVisual(visualRecord, false, false);
      if (!record.cancelled && (!record.run || record.run.active)) console.warn('[vfx] Could not create Tornado visual:', err);
    }
  }

  _applyTornadoQuality(effect, quality) {
    effect?.setAdaptiveQuality?.(quality?.tornadoSecondaryEffects || 'FULL');
  }

  _admitGameplay(type, now, prepare = null) {
    while (this._spawnTimes.length && now - this._spawnTimes[0] >= 1000) {
      this._spawnTimes.shift();
    }
    if (this._spawnTimes.length >= VFX_LIMITS.maxSpawnsPerSecond) {
      this._rateLimitedRejections += 1;
      this._rejectedSpawnCount += 1;
      return null;
    }
    if (this._gameplayRecords.size >= VFX_LIMITS.maxActiveGameplayEffects) {
      this._gameplayCapacityRejections += 1;
      this._rejectedSpawnCount += 1;
      return null;
    }
    if (prepare && !prepare()) return null;
    this._spawnTimes.push(now);
    this._acceptedSpawnCount += 1;
    return true;
  }

  _createExplosionHandle(record) {
    return Object.freeze({
      stop: () => this._cancelGameplayRecord(record),
      dispose: () => this._cancelGameplayRecord(record),
      pause: () => {
        if (!record.cancelled) { record.paused = true; this._stopChargingAudio(record); }
      },
      resume: () => {
        if (!record.cancelled) { record.paused = false; if (!record.detonated) this._startChargingAudio(record, this._chargingFrameGroupId(), true); }
      },
      setPosition: (x, y, z) => this._setGameplayPosition(record, x, y, z),
      isFinished: () => record.cancelled || (record.gameplayFinished && !record.visualRecord),
    });
  }

  _assignDiagnosticVolley(record, now) {
    if (!this._vfxCurrentVolley || now - this._vfxCurrentVolley.lastRequest > 100) {
      this._vfxCurrentVolley = { id: `volley:${++this._vfxVolleySequence}`, firstRequest: now, lastRequest: now };
    } else this._vfxCurrentVolley.lastRequest = now;
    record.diagnosticVolleyId = this._vfxCurrentVolley.id;
    this._vfxInitialDiagnosticVolleyId ||= record.diagnosticVolleyId;
  }

  setVfxDiagnosticIsolation(mode = null) {
    const allowed = new Set([null, 'untexturedEmbers', 'opaqueBasicMaterial', 'disableDepthTest', 'normalBlending', 'rootSphere']);
    if (!this._vfxDebugEnabled) return false;
    if (!allowed.has(mode)) throw new RangeError(`Unknown VFX diagnostic isolation: ${mode}`);
    this._vfxIsolationOverride = mode;
    const observations = [];
    for (const visual of this._visualRecords) {
      this._applyVfxDiagnosticIsolation(visual);
      if (!visual.replacedVisualIds?.length || !visual.effect) continue;
      observations.push({ gameplayId: visual.gameplayRecord?.id || null, visualId: visual.id, gameplayElapsed: visual.gameplayRecord?.elapsed ?? null, mode, rootVisible: visual.effect.object3D.visible, parentVisible: visual.effect.object3D.parent?.visible ?? null, attached: visual.effect.object3D.parent === this.engine.scene, activeEmbers: visual.effect.embers?.state?.activeCount ?? null, renderSubmissions: structuredCloneSafe(visual.renderDiagnostics?.submissions || {}), billboardMaterial: materialDiagnostic(visual.effect.billboards?.instanced?.material) });
    }
    this._vfxDebugComparison.isolationResults.push({ simulationTime: this._simulationTime, mode, instances: observations });
    if (this._vfxDebugComparison.isolationResults.length > 20) this._vfxDebugComparison.isolationResults.shift();
    return this._vfxIsolationOverride;
  }

  _applyVfxDiagnosticIsolation(visualRecord) {
    if (!this._vfxDebugEnabled || !visualRecord?.effect || !visualRecord.replacedVisualIds?.length) return;
    const mesh = visualRecord.effect.billboards?.instanced;
    if (!mesh) return;
    if (!visualRecord.diagnosticRenderState) visualRecord.diagnosticRenderState = { material: mesh.material, map: mesh.material?.map ?? null, depthTest: mesh.material?.depthTest, blending: mesh.material?.blending, sphere: null };
    const saved = visualRecord.diagnosticRenderState;
    if (mesh.material !== saved.material) {
      mesh.material.dispose?.();
      mesh.material = saved.material;
    }
    if (saved.material) {
      saved.material.map = saved.map;
      saved.material.depthTest = saved.depthTest;
      saved.material.blending = saved.blending;
      saved.material.transparent = true;
      saved.material.needsUpdate = true;
    }
    if (saved.sphere) {
      visualRecord.effect.object3D.remove(saved.sphere);
      saved.sphere.geometry.dispose(); saved.sphere.material.dispose(); saved.sphere = null;
    }
    const mode = this._vfxIsolationOverride;
    if (mode === 'untexturedEmbers') { saved.material.map = null; saved.material.needsUpdate = true; }
    else if (mode === 'opaqueBasicMaterial') {
      mesh.material = new THREE.MeshBasicMaterial({ color: 0x00ffcc, side: THREE.DoubleSide, toneMapped: false, fog: false, depthTest: true, depthWrite: false, transparent: false, blending: THREE.NoBlending });
    } else if (mode === 'disableDepthTest') { saved.material.depthTest = false; saved.material.needsUpdate = true; }
    else if (mode === 'normalBlending') { saved.material.blending = THREE.NormalBlending; saved.material.transparent = true; saved.material.needsUpdate = true; }
    else if (mode === 'rootSphere') {
      saved.sphere = new THREE.Mesh(new THREE.SphereGeometry(0.65, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff00ff, toneMapped: false, depthTest: false, depthWrite: false }));
      saved.sphere.name = 'VFXDiagnosticRootSphere'; saved.sphere.renderOrder = 1000; visualRecord.effect.object3D.add(saved.sphere);
    }
  }

  _createThunderBoltHandle(record) {
    return Object.freeze({
      stop: () => this._cancelGameplayRecord(record),
      dispose: () => this._cancelGameplayRecord(record),
      pause: () => { if (!record.cancelled) { record.paused = true; record.visual?.pause?.(); } },
      resume: () => { if (!record.cancelled) { record.paused = false; record.visual?.resume?.(); } },
      setPosition: (x, y, z) => this._setGameplayPosition(record, x, y, z),
      isFinished: () => record.cancelled || (record.gameplayFinished && !record.visualRecord),
    });
  }

  _setGameplayPosition(record, x, y, z) {
    if (record.cancelled) return;
    const coords = Array.isArray(x) ? x : [x, y, z];
    if (coords.length < 3 || !coords.slice(0, 3).every(Number.isFinite)) return;
    const requested = new THREE.Vector3(...coords.slice(0, 3));
    record.position.copy(record.type === 'thunderbolt' || record.type === 'tornado'
      ? resolveThunderBoltGroundPosition(this.engine.physics, requested)
      : requested);
    if (record.visual?.setPosition && (record.type === 'thunderbolt' || record.type === 'tornado')) {
      record.visual.setPosition(record.position.x, record.position.y, record.position.z);
    } else if (record.visual?.object3D) record.visual.object3D.position.copy(record.position);
  }

  _requestExplosionVisual(record, priority) {
    if (record.cancelled || (record.run && !record.run.active)) return null;
    const visualRecord = this._requestVisual(record, 'explosion', priority);
    if (visualRecord) {
      this._recordVfxDebug('visual-admission', visualRecord);
      this._createExplosionVisual(record, visualRecord);
    }
    return visualRecord;
  }

  async _createExplosionVisual(record, visualRecord) {
    let effect;
    try {
      const textures = await this._texturesPromise;
      if (!this._visualRecords.includes(visualRecord) && !this._detonationVisualRecords.includes(visualRecord)) return;
      if (record.cancelled || (record.run && !record.run.active)) { this._removeVisual(visualRecord, false, false); return; }
      const staging = new THREE.Group();
      effect = await this._modules.playEmberExplosion(staging, {
        ...PLAYGROUND_DEFAULTS,
        ...(visualRecord.detonationOnly ? { emberCount: Math.max(1, Math.floor(EXPLOSION_BASELINE.emberCount * 0.25)) } : {}),
        explosionRadius: record.radius,
        spawnRadius: 10,
        position: record.position,
        chargeDuration: visualRecord.detonationOnly ? 0 : record.chargeDuration,
        ...(visualRecord.detonationOnly ? { smoke: { count: 0, duration: 0 }, core: { lightEnabled: false } } : {}),
        power: record.power,
        externallyTimed: true,
        deferStart: true,
        ...(textures ? { textures } : {}),
      });
      if (!this._visualRecords.includes(visualRecord) && !this._detonationVisualRecords.includes(visualRecord)) {
        effect.dispose?.();
        return;
      }
      if (record.cancelled || (record.run && !record.run.active)) {
        effect.dispose?.();
        this._removeVisual(visualRecord, false, false);
        return;
      }
      this._recordVfxDebug('visual-construction', visualRecord);
      visualRecord.effect = effect;
      visualRecord.pending = false;
      record.visual = effect;
      this.engine.scene.add(effect.object3D);
      this._recordVfxDebug('scene-attachment', visualRecord);
      effect.setAdaptiveQuality?.(visualRecord.detonationOnly ? DETONATION_ONLY_QUALITY : this._qualitySettingsForCurrentTier());
      if (!visualRecord.detonationOnly) effect.setPooledLight?.(this._lightManager, record.id);
      effect.setExternalChargeElapsed?.(record.elapsed);
      this._effects.add(effect);
      visualRecord.renderDiagnostics = { submissions: {}, buffers: null };
      visualRecord.resourceDiagnosticIds = [];
      if (this._vfxDebugEnabled) this._instrumentExplosionRender(effect, visualRecord);
      if (this._vfxDebugEnabled) this._applyVfxDiagnosticIsolation(visualRecord);
      effect.on('phase', ({ phase }) => this._onExplosionVisualPhase(visualRecord, phase));
      effect.on('finished', () => this._removeVisual(visualRecord, false, true));
      if (record.detonated) {
        const detonationAge = Number.isFinite(record.detonatedAt)
          ? Math.max(0, this._simulationTime - record.detonatedAt)
          : 0;
        const blastDuration = effect.getDurationInfo?.().blastDuration;
        if (Number.isFinite(blastDuration) && detonationAge >= blastDuration) {
          this._removeVisual(visualRecord, false, true);
          return;
        }
        if (typeof effect.startDetonationAt === 'function') effect.startDetonationAt(detonationAge);
        else effect.startDetonation?.();
      }
      else {
        effect.start?.();
      }
    } catch (err) {
      this._visualInitializationFailures += 1;
      this._recordVfxDebug('initialization-failure', visualRecord, String(err?.message || err));
      if (this._visualRecords.includes(visualRecord) || this._detonationVisualRecords.includes(visualRecord)) {
        this._visualAllocationRejections += 1;
        this._removeVisual(visualRecord, false, false);
      } else if (this._detonationVisualRecords.includes(visualRecord)) {
        this._visualAllocationRejections += 1;
        this._removeVisual(visualRecord, false, false);
      } else if (effect) effect.dispose?.();
      if (!record.cancelled && (!record.run || record.run.active)) console.warn('[vfx] Could not create explosion visual:', err);
    }
  }

  _requestThunderBoltVisual(record) {
    const system = this._thunderBoltSystem;
    if (!system?.isReady?.()) {
      this._visualAllocationRejections += 1;
      return null;
    }
    const visualRecord = this._requestVisual(record, 'thunderbolt', VISUAL_PRIORITIES.thunderboltGathering);
    if (!visualRecord) return null;
    try {
      const handle = system.spawnThunderBolt(
        record.position.x, record.position.y, record.position.z, record.duration,
        THUNDERBOLT_DEFAULTS.radiusMultiplier, THUNDERBOLT_DEFAULTS.scale, THUNDERBOLT_DEFAULTS.speed,
      );
      visualRecord.handle = handle;
      visualRecord.pending = false;
      record.visual = handle;
      return visualRecord;
    } catch {
      this._visualAllocationRejections += 1;
      this._removeVisual(visualRecord, false, false);
      return null;
    }
  }

  _planVisualEvictions(gameplayRecord, type, priority) {
    const cost = VFX_LIMITS.costs[type];
    const used = this._visualRecords.reduce((sum, record) => sum + record.cost, 0);
    const incomingChargingExplosion = gameplayRecord.type === 'explosion' && priority === VISUAL_PRIORITIES.explosionCharging;
    const incomingThunderBolt = gameplayRecord.type === 'thunderbolt' && type === 'thunderbolt';
    const incomingTornado = gameplayRecord.type === 'tornado' && type === 'tornado';
    const isDisplaceableExplosionDetonation = (record) => incomingChargingExplosion
      && record.type === 'explosion'
      && record.priority >= VISUAL_PRIORITIES.explosionDetonation;
    const isReplaceableThunderBolt = (record) => incomingThunderBolt && record.type === 'thunderbolt';
    const isReplaceableTornado = (record) => incomingTornado && record.type === 'tornado';
    const ordered = this._visualRecords
      .filter((record) => {
        const olderExplosionDetonation = isDisplaceableExplosionDetonation(record);
        const replaceableThunderBolt = isReplaceableThunderBolt(record);
        const replaceableTornado = isReplaceableTornado(record);
        return (record.priority <= priority || olderExplosionDetonation || replaceableThunderBolt || replaceableTornado)
          && (record.protectedUntil <= this._simulationTime || olderExplosionDetonation);
      })
      .sort((a, b) => {
        if (incomingThunderBolt) {
          const aThunderBolt = isReplaceableThunderBolt(a);
          const bThunderBolt = isReplaceableThunderBolt(b);
          if (aThunderBolt !== bThunderBolt) return aThunderBolt ? -1 : 1;
          if (aThunderBolt) return a.sequence - b.sequence;
        }
        if (incomingTornado) {
          const aTornado = isReplaceableTornado(a);
          const bTornado = isReplaceableTornado(b);
          if (aTornado !== bTornado) return aTornado ? -1 : 1;
          if (aTornado) return a.sequence - b.sequence;
        }
        if (!incomingChargingExplosion) return a.priority - b.priority || a.sequence - b.sequence;
        const aDetonation = isDisplaceableExplosionDetonation(a);
        const bDetonation = isDisplaceableExplosionDetonation(b);
        if (aDetonation !== bDetonation) return aDetonation ? -1 : 1;
        return a.priority - b.priority || a.sequence - b.sequence;
      });
    const evictions = [];
    let plannedCount = this._visualRecords.length;
    let plannedUsed = used;
    while (plannedCount + 1 > VFX_LIMITS.maxActiveVisualEffects || plannedUsed + cost > VFX_LIMITS.globalVisualBudget) {
      const victim = ordered.shift();
      if (!victim) return null;
      evictions.push(victim);
      plannedCount -= 1;
      plannedUsed -= victim.cost;
    }

    return evictions;
  }

  _requestVisual(gameplayRecord, type, priority) {
    const cost = VFX_LIMITS.costs[type];
    const evictions = this._planVisualEvictions(gameplayRecord, type, priority);
    if (!evictions) {
      this._visualAllocationRejections += 1;
      return null;
    }

    if (gameplayRecord.type === 'explosion' && gameplayRecord.diagnosticVolleyId) {
      gameplayRecord.diagnosticReplacedVisualIds = evictions.map((victim) => victim.id);
    }
    for (const victim of evictions) this._removeVisual(victim, true, false);
    const visualRecord = {
      id: `visual:${this._spawnSequence++}`,
      type, cost, sequence: this._spawnSequence, priority,
      protectedUntil: type === 'explosion' && priority >= VISUAL_PRIORITIES.explosionDetonation
        ? this._simulationTime + 0.5
        : 0,
      gameplayRecord, effect: null, handle: null, pending: true, updateCount: 0, firstUpdated: false,
      replacedVisualIds: gameplayRecord.diagnosticReplacedVisualIds || [],
    };
    this._visualRecords.push(visualRecord);
    gameplayRecord.visualRecord = visualRecord;
    this._updateAutomaticQuality(0);
    return visualRecord;
  }

  _requestGameplayOnlyExplosionDetonationVisual(record) {
    if (record.cancelled || (record.run && !record.run.active)) return null;
    if (this._detonationVisualRecords.length >= MAX_DETONATION_ONLY_VISUALS) {
      const oldest = [...this._detonationVisualRecords].sort((a, b) => a.sequence - b.sequence)[0];
      if (oldest) this._removeVisual(oldest, true, false);
    }
    if (this._detonationVisualRecords.length >= MAX_DETONATION_ONLY_VISUALS) {
      this._visualAllocationRejections += 1;
      return null;
    }
    const visualRecord = {
      id: `detonation-visual:${this._spawnSequence++}`,
      type: 'explosion', cost: 0, sequence: this._spawnSequence,
      priority: VISUAL_PRIORITIES.explosionDetonation, protectedUntil: 0,
      gameplayRecord: record, effect: null, handle: null, pending: true,
      updateCount: 0, firstUpdated: false, replacedVisualIds: [], detonationOnly: true,
    };
    this._detonationVisualRecords.push(visualRecord);
    record.visualRecord = visualRecord;
    this._recordVfxDebug('visual-admission', visualRecord);
    this._createExplosionVisual(record, visualRecord);
    return visualRecord;
  }

  _allVisualRecords() {
    return [...this._visualRecords, ...this._detonationVisualRecords];
  }

  _onExplosionVisualPhase(visualRecord, phase) {
    if (!this._visualRecords.includes(visualRecord) && !this._detonationVisualRecords.includes(visualRecord)) return;
    this._recordVfxDebug('phase-transition', visualRecord, String(phase));
    if (phase === EMBER_EXPLOSION_PHASES.EXPLODING) {
      visualRecord.priority = VISUAL_PRIORITIES.explosionDetonation;
      visualRecord.protectedUntil = this._simulationTime + 0.5;
    } else if (phase === EMBER_EXPLOSION_PHASES.FADING) {
      visualRecord.priority = VISUAL_PRIORITIES.dissipating;
    }
  }

  _chargingFrameGroupId() {
    const frame = Number.isFinite(this.engine?._frameId) ? this.engine._frameId : this._fallbackFrameId;
    return `engine-frame:${frame}`;
  }

  _startChargingAudio(record, frameGroupId = this._chargingFrameGroupId(), resume = false) {
    if (record.chargeAudioActive || record.detonated || record.cancelled || record.paused || record.chargeDuration <= 0) return;
    const audio = this.engine.audio;
    try {
      if (typeof audio?.startExplosionCharging === 'function') {
        const accepted = resume
          ? audio.resumeExplosionCharging?.(record.id, record.chargeAudioGroupId, frameGroupId)
          : audio.startExplosionCharging(record.id, frameGroupId);
        if (!accepted) return;
        record.chargeAudioGroupId = resume && typeof accepted === 'string' ? accepted : (record.chargeAudioGroupId || frameGroupId);
        record.chargeAudioMode = 'polyphonic';
        record.chargeAudioActive = true;
        return;
      }
      if (this._chargingVisualCount === 0) audio?.playSfx('charging');
      this._chargingVisualCount += 1;
      record.chargeAudioMode = 'legacy';
      record.chargeAudioActive = true;
    } catch {
      // Audio startup is optional and must not interrupt accepted visual admission.
      record.chargeAudioActive = false;
      record.chargeAudioMode = null;
    }
  }

  _stopChargingAudio(record) {
    if (!record?.chargeAudioActive) return;
    record.chargeAudioActive = false;
      if (record.chargeAudioMode === 'polyphonic') {
      try { this.engine.audio?.releaseExplosionCharging?.(record.id); } catch { /* Audio cleanup must not interrupt gameplay. */ }
      return;
    }
    this._chargingVisualCount = Math.max(0, this._chargingVisualCount - 1);
    if (this._chargingVisualCount === 0) {
      try { this.engine.audio?.stopSfx?.('charging'); } catch { /* Audio cleanup must not interrupt gameplay. */ }
    }
  }

  _cancelGameplayRecord(record) {
    if (!record || record.cancelled) return;
    record.cancelled = true;
    this.engine.audio?.releaseLoopingPositionalSound?.(record);
    this._gameplayRecords.delete(record.id);
    this._stopChargingAudio(record);
    if (record.visualRecord) this._removeVisual(record.visualRecord, false, false);
  }

  _completeGameplayRecord(record) {
    record.gameplayFinished = true;
    this._gameplayRecords.delete(record.id);
    this.engine.audio?.releaseLoopingPositionalSound?.(record);
  }

  _detonateExplosion(record) {
    if (record.cancelled || record.detonated) return;
    record.detonated = true;
    record.detonatedAt = this._simulationTime;
    this._recordVfxDebug('detonation-transition', record.visualRecord || { gameplayRecord: record, id: null });
    this._stopChargingAudio(record);
    applyExplosionBlast(this.engine, record.position, record.radius, record.power,
      (body, impulse) => this._notifyHorseReaction(body, impulse, false));
    this.engine.audio?.playSfx('explosion');
    this._completeGameplayRecord(record);
    if (record.visualRecord) {
      record.visualRecord.priority = VISUAL_PRIORITIES.explosionDetonation;
      record.visualRecord.protectedUntil = this._simulationTime + 0.5;
      record.visual?.startDetonation?.();
    } else {
      this._requestGameplayOnlyExplosionDetonationVisual(record);
    }
  }

  _notifyHorseReaction(body, impulse, sustained) {
    const horse = this.engine.studentHorses?.getEntries?.().find(entry =>
      entry.controller?.body === body);
    if (horse) this.engine.audio?.playNPCReactionSound?.(horse.gameObject, horse.root, { sustained, cooldown: 1.25 });
  }

  _updateGameplay(dt) {
    const delta = Math.max(0, Number(dt) || 0);
    for (const record of this._gameplayRecords.values()) {
      if (record.cancelled) continue;
      if (record.run && !record.run.active) { this._cancelGameplayRecord(record); continue; }
      if (record.paused) continue;
      const previousElapsed = record.elapsed;
      record.elapsed += delta;
      if (record.type === 'explosion') {
        record.visual?.setExternalChargeElapsed?.(record.elapsed);
        if (record.elapsed >= record.chargeDuration) this._detonateExplosion(record);
        continue;
      }

      const impactAt = Math.max(0, Number(ThunderBoltDefaults.descendingDuration) || 0);
      const sustainAt = impactAt + Math.max(0.001, Number(ThunderBoltDefaults.initialImpactDuration) || 0.2);
      const sustainEndsAt = sustainAt + record.duration;
      if (!record.initialImpactDone && record.elapsed >= impactAt) {
        record.initialImpactDone = true;
        applyRadialImpact(this.engine, record.position, THUNDERBOLT_IMPACT, record.power,
          (body, impulse) => this._notifyHorseReaction(body, impulse, true));
      }
      if (previousElapsed < sustainEndsAt && record.elapsed > sustainAt) {
        const activeDelta = Math.max(0, Math.min(record.elapsed, sustainEndsAt) - Math.max(previousElapsed, sustainAt));
        record.sustainedElapsed += activeDelta;
        if (record.sustainedElapsed >= THUNDERBOLT_IMPACT.pulseInterval - 1e-9) {
          record.sustainedElapsed = 0;
          applyRadialImpact(this.engine, record.position, THUNDERBOLT_IMPACT, record.power,
            (body, impulse) => this._notifyHorseReaction(body, impulse, true));
        }
      }
      this._updateThunderBoltVisualPriority(record, impactAt, sustainAt, sustainEndsAt);
      if (record.elapsed >= sustainEndsAt) this._completeGameplayRecord(record);
    }
  }

  _updateThunderBoltVisualPriority(record, impactAt, sustainAt, sustainEndsAt) {
    const visualRecord = record.visualRecord;
    if (!visualRecord) return;
    const state = record.visual?.state;
    visualRecord.priority = state === 'DISSIPATING' || state === 'FINISHED'
      ? VISUAL_PRIORITIES.residualSmoke
      : record.elapsed < impactAt ? VISUAL_PRIORITIES.thunderboltGathering
        : record.elapsed < sustainEndsAt ? VISUAL_PRIORITIES.thunderboltSustained
          : VISUAL_PRIORITIES.dissipating;
  }

  _removeVisual(visualRecord, evicted = false, natural = false) {
    const gameplayRecord = visualRecord.gameplayRecord;
    const preserveDetonation = evicted && !visualRecord.detonationOnly
      && visualRecord.type === 'explosion' && gameplayRecord?.detonated && !gameplayRecord.cancelled;
    if (preserveDetonation) {
      this._migrateDetonatingVisual(visualRecord);
      return;
    }
    const records = visualRecord.detonationOnly ? this._detonationVisualRecords : this._visualRecords;
    const index = records.indexOf(visualRecord);
    if (index < 0) return;
    records.splice(index, 1);
    this._recordVfxDebug(evicted ? 'visual-eviction' : 'visual-disposal', visualRecord);
    if (gameplayRecord?.visualRecord === visualRecord) gameplayRecord.visualRecord = null;
    if (gameplayRecord?.visual === visualRecord.effect || gameplayRecord?.visual === visualRecord.handle) gameplayRecord.visual = null;
    if (visualRecord.type === 'explosion' && visualRecord.effect) {
      if (this._vfxDebugEnabled) this._applyVfxDiagnosticIsolation({ ...visualRecord, replacedVisualIds: visualRecord.replacedVisualIds || [] });
      this._refreshDiagnosticVolleyInstance(visualRecord);
      if (natural || evicted) this._retainRenderedExplosionMaterials(visualRecord.effect);
      this._effects.delete(visualRecord.effect);
      visualRecord.effect.releasePooledLight?.();
      if (evicted) this.engine.scene?.remove(visualRecord.effect.object3D);
      if (evicted && this._evictionDisposalMode !== 'none') this._deferExplosionDisposal(visualRecord.effect, this._evictionDisposalMode);
      else try { visualRecord.effect.dispose?.(); } catch { /* already gone */ }
    } else if (visualRecord.type === 'thunderbolt' && visualRecord.handle && !natural) {
      if (evicted) this._thunderBoltSystem?.retainShaderProgramsFor?.(visualRecord.handle);
      visualRecord.handle.stopImmediate?.();
    } else if (visualRecord.type === 'tornado' && visualRecord.effect) {
      this._tornadoPhysics.removeField(visualRecord);
      this._retainTornadoShaderMaterials(visualRecord.effect);
      visualRecord.effect.stopImmediate?.();
    } else if (visualRecord.type === 'tornado') {
      this._tornadoPhysics.removeField(visualRecord);
    }
    if (visualRecord.type === 'tornado' && gameplayRecord) {
      this.engine.audio?.releaseLoopingPositionalSound?.(gameplayRecord);
      gameplayRecord.gameplayFinished = true;
      this._gameplayRecords.delete(gameplayRecord.id);
      gameplayRecord.visual = null;
    }
    visualRecord.effect = null;
    visualRecord.handle = null;
    visualRecord.gameplayRecord = null;
    if (evicted && !visualRecord.detonationOnly) this._visualEvictions += 1;
    this._updateAutomaticQuality(0);
  }

  _migrateDetonatingVisual(visualRecord) {
    const regularIndex = this._visualRecords.indexOf(visualRecord);
    if (regularIndex < 0) return false;
    if (visualRecord.effect?.state === 'FINISHED') {
      this._removeVisual(visualRecord, false, true);
      return false;
    }
    while (this._detonationVisualRecords.length >= MAX_DETONATION_ONLY_VISUALS) {
      const oldest = [...this._detonationVisualRecords].sort((a, b) => a.sequence - b.sequence)[0];
      if (!oldest) break;
      this._removeVisual(oldest, true, false);
    }

    this._visualRecords.splice(regularIndex, 1);
    visualRecord.detonationOnly = true;
    visualRecord.cost = 0;
    visualRecord.priority = VISUAL_PRIORITIES.explosionDetonation;
    visualRecord.migratedExistingDetonation = Boolean(visualRecord.effect);
    this._detonationVisualRecords.push(visualRecord);
    // Keep the live runtime object and its particle/flash/shockwave state intact.
    // Pending records migrate in place too; their async construction observes the new pool role.
    visualRecord.effect?.releasePooledLight?.();
    this._recordVfxDebug('visual-migration', visualRecord);
    this._visualEvictions += 1;
    this._updateAutomaticQuality(0);
    return true;
  }

  update(dt) {
    this._fallbackFrameId += 1;
    const delta = Math.max(0, Number(dt) || 0);
    this._simulationTime += delta;
    for (const record of this._gameplayRecords.values()) {
      if (record.type === 'tornado' || record.type === 'thunderbolt') {
        this.engine.audio?.setLoopingPositionalSound?.(record, record.type, record.position, true, record.paused);
      }
    }
    this._updateGameplay(delta);
    const camera = this.engine.camera;
    const effectsAtFrameStart = [...this._effects];
    const visualRecordsAtFrameStart = this._allVisualRecords();
    for (const effect of effectsAtFrameStart) {
      if (!this._effects.has(effect)) continue;
      const visual = visualRecordsAtFrameStart.find((record) => record.effect === effect);
      if (visual?.gameplayRecord?.paused) continue;
      effect.update(dt, camera);
      if (visual) {
        visual.updateCount += 1;
        if (!visual.firstUpdated) {
          visual.firstUpdated = true;
          this._recordVfxDebug('first-visual-update', visual);
        }
      }
    }
    this._thunderBoltSystem?.update(dt, camera);
    this._tornadoRuntime?.update(delta);
    this._lightManager?.update(dt, camera);
    this._pruneVisualRecords();
    this._updateAutomaticQuality(delta);
    if (this._vfxDebugEnabled) this._maybeCaptureDiagnosticVolleys();
  }

  /** Apply Tornado impulses immediately before PhysicsManager.step(). */
  updatePhysics(dt) {
    this._tornadoPhysics.update(dt);
  }

  setTornadoPhysicsDiagnosticsEnabled(enabled = true) {
    return this._tornadoPhysics.setDiagnosticsEnabled(enabled);
  }

  getTornadoPhysicsDiagnostics() {
    return this._tornadoPhysics.getDiagnostics();
  }

  _qualitySettingsForCurrentTier() {
    return VFX_QUALITY_TIERS[this._qualityOverride
      || (this._adaptiveQualityEnabled ? this._qualityTier : 'FULL')];
  }

  _applyQualityTier(tier) {
    if (!VFX_QUALITY_TIERS[tier] || tier === this._qualityTier) return;
    this._qualityTier = tier;
    const quality = VFX_QUALITY_TIERS[tier];
    this._thunderBoltSystem?.setAdaptiveQuality(quality);
    for (const record of this._visualRecords) {
      if (record.type === 'tornado') this._applyTornadoQuality(record.effect, quality);
      else record.effect?.setAdaptiveQuality?.(quality);
    }
    for (const record of this._detonationVisualRecords) {
      record.effect?.setAdaptiveQuality?.(record.migratedExistingDetonation ? quality : DETONATION_ONLY_QUALITY);
    }
    this._lightManager?.setActiveLimit?.(quality.maxDynamicLights);
  }

  _updateAutomaticQuality(dt) {
    this._pruneVisualRecords();
    if (this._qualityOverride) {
      this._qualityRecoveryElapsed = 0;
      this._applyQualityTier(this._qualityOverride);
      return;
    }
    if (!this._adaptiveQualityEnabled) {
      this._qualityRecoveryElapsed = 0;
      this._applyQualityTier('FULL');
      return;
    }
    const used = this._visualRecords.reduce((total, entry) => total + entry.cost, 0);
    const utilization = used / VFX_LIMITS.globalVisualBudget;
    const desired = utilization >= VFX_QUALITY_THRESHOLDS.minimum
      ? 'MINIMUM'
      : utilization >= VFX_QUALITY_THRESHOLDS.reduced ? 'REDUCED' : 'FULL';
    if (QUALITY_RANK[desired] > QUALITY_RANK[this._qualityTier]) {
      this._qualityRecoveryElapsed = 0;
      this._applyQualityTier(desired);
      return;
    }
    const recoveryReady = this._qualityTier === 'MINIMUM'
      ? utilization <= VFX_QUALITY_THRESHOLDS.minimumRecovery
      : this._qualityTier === 'REDUCED' && utilization <= VFX_QUALITY_THRESHOLDS.fullRecovery;
    if (!recoveryReady || QUALITY_RANK[desired] >= QUALITY_RANK[this._qualityTier]) {
      this._qualityRecoveryElapsed = 0;
      return;
    }
    this._qualityRecoveryElapsed += dt;
    if (this._qualityRecoveryElapsed < VFX_QUALITY_THRESHOLDS.recoverySeconds) return;
    this._qualityRecoveryElapsed = 0;
    this._applyQualityTier(desired);
  }

  setAdaptiveQualityEnabled(enabled) {
    this._adaptiveQualityEnabled = Boolean(enabled);
    this._qualityRecoveryElapsed = 0;
    this._updateAutomaticQuality(0);
    return this._adaptiveQualityEnabled;
  }

  setQualityOverride(tier) {
    if (tier == null || tier === '') this._qualityOverride = null;
    else {
      const normalized = String(tier).toUpperCase();
      if (!VFX_QUALITY_TIERS[normalized]) throw new RangeError('VFX quality override must be FULL, REDUCED, MINIMUM, or null.');
      this._qualityOverride = normalized;
    }
    this._qualityRecoveryElapsed = 0;
    this._updateAutomaticQuality(0);
    return this._qualityOverride;
  }

  getVFXBudgetStatus() {
    this._pruneVisualRecords();
    const performance = this._thunderBoltSystem?.getPerformanceStatus?.() ?? {};
    const gameplay = [...this._gameplayRecords.values()];
    const visualBudgetUsed = this._visualRecords.reduce((total, entry) => total + entry.cost, 0);
    const gameplayExplosions = gameplay.filter((entry) => entry.type === 'explosion');
    const gameplayThunderBolts = gameplay.filter((entry) => entry.type === 'thunderbolt');
    const visuals = this._visualRecords;
    const detonationVisuals = this._detonationVisualRecords;
    const tornadoVisuals = visuals.filter((entry) => entry.type === 'tornado');
    const attachedVisibleTornadoCount = tornadoVisuals.filter((entry) => entry.effect?.object3D?.parent === this.engine.scene && entry.effect.object3D.visible).length;
    const explosionVisuals = visuals.filter((entry) => entry.type === 'explosion' && entry.effect);
    const pendingVisualCount = visuals.filter((entry) => entry.pending).length;
    const visualCount = (type) => visuals.filter((entry) => entry.type === type).length;
    const explosionEmbers = explosionVisuals.reduce((sum, entry) => sum + entry.effect.embers.state.activeCount, 0);
    return {
      activeGameplayEffectCount: this._gameplayRecords.size,
      maximumGameplayCapacity: VFX_LIMITS.maxActiveGameplayEffects,
      activeExplosionGameplayCount: gameplayExplosions.length,
      activeThunderBoltGameplayCount: gameplayThunderBolts.length,
      gameplayOnlyExplosionCount: gameplayExplosions.filter((entry) => !entry.visualRecord).length,
      gameplayOnlyThunderBoltCount: gameplayThunderBolts.filter((entry) => !entry.visualRecord).length,
      activeVisualEffectCount: visuals.length,
      activeDetonationOnlyVisualCount: detonationVisuals.length,
      maximumDetonationOnlyVisualCount: MAX_DETONATION_ONLY_VISUALS,
      pendingDetonationOnlyVisualCount: detonationVisuals.filter((entry) => entry.pending).length,
      totalExplosionVisualInstanceCount: visuals.filter((entry) => entry.type === 'explosion').length + detonationVisuals.length,
      activeExplosionVisualCount: visualCount('explosion'),
      activeChargingExplosionVisualCount: visuals.filter((entry) => entry.type === 'explosion' && entry.priority === VISUAL_PRIORITIES.explosionCharging).length,
      activeDetonationExplosionVisualCount: visuals.filter((entry) => entry.type === 'explosion' && entry.priority >= VISUAL_PRIORITIES.explosionDetonation).length,
      totalDetonationExplosionVisualCount: visuals.filter((entry) => entry.type === 'explosion' && entry.priority >= VISUAL_PRIORITIES.explosionDetonation).length + detonationVisuals.length,
      pendingVisualInitializationCount: pendingVisualCount,
      activeThunderBoltVisualCount: visualCount('thunderbolt'),
      activeTornadoVisualCount: tornadoVisuals.length,
      activeTornadoRuntimeInstanceCount: this._tornadoRuntime?.getActiveCount?.() ?? tornadoVisuals.filter((entry) => entry.effect).length,
      attachedVisibleTornadoCount,
      visualBudgetUsed,
      maximumVisualBudget: VFX_LIMITS.globalVisualBudget,
      maximumVisualEffectCount: VFX_LIMITS.maxActiveVisualEffects,
      currentQualityTier: this._qualityTier,
      adaptiveQualityEnabled: this._adaptiveQualityEnabled,
      qualityOverride: this._qualityOverride,
      acceptedRequests: this._acceptedSpawnCount,
      rateLimitedRequests: this._rateLimitedRejections,
      gameplayCapacityRejections: this._gameplayCapacityRejections,
      visualAllocationRejections: this._visualAllocationRejections,
      visualInitializationFailures: this._visualInitializationFailures,
      visualEvictionCount: this._visualEvictions,
      activeExplosionEmbers: explosionEmbers,
      activeExplosionCoreSparks: explosionVisuals.reduce((sum, entry) => sum + countActive(entry.effect.core._sparkAlive), 0),
      activeExplosionBurstSparks: explosionVisuals.reduce((sum, entry) => sum + countActive(entry.effect.sparks.alive), 0),
      activeExplosionSmokeParticles: explosionVisuals.reduce((sum, entry) => sum + countActive(entry.effect.smoke.alive), 0),
      illuminatedVfxPointLights: this._lightManager?.diagnostics?.().nonzeroLights ?? 0,
      retainedExplosionMaterialCount: this._retainedExplosionMaterials.length,
      retainedExplosionShaderVariantCount: this._retainedExplosionShaderVariants.size,
      maximumRetainedExplosionShaderMaterialCount: MAX_RETAINED_EXPLOSION_SHADER_MATERIALS,
      maximumRetainedExplosionShaderVariantCount: MAX_RETAINED_EXPLOSION_SHADER_VARIANTS,
      rendererShaderProgramCount: this._rendererShaderProgramCount(),
      retainedThunderBoltMaterialCount: this._thunderBoltSystem?._retainedMaterials?.length ?? 0,
      explosionTextureCacheLoaded: Boolean(this._explosionTextures),
      explosionTextureCacheStatus: this._explosionTextureStatus,
      activeThunderBoltSmokeParticles: performance.activeSmokeParticles ?? 0,
      activeThunderBoltDecorativeParticles: performance.activeDecorativeParticles ?? 0,
      activeThunderBoltBranches: performance.activeLightningBranches ?? 0,
      activeThunderBoltGroundArcs: performance.activeGroundArcs ?? 0,
    };
  }

  setVfxDebugEnabled(enabled) {
    this._vfxDebugEnabled = Boolean(enabled);
    if (!this._vfxDebugEnabled) this._vfxDebugHistory.length = 0;
    return this._vfxDebugEnabled;
  }

  getVfxDebugSnapshot() {
    const status = this.getVFXBudgetStatus();
    const instances = [];
    for (const visual of this._visualRecords) {
      if (visual.type !== 'explosion' || !visual.effect) continue;
      const effect = visual.effect;
      const core = effect.core;
      const world = new THREE.Vector3();
      effect.object3D.getWorldPosition(world);
      const materials = [];
      effect.object3D.traverse((object) => {
        if (!object.isMesh) return;
        const list = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of list) if (material && !materials.includes(material)) materials.push(material);
      });
      instances.push({
        gameplayId: visual.gameplayRecord?.id ?? null,
        visualId: visual.id,
        volleyId: visual.gameplayRecord?.diagnosticVolleyId ?? null,
        phase: effect.phase ?? effect.state,
        gameplayElapsed: visual.gameplayRecord?.elapsed ?? null,
        visualElapsed: effect._chargeTime ?? null,
        attached: effect.object3D.parent === this.engine.scene,
        parentVisible: effect.object3D.parent?.visible ?? null,
        rootVisible: effect.object3D.visible,
        coreVisible: Boolean(core?.group?.visible),
        coreScale: core?.inner?.scale?.x ?? null,
        coreOpacity: core?.innerMat?.opacity ?? core?.shellMat?.uniforms?.uOpacity?.value ?? null,
        activeEmbers: effect.embers?.state?.activeCount ?? null,
        updates: visual.updateCount,
        worldPosition: [world.x, world.y, world.z],
        geometryCount: materials.length ? (() => { let count = 0; effect.object3D.traverse((o) => { if (o.isMesh && o.geometry) count += 1; }); return count; })() : 0,
        materialCount: materials.length,
        materialValid: materials.length > 0 && materials.every((material) => material.visible !== false),
        emberRendererVisible: Boolean(effect.billboards?.instanced?.visible),
        emberRendererCount: effect.billboards?.instanced?.count ?? null,
        renderSubmissions: structuredCloneSafe(visual.renderDiagnostics?.submissions || {}),
        renderBuffers: this._captureExplosionBuffers(effect),
        renderState: this._captureExplosionRenderState(effect),
        energy: { arrived: effect.embers?.state?.arrivedCount ?? null, energy01: core?.energy01 ?? null, maxEnergy: core?.maxEnergy ?? null, reveal: effect._coreReveal?.() ?? null, thresholds: { coreVisible: core?.group?.visible ?? null, coreScale: core?.inner?.scale?.toArray?.() ?? null } },
        resourceIds: [...(visual.resourceDiagnosticIds || [])],
      });
    }
    return {
      ...status,
      chargingVisualSceneAttachmentCount: instances.filter((item) => item.phase === 'converging' || item.phase === 'charging').filter((item) => item.attached).length,
      chargingVisualsReceivingUpdates: instances.filter((item) => item.phase === 'converging' || item.phase === 'charging').filter((item) => item.updates > 0).length,
      chargingVisualsWithVisibleCores: instances.filter((item) => item.phase === 'converging' || item.phase === 'charging').filter((item) => item.coreVisible).length,
      activeConvergenceEmbers: instances.filter((item) => item.phase === 'converging' || item.phase === 'charging').reduce((sum, item) => sum + (item.activeEmbers || 0), 0),
      instances,
      events: [...this._vfxDebugHistory],
      comparison: this.getVFXDiagnosticComparison(),
    };
  }

  getVFXDiagnosticComparison() {
    const initial = this._vfxDebugComparison.initialVolley;
    const replacement = this._vfxDebugComparison.replacementVolley;
    const initialIds = collectVolleyIds(initial);
    const replacementIds = collectVolleyIds(replacement);
    const distinctVolleyIds = Boolean(initial?.volleyId && replacement?.volleyId && initial.volleyId !== replacement.volleyId);
    const distinctGameplayIds = Boolean(initialIds.gameplayIds.length && replacementIds.gameplayIds.length && !overlaps(initialIds.gameplayIds, replacementIds.gameplayIds));
    const distinctVisualIds = Boolean(initialIds.visualIds.length && replacementIds.visualIds.length && !overlaps(initialIds.visualIds, replacementIds.visualIds));
    const initialSnapshotCaptured = Boolean(initial?.instances?.length);
    const replacementSnapshotCaptured = Boolean(replacement?.instances?.length);
    const replacementEvictedInitialVisuals = Boolean(initialSnapshotCaptured && replacementSnapshotCaptured && overlaps(initialIds.visualIds, replacement.replacedVisualIds || []));
    const comparisonValid = initialSnapshotCaptured && replacementSnapshotCaptured && distinctVolleyIds && distinctGameplayIds && distinctVisualIds && replacementEvictedInitialVisuals;
    let invalidReason = null;
    if (!initialSnapshotCaptured) invalidReason = 'initial-snapshot-missing';
    else if (!replacementSnapshotCaptured) invalidReason = 'replacement-snapshot-missing';
    else if (!distinctVolleyIds) invalidReason = 'volley-ids-not-distinct';
    else if (!distinctGameplayIds) invalidReason = 'gameplay-ids-overlap-or-missing';
    else if (!distinctVisualIds) invalidReason = 'visual-ids-overlap-or-missing';
    else if (!replacementEvictedInitialVisuals) invalidReason = 'replacement-did-not-evict-initial-visuals';
    return structuredCloneSafe({ ...this._vfxDebugComparison,
      distinctVolleyIds, distinctGameplayIds, distinctVisualIds, replacementEvictedInitialVisuals,
      initialSnapshotCaptured, replacementSnapshotCaptured, comparisonValid, invalidReason,
      validation: { distinctVolleyIds, distinctGameplayIds, distinctVisualIds, replacementEvictedInitialVisuals, initialSnapshotCaptured, replacementSnapshotCaptured, comparisonValid, invalidReason },
      renderSubmissionComparison: compareVolleyField(this._vfxDebugComparison.initialVolley, this._vfxDebugComparison.replacementVolley, 'renderSubmissions'),
      particleBufferComparison: compareVolleyField(this._vfxDebugComparison.initialVolley, this._vfxDebugComparison.replacementVolley, 'renderBuffers'),
      boundingVolumeComparison: compareVolleyField(this._vfxDebugComparison.initialVolley, this._vfxDebugComparison.replacementVolley, 'renderState'),
      coreEnergyComparison: compareVolleyField(this._vfxDebugComparison.initialVolley, this._vfxDebugComparison.replacementVolley, 'energy'),
      shaderRetention: { count: this._retainedExplosionMaterials.length, maximum: MAX_RETAINED_EXPLOSION_SHADER_MATERIALS, shaderVariantCount: this._retainedExplosionShaderVariants.size, maximumShaderVariants: MAX_RETAINED_EXPLOSION_SHADER_VARIANTS, variants: [...this._retainedExplosionShaderVariants], ids: this._retainedExplosionMaterials.map((entry) => entry.material.uuid || entry.diagnosticId || null), retainedAfterRenderedNaturalCompletionOrEviction: true, rendererProgramCount: this._rendererShaderProgramCount() },
      sharedTextures: this._getExplosionTextureDiagnostics(),
      activeIsolationOverride: this._vfxIsolationOverride,
    });
  }

  _getExplosionTextureDiagnostics() {
    const references = new Map();
    const activeTextures = new Map();
    for (const visual of this._visualRecords) {
      if (visual.type !== 'explosion' || !visual.effect) continue;
      visual.effect.object3D.traverse((object) => {
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) {
          const textures = [material?.map, ...Object.values(material?.uniforms || {}).map((uniform) => uniform?.value)].filter((texture) => texture?.isTexture);
          for (const texture of new Set(textures)) { references.set(texture.uuid, (references.get(texture.uuid) || 0) + 1); activeTextures.set(texture.uuid, texture); }
        }
      });
    }
    return { cacheStatus: this._explosionTextureStatus, cacheLoaded: Boolean(this._explosionTextures), entries: Object.entries(this._explosionTextures || {}).map(([key, texture]) => ({ key, ...textureDiagnostic(texture), activeMaterialReferences: references.get(texture.uuid) || 0 })), activeUncachedTextures: [...activeTextures.values()].filter((texture) => !Object.values(this._explosionTextures || {}).includes(texture)).map((texture) => ({ ...textureDiagnostic(texture), activeMaterialReferences: references.get(texture.uuid) || 0 })) };
  }

  getVFXDiagnosticSummary() {
    const report = this.getVFXDiagnosticComparison();
    const summarizeVolley = (volley) => {
      if (!volley) return null;
      const instances = volley.instances || [];
      const ranges = (values) => values.length ? { min: Math.min(...values), max: Math.max(...values) } : null;
      const particleSamples = instances.flatMap((item) => item.renderBuffers?.particleSamples || []);
      const finiteFields = particleSamples.flatMap((p) => [p.scale, p.opacity, p.brightness]).filter(Number.isFinite);
      return {
        volleyId: volley.volleyId, replacedVisualIds: volley.replacedVisualIds || [], capturedAt: volley.capturedAt, qualityTier: volley.qualityTier,
        activeVisualCount: volley.instances.length,
        instances: instances.map((item) => ({ gameplayId: item.gameplayId, visualId: item.visualId, gameplayElapsed: item.gameplayElapsed, visualElapsed: item.visualElapsed, qualityTier: volley.qualityTier, renderSubmissions: item.renderSubmissions, simulationParticleCount: item.renderBuffers?.simulationParticleCount, meshInstanceCount: item.renderBuffers?.meshInstanceCount, sampleCount: item.renderBuffers?.particleSamples?.length || 0, visible: item.rootVisible && item.emberRendererVisible, parentVisible: item.parentVisible, attached: item.attached, coreEnergy: item.energy?.energy01, coreArrivals: item.energy?.arrived })),
        particleRanges: { scale: ranges(particleSamples.map((p) => p.scale).filter(Number.isFinite)), opacity: ranges(particleSamples.map((p) => p.opacity).filter(Number.isFinite)), brightness: ranges(particleSamples.map((p) => p.brightness).filter(Number.isFinite)), invalidSampleCount: particleSamples.filter((p) => ![p.scale, p.opacity, p.brightness, ...p.position, ...p.color].every(Number.isFinite)).length, sampleValueCount: finiteFields.length },
      };
    };
    const disposalCounts = {};
    for (const event of report.resourceEvents) {
      const key = `${event.event}:${event.kind || 'aggregate'}`;
      disposalCounts[key] = (disposalCounts[key] || 0) + 1;
    }
    const summary = { ...report.validation, validation: report.validation, initialVolley: summarizeVolley(report.initialVolley), replacementVolley: summarizeVolley(report.replacementVolley), sharedTextures: report.sharedTextures, activeIsolationOverride: report.activeIsolationOverride, isolationResults: report.isolationResults, resourceDisposalCounts: disposalCounts, resourceEventSamples: report.resourceEvents.slice(-20), detectedDifferences: report.comparisonValid ? report.coreEnergyComparison : [], inconsistencies: report.inconsistencies, shaderRetention: report.shaderRetention };
    return structuredCloneSafe(summary);
  }

  _recordVfxDebug(event, visualRecord, detail = null) {
    if (!this._vfxDebugEnabled) return;
    this._vfxDebugHistory.push({
      timestamp: new Date().toISOString(),
      simulationTime: this._simulationTime,
      event,
      gameplayId: visualRecord.gameplayRecord?.id ?? null,
      visualId: visualRecord.id,
      detail,
    });
    if (event === 'visual-eviction' || event === 'visual-disposal') {
      const effect = visualRecord.effect;
      if (effect) this._vfxDebugComparison.resourceEvents.push({ event, visualId: visualRecord.id, resources: collectResourceIds(effect), simulationTime: this._simulationTime });
      if (this._vfxDebugComparison.resourceEvents.length > 100) this._vfxDebugComparison.resourceEvents.shift();
    }
    if (this._vfxDebugHistory.length > 100) this._vfxDebugHistory.splice(0, this._vfxDebugHistory.length - 100);
  }

  _instrumentExplosionRender(effect, visualRecord) {
    const watched = new Set();
    effect.object3D.traverse((object) => {
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      const resources = [object, object.geometry, ...Object.values(object.geometry?.attributes || {}), object.instanceMatrix, object.instanceColor, ...materials, ...materials.flatMap((material) => [material?.map, ...Object.values(material?.uniforms || {}).map((uniform) => uniform?.value)]).filter((resource) => resource?.isTexture)];
      for (const resource of resources) {
        if (!resource || watched.has(resource)) continue;
        watched.add(resource);
        resource.addEventListener?.('dispose', () => {
          if (resource.userData) resource.userData.vfxDiagnosticDisposed = true;
          this._vfxDebugComparison.resourceEvents.push({ event: 'resource-disposed', visualId: visualRecord.id, kind: resource.isMaterial ? 'material' : resource.isBufferGeometry ? 'geometry' : resource.isTexture ? 'texture' : 'resource', resourceId: resource.uuid || null, simulationTime: this._simulationTime });
          if (this._vfxDebugComparison.resourceEvents.length > 100) this._vfxDebugComparison.resourceEvents.shift();
        });
      }
    });
    const targets = [['embers', effect.billboards?.instanced], ['trails', effect.trails?.mesh], ['core', effect.core?.inner], ['coreSparks', effect.core?.sparks]];
    for (const [name, object] of targets) {
      if (!object) continue;
      const prior = object.onBeforeRender;
      const priorAfter = object.onAfterRender;
      object.onBeforeRender = (renderer, scene, camera, ...args) => {
        const pass = camera === this.engine.camera ? 'mainCamera' : 'auxiliary';
        const counts = visualRecord.renderDiagnostics.submissions[name] ||= { total: 0, mainCamera: 0, auxiliary: 0 };
        counts.total += 1; counts[pass] += 1;
        if (prior) prior.apply(object, [renderer, scene, camera, ...args]);
      };
      object.onAfterRender = (renderer, scene, camera, ...args) => {
        if (camera === this.engine.camera) visualRecord.firstCompletedRender = true;
        if (priorAfter) priorAfter.apply(object, [renderer, scene, camera, ...args]);
      };
    }
  }

  _captureExplosionBuffers(effect) {
    const state = effect.embers?.state;
    const instanced = effect.billboards?.instanced;
    const attributes = instanced?.geometry?.attributes || {};
    const matrix = instanced?.instanceMatrix;
    const color = instanced?.instanceColor;
    const samples = [];
    const particleSamples = [];
    for (let i = 0; i < (state?.count || 0) && particleSamples.length < 3; i++) {
      if (state.alive[i] <= 0) continue;
      const offset = i * 3;
      particleSamples.push({ index: i, position: Array.from(state.position.slice(offset, offset + 3)), scale: state.size[i], color: Array.from(state.color.slice(offset, offset + 3)), brightness: state.brightness[i], opacity: state.alive[i] });
    }
    for (let i = 0; i < Math.min(3, instanced?.count || 0); i++) {
      const values = Array.from(matrix.array.slice(i * 16, i * 16 + 16));
      samples.push({ matrix: values, position: [values[12], values[13], values[14]], scale: [Math.hypot(values[0], values[1], values[2]), Math.hypot(values[4], values[5], values[6]), Math.hypot(values[8], values[9], values[10])], color: color ? Array.from(color.array.slice(i * 3, i * 3 + 3)) : null });
    }
    const finite = samples.every((sample) => [...sample.matrix, ...(sample.color || [])].every(Number.isFinite));
    return { simulationParticleCount: state?.activeCount ?? null, meshInstanceCount: instanced?.count ?? null, capacity: instanced?.instanceMatrix?.count ?? null, samples, particleSamples, finite: finite && particleSamples.flatMap((p) => [...p.position, p.scale, ...p.color, p.brightness, p.opacity]).every(Number.isFinite), zeroScaleSamples: samples.filter((s) => s.scale.every((v) => v === 0)).length, matrixAttribute: attributeDiagnostic(matrix), colorAttribute: attributeDiagnostic(color), drawRange: instanced?.geometry ? { start: instanced.geometry.drawRange.start, count: instanced.geometry.drawRange.count, instanceCount: instanced.geometry.instanceCount } : null, material: materialDiagnostic(instanced?.material) };
  }

  _captureExplosionRenderState(effect) {
    const meshes = [];
    effect.object3D.updateWorldMatrix(true, true);
    effect.object3D.traverse((object) => {
      if (!object.isMesh) return;
      const sphere = object.geometry?.boundingSphere?.clone?.();
      if (sphere) sphere.applyMatrix4(object.matrixWorld);
      const box = object.geometry?.boundingBox?.clone?.();
      if (box) box.applyMatrix4(object.matrixWorld);
      const position = new THREE.Vector3(), scale = new THREE.Vector3(); object.getWorldPosition(position); object.getWorldScale(scale);
      meshes.push({ name: object.name, uuid: object.uuid, visible: object.visible, parentVisible: object.parent?.visible ?? null, frustumCulled: object.frustumCulled, layers: object.layers.mask, cameraLayers: this.engine.camera?.layers?.mask ?? null, material: materialDiagnostic(object.material), worldPosition: position.toArray(), worldScale: scale.toArray(), matrixWorld: object.matrixWorld.toArray(), renderOrder: object.renderOrder, boundsSphere: sphere ? { center: sphere.center.toArray(), radius: sphere.radius } : null, boundsBox: box ? { min: box.min.toArray(), max: box.max.toArray() } : null });
    });
    return { meshes };
  }

  _captureDiagnosticVolley(visuals, volleyId) {
    const instances = visuals.map((visual) => {
      const row = this.getVfxDebugSnapshot().instances.find((item) => item.visualId === visual.id);
      return row || null;
    }).filter(Boolean);
    for (const item of instances) {
      if (item.renderBuffers && item.renderBuffers.simulationParticleCount !== item.renderBuffers.meshInstanceCount) this._vfxDebugComparison.inconsistencies.push({ volleyId, visualId: item.visualId, issue: 'simulation-render-instance-count-mismatch', simulation: item.renderBuffers.simulationParticleCount, rendered: item.renderBuffers.meshInstanceCount });
      if (item.renderBuffers?.finite === false) this._vfxDebugComparison.inconsistencies.push({ volleyId, visualId: item.visualId, issue: 'non-finite-render-buffer-sample' });
    }
    return { volleyId, capturedAt: this._simulationTime, qualityTier: this._qualityTier, replacedVisualIds: [...new Set(visuals.flatMap((visual) => visual.replacedVisualIds || []))], instances };
  }

  _refreshDiagnosticVolleyInstance(visual) {
    if (!visual.effect || !visual.gameplayRecord?.diagnosticVolleyId) return;
    const slot = visual.gameplayRecord.diagnosticVolleyId === this._vfxDebugComparison.initialVolley?.volleyId ? 'initialVolley'
      : visual.gameplayRecord.diagnosticVolleyId === this._vfxDebugComparison.replacementVolley?.volleyId ? 'replacementVolley' : null;
    if (!slot) return;
    const saved = this._vfxDebugComparison[slot].instances.find((item) => item.visualId === visual.id);
    if (!saved) return;
    const current = this.getVfxDebugSnapshot().instances.find((item) => item.visualId === visual.id);
    if (current) Object.assign(saved, current);
  }

  _maybeCaptureDiagnosticVolleys() {
    if (!this._vfxDebugEnabled) return;
    const groups = new Map();
    for (const visual of this._visualRecords) {
      if (visual.type !== 'explosion' || !visual.effect || !visual.gameplayRecord?.diagnosticVolleyId) continue;
      const id = visual.gameplayRecord.diagnosticVolleyId;
      if (!groups.has(id)) groups.set(id, []); groups.get(id).push(visual);
    }
    const initialId = this._vfxInitialDiagnosticVolleyId;
    const initialVisuals = groups.get(initialId) || [];
    if (initialVisuals.length && initialVisuals.some((visual) => visual.firstCompletedRender)) {
      const chargeAge = Math.max(...initialVisuals.map((visual) => visual.gameplayRecord.elapsed));
      if (!this._vfxDebugComparison.initialVolley || chargeAge < 1.4) {
        this._vfxDebugComparison.initialVolley = this._captureDiagnosticVolley(initialVisuals, initialId);
      }
    }
    for (const [id, visuals] of groups) {
      if (id === initialId) continue;
      const ready = visuals.filter((visual) => visual.gameplayRecord.elapsed >= 1.3 && visual.gameplayRecord.elapsed <= 1.7);
      if (!ready.length || !this._vfxDebugComparison.initialVolley) continue;
      const initial = this._vfxDebugComparison.initialVolley;
      if (id === initial.volleyId || this._vfxDebugComparison.replacementVolley) continue;
      const initialIds = collectVolleyIds(initial);
      const candidate = this._captureDiagnosticVolley(ready, id);
      const candidateIds = collectVolleyIds(candidate);
      if (!candidate.replacedVisualIds.some((visualId) => initialIds.visualIds.includes(visualId)) || overlaps(initialIds.gameplayIds, candidateIds.gameplayIds) || overlaps(initialIds.visualIds, candidateIds.visualIds)) continue;
      this._vfxDebugComparison.replacementVolley = candidate;
    }
  }

  _pruneVisualRecords() {
    if (this._pruningVisualRecords) return;
    this._pruningVisualRecords = true;
    try {
      for (const visual of [...this._visualRecords].reverse()) {
        if (!this._visualRecords.includes(visual)) continue;
        if (visual.type === 'thunderbolt' && visual.handle?.isFinished?.()) this._removeVisual(visual, false, true);
        if (visual.type === 'tornado' && visual.effect?.isFinished?.()) this._removeVisual(visual, false, true);
      }
    } finally {
      this._pruningVisualRecords = false;
    }
  }

  clear() {
    for (const record of [...this._gameplayRecords.values()]) this._cancelGameplayRecord(record);
    for (const visual of [...this._visualRecords]) this._removeVisual(visual, false, false);
    for (const visual of [...this._detonationVisualRecords]) this._removeVisual(visual, false, false);
    for (const effect of [...this._effects]) {
      this._disposeEffect(effect);
    }
    this._disposeDeferredEvictionEffects();
    this._tornadoPhysics.clear();
    this._releaseRetainedExplosionMaterials();
    this._releaseTornadoShaderMaterials();
    this._tornadoRuntime?.stopAllImmediate?.();
    this._thunderBoltSystem?.clear();
    this._gameplayRecords.clear();
    this._visualRecords.length = 0;
    this._detonationVisualRecords.length = 0;
    this._chargingVisualCount = 0;
    this._spawnTimes.length = 0;
    this._fallbackFrameId = 0;
    this._simulationTime = 0;
    this._qualityRecoveryElapsed = 0;
    this._qualityTier = this._qualityOverride || 'FULL';
    this._acceptedSpawnCount = 0;
    this._rejectedSpawnCount = 0;
    this._gameplayCapacityRejections = 0;
    this._rateLimitedRejections = 0;
    this._visualAllocationRejections = 0;
    this._visualInitializationFailures = 0;
    this._visualEvictions = 0;
    this._thunderBoltSystem?.setAdaptiveQuality(this._qualitySettingsForCurrentTier());
    this._lightManager?.setActiveLimit?.(this._qualitySettingsForCurrentTier().maxDynamicLights);
  }

  _disposeEffect(effect) {
    this._effects.delete(effect);
    try { effect.dispose(); } catch { /* already gone */ }
  }

  _deferExplosionDisposal(effect, mode = 'all') {
    const deferred = deferExplosionResources(effect, mode);
    if (!deferred) return;
    this._deferredEvictionDisposals.push(deferred);
    while (this._deferredEvictionDisposals.length > MAX_DEFERRED_EVICTION_DISPOSALS) {
      const oldest = this._deferredEvictionDisposals.shift();
      try { oldest.dispose(); } catch { /* already gone */ }
    }
  }

  _disposeDeferredEvictionEffects() {
    for (const effect of this._deferredEvictionDisposals.splice(0)) {
      try { effect.dispose(); } catch { /* already gone */ }
    }
  }

  _retainTornadoShaderMaterials(effect) {
    const renderer = this.engine.renderer?.renderer || this.engine.renderer;
    if (!renderer?.properties?.get || !effect?.object3D?.traverse) return;
    for (const material of new Set(collectMaterials(effect.object3D))) {
      if (!material.isShaderMaterial || this._retainedTornadoShaderMaterials.some((entry) => entry.material === material)) continue;
      let programs;
      try { programs = renderer.properties.get(material)?.programs; } catch { continue; }
      if (!(programs instanceof Map) || programs.size === 0) continue;
      // One representative shader material retains the production funnel program across evictions.
      if (this._retainedTornadoShaderMaterials.length >= 2) break;
      const dispose = material.dispose;
      const hadOwnDispose = Object.prototype.hasOwnProperty.call(material, 'dispose');
      material.dispose = () => {};
      this._retainedTornadoShaderMaterials.push({ material, dispose, hadOwnDispose });
    }
  }

  _releaseTornadoShaderMaterials() {
    for (const entry of this._retainedTornadoShaderMaterials.splice(0)) {
      entry.hadOwnDispose ? entry.material.dispose = entry.dispose : delete entry.material.dispose;
      try { entry.dispose.call(entry.material); } catch { /* already released */ }
    }
  }

  _rendererShaderProgramCount() {
    const renderer = this.engine.renderer?.renderer || this.engine.renderer;
    return Array.isArray(renderer?.info?.programs) ? renderer.info.programs.length : null;
  }

  _retainRenderedExplosionMaterials(effect) {
    const renderer = this.engine.renderer?.renderer || this.engine.renderer;
    if (!renderer?.properties?.get || !effect?.object3D?.traverse) return;

    const materials = new Set();
    effect.object3D.traverse((object) => {
      if (object.material) for (const material of Array.isArray(object.material) ? object.material : [object.material]) if (material) materials.add(material);
    });
    const candidates = [];
    for (const material of materials) {
      let programs;
      try { programs = renderer.properties.get(material)?.programs; } catch { continue; }
      if (!(programs instanceof Map) || programs.size === 0) continue;
      const variants = new Map();
      for (const [cacheKey, program] of programs) {
        if (!program) continue;
        variants.set(String(program.cacheKey || cacheKey), program);
      }
      if (variants.size) candidates.push({ material, variants });
    }

    while (this._retainedExplosionMaterials.length < MAX_RETAINED_EXPLOSION_SHADER_MATERIALS) {
      let best = null;
      let bestCoverage = 0;
      for (const candidate of candidates) {
        if (this._retainedExplosionMaterials.some((entry) => entry.material === candidate.material)) continue;
        let coverage = 0;
        for (const key of candidate.variants.keys()) if (!this._retainedExplosionShaderVariants.has(key)) coverage += 1;
        if (this._retainedExplosionShaderVariants.size + coverage > MAX_RETAINED_EXPLOSION_SHADER_VARIANTS) continue;
        if (coverage > bestCoverage) { best = candidate; bestCoverage = coverage; }
      }
      if (!best) break;
      const material = best.material;
      const dispose = material.dispose;
      const hadOwnDispose = Object.prototype.hasOwnProperty.call(material, 'dispose');
      material.dispose = () => {};
      const variants = [...best.variants.keys()];
      this._retainedExplosionMaterials.push({ material, dispose, hadOwnDispose, variants, diagnosticId: material.uuid || `explosion-material:${this._retainedExplosionMaterials.length}` });
      for (const key of variants) this._retainedExplosionShaderVariants.add(key);
    }
  }

  _releaseRetainedExplosionMaterials() {
    for (const entry of this._retainedExplosionMaterials.splice(0)) {
      entry.hadOwnDispose ? entry.material.dispose = entry.dispose : delete entry.material.dispose;
      try { entry.dispose.call(entry.material); } catch { /* already released */ }
    }
    this._retainedExplosionShaderVariants.clear();
  }

}

function parseEvictionDisposalMode(value) {
  if (value === '1') return 'all';
  return ['geometry', 'instance', 'material'].includes(value) ? value : 'none';
}

function deferExplosionResources(effect, mode) {
  const deferredCalls = [];
  const restorers = [];
  const deferMethod = (resource, method) => {
    if (!resource || typeof resource[method] !== 'function') return;
    const hadOwnMethod = Object.prototype.hasOwnProperty.call(resource, method);
    const original = resource[method];
    resource[method] = function (...args) { deferredCalls.push(() => original.apply(this, args)); };
    restorers.push(() => {
      if (hadOwnMethod) resource[method] = original;
      else delete resource[method];
    });
  };
  const objects = [];
  effect.object3D?.traverse((object) => objects.push(object));
  if (mode === 'all' || mode === 'geometry') {
    for (const object of objects) deferMethod(object.geometry, 'dispose');
  }
  if (mode === 'all' || mode === 'material') {
    const materials = new Set();
    for (const object of objects) {
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) if (material) materials.add(material);
    }
    for (const material of materials) deferMethod(material, 'dispose');
  }
  if (mode === 'all' || mode === 'instance') {
    for (const object of objects) if (object.isInstancedMesh) deferMethod(object, 'dispose');
  }
  try { effect.dispose?.(); } catch { /* partially disposed effect */ }
  for (let index = restorers.length - 1; index >= 0; index -= 1) restorers[index]();
  if (!deferredCalls.length) return null;
  let disposed = false;
  return {
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const dispose of deferredCalls.splice(0)) {
        try { dispose(); } catch { /* already gone */ }
      }
    },
  };
}

function structuredCloneSafe(value) {
  return JSON.parse(JSON.stringify(value));
}

function compareVolleyField(first, second, field) {
  if (!first || !second) return { available: false };
  return { available: true, initial: first.instances.map((item) => ({ visualId: item.visualId, value: item[field] })), replacement: second.instances.map((item) => ({ visualId: item.visualId, value: item[field] })) };
}

function collectVolleyIds(volley) {
  const instances = volley?.instances || [];
  return { gameplayIds: [...new Set(instances.map((item) => item.gameplayId).filter(Boolean))], visualIds: [...new Set(instances.map((item) => item.visualId).filter(Boolean))] };
}

function overlaps(first, second) {
  const values = new Set(first);
  return second.some((value) => values.has(value));
}

function attributeDiagnostic(attribute) {
  if (!attribute) return null;
  const array = attribute.array;
  return { uuid: attribute.uuid || null, version: attribute.version, count: attribute.count, itemSize: attribute.itemSize, needsUpdate: false, updateRanges: (attribute.updateRanges || []).slice(0, 8).map((range) => ({ start: range.start, count: range.count })), sample: Array.from(array.slice(0, Math.min(16, array.length))), finiteSample: Array.from(array.slice(0, Math.min(64, array.length))).every(Number.isFinite) };
}

function materialDiagnostic(material) {
  const list = Array.isArray(material) ? material : material ? [material] : [];
  return list.map((item) => ({ uuid: item.uuid || null, type: item.type, visible: item.visible, opacity: item.opacity ?? item.uniforms?.uOpacity?.value ?? null, transparent: item.transparent, depthTest: item.depthTest, depthWrite: item.depthWrite, blending: item.blending, map: textureDiagnostic(item.map), uniforms: item.uniforms ? Object.fromEntries(Object.entries(item.uniforms).filter(([key]) => /opacity|energy|time|map/i.test(key)).map(([key, uniform]) => [key, uniform?.value?.isTexture ? textureDiagnostic(uniform.value) : uniform?.value ?? null])) : null, disposed: Boolean(item.userData?.diagnosticDisposed) }));
}

function textureDiagnostic(texture) {
  if (!texture?.isTexture) return null;
  const image = texture.source?.data ?? texture.image ?? null;
  const width = image?.width ?? image?.videoWidth ?? null;
  const height = image?.height ?? image?.videoHeight ?? null;
  const sourceValid = Boolean(image && ((Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0) || (image.data?.length > 0 && image.width > 0 && image.height > 0)) && image.complete !== false);
  return { uuid: texture.uuid, name: texture.name, version: texture.version, sourceId: texture.source?.uuid || null, sourceValid, width, height, imageComplete: image?.complete ?? null, colorSpace: texture.colorSpace, flipY: texture.flipY, wrap: [texture.wrapS, texture.wrapT], filters: [texture.minFilter, texture.magFilter], disposedEventObserved: Boolean(texture.userData?.vfxDiagnosticDisposed) };
}

function collectResourceIds(effect) {
  const resources = [];
  effect.object3D.traverse((object) => {
    if (object.geometry) resources.push({ kind: 'geometry', id: object.geometry.uuid });
    if (object.instanceMatrix) resources.push({ kind: 'instance-buffer', id: object.instanceMatrix.uuid || `${object.uuid}:instanceMatrix`, version: object.instanceMatrix.version, count: object.instanceMatrix.count });
    if (object.instanceColor) resources.push({ kind: 'instance-buffer', id: object.instanceColor.uuid || `${object.uuid}:instanceColor`, version: object.instanceColor.version, count: object.instanceColor.count });
    for (const [name, attribute] of Object.entries(object.geometry?.attributes || {})) resources.push({ kind: 'buffer-attribute', name, id: attribute.uuid || `${object.geometry.uuid}:${name}`, version: attribute.version, count: attribute.count });
    for (const material of (Array.isArray(object.material) ? object.material : [object.material]).filter(Boolean)) {
      resources.push({ kind: 'material', id: material.uuid });
      for (const value of Object.values(material.uniforms || {})) if (value?.value?.isTexture) resources.push({ kind: 'texture', id: value.value.uuid });
      if (material.map) resources.push({ kind: 'texture', id: material.map.uuid });
    }
  });
  return resources;
}

function collectMaterials(object3D) {
  const materials = [];
  object3D.traverse((object) => {
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (material) materials.push(material);
    }
  });
  return materials;
}

function normalizePlayOptions(options) {
  if (options == null) return {};
  if (isVec3Like(options)) return { position: options };
  if (typeof options !== 'object') return {};
  if (isGameActor(options)) return { position: options.position };
  return {
    position: options.position,
    radius: options.radius,
    duration: options.duration,
    chargeDuration: options.chargeDuration,
    power: options.power,
  };
}

function resolveRadius(radius) {
  if (radius == null || radius === '') return DEFAULT_RADIUS;
  const value = Number(radius);
  if (!Number.isFinite(value)) return DEFAULT_RADIUS;
  return Math.min(MAX_RADIUS, Math.max(0, value));
}

function resolveChargeDuration(duration) {
  if (duration == null || duration === '') return PLAYGROUND_DEFAULTS.chargeDuration;
  const value = Number(duration);
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError('Explosion chargeDuration must be a finite number greater than or equal to 0.');
  }
  return value;
}

function resolvePower(power) {
  if (power == null || power === '') return 100;
  const value = Number(power);
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError('Explosion power must be a finite number greater than or equal to 0.');
  }
  return value;
}

function resolveThunderBoltDuration(duration) {
  if (duration == null || duration === '') return THUNDERBOLT_DEFAULTS.duration;
  const value = Number(duration);
  if (!Number.isFinite(value) || value < 0 || value > 60) {
    throw new RangeError('ThunderBolt duration must be a finite number from 0 to 60 seconds.');
  }
  return value;
}

function resolveThunderBoltPower(power) {
  if (power == null || power === '') return THUNDERBOLT_DEFAULTS.power;
  const value = Number(power);
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError('ThunderBolt power must be a finite number greater than or equal to 0.');
  }
  return value;
}

function resolveTornadoRadius(radius) {
  if (radius == null || radius === '') return DEFAULT_TORNADO_RADIUS;
  const value = Number(radius);
  if (!Number.isFinite(value) || value < MIN_TORNADO_RADIUS || value > MAX_TORNADO_RADIUS) {
    throw new RangeError(`Tornado radius must be a finite number from ${MIN_TORNADO_RADIUS} to ${MAX_TORNADO_RADIUS}.`);
  }
  return value;
}

function resolveTornadoPower(power) {
  if (power == null || power === '') return DEFAULT_TORNADO_POWER;
  const value = Number(power);
  if (!Number.isFinite(value) || value < 0) throw new RangeError('Tornado power must be a finite number greater than or equal to 0.');
  return value;
}

function getMonotonicTime() {
  return globalThis.performance?.now?.() ?? Date.now();
}

function countActive(values) {
  let count = 0;
  for (let index = 0; index < values.length; index += 1) if (values[index] > 0) count += 1;
  return count;
}

function isGameActor(value) {
  return !!(value && value.position && (
    typeof value.isPlayer === 'function'
    || typeof value.destroy === 'function'
    || value.rotation
  ));
}

function isVec3Like(value) {
  if (!value || typeof value !== 'object') return false;
  if (value.isVector3 || Array.isArray(value)) return true;
  return typeof value.x === 'number'
    && typeof value.y === 'number'
    && typeof value.z === 'number'
    && value.position == null
    && value.radius == null
    && value.duration == null;
}

function toVector3(value) {
  if (!value) return null;
  if (value.isVector3) return value.clone();
  if (Array.isArray(value) && value.length >= 3) {
    return new THREE.Vector3(Number(value[0]) || 0, Number(value[1]) || 0, Number(value[2]) || 0);
  }
  if (typeof value.x === 'number' && typeof value.y === 'number' && typeof value.z === 'number') {
    return new THREE.Vector3(value.x, value.y, value.z);
  }
  return null;
}

function inFrontOfCamera(camera, distance = 10) {
  if (!camera) return new THREE.Vector3(0, 2, -6);
  camera.getWorldDirection(_forward);
  const pos = camera.position.clone().addScaledVector(_forward, distance);
  pos.y = Math.max(pos.y, 1.25);
  return pos;
}

function inFrontOfCameraOnGround(camera, distance = 10) {
  if (!camera) return new THREE.Vector3(0, 0, -6);
  camera.getWorldDirection(_forward);
  const pos = camera.position.clone().addScaledVector(_forward, distance);
  pos.y = 0;
  return pos;
}
