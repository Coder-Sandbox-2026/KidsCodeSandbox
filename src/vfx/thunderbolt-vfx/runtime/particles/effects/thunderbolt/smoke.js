import * as THREE from 'three';
import { BillboardCloud } from '../../utilities/billboards.js';

const clamp01 = value => Math.max(0, Math.min(1, value));
const seededValue = (seed, index) => {
  const value = Math.sin(seed * 12.9898 + index * 78.233) * 43758.5453;
  return value - Math.floor(value);
};

export class ThunderBoltSmoke {
  constructor(config, texture, isStorm = false) {
    this.config = config;
    this.isStorm = isStorm;
    this.randomSeed = Number(config.randomSeed) + (isStorm ? 301 : 151);
    const count = Math.max(1, isStorm ? config.stormCloudCount : config.smokeCount);
    this.count = count;
    this.group = new THREE.Group();
    this.cloud = new BillboardCloud({
      texture,
      count,
      grid: [4, 4],
      color: isStorm ? config.stormCloudColor : config.smokeColor,
      opacity: isStorm ? config.stormCloudOpacity : config.smokeOpacity,
      brightness: isStorm ? config.stormCloudBrightness : config.smokeBrightness,
      shadingInfluence: isStorm ? config.stormCloudDensity : config.smokeElectricalInfluence,
      edgeSoftness: 1,
      mode: 3,
      randomSeed: this.randomSeed
    });
    this.group.add(this.cloud.mesh);
    this.cloud.mesh.frustumCulled = true;
    this.seeds = new Float32Array(count * 5);
    for (let i = 0; i < this.seeds.length; i++) this.seeds[i] = seededValue(this.randomSeed, i);
    this.activeCount = count;
    this.emissionCutoff = null;
    this.endingTime = null;
    this.endingLife = null;
    this.currentIntensity = 1;
    this.currentEndingFade = 1;
    this.updateBounds();
  }

  beginEnding(time) {
    if (this.isStorm || this.endingTime !== null) return;
    this.endingTime = Math.max(0, Number(time) || 0);
    this.emissionCutoff = this.activeCount;
    this.endingLife = new Float32Array(this.count);
    for (let i = 0; i < this.count; i++) this.endingLife[i] = (this.seeds[i * 5] + this.endingTime * .08) % 1;
  }

  update(time, intensity, phase, ending = {}, writeVisual = true) {
    const c = this.config;
    const storm = this.isStorm;
    this.currentIntensity = intensity;
    this.currentEndingFade = ending.fade ?? 1;
    const configuredCount = storm ? Math.min(c.stormCloudCount, this.count) : Math.min(c.smokeCount, this.count);
    const naturalEmissionCount = storm ? configuredCount : Math.min(configuredCount, Math.max(0, Math.floor(c.smokeEmissionRate * c.smokeLifetime)));
    if (ending.emissionStopped && this.endingTime === null) this.beginEnding(time);
    if (!ending.emissionStopped && !storm) this.emissionCutoff = null;
    const emittedCount = !storm && ending.emissionStopped ? Math.min(naturalEmissionCount, this.emissionCutoff ?? naturalEmissionCount) : naturalEmissionCount;
    let aliveCount = 0;
    for (let i = 0; i < configuredCount; i++) {
      const j = i * 5;
      const loopingLife = (this.seeds[j] + time * (storm ? .025 : .08)) % 1;
      const endingLife = !storm && this.endingLife ? this.endingLife[i] + Math.max(0, time - this.endingTime) * .08 : loopingLife;
      const life = clamp01(endingLife);
      const finished = !storm && this.endingLife && endingLife >= 1;
      const visible = i < emittedCount && !finished;
      if (!visible) continue;
      const outputIndex = aliveCount++;
      if (!writeVisual) continue;
      const radius = storm ? c.stormCloudRadius : c.smokeSpreadRadius;
      const turbulence = storm ? c.stormCloudTurbulence : c.smokeTurbulence;
      const angle = this.seeds[j + 1] * 6.28 + time * (storm ? .12 : .12);
      const wobble = Math.sin(time * (storm ? .7 : 1.3) + this.seeds[j + 2] * 6.28) * turbulence * .22;
      const x = Math.cos(angle) * radius * (.2 + this.seeds[j + 2] * .8) + wobble;
      const z = Math.sin(angle) * radius * (.2 + this.seeds[j + 2] * .8) + Math.cos(angle * 1.7 + time) * turbulence * .16;
      const y = storm ? c.stormCloudHeightOffset + (this.seeds[j + 3] - .5) * radius * .55 + wobble * .35 : c.groundOffset + life * c.smokeUpwardSpeed * c.smokeLifetime + (this.seeds[j + 3] - .5) * .7;
      const size = storm ? c.stormCloudParticleSize * (.7 + this.seeds[j + 4] * .7) : c.smokeParticleSize * (.65 + this.seeds[j + 4] * c.smokeSizeVariation);
      const fade = !visible ? 0 : storm ? .75 : Math.min(1, life * 7, (1 - life) * 3);
      this.cloud.updateInstance(outputIndex, x, y, z, size, size * (.7 + this.seeds[j + 4] * .45), this.seeds[j + 2] * 6.28 + time * (storm ? .08 : c.smokeRotationSpeed), Math.floor(this.seeds[j] * 16), fade);
    }
    this.activeCount = aliveCount;
    this.cloud.setColorSettings(storm ? c.stormCloudColor : c.smokeColor, (storm ? c.stormCloudBrightness : c.smokeBrightness) * (1 + intensity * (storm ? c.stormCloudElectricalInfluence : c.smokeElectricalInfluence)), 0);
    this.cloud.setShadingInfluence(storm ? c.stormCloudDensity : c.smokeElectricalInfluence);
    this.cloud.setOpacity((storm ? c.stormCloudOpacity : c.smokeOpacity) * intensity * (storm ? 1 : (ending.fade ?? 1)));
    if (writeVisual) this.cloud.commit(aliveCount);
    this.cloud.mesh.visible = (storm ? c.visibility?.stormCloud : c.visibility?.impactSmoke) !== false && (storm ? intensity > .002 : this.activeCount > 0);
  }

