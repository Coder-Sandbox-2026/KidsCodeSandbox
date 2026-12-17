import * as THREE from 'three';

const seededValue = (seed, index) => {
  const value = Math.sin(seed * 12.9898 + index * 78.233) * 43758.5453;
  return value - Math.floor(value);
};

export class ThunderBoltSparks {
  constructor(config) {
    this.config = config;
    this.capacity = Math.max(1, Math.floor(Number(config.sparkCount) || 0));
    this.randomSeed = Number(config.randomSeed) + 719;
    this.positions = new Float32Array(this.capacity * 3);
    this.sizes = new Float32Array(this.capacity);
    this.alpha = new Float32Array(this.capacity);
    this.seeds = new Float32Array(this.capacity * 6);
    for (let i = 0; i < this.capacity * 6; i++) this.seeds[i] = seededValue(this.randomSeed, i);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    geometry.setDrawRange(0, 0);
    this.geometry = geometry;
    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color('#aab7ff') },
        uBrightness: { value: config.sparkBrightness },
        uOpacity: { value: config.sparkOpacity },
        uStretch: { value: config.sparkStretch }
      },
      vertexShader: 'attribute float aSize;attribute float aAlpha;uniform float uStretch;varying float vAlpha;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=aSize*(240.0/(-mv.z))*mix(1.,uStretch,aAlpha);vAlpha=aAlpha;gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'uniform vec3 uColor;uniform float uBrightness;uniform float uOpacity;varying float vAlpha;void main(){vec2 q=gl_PointCoord-.5;float a=smoothstep(.5,.12,length(q));if(a<.01)discard;gl_FragColor=vec4(uColor*uBrightness,a*vAlpha*uOpacity);}'
    });
    this.points = new THREE.Points(geometry, this.material);
    this.points.frustumCulled = true;
    this.activeCount = 0;
    this.endingTime = null;
    this.endingAges = null;
    this.updateBounds();
  }

  ensureCapacity(required, allowShrink = false) {
    const count = Math.max(0, Math.floor(Number(required) || 0));
    if ((!allowShrink && count <= this.capacity) || (allowShrink && count === this.capacity)) return;
    const nextCapacity = Math.max(1, count);
    const oldPositions = this.positions, oldSizes = this.sizes, oldAlpha = this.alpha;
    const oldSeeds = this.seeds;
    this.capacity = nextCapacity;
    this.positions = new Float32Array(nextCapacity * 3);
    this.sizes = new Float32Array(nextCapacity);
    this.alpha = new Float32Array(nextCapacity);
    this.seeds = new Float32Array(nextCapacity * 6);
    if (!allowShrink) { this.positions.set(oldPositions); this.sizes.set(oldSizes); this.alpha.set(oldAlpha); this.seeds.set(oldSeeds); }
    for (let i = 0; i < this.seeds.length; i++) this.seeds[i] = seededValue(this.randomSeed, i);
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    this.endingAges = null;
  }

  markActive(attribute, itemSize, count) {
    if (!count) return;
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(0, count * itemSize);
    attribute.needsUpdate = true;
  }

  beginEnding(time) {
    if (this.endingTime !== null) return;
    this.endingTime = Math.max(0, Number(time) || 0);
    this.endingAges = new Float32Array(this.capacity);
    for (let i = 0; i < this.capacity; i++) {
      const lifetime = Math.max(.01, Number(this.config.sparkLifetime) || 1.2);
      this.endingAges[i] = (this.endingTime * this.config.animationSpeed + this.seeds[i * 6] * lifetime) % lifetime;
    }
    this.endingCount = this.activeCount;
  }

  update(time, intensity, phase, writeVisual = true) {
    const c = this.config;
    this.ensureCapacity(c.sparkCount);
    const count = Math.min(c.sparkCount, this.capacity);
    const emittedCount = Math.min(count, Math.max(0, Math.floor(c.sparkEmissionRate * c.sparkLifetime)));
    if (phase === 'DISSIPATING' && this.endingTime === null) this.beginEnding(time);
    if (phase !== 'DISSIPATING' && phase !== 'FINISHED') { this.endingTime = null; this.endingAges = null; }
    const active = phase === 'GATHERING' ? Math.floor(emittedCount * Math.min(1, time / Math.max(.001, c.descendingDuration))) : phase === 'DISSIPATING' ? Math.min(emittedCount, this.endingCount ?? this.activeCount) : emittedCount;
    let aliveCount = 0;
    for (let i = 0; i < count; i++) {
      const j = i * 6;
      const lifetime = Math.max(.01, Number(c.sparkLifetime) || 1.2);
      const age = phase === 'DISSIPATING' && this.endingAges ? this.endingAges[i] + Math.max(0, time - this.endingTime) * c.animationSpeed : (time * c.animationSpeed + this.seeds[j] * lifetime) % lifetime;
      const life = Math.max(0, 1 - age / lifetime);
      const visible = i < active && life > 0;
      if (!visible) continue;
      const output = aliveCount++;
      if (!writeVisual) continue;
      const velocity = c.sparkMinVelocity + this.seeds[j + 1] * (c.sparkMaxVelocity - c.sparkMinVelocity);
      const angle = this.seeds[j + 2] * Math.PI * 2;
      const r = age * velocity;
      const y = c.groundOffset + .1 + age * (velocity * (.45 + this.seeds[j + 3] * .55)) - c.sparkGravity * age * age * .5;
      this.positions[i * 3] = Math.cos(angle) * r * (1 + this.seeds[j + 4] * .2);
      this.positions[i * 3 + 1] = Math.max(c.groundOffset, y);
      this.positions[i * 3 + 2] = Math.sin(angle) * r * (1 + this.seeds[j + 5] * .2);
      this.positions[output * 3] = this.positions[i * 3];
      this.positions[output * 3 + 1] = this.positions[i * 3 + 1];
      this.positions[output * 3 + 2] = this.positions[i * 3 + 2];
      this.sizes[output] = c.sparkSize * (.7 + this.seeds[j + 4] * c.sparkSizeVariation);
      this.alpha[output] = life * intensity;
    }
    this.activeCount = aliveCount;
    if (writeVisual) {
      this.geometry.setDrawRange(0, aliveCount);
      this.markActive(this.geometry.attributes.position, 3, aliveCount);
      this.markActive(this.geometry.attributes.aSize, 1, aliveCount);
      this.markActive(this.geometry.attributes.aAlpha, 1, aliveCount);
    }
    this.material.uniforms.uBrightness.value = c.sparkBrightness;
    this.material.uniforms.uOpacity.value = c.sparkOpacity;
    this.material.uniforms.uStretch.value = c.sparkStretch;
    this.points.visible = c.visibility?.sparks !== false && aliveCount > 0;
  }

  applySettings(config, allowShrink = false) {
    this.config = config;
    this.ensureCapacity(config.sparkCount, allowShrink);
    const nextSeed = Number(config.randomSeed) + 719;
    if (nextSeed !== this.randomSeed) {
      this.randomSeed = nextSeed;
      for (let i = 0; i < this.seeds.length; i++) this.seeds[i] = seededValue(nextSeed, i);
      this.endingAges = null;
    }
    this.updateBounds();
    this.material.uniforms.uBrightness.value = config.sparkBrightness;
    this.material.uniforms.uOpacity.value = config.sparkOpacity;
    this.material.uniforms.uStretch.value = config.sparkStretch;
    this.geometry.setDrawRange(0, Math.min(config.sparkCount, this.capacity));
  }

  updateBounds() {
    const lifetime = Math.max(.01, Number(this.config.sparkLifetime) || 1.2);
    const speed = Math.max(0, Number(this.config.sparkMaxVelocity) || 0);
    const extent = lifetime * speed * 1.25 + Math.max(0, Number(this.config.sparkSize) || 0);
    const vertical = lifetime * speed + Math.max(0, Number(this.config.groundOffset) || 0) + Math.max(0, Number(this.config.sparkSize) || 0);
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, Number(this.config.groundOffset) || 0, 0), Math.hypot(extent, vertical));
  }

  reset() { this.activeCount = 0; this.endingTime = null; this.endingAges = null; this.endingCount = 0; this.alpha.fill(0); this.geometry.setDrawRange(0, 0); this.markActive(this.geometry.attributes.aAlpha, 1, this.capacity); }

  dispose() { this.geometry.dispose(); this.material.dispose(); }
}
