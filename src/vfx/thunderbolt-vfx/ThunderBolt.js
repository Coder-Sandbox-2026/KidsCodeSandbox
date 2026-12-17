// src/vfx/thunderbolt-vfx/runtime/particles/export/ThunderBoltSystem.js
import * as THREE11 from "three";

// src/vfx/thunderbolt-vfx/runtime/particles/core/EffectLifecycle.js
var EffectLifecycle = { IDLE: "IDLE", GATHERING: "GATHERING", FORMING: "FORMING", SUSTAINED: "SUSTAINED", DESTABILIZING: "DESTABILIZING", DISSIPATING: "DISSIPATING", FINISHED: "FINISHED" };

// src/vfx/thunderbolt-vfx/runtime/particles/export/ParticleLightManager.js
import * as THREE from "three";
var ParticleLightManager = class _ParticleLightManager {
  static sceneManagers = /* @__PURE__ */ new WeakMap();
  static forScene(scene, options) {
    let manager = this.sceneManagers.get(scene);
    if (!manager || manager.disposed) {
      manager = new _ParticleLightManager(scene, options);
      this.sceneManagers.set(scene, manager);
    }
    return manager;
  }
  constructor(scene, options = {}) {
    if (!scene?.add) throw new TypeError("ParticleLightManager requires a Three.js scene.");
    this.scene = scene;
    this.budget = Math.max(0, Math.floor(Number(options.budget ?? 4) || 0));
    this.activeLimit = this.budget;
    this.evaluationInterval = Math.max(0, Number(options.evaluationInterval ?? 100));
    this.initialFadeInDuration = Math.max(1, Number(options.initialFadeInDuration ?? 30));
    this.transitionDuration = Math.max(2, Number(options.transitionDuration ?? 150));
    this.reassignmentFadeOutDuration = Math.max(1, Number(options.reassignmentFadeOutDuration ?? this.transitionDuration / 2));
    this.reassignmentFadeInDuration = Math.max(1, Number(options.reassignmentFadeInDuration ?? this.transitionDuration / 2));
    this.minimumAssignmentTime = Math.max(0, Number(options.minimumAssignmentTime ?? 300));
    this.prioritizeVisible = options.prioritizeVisible !== false;
    this.requests = /* @__PURE__ */ new Map();
    this.slots = [];
    this.clock = 0;
    this.evalElapsed = Infinity;
    this.assignmentChanges = 0;
    this.disposed = false;
    this.cameraPosition = new THREE.Vector3();
    this.projectionView = new THREE.Matrix4();
    this.frustum = new THREE.Frustum();
    this.influenceSphere = new THREE.Sphere();
    this.ranked = [];
    this.chosenIds = /* @__PURE__ */ new Set();
    this.reservedIds = /* @__PURE__ */ new Set();
    this.diagnosticIds = /* @__PURE__ */ new Set();
    this.diagnosticsResult = { requests: 0, assignedRequests: 0, pendingAssignments: 0, uniqueOwnedOrPending: 0, poolSize: 0, nonzeroLights: 0, assignmentChanges: 0 };
    this.lastCamera = null;
    this.setBudget(this.budget);
  }
  setBudget(value) {
    const size = Math.max(0, Math.min(16, Math.floor(Number(value) || 0)));
    while (this.slots.length > size) {
      const slot = this.slots.pop();
      this.scene.remove(slot.light);
    }
    while (this.slots.length < size) {
      const light = new THREE.PointLight(16777215, 0, 1, 2);
      light.castShadow = false;
      this.scene.add(light);
      this.slots.push({ light, id: null, nextId: null, fade: 0, fadePhase: "initial-in", assignedAt: -Infinity, lastRequest: { position: new THREE.Vector3(), color: 16777215, intensity: 0, distance: 1, decay: 2 }, position: new THREE.Vector3() });
    }
    this.budget = size;
    this.activeLimit = Math.min(this.activeLimit, size);
    this.evaluate(this.lastCamera);
  }
  /** Limit illuminated pooled lights without changing scene membership or shader light count. */
  setActiveLimit(value) {
    const limit = Math.max(0, Math.min(this.slots.length, Math.floor(Number(value) || 0)));
    if (limit === this.activeLimit) return;
    this.activeLimit = limit;
    for (let index = limit; index < this.slots.length; index += 1) {
      const slot = this.slots[index];
      slot.light.intensity = 0;
      slot.id = null;
      slot.nextId = null;
      slot.fade = 0;
      slot.fadePhase = "initial-in";
    }
    this.evalElapsed = Infinity;
    this.evaluate(this.lastCamera);
  }
  setSettings(values = {}) {
    if (values.budget !== void 0) this.setBudget(values.budget);
    if (values.evaluationInterval !== void 0) this.evaluationInterval = Math.max(0, Number(values.evaluationInterval) || 0);
    if (values.transitionDuration !== void 0) {
      this.transitionDuration = Math.max(2, Number(values.transitionDuration) || 2);
      this.reassignmentFadeOutDuration = this.transitionDuration / 2;
      this.reassignmentFadeInDuration = this.transitionDuration / 2;
    }
    if (values.initialFadeInDuration !== void 0) this.initialFadeInDuration = Math.max(1, Number(values.initialFadeInDuration) || 1);
    if (values.reassignmentFadeOutDuration !== void 0) this.reassignmentFadeOutDuration = Math.max(1, Number(values.reassignmentFadeOutDuration) || 1);
    if (values.reassignmentFadeInDuration !== void 0) this.reassignmentFadeInDuration = Math.max(1, Number(values.reassignmentFadeInDuration) || 1);
    if (values.minimumAssignmentTime !== void 0) this.minimumAssignmentTime = Math.max(0, Number(values.minimumAssignmentTime) || 0);
    if (values.prioritizeVisible !== void 0) this.prioritizeVisible = Boolean(values.prioritizeVisible);
    this.evalElapsed = Infinity;
  }
  request(data) {
    if (!data?.id) throw new TypeError("Light request requires a unique id.");
    if (data.enabled === false || data.active === false || data.visible === false || !(data.intensity > 0)) {
      this.release(data.id);
      return;
    }
    let request = this.requests.get(data.id);
    const isNew = !request;
    if (!request) {
      request = { id: data.id, position: new THREE.Vector3(), category: "", intensity: 0, color: 16777215, distance: 1, decay: 2, priority: 0, boundsRadius: 0, active: true, visible: true, screenVisible: true, requestOrder: this.requests.size };
      this.requests.set(data.id, request);
    }
    request.position.copy(data.position);
    request.category = data.category ?? "";
    request.intensity = data.intensity;
    request.color = data.color ?? 16777215;
    request.distance = data.distance ?? 1;
    request.decay = data.decay ?? 2;
    request.priority = data.priority ?? 0;
    request.boundsRadius = Math.max(0, data.boundsRadius ?? request.distance);
    request.active = true;
    request.visible = true;
    if (isNew && this.slots.some((slot) => slot.id === null && slot.nextId === null)) this.evalElapsed = Infinity;
  }
  release(id) {
    if (!this.requests.has(id)) return;
    const old = this.requests.get(id);
    this.requests.delete(id);
    for (const slot of this.slots) {
      if (slot.id !== id && slot.nextId !== id) continue;
      if (slot.id === id) {
        slot.lastRequest.position.copy(old.position);
        slot.lastRequest.color = old.color;
        slot.lastRequest.intensity = old.intensity;
        slot.lastRequest.distance = old.distance;
        slot.lastRequest.decay = old.decay;
        slot.lastRequest.category = old.category;
        slot.nextId = null;
        slot.fadePhase = "fade-out";
      }
      if (slot.nextId === id) slot.nextId = null;
    }
    this.evalElapsed = Infinity;
  }
  update(dt, camera = null) {
    const delta = Math.max(0, Number(dt) || 0);
    this.clock += delta * 1e3;
    this.evalElapsed += delta * 1e3;
    this.lastCamera = camera || this.lastCamera;
    const reassignmentPending = this.slots.some((slot) => slot.nextId !== null);
    if (this.evalElapsed >= this.evaluationInterval || reassignmentPending) {
      this.evalElapsed = Number.isFinite(this.evalElapsed) ? this.evalElapsed % Math.max(1, this.evaluationInterval) : 0;
      this.evaluate(this.lastCamera);
    }
    for (const slot of this.slots) {
      if (slot.nextId !== null) {
        slot.fadePhase = "fade-out";
        slot.fade = Math.max(0, slot.fade - delta * 1e3 / this.reassignmentFadeOutDuration);
        if (slot.fade === 0) {
          slot.id = slot.nextId;
          slot.nextId = null;
          slot.assignedAt = this.clock;
          slot.fadePhase = "reassign-in";
          this.assignmentChanges++;
        }
      } else if (!this.requests.has(slot.id)) {
        slot.fadePhase = "fade-out";
        slot.fade = Math.max(0, slot.fade - delta * 1e3 / this.reassignmentFadeOutDuration);
        if (slot.fade === 0) {
          if (slot.id !== null) this.assignmentChanges++;
          slot.id = null;
          slot.fadePhase = "initial-in";
          slot.lastRequest.color = 16777215;
          slot.lastRequest.intensity = 0;
          slot.lastRequest.distance = 1;
          slot.lastRequest.decay = 2;
        }
      } else if (slot.fade < 1) {
        const duration = slot.fadePhase === "initial-in" ? this.initialFadeInDuration : this.reassignmentFadeInDuration;
        slot.fade = Math.min(1, slot.fade + delta * 1e3 / duration);
        if (slot.fade === 1) slot.fadePhase = "steady";
      }
      const request = this.requests.get(slot.id);
      if (request) {
        slot.position.copy(request.position);
        slot.light.position.copy(slot.position);
        slot.light.color.set(request.color);
        slot.light.distance = request.distance;
        slot.light.decay = request.decay;
        slot.light.intensity = request.intensity * slot.fade;
        slot.lastRequest.position.copy(request.position);
        slot.lastRequest.color = request.color;
        slot.lastRequest.intensity = request.intensity;
        slot.lastRequest.distance = request.distance;
        slot.lastRequest.decay = request.decay;
        slot.lastRequest.category = request.category;
      } else if (slot.lastRequest && slot.fade > 0) {
        const old = slot.lastRequest;
        slot.light.position.copy(old.position);
        slot.light.color.set(old.color);
        slot.light.distance = old.distance;
        slot.light.decay = old.decay;
        slot.light.intensity = old.intensity * slot.fade;
      } else slot.light.intensity = 0;
    }
  }
  evaluate(camera) {
    if (camera) {
      camera.getWorldPosition(this.cameraPosition);
      camera.updateMatrixWorld();
      this.projectionView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      this.frustum.setFromProjectionMatrix(this.projectionView);
    }
    for (const request of this.requests.values()) {
      this.influenceSphere.center.copy(request.position);
      this.influenceSphere.radius = request.boundsRadius;
      request.screenVisible = !camera || !this.prioritizeVisible || this.frustum.intersectsSphere(this.influenceSphere);
    }
    const ranked = this.ranked;
    ranked.length = 0;
    for (const request of this.requests.values()) ranked.push(request);
    ranked.sort((a, b) => this.score(b) - this.score(a));
    const chosenIds = this.chosenIds;
    chosenIds.clear();
    for (let i = 0; i < Math.min(ranked.length, this.activeLimit); i++) chosenIds.add(ranked[i].id);
    const reserved = this.reservedIds;
    reserved.clear();
    for (const slot of this.slots) if (chosenIds.has(slot.id)) reserved.add(slot.id);
    for (let index = 0; index < this.slots.length; index += 1) {
      const slot = this.slots[index];
      if (index >= this.activeLimit) {
        slot.light.intensity = 0;
        slot.id = null;
        slot.nextId = null;
        slot.fade = 0;
        continue;
      }
      const current = this.requests.get(slot.id);
      const currentWins = current && chosenIds.has(slot.id);
      if (currentWins) {
        if (slot.nextId !== null) slot.nextId = null;
        continue;
      }
      let desired = null;
      for (let i = 0; i < Math.min(ranked.length, this.activeLimit); i++) {
        const candidate = ranked[i];
        if (candidate.id !== slot.id && !reserved.has(candidate.id)) {
          desired = candidate;
          break;
        }
      }
      if (!desired) {
        slot.nextId = null;
        continue;
      }
      const canSwitch = !current || this.clock - slot.assignedAt >= this.minimumAssignmentTime;
      const improvement = current ? this.score(desired) - this.score(current) : Infinity;
      if (canSwitch && (improvement >= 15 || !current)) {
        reserved.add(desired.id);
        if (slot.id === null) {
          slot.id = desired.id;
          slot.nextId = null;
          slot.fade = 0;
          slot.fadePhase = "initial-in";
          slot.assignedAt = this.clock;
          this.assignmentChanges++;
        } else slot.nextId = desired.id;
      } else if (slot.nextId !== null && !chosenIds.has(slot.nextId)) slot.nextId = null;
    }
  }
  score(request) {
    const distance = this.cameraPosition.distanceTo(request.position);
    const visibleBonus = this.prioritizeVisible && request.screenVisible ? 150 : 0;
    const impactBonus = request.category === "impact" ? 1e3 : 0;
    return request.priority + impactBonus + visibleBonus + Math.min(100, request.intensity * 5) - distance;
  }
  diagnostics() {
    let assigned = 0, pending = 0, active = 0;
    const owners = this.diagnosticIds;
    owners.clear();
    for (const slot of this.slots) {
      if (slot.id && this.requests.has(slot.id)) {
        assigned++;
        owners.add(slot.id);
      }
      if (slot.nextId !== null) {
        pending++;
        owners.add(slot.nextId);
      }
      if (slot.light.intensity > 0) active++;
    }
    const result = this.diagnosticsResult;
    result.requests = this.requests.size;
    result.assignedRequests = assigned;
    result.pendingAssignments = pending;
    result.uniqueOwnedOrPending = owners.size;
    result.poolSize = this.slots.length;
    result.nonzeroLights = active;
    result.assignmentChanges = this.assignmentChanges;
    return result;
  }
  dispose() {
    for (const slot of this.slots) this.scene.remove(slot.light);
    this.slots.length = 0;
    this.requests.clear();
    this.disposed = true;
    if (_ParticleLightManager.sceneManagers.get(this.scene) === this) _ParticleLightManager.sceneManagers.delete(this.scene);
  }
};

