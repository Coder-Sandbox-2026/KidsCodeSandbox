import * as THREE from 'three';

const additive = THREE.AdditiveBlending;
const clamp01 = value => Math.max(0, Math.min(1, value));
const hash = (seed, index) => {
  const x = Math.sin(seed * 12.9898 + index * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

function lineMaterial(color, brightness, opacity) {
  return new THREE.ShaderMaterial({
    transparent: true, depthTest: true, depthWrite: false, blending: additive,
    uniforms: { uColor: { value: new THREE.Color(color) }, uBrightness: { value: brightness }, uOpacity: { value: opacity } },
    vertexShader: 'varying float vDepth; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vDepth=clamp(1.0/(-mv.z*.035),.35,1.); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'uniform vec3 uColor; uniform float uBrightness; uniform float uOpacity; varying float vDepth; void main(){ gl_FragColor=vec4(uColor*uBrightness,uOpacity*vDepth); }'
  });
}

export class LightningRibbon {
  constructor(config, profileTexture) {
    this.config = config;
    this.maxSegments = 128;
    this.maxStrands = 3;
    this.path = Array.from({ length: this.maxSegments + 1 }, () => new THREE.Vector3());
    this.strandPaths = [];
    this.lastRegeneration = -Infinity;
    this.visualDirty = false;
    this.seed = config.randomSeed;
    this.group = new THREE.Group();
    this.profileTexture = profileTexture;
    this.core = this.makeRibbon(config.coreColor, config.coreBrightness, config.opacity, config.coreThickness, 0);
    this.inner = this.makeRibbon(config.innerGlowColor, config.glowBrightness, config.opacity * .9, config.innerGlowWidth, 0);
    this.outer = this.makeRibbon(config.outerGlowColor, config.glowBrightness * .55, config.opacity * .62, config.outerGlowWidth, 0);
    this.group.add(this.outer.mesh, this.inner.mesh, this.core.mesh);
    this.visibleState = { mainLightning: true, innerGlow: true, outerGlow: true };
  }

  makeRibbon(color, brightness, opacity, width, axis) {
    const segments = this.maxSegments * this.maxStrands;
    const positions = new Float32Array(segments * 4 * 3);
    const uvs = new Float32Array(segments * 4 * 2);
    const indices = [];
    for (let i = 0; i < segments; i++) {
      const v = i * 4;
      indices.push(v, v + 1, v + 2, v, v + 2, v + 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.setDrawRange(0, 0);
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, this.config.lightningHeight * .5, 0), this.config.lightningHeight + this.config.lateralDisplacement + width);
    const material = new THREE.ShaderMaterial({
      transparent: true, depthTest: true, depthWrite: false, blending: additive,
      side: THREE.DoubleSide, uniforms: {
        uProfile: { value: this.profileTexture },
        uColor: { value: new THREE.Color(color) },
        uBrightness: { value: brightness }, uOpacity: { value: opacity }
      },
      vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform sampler2D uProfile; uniform vec3 uColor; uniform float uBrightness; uniform float uOpacity; varying vec2 vUv; void main(){float profile=texture2D(uProfile,vec2(.5,vUv.y)).a;float edge=1.-abs(vUv.x-.5)*1.75;float a=max(0.,profile*edge)*uOpacity; if(a<.002)discard;gl_FragColor=vec4(uColor*uBrightness,a);}'
    });
    return { geometry, material, mesh: new THREE.Mesh(geometry, material), width, axis };
  }

  regenerate(time, progress = 1, writeVisual = true) {
    const c = this.config;
    const count = Math.max(8, Math.min(this.maxSegments, Math.round(c.segmentCount)));
    const now = time;
    const regeneratePath = now - this.lastRegeneration >= 1 / Math.max(.1, c.regenerationFrequency) || this.path[0].lengthSq() === 0;
    if (!regeneratePath && !(writeVisual && this.visualDirty)) return;
    if (regeneratePath) this.lastRegeneration = now;
    if (regeneratePath) {
    const seed = this.seed + Math.floor(now * c.regenerationFrequency);
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const y = c.lightningHeight * (1 - t);
      const envelope = Math.sin(Math.PI * t) * c.lateralDisplacement * c.turbulenceStrength;
      const dx = (hash(seed, i * 2) - .5) * envelope + Math.sin(time * 2.1 + t * 9) * envelope * .18;
      const dz = (hash(seed, i * 2 + 1) - .5) * envelope + Math.cos(time * 1.7 + t * 11) * envelope * .16;
      this.path[i].set(dx, y, dz);
    }
    this.path[0].set((hash(seed, 700) - .5) * c.lateralDisplacement * .4, c.lightningHeight, (hash(seed, 701) - .5) * c.lateralDisplacement * .4);
    this.path[count].set(0, 0, 0);
    this.count = count;
    this.progress = clamp01(progress);
    }
    if (!writeVisual) { this.visualDirty = true; return; }
    const bounds = new THREE.Sphere(new THREE.Vector3(0, c.lightningHeight * .5, 0), c.lightningHeight + c.lateralDisplacement + Math.max(c.coreThickness, c.innerGlowWidth, c.outerGlowWidth));
    this.core.geometry.boundingSphere = bounds;
    this.inner.geometry.boundingSphere = bounds;
    this.outer.geometry.boundingSphere = bounds;
    this.updateGeometry(this.core, count, this.progress, c.coreStrandCount);
    this.updateGeometry(this.inner, count, this.progress, Math.max(1, c.coreStrandCount));
    this.updateGeometry(this.outer, count, this.progress, 1);
    this.visualDirty = false;
  }

  updateGeometry(layer, count, progress, strands) {
    const positions = layer.geometry.attributes.position.array;
    const uvs = layer.geometry.attributes.uv.array;
    const activeSegments = Math.max(1, Math.ceil(count * progress));
    let cursor = 0, uvCursor = 0;
    for (let strand = 0; strand < this.maxStrands; strand++) {
      const strandVisible = strand < strands;
      for (let i = 0; i < count; i++) {
        const a = this.path[i], b = this.path[i + 1];
        const offset = strand === 0 ? 0 : (hash(this.seed + strand, i) - .5) * .08;
        const width = layer.width * (1 + (hash(this.seed, i + strand * 31) - .5) * .35);
        const axis = layer.axis === 0 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
        const aa = new THREE.Vector3(a.x + offset + axis.x * width, a.y, a.z + axis.z * width);
        const ab = new THREE.Vector3(a.x + offset - axis.x * width, a.y, a.z - axis.z * width);
        const ba = new THREE.Vector3(b.x + offset + axis.x * width, b.y, b.z + axis.z * width);
        const bb = new THREE.Vector3(b.x + offset - axis.x * width, b.y, b.z - axis.z * width);
        [aa, ab, ba, bb].forEach(point => { positions[cursor++] = point.x; positions[cursor++] = point.y; positions[cursor++] = point.z; });
        const t0 = i / count, t1 = (i + 1) / count;
        [0, 1, 0, 1, 0, 1, 0, 1].forEach((_, j) => { uvs[uvCursor++] = j % 2; uvs[uvCursor++] = j < 2 || j > 5 ? t0 : t1; });
      }
      for (let i = count; i < this.maxSegments; i++) {
        cursor += 12; uvCursor += 8;
      }
      if (!strandVisible) for (let i = 0; i < count * 4 * 3; i++) positions[strand * this.maxSegments * 12 + i] = 0;
    }
    layer.geometry.setDrawRange(0, activeSegments * strands * 6);
    layer.geometry.attributes.position.needsUpdate = true;
    layer.geometry.attributes.uv.needsUpdate = true;
  }

  update(time, intensity, progress = 1, writeVisual = true) {
    this.regenerate(time, progress, writeVisual);
    const flicker = 1 - this.config.flickerStrength * (.5 + .5 * Math.sin(time * this.config.flickerSpeed));
    [this.core, this.inner, this.outer].forEach((layer, index) => {
      layer.material.uniforms.uOpacity.value = this.config.opacity * flicker * (index === 0 ? 1 : index === 1 ? .9 : .62) * intensity;
      layer.material.uniforms.uBrightness.value = index === 0 ? this.config.coreBrightness : this.config.glowBrightness * (index === 2 ? .55 : 1);
      const name = index === 0 ? 'mainLightning' : index === 1 ? 'innerGlow' : 'outerGlow';
      layer.mesh.visible = this.visibleState[name] && intensity > .002;
    });
  }

  setVisible(name, value) { if (name in this.visibleState) { this.visibleState[name] = value; const layer = name === 'mainLightning' ? this.core : name === 'innerGlow' ? this.inner : this.outer; layer.mesh.visible = value; } }
  setSettings(config) {
    this.config = config;
    this.core.material.uniforms.uColor.value.set(config.coreColor); this.core.material.uniforms.uBrightness.value = config.coreBrightness;
    this.inner.material.uniforms.uColor.value.set(config.innerGlowColor); this.inner.material.uniforms.uBrightness.value = config.glowBrightness;
    this.outer.material.uniforms.uColor.value.set(config.outerGlowColor); this.outer.material.uniforms.uBrightness.value = config.glowBrightness * .55;
    this.core.width = config.coreThickness; this.inner.width = config.innerGlowWidth; this.outer.width = config.outerGlowWidth;
    if (this.count) { this.updateGeometry(this.core, this.count, this.progress || 1, config.coreStrandCount); this.updateGeometry(this.inner, this.count, this.progress || 1, Math.max(1, config.coreStrandCount)); this.updateGeometry(this.outer, this.count, this.progress || 1, 1); }
  }
  applySettings(config) { this.setSettings(config); }
  dispose() { this.group.traverse(object => { object.geometry?.dispose(); object.material?.dispose(); }); }
}

export class ElectricalBranches {
  constructor(config) {
    this.config = config; this.max = 120; this.group = new THREE.Group();
    this.positions = new Float32Array(this.max * 6 * 3); this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3)); this.geometry.setDrawRange(0, 0);
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, config.lightningHeight * .5, 0), config.lightningHeight * .5 + config.branchMaxLength + config.turbulenceStrength);
    this.material = lineMaterial(config.innerGlowColor, config.branchBrightness, config.branchOpacity); this.lines = new THREE.LineSegments(this.geometry, this.material); this.lines.frustumCulled = true; this.group.add(this.lines);
    this.last = -Infinity; this.seed = config.randomSeed + 93; this.activeBranches = 0; this.activeSubBranches = 0;
    this.visualDirty = false;
  }
  update(time, path, intensity, showBranches = true, showSubBranches = true, pathCount = path.length, writeVisual = true) {
    const c = this.config;
    const regenerate = time - this.last >= 1 / Math.max(.1, c.branchRegenerationFrequency) || this.activeBranches === 0 || (writeVisual && this.visualDirty);
    if (regenerate && !writeVisual) {
      this.last = time;
      this.activeBranches = Math.min(c.branchCount, this.max);
      this.activeSubBranches = 0;
      if (showSubBranches) for (let b = 0; b < this.activeBranches; b++) if (hash(this.seed, b + 800) > .3) this.activeSubBranches++;
      this.visualDirty = true;
    } else if (regenerate) {
      this.last = time; let cursor = 0; this.activeBranches = Math.min(c.branchCount, this.max); this.activeSubBranches = 0;
      for (let b = 0; b < this.activeBranches; b++) {
        const origin = path[Math.floor((.12 + hash(this.seed, b) * .72) * pathCount)]; const angle = hash(this.seed, b + 100) * Math.PI * 2; const length = c.branchMinLength + hash(this.seed, b + 200) * (c.branchMaxLength - c.branchMinLength); const rise = (hash(this.seed, b + 300) - .35) * length * .7;
        let previous = origin.clone(); const steps = 3 + Math.floor(hash(this.seed, b + 400) * 3);
        for (let s = 1; s <= steps; s++) { const t = s / steps; const next = origin.clone().add(new THREE.Vector3(Math.cos(angle) * length * t, rise * t, Math.sin(angle) * length * t)); next.x += (hash(this.seed, b * 7 + s) - .5) * c.turbulenceStrength; next.z += (hash(this.seed, b * 9 + s) - .5) * c.turbulenceStrength; this.positions[cursor++] = previous.x; this.positions[cursor++] = previous.y; this.positions[cursor++] = previous.z; this.positions[cursor++] = next.x; this.positions[cursor++] = next.y; this.positions[cursor++] = next.z; previous = next; }
        if (showSubBranches && hash(this.seed, b + 800) > .3) { this.activeSubBranches++; const sub = previous.clone(); const subEnd = sub.clone().add(new THREE.Vector3(Math.cos(angle + c.branchSpreadAngle) * length * .45, .3, Math.sin(angle + c.branchSpreadAngle) * length * .45)); this.positions[cursor++] = sub.x; this.positions[cursor++] = sub.y; this.positions[cursor++] = sub.z; this.positions[cursor++] = subEnd.x; this.positions[cursor++] = subEnd.y; this.positions[cursor++] = subEnd.z; }
      }
      this.geometry.attributes.position.clearUpdateRanges(); this.geometry.attributes.position.addUpdateRange(0, cursor); this.geometry.attributes.position.needsUpdate = true; this.geometry.setDrawRange(0, Math.min(cursor / 3, this.max * 6) * (showBranches ? 1 : 0));
      this.visualDirty = false;
    }
    this.lines.visible = showBranches && intensity > .01; this.material.uniforms.uOpacity.value = c.branchOpacity * intensity * (.72 + .28 * Math.sin(time * c.branchFlickerSpeed));
  }
  applySettings(config) { this.config = config; this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, config.lightningHeight * .5, 0), config.lightningHeight * .5 + config.branchMaxLength + config.turbulenceStrength); this.material.uniforms.uColor.value.set(config.innerGlowColor); this.material.uniforms.uBrightness.value = config.branchBrightness; this.material.uniforms.uOpacity.value = config.branchOpacity; }
  dispose() { this.geometry.dispose(); this.material.dispose(); }
}


