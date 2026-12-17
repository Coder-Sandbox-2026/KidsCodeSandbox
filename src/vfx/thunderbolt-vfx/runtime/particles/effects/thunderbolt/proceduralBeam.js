import * as THREE from 'three';

const additive = THREE.AdditiveBlending;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const clamp01 = value => clamp(value, 0, 1);
const number = (value, fallback) => Number.isFinite(Number(value)) ? Number(value) : fallback;
const hash = (seed, index) => {
  const value = Math.sin(seed * 12.9898 + index * 78.233) * 43758.5453;
  return value - Math.floor(value);
};
const smooth = value => value * value * (3 - 2 * value);
function valueNoise2D(x, y, seed = 0) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = smooth(x - x0), fy = smooth(y - y0);
  const a = hash(seed, x0 * 374761393 + y0 * 668265263);
  const b = hash(seed, (x0 + 1) * 374761393 + y0 * 668265263);
  const c = hash(seed, x0 * 374761393 + (y0 + 1) * 668265263);
  const d = hash(seed, (x0 + 1) * 374761393 + (y0 + 1) * 668265263);
  const lower = a + (b - a) * fx;
  const upper = c + (d - c) * fx;
  return (lower + (upper - lower) * fy) * 2 - 1;
}

// Smooth temporal interpolation with linear interpolation across space keeps
// the path continuous over time while giving the electrical channel sharper bends.
function angularSpatialNoise2D(x, y, seed = 0) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = x - x0, fy = smooth(y - y0);
  const a = hash(seed, x0 * 374761393 + y0 * 668265263);
  const b = hash(seed, (x0 + 1) * 374761393 + y0 * 668265263);
  const c = hash(seed, x0 * 374761393 + (y0 + 1) * 668265263);
  const d = hash(seed, (x0 + 1) * 374761393 + (y0 + 1) * 668265263);
  const lower = a + (b - a) * fx;
  const upper = c + (d - c) * fx;
  return (lower + (upper - lower) * fy) * 2 - 1;
}

function color(value, fallback) {
  return new THREE.Color(value || fallback);
}

/**
 * A single batched ribbon mesh for the main electrical channel and its
 * branches. The geometry is allocated once; only positions, UVs and the
 * small per-vertex visibility attributes are updated during playback.
 */
