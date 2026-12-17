import * as THREE from 'three';

const clamp01 = value => Math.max(0, Math.min(1, value));

function makeSprite(texture, color, blending = THREE.AdditiveBlending) {
  const material = new THREE.SpriteMaterial({ map: texture, color, transparent: true, depthTest: true, depthWrite: false, blending, opacity: 0 });
  const sprite = new THREE.Sprite(material);
  sprite.frustumCulled = true;
  return sprite;
}

function makeShockwave(config) {
  const positions = [], births = [], lives = [], strengths = [], radiusScales = [], seeds = [], enabled = [];
  for (let slot = 0; slot < 5; slot++) {
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      positions.push(x, 0, z); births.push(-1e6); lives.push(.35); strengths.push(0); radiusScales.push(1); seeds.push(slot * .193 + .17); enabled.push(0);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aBirth', new THREE.Float32BufferAttribute(births, 1));
  geometry.setAttribute('aLife', new THREE.Float32BufferAttribute(lives, 1));
  geometry.setAttribute('aStrength', new THREE.Float32BufferAttribute(strengths, 1));
  geometry.setAttribute('aRadiusScale', new THREE.Float32BufferAttribute(radiusScales, 1));
  geometry.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1));
  geometry.setAttribute('aEnabled', new THREE.Float32BufferAttribute(enabled, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(config.shockwaveColor) }, uBrightness: { value: config.shockwaveBrightness }, uOpacity: { value: config.shockwaveOpacity }, uStartRadius: { value: config.shockwaveStartRadius }, uMaxRadius: { value: config.shockwaveMaxRadius }, uSpeed: { value: config.shockwaveExpansionSpeed }, uThickness: { value: config.shockwaveRingThickness }, uSoftness: { value: config.shockwaveEdgeSoftness }, uTurbulence: { value: config.shockwaveEdgeTurbulence } },
    vertexShader: `attribute float aBirth,aLife,aStrength,aRadiusScale,aSeed,aEnabled;varying vec2 vLocal;varying float vAge,vLife,vStrength,vRadiusScale,vSeed,vEnabled;uniform float uTime,uMaxRadius;void main(){vLocal=position.xz;vAge=max(0.,uTime-aBirth);vLife=aLife;vStrength=aStrength;vRadiusScale=aRadiusScale;vSeed=aSeed;vEnabled=aEnabled;vec3 p=vec3(position.x*uMaxRadius,0.,position.z*uMaxRadius);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform float uTime,uBrightness,uOpacity,uStartRadius,uMaxRadius,uSpeed,uThickness,uSoftness,uTurbulence;uniform vec3 uColor;varying vec2 vLocal;varying float vAge,vLife,vStrength,vRadiusScale,vSeed,vEnabled;void main(){if(vEnabled<.5||vAge>=vLife)discard;float p=clamp(vAge/vLife,0.,1.);float a=atan(vLocal.y,vLocal.x);float n=sin(a*7.+vSeed*31.)*.55+sin(a*13.-vSeed*17.)*.3;float maxRing=max(0.,(uMaxRadius-uTurbulence)*vRadiusScale);float r=min(maxRing,(uStartRadius+vAge*uSpeed)*vRadiusScale);float d=abs(length(vLocal)*uMaxRadius-r-n*uTurbulence*vRadiusScale);float thickness=uThickness*(1.-.65*p);float band=1.-smoothstep(thickness*.5,thickness*.5+uSoftness,d);float fade=pow(1.-p,1.25);float alpha=band*fade*uOpacity*vStrength;if(alpha<.002)discard;gl_FragColor=vec4(uColor*uBrightness*vStrength*band*fade,alpha);}`
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'Ground impact shockwaves';
  mesh.frustumCulled = true;
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Number(config.shockwaveMaxRadius) + Number(config.shockwaveEdgeTurbulence) + .25);
  mesh.visible = false;
  return { mesh, geometry, material, births: geometry.attributes.aBirth.array, lives: geometry.attributes.aLife.array, strengths: geometry.attributes.aStrength.array, radiusScales: geometry.attributes.aRadiusScale.array, enabled: geometry.attributes.aEnabled.array, capacity: 5, nextSlot: 0 };
}