const MAX_ARCS = 24;
const MAX_BRANCHES = 4;

const groundArcVertexShader = `
  attribute vec3 aRadial;
  attribute float aAlong, aDeformAlong, aTaper, aBirth, aLife, aGrow, aStrength, aSeed, aInitial, aEnabled;
  uniform float uTime, uWidth, uDeformationStrength, uDeformationSpeed;
  varying float vAlong, vAge, vLife, vGrow, vStrength, vSeed, vInitial, vEnabled, vFacing;
  void main() {
    float wave = sin(uTime * uDeformationSpeed + aDeformAlong * 19.0 + aSeed * 6.28318);
    float envelope = sin(3.14159265 * aDeformAlong);
    vec3 p = position + vec3(cos(aSeed * 6.28318), 0.0, sin(aSeed * 6.28318)) * (wave * uDeformationStrength * envelope);
    p += aRadial * (uWidth * aTaper);
    vec4 world = modelMatrix * vec4(p, 1.0);
    vec4 mv = viewMatrix * world;
    gl_Position = projectionMatrix * mv;
    vAlong = aAlong; vAge = max(0.0, uTime - aBirth); vLife = aLife; vGrow = aGrow;
    vStrength = aStrength; vSeed = aSeed; vInitial = aInitial; vEnabled = aEnabled;
    vec3 n = normalize(mat3(modelMatrix) * aRadial);
    vFacing = abs(dot(n, normalize(cameraPosition - world.xyz)));
  }
`;

