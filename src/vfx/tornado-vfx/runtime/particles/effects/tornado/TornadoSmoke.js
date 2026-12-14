import * as THREE from 'three';
import {BillboardCloud} from '../../utilities/billboards.js';
export class TornadoSmoke {
  constructor(config, texture, options = {}) {
    this.config = config;
    this.isStorm = options.isStorm || false;
    this.options = {
      count: config.smokeCount, grid: [3, 3], color: config.smokeColor,
      yMin: .15, yMax: config.height, radialScale: 1, sizeMin: .7, sizeMax: 1.8,
      speed: .35, opacity: config.smokeOpacity, brightness: config.smokeBrightness,
      shadingInfluence: config.smokeShadingInfluence, edgeSoftness: config.smokeEdgeSoftness,
      ...options,
    };
    this.capacity = this.options.count;
    this.activeCount = this.capacity;
    this.group = new THREE.Group();
    this.cloud = new BillboardCloud({
      texture, count: this.capacity, grid: this.options.grid, color: this.options.color,
      opacity: this.options.opacity, brightness: this.options.brightness,
      shadingInfluence: this.options.shadingInfluence, edgeSoftness: this.options.edgeSoftness, mode: 3,
    });
    this.group.add(this.cloud.mesh);
    this.seeds = new Float32Array(this.capacity * 5);
    for (let i = 0; i < this.seeds.length; i++) this.seeds[i] = Math.random();
  }

  setParticleCount(value) {
    this.activeCount = Math.max(0, Math.min(this.capacity, Math.round(Number(value) || 0)));
    this.options.count = this.activeCount;
    this.cloud.geometry.instanceCount = this.activeCount;
    this.cloud.mesh.visible = this.activeCount > 0;
  }

  update(time, field, intensity) {
    const o = this.options;
    const c = this.config;
    const yMin = this.isStorm ? c.height * .72 : o.yMin;
    const yMax = c.height;
    this.cloud.setColorSettings(this.isStorm ? c.stormColor : c.smokeColor, this.isStorm ? c.stormBrightness : c.smokeBrightness, 0);
    this.cloud.setOpacity((this.isStorm ? c.stormOpacity : c.smokeOpacity) * intensity);
    this.cloud.setShadingInfluence(this.isStorm ? c.stormContrast : c.smokeShadingInfluence);
    this.cloud.setEdgeSoftness(this.isStorm ? c.stormEdgeSoftness : c.smokeEdgeSoftness);
    for (let i = 0; i < this.activeCount; i++) {
      const j = i * 5;
      const life = (this.seeds[j] + time * o.speed * (.7 + this.seeds[j + 1] * .7)) % 1;
      const y = yMin + life * (yMax - yMin);
      const center = field.centerAt(y, time);
      const radius = field.radiusAt(y) * o.radialScale * (.42 + this.seeds[j + 1] * .7)
        * (1 + .1 * Math.sin(time * 2 + this.seeds[j + 2] * 15));
      const angle = this.seeds[j + 2] * Math.PI * 2 + field.angleAt(y, time) * (1.02 + this.seeds[j + 3] * .25)
        + Math.sin(time * 1.3 + this.seeds[j + 4] * 9) * .18;
      const x = center.x + Math.cos(angle) * radius;
      const z = center.z + Math.sin(angle) * radius;
      const size = o.sizeMin + (o.sizeMax - o.sizeMin) * this.seeds[j + 3];
      const pulse = .82 + .22 * Math.sin(time * 2.2 + this.seeds[j + 4] * 20);
      const fade = Math.min(1, life * 8, (1 - life) * 5);
      this.cloud.updateInstance(i, x, y, z, size * pulse, size * pulse * (.75 + this.seeds[j + 4] * .5),
        this.seeds[j + 4] * Math.PI + time * (.2 + this.seeds[j + 1]), Math.floor(this.seeds[j] * 9), fade);
    }
    if (this.activeCount > 0) this.cloud.commit();
  }
}




