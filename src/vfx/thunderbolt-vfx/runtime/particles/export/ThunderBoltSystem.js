import * as THREE from 'three';
import { EffectLifecycle } from '../core/EffectLifecycle.js';
import { ParticleLightManager } from './ParticleLightManager.js';
import { ThunderBoltDefaults } from '../../../config.js';
import { spawnThunderBolt as createThunderBolt, THUNDERBOLT_TEXTURES } from '../effects/thunderbolt/ThunderBoltProduction.js';
import { loadTexture, getTextureRecords, releaseTexture } from '../utilities/texture.js';

const QUALITY = new Set(['low', 'medium', 'high']);
const TEXTURE_KEYS = ['glow', 'impact', 'smoke'];
const clone = value => JSON.parse(JSON.stringify(value));
const normalizeQuality = value => {
  const quality = String(value || 'medium').toLowerCase();
  if (!QUALITY.has(quality)) throw new RangeError(`Unknown ThunderBolt quality preset: ${value}`);
  return quality;
};

/** A stable public handle that does not expose the effect's geometry internals. */
export class ThunderBoltHandle {
  #system;
  #effect;

  constructor(system, effect) { this.#system = system; this.#effect = effect; }
  get id() { return this.#effect.instanceId; }
  get state() { return this.#effect.state; }
  get lifecycleState() { return this.#effect.state; }
  stop() { if (this.#system._has(this)) this.#effect.stop(); return this; }
  stopGracefully() { return this.stop(); }
  stopImmediate() { this.#system._remove(this); return this; }
  pause() { if (this.#system._has(this)) this.#effect.pause(); return this; }
  resume() { if (this.#system._has(this)) this.#effect.resume(); return this; }
  isFinished() { return this.#effect.isFinished() || !this.#system._has(this); }
  setPosition(x, y, z) { if (this.#system._has(this)) this.#effect.setPosition(x, y, z); return this; }
  setSpeed(speed) { if (this.#system._has(this)) this.#effect.setSpeed(speed); return this; }
  dispose() { return this.stopImmediate(); }
}

/**
 * ThunderBolt runtime for the host application's Three.js peer and one scene.
 * Await preload() before spawning, then call update(deltaSeconds, camera) once
 * per frame. Automatic systems share one scene pool and elect a single updater;
 * a supplied or scene-provided manager remains host-owned and must be updated
 * and disposed by the host. Dispose this system when finished.
 */
export class ThunderBoltSystem {
  #instances = new Map();
  static automaticScenes = new WeakMap();

  constructor({ scene, camera = null, quality, config = {}, lightManager = null, assetBaseUrl = null } = {}) {
    if (!scene?.add) throw new TypeError('ThunderBoltSystem requires a host Three.js scene.');
    this.scene = scene;
    this.camera = camera;
    this.config = {
      ...clone(ThunderBoltDefaults),
      offscreenOptimization: true,
      offscreenMargin: 2,
      ...clone(config),
      visibility: { ...clone(ThunderBoltDefaults.visibility), ...(config.visibility || {}) },
      sharedLighting: { budget: 4, evaluationInterval: 100, transitionDuration: 150, initialFadeInDuration: 30, minimumAssignmentTime: 300, prioritizeVisible: true, ...(config.sharedLighting || {}) }
    };
    this.quality = normalizeQuality(quality || config.qualityPreset || this.config.qualityPreset || 'medium');
    this.config.qualityPreset = this.quality;
    this.configOverrides = clone(config);
    this.applyQualityOnSpawn = quality !== undefined || Object.prototype.hasOwnProperty.call(config, 'qualityPreset');
    this.textures = null;
    this.textureUrls = null;
    this.preloadPromise = null;
    this.initialized = false;
    this.disposed = false;
    this.frameMatrix = new THREE.Matrix4();
    this.frustum = new THREE.Frustum();
    this.frameContext = { frustum: this.frustum, margin: this.config.offscreenMargin, enabled: this.config.offscreenOptimization !== false, evaluationMs: 0, showBounds: false };
    this._textureReferencesHeld = false;
    this._retainedMaterials = [];
    this.adaptiveQuality = {
      smokeMultiplier: 1,
      particleMultiplier: 1,
      branchMultiplier: 1,
      groundArcMultiplier: 1,
      maxDynamicLights: 4,
      secondaryEffects: 'FULL',
    };
    this._automaticRecord = null;

    const hostManager = lightManager || scene.userData?.particleLightManager || null;
    if (hostManager) {
      this.lightManager = hostManager;
      this.managesLightManagerUpdates = false;
    } else {
      this.lightManager = ParticleLightManager.forScene(scene, this.config.sharedLighting);
      let record = ThunderBoltSystem.automaticScenes.get(scene);
      let createdRecord = false;
      if (!record || record.manager.disposed) {
        record = { manager: this.lightManager, systems: new Set(), updateOwner: null };
        ThunderBoltSystem.automaticScenes.set(scene, record);
        createdRecord = true;
      }
      record.systems.add(this);
      if (!record.updateOwner) record.updateOwner = this;
      this._automaticRecord = record;
      this.managesLightManagerUpdates = record.updateOwner === this;
      if (createdRecord) this.lightManager.setSettings(this.config.sharedLighting);
    }

    const packageTextures = new URL(/* @vite-ignore */ './textures/', import.meta.url);
    const baseUrl = assetBaseUrl ? new URL(assetBaseUrl, import.meta.url) : packageTextures;
    if (!baseUrl.pathname.endsWith('/')) baseUrl.pathname += '/';
    this.textureUrls = Object.fromEntries(TEXTURE_KEYS.map(key => [key, new URL(THUNDERBOLT_TEXTURES[key].split('/').pop(), baseUrl).href]));
  }

  /** Load and validate every texture before spawning. Safe to call repeatedly. */
  preload() {
    if (this.disposed) return Promise.reject(new Error('ThunderBoltSystem has been disposed.'));
    if (this.initialized) return Promise.resolve(this);
    if (this.preloadPromise) return this.preloadPromise;
    this.preloadPromise = Promise.resolve().then(() => {
      if (this.disposed) throw new Error('ThunderBoltSystem has been disposed.');
      this.textures = {};
      this._textureReferencesHeld = true;
      for (const key of TEXTURE_KEYS) this.textures[key] = loadTexture(this.textureUrls[key], { name: `${key}.png`, component: 'ThunderBolt standalone runtime' });
      const records = getTextureRecords();
      return Promise.all(Object.values(this.textureUrls).map(url => records.find(record => record.url === url)?.promise || Promise.reject(new Error(`No texture load record for ${url}`))));
    }).then(() => {
      // TextureLoader's callbacks are tracked by the shared texture utility's records.
      if (this.disposed) throw new Error('ThunderBoltSystem was disposed during preload.');
      this.initialized = true;
      return this;
    }).catch(error => {
      this._releaseTextures();
      this.preloadPromise = null;
      throw new Error(`ThunderBolt texture preload failed: ${error?.message || error}`);
    });
    return this.preloadPromise;
  }

  init() { return this.preload(); }
  isReady() { return this.initialized && !this.disposed; }

  spawnThunderBolt(x, y, z, duration, radius = 1, scale = 1, speed = 1) {
    if (this.disposed) throw new Error('ThunderBoltSystem has been disposed.');
    if (!this.isReady()) throw new Error('Call and await preload() before spawning a ThunderBolt.');
    const tuning = { ...this.config };
    delete tuning.qualityPreset;
    const effect = createThunderBolt(x, y, z, duration, radius, scale, speed, {
      tuning, scene: this.scene, lightManager: this.lightManager,
      textures: this.textures, textureUrls: this.textureUrls
    });
    if (this.applyQualityOnSpawn) effect.applySettings({ ...this.configOverrides, qualityPreset: this.quality });
    effect.config.qualityPreset = this.quality;
    effect.setAdaptiveQuality(this.adaptiveQuality);
    effect.offscreenOptimizationEnabled = this.config.offscreenOptimization !== false;
    const handle = new ThunderBoltHandle(this, effect);
    this.#instances.set(handle, effect);
    this.scene.add(effect.object3D);
    effect.play();
    return handle;
  }

  /** Update effect systems first; an automatically owned shared manager is ticked once by its designated system. */
  update(deltaTime, camera = this.camera) {
    if (this.disposed) return this;
    this.camera = camera;
    let frame = null;
    if (camera) {
      camera.updateWorldMatrix(true, false);
      this.frameMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      this.frustum.setFromProjectionMatrix(this.frameMatrix);
      this.frameContext.margin = Math.max(0, Number(this.config.offscreenMargin) || 0);
      this.frameContext.enabled = this.config.offscreenOptimization !== false;
      this.frameContext.evaluationMs = 0;
      frame = this.frameContext;
    }
    for (const [handle, effect] of this.#instances) {
      effect.update(deltaTime, frame);
      if (effect.isFinished()) this._remove(handle);
    }
    if (this._automaticRecord?.updateOwner === this) this.lightManager.update(deltaTime, camera);
    return this;
  }

  setQuality(quality) {
    this.quality = normalizeQuality(quality);
    this.config.qualityPreset = this.quality;
    this.applyQualityOnSpawn = true;
    for (const effect of this.#instances.values()) effect.applySettings({ ...this.configOverrides, qualityPreset: this.quality });
    return this;
  }

  setConfig(values = {}) {
    if (values.qualityPreset !== undefined) this.setQuality(values.qualityPreset);
    const { qualityPreset, ...rest } = values;
    this.config = { ...this.config, ...clone(rest), visibility: { ...this.config.visibility, ...(rest.visibility || {}) }, sharedLighting: { ...this.config.sharedLighting, ...(rest.sharedLighting || {}) } };
    this.configOverrides = { ...this.configOverrides, ...clone(rest), visibility: { ...(this.configOverrides.visibility || {}), ...(rest.visibility || {}) }, sharedLighting: { ...(this.configOverrides.sharedLighting || {}), ...(rest.sharedLighting || {}) } };
    for (const effect of this.#instances.values()) {
      effect.applySettings(rest);
      effect.offscreenOptimizationEnabled = this.config.offscreenOptimization !== false;
    }
    if (this._automaticRecord && rest.sharedLighting) this.lightManager.setSettings(this.config.sharedLighting);
    return this;
  }

  getConfig() { return clone(this.config); }
  getActiveCount() { return this.#instances.size; }
  setAdaptiveQuality(settings = {}) {
    this.adaptiveQuality = { ...this.adaptiveQuality, ...settings };
    this.lightManager?.setActiveLimit?.(this.adaptiveQuality.maxDynamicLights);
    for (const effect of this.#instances.values()) effect.setAdaptiveQuality(this.adaptiveQuality);
    return this;
  }
  getPerformanceStatus() {
    const status = { activeSmokeParticles: 0, activeDecorativeParticles: 0, activeLightningBranches: 0, activeGroundArcs: 0, illuminatedPointLights: this.lightManager?.diagnostics?.().nonzeroLights ?? 0 };
    for (const effect of this.#instances.values()) {
      status.activeSmokeParticles += effect.smoke?.activeCount || 0;
      status.activeDecorativeParticles += (effect.sparks?.activeCount || 0) + (effect.stormCloud?.activeCount || 0);
      status.activeLightningBranches += (effect.proceduralBeam?.visiblePrimary || 0) + (effect.proceduralBeam?.visibleSecondary || 0);
      status.activeGroundArcs += effect.groundArcs?.activeArcs || 0;
    }
    return status;
  }
  stopAll() { for (const effect of this.#instances.values()) effect.stop(); return this; }
  clear() { for (const handle of this.#instances.keys()) this._remove(handle); return this; }
  stopAllImmediate() { return this.clear(); }

  _has(handle) { return this.#instances.has(handle); }

  retainShaderProgramsFor(handle) {
    const effect = this.#instances.get(handle);
    if (effect) this._retainRepresentativeMaterials(effect);
    return this;
  }

  _retainRepresentativeMaterials(effect) {
    if (this._retainedMaterials.length) return;
    const materials = new Set();
    effect.object3D.traverse(object => {
      const value = object.material;
      if (value) (Array.isArray(value) ? value : [value]).forEach(material => materials.add(material));
    });
    for (const material of materials) {
      if (this._retainedMaterials.length >= 13) {
        material.dispose();
        continue;
      }
      const dispose = material.dispose;
      const hadOwnDispose = Object.prototype.hasOwnProperty.call(material, 'dispose');
      material.dispose = () => {};
      this._retainedMaterials.push({ material, dispose, hadOwnDispose });
    }
  }

  _releaseRetainedMaterials() {
    for (const { material, dispose, hadOwnDispose } of this._retainedMaterials) {
      if (hadOwnDispose) material.dispose = dispose;
      else delete material.dispose;
      dispose.call(material);
    }
    this._retainedMaterials.length = 0;
  }

  _remove(handle) {
    const effect = this.#instances.get(handle);
    if (!effect) return false;
    this.#instances.delete(handle);
    if (!effect.isFinished()) effect.stopImmediate();
    else this._retainRepresentativeMaterials(effect);
    this.scene.remove(effect.object3D);
    effect.dispose();
    return true;
  }

  _releaseTextures() {
    if (!this._textureReferencesHeld || !this.textureUrls) return;
    for (const url of Object.values(this.textureUrls)) releaseTexture(url);
    this._textureReferencesHeld = false;
    this.textures = null;
    this.initialized = false;
  }

  dispose() {
    if (this.disposed) return;
    this.clear();
    this._releaseRetainedMaterials();
    this._releaseTextures();
    this.disposed = true;
    const record = this._automaticRecord;
    if (record) {
      record.systems.delete(this);
      if (record.updateOwner === this) {
        record.updateOwner = record.systems.values().next().value || null;
        if (record.updateOwner) record.updateOwner.managesLightManagerUpdates = true;
      }
      if (!record.systems.size) {
        record.manager.dispose();
        ThunderBoltSystem.automaticScenes.delete(this.scene);
      }
      this._automaticRecord = null;
    }
  }
}