const groundArcFragmentShader = `
  uniform vec3 uColor;
  uniform float uBrightness, uOpacity, uFlowSpeed, uFlicker, uEndingFade, uSoftGlow, uPulseSpeed, uPulseIntensity;
  uniform float uDeformationStrength, uDeformationSpeed;
  uniform float uInitialIntensity, uRestrike, uRestrikeStrength, uTime;
  varying float vAlong, vAge, vLife, vGrow, vStrength, vSeed, vInitial, vEnabled, vFacing;
  void main() {
    float progress = clamp(vAge / max(vGrow, 0.001), 0.0, 1.0);
    if (vEnabled < 0.5 || vAge >= vLife || vAlong > progress) discard;
    float tip = 1.0 - smoothstep(progress - 0.065, progress, vAlong);
    float lifeFade = 1.0 - smoothstep(vLife * 0.68, vLife, vAge);
    float flicker = 1.0 - uFlicker * (0.5 + 0.5 * sin(uTime * (11.0 + vSeed * 7.0) + vSeed * 29.0));
    float flow = 0.78 + 0.22 * (0.5 + 0.5 * sin(vAlong * 27.0 - uTime * uFlowSpeed + vSeed * 6.28318));
    float pulse = 1.0 + uPulseIntensity * (0.5 + 0.5 * sin(vAlong * 31.0 - uTime * uPulseSpeed + vSeed * 12.0));
    float transverse = mix(1.0, pow(max(0.0, 1.0 - vFacing), 1.35), uSoftGlow);
    float impactBoost = 1.0 + vInitial * max(0.0, uInitialIntensity - 1.0) * exp(-vAge * 6.0);
    float restrikeBoost = 1.0 + uRestrike * uRestrikeStrength;
    float alpha = uOpacity * vStrength * tip * lifeFade * flicker * uEndingFade * transverse;
    vec3 rgb = uColor * uBrightness * vStrength * flow * pulse * impactBoost * restrikeBoost * transverse;
    gl_FragColor = vec4(rgb, alpha);
  }
`;

function createGroundArcMaterial(color, width, brightness, config, softGlow = 0) {
  return new THREE.ShaderMaterial({
    transparent: true, depthTest: true, depthWrite: false, side: THREE.DoubleSide, blending: additive,
    uniforms: {
      uColor: { value: new THREE.Color(color) }, uWidth: { value: width }, uBrightness: { value: brightness },
      uOpacity: { value: config.groundArcOpacity }, uFlowSpeed: { value: config.groundArcFlowSpeed },
      uFlicker: { value: config.groundArcFlickerIntensity }, uEndingFade: { value: 1 }, uSoftGlow: { value: softGlow },
      uPulseSpeed: { value: config.groundArcPulseSpeed }, uPulseIntensity: { value: config.groundArcPulseIntensity },
      uDeformationStrength: { value: config.groundArcDeformationStrength }, uDeformationSpeed: { value: config.groundArcDeformationSpeed },
      uInitialIntensity: { value: config.groundArcInitialBurstIntensity }, uRestrike: { value: 0 },
      uRestrikeStrength: { value: config.groundArcRestrikeResponseStrength }, uTime: { value: 0 }
    },
    vertexShader: groundArcVertexShader, fragmentShader: groundArcFragmentShader
  });
}

export class GroundElectricity {
  constructor(config) {
    this.config = config;
    this.group = new THREE.Group();
    this.group.name = 'ThunderBoltGroundElectricity';
    this.slots = Array.from({ length: MAX_ARCS }, (_, index) => ({ index, birth: -Infinity, life: 0, branchCount: 0, seed: 0 }));
    this.mainSegments = 8;
    this.branchSegments = 4;
    this.tubeSides = 4;
    this.ringVertices = this.tubeSides + 1;
    this.pathDescriptors = [];
    this.attributes = {};
    this.geometry = null;

    this.coreMaterial = createGroundArcMaterial(config.groundArcCoreColor, config.groundArcCoreThickness * .5, config.groundArcCoreBrightness, config);
    this.sheathMaterial = createGroundArcMaterial(config.groundArcCoreColor, config.groundArcSheathWidth * .5, config.groundArcSheathBrightness, config, .2);
    this.glowMaterial = createGroundArcMaterial(config.groundArcGlowColor, config.groundArcGlowWidth * .5, config.groundArcGlowBrightness, config, 1);
    this.rebuildGeometry(true);
    this.core = new THREE.Mesh(this.geometry, this.coreMaterial);
    this.sheath = new THREE.Mesh(this.geometry, this.sheathMaterial);
    this.glow = new THREE.Mesh(this.geometry, this.glowMaterial);
    this.core.name = 'Ground arc core';
    this.sheath.name = 'Ground arc sheath';
    this.glow.name = 'Ground arc glow';
    this.core.frustumCulled = false;
    this.glow.frustumCulled = false;
    this.group.add(this.glow, this.sheath, this.core);
    this.nextDischargeTime = 0;
    this.spawnSerial = 0;
    this.initialBurstStarted = false;
    this.sustainStarted = false;
    this.lastRestrike = 0;
    this.activeArcs = 0;
    this.activeBranches = 0;
    this.freezeStartedAt = null;
    this.frozenTimeTotal = 0;
    this.freezeSetting = false;
    this.lastTime = 0;
    this.lastRawTime = 0;
    this.lastIntensity = 0;
    this.lastShow = true;
    this.lastPhase = 'IDLE';
    this.lastPhaseElapsed = 0;
    this.lastRestrikeValue = 0;
    this.visualCulled = false;
    this.visualDirty = false;
    this.geometryDirty = false;
    this.diagnosticMode = null;
    this.diagnosticOverride = null;
    this.radiusDiagnosticEnabled = false;
    this.radiusDiagnostic = this.createRadiusDiagnostic();
    this.group.add(this.radiusDiagnostic);
    this.applySettings(config);
  }

