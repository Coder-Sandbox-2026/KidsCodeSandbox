import * as THREE from 'three';
import { DRONE_DETECTION_STATES } from './PlayerDetection.js';
import { STUDENT_DRONE_CHASE_CONFIG } from './DroneController.js';
import { DRONE_MUZZLE_FORWARD_OFFSET } from './DroneHeadTracking.js';

export const DRONE_LASER_CONFIG = Object.freeze({
  shotIntervalSeconds: 1.15,
  visibilityRetrySeconds: 0.18,
  projectileSpeed: 22,
  projectileLifetimeSeconds: 1.4,
  projectileRange: 24,
  projectileRadius: 0.055,
  projectileLength: 0.22,
  visualLength: 0.5,
  coreDiameter: 0.065,
  envelopeDiameter: 0.13,
  sheathDiameter: 0.13,
  glowDiameter: 0.3,
  trailLength: 0.65,
  trailOpacity: 0.65,
  coreBrightness: 1.15,
  sheathBrightness: 1,
  envelopeOpacity: 0.28,
  glowIntensity: 0.85,
  energyAnimationIntensity: 0.12,
  projectileCoreVisible: true,
  projectileEnvelopeVisible: true,
  projectileSheathVisible: true,
  projectileGlowVisible: true,
  projectileTrailVisible: true,
  muzzleFlashSeconds: 0.18,
  muzzleFlashExpansionSeconds: 0.04,
  muzzleFlashFadeSeconds: 0.14,
  muzzleFlashInitialCoreDiameter: 0.15,
  muzzleFlashPeakCoreDiameter: 0.35,
  muzzleFlashPeakHaloDiameter: 0.5,
  muzzleFlashBrightness: 1,
  muzzleFlashDurationMultiplier: 1,
  muzzleFlashStarburst: true,
  muzzleFlashRing: true,
  muzzleFlashSparks: true,
  muzzleFlashSparkCount: 8,
  muzzleFlashSparkLifetime: 0.18,
  muzzleFlashSparkSpeedMin: 3,
  muzzleFlashSparkSpeedMax: 7,
  muzzleFlashSparkConeDegrees: 35,
  muzzleFlashStarburstDiameter: 0.75,
  muzzleFlashHaloDiameter: 0.85,
  muzzleFlashRingDiameter: 0.9,
  impactEffectSeconds: 0.32,
  aimToleranceDegrees: 8,
  playerKnockbackSpeed: 6,
  dynamicObjectImpulsePerMass: 3.5,
  npcKnockbackSpeed: 1.5,
  damageFlashSeconds: 0.28,
  damageFlashOpacity: 0.42,
  maxProjectiles: 32,
  maxMuzzleFlashes: 16,
  maxImpactEffects: 12,
  impactSparksPerHit: 6,
});

const SPARK_DIRECTIONS = Object.freeze([
  [1, 0.2, 0.1], [-1, 0.3, 0.15], [0.2, 1, -0.1], [-0.2, -1, 0.2],
  [0.15, 0.1, 1], [-0.1, 0.15, -1],
]);

function controllerFrom(entry) { return entry?.controller ?? entry ?? null; }

function bodyHandle(body) { return body?.handle; }

