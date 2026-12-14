import * as THREE from 'three';
import { ParticleEffect } from '../../core/ParticleEffect.js';
import { EffectLifecycle } from '../../core/EffectLifecycle.js';
import { tornadoConfig } from './TornadoConfig.js';
import { TORNADO_TEXTURES, loadTexture, getTextureRecords } from '../../utilities/texture.js';
import { TornadoFunnel } from './TornadoFunnel.js';
import { TornadoSmoke } from './TornadoSmoke.js';
import { TornadoGroundDust } from './TornadoGroundDust.js';
import { TornadoWindRibbons } from './TornadoWindRibbons.js';
import { TornadoDebris, TornadoFineParticles } from './TornadoDebris.js';
import { TornadoStormCloud } from './TornadoStormCloud.js';

const clamp01 = value => Math.max(0, Math.min(1, value));
const smooth = value => value * value * (3 - 2 * value);
let nextTornadoId = 1;

export class TornadoEffect extends ParticleEffect {
  constructor(options = {}) {
    const { position, textureUrls, textures, baseTuning, instanceId, spawnInfo, playbackRate, spawnSpeed, ...tuningOptions } = options;
    const config = tornadoConfig(tuningOptions);
    super({ object3D: new THREE.Group(), loop: config.loop, playbackRate, spawnSpeed });
    this.config = config; this.baseTuning = baseTuning || null;
    this.instanceId = instanceId || `tornado-${nextTornadoId++}`; this.spawnInfo = spawnInfo || null;
    this.object3D.name = 'Violent Tornado'; if (position) this.object3D.position.copy(position);
    this.phaseTime = 0; this.totalTime = 0; this.diagnosticMode = 'production';
    const centerScratch = { x: 0, z: 0 };
    this.field = {
      radiusAt: y => { const t = clamp01(y / config.height); return config.baseRadius + (config.upperRadius - config.baseRadius) * Math.pow(t, .67); },
      centerAt: (y, time) => { const t = clamp01(y / config.height), turbulence = config.turbulence ?? 1; centerScratch.x = Math.sin(time * .33 + t * 2.4) * (.18 + t * .55) * turbulence; centerScratch.z = Math.cos(time * .27 + t * 1.8) * (.16 + t * .42) * turbulence; return centerScratch; },
      angleAt: (y, time) => { const t = clamp01(y / config.height); return config.rotationDirection * (time * ((config.rotationSpeed ?? 10.5) - 7 * t) + t * 2.2); }
    };
    const urls = textureUrls || TORNADO_TEXTURES;
    this.textures = textures || {
      smoke: loadTexture(urls.smoke, { name: 'smoke_atlas.png', component: 'Smoke + storm cloud' }),
      dust: loadTexture(urls.dust, { name: 'dust_atlas.png', component: 'Ground dust' }),
      noise: loadTexture(urls.noise, { repeat: true, name: 'turbulence_noise.png', component: 'Funnel shader' }),
      storm: loadTexture(urls.storm, { repeat: true, name: 'storm_cloud.png', component: 'Funnel shader' }),
      wind: loadTexture(urls.wind, { name: 'wind_streak.png', component: 'Wind ribbons' }),
      fine: loadTexture(urls.fine, { name: 'fine_particle.png', component: 'Fine particles' })
    };
    this.ready = Promise.all(getTextureRecords().map(record => record.promise || Promise.resolve()));
    this.funnel = new TornadoFunnel(config, this.textures); this.smoke = new TornadoSmoke(config, this.textures.smoke); this.dust = new TornadoGroundDust(config, this.textures.dust); this.ribbons = new TornadoWindRibbons(config, this.textures.wind); this.debris = new TornadoDebris(config); this.fine = new TornadoFineParticles(config, this.textures.fine); this.stormCloud = new TornadoStormCloud(config, this.textures.smoke);
    this.components = [this.funnel, this.smoke, this.dust, this.ribbons, this.debris, this.fine, this.stormCloud];
    this.componentRoots = { funnel: this.funnel.mesh, smoke: this.smoke.group, groundDust: this.dust.group, windRibbons: this.ribbons.group, debris: this.debris.group, stormCloud: this.stormCloud.group, fineParticles: this.fine.points };
    this.components.forEach(component => this.object3D.add(component.mesh || component.group || component.points)); this.diagnostics = {}; this.resetEffect();
  }
  updateLifecycle(delta) {
    this.phaseTime += delta; const c = this.config;
    if (this.state === EffectLifecycle.GATHERING && this.phaseTime >= c.gatheringDuration) { this.state = EffectLifecycle.FORMING; this.phaseTime = 0; }
    else if (this.state === EffectLifecycle.FORMING && this.phaseTime >= c.formingDuration) { this.state = c.sustainedDuration > 0 ? EffectLifecycle.SUSTAINED : EffectLifecycle.DESTABILIZING; this.phaseTime = 0; }
    else if (this.state === EffectLifecycle.SUSTAINED && c.sustainedDuration > 0 && this.phaseTime >= c.sustainedDuration) { this.state = EffectLifecycle.DESTABILIZING; this.phaseTime = 0; }
    else if (this.state === EffectLifecycle.DESTABILIZING && this.phaseTime >= c.destabilizingDuration) { this.state = EffectLifecycle.DISSIPATING; this.phaseTime = 0; }
    else if (this.state === EffectLifecycle.DISSIPATING && this.phaseTime >= c.dissipatingDuration) { this.state = EffectLifecycle.FINISHED; this.playing = false; this.object3D.visible = false; if (this.loop) this.restart(); }
  }
  updateEffect(_delta, elapsed) {
    const c = this.config; let ramp = 0, intensity = 0;
    if (this.state === EffectLifecycle.GATHERING) { ramp = c.gatheringDuration > 0 ? this.phaseTime / c.gatheringDuration : 1; intensity = smooth(clamp01(ramp)) * .3; }
    else if (this.state === EffectLifecycle.FORMING) { ramp = c.formingDuration > 0 ? this.phaseTime / c.formingDuration : 1; intensity = .3 + smooth(clamp01(ramp)) * .7; }
    else if (this.state === EffectLifecycle.SUSTAINED) { ramp = 1; intensity = 1 + .08 * Math.sin(elapsed * .43) + .04 * Math.sin(elapsed * 1.7); }
    else if (this.state === EffectLifecycle.DESTABILIZING) { ramp = 1; intensity = 1 - smooth(clamp01(this.phaseTime / Math.max(c.destabilizingDuration, .0001))) * .38; }
    else if (this.state === EffectLifecycle.DISSIPATING) { ramp = 1; intensity = clamp01(1 - smooth(clamp01(this.phaseTime / Math.max(c.dissipatingDuration, .0001)))); }
    if (this.componentRoots.funnel.visible) this.funnel.update(elapsed, this.field, intensity);
    if (this.componentRoots.smoke.visible) this.smoke.update(elapsed, this.field, intensity * (c.smokeDensity ?? 1));
    if (this.componentRoots.groundDust.visible) this.dust.update(elapsed, this.field, intensity * (c.groundDustIntensity ?? 1), ramp);
    if (this.componentRoots.windRibbons.visible) this.ribbons.update(elapsed, this.field, intensity * (c.windRibbonIntensity ?? 1));
    if (this.componentRoots.debris.visible) this.debris.update(elapsed, this.field, intensity, ramp);
    if (this.componentRoots.fineParticles.visible) this.fine.update(elapsed, this.field, intensity);
    if (this.componentRoots.stormCloud.visible) this.stormCloud.update(elapsed, this.field, intensity);
    this.diagnostics = { instanceId: this.instanceId, state: this.state, intensity, elapsedSimulationTime: this.elapsed, elapsedRealTime: this.elapsedRealTime, position: { x: this.object3D.position.x, y: this.object3D.position.y, z: this.object3D.position.z }, requestedDuration: this.spawnInfo?.duration ?? c.sustainedDuration, radiusMultiplier: this.spawnInfo?.radius ?? 1, scaleMultiplier: this.spawnInfo?.scale ?? 1, animationSpeedMultiplier: this.spawnInfo?.speed ?? this.spawnSpeed, effectivePlaybackSpeed: this.playbackRate * this.spawnSpeed, effectiveHeight: c.height * (this.spawnInfo?.scale ?? 1), effectiveBaseRadius: c.baseRadius * (this.spawnInfo?.scale ?? 1), effectiveUpperRadius: c.upperRadius * (this.spawnInfo?.scale ?? 1) };
  }
  setDiagnosticMode(mode) { this.diagnosticMode = mode; const value = mode === 'geometry' ? 1 : mode === 'texture' ? 2 : 0; this.funnel.setDiagnostic(value); this.smoke.cloud.setDiagnostic(value); this.dust.cloud.setDiagnostic(value); this.stormCloud.cloud.setDiagnostic(value); this.ribbons.setDiagnostic(value); this.fine.setDiagnostic(value); this.debris.setDiagnostic(value); }
  setComponentVisible(name, visible) { if (this.componentRoots[name]) this.componentRoots[name].visible = visible; }
  setAdaptiveQuality(tier = 'FULL') {
    const requestedTier = String(tier).toUpperCase();
    const normalizedTier = ['FULL', 'REDUCED', 'MINIMUM', 'MINIMAL'].includes(requestedTier) ? requestedTier : 'FULL';
    const counts = normalizedTier === 'MINIMUM' || normalizedTier === 'MINIMAL'
      ? [36, 18, 1, 0, 0, 8]
      : normalizedTier === 'REDUCED' ? [90, 36, 3, 21, 130, 17] : [180, 72, 5, 42, 260, 34];
    this.smoke.setParticleCount(counts[0]);
    this.dust.setParticleCount(counts[1]);
    this.ribbons.setRibbonCount(counts[2]);
    this.debris.setParticleCount(counts[3]);
    this.fine.setParticleCount(counts[4]);
    this.stormCloud.setParticleCount(counts[5]);
    this.qualityTier = normalizedTier === 'MINIMAL' ? 'MINIMUM' : normalizedTier;
  }
  applySettings(values = {}) { Object.assign(this.config, values); if (values.loop !== undefined) this.loop = values.loop; if (values.playbackRate !== undefined) this.playbackRate = values.playbackRate; if (values.spawnSpeed !== undefined) this.spawnSpeed = values.spawnSpeed; this.funnel.setSettings(this.config); this.dust.setDustSettings(); }
  getDiagnostics() { return this.diagnostics; }
  getRuntimeDiagnostics() {
    const funnelAttribute = this.funnel.geometry.attributes.position;
    return {
      ...this.diagnostics,
      qualityTier: this.qualityTier || 'FULL',
      particleCounts: {
        smoke: { active: this.smoke.activeCount, rendered: this.smoke.cloud.geometry.instanceCount },
        groundDust: { active: this.dust.activeCount, rendered: this.dust.cloud.geometry.instanceCount },
        windRibbons: { active: this.ribbons.activeCount, rendered: this.ribbons.items.reduce((count, item) => count + Number(item.mesh.visible), 0) },
        debris: { active: this.debris.activeCount, rendered: this.debris.rocks.count + this.debris.splinters.count },
        fineParticles: { active: this.fine.activeCount, rendered: this.fine.points.geometry.drawRange.count },
        stormCloud: { active: this.stormCloud.activeCount, rendered: this.stormCloud.cloud.geometry.instanceCount },
      },
      funnel: {
        vertices: funnelAttribute.count,
        triangles: this.funnel.geometry.index.count / 3,
        positionBufferBytes: funnelAttribute.array.byteLength,
        positionBufferVersion: funnelAttribute.version,
      },
      materialPosition: this.object3D.position.toArray(),
      funnelRotationPhase: this.funnel.rotationPhase,
    };
  }
  resetEffect() { this.phaseTime = 0; this.totalTime = 0; this.funnel.resetRotationPhase?.(); this.funnel.update(0, this.field, 0); this.smoke.update(0, this.field, 0); this.dust.update(0, this.field, 0, 0); this.ribbons.update(0, this.field, 0); this.debris.update(0, this.field, 0, 0); this.fine.update(0, this.field, 0); this.stormCloud.update(0, this.field, 0); }
}

export function spawnTornado(x, y, z, duration, radius = 1, scale = 1, speed = 1, options = {}) {
  if (![x, y, z, duration, radius, scale, speed].every(Number.isFinite) || duration < 0 || radius <= 0 || scale <= 0 || speed <= 0) throw new RangeError('spawnTornado parameters are invalid');
  const base = tornadoConfig({ ...(options.tuning || {}) });
  const config = { ...base, sustainedDuration: duration, loop: false, baseRadius: base.baseRadius * radius, upperRadius: base.upperRadius * radius, groundDustRadius: base.groundDustRadius * radius, dustSpreadRadius: base.dustSpreadRadius * radius, stormCloudRadius: base.stormCloudRadius * radius };
  const effect = new TornadoEffect({ ...config, baseTuning: base, position: new THREE.Vector3(x, y, z), spawnSpeed: speed, playbackRate: 1, textureUrls: options.textureUrls, instanceId: options.instanceId, spawnInfo: { x, y, z, duration, radius, scale, speed } });
  effect.object3D.scale.setScalar(scale); return effect;
}