export class ThunderBoltImpact {
  constructor(config, textures, lightManager = null) {
    this.config = config;
    this.group = new THREE.Group();
    this.lightingGroup = new THREE.Group();
    this.initialFlashGroup = new THREE.Group();
    this.initialFlashGroup.name = 'ThunderBolt initial impact flash';
    this.flash = makeSprite(textures.impact, config.impactFlashCoreColor);
    this.flashGlow = makeSprite(textures.glow, config.impactFlashGlowColor);
    this.shockwaveState = makeShockwave(config);
    this.shockwave = this.shockwaveState.mesh;
    this.plasma = makeSprite(textures.glow, config.impactFlashGlowColor);
    this.initialFlashGroup.add(this.flashGlow, this.flash);
    this.group.add(this.shockwave, this.initialFlashGroup, this.plasma);
    this.impactLight = { color: new THREE.Color(config.impactLightColor), intensity: 0, visible: false };
    this.upperLight = { color: new THREE.Color(config.upperLightColor), intensity: 0, visible: false };
    this.lightManager = lightManager;
    this.lightIds = { impact: `impact-${Math.random().toString(36).slice(2)}`, upper: `upper-${Math.random().toString(36).slice(2)}` };
    this.lightPosition = new THREE.Vector3();
    this.upperLightPosition = new THREE.Vector3();
    this.lightRequests = {
      impact: { id: this.lightIds.impact, category: 'impact', position: this.lightPosition, boundsRadius: config.impactLightDistance },
      upper: { id: this.lightIds.upper, category: 'upper', position: this.upperLightPosition, boundsRadius: config.upperLightDistance }
    };
    this.lastIntensity = 0;
    this.initialBurstTime = Infinity;
    this.lastRestrike = 0;
    this.lastUpdate = { time: 0, intensity: 0, phase: 'IDLE', phaseTime: 0, restrike: 0 };
  }

  triggerInitialBurst(time) {
    this.initialBurstTime = time;
    if (this.config.shockwaveEnabled !== false) this.spawnShockwave(time, 1, true);
  }

  spawnShockwave(time, strength = 1, initial = false) {
    const state = this.shockwaveState;
    const slot = state.nextSlot++ % state.capacity;
    const first = slot * 6;
    const life = Math.max(.04, Number(this.config.shockwaveLifetime) || .35);
    const restrikeBrightness = initial ? 1 : Math.max(0, Number(this.config.shockwaveRestrikeBrightnessMultiplier) || .65);
    const radiusScale = initial ? 1 : Math.max(0, Number(this.config.shockwaveRestrikeRadiusMultiplier) || .62);
    for (let i = first; i < first + 6; i++) { state.births[i] = time; state.lives[i] = life; state.strengths[i] = Math.max(0, strength) * restrikeBrightness; state.radiusScales[i] = radiusScale; state.enabled[i] = 1; }
    ['aBirth', 'aLife', 'aStrength', 'aRadiusScale', 'aEnabled'].forEach(name => { state.geometry.attributes[name].needsUpdate = true; });
  }

  reset() {
    this.lightManager?.release(this.lightIds.impact);
    this.lightManager?.release(this.lightIds.upper);
    this.initialBurstTime = Infinity;
    this.lastIntensity = 0;
    this.lastRestrike = 0;
    this.shockwaveState.enabled.fill(0);
    this.shockwaveState.geometry.attributes.aEnabled.needsUpdate = true;
    this.shockwave.visible = false;
  }