  rebuildGeometry(rebuildPaths = false) {
    if (this.geometry) this.geometry.dispose();
    this.mainSegments = Math.max(4, Math.min(24, Math.floor(Number(this.config.groundArcMainSegments) || 8)));
    this.branchSegments = Math.max(2, Math.min(12, Math.floor(Number(this.config.groundArcBranchSegments) || 4)));
    this.tubeSides = Math.max(3, Math.min(8, Math.floor(Number(this.config.groundArcTubeSides) || 4)));
    this.topologyKey = `${this.mainSegments}:${this.branchSegments}:${this.tubeSides}`;
    this.ringVertices = this.tubeSides + 1;
    this.pathDescriptors = [];
    let vertexCount = 0;
    let indexCapacity = 0;
    for (let arc = 0; arc < MAX_ARCS; arc++) {
      const arcPaths = [];
      for (let branch = -1; branch < MAX_BRANCHES; branch++) {
        const segments = branch < 0 ? this.mainSegments : this.branchSegments;
        const descriptor = { arc, branch, segments, start: vertexCount, indexCount: segments * this.tubeSides * 6, submitted: false };
        const indices = new Uint16Array(descriptor.indexCount);
        let cursor = 0;
        for (let ring = 0; ring < segments; ring++) {
          const a = vertexCount + ring * this.ringVertices, b = a + this.ringVertices;
          for (let side = 0; side < this.tubeSides; side++) {
            const v0 = a + side, v1 = v0 + 1, v2 = b + side, v3 = v2 + 1;
            indices[cursor++] = v0; indices[cursor++] = v2; indices[cursor++] = v1;
            indices[cursor++] = v1; indices[cursor++] = v2; indices[cursor++] = v3;
          }
        }
        descriptor.indices = indices;
        arcPaths.push(descriptor);
        vertexCount += (segments + 1) * this.ringVertices;
        indexCapacity += descriptor.indexCount;
      }
      this.pathDescriptors.push(arcPaths);
    }
    const makeArray = size => new Float32Array(size);
    this.attributes = {
      position: makeArray(vertexCount * 3), aRadial: makeArray(vertexCount * 3), aAlong: makeArray(vertexCount), aDeformAlong: makeArray(vertexCount),
      aTaper: makeArray(vertexCount), aBirth: makeArray(vertexCount), aLife: makeArray(vertexCount),
      aGrow: makeArray(vertexCount), aStrength: makeArray(vertexCount), aSeed: makeArray(vertexCount),
      aInitial: makeArray(vertexCount), aEnabled: makeArray(vertexCount)
    };
    this.indexArray = new Uint16Array(indexCapacity);
    this.submittedIndexCount = 0;
    this.submittedVertexCount = 0;
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.attributes.position, 3).setUsage(THREE.DynamicDrawUsage));
    Object.entries(this.attributes).filter(([name]) => name !== 'position').forEach(([name, array]) => this.geometry.setAttribute(name, new THREE.BufferAttribute(array, name === 'aRadial' ? 3 : 1).setUsage(THREE.DynamicDrawUsage)));
    this.geometry.setIndex(new THREE.BufferAttribute(this.indexArray, 1).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setDrawRange(0, 0);
    this.updateBounds();
    this.geometryNeedsFullUpload = true;
    this.dirtyVertexStart = Infinity;
    this.dirtyVertexEnd = -Infinity;
    if (this.core) {
      this.core.geometry = this.sheath.geometry = this.glow.geometry = this.geometry;
    }
    if (rebuildPaths) {
      for (let i = 0; i < MAX_ARCS; i++) {
        const slot = this.slots[i];
        if (slot.life > 0) this.rebuildArc(i);
      }
    }
    this.markGeometryDirty();
    this.updateSubmittedIndices(this.lastTime, false);
  }

  updateSubmittedIndices(time, enabled) {
    let cursor = 0;
    let vertexCount = 0;
    let changed = false;
    const count = Math.max(0, Math.min(MAX_ARCS, Math.floor(Number(this.config.groundArcCount) || 0)));
    for (let arc = 0; arc < MAX_ARCS; arc++) {
      const slot = this.slots[arc];
      const alive = arc < count && slot.life > 0 && time - slot.birth < slot.life;
      for (const descriptor of this.pathDescriptors[arc]) {
        const wanted = enabled && alive && descriptor.active && (descriptor.branch < 0 || descriptor.branch < Math.max(0, Math.min(MAX_BRANCHES, Math.floor(Number(this.config.groundArcBranchCount) || 0)))) && (this.diagnosticMode !== 'branches' || descriptor.branch >= 0);
        if (descriptor.submitted !== wanted) { descriptor.submitted = wanted; changed = true; }
        if (wanted) { cursor += descriptor.indexCount; vertexCount += (descriptor.segments + 1) * this.ringVertices; }
      }
    }
    if (cursor !== this.submittedIndexCount) changed = true;
    if (changed) {
      let write = 0;
      for (const paths of this.pathDescriptors) for (const descriptor of paths) if (descriptor.submitted) {
        this.indexArray.set(descriptor.indices, write);
        write += descriptor.indexCount;
      }
    }
    this.submittedIndexCount = cursor;
    this.submittedVertexCount = vertexCount;
    this.geometry.setDrawRange(0, cursor);
    if (changed && cursor > 0) {
      this.geometry.index.clearUpdateRanges();
      this.geometry.index.addUpdateRange(0, cursor);
      this.geometry.index.needsUpdate = true;
    }
  }

  getMaxReach() {
    return Math.max(.05, Number(this.config.groundElectricityRadius) || 3) * Math.max(.01, Number(this.config.groundArcRadiusMultiplier) || 1);
  }

  updateBounds() {
    if (!this.geometry || !this.config) return;
    const reach = this.getMaxReach() + this.getTubeRadius() + Math.max(0, Number(this.config.groundArcDeformationStrength) || 0);
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, Number(this.config.groundOffset) || 0, 0), reach);
  }

  getTubeRadius() {
    const branchFactor = 1.28 * Math.max(1, Number(this.config.groundArcBranchThicknessMultiplier) || 0);
    return Math.max(Number(this.config.groundArcCoreThickness) || 0, Number(this.config.groundArcSheathWidth) || 0, Number(this.config.groundArcGlowWidth) || 0) * .5 * branchFactor;
  }

  getCenterlineLimit() {
    return Math.max(.05, this.getMaxReach() - this.getTubeRadius() - Math.max(0, Number(this.config.groundArcDeformationStrength) || 0));
  }

  createRadiusDiagnostic() {
    const points = [];
    for (let i = 0; i < 96; i++) { const a = i / 96 * Math.PI * 2; points.push(new THREE.Vector3(Math.cos(a), 0, Math.sin(a))); }
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const line = new THREE.LineLoop(geometry, new THREE.LineBasicMaterial({ color: 0x60cfff, transparent: true, opacity: .75, depthTest: true, depthWrite: false }));
    line.name = 'Ground electricity radius diagnostic';
    line.frustumCulled = true;
    line.visible = false;
    return line;
  }

  updateRadiusDiagnostic() {
    const r = this.getMaxReach();
    this.radiusDiagnostic.scale.set(r, 1, r);
    this.radiusDiagnostic.position.y = (Number(this.config.groundOffset) || 0) + .002;
  }

  setRadiusDiagnostic(enabled) {
    this.radiusDiagnosticEnabled = Boolean(enabled);
    this.radiusDiagnostic.visible = this.radiusDiagnosticEnabled && this.group.visible;
  }

  syncFreeze(time) {
    const frozen = this.config.groundArcFreezeAnimation === true;
    if (frozen && !this.freezeSetting) this.freezeStartedAt = time;
    else if (!frozen && this.freezeSetting && this.freezeStartedAt !== null) {
      this.frozenTimeTotal += Math.max(0, time - this.freezeStartedAt);
      this.freezeStartedAt = null;
    }
    this.freezeSetting = frozen;
    return time - this.frozenTimeTotal - (this.freezeStartedAt === null ? 0 : Math.max(0, time - this.freezeStartedAt));
  }

  triggerInitialBurst(time, replay = false) {
    const now = this.syncFreeze(time);
    this.initialBurstStarted = true;
    if (!replay) this.sustainStarted = false;
    const count = Math.max(0, Math.min(MAX_ARCS, Math.floor(Number(this.config.groundArcCount) || 0)));
    for (let i = 0; i < MAX_ARCS; i++) {
      if (i < count) this.spawnArc(i, now, true, 1);
      else this.clearArc(i);
    }
    this.markGeometryDirty();
  }

  spawnArc(index, time, initial = false, energyBoost = 1) {
    const c = this.config;
    const slot = this.slots[index];
    const seed = (Number(c.randomSeed) || 0) + 404 + this.spawnSerial++ * 17.17;
    const rnd = n => hash(seed, n);
    slot.birth = time;
    slot.lifeRandom = .72 + rnd(5) * .62;
    slot.lengthRandom = rnd(1);
    slot.angle = rnd(2) * Math.PI * 2;
    slot.widthVariation = .72 + rnd(3) * .56;
    slot.energyBoost = energyBoost;
    slot.initial = initial;
    slot.pathSeed = seed;
    slot.seed = rnd(6);
    slot.life = Math.max(.08, Number(c.groundArcLifetime) || .85) * slot.lifeRandom;
    if (!this.visualCulled) this.rebuildArc(index);
    else this.geometryDirty = true;
  }

  rebuildArc(index) {
    const c = this.config;
    const slot = this.slots[index];
    const seed = slot.pathSeed;
    const rnd = n => hash(seed, n);
    const minLength = Math.max(.05, Number(c.groundArcMinimumLength) || 0);
    const maxLength = Math.min(this.getCenterlineLimit(), Math.max(minLength, Number(c.groundArcMaximumLength) || minLength));
    const burstScale = slot.initial ? Math.max(1, Number(c.groundArcInitialBurstRadiusMultiplier) || 1) : 1;
    const length = Math.min(this.getCenterlineLimit(), (minLength + Math.pow(slot.lengthRandom, 1.8) * (maxLength - minLength)) * burstScale);
    const widthVariation = slot.widthVariation;
    const strength = (slot.initial ? 1 : .7 + rnd(4) * .45) * slot.energyBoost;
    slot.life = Math.max(.08, Number(c.groundArcLifetime) || .85) * slot.lifeRandom;
    const grow = Math.min(slot.life * .52, Math.max(.045, length / Math.max(.1, Number(c.groundArcPropagationSpeed) || 18)));
    const points = this.makeMainPath(seed, length, slot.angle);
    slot.basePath = points;
    slot.branchCount = 0;
    this.writePath(this.pathDescriptors[index][0], points, widthVariation, slot, strength, grow, slot.initial);

    const branchCount = Math.max(0, Math.min(MAX_BRANCHES, Math.floor(Number(c.groundArcBranchCount) || 0)));
    for (let branch = 0; branch < MAX_BRANCHES; branch++) {
      const descriptor = this.pathDescriptors[index][branch + 1];
      const probability = clamp01(Number(c.groundArcBranchProbability) || 0);
      if (branch >= branchCount || rnd(20 + branch) >= probability) {
        this.disablePath(descriptor);
        continue;
      }
      const rootT = Math.round((.3 + rnd(30 + branch) * .48) * this.mainSegments) / this.mainSegments;
      let distanceToRoot = 0;
      const rootPoint = rootT * (points.length - 1);
      const rootIndex = Math.floor(rootPoint), rootMix = rootPoint - rootIndex;
      for (let p = 1; p <= rootIndex; p++) distanceToRoot += Math.hypot(points[p][0] - points[p - 1][0], points[p][1] - points[p - 1][1], points[p][2] - points[p - 1][2]);
      if (rootIndex + 1 < points.length) distanceToRoot += Math.hypot(points[rootIndex + 1][0] - points[rootIndex][0], points[rootIndex + 1][1] - points[rootIndex][1], points[rootIndex + 1][2] - points[rootIndex][2]) * rootMix;
      const branchBirthDelay = distanceToRoot / Math.max(.1, Number(c.groundArcPropagationSpeed) || 24);
      if (branchBirthDelay >= slot.life - .04) { this.disablePath(descriptor); continue; }
      const branchPoints = this.makeBranchPath(seed + branch * 13, points, rootT, length, slot.angle, branch);
      let branchDistance = 0;
      for (let p = 1; p < branchPoints.length; p++) branchDistance += Math.hypot(branchPoints[p][0] - branchPoints[p - 1][0], branchPoints[p][1] - branchPoints[p - 1][1], branchPoints[p][2] - branchPoints[p - 1][2]);
      const branchGrow = Math.max(.015, branchDistance / Math.max(.1, Number(c.groundArcPropagationSpeed) || 24));
      const thickness = widthVariation * Math.max(0, Number(c.groundArcBranchThicknessMultiplier) || 0);
      descriptor.rootT = rootT;
      this.writePath(descriptor, branchPoints, thickness, slot, strength * (.64 + rnd(40 + branch) * .24), Math.min(branchGrow, slot.life - branchBirthDelay), slot.initial, slot.birth + branchBirthDelay, slot.life - branchBirthDelay, rootT);
      slot.branchCount++;
    }
    this.markArcRange(index);
  }

  makeMainPath(seed, length, angle) {
    const c = this.config;
    const dx = Math.cos(angle), dz = Math.sin(angle), px = -dz, pz = dx;
    const large = Math.max(0, Number(c.groundArcLargeDisplacement) || 0);
    const fine = Math.max(0, Number(c.groundArcFineDisplacement) || 0);
    const vertical = Math.max(0, Number(c.groundArcVerticalDisplacement) || 0);
    const ground = Math.max(0, Number(c.groundOffset) || 0) + this.getTubeRadius() + .005;
    const points = [];
    for (let i = 0; i <= this.mainSegments; i++) {
      const t = i / this.mainSegments;
      const envelope = Math.sin(Math.PI * t);
      const broad = Math.sin(seed * 2.7 + i * (.7 + hash(seed, 71) * .5)) * large * envelope;
      const jagged = (hash(seed, 90 + i) - .5) * fine * 2 * envelope;
      const jump = Math.sin(seed * 4.3 + i * 1.6) * vertical * envelope;
      const radial = Math.hypot(dx * length * t + px * (broad + jagged), dz * length * t + pz * (broad + jagged));
      const fit = radial > this.getCenterlineLimit() ? this.getCenterlineLimit() / radial : 1;
      points.push([(dx * length * t + px * (broad + jagged)) * fit, Math.max(ground, ground + jump), (dz * length * t + pz * (broad + jagged)) * fit]);
    }
    points[0] = [0, ground, 0];
    return points;
  }

  makeBranchPath(seed, parentPoints, rootT, parentLength, parentAngle, branchIndex) {
    const c = this.config;
    const scaled = rootT * (parentPoints.length - 1);
    const rootIndex = Math.floor(scaled);
    const mix = scaled - rootIndex;
    const a = parentPoints[rootIndex], b = parentPoints[Math.min(rootIndex + 1, parentPoints.length - 1)];
    const root = [a[0] + (b[0] - a[0]) * mix, a[1] + (b[1] - a[1]) * mix, a[2] + (b[2] - a[2]) * mix];
    const tangentAngle = Math.atan2(b[2] - a[2], b[0] - a[0]);
    const direction = (hash(seed, 5) < .5 ? -1 : 1) * (.55 + hash(seed, 6) * .85);
    const angle = tangentAngle + direction;
    const length = parentLength * Math.max(0, Number(c.groundArcBranchLengthMultiplier) || 0) * (.55 + hash(seed, 7) * .7);
    const dx = Math.cos(angle), dz = Math.sin(angle), px = -dz, pz = dx;
    const ground = Math.max(0, Number(c.groundOffset) || 0) + this.getTubeRadius() + .005;
    const maxReach = this.getCenterlineLimit();
    const points = [];
    for (let i = 0; i <= this.branchSegments; i++) {
      const t = i / this.branchSegments;
      const envelope = Math.sin(Math.PI * t);
      const wiggle = Math.sin(seed * .7 + i * 1.4 + branchIndex) * Number(c.groundArcLargeDisplacement || 0) * .55 * envelope;
      const fine = (hash(seed, 20 + i) - .5) * Number(c.groundArcFineDisplacement || 0) * envelope;
      const y = Math.sin(seed + i * 1.7) * Number(c.groundArcVerticalDisplacement || 0) * envelope;
      const x = root[0] + dx * length * t + px * (wiggle + fine), z = root[2] + dz * length * t + pz * (wiggle + fine);
      const radial = Math.hypot(x, z), fit = radial > maxReach ? maxReach / radial : 1;
      points.push([x * fit, Math.max(ground, ground + y), z * fit]);
    }
    points[0] = root;
    return points;
  }

  writePath(descriptor, points, widthScale, slot, strength, grow, initial, birth = slot.birth, life = slot.life, alongStart = 0) {
    const { position, aRadial, aAlong, aDeformAlong, aTaper, aBirth, aLife, aGrow, aStrength, aSeed, aInitial, aEnabled } = this.attributes;
    const segments = descriptor.segments;
    for (let ring = 0; ring <= segments; ring++) {
      const t = ring / segments;
      const pointIndex = Math.min(points.length - 1, Math.round(t * (points.length - 1)));
      const center = points[pointIndex];
      const before = points[Math.max(0, pointIndex - 1)];
      const after = points[Math.min(points.length - 1, pointIndex + 1)];
      let tx = after[0] - before[0], ty = after[1] - before[1], tz = after[2] - before[2];
      let tl = Math.hypot(tx, ty, tz) || 1;
      tx /= tl; ty /= tl; tz /= tl;
      let sx = -tz, sy = 0, sz = tx;
      let sl = Math.hypot(sx, sz);
      if (sl < .0001) { sx = 1; sz = 0; sl = 1; }
      sx /= sl; sz /= sl;
      let ux = sy * tz - sz * ty, uy = sz * tx - sx * tz, uz = sx * ty - sy * tx;
      const ul = Math.hypot(ux, uy, uz) || 1;
      ux /= ul; uy /= ul; uz /= ul;
      const taper = Math.max(.015, Math.pow(Math.max(0, Math.sin(Math.PI * t)), .65)) * widthScale;
      for (let side = 0; side < this.ringVertices; side++) {
        const theta = side / this.tubeSides * Math.PI * 2;
        const nx = sx * Math.cos(theta) + ux * Math.sin(theta);
        const ny = sy * Math.cos(theta) + uy * Math.sin(theta);
        const nz = sz * Math.cos(theta) + uz * Math.sin(theta);
        const vertex = descriptor.start + ring * this.ringVertices + side;
        position[vertex * 3] = center[0]; position[vertex * 3 + 1] = center[1]; position[vertex * 3 + 2] = center[2];
        aRadial[vertex * 3] = nx; aRadial[vertex * 3 + 1] = ny; aRadial[vertex * 3 + 2] = nz;
        aTaper[vertex] = taper; aBirth[vertex] = birth; aLife[vertex] = life; aGrow[vertex] = grow;
        aStrength[vertex] = strength; aSeed[vertex] = slot.seed; aInitial[vertex] = initial ? 1 : 0; aEnabled[vertex] = 1;
        aAlong[vertex] = t;
        aDeformAlong[vertex] = alongStart + (1 - alongStart) * t;
      }
    }
    descriptor.active = true;
    const isVisible = this.diagnosticMode !== 'branches' || descriptor.branch >= 0;
    aEnabled.fill(isVisible ? 1 : 0, descriptor.start, descriptor.start + (segments + 1) * this.ringVertices);
  }

  disablePath(descriptor) {
    const start = descriptor.start;
    const count = (descriptor.segments + 1) * this.ringVertices;
    this.attributes.aEnabled.fill(0, start, start + count);
    descriptor.active = false;
  }

  clearArc(index) {
    this.pathDescriptors[index].forEach(path => this.disablePath(path));
    this.markArcRange(index);
    this.slots[index].birth = -Infinity;
    this.slots[index].life = 0;
    this.slots[index].branchCount = 0;
  }

  markGeometryDirty() {
    if (this.visualCulled) { this.geometryDirty = true; this.visualDirty = true; return; }
    const full = this.geometryNeedsFullUpload;
    const start = full ? 0 : this.dirtyVertexStart;
    const end = full ? this.attributes.position.length / 3 : this.dirtyVertexEnd;
    if (end <= start) return;
    const itemSizes = { position: 3, aRadial: 3, aAlong: 1, aDeformAlong: 1, aTaper: 1, aBirth: 1, aLife: 1, aGrow: 1, aStrength: 1, aSeed: 1, aInitial: 1, aEnabled: 1 };
    Object.entries(itemSizes).forEach(([name, itemSize]) => {
      const attribute = this.geometry.attributes[name];
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(start * itemSize, (end - start) * itemSize);
      attribute.needsUpdate = true;
    });
    this.geometryNeedsFullUpload = false;
    this.dirtyVertexStart = Infinity;
    this.dirtyVertexEnd = -Infinity;
  }

  markArcRange(index) {
    const paths = this.pathDescriptors?.[index];
    if (!paths?.length) return;
    this.dirtyVertexStart = Math.min(this.dirtyVertexStart, paths[0].start);
    const last = paths[paths.length - 1];
    this.dirtyVertexEnd = Math.max(this.dirtyVertexEnd, last.start + (last.segments + 1) * this.ringVertices);
  }

  findExpiredSlot(time, count) {
    for (let i = 0; i < count; i++) if (time - this.slots[i].birth >= this.slots[i].life) return i;
    return -1;
  }

  applyRestrike(time, strength, count) {
    if (strength <= .55) return;
    const slot = this.findExpiredSlot(time, count);
    if (slot >= 0) this.spawnArc(slot, time, false, 1 + strength * .7);
  }

  setVisualCulled(value) { this.visualCulled = Boolean(value); }

  update(time, intensity, show = true, phase = 'SUSTAINED', phaseElapsed = 0, restrike = 0, endingProgress = 0, skipVisual = false) {
    const c = this.config;
    const localTime = this.syncFreeze(time);
    this.lastRawTime = time;
    this.lastIntensity = intensity;
    this.lastShow = show;
    this.lastPhase = phase;
    this.lastPhaseElapsed = phaseElapsed;
    this.lastRestrikeValue = restrike;
    const count = Math.max(0, Math.min(MAX_ARCS, Math.floor(Number(c.groundArcCount) || 0)));
    const oldRestrike = this.lastRestrike;
    let dirty = false;
    if (count !== this.lastCount) {
      for (let i = count; i < MAX_ARCS; i++) if (this.slots[i].life > 0) { this.clearArc(i); dirty = true; }
      this.lastCount = count;
    }
    if (phase === 'FORMING' && !this.initialBurstStarted) { this.triggerInitialBurst(time); dirty = true; }
    if (phase === 'SUSTAINED') {
      if (!this.sustainStarted) { this.sustainStarted = true; this.nextDischargeTime = localTime + .12; }
      if (localTime >= this.nextDischargeTime && !this.freezeSetting) {
        const slot = this.findExpiredSlot(localTime, count);
        if (slot >= 0 && count > 0) { this.spawnArc(slot, localTime); dirty = true; }
        const frequency = Math.max(.1, Number(c.groundArcDischargeFrequency) || 1);
        this.nextDischargeTime = localTime + (1 / frequency) * (.72 + hash(Number(c.randomSeed) || 0, Math.floor(localTime * frequency) + 910) * .56);
      }
      if (oldRestrike <= .55 && restrike > .55 && !this.freezeSetting) { this.applyRestrike(localTime, restrike, count); dirty = true; }
    }
    this.lastRestrike = restrike;
    if (dirty) this.markGeometryDirty();
    this.activeArcs = 0; this.activeBranches = 0;
    for (let i = 0; i < count; i++) if (localTime - this.slots[i].birth < this.slots[i].life && this.slots[i].life > 0) { this.activeArcs++; this.activeBranches += this.slots[i].branchCount; }

    const enabled = show && c.groundArcEnabled !== false && count > 0 && phase !== 'IDLE' && phase !== 'FINISHED';
    const endingFade = phase === 'DISSIPATING' ? 1 - clamp01(phaseElapsed / Math.max(.01, Number(c.groundArcEndingFadeDuration) || .2)) : 1;
    const opacity = Math.max(0, Number(c.groundArcOpacity) || 0) * (phase === 'DISSIPATING' ? 1 : Math.max(.15, intensity));
    const flowSpeed = Math.max(0, Number(c.groundArcFlowSpeed) || 0);
    const flicker = Math.max(0, Number(c.groundArcFlickerIntensity) || 0);
    const initialIntensity = Math.max(0, Number(c.groundArcInitialBurstIntensity) || 0);
    const restrikeStrength = Math.max(0, Number(c.groundArcRestrikeResponseStrength) || 0);
    [this.coreMaterial, this.sheathMaterial, this.glowMaterial].forEach(material => {
      material.uniforms.uOpacity.value = opacity;
      material.uniforms.uEndingFade.value = endingFade;
      material.uniforms.uFlowSpeed.value = flowSpeed;
      material.uniforms.uFlicker.value = flicker;
      material.uniforms.uInitialIntensity.value = initialIntensity;
      material.uniforms.uRestrike.value = restrike;
      material.uniforms.uRestrikeStrength.value = restrikeStrength;
    });
    this.setDiagnostic(this.diagnosticOverride || c.groundArcDiagnostic, Boolean(this.diagnosticOverride));
    const pulseSpeed = Math.max(0, Number(c.groundArcPulseSpeed) || 0), pulseIntensity = Math.max(0, Number(c.groundArcPulseIntensity) || 0);
    const deformationStrength = Math.max(0, Number(c.groundArcDeformationStrength) || 0), deformationSpeed = Math.max(0, Number(c.groundArcDeformationSpeed) || 0);
    [this.coreMaterial, this.sheathMaterial, this.glowMaterial].forEach(material => {
      material.uniforms.uTime.value = localTime;
      material.uniforms.uPulseSpeed.value = pulseSpeed;
      material.uniforms.uPulseIntensity.value = pulseIntensity;
      material.uniforms.uDeformationStrength.value = deformationStrength;
      material.uniforms.uDeformationSpeed.value = deformationSpeed;
    });
    this.group.visible = !skipVisual && enabled && endingFade > 0;
    if (!skipVisual && this.geometryDirty) {
      for (let i = 0; i < count; i++) if (this.slots[i].life > 0 && localTime - this.slots[i].birth < this.slots[i].life) this.rebuildArc(i);
      this.visualCulled = false;
      this.markGeometryDirty();
      this.geometryDirty = false;
      this.visualDirty = false;
    }
    if (!skipVisual) this.updateSubmittedIndices(localTime, this.group.visible);
    else this.visualDirty = true;
    this.radiusDiagnostic.visible = this.radiusDiagnosticEnabled && this.group.visible;
    this.core.visible = this.group.visible && this.showCore;
    this.sheath.visible = this.group.visible && this.showSheath;
    this.glow.visible = this.group.visible && this.showGlow;
    this.lastTime = localTime;
  }

  setDiagnostic(mode = 'production', temporary = false) {
    if (temporary) this.diagnosticOverride = mode;
    else if (mode !== this.diagnosticOverride) this.diagnosticOverride = null;
    if (mode === this.diagnosticMode) return;
    this.diagnosticMode = mode;
    for (const paths of this.pathDescriptors) for (const descriptor of paths) if (descriptor.active) {
      const count = (descriptor.segments + 1) * this.ringVertices;
      this.attributes.aEnabled.fill(mode !== 'branches' || descriptor.branch >= 0 ? 1 : 0, descriptor.start, descriptor.start + count);
    }
    if (this.geometry) this.geometry.attributes.aEnabled.needsUpdate = true;
    this.showCore = mode !== 'glow';
    this.showSheath = mode !== 'core' && mode !== 'glow' && mode !== 'wireframe';
    this.showGlow = mode !== 'core' && mode !== 'wireframe';
    const wireframe = mode === 'wireframe';
    if (this.coreMaterial.wireframe !== wireframe) { this.coreMaterial.wireframe = wireframe; this.coreMaterial.needsUpdate = true; }
    [this.sheathMaterial, this.glowMaterial].forEach(material => { if (material.wireframe) { material.wireframe = false; material.needsUpdate = true; } });
  }

  applySettings(config) {
    this.config = config;
    const topologyKey = `${Math.max(4, Math.min(24, Math.floor(Number(config.groundArcMainSegments) || 8)))}:${Math.max(2, Math.min(12, Math.floor(Number(config.groundArcBranchSegments) || 4)))}:${Math.max(3, Math.min(8, Math.floor(Number(config.groundArcTubeSides) || 4)))}`;
    if (topologyKey !== this.topologyKey) this.rebuildGeometry(true);
    this.coreMaterial.uniforms.uColor.value.set(config.groundArcCoreColor);
    this.sheathMaterial.uniforms.uColor.value.set(config.groundArcCoreColor);
    this.glowMaterial.uniforms.uColor.value.set(config.groundArcGlowColor);
    this.coreMaterial.uniforms.uWidth.value = Math.max(0, Number(config.groundArcCoreThickness) || 0) * .5;
    this.sheathMaterial.uniforms.uWidth.value = Math.max(0, Number(config.groundArcSheathWidth) || 0) * .5;
    this.glowMaterial.uniforms.uWidth.value = Math.max(0, Number(config.groundArcGlowWidth) || 0) * .5;
    this.coreMaterial.uniforms.uBrightness.value = Math.max(0, Number(config.groundArcCoreBrightness) || 0);
    this.sheathMaterial.uniforms.uBrightness.value = Math.max(0, Number(config.groundArcSheathBrightness) || 0);
    this.glowMaterial.uniforms.uBrightness.value = Math.max(0, Number(config.groundArcGlowBrightness) || 0);
    this.coreMaterial.uniforms.uOpacity.value = this.sheathMaterial.uniforms.uOpacity.value = this.glowMaterial.uniforms.uOpacity.value = Math.max(0, Number(config.groundArcOpacity) || 0);
    this.setDiagnostic(this.diagnosticOverride || config.groundArcDiagnostic, Boolean(this.diagnosticOverride));
    let rebuilt = false;
    for (let i = 0; i < MAX_ARCS; i++) if (this.slots[i].life > 0 && this.lastTime - this.slots[i].birth < this.slots[i].life) { this.rebuildArc(i); rebuilt = true; }
    if (rebuilt) this.markGeometryDirty();
    this.updateRadiusDiagnostic();
    this.updateBounds();
    if (this.geometry && this.slots) this.update(this.lastRawTime, this.lastIntensity, config.visibility?.groundElectricity !== false && this.lastShow, this.lastPhase, this.lastPhaseElapsed, this.lastRestrikeValue);
  }

  reset() {
    for (let i = 0; i < MAX_ARCS; i++) this.clearArc(i);
    this.markGeometryDirty();
    this.initialBurstStarted = false; this.sustainStarted = false; this.nextDischargeTime = 0;
    this.lastRestrike = 0; this.activeArcs = 0; this.activeBranches = 0;
    this.frozenTimeTotal = 0; this.freezeStartedAt = null; this.freezeSetting = false; this.lastCount = 0;
    this.core.visible = false; this.sheath.visible = false; this.glow.visible = false; this.group.visible = false; this.radiusDiagnostic.visible = false;
    this.geometry.setDrawRange(0, 0);
  }

  getDiagnostics() {
    const coreVisible = this.core.visible, sheathVisible = this.sheath.visible, glowVisible = this.glow.visible;
    const drawCalls = (coreVisible ? 1 : 0) + (sheathVisible ? 1 : 0) + (glowVisible ? 1 : 0);
    const trianglesPerLayer = this.submittedIndexCount / 3;
    const visibleTriangles = this.group.visible ? trianglesPerLayer * drawCalls : 0;
    return { activeArcs: this.activeArcs, activeBranches: this.activeBranches, drawCalls, triangles: visibleTriangles, trianglesPerLayer, submittedIndexCount: this.group.visible ? this.submittedIndexCount : 0, allocatedIndexCapacity: this.indexArray.length, unusedIndexCapacity: this.indexArray.length - this.submittedIndexCount, vertices: this.group.visible ? this.submittedVertexCount * drawCalls : 0, allocatedVertexCapacity: this.attributes.position.length / 3, textureCount: 0 };
  }

  dispose() {
    this.geometry.dispose();
    this.coreMaterial.dispose();
    this.sheathMaterial.dispose();
    this.glowMaterial.dispose();
    this.radiusDiagnostic.geometry.dispose();
    this.radiusDiagnostic.material.dispose();
  }
}