export class ProceduralLightningBeam {
  constructor(config) {
    this.config = config;
    this.maxSegments = clamp(Math.round(Number(config.proceduralBeamSegments) || 96), 8, 192);
    const primaryCount = clamp(Math.round(Number(config.proceduralPrimaryBranchCount) || 0), 0, 32);
    const secondaryCount = clamp(Math.round(Number(config.proceduralSecondaryBranchCount) || 0), 0, 64);
    const branchReserve = Math.max(0, number(config.proceduralRestrikeBranchBoost, .35));
    this.maxPrimaryBranches = Math.min(32, primaryCount + Math.ceil(primaryCount * branchReserve));
    this.maxSecondaryBranches = Math.min(64, secondaryCount + Math.ceil(secondaryCount * branchReserve));
    this.maxPrimarySteps = 20;
    this.maxSecondarySteps = 12;
    // The narrow electrical ribbon and the smoother atmospheric ribbon share
    // one indexed mesh. This keeps the layer separation to one draw call while
    // preventing the wide glow profile from being evaluated on sharp core
    // turns.
    this.quadCapacity = this.maxSegments * 2 + this.maxPrimaryBranches * this.maxPrimarySteps + this.maxSecondaryBranches * this.maxSecondarySteps;
    this.positions = new Float32Array(this.quadCapacity * 4 * 3);
    this.centers = new Float32Array(this.quadCapacity * 4 * 3);
    this.tangents = new Float32Array(this.quadCapacity * 4 * 3);
    this.sides = new Float32Array(this.quadCapacity * 4);
    this.widths = new Float32Array(this.quadCapacity * 4);
    this.uvs = new Float32Array(this.quadCapacity * 4 * 2);
    this.kinds = new Float32Array(this.quadCapacity * 4);
    this.lifetimes = new Float32Array(this.quadCapacity * 4);
    this.layers = new Float32Array(this.quadCapacity * 4);
    this.energyOrigins = new Float32Array(this.quadCapacity * 4);
    this.mainBoltTriangles = 0;
    this.primaryBranchTriangles = 0;
    this.secondaryBranchTriangles = 0;
    const indices = [];
    for (let quad = 0; quad < this.quadCapacity; quad++) {
      const v = quad * 4;
      indices.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    }
    this.geometry = new THREE.BufferGeometry();
    this.setGeometryAttributes(this.geometry);
    this.geometry.setIndex(indices);
    this.geometry.setDrawRange(0, this.quadCapacity * 6);

    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: true,
      depthWrite: false,
      extensions: { derivatives: true },
      blending: config.proceduralBlending === 'normal' ? THREE.NormalBlending : additive,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 }, uIntensity: { value: 0 }, uOpacity: { value: 1 },
        uCoreColor: { value: color(config.proceduralCoreColor, '#ffffff') },
        uSheathColor: { value: color(config.proceduralSheathColor, '#709cff') },
        uGlowColor: { value: color(config.proceduralGlowColor, '#345cff') },
        uOuterGlowColor: { value: color(config.proceduralOuterGlowColor, '#4169df') },
        uCoreBrightness: { value: config.proceduralCoreBrightness },
        uSheathBrightness: { value: config.proceduralSheathBrightness },
        uGlowBrightness: { value: config.proceduralGlowBrightness },
        uBranchBrightness: { value: config.proceduralBranchBrightness },
        uPrimaryBranchBrightness: { value: config.proceduralPrimaryBranchBrightness },
        uSecondaryBranchBrightness: { value: config.proceduralSecondaryBranchBrightness },
        uPrimaryGlowIntensity: { value: config.proceduralPrimaryGlowIntensity },
        uSecondaryGlowIntensity: { value: config.proceduralSecondaryGlowIntensity },
        uPrimaryGlowWidth: { value: config.proceduralPrimaryGlowWidth },
        uSecondaryGlowWidth: { value: config.proceduralSecondaryGlowWidth },
        uBranchBrightnessFalloff: { value: config.proceduralBranchBrightnessFalloff },
        uBoltFade: { value: 1 }, uBranchFade: { value: 1 }, uGlowFade: { value: 1 },
        uCoreWidth: { value: config.proceduralCoreWidth },
        uSheathWidth: { value: config.proceduralSheathWidth },
        uGlowWidth: { value: config.proceduralGlowWidth },
        uGlowOpacity: { value: config.proceduralGlowOpacity },
        uGlowSoftness: { value: config.proceduralGlowSoftness },
        uPulseSpeed: { value: config.proceduralPulseSpeed },
        uPulseStrength: { value: config.proceduralPulseStrength },
        uFlickerStrength: { value: config.proceduralFlickerStrength },
        uFlickerFrequency: { value: config.proceduralFlickerFrequency },
        uSurgeFrequency: { value: config.proceduralSurgeFrequency },
        uSurgeIntensity: { value: config.proceduralSurgeIntensity },
        uEnergyTravelSpeed: { value: config.proceduralEnergyTravelSpeed ?? 4 },
        uEnergyConcentration: { value: config.proceduralEnergyConcentration ?? .45 },
        uEnergyBrightnessVariation: { value: config.proceduralEnergyBrightnessVariation ?? .35 },
        uEnergyWidthVariation: { value: config.proceduralEnergyWidthVariation ?? .20 },
        uEnergyGlowVariation: { value: config.proceduralEnergyGlowVariation ?? .30 },
        uRestrike: { value: 0 },
        uRestrikeWidthBoost: { value: config.proceduralRestrikeWidthBoost ?? .20 },
        uRestrikeBrightness: { value: config.proceduralRestrikeBrightness ?? .45 },
        uRestrikeBranchBoost: { value: config.proceduralRestrikeBranchBoost ?? .35 },
        uParentEnergyInfluence: { value: config.proceduralParentEnergyInfluence ?? .65 },
        uBranchRootBrightness: { value: config.proceduralBranchRootBrightness ?? .9 },
        uBranchRootWidthMultiplier: { value: config.proceduralBranchRootWidthMultiplier ?? 1 },
        uFrozen: { value: 0 },
        uDiagnostic: { value: 0 },
        uCoreVisible: { value: 1 }, uSheathVisible: { value: 1 }, uGlowVisible: { value: 1 },
        uPrimaryVisible: { value: 1 }, uSecondaryVisible: { value: 1 }
      },
      vertexShader: `
        attribute vec3 aCenter;
        attribute vec3 aTangent;
        attribute float aSide;
        attribute float aWidth;
        attribute float aKind;
        attribute float aLife;
        attribute float aLayer;
        attribute float aEnergyOrigin;
        varying vec2 vUv;
        varying float vKind;
        varying float vLife;
        varying float vLayer;
        varying float vWidth;
        varying float vEnergy;
        varying float vEnergyOrigin;
        uniform float uTime;
        uniform float uEnergyTravelSpeed;
        uniform float uEnergyConcentration;
        uniform float uEnergyWidthVariation;
        uniform float uRestrike;
        uniform float uRestrikeWidthBoost;
        uniform float uParentEnergyInfluence;
        uniform float uBranchRootWidthMultiplier;
        float hash21(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * .1031);
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.x + p3.y) * p3.z);
        }
        float noise2(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i), b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y) * 2.0 - 1.0;
        }
        float pulseAt(float coord, float center, float width) {
          float d = abs(fract(coord - center + .5) - .5);
          return exp(-pow(d / max(.025, width), 2.0));
        }
        float channelEnergy(float coord, float timeValue) {
          float speed = max(0.0, uEnergyTravelSpeed);
          float packets = pulseAt(coord, fract(timeValue * speed * .73 + .07), .055 + (1.0 - uEnergyConcentration) * .14) * .72;
          packets += pulseAt(coord, fract(timeValue * speed * 1.11 + .43), .045 + (1.0 - uEnergyConcentration) * .11) * .58;
          packets += pulseAt(coord, fract(timeValue * speed * .89 + .79), .04 + (1.0 - uEnergyConcentration) * .09) * .48;
          float turbulence = noise2(vec2(coord * 5.1 - timeValue * speed * .42, timeValue * .31 + 2.7));
          return clamp(.12 + packets + turbulence * .06, .10, 1.0);
        }
        float localEnergy(float coord, float rootCoord, float along, float kind, float timeValue) {
          float result = .2;
          if (kind < .5) {
            result = channelEnergy(coord, timeValue);
          } else {
            float rootEnergy = channelEnergy(rootCoord, timeValue);
            float passed = fract(timeValue * max(0.0, uEnergyTravelSpeed) - rootCoord);
            float width = .045 + (1.0 - uEnergyConcentration) * .11;
            float branchPacket = exp(-pow((along - passed) / width, 2.0));
            float inherited = mix(.16 + rootEnergy * .30, max(rootEnergy * .65, branchPacket), clamp(uParentEnergyInfluence, 0.0, 1.0));
            result = clamp(max(inherited, channelEnergy(rootCoord + along * .09, timeValue) * .34), .12, 1.0);
          }
          return result;
        }
        void main() {
          vec3 worldCenter = (modelMatrix * vec4(aCenter, 1.0)).xyz;
          vec3 worldTangent = normalize(mat3(modelMatrix) * aTangent);
          vec3 toCamera = normalize(cameraPosition - worldCenter);
          vec3 ribbonSide = cross(toCamera, worldTangent);
          if (dot(ribbonSide, ribbonSide) < 0.000001) {
            vec3 fallbackUp = abs(worldTangent.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
            ribbonSide = cross(fallbackUp, worldTangent);
          }
          ribbonSide = normalize(ribbonSide);
          float worldScale = length(modelMatrix[0].xyz);
          float energy = localEnergy(uv.y, aEnergyOrigin, uv.y, aKind, uTime);
          float energyWidth = clamp((1.0 + (energy - .42) * uEnergyWidthVariation) * (1.0 + uRestrike * uRestrikeWidthBoost), .72, 1.5);
          float rootWidth = aKind > .5 ? mix(uBranchRootWidthMultiplier, 1.0, smoothstep(0.0, .16, uv.y)) : 1.0;
          vec3 worldPosition = worldCenter + ribbonSide * aSide * aWidth * worldScale * energyWidth * rootWidth;
          vUv = uv;
          vKind = aKind;
          vLife = aLife;
          vLayer = aLayer;
          vWidth = aWidth * energyWidth * rootWidth;
          vEnergy = energy;
          vEnergyOrigin = aEnergyOrigin;
          gl_Position = projectionMatrix * viewMatrix * vec4(worldPosition, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uIntensity;
        uniform float uOpacity;
        uniform vec3 uCoreColor;
        uniform vec3 uSheathColor;
        uniform vec3 uGlowColor;
        uniform vec3 uOuterGlowColor;
        uniform float uCoreBrightness;
        uniform float uSheathBrightness;
        uniform float uGlowBrightness;
        uniform float uBranchBrightness;
        uniform float uPrimaryBranchBrightness;
        uniform float uSecondaryBranchBrightness;
        uniform float uPrimaryGlowIntensity;
        uniform float uSecondaryGlowIntensity;
        uniform float uPrimaryGlowWidth;
        uniform float uSecondaryGlowWidth;
        uniform float uBranchBrightnessFalloff;
        uniform float uBoltFade;
        uniform float uBranchFade;
        uniform float uGlowFade;
        uniform float uCoreWidth;
        uniform float uSheathWidth;
        uniform float uGlowWidth;
        uniform float uGlowOpacity;
        uniform float uGlowSoftness;
        uniform float uPulseSpeed;
        uniform float uPulseStrength;
        uniform float uFlickerStrength;
        uniform float uFlickerFrequency;
        uniform float uSurgeFrequency;
        uniform float uSurgeIntensity;
        uniform float uEnergyBrightnessVariation;
        uniform float uEnergyGlowVariation;
        uniform float uRestrike;
        uniform float uRestrikeBrightness;
        uniform float uRestrikeBranchBoost;
        uniform float uBranchRootBrightness;
        uniform float uFrozen;
        uniform float uDiagnostic;
        uniform float uCoreVisible;
        uniform float uSheathVisible;
        uniform float uGlowVisible;
        uniform float uPrimaryVisible;
        uniform float uSecondaryVisible;
        varying vec2 vUv;
        varying float vKind;
        varying float vLife;
        varying float vLayer;
        varying float vWidth;
        varying float vEnergy;
        varying float vEnergyOrigin;
        void main() {
          if (vLife <= 0.001) discard;
          if (vKind > 1.5 && uSecondaryVisible < 0.5) discard;
          if (vKind > 0.5 && vKind < 1.5 && uPrimaryVisible < 0.5) discard;
          if (uDiagnostic > 9.5 && uDiagnostic < 10.5 && vKind > .5) discard;
          if (uDiagnostic > 10.5 && uDiagnostic < 11.5 && (vKind < .5 || vKind > 1.5)) discard;
          if (uDiagnostic > 11.5 && uDiagnostic < 12.5 && vKind < 1.5) discard;
          if (uDiagnostic > 13.5 && uDiagnostic < 14.5 && vKind < .5) discard;
          float softness = clamp(uGlowSoftness, 0.05, 2.0);
          float side = abs(vUv.x * 2.0 - 1.0);
          float aa = max(fwidth(side), 0.0015);
          bool branch = vKind > 0.5;
          bool secondary = vKind > 1.5;
          float geometryWidth = max(.001, vWidth * 2.0);
          float branchGlowWidth = secondary ? max(.001, uSecondaryGlowWidth) : max(.001, uPrimaryGlowWidth);
          float profileWidth = vLayer > .5 ? max(.001, uGlowWidth) : (branch ? max(geometryWidth, branchGlowWidth) : geometryWidth);
          float sheathRatio = clamp(uSheathWidth / profileWidth, 0.03, 0.9);
          float coreRatio = clamp(uCoreWidth / profileWidth, 0.008, sheathRatio * 0.8);
          // Keep the electrical variation broad and two-dimensional. The
          // previous 47/97/181 vertical bands directly encoded stripes into
          // each ribbon segment.
          // Longitudinal UV is intentionally not used for high-contrast
          // intensity bands. It maps directly to beam height and would turn
          // every modulation cycle into a horizontal stripe.
          float electricalNoise = .5 + .5 * (sin(vUv.x * 3.0 + uTime * 5.0) * .12 + sin(vUv.x * 7.0 - uTime * 7.0) * .08);
          float edgeNoise = (electricalNoise - .5) * .035;
          float coreRadius = max(.012, coreRatio * (.82 + electricalNoise * .22) + edgeNoise * .2 + aa);
          float sheathRadius = max(.09, sheathRatio * (0.95 + softness * .55 + electricalNoise * .18) + aa);
          float glowRadius = max(.28, .48 + softness * .36 + (electricalNoise - .5) * .08);
          float core = exp(-pow(side / coreRadius, 3.7));
          float sheath = exp(-pow(side / sheathRadius, 2.35));
          float glow = exp(-pow(max(0.0, side) / glowRadius, 2.0));
          glow *= .9 + .1 * electricalNoise;
          // The padded ribbon contains the profile, but its outer falloff is
          // explicitly brought to zero before the quad boundary.
          float containedEdge = 1.0 - smoothstep(.72, .96, side);
          glow *= containedEdge;
          sheath *= 1.0 - smoothstep(.9, 1.0, side);
          sheath *= 1.0 - core * 0.8;
          glow *= 1.0 - sheath * 0.42;
          float pulse = 1.0 + uPulseStrength * sin(uTime * uPulseSpeed * 6.283185 + electricalNoise * 2.0);
          float flicker = 1.0 - uFlickerStrength * (0.5 + 0.5 * sin(uTime * uFlickerFrequency * 6.283185 + vKind * 1.7));
          // Surges remain time-based with only a slow longitudinal bias. A
          // high exponent over repeated UV distance created horizontal glow
          // bars on the wide layer.
          float surge = 1.0 + uSurgeIntensity * pow(max(0.0, sin(uTime * uSurgeFrequency * 3.141592)), 6.0);
          // uIntensity is lifecycle intensity and is applied once to the
          // final electrical energy. vLife is reserved for branch lifetime.
          float lifecycle = max(0.0, uIntensity);
          float energy = max(0.0, pulse * flicker * surge) * lifecycle;
          float branchProgress = branch ? clamp(vUv.y, 0.0, 1.0) : 0.0;
          float branchBase = secondary ? uSecondaryBranchBrightness : uPrimaryBranchBrightness;
          float branchGlow = secondary ? uSecondaryGlowIntensity : uPrimaryGlowIntensity;
          float rootProfile = branch ? mix(uBranchRootBrightness, 1.0, smoothstep(0.0, .16, branchProgress)) : 1.0;
          float branchBoost = branch ? uBranchBrightness * branchBase * rootProfile * pow(max(.02, 1.0 - branchProgress), max(0.0, uBranchBrightnessFalloff)) : 1.0;
          if (uDiagnostic > 3.5 && uDiagnostic < 4.5 && vKind > 0.5) discard;
          if (uDiagnostic > 4.5 && vKind < 0.5) discard;
          if (uDiagnostic > .5 && uDiagnostic < 1.5) { sheath = 0.0; glow = 0.0; }
          if (uDiagnostic > 1.5 && uDiagnostic < 2.5) { core = 0.0; glow = 0.0; }
          if (uDiagnostic > 2.5 && uDiagnostic < 3.5) { core = 0.0; sheath = 0.0; }
          if (vLayer > .5) { core = 0.0; sheath = 0.0; }
          else if (!branch) { glow = 0.0; }
          float energyBrightness = clamp(1.0 + (vEnergy - .28) * uEnergyBrightnessVariation * 2.2, .35, 2.2);
          float restrikeBrightness = 1.0 + uRestrike * uRestrikeBrightness;
          float connectedBranchBoost = branch ? 1.0 + uRestrike * uRestrikeBranchBoost : 1.0;
          float coreTerm = core * uCoreVisible * uCoreBrightness * branchBoost * energyBrightness * restrikeBrightness * connectedBranchBoost;
          float sheathTerm = sheath * uSheathVisible * uSheathBrightness * branchBoost * energyBrightness * restrikeBrightness * connectedBranchBoost;
          float glowTerm = glow * uGlowVisible * uGlowBrightness * (branch ? branchBoost * branchGlow : 1.0) * (1.0 + (vEnergy - .42) * uEnergyGlowVariation) * restrikeBrightness * connectedBranchBoost;
          float outerMix = smoothstep(.18, .92, side);
          vec3 glowColor = mix(uGlowColor, uOuterGlowColor, outerMix);
          vec3 rgb = uCoreColor * coreTerm + uSheathColor * sheathTerm + glowColor * glowTerm;
          if (uDiagnostic > 14.5 && uDiagnostic < 15.5) {
            vec3 energyColor = mix(vec3(.05, .16, .95), vec3(1.0, .86, .22), smoothstep(.32, .92, vEnergy));
            gl_FragColor = vec4(energyColor * (.35 + vEnergy), 1.0); return;
          }
          if (uDiagnostic > 15.5 && uDiagnostic < 16.5) {
            vec3 frozenColor = uFrozen > .5 ? vec3(.18, 1.0, .62) : vec3(1.0, .16, .08);
            gl_FragColor = vec4(frozenColor * (.5 + vLife * .5), 1.0); return;
          }
          if (uDiagnostic > 13.5 && uDiagnostic < 14.5) rgb = mix(vec3(.18, .85, 1.0), vec3(1.0, .8, .25), branchProgress);
          float fade = branch ? uBranchFade : (vLayer > .5 ? uGlowFade : uBoltFade);
          // Brightness belongs to RGB; coverage, opacity and electrical energy
          // belong to alpha. Under SrcAlpha additive blending this applies each
          // multiplier once instead of squaring brightness or fade.
          float coverage = core * uCoreVisible * 0.95 + sheath * uSheathVisible * 0.72 + glow * uGlowVisible * uGlowOpacity;
          float alpha = clamp(coverage * vLife * uOpacity * energy * fade, 0.0, 1.0);
          if (alpha < 0.001) discard;
          if (uDiagnostic > 6.5 && uDiagnostic < 7.5) { gl_FragColor = vec4(max(rgb, vec3(0.0)), 1.0); return; }
          if (uDiagnostic > 7.5 && uDiagnostic < 8.5) { gl_FragColor = vec4(vec3(alpha), 1.0); return; }
          if (uDiagnostic > 8.5 && uDiagnostic < 9.5) { gl_FragColor = vec4(vUv.x, vUv.y, vLayer, 1.0); return; }
          // Additive blending uses SRC_ALPHA, ONE in Three.js. Keep RGB
          // unscaled and put electrical energy in alpha exactly once.
          gl_FragColor = vec4(rgb, alpha);
        }
      `
    });
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.name = 'ThunderBoltProceduralBeam';
    this.mesh.frustumCulled = true;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    const markerCapacity = (this.maxPrimaryBranches + this.maxSecondaryBranches) * 2;
    this.markerPositions = new Float32Array(markerCapacity * 3);
    this.markerColors = new Float32Array(markerCapacity * 3);
    for (let i = 0; i < markerCapacity; i++) {
      const expected = i % 2 === 0;
      this.markerColors.set(expected ? [1, .72, .12] : [.1, .9, 1], i * 3);
    }
    this.markerGeometry = new THREE.BufferGeometry();
    this.markerGeometry.setAttribute('position', new THREE.BufferAttribute(this.markerPositions, 3).setUsage(THREE.DynamicDrawUsage));
    this.markerGeometry.setAttribute('color', new THREE.BufferAttribute(this.markerColors, 3));
    this.markerGeometry.setDrawRange(0, 0);
    this.markerMaterial = new THREE.PointsMaterial({ size: .12, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: .95, depthTest: true, depthWrite: false, blending: additive });
    this.attachmentMarkers = new THREE.Points(this.markerGeometry, this.markerMaterial);
    this.attachmentMarkers.name = 'ThunderBoltBranchAttachmentDiagnostics';
    this.attachmentMarkers.visible = false;
    this.mesh.add(this.attachmentMarkers);
    this.previousPath = Array.from({ length: this.maxSegments + 1 }, () => new THREE.Vector3());
    this.targetPath = Array.from({ length: this.maxSegments + 1 }, () => new THREE.Vector3());
    this.currentPath = Array.from({ length: this.maxSegments + 1 }, () => new THREE.Vector3());
    this.primary = Array.from({ length: this.maxPrimaryBranches }, () => ({}));
    this.secondary = Array.from({ length: this.maxSecondaryBranches }, () => ({}));
    this.tmpA = new THREE.Vector3();
    this.tmpB = new THREE.Vector3();
    this.tmpC = new THREE.Vector3();
    this.tmpD = new THREE.Vector3();
    this.tmpE = new THREE.Vector3();
    this.tmpF = new THREE.Vector3();
    this.edgeL0 = new THREE.Vector3();
    this.edgeR0 = new THREE.Vector3();
    this.edgeL1 = new THREE.Vector3();
    this.edgeR1 = new THREE.Vector3();
    this.quadL0 = new THREE.Vector3();
    this.quadR0 = new THREE.Vector3();
    this.quadL1 = new THREE.Vector3();
    this.quadR1 = new THREE.Vector3();
    this.branchTangentBefore = new THREE.Vector3();
    this.branchTangentAfter = new THREE.Vector3();
    this.branchDirectionScratch = new THREE.Vector3();
    this.branchSideScratch = new THREE.Vector3();
    this.branchReferenceScratch = new THREE.Vector3();
    this.lastRefresh = -Infinity;
    this.transition = 1;
    this.initialized = false;
    this.lastTime = 0;
    this.lastIntensity = 0;
    this.lastProgress = 1;
    this.frozen = false;
    this.restrikeAmount = 0;
    this.frozenPath = null;
    this.frozenPrimary = null;
    this.frozenSecondary = null;
    this.visualDirty = false;
    this.fade = 1;
    this.animationClock = 0;
    this.pathClock = 0;
    this.clockAdvanced = false;
    this.generatedCount = 0;
    this.generatedHeight = Number(config.proceduralBeamHeight ?? config.lightningHeight) || 12;
    this.generatedShapeKey = '';
    this.branchSerial = 0;
    this.count = Math.round(config.proceduralBeamSegments);
    this.activePrimary = 0;
    this.activeSecondary = 0;
    this.basePrimaryCount = 0;
    this.visiblePrimary = 0;
    this.visibleSecondary = 0;
    this.orphanedSecondaryBranches = 0;
    this.maxBranchAttachmentError = 0;
    this.parentAttachmentScratch = new THREE.Vector3();
    this.actualAttachmentScratch = new THREE.Vector3();
    this.branchDirectionSignature = this.readBranchDirectionSignature(config);
    this.branchLayoutVersion = 0;
    this.uploadedBranchLayoutVersion = -1;
    this.lastBranchQuadCount = -1;
    this.updateBounds();
  }

  setGeometryAttributes(geometry) {
    const dynamic = (array, itemSize) => new THREE.BufferAttribute(array, itemSize).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', dynamic(this.positions, 3));
    geometry.setAttribute('aCenter', dynamic(this.centers, 3));
    geometry.setAttribute('aTangent', dynamic(this.tangents, 3));
    geometry.setAttribute('aSide', dynamic(this.sides, 1));
    geometry.setAttribute('aWidth', dynamic(this.widths, 1));
    geometry.setAttribute('uv', dynamic(this.uvs, 2));
    geometry.setAttribute('aKind', dynamic(this.kinds, 1));
    geometry.setAttribute('aLife', dynamic(this.lifetimes, 1));
    geometry.setAttribute('aLayer', dynamic(this.layers, 1));
    geometry.setAttribute('aEnergyOrigin', dynamic(this.energyOrigins, 1));
  }

  ensureCapacity(config, allowShrink = false) {
    const segments = clamp(Math.round(Number(config.proceduralBeamSegments) || 64), 8, 192);
    const primary = clamp(Math.round(Number(config.proceduralPrimaryBranchCount) || 0), 0, 32);
    const secondary = clamp(Math.round(Number(config.proceduralSecondaryBranchCount) || 0), 0, 64);
    const reserve = Math.max(0, number(config.proceduralRestrikeBranchBoost, .35));
    const primaryCapacity = Math.min(32, primary + Math.ceil(primary * reserve));
    const secondaryCapacity = Math.min(64, secondary + Math.ceil(secondary * reserve));
    const segmentChange = allowShrink ? segments !== this.maxSegments : segments > this.maxSegments;
    const primaryChange = allowShrink ? primaryCapacity !== this.maxPrimaryBranches : primaryCapacity > this.maxPrimaryBranches;
    const secondaryChange = allowShrink ? secondaryCapacity !== this.maxSecondaryBranches : secondaryCapacity > this.maxSecondaryBranches;
    if (!segmentChange && !primaryChange && !secondaryChange) return;

    const oldPath = [this.previousPath, this.targetPath, this.currentPath];
    const growVectors = source => Array.from({ length: Math.max(source.length, segments + 1) }, (_, index) => source[index] || new THREE.Vector3());
    this.maxSegments = allowShrink ? segments : Math.max(this.maxSegments, segments);
    this.maxPrimaryBranches = allowShrink ? primaryCapacity : Math.max(this.maxPrimaryBranches, primaryCapacity);
    this.maxSecondaryBranches = allowShrink ? secondaryCapacity : Math.max(this.maxSecondaryBranches, secondaryCapacity);
    this.quadCapacity = this.maxSegments * 2 + this.maxPrimaryBranches * this.maxPrimarySteps + this.maxSecondaryBranches * this.maxSecondarySteps;
    this.positions = new Float32Array(this.quadCapacity * 4 * 3);
    this.centers = new Float32Array(this.quadCapacity * 4 * 3);
    this.tangents = new Float32Array(this.quadCapacity * 4 * 3);
    this.sides = new Float32Array(this.quadCapacity * 4);
    this.widths = new Float32Array(this.quadCapacity * 4);
    this.uvs = new Float32Array(this.quadCapacity * 4 * 2);
    this.kinds = new Float32Array(this.quadCapacity * 4);
    this.lifetimes = new Float32Array(this.quadCapacity * 4);
    this.layers = new Float32Array(this.quadCapacity * 4);
    this.energyOrigins = new Float32Array(this.quadCapacity * 4);
    this.geometry.dispose();
    this.geometry = new THREE.BufferGeometry();
    this.setGeometryAttributes(this.geometry);
    const indices = new Uint16Array(this.quadCapacity * 6);
    for (let quad = 0; quad < this.quadCapacity; quad++) {
      const v = quad * 4, index = quad * 6;
      indices.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], index);
    }
    this.geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    this.geometry.setDrawRange(0, 0);
    this.mesh.geometry = this.geometry;
    this.previousPath = growVectors(oldPath[0]);
    this.targetPath = growVectors(oldPath[1]);
    this.currentPath = growVectors(oldPath[2]);
    this.primary.length = this.maxPrimaryBranches;
    this.secondary.length = this.maxSecondaryBranches;
    for (let i = 0; i < this.primary.length; i++) this.primary[i] ||= {};
    for (let i = 0; i < this.secondary.length; i++) this.secondary[i] ||= {};

    const oldMarkers = this.markerGeometry;
    const markerCapacity = (this.maxPrimaryBranches + this.maxSecondaryBranches) * 2;
    this.markerPositions = new Float32Array(markerCapacity * 3);
    this.markerColors = new Float32Array(markerCapacity * 3);
    for (let i = 0; i < markerCapacity; i++) {
      const expected = i % 2 === 0;
      this.markerColors[i * 3] = expected ? 1 : .05;
      this.markerColors[i * 3 + 1] = expected ? .15 : .85;
      this.markerColors[i * 3 + 2] = expected ? .05 : 1;
    }
    this.markerGeometry = new THREE.BufferGeometry();
    this.markerGeometry.setAttribute('position', new THREE.BufferAttribute(this.markerPositions, 3).setUsage(THREE.DynamicDrawUsage));
    this.markerGeometry.setAttribute('color', new THREE.BufferAttribute(this.markerColors, 3));
    this.markerGeometry.setDrawRange(0, 0);
    oldMarkers.dispose();
    this.attachmentMarkers.geometry = this.markerGeometry;
    this.initialized = false;
    this.lastBranchQuadCount = -1;
    this.uploadedBranchLayoutVersion = -1;
    this.updateBounds();
  }

  updateBounds() {
    const height = Math.max(.1, Number(this.config.proceduralBeamHeight ?? this.config.lightningHeight) || 12);
    const displacement = Math.max(0, Number(this.config.proceduralBeamDisplacement) || 0) * 2;
    const branchReach = height * Math.max(0, Number(this.config.proceduralBranchLength) || 1) * .45;
    const glow = Math.max(.1, Number(this.config.proceduralGlowWidth) || 1);
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, height * .5, 0), height * .5 + displacement + branchReach + glow);
  }

  markAttribute(attribute, itemSize, startVertex, vertexCount) {
    if (vertexCount <= 0) return;
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(startVertex * itemSize, vertexCount * itemSize);
    attribute.needsUpdate = true;
  }

  generatePath(seed) {
    const c = this.config;
    const count = clamp(Math.round(Number(c.proceduralBeamSegments) || 64), 8, this.maxSegments);
    const height = Math.max(.1, Number(c.proceduralBeamHeight ?? c.lightningHeight) || 12);
    const largeStrength = Math.max(0, number(c.proceduralBeamDisplacement, 1.2));
    const largeFrequency = Math.max(.1, number(c.proceduralLargeDisplacementFrequency, number(c.proceduralDisplacementFrequency, 1)));
    const mediumStrength = .18;
    const mediumFrequency = Math.max(.1, number(c.proceduralMediumDisplacementFrequency, 4));
    const fineStrength = .025;
    const irregularity = clamp(number(c.proceduralBeamIrregularity, .75), 0, 1);
    let lastT = 0;
    for (let i = 0; i <= count; i++) {
      const baseT = i / count;
      let t = i === 0 ? 0 : i === count ? 1 : baseT + (hash(seed, i + 91) - .5) * .55 / count;
      t = i === 0 ? 0 : i === count ? 1 : clamp(Math.max(lastT + .18 / count, t), 0, 1);
      lastT = t;
      const envelope = Math.sin(Math.PI * t);
      const featureStride = clamp(Math.round(18 / largeFrequency), 3, 20);
      const coarseIndex = Math.floor(i / featureStride);
      const rawMix = (i % featureStride) / featureStride;
      const coarseMix = rawMix;
      const coarseX = ((1 - coarseMix) * hash(seed, coarseIndex * 2 + 1) + coarseMix * hash(seed, coarseIndex * 2 + 2) - .5);
      const coarseZ = ((1 - coarseMix) * hash(seed, coarseIndex * 2 + 31) + coarseMix * hash(seed, coarseIndex * 2 + 32) - .5);
      const midX = Math.sin(t * mediumFrequency * 1.7 + seed * .17) * .10 + Math.sin(t * mediumFrequency * 3.1 - seed * .09) * .05;
      const midZ = Math.cos(t * mediumFrequency * 1.3 - seed * .11) * .10 + Math.sin(t * mediumFrequency * 3.8 + seed * .07) * .05;
      const fineX = (hash(seed + 7, i * 3 + 3) - .5) * .04;
      const fineZ = (hash(seed + 7, i * 3 + 4) - .5) * .04;
      const displacement = largeStrength * (0.65 + .35 * irregularity);
      this.targetPath[i].set(
        (coarseX * .72 * displacement + midX * mediumStrength + fineX * fineStrength) * envelope,
        height * (1 - t),
        (coarseZ * .72 * displacement + midZ * mediumStrength + fineZ * fineStrength) * envelope
      );
    }
    this.targetPath[0].set(0, height, 0);
    this.targetPath[count].set(0, 0, 0);
    this.count = count;
  }

  spawnBranch(branch, index, time, secondary = false) {
    const c = this.config;
    const candidates = secondary ? this.primary.slice(0, this.activePrimary).map((parent, parentIndex) => ({ parent, parentIndex })).filter(({ parent }) => parent.lifeFactor > .01 && parent.growth > .08 && !parent.retired) : [];
    if (secondary && !candidates.length) { branch.life = 0; branch.orphaned = true; return false; }
    const serial = this.branchSerial++;
    const seed = Number(c.randomSeed) + 193 * (secondary ? 7 : 3) + index * 17 + serial * 2.17;
    branch.branchId = serial + 1;
    branch.generation = (branch.generation ?? 0) + 1;
    branch.orphaned = false;
    branch.angle = hash(seed, 2) * Math.PI * 2;
    const beamHeight = Math.max(.1, Number(c.proceduralBeamHeight ?? c.lightningHeight) || 12);
    const branchLengthValue = Number(c.proceduralBranchLength ?? c.proceduralBranchLengthMultiplier);
    const branchLength = Number.isFinite(branchLengthValue) ? Math.max(0, branchLengthValue) : 1;
    const lengthVariation = clamp(number(c.proceduralBranchLengthVariation, .75), 0, 1);
    const lengthFactor = (1 - lengthVariation * .35) + hash(seed, 3) * (0.7 + lengthVariation * .8);
    const prominent = !secondary && hash(seed, 41) < clamp(number(c.proceduralProminentBranchProbability, .18), 0, 1);
    const prominence = prominent ? Math.max(1, number(c.proceduralProminentBranchLengthMultiplier, 1.35)) : 1;
    branch.length = (secondary ? .055 : .12) * beamHeight * Math.max(.1, branchLength) * lengthFactor * prominence;
    const spreadValue = Number(c.proceduralBranchSpread);
    const spread = Number.isFinite(spreadValue) ? Math.max(0, spreadValue) : 1;
    branch.seed = seed;
    this.branchLayoutVersion++;
    branch.steps = secondary ? 8 + Math.floor(hash(seed, 5) * 5) : 12 + Math.floor(hash(seed, 5) * 9);
    if (!branch.path || branch.path.length !== branch.steps + 1) {
      branch.path = Array.from({ length: branch.steps + 1 }, () => new THREE.Vector3());
      branch.staticSideOffsets = new Float32Array(branch.steps + 1);
      branch.staticShapeKey = '';
    }
    const minLife = Math.max(.01, Number(c.proceduralBranchLifetimeMin) || .05);
    const maxLife = Math.max(minLife, Number(c.proceduralBranchLifetimeMax) || .25);
    branch.life = minLife + hash(seed, 6) * (maxLife - minLife);
    branch.growthDuration = Math.max(.001, Number(secondary ? c.proceduralSecondaryGrowthDuration : c.proceduralPrimaryGrowthDuration) || (secondary ? .025 : .045));
    branch.growth = 0;
    branch.lifeFactor = 0;
    branch.parentLifeFactor = 1;
    branch.birth = time;
    branch.lastSpawn = time;
    if (secondary) {
      const selected = candidates[Math.floor(hash(seed, 8) * candidates.length) % candidates.length];
      const parent = selected.parent;
      branch.parent = selected.parentIndex;
      branch.parentBranchId = parent.branchId;
      branch.parentGeneration = parent.generation;
      branch.parentT = .24 + hash(seed, 12) * .52;
      branch.attachT = branch.parentT;
      branch.energyOrigin = clamp(parent.energyOrigin + branch.parentT * .12, 0, 1);
    } else {
      branch.parent = -1;
      branch.parentBranchId = null;
      branch.parentGeneration = null;
      const baseSlots = Math.max(1, this.basePrimaryCount);
      const extraSlots = Math.max(1, this.activePrimary - this.basePrimaryCount);
      let distributedIndex;
      if (index < this.basePrimaryCount) {
        distributedIndex = (index + hash(seed, 1) * .75) / baseSlots;
      } else {
        const extraIndex = index - this.basePrimaryCount;
        const stagger = extraSlots > 0 ? (extraIndex + .5) / extraSlots : .5;
        distributedIndex = (stagger + .5 / baseSlots + (hash(seed, 1) - .5) * .5 / extraSlots) % 1;
      }
      branch.attachT = .08 + distributedIndex * .84;
      branch.origin = Math.round(branch.attachT * this.count);
      branch.energyOrigin = branch.attachT;
    }
    this.updateBranchDirection(branch, secondary);
    return true;
  }

  readBranchDirectionSignature(config) {
    return [config.proceduralPrimaryDownwardBias, config.proceduralSecondaryDownwardBias, config.proceduralBranchMinAngle, config.proceduralBranchMaxAngle, config.proceduralUpwardProbability, config.proceduralSecondaryParentInfluence];
  }

  updateBranchDirection(branch, secondary = false) {
    const c = this.config;
    const bias = clamp(number(secondary ? c.proceduralSecondaryDownwardBias : c.proceduralPrimaryDownwardBias, secondary ? .90 : .85), 0, 1);
    const minAngle = clamp(number(c.proceduralBranchMinAngle, 15), 0, 89) * Math.PI / 180;
    const maxAngle = clamp(number(c.proceduralBranchMaxAngle, 55), minAngle * 180 / Math.PI, 89) * Math.PI / 180;
    const freeAngle = Math.acos(1 - 2 * hash(branch.seed, 9));
    let theta = freeAngle * (1 - bias) + (minAngle + (maxAngle - minAngle) * hash(branch.seed, 10)) * bias;
    if (hash(branch.seed, 11) < clamp(number(c.proceduralUpwardProbability, .03), 0, 1)) theta = Math.PI - theta;
    const direction = new THREE.Vector3(Math.sin(theta) * Math.cos(branch.angle), -Math.cos(theta), Math.sin(theta) * Math.sin(branch.angle));
    if (secondary && this.activePrimary > 0) {
      const parentDirection = this.getValidParent(branch)?.direction || [0, -1, 0];
      direction.lerp(new THREE.Vector3(...parentDirection), clamp(number(c.proceduralSecondaryParentInfluence, .65), 0, 1));
    }
    if (direction.lengthSq() < 1e-6) direction.set(0, -1, 0);
    direction.normalize();
    branch.direction = direction.toArray();
    const spreadValue = Number(c.proceduralBranchSpread);
    const spread = Number.isFinite(spreadValue) ? Math.max(0, spreadValue) : 1;
    branch.rise = direction.y * branch.length * spread;
  }

  samplePath(index, out) {
    const i = clamp(Math.floor(index), 0, this.count - 1);
    const t = clamp(index - i, 0, 1);
    const a = this.currentPath[i];
    const b = this.currentPath[Math.min(this.count, i + 1)];
    out.copy(a).lerp(b, t);
    return out;
  }

  samplePathNormalized(t, out) { return this.samplePath(clamp(t, 0, 1) * this.count, out); }

  getValidParent(branch) {
    const parent = this.primary[branch.parent];
    return parent && parent.branchId === branch.parentBranchId && parent.generation === branch.parentGeneration && parent.lifeFactor > .001 && !parent.retired ? parent : null;
  }

  sampleBranch(branch, t, out) {
    if (!branch.path?.length) return out.set(0, 0, 0);
    const steps = branch.path.length - 1;
    const scaled = clamp(t, 0, 1) * steps;
    const index = Math.min(steps - 1, Math.floor(scaled));
    return out.copy(branch.path[index]).lerp(branch.path[index + 1], scaled - index);
  }

  sampleSecondary(branch, t, out) {
    if (!this.getValidParent(branch) || branch.orphaned) return out.set(0, 0, 0);
    return this.sampleBranch(branch, t, out);
  }

  buildBranchPath(branch, secondary, time) {
    if (!branch.path?.length) return;
    let root, tangent;
    if (secondary) {
      const parent = this.getValidParent(branch);
      if (!parent) { branch.orphaned = true; branch.lifeFactor = 0; return; }
      root = this.sampleBranch(parent, branch.parentT, this.tmpA);
      tangent = this.branchTangent(parent, branch.parentT, false, this.tmpB);
    } else {
      root = this.samplePathNormalized(branch.attachT, this.tmpA);
      const before = this.samplePathNormalized(Math.max(0, branch.attachT - .01), this.tmpB);
      const after = this.samplePathNormalized(Math.min(1, branch.attachT + .01), this.tmpC);
      tangent = this.tmpB.subVectors(after, before).normalize();
    }
    const direction = this.tmpD.set(...(branch.direction || [0, -1, 0]));
    const follow = secondary ? clamp(number(this.config.proceduralSecondaryParentInfluence, .65), 0, 1) : .16;
    direction.lerp(tangent, follow).normalize();
    const reference = Math.abs(direction.y) < .92 ? this.branchReferenceScratch.set(0, 1, 0) : this.branchReferenceScratch.set(1, 0, 0);
    const side = this.branchSideScratch.crossVectors(direction, reference).normalize();
    const normal = this.tmpE.crossVectors(direction, side).normalize();
    const irregularity = clamp(number(this.config.proceduralBranchIrregularity, .8), 0, 2);
    const motion = Math.max(0, number(this.config.proceduralBranchMotionStrength, .25));
    const speed = Math.max(0, number(this.config.proceduralBranchMotionSpeed, 5));
    const tip = clamp(number(this.config.proceduralBranchTipTurbulence, .65), .05, 2);
    const staticShapeKey = `${branch.seed}|${branch.steps}|${branch.length}|${irregularity}`;
    if (!branch.staticSideOffsets || branch.staticSideOffsets.length !== branch.path.length || branch.staticShapeKey !== staticShapeKey) {
      branch.staticSideOffsets = new Float32Array(branch.path.length);
      for (let i = 0; i < branch.path.length; i++) {
        const t = i / (branch.path.length - 1);
        branch.staticSideOffsets[i] = (valueNoise2D(t * 5.2, branch.seed * .013, branch.seed) * .13 + valueNoise2D(t * 13.4, branch.seed * .021, branch.seed + 3) * .055) * branch.length * irregularity;
      }
      branch.staticShapeKey = staticShapeKey;
    }
    for (let i = 0; i < branch.path.length; i++) {
      const t = i / (branch.path.length - 1);
      const envelope = Math.pow(t, tip);
      const restrikeMotion = 1 + this.restrikeAmount * Math.max(0, number(this.config.proceduralRestrikeTurbulenceBoost, .30));
      const movingSide = (valueNoise2D(t * 6.2 - time * speed, time * speed * .31 + branch.seed * .01, branch.seed + 7) * .72 + valueNoise2D(t * 12.5 - time * speed * 1.6, time * speed * .19 + branch.seed * .017, branch.seed + 13) * .28) * motion * restrikeMotion * branch.length * .19;
      const movingNormal = valueNoise2D(t * 8.1 - time * speed * 1.2, time * speed * .27 + branch.seed * .011, branch.seed + 23) * motion * restrikeMotion * branch.length * .10;
      const point = branch.path[i].copy(root).addScaledVector(direction, branch.length * t);
      point.addScaledVector(side, (branch.staticSideOffsets[i] + movingSide) * envelope);
      point.addScaledVector(normal, movingNormal * envelope);
      point.y = Math.max(0, point.y);
    }
    branch.directionCurrent = direction.toArray();
    branch.energyOrigin = secondary ? clamp(this.primary[branch.parent].energyOrigin + branch.parentT * .12, 0, 1) : branch.attachT;
  }

  writeVertex(vertex, x, y, z, side, along, kind, life, tangentX = 0, tangentY = 1, tangentZ = 0, width = 0, layer = 0, energyOrigin = 0) {
    const positionIndex = vertex * 3;
    this.positions[positionIndex] = x;
    this.positions[positionIndex + 1] = y;
    this.positions[positionIndex + 2] = z;
    this.centers[positionIndex] = x;
    this.centers[positionIndex + 1] = y;
    this.centers[positionIndex + 2] = z;
    this.tangents[positionIndex] = tangentX;
    this.tangents[positionIndex + 1] = tangentY;
    this.tangents[positionIndex + 2] = tangentZ;
    this.sides[vertex] = side === 0 ? 1 : -1;
    this.widths[vertex] = width;
    const uvIndex = vertex * 2;
    this.uvs[uvIndex] = side;
    this.uvs[uvIndex + 1] = along;
    this.kinds[vertex] = kind;
    this.lifetimes[vertex] = life;
    this.layers[vertex] = layer;
    this.energyOrigins[vertex] = energyOrigin;
  }

  writeCenterQuad(quad, p0, p1, fullWidth, kind, life, along0, along1, layer = 0, tangent0 = null, tangent1 = null, width1 = fullWidth, energyOrigin = 0) {
    const vertex = quad * 4;
    const dx = p1.x - p0.x, dy = p1.y - p0.y, dz = p1.z - p0.z;
    const length = Math.hypot(dx, dy, dz) || 1;
    const tangentX = dx / length, tangentY = dy / length, tangentZ = dz / length;
    const t0 = tangent0 || { x: tangentX, y: tangentY, z: tangentZ };
    const t1 = tangent1 || t0;
    const halfWidth0 = Math.max(.001, fullWidth * .5);
    const halfWidth1 = Math.max(.001, width1 * .5);
    this.writeVertex(vertex, p0.x, p0.y, p0.z, 0, along0, kind, life, t0.x, t0.y, t0.z, halfWidth0, layer, energyOrigin);
    this.writeVertex(vertex + 1, p0.x, p0.y, p0.z, 1, along0, kind, life, t0.x, t0.y, t0.z, halfWidth0, layer, energyOrigin);
    this.writeVertex(vertex + 2, p1.x, p1.y, p1.z, 0, along1, kind, life, t1.x, t1.y, t1.z, halfWidth1, layer, energyOrigin);
    this.writeVertex(vertex + 3, p1.x, p1.y, p1.z, 1, along1, kind, life, t1.x, t1.y, t1.z, halfWidth1, layer, energyOrigin);
  }

  branchTangent(branch, t, secondary, out) {
    const step = 1 / Math.max(2, branch.steps || 2);
    if (secondary) {
      this.sampleSecondary(branch, Math.max(0, t - step), this.branchTangentBefore);
      this.sampleSecondary(branch, Math.min(1, t + step), this.branchTangentAfter);
    } else {
      this.sampleBranch(branch, Math.max(0, t - step), this.branchTangentBefore);
      this.sampleBranch(branch, Math.min(1, t + step), this.branchTangentAfter);
    }
    out.subVectors(this.branchTangentAfter, this.branchTangentBefore);
    if (out.lengthSq() < 1e-8) out.set(...(branch.direction || [0, -1, 0]));
    return out.normalize();
  }

  writeRibbonQuad(quad, p0Left, p0Right, p1Left, p1Right, kind, life, along0, along1, layer = 0, tangent0 = null, tangent1 = null) {
    const vertex = quad * 4;
    const c0x = (p0Left.x + p0Right.x) * .5, c0y = (p0Left.y + p0Right.y) * .5, c0z = (p0Left.z + p0Right.z) * .5;
    const c1x = (p1Left.x + p1Right.x) * .5, c1y = (p1Left.y + p1Right.y) * .5, c1z = (p1Left.z + p1Right.z) * .5;
    const tangentLength = Math.hypot(c1x - c0x, c1y - c0y, c1z - c0z) || 1;
    const tangentX = (c1x - c0x) / tangentLength, tangentY = (c1y - c0y) / tangentLength, tangentZ = (c1z - c0z) / tangentLength;
    const width0 = Math.hypot(p0Left.x - p0Right.x, p0Left.y - p0Right.y, p0Left.z - p0Right.z) * .5;
    const width1 = Math.hypot(p1Left.x - p1Right.x, p1Left.y - p1Right.y, p1Left.z - p1Right.z) * .5;
    const t0 = tangent0 || { x: tangentX, y: tangentY, z: tangentZ };
    const t1 = tangent1 || t0;
    this.writeVertex(vertex, c0x, c0y, c0z, 0, along0, kind, life, t0.x, t0.y, t0.z, width0, layer);
    this.writeVertex(vertex + 1, c0x, c0y, c0z, 1, along0, kind, life, t0.x, t0.y, t0.z, width0, layer);
    this.writeVertex(vertex + 2, c1x, c1y, c1z, 0, along1, kind, life, t1.x, t1.y, t1.z, width1, layer);
    this.writeVertex(vertex + 3, c1x, c1y, c1z, 1, along1, kind, life, t1.x, t1.y, t1.z, width1, layer);
  }

  tangentAt(index, out) {
    const i = clamp(Math.floor(index), 0, this.count);
    const previous = this.currentPath[Math.max(0, i - 1)];
    const next = this.currentPath[Math.min(this.count, i + 1)];
    out.set(next.x - previous.x, next.y - previous.y, next.z - previous.z).normalize();
    return out;
  }

  smoothedTangentAt(index, out) {
    const i = clamp(Math.floor(index), 0, this.count);
    const before = this.smoothedPathPoint(Math.max(0, i - 1), this.tmpE);
    const after = this.smoothedPathPoint(Math.min(this.count, i + 1), this.tmpF);
    out.set(after.x - before.x, after.y - before.y, after.z - before.z).normalize();
    return out;
  }

  mainEdge(index, side, out) {
    const p = this.currentPath[index];
    const previous = this.currentPath[Math.max(0, index - 1)];
    const next = this.currentPath[Math.min(this.count, index + 1)];
    let tx = next.x - previous.x, ty = next.y - previous.y, tz = next.z - previous.z;
    const tangentLength = Math.hypot(tx, ty, tz) || 1;
    tx /= tangentLength; ty /= tangentLength; tz /= tangentLength;
    const referenceX = Math.abs(ty) < .95 ? 0 : 1;
    const referenceY = Math.abs(ty) < .95 ? 1 : 0;
    const referenceZ = 0;
    let sideX = referenceY * tz - referenceZ * ty;
    let sideY = referenceZ * tx - referenceX * tz;
    let sideZ = referenceX * ty - referenceY * tx;
    const sideLength = Math.hypot(sideX, sideY, sideZ) || 1;
    sideX /= sideLength; sideY /= sideLength; sideZ /= sideLength;
    const c = this.config;
    const minWidth = Math.max(.05, Number(c.proceduralMinimumThickness) || .55);
    const maxWidth = Math.max(minWidth, Number(c.proceduralMaximumThickness) || 1.25);
    const variation = clamp(Number(c.proceduralThicknessVariation ?? c.proceduralWidthVariation) || 0, 0, 1);
    // Width variation is intentionally lower frequency than the segment
    // resolution. The old 2.1-radian term changed the profile every few
    // quads, which appeared as horizontal bands even on a straight path.
    const noise = .5 + .5 * Math.sin(index * .12 + Number(c.randomSeed) * .19);
    const fineNoise = .5 + .5 * Math.sin(index * .31 + Number(c.randomSeed) * .71);
    const widthNoise = noise * (1 - variation) + fineNoise * variation;
    const width = minWidth + (maxWidth - minWidth) * widthNoise;
    // Width here is the narrow electrical geometry. Atmospheric glow is
    // emitted by a separate, smoothed layer below and never participates in
    // these sharp joins.
    const half = Math.max(.001, width * .5);
    out.set(p.x + sideX * half * side, p.y + sideY * half * side, p.z + sideZ * half * side);
  }

  smoothedPathPoint(index, out) {
    const i = clamp(Math.floor(index), 0, this.count);
    if (i <= 0 || i >= this.count) return out.copy(this.currentPath[i]);
    return out.copy(this.currentPath[i - 1]).multiplyScalar(.2).addScaledVector(this.currentPath[i], .6).addScaledVector(this.currentPath[i + 1], .2);
  }

  updateGeometry(time, intensity, progress, allowBranchRegeneration = false, writeVisual = true) {
    const profiling = globalThis.__particlePreviewPerformanceEnabled === true;
    const geometryStart = profiling ? performance.now() : 0;
    this.lastGeometryUpdateMs = 0;
    if (this.frozen) return;
    const c = this.config;
    const activeSegments = Math.max(1, Math.ceil(this.count * clamp01(progress)));
    const now = this.animationClock;
    const branchesEnabled = c.proceduralBranchEnabled !== false;
    const basePrimary = branchesEnabled ? clamp(Math.round(Number(c.proceduralPrimaryBranchCount) || 0), 0, this.maxPrimaryBranches) : 0;
    const baseSecondary = branchesEnabled && basePrimary > 0 ? clamp(Math.round(Number(c.proceduralSecondaryBranchCount) || 0), 0, this.maxSecondaryBranches) : 0;
    const primaryReserve = Math.min(this.maxPrimaryBranches - basePrimary, Math.ceil(basePrimary * Math.max(0, number(c.proceduralRestrikeBranchBoost, .35))));
    const secondaryReserve = Math.min(this.maxSecondaryBranches - baseSecondary, Math.ceil(baseSecondary * Math.max(0, number(c.proceduralRestrikeBranchBoost, .35))));
    this.activePrimary = basePrimary + primaryReserve;
    this.activeSecondary = baseSecondary + secondaryReserve;
    this.basePrimaryCount = basePrimary;
    this.visiblePrimary = 0;
    this.visibleSecondary = 0;
    this.orphanedSecondaryBranches = 0;
    this.maxBranchAttachmentError = 0;
    const branchInterval = 1 / Math.max(.1, Number(c.proceduralBranchRegenerationFrequency) || 5);

    for (let i = 0; i < this.activePrimary; i++) {
      const branch = this.primary[i];
      const extra = i >= basePrimary;
      const extraRequestedCount = Math.ceil(basePrimary * Math.max(0, number(c.proceduralRestrikeBranchBoost, .35)) * this.restrikeAmount);
      const extraRequested = !extra || (this.restrikeAmount > .08 && i < basePrimary + extraRequestedCount);
      const first = branch.branchId == null;
      const replacementDue = allowBranchRegeneration && (!extra || this.restrikeAmount > .08) && branch.retired && this.clockAdvanced && now - (branch.lastSpawn ?? -Infinity) >= branchInterval;
      if (!extraRequested && first) continue;
      if (first || replacementDue) this.spawnBranch(branch, i, now, false);
      if (!branch.branchId) continue;
      const age = clamp01((now - branch.birth) / Math.max(.01, branch.life));
      branch.growth = this.frozen ? branch.frozenGrowth ?? branch.growth ?? 0 : clamp01((now - branch.birth) / Math.max(.001, branch.growthDuration || .045));
      branch.lifeFactor = this.frozen ? branch.frozenLife ?? 0 : Math.min(1, age * 8) * Math.min(1, (1 - age) * 8);
      branch.retired = this.frozen ? branch.retired : age >= 1;
      branch.origin = Math.round(clamp(branch.attachT, 0, 1) * this.count);
      if (writeVisual) this.buildBranchPath(branch, false, now);
      if (branch.lifeFactor > .01 && branch.growth > 0) this.visiblePrimary++;
      if (writeVisual) {
        const expected = this.samplePathNormalized(branch.attachT, this.parentAttachmentScratch);
        const actual = this.sampleBranch(branch, 0, this.actualAttachmentScratch);
        this.maxBranchAttachmentError = Math.max(this.maxBranchAttachmentError, expected.distanceTo(actual));
      }
    }

    for (let i = 0; i < this.activeSecondary; i++) {
      const branch = this.secondary[i];
      const extra = i >= baseSecondary;
      const extraRequestedCount = Math.ceil(baseSecondary * Math.max(0, number(c.proceduralRestrikeBranchBoost, .35)) * this.restrikeAmount);
      const extraRequested = !extra || (this.restrikeAmount > .08 && i < baseSecondary + extraRequestedCount);
      let parent = branch.branchId == null ? null : this.getValidParent(branch);
      if (branch.branchId != null && !parent) {
        branch.lifeFactor = 0;
        branch.life = 0;
        branch.branchId = null;
        branch.parentBranchId = null;
        branch.parentGeneration = null;
        branch.parent = -1;
        branch.orphaned = false;
      }
      const first = branch.branchId == null;
      const replacementDue = allowBranchRegeneration && (!extra || this.restrikeAmount > .08) && !first && this.clockAdvanced && (branch.orphaned || (branch.retired && now - (branch.lastSpawn ?? -Infinity) >= branchInterval));
      if (!extraRequested && first) continue;
      if (!extraRequested && branch.retired) continue;
      if (first || replacementDue) {
        if (this.spawnBranch(branch, i, now, true)) parent = this.getValidParent(branch);
      }
      parent = this.getValidParent(branch);
      if (!branch.branchId || !parent) { branch.lifeFactor = 0; if (branch.branchId != null && branch.orphaned) this.orphanedSecondaryBranches++; continue; }
      const age = clamp01((now - branch.birth) / Math.max(.01, branch.life));
      branch.growth = this.frozen ? branch.frozenGrowth ?? branch.growth ?? 0 : clamp01((now - branch.birth) / Math.max(.001, branch.growthDuration || .025));
      branch.retired = this.frozen ? branch.retired : age >= 1;
      const parentReach = clamp((parent.growth - branch.parentT) / .08, 0, 1);
      branch.parentLifeFactor = parent.lifeFactor * parentReach;
      const ownLife = this.frozen ? branch.frozenLife ?? 0 : Math.min(1, age * 9) * Math.min(1, (1 - age) * 9);
      branch.lifeFactor = this.frozen ? ownLife : ownLife * branch.parentLifeFactor * (Number.isFinite(Number(c.proceduralSecondaryIntensity)) ? Math.max(0, Number(c.proceduralSecondaryIntensity)) : .8);
      if (writeVisual) this.buildBranchPath(branch, true, now);
      if (branch.lifeFactor > .01 && branch.growth > 0) this.visibleSecondary++;
      if (writeVisual) {
        const expected = this.sampleBranch(parent, branch.parentT, this.parentAttachmentScratch);
        const actual = this.sampleSecondary(branch, 0, this.actualAttachmentScratch);
        this.maxBranchAttachmentError = Math.max(this.maxBranchAttachmentError, expected.distanceTo(actual));
      }
    }

    if (!writeVisual) {
      this.visualDirty = true;
      if (profiling) this.lastGeometryUpdateMs = performance.now() - geometryStart;
      return;
    }

    let markerCount = 0;
    const putMarker = point => {
      const offset = markerCount++ * 3;
      this.markerPositions[offset] = point.x; this.markerPositions[offset + 1] = point.y; this.markerPositions[offset + 2] = point.z;
    };
    if (branchesEnabled && c.proceduralDiagnostic === 'branchAttachments') {
      for (let i = 0; i < this.activePrimary; i++) {
        const branch = this.primary[i];
        if (!branch.branchId || branch.lifeFactor <= .001) continue;
        putMarker(this.samplePathNormalized(branch.attachT, this.tmpA));
        putMarker(this.sampleBranch(branch, 0, this.tmpB));
      }
      for (let i = 0; i < this.activeSecondary; i++) {
        const branch = this.secondary[i], parent = this.getValidParent(branch);
        if (!parent || branch.lifeFactor <= .001) continue;
        putMarker(this.sampleBranch(parent, branch.parentT, this.tmpA));
        putMarker(this.sampleSecondary(branch, 0, this.tmpB));
      }
    }
    this.attachmentMarkers.visible = c.proceduralDiagnostic === 'branchAttachments';
    if (this.attachmentMarkers.visible) {
      this.markerGeometry.setDrawRange(0, markerCount);
      this.markAttribute(this.markerGeometry.attributes.position, 3, 0, markerCount);
    } else this.markerGeometry.setDrawRange(0, 0);

    let quad = 0;
    for (let i = 0; i < this.count; i++) {
      const a = this.currentPath[i];
      const b = this.currentPath[i + 1];
      const visible = i < activeSegments ? 1 : 0;
      this.mainEdge(i, 1, this.edgeL0);
      this.mainEdge(i, -1, this.edgeR0);
      this.mainEdge(i + 1, 1, this.edgeL1);
      this.mainEdge(i + 1, -1, this.edgeR1);
      this.tangentAt(i, this.tmpC);
      this.tangentAt(i + 1, this.tmpD);
      this.writeRibbonQuad(quad++, this.edgeL0, this.edgeR0, this.edgeL1, this.edgeR1, 0, visible, i / this.count, (i + 1) / this.count, 0, this.tmpC, this.tmpD);
    }

    // The broad atmospheric layer follows the same path but is deliberately
    // smoothed over neighboring samples. It cannot create the sharp
    // segment-to-segment folds that were visible when the glow profile shared
    // the narrow, highly displaced ribbon.
    const glowWidth = Math.max(.01, Number(c.proceduralGlowWidth) || 1);
    for (let i = 0; i < this.count; i++) {
      const visible = i < activeSegments ? 1 : 0;
      this.smoothedPathPoint(i, this.tmpA);
      this.smoothedPathPoint(i + 1, this.tmpB);
      this.smoothedTangentAt(i, this.tmpC);
      this.smoothedTangentAt(i + 1, this.tmpD);
      this.writeCenterQuad(quad++, this.tmpA, this.tmpB, glowWidth, 0, visible, i / this.count, (i + 1) / this.count, 1, this.tmpC, this.tmpD);
    }
    const mainQuads = quad;

    const primaryThickness = Math.max(.001, Number(c.proceduralPrimaryBranchThickness ?? c.proceduralBranchThickness ?? c.proceduralBranchWidthMultiplier) || .30);
    const secondaryThickness = Math.max(.001, Number(c.proceduralSecondaryBranchThickness) || primaryThickness * .45);
    const taper = Math.max(0, Number(c.proceduralBranchThicknessTaper) || 1);
    for (let i = 0; i < this.activePrimary; i++) {
      const branch = this.primary[i];
      const growth = clamp01(branch.growth ?? 0), life = branch.lifeFactor ?? 0;
      if (!branch.branchId || branch.origin >= activeSegments || life <= .001 || growth <= .001) continue;
      for (let s = 0; s < branch.steps; s++) {
        const t0 = s / branch.steps, t1 = Math.min((s + 1) / branch.steps, growth);
        if (t0 >= growth) break;
        this.sampleBranch(branch, t0, this.tmpA);
        this.sampleBranch(branch, t1, this.tmpB);
        this.branchTangent(branch, t0, false, this.tmpE);
        this.branchTangent(branch, t1, false, this.tmpF);
        const width0 = primaryThickness * Math.pow(Math.max(.02, 1 - t0), taper);
        const width1 = primaryThickness * Math.pow(Math.max(.02, 1 - t1), taper);
        this.writeCenterQuad(quad++, this.tmpA, this.tmpB, width0, 1, life, t0, t1, 0, this.tmpE, this.tmpF, width1, branch.energyOrigin);
      }
    }
    const primaryQuads = quad - mainQuads;
    for (let i = 0; i < this.activeSecondary; i++) {
      const branch = this.secondary[i];
      const growth = clamp01(branch.growth ?? 0), life = branch.lifeFactor ?? 0;
      if (!branch.branchId || !this.getValidParent(branch) || life <= .001 || growth <= .001) continue;
      for (let s = 0; s < branch.steps; s++) {
        const t0 = s / branch.steps, t1 = Math.min((s + 1) / branch.steps, growth);
        if (t0 >= growth) break;
        this.sampleSecondary(branch, t0, this.tmpA);
        this.sampleSecondary(branch, t1, this.tmpB);
        this.branchTangent(branch, t0, true, this.tmpE);
        this.branchTangent(branch, t1, true, this.tmpF);
        const width0 = secondaryThickness * Math.pow(Math.max(.02, 1 - t0), taper);
        const width1 = secondaryThickness * Math.pow(Math.max(.02, 1 - t1), taper);
        this.writeCenterQuad(quad++, this.tmpA, this.tmpB, width0, 2, life, t0, t1, 0, this.tmpE, this.tmpF, width1, branch.energyOrigin);
      }
    }
    const secondaryQuads = quad - mainQuads - primaryQuads;
    this.mainBoltTriangles = mainQuads * 2;
    this.primaryBranchTriangles = primaryQuads * 2;
    this.secondaryBranchTriangles = secondaryQuads * 2;
    this.geometry.setDrawRange(0, quad * 6);
    const activeVertices = quad * 4;
    this.markAttribute(this.geometry.attributes.position, 3, 0, activeVertices);
    this.markAttribute(this.geometry.attributes.aCenter, 3, 0, activeVertices);
    this.markAttribute(this.geometry.attributes.aTangent, 3, 0, activeVertices);
    this.markAttribute(this.geometry.attributes.aSide, 1, 0, activeVertices);
    this.markAttribute(this.geometry.attributes.aWidth, 1, 0, activeVertices);
    this.markAttribute(this.geometry.attributes.aLife, 1, 0, activeVertices);
    const branchVertices = Math.max(0, quad - mainQuads) * 4;
    if (branchVertices && (branchVertices !== this.lastBranchQuadCount || this.uploadedBranchLayoutVersion !== this.branchLayoutVersion)) {
      const branchStart = mainQuads * 4;
      this.markAttribute(this.geometry.attributes.uv, 2, branchStart, branchVertices);
      this.markAttribute(this.geometry.attributes.aKind, 1, branchStart, branchVertices);
      this.markAttribute(this.geometry.attributes.aLayer, 1, branchStart, branchVertices);
      this.markAttribute(this.geometry.attributes.aEnergyOrigin, 1, branchStart, branchVertices);
      this.uploadedBranchLayoutVersion = this.branchLayoutVersion;
    }
    this.lastBranchQuadCount = branchVertices;
    this.visualDirty = false;
    if (profiling) this.lastGeometryUpdateMs = performance.now() - geometryStart;
  }

  updateAnimatedPath() {
    if (this.frozen) {
      if (this.frozenPath) this.currentPath.forEach((point, index) => point.copy(this.frozenPath[index]));
      return;
    }
    const c = this.config;
    const visualTime = this.animationClock;
    const movementSpeedValue = Number(c.proceduralMovementSpeed);
    const turbulenceSpeedValue = Number(c.proceduralTurbulenceSpeed);
    const movement = (Number.isFinite(movementSpeedValue) ? Math.max(0, movementSpeedValue) : 1) * (Number.isFinite(turbulenceSpeedValue) ? Math.max(0, turbulenceSpeedValue) : 1);
    const electricalTurbulence = Math.max(0, number(c.proceduralElectricalTurbulence, 1)) * (1 + this.restrikeAmount * Math.max(0, number(c.proceduralRestrikeTurbulenceBoost, .30)));
    const flowSpeed = Math.max(0, number(c.proceduralFlowSpeed, 3)) * movement;
    const largeStrength = Math.max(0, number(c.proceduralLargeDisplacementStrength, .45));
    const largeFrequency = Math.max(.1, number(c.proceduralLargeDisplacementFrequency, number(c.proceduralDisplacementFrequency, 1)));
    const largeSpeed = Math.max(0, number(c.proceduralLargeDisplacementSpeed, 1.2));
    const evolutionFrequency = Math.max(.1, number(c.proceduralChannelRefreshFrequency, 10)) * .1;
    const mediumStrength = Math.max(0, number(c.proceduralMediumDisplacementStrength, .65));
    const mediumFrequency = Math.max(.1, number(c.proceduralMediumDisplacementFrequency, 4));
    const mediumSpeed = Math.max(0, number(c.proceduralMediumDisplacementSpeed, 3));
    const fine = Math.max(0, number(c.proceduralFineDisplacement, .12));
    const fineFrequency = Math.max(.1, number(c.proceduralFineDisplacementFrequency, 18));
    const fineSpeed = Math.max(0, number(c.proceduralFineDisplacementSpeed, 8));
    const irregularity = clamp(number(c.proceduralBeamIrregularity, .75), 0, 1);
    const seed = Number(c.randomSeed) || 0;
    const height = Math.max(.1, Number(c.proceduralBeamHeight ?? c.lightningHeight) || 12);
    for (let i = 0; i <= this.count; i++) {
      const source = this.previousPath[i];
      const target = this.targetPath[i];
      const t = i / this.count;
      const envelope = Math.sin(Math.PI * t);
      this.currentPath[i].copy(source).lerp(target, this.transition);
      if (i > 0 && i < this.count && (largeStrength > 0 || mediumStrength > 0 || fine > 0)) {
        const normalized = i / this.count;
        const largeTime = this.pathClock * largeSpeed * evolutionFrequency;
        const largeX = angularSpatialNoise2D(normalized * largeFrequency * 2.4, largeTime, seed + 101);
        const largeZ = angularSpatialNoise2D(normalized * largeFrequency * 2.4, largeTime + 17.3, seed + 211);
        const mediumTime = visualTime * mediumSpeed;
        const mediumX = angularSpatialNoise2D(normalized * mediumFrequency - visualTime * flowSpeed, mediumTime, seed + 307);
        const mediumZ = angularSpatialNoise2D(normalized * mediumFrequency * 1.13 - visualTime * flowSpeed * .87, mediumTime + 9.1, seed + 401);
        const fineTime = visualTime * fineSpeed;
        const fineX = angularSpatialNoise2D(normalized * fineFrequency - visualTime * flowSpeed * 1.9, fineTime, seed + 503);
        const fineZ = angularSpatialNoise2D(normalized * fineFrequency * 1.07 - visualTime * flowSpeed * 2.2, fineTime + 5.7, seed + 601);
        const strengthScale = electricalTurbulence * (0.78 + irregularity * .44);
        this.currentPath[i].x += (largeX * largeStrength + mediumX * mediumStrength + fineX * fine) * strengthScale * envelope;
        this.currentPath[i].z += (largeZ * largeStrength + mediumZ * mediumStrength + fineZ * fine) * strengthScale * envelope;
      }
    }
    this.currentPath[0].set(0, height, 0);
    this.currentPath[this.count].set(0, 0, 0);
  }

  update(delta, time, intensity, progress = 1, restrikeAmount = 0, writeVisual = true) {
    if (this.frozen) return;
    const c = this.config;
    this.lastTime = time;
    this.lastIntensity = intensity;
    this.lastProgress = progress;
    this.restrikeAmount = clamp01(restrikeAmount);
    const animationSpeedValue = Number(c.proceduralAnimationSpeed);
    const animationSpeed = Number.isFinite(animationSpeedValue) ? Math.max(0, animationSpeedValue) : 1;
    const pathEvolutionSpeedValue = Number(c.proceduralPathEvolutionSpeed);
    const pathEvolutionSpeed = Number.isFinite(pathEvolutionSpeedValue) ? Math.max(0, pathEvolutionSpeedValue) : 1;
    const safeDelta = Math.max(0, delta);
    this.animationClock += safeDelta * animationSpeed;
    this.pathClock += safeDelta * animationSpeed * pathEvolutionSpeed;
    this.clockAdvanced = safeDelta > 0 && animationSpeed > 0;
    if (!this.initialized) {
      this.generatePath(Number(c.randomSeed));
      this.generatedShapeKey = [this.count, Number(c.proceduralBeamHeight ?? c.lightningHeight), c.randomSeed, c.proceduralBeamDisplacement, c.proceduralBeamIrregularity].join('|');
      this.lastRefresh = this.pathClock;
      this.transition = 1;
      this.currentPath.forEach((point, index) => point.copy(this.targetPath[index]));
      this.initialized = true;
    }
    this.updateAnimatedPath();
    this.generatedCount = this.count;
    this.generatedHeight = Math.max(.1, Number(c.proceduralBeamHeight ?? c.lightningHeight) || 12);
    this.material.uniforms.uTime.value = this.animationClock;
    this.material.uniforms.uIntensity.value = intensity;
    this.material.uniforms.uRestrike.value = this.restrikeAmount;
    this.material.uniforms.uOpacity.value = Number(c.proceduralOverallOpacity ?? 1) * Number(c.lightningOpacity ?? 1) * Number(c.opacity ?? 1);
    this.mesh.visible = c.lightningRenderMode === 'procedural' && c.proceduralBeamVisible !== false && c.visibility.mainLightning !== false && intensity > .002;
    this.updateGeometry(time, intensity, progress, true, writeVisual);
  }

  applySettings(config, allowShrink = false) {
    const previousCount = this.generatedCount;
    const previousHeight = this.generatedHeight;
    const nextDirectionSignature = this.readBranchDirectionSignature(config);
    const directionChanged = this.branchDirectionSignature && nextDirectionSignature.some((value, index) => value !== this.branchDirectionSignature[index]);
    this.branchDirectionSignature = nextDirectionSignature;
    this.config = config;
    this.ensureCapacity(config, allowShrink);
    this.updateBounds();
    if (this.frozen) return;
    if (directionChanged && this.initialized && !this.frozen) {
      this.primary.forEach(branch => { if (branch.life > 0) this.updateBranchDirection(branch, false); });
      this.secondary.forEach(branch => { if (branch.life > 0) this.updateBranchDirection(branch, true); });
    }
    const nextHeight = Number(config.proceduralBeamHeight ?? config.lightningHeight);
    const nextCount = clamp(Math.round(Number(config.proceduralBeamSegments) || 64), 8, this.maxSegments);
    const shapeKey = [nextCount, nextHeight, config.randomSeed, config.proceduralBeamDisplacement, config.proceduralBeamIrregularity].join('|');
    if (previousCount !== nextCount || previousHeight !== nextHeight || this.generatedShapeKey !== shapeKey) {
      this.generatePath(Number(config.randomSeed));
      this.currentPath.forEach((point, index) => point.copy(this.targetPath[index]));
      this.previousPath.forEach((point, index) => point.copy(this.targetPath[index]));
      this.transition = 1;
      this.generatedShapeKey = shapeKey;
    }
    const u = this.material.uniforms;
    u.uCoreColor.value.set(config.proceduralCoreColor);
    u.uSheathColor.value.set(config.proceduralSheathColor);
    u.uGlowColor.value.set(config.proceduralGlowColor);
    u.uOuterGlowColor.value.set(config.proceduralOuterGlowColor ?? config.proceduralGlowColor);
    u.uCoreBrightness.value = config.proceduralCoreBrightness;
    u.uSheathBrightness.value = config.proceduralSheathBrightness;
    u.uGlowBrightness.value = config.proceduralGlowBrightness;
    u.uBranchBrightness.value = config.proceduralBranchBrightness;
    u.uPrimaryBranchBrightness.value = config.proceduralPrimaryBranchBrightness ?? config.proceduralBranchBrightness;
    u.uSecondaryBranchBrightness.value = config.proceduralSecondaryBranchBrightness ?? (Number(config.proceduralBranchBrightness) || 1) * .4;
    u.uPrimaryGlowIntensity.value = config.proceduralPrimaryGlowIntensity ?? 1;
    u.uSecondaryGlowIntensity.value = config.proceduralSecondaryGlowIntensity ?? .5;
    u.uPrimaryGlowWidth.value = config.proceduralPrimaryGlowWidth ?? .22;
    u.uSecondaryGlowWidth.value = config.proceduralSecondaryGlowWidth ?? .10;
    u.uBranchBrightnessFalloff.value = config.proceduralBranchBrightnessFalloff ?? 1;
    u.uCoreWidth.value = config.proceduralCoreWidth;
    u.uSheathWidth.value = config.proceduralSheathWidth;
    u.uGlowWidth.value = config.proceduralGlowWidth;
    u.uGlowOpacity.value = config.proceduralGlowOpacity;
    u.uGlowSoftness.value = config.proceduralGlowSoftness;
    u.uPulseSpeed.value = config.proceduralPulseSpeed;
    u.uPulseStrength.value = config.proceduralPulseStrength;
    u.uFlickerStrength.value = config.proceduralFlickerStrength;
    u.uFlickerFrequency.value = config.proceduralFlickerSpeed ?? config.proceduralFlickerFrequency;
    u.uSurgeFrequency.value = config.proceduralSurgeFrequency;
    u.uSurgeIntensity.value = config.proceduralSurgeIntensity;
    u.uEnergyTravelSpeed.value = config.proceduralEnergyTravelSpeed ?? 4;
    u.uEnergyConcentration.value = config.proceduralEnergyConcentration ?? .45;
    u.uEnergyBrightnessVariation.value = config.proceduralEnergyBrightnessVariation ?? .35;
    u.uEnergyWidthVariation.value = config.proceduralEnergyWidthVariation ?? .20;
    u.uEnergyGlowVariation.value = config.proceduralEnergyGlowVariation ?? .30;
    u.uRestrikeWidthBoost.value = config.proceduralRestrikeWidthBoost ?? .20;
    u.uRestrikeBrightness.value = config.proceduralRestrikeBrightness ?? .45;
    u.uRestrikeBranchBoost.value = config.proceduralRestrikeBranchBoost ?? .35;
    u.uParentEnergyInfluence.value = config.proceduralParentEnergyInfluence ?? .65;
    u.uBranchRootBrightness.value = config.proceduralBranchRootBrightness ?? .9;
    u.uBranchRootWidthMultiplier.value = config.proceduralBranchRootWidthMultiplier ?? 1;
    u.uFrozen.value = this.frozen ? 1 : 0;
    const diagnostic = { production: 0, core: 1, sheath: 2, glow: 3, channel: 4, branches: 5, wireframe: 6, rgb: 7, alpha: 8, transverseUV: 9, mainOnly: 10, primaryOnly: 11, secondaryOnly: 12, complete: 13, branchAttachments: 14, energy: 15, frozen: 16 }[config.proceduralDiagnostic] ?? 0;
    u.uDiagnostic.value = diagnostic;
    this.material.wireframe = config.proceduralDiagnostic === 'wireframe';
    this.material.blending = config.proceduralBlending === 'normal' ? THREE.NormalBlending : additive;
    this.material.needsUpdate = true;
    u.uCoreVisible.value = config.proceduralCoreVisible === false ? 0 : 1;
    u.uSheathVisible.value = config.proceduralSheathVisible === false ? 0 : 1;
    u.uGlowVisible.value = config.proceduralGlowVisible === false ? 0 : 1;
    u.uPrimaryVisible.value = config.proceduralPrimaryVisible === false || config.visibility?.branches === false ? 0 : 1;
    u.uSecondaryVisible.value = config.proceduralSecondaryVisible === false || config.visibility?.branches === false || config.visibility?.subBranches === false ? 0 : 1;
    u.uOpacity.value = Number(config.proceduralOverallOpacity ?? 1) * Number(config.lightningOpacity ?? 1) * Number(config.opacity ?? 1);
    this.mesh.visible = config.lightningRenderMode === 'procedural' && config.proceduralBeamVisible !== false && config.visibility.mainLightning !== false;
    // Rebuild the already allocated attributes so geometry and branch controls
    // are visible immediately even when simulation time is paused.
    if (this.initialized && config.lightningRenderMode === 'procedural') {
      this.updateAnimatedPath();
      this.updateGeometry(this.lastTime, this.lastIntensity, this.lastProgress);
    }
  }

  freeze() {
    if (this.frozen) return;
    if (!this.initialized) this.update(0, this.lastTime, this.lastIntensity || 1, this.lastProgress);
    this.frozen = true;
    this.frozenTime = this.material.uniforms.uTime.value;
    this.frozenIntensity = this.material.uniforms.uIntensity.value;
    this.frozenOpacity = this.material.uniforms.uOpacity.value;
    this.material.uniforms.uFrozen.value = 1;
    this.frozenPath = this.currentPath.map(point => point.clone());
    const snapshot = list => list.map(branch => {
      const copy = { ...branch };
      copy.frozenLife = copy.lifeFactor ?? 0;
      copy.frozenGrowth = copy.growth ?? 0;
      copy.path = copy.path?.map(point => point.clone());
      return copy;
    });
    this.frozenPrimary = snapshot(this.primary);
    this.frozenSecondary = snapshot(this.secondary);
    this.fade = 1;
    this.updateGeometry(this.lastTime, this.lastIntensity, this.lastProgress);
  }

  setFade(value) {
    this.fade = clamp01(value);
    this.material.uniforms.uBoltFade.value = this.fade;
    this.material.uniforms.uBranchFade.value = this.fade;
    this.material.uniforms.uGlowFade.value = this.fade;
  }

  setEndingFades({ bolt = 1, branches = 1, glow = 1 } = {}) {
    this.material.uniforms.uBoltFade.value = clamp01(bolt);
    this.material.uniforms.uBranchFade.value = clamp01(branches);
    this.material.uniforms.uGlowFade.value = clamp01(glow);
    this.fade = Math.min(clamp01(bolt), clamp01(branches), clamp01(glow));
  }

  setPartVisible(part, visible) {
    const key = `procedural${part[0].toUpperCase()}${part.slice(1)}Visible`;
    if (key in this.config) this.applySettings({ ...this.config, [key]: Boolean(visible) });
  }

  reset() {
    this.initialized = false;
    this.lastRefresh = -Infinity;
    this.transition = 1;
    this.lastTime = 0;
    this.lastIntensity = 0;
    this.lastProgress = 1;
    this.animationClock = 0;
    this.pathClock = 0;
    this.clockAdvanced = false;
    this.frozen = false;
    this.restrikeAmount = 0;
    this.material.uniforms.uRestrike.value = 0;
    this.material.uniforms.uFrozen.value = 0;
    this.frozenIntensity = null;
    this.frozenOpacity = null;
    this.frozenPath = null;
    this.frozenPrimary = null;
    this.frozenSecondary = null;
    this.fade = 1;
    this.material.uniforms.uBoltFade.value = 1;
    this.material.uniforms.uBranchFade.value = 1;
    this.material.uniforms.uGlowFade.value = 1;
    this.branchSerial = 0;
    this.generatedShapeKey = '';
    this.activePrimary = 0;
    this.activeSecondary = 0;
    this.visiblePrimary = 0;
    this.visibleSecondary = 0;
    this.orphanedSecondaryBranches = 0;
    this.maxBranchAttachmentError = 0;
    const resetBranch = branch => {
      branch.branchId = null;
      branch.generation = 0;
      branch.orphaned = false;
      branch.retired = false;
      branch.parent = -1;
      branch.parentBranchId = null;
      branch.parentGeneration = null;
      branch.parentT = 0;
      branch.attachT = 0;
      branch.origin = 0;
      branch.seed = 0;
      branch.angle = 0;
      branch.direction = [0, -1, 0];
      branch.rise = 0;
      branch.length = 0;
      branch.life = 0;
      branch.lifeFactor = 0;
      branch.parentLifeFactor = 1;
      branch.growth = 0;
      branch.growthDuration = 0;
      branch.birth = 0;
      branch.lastSpawn = -Infinity;
      branch.energyOrigin = 0;
      branch.frozenLife = undefined;
      branch.frozenGrowth = undefined;
      branch.staticShapeKey = '';
    };
    this.primary.forEach(resetBranch);
    this.secondary.forEach(resetBranch);
    this.currentPath.forEach(point => point.set(0, 0, 0));
    this.previousPath.forEach(point => point.set(0, 0, 0));
    this.targetPath.forEach(point => point.set(0, 0, 0));
    this.lifetimes.fill(0);
    this.markerGeometry.setDrawRange(0, 0);
    this.geometry.attributes.aLife.needsUpdate = true;
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}