  update(time, intensity, phase, phaseTime = time, restrike = 0, endingProgress = 0) {
    this.lastUpdate = { time, intensity, phase, phaseTime, restrike };
    const c = this.config;
    const impactAge = phase === 'FORMING' ? phaseTime : phase === 'GATHERING' ? 0 : 1;
    const flash = phase === 'FORMING' ? Math.max(0, 1 - impactAge / Math.max(.001, c.flashDuration)) : 0;
    const shock = phase === 'FORMING' ? Math.min(1, impactAge / Math.max(.001, c.flashDuration)) : phase === 'SUSTAINED' ? .85 : intensity;
    const burstAge = Number.isFinite(this.initialBurstTime) ? Math.max(0, time - this.initialBurstTime) : Infinity;
    const burstDuration = Math.max(.01, Number(c.impactFlashInitialDuration) || .18);
    const burstEnvelope = burstAge < burstDuration ? Math.pow(1 - burstAge / burstDuration, 1.35) : 0;
    const flashFade = phase === 'DISSIPATING' ? 1 - clamp01(phaseTime / Math.max(.01, Number(c.impactFlashEndingFadeDuration) || .24)) : 1;
    const initialEnabled = c.impactFlashEnabled !== false && c.visibility?.impactFlash !== false;
    const radius = Math.max(0, Number(c.impactFlashInitialRadius) || 0);
    const expansion = Math.max(0, Number(c.impactFlashExpansionSpeed) || 0);
    const flashRadius = Number.isFinite(burstAge) ? radius * (1 + burstAge * expansion) : 0;
    this.flash.material.opacity = initialEnabled ? clamp01(burstEnvelope * intensity * Math.max(0, Number(c.impactFlashInitialBrightness) || 0) * .10 * flashFade) : 0;
    this.flashGlow.material.opacity = initialEnabled ? clamp01(burstEnvelope * intensity * Math.max(0, Number(c.impactFlashInitialBrightness) || 0) * .055 * flashFade) : 0;
    this.flash.scale.setScalar(Math.max(.001, flashRadius * 2));
    this.flashGlow.scale.setScalar(Math.max(.001, flashRadius * Math.max(1, Number(c.impactFlashGlowSoftness) || 1) * 2));
    this.initialFlashGroup.visible = initialEnabled && burstEnvelope > .002 && flashFade > .002;

    if (phase === 'SUSTAINED' && c.shockwaveRestrikesEnabled !== false && this.lastRestrike <= .55 && restrike > .55 && c.shockwaveEnabled !== false) this.spawnShockwave(time, restrike, false);
    this.lastRestrike = restrike;
    const shockwave = this.shockwaveState;
    const swUniforms = shockwave.material.uniforms;
    swUniforms.uTime.value = time;
    swUniforms.uColor.value.set(c.shockwaveColor);
    swUniforms.uBrightness.value = Math.max(0, Number(c.shockwaveBrightness) || 0);
    swUniforms.uOpacity.value = Math.max(0, Number(c.shockwaveOpacity) || 0);
    swUniforms.uStartRadius.value = Math.max(0, Number(c.shockwaveStartRadius) || 0);
    swUniforms.uMaxRadius.value = Math.max(.05, Number(c.shockwaveMaxRadius) || 3.2) * Math.max(.01, Number(c.shockwaveRadiusMultiplier) || 1);
    swUniforms.uSpeed.value = Math.max(0, Number(c.shockwaveExpansionSpeed) || 0);
    swUniforms.uThickness.value = Math.max(.005, Number(c.shockwaveRingThickness) || .16);
    swUniforms.uSoftness.value = Math.max(.001, Number(c.shockwaveEdgeSoftness) || .12);
    swUniforms.uTurbulence.value = Math.max(0, Number(c.shockwaveEdgeTurbulence) || 0);
    this.shockwave.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), swUniforms.uMaxRadius.value + swUniforms.uTurbulence.value + .25);
    this.shockwave.position.set(0, Number(c.shockwaveGroundOffset) || 0, 0);
    this.shockwave.visible = c.shockwaveEnabled !== false && c.visibility?.shockwave !== false && shockwave.enabled.some((value, index) => value > .5 && time - shockwave.births[index] < shockwave.lives[index]);

    const sustainedFade = phase === 'DISSIPATING' ? 1 - clamp01(phaseTime / Math.max(.01, Number(c.impactFlashEndingFadeDuration) || .24)) : 1;
    const pulse = 1 + Math.sin(time * Math.max(0, Number(c.impactFlashPulseSpeed) || 0)) * Math.max(0, Number(c.impactFlashPulseIntensity) || 0) + restrike * Math.max(0, Number(c.impactFlashRestrikeResponseStrength) || 0);
    const plasmaRadius = Math.max(0, Number(c.impactFlashSustainedRadius) || 0);
    const plasmaPhase = phase === 'FORMING' || phase === 'SUSTAINED' || phase === 'DESTABILIZING' || phase === 'DISSIPATING';
    const plasmaVisible = plasmaPhase && c.impactFlashEnabled !== false && c.visibility?.plasmaGlow !== false && intensity > .002 && sustainedFade > .002;
    this.plasma.material.opacity = plasmaVisible ? clamp01(Math.max(0, Number(c.impactFlashSustainedBrightness) || 0) * .12 * intensity * pulse * sustainedFade) : 0;
    this.plasma.scale.setScalar(Math.max(.001, plasmaRadius * 2 * (1 + .045 * Math.sin(time * Math.max(0, Number(c.impactFlashPulseSpeed) || 0)))));
    this.plasma.visible = plasmaVisible;

    const lightingVisible = c.lightingEnabled && c.visibility?.environmentalLighting !== false;
    const impactLightVisible = lightingVisible && c.impactPointLightEnabled !== false;
    const upperLightVisible = lightingVisible && c.upperPointLightEnabled === true;
    this.lightingGroup.visible = lightingVisible;
    this.impactLight.visible = impactLightVisible;
    this.upperLight.visible = upperLightVisible;
    const flicker = 1 - c.impactLightFlickerStrength * (.5 + .5 * Math.sin(time * c.impactLightFlickerSpeed));
    const lightSurge = 1 + restrike * Math.max(0, Number(c.impactFlashRestrikeResponseStrength) || 0) * .45 + burstEnvelope * .4;
    this.impactLight.intensity = impactLightVisible ? c.impactLightIntensity * intensity * flicker * lightSurge : 0;
    this.upperLight.intensity = upperLightVisible ? c.upperLightIntensity * intensity * (1 - c.upperLightFlickerStrength * (.5 + .5 * Math.sin(time * c.upperLightFlickerSpeed))) : 0;
    this.group.getWorldPosition(this.lightPosition);
    this.upperLightPosition.copy(this.lightPosition).y += c.upperLightHeightOffset;
    const active = phase !== 'IDLE' && phase !== 'FINISHED';
    if (this.lightManager) {
      if (active && impactLightVisible) { Object.assign(this.lightRequests.impact, { position: this.lightPosition, color: c.impactLightColor, intensity: this.impactLight.intensity, distance: c.impactLightDistance, boundsRadius: c.impactLightDistance }); this.lightManager.request(this.lightRequests.impact); }
      else this.lightManager.release(this.lightIds.impact);
      if (active && upperLightVisible) { Object.assign(this.lightRequests.upper, { position: this.upperLightPosition, color: c.upperLightColor, intensity: this.upperLight.intensity, distance: c.upperLightDistance, boundsRadius: c.upperLightDistance }); this.lightManager.request(this.lightRequests.upper); }
      else this.lightManager.release(this.lightIds.upper);
    }
    this.flash.position.set(0, c.groundOffset + .04, 0);
    this.flashGlow.position.set(0, c.groundOffset + .04, 0);
    this.plasma.position.set(0, c.groundOffset + .04, 0);
    this.lastIntensity = intensity;
  }

  applySettings(c) {
    this.config = c;
    this.impactLight.color.set(c.impactLightColor);
    this.upperLight.color.set(c.upperLightColor);
    this.flash.material.color.set(c.impactFlashCoreColor);
    this.flashGlow.material.color.set(c.impactFlashGlowColor);
    this.shockwaveState.material.uniforms.uColor.value.set(c.shockwaveColor);
    this.plasma.material.color.set(c.impactFlashGlowColor);
    this.lightRequests.impact.boundsRadius = c.impactLightDistance;
    this.lightRequests.upper.boundsRadius = c.upperLightDistance;
    this.impactLight.visible = c.lightingEnabled && c.impactPointLightEnabled !== false && c.visibility?.environmentalLighting !== false;
    this.upperLight.visible = c.lightingEnabled && c.upperPointLightEnabled === true && c.visibility?.environmentalLighting !== false;
    this.lightingGroup.visible = c.lightingEnabled && c.visibility?.environmentalLighting !== false;
    const last = this.lastUpdate;
    this.update(last.time, last.intensity, last.phase, last.phaseTime, last.restrike);
  }

  dispose() {
    this.lightManager?.release(this.lightIds.impact);
    this.lightManager?.release(this.lightIds.upper);
    this.group.traverse(object => { object.material?.dispose?.(); });
    this.shockwaveState.geometry.dispose();
  }
}
