import * as THREE from 'three';
import { ParticleEffect } from '../../core/ParticleEffect.js';
import { EffectLifecycle } from '../../core/EffectLifecycle.js';
import { loadTexture, releaseTexture, getTextureRecords } from '../../utilities/texture.js';
import { ParticleLightManager } from '../../export/ParticleLightManager.js';
import { ThunderBoltQualityPresets as QUALITY_PRESETS, thunderBoltConfig } from '../../../../config.js';
import { GroundElectricity } from './lightning.js';
import { ProceduralLightningBeam } from './proceduralBeam.js';
import { ThunderBoltSparks } from './sparks.js';
import { ThunderBoltImpact } from './impact.js';
import { ThunderBoltSmoke } from './smoke.js';

export const THUNDERBOLT_TEXTURES = {
  glow: 'assets/textures/source-assets/Thunderbolt/glow.png',
  impact: 'assets/textures/source-assets/Thunderbolt/impact_flash.png',
  smoke: 'assets/textures/source-assets/Thunderbolt/smoke_atlas.png'
};

let nextThunderBoltId = 1;
const clamp01 = value => Math.max(0, Math.min(1, value));
const estimateGeometryBytes = geometry => {
  let bytes = 0;
  if (!geometry) return bytes;
  for (const attribute of Object.values(geometry.attributes || {})) bytes += attribute.array?.byteLength || 0;
  return bytes + (geometry.index?.array?.byteLength || 0);
};
const seededValue = (seed, index) => {
  const value = Math.sin(seed * 12.9898 + index * 78.233) * 43758.5453;
  return value - Math.floor(value);
};

export class ThunderBoltEffect extends ParticleEffect {
  constructor(options = {}) {
    const { position, textureUrls, textures, instanceId, spawnInfo, playbackRate, spawnSpeed, scene, lightManager, ...tuning } = options;
    const config = thunderBoltConfig(tuning);
    if (tuning.qualityPreset && QUALITY_PRESETS[tuning.qualityPreset]) Object.assign(config, QUALITY_PRESETS[tuning.qualityPreset]);
    const explicitDuration = Number.isFinite(spawnInfo?.duration) ? Math.max(0, Number(spawnInfo.duration)) : null;
    if (explicitDuration !== null) {
      // A public spawn duration is authoritative. In particular, zero must not
      // be replaced by the tuning/default value or an infinite preview setting.
      config.sustainedDuration = explicitDuration;
      config.infiniteSustain = false;
      config.loop = false;
    }
    config.lightningRenderMode = 'procedural';
    super({ object3D: new THREE.Group(), loop: false, playbackRate, spawnSpeed });
    this.config = config;
    this.lightManager = lightManager || scene?.userData?.particleLightManager || (scene ? ParticleLightManager.forScene(scene) : null);
    this.localVisibilitySphere = new THREE.Sphere(new THREE.Vector3(0, config.lightningHeight * .5, 0), config.lightningHeight);
    this.visibilitySphere = new THREE.Sphere(new THREE.Vector3(), config.lightningHeight);
    this.offscreenOptimizationEnabled = true;
    this.isOffscreen = false;
    this.wasOffscreen = false;
    this.visualUpdatesEnabled = true;
    this.skippedGeometryUpdates = { procedural: 0, ground: 0, particles: 0 };
    this.smokeEndingOptions = { emissionStopped: false, fade: 1 };
    this.stormEndingOptions = {};
    this.lastVisibilityEvaluationMs = 0;
    this.visibilityBounds = null;
    this.presetCapacityFinalized = false;
    this.playbackRate = Number(config.animationSpeed) || this.playbackRate;
    this.visibility = { ...config.visibility };
    this.instanceId = instanceId || `thunderbolt-${nextThunderBoltId++}`;
    this.spawnInfo = spawnInfo || null;
    this.hasExplicitSpawnDuration = explicitDuration !== null;
    this.requestedSustainedDuration = explicitDuration === null ? Math.max(0, Number(config.sustainedDuration) || 0) : explicitDuration;
    this.effectiveSustainedDuration = this.requestedSustainedDuration;
    this.restrikeEvents = [];
    this.restrikeEventIndex = 0;
    this.buildRestrikeSchedule();
    this.object3D.name = 'ThunderBolt';
    this.object3D.scale.setScalar(Number(config.overallScale) || 1);
    if (position) this.object3D.position.copy(position);
    this.phaseTime = 0;
    this.impactTriggered = false;
    this.elapsedSimulationTime = 0;
    this.dust = { activeCount: 0, setDustSettings() {}, setParticleCount() {}, setRenderingMode() {}, setShaderDiagnostic() {}, setTestParticle() {} };

    const urls = textureUrls || THUNDERBOLT_TEXTURES;
    this.textureUrls = urls;
    this.acquiredTextureUrls = [];
    this.suppliedTextures = textures || null;
    this.textures = textures ? { ...textures } : {};
    if (!this.textures.glow) this.textures.glow = this.acquireTexture(urls.glow, { name: 'glow.png', component: 'ThunderBolt impact' });
    if (!this.textures.impact) this.textures.impact = this.acquireTexture(urls.impact, { name: 'impact_flash.png', component: 'ThunderBolt impact' });
    if (!this.textures.smoke) this.textures.smoke = this.acquireTexture(urls.smoke, { name: 'smoke_atlas.png', component: 'ThunderBolt smoke' });
    this.ready = Promise.all(getTextureRecords().map(record => record.promise || Promise.resolve()));

    this.proceduralBeam = new ProceduralLightningBeam(config);
    this.groundArcs = new GroundElectricity(config);
    this.sparks = new ThunderBoltSparks(config);
    this.impact = new ThunderBoltImpact(config, this.textures, this.lightManager);
    this.smoke = new ThunderBoltSmoke(config, this.textures.smoke, false);
    this.stormCloud = new ThunderBoltSmoke(config, this.textures.smoke, true);
    this.object3D.add(this.proceduralBeam.mesh, this.groundArcs.group, this.sparks.points, this.impact.group, this.smoke.group, this.stormCloud.group);
    this.componentRoots = { mainLightning: this.proceduralBeam.mesh, branches: this.proceduralBeam.mesh, subBranches: this.proceduralBeam.mesh, groundElectricity: this.groundArcs.group, impactFlash: this.impact.initialFlashGroup, shockwave: this.impact.shockwave, plasmaGlow: this.impact.plasma, sparks: this.sparks.points, impactSmoke: this.smoke.group, stormCloud: this.stormCloud.group, environmentalLighting: this.impact.lightingGroup };
    this.components = [this.proceduralBeam, this.groundArcs, this.sparks, this.impact, this.smoke, this.stormCloud];
    this.sustainedElapsed = 0;
    this.endingElapsed = 0;
    this.endingStarted = false;
    this.smokeEmissionStopped = false;
    this.smokeFadeStart = null;
    this.resetEffect();
  }