// src/vfx/thunderbolt-vfx/config.js
var THUNDERBOLT_CONFIG = {
  "lightningHeight": 12,
  "overallScale": 1,
  "impactRadius": 5,
  "animationSpeed": 1,
  "randomSeed": 17,
  "descendingDuration": 0.12,
  "initialImpactDuration": 0.2,
  "sustainedDuration": 3,
  "dissipationDuration": 0.35,
  "boltFadeDuration": 0.25,
  "branchFadeDuration": 0.15,
  "glowFadeDuration": 0.35,
  "smokeFadeDuration": 1.5,
  "coreColor": "#ffffff",
  "lightningRenderMode": "procedural",
  "lightningColor": "#ffffff",
  "lightningBrightness": 1,
  "lightningOpacity": 1,
  "boltWidth": 3,
  "boltHeight": 10,
  "flipbookFps": 20,
  "lightningTextureFilter": "linear",
  "lightningOriginalAspect": false,
  "flickerEnabled": true,
  "lightningFlickerIntensity": 0.15,
  "lightningFlickerFrequency": 12,
  "frameInterpolation": true,
  "blendStrength": 1,
  "uvDistortionStrength": 0,
  "uvDistortionSpeed": 1,
  "manualFrame": 0,
  "pauseFlipbook": false,
  "lightningBlending": "additive",
  "lightningDepthTest": true,
  "lightningDepthWrite": false,
  "lightningDiagnostic": "final",
  "glowIntensity": 1,
  "proceduralBeamHeight": 12,
  "proceduralBeamSegments": 96,
  "proceduralMinimumThickness": 0.45,
  "proceduralMaximumThickness": 0.9,
  "proceduralThicknessVariation": 0.35,
  "proceduralDisplacementFrequency": 1,
  "proceduralBeamIrregularity": 0.75,
  "proceduralBeamDisplacement": 0.3,
  "proceduralLargeDisplacementStrength": 0.3,
  "proceduralLargeDisplacementFrequency": 1,
  "proceduralLargeDisplacementSpeed": 0.8,
  "proceduralMediumDisplacementStrength": 0.85,
  "proceduralMediumDisplacementFrequency": 10,
  "proceduralMediumDisplacementSpeed": 4.5,
  "proceduralFineDisplacement": 0.18,
  "proceduralFineDisplacementFrequency": 32,
  "proceduralFineDisplacementSpeed": 12,
  "proceduralCoreWidth": 0.035,
  "proceduralSheathWidth": 0.2,
  "proceduralGlowWidth": 0.85,
  "proceduralWidthVariation": 0.35,
  "proceduralChannelRefreshFrequency": 10,
  "proceduralAnimationSpeed": 1,
  "proceduralPathEvolutionSpeed": 1.5,
  "proceduralTurbulenceSpeed": 1,
  "proceduralMovementSpeed": 1,
  "proceduralFlowSpeed": 5,
  "proceduralElectricalTurbulence": 1,
  "proceduralPulseSpeed": 3,
  "proceduralPulseStrength": 0.06,
  "proceduralFlickerStrength": 0.1,
  "proceduralFlickerFrequency": 12,
  "proceduralFlickerSpeed": 12,
  "proceduralSurgeFrequency": 2,
  "proceduralSurgeIntensity": 0.08,
  "proceduralEnergyTravelSpeed": 2.5,
  "proceduralEnergyConcentration": 0.45,
  "proceduralEnergyBrightnessVariation": 0.65,
  "proceduralEnergyWidthVariation": 0.3,
  "proceduralEnergyGlowVariation": 0.3,
  "proceduralShapeTransitionDuration": 0.035,
  "proceduralBranchEnabled": true,
  "proceduralPrimaryBranchCount": 8,
  "proceduralSecondaryBranchCount": 12,
  "proceduralBranchLengthMultiplier": 1,
  "proceduralBranchWidthMultiplier": 0.35,
  "proceduralBranchLength": 1,
  "proceduralBranchThickness": 0.5,
  "proceduralPrimaryBranchThickness": 0.3,
  "proceduralSecondaryBranchThickness": 0.14,
  "proceduralPrimaryBranchBrightness": 0.6,
  "proceduralSecondaryBranchBrightness": 0.3,
  "proceduralPrimaryGlowIntensity": 0.7,
  "proceduralSecondaryGlowIntensity": 0.4,
  "proceduralPrimaryGlowWidth": 0.22,
  "proceduralSecondaryGlowWidth": 0.1,
  "proceduralBranchThicknessTaper": 1,
  "proceduralBranchBrightnessFalloff": 1,
  "proceduralBranchLengthVariation": 0.75,
  "proceduralPrimaryDownwardBias": 0.85,
  "proceduralSecondaryDownwardBias": 0.9,
  "proceduralBranchMinAngle": 15,
  "proceduralBranchMaxAngle": 55,
  "proceduralUpwardProbability": 0.03,
  "proceduralSecondaryParentInfluence": 0.65,
  "proceduralBranchMotionStrength": 0.35,
  "proceduralProminentBranchProbability": 0.18,
  "proceduralProminentBranchLengthMultiplier": 1.35,
  "proceduralRestrikeEnabled": true,
  "proceduralRestrikeFrequency": 3,
  "proceduralRestrikeTimingVariation": 0.65,
  "proceduralRestrikeDuration": 0.065,
  "proceduralRestrikeBrightness": 0.45,
  "proceduralRestrikeWidthBoost": 0.2,
  "proceduralRestrikeTurbulenceBoost": 0.3,
  "proceduralRestrikeBranchBoost": 0.35,
  "proceduralBranchMotionSpeed": 5,
  "proceduralBranchTipTurbulence": 0.65,
  "proceduralPrimaryGrowthDuration": 0.045,
  "proceduralSecondaryGrowthDuration": 0.025,
  "proceduralBranchRootBrightness": 0.9,
  "proceduralBranchRootWidthMultiplier": 1,
  "proceduralParentEnergyInfluence": 0.65,
  "proceduralBranchIrregularity": 0.8,
  "proceduralBranchSpread": 1,
  "proceduralBranchRegenerationFrequency": 5,
  "proceduralBranchLifetimeMin": 0.12,
  "proceduralBranchLifetimeMax": 0.35,
  "proceduralBranchBrightness": 1,
  "proceduralSecondaryIntensity": 0.8,
  "proceduralCoreColor": "#ffffff",
  "proceduralSheathColor": "#c9e5ff",
  "proceduralGlowColor": "#729fff",
  "proceduralOuterGlowColor": "#4169df",
  "proceduralCoreBrightness": 1.4,
  "proceduralSheathBrightness": 1.1,
  "proceduralGlowBrightness": 0.9,
  "proceduralGlowOpacity": 0.55,
  "proceduralGlowSoftness": 1,
  "proceduralOverallOpacity": 1,
  "proceduralBlending": "additive",
  "proceduralDiagnostic": "production",
  "proceduralBeamVisible": true,
  "proceduralCoreVisible": true,
  "proceduralSheathVisible": true,
  "proceduralGlowVisible": true,
  "proceduralPrimaryVisible": true,
  "proceduralSecondaryVisible": true,
  "innerGlowColor": "#8da2ff",
  "outerGlowColor": "#453cff",
  "coreThickness": 0.085,
  "innerGlowWidth": 0.22,
  "outerGlowWidth": 0.52,
  "coreBrightness": 8,
  "glowBrightness": 3.2,
  "opacity": 1,
  "segmentCount": 96,
  "lateralDisplacement": 1.25,
  "turbulenceStrength": 1,
  "regenerationFrequency": 12,
  "flickerStrength": 0.2,
  "flickerSpeed": 18,
  "coreStrandCount": 2,
  "branchCount": 24,
  "subBranchCount": 30,
  "branchMinLength": 1,
  "branchMaxLength": 3.8,
  "branchThickness": 0.04,
  "branchBrightness": 3.2,
  "branchOpacity": 0.9,
  "branchRegenerationFrequency": 7,
  "branchFlickerSpeed": 13,
  "branchSpreadAngle": 1.35,
  "groundArcCount": 8,
  "groundArcTubeSides": 4,
  "groundArcMainSegments": 8,
  "groundArcBranchSegments": 4,
  "groundElectricityRadius": 3,
  "groundArcRadiusMultiplier": 1,
  "groundSpreadRadius": 5,
  "groundArcThickness": 0.045,
  "groundArcBrightness": 3.4,
  "groundArcOpacity": 0.9,
  "groundArcRegenerationFrequency": 8,
  "groundArcTurbulence": 0.7,
  "groundOffset": 0.035,
  "groundArcEnabled": true,
  "groundArcMinimumLength": 0.6,
  "groundArcMaximumLength": 3,
  "groundArcCoreThickness": 0.022,
  "groundArcSheathWidth": 0.05,
  "groundArcGlowWidth": 0.09,
  "groundArcCoreColor": "#effaff",
  "groundArcGlowColor": "#559dff",
  "groundArcCoreBrightness": 3.8,
  "groundArcSheathBrightness": 1.8,
  "groundArcGlowBrightness": 0.85,
  "groundArcLargeDisplacement": 0.28,
  "groundArcFineDisplacement": 0.16,
  "groundArcVerticalDisplacement": 0.045,
  "groundArcDeformationStrength": 0.08,
  "groundArcDeformationSpeed": 6,
  "groundArcPulseSpeed": 24,
  "groundArcPulseIntensity": 0.35,
  "groundArcBranchProbability": 0.65,
  "groundArcBranchCount": 2,
  "groundArcBranchLengthMultiplier": 0.46,
  "groundArcBranchThicknessMultiplier": 0.55,
  "groundArcLifetime": 0.45,
  "groundArcPropagationSpeed": 24,
  "groundArcFlowSpeed": 5,
  "groundArcFlickerIntensity": 0.25,
  "groundArcDischargeFrequency": 14,
  "groundArcInitialBurstIntensity": 1.5,
  "groundArcInitialBurstRadiusMultiplier": 1.6,
  "groundArcRestrikeResponseStrength": 0.8,
  "groundArcEndingFadeDuration": 0.2,
  "groundArcDiagnostic": "production",
  "groundArcFreezeAnimation": false,
  "impactFlashEnabled": true,
  "impactFlashCoreColor": "#ffffff",
  "impactFlashGlowColor": "#92cfff",
  "impactFlashInitialBrightness": 11,
  "impactFlashInitialRadius": 0.55,
  "impactFlashInitialDuration": 0.14,
  "impactFlashExpansionSpeed": 5,
  "impactFlashSustainedBrightness": 1.1,
  "impactFlashSustainedRadius": 0.28,
  "impactFlashGlowSoftness": 1.8,
  "impactFlashPulseSpeed": 4,
  "impactFlashPulseIntensity": 0.16,
  "impactFlashRestrikeResponseStrength": 0.8,
  "impactFlashEndingFadeDuration": 0.24,
  "flashColor": "#ffffff",
  "flashBrightness": 7,
  "flashSize": 3.2,
  "flashDuration": 0.2,
  "shockwaveEnabled": true,
  "shockwaveColor": "#a9dfff",
  "shockwaveBrightness": 1.8,
  "shockwaveOpacity": 0.65,
  "shockwaveStartRadius": 0.12,
  "shockwaveMaxRadius": 3.2,
  "shockwaveRadiusMultiplier": 1,
  "shockwaveExpansionSpeed": 8.5,
  "shockwaveLifetime": 0.35,
  "shockwaveRingThickness": 0.16,
  "shockwaveEdgeSoftness": 0.12,
  "shockwaveEdgeTurbulence": 0.1,
  "shockwaveGroundOffset": 0.04,
  "shockwaveRestrikesEnabled": true,
  "shockwaveRestrikeRadiusMultiplier": 0.62,
  "shockwaveRestrikeBrightnessMultiplier": 0.65,
  "plasmaGlowIntensity": 5,
  "plasmaGlowSize": 2.4,
  "sparkCount": 90,
  "sparkEmissionRate": 180,
  "sparkSize": 0.12,
  "sparkSizeVariation": 0.7,
  "sparkBrightness": 5,
  "sparkOpacity": 0.9,
  "sparkMinVelocity": 1.5,
  "sparkMaxVelocity": 6,
  "sparkLifetime": 1.2,
  "sparkGravity": 5,
  "sparkStretch": 1.8,
  "smokeCount": 24,
  "smokeEmissionRate": 24,
  "smokeColor": "#9da8cf",
  "smokeBrightness": 1.35,
  "smokeOpacity": 0.32,
  "smokeParticleSize": 1.35,
  "smokeSizeVariation": 0.55,
  "smokeSpreadRadius": 2.2,
  "smokeUpwardSpeed": 0.65,
  "smokeTurbulence": 0.8,
  "smokeRotationSpeed": 0.35,
  "smokeLifetime": 4,
  "smokeElectricalInfluence": 0.7,
  "stormCloudCount": 28,
  "stormCloudRadius": 4.5,
  "stormCloudHeightOffset": 10.5,
  "stormCloudParticleSize": 3.2,
  "stormCloudColor": "#4d568b",
  "stormCloudBrightness": 1.2,
  "stormCloudOpacity": 0.3,
  "stormCloudDensity": 0.7,
  "stormCloudTurbulence": 0.8,
  "stormCloudElectricalInfluence": 0.8,
  "lightingEnabled": true,
  "impactPointLightEnabled": true,
  "impactLightColor": "#7188ff",
  "impactLightIntensity": 7,
  "impactLightDistance": 14,
  "impactLightHeightOffset": 0.8,
  "impactLightFlickerStrength": 0.25,
  "impactLightFlickerSpeed": 16,
  "upperLightColor": "#6575ff",
  "upperPointLightEnabled": false,
  "upperLightIntensity": 3.5,
  "upperLightDistance": 12,
  "upperLightHeightOffset": 10,
  "upperLightFlickerStrength": 0.2,
  "upperLightFlickerSpeed": 11,
  "visibility": {
    "mainLightning": true,
    "innerGlow": true,
    "outerGlow": true,
    "branches": true,
    "subBranches": true,
    "groundElectricity": true,
    "impactFlash": true,
    "shockwave": true,
    "plasmaGlow": true,
    "sparks": true,
    "impactSmoke": true,
    "stormCloud": true,
    "environmentalLighting": true
  },
  "qualityPreset": "low",
  "offscreenOptimization": true,
  "offscreenMargin": 2,
  "sharedLighting": {
    "budget": 4,
    "evaluationInterval": 100,
    "transitionDuration": 150,
    "initialFadeInDuration": 30,
    "minimumAssignmentTime": 300,
    "prioritizeVisible": true
  }
};
var THUNDERBOLT_QUALITY_PRESETS = {
  "low": {
    "proceduralBeamSegments": 64,
    "proceduralPrimaryBranchCount": 4,
    "proceduralSecondaryBranchCount": 4,
    "groundArcCount": 4,
    "groundArcBranchCount": 1,
    "groundArcTubeSides": 3,
    "groundArcMainSegments": 6,
    "groundArcBranchSegments": 3,
    "smokeCount": 16,
    "sparkCount": 40,
    "impactPointLightEnabled": false,
    "upperPointLightEnabled": false
  },
  "medium": {
    "proceduralBeamSegments": 96,
    "proceduralPrimaryBranchCount": 8,
    "proceduralSecondaryBranchCount": 12,
    "groundArcCount": 8,
    "groundArcBranchCount": 2,
    "groundArcTubeSides": 4,
    "groundArcMainSegments": 8,
    "groundArcBranchSegments": 4,
    "smokeCount": 24,
    "sparkCount": 90,
    "impactPointLightEnabled": true,
    "upperPointLightEnabled": false
  },
  "high": {
    "proceduralBeamSegments": 128,
    "proceduralPrimaryBranchCount": 10,
    "proceduralSecondaryBranchCount": 20,
    "groundArcCount": 12,
    "groundArcBranchCount": 2,
    "groundArcTubeSides": 6,
    "groundArcMainSegments": 12,
    "groundArcBranchSegments": 6,
    "smokeCount": 32,
    "sparkCount": 150,
    "impactPointLightEnabled": true,
    "upperPointLightEnabled": true
  }
};
var THUNDERBOLT_RUNTIME_DEFAULTS = Object.freeze({ quality: "medium", offscreenOptimization: true, offscreenMargin: 2, sharedLighting: Object.freeze({ budget: 4, evaluationInterval: 100, transitionDuration: 150, initialFadeInDuration: 30, minimumAssignmentTime: 300, prioritizeVisible: true }) });
var ThunderBoltDefaults = THUNDERBOLT_CONFIG;
var ThunderBoltQualityPresets = THUNDERBOLT_QUALITY_PRESETS;
function thunderBoltConfig(options = {}) {
  const result = { ...THUNDERBOLT_CONFIG, ...options, visibility: { ...THUNDERBOLT_CONFIG.visibility, ...options.visibility || {} }, sharedLighting: { ...THUNDERBOLT_CONFIG.sharedLighting, ...options.sharedLighting || {} } };
  if (Object.prototype.hasOwnProperty.call(options, "proceduralBeamDisplacement") && !Object.prototype.hasOwnProperty.call(options, "proceduralLargeDisplacementStrength")) result.proceduralLargeDisplacementStrength = options.proceduralBeamDisplacement;
  if (Object.prototype.hasOwnProperty.call(options, "proceduralDisplacementFrequency") && !Object.prototype.hasOwnProperty.call(options, "proceduralLargeDisplacementFrequency")) result.proceduralLargeDisplacementFrequency = options.proceduralDisplacementFrequency;
  if (Object.prototype.hasOwnProperty.call(options, "groundSpreadRadius") && !Object.prototype.hasOwnProperty.call(options, "groundArcMaximumLength")) result.groundArcMaximumLength = options.groundSpreadRadius;
  if (Object.prototype.hasOwnProperty.call(options, "groundArcThickness") && !Object.prototype.hasOwnProperty.call(options, "groundArcCoreThickness")) result.groundArcCoreThickness = options.groundArcThickness;
  if (Object.prototype.hasOwnProperty.call(options, "groundArcBrightness") && !Object.prototype.hasOwnProperty.call(options, "groundArcCoreBrightness")) result.groundArcCoreBrightness = options.groundArcBrightness;
  if (Object.prototype.hasOwnProperty.call(options, "groundArcTurbulence") && !Object.prototype.hasOwnProperty.call(options, "groundArcLargeDisplacement")) result.groundArcLargeDisplacement = options.groundArcTurbulence;
  if (Object.prototype.hasOwnProperty.call(options, "groundArcRegenerationFrequency") && !Object.prototype.hasOwnProperty.call(options, "groundArcDischargeFrequency")) result.groundArcDischargeFrequency = options.groundArcRegenerationFrequency;
  return result;
}

// src/vfx/thunderbolt-vfx/runtime/particles/effects/thunderbolt/ThunderBoltProduction.js
import * as THREE10 from "three";

// src/vfx/thunderbolt-vfx/runtime/particles/core/ParticleEffect.js
import * as THREE2 from "three";
var ParticleEffect = class {
  constructor(options = {}) {
    this.object3D = options.object3D || new THREE2.Group();
    this.state = EffectLifecycle.IDLE;
    this.playing = false;
    this.elapsed = 0;
    this.elapsedRealTime = 0;
    this.loop = options.loop ?? false;
    this.playbackRate = options.playbackRate ?? 1;
    this.spawnSpeed = options.spawnSpeed ?? 1;
    this.object3D.visible = false;
  }
  play() {
    if (this.state === EffectLifecycle.FINISHED) this.restart();
    if (this.state === EffectLifecycle.IDLE) {
      this.state = EffectLifecycle.GATHERING;
      this.elapsed = 0;
    }
    this.playing = true;
    this.object3D.visible = true;
    return this;
  }
  pause() {
    this.playing = false;
    return this;
  }
  stop() {
    this.playing = false;
    this.state = EffectLifecycle.IDLE;
    this.elapsed = 0;
    this.elapsedRealTime = 0;
    this.object3D.visible = false;
    this.resetEffect?.();
    return this;
  }
  restart() {
    this.stop();
    return this.play();
  }
  update(deltaTime) {
    if (!this.playing) return;
    const realDt = Math.max(0, Math.min(deltaTime, 0.1));
    this.elapsedRealTime += realDt;
    const dt = realDt * this.playbackRate * this.spawnSpeed;
    this.elapsed += dt;
    this.updateLifecycle(dt);
    this.updateEffect?.(dt, this.elapsed);
  }
  updateLifecycle(_dt) {
  }
  dispose() {
    this.playing = false;
    this.object3D.traverse((o) => {
      o.geometry?.dispose();
      if (o.material) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        ms.forEach((m) => m.dispose());
      }
    });
    this.object3D.clear();
  }
};

// src/vfx/thunderbolt-vfx/runtime/particles/utilities/texture.js
import * as THREE3 from "three";
var cache = /* @__PURE__ */ new Map();
var records = /* @__PURE__ */ new Map();
var filename = (url) => url.startsWith("data:") ? "embedded texture" : url.split("/").pop();
function loadTexture(url, { repeat = false, name = filename(url), component = "", colorSpace = THREE3.NoColorSpace } = {}) {
  if (cache.has(url)) {
    const record2 = records.get(url);
    record2.references++;
    if (component && !record2.components.includes(component)) record2.components.push(component);
    return cache.get(url);
  }
  const loader = new THREE3.TextureLoader();
  let resolveReady, rejectReady;
  const promise = new Promise((resolve, reject) => {
    resolveReady = resolve;
    rejectReady = reject;
  });
  const record = { name, url, texture: null, status: "loading", width: 0, height: 0, error: "", components: component ? [component] : [], repeat, references: 1, promise };
  const texture = loader.load(url, (loaded) => {
    record.status = "ready";
    record.width = loaded.image?.naturalWidth || loaded.image?.width || 0;
    record.height = loaded.image?.naturalHeight || loaded.image?.height || 0;
    record.error = "";
    resolveReady(loaded);
  }, void 0, (error) => {
    record.status = "error";
    record.error = error?.message || "Image decode or load failed";
    rejectReady(error);
  });
  record.texture = texture;
  texture.colorSpace = colorSpace;
  texture.wrapS = repeat ? THREE3.RepeatWrapping : THREE3.ClampToEdgeWrapping;
  texture.wrapT = repeat ? THREE3.RepeatWrapping : THREE3.ClampToEdgeWrapping;
  texture.anisotropy = 2;
  if (!repeat) {
    texture.generateMipmaps = false;
    texture.minFilter = THREE3.LinearFilter;
    texture.magFilter = THREE3.LinearFilter;
  }
  cache.set(url, texture);
  records.set(url, record);
  return texture;
}
function releaseTexture(url) {
  const texture = cache.get(url), record = records.get(url);
  if (!texture || !record) return false;
  record.references = Math.max(0, record.references - 1);
  if (record.references > 0) return false;
  cache.delete(url);
  records.delete(url);
  texture.dispose();
  return true;
}
function getTextureRecords() {
  return [...records.values()];
}