  applySettings(c, allowShrink = false) {
    this.config = c;
    const requestedCount = Math.max(0, Math.floor(Number(this.isStorm ? c.stormCloudCount : c.smokeCount) || 0));
    if (requestedCount > this.count || (allowShrink && requestedCount < this.count)) {
      const previous = this.seeds;
      this.seeds = new Float32Array(requestedCount * 5);
      if (!allowShrink) this.seeds.set(previous);
      for (let i = allowShrink ? 0 : previous.length; i < this.seeds.length; i++) this.seeds[i] = seededValue(this.randomSeed, i);
      this.count = requestedCount;
      if (this.endingLife) { const ages = new Float32Array(requestedCount); if (!allowShrink) ages.set(this.endingLife); this.endingLife = ages; }
    }
    const nextSeed = Number(c.randomSeed) + (this.isStorm ? 301 : 151);
    if (nextSeed !== this.randomSeed) {
      this.randomSeed = nextSeed;
      for (let i = 0; i < this.seeds.length; i++) this.seeds[i] = seededValue(nextSeed, i);
      this.cloud.randomSeed = nextSeed;
      for (let i = 0; i < this.cloud.variation.length; i++) this.cloud.variation[i] = seededValue(nextSeed, i + 813);
      this.cloud.geometry.attributes.aVariation.needsUpdate = true;
    }
    this.cloud.resize(requestedCount, allowShrink);
    this.updateBounds();
    const brightness = this.isStorm ? c.stormCloudBrightness : c.smokeBrightness;
    const electrical = this.isStorm ? c.stormCloudElectricalInfluence : c.smokeElectricalInfluence;
    this.cloud.setColorSettings(this.isStorm ? c.stormCloudColor : c.smokeColor, brightness * (1 + this.currentIntensity * electrical), 0);
    this.cloud.setShadingInfluence(this.isStorm ? c.stormCloudDensity : c.smokeElectricalInfluence);
    this.cloud.setOpacity((this.isStorm ? c.stormCloudOpacity : c.smokeOpacity) * this.currentIntensity * (this.isStorm ? 1 : this.currentEndingFade));
  }

  updateBounds() {
    const c = this.config;
    const radius = this.isStorm ? Math.max(0, Number(c.stormCloudRadius) || 0) : Math.max(0, Number(c.smokeSpreadRadius) || 0);
    const turbulence = Math.max(0, Number(this.isStorm ? c.stormCloudTurbulence : c.smokeTurbulence) || 0);
    const size = Math.max(0, Number(this.isStorm ? c.stormCloudParticleSize : c.smokeParticleSize) || 0) * 1.5;
    const vertical = this.isStorm
      ? Math.abs(Number(c.stormCloudHeightOffset) || 0) + radius * .3 + turbulence + size
      : Math.abs(Number(c.groundOffset) || 0) + Math.max(0, Number(c.smokeUpwardSpeed) || 0) * Math.max(0, Number(c.smokeLifetime) || 0) + size;
    const horizontal = radius + turbulence + size;
    this.cloud.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Math.hypot(horizontal, vertical));
  }

  reset() {
    this.activeCount = this.count;
    this.emissionCutoff = null;
    this.endingTime = null;
    this.endingLife = null;
    this.currentIntensity = 1;
    this.currentEndingFade = 1;
  }

  dispose() { this.cloud.geometry.dispose(); this.cloud.material.dispose(); }
}