  update(deltaTime, frameContext = null) {
    const profiling = globalThis.__particlePreviewPerformanceEnabled === true;
    const visibilityStart = profiling ? performance.now() : 0;
    this.frameContext = frameContext;
    const hasFrustum = Boolean(frameContext?.frustum);
    const enabled = this.offscreenOptimizationEnabled && frameContext?.enabled !== false && hasFrustum;
    this.visualUpdatesEnabled = !enabled;
    if (hasFrustum) {
      this.updateVisibilityBounds(frameContext.margin);
      this.object3D.updateWorldMatrix(true, false);
      this.visibilitySphere.copy(this.localVisibilitySphere).applyMatrix4(this.object3D.matrixWorld);
      this.isOffscreen = !frameContext.frustum.intersectsSphere(this.visibilitySphere);
      this.visualUpdatesEnabled = !enabled || !this.isOffscreen;
      this.lastVisibilityEvaluationMs = profiling ? performance.now() - visibilityStart : 0;
      frameContext.evaluationMs += this.lastVisibilityEvaluationMs;
    } else this.isOffscreen = false;
    this.wasOffscreen = this._lastOffscreen === true;
    this._lastOffscreen = this.isOffscreen;
    if (this.wasOffscreen && !this.isOffscreen) {
    }
    if (frameContext?.showBounds) {
      if (!this.visibilityBounds) {
        this.visibilityBounds = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: 0x64e6af, wireframe: true, depthTest: false, transparent: true, opacity: .5 }));
        this.visibilityBounds.name = 'ThunderBolt visibility bounds';
        this.object3D.add(this.visibilityBounds);
      }
      this.visibilityBounds.visible = true;
      this.visibilityBounds.position.copy(this.localVisibilitySphere.center);
      this.visibilityBounds.scale.setScalar(this.localVisibilitySphere.radius);
    } else if (this.visibilityBounds) this.visibilityBounds.visible = false;
    this.groundArcs?.setVisualCulled?.(!this.visualUpdatesEnabled);
    if (!this.playing) {
      if (this.wasOffscreen && !this.isOffscreen) this.updateEffect(0, this.elapsed);
      if (!enabled) this.lastVisibilityEvaluationMs = 0;
      return this;
    }
    super.update(deltaTime);
    if (!enabled) this.lastVisibilityEvaluationMs = 0;
    return this;
  }

  updateVisibilityBounds(margin = 0) {
    const c = this.config;
    const height = Math.max(.1, Number(c.lightningHeight) || 0, Number(c.boltHeight) || 0, Number(c.proceduralBeamHeight) || 0);
    const proceduralDisplacement = Math.max(0, Number(c.proceduralLargeDisplacementStrength) || 0) + Math.max(0, Number(c.proceduralMediumDisplacementStrength) || 0) + Math.max(0, Number(c.proceduralFineDisplacement) || 0);
    const legacyDisplacement = Math.max(0, Number(c.lateralDisplacement) || 0) * Math.max(0, Number(c.turbulenceStrength) || 0);
    const beamGlow = Math.max(Number(c.boltWidth) || 0, Number(c.proceduralGlowWidth) || 0, Number(c.outerGlowWidth) || 0, Number(c.proceduralOuterGlowWidth) || 0) + proceduralDisplacement + legacyDisplacement;
    const branchReach = Math.max(Number(c.branchMaxLength) || 0, height * Math.max(1, Number(c.proceduralBranchLengthMultiplier) || Number(c.proceduralBranchLength) || 1));
    const groundReach = Math.max(Number(c.groundSpreadRadius) || 0, Number(c.groundArcMaximumLength) || 0, Number(c.groundElectricityRadius) || 0) + Math.max(0, Number(c.groundArcLargeDisplacement) || 0);
    const smokeReach = Math.max(Number(c.smokeSpreadRadius) || 0, Number(c.stormCloudRadius) || 0) + Math.max(Number(c.smokeTurbulence) || 0, Number(c.stormCloudTurbulence) || 0) + Math.max(0, Number(c.smokeParticleSize) || 0, Number(c.stormCloudParticleSize) || 0);
    const smokeRise = Math.max((Number(c.smokeUpwardSpeed) || 0) * (Number(c.smokeLifetime) || 0), Math.abs(Number(c.stormCloudHeightOffset) || 0) + (Number(c.stormCloudRadius) || 0));
    const sparkReach = Math.max(0, Number(c.sparkMaxVelocity) || 0) * Math.max(0, Number(c.sparkLifetime) || 0) + (Number(c.sparkSize) || 0);
    const impactReach = Math.max(Number(c.impactRadius) || 0, (Number(c.shockwaveMaxRadius) || 0) * (Number(c.shockwaveRadiusMultiplier) || 1), Number(c.impactFlashSustainedRadius) || 0);
    const horizontal = Math.max(groundReach, smokeReach, sparkReach, impactReach, branchReach * .85) + beamGlow;
    const vertical = height * .5 + Math.max(branchReach, smokeRise, sparkReach, Number(c.upperLightHeightOffset) || 0);
    this.localVisibilitySphere.center.set(0, height * .5, 0);
    this.localVisibilitySphere.radius = Math.hypot(horizontal, vertical) + Math.max(0, margin);
  }

  acquireTexture(url, options) { this.acquiredTextureUrls.push(url); return loadTexture(url, options); }

  buildRestrikeSchedule(afterTime = 0) {
    this.restrikeEvents.length = 0;
    this.restrikeEventIndex = 0;
    if (this.config.proceduralRestrikeEnabled === false) return;
    const duration = Math.max(0, Number(this.effectiveSustainedDuration) || 0);
    const frequency = Math.max(.01, Number(this.config.proceduralRestrikeFrequency) || 3);
    const variation = clamp01(Number(this.config.proceduralRestrikeTimingVariation) || 0);
    const eventDuration = Math.max(.005, Number(this.config.proceduralRestrikeDuration) || .065);
    const interval = 1 / frequency;
    let time = 0;
    let event = 0;
    while (time < duration && event < 4096) {
      const jitter = (seededValue(Number(this.config.randomSeed) || 0, event + 739) * 2 - 1) * variation;
      time += Math.max(.01, interval * (1 + jitter));
      if (time >= duration) break;
      this.restrikeEvents.push(time);
      event++;
    }
    while (this.restrikeEventIndex < this.restrikeEvents.length && this.restrikeEvents[this.restrikeEventIndex] + eventDuration <= afterTime) {
      this.restrikeEventIndex++;
    }
  }

  restrikeIntensity(sustainedTime) {
    if (this.config.proceduralRestrikeEnabled === false) return 0;
    const duration = Math.max(.005, Number(this.config.proceduralRestrikeDuration) || .065);
    while (this.restrikeEventIndex < this.restrikeEvents.length && this.restrikeEvents[this.restrikeEventIndex] + duration <= sustainedTime) {
      this.restrikeEventIndex++;
    }
    if (this.restrikeEventIndex >= this.restrikeEvents.length) return 0;
    const phase = (sustainedTime - this.restrikeEvents[this.restrikeEventIndex]) / duration;
    if (phase < 0 || phase > 1) return 0;
    const envelope = Math.sin(Math.PI * phase);
    return envelope * envelope;
  }

  updateLifecycle(delta) {
    const c = this.config;
    const totalDelta = Math.max(0, delta);
    const frameStartElapsed = this.elapsed - totalDelta;
    let remaining = Math.max(0, delta);
    let transitions = 0;
    while (transitions++ < 8 && this.state !== EffectLifecycle.FINISHED) {
      let phaseDuration = Infinity;
      if (this.state === EffectLifecycle.GATHERING) phaseDuration = Math.max(0, Number(c.descendingDuration) || 0);
      else if (this.state === EffectLifecycle.FORMING) phaseDuration = Math.max(.001, Number(c.initialImpactDuration) || .2);
      else if (this.state === EffectLifecycle.SUSTAINED) phaseDuration = this.effectiveSustainedDuration;
      else if (this.state === EffectLifecycle.DESTABILIZING) phaseDuration = .08;
      else if (this.state === EffectLifecycle.DISSIPATING) phaseDuration = this.getEndingDuration();
      else break;
      const toBoundary = Math.max(0, phaseDuration - this.phaseTime);
      if (remaining < toBoundary) { this.phaseTime += remaining; remaining = 0; break; }
      remaining = Math.max(0, remaining - toBoundary);
      this.phaseTime = phaseDuration;
      if (this.state === EffectLifecycle.SUSTAINED) this.sustainedElapsed = this.effectiveSustainedDuration;
      if (this.state === EffectLifecycle.GATHERING) {
        this.state = EffectLifecycle.FORMING; this.phaseTime = 0;
        this.triggerImpactBurst(frameStartElapsed + totalDelta - remaining);
      }
      else if (this.state === EffectLifecycle.FORMING) {
        if (this.effectiveSustainedDuration > 0) { this.state = EffectLifecycle.SUSTAINED; this.phaseTime = 0; }
        else {
          const boundaryDelta = totalDelta - remaining;
          const boundaryElapsed = frameStartElapsed + boundaryDelta;
          this.freezeProceduralBeamAt(boundaryDelta, boundaryElapsed);
          this.beginDissipation(boundaryElapsed);
        }
      } else if (this.state === EffectLifecycle.SUSTAINED || this.state === EffectLifecycle.DESTABILIZING) {
        const boundaryDelta = totalDelta - remaining;
        const boundaryElapsed = frameStartElapsed + boundaryDelta;
        this.freezeProceduralBeamAt(boundaryDelta, boundaryElapsed);
        this.beginDissipation(boundaryElapsed);
      }
      else if (this.state === EffectLifecycle.DISSIPATING) {
        this.endingElapsed = phaseDuration;
        this.state = EffectLifecycle.FINISHED; this.playing = false; this.object3D.visible = false;
        if (this.loop) this.restart();
        break;
      }
      if (remaining <= 0) break;
    }
    if (this.state === EffectLifecycle.SUSTAINED) this.sustainedElapsed = Math.min(this.effectiveSustainedDuration, this.phaseTime);
    if (this.state === EffectLifecycle.DISSIPATING) this.endingElapsed = this.phaseTime;
  }

  getEndingDuration() {
    return Math.max(.01, Number(this.config.boltFadeDuration) || .25, Number(this.config.branchFadeDuration) || .15, Number(this.config.glowFadeDuration) || .35, Number(this.config.smokeFadeDuration) || 1.5, Number(this.config.groundArcEndingFadeDuration) || .2, Number(this.config.impactFlashEndingFadeDuration) || .24, Number(this.config.shockwaveLifetime) || .35, Number(this.config.dissipationDuration) || .35);
  }

  freezeProceduralBeamAt(delta, elapsed) {
    this.proceduralBeam.config = this.config;
    // ParticleEffect advances elapsed before the lifecycle callback. Apply
    // only this frame's delta up to the boundary before taking the snapshot.
    let intensity = this.proceduralBeam.lastIntensity || 1;
    if (this.state === EffectLifecycle.SUSTAINED) intensity = .9 + .12 * Math.sin(elapsed * this.config.flickerSpeed) + .05 * Math.sin(elapsed * 3.7);
    else if (this.state === EffectLifecycle.FORMING) intensity = 1.35 - clamp01(this.phaseTime / Math.max(.001, this.config.initialImpactDuration)) * .2;
    else if (this.state === EffectLifecycle.DESTABILIZING) intensity = 1 - clamp01(this.phaseTime / .08) * .25;
    const restrike = this.state === EffectLifecycle.SUSTAINED ? this.restrikeIntensity(this.phaseTime) : 0;
    this.proceduralBeam.update(Math.max(0, delta), elapsed, intensity, 1, restrike);
    this.proceduralBeam.freeze();
  }

  beginDissipation(elapsed = this.elapsed) {
    if (this.state === EffectLifecycle.DISSIPATING) return;
    this.state = EffectLifecycle.DISSIPATING;
    this.phaseTime = 0;
    this.endingElapsed = 0;
    this.endingStarted = true;
    this.smokeEmissionStopped = true;
    this.smokeFadeStart = elapsed;
    this.smoke.beginEnding?.(elapsed);
    this.sparks.beginEnding?.(elapsed);
    this.proceduralBeam.freeze();
  }

  triggerImpactBurst(time) {
    if (this.impactTriggered) return;
    this.impactTriggered = true;
    this.groundArcs.triggerInitialBurst(time);
    this.impact.triggerInitialBurst(time);
  }

  replayInitialImpact() {
    if (this.state === EffectLifecycle.IDLE || this.state === EffectLifecycle.FINISHED || this.state === EffectLifecycle.DISSIPATING) return this.restart();
    this.groundArcs.triggerInitialBurst(this.elapsed, true);
    this.impact.triggerInitialBurst(this.elapsed);
    const intensity = this.proceduralBeam.lastIntensity || 1;
    const restrike = this.state === EffectLifecycle.SUSTAINED ? this.proceduralBeam.restrikeAmount : 0;
    this.groundArcs.update(this.elapsed, intensity, this.visibility.groundElectricity, this.state, this.phaseTime, restrike);
    this.impact.update(this.elapsed, intensity, this.state, this.phaseTime, restrike);
    return this;
  }

  updateEffect(_delta, elapsed) {
    const c = this.config;
    const writeVisuals = this.visualUpdatesEnabled;
    this.skippedGeometryUpdates.procedural = 0;
    this.skippedGeometryUpdates.ground = 0;
    this.skippedGeometryUpdates.particles = 0;
    this.lastSkippedUploadBytes = 0;
    let intensity = 0, descent = 1;
    if (this.state === EffectLifecycle.GATHERING) { descent = clamp01(this.phaseTime / Math.max(.001, c.descendingDuration)); intensity = .35 + descent * .65; }
    else if (this.state === EffectLifecycle.FORMING) intensity = 1.35 - clamp01(this.phaseTime / Math.max(.001, c.initialImpactDuration)) * .2;
    else if (this.state === EffectLifecycle.SUSTAINED) intensity = .9 + .12 * Math.sin(elapsed * c.flickerSpeed) + .05 * Math.sin(elapsed * 3.7);
    else if (this.state === EffectLifecycle.DISSIPATING) intensity = 1;
    else if (this.state === EffectLifecycle.DESTABILIZING) intensity = 1 - clamp01(this.phaseTime / .08) * .25;

    const restrike = this.state === EffectLifecycle.SUSTAINED ? this.restrikeIntensity(this.phaseTime) : 0;

    if (this.state === EffectLifecycle.DISSIPATING) {
      const branchFade = 1 - clamp01(this.phaseTime / Math.max(.01, c.branchFadeDuration));
      const glowFade = 1 - clamp01(this.phaseTime / Math.max(.01, c.glowFadeDuration));
      const boltFade = 1 - clamp01(this.phaseTime / Math.max(.01, c.boltFadeDuration));
      this.proceduralBeam.setEndingFades({ bolt: boltFade, glow: glowFade, branches: branchFade });
      this.proceduralBeam.update(0, elapsed, intensity, descent, restrike, writeVisuals);
    } else this.proceduralBeam.update(_delta, elapsed, intensity, descent, restrike, writeVisuals);

    this.groundArcs.config = c;
    const groundEndingFade = this.state === EffectLifecycle.DISSIPATING
      ? 1 - clamp01(this.phaseTime / Math.max(.01, Number(c.groundArcEndingFadeDuration) || .2))
      : 0;
    this.groundArcs.update(elapsed, intensity, this.visibility.groundElectricity, this.state, this.phaseTime, restrike, groundEndingFade, !writeVisuals);
    this.sparks.config = c;
    this.sparks.update(elapsed, intensity, this.state, writeVisuals);
    this.impact.update(elapsed, intensity, this.state, this.phaseTime, restrike, groundEndingFade);
    const smokeFade = this.state === EffectLifecycle.DISSIPATING ? Math.max(0, 1 - clamp01(this.phaseTime / Math.max(.01, c.smokeFadeDuration))) : 1;
    const smokeIntensity = this.state === EffectLifecycle.DISSIPATING ? 1 : intensity;
    this.smokeEndingOptions.emissionStopped = this.smokeEmissionStopped;
    this.smokeEndingOptions.fade = smokeFade;
    this.smoke.update(elapsed, smokeIntensity, this.state, this.smokeEndingOptions, writeVisuals);
    this.stormCloud.update(elapsed, intensity, this.state, this.stormEndingOptions, writeVisuals);
    if (!writeVisuals) {
      this.skippedGeometryUpdates.procedural++;
      this.skippedGeometryUpdates.ground++;
      this.skippedGeometryUpdates.particles++;
      if (globalThis.__particlePreviewPerformanceEnabled === true) {
        this.lastSkippedUploadBytes += estimateGeometryBytes(this.proceduralBeam.geometry) + estimateGeometryBytes(this.groundArcs.geometry) + estimateGeometryBytes(this.sparks.geometry) + estimateGeometryBytes(this.smoke.cloud.geometry) + estimateGeometryBytes(this.stormCloud.cloud.geometry);
      }
    }
    this.elapsedSimulationTime = this.elapsed;
  }

  play() { super.play(); this.object3D.visible = true; return this; }
  restart() { this.resetEffect(); return this.play(); }
  stop() { this.playing = true; this.state = EffectLifecycle.DESTABILIZING; this.phaseTime = 0; this.object3D.visible = true; return this; }
  stopImmediate() { this.stop(); this.impact.reset(); this.state = EffectLifecycle.FINISHED; this.playing = false; this.object3D.visible = false; return this; }
  setComponentVisible(name, visible) {
    if (!(name in this.componentRoots)) return this;
    const next = Boolean(visible);
    this.visibility[name] = next;
    this.config.visibility[name] = next;
    if (name === 'mainLightning') this.proceduralBeam.mesh.visible = next && this.object3D.visible;
    else if (name === 'branches') {
      const u = this.proceduralBeam.material.uniforms;
      u.uPrimaryVisible.value = next && this.config.proceduralPrimaryVisible !== false ? 1 : 0;
      u.uSecondaryVisible.value = next && this.visibility.subBranches !== false && this.config.proceduralSecondaryVisible !== false ? 1 : 0;
    }
    else if (name === 'subBranches') {
      this.proceduralBeam.material.uniforms.uSecondaryVisible.value = next && this.visibility.branches !== false && this.config.proceduralSecondaryVisible !== false ? 1 : 0;
    }
    else this.componentRoots[name].visible = next;
    return this;
  }
  setGroundRadiusDiagnostic(visible) { this.groundArcs?.setRadiusDiagnostic(visible); return this; }
  setGroundDiagnostic(mode, temporary = true) { this.groundArcs?.setDiagnostic(mode, temporary); return this; }
  setDiagnosticMode(mode) { this.diagnosticMode = mode; }

  applySettings(values = {}) {
    const finalizePresetCapacity = Boolean(values.qualityPreset && !this.presetCapacityFinalized && this.state === EffectLifecycle.IDLE && !this.playing && !this.proceduralBeam?.initialized);
    const oldRestrikeSchedule = [this.config.proceduralRestrikeEnabled, this.config.proceduralRestrikeFrequency, this.config.proceduralRestrikeTimingVariation, this.config.randomSeed].join('|');
    if (values.qualityPreset) {
      Object.assign(this.config, QUALITY_PRESETS[values.qualityPreset] || {}, { qualityPreset: values.qualityPreset });
    }
    const { visibility, ...otherValues } = values;
    if (Object.prototype.hasOwnProperty.call(values, 'groundArcDiagnostic')) this.groundArcs.diagnosticOverride = null;
    if (this.hasExplicitSpawnDuration) delete otherValues.sustainedDuration;
    if (Object.prototype.hasOwnProperty.call(values, 'proceduralBeamDisplacement') && !Object.prototype.hasOwnProperty.call(values, 'proceduralLargeDisplacementStrength')) otherValues.proceduralLargeDisplacementStrength = values.proceduralBeamDisplacement;
    if (Object.prototype.hasOwnProperty.call(values, 'proceduralDisplacementFrequency') && !Object.prototype.hasOwnProperty.call(values, 'proceduralLargeDisplacementFrequency')) otherValues.proceduralLargeDisplacementFrequency = values.proceduralDisplacementFrequency;
    Object.assign(this.config, otherValues);
    if (this.hasExplicitSpawnDuration) this.config.loop = false;
    if (!this.hasExplicitSpawnDuration && Object.prototype.hasOwnProperty.call(values, 'sustainedDuration')) {
      this.requestedSustainedDuration = Math.max(0, Number(this.config.sustainedDuration) || 0);
      this.effectiveSustainedDuration = this.requestedSustainedDuration;
    }
    const newRestrikeSchedule = [this.config.proceduralRestrikeEnabled, this.config.proceduralRestrikeFrequency, this.config.proceduralRestrikeTimingVariation, this.config.randomSeed].join('|');
    if (newRestrikeSchedule !== oldRestrikeSchedule || Object.prototype.hasOwnProperty.call(values, 'sustainedDuration')) {
      this.buildRestrikeSchedule(this.state === EffectLifecycle.SUSTAINED ? this.phaseTime : 0);
    }
    if (visibility) Object.assign(this.config.visibility, visibility);
    this.visibility = { ...this.config.visibility };
    if (Object.prototype.hasOwnProperty.call(values, 'animationSpeed')) this.playbackRate = Number(this.config.animationSpeed) || 1;
    this.loop = Boolean(this.config.loop);
    this.proceduralBeam.applySettings(this.config, finalizePresetCapacity);
    this.groundArcs.applySettings(this.config);
    this.sparks.applySettings(this.config, finalizePresetCapacity);
    this.impact.applySettings(this.config);
    this.smoke.applySettings(this.config, finalizePresetCapacity);
    this.stormCloud.applySettings(this.config);
    if (finalizePresetCapacity) this.presetCapacityFinalized = true;
    this.config.lightningRenderMode = 'procedural';
    this.proceduralBeam.mesh.visible = this.visibility.mainLightning !== false && this.object3D.visible;
    return this;
  }

  setPosition(x, y, z) { this.object3D.position.set(x, y, z); return this; }
  setSpeed(value) { if (!Number.isFinite(value) || value <= 0) throw new RangeError('Speed must be greater than 0.'); this.spawnSpeed = value; return this; }
  resume() { if (this.state === EffectLifecycle.FINISHED) this.restart(); else this.play(); return this; }
  isFinished() { return this.state === EffectLifecycle.FINISHED; }
  getDiagnostics() {
    const sustainedDuration = this.effectiveSustainedDuration;
    const sustainedElapsed = this.state === EffectLifecycle.SUSTAINED ? this.phaseTime : this.sustainedElapsed;
    const beamFrozen = this.proceduralBeam.frozen;
    const endingElapsed = this.state === EffectLifecycle.DISSIPATING ? this.phaseTime : this.endingElapsed || 0;
    const ground = this.groundArcs.getDiagnostics();
    const beamVisible = this.object3D.visible && this.proceduralBeam.mesh.visible;
    const groundTriangles = this.object3D.visible ? ground.triangles : 0;
    const groundDrawCalls = this.object3D.visible ? ground.drawCalls : 0;
    const mainBoltTriangles = beamVisible ? this.proceduralBeam.mainBoltTriangles : 0;
    const primaryBranchTriangles = beamVisible ? this.proceduralBeam.primaryBranchTriangles : 0;
    const secondaryBranchTriangles = beamVisible ? this.proceduralBeam.secondaryBranchTriangles : 0;
    const beamTriangles = beamVisible ? this.proceduralBeam.geometry.drawRange.count / 3 : 0;
    const impactTriangles = this.object3D.visible
      ? (this.impact.initialFlashGroup.visible ? 4 : 0) + (this.impact.plasma.visible ? 2 : 0) + (this.impact.shockwave.visible ? Math.min(this.impact.shockwave.geometry.drawRange.count, this.impact.shockwave.geometry.index?.count ?? this.impact.shockwave.geometry.attributes.position.count) / 3 : 0)
      : 0;
    const smokeTriangles = this.object3D.visible && this.smoke.cloud.mesh.visible ? (this.smoke.cloud.geometry.drawRange.count === Infinity ? this.smoke.cloud.geometry.index.count : this.smoke.cloud.geometry.drawRange.count) / 3 * this.smoke.cloud.geometry.instanceCount : 0;
    const stormCloudTriangles = this.object3D.visible && this.stormCloud.cloud.mesh.visible ? (this.stormCloud.cloud.geometry.drawRange.count === Infinity ? this.stormCloud.cloud.geometry.index.count : this.stormCloud.cloud.geometry.drawRange.count) / 3 * this.stormCloud.cloud.geometry.instanceCount : 0;
    const impactDrawCalls = this.object3D.visible
      ? (this.impact.initialFlashGroup.visible ? 2 : 0) + (this.impact.plasma.visible ? 1 : 0) + (this.impact.shockwave.visible ? 1 : 0)
      : 0;
    const totalTriangles = beamTriangles + groundTriangles + impactTriangles + smokeTriangles + stormCloudTriangles;
    const otherDrawCalls = 0;
    const smokeDrawCalls = this.object3D.visible ? Number(this.smoke.cloud.mesh.visible) + Number(this.stormCloud.cloud.mesh.visible) : 0;
    const totalEffectDrawCalls = Number(beamVisible) + groundDrawCalls + impactDrawCalls + smokeDrawCalls + otherDrawCalls;
    return { instanceId: this.instanceId, state: this.state, phaseElapsed: this.phaseTime, elapsedSimulationTime: this.elapsed, elapsedRealTime: this.elapsedRealTime, activeLightningSegments: this.proceduralBeam.count, activeBranches: this.proceduralBeam.visiblePrimary, activeSubBranches: this.proceduralBeam.visibleSecondary, activeGroundArcs: this.groundArcs.activeArcs, activeGroundBranches: this.groundArcs.activeBranches, groundArcDrawCalls: groundDrawCalls, groundArcTriangles: groundTriangles, groundArcVertices: this.object3D.visible ? ground.vertices : 0, groundArcAllocatedVertexCapacity: ground.allocatedVertexCapacity, groundArcTextureCount: ground.textureCount, groundSubmittedIndexCount: this.object3D.visible ? ground.submittedIndexCount : 0, groundAllocatedIndexCapacity: ground.allocatedIndexCapacity, groundUnusedIndexCapacity: ground.allocatedIndexCapacity - (this.object3D.visible ? ground.submittedIndexCount : 0), impactDrawCalls, activeSparks: this.sparks.activeCount, activeSmokeParticles: this.smoke.activeCount, smokeAnimationActive: Boolean(this.playing && this.smoke.activeCount > 0), beamAnimationFrozen: beamFrozen, branchAnimationFrozen: this.proceduralBeam.frozen, electricalAnimationFrozen: beamFrozen, electricalAnimationClock: this.proceduralBeam.animationClock, pathEvolutionClock: this.proceduralBeam.pathClock, restrikesEnabled: Boolean(this.config.proceduralRestrikeEnabled), restrikeIntensity: this.proceduralBeam.restrikeAmount, activePrimaryBranches: this.proceduralBeam.visiblePrimary, activeSecondaryBranches: this.proceduralBeam.visibleSecondary, orphanedSecondaryBranches: this.proceduralBeam.orphanedSecondaryBranches, maximumBranchAttachmentError: this.proceduralBeam.maxBranchAttachmentError, branchRegenerationEnabled: Boolean(procedural && this.config.proceduralBranchEnabled !== false && this.state !== EffectLifecycle.DISSIPATING && !this.proceduralBeam.frozen), endingElapsed,  lightningRenderMode: this.config.lightningRenderMode, beamDiagnostic: this.config.proceduralDiagnostic, beamDrawCalls: beamVisible ? 1 : 0, beamSegments: this.proceduralBeam.count, primaryBeamBranches: this.proceduralBeam.activePrimary, secondaryBeamBranches: this.proceduralBeam.activeSecondary, mainBoltTriangles, primaryBranchTriangles, secondaryBranchTriangles, impactTriangles, smokeTriangles, otherTriangles: stormCloudTriangles, totalEffectTriangles: totalTriangles, totalEffectDrawCalls, beamAllocatedIndexCapacity: this.proceduralBeam.geometry.index.count, beamSubmittedIndexCount: beamVisible ? this.proceduralBeam.geometry.drawRange.count : 0, beamUnusedIndexCapacity: this.proceduralBeam.geometry.index.count - (beamVisible ? this.proceduralBeam.geometry.drawRange.count : 0), requestedDuration: this.requestedSustainedDuration, effectiveSustainedDuration: sustainedDuration, sustainedElapsed, sustainedRemaining: Math.max(0, sustainedDuration - sustainedElapsed), totalSimulationElapsed: this.elapsed, totalRealElapsed: this.elapsedRealTime, animationSpeed: this.playbackRate * this.spawnSpeed, activeLights: [this.impact.impactLight, this.impact.upperLight].filter(light => light.visible && light.intensity > 0).length, brightness: { core: this.config.proceduralCoreBrightness, glow: this.config.proceduralGlowBrightness, branches: this.config.proceduralBranchBrightness }, position: this.object3D.position.toArray(), radiusMultiplier: this.spawnInfo?.radius ?? 1, scaleMultiplier: this.spawnInfo?.scale ?? 1, animationSpeedMultiplier: this.spawnInfo?.speed ?? this.spawnSpeed };
  }
  getRuntimeDiagnostics() { return this.getDiagnostics(); }
  setAdaptiveQuality(settings = {}) {
    if (!this.adaptiveQualityBase) {
      const keys = ['sparkCount', 'sparkEmissionRate', 'smokeCount', 'smokeEmissionRate', 'stormCloudCount', 'proceduralPrimaryBranchCount', 'proceduralSecondaryBranchCount', 'groundArcCount', 'groundArcBranchCount'];
      this.adaptiveQualityBase = Object.fromEntries(keys.map(key => [key, this.config[key]]));
      this.adaptiveVisibility = { ...this.config.visibility };
      this.adaptiveShockwaveEnabled = this.config.shockwaveEnabled !== false;
    }
    const scale = (key, multiplier = 1) => {
      const base = Number(this.adaptiveQualityBase[key]) || 0;
      const factor = Number.isFinite(Number(multiplier)) ? Math.max(0, Number(multiplier)) : 1;
      this.config[key] = Math.max(base > 0 && factor > 0 ? 1 : 0, Math.floor(base * factor));
    };
    scale('sparkCount', settings.particleMultiplier);
    scale('sparkEmissionRate', settings.particleMultiplier);
    scale('smokeCount', settings.smokeMultiplier);
    scale('smokeEmissionRate', settings.smokeMultiplier);
    scale('stormCloudCount', settings.smokeMultiplier);
    scale('proceduralPrimaryBranchCount', settings.branchMultiplier);
    scale('proceduralSecondaryBranchCount', settings.branchMultiplier);
    scale('groundArcCount', settings.groundArcMultiplier);
    scale('groundArcBranchCount', settings.groundArcMultiplier);
    const minimal = settings.secondaryEffects === 'MINIMAL';
    const reduced = settings.secondaryEffects !== 'FULL';
    this.setComponentVisible('shockwave', this.adaptiveVisibility.shockwave !== false && !minimal);
    this.setComponentVisible('plasmaGlow', this.adaptiveVisibility.plasmaGlow !== false && !minimal);
    this.setComponentVisible('stormCloud', this.adaptiveVisibility.stormCloud !== false && !reduced);
    this.config.shockwaveEnabled = this.adaptiveShockwaveEnabled && !minimal;
    return this;
  }
  resetEffect() { this.phaseTime = 0; this.restrikeEventIndex = 0; this.sustainedElapsed = 0; this.endingElapsed = 0; this.endingStarted = false; this.impactTriggered = false; this.smokeEmissionStopped = false; this.elapsed = 0; this.elapsedRealTime = 0; this.state = EffectLifecycle.IDLE; this.playing = false; this.object3D.visible = false; this.proceduralBeam.reset(); this.proceduralBeam.mesh.visible = false; this.groundArcs.reset(); this.sparks.points.visible = false; this.sparks.reset?.(); this.impact.reset(); this.impact.update(0, 0, 'IDLE', 0); this.smoke.reset?.(); this.smoke.cloud.mesh.visible = false; this.stormCloud.cloud.mesh.visible = false; }
  dispose() { if (this.disposed) return; this.disposed = true; this.playing = false; this.components.forEach(component => component.dispose?.()); super.dispose(); for (const url of this.acquiredTextureUrls) releaseTexture(url); this.acquiredTextureUrls.length = 0; }
}

export function spawnThunderBolt(x, y, z, duration, radius = 1, scale = 1, speed = 1, options = {}) {
  if (![x, y, z, duration, radius, scale, speed].every(Number.isFinite) || duration < 0 || radius <= 0 || scale <= 0 || speed <= 0) throw new RangeError('spawnThunderBolt parameters are invalid');
  const base = thunderBoltConfig(options.tuning || {});
  const config = { ...base, sustainedDuration: duration, loop: false, impactRadius: base.impactRadius * radius, groundSpreadRadius: base.groundSpreadRadius * radius, groundArcMinimumLength: base.groundArcMinimumLength * radius, groundArcMaximumLength: base.groundArcMaximumLength * radius, groundArcRadiusMultiplier: radius, shockwaveRadiusMultiplier: radius };
  const effect = new ThunderBoltEffect({ ...config, position: new THREE.Vector3(x, y, z), spawnSpeed: speed, scene: options.scene, lightManager: options.lightManager, textureUrls: options.textureUrls, textures: options.textures, instanceId: options.instanceId, spawnInfo: { x, y, z, duration, radius, scale, speed } });
  effect.object3D.scale.multiplyScalar(scale);
  return effect;
}
