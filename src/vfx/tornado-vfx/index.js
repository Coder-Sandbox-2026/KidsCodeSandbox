import * as THREE from 'three';
import { TORNADO_CONFIG } from './config.js';
import { TornadoEffect as TornadoInstance } from './runtime/particles/effects/tornado/TornadoEffect.js';
import { loadTexture, getTextureRecords, disposeTornadoTextures } from './runtime/particles/utilities/texture.js';
import tornadoSmoke from './textures/smoke_atlas.png?url';
import tornadoDust from './textures/dust_atlas.png?url';
import tornadoNoise from './textures/turbulence_noise.png?url';
import tornadoStorm from './textures/storm_cloud.png?url';
import tornadoWind from './textures/wind_streak.png?url';
import tornadoFine from './textures/fine_particle.png?url';

export { TORNADO_CONFIG };

const textureUrls = { smoke: tornadoSmoke, dust: tornadoDust, noise: tornadoNoise, storm: tornadoStorm, wind: tornadoWind, fine: tornadoFine };
const clone = value => JSON.parse(JSON.stringify(value));
let nextId = 1;

export class TornadoEffect {
  constructor({ scene, camera = null, config = {} } = {}) {
    if (!scene?.add) throw new TypeError('TornadoEffect requires a host Three.js scene.');
    this.scene = scene;
    this.camera = camera;
    this.config = { ...clone(TORNADO_CONFIG), ...clone(config) };
    this.instances = new Set();
    this.textures = null;
    this.ready = false;
    this.disposed = false;
  }

  async init() {
    if (this.disposed) throw new Error('TornadoEffect has been disposed.');
    if (this.ready) return this;
    this.textures = Object.fromEntries(Object.entries(textureUrls).map(([key, url]) => [key, loadTexture(url, { name: url.split('/').pop(), component: key === 'noise' || key === 'storm' ? 'Funnel shader' : 'Tornado runtime', repeat: key === 'noise' || key === 'storm' })]));
    await Promise.all(getTextureRecords().map(record => record.promise || Promise.resolve()));
    this.ready = true;
    return this;
  }

  isReady() { return this.ready && !this.disposed; }

  spawnTornado(x, y, z, duration, radius = 1, scale = 1, speed = 1) {
    if (!this.isReady()) throw new Error('Call and await init() before spawning a tornado.');
    if (![x, y, z, duration, radius, scale, speed].every(Number.isFinite) || duration < 0 || radius <= 0 || scale <= 0 || speed <= 0) throw new RangeError('spawnTornado parameters are invalid');
    const base = { ...clone(this.config) };
    delete base.componentVisibility;
    delete base.dustRenderingMode;
    delete base.qualityPreset;
    const config = { ...base, sustainedDuration: duration, loop: false, baseRadius: base.baseRadius * radius, upperRadius: base.upperRadius * radius, groundDustRadius: base.groundDustRadius * radius, dustSpreadRadius: base.dustSpreadRadius * radius, stormCloudRadius: base.stormCloudRadius * radius };
    const instance = new TornadoInstance({ ...config, baseTuning: base, position: new THREE.Vector3(x, y, z), spawnSpeed: speed, playbackRate: 1, textures: this.textures, instanceId: `tornado-${nextId++}`, spawnInfo: { x, y, z, duration, radius, scale, speed } });
    instance.object3D.scale.setScalar(scale);
    if (this.config.dustRenderingMode) instance.dust.setRenderingMode(this.config.dustRenderingMode);
    Object.entries(this.config.componentVisibility || {}).forEach(([name, visible]) => instance.setComponentVisible(name, visible));
    instance.setPosition = (px, py, pz) => { instance.object3D.position.set(px, py, pz); return instance; };
    instance.setSpeed = value => { if (!Number.isFinite(value) || value <= 0) throw new RangeError('Speed must be greater than 0.'); instance.spawnSpeed = value; return instance; };
    instance.resume = () => { if (instance.state === 'FINISHED') return instance.restart(); instance.play(); return instance; };
    instance.stop = () => { if (instance.state !== 'FINISHED') { instance.state = 'DESTABILIZING'; instance.phaseTime = 0; instance.playing = true; instance.object3D.visible = true; } return instance; };
    instance.stopImmediate = () => { this._remove(instance); return instance; };
    instance.isFinished = () => instance.state === 'FINISHED' || !this.instances.has(instance);
    this.instances.add(instance);
    this.scene.add(instance.object3D);
    instance.play();
    return instance;
  }

  update(deltaTime) {
    if (this.disposed) return;
    for (const instance of this.instances) {
      instance.update(deltaTime);
      if (instance.state === 'FINISHED' || (!instance.playing && !instance.object3D.visible)) this._remove(instance);
    }
  }

  getActiveCount() { return this.instances.size; }
  getConfig() { return clone(this.config); }
  setConfig(config = {}) { this.config = { ...this.config, ...clone(config) }; return this; }
  resetConfig() { this.config = clone(TORNADO_CONFIG); return this; }
  stopAll() { this.instances.forEach(instance => instance.stop()); }
  stopAllImmediate() { [...this.instances].forEach(instance => this._remove(instance)); }
  _remove(instance) { if (!this.instances.delete(instance)) return; this.scene.remove(instance.object3D); instance.dispose(); }
  dispose() { if (this.disposed) return; this.stopAllImmediate(); disposeTornadoTextures(); this.textures = null; this.disposed = true; this.ready = false; }
}

export default TornadoEffect;