// src/vfx/thunderbolt-vfx/runtime/particles/effects/thunderbolt/lightning.js
import * as THREE4 from "three";
var additive = THREE4.AdditiveBlending;
var clamp01 = (value) => Math.max(0, Math.min(1, value));
var hash = (seed, index) => {
  const x = Math.sin(seed * 12.9898 + index * 78.233) * 43758.5453;
  return x - Math.floor(x);
};
var MAX_ARCS = 24;
var MAX_BRANCHES = 4;
var groundArcVertexShader = `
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
var groundArcFragmentShader = `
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
function createGroundArcMaterial(color2, width, brightness, config, softGlow = 0) {
  return new THREE4.ShaderMaterial({
    transparent: true,
    depthTest: true,
    depthWrite: false,
    side: THREE4.DoubleSide,
    blending: additive,
    uniforms: {
      uColor: { value: new THREE4.Color(color2) },
      uWidth: { value: width },
      uBrightness: { value: brightness },
      uOpacity: { value: config.groundArcOpacity },
      uFlowSpeed: { value: config.groundArcFlowSpeed },
      uFlicker: { value: config.groundArcFlickerIntensity },
      uEndingFade: { value: 1 },
      uSoftGlow: { value: softGlow },
      uPulseSpeed: { value: config.groundArcPulseSpeed },
      uPulseIntensity: { value: config.groundArcPulseIntensity },
      uDeformationStrength: { value: config.groundArcDeformationStrength },
      uDeformationSpeed: { value: config.groundArcDeformationSpeed },
      uInitialIntensity: { value: config.groundArcInitialBurstIntensity },
      uRestrike: { value: 0 },
      uRestrikeStrength: { value: config.groundArcRestrikeResponseStrength },
      uTime: { value: 0 }
    },
    vertexShader: groundArcVertexShader,
    fragmentShader: groundArcFragmentShader
  });
}
var GroundElectricity = class {
  constructor(config) {
    this.config = config;
    this.group = new THREE4.Group();
    this.group.name = "ThunderBoltGroundElectricity";
    this.slots = Array.from({ length: MAX_ARCS }, (_, index) => ({ index, birth: -Infinity, life: 0, branchCount: 0, seed: 0 }));
    this.mainSegments = 8;
    this.branchSegments = 4;
    this.tubeSides = 4;
    this.ringVertices = this.tubeSides + 1;
    this.pathDescriptors = [];
    this.attributes = {};
    this.geometry = null;
    this.coreMaterial = createGroundArcMaterial(config.groundArcCoreColor, config.groundArcCoreThickness * 0.5, config.groundArcCoreBrightness, config);
    this.sheathMaterial = createGroundArcMaterial(config.groundArcCoreColor, config.groundArcSheathWidth * 0.5, config.groundArcSheathBrightness, config, 0.2);
    this.glowMaterial = createGroundArcMaterial(config.groundArcGlowColor, config.groundArcGlowWidth * 0.5, config.groundArcGlowBrightness, config, 1);
    this.rebuildGeometry(true);
    this.core = new THREE4.Mesh(this.geometry, this.coreMaterial);
    this.sheath = new THREE4.Mesh(this.geometry, this.sheathMaterial);
    this.glow = new THREE4.Mesh(this.geometry, this.glowMaterial);
    this.core.name = "Ground arc core";
    this.sheath.name = "Ground arc sheath";
    this.glow.name = "Ground arc glow";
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
    this.lastPhase = "IDLE";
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
            indices[cursor++] = v0;
            indices[cursor++] = v2;
            indices[cursor++] = v1;
            indices[cursor++] = v1;
            indices[cursor++] = v2;
            indices[cursor++] = v3;
          }
        }
        descriptor.indices = indices;
        arcPaths.push(descriptor);
        vertexCount += (segments + 1) * this.ringVertices;
        indexCapacity += descriptor.indexCount;
      }
      this.pathDescriptors.push(arcPaths);
    }
    const makeArray = (size) => new Float32Array(size);
    this.attributes = {
      position: makeArray(vertexCount * 3),
      aRadial: makeArray(vertexCount * 3),
      aAlong: makeArray(vertexCount),
      aDeformAlong: makeArray(vertexCount),
      aTaper: makeArray(vertexCount),
      aBirth: makeArray(vertexCount),
      aLife: makeArray(vertexCount),
      aGrow: makeArray(vertexCount),
      aStrength: makeArray(vertexCount),
      aSeed: makeArray(vertexCount),
      aInitial: makeArray(vertexCount),
      aEnabled: makeArray(vertexCount)
    };
    this.indexArray = new Uint16Array(indexCapacity);
    this.submittedIndexCount = 0;
    this.submittedVertexCount = 0;
    this.geometry = new THREE4.BufferGeometry();
    this.geometry.setAttribute("position", new THREE4.BufferAttribute(this.attributes.position, 3).setUsage(THREE4.DynamicDrawUsage));
    Object.entries(this.attributes).filter(([name]) => name !== "position").forEach(([name, array]) => this.geometry.setAttribute(name, new THREE4.BufferAttribute(array, name === "aRadial" ? 3 : 1).setUsage(THREE4.DynamicDrawUsage)));
    this.geometry.setIndex(new THREE4.BufferAttribute(this.indexArray, 1).setUsage(THREE4.DynamicDrawUsage));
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
        const wanted = enabled && alive && descriptor.active && (descriptor.branch < 0 || descriptor.branch < Math.max(0, Math.min(MAX_BRANCHES, Math.floor(Number(this.config.groundArcBranchCount) || 0)))) && (this.diagnosticMode !== "branches" || descriptor.branch >= 0);
        if (descriptor.submitted !== wanted) {
          descriptor.submitted = wanted;
          changed = true;
        }
        if (wanted) {
          cursor += descriptor.indexCount;
          vertexCount += (descriptor.segments + 1) * this.ringVertices;
        }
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
    return Math.max(0.05, Number(this.config.groundElectricityRadius) || 3) * Math.max(0.01, Number(this.config.groundArcRadiusMultiplier) || 1);
  }
  updateBounds() {
    if (!this.geometry || !this.config) return;
    const reach = this.getMaxReach() + this.getTubeRadius() + Math.max(0, Number(this.config.groundArcDeformationStrength) || 0);
    this.geometry.boundingSphere = new THREE4.Sphere(new THREE4.Vector3(0, Number(this.config.groundOffset) || 0, 0), reach);
  }
  getTubeRadius() {
    const branchFactor = 1.28 * Math.max(1, Number(this.config.groundArcBranchThicknessMultiplier) || 0);
    return Math.max(Number(this.config.groundArcCoreThickness) || 0, Number(this.config.groundArcSheathWidth) || 0, Number(this.config.groundArcGlowWidth) || 0) * 0.5 * branchFactor;
  }
  getCenterlineLimit() {
    return Math.max(0.05, this.getMaxReach() - this.getTubeRadius() - Math.max(0, Number(this.config.groundArcDeformationStrength) || 0));
  }
  createRadiusDiagnostic() {
    const points = [];
    for (let i = 0; i < 96; i++) {
      const a = i / 96 * Math.PI * 2;
      points.push(new THREE4.Vector3(Math.cos(a), 0, Math.sin(a)));
    }
    const geometry = new THREE4.BufferGeometry().setFromPoints(points);
    const line = new THREE4.LineLoop(geometry, new THREE4.LineBasicMaterial({ color: 6344703, transparent: true, opacity: 0.75, depthTest: true, depthWrite: false }));
    line.name = "Ground electricity radius diagnostic";
    line.frustumCulled = true;
    line.visible = false;
    return line;
  }
  updateRadiusDiagnostic() {
    const r = this.getMaxReach();
    this.radiusDiagnostic.scale.set(r, 1, r);
    this.radiusDiagnostic.position.y = (Number(this.config.groundOffset) || 0) + 2e-3;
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
    const rnd = (n) => hash(seed, n);
    slot.birth = time;
    slot.lifeRandom = 0.72 + rnd(5) * 0.62;
    slot.lengthRandom = rnd(1);
    slot.angle = rnd(2) * Math.PI * 2;
    slot.widthVariation = 0.72 + rnd(3) * 0.56;
    slot.energyBoost = energyBoost;
    slot.initial = initial;
    slot.pathSeed = seed;
    slot.seed = rnd(6);
    slot.life = Math.max(0.08, Number(c.groundArcLifetime) || 0.85) * slot.lifeRandom;
    if (!this.visualCulled) this.rebuildArc(index);
    else this.geometryDirty = true;
  }
  rebuildArc(index) {
    const c = this.config;
    const slot = this.slots[index];
    const seed = slot.pathSeed;
    const rnd = (n) => hash(seed, n);
    const minLength = Math.max(0.05, Number(c.groundArcMinimumLength) || 0);
    const maxLength = Math.min(this.getCenterlineLimit(), Math.max(minLength, Number(c.groundArcMaximumLength) || minLength));
    const burstScale = slot.initial ? Math.max(1, Number(c.groundArcInitialBurstRadiusMultiplier) || 1) : 1;
    const length = Math.min(this.getCenterlineLimit(), (minLength + Math.pow(slot.lengthRandom, 1.8) * (maxLength - minLength)) * burstScale);
    const widthVariation = slot.widthVariation;
    const strength = (slot.initial ? 1 : 0.7 + rnd(4) * 0.45) * slot.energyBoost;
    slot.life = Math.max(0.08, Number(c.groundArcLifetime) || 0.85) * slot.lifeRandom;
    const grow = Math.min(slot.life * 0.52, Math.max(0.045, length / Math.max(0.1, Number(c.groundArcPropagationSpeed) || 18)));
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
      const rootT = Math.round((0.3 + rnd(30 + branch) * 0.48) * this.mainSegments) / this.mainSegments;
      let distanceToRoot = 0;
      const rootPoint = rootT * (points.length - 1);
      const rootIndex = Math.floor(rootPoint), rootMix = rootPoint - rootIndex;
      for (let p = 1; p <= rootIndex; p++) distanceToRoot += Math.hypot(points[p][0] - points[p - 1][0], points[p][1] - points[p - 1][1], points[p][2] - points[p - 1][2]);
      if (rootIndex + 1 < points.length) distanceToRoot += Math.hypot(points[rootIndex + 1][0] - points[rootIndex][0], points[rootIndex + 1][1] - points[rootIndex][1], points[rootIndex + 1][2] - points[rootIndex][2]) * rootMix;
      const branchBirthDelay = distanceToRoot / Math.max(0.1, Number(c.groundArcPropagationSpeed) || 24);
      if (branchBirthDelay >= slot.life - 0.04) {
        this.disablePath(descriptor);
        continue;
      }
      const branchPoints = this.makeBranchPath(seed + branch * 13, points, rootT, length, slot.angle, branch);
      let branchDistance = 0;
      for (let p = 1; p < branchPoints.length; p++) branchDistance += Math.hypot(branchPoints[p][0] - branchPoints[p - 1][0], branchPoints[p][1] - branchPoints[p - 1][1], branchPoints[p][2] - branchPoints[p - 1][2]);
      const branchGrow = Math.max(0.015, branchDistance / Math.max(0.1, Number(c.groundArcPropagationSpeed) || 24));
      const thickness = widthVariation * Math.max(0, Number(c.groundArcBranchThicknessMultiplier) || 0);
      descriptor.rootT = rootT;
      this.writePath(descriptor, branchPoints, thickness, slot, strength * (0.64 + rnd(40 + branch) * 0.24), Math.min(branchGrow, slot.life - branchBirthDelay), slot.initial, slot.birth + branchBirthDelay, slot.life - branchBirthDelay, rootT);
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
    const ground = Math.max(0, Number(c.groundOffset) || 0) + this.getTubeRadius() + 5e-3;
    const points = [];
    for (let i = 0; i <= this.mainSegments; i++) {
      const t = i / this.mainSegments;
      const envelope = Math.sin(Math.PI * t);
      const broad = Math.sin(seed * 2.7 + i * (0.7 + hash(seed, 71) * 0.5)) * large * envelope;
      const jagged = (hash(seed, 90 + i) - 0.5) * fine * 2 * envelope;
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
    const direction = (hash(seed, 5) < 0.5 ? -1 : 1) * (0.55 + hash(seed, 6) * 0.85);
    const angle = tangentAngle + direction;
    const length = parentLength * Math.max(0, Number(c.groundArcBranchLengthMultiplier) || 0) * (0.55 + hash(seed, 7) * 0.7);
    const dx = Math.cos(angle), dz = Math.sin(angle), px = -dz, pz = dx;
    const ground = Math.max(0, Number(c.groundOffset) || 0) + this.getTubeRadius() + 5e-3;
    const maxReach = this.getCenterlineLimit();
    const points = [];
    for (let i = 0; i <= this.branchSegments; i++) {
      const t = i / this.branchSegments;
      const envelope = Math.sin(Math.PI * t);
      const wiggle = Math.sin(seed * 0.7 + i * 1.4 + branchIndex) * Number(c.groundArcLargeDisplacement || 0) * 0.55 * envelope;
      const fine = (hash(seed, 20 + i) - 0.5) * Number(c.groundArcFineDisplacement || 0) * envelope;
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
      tx /= tl;
      ty /= tl;
      tz /= tl;
      let sx = -tz, sy = 0, sz = tx;
      let sl = Math.hypot(sx, sz);
      if (sl < 1e-4) {
        sx = 1;
        sz = 0;
        sl = 1;
      }
      sx /= sl;
      sz /= sl;
      let ux = sy * tz - sz * ty, uy = sz * tx - sx * tz, uz = sx * ty - sy * tx;
      const ul = Math.hypot(ux, uy, uz) || 1;
      ux /= ul;
      uy /= ul;
      uz /= ul;
      const taper = Math.max(0.015, Math.pow(Math.max(0, Math.sin(Math.PI * t)), 0.65)) * widthScale;
      for (let side = 0; side < this.ringVertices; side++) {
        const theta = side / this.tubeSides * Math.PI * 2;
        const nx = sx * Math.cos(theta) + ux * Math.sin(theta);
        const ny = sy * Math.cos(theta) + uy * Math.sin(theta);
        const nz = sz * Math.cos(theta) + uz * Math.sin(theta);
        const vertex = descriptor.start + ring * this.ringVertices + side;
        position[vertex * 3] = center[0];
        position[vertex * 3 + 1] = center[1];
        position[vertex * 3 + 2] = center[2];
        aRadial[vertex * 3] = nx;
        aRadial[vertex * 3 + 1] = ny;
        aRadial[vertex * 3 + 2] = nz;
        aTaper[vertex] = taper;
        aBirth[vertex] = birth;
        aLife[vertex] = life;
        aGrow[vertex] = grow;
        aStrength[vertex] = strength;
        aSeed[vertex] = slot.seed;
        aInitial[vertex] = initial ? 1 : 0;
        aEnabled[vertex] = 1;
        aAlong[vertex] = t;
        aDeformAlong[vertex] = alongStart + (1 - alongStart) * t;
      }
    }
    descriptor.active = true;
    const isVisible = this.diagnosticMode !== "branches" || descriptor.branch >= 0;
    aEnabled.fill(isVisible ? 1 : 0, descriptor.start, descriptor.start + (segments + 1) * this.ringVertices);
  }
  disablePath(descriptor) {
    const start = descriptor.start;
    const count = (descriptor.segments + 1) * this.ringVertices;
    this.attributes.aEnabled.fill(0, start, start + count);
    descriptor.active = false;
  }
  clearArc(index) {
    this.pathDescriptors[index].forEach((path) => this.disablePath(path));
    this.markArcRange(index);
    this.slots[index].birth = -Infinity;
    this.slots[index].life = 0;
    this.slots[index].branchCount = 0;
  }
  markGeometryDirty() {
    if (this.visualCulled) {
      this.geometryDirty = true;
      this.visualDirty = true;
      return;
    }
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
    if (strength <= 0.55) return;
    const slot = this.findExpiredSlot(time, count);
    if (slot >= 0) this.spawnArc(slot, time, false, 1 + strength * 0.7);
  }
  setVisualCulled(value) {
    this.visualCulled = Boolean(value);
  }
  update(time, intensity, show = true, phase = "SUSTAINED", phaseElapsed = 0, restrike = 0, endingProgress = 0, skipVisual = false) {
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
      for (let i = count; i < MAX_ARCS; i++) if (this.slots[i].life > 0) {
        this.clearArc(i);
        dirty = true;
      }
      this.lastCount = count;
    }
    if (phase === "FORMING" && !this.initialBurstStarted) {
      this.triggerInitialBurst(time);
      dirty = true;
    }
    if (phase === "SUSTAINED") {
      if (!this.sustainStarted) {
        this.sustainStarted = true;
        this.nextDischargeTime = localTime + 0.12;
      }
      if (localTime >= this.nextDischargeTime && !this.freezeSetting) {
        const slot = this.findExpiredSlot(localTime, count);
        if (slot >= 0 && count > 0) {
          this.spawnArc(slot, localTime);
          dirty = true;
        }
        const frequency = Math.max(0.1, Number(c.groundArcDischargeFrequency) || 1);
        this.nextDischargeTime = localTime + 1 / frequency * (0.72 + hash(Number(c.randomSeed) || 0, Math.floor(localTime * frequency) + 910) * 0.56);
      }
      if (oldRestrike <= 0.55 && restrike > 0.55 && !this.freezeSetting) {
        this.applyRestrike(localTime, restrike, count);
        dirty = true;
      }
    }
    this.lastRestrike = restrike;
    if (dirty) this.markGeometryDirty();
    this.activeArcs = 0;
    this.activeBranches = 0;
    for (let i = 0; i < count; i++) if (localTime - this.slots[i].birth < this.slots[i].life && this.slots[i].life > 0) {
      this.activeArcs++;
      this.activeBranches += this.slots[i].branchCount;
    }
    const enabled = show && c.groundArcEnabled !== false && count > 0 && phase !== "IDLE" && phase !== "FINISHED";
    const endingFade = phase === "DISSIPATING" ? 1 - clamp01(phaseElapsed / Math.max(0.01, Number(c.groundArcEndingFadeDuration) || 0.2)) : 1;
    const opacity = Math.max(0, Number(c.groundArcOpacity) || 0) * (phase === "DISSIPATING" ? 1 : Math.max(0.15, intensity));
    const flowSpeed = Math.max(0, Number(c.groundArcFlowSpeed) || 0);
    const flicker = Math.max(0, Number(c.groundArcFlickerIntensity) || 0);
    const initialIntensity = Math.max(0, Number(c.groundArcInitialBurstIntensity) || 0);
    const restrikeStrength = Math.max(0, Number(c.groundArcRestrikeResponseStrength) || 0);
    [this.coreMaterial, this.sheathMaterial, this.glowMaterial].forEach((material) => {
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
    [this.coreMaterial, this.sheathMaterial, this.glowMaterial].forEach((material) => {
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
  setDiagnostic(mode = "production", temporary = false) {
    if (temporary) this.diagnosticOverride = mode;
    else if (mode !== this.diagnosticOverride) this.diagnosticOverride = null;
    if (mode === this.diagnosticMode) return;
    this.diagnosticMode = mode;
    for (const paths of this.pathDescriptors) for (const descriptor of paths) if (descriptor.active) {
      const count = (descriptor.segments + 1) * this.ringVertices;
      this.attributes.aEnabled.fill(mode !== "branches" || descriptor.branch >= 0 ? 1 : 0, descriptor.start, descriptor.start + count);
    }
    if (this.geometry) this.geometry.attributes.aEnabled.needsUpdate = true;
    this.showCore = mode !== "glow";
    this.showSheath = mode !== "core" && mode !== "glow" && mode !== "wireframe";
    this.showGlow = mode !== "core" && mode !== "wireframe";
    const wireframe = mode === "wireframe";
    if (this.coreMaterial.wireframe !== wireframe) {
      this.coreMaterial.wireframe = wireframe;
      this.coreMaterial.needsUpdate = true;
    }
    [this.sheathMaterial, this.glowMaterial].forEach((material) => {
      if (material.wireframe) {
        material.wireframe = false;
        material.needsUpdate = true;
      }
    });
  }
  applySettings(config) {
    this.config = config;
    const topologyKey = `${Math.max(4, Math.min(24, Math.floor(Number(config.groundArcMainSegments) || 8)))}:${Math.max(2, Math.min(12, Math.floor(Number(config.groundArcBranchSegments) || 4)))}:${Math.max(3, Math.min(8, Math.floor(Number(config.groundArcTubeSides) || 4)))}`;
    if (topologyKey !== this.topologyKey) this.rebuildGeometry(true);
    this.coreMaterial.uniforms.uColor.value.set(config.groundArcCoreColor);
    this.sheathMaterial.uniforms.uColor.value.set(config.groundArcCoreColor);
    this.glowMaterial.uniforms.uColor.value.set(config.groundArcGlowColor);
    this.coreMaterial.uniforms.uWidth.value = Math.max(0, Number(config.groundArcCoreThickness) || 0) * 0.5;
    this.sheathMaterial.uniforms.uWidth.value = Math.max(0, Number(config.groundArcSheathWidth) || 0) * 0.5;
    this.glowMaterial.uniforms.uWidth.value = Math.max(0, Number(config.groundArcGlowWidth) || 0) * 0.5;
    this.coreMaterial.uniforms.uBrightness.value = Math.max(0, Number(config.groundArcCoreBrightness) || 0);
    this.sheathMaterial.uniforms.uBrightness.value = Math.max(0, Number(config.groundArcSheathBrightness) || 0);
    this.glowMaterial.uniforms.uBrightness.value = Math.max(0, Number(config.groundArcGlowBrightness) || 0);
    this.coreMaterial.uniforms.uOpacity.value = this.sheathMaterial.uniforms.uOpacity.value = this.glowMaterial.uniforms.uOpacity.value = Math.max(0, Number(config.groundArcOpacity) || 0);
    this.setDiagnostic(this.diagnosticOverride || config.groundArcDiagnostic, Boolean(this.diagnosticOverride));
    let rebuilt = false;
    for (let i = 0; i < MAX_ARCS; i++) if (this.slots[i].life > 0 && this.lastTime - this.slots[i].birth < this.slots[i].life) {
      this.rebuildArc(i);
      rebuilt = true;
    }
    if (rebuilt) this.markGeometryDirty();
    this.updateRadiusDiagnostic();
    this.updateBounds();
    if (this.geometry && this.slots) this.update(this.lastRawTime, this.lastIntensity, config.visibility?.groundElectricity !== false && this.lastShow, this.lastPhase, this.lastPhaseElapsed, this.lastRestrikeValue);
  }
  reset() {
    for (let i = 0; i < MAX_ARCS; i++) this.clearArc(i);
    this.markGeometryDirty();
    this.initialBurstStarted = false;
    this.sustainStarted = false;
    this.nextDischargeTime = 0;
    this.lastRestrike = 0;
    this.activeArcs = 0;
    this.activeBranches = 0;
    this.frozenTimeTotal = 0;
    this.freezeStartedAt = null;
    this.freezeSetting = false;
    this.lastCount = 0;
    this.core.visible = false;
    this.sheath.visible = false;
    this.glow.visible = false;
    this.group.visible = false;
    this.radiusDiagnostic.visible = false;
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
};

// src/vfx/thunderbolt-vfx/runtime/particles/effects/thunderbolt/proceduralBeam.js
import * as THREE5 from "three";
var additive2 = THREE5.AdditiveBlending;
var clamp = (value, min, max) => Math.max(min, Math.min(max, value));
var clamp012 = (value) => clamp(value, 0, 1);
var number = (value, fallback) => Number.isFinite(Number(value)) ? Number(value) : fallback;
var hash2 = (seed, index) => {
  const value = Math.sin(seed * 12.9898 + index * 78.233) * 43758.5453;
  return value - Math.floor(value);
};
var smooth = (value) => value * value * (3 - 2 * value);
function valueNoise2D(x, y, seed = 0) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = smooth(x - x0), fy = smooth(y - y0);
  const a = hash2(seed, x0 * 374761393 + y0 * 668265263);
  const b = hash2(seed, (x0 + 1) * 374761393 + y0 * 668265263);
  const c = hash2(seed, x0 * 374761393 + (y0 + 1) * 668265263);
  const d = hash2(seed, (x0 + 1) * 374761393 + (y0 + 1) * 668265263);
  const lower = a + (b - a) * fx;
  const upper = c + (d - c) * fx;
  return (lower + (upper - lower) * fy) * 2 - 1;
}
function angularSpatialNoise2D(x, y, seed = 0) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = x - x0, fy = smooth(y - y0);
  const a = hash2(seed, x0 * 374761393 + y0 * 668265263);
  const b = hash2(seed, (x0 + 1) * 374761393 + y0 * 668265263);
  const c = hash2(seed, x0 * 374761393 + (y0 + 1) * 668265263);
  const d = hash2(seed, (x0 + 1) * 374761393 + (y0 + 1) * 668265263);
  const lower = a + (b - a) * fx;
  const upper = c + (d - c) * fx;
  return (lower + (upper - lower) * fy) * 2 - 1;
}
function color(value, fallback) {
  return new THREE5.Color(value || fallback);
}
var ProceduralLightningBeam = class {
  constructor(config) {
    this.config = config;
    this.maxSegments = clamp(Math.round(Number(config.proceduralBeamSegments) || 96), 8, 192);
    const primaryCount = clamp(Math.round(Number(config.proceduralPrimaryBranchCount) || 0), 0, 32);
    const secondaryCount = clamp(Math.round(Number(config.proceduralSecondaryBranchCount) || 0), 0, 64);
    const branchReserve = Math.max(0, number(config.proceduralRestrikeBranchBoost, 0.35));
    this.maxPrimaryBranches = Math.min(32, primaryCount + Math.ceil(primaryCount * branchReserve));
    this.maxSecondaryBranches = Math.min(64, secondaryCount + Math.ceil(secondaryCount * branchReserve));
    this.maxPrimarySteps = 20;
    this.maxSecondarySteps = 12;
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
    this.geometry = new THREE5.BufferGeometry();
    this.setGeometryAttributes(this.geometry);
    this.geometry.setIndex(indices);
    this.geometry.setDrawRange(0, this.quadCapacity * 6);
    this.material = new THREE5.ShaderMaterial({
      transparent: true,
      depthTest: true,
      depthWrite: false,
      extensions: { derivatives: true },
      blending: config.proceduralBlending === "normal" ? THREE5.NormalBlending : additive2,
      side: THREE5.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
        uOpacity: { value: 1 },
        uCoreColor: { value: color(config.proceduralCoreColor, "#ffffff") },
        uSheathColor: { value: color(config.proceduralSheathColor, "#709cff") },
        uGlowColor: { value: color(config.proceduralGlowColor, "#345cff") },
        uOuterGlowColor: { value: color(config.proceduralOuterGlowColor, "#4169df") },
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
        uBoltFade: { value: 1 },
        uBranchFade: { value: 1 },
        uGlowFade: { value: 1 },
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
        uEnergyConcentration: { value: config.proceduralEnergyConcentration ?? 0.45 },
        uEnergyBrightnessVariation: { value: config.proceduralEnergyBrightnessVariation ?? 0.35 },
        uEnergyWidthVariation: { value: config.proceduralEnergyWidthVariation ?? 0.2 },
        uEnergyGlowVariation: { value: config.proceduralEnergyGlowVariation ?? 0.3 },
        uRestrike: { value: 0 },
        uRestrikeWidthBoost: { value: config.proceduralRestrikeWidthBoost ?? 0.2 },
        uRestrikeBrightness: { value: config.proceduralRestrikeBrightness ?? 0.45 },
        uRestrikeBranchBoost: { value: config.proceduralRestrikeBranchBoost ?? 0.35 },
        uParentEnergyInfluence: { value: config.proceduralParentEnergyInfluence ?? 0.65 },
        uBranchRootBrightness: { value: config.proceduralBranchRootBrightness ?? 0.9 },
        uBranchRootWidthMultiplier: { value: config.proceduralBranchRootWidthMultiplier ?? 1 },
        uFrozen: { value: 0 },
        uDiagnostic: { value: 0 },
        uCoreVisible: { value: 1 },
        uSheathVisible: { value: 1 },
        uGlowVisible: { value: 1 },
        uPrimaryVisible: { value: 1 },
        uSecondaryVisible: { value: 1 }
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
    this.mesh = new THREE5.Mesh(this.geometry, this.material);
    this.mesh.name = "ThunderBoltProceduralBeam";
    this.mesh.frustumCulled = true;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    const markerCapacity = (this.maxPrimaryBranches + this.maxSecondaryBranches) * 2;
    this.markerPositions = new Float32Array(markerCapacity * 3);
    this.markerColors = new Float32Array(markerCapacity * 3);
    for (let i = 0; i < markerCapacity; i++) {
      const expected = i % 2 === 0;
      this.markerColors.set(expected ? [1, 0.72, 0.12] : [0.1, 0.9, 1], i * 3);
    }
    this.markerGeometry = new THREE5.BufferGeometry();
    this.markerGeometry.setAttribute("position", new THREE5.BufferAttribute(this.markerPositions, 3).setUsage(THREE5.DynamicDrawUsage));
    this.markerGeometry.setAttribute("color", new THREE5.BufferAttribute(this.markerColors, 3));
    this.markerGeometry.setDrawRange(0, 0);
    this.markerMaterial = new THREE5.PointsMaterial({ size: 0.12, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.95, depthTest: true, depthWrite: false, blending: additive2 });
    this.attachmentMarkers = new THREE5.Points(this.markerGeometry, this.markerMaterial);
    this.attachmentMarkers.name = "ThunderBoltBranchAttachmentDiagnostics";
    this.attachmentMarkers.visible = false;
    this.mesh.add(this.attachmentMarkers);
    this.previousPath = Array.from({ length: this.maxSegments + 1 }, () => new THREE5.Vector3());
    this.targetPath = Array.from({ length: this.maxSegments + 1 }, () => new THREE5.Vector3());
    this.currentPath = Array.from({ length: this.maxSegments + 1 }, () => new THREE5.Vector3());
    this.primary = Array.from({ length: this.maxPrimaryBranches }, () => ({}));
    this.secondary = Array.from({ length: this.maxSecondaryBranches }, () => ({}));
    this.tmpA = new THREE5.Vector3();
    this.tmpB = new THREE5.Vector3();
    this.tmpC = new THREE5.Vector3();
    this.tmpD = new THREE5.Vector3();
    this.tmpE = new THREE5.Vector3();
    this.tmpF = new THREE5.Vector3();
    this.edgeL0 = new THREE5.Vector3();
    this.edgeR0 = new THREE5.Vector3();
    this.edgeL1 = new THREE5.Vector3();
    this.edgeR1 = new THREE5.Vector3();
    this.quadL0 = new THREE5.Vector3();
    this.quadR0 = new THREE5.Vector3();
    this.quadL1 = new THREE5.Vector3();
    this.quadR1 = new THREE5.Vector3();
    this.branchTangentBefore = new THREE5.Vector3();
    this.branchTangentAfter = new THREE5.Vector3();
    this.branchDirectionScratch = new THREE5.Vector3();
    this.branchSideScratch = new THREE5.Vector3();
    this.branchReferenceScratch = new THREE5.Vector3();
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
    this.generatedShapeKey = "";
    this.branchSerial = 0;
    this.count = Math.round(config.proceduralBeamSegments);
    this.activePrimary = 0;
    this.activeSecondary = 0;
    this.basePrimaryCount = 0;
    this.visiblePrimary = 0;
    this.visibleSecondary = 0;
    this.orphanedSecondaryBranches = 0;
    this.maxBranchAttachmentError = 0;
    this.parentAttachmentScratch = new THREE5.Vector3();
    this.actualAttachmentScratch = new THREE5.Vector3();
    this.branchDirectionSignature = this.readBranchDirectionSignature(config);
    this.branchLayoutVersion = 0;
    this.uploadedBranchLayoutVersion = -1;
    this.lastBranchQuadCount = -1;
    this.updateBounds();
  }
  setGeometryAttributes(geometry) {
    const dynamic = (array, itemSize) => new THREE5.BufferAttribute(array, itemSize).setUsage(THREE5.DynamicDrawUsage);
    geometry.setAttribute("position", dynamic(this.positions, 3));
    geometry.setAttribute("aCenter", dynamic(this.centers, 3));
    geometry.setAttribute("aTangent", dynamic(this.tangents, 3));
    geometry.setAttribute("aSide", dynamic(this.sides, 1));
    geometry.setAttribute("aWidth", dynamic(this.widths, 1));
    geometry.setAttribute("uv", dynamic(this.uvs, 2));
    geometry.setAttribute("aKind", dynamic(this.kinds, 1));
    geometry.setAttribute("aLife", dynamic(this.lifetimes, 1));
    geometry.setAttribute("aLayer", dynamic(this.layers, 1));
    geometry.setAttribute("aEnergyOrigin", dynamic(this.energyOrigins, 1));
  }
  ensureCapacity(config, allowShrink = false) {
    const segments = clamp(Math.round(Number(config.proceduralBeamSegments) || 64), 8, 192);
    const primary = clamp(Math.round(Number(config.proceduralPrimaryBranchCount) || 0), 0, 32);
    const secondary = clamp(Math.round(Number(config.proceduralSecondaryBranchCount) || 0), 0, 64);
    const reserve = Math.max(0, number(config.proceduralRestrikeBranchBoost, 0.35));
    const primaryCapacity = Math.min(32, primary + Math.ceil(primary * reserve));
    const secondaryCapacity = Math.min(64, secondary + Math.ceil(secondary * reserve));
    const segmentChange = allowShrink ? segments !== this.maxSegments : segments > this.maxSegments;
    const primaryChange = allowShrink ? primaryCapacity !== this.maxPrimaryBranches : primaryCapacity > this.maxPrimaryBranches;
    const secondaryChange = allowShrink ? secondaryCapacity !== this.maxSecondaryBranches : secondaryCapacity > this.maxSecondaryBranches;
    if (!segmentChange && !primaryChange && !secondaryChange) return;
    const oldPath = [this.previousPath, this.targetPath, this.currentPath];
    const growVectors = (source) => Array.from({ length: Math.max(source.length, segments + 1) }, (_, index) => source[index] || new THREE5.Vector3());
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
    this.geometry = new THREE5.BufferGeometry();
    this.setGeometryAttributes(this.geometry);
    const indices = new Uint16Array(this.quadCapacity * 6);
    for (let quad = 0; quad < this.quadCapacity; quad++) {
      const v = quad * 4, index = quad * 6;
      indices.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], index);
    }
    this.geometry.setIndex(new THREE5.BufferAttribute(indices, 1));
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
      this.markerColors[i * 3] = expected ? 1 : 0.05;
      this.markerColors[i * 3 + 1] = expected ? 0.15 : 0.85;
      this.markerColors[i * 3 + 2] = expected ? 0.05 : 1;
    }
    this.markerGeometry = new THREE5.BufferGeometry();
    this.markerGeometry.setAttribute("position", new THREE5.BufferAttribute(this.markerPositions, 3).setUsage(THREE5.DynamicDrawUsage));
    this.markerGeometry.setAttribute("color", new THREE5.BufferAttribute(this.markerColors, 3));
    this.markerGeometry.setDrawRange(0, 0);
    oldMarkers.dispose();
    this.attachmentMarkers.geometry = this.markerGeometry;
    this.initialized = false;
    this.lastBranchQuadCount = -1;
    this.uploadedBranchLayoutVersion = -1;
    this.updateBounds();
  }
  updateBounds() {
    const height = Math.max(0.1, Number(this.config.proceduralBeamHeight ?? this.config.lightningHeight) || 12);
    const displacement = Math.max(0, Number(this.config.proceduralBeamDisplacement) || 0) * 2;
    const branchReach = height * Math.max(0, Number(this.config.proceduralBranchLength) || 1) * 0.45;
    const glow = Math.max(0.1, Number(this.config.proceduralGlowWidth) || 1);
    this.geometry.boundingSphere = new THREE5.Sphere(new THREE5.Vector3(0, height * 0.5, 0), height * 0.5 + displacement + branchReach + glow);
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
    const height = Math.max(0.1, Number(c.proceduralBeamHeight ?? c.lightningHeight) || 12);
    const largeStrength = Math.max(0, number(c.proceduralBeamDisplacement, 1.2));
    const largeFrequency = Math.max(0.1, number(c.proceduralLargeDisplacementFrequency, number(c.proceduralDisplacementFrequency, 1)));
    const mediumStrength = 0.18;
    const mediumFrequency = Math.max(0.1, number(c.proceduralMediumDisplacementFrequency, 4));
    const fineStrength = 0.025;
    const irregularity = clamp(number(c.proceduralBeamIrregularity, 0.75), 0, 1);
    let lastT = 0;
    for (let i = 0; i <= count; i++) {
      const baseT = i / count;
      let t = i === 0 ? 0 : i === count ? 1 : baseT + (hash2(seed, i + 91) - 0.5) * 0.55 / count;
      t = i === 0 ? 0 : i === count ? 1 : clamp(Math.max(lastT + 0.18 / count, t), 0, 1);
      lastT = t;
      const envelope = Math.sin(Math.PI * t);
      const featureStride = clamp(Math.round(18 / largeFrequency), 3, 20);
      const coarseIndex = Math.floor(i / featureStride);
      const rawMix = i % featureStride / featureStride;
      const coarseMix = rawMix;
      const coarseX = (1 - coarseMix) * hash2(seed, coarseIndex * 2 + 1) + coarseMix * hash2(seed, coarseIndex * 2 + 2) - 0.5;
      const coarseZ = (1 - coarseMix) * hash2(seed, coarseIndex * 2 + 31) + coarseMix * hash2(seed, coarseIndex * 2 + 32) - 0.5;
      const midX = Math.sin(t * mediumFrequency * 1.7 + seed * 0.17) * 0.1 + Math.sin(t * mediumFrequency * 3.1 - seed * 0.09) * 0.05;
      const midZ = Math.cos(t * mediumFrequency * 1.3 - seed * 0.11) * 0.1 + Math.sin(t * mediumFrequency * 3.8 + seed * 0.07) * 0.05;
      const fineX = (hash2(seed + 7, i * 3 + 3) - 0.5) * 0.04;
      const fineZ = (hash2(seed + 7, i * 3 + 4) - 0.5) * 0.04;
      const displacement = largeStrength * (0.65 + 0.35 * irregularity);
      this.targetPath[i].set(
        (coarseX * 0.72 * displacement + midX * mediumStrength + fineX * fineStrength) * envelope,
        height * (1 - t),
        (coarseZ * 0.72 * displacement + midZ * mediumStrength + fineZ * fineStrength) * envelope
      );
    }
    this.targetPath[0].set(0, height, 0);
    this.targetPath[count].set(0, 0, 0);
    this.count = count;
  }
  spawnBranch(branch, index, time, secondary = false) {
    const c = this.config;
    const candidates = secondary ? this.primary.slice(0, this.activePrimary).map((parent, parentIndex) => ({ parent, parentIndex })).filter(({ parent }) => parent.lifeFactor > 0.01 && parent.growth > 0.08 && !parent.retired) : [];
    if (secondary && !candidates.length) {
      branch.life = 0;
      branch.orphaned = true;
      return false;
    }
    const serial = this.branchSerial++;
    const seed = Number(c.randomSeed) + 193 * (secondary ? 7 : 3) + index * 17 + serial * 2.17;
    branch.branchId = serial + 1;
    branch.generation = (branch.generation ?? 0) + 1;
    branch.orphaned = false;
    branch.angle = hash2(seed, 2) * Math.PI * 2;
    const beamHeight = Math.max(0.1, Number(c.proceduralBeamHeight ?? c.lightningHeight) || 12);
    const branchLengthValue = Number(c.proceduralBranchLength ?? c.proceduralBranchLengthMultiplier);
    const branchLength = Number.isFinite(branchLengthValue) ? Math.max(0, branchLengthValue) : 1;
    const lengthVariation = clamp(number(c.proceduralBranchLengthVariation, 0.75), 0, 1);
    const lengthFactor = 1 - lengthVariation * 0.35 + hash2(seed, 3) * (0.7 + lengthVariation * 0.8);
    const prominent = !secondary && hash2(seed, 41) < clamp(number(c.proceduralProminentBranchProbability, 0.18), 0, 1);
    const prominence = prominent ? Math.max(1, number(c.proceduralProminentBranchLengthMultiplier, 1.35)) : 1;
    branch.length = (secondary ? 0.055 : 0.12) * beamHeight * Math.max(0.1, branchLength) * lengthFactor * prominence;
    const spreadValue = Number(c.proceduralBranchSpread);
    const spread = Number.isFinite(spreadValue) ? Math.max(0, spreadValue) : 1;
    branch.seed = seed;
    this.branchLayoutVersion++;
    branch.steps = secondary ? 8 + Math.floor(hash2(seed, 5) * 5) : 12 + Math.floor(hash2(seed, 5) * 9);
    if (!branch.path || branch.path.length !== branch.steps + 1) {
      branch.path = Array.from({ length: branch.steps + 1 }, () => new THREE5.Vector3());
      branch.staticSideOffsets = new Float32Array(branch.steps + 1);
      branch.staticShapeKey = "";
    }
    const minLife = Math.max(0.01, Number(c.proceduralBranchLifetimeMin) || 0.05);
    const maxLife = Math.max(minLife, Number(c.proceduralBranchLifetimeMax) || 0.25);
    branch.life = minLife + hash2(seed, 6) * (maxLife - minLife);
    branch.growthDuration = Math.max(1e-3, Number(secondary ? c.proceduralSecondaryGrowthDuration : c.proceduralPrimaryGrowthDuration) || (secondary ? 0.025 : 0.045));
    branch.growth = 0;
    branch.lifeFactor = 0;
    branch.parentLifeFactor = 1;
    branch.birth = time;
    branch.lastSpawn = time;
    if (secondary) {
      const selected = candidates[Math.floor(hash2(seed, 8) * candidates.length) % candidates.length];
      const parent = selected.parent;
      branch.parent = selected.parentIndex;
      branch.parentBranchId = parent.branchId;
      branch.parentGeneration = parent.generation;
      branch.parentT = 0.24 + hash2(seed, 12) * 0.52;
      branch.attachT = branch.parentT;
      branch.energyOrigin = clamp(parent.energyOrigin + branch.parentT * 0.12, 0, 1);
    } else {
      branch.parent = -1;
      branch.parentBranchId = null;
      branch.parentGeneration = null;
      const baseSlots = Math.max(1, this.basePrimaryCount);
      const extraSlots = Math.max(1, this.activePrimary - this.basePrimaryCount);
      let distributedIndex;
      if (index < this.basePrimaryCount) {
        distributedIndex = (index + hash2(seed, 1) * 0.75) / baseSlots;
      } else {
        const extraIndex = index - this.basePrimaryCount;
        const stagger = extraSlots > 0 ? (extraIndex + 0.5) / extraSlots : 0.5;
        distributedIndex = (stagger + 0.5 / baseSlots + (hash2(seed, 1) - 0.5) * 0.5 / extraSlots) % 1;
      }
      branch.attachT = 0.08 + distributedIndex * 0.84;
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
    const bias = clamp(number(secondary ? c.proceduralSecondaryDownwardBias : c.proceduralPrimaryDownwardBias, secondary ? 0.9 : 0.85), 0, 1);
    const minAngle = clamp(number(c.proceduralBranchMinAngle, 15), 0, 89) * Math.PI / 180;
    const maxAngle = clamp(number(c.proceduralBranchMaxAngle, 55), minAngle * 180 / Math.PI, 89) * Math.PI / 180;
    const freeAngle = Math.acos(1 - 2 * hash2(branch.seed, 9));
    let theta = freeAngle * (1 - bias) + (minAngle + (maxAngle - minAngle) * hash2(branch.seed, 10)) * bias;
    if (hash2(branch.seed, 11) < clamp(number(c.proceduralUpwardProbability, 0.03), 0, 1)) theta = Math.PI - theta;
    const direction = new THREE5.Vector3(Math.sin(theta) * Math.cos(branch.angle), -Math.cos(theta), Math.sin(theta) * Math.sin(branch.angle));
    if (secondary && this.activePrimary > 0) {
      const parentDirection = this.getValidParent(branch)?.direction || [0, -1, 0];
      direction.lerp(new THREE5.Vector3(...parentDirection), clamp(number(c.proceduralSecondaryParentInfluence, 0.65), 0, 1));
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
  samplePathNormalized(t, out) {
    return this.samplePath(clamp(t, 0, 1) * this.count, out);
  }
  getValidParent(branch) {
    const parent = this.primary[branch.parent];
    return parent && parent.branchId === branch.parentBranchId && parent.generation === branch.parentGeneration && parent.lifeFactor > 1e-3 && !parent.retired ? parent : null;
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
      if (!parent) {
        branch.orphaned = true;
        branch.lifeFactor = 0;
        return;
      }
      root = this.sampleBranch(parent, branch.parentT, this.tmpA);
      tangent = this.branchTangent(parent, branch.parentT, false, this.tmpB);
    } else {
      root = this.samplePathNormalized(branch.attachT, this.tmpA);
      const before = this.samplePathNormalized(Math.max(0, branch.attachT - 0.01), this.tmpB);
      const after = this.samplePathNormalized(Math.min(1, branch.attachT + 0.01), this.tmpC);
      tangent = this.tmpB.subVectors(after, before).normalize();
    }
    const direction = this.tmpD.set(...branch.direction || [0, -1, 0]);
    const follow = secondary ? clamp(number(this.config.proceduralSecondaryParentInfluence, 0.65), 0, 1) : 0.16;
    direction.lerp(tangent, follow).normalize();
    const reference = Math.abs(direction.y) < 0.92 ? this.branchReferenceScratch.set(0, 1, 0) : this.branchReferenceScratch.set(1, 0, 0);
    const side = this.branchSideScratch.crossVectors(direction, reference).normalize();
    const normal = this.tmpE.crossVectors(direction, side).normalize();
    const irregularity = clamp(number(this.config.proceduralBranchIrregularity, 0.8), 0, 2);
    const motion = Math.max(0, number(this.config.proceduralBranchMotionStrength, 0.25));
    const speed = Math.max(0, number(this.config.proceduralBranchMotionSpeed, 5));
    const tip = clamp(number(this.config.proceduralBranchTipTurbulence, 0.65), 0.05, 2);
    const staticShapeKey = `${branch.seed}|${branch.steps}|${branch.length}|${irregularity}`;
    if (!branch.staticSideOffsets || branch.staticSideOffsets.length !== branch.path.length || branch.staticShapeKey !== staticShapeKey) {
      branch.staticSideOffsets = new Float32Array(branch.path.length);
      for (let i = 0; i < branch.path.length; i++) {
        const t = i / (branch.path.length - 1);
        branch.staticSideOffsets[i] = (valueNoise2D(t * 5.2, branch.seed * 0.013, branch.seed) * 0.13 + valueNoise2D(t * 13.4, branch.seed * 0.021, branch.seed + 3) * 0.055) * branch.length * irregularity;
      }
      branch.staticShapeKey = staticShapeKey;
    }
    for (let i = 0; i < branch.path.length; i++) {
      const t = i / (branch.path.length - 1);
      const envelope = Math.pow(t, tip);
      const restrikeMotion = 1 + this.restrikeAmount * Math.max(0, number(this.config.proceduralRestrikeTurbulenceBoost, 0.3));
      const movingSide = (valueNoise2D(t * 6.2 - time * speed, time * speed * 0.31 + branch.seed * 0.01, branch.seed + 7) * 0.72 + valueNoise2D(t * 12.5 - time * speed * 1.6, time * speed * 0.19 + branch.seed * 0.017, branch.seed + 13) * 0.28) * motion * restrikeMotion * branch.length * 0.19;
      const movingNormal = valueNoise2D(t * 8.1 - time * speed * 1.2, time * speed * 0.27 + branch.seed * 0.011, branch.seed + 23) * motion * restrikeMotion * branch.length * 0.1;
      const point = branch.path[i].copy(root).addScaledVector(direction, branch.length * t);
      point.addScaledVector(side, (branch.staticSideOffsets[i] + movingSide) * envelope);
      point.addScaledVector(normal, movingNormal * envelope);
      point.y = Math.max(0, point.y);
    }
    branch.directionCurrent = direction.toArray();
    branch.energyOrigin = secondary ? clamp(this.primary[branch.parent].energyOrigin + branch.parentT * 0.12, 0, 1) : branch.attachT;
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
    const halfWidth0 = Math.max(1e-3, fullWidth * 0.5);
    const halfWidth1 = Math.max(1e-3, width1 * 0.5);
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
    if (out.lengthSq() < 1e-8) out.set(...branch.direction || [0, -1, 0]);
    return out.normalize();
  }
  writeRibbonQuad(quad, p0Left, p0Right, p1Left, p1Right, kind, life, along0, along1, layer = 0, tangent0 = null, tangent1 = null) {
    const vertex = quad * 4;
    const c0x = (p0Left.x + p0Right.x) * 0.5, c0y = (p0Left.y + p0Right.y) * 0.5, c0z = (p0Left.z + p0Right.z) * 0.5;
    const c1x = (p1Left.x + p1Right.x) * 0.5, c1y = (p1Left.y + p1Right.y) * 0.5, c1z = (p1Left.z + p1Right.z) * 0.5;
    const tangentLength = Math.hypot(c1x - c0x, c1y - c0y, c1z - c0z) || 1;
    const tangentX = (c1x - c0x) / tangentLength, tangentY = (c1y - c0y) / tangentLength, tangentZ = (c1z - c0z) / tangentLength;
    const width0 = Math.hypot(p0Left.x - p0Right.x, p0Left.y - p0Right.y, p0Left.z - p0Right.z) * 0.5;
    const width1 = Math.hypot(p1Left.x - p1Right.x, p1Left.y - p1Right.y, p1Left.z - p1Right.z) * 0.5;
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
    tx /= tangentLength;
    ty /= tangentLength;
    tz /= tangentLength;
    const referenceX = Math.abs(ty) < 0.95 ? 0 : 1;
    const referenceY = Math.abs(ty) < 0.95 ? 1 : 0;
    const referenceZ = 0;
    let sideX = referenceY * tz - referenceZ * ty;
    let sideY = referenceZ * tx - referenceX * tz;
    let sideZ = referenceX * ty - referenceY * tx;
    const sideLength = Math.hypot(sideX, sideY, sideZ) || 1;
    sideX /= sideLength;
    sideY /= sideLength;
    sideZ /= sideLength;
    const c = this.config;
    const minWidth = Math.max(0.05, Number(c.proceduralMinimumThickness) || 0.55);
    const maxWidth = Math.max(minWidth, Number(c.proceduralMaximumThickness) || 1.25);
    const variation = clamp(Number(c.proceduralThicknessVariation ?? c.proceduralWidthVariation) || 0, 0, 1);
    const noise = 0.5 + 0.5 * Math.sin(index * 0.12 + Number(c.randomSeed) * 0.19);
    const fineNoise = 0.5 + 0.5 * Math.sin(index * 0.31 + Number(c.randomSeed) * 0.71);
    const widthNoise = noise * (1 - variation) + fineNoise * variation;
    const width = minWidth + (maxWidth - minWidth) * widthNoise;
    const half = Math.max(1e-3, width * 0.5);
    out.set(p.x + sideX * half * side, p.y + sideY * half * side, p.z + sideZ * half * side);
  }
  smoothedPathPoint(index, out) {
    const i = clamp(Math.floor(index), 0, this.count);
    if (i <= 0 || i >= this.count) return out.copy(this.currentPath[i]);
    return out.copy(this.currentPath[i - 1]).multiplyScalar(0.2).addScaledVector(this.currentPath[i], 0.6).addScaledVector(this.currentPath[i + 1], 0.2);
  }
  updateGeometry(time, intensity, progress, allowBranchRegeneration = false, writeVisual = true) {
    const profiling = globalThis.__particlePreviewPerformanceEnabled === true;
    const geometryStart = profiling ? performance.now() : 0;
    this.lastGeometryUpdateMs = 0;
    if (this.frozen) return;
    const c = this.config;
    const activeSegments = Math.max(1, Math.ceil(this.count * clamp012(progress)));
    const now = this.animationClock;
    const branchesEnabled = c.proceduralBranchEnabled !== false;
    const basePrimary = branchesEnabled ? clamp(Math.round(Number(c.proceduralPrimaryBranchCount) || 0), 0, this.maxPrimaryBranches) : 0;
    const baseSecondary = branchesEnabled && basePrimary > 0 ? clamp(Math.round(Number(c.proceduralSecondaryBranchCount) || 0), 0, this.maxSecondaryBranches) : 0;
    const primaryReserve = Math.min(this.maxPrimaryBranches - basePrimary, Math.ceil(basePrimary * Math.max(0, number(c.proceduralRestrikeBranchBoost, 0.35))));
    const secondaryReserve = Math.min(this.maxSecondaryBranches - baseSecondary, Math.ceil(baseSecondary * Math.max(0, number(c.proceduralRestrikeBranchBoost, 0.35))));
    this.activePrimary = basePrimary + primaryReserve;
    this.activeSecondary = baseSecondary + secondaryReserve;
    this.basePrimaryCount = basePrimary;
    this.visiblePrimary = 0;
    this.visibleSecondary = 0;
    this.orphanedSecondaryBranches = 0;
    this.maxBranchAttachmentError = 0;
    const branchInterval = 1 / Math.max(0.1, Number(c.proceduralBranchRegenerationFrequency) || 5);
    for (let i = 0; i < this.activePrimary; i++) {
      const branch = this.primary[i];
      const extra = i >= basePrimary;
      const extraRequestedCount = Math.ceil(basePrimary * Math.max(0, number(c.proceduralRestrikeBranchBoost, 0.35)) * this.restrikeAmount);
      const extraRequested = !extra || this.restrikeAmount > 0.08 && i < basePrimary + extraRequestedCount;
      const first = branch.branchId == null;
      const replacementDue = allowBranchRegeneration && (!extra || this.restrikeAmount > 0.08) && branch.retired && this.clockAdvanced && now - (branch.lastSpawn ?? -Infinity) >= branchInterval;
      if (!extraRequested && first) continue;
      if (first || replacementDue) this.spawnBranch(branch, i, now, false);
      if (!branch.branchId) continue;
      const age = clamp012((now - branch.birth) / Math.max(0.01, branch.life));
      branch.growth = this.frozen ? branch.frozenGrowth ?? branch.growth ?? 0 : clamp012((now - branch.birth) / Math.max(1e-3, branch.growthDuration || 0.045));
      branch.lifeFactor = this.frozen ? branch.frozenLife ?? 0 : Math.min(1, age * 8) * Math.min(1, (1 - age) * 8);
      branch.retired = this.frozen ? branch.retired : age >= 1;
      branch.origin = Math.round(clamp(branch.attachT, 0, 1) * this.count);
      if (writeVisual) this.buildBranchPath(branch, false, now);
      if (branch.lifeFactor > 0.01 && branch.growth > 0) this.visiblePrimary++;
      if (writeVisual) {
        const expected = this.samplePathNormalized(branch.attachT, this.parentAttachmentScratch);
        const actual = this.sampleBranch(branch, 0, this.actualAttachmentScratch);
        this.maxBranchAttachmentError = Math.max(this.maxBranchAttachmentError, expected.distanceTo(actual));
      }
    }
    for (let i = 0; i < this.activeSecondary; i++) {
      const branch = this.secondary[i];
      const extra = i >= baseSecondary;
      const extraRequestedCount = Math.ceil(baseSecondary * Math.max(0, number(c.proceduralRestrikeBranchBoost, 0.35)) * this.restrikeAmount);
      const extraRequested = !extra || this.restrikeAmount > 0.08 && i < baseSecondary + extraRequestedCount;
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
      const replacementDue = allowBranchRegeneration && (!extra || this.restrikeAmount > 0.08) && !first && this.clockAdvanced && (branch.orphaned || branch.retired && now - (branch.lastSpawn ?? -Infinity) >= branchInterval);
      if (!extraRequested && first) continue;
      if (!extraRequested && branch.retired) continue;
      if (first || replacementDue) {
        if (this.spawnBranch(branch, i, now, true)) parent = this.getValidParent(branch);
      }
      parent = this.getValidParent(branch);
      if (!branch.branchId || !parent) {
        branch.lifeFactor = 0;
        if (branch.branchId != null && branch.orphaned) this.orphanedSecondaryBranches++;
        continue;
      }
      const age = clamp012((now - branch.birth) / Math.max(0.01, branch.life));
      branch.growth = this.frozen ? branch.frozenGrowth ?? branch.growth ?? 0 : clamp012((now - branch.birth) / Math.max(1e-3, branch.growthDuration || 0.025));
      branch.retired = this.frozen ? branch.retired : age >= 1;
      const parentReach = clamp((parent.growth - branch.parentT) / 0.08, 0, 1);
      branch.parentLifeFactor = parent.lifeFactor * parentReach;
      const ownLife = this.frozen ? branch.frozenLife ?? 0 : Math.min(1, age * 9) * Math.min(1, (1 - age) * 9);
      branch.lifeFactor = this.frozen ? ownLife : ownLife * branch.parentLifeFactor * (Number.isFinite(Number(c.proceduralSecondaryIntensity)) ? Math.max(0, Number(c.proceduralSecondaryIntensity)) : 0.8);
      if (writeVisual) this.buildBranchPath(branch, true, now);
      if (branch.lifeFactor > 0.01 && branch.growth > 0) this.visibleSecondary++;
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
    const putMarker = (point) => {
      const offset = markerCount++ * 3;
      this.markerPositions[offset] = point.x;
      this.markerPositions[offset + 1] = point.y;
      this.markerPositions[offset + 2] = point.z;
    };
    if (branchesEnabled && c.proceduralDiagnostic === "branchAttachments") {
      for (let i = 0; i < this.activePrimary; i++) {
        const branch = this.primary[i];
        if (!branch.branchId || branch.lifeFactor <= 1e-3) continue;
        putMarker(this.samplePathNormalized(branch.attachT, this.tmpA));
        putMarker(this.sampleBranch(branch, 0, this.tmpB));
      }
      for (let i = 0; i < this.activeSecondary; i++) {
        const branch = this.secondary[i], parent = this.getValidParent(branch);
        if (!parent || branch.lifeFactor <= 1e-3) continue;
        putMarker(this.sampleBranch(parent, branch.parentT, this.tmpA));
        putMarker(this.sampleSecondary(branch, 0, this.tmpB));
      }
    }
    this.attachmentMarkers.visible = c.proceduralDiagnostic === "branchAttachments";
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
    const glowWidth = Math.max(0.01, Number(c.proceduralGlowWidth) || 1);
    for (let i = 0; i < this.count; i++) {
      const visible = i < activeSegments ? 1 : 0;
      this.smoothedPathPoint(i, this.tmpA);
      this.smoothedPathPoint(i + 1, this.tmpB);
      this.smoothedTangentAt(i, this.tmpC);
      this.smoothedTangentAt(i + 1, this.tmpD);
      this.writeCenterQuad(quad++, this.tmpA, this.tmpB, glowWidth, 0, visible, i / this.count, (i + 1) / this.count, 1, this.tmpC, this.tmpD);
    }
    const mainQuads = quad;
    const primaryThickness = Math.max(1e-3, Number(c.proceduralPrimaryBranchThickness ?? c.proceduralBranchThickness ?? c.proceduralBranchWidthMultiplier) || 0.3);
    const secondaryThickness = Math.max(1e-3, Number(c.proceduralSecondaryBranchThickness) || primaryThickness * 0.45);
    const taper = Math.max(0, Number(c.proceduralBranchThicknessTaper) || 1);
    for (let i = 0; i < this.activePrimary; i++) {
      const branch = this.primary[i];
      const growth = clamp012(branch.growth ?? 0), life = branch.lifeFactor ?? 0;
      if (!branch.branchId || branch.origin >= activeSegments || life <= 1e-3 || growth <= 1e-3) continue;
      for (let s = 0; s < branch.steps; s++) {
        const t0 = s / branch.steps, t1 = Math.min((s + 1) / branch.steps, growth);
        if (t0 >= growth) break;
        this.sampleBranch(branch, t0, this.tmpA);
        this.sampleBranch(branch, t1, this.tmpB);
        this.branchTangent(branch, t0, false, this.tmpE);
        this.branchTangent(branch, t1, false, this.tmpF);
        const width0 = primaryThickness * Math.pow(Math.max(0.02, 1 - t0), taper);
        const width1 = primaryThickness * Math.pow(Math.max(0.02, 1 - t1), taper);
        this.writeCenterQuad(quad++, this.tmpA, this.tmpB, width0, 1, life, t0, t1, 0, this.tmpE, this.tmpF, width1, branch.energyOrigin);
      }
    }
    const primaryQuads = quad - mainQuads;
    for (let i = 0; i < this.activeSecondary; i++) {
      const branch = this.secondary[i];
      const growth = clamp012(branch.growth ?? 0), life = branch.lifeFactor ?? 0;
      if (!branch.branchId || !this.getValidParent(branch) || life <= 1e-3 || growth <= 1e-3) continue;
      for (let s = 0; s < branch.steps; s++) {
        const t0 = s / branch.steps, t1 = Math.min((s + 1) / branch.steps, growth);
        if (t0 >= growth) break;
        this.sampleSecondary(branch, t0, this.tmpA);
        this.sampleSecondary(branch, t1, this.tmpB);
        this.branchTangent(branch, t0, true, this.tmpE);
        this.branchTangent(branch, t1, true, this.tmpF);
        const width0 = secondaryThickness * Math.pow(Math.max(0.02, 1 - t0), taper);
        const width1 = secondaryThickness * Math.pow(Math.max(0.02, 1 - t1), taper);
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
    const electricalTurbulence = Math.max(0, number(c.proceduralElectricalTurbulence, 1)) * (1 + this.restrikeAmount * Math.max(0, number(c.proceduralRestrikeTurbulenceBoost, 0.3)));
    const flowSpeed = Math.max(0, number(c.proceduralFlowSpeed, 3)) * movement;
    const largeStrength = Math.max(0, number(c.proceduralLargeDisplacementStrength, 0.45));
    const largeFrequency = Math.max(0.1, number(c.proceduralLargeDisplacementFrequency, number(c.proceduralDisplacementFrequency, 1)));
    const largeSpeed = Math.max(0, number(c.proceduralLargeDisplacementSpeed, 1.2));
    const evolutionFrequency = Math.max(0.1, number(c.proceduralChannelRefreshFrequency, 10)) * 0.1;
    const mediumStrength = Math.max(0, number(c.proceduralMediumDisplacementStrength, 0.65));
    const mediumFrequency = Math.max(0.1, number(c.proceduralMediumDisplacementFrequency, 4));
    const mediumSpeed = Math.max(0, number(c.proceduralMediumDisplacementSpeed, 3));
    const fine = Math.max(0, number(c.proceduralFineDisplacement, 0.12));
    const fineFrequency = Math.max(0.1, number(c.proceduralFineDisplacementFrequency, 18));
    const fineSpeed = Math.max(0, number(c.proceduralFineDisplacementSpeed, 8));
    const irregularity = clamp(number(c.proceduralBeamIrregularity, 0.75), 0, 1);
    const seed = Number(c.randomSeed) || 0;
    const height = Math.max(0.1, Number(c.proceduralBeamHeight ?? c.lightningHeight) || 12);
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
        const mediumZ = angularSpatialNoise2D(normalized * mediumFrequency * 1.13 - visualTime * flowSpeed * 0.87, mediumTime + 9.1, seed + 401);
        const fineTime = visualTime * fineSpeed;
        const fineX = angularSpatialNoise2D(normalized * fineFrequency - visualTime * flowSpeed * 1.9, fineTime, seed + 503);
        const fineZ = angularSpatialNoise2D(normalized * fineFrequency * 1.07 - visualTime * flowSpeed * 2.2, fineTime + 5.7, seed + 601);
        const strengthScale = electricalTurbulence * (0.78 + irregularity * 0.44);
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
    this.restrikeAmount = clamp012(restrikeAmount);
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
      this.generatedShapeKey = [this.count, Number(c.proceduralBeamHeight ?? c.lightningHeight), c.randomSeed, c.proceduralBeamDisplacement, c.proceduralBeamIrregularity].join("|");
      this.lastRefresh = this.pathClock;
      this.transition = 1;
      this.currentPath.forEach((point, index) => point.copy(this.targetPath[index]));
      this.initialized = true;
    }
    this.updateAnimatedPath();
    this.generatedCount = this.count;
    this.generatedHeight = Math.max(0.1, Number(c.proceduralBeamHeight ?? c.lightningHeight) || 12);
    this.material.uniforms.uTime.value = this.animationClock;
    this.material.uniforms.uIntensity.value = intensity;
    this.material.uniforms.uRestrike.value = this.restrikeAmount;
    this.material.uniforms.uOpacity.value = Number(c.proceduralOverallOpacity ?? 1) * Number(c.lightningOpacity ?? 1) * Number(c.opacity ?? 1);
    this.mesh.visible = c.lightningRenderMode === "procedural" && c.proceduralBeamVisible !== false && c.visibility.mainLightning !== false && intensity > 2e-3;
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
      this.primary.forEach((branch) => {
        if (branch.life > 0) this.updateBranchDirection(branch, false);
      });
      this.secondary.forEach((branch) => {
        if (branch.life > 0) this.updateBranchDirection(branch, true);
      });
    }
    const nextHeight = Number(config.proceduralBeamHeight ?? config.lightningHeight);
    const nextCount = clamp(Math.round(Number(config.proceduralBeamSegments) || 64), 8, this.maxSegments);
    const shapeKey = [nextCount, nextHeight, config.randomSeed, config.proceduralBeamDisplacement, config.proceduralBeamIrregularity].join("|");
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
    u.uSecondaryBranchBrightness.value = config.proceduralSecondaryBranchBrightness ?? (Number(config.proceduralBranchBrightness) || 1) * 0.4;
    u.uPrimaryGlowIntensity.value = config.proceduralPrimaryGlowIntensity ?? 1;
    u.uSecondaryGlowIntensity.value = config.proceduralSecondaryGlowIntensity ?? 0.5;
    u.uPrimaryGlowWidth.value = config.proceduralPrimaryGlowWidth ?? 0.22;
    u.uSecondaryGlowWidth.value = config.proceduralSecondaryGlowWidth ?? 0.1;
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
    u.uEnergyConcentration.value = config.proceduralEnergyConcentration ?? 0.45;
    u.uEnergyBrightnessVariation.value = config.proceduralEnergyBrightnessVariation ?? 0.35;
    u.uEnergyWidthVariation.value = config.proceduralEnergyWidthVariation ?? 0.2;
    u.uEnergyGlowVariation.value = config.proceduralEnergyGlowVariation ?? 0.3;
    u.uRestrikeWidthBoost.value = config.proceduralRestrikeWidthBoost ?? 0.2;
    u.uRestrikeBrightness.value = config.proceduralRestrikeBrightness ?? 0.45;
    u.uRestrikeBranchBoost.value = config.proceduralRestrikeBranchBoost ?? 0.35;
    u.uParentEnergyInfluence.value = config.proceduralParentEnergyInfluence ?? 0.65;
    u.uBranchRootBrightness.value = config.proceduralBranchRootBrightness ?? 0.9;
    u.uBranchRootWidthMultiplier.value = config.proceduralBranchRootWidthMultiplier ?? 1;
    u.uFrozen.value = this.frozen ? 1 : 0;
    const diagnostic = { production: 0, core: 1, sheath: 2, glow: 3, channel: 4, branches: 5, wireframe: 6, rgb: 7, alpha: 8, transverseUV: 9, mainOnly: 10, primaryOnly: 11, secondaryOnly: 12, complete: 13, branchAttachments: 14, energy: 15, frozen: 16 }[config.proceduralDiagnostic] ?? 0;
    u.uDiagnostic.value = diagnostic;
    this.material.wireframe = config.proceduralDiagnostic === "wireframe";
    this.material.blending = config.proceduralBlending === "normal" ? THREE5.NormalBlending : additive2;
    this.material.needsUpdate = true;
    u.uCoreVisible.value = config.proceduralCoreVisible === false ? 0 : 1;
    u.uSheathVisible.value = config.proceduralSheathVisible === false ? 0 : 1;
    u.uGlowVisible.value = config.proceduralGlowVisible === false ? 0 : 1;
    u.uPrimaryVisible.value = config.proceduralPrimaryVisible === false || config.visibility?.branches === false ? 0 : 1;
    u.uSecondaryVisible.value = config.proceduralSecondaryVisible === false || config.visibility?.branches === false || config.visibility?.subBranches === false ? 0 : 1;
    u.uOpacity.value = Number(config.proceduralOverallOpacity ?? 1) * Number(config.lightningOpacity ?? 1) * Number(config.opacity ?? 1);
    this.mesh.visible = config.lightningRenderMode === "procedural" && config.proceduralBeamVisible !== false && config.visibility.mainLightning !== false;
    if (this.initialized && config.lightningRenderMode === "procedural") {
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
    this.frozenPath = this.currentPath.map((point) => point.clone());
    const snapshot = (list) => list.map((branch) => {
      const copy = { ...branch };
      copy.frozenLife = copy.lifeFactor ?? 0;
      copy.frozenGrowth = copy.growth ?? 0;
      copy.path = copy.path?.map((point) => point.clone());
      return copy;
    });
    this.frozenPrimary = snapshot(this.primary);
    this.frozenSecondary = snapshot(this.secondary);
    this.fade = 1;
    this.updateGeometry(this.lastTime, this.lastIntensity, this.lastProgress);
  }
  setFade(value) {
    this.fade = clamp012(value);
    this.material.uniforms.uBoltFade.value = this.fade;
    this.material.uniforms.uBranchFade.value = this.fade;
    this.material.uniforms.uGlowFade.value = this.fade;
  }
  setEndingFades({ bolt = 1, branches = 1, glow = 1 } = {}) {
    this.material.uniforms.uBoltFade.value = clamp012(bolt);
    this.material.uniforms.uBranchFade.value = clamp012(branches);
    this.material.uniforms.uGlowFade.value = clamp012(glow);
    this.fade = Math.min(clamp012(bolt), clamp012(branches), clamp012(glow));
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
    this.generatedShapeKey = "";
    this.activePrimary = 0;
    this.activeSecondary = 0;
    this.visiblePrimary = 0;
    this.visibleSecondary = 0;
    this.orphanedSecondaryBranches = 0;
    this.maxBranchAttachmentError = 0;
    const resetBranch = (branch) => {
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
      branch.frozenLife = void 0;
      branch.frozenGrowth = void 0;
      branch.staticShapeKey = "";
    };
    this.primary.forEach(resetBranch);
    this.secondary.forEach(resetBranch);
    this.currentPath.forEach((point) => point.set(0, 0, 0));
    this.previousPath.forEach((point) => point.set(0, 0, 0));
    this.targetPath.forEach((point) => point.set(0, 0, 0));
    this.lifetimes.fill(0);
    this.markerGeometry.setDrawRange(0, 0);
    this.geometry.attributes.aLife.needsUpdate = true;
  }
  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
};

// src/vfx/thunderbolt-vfx/runtime/particles/effects/thunderbolt/sparks.js
import * as THREE6 from "three";
var seededValue = (seed, index) => {
  const value = Math.sin(seed * 12.9898 + index * 78.233) * 43758.5453;
  return value - Math.floor(value);
};
var ThunderBoltSparks = class {
  constructor(config) {
    this.config = config;
    this.capacity = Math.max(1, Math.floor(Number(config.sparkCount) || 0));
    this.randomSeed = Number(config.randomSeed) + 719;
    this.positions = new Float32Array(this.capacity * 3);
    this.sizes = new Float32Array(this.capacity);
    this.alpha = new Float32Array(this.capacity);
    this.seeds = new Float32Array(this.capacity * 6);
    for (let i = 0; i < this.capacity * 6; i++) this.seeds[i] = seededValue(this.randomSeed, i);
    const geometry = new THREE6.BufferGeometry();
    geometry.setAttribute("position", new THREE6.BufferAttribute(this.positions, 3).setUsage(THREE6.DynamicDrawUsage));
    geometry.setAttribute("aSize", new THREE6.BufferAttribute(this.sizes, 1).setUsage(THREE6.DynamicDrawUsage));
    geometry.setAttribute("aAlpha", new THREE6.BufferAttribute(this.alpha, 1).setUsage(THREE6.DynamicDrawUsage));
    geometry.setDrawRange(0, 0);
    this.geometry = geometry;
    this.material = new THREE6.ShaderMaterial({
      transparent: true,
      depthTest: true,
      depthWrite: false,
      blending: THREE6.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE6.Color("#aab7ff") },
        uBrightness: { value: config.sparkBrightness },
        uOpacity: { value: config.sparkOpacity },
        uStretch: { value: config.sparkStretch }
      },
      vertexShader: "attribute float aSize;attribute float aAlpha;uniform float uStretch;varying float vAlpha;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=aSize*(240.0/(-mv.z))*mix(1.,uStretch,aAlpha);vAlpha=aAlpha;gl_Position=projectionMatrix*mv;}",
      fragmentShader: "uniform vec3 uColor;uniform float uBrightness;uniform float uOpacity;varying float vAlpha;void main(){vec2 q=gl_PointCoord-.5;float a=smoothstep(.5,.12,length(q));if(a<.01)discard;gl_FragColor=vec4(uColor*uBrightness,a*vAlpha*uOpacity);}"
    });
    this.points = new THREE6.Points(geometry, this.material);
    this.points.frustumCulled = true;
    this.activeCount = 0;
    this.endingTime = null;
    this.endingAges = null;
    this.updateBounds();
  }
  ensureCapacity(required, allowShrink = false) {
    const count = Math.max(0, Math.floor(Number(required) || 0));
    if (!allowShrink && count <= this.capacity || allowShrink && count === this.capacity) return;
    const nextCapacity = Math.max(1, count);
    const oldPositions = this.positions, oldSizes = this.sizes, oldAlpha = this.alpha;
    const oldSeeds = this.seeds;
    this.capacity = nextCapacity;
    this.positions = new Float32Array(nextCapacity * 3);
    this.sizes = new Float32Array(nextCapacity);
    this.alpha = new Float32Array(nextCapacity);
    this.seeds = new Float32Array(nextCapacity * 6);
    if (!allowShrink) {
      this.positions.set(oldPositions);
      this.sizes.set(oldSizes);
      this.alpha.set(oldAlpha);
      this.seeds.set(oldSeeds);
    }
    for (let i = 0; i < this.seeds.length; i++) this.seeds[i] = seededValue(this.randomSeed, i);
    this.geometry.setAttribute("position", new THREE6.BufferAttribute(this.positions, 3).setUsage(THREE6.DynamicDrawUsage));
    this.geometry.setAttribute("aSize", new THREE6.BufferAttribute(this.sizes, 1).setUsage(THREE6.DynamicDrawUsage));
    this.geometry.setAttribute("aAlpha", new THREE6.BufferAttribute(this.alpha, 1).setUsage(THREE6.DynamicDrawUsage));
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
      const lifetime = Math.max(0.01, Number(this.config.sparkLifetime) || 1.2);
      this.endingAges[i] = (this.endingTime * this.config.animationSpeed + this.seeds[i * 6] * lifetime) % lifetime;
    }
    this.endingCount = this.activeCount;
  }
  update(time, intensity, phase, writeVisual = true) {
    const c = this.config;
    this.ensureCapacity(c.sparkCount);
    const count = Math.min(c.sparkCount, this.capacity);
    const emittedCount = Math.min(count, Math.max(0, Math.floor(c.sparkEmissionRate * c.sparkLifetime)));
    if (phase === "DISSIPATING" && this.endingTime === null) this.beginEnding(time);
    if (phase !== "DISSIPATING" && phase !== "FINISHED") {
      this.endingTime = null;
      this.endingAges = null;
    }
    const active = phase === "GATHERING" ? Math.floor(emittedCount * Math.min(1, time / Math.max(1e-3, c.descendingDuration))) : phase === "DISSIPATING" ? Math.min(emittedCount, this.endingCount ?? this.activeCount) : emittedCount;
    let aliveCount = 0;
    for (let i = 0; i < count; i++) {
      const j = i * 6;
      const lifetime = Math.max(0.01, Number(c.sparkLifetime) || 1.2);
      const age = phase === "DISSIPATING" && this.endingAges ? this.endingAges[i] + Math.max(0, time - this.endingTime) * c.animationSpeed : (time * c.animationSpeed + this.seeds[j] * lifetime) % lifetime;
      const life = Math.max(0, 1 - age / lifetime);
      const visible = i < active && life > 0;
      if (!visible) continue;
      const output = aliveCount++;
      if (!writeVisual) continue;
      const velocity = c.sparkMinVelocity + this.seeds[j + 1] * (c.sparkMaxVelocity - c.sparkMinVelocity);
      const angle = this.seeds[j + 2] * Math.PI * 2;
      const r = age * velocity;
      const y = c.groundOffset + 0.1 + age * (velocity * (0.45 + this.seeds[j + 3] * 0.55)) - c.sparkGravity * age * age * 0.5;
      this.positions[i * 3] = Math.cos(angle) * r * (1 + this.seeds[j + 4] * 0.2);
      this.positions[i * 3 + 1] = Math.max(c.groundOffset, y);
      this.positions[i * 3 + 2] = Math.sin(angle) * r * (1 + this.seeds[j + 5] * 0.2);
      this.positions[output * 3] = this.positions[i * 3];
      this.positions[output * 3 + 1] = this.positions[i * 3 + 1];
      this.positions[output * 3 + 2] = this.positions[i * 3 + 2];
      this.sizes[output] = c.sparkSize * (0.7 + this.seeds[j + 4] * c.sparkSizeVariation);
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
    const lifetime = Math.max(0.01, Number(this.config.sparkLifetime) || 1.2);
    const speed = Math.max(0, Number(this.config.sparkMaxVelocity) || 0);
    const extent = lifetime * speed * 1.25 + Math.max(0, Number(this.config.sparkSize) || 0);
    const vertical = lifetime * speed + Math.max(0, Number(this.config.groundOffset) || 0) + Math.max(0, Number(this.config.sparkSize) || 0);
    this.geometry.boundingSphere = new THREE6.Sphere(new THREE6.Vector3(0, Number(this.config.groundOffset) || 0, 0), Math.hypot(extent, vertical));
  }
  reset() {
    this.activeCount = 0;
    this.endingTime = null;
    this.endingAges = null;
    this.endingCount = 0;
    this.alpha.fill(0);
    this.geometry.setDrawRange(0, 0);
    this.markActive(this.geometry.attributes.aAlpha, 1, this.capacity);
  }
  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
};

// src/vfx/thunderbolt-vfx/runtime/particles/effects/thunderbolt/impact.js
import * as THREE7 from "three";
var clamp013 = (value) => Math.max(0, Math.min(1, value));
function makeSprite(texture, color2, blending = THREE7.AdditiveBlending) {
  const material = new THREE7.SpriteMaterial({ map: texture, color: color2, transparent: true, depthTest: true, depthWrite: false, blending, opacity: 0 });
  const sprite = new THREE7.Sprite(material);
  sprite.frustumCulled = true;
  return sprite;
}
function makeShockwave(config) {
  const positions = [], births = [], lives = [], strengths = [], radiusScales = [], seeds = [], enabled = [];
  for (let slot = 0; slot < 5; slot++) {
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      positions.push(x, 0, z);
      births.push(-1e6);
      lives.push(0.35);
      strengths.push(0);
      radiusScales.push(1);
      seeds.push(slot * 0.193 + 0.17);
      enabled.push(0);
    }
  }
  const geometry = new THREE7.BufferGeometry();
  geometry.setAttribute("position", new THREE7.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("aBirth", new THREE7.Float32BufferAttribute(births, 1));
  geometry.setAttribute("aLife", new THREE7.Float32BufferAttribute(lives, 1));
  geometry.setAttribute("aStrength", new THREE7.Float32BufferAttribute(strengths, 1));
  geometry.setAttribute("aRadiusScale", new THREE7.Float32BufferAttribute(radiusScales, 1));
  geometry.setAttribute("aSeed", new THREE7.Float32BufferAttribute(seeds, 1));
  geometry.setAttribute("aEnabled", new THREE7.Float32BufferAttribute(enabled, 1));
  const material = new THREE7.ShaderMaterial({
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: THREE7.AdditiveBlending,
    side: THREE7.DoubleSide,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE7.Color(config.shockwaveColor) }, uBrightness: { value: config.shockwaveBrightness }, uOpacity: { value: config.shockwaveOpacity }, uStartRadius: { value: config.shockwaveStartRadius }, uMaxRadius: { value: config.shockwaveMaxRadius }, uSpeed: { value: config.shockwaveExpansionSpeed }, uThickness: { value: config.shockwaveRingThickness }, uSoftness: { value: config.shockwaveEdgeSoftness }, uTurbulence: { value: config.shockwaveEdgeTurbulence } },
    vertexShader: `attribute float aBirth,aLife,aStrength,aRadiusScale,aSeed,aEnabled;varying vec2 vLocal;varying float vAge,vLife,vStrength,vRadiusScale,vSeed,vEnabled;uniform float uTime,uMaxRadius;void main(){vLocal=position.xz;vAge=max(0.,uTime-aBirth);vLife=aLife;vStrength=aStrength;vRadiusScale=aRadiusScale;vSeed=aSeed;vEnabled=aEnabled;vec3 p=vec3(position.x*uMaxRadius,0.,position.z*uMaxRadius);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform float uTime,uBrightness,uOpacity,uStartRadius,uMaxRadius,uSpeed,uThickness,uSoftness,uTurbulence;uniform vec3 uColor;varying vec2 vLocal;varying float vAge,vLife,vStrength,vRadiusScale,vSeed,vEnabled;void main(){if(vEnabled<.5||vAge>=vLife)discard;float p=clamp(vAge/vLife,0.,1.);float a=atan(vLocal.y,vLocal.x);float n=sin(a*7.+vSeed*31.)*.55+sin(a*13.-vSeed*17.)*.3;float maxRing=max(0.,(uMaxRadius-uTurbulence)*vRadiusScale);float r=min(maxRing,(uStartRadius+vAge*uSpeed)*vRadiusScale);float d=abs(length(vLocal)*uMaxRadius-r-n*uTurbulence*vRadiusScale);float thickness=uThickness*(1.-.65*p);float band=1.-smoothstep(thickness*.5,thickness*.5+uSoftness,d);float fade=pow(1.-p,1.25);float alpha=band*fade*uOpacity*vStrength;if(alpha<.002)discard;gl_FragColor=vec4(uColor*uBrightness*vStrength*band*fade,alpha);}`
  });
  const mesh = new THREE7.Mesh(geometry, material);
  mesh.name = "Ground impact shockwaves";
  mesh.frustumCulled = true;
  geometry.boundingSphere = new THREE7.Sphere(new THREE7.Vector3(), Number(config.shockwaveMaxRadius) + Number(config.shockwaveEdgeTurbulence) + 0.25);
  mesh.visible = false;
  return { mesh, geometry, material, births: geometry.attributes.aBirth.array, lives: geometry.attributes.aLife.array, strengths: geometry.attributes.aStrength.array, radiusScales: geometry.attributes.aRadiusScale.array, enabled: geometry.attributes.aEnabled.array, capacity: 5, nextSlot: 0 };
}
var ThunderBoltImpact = class {
  constructor(config, textures, lightManager = null) {
    this.config = config;
    this.group = new THREE7.Group();
    this.lightingGroup = new THREE7.Group();
    this.initialFlashGroup = new THREE7.Group();
    this.initialFlashGroup.name = "ThunderBolt initial impact flash";
    this.flash = makeSprite(textures.impact, config.impactFlashCoreColor);
    this.flashGlow = makeSprite(textures.glow, config.impactFlashGlowColor);
    this.shockwaveState = makeShockwave(config);
    this.shockwave = this.shockwaveState.mesh;
    this.plasma = makeSprite(textures.glow, config.impactFlashGlowColor);
    this.initialFlashGroup.add(this.flashGlow, this.flash);
    this.group.add(this.shockwave, this.initialFlashGroup, this.plasma);
    this.impactLight = { color: new THREE7.Color(config.impactLightColor), intensity: 0, visible: false };
    this.upperLight = { color: new THREE7.Color(config.upperLightColor), intensity: 0, visible: false };
    this.lightManager = lightManager;
    this.lightIds = { impact: `impact-${Math.random().toString(36).slice(2)}`, upper: `upper-${Math.random().toString(36).slice(2)}` };
    this.lightPosition = new THREE7.Vector3();
    this.upperLightPosition = new THREE7.Vector3();
    this.lightRequests = {
      impact: { id: this.lightIds.impact, category: "impact", position: this.lightPosition, boundsRadius: config.impactLightDistance },
      upper: { id: this.lightIds.upper, category: "upper", position: this.upperLightPosition, boundsRadius: config.upperLightDistance }
    };
    this.lastIntensity = 0;
    this.initialBurstTime = Infinity;
    this.lastRestrike = 0;
    this.lastUpdate = { time: 0, intensity: 0, phase: "IDLE", phaseTime: 0, restrike: 0 };
  }
  triggerInitialBurst(time) {
    this.initialBurstTime = time;
    if (this.config.shockwaveEnabled !== false) this.spawnShockwave(time, 1, true);
  }
  spawnShockwave(time, strength = 1, initial = false) {
    const state = this.shockwaveState;
    const slot = state.nextSlot++ % state.capacity;
    const first = slot * 6;
    const life = Math.max(0.04, Number(this.config.shockwaveLifetime) || 0.35);
    const restrikeBrightness = initial ? 1 : Math.max(0, Number(this.config.shockwaveRestrikeBrightnessMultiplier) || 0.65);
    const radiusScale = initial ? 1 : Math.max(0, Number(this.config.shockwaveRestrikeRadiusMultiplier) || 0.62);
    for (let i = first; i < first + 6; i++) {
      state.births[i] = time;
      state.lives[i] = life;
      state.strengths[i] = Math.max(0, strength) * restrikeBrightness;
      state.radiusScales[i] = radiusScale;
      state.enabled[i] = 1;
    }
    ["aBirth", "aLife", "aStrength", "aRadiusScale", "aEnabled"].forEach((name) => {
      state.geometry.attributes[name].needsUpdate = true;
    });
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
    const impactAge = phase === "FORMING" ? phaseTime : phase === "GATHERING" ? 0 : 1;
    const flash = phase === "FORMING" ? Math.max(0, 1 - impactAge / Math.max(1e-3, c.flashDuration)) : 0;
    const shock = phase === "FORMING" ? Math.min(1, impactAge / Math.max(1e-3, c.flashDuration)) : phase === "SUSTAINED" ? 0.85 : intensity;
    const burstAge = Number.isFinite(this.initialBurstTime) ? Math.max(0, time - this.initialBurstTime) : Infinity;
    const burstDuration = Math.max(0.01, Number(c.impactFlashInitialDuration) || 0.18);
    const burstEnvelope = burstAge < burstDuration ? Math.pow(1 - burstAge / burstDuration, 1.35) : 0;
    const flashFade = phase === "DISSIPATING" ? 1 - clamp013(phaseTime / Math.max(0.01, Number(c.impactFlashEndingFadeDuration) || 0.24)) : 1;
    const initialEnabled = c.impactFlashEnabled !== false && c.visibility?.impactFlash !== false;
    const radius = Math.max(0, Number(c.impactFlashInitialRadius) || 0);
    const expansion = Math.max(0, Number(c.impactFlashExpansionSpeed) || 0);
    const flashRadius = Number.isFinite(burstAge) ? radius * (1 + burstAge * expansion) : 0;
    this.flash.material.opacity = initialEnabled ? clamp013(burstEnvelope * intensity * Math.max(0, Number(c.impactFlashInitialBrightness) || 0) * 0.1 * flashFade) : 0;
    this.flashGlow.material.opacity = initialEnabled ? clamp013(burstEnvelope * intensity * Math.max(0, Number(c.impactFlashInitialBrightness) || 0) * 0.055 * flashFade) : 0;
    this.flash.scale.setScalar(Math.max(1e-3, flashRadius * 2));
    this.flashGlow.scale.setScalar(Math.max(1e-3, flashRadius * Math.max(1, Number(c.impactFlashGlowSoftness) || 1) * 2));
    this.initialFlashGroup.visible = initialEnabled && burstEnvelope > 2e-3 && flashFade > 2e-3;
    if (phase === "SUSTAINED" && c.shockwaveRestrikesEnabled !== false && this.lastRestrike <= 0.55 && restrike > 0.55 && c.shockwaveEnabled !== false) this.spawnShockwave(time, restrike, false);
    this.lastRestrike = restrike;
    const shockwave = this.shockwaveState;
    const swUniforms = shockwave.material.uniforms;
    swUniforms.uTime.value = time;
    swUniforms.uColor.value.set(c.shockwaveColor);
    swUniforms.uBrightness.value = Math.max(0, Number(c.shockwaveBrightness) || 0);
    swUniforms.uOpacity.value = Math.max(0, Number(c.shockwaveOpacity) || 0);
    swUniforms.uStartRadius.value = Math.max(0, Number(c.shockwaveStartRadius) || 0);
    swUniforms.uMaxRadius.value = Math.max(0.05, Number(c.shockwaveMaxRadius) || 3.2) * Math.max(0.01, Number(c.shockwaveRadiusMultiplier) || 1);
    swUniforms.uSpeed.value = Math.max(0, Number(c.shockwaveExpansionSpeed) || 0);
    swUniforms.uThickness.value = Math.max(5e-3, Number(c.shockwaveRingThickness) || 0.16);
    swUniforms.uSoftness.value = Math.max(1e-3, Number(c.shockwaveEdgeSoftness) || 0.12);
    swUniforms.uTurbulence.value = Math.max(0, Number(c.shockwaveEdgeTurbulence) || 0);
    this.shockwave.geometry.boundingSphere = new THREE7.Sphere(new THREE7.Vector3(), swUniforms.uMaxRadius.value + swUniforms.uTurbulence.value + 0.25);
    this.shockwave.position.set(0, Number(c.shockwaveGroundOffset) || 0, 0);
    this.shockwave.visible = c.shockwaveEnabled !== false && c.visibility?.shockwave !== false && shockwave.enabled.some((value, index) => value > 0.5 && time - shockwave.births[index] < shockwave.lives[index]);
    const sustainedFade = phase === "DISSIPATING" ? 1 - clamp013(phaseTime / Math.max(0.01, Number(c.impactFlashEndingFadeDuration) || 0.24)) : 1;
    const pulse = 1 + Math.sin(time * Math.max(0, Number(c.impactFlashPulseSpeed) || 0)) * Math.max(0, Number(c.impactFlashPulseIntensity) || 0) + restrike * Math.max(0, Number(c.impactFlashRestrikeResponseStrength) || 0);
    const plasmaRadius = Math.max(0, Number(c.impactFlashSustainedRadius) || 0);
    const plasmaPhase = phase === "FORMING" || phase === "SUSTAINED" || phase === "DESTABILIZING" || phase === "DISSIPATING";
    const plasmaVisible = plasmaPhase && c.impactFlashEnabled !== false && c.visibility?.plasmaGlow !== false && intensity > 2e-3 && sustainedFade > 2e-3;
    this.plasma.material.opacity = plasmaVisible ? clamp013(Math.max(0, Number(c.impactFlashSustainedBrightness) || 0) * 0.12 * intensity * pulse * sustainedFade) : 0;
    this.plasma.scale.setScalar(Math.max(1e-3, plasmaRadius * 2 * (1 + 0.045 * Math.sin(time * Math.max(0, Number(c.impactFlashPulseSpeed) || 0)))));
    this.plasma.visible = plasmaVisible;
    const lightingVisible = c.lightingEnabled && c.visibility?.environmentalLighting !== false;
    const impactLightVisible = lightingVisible && c.impactPointLightEnabled !== false;
    const upperLightVisible = lightingVisible && c.upperPointLightEnabled === true;
    this.lightingGroup.visible = lightingVisible;
    this.impactLight.visible = impactLightVisible;
    this.upperLight.visible = upperLightVisible;
    const flicker = 1 - c.impactLightFlickerStrength * (0.5 + 0.5 * Math.sin(time * c.impactLightFlickerSpeed));
    const lightSurge = 1 + restrike * Math.max(0, Number(c.impactFlashRestrikeResponseStrength) || 0) * 0.45 + burstEnvelope * 0.4;
    this.impactLight.intensity = impactLightVisible ? c.impactLightIntensity * intensity * flicker * lightSurge : 0;
    this.upperLight.intensity = upperLightVisible ? c.upperLightIntensity * intensity * (1 - c.upperLightFlickerStrength * (0.5 + 0.5 * Math.sin(time * c.upperLightFlickerSpeed))) : 0;
    this.group.getWorldPosition(this.lightPosition);
    this.upperLightPosition.copy(this.lightPosition).y += c.upperLightHeightOffset;
    const active = phase !== "IDLE" && phase !== "FINISHED";
    if (this.lightManager) {
      if (active && impactLightVisible) {
        Object.assign(this.lightRequests.impact, { position: this.lightPosition, color: c.impactLightColor, intensity: this.impactLight.intensity, distance: c.impactLightDistance, boundsRadius: c.impactLightDistance });
        this.lightManager.request(this.lightRequests.impact);
      } else this.lightManager.release(this.lightIds.impact);
      if (active && upperLightVisible) {
        Object.assign(this.lightRequests.upper, { position: this.upperLightPosition, color: c.upperLightColor, intensity: this.upperLight.intensity, distance: c.upperLightDistance, boundsRadius: c.upperLightDistance });
        this.lightManager.request(this.lightRequests.upper);
      } else this.lightManager.release(this.lightIds.upper);
    }
    this.flash.position.set(0, c.groundOffset + 0.04, 0);
    this.flashGlow.position.set(0, c.groundOffset + 0.04, 0);
    this.plasma.position.set(0, c.groundOffset + 0.04, 0);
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
    this.group.traverse((object) => {
      object.material?.dispose?.();
    });
    this.shockwaveState.geometry.dispose();
  }
};

// src/vfx/thunderbolt-vfx/runtime/particles/effects/thunderbolt/smoke.js
import * as THREE9 from "three";

// src/vfx/thunderbolt-vfx/runtime/particles/utilities/billboards.js
import * as THREE8 from "three";
var seededValue2 = (seed, index) => {
  const value = Math.sin(seed * 12.9898 + index * 78.233) * 43758.5453;
  return value - Math.floor(value);
};
var BillboardCloud = class {
  constructor({ texture, count, grid = [1, 1], color: color2 = "#fff", opacity = 0.7, brightness = 1, useTextureColor = false, colorVariation = 0, mode = 0, shadingInfluence = 0.4, edgeSoftness = 1, randomSeed }) {
    this.texture = texture;
    this.grid = grid;
    this.randomSeed = randomSeed;
    this.count = 0;
    this.geometry = new THREE8.InstancedBufferGeometry();
    this.geometry.setAttribute("position", new THREE8.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    this.geometry.setAttribute("uv", new THREE8.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    this.geometry.setIndex([0, 1, 2, 0, 2, 3]);
    this.offset = new Float32Array(0);
    this.scale = new Float32Array(0);
    this.rotation = new Float32Array(0);
    this.frame = new Float32Array(0);
    this.life = new Float32Array(0);
    this.variation = new Float32Array(0);
    this.resize(count);
    this.material = new THREE8.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: true,
      premultipliedAlpha: false,
      blending: THREE8.NormalBlending,
      side: THREE8.DoubleSide,
      uniforms: {
        map: { value: texture },
        uGrid: { value: new THREE8.Vector2(...grid) },
        uAtlasPadding: { value: 25e-4 },
        uColor: { value: new THREE8.Color(color2) },
        uBrightness: { value: brightness },
        uUseTextureColor: { value: useTextureColor ? 1 : 0 },
        uColorVariation: { value: colorVariation },
        uOpacity: { value: opacity },
        uMode: { value: mode },
        uShadingInfluence: { value: shadingInfluence },
        uEdgeSoftness: { value: edgeSoftness },
        uDebug: { value: 0 },
        uShaderDebug: { value: 0 }
      },
      vertexShader: `attribute vec3 aOffset;attribute vec2 aScale;attribute float aRotation;attribute float aFrame;attribute float aLife;attribute float aVariation;uniform vec2 uGrid;uniform float uAtlasPadding;varying vec2 vUv;varying vec2 vLocalUv;varying float vLife;varying float vVariation;void main(){float col=mod(aFrame,uGrid.x),row=floor(aFrame/uGrid.x);vec2 p=position.xy*aScale;float c=cos(aRotation),s=sin(aRotation);p=mat2(c,-s,s,c)*p;vec4 center=modelViewMatrix*vec4(aOffset,1.);center.xy+=p;gl_Position=projectionMatrix*center;vec2 cellUv=uv*(1.-2.*uAtlasPadding)+uAtlasPadding;vUv=(cellUv+vec2(col,row))/uGrid;vLocalUv=uv;vLife=aLife;vVariation=aVariation;}`,
      fragmentShader: `uniform sampler2D map;uniform vec3 uColor;uniform float uBrightness;uniform float uColorVariation;uniform float uOpacity;uniform int uMode;uniform float uShadingInfluence;uniform float uEdgeSoftness;uniform int uDebug;uniform int uShaderDebug;varying vec2 vUv;varying vec2 vLocalUv;varying float vLife;varying float vVariation;void main(){vec4 tex=texture2D(map,vUv);if(uDebug==1){gl_FragColor=vec4(1.,.22,.04,.92);return;}if(uShaderDebug==1){gl_FragColor=vec4(tex.rgb,1.);return;}if(uShaderDebug==2){gl_FragColor=vec4(vec3(tex.a),1.);return;}vec3 tint=uColor*(1.+(vVariation-.5)*2.*uColorVariation);float alpha=tex.a*uOpacity*vLife;vec3 rgb=tint;if(uMode==1){rgb=tex.rgb*uBrightness;}else if(uMode==2){rgb=tint*uBrightness;}else if(uMode==3){rgb=mix(vec3(1.),tex.rgb,uShadingInfluence)*tint*uBrightness;}else if(uMode==4){vec2 q=vLocalUv-.5;float radial=length(q*vec2(1.,.88))*2.;float edge=smoothstep(1.,mix(.48,.08,uEdgeSoftness),radial);alpha=edge*(.78+.22*sin(vLocalUv.x*9.+sin(vLocalUv.y*7.)))*uOpacity*vLife;rgb=tint*uBrightness;}if(uShaderDebug==3){gl_FragColor=vec4(rgb,1.);return;}if(uShaderDebug==4){gl_FragColor=vec4(vec3(alpha),1.);return;}if(alpha<=.001)discard;gl_FragColor=vec4(rgb,alpha);}`
    });
    this.mesh = new THREE8.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
  }
  resize(count, allowShrink = false) {
    const next = Math.max(0, Math.floor(Number(count) || 0));
    if (!allowShrink && next <= this.count || next === this.count) return;
    const old = [this.offset, this.scale, this.rotation, this.frame, this.life, this.variation];
    this.count = next;
    this.offset = new Float32Array(next * 3);
    this.scale = new Float32Array(next * 2);
    this.rotation = new Float32Array(next);
    this.frame = new Float32Array(next);
    this.life = new Float32Array(next);
    this.variation = new Float32Array(next);
    if (!allowShrink) {
      this.offset.set(old[0]);
      this.scale.set(old[1]);
      this.rotation.set(old[2]);
      this.frame.set(old[3]);
      this.life.set(old[4]);
      this.variation.set(old[5]);
    }
    for (let i = allowShrink ? 0 : old[5].length; i < next; i++) this.variation[i] = this.randomSeed == null ? Math.random() : seededValue2(this.randomSeed, i + 813);
    const dynamic = (array, itemSize) => new THREE8.InstancedBufferAttribute(array, itemSize).setUsage(THREE8.DynamicDrawUsage);
    this.geometry.setAttribute("aOffset", dynamic(this.offset, 3));
    this.geometry.setAttribute("aScale", dynamic(this.scale, 2));
    this.geometry.setAttribute("aRotation", dynamic(this.rotation, 1));
    this.geometry.setAttribute("aFrame", dynamic(this.frame, 1));
    this.geometry.setAttribute("aLife", dynamic(this.life, 1));
    this.geometry.setAttribute("aVariation", new THREE8.InstancedBufferAttribute(this.variation, 1));
    this.geometry.instanceCount = next;
    this.geometry.boundingSphere = new THREE8.Sphere(new THREE8.Vector3(), 1);
  }
  setOpacity(value) {
    this.material.uniforms.uOpacity.value = value;
  }
  setColorSettings(color2, brightness, variation) {
    this.material.uniforms.uColor.value.set(color2);
    this.material.uniforms.uBrightness.value = brightness;
    this.material.uniforms.uColorVariation.value = variation;
  }
  setMode(value) {
    this.material.uniforms.uMode.value = value;
  }
  setShadingInfluence(value) {
    this.material.uniforms.uShadingInfluence.value = value;
  }
  setEdgeSoftness(value) {
    this.material.uniforms.uEdgeSoftness.value = value;
  }
  setDiagnostic(value) {
    this.material.uniforms.uDebug.value = value;
  }
  setShaderDiagnostic(value) {
    this.material.uniforms.uShaderDebug.value = value;
  }
  updateInstance(i, x, y, z, sx, sy, rotation, frame, life) {
    const offset = i * 3, scale = i * 2;
    this.offset[offset] = x;
    this.offset[offset + 1] = y;
    this.offset[offset + 2] = z;
    this.scale[scale] = sx;
    this.scale[scale + 1] = sy;
    this.rotation[i] = rotation;
    this.frame[i] = frame;
    this.life[i] = life;
  }
  commit(activeCount = this.count) {
    const count = Math.max(0, Math.min(this.count, Math.floor(Number(activeCount) || 0)));
    this.geometry.instanceCount = count;
    if (!count) return;
    for (const [name, size] of [["aOffset", 3], ["aScale", 2], ["aRotation", 1], ["aFrame", 1], ["aLife", 1]]) {
      const attribute = this.geometry.attributes[name];
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, count * size);
      attribute.needsUpdate = true;
    }
  }
};

// src/vfx/thunderbolt-vfx/runtime/particles/effects/thunderbolt/smoke.js
var clamp014 = (value) => Math.max(0, Math.min(1, value));
var seededValue3 = (seed, index) => {
  const value = Math.sin(seed * 12.9898 + index * 78.233) * 43758.5453;
  return value - Math.floor(value);
};
var ThunderBoltSmoke = class {
  constructor(config, texture, isStorm = false) {
    this.config = config;
    this.isStorm = isStorm;
    this.randomSeed = Number(config.randomSeed) + (isStorm ? 301 : 151);
    const count = Math.max(1, isStorm ? config.stormCloudCount : config.smokeCount);
    this.count = count;
    this.group = new THREE9.Group();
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
    for (let i = 0; i < this.seeds.length; i++) this.seeds[i] = seededValue3(this.randomSeed, i);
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
    for (let i = 0; i < this.count; i++) this.endingLife[i] = (this.seeds[i * 5] + this.endingTime * 0.08) % 1;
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
      const loopingLife = (this.seeds[j] + time * (storm ? 0.025 : 0.08)) % 1;
      const endingLife = !storm && this.endingLife ? this.endingLife[i] + Math.max(0, time - this.endingTime) * 0.08 : loopingLife;
      const life = clamp014(endingLife);
      const finished = !storm && this.endingLife && endingLife >= 1;
      const visible = i < emittedCount && !finished;
      if (!visible) continue;
      const outputIndex = aliveCount++;
      if (!writeVisual) continue;
      const radius = storm ? c.stormCloudRadius : c.smokeSpreadRadius;
      const turbulence = storm ? c.stormCloudTurbulence : c.smokeTurbulence;
      const angle = this.seeds[j + 1] * 6.28 + time * (storm ? 0.12 : 0.12);
      const wobble = Math.sin(time * (storm ? 0.7 : 1.3) + this.seeds[j + 2] * 6.28) * turbulence * 0.22;
      const x = Math.cos(angle) * radius * (0.2 + this.seeds[j + 2] * 0.8) + wobble;
      const z = Math.sin(angle) * radius * (0.2 + this.seeds[j + 2] * 0.8) + Math.cos(angle * 1.7 + time) * turbulence * 0.16;
      const y = storm ? c.stormCloudHeightOffset + (this.seeds[j + 3] - 0.5) * radius * 0.55 + wobble * 0.35 : c.groundOffset + life * c.smokeUpwardSpeed * c.smokeLifetime + (this.seeds[j + 3] - 0.5) * 0.7;
      const size = storm ? c.stormCloudParticleSize * (0.7 + this.seeds[j + 4] * 0.7) : c.smokeParticleSize * (0.65 + this.seeds[j + 4] * c.smokeSizeVariation);
      const fade = !visible ? 0 : storm ? 0.75 : Math.min(1, life * 7, (1 - life) * 3);
      this.cloud.updateInstance(outputIndex, x, y, z, size, size * (0.7 + this.seeds[j + 4] * 0.45), this.seeds[j + 2] * 6.28 + time * (storm ? 0.08 : c.smokeRotationSpeed), Math.floor(this.seeds[j] * 16), fade);
    }
    this.activeCount = aliveCount;
    this.cloud.setColorSettings(storm ? c.stormCloudColor : c.smokeColor, (storm ? c.stormCloudBrightness : c.smokeBrightness) * (1 + intensity * (storm ? c.stormCloudElectricalInfluence : c.smokeElectricalInfluence)), 0);
    this.cloud.setShadingInfluence(storm ? c.stormCloudDensity : c.smokeElectricalInfluence);
    this.cloud.setOpacity((storm ? c.stormCloudOpacity : c.smokeOpacity) * intensity * (storm ? 1 : ending.fade ?? 1));
    if (writeVisual) this.cloud.commit(aliveCount);
    this.cloud.mesh.visible = (storm ? c.visibility?.stormCloud : c.visibility?.impactSmoke) !== false && (storm ? intensity > 2e-3 : this.activeCount > 0);
  }
  applySettings(c, allowShrink = false) {
    this.config = c;
    const requestedCount = Math.max(0, Math.floor(Number(this.isStorm ? c.stormCloudCount : c.smokeCount) || 0));
    if (requestedCount > this.count || allowShrink && requestedCount < this.count) {
      const previous = this.seeds;
      this.seeds = new Float32Array(requestedCount * 5);
      if (!allowShrink) this.seeds.set(previous);
      for (let i = allowShrink ? 0 : previous.length; i < this.seeds.length; i++) this.seeds[i] = seededValue3(this.randomSeed, i);
      this.count = requestedCount;
      if (this.endingLife) {
        const ages = new Float32Array(requestedCount);
        if (!allowShrink) ages.set(this.endingLife);
        this.endingLife = ages;
      }
    }
    const nextSeed = Number(c.randomSeed) + (this.isStorm ? 301 : 151);
    if (nextSeed !== this.randomSeed) {
      this.randomSeed = nextSeed;
      for (let i = 0; i < this.seeds.length; i++) this.seeds[i] = seededValue3(nextSeed, i);
      this.cloud.randomSeed = nextSeed;
      for (let i = 0; i < this.cloud.variation.length; i++) this.cloud.variation[i] = seededValue3(nextSeed, i + 813);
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
    const vertical = this.isStorm ? Math.abs(Number(c.stormCloudHeightOffset) || 0) + radius * 0.3 + turbulence + size : Math.abs(Number(c.groundOffset) || 0) + Math.max(0, Number(c.smokeUpwardSpeed) || 0) * Math.max(0, Number(c.smokeLifetime) || 0) + size;
    const horizontal = radius + turbulence + size;
    this.cloud.geometry.boundingSphere = new THREE9.Sphere(new THREE9.Vector3(), Math.hypot(horizontal, vertical));
  }
  reset() {
    this.activeCount = this.count;
    this.emissionCutoff = null;
    this.endingTime = null;
    this.endingLife = null;
    this.currentIntensity = 1;
    this.currentEndingFade = 1;
  }
  dispose() {
    this.cloud.geometry.dispose();
    this.cloud.material.dispose();
  }
};

// src/vfx/thunderbolt-vfx/runtime/particles/effects/thunderbolt/ThunderBoltProduction.js
var THUNDERBOLT_TEXTURES = {
  glow: "assets/textures/source-assets/Thunderbolt/glow.png",
  impact: "assets/textures/source-assets/Thunderbolt/impact_flash.png",
  smoke: "assets/textures/source-assets/Thunderbolt/smoke_atlas.png"
};
var nextThunderBoltId = 1;
var clamp015 = (value) => Math.max(0, Math.min(1, value));
var estimateGeometryBytes = (geometry) => {
  let bytes = 0;
  if (!geometry) return bytes;
  for (const attribute of Object.values(geometry.attributes || {})) bytes += attribute.array?.byteLength || 0;
  return bytes + (geometry.index?.array?.byteLength || 0);
};
var seededValue4 = (seed, index) => {
  const value = Math.sin(seed * 12.9898 + index * 78.233) * 43758.5453;
  return value - Math.floor(value);
};
var ThunderBoltEffect = class extends ParticleEffect {
  constructor(options = {}) {
    const { position, textureUrls, textures, instanceId, spawnInfo, playbackRate, spawnSpeed, scene, lightManager, ...tuning } = options;
    const config = thunderBoltConfig(tuning);
    if (tuning.qualityPreset && ThunderBoltQualityPresets[tuning.qualityPreset]) Object.assign(config, ThunderBoltQualityPresets[tuning.qualityPreset]);
    const explicitDuration = Number.isFinite(spawnInfo?.duration) ? Math.max(0, Number(spawnInfo.duration)) : null;
    if (explicitDuration !== null) {
      config.sustainedDuration = explicitDuration;
      config.infiniteSustain = false;
      config.loop = false;
    }
    config.lightningRenderMode = "procedural";
    super({ object3D: new THREE10.Group(), loop: false, playbackRate, spawnSpeed });
    this.config = config;
    this.lightManager = lightManager || scene?.userData?.particleLightManager || (scene ? ParticleLightManager.forScene(scene) : null);
    this.localVisibilitySphere = new THREE10.Sphere(new THREE10.Vector3(0, config.lightningHeight * 0.5, 0), config.lightningHeight);
    this.visibilitySphere = new THREE10.Sphere(new THREE10.Vector3(), config.lightningHeight);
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
    this.object3D.name = "ThunderBolt";
    this.object3D.scale.setScalar(Number(config.overallScale) || 1);
    if (position) this.object3D.position.copy(position);
    this.phaseTime = 0;
    this.impactTriggered = false;
    this.elapsedSimulationTime = 0;
    this.dust = { activeCount: 0, setDustSettings() {
    }, setParticleCount() {
    }, setRenderingMode() {
    }, setShaderDiagnostic() {
    }, setTestParticle() {
    } };
    const urls = textureUrls || THUNDERBOLT_TEXTURES;
    this.textureUrls = urls;
    this.acquiredTextureUrls = [];
    this.suppliedTextures = textures || null;
    this.textures = textures ? { ...textures } : {};
    if (!this.textures.glow) this.textures.glow = this.acquireTexture(urls.glow, { name: "glow.png", component: "ThunderBolt impact" });
    if (!this.textures.impact) this.textures.impact = this.acquireTexture(urls.impact, { name: "impact_flash.png", component: "ThunderBolt impact" });
    if (!this.textures.smoke) this.textures.smoke = this.acquireTexture(urls.smoke, { name: "smoke_atlas.png", component: "ThunderBolt smoke" });
    this.ready = Promise.all(getTextureRecords().map((record) => record.promise || Promise.resolve()));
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
        this.visibilityBounds = new THREE10.Mesh(new THREE10.SphereGeometry(1, 12, 8), new THREE10.MeshBasicMaterial({ color: 6612655, wireframe: true, depthTest: false, transparent: true, opacity: 0.5 }));
        this.visibilityBounds.name = "ThunderBolt visibility bounds";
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
    const height = Math.max(0.1, Number(c.lightningHeight) || 0, Number(c.boltHeight) || 0, Number(c.proceduralBeamHeight) || 0);
    const proceduralDisplacement = Math.max(0, Number(c.proceduralLargeDisplacementStrength) || 0) + Math.max(0, Number(c.proceduralMediumDisplacementStrength) || 0) + Math.max(0, Number(c.proceduralFineDisplacement) || 0);
    const legacyDisplacement = Math.max(0, Number(c.lateralDisplacement) || 0) * Math.max(0, Number(c.turbulenceStrength) || 0);
    const beamGlow = Math.max(Number(c.boltWidth) || 0, Number(c.proceduralGlowWidth) || 0, Number(c.outerGlowWidth) || 0, Number(c.proceduralOuterGlowWidth) || 0) + proceduralDisplacement + legacyDisplacement;
    const branchReach = Math.max(Number(c.branchMaxLength) || 0, height * Math.max(1, Number(c.proceduralBranchLengthMultiplier) || Number(c.proceduralBranchLength) || 1));
    const groundReach = Math.max(Number(c.groundSpreadRadius) || 0, Number(c.groundArcMaximumLength) || 0, Number(c.groundElectricityRadius) || 0) + Math.max(0, Number(c.groundArcLargeDisplacement) || 0);
    const smokeReach = Math.max(Number(c.smokeSpreadRadius) || 0, Number(c.stormCloudRadius) || 0) + Math.max(Number(c.smokeTurbulence) || 0, Number(c.stormCloudTurbulence) || 0) + Math.max(0, Number(c.smokeParticleSize) || 0, Number(c.stormCloudParticleSize) || 0);
    const smokeRise = Math.max((Number(c.smokeUpwardSpeed) || 0) * (Number(c.smokeLifetime) || 0), Math.abs(Number(c.stormCloudHeightOffset) || 0) + (Number(c.stormCloudRadius) || 0));
    const sparkReach = Math.max(0, Number(c.sparkMaxVelocity) || 0) * Math.max(0, Number(c.sparkLifetime) || 0) + (Number(c.sparkSize) || 0);
    const impactReach = Math.max(Number(c.impactRadius) || 0, (Number(c.shockwaveMaxRadius) || 0) * (Number(c.shockwaveRadiusMultiplier) || 1), Number(c.impactFlashSustainedRadius) || 0);
    const horizontal = Math.max(groundReach, smokeReach, sparkReach, impactReach, branchReach * 0.85) + beamGlow;
    const vertical = height * 0.5 + Math.max(branchReach, smokeRise, sparkReach, Number(c.upperLightHeightOffset) || 0);
    this.localVisibilitySphere.center.set(0, height * 0.5, 0);
    this.localVisibilitySphere.radius = Math.hypot(horizontal, vertical) + Math.max(0, margin);
  }
  acquireTexture(url, options) {
    this.acquiredTextureUrls.push(url);
    return loadTexture(url, options);
  }
  buildRestrikeSchedule(afterTime = 0) {
    this.restrikeEvents.length = 0;
    this.restrikeEventIndex = 0;
    if (this.config.proceduralRestrikeEnabled === false) return;
    const duration = Math.max(0, Number(this.effectiveSustainedDuration) || 0);
    const frequency = Math.max(0.01, Number(this.config.proceduralRestrikeFrequency) || 3);
    const variation = clamp015(Number(this.config.proceduralRestrikeTimingVariation) || 0);
    const eventDuration = Math.max(5e-3, Number(this.config.proceduralRestrikeDuration) || 0.065);
    const interval = 1 / frequency;
    let time = 0;
    let event = 0;
    while (time < duration && event < 4096) {
      const jitter = (seededValue4(Number(this.config.randomSeed) || 0, event + 739) * 2 - 1) * variation;
      time += Math.max(0.01, interval * (1 + jitter));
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
    const duration = Math.max(5e-3, Number(this.config.proceduralRestrikeDuration) || 0.065);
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
      else if (this.state === EffectLifecycle.FORMING) phaseDuration = Math.max(1e-3, Number(c.initialImpactDuration) || 0.2);
      else if (this.state === EffectLifecycle.SUSTAINED) phaseDuration = this.effectiveSustainedDuration;
      else if (this.state === EffectLifecycle.DESTABILIZING) phaseDuration = 0.08;
      else if (this.state === EffectLifecycle.DISSIPATING) phaseDuration = this.getEndingDuration();
      else break;
      const toBoundary = Math.max(0, phaseDuration - this.phaseTime);
      if (remaining < toBoundary) {
        this.phaseTime += remaining;
        remaining = 0;
        break;
      }
      remaining = Math.max(0, remaining - toBoundary);
      this.phaseTime = phaseDuration;
      if (this.state === EffectLifecycle.SUSTAINED) this.sustainedElapsed = this.effectiveSustainedDuration;
      if (this.state === EffectLifecycle.GATHERING) {
        this.state = EffectLifecycle.FORMING;
        this.phaseTime = 0;
        this.triggerImpactBurst(frameStartElapsed + totalDelta - remaining);
      } else if (this.state === EffectLifecycle.FORMING) {
        if (this.effectiveSustainedDuration > 0) {
          this.state = EffectLifecycle.SUSTAINED;
          this.phaseTime = 0;
        } else {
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
      } else if (this.state === EffectLifecycle.DISSIPATING) {
        this.endingElapsed = phaseDuration;
        this.state = EffectLifecycle.FINISHED;
        this.playing = false;
        this.object3D.visible = false;
        if (this.loop) this.restart();
        break;
      }
      if (remaining <= 0) break;
    }
    if (this.state === EffectLifecycle.SUSTAINED) this.sustainedElapsed = Math.min(this.effectiveSustainedDuration, this.phaseTime);
    if (this.state === EffectLifecycle.DISSIPATING) this.endingElapsed = this.phaseTime;
  }
  getEndingDuration() {
    return Math.max(0.01, Number(this.config.boltFadeDuration) || 0.25, Number(this.config.branchFadeDuration) || 0.15, Number(this.config.glowFadeDuration) || 0.35, Number(this.config.smokeFadeDuration) || 1.5, Number(this.config.groundArcEndingFadeDuration) || 0.2, Number(this.config.impactFlashEndingFadeDuration) || 0.24, Number(this.config.shockwaveLifetime) || 0.35, Number(this.config.dissipationDuration) || 0.35);
  }
  freezeProceduralBeamAt(delta, elapsed) {
    this.proceduralBeam.config = this.config;
    let intensity = this.proceduralBeam.lastIntensity || 1;
    if (this.state === EffectLifecycle.SUSTAINED) intensity = 0.9 + 0.12 * Math.sin(elapsed * this.config.flickerSpeed) + 0.05 * Math.sin(elapsed * 3.7);
    else if (this.state === EffectLifecycle.FORMING) intensity = 1.35 - clamp015(this.phaseTime / Math.max(1e-3, this.config.initialImpactDuration)) * 0.2;
    else if (this.state === EffectLifecycle.DESTABILIZING) intensity = 1 - clamp015(this.phaseTime / 0.08) * 0.25;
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
    if (this.state === EffectLifecycle.GATHERING) {
      descent = clamp015(this.phaseTime / Math.max(1e-3, c.descendingDuration));
      intensity = 0.35 + descent * 0.65;
    } else if (this.state === EffectLifecycle.FORMING) intensity = 1.35 - clamp015(this.phaseTime / Math.max(1e-3, c.initialImpactDuration)) * 0.2;
    else if (this.state === EffectLifecycle.SUSTAINED) intensity = 0.9 + 0.12 * Math.sin(elapsed * c.flickerSpeed) + 0.05 * Math.sin(elapsed * 3.7);
    else if (this.state === EffectLifecycle.DISSIPATING) intensity = 1;
    else if (this.state === EffectLifecycle.DESTABILIZING) intensity = 1 - clamp015(this.phaseTime / 0.08) * 0.25;
    const restrike = this.state === EffectLifecycle.SUSTAINED ? this.restrikeIntensity(this.phaseTime) : 0;
    if (this.state === EffectLifecycle.DISSIPATING) {
      const branchFade = 1 - clamp015(this.phaseTime / Math.max(0.01, c.branchFadeDuration));
      const glowFade = 1 - clamp015(this.phaseTime / Math.max(0.01, c.glowFadeDuration));
      const boltFade = 1 - clamp015(this.phaseTime / Math.max(0.01, c.boltFadeDuration));
      this.proceduralBeam.setEndingFades({ bolt: boltFade, glow: glowFade, branches: branchFade });
      this.proceduralBeam.update(0, elapsed, intensity, descent, restrike, writeVisuals);
    } else this.proceduralBeam.update(_delta, elapsed, intensity, descent, restrike, writeVisuals);
    this.groundArcs.config = c;
    const groundEndingFade = this.state === EffectLifecycle.DISSIPATING ? 1 - clamp015(this.phaseTime / Math.max(0.01, Number(c.groundArcEndingFadeDuration) || 0.2)) : 0;
    this.groundArcs.update(elapsed, intensity, this.visibility.groundElectricity, this.state, this.phaseTime, restrike, groundEndingFade, !writeVisuals);
    this.sparks.config = c;
    this.sparks.update(elapsed, intensity, this.state, writeVisuals);
    this.impact.update(elapsed, intensity, this.state, this.phaseTime, restrike, groundEndingFade);
    const smokeFade = this.state === EffectLifecycle.DISSIPATING ? Math.max(0, 1 - clamp015(this.phaseTime / Math.max(0.01, c.smokeFadeDuration))) : 1;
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
  play() {
    super.play();
    this.object3D.visible = true;
    return this;
  }
  restart() {
    this.resetEffect();
    return this.play();
  }
  stop() {
    this.playing = true;
    this.state = EffectLifecycle.DESTABILIZING;
    this.phaseTime = 0;
    this.object3D.visible = true;
    return this;
  }
  stopImmediate() {
    this.stop();
    this.impact.reset();
    this.state = EffectLifecycle.FINISHED;
    this.playing = false;
    this.object3D.visible = false;
    return this;
  }
  setComponentVisible(name, visible) {
    if (!(name in this.componentRoots)) return this;
    const next = Boolean(visible);
    this.visibility[name] = next;
    this.config.visibility[name] = next;
    if (name === "mainLightning") this.proceduralBeam.mesh.visible = next && this.object3D.visible;
    else if (name === "branches") {
      const u = this.proceduralBeam.material.uniforms;
      u.uPrimaryVisible.value = next && this.config.proceduralPrimaryVisible !== false ? 1 : 0;
      u.uSecondaryVisible.value = next && this.visibility.subBranches !== false && this.config.proceduralSecondaryVisible !== false ? 1 : 0;
    } else if (name === "subBranches") {
      this.proceduralBeam.material.uniforms.uSecondaryVisible.value = next && this.visibility.branches !== false && this.config.proceduralSecondaryVisible !== false ? 1 : 0;
    } else this.componentRoots[name].visible = next;
    return this;
  }
  setGroundRadiusDiagnostic(visible) {
    this.groundArcs?.setRadiusDiagnostic(visible);
    return this;
  }
  setGroundDiagnostic(mode, temporary = true) {
    this.groundArcs?.setDiagnostic(mode, temporary);
    return this;
  }
  setDiagnosticMode(mode) {
    this.diagnosticMode = mode;
  }
  applySettings(values = {}) {
    const finalizePresetCapacity = Boolean(values.qualityPreset && !this.presetCapacityFinalized && this.state === EffectLifecycle.IDLE && !this.playing && !this.proceduralBeam?.initialized);
    const oldRestrikeSchedule = [this.config.proceduralRestrikeEnabled, this.config.proceduralRestrikeFrequency, this.config.proceduralRestrikeTimingVariation, this.config.randomSeed].join("|");
    if (values.qualityPreset) {
      Object.assign(this.config, ThunderBoltQualityPresets[values.qualityPreset] || {}, { qualityPreset: values.qualityPreset });
    }
    const { visibility, ...otherValues } = values;
    if (Object.prototype.hasOwnProperty.call(values, "groundArcDiagnostic")) this.groundArcs.diagnosticOverride = null;
    if (this.hasExplicitSpawnDuration) delete otherValues.sustainedDuration;
    if (Object.prototype.hasOwnProperty.call(values, "proceduralBeamDisplacement") && !Object.prototype.hasOwnProperty.call(values, "proceduralLargeDisplacementStrength")) otherValues.proceduralLargeDisplacementStrength = values.proceduralBeamDisplacement;
    if (Object.prototype.hasOwnProperty.call(values, "proceduralDisplacementFrequency") && !Object.prototype.hasOwnProperty.call(values, "proceduralLargeDisplacementFrequency")) otherValues.proceduralLargeDisplacementFrequency = values.proceduralDisplacementFrequency;
    Object.assign(this.config, otherValues);
    if (this.hasExplicitSpawnDuration) this.config.loop = false;
    if (!this.hasExplicitSpawnDuration && Object.prototype.hasOwnProperty.call(values, "sustainedDuration")) {
      this.requestedSustainedDuration = Math.max(0, Number(this.config.sustainedDuration) || 0);
      this.effectiveSustainedDuration = this.requestedSustainedDuration;
    }
    const newRestrikeSchedule = [this.config.proceduralRestrikeEnabled, this.config.proceduralRestrikeFrequency, this.config.proceduralRestrikeTimingVariation, this.config.randomSeed].join("|");
    if (newRestrikeSchedule !== oldRestrikeSchedule || Object.prototype.hasOwnProperty.call(values, "sustainedDuration")) {
      this.buildRestrikeSchedule(this.state === EffectLifecycle.SUSTAINED ? this.phaseTime : 0);
    }
    if (visibility) Object.assign(this.config.visibility, visibility);
    this.visibility = { ...this.config.visibility };
    if (Object.prototype.hasOwnProperty.call(values, "animationSpeed")) this.playbackRate = Number(this.config.animationSpeed) || 1;
    this.loop = Boolean(this.config.loop);
    this.proceduralBeam.applySettings(this.config, finalizePresetCapacity);
    this.groundArcs.applySettings(this.config);
    this.sparks.applySettings(this.config, finalizePresetCapacity);
    this.impact.applySettings(this.config);
    this.smoke.applySettings(this.config, finalizePresetCapacity);
    this.stormCloud.applySettings(this.config);
    if (finalizePresetCapacity) this.presetCapacityFinalized = true;
    this.config.lightningRenderMode = "procedural";
    this.proceduralBeam.mesh.visible = this.visibility.mainLightning !== false && this.object3D.visible;
    return this;
  }
  setPosition(x, y, z) {
    this.object3D.position.set(x, y, z);
    return this;
  }
  setSpeed(value) {
    if (!Number.isFinite(value) || value <= 0) throw new RangeError("Speed must be greater than 0.");
    this.spawnSpeed = value;
    return this;
  }
  resume() {
    if (this.state === EffectLifecycle.FINISHED) this.restart();
    else this.play();
    return this;
  }
  isFinished() {
    return this.state === EffectLifecycle.FINISHED;
  }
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
    const impactTriangles = this.object3D.visible ? (this.impact.initialFlashGroup.visible ? 4 : 0) + (this.impact.plasma.visible ? 2 : 0) + (this.impact.shockwave.visible ? Math.min(this.impact.shockwave.geometry.drawRange.count, this.impact.shockwave.geometry.index?.count ?? this.impact.shockwave.geometry.attributes.position.count) / 3 : 0) : 0;
    const smokeTriangles = this.object3D.visible && this.smoke.cloud.mesh.visible ? (this.smoke.cloud.geometry.drawRange.count === Infinity ? this.smoke.cloud.geometry.index.count : this.smoke.cloud.geometry.drawRange.count) / 3 * this.smoke.cloud.geometry.instanceCount : 0;
    const stormCloudTriangles = this.object3D.visible && this.stormCloud.cloud.mesh.visible ? (this.stormCloud.cloud.geometry.drawRange.count === Infinity ? this.stormCloud.cloud.geometry.index.count : this.stormCloud.cloud.geometry.drawRange.count) / 3 * this.stormCloud.cloud.geometry.instanceCount : 0;
    const impactDrawCalls = this.object3D.visible ? (this.impact.initialFlashGroup.visible ? 2 : 0) + (this.impact.plasma.visible ? 1 : 0) + (this.impact.shockwave.visible ? 1 : 0) : 0;
    const totalTriangles = beamTriangles + groundTriangles + impactTriangles + smokeTriangles + stormCloudTriangles;
    const otherDrawCalls = 0;
    const smokeDrawCalls = this.object3D.visible ? Number(this.smoke.cloud.mesh.visible) + Number(this.stormCloud.cloud.mesh.visible) : 0;
    const totalEffectDrawCalls = Number(beamVisible) + groundDrawCalls + impactDrawCalls + smokeDrawCalls + otherDrawCalls;
    return { instanceId: this.instanceId, state: this.state, phaseElapsed: this.phaseTime, elapsedSimulationTime: this.elapsed, elapsedRealTime: this.elapsedRealTime, activeLightningSegments: this.proceduralBeam.count, activeBranches: this.proceduralBeam.visiblePrimary, activeSubBranches: this.proceduralBeam.visibleSecondary, activeGroundArcs: this.groundArcs.activeArcs, activeGroundBranches: this.groundArcs.activeBranches, groundArcDrawCalls: groundDrawCalls, groundArcTriangles: groundTriangles, groundArcVertices: this.object3D.visible ? ground.vertices : 0, groundArcAllocatedVertexCapacity: ground.allocatedVertexCapacity, groundArcTextureCount: ground.textureCount, groundSubmittedIndexCount: this.object3D.visible ? ground.submittedIndexCount : 0, groundAllocatedIndexCapacity: ground.allocatedIndexCapacity, groundUnusedIndexCapacity: ground.allocatedIndexCapacity - (this.object3D.visible ? ground.submittedIndexCount : 0), impactDrawCalls, activeSparks: this.sparks.activeCount, activeSmokeParticles: this.smoke.activeCount, smokeAnimationActive: Boolean(this.playing && this.smoke.activeCount > 0), beamAnimationFrozen: beamFrozen, branchAnimationFrozen: this.proceduralBeam.frozen, electricalAnimationFrozen: beamFrozen, electricalAnimationClock: this.proceduralBeam.animationClock, pathEvolutionClock: this.proceduralBeam.pathClock, restrikesEnabled: Boolean(this.config.proceduralRestrikeEnabled), restrikeIntensity: this.proceduralBeam.restrikeAmount, activePrimaryBranches: this.proceduralBeam.visiblePrimary, activeSecondaryBranches: this.proceduralBeam.visibleSecondary, orphanedSecondaryBranches: this.proceduralBeam.orphanedSecondaryBranches, maximumBranchAttachmentError: this.proceduralBeam.maxBranchAttachmentError, branchRegenerationEnabled: Boolean(procedural && this.config.proceduralBranchEnabled !== false && this.state !== EffectLifecycle.DISSIPATING && !this.proceduralBeam.frozen), endingElapsed, lightningRenderMode: this.config.lightningRenderMode, beamDiagnostic: this.config.proceduralDiagnostic, beamDrawCalls: beamVisible ? 1 : 0, beamSegments: this.proceduralBeam.count, primaryBeamBranches: this.proceduralBeam.activePrimary, secondaryBeamBranches: this.proceduralBeam.activeSecondary, mainBoltTriangles, primaryBranchTriangles, secondaryBranchTriangles, impactTriangles, smokeTriangles, otherTriangles: stormCloudTriangles, totalEffectTriangles: totalTriangles, totalEffectDrawCalls, beamAllocatedIndexCapacity: this.proceduralBeam.geometry.index.count, beamSubmittedIndexCount: beamVisible ? this.proceduralBeam.geometry.drawRange.count : 0, beamUnusedIndexCapacity: this.proceduralBeam.geometry.index.count - (beamVisible ? this.proceduralBeam.geometry.drawRange.count : 0), requestedDuration: this.requestedSustainedDuration, effectiveSustainedDuration: sustainedDuration, sustainedElapsed, sustainedRemaining: Math.max(0, sustainedDuration - sustainedElapsed), totalSimulationElapsed: this.elapsed, totalRealElapsed: this.elapsedRealTime, animationSpeed: this.playbackRate * this.spawnSpeed, activeLights: [this.impact.impactLight, this.impact.upperLight].filter((light) => light.visible && light.intensity > 0).length, brightness: { core: this.config.proceduralCoreBrightness, glow: this.config.proceduralGlowBrightness, branches: this.config.proceduralBranchBrightness }, position: this.object3D.position.toArray(), radiusMultiplier: this.spawnInfo?.radius ?? 1, scaleMultiplier: this.spawnInfo?.scale ?? 1, animationSpeedMultiplier: this.spawnInfo?.speed ?? this.spawnSpeed };
  }
  getRuntimeDiagnostics() {
    return this.getDiagnostics();
  }
  setAdaptiveQuality(settings = {}) {
    if (!this.adaptiveQualityBase) {
      const keys = ["sparkCount", "sparkEmissionRate", "smokeCount", "smokeEmissionRate", "stormCloudCount", "proceduralPrimaryBranchCount", "proceduralSecondaryBranchCount", "groundArcCount", "groundArcBranchCount"];
      this.adaptiveQualityBase = Object.fromEntries(keys.map((key) => [key, this.config[key]]));
      this.adaptiveVisibility = { ...this.config.visibility };
      this.adaptiveShockwaveEnabled = this.config.shockwaveEnabled !== false;
    }
    const scale = (key, multiplier = 1) => {
      const base = Number(this.adaptiveQualityBase[key]) || 0;
      const factor = Number.isFinite(Number(multiplier)) ? Math.max(0, Number(multiplier)) : 1;
      this.config[key] = Math.max(base > 0 && factor > 0 ? 1 : 0, Math.floor(base * factor));
    };
    scale("sparkCount", settings.particleMultiplier);
    scale("sparkEmissionRate", settings.particleMultiplier);
    scale("smokeCount", settings.smokeMultiplier);
    scale("smokeEmissionRate", settings.smokeMultiplier);
    scale("stormCloudCount", settings.smokeMultiplier);
    scale("proceduralPrimaryBranchCount", settings.branchMultiplier);
    scale("proceduralSecondaryBranchCount", settings.branchMultiplier);
    scale("groundArcCount", settings.groundArcMultiplier);
    scale("groundArcBranchCount", settings.groundArcMultiplier);
    const minimal = settings.secondaryEffects === "MINIMAL";
    const reduced = settings.secondaryEffects !== "FULL";
    this.setComponentVisible("shockwave", this.adaptiveVisibility.shockwave !== false && !minimal);
    this.setComponentVisible("plasmaGlow", this.adaptiveVisibility.plasmaGlow !== false && !minimal);
    this.setComponentVisible("stormCloud", this.adaptiveVisibility.stormCloud !== false && !reduced);
    this.config.shockwaveEnabled = this.adaptiveShockwaveEnabled && !minimal;
    return this;
  }
  resetEffect() {
    this.phaseTime = 0;
    this.restrikeEventIndex = 0;
    this.sustainedElapsed = 0;
    this.endingElapsed = 0;
    this.endingStarted = false;
    this.impactTriggered = false;
    this.smokeEmissionStopped = false;
    this.elapsed = 0;
    this.elapsedRealTime = 0;
    this.state = EffectLifecycle.IDLE;
    this.playing = false;
    this.object3D.visible = false;
    this.proceduralBeam.reset();
    this.proceduralBeam.mesh.visible = false;
    this.groundArcs.reset();
    this.sparks.points.visible = false;
    this.sparks.reset?.();
    this.impact.reset();
    this.impact.update(0, 0, "IDLE", 0);
    this.smoke.reset?.();
    this.smoke.cloud.mesh.visible = false;
    this.stormCloud.cloud.mesh.visible = false;
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.playing = false;
    this.components.forEach((component) => component.dispose?.());
    super.dispose();
    for (const url of this.acquiredTextureUrls) releaseTexture(url);
    this.acquiredTextureUrls.length = 0;
  }
};
function spawnThunderBolt(x, y, z, duration, radius = 1, scale = 1, speed = 1, options = {}) {
  if (![x, y, z, duration, radius, scale, speed].every(Number.isFinite) || duration < 0 || radius <= 0 || scale <= 0 || speed <= 0) throw new RangeError("spawnThunderBolt parameters are invalid");
  const base = thunderBoltConfig(options.tuning || {});
  const config = { ...base, sustainedDuration: duration, loop: false, impactRadius: base.impactRadius * radius, groundSpreadRadius: base.groundSpreadRadius * radius, groundArcMinimumLength: base.groundArcMinimumLength * radius, groundArcMaximumLength: base.groundArcMaximumLength * radius, groundArcRadiusMultiplier: radius, shockwaveRadiusMultiplier: radius };
  const effect = new ThunderBoltEffect({ ...config, position: new THREE10.Vector3(x, y, z), spawnSpeed: speed, scene: options.scene, lightManager: options.lightManager, textureUrls: options.textureUrls, textures: options.textures, instanceId: options.instanceId, spawnInfo: { x, y, z, duration, radius, scale, speed } });
  effect.object3D.scale.multiplyScalar(scale);
  return effect;
}

// src/vfx/thunderbolt-vfx/runtime/particles/export/ThunderBoltSystem.js
var QUALITY = /* @__PURE__ */ new Set(["low", "medium", "high"]);
var TEXTURE_KEYS = ["glow", "impact", "smoke"];
var clone = (value) => JSON.parse(JSON.stringify(value));
var normalizeQuality = (value) => {
  const quality = String(value || "medium").toLowerCase();
  if (!QUALITY.has(quality)) throw new RangeError(`Unknown ThunderBolt quality preset: ${value}`);
  return quality;
};
var ThunderBoltHandle = class {
  #system;
  #effect;
  constructor(system, effect) {
    this.#system = system;
    this.#effect = effect;
  }
  get id() {
    return this.#effect.instanceId;
  }
  get state() {
    return this.#effect.state;
  }
  get lifecycleState() {
    return this.#effect.state;
  }
  stop() {
    if (this.#system._has(this)) this.#effect.stop();
    return this;
  }
  stopGracefully() {
    return this.stop();
  }
  stopImmediate() {
    this.#system._remove(this);
    return this;
  }
  pause() {
    if (this.#system._has(this)) this.#effect.pause();
    return this;
  }
  resume() {
    if (this.#system._has(this)) this.#effect.resume();
    return this;
  }
  isFinished() {
    return this.#effect.isFinished() || !this.#system._has(this);
  }
  setPosition(x, y, z) {
    if (this.#system._has(this)) this.#effect.setPosition(x, y, z);
    return this;
  }
  setSpeed(speed) {
    if (this.#system._has(this)) this.#effect.setSpeed(speed);
    return this;
  }
  dispose() {
    return this.stopImmediate();
  }
};
var ThunderBoltSystem = class _ThunderBoltSystem {
  #instances = /* @__PURE__ */ new Map();
  static automaticScenes = /* @__PURE__ */ new WeakMap();
  constructor({ scene, camera = null, quality, config = {}, lightManager = null, assetBaseUrl = null } = {}) {
    if (!scene?.add) throw new TypeError("ThunderBoltSystem requires a host Three.js scene.");
    this.scene = scene;
    this.camera = camera;
    this.config = {
      ...clone(ThunderBoltDefaults),
      offscreenOptimization: true,
      offscreenMargin: 2,
      ...clone(config),
      visibility: { ...clone(ThunderBoltDefaults.visibility), ...config.visibility || {} },
      sharedLighting: { budget: 4, evaluationInterval: 100, transitionDuration: 150, initialFadeInDuration: 30, minimumAssignmentTime: 300, prioritizeVisible: true, ...config.sharedLighting || {} }
    };
    this.quality = normalizeQuality(quality || config.qualityPreset || this.config.qualityPreset || "medium");
    this.config.qualityPreset = this.quality;
    this.configOverrides = clone(config);
    this.applyQualityOnSpawn = quality !== void 0 || Object.prototype.hasOwnProperty.call(config, "qualityPreset");
    this.textures = null;
    this.textureUrls = null;
    this.preloadPromise = null;
    this.initialized = false;
    this.disposed = false;
    this.frameMatrix = new THREE11.Matrix4();
    this.frustum = new THREE11.Frustum();
    this.frameContext = { frustum: this.frustum, margin: this.config.offscreenMargin, enabled: this.config.offscreenOptimization !== false, evaluationMs: 0, showBounds: false };
    this._textureReferencesHeld = false;
    this._retainedMaterials = [];
    this.adaptiveQuality = {
      smokeMultiplier: 1,
      particleMultiplier: 1,
      branchMultiplier: 1,
      groundArcMultiplier: 1,
      maxDynamicLights: 4,
      secondaryEffects: "FULL"
    };
    this._automaticRecord = null;
    const hostManager = lightManager || scene.userData?.particleLightManager || null;
    if (hostManager) {
      this.lightManager = hostManager;
      this.managesLightManagerUpdates = false;
    } else {
      this.lightManager = ParticleLightManager.forScene(scene, this.config.sharedLighting);
      let record = _ThunderBoltSystem.automaticScenes.get(scene);
      let createdRecord = false;
      if (!record || record.manager.disposed) {
        record = { manager: this.lightManager, systems: /* @__PURE__ */ new Set(), updateOwner: null };
        _ThunderBoltSystem.automaticScenes.set(scene, record);
        createdRecord = true;
      }
      record.systems.add(this);
      if (!record.updateOwner) record.updateOwner = this;
      this._automaticRecord = record;
      this.managesLightManagerUpdates = record.updateOwner === this;
      if (createdRecord) this.lightManager.setSettings(this.config.sharedLighting);
    }
    const packageTextures = new URL(
      /* @vite-ignore */
      "./textures/",
      import.meta.url
    );
    const baseUrl = assetBaseUrl ? new URL(assetBaseUrl, import.meta.url) : packageTextures;
    if (!baseUrl.pathname.endsWith("/")) baseUrl.pathname += "/";
    this.textureUrls = Object.fromEntries(TEXTURE_KEYS.map((key) => [key, new URL(THUNDERBOLT_TEXTURES[key].split("/").pop(), baseUrl).href]));
  }
  /** Load and validate every texture before spawning. Safe to call repeatedly. */
  preload() {
    if (this.disposed) return Promise.reject(new Error("ThunderBoltSystem has been disposed."));
    if (this.initialized) return Promise.resolve(this);
    if (this.preloadPromise) return this.preloadPromise;
    this.preloadPromise = Promise.resolve().then(() => {
      if (this.disposed) throw new Error("ThunderBoltSystem has been disposed.");
      this.textures = {};
      this._textureReferencesHeld = true;
      for (const key of TEXTURE_KEYS) this.textures[key] = loadTexture(this.textureUrls[key], { name: `${key}.png`, component: "ThunderBolt standalone runtime" });
      const records2 = getTextureRecords();
      return Promise.all(Object.values(this.textureUrls).map((url) => records2.find((record) => record.url === url)?.promise || Promise.reject(new Error(`No texture load record for ${url}`))));
    }).then(() => {
      if (this.disposed) throw new Error("ThunderBoltSystem was disposed during preload.");
      this.initialized = true;
      return this;
    }).catch((error) => {
      this._releaseTextures();
      this.preloadPromise = null;
      throw new Error(`ThunderBolt texture preload failed: ${error?.message || error}`);
    });
    return this.preloadPromise;
  }
  init() {
    return this.preload();
  }
  isReady() {
    return this.initialized && !this.disposed;
  }
  spawnThunderBolt(x, y, z, duration, radius = 1, scale = 1, speed = 1) {
    if (this.disposed) throw new Error("ThunderBoltSystem has been disposed.");
    if (!this.isReady()) throw new Error("Call and await preload() before spawning a ThunderBolt.");
    const tuning = { ...this.config };
    delete tuning.qualityPreset;
    const effect = spawnThunderBolt(x, y, z, duration, radius, scale, speed, {
      tuning,
      scene: this.scene,
      lightManager: this.lightManager,
      textures: this.textures,
      textureUrls: this.textureUrls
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
    if (values.qualityPreset !== void 0) this.setQuality(values.qualityPreset);
    const { qualityPreset, ...rest } = values;
    this.config = { ...this.config, ...clone(rest), visibility: { ...this.config.visibility, ...rest.visibility || {} }, sharedLighting: { ...this.config.sharedLighting, ...rest.sharedLighting || {} } };
    this.configOverrides = { ...this.configOverrides, ...clone(rest), visibility: { ...this.configOverrides.visibility || {}, ...rest.visibility || {} }, sharedLighting: { ...this.configOverrides.sharedLighting || {}, ...rest.sharedLighting || {} } };
    for (const effect of this.#instances.values()) {
      effect.applySettings(rest);
      effect.offscreenOptimizationEnabled = this.config.offscreenOptimization !== false;
    }
    if (this._automaticRecord && rest.sharedLighting) this.lightManager.setSettings(this.config.sharedLighting);
    return this;
  }
  getConfig() {
    return clone(this.config);
  }
  getActiveCount() {
    return this.#instances.size;
  }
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
  stopAll() {
    for (const effect of this.#instances.values()) effect.stop();
    return this;
  }
  clear() {
    for (const handle of this.#instances.keys()) this._remove(handle);
    return this;
  }
  stopAllImmediate() {
    return this.clear();
  }
  _has(handle) {
    return this.#instances.has(handle);
  }
  retainShaderProgramsFor(handle) {
    const effect = this.#instances.get(handle);
    if (effect) this._retainRepresentativeMaterials(effect);
    return this;
  }
  _retainRepresentativeMaterials(effect) {
    if (this._retainedMaterials.length) return;
    const materials = /* @__PURE__ */ new Set();
    effect.object3D.traverse((object) => {
      const value = object.material;
      if (value) (Array.isArray(value) ? value : [value]).forEach((material) => materials.add(material));
    });
    for (const material of materials) {
      if (this._retainedMaterials.length >= 13) {
        material.dispose();
        continue;
      }
      const dispose = material.dispose;
      const hadOwnDispose = Object.prototype.hasOwnProperty.call(material, "dispose");
      material.dispose = () => {
      };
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
        _ThunderBoltSystem.automaticScenes.delete(this.scene);
      }
      this._automaticRecord = null;
    }
  }
};
export {
  ParticleLightManager,
  THUNDERBOLT_CONFIG,
  THUNDERBOLT_QUALITY_PRESETS,
  THUNDERBOLT_RUNTIME_DEFAULTS,
  ThunderBoltDefaults,
  ThunderBoltSystem as ThunderBoltEffect,
  ThunderBoltHandle,
  ThunderBoltQualityPresets,
  ThunderBoltSystem,
  thunderBoltConfig
};
