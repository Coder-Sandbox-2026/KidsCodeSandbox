import * as THREE from 'three';

/** One reusable point-light pool per scene. The preview owns and updates its manager. */
export class ParticleLightManager {
  static sceneManagers = new WeakMap();
  static forScene(scene, options) {
    let manager = this.sceneManagers.get(scene);
    if (!manager || manager.disposed) { manager = new ParticleLightManager(scene, options); this.sceneManagers.set(scene, manager); }
    return manager;
  }

  constructor(scene, options = {}) {
    if (!scene?.add) throw new TypeError('ParticleLightManager requires a Three.js scene.');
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
    this.requests = new Map();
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
    this.chosenIds = new Set();
    this.reservedIds = new Set();
    this.diagnosticIds = new Set();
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
      const light = new THREE.PointLight(0xffffff, 0, 1, 2);
      light.castShadow = false;
      this.scene.add(light);
      this.slots.push({ light, id: null, nextId: null, fade: 0, fadePhase: 'initial-in', assignedAt: -Infinity, lastRequest: { position: new THREE.Vector3(), color: 0xffffff, intensity: 0, distance: 1, decay: 2 }, position: new THREE.Vector3() });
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
      slot.fadePhase = 'initial-in';
    }
    this.evalElapsed = Infinity;
    this.evaluate(this.lastCamera);
  }

  setSettings(values = {}) {
    if (values.budget !== undefined) this.setBudget(values.budget);
    if (values.evaluationInterval !== undefined) this.evaluationInterval = Math.max(0, Number(values.evaluationInterval) || 0);
    if (values.transitionDuration !== undefined) {
      this.transitionDuration = Math.max(2, Number(values.transitionDuration) || 2);
      this.reassignmentFadeOutDuration = this.transitionDuration / 2;
      this.reassignmentFadeInDuration = this.transitionDuration / 2;
    }
    if (values.initialFadeInDuration !== undefined) this.initialFadeInDuration = Math.max(1, Number(values.initialFadeInDuration) || 1);
    if (values.reassignmentFadeOutDuration !== undefined) this.reassignmentFadeOutDuration = Math.max(1, Number(values.reassignmentFadeOutDuration) || 1);
    if (values.reassignmentFadeInDuration !== undefined) this.reassignmentFadeInDuration = Math.max(1, Number(values.reassignmentFadeInDuration) || 1);
    if (values.minimumAssignmentTime !== undefined) this.minimumAssignmentTime = Math.max(0, Number(values.minimumAssignmentTime) || 0);
    if (values.prioritizeVisible !== undefined) this.prioritizeVisible = Boolean(values.prioritizeVisible);
    this.evalElapsed = Infinity;
  }

  request(data) {
    if (!data?.id) throw new TypeError('Light request requires a unique id.');
    if (data.enabled === false || data.active === false || data.visible === false || !(data.intensity > 0)) { this.release(data.id); return; }
    let request = this.requests.get(data.id);
    const isNew = !request;
    if (!request) {
      request = { id: data.id, position: new THREE.Vector3(), category: '', intensity: 0, color: 0xffffff, distance: 1, decay: 2, priority: 0, boundsRadius: 0, active: true, visible: true, screenVisible: true, requestOrder: this.requests.size };
      this.requests.set(data.id, request);
    }
    request.position.copy(data.position);
    request.category = data.category ?? '';
    request.intensity = data.intensity;
    request.color = data.color ?? 0xffffff;
    request.distance = data.distance ?? 1;
    request.decay = data.decay ?? 2;
    request.priority = data.priority ?? 0;
    request.boundsRadius = Math.max(0, data.boundsRadius ?? request.distance);
    request.active = true;
    request.visible = true;
    if (isNew && this.slots.some(slot => slot.id === null && slot.nextId === null)) this.evalElapsed = Infinity;
  }

  release(id) {
    if (!this.requests.has(id)) return;
    const old = this.requests.get(id);
    this.requests.delete(id);
    // Snapshot values into any owning slot so reset/reuse cannot move a fading light.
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
        slot.fadePhase = 'fade-out';
      }
      if (slot.nextId === id) slot.nextId = null;
    }
    this.evalElapsed = Infinity;
  }

  update(dt, camera = null) {
    const delta = Math.max(0, Number(dt) || 0);
    this.clock += delta * 1000;
    this.evalElapsed += delta * 1000;
    this.lastCamera = camera || this.lastCamera;
    const reassignmentPending = this.slots.some(slot => slot.nextId !== null);
    if (this.evalElapsed >= this.evaluationInterval || reassignmentPending) {
      this.evalElapsed = Number.isFinite(this.evalElapsed) ? this.evalElapsed % Math.max(1, this.evaluationInterval) : 0;
      this.evaluate(this.lastCamera);
    }
    for (const slot of this.slots) {
      if (slot.nextId !== null) {
        slot.fadePhase = 'fade-out';
        slot.fade = Math.max(0, slot.fade - delta * 1000 / this.reassignmentFadeOutDuration);
        if (slot.fade === 0) {
          slot.id = slot.nextId;
          slot.nextId = null;
          slot.assignedAt = this.clock;
          slot.fadePhase = 'reassign-in';
          this.assignmentChanges++;
        }
      } else if (!this.requests.has(slot.id)) {
        slot.fadePhase = 'fade-out';
        slot.fade = Math.max(0, slot.fade - delta * 1000 / this.reassignmentFadeOutDuration);
        if (slot.fade === 0) {
          if (slot.id !== null) this.assignmentChanges++;
          slot.id = null;
          slot.fadePhase = 'initial-in';
          slot.lastRequest.color = 0xffffff;
          slot.lastRequest.intensity = 0;
          slot.lastRequest.distance = 1;
          slot.lastRequest.decay = 2;
        }
      } else if (slot.fade < 1) {
        const duration = slot.fadePhase === 'initial-in' ? this.initialFadeInDuration : this.reassignmentFadeInDuration;
        slot.fade = Math.min(1, slot.fade + delta * 1000 / duration);
        if (slot.fade === 1) slot.fadePhase = 'steady';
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
    // Existing winning assignments remain in place. Vacant slots only reserve
    // currently unowned winners, preventing duplicate owners and reservations.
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
        if (candidate.id !== slot.id && !reserved.has(candidate.id)) { desired = candidate; break; }
      }
      if (!desired) { slot.nextId = null; continue; }
      const canSwitch = !current || this.clock - slot.assignedAt >= this.minimumAssignmentTime;
      const improvement = current ? this.score(desired) - this.score(current) : Infinity;
      if (canSwitch && (improvement >= 15 || !current)) {
        reserved.add(desired.id);
        if (slot.id === null) {
          slot.id = desired.id;
          slot.nextId = null;
          slot.fade = 0;
          slot.fadePhase = 'initial-in';
          slot.assignedAt = this.clock;
          this.assignmentChanges++;
        } else slot.nextId = desired.id;
      } else if (slot.nextId !== null && !chosenIds.has(slot.nextId)) slot.nextId = null;
    }
  }

  score(request) {
    const distance = this.cameraPosition.distanceTo(request.position);
    const visibleBonus = this.prioritizeVisible && request.screenVisible ? 150 : 0;
    const impactBonus = request.category === 'impact' ? 1000 : 0;
    return request.priority + impactBonus + visibleBonus + Math.min(100, request.intensity * 5) - distance;
  }

  diagnostics() {
    let assigned = 0, pending = 0, active = 0;
    const owners = this.diagnosticIds;
    owners.clear();
    for (const slot of this.slots) {
      if (slot.id && this.requests.has(slot.id)) { assigned++; owners.add(slot.id); }
      if (slot.nextId !== null) { pending++; owners.add(slot.nextId); }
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
    if (ParticleLightManager.sceneManagers.get(this.scene) === this) ParticleLightManager.sceneManagers.delete(this.scene);
  }
}