/** Shared, pooled laser firing and collision handling for every DroneController. */
export class DroneLaserSystem {
  constructor(engine, config = DRONE_LASER_CONFIG) {
    this.engine = engine;
    this.config = { ...DRONE_LASER_CONFIG, ...config };
    if (config && Object.hasOwn(config, 'sheathDiameter') && !Object.hasOwn(config, 'envelopeDiameter')) {
      this.config.envelopeDiameter = this.config.sheathDiameter;
    }
    if (config && Object.hasOwn(config, 'projectileSheathVisible') && !Object.hasOwn(config, 'projectileEnvelopeVisible')) {
      this.config.projectileEnvelopeVisible = this.config.projectileSheathVisible;
    }
    this.scene = engine?.sceneManager?.scene ?? engine?.scene ?? null;
    this.time = 0;
    this.disposed = false;
    this._shotState = new WeakMap();
    this._muzzleByController = new WeakMap();
    this._controllers = [];
    this._controllerSet = new Set();
    this._queryProjectile = null;
    this._projectileQueryFilter = collider => this._filterProjectileCollider(collider);
    this._aimPosition = new THREE.Vector3();
    this._muzzlePosition = new THREE.Vector3();
    this._forward = new THREE.Vector3(0, 0, 1);
    this._toTarget = new THREE.Vector3();
    this._segmentDirection = new THREE.Vector3();
    this._instanceTransform = new THREE.Object3D();
    this._localForward = new THREE.Vector3(0, 0, 1);
    this._trailPosition = new THREE.Vector3();
    this._instanceQuaternion = new THREE.Quaternion();
    this._normalizedInstanceDirection = new THREE.Vector3(0, 0, 1);
    this._instanceScale = new THREE.Vector3();
    this._dummyPosition = new THREE.Vector3(0, -10000, 0);
    this._identityRotation = { x: 0, y: 0, z: 0, w: 1 };
    this._ray = null;
    this._damageOverlay = null;
    this._damageFlashElapsed = Infinity;
    this._sphereShape = null;
    this._projectileGeometry = new THREE.SphereGeometry(1, 20, 16);
    this._projectileCoreGeometry = new THREE.SphereGeometry(1, 32, 24);
    this._projectileGlowGeometry = new THREE.PlaneGeometry(2, 2);
    this._projectileTrailGeometry = new THREE.CylinderGeometry(0.5, 0.002, 1, 16, 1, true);
    this._projectileTrailGeometry.rotateX(Math.PI / 2);
    this._flashCoreGeometry = new THREE.SphereGeometry(0.5, 12, 10);
    this._flashHaloGeometry = new THREE.SphereGeometry(0.5, 12, 10);
    this._flashRingGeometry = new THREE.RingGeometry(0.43, 0.5, 28);
    this._flashBurstGeometry = this._makeStarburstGeometry();
    this._flashCoreMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff, toneMapped: false, transparent: true, opacity: 1,
      blending: THREE.AdditiveBlending, depthTest: true, depthWrite: false,
    });
    this._flashGlowMaterial = new THREE.MeshBasicMaterial({
      color: 0xff3210, toneMapped: false, transparent: true, opacity: 0.9,
      blending: THREE.AdditiveBlending, depthTest: true, depthWrite: false,
    });
    this._flashHaloMaterial = new THREE.MeshBasicMaterial({
      color: 0xff1808, toneMapped: false, transparent: true, opacity: 0.45,
      blending: THREE.AdditiveBlending, depthTest: true, depthWrite: false,
    });
    this._flashBurstMaterial = this._makeFlashMaterial(0xff3b16);
    this._flashRingMaterial = this._makeFlashMaterial(0xff5530, 0.8, THREE.DoubleSide);
    this._glowMaterial = new THREE.MeshBasicMaterial({ color: 0xff2020, toneMapped: false });
    this._coreMaterial = new THREE.MeshBasicMaterial({ color: 0xfff5f5, toneMapped: false });
    this._envelopeMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0xff2020) },
        uOpacity: { value: this.config.envelopeOpacity },
        uBrightness: { value: this.config.sheathBrightness },
        uPulse: { value: 1 },
      },
      vertexShader: `
        varying vec3 vViewNormal;
        void main() {
          vec3 instanceScale = vec3(
            length(instanceMatrix[0].xyz),
            length(instanceMatrix[1].xyz),
            length(instanceMatrix[2].xyz)
          );
          mat3 instanceRotation = mat3(
            instanceMatrix[0].xyz / max(instanceScale.x, 0.00001),
            instanceMatrix[1].xyz / max(instanceScale.y, 0.00001),
            instanceMatrix[2].xyz / max(instanceScale.z, 0.00001)
          );
          vViewNormal = normalize(normalMatrix * instanceRotation * (normal / max(instanceScale, vec3(0.00001))));
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vViewNormal;
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform float uBrightness;
        uniform float uPulse;
        void main() {
          float facing = abs(normalize(vViewNormal).z);
          float softEdge = smoothstep(0.0, 0.42, facing);
          float alpha = uOpacity * uPulse * softEdge;
          gl_FragColor = vec4(uColor * uBrightness, alpha);
        }
      `,
      transparent: true, blending: THREE.AdditiveBlending, depthTest: true, depthWrite: false,
      side: THREE.FrontSide, toneMapped: false,
    });
    this._projectileHaloMaterial = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(0xff0000) }, uOpacity: { value: 0.85 }, uPulse: { value: 1 } },
      vertexShader: `
        varying vec2 vBillboardCoord;
        void main() {
          vec4 centerView = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          vec3 axisView = normalize(mat3(modelViewMatrix * instanceMatrix) * vec3(0.0, 0.0, 1.0));
          float projectedAxis = length(axisView.xy);
          vec2 along = axisView.xy / max(projectedAxis, 0.00001);
          if (projectedAxis < 0.00001) along = vec2(1.0, 0.0);
          vec2 across = vec2(-along.y, along.x);
          float halfWidth = length(instanceMatrix[0].xyz);
          float halfLength = length(instanceMatrix[2].xyz);
          float projectedLength = mix(halfWidth, halfLength, smoothstep(0.0, 0.3, projectedAxis));
          vec2 offset = along * position.x * projectedLength + across * position.y * halfWidth;
          vBillboardCoord = position.xy;
          gl_Position = projectionMatrix * vec4(centerView.xyz + vec3(offset, 0.0), 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vBillboardCoord;
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform float uPulse;
        void main() {
          float radius = length(vBillboardCoord);
          float edgeFade = 1.0 - smoothstep(0.62, 1.0, radius);
          float radialFalloff = exp(-4.2 * radius * radius);
          float alpha = radialFalloff * edgeFade * uOpacity * uPulse;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
      transparent: true, blending: THREE.AdditiveBlending, depthTest: true, depthWrite: false,
      side: THREE.FrontSide, toneMapped: false,
    });
    this._projectileTrailMaterial = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(0xff2020) }, uOpacity: { value: 0.65 } },
      vertexShader: `
        varying vec2 vUv;
        varying float vFacing;
        void main() {
          vUv = uv;
          vFacing = abs(normalize(mat3(modelViewMatrix * instanceMatrix) * normal).z);
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        varying float vFacing;
        uniform vec3 uColor;
        uniform float uOpacity;
        void main() {
          float along = clamp(vUv.y, 0.0, 1.0);
          float rearFade = smoothstep(0.0, 0.32, along);
          float silhouetteFade = smoothstep(0.0, 0.24, vFacing);
          float alpha = rearFade * silhouetteFade * uOpacity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
      transparent: true, blending: THREE.AdditiveBlending, depthTest: true, depthWrite: false,
      side: THREE.FrontSide, toneMapped: false,
    });
    this._projectileMesh = this._makeInstances(this.config.maxProjectiles, 'DroneLaserProjectiles');
    this._projectileCoreMesh = this._makeInstances(this.config.maxProjectiles, 'DroneLaserProjectileCores');
    this._projectileHaloMesh = this._makeInstances(this.config.maxProjectiles, 'DroneLaserProjectileHalos');
    this._projectileTrailMesh = this._makeInstances(this.config.maxProjectiles, 'DroneLaserProjectileTrails');
    this._projectileCoreMesh.geometry = this._projectileCoreGeometry;
    this._projectileHaloMesh.geometry = this._projectileGlowGeometry;
    this._projectileTrailMesh.geometry = this._projectileTrailGeometry;
    this._projectileCoreMesh.material = this._coreMaterial;
    this._projectileHaloMesh.material = this._projectileHaloMaterial;
    this._projectileTrailMesh.material = this._projectileTrailMaterial;
    this._projectileMesh.material = this._envelopeMaterial;
    this._projectileCoreMesh.renderOrder = 18;
    this._projectileMesh.renderOrder = 17;
    this._projectileHaloMesh.renderOrder = 16;
    this._projectileTrailMesh.renderOrder = 15;
    this._flashCoreMesh = this._makeFlashInstances(this.config.maxMuzzleFlashes, this._flashCoreGeometry, this._flashCoreMaterial, 'DroneLaserFlashCore');
    this._flashGlowMesh = this._makeFlashInstances(this.config.maxMuzzleFlashes, this._flashCoreGeometry, this._flashGlowMaterial, 'DroneLaserFlashGlow');
    this._flashHaloMesh = this._makeFlashInstances(this.config.maxMuzzleFlashes, this._flashHaloGeometry, this._flashHaloMaterial, 'DroneLaserFlashHalo');
    this._flashBurstMesh = this._makeFlashInstances(this.config.maxMuzzleFlashes, this._flashBurstGeometry, this._flashBurstMaterial, 'DroneLaserFlashStarburst');
    this._flashRingMesh = this._makeFlashInstances(this.config.maxMuzzleFlashes, this._flashRingGeometry, this._flashRingMaterial, 'DroneLaserFlashRing');
    this._sparkCapacity = this.config.maxMuzzleFlashes * 8;
    this._muzzleSparks = Array.from({ length: this._sparkCapacity }, () => ({ active: false, age: 0, lifetime: 0.18, position: new THREE.Vector3(), velocity: new THREE.Vector3(), size: 0.035 }));
    this._muzzleSparkMesh = this._makeFlashInstances(this._sparkCapacity, this._projectileGeometry, this._flashGlowMaterial, 'DroneLaserMuzzleSparks');
    this._sparkCapacity = this.config.maxImpactEffects * this.config.impactSparksPerHit;
    this._sparkMesh = this._makeInstances(this._sparkCapacity, 'DroneLaserImpactSparks');
    this.projectiles = Array.from({ length: this.config.maxProjectiles }, () => ({
      active: false,
      position: new THREE.Vector3(),
      previous: new THREE.Vector3(),
      velocity: new THREE.Vector3(),
      direction: new THREE.Vector3(0, 0, 1),
      muzzle: null,
      rotation: 0,
      burstX: 1,
      burstY: 1,
      coreLifetime: 0.1,
      burstLifetime: 0.15,
      glowLifetime: 0.2,
      ringLifetime: 0.18,
      age: 0,
      distance: 0,
      shooter: null,
      shooterBodyHandle: null,
      shooterColliderHandle: null,
    }));
    this.flashes = Array.from({ length: this.config.maxMuzzleFlashes }, () => ({
      active: false,
      age: 0,
      position: new THREE.Vector3(),
      direction: new THREE.Vector3(0, 0, 1),
      muzzle: null,
    }));
    const sparksPerImpact = this.config.impactSparksPerHit;
    this.impacts = Array.from({ length: this.config.maxImpactEffects }, () => ({
      active: false,
      age: 0,
      position: new THREE.Vector3(),
      sparks: Array.from({ length: sparksPerImpact }, () => ({
        position: new THREE.Vector3(),
        velocity: new THREE.Vector3(),
      })),
    }));
    this._initializeHiddenInstances();
    this._visualTestProjectile = null;
    this._initializeProjectileShape();
    this._installFlashDiagnostics();
    this._installProjectileDiagnostics();
  }

  _makeInstances(count, name) {
    const mesh = new THREE.InstancedMesh(this._projectileGeometry, this._glowMaterial, count);
    mesh.name = name;
    mesh.frustumCulled = false;
    this.scene?.add(mesh);
    return mesh;
  }

  _makeFlashInstances(count, geometry, material, name) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.renderOrder = 20;
    this.scene?.add(mesh);
    return mesh;
  }

  _makeFlashMaterial(color, opacity = 1, side = THREE.FrontSide) {
    return new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, opacity,
      blending: THREE.AdditiveBlending, depthTest: true, depthWrite: false, side });
  }

  _makeStarburstGeometry() {
    const positions = [], colors = [], indices = [];
    const rays = 7;
    const palette = [new THREE.Color(0xfff2df), new THREE.Color(0xffd5ad), new THREE.Color(0xff4018)];
    for (let ray = 0; ray < rays; ray++) {
      const angle = ray / rays * Math.PI * 2;
      const inner = 0.08 + (ray % 3) * 0.015;
      const tip = 0.36 + (ray % 3) * 0.065;
      const width = 0.025 + (ray % 2) * 0.012;
      const points = [
        [Math.cos(angle) * inner - Math.sin(angle) * width, Math.sin(angle) * inner + Math.cos(angle) * width],
        [Math.cos(angle) * tip, Math.sin(angle) * tip],
        [Math.cos(angle) * inner + Math.sin(angle) * width, Math.sin(angle) * inner - Math.cos(angle) * width],
      ];
      for (let i = 0; i < 3; i++) {
        positions.push(points[i][0], points[i][1], 0);
        const color = palette[i]; colors.push(color.r, color.g, color.b);
      }
      indices.push(ray * 3, ray * 3 + 1, ray * 3 + 2);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }

  _initializeHiddenInstances() {
    this._instanceTransform.position.copy(this._dummyPosition);
    this._instanceTransform.quaternion.identity();
    this._instanceTransform.scale.setScalar(0);
    this._instanceTransform.updateMatrix();
    for (const mesh of this._allPoolMeshes()) {
      for (let index = 0; index < mesh.count; index++) mesh.setMatrixAt(index, this._instanceTransform.matrix);
      mesh.userData.allocatedCapacity = mesh.instanceMatrix.count;
      mesh.count = 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  _allPoolMeshes() {
    return [this._projectileMesh, this._projectileCoreMesh, this._projectileHaloMesh,
      this._projectileTrailMesh, this._flashCoreMesh,
      this._flashGlowMesh, this._flashHaloMesh, this._flashBurstMesh, this._flashRingMesh,
      this._muzzleSparkMesh, this._sparkMesh];
  }

  _muzzleFlashVisualMeshes() {
    return [this._flashCoreMesh, this._flashGlowMesh,
      this._flashHaloMesh, this._flashBurstMesh, this._flashRingMesh];
  }

  _syncPoolRenderCounts() {
    const highestActive = (items, capacity, isActive = item => item.active) => {
      for (let i = items.length - 1; i >= 0; i--) if (isActive(items[i])) return Math.min(capacity, i + 1);
      return 0;
    };
    const set = (mesh, count) => {
      mesh.count = Math.max(0, Math.min(mesh.userData.allocatedCapacity, Math.trunc(count)));
    };
    const activeProjectileEnd = highestActive(this.projectiles, this._projectileMesh.userData.allocatedCapacity);
    const projectileCount = Math.max(activeProjectileEnd, this._visualTestProjectile ? this._visualTestProjectile.index + 1 : 0);
    for (const mesh of this._projectileVisualMeshes()) set(mesh, projectileCount);
    const flashCapacity = this._flashCoreMesh.userData.allocatedCapacity;
    const flashCount = highestActive(this.flashes, flashCapacity);
    for (const mesh of this._muzzleFlashVisualMeshes()) set(mesh, flashCount);
    set(this._muzzleSparkMesh, highestActive(this._muzzleSparks, this._muzzleSparkMesh.userData.allocatedCapacity));
    set(this._sparkMesh, highestActive(this.impacts, this._sparkMesh.userData.allocatedCapacity, impact => impact.active) * this.config.impactSparksPerHit);
  }

  getPoolDiagnostics() {
    const pools = {};
    const describe = (mesh, activeEffectRecords, activeEffectCount, activeInstances = activeEffectCount) => ({
      componentName: mesh.name,
      allocatedCapacity: mesh.userData.allocatedCapacity,
      activeEffectCount,
      activeInstances,
      submittedInstances: mesh.count,
      instancedMeshCount: mesh.count,
      renderedInstances: mesh.count,
      inactiveSubmittedSlots: Math.max(0, mesh.count - activeInstances),
      meshVisible: mesh.visible,
      activeEffectRecords,
    });
    const effects = records => records.flatMap((record, index) => record.active
      ? [{ index, age: record.age, position: record.position.toArray() }]
      : []);
    const particles = records => records.flatMap((record, index) => record.active
      ? [{ index, age: record.age, lifetime: record.lifetime, position: record.position.toArray(), velocity: record.velocity.toArray() }]
      : []);
    const impactEffects = this.impacts.flatMap((effect, effectIndex) => effect.active
      ? [{ effectIndex, age: effect.age, position: effect.position.toArray(), particleCount: effect.sparks.length }]
      : []);
    const projectileEffects = effects(this.projectiles);
    const flashEffects = effects(this.flashes);
    const projectileMeshes = this._projectileVisualMeshes();
    const flashMeshes = this._muzzleFlashVisualMeshes();
    for (const mesh of projectileMeshes) {
      pools[mesh.name] = describe(mesh, projectileEffects, projectileEffects.length,
        projectileEffects.length + (this._visualTestProjectile ? 1 : 0));
      pools[mesh.name].diagnosticVisualTest = this._visualTestProjectile ? {
        index: this._visualTestProjectile.index,
        position: this._visualTestProjectile.position.toArray(),
      } : null;
    }
    for (const mesh of flashMeshes) {
      pools[mesh.name] = describe(mesh, flashEffects, flashEffects.length);
    }
    pools[this._muzzleSparkMesh.name] = describe(this._muzzleSparkMesh,
      particles(this._muzzleSparks), this._muzzleSparks.filter(spark => spark.active).length);
    pools[this._sparkMesh.name] = describe(this._sparkMesh, impactEffects, impactEffects.length,
      impactEffects.length * this.config.impactSparksPerHit);
    return pools;
  }

  _initializeProjectileShape() {
    const physics = this.engine?.physics;
    try {
      this._sphereShape = physics?.RAPIER?.ColliderDesc?.ball?.(
        Math.max(0.01, Number(this.config.projectileRadius) || 0.055),
      )?.shape ?? null;
    } catch { this._sphereShape = null; }
  }

  _registerController(value) {
    const controller = controllerFrom(value);
    if (!controller || this._controllerSet.has(controller)) return;
    this._controllerSet.add(controller);
    this._controllers.push(controller);
  }

  _visitControllers() {
    this._controllers.length = 0;
    this._controllerSet.clear();
    for (const drone of this.engine?.level?.drones ?? []) this._registerController(drone);
    for (const drone of this.engine?.drones ?? []) this._registerController(drone);
    const instances = this.engine?.studentDrones?.instances;
    if (instances?.values) {
      for (const record of instances.values()) this._registerController(record?.controller ?? record);
    } else {
      for (const record of this.engine?.studentDrones?.getEntries?.() ?? []) this._registerController(record);
    }
  }

  _attackEnabled(controller) {
    if (controller.studentCreated) {
      return controller.studentBehavior?.attack === true
        && controller.studentBehavior?.capture !== true
        && controller.studentMode !== 'CATCH';
    }
    return controller.config?.playerDetectionEnabled !== false;
  }

  _hasActiveTarget(controller) {
    const detection = controller.detection;
    if (!detection) return false;
    const threshold = Math.max(0, Number(detection.config?.detectionMinimumVisibleRatio) || 0.4);
    if (controller.studentCreated) {
      const chaseIsVisible = controller.studentBehavior?.chase === true
        && (controller.studentMode === 'CHASE' || controller.studentMode === 'SEARCH')
        && controller.studentTargetVisible;
      const attackOnlyIsVisible = detection.detectionState === DRONE_DETECTION_STATES.DETECTED
        && controller.studentBehavior?.chase !== true
        && Number(detection.visibleRatio) >= threshold;
      return chaseIsVisible || attackOnlyIsVisible;
    }
    return detection.detectionState === DRONE_DETECTION_STATES.DETECTED
      && Number(detection.visibleRatio) >= threshold;
  }

  _visibilityOptions(controller) {
    if (controller.studentCreated && controller.studentBehavior?.chase === true
      && (controller.studentMode === 'CHASE' || controller.studentMode === 'SEARCH')) {
      return {
        range: controller.config.detectionRange * STUDENT_DRONE_CHASE_CONFIG.chaseRangeMultiplier,
        horizontalFOV: 360,
        verticalFOV: Math.min(120, controller.config.detectionVerticalFOV * 2),
      };
    }
    return {
      range: controller.config.detectionRange,
      horizontalFOV: controller.config.detectionHorizontalFOV,
      verticalFOV: controller.config.detectionVerticalFOV,
    };
  }

  _shotStateFor(controller) {
    let state = this._shotState.get(controller);
    if (!state) {
      state = { nextShotTime: 0, nextVisibilityCheckTime: 0 };
      this._shotState.set(controller, state);
    }
    return state;
  }

  _resolveMuzzle(controller) {
    const articulatedMuzzle = controller.headTracking?.muzzle;
    if (articulatedMuzzle) return articulatedMuzzle;
    if (this._muzzleByController.has(controller)) return this._muzzleByController.get(controller);

    const root = controller.root;
    const camera = root?.getObjectByName?.('drone-camera');
    if (!camera) {
      this._muzzleByController.set(controller, null);
      return null;
    }
    root.updateMatrixWorld(true);
    const inverseCameraWorld = new THREE.Matrix4().copy(camera.matrixWorld).invert();
    const relativeMatrix = new THREE.Matrix4();
    const bounds = new THREE.Box3().makeEmpty();
    const meshBounds = new THREE.Box3();
    camera.traverse(object => {
      if (!object.isMesh || !object.geometry) return;
      object.geometry.computeBoundingBox?.();
      if (!object.geometry.boundingBox) return;
      relativeMatrix.multiplyMatrices(inverseCameraWorld, object.matrixWorld);
      meshBounds.copy(object.geometry.boundingBox).applyMatrix4(relativeMatrix);
      bounds.union(meshBounds);
    });
    const center = bounds.isEmpty() ? new THREE.Vector3() : bounds.getCenter(new THREE.Vector3());
    const muzzle = new THREE.Object3D();
    muzzle.name = 'DroneLaserMuzzle';
    muzzle.position.set(center.x, center.y,
      (bounds.isEmpty() ? 0 : bounds.max.z) + DRONE_MUZZLE_FORWARD_OFFSET);
    camera.add(muzzle);
    this._muzzleByController.set(controller, muzzle);
    return muzzle;
  }

  _getMuzzleWorldPose(controller) {
    const tracking = controller.headTracking;
    if (typeof tracking?.getMuzzleWorldPose === 'function') {
      try {
        if (tracking.getMuzzleWorldPose(this._muzzlePosition, this._forward)) return true;
      } catch { /* fall through to the cached camera attachment */ }
    }
    const muzzle = this._resolveMuzzle(controller);
    if (!muzzle) return false;
    muzzle.getWorldPosition(this._muzzlePosition);
    muzzle.getWorldDirection(this._forward);
    return this._forward.lengthSq() > 1e-10;
  }

  _tryFire(controller) {
    if (controller.valid === false || controller.caughtSequenceActive || controller._isInjuredState?.()
      || !controller.headTracking?.enabled || !this._attackEnabled(controller)
      || !this._hasActiveTarget(controller)) return;
    const detector = controller.detection;
    const player = this.engine?.findPlayer?.() ?? this.engine?.player;
    if (!player?.collider) return;
    const state = this._shotStateFor(controller);
    if (this.time + 1e-8 < state.nextShotTime
      || this.time + 1e-8 < state.nextVisibilityCheckTime) return;

    controller.root.updateMatrixWorld(true);
    if (!this._getMuzzleWorldPose(controller)) return;
    if (!detector.getTargetAimPosition(player, this._aimPosition)) return;
    this._toTarget.copy(this._aimPosition).sub(this._muzzlePosition);
    const distance = this._toTarget.length();
    if (distance < 1e-5 || distance > this.config.projectileRange) return;
    this._toTarget.multiplyScalar(1 / distance);
    const aimCosine = Math.cos(THREE.MathUtils.degToRad(Math.max(0, this.config.aimToleranceDegrees)));
    if (this._forward.dot(this._toTarget) < aimCosine) return;

    state.nextVisibilityCheckTime = this.time + Math.max(0.05, Number(this.config.visibilityRetrySeconds) || 0.18);
    const visible = detector.checkTargetVisibility?.(
      this._visibilityOptions(controller),
      controller.collisionInfo?.collider,
      player,
    );
    if (!visible || !this._hasClearFiringLine(controller, player, distance)) return;
    if (!this._spawnProjectile(controller)) return;
    state.nextShotTime = this.time + Math.max(0.05, Number(this.config.shotIntervalSeconds) || 1.15);
    this._spawnMuzzleFlash();
  }

  _hasClearFiringLine(controller, player, distance) {
    const physics = this.engine?.physics;
    const world = physics?.world;
    const RAPIER = physics?.RAPIER;
    if (!world?.castRay || !RAPIER?.Ray) return false;
    if (!this._ray) this._ray = new RAPIER.Ray(this._muzzlePosition, this._toTarget);
    this._ray.origin.x = this._muzzlePosition.x;
    this._ray.origin.y = this._muzzlePosition.y;
    this._ray.origin.z = this._muzzlePosition.z;
    this._ray.dir.x = this._toTarget.x;
    this._ray.dir.y = this._toTarget.y;
    this._ray.dir.z = this._toTarget.z;
    const flags = RAPIER.QueryFilterFlags?.EXCLUDE_SENSORS;
    const shooterBody = controller.collisionInfo?.body;
    const hit = world.castRay(
      this._ray,
      distance + 0.05,
      true,
      flags,
      undefined,
      controller.collisionInfo?.collider,
      shooterBody,
    );
    if (!hit) return true;
    const hitCollider = hit.collider ?? hit.collider1 ?? null;
    const targetCollider = player.collider;
    const hitBody = hitCollider?.parent?.();
    const targetBodyHandle = bodyHandle(player.body);
    if (hitCollider?.handle === targetCollider.handle
      || (targetBodyHandle !== undefined && bodyHandle(hitBody) === targetBodyHandle)) return true;
    return Number(hit.timeOfImpact ?? hit.toi) >= distance - 0.12;
  }

  _spawnProjectile(controller) {
    const index = this.projectiles.findIndex((projectile, candidateIndex) =>
      !projectile.active && candidateIndex !== this._visualTestProjectile?.index);
    if (index < 0) return false;
    const projectile = this.projectiles[index];
    projectile.active = true;
    projectile.age = 0;
    projectile.distance = 0;
    projectile.position.copy(this._muzzlePosition);
    projectile.previous.copy(this._muzzlePosition);
    projectile.direction.copy(this._forward).normalize();
    projectile.velocity.copy(projectile.direction).multiplyScalar(Math.max(0, Number(this.config.projectileSpeed) || 22));
    projectile.shooter = controller;
    projectile.shooterBodyHandle = bodyHandle(controller.collisionInfo?.body);
    projectile.shooterColliderHandle = controller.collisionInfo?.collider?.handle;
    projectile.visualPhase = Math.random() * Math.PI * 2;
    this._writeProjectileVisuals(index, projectile);
    this._syncPoolRenderCounts();
    return true;
  }

  _spawnMuzzleFlash(muzzle = null) {
    const index = this.flashes.findIndex(flash => !flash.active);
    if (index < 0) return;
    const flash = this.flashes[index];
    flash.active = true;
    flash.age = 0;
    flash.position.copy(this._muzzlePosition);
    flash.direction.copy(this._forward);
    flash.muzzle = muzzle;
    flash.rotation = Math.random() * Math.PI * 2;
    flash.burstX = 0.85 + Math.random() * 0.3;
    flash.burstY = 0.8 + Math.random() * 0.45;
    this._emitMuzzleSparks(flash);
    this._writeFlashLayer(index, flash, this.config.muzzleFlashInitialCoreDiameter,
      this.config.muzzleFlashInitialCoreDiameter * 1.35, this.config.muzzleFlashInitialCoreDiameter * 1.8, 1);
    this._syncPoolRenderCounts();
  }

  _emitMuzzleSparks(flash) {
    if (!this.config.muzzleFlashSparks) return;
    const up = new THREE.Vector3(0, 1, 0);
    if (Math.abs(up.dot(flash.direction)) > 0.92) up.set(1, 0, 0);
    const right = new THREE.Vector3().crossVectors(up, flash.direction).normalize();
    const vertical = new THREE.Vector3().crossVectors(flash.direction, right).normalize();
    const count = THREE.MathUtils.clamp(Number(this.config.muzzleFlashSparkCount) || 8, 0, 8);
    const cone = THREE.MathUtils.degToRad(this.config.muzzleFlashSparkConeDegrees);
    for (let n = 0; n < count; n++) {
      const spark = this._muzzleSparks.find(item => !item.active);
      if (!spark) break;
      const a = Math.random() * Math.PI * 2, angle = Math.random() * cone;
      const radial = right.clone().multiplyScalar(Math.cos(a)).addScaledVector(vertical, Math.sin(a));
      spark.velocity.copy(flash.direction).multiplyScalar(Math.cos(angle)).addScaledVector(radial, Math.sin(angle));
      spark.velocity.multiplyScalar(THREE.MathUtils.lerp(this.config.muzzleFlashSparkSpeedMin, this.config.muzzleFlashSparkSpeedMax, Math.random()));
      spark.position.copy(flash.position); spark.age = 0;
      spark.lifetime = THREE.MathUtils.lerp(0.12, 0.25, Math.random());
      spark.size = THREE.MathUtils.lerp(0.018, 0.04, Math.random()); spark.active = true;
    }
  }

  _writeFlashLayer(index, flash, coreDiameter, glowDiameter, haloDiameter, opacity) {
    const direction = flash.direction;
    const position = flash.position;
    const base = Math.max(0, Number(this.config.muzzleFlashSize ?? 1));
    const brightness = Math.max(0, Number(this.config.muzzleFlashBrightness) || 1) * opacity;
    this._writeInstance(this._flashCoreMesh, index, position, direction,
      coreDiameter * base * 0.5, coreDiameter * base * 0.5, coreDiameter * base * 0.5);
    this._writeInstance(this._flashGlowMesh, index, position, direction,
      glowDiameter * base * 0.5, glowDiameter * base * 0.5, glowDiameter * base * 0.5);
    this._writeInstance(this._flashHaloMesh, index, position, direction,
      haloDiameter * base * 0.5, haloDiameter * base * 0.5, haloDiameter * base * 0.5);
    this._flashCoreMesh.setColorAt(index, new THREE.Color(0xffffff).multiplyScalar(brightness));
    this._flashGlowMesh.setColorAt(index, new THREE.Color(0xff3210).multiplyScalar(brightness));
    this._flashHaloMesh.setColorAt(index, new THREE.Color(0xff1808).multiplyScalar(brightness));
    this._flashCoreMesh.instanceMatrix.needsUpdate = true;
    this._flashGlowMesh.instanceMatrix.needsUpdate = true;
    this._flashHaloMesh.instanceMatrix.needsUpdate = true;
    for (const mesh of [this._flashCoreMesh, this._flashGlowMesh, this._flashHaloMesh]) {
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  _writeInstance(mesh, index, position, direction, scaleX, scaleY, scaleZ) {
    this._instanceTransform.position.copy(position);
    this._normalizedInstanceDirection.copy(direction);
    if (this._normalizedInstanceDirection.lengthSq() < 1e-12) this._normalizedInstanceDirection.copy(this._localForward);
    else this._normalizedInstanceDirection.normalize();
    this._instanceQuaternion.setFromUnitVectors(this._localForward, this._normalizedInstanceDirection);
    this._instanceTransform.quaternion.copy(this._instanceQuaternion);
    this._instanceTransform.scale.set(scaleX, scaleY, scaleZ);
    this._instanceTransform.updateMatrix();
    mesh.setMatrixAt(index, this._instanceTransform.matrix);
  }

  _hideInstance(mesh, index) {
    this._instanceTransform.position.copy(this._dummyPosition);
    this._instanceTransform.quaternion.identity();
    this._instanceTransform.scale.setScalar(0);
    this._instanceTransform.updateMatrix();
    mesh.setMatrixAt(index, this._instanceTransform.matrix);
  }

  _writeProjectileVisuals(index, projectile) {
    const length = Math.max(0.05, Number(this.config.visualLength) || 0.5);
    const coreD = Math.max(0.01, Number(this.config.coreDiameter) || 0.065);
    const envelopeD = Math.max(coreD, Number(this.config.envelopeDiameter) || 0.13);
    const glowD = Math.max(0.01, Number(this.config.glowDiameter) || 0.3);
    const pulse = 1 + Math.sin(this.time * 12 + (projectile.visualPhase || 0)) * this.config.energyAnimationIntensity;
    const opacity = Math.max(0, Number(this.config.trailOpacity ?? 0.65))
      * (1 + Math.sin(this.time * 16 + (projectile.visualPhase || 0)) * this.config.energyAnimationIntensity * 0.35);
    for (const [mesh, visible, diameter, zLength] of [
      [this._projectileMesh, this.config.projectileEnvelopeVisible, envelopeD, length * 1.04],
      [this._projectileCoreMesh, this.config.projectileCoreVisible, coreD, length],
    ]) {
      if (!visible) this._hideInstance(mesh, index);
      else this._writeInstance(mesh, index, projectile.position, projectile.direction, diameter / 2, diameter / 2, zLength / 2);
      mesh.instanceMatrix.needsUpdate = true;
    }
    if (this.config.projectileGlowVisible) {
      this._writeInstance(this._projectileHaloMesh, index, projectile.position, projectile.direction,
        glowD / 2, glowD / 2, length * 1.22 / 2);
    } else this._hideInstance(this._projectileHaloMesh, index);
    this._projectileHaloMesh.instanceMatrix.needsUpdate = true;
    if (this.config.projectileTrailVisible) {
      const trailLength = Math.max(0.01, Number(this.config.trailLength) || 0.65);
      this._trailPosition.copy(projectile.position)
        .addScaledVector(projectile.direction, -length * 0.5 - trailLength * 0.5 + envelopeD * 0.12);
      this._writeInstance(this._projectileTrailMesh, index, this._trailPosition, projectile.direction,
        envelopeD, envelopeD, trailLength);
      this._projectileTrailMaterial.uniforms.uOpacity.value = opacity;
    } else this._hideInstance(this._projectileTrailMesh, index);
    this._projectileTrailMesh.instanceMatrix.needsUpdate = true;
    this._envelopeMaterial.uniforms.uOpacity.value = THREE.MathUtils.clamp(Number(this.config.envelopeOpacity) || 0, 0, 1);
    this._envelopeMaterial.uniforms.uBrightness.value = Math.max(0, Number(this.config.sheathBrightness ?? 1));
    this._envelopeMaterial.uniforms.uPulse.value = pulse;
    this._projectileHaloMaterial.uniforms.uOpacity.value = Math.max(0, Number(this.config.glowIntensity ?? 0.85));
    this._projectileHaloMaterial.uniforms.uPulse.value = pulse;
    this._coreMaterial.color.setRGB(1, 0.96, 0.96).multiplyScalar(Math.max(0, Number(this.config.coreBrightness ?? 1.15)));
  }

  _sweptProjectileHit(projectile, distance) {
    const physics = this.engine?.physics;
    const world = physics?.world;
    if (!world || distance <= 1e-8) return null;
    this._segmentDirection.copy(projectile.velocity).normalize();
    const flags = physics.RAPIER?.QueryFilterFlags?.EXCLUDE_SENSORS;
    this._queryProjectile = projectile;
    if (world.castShape && this._sphereShape) {
      return world.castShape(
        projectile.position,
        this._identityRotation,
        this._segmentDirection,
        this._sphereShape,
        0,
        distance,
        true,
        flags,
        undefined,
        undefined,
        undefined,
        this._projectileQueryFilter,
      );
    }
    if (!world.castRay || !physics.RAPIER?.Ray) return null;
    if (!this._ray) this._ray = new physics.RAPIER.Ray(projectile.position, this._segmentDirection);
    this._ray.origin.x = projectile.position.x;
    this._ray.origin.y = projectile.position.y;
    this._ray.origin.z = projectile.position.z;
    this._ray.dir.x = this._segmentDirection.x;
    this._ray.dir.y = this._segmentDirection.y;
    this._ray.dir.z = this._segmentDirection.z;
    return world.castRay(this._ray, distance, true, flags, undefined, undefined, undefined,
      this._projectileQueryFilter);
  }

  _filterProjectileCollider(collider) {
    if (!collider || collider.isSensor?.()) return false;
    const projectile = this._queryProjectile;
    const body = collider.parent?.();
    const handle = bodyHandle(body);
    if (projectile?.shooterBodyHandle !== null && handle === projectile?.shooterBodyHandle) return false;
    if (projectile?.shooterColliderHandle !== undefined
      && collider.handle === projectile.shooterColliderHandle) return false;
    const mesh = this.engine?.physics?.meshFromColliderHandle?.(collider.handle);
    return !mesh?.userData?.noCollision && !mesh?.userData?.noRender;
  }

  _updateProjectiles(dt) {
    const lifetime = Math.max(0.05, Number(this.config.projectileLifetimeSeconds) || 1.4);
    const maxRange = Math.max(0.1, Number(this.config.projectileRange) || 24);
    if (this._visualTestProjectile) {
      this._writeProjectileVisuals(this._visualTestProjectile.index, this._visualTestProjectile);
    }
    for (let index = 0; index < this.projectiles.length; index++) {
      const projectile = this.projectiles[index];
      if (!projectile.active) continue;
      projectile.previous.copy(projectile.position);
      const step = projectile.velocity.length() * dt;
      const hit = this._sweptProjectileHit(projectile, step);
      if (hit?.collider) {
        const traveled = Math.max(0, Math.min(step, Number(hit.time_of_impact ?? hit.toi) || 0));
        projectile.position.addScaledVector(this._segmentDirection, traveled);
        this._spawnImpact(projectile.position);
        this._applyHit(projectile, hit.collider, projectile.position);
        projectile.active = false;
        for (const mesh of this._projectileVisualMeshes()) {
          this._hideInstance(mesh, index);
          mesh.instanceMatrix.needsUpdate = true;
        }
        continue;
      }
      projectile.position.addScaledVector(projectile.velocity, dt);
      projectile.age += dt;
      projectile.distance += step;
      if (projectile.age >= lifetime || projectile.distance >= maxRange) {
        projectile.active = false;
        for (const mesh of this._projectileVisualMeshes()) this._hideInstance(mesh, index);
      } else {
        this._writeProjectileVisuals(index, projectile);
      }
      for (const mesh of this._projectileVisualMeshes()) mesh.instanceMatrix.needsUpdate = true;
    }
  }

  _projectileVisualMeshes() { return [this._projectileMesh, this._projectileCoreMesh, this._projectileHaloMesh, this._projectileTrailMesh]; }

  _refreshProjectileVisuals() {
    for (let index = 0; index < this.projectiles.length; index++) {
      if (this.projectiles[index].active) this._writeProjectileVisuals(index, this.projectiles[index]);
    }
    if (this._visualTestProjectile) {
      this._writeProjectileVisuals(this._visualTestProjectile.index, this._visualTestProjectile);
    }
    this._syncPoolRenderCounts();
  }

  _readProjectileVisualTransforms(index) {
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const transforms = {};
    for (const mesh of this._projectileVisualMeshes()) {
      mesh.getMatrixAt(index, matrix);
      matrix.decompose(position, quaternion, scale);
      const elements = matrix.elements;
      scale.set(
        Math.hypot(elements[0], elements[1], elements[2]),
        Math.hypot(elements[4], elements[5], elements[6]),
        Math.hypot(elements[8], elements[9], elements[10]),
      );
      transforms[mesh.name] = {
        position: position.toArray(),
        quaternion: quaternion.toArray(),
        scale: scale.toArray(),
        visible: scale.lengthSq() > 1e-12,
      };
    }
    return transforms;
  }

  getProjectileVisualDiagnostics() {
    const describe = (projectile, index, diagnostic = false) => ({
      index,
      diagnostic,
      worldPosition: projectile.position.toArray(),
      direction: projectile.direction.toArray(),
      visualInstances: this._readProjectileVisualTransforms(index),
    });
    const activeProjectiles = this.projectiles.flatMap((projectile, index) =>
      projectile.active ? [describe(projectile, index)] : []);
    const visualTest = this._visualTestProjectile
      ? describe(this._visualTestProjectile, this._visualTestProjectile.index, true)
      : null;
    return { activeProjectiles, visualTest };
  }

  showVisualTestProjectile(worldPosition, direction = [0, 0, 1]) {
    const readVector = value => Array.isArray(value) || ArrayBuffer.isView(value)
      ? new THREE.Vector3(Number(value[0]) || 0, Number(value[1]) || 0, Number(value[2]) || 0)
      : new THREE.Vector3(Number(value?.x) || 0, Number(value?.y) || 0, Number(value?.z) || 0);
    let index = this._visualTestProjectile?.index;
    if (index === undefined) {
      index = this.projectiles.findIndex(projectile => !projectile.active);
      if (index < 0) return { ok: false, reason: 'No inactive projectile visual slot is available.' };
    }
    const poseDirection = readVector(direction);
    if (poseDirection.lengthSq() < 1e-12) poseDirection.copy(this._localForward);
    else poseDirection.normalize();
    const testProjectile = this._visualTestProjectile ?? {
      index,
      position: new THREE.Vector3(),
      direction: new THREE.Vector3(0, 0, 1),
      visualPhase: 0,
    };
    testProjectile.index = index;
    testProjectile.position.copy(readVector(worldPosition));
    testProjectile.direction.copy(poseDirection);
    this._visualTestProjectile = testProjectile;
    this._writeProjectileVisuals(index, testProjectile);
    this._syncPoolRenderCounts();
    return { ok: true, ...this.getProjectileVisualDiagnostics().visualTest };
  }

  clearVisualTestProjectile() {
    if (!this._visualTestProjectile) return false;
    const { index } = this._visualTestProjectile;
    this._visualTestProjectile = null;
    for (const mesh of this._projectileVisualMeshes()) {
      this._hideInstance(mesh, index);
      mesh.instanceMatrix.needsUpdate = true;
    }
    this._syncPoolRenderCounts();
    return true;
  }

  _findDroneController(collider) {
    const body = collider?.parent?.();
    const handle = bodyHandle(body);
    for (const controller of this._controllers) {
      if (controller.collisionInfo?.collider?.handle === collider?.handle
        || (handle !== undefined && bodyHandle(controller.collisionInfo?.body) === handle)) return controller;
    }
    return null;
  }

  _applyHit(projectile, collider, position) {
    const physics = this.engine?.physics;
    const player = this.engine?.findPlayer?.() ?? this.engine?.player;
    const body = collider?.parent?.();
    const playerBodyHandle = bodyHandle(player?.body);
    const isPlayer = collider?.handle === player?.collider?.handle
      || (playerBodyHandle !== undefined && bodyHandle(body) === playerBodyHandle);
    if (isPlayer) {
      const strength = Math.max(0, Number(this.config.playerKnockbackSpeed) || 6);
      player.movementController?.addKnockback?.({
        x: projectile.direction.x * strength,
        y: Math.max(1.5, projectile.direction.y * strength + 1.5),
        z: projectile.direction.z * strength,
      });
      this._showPlayerDamageFlash();
      return;
    }

    const npc = this._findDroneController(collider);
    if (npc && npc !== projectile.shooter) {
      const strength = Math.max(0, Number(this.config.npcKnockbackSpeed) || 1.5);
      npc.applyLaserKnockback?.({
        x: projectile.direction.x * strength,
        y: 0,
        z: projectile.direction.z * strength,
      });
      return;
    }

    if (body?.isDynamic?.()) {
      const actor = physics?.actorFromColliderHandle?.(collider.handle);
      // Horses have multiple colliders; match their registered rigid body.
      for (const record of this.engine?.studentHorses?.instances?.values?.() ?? []) {
        if (record.controller?.body === body
          || (bodyHandle(body) !== undefined && bodyHandle(record.controller?.body) === bodyHandle(body))) {
          record.controller.applyLaserKnockback?.(projectile.direction,
            Math.max(0, Number(this.config.dynamicObjectImpulsePerMass) || 3.5) * 0.35);
          return;
        }
      }
      const actorKind = actor?._actorKind ?? actor?.kind;
      const npcScale = actor && actor !== player
        && (actor.isNPC === true || (actorKind && actorKind !== 'object' && actorKind !== 'player'))
        ? 0.35 : 1;
      const magnitude = Math.max(0, Number(this.config.dynamicObjectImpulsePerMass) || 3.5)
        * Math.max(0.1, Number(body.mass?.()) || 1) * npcScale;
      const impulse = {
        x: projectile.direction.x * magnitude,
        y: (projectile.direction.y + 0.2) * magnitude,
        z: projectile.direction.z * magnitude,
      };
      const point = { x: position.x, y: position.y, z: position.z };
      if (body.applyImpulseAtPoint) body.applyImpulseAtPoint(impulse, point, true);
      else body.applyImpulse?.(impulse, true);
    }
  }

  _spawnImpact(position) {
    let effect = this.impacts.find(item => !item.active);
    if (!effect) effect = this.impacts.reduce((oldest, item) => item.age > oldest.age ? item : oldest, this.impacts[0]);
    effect.active = true;
    effect.age = 0;
    effect.position.copy(position);
    for (let index = 0; index < effect.sparks.length; index++) {
      const direction = SPARK_DIRECTIONS[index % SPARK_DIRECTIONS.length];
      const speed = 1.4 + (index % 3) * 0.45;
      effect.sparks[index].velocity.set(direction[0], direction[1], direction[2]).normalize().multiplyScalar(speed);
    }
    this._syncPoolRenderCounts();
  }

  _updateImpacts(dt) {
    const duration = Math.max(0.05, Number(this.config.impactEffectSeconds) || 0.32);
    const sparksPerEffect = this.config.impactSparksPerHit;
    for (let impactIndex = 0; impactIndex < this.impacts.length; impactIndex++) {
      const effect = this.impacts[impactIndex];
      const firstInstance = impactIndex * sparksPerEffect;
      if (!effect.active) continue;
      effect.age += dt;
      if (effect.age >= duration) {
        effect.active = false;
        for (let sparkIndex = 0; sparkIndex < sparksPerEffect; sparkIndex++) {
          this._hideInstance(this._sparkMesh, firstInstance + sparkIndex);
        }
        continue;
      }
      const fade = 1 - effect.age / duration;
      for (let sparkIndex = 0; sparkIndex < sparksPerEffect; sparkIndex++) {
        const spark = effect.sparks[sparkIndex];
        spark.position.copy(effect.position).addScaledVector(spark.velocity, effect.age);
        const size = 0.032 * fade;
        this._writeInstance(this._sparkMesh, firstInstance + sparkIndex, spark.position,
          this._localForward, size, size, size);
      }
    }
    this._sparkMesh.instanceMatrix.needsUpdate = true;
  }

  _updateFlashes(dt) {
    const duration = Math.max(0.02, Number(this.config.muzzleFlashSeconds) || 0.25) * (this.config.muzzleFlashDurationMultiplier ?? 1);
    const expansion = Math.min(duration, Math.max(0.005, Number(this.config.muzzleFlashExpansionSeconds) || 0.035));
    for (let index = 0; index < this.flashes.length; index++) {
      const flash = this.flashes[index];
      if (!flash.active) continue;
      flash.age += dt;
      if (flash.age >= duration) {
        flash.active = false;
        flash.muzzle = null;
        for (const mesh of this._muzzleFlashVisualMeshes()) this._hideInstance(mesh, index);
        for (const mesh of this._muzzleFlashVisualMeshes()) mesh.instanceMatrix.needsUpdate = true;
        continue;
      }
      if (flash.muzzle) {
        flash.muzzle.updateWorldMatrix(true, false);
        flash.muzzle.getWorldPosition(flash.position);
        flash.muzzle.getWorldDirection(flash.direction);
        flash.position.addScaledVector(flash.direction, 0.08);
      }
      const growth = Math.min(1, flash.age / expansion);
      const coreFade = Math.max(0, 1 - flash.age / (0.1 * this.config.muzzleFlashDurationMultiplier));
      const burstFade = Math.max(0, 1 - flash.age / (0.15 * this.config.muzzleFlashDurationMultiplier));
      const glowFade = Math.max(0, 1 - flash.age / (0.2 * this.config.muzzleFlashDurationMultiplier));
      const ringFade = Math.max(0, 1 - flash.age / (0.18 * this.config.muzzleFlashDurationMultiplier));
      const core = THREE.MathUtils.lerp(this.config.muzzleFlashInitialCoreDiameter, 0.4, growth)
        * (flash.age < 0.035 ? 1 : Math.max(0, 1 - (flash.age - 0.035) / 0.065));
      const burst = THREE.MathUtils.lerp(0.18, this.config.muzzleFlashStarburstDiameter, growth)
        * flash.burstX * (1 - Math.max(0, flash.age - 0.035) / Math.max(0.01, 0.15 - 0.035));
      const halo = THREE.MathUtils.lerp(0.25, this.config.muzzleFlashHaloDiameter, growth)
        * (1 - Math.max(0, flash.age - 0.04) / 0.16);
      this._writeFlashLayer(index, flash, core, halo * 0.72, halo, glowFade);
      this._writeInstance(this._flashBurstMesh, index, flash.position, flash.direction,
        burst * flash.burstX * 0.5, burst * flash.burstY * 0.5, 0.012);
      this._flashBurstMesh.instanceMatrix.needsUpdate = true;
      if (this.config.muzzleFlashRing && flash.age < 0.18) {
        const diameter = THREE.MathUtils.lerp(0.08, this.config.muzzleFlashRingDiameter, Math.min(1, flash.age / 0.18));
        const ringPosition = flash.position.clone().addScaledVector(flash.direction, 0.09 + flash.age * 1.4);
        this._writeInstance(this._flashRingMesh, index, ringPosition, flash.direction, diameter * 0.5, diameter * 0.5, 0.012);
      } else this._hideInstance(this._flashRingMesh, index);
      this._flashRingMesh.instanceMatrix.needsUpdate = true;
    }
    this._updateMuzzleSparks(dt);
  }

  _updateMuzzleSparks(dt) {
    for (let i = 0; i < this._muzzleSparks.length; i++) {
      const spark = this._muzzleSparks[i];
      if (!spark.active) continue;
      spark.age += dt;
      if (spark.age >= spark.lifetime) { spark.active = false; this._hideInstance(this._muzzleSparkMesh, i); continue; }
      spark.position.addScaledVector(spark.velocity, dt);
      const fade = 1 - spark.age / spark.lifetime, length = spark.size * (0.7 + spark.velocity.length() * 0.04) * fade;
      this._writeInstance(this._muzzleSparkMesh, i, spark.position, spark.velocity, spark.size * fade, spark.size * fade, length);
    }
    this._muzzleSparkMesh.instanceMatrix.needsUpdate = true;
  }

  _installFlashDiagnostics() {
    if (typeof window === 'undefined' || !import.meta.env?.DEV) return;
    const system = this;
    window.droneMuzzleFlash = {
      setDuration(seconds) { system.config.muzzleFlashSeconds = Math.max(0.02, Number(seconds) || 0.18); },
      setSize(scale) { system.config.muzzleFlashSize = Math.max(0.05, Number(scale) || 1); },
      setBrightness(scale) { system.config.muzzleFlashBrightness = Math.max(0, Number(scale) || 1); },
      trigger(droneIndex = 0) {
        system._visitControllers();
        const drone = system._controllers[Math.max(0, Number(droneIndex) | 0)];
        if (!drone) return false;
        drone.root?.updateMatrixWorld?.(true);
        if (!system._getMuzzleWorldPose(drone)) return false;
        system._spawnMuzzleFlash(system._resolveMuzzle(drone));
        return true;
      },
      status() { const flash = system.flashes.find(f => f.active); return {
        active: system.flashes.filter(f => f.active).length, total: system.flashes.length,
        position: flash?.position.toArray() ?? null, duration: system.config.muzzleFlashSeconds,
        size: system.config.muzzleFlashSize ?? 1, brightness: system.config.muzzleFlashBrightness ?? 1,
      }; },
    };
  }

  _installProjectileDiagnostics() {
    if (typeof window === 'undefined' || !import.meta.env?.DEV) return;
    const system = this;
    const numeric = (key, min = 0, max = Infinity) => value => {
      system.config[key] = THREE.MathUtils.clamp(Number(value) || 0, min, max);
      system._refreshProjectileVisuals();
    };
    const visible = key => value => {
      system.config[key] = Boolean(value);
      system._refreshProjectileVisuals();
    };
    const envelopeVisible = value => {
      system.config.projectileEnvelopeVisible = Boolean(value);
      system.config.projectileSheathVisible = system.config.projectileEnvelopeVisible;
      system._refreshProjectileVisuals();
    };
    const setEnvelopeDiameter = value => {
      const diameter = Math.max(0.01, Number(value) || 0.13);
      system.config.envelopeDiameter = diameter;
      system.config.sheathDiameter = diameter;
      system._refreshProjectileVisuals();
    };
    const setEnvelopeOpacity = numeric('envelopeOpacity', 0, 1);
    window.droneLaserVisuals = {
      setLength: numeric('visualLength', 0.05),
      setCoreLength: numeric('visualLength', 0.05),
      setCoreDiameter: numeric('coreDiameter', 0.01),
      setDiameter(value) { setEnvelopeDiameter(value); },
      setCoreBrightness: numeric('coreBrightness'),
      setEnvelopeDiameter,
      setEnvelopeOpacity,
      setSheathBrightness: numeric('sheathBrightness'),
      setGlowSize: numeric('glowDiameter', 0.01),
      setGlowDiameter: numeric('glowDiameter', 0.01),
      setGlowIntensity: numeric('glowIntensity'),
      setTrailLength: numeric('trailLength', 0.01),
      setTrailOpacity: numeric('trailOpacity', 0, 1),
      setAnimationIntensity: numeric('energyAnimationIntensity', 0, 0.5),
      showCore: visible('projectileCoreVisible'),
      enableCore: visible('projectileCoreVisible'),
      showSheath: envelopeVisible,
      showEnvelope: envelopeVisible,
      enableEnvelope: envelopeVisible,
      showGlow: visible('projectileGlowVisible'),
      enableGlow: visible('projectileGlowVisible'),
      showTrail: visible('projectileTrailVisible'),
      enableTrail: visible('projectileTrailVisible'),
      testProjectile: (position, direction) => system.showVisualTestProjectile(position, direction),
      clearTestProjectile: () => system.clearVisualTestProjectile(),
      diagnostics: () => system.getProjectileVisualDiagnostics(),
      status: () => ({ ...Object.fromEntries([
        'visualLength', 'coreDiameter', 'envelopeDiameter', 'envelopeOpacity', 'glowDiameter',
        'trailLength', 'trailOpacity', 'coreBrightness', 'sheathBrightness', 'glowIntensity',
        'energyAnimationIntensity', 'projectileCoreVisible', 'projectileEnvelopeVisible',
        'projectileGlowVisible', 'projectileTrailVisible',
      ].map(key => [key, system.config[key]])), pooled: system.projectiles.length }),
    };
  }

  _showPlayerDamageFlash() {
    this._damageFlashElapsed = 0;
    if (this._damageOverlay || typeof document === 'undefined') return;
    this._damageOverlay = document.createElement('div');
    this._damageOverlay.className = 'drone-laser-damage-overlay';
    this._damageOverlay.setAttribute('aria-hidden', 'true');
    (this.engine?.container ?? document.body)?.appendChild(this._damageOverlay);
  }

  _updatePlayerDamageFlash(dt) {
    if (!this._damageOverlay) return;
    this._damageFlashElapsed += dt;
    const duration = Math.max(0.05, Number(this.config.damageFlashSeconds) || 0.28);
    if (this._damageFlashElapsed >= duration) {
      this._damageOverlay.remove();
      this._damageOverlay = null;
      return;
    }
    const opacity = Math.max(0, Number(this.config.damageFlashOpacity) || 0.42)
      * (1 - this._damageFlashElapsed / duration);
    this._damageOverlay.style.opacity = String(opacity);
  }

  update(dt = 0) {
    if (this.disposed) return;
    const safeDt = Math.max(0, Number(dt) || 0);
    this.time += safeDt;
    this._visitControllers();
    for (const controller of this._controllers) this._tryFire(controller);
    this._updateProjectiles(safeDt);
    this._updateFlashes(safeDt);
    this._updateImpacts(safeDt);
    this._updatePlayerDamageFlash(safeDt);
    this._syncPoolRenderCounts();
  }

  clear() {
    this._visualTestProjectile = null;
    const poolMeshes = this._allPoolMeshes();
    for (const mesh of poolMeshes) mesh.count = 0;

    for (let index = 0; index < this.projectiles.length; index++) {
      const projectile = this.projectiles[index];
      projectile.active = false;
      projectile.age = 0;
      projectile.distance = 0;
      projectile.position.set(0, 0, 0);
      projectile.previous.set(0, 0, 0);
      projectile.velocity.set(0, 0, 0);
      projectile.direction.set(0, 0, 1);
      projectile.shooter = null;
      projectile.shooterBodyHandle = null;
      projectile.shooterColliderHandle = null;
    }
    for (let index = 0; index < this.flashes.length; index++) {
      const flash = this.flashes[index];
      flash.active = false;
      flash.age = 0;
      flash.position.set(0, 0, 0);
      flash.direction.set(0, 0, 1);
      flash.muzzle = null;
      flash.rotation = 0;
      flash.burstX = 1;
      flash.burstY = 1;
    }
    for (let effectIndex = 0; effectIndex < this.impacts.length; effectIndex++) {
      const impact = this.impacts[effectIndex];
      impact.active = false;
      impact.age = 0;
      impact.position.set(0, 0, 0);
      for (const spark of impact.sparks) {
        spark.position.set(0, 0, 0);
        spark.velocity.set(0, 0, 0);
      }
    }

    for (const spark of this._muzzleSparks) {
      spark.active = false;
      spark.age = 0;
      spark.lifetime = this.config.muzzleFlashSparkLifetime;
      spark.position.set(0, 0, 0);
      spark.velocity.set(0, 0, 0);
      spark.size = 0.035;
    }

    for (const mesh of poolMeshes) {
      for (let index = 0; index < mesh.userData.allocatedCapacity; index++) this._hideInstance(mesh, index);
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    this._queryProjectile = null;
    this._syncPoolRenderCounts();
    this._damageOverlay?.remove();
    this._damageOverlay = null;
    this._damageFlashElapsed = Infinity;
  }

  dispose() {
    if (this.disposed) return;
    this.clear();
    if (typeof window !== 'undefined' && window.droneLaserVisuals) delete window.droneLaserVisuals;
    if (typeof window !== 'undefined' && window.droneMuzzleFlash) delete window.droneMuzzleFlash;
    this.disposed = true;
    for (const mesh of this._allPoolMeshes()) mesh.removeFromParent();
    this._projectileGeometry.dispose();
    this._projectileCoreGeometry.dispose();
    this._projectileGlowGeometry.dispose();
    this._projectileTrailGeometry.dispose();
    this._glowMaterial.dispose();
    this._coreMaterial.dispose();
    this._envelopeMaterial.dispose();
    this._projectileHaloMaterial.dispose();
    this._projectileTrailMaterial.dispose();
    this._flashCoreGeometry.dispose();
    this._flashHaloGeometry.dispose();
    this._flashRingGeometry.dispose();
    this._flashBurstGeometry.dispose();
    this._flashCoreMaterial.dispose();
    this._flashGlowMaterial.dispose();
    this._flashHaloMaterial.dispose();
    this._flashBurstMaterial.dispose();
    this._flashRingMaterial.dispose();
    this._controllers.length = 0;
    this._controllerSet.clear();
    this.engine = this.scene = null;
  }
}
