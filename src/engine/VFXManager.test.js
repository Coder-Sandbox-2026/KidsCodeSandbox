import test from 'node:test';
import assert from 'node:assert/strict';
import * as nodeModule from 'node:module';
import * as THREE from 'three';
import { PhysicsManager } from './PhysicsManager.js';
import { createShapeFactories } from '../api/ShapeFactory.js';
import { EmberExplosionEffect } from '../vfx/ember-explosion-vfx/index.js';
import { TornadoEffect as TornadoInstance } from '../vfx/tornado-vfx/runtime/particles/effects/tornado/TornadoEffect.js';

let hook;
if (nodeModule.registerHooks) {
  hook = nodeModule.registerHooks({
    resolve(specifier, context, next) {
      if (specifier.endsWith('?url')) return {
        url: `data:text/javascript,${encodeURIComponent(`export default ${JSON.stringify(new URL(specifier, context.parentURL).href)}`)}`,
        shortCircuit: true,
      };
      return next(specifier, context);
    },
  });
} else {
  await nodeModule.register(new URL('./viteUrlLoader.js', import.meta.url), import.meta.url);
  hook = { deregister() {} };
}
const { VFXManager } = await import('./VFXManager.js');
const { TornadoEffect: TornadoRuntime } = await import('../vfx/tornado-vfx/index.js');
const { ThunderBoltSystem } = await import('../vfx/thunderbolt-vfx/ThunderBolt.js');
hook.deregister();

function createMockRenderer() {
  const programsByKey = new Map();
  const renderer = {
    info: { programs: [] },
    properties: { get: (material) => ({ programs: material.userData?.vfxRendererPrograms }) },
    acquirePrograms(material, keys = []) {
      material.userData ||= {};
      const materialPrograms = material.userData.vfxRendererPrograms ||= new Map();
      if (!material.userData.vfxRendererDisposeListener) {
        material.userData.vfxRendererDisposeListener = true;
        material.addEventListener('dispose', () => {
          for (const program of materialPrograms.values()) {
            program.usedTimes--;
            if (program.usedTimes === 0) {
              const index = renderer.info.programs.indexOf(program);
              if (index >= 0) renderer.info.programs.splice(index, 1);
              programsByKey.delete(program.cacheKey);
            }
          }
        });
      }
      for (const key of keys) {
        if (materialPrograms.has(key)) continue;
        let program = programsByKey.get(key);
        if (!program) {
          program = { cacheKey: key, usedTimes: 0 };
          programsByKey.set(key, program);
          renderer.info.programs.push(program);
        }
        program.usedTimes++;
        materialPrograms.set(key, program);
      }
    },
  };
  return renderer;
}

function makeVisual(scene) {
  const listeners = new Map();
  const billboardMaterial = new THREE.MeshBasicMaterial({ map: new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1), transparent: true, blending: THREE.AdditiveBlending });
  const ownedGeometry = new THREE.BoxGeometry();
  const ownedMaterial = new THREE.MeshBasicMaterial();
  ownedMaterial.userData.vfxRetentionRole = 'owned';
  const ownedMesh = new THREE.Mesh(ownedGeometry, ownedMaterial);
  const instanceGeometry = new THREE.BoxGeometry();
  const instanced = new THREE.InstancedMesh(instanceGeometry, billboardMaterial, 1);
  billboardMaterial.userData.vfxRetentionRole = 'instance';
  const resourceEvents = { geometry: 0, material: 0, instance: 0 };
  ownedGeometry.addEventListener('dispose', () => resourceEvents.geometry++);
  ownedMaterial.addEventListener('dispose', () => resourceEvents.material++);
  instanced.geometry.addEventListener('dispose', () => resourceEvents.geometry++);
  instanced.material.addEventListener('dispose', () => resourceEvents.material++);
  instanced.addEventListener('dispose', () => resourceEvents.instance++);
  const object3D = new THREE.Group();
  object3D.add(ownedMesh, instanced);
  const visual = {
    object3D,
    resourceEvents,
    pooledLightSetCount: 0,
    billboards: { instanced: { visible: true, count: 0, material: billboardMaterial, onBeforeRender() {}, onAfterRender() {} } },
    config: {},
    state: 'IDLE',
    elapsed: 0,
    startCount: 0,
    startDetonationCount: 0,
    embers: { state: { activeCount: 0 } },
    core: { _sparkAlive: new Float32Array(8) },
    sparks: { alive: new Float32Array(8) },
    smoke: { alive: new Float32Array(8) },
    on(name, callback) { listeners.set(name, callback); return this; },
    start() { this.startCount++; this.state = 'CONVERGING'; return this; },
    setExternalChargeElapsed(value) { this.chargeElapsed = value; },
    startDetonation() {
      if (this.state === 'EXPLODING' || this.state === 'FINISHED') return this;
      this.startDetonationCount++;
      this.state = 'EXPLODING';
      listeners.get('phase')?.({ phase: 'exploding' });
      return this;
    },
    update(dt) {
      if (this.state !== 'EXPLODING') return;
      this.elapsed += dt;
      if (this.elapsed >= 0.5) {
        this.state = 'FINISHED';
        listeners.get('finished')?.({});
      }
    },
    setAdaptiveQuality(settings) { this.quality = settings; },
    setPooledLight() { this.pooledLightSetCount++; },
    releasePooledLight() {},
    dispose() {
      this.object3D.traverse((object) => {
        object.geometry?.dispose();
        if (object.isInstancedMesh) object.dispose();
        if (object.material) for (const material of Array.isArray(object.material) ? object.material : [object.material]) material.dispose();
      });
      scene.remove(this.object3D); this.disposed = true; listeners.clear();
    },
  };
  return visual;
}

function makeBolt() {
  return {
    state: 'GATHERING',
    finished: false,
    stopImmediateCount: 0,
    pauseCount: 0,
    resumeCount: 0,
    stop() { this.finished = true; },
    stopImmediate() { this.stopImmediateCount++; this.finished = true; },
    pause() { this.pauseCount++; },
    resume() { this.resumeCount++; },
    setPosition(x, y, z) { this.position = [x, y, z]; },
    isFinished() { return this.finished; },
  };
}

function makeManager({ body = null, tornadoRuntimeFactory = null } = {}) {
  const scene = new THREE.Scene();
  const renderer = createMockRenderer();
  const sounds = [];
  const chargingOwners = new Map();
  const chargingGroups = new Map();
  const chargingRequests = [];
  const bolts = [];
  const retainedBoltShaderHandles = [];
  let constructions = 0;
  const constructionOptions = [];
  const tornadoSpawns = [];
  const tornadoInstances = [];
  const engine = {
    scene: null,
    renderer: { renderer },
    _frameId: 0,
    audio: {
      playSfx: (name) => sounds.push(`play:${name}`), stopSfx: (name) => sounds.push(`stop:${name}`),
      startExplosionCharging(owner, groupId) {
        chargingRequests.push({ owner, groupId });
        if (chargingOwners.has(owner)) return false;
        let members = chargingGroups.get(groupId);
        if (!members) { members = new Set(); chargingGroups.set(groupId, members); sounds.push('play:charging'); }
        members.add(owner); chargingOwners.set(owner, groupId); return true;
      },
      resumeExplosionCharging(owner, oldGroup, groupId) {
        const selected = chargingGroups.has(oldGroup) ? oldGroup : groupId;
        return this.startExplosionCharging(owner, selected) ? selected : null;
      },
      releaseExplosionCharging(owner) {
        const groupId = chargingOwners.get(owner); if (groupId == null) return false;
        chargingOwners.delete(owner); const members = chargingGroups.get(groupId); members?.delete(owner);
        if (!members?.size) { chargingGroups.delete(groupId); sounds.push('stop:charging'); }
        return true;
      },
    },
    physics: { bodies: body ? new Map([[1, { body }]]) : new Map() },
  };
  const vfx = new VFXManager(engine, {
    loadVfxTextures: async () => ({}),
    createTornadoRuntime: ({ scene: tornadoScene }) => tornadoRuntimeFactory?.(tornadoScene) || ({
      async init() { return this; },
      spawnTornado(...args) {
        tornadoSpawns.push(args);
        const instance = {
          object3D: new THREE.Group(), state: 'SUSTAINED', paused: false,
          setPosition(x, y, z) { this.object3D.position.set(x, y, z); },
          setComponentVisible(name, visible) { this.components ||= {}; this.components[name] = visible; },
          pause() { this.paused = true; }, resume() { this.paused = false; },
          stop() { this.state = 'DESTABILIZING'; },
          isFinished() { return this.state === 'FINISHED'; },
          stopImmediate() { this.state = 'FINISHED'; tornadoScene.remove(this.object3D); },
          dispose() { tornadoScene.remove(this.object3D); },
        };
        tornadoScene.add(instance.object3D); tornadoInstances.push(instance); return instance;
      },
      update() {}, stopAllImmediate() { for (const instance of tornadoInstances) instance.stopImmediate(); }, dispose() { this.stopAllImmediate(); },
    }),
    playEmberExplosion: async (_staging, options) => { constructions++; constructionOptions.push(options); return makeVisual(scene); },
  });
  engine.scene = scene;
  vfx._thunderBoltSystem = {
    isReady: () => true,
    setAdaptiveQuality() {},
    update() {},
    getPerformanceStatus: () => ({}),
    spawnThunderBolt: () => { const bolt = makeBolt(); bolts.push(bolt); return bolt; },
    retainShaderProgramsFor: (handle) => { retainedBoltShaderHandles.push(handle); },
    clear() {},
    dispose() {},
  };
  return {
    vfx, engine, scene, sounds, bolts, retainedBoltShaderHandles, chargingRequests, chargingOwners, chargingGroups, constructionOptions, constructions: () => constructions,
    renderer, tornadoSpawns, tornadoInstances,
    compileEffect(effect, variantsByRole) {
      effect.object3D.traverse((object) => {
        const material = object.material;
        if (!material || Array.isArray(material)) return;
        const role = material.userData?.vfxRetentionRole;
        if (role) renderer.acquirePrograms(material, variantsByRole?.[role] || []);
      });
    },
  };
}

const flush = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); };
const advance = (vfx, engine, seconds, step = 0.05) => {
  let remaining = seconds;
  while (remaining > 1e-9) {
    engine._frameId++;
    const dt = Math.min(step, remaining);
    vfx.update(dt);
    for (const visual of vfx._visualRecords) visual.effect?.billboards?.instanced?.onAfterRender?.(null, null, engine.camera);
    remaining -= dt;
  }
};

function impactBody() {
  return {
    impacts: 0,
    isDynamic: () => true,
    translation: () => ({ x: 0, y: 0, z: 0 }),
    mass: () => 1,
    applyImpulse() { this.impacts++; this.onImpact?.(); },
  };
}

test('Tornado uses production defaults, ground placement, decimal public values, and safe lifecycle handles', async () => {
  const { vfx, engine, tornadoSpawns, tornadoInstances, scene } = makeManager();
  let ray;
  engine.physics = {
    RAPIER: { Ray: class { constructor(origin, direction) { ray = { origin, direction }; } }, QueryFilterFlags: {} },
    world: { castRay: () => ({ collider: {}, timeOfImpact: ray.origin.y }) },
  };
  const handle = vfx.playTornado({ position: [10, 6, 5], power: 12.5, radius: 2.5 });
  await flush();
  const record = [...vfx._gameplayRecords.values()][0];
  assert.equal(record.power, 12.5);
  assert.equal(record.radius, 2.5);
  assert.deepEqual(record.position.toArray(), [10, 0.01, 5]);
  assert.deepEqual(tornadoSpawns[0], [10, 0.01, 5, 5, 2.5, 1, 1]);
  assert.equal(ray.origin.x, 10); assert.equal(ray.origin.z, 5);
  assert.equal(handle.isFinished(), false);
  handle.pause(); assert.equal(tornadoInstances[0].paused, true);
  handle.resume(); assert.equal(tornadoInstances[0].paused, false);
  handle.setPosition([12, 4, 8]);
  assert.deepEqual(tornadoInstances[0].object3D.position.toArray(), [12, 0.01, 8]);
  const physicsField = vfx._tornadoPhysics.fields.get(record.visualRecord);
  assert.equal(physicsField.physicallyStopped, false);
  handle.stop(); assert.equal(tornadoInstances[0].state, 'DESTABILIZING');
  assert.equal(physicsField.physicallyStopped, true);
  tornadoInstances[0].state = 'FINISHED';
  vfx.update(0.016);
  assert.equal(handle.isFinished(), true);
  assert.equal(scene.children.length, 0);
  const respawn = vfx.playTornado();
  await flush();
  assert.equal(tornadoSpawns.length, 2);
  assert.equal(respawn.isFinished(), false);
  respawn.dispose();
  vfx.clear();
});

test('Tornado defaults, validation, weighted replacement, and secondary quality reductions', async () => {
  const { vfx, tornadoSpawns, tornadoInstances } = makeManager();
  assert.throws(() => vfx.playTornado({ power: Infinity }), /power/);
  assert.throws(() => vfx.playTornado({ radius: 0 }), /radius/);
  assert.throws(() => vfx.playTornado({ radius: 10.1 }), /radius/);
  const handles = Array.from({ length: 10 }, () => vfx.playTornado());
  await flush();
  assert.equal(tornadoSpawns.length, 10);
  assert.deepEqual(tornadoSpawns[0], [0, 0, -6, 5, 1, 1, 1]);
  assert.equal(vfx._visualRecords.filter(record => record.type === 'tornado').length, 10);
  assert.equal(vfx._visualRecords.reduce((sum, record) => sum + record.cost, 0), 30);
  assert.equal(vfx.getVFXBudgetStatus().currentQualityTier, 'MINIMUM');
  handles.forEach(handle => handle.dispose());
  vfx.clear();
});

test('ten Tornado requests construct, attach, show, and update ten imported runtime instances at MINIMUM quality', async () => {
  const textures = Object.fromEntries(['smoke', 'dust', 'noise', 'storm', 'wind', 'fine'].map(name => [name, new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)]));
  const { vfx, engine, scene } = makeManager({
    tornadoRuntimeFactory: (runtimeScene) => {
      const runtime = new TornadoRuntime({ scene: runtimeScene });
      runtime.textures = textures;
      runtime.ready = true;
      runtime.init = async () => runtime;
      return runtime;
    },
  });
  const requests = Array.from({ length: 10 }, (_, index) => vfx.playTornado({
    position: [-22.5 + index * 5, 2.7, -18.6],
    power: 100,
  }));
  await flush();

  const status = vfx.getVFXBudgetStatus();
  const records = vfx._visualRecords.filter(record => record.type === 'tornado');
  const instances = [...vfx._tornadoRuntime.instances];
  assert.equal(status.acceptedRequests, 10);
  assert.equal(status.activeTornadoVisualCount, 10);
  assert.equal(status.activeTornadoRuntimeInstanceCount, 10);
  assert.equal(status.attachedVisibleTornadoCount, 10);
  assert.equal(status.visualBudgetUsed, 30);
  assert.equal(status.currentQualityTier, 'MINIMUM');
  assert.equal(new Set(instances).size, 10);
  assert.equal(records.length, 10);
  assert.ok(records.every(record => record.effect && record.effect.object3D.parent === scene && record.effect.object3D.visible));
  assert.ok(instances.every(instance => instance.smoke.activeCount === 36 && instance.dust.activeCount === 18 && instance.fine.activeCount === 0));

  // Exercise the actual Rapier world and student primitive factories as well
  // as the visual runtime. This mirrors the ten-call student volley and proves
  // each visual field can discover and update a distinct eligible body.
  const physics = new PhysicsManager();
  await physics.init();
  physics.addStaticBox(80, 0.5, 80, 0, -0.5, 0);
  engine.physics = physics;
  engine.RAPIER = physics.RAPIER;
  engine.userMeshes = [];
  engine.sceneManager = { scene };
  vfx._tornadoPhysics.physics = physics;
  for (const field of vfx._tornadoPhysics.fields.values()) field.shape = new physics.RAPIER.Ball(field.queryRadius);
  records.forEach(record => {
    record.effect.object3D.position.y = 0.01; // resolve the requested ground position against the test floor
    record.effect.state = 'SUSTAINED';
  });
  const shapes = createShapeFactories(engine);
  const objects = requests.map((_request, index) => shapes.createCube({
    position: [-22.5 + index * 5, 0.5, -18.6],
    physics: true,
    collision: true,
    mass: index + 1,
  }));
  physics.step(1 / 60); // build the Rapier broadphase before the first field query
  vfx.setTornadoPhysicsDiagnosticsEnabled(true);
  for (let index = 0; index < 12; index++) {
    vfx.updatePhysics(1 / 30);
    physics.step(1 / 30);
  }
  const physicsStatus = vfx.getTornadoPhysicsDiagnostics();
  assert.equal(physicsStatus.activeFields, 10);
  assert.equal(physicsStatus.eligibleNearbyObjects, 10);
  assert.equal(physicsStatus.attractedObjects + physicsStatus.circulatingObjects, 10);
  assert.equal(vfx._tornadoPhysics.interactions.size, 10);
  assert.ok(objects.every(object => object.physicsEnabled && object.collisionEnabled && object._tornadoEligible));
  assert.ok(objects.every(object => object._physicsInfo.body.linvel().y > -3.9));
  assert.ok(objects[0].mass < objects[9].mass);
  assert.ok(objects[0]._physicsInfo.body.linvel().y > objects[9]._physicsInfo.body.linvel().y,
    'equal Tornado force produces greater acceleration on the lighter Rapier body');

  const funnelVersions = instances.map(instance => instance.funnel.geometry.attributes.position.version);
  vfx.update(1 / 60);
  assert.ok(instances.every((instance, index) => instance.funnel.geometry.attributes.position.version > funnelVersions[index]));

  const oldest = instances[0];
  await new Promise(resolve => setTimeout(resolve, 1001));
  const replacement = vfx.playTornado({ position: [22.5, 2.7, -18.6], power: 100 });
  await flush();
  assert.equal(vfx.getVFXBudgetStatus().acceptedRequests, 11);
  assert.equal(vfx.getVFXBudgetStatus().activeTornadoVisualCount, 10);
  assert.equal(vfx._tornadoRuntime.getActiveCount(), 10);
  assert.ok(!vfx._tornadoRuntime.instances.has(oldest));
  assert.equal(vfx.getVFXBudgetStatus().visualBudgetUsed, 30);

  [...requests, replacement].forEach(request => request.dispose());
  objects.forEach(object => object.destroy());
  vfx.clear();
  Object.values(textures).forEach(texture => texture.dispose());
});

test('imported Tornado keeps its full production lifecycle and supports pause, resume, graceful stop, and disposal', () => {
  const textures = Object.fromEntries(['smoke', 'dust', 'noise', 'storm', 'wind', 'fine'].map(name => [name, new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)]));
  const tornado = new TornadoInstance({ textures, position: new THREE.Vector3(2, 0, 3) });
  tornado.play();
  for (let index = 0; index < 40; index++) tornado.update(0.1);
  const beforePause = tornado.elapsed;
  tornado.pause(); tornado.update(1); assert.equal(tornado.elapsed, beforePause);
  tornado.play();
  for (let index = 0; index < 190; index++) tornado.update(0.1);
  assert.equal(tornado.state, 'FINISHED');
  tornado.play(); assert.equal(tornado.state, 'GATHERING');
  tornado.stop(); assert.equal(tornado.state, 'IDLE');
  tornado.dispose();
  assert.equal(tornado.object3D.children.length, 0);
  Object.values(textures).forEach(texture => texture.dispose());
});

test('a 1,000-call Tornado student loop stays within spawn, gameplay, and visual budgets', async () => {
  const { vfx, tornadoSpawns } = makeManager();
  for (let index = 0; index < 1000; index++) vfx.playTornado({ position: [index, 0, 5], power: index + 0.5, radius: 1.25 });
  await flush();
  assert.equal(vfx._acceptedSpawnCount, 10);
  assert.equal(vfx._rateLimitedRejections, 990);
  assert.ok(vfx._gameplayRecords.size <= 10);
  assert.ok(vfx._visualRecords.length <= 10);
  assert.ok(vfx._visualRecords.reduce((sum, record) => sum + record.cost, 0) <= 30);
  assert.equal(tornadoSpawns.length, 10);
  vfx.clear();
});

test('Tornado shares visual admission and cleanup with Explosion and ThunderBolt', async () => {
  const { vfx } = makeManager();
  await vfx._texturesPromise;
  vfx.playEmberExplosion({ position: [0, 0, 0], chargeDuration: 10 });
  vfx.playThunderBolt({ position: [5, 0, 0], duration: 10 });
  const tornado = vfx.playTornado({ position: [10, 0, 0], power: 250.5, radius: 1.5 });
  await flush();
  assert.deepEqual(new Set(vfx._visualRecords.map(record => record.type)), new Set(['explosion', 'thunderbolt', 'tornado']));
  assert.equal([...vfx._gameplayRecords.values()].find(record => record.type === 'tornado').power, 250.5);
  tornado.dispose();
  vfx.clear();
});

test('Explosion gameplay detonates once at its requested charge time, independent of the visual event', async () => {
  for (const [duration, expected] of [[undefined, 1.2], [1.5, 1.5], [0, 0]]) {
    const body = impactBody();
    const { vfx, engine, sounds } = makeManager({ body });
    await vfx._texturesPromise;
    const handle = vfx.playEmberExplosion({ position: [0, 0, 0], chargeDuration: duration });
    await flush();
    const record = [...vfx._gameplayRecords.values()][0];
    assert.equal(record.chargeDuration, expected);
    assert.equal(sounds.includes('play:charging'), expected > 0);
    advance(vfx, engine, Math.max(0, expected - 0.01));
    assert.equal(body.impacts, 0);
    advance(vfx, engine, 0.02);
    assert.equal(body.impacts, 1);
    assert.equal(record.detonated, true);
    assert.ok(Math.abs(record.detonatedAt - expected) <= 0.02);
    assert.equal(handle.isFinished(), false); // detonation visuals still own their visual budget.
    advance(vfx, engine, 0.6);
    assert.equal(body.impacts, 1);
    assert.equal(handle.isFinished(), true);
    vfx.clear();
  }
});

test('charging audio ownership groups accepted records by gameplay frame and survives visual eviction', async () => {
  const { vfx, engine, chargingRequests, chargingOwners, chargingGroups, sounds } = makeManager();
  await vfx._texturesPromise;
  const first = [];
  for (let index = 0; index < 10; index++) first.push(vfx.playEmberExplosion({ chargeDuration: index === 0 ? 0.1 : 0.4 }));
  assert.equal(chargingGroups.size, 1);
  assert.equal(chargingRequests.length, 10);
  assert.equal(sounds.filter((sound) => sound === 'play:charging').length, 1);

  engine._frameId++;
  vfx._spawnTimes.length = 0;
  for (let index = 0; index < 10; index++) vfx.playEmberExplosion({ chargeDuration: 0.4 });
  assert.equal(chargingGroups.size, 2);
  assert.equal(sounds.filter((sound) => sound === 'play:charging').length, 2);
  assert.equal(chargingOwners.size, 20, 'regular visual eviction leaves gameplay audio owners intact');

  advance(vfx, engine, 0.15);
  assert.equal(chargingOwners.size, 19, 'one short charge releases only its own ownership');
  assert.equal(chargingGroups.size, 2, 'the first frame group keeps playing for its longer members');
  assert.ok(chargingGroups.values().next().value.size > 0);
  first[1].stop();
  assert.equal(chargingOwners.size, 18);
  vfx.clear();
  assert.equal(chargingOwners.size, 0);
  assert.equal(chargingGroups.size, 0);
});

test('zero-duration and rejected Explosion gameplay records never request charging audio', () => {
  const { vfx, chargingRequests } = makeManager();
  vfx.playEmberExplosion({ chargeDuration: 0 });
  assert.equal(chargingRequests.length, 0);
  vfx._spawnTimes = Array(10).fill(performance.now());
  const rejected = vfx.playEmberExplosion({ chargeDuration: 1 });
  assert.equal(rejected.isFinished(), true);
  assert.equal(chargingRequests.length, 0);
  vfx.clear();
});

test('pause, resume, cancellation, detonation, and reset manage record-owned charging audio', async () => {
  const { vfx, engine, chargingOwners, chargingRequests } = makeManager();
  await vfx._texturesPromise;
  const handle = vfx.playEmberExplosion({ chargeDuration: 0.5 });
  const record = [...vfx._gameplayRecords.values()][0];
  assert.equal(chargingOwners.size, 1);
  handle.pause();
  assert.equal(chargingOwners.size, 0);
  assert.equal(record.chargeAudioActive, false);

  // Resume works from gameplay ownership even after its visual was evicted.
  vfx._removeVisual(record.visualRecord, true, false);
  handle.resume();
  assert.equal(chargingOwners.size, 1);
  assert.equal(chargingRequests.at(-1).owner, record.id);
  handle.stop();
  assert.equal(chargingOwners.size, 0);

  const detonating = vfx.playEmberExplosion({ chargeDuration: 0.05 });
  advance(vfx, engine, 0.06);
  assert.equal(chargingOwners.size, 0);
  assert.equal(detonating.isFinished(), false, 'detonation visual may outlive its charging audio owner');

  vfx.playEmberExplosion({ chargeDuration: 1 });
  assert.equal(chargingOwners.size, 1);
  vfx.clear();
  assert.equal(chargingOwners.size, 0);
});

test('charging audio success or failure cannot start a new Explosion in detonation', async () => {
  for (const failAudio of [false, true]) {
    const body = impactBody();
    const { vfx, engine } = makeManager({ body });
    await vfx._texturesPromise;
    if (failAudio) engine.audio.startExplosionCharging = () => { throw new Error('audio unavailable'); };
    const handle = vfx.playEmberExplosion({ position: [0, 0, 0], chargeDuration: 0.4 });
    const record = [...vfx._gameplayRecords.values()][0];
    await flush();
    const initialEffect = record.visual;
    assert.ok(initialEffect);
    assert.equal(initialEffect.startCount, 1);
    assert.equal(initialEffect.startDetonationCount, 0);
    assert.equal(initialEffect.state, 'CONVERGING');
    assert.equal(record.detonated, false);
    assert.equal(record.elapsed, 0);
    advance(vfx, engine, 0.42);
    assert.equal(record.detonated, true);
    assert.equal(initialEffect.startDetonationCount, 1);
    assert.equal(body.impacts, 1);
    advance(vfx, engine, 0.05);
    assert.equal(initialEffect.startDetonationCount, 1, 'the same gameplay record schedules one detonation');
    assert.equal(body.impacts, 1);
    assert.equal(handle.isFinished(), false);
    vfx.clear();
  }
});

test('a blast concurrent with a new charge belongs to the older migrated detonation', async () => {
  const body = impactBody();
  const { vfx, engine } = makeManager({ body });
  await vfx._texturesPromise;
  const older = [];
  for (let i = 0; i < 10; i++) {
    vfx.playEmberExplosion({ position: [0, 0, 0], chargeDuration: 0.05 });
    older.push([...vfx._gameplayRecords.values()].at(-1));
  }
  await flush();
  advance(vfx, engine, 0.06);
  assert.equal(body.impacts, 10);
  assert.ok(older.every((record) => record.detonated));

  vfx._spawnTimes.length = 0;
  const newHandle = vfx.playEmberExplosion({ position: [0, 0, 0], chargeDuration: 1 });
  const newest = [...vfx._gameplayRecords.values()].find((record) => !older.includes(record));
  await flush();
  assert.ok(newest);
  assert.equal(newest.detonated, false);
  assert.equal(newest.visualRecord.effect.state, 'CONVERGING');
  assert.equal(newest.visualRecord.effect.startDetonationCount, 0);
  const restoredOlderBlast = vfx._detonationVisualRecords.find((visual) => visual.effect?.state === 'EXPLODING');
  assert.ok(restoredOlderBlast, 'the immediate detonation is the older gameplay record preserved during replacement');
  assert.ok(older.includes(restoredOlderBlast.gameplayRecord));

  advance(vfx, engine, 1.01);
  assert.equal(body.impacts, 11);
  assert.equal(newest.detonated, true);
  assert.equal(newHandle.isFinished(), false);
  vfx.clear();
});

test('pool migration preserves the actual fading Explosion runtime and original lifetime', async () => {
  const body = impactBody();
  const { vfx, engine, sounds } = makeManager({ body });
  const runtimeTextures = Object.fromEntries(['ember', 'emberSoft', 'spark', 'smoke', 'fireNoise', 'noise'].map((name) => [
    name, new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1),
  ]));
  vfx._texturesPromise = Promise.resolve(runtimeTextures);
  vfx._modules.playEmberExplosion = async (staging, options) => {
    const effect = new EmberExplosionEffect({ ...options, textures: runtimeTextures, autoStart: false });
    staging.add(effect.object3D);
    return effect;
  };

  const originalRecords = [];
  for (let index = 0; index < 10; index++) {
    vfx.playEmberExplosion({ position: [0, 0, 0], chargeDuration: 4 });
    originalRecords.push([...vfx._gameplayRecords.values()].at(-1));
  }
  await flush();
  const explodeEvents = new Map();
  for (const record of originalRecords) {
    explodeEvents.set(record.id, 0);
    record.visual.on('explode', () => explodeEvents.set(record.id, explodeEvents.get(record.id) + 1));
  }

  advance(vfx, engine, 5.2);
  assert.ok(originalRecords.every((record) => record.detonated && record.visual.state === 'FADING'));
  const before = new Map(originalRecords.map((record) => [record.id, {
    visual: record.visual,
    detonatedAt: record.detonatedAt,
    elapsed: record.visual._explodeTime,
    phase: record.visual.state,
    fireball: record.visual.fireball.elapsed,
    shockwave: record.visual.shockwave.elapsed,
    sparks: Array.from(record.visual.sparks.alive),
    sparkPosition: Array.from(record.visual.sparks.position.slice(0, 12)),
    smoke: Array.from(record.visual.smoke.alive),
  }]));
  assert.ok([...explodeEvents.values()].every((count) => count === 1));
  const originalBlastDuration = originalRecords[0].visual.getDurationInfo().blastDuration;

  vfx._spawnTimes.length = 0;
  const replacement = [];
  for (let index = 0; index < 10; index++) {
    vfx.playEmberExplosion({ position: [0, 0, 0], chargeDuration: 4 });
    replacement.push([...vfx._gameplayRecords.values()].at(-1));
  }
  await flush();

  vfx._spawnTimes.length = 0;
  const nextReplacement = [];
  for (let index = 0; index < 10; index++) {
    vfx.playEmberExplosion({ position: [0, 0, 0], chargeDuration: 4 });
    nextReplacement.push([...vfx._gameplayRecords.values()].at(-1));
  }
  await flush();

  for (const record of originalRecords) {
    const snapshot = before.get(record.id);
    assert.equal(record.visualRecord.effect, snapshot.visual, 'migration transfers the active runtime instance');
    assert.equal(record.detonatedAt, snapshot.detonatedAt);
    assert.equal(snapshot.visual._explodeTime, snapshot.elapsed, 'migration does not rewind elapsed detonation time');
    assert.equal(snapshot.visual.state, snapshot.phase);
    assert.equal(snapshot.visual.fireball.elapsed, snapshot.fireball);
    assert.equal(snapshot.visual.shockwave.elapsed, snapshot.shockwave);
    assert.deepEqual(Array.from(snapshot.visual.sparks.alive), snapshot.sparks);
    assert.deepEqual(Array.from(snapshot.visual.sparks.position.slice(0, 12)), snapshot.sparkPosition);
    assert.deepEqual(Array.from(snapshot.visual.smoke.alive), snapshot.smoke);
    assert.equal(explodeEvents.get(record.id), 1, 'migration does not replay the detonation callback');
  }
  assert.ok(originalRecords.every((record) => vfx._detonationVisualRecords.includes(record.visualRecord)));
  assert.ok(replacement.every((record) => !record.detonated));
  assert.ok(nextReplacement.every((record) => record.visual?.state === 'CONVERGING' && !record.detonated));
  assert.equal(body.impacts, 10);
  assert.equal(sounds.filter((sound) => sound === 'play:explosion').length, 10);

  const lastMigrationAge = originalRecords[0].visual._explodeTime;
  advance(vfx, engine, 0.05);
  assert.ok(originalRecords.every((record) => record.visual._explodeTime >= lastMigrationAge));
  assert.ok(originalRecords.every((record) => record.visual.state === 'FADING'));
  const remaining = originalBlastDuration - before.get(originalRecords[0].id).elapsed;
  advance(vfx, engine, Math.max(0, remaining - 0.05) + 0.06);
  assert.ok(originalRecords.every((record) => record.visual === null || record.visual.state === 'FINISHED'));
  assert.ok(Math.abs(vfx._simulationTime - (originalRecords[0].detonatedAt + originalBlastDuration)) < 0.12);
  assert.equal(body.impacts, 10);
  assert.equal(sounds.filter((sound) => sound === 'play:explosion').length, 10);
  assert.ok(nextReplacement.every((record) => !record.detonated), 'newer volley retains its full charging interval');
  const budget = vfx.getVFXBudgetStatus();
  assert.ok(budget.activeVisualEffectCount <= 10);
  assert.ok(budget.activeDetonationOnlyVisualCount <= 10);
  assert.ok(budget.visualBudgetUsed <= 30);
  vfx.clear();
  for (const texture of Object.values(runtimeTextures)) texture.dispose();
});

test('four- and ten-second charges keep detonating under twenty seconds of continuous requests', async () => {
  for (const duration of [4, 10]) {
    const body = impactBody();
    const { vfx, engine } = makeManager({ body });
    await vfx._texturesPromise;
    const admitted = [];
    let peakGameplay = 0;
    for (let tick = 0; tick < 200; tick++) {
      engine._frameId++;
      vfx._spawnTimes.length = 0; // simulate a rolling 100 ms interval without wall-clock waiting.
      const activeBefore = vfx._gameplayRecords.size;
      const handle = vfx.playEmberExplosion({ position: [0, 0, 0], chargeDuration: duration });
      const latest = [...vfx._gameplayRecords.values()].at(-1);
      const newRecord = vfx._gameplayRecords.size > activeBefore ? latest : null;
      if (newRecord) admitted.push(newRecord);
      await flush();
      vfx.update(0.1);
      const status = vfx.getVFXBudgetStatus();
      peakGameplay = Math.max(peakGameplay, status.activeGameplayEffectCount);
      assert.ok(status.activeGameplayEffectCount <= 30);
      assert.ok(status.activeVisualEffectCount <= 10);
      assert.ok(status.visualBudgetUsed <= 30);
      if (handle.isFinished() && newRecord) assert.ok(newRecord.cancelled || newRecord.gameplayFinished);
    }
    assert.ok(admitted.length > 30);
    assert.ok(peakGameplay <= 30);
    if (duration === 10) assert.ok(vfx.getVFXBudgetStatus().gameplayCapacityRejections > 0);
    assert.ok(admitted.some((record) => record.detonated));
    assert.ok(admitted.every((record) => record.detonatedAt === null || record.detonatedAt + 1e-9 >= duration));
    assert.equal(body.impacts, admitted.filter((record) => record.detonated).length);
    vfx.clear();
    advance(vfx, engine, duration + 0.5);
    assert.equal(body.impacts, admitted.filter((record) => record.detonated).length);
  }
});

test('visual eviction does not cancel gameplay and gameplay-only detonation skips at full capacity', async () => {
  const body = impactBody();
  const { vfx, engine } = makeManager({ body });
  await vfx._texturesPromise;
  const handles = [];
  for (let i = 0; i < 11; i++) {
    engine._frameId++;
    vfx._spawnTimes.length = 0;
    handles.push(vfx.playEmberExplosion({ position: [0, 0, 0], chargeDuration: 0.2 }));
    await flush();
  }
  const status = vfx.getVFXBudgetStatus();
  assert.equal(status.activeGameplayEffectCount, 11);
  assert.equal(status.activeVisualEffectCount, 10);
  assert.equal(status.visualEvictionCount, 1);
  const first = [...vfx._gameplayRecords.values()][0];
  assert.ok(first, 'the evicted visual keeps its gameplay record');
  assert.equal(first.visualRecord, null);

  advance(vfx, engine, 0.25);
  assert.equal(body.impacts, 11);
  assert.ok(!vfx._visualRecords.some((visual) => visual.gameplayRecord?.id === first.id));
  assert.ok(vfx._visualRecords.length <= 10);
  assert.ok(vfx._visualRecords.every((visual) => visual.cost === 3));
  vfx.clear();
});

test('opt-in forced Explosion eviction defers disposal until reset while preserving gameplay', async () => {
  const { vfx, engine, scene } = makeManager();
  vfx._evictionDisposalMode = 'all';
  await vfx._texturesPromise;
  let evictedEffect;
  for (let i = 0; i < 11; i++) {
    engine._frameId++;
    vfx._spawnTimes.length = 0;
    vfx.playEmberExplosion({ position: [0, 0, 0], chargeDuration: 4 });
    await flush();
    if (i === 0) evictedEffect = vfx._visualRecords[0].effect;
  }
  const first = [...vfx._gameplayRecords.values()][0];
  assert.equal(first.visualRecord, null);
  assert.ok(first, 'gameplay survives visual eviction');
  assert.equal(evictedEffect.resourceEvents.geometry, 0);
  assert.equal(evictedEffect.resourceEvents.material, 0);
  assert.equal(evictedEffect.resourceEvents.instance, 0);
  assert.equal(evictedEffect.object3D.parent, null);
  assert.equal(vfx._deferredEvictionDisposals.length, 1);
  assert.ok(!vfx._effects.has(evictedEffect));
  vfx.clear();
  assert.deepEqual(evictedEffect.resourceEvents, { geometry: 2, material: 2, instance: 1 }, 'reset/clear drains deferred disposals');
  assert.equal(vfx._deferredEvictionDisposals.length, 0);
});

test('eviction disposal diagnostic modes defer only their named resource category', async () => {
  for (const [mode, expected] of [
    ['geometry', { geometry: 0, material: 2, instance: 1 }],
    ['instance', { geometry: 2, material: 2, instance: 0 }],
    ['material', { geometry: 2, material: 0, instance: 1 }],
    ['all', { geometry: 0, material: 0, instance: 0 }],
  ]) {
    const { vfx, engine } = makeManager();
    vfx._evictionDisposalMode = mode;
    let evicted;
    for (let i = 0; i < 11; i++) {
      engine._frameId++;
      vfx._spawnTimes.length = 0;
      vfx.playEmberExplosion({ position: [0, 0, 0], chargeDuration: 4 });
      await flush();
      if (i === 0) evicted = vfx._visualRecords[0].effect;
    }
    assert.deepEqual(evicted.resourceEvents, expected, `${mode} disposal mode`);
    vfx.clear();
    assert.deepEqual(evicted.resourceEvents, { geometry: 2, material: 2, instance: 1 }, `${mode} resources drain on reset`);
  }
});

test('staggered volleys keep replacement visuals when evicted records detonate', async () => {
  const body = impactBody();
  const { vfx, engine, sounds } = makeManager({ body });
  await vfx._texturesPromise;
  const spawnVolley = async () => {
    const records = [];
    for (let index = 0; index < 10; index++) {
      vfx.playEmberExplosion({ position: [0, 0, 0], chargeDuration: 4 });
      records.push([...vfx._gameplayRecords.values()].at(-1));
    }
    await flush();
    return records;
  };
  const volley1 = await spawnVolley();
  const advanceBounded = (seconds) => {
    let remaining = seconds;
    while (remaining > 1e-9) {
      const dt = Math.min(0.05, remaining);
      engine._frameId++;
      vfx.update(dt);
      const status = vfx.getVFXBudgetStatus();
      assert.ok(status.activeVisualEffectCount <= 10);
      assert.ok(status.visualBudgetUsed <= 30);
      remaining -= dt;
    }
  };
  advanceBounded(2);
  vfx._spawnTimes.length = 0;
  const volley2 = await spawnVolley();
  assert.ok(volley1.every((record) => record.visualRecord === null));
  assert.ok(volley2.every((record) => record.visualRecord?.effect));
  assert.equal(vfx.getVFXBudgetStatus().activeChargingExplosionVisualCount, 10);
  assert.equal(vfx.getVFXBudgetStatus().visualEvictionCount, 10);
  advanceBounded(2.05);
  assert.equal(body.impacts, 10);
  assert.equal(sounds.filter((sound) => sound === 'play:explosion').length, 10);
  assert.ok(volley1.every((record) => record.gameplayFinished));
  assert.ok(volley2.every((record) => record.visualRecord?.effect?.state === 'CONVERGING'));
  assert.equal(vfx.getVFXBudgetStatus().activeChargingExplosionVisualCount, 10);
  advanceBounded(2.05);
  assert.equal(body.impacts, 20);
  assert.equal(sounds.filter((sound) => sound === 'play:explosion').length, 20);
  assert.ok(volley2.every((record) => record.gameplayFinished));
  const status = vfx.getVFXBudgetStatus();
  assert.ok(status.activeVisualEffectCount <= 10);
  assert.ok(status.visualBudgetUsed <= 30);
  assert.equal(vfx.getVFXBudgetStatus().activeGameplayEffectCount, 0);
  vfx.clear();
});

test('gameplay-only Explosion displays detonation if an unused visual slot is available', async () => {
  const { vfx } = makeManager();
  await vfx._texturesPromise;
  const record = {
    id: 'evicted', type: 'explosion', visualRecord: null, visual: null, cancelled: false,
    position: new THREE.Vector3(), radius: 3, power: 100, chargeDuration: 4,
    elapsed: 4, detonated: true, paused: false, run: null,
  };
  assert.ok(vfx._requestGameplayOnlyExplosionDetonationVisual(record));
  await flush();
  assert.ok(record.visualRecord?.effect);
  assert.equal(record.visualRecord.effect.state, 'EXPLODING');
  const status = vfx.getVFXBudgetStatus();
  assert.equal(status.activeVisualEffectCount, 0);
  assert.equal(status.activeDetonationOnlyVisualCount, 1);
  assert.equal(status.visualBudgetUsed, 0);
  vfx.clear();
});

test('detonation-only pool restores evicted final blasts without touching regular charging visuals', async () => {
  const body = impactBody();
  const { vfx, engine, constructionOptions } = makeManager({ body });
  await vfx._texturesPromise;
  const spawnVolley = async () => {
    const records = [];
    for (let i = 0; i < 10; i++) {
      vfx.playEmberExplosion({ position: [0, 0, 0], chargeDuration: 4 });
      records.push([...vfx._gameplayRecords.values()].at(-1));
    }
    await flush();
    return records;
  };
  const first = await spawnVolley();
  advance(vfx, engine, 2);
  vfx._spawnTimes.length = 0;
  const second = await spawnVolley();
  advance(vfx, engine, 2.05);
  await flush();
  assert.equal(body.impacts, 10);
  assert.equal(vfx._visualRecords.length, 10);
  assert.equal(vfx._detonationVisualRecords.length, 10);
  assert.ok(second.every((record) => record.visualRecord?.effect?.state === 'CONVERGING'));
  const detOptions = constructionOptions.filter((options) => options.chargeDuration === 0);
  assert.equal(detOptions.length, 10);
  assert.ok(detOptions.every((options) => options.emberCount <= 23 && options.smoke.count === 0 && options.smoke.duration === 0));
  for (const visual of vfx._detonationVisualRecords) {
    assert.equal(visual.effect.state, 'EXPLODING');
    assert.equal(visual.effect.quality.explosionMultiplier, 0.25);
    assert.equal(visual.effect.quality.explosionSmokeMultiplier, 0);
    assert.equal(visual.effect.quality.explosionShockwave, true);
    assert.equal(visual.effect.pooledLightSetCount, 0);
  }

  // New charging admission may replace older regular detonation visuals.
  vfx._spawnTimes.length = 0;
  const third = await spawnVolley();
  assert.ok(third.every((record) => record.visualRecord?.effect?.state === 'CONVERGING'));
  assert.equal(vfx._visualRecords.length, 10);
  assert.equal(vfx._detonationVisualRecords.length, 10);
  assert.equal(vfx.getVFXBudgetStatus().visualBudgetUsed, 30);
  assert.equal(vfx.getVFXBudgetStatus().activeDetonationOnlyVisualCount, 10);
  assert.ok(first.every((record) => record.gameplayFinished));
  vfx.clear();
  assert.equal(vfx._visualRecords.length, 0);
  assert.equal(vfx._detonationVisualRecords.length, 0);
  assert.equal(vfx._effects.size, 0);
});

test('detonation-only budget replaces oldest residual detonation and remains capped', async () => {
  const { vfx } = makeManager();
  await vfx._texturesPromise;
  const records = [];
  for (let i = 0; i < 11; i++) {
    const record = {
      id: `gameplay:${i}`, type: 'explosion', visualRecord: null, visual: null,
      cancelled: false, position: new THREE.Vector3(), radius: 3, power: 100,
      chargeDuration: 4, elapsed: 4, detonated: true, paused: false, run: null,
    };
    records.push(record);
    vfx._requestGameplayOnlyExplosionDetonationVisual(record);
    await flush();
  }
  assert.equal(vfx._detonationVisualRecords.length, 10);
  assert.equal(records[0].visualRecord, null);
  assert.ok(records.slice(1).every((record) => record.visualRecord?.effect));
  vfx.clear();
  assert.equal(vfx._detonationVisualRecords.length, 0);
  assert.equal(vfx._effects.size, 0);
});

test('replacement admitted one frame before the old volley detonates stays attached', async () => {
  const body = impactBody();
  const { vfx, engine } = makeManager({ body });
  await vfx._texturesPromise;
  const spawnVolley = async () => {
    const records = [];
    for (let i = 0; i < 10; i++) {
      vfx.playEmberExplosion({ position: [0, 0, 0], chargeDuration: 4 });
      records.push([...vfx._gameplayRecords.values()].at(-1));
    }
    await flush();
    return records;
  };
  await spawnVolley();
  advance(vfx, engine, 3.95);
  vfx._spawnTimes.length = 0;
  const replacement = await spawnVolley();
  const frameBeforeDetonation = engine._frameId;
  advance(vfx, engine, 0.1);
  await flush();
  assert.ok(engine._frameId > frameBeforeDetonation);
  assert.equal(body.impacts, 10);
  assert.ok(replacement.every((record) => record.visualRecord?.effect?.state === 'CONVERGING'));
  assert.equal(vfx._visualRecords.length, 10);
  assert.equal(vfx._detonationVisualRecords.length, 10);
  vfx.clear();
});

test('replacement admitted during the detonation callback remains attached', async () => {
  const body = impactBody();
  const { vfx, engine } = makeManager({ body });
  await vfx._texturesPromise;
  const first = [];
  for (let i = 0; i < 10; i++) {
    vfx.playEmberExplosion({ position: [0, 0, 0], chargeDuration: 4 });
    first.push([...vfx._gameplayRecords.values()].at(-1));
  }
  await flush();
  let replacement = [];
  let created = false;
  body.onImpact = () => {
    if (created) return;
    created = true;
    vfx._spawnTimes.length = 0;
    for (let i = 0; i < 10; i++) {
      vfx.playEmberExplosion({ position: [0, 0, 0], chargeDuration: 4 });
      replacement.push([...vfx._gameplayRecords.values()].at(-1));
    }
  };
  advance(vfx, engine, 4.05);
  await flush();
  assert.equal(body.impacts, 10);
  assert.ok(first.every((record) => record.gameplayFinished));
  assert.ok(replacement.every((record) => record.visualRecord?.effect?.state === 'CONVERGING'));
  assert.ok(vfx._visualRecords.every((visual) => visual.effect.object3D.parent === engine.scene));
  assert.equal(vfx._detonationVisualRecords.length, 10);
  vfx.clear();
});

test('same-frame post-detonation admission keeps new charging visuals and preserves displaced blasts', async () => {
  const body = impactBody();
  const { vfx, engine } = makeManager({ body });
  await vfx._texturesPromise;
  const spawnVolley = async () => {
    const records = [];
    for (let i = 0; i < 10; i++) {
      vfx.playEmberExplosion({ position: [0, 0, 0], chargeDuration: 4 });
      records.push([...vfx._gameplayRecords.values()].at(-1));
    }
    await flush();
    return records;
  };
  const first = await spawnVolley();
  advance(vfx, engine, 4.05);
  assert.equal(body.impacts, 10);
  assert.ok(first.every((record) => record.gameplayFinished));
  const frameOfDetonation = engine._frameId;
  vfx._spawnTimes.length = 0;
  const replacement = await spawnVolley();
  assert.equal(engine._frameId, frameOfDetonation, 'replacement admission occurs in the detonation frame');
  await flush();
  assert.equal(body.impacts, 10);
  assert.ok(replacement.every((record) => record.visualRecord?.effect?.state === 'CONVERGING'));
  assert.equal(vfx._visualRecords.length, 10);
  assert.equal(vfx._detonationVisualRecords.length, 10);
  assert.ok(vfx._visualRecords.every((visual) => visual.gameplayRecord && visual.effect.object3D.parent === engine.scene));
  assert.ok(vfx._detonationVisualRecords.every((visual) => visual.gameplayRecord && visual.effect.object3D.parent === engine.scene));
  vfx.clear();
});

test('natural detonation disposal cannot remove or invalidate an unrelated charging visual', async () => {
  const { vfx, engine } = makeManager();
  vfx._evictionDisposalMode = 'all';
  await vfx._texturesPromise;
  const record = {
    id: 'detonation', type: 'explosion', visualRecord: null, visual: null,
    cancelled: false, position: new THREE.Vector3(), radius: 3, power: 100,
    chargeDuration: 4, elapsed: 4, detonated: true, paused: false, run: null,
  };
  const detonation = vfx._requestGameplayOnlyExplosionDetonationVisual(record);
  await flush();
  vfx.playEmberExplosion({ chargeDuration: 4 });
  const unrelated = [...vfx._visualRecords][0];
  await flush();
  const disposedResources = detonation.effect.resourceEvents;
  advance(vfx, engine, 0.6);
  assert.equal(vfx._detonationVisualRecords.length, 0);
  assert.deepEqual(disposedResources, { geometry: 2, material: 2, instance: 1 });
  assert.equal(vfx._deferredEvictionDisposals.length, 0, 'the eviction-only experiment does not defer natural completion');
  assert.equal(record.visualRecord, null);
  assert.ok(vfx._visualRecords.includes(unrelated));
  assert.equal(unrelated.effect.object3D.parent, engine.scene);
  assert.equal(vfx._effects.has(unrelated.effect), true);
  vfx.clear();
});

test('continuous spawning keeps regular and detonation-only budgets independently bounded', async () => {
  const { vfx, engine } = makeManager();
  await vfx._texturesPromise;
  for (let tick = 0; tick < 30; tick++) {
    vfx._spawnTimes.length = 0;
    vfx.playEmberExplosion({ chargeDuration: 0.1 });
    await flush();
    advance(vfx, engine, 0.1);
    await flush();
    const status = vfx.getVFXBudgetStatus();
    assert.ok(status.activeGameplayEffectCount <= 30);
    assert.ok(status.activeVisualEffectCount <= 10);
    assert.ok(status.visualBudgetUsed <= 30);
    assert.ok(status.activeDetonationOnlyVisualCount <= 10);
  }
  vfx.clear();
  assert.equal(vfx._visualRecords.length, 0);
  assert.equal(vfx._detonationVisualRecords.length, 0);
  assert.equal(vfx._effects.size, 0);
});

test('rendered Explosion shader variants survive natural completion and release on reset', async () => {
  const { vfx, engine, renderer, compileEffect } = makeManager();
  await vfx._texturesPromise;
  const options = { owned: ['explosion:core:regular', 'explosion:fireball:regular'], instance: ['explosion:particles:regular'] };
  vfx.playEmberExplosion({ position: [0, 0, 0], chargeDuration: 0 });
  await flush();
  const first = vfx._visualRecords[0];
  compileEffect(first.effect, options);
  assert.equal(renderer.info.programs.length, 3, 'the mock renderer has acquired three actual variants');
  const firstResources = first.effect.resourceEvents;
  advance(vfx, engine, 0.6);
  assert.deepEqual(firstResources, { geometry: 2, material: 0, instance: 1 });
  assert.equal(vfx.getVFXBudgetStatus().retainedExplosionMaterialCount, 2);
  assert.equal(vfx.getVFXBudgetStatus().retainedExplosionShaderVariantCount, 3);
  assert.equal(vfx.getVFXBudgetStatus().rendererShaderProgramCount, 3);

  vfx.playEmberExplosion({ position: [0, 0, 0], chargeDuration: 0 });
  await flush();
  const second = vfx._visualRecords[0];
  compileEffect(second.effect, options);
  const secondResources = second.effect.resourceEvents;
  advance(vfx, engine, 0.6);
  assert.deepEqual(secondResources, { geometry: 2, material: 2, instance: 1 });
  assert.equal(vfx.getVFXBudgetStatus().retainedExplosionMaterialCount, 2, 'already retained shader variants are deduplicated');
  assert.equal(renderer.info.programs.length, 3, 'respawning reuses retained programs');

  vfx.clear();
  assert.equal(vfx.getVFXBudgetStatus().retainedExplosionMaterialCount, 0);
  assert.equal(vfx.getVFXBudgetStatus().retainedExplosionShaderVariantCount, 0);
  assert.equal(renderer.info.programs.length, 0, 'reset releases the retained programs');
});

test('rendered materials are retained on forced eviction while geometry and instance resources dispose', async () => {
  const { vfx, renderer, compileEffect } = makeManager();
  await vfx._texturesPromise;
  let evicted;
  const variants = { owned: ['explosion:core:forced'], instance: ['explosion:particles:forced'] };
  for (let i = 0; i < 11; i++) {
    vfx._spawnTimes.length = 0;
    vfx.playEmberExplosion({ position: [0, 0, 0], chargeDuration: 4 });
    await flush();
    if (i === 0) {
      evicted = vfx._visualRecords[0].effect;
      compileEffect(evicted, variants);
    }
  }
  assert.deepEqual(evicted.resourceEvents, { geometry: 2, material: 0, instance: 1 });
  assert.equal(vfx.getVFXBudgetStatus().retainedExplosionMaterialCount, 2);
  assert.equal(vfx.getVFXBudgetStatus().retainedExplosionShaderVariantCount, 2);
  assert.equal(renderer.info.programs.length, 2);
  vfx.clear();
  assert.deepEqual(evicted.resourceEvents, { geometry: 2, material: 2, instance: 1 });
  assert.equal(renderer.info.programs.length, 0);
});

test('rendered lightweight detonation materials retain only acquired detonation variants', async () => {
  const { vfx, engine, renderer, compileEffect } = makeManager();
  await vfx._texturesPromise;
  const record = {
    id: 'detonation', type: 'explosion', visualRecord: null, visual: null,
    cancelled: false, position: new THREE.Vector3(), radius: 3, power: 100,
    chargeDuration: 4, elapsed: 4, detonated: true, paused: false, run: null,
  };
  const visual = vfx._requestGameplayOnlyExplosionDetonationVisual(record);
  await flush();
  compileEffect(visual.effect, { owned: ['explosion:core:shared', 'explosion:fireball:detonation'], instance: ['explosion:particles:detonation'] });
  assert.equal(renderer.info.programs.length, 3);
  const resources = visual.effect.resourceEvents;
  advance(vfx, engine, 0.6);
  assert.deepEqual(resources, { geometry: 2, material: 0, instance: 1 });
  assert.equal(vfx.getVFXBudgetStatus().retainedExplosionMaterialCount, 2);
  assert.equal(vfx.getVFXBudgetStatus().retainedExplosionShaderVariantCount, 3);
  assert.equal(renderer.info.programs.length, 3);
  vfx.clear();
  assert.equal(renderer.info.programs.length, 0);
});

test('shader retention stays bounded during continuous rendered Explosion eviction', async () => {
  const { vfx, renderer, compileEffect } = makeManager();
  await vfx._texturesPromise;
  const variants = { owned: ['explosion:core:loop'], instance: ['explosion:particles:loop'] };
  for (let i = 0; i < 35; i++) {
    vfx._spawnTimes.length = 0;
    vfx.playEmberExplosion({ position: [0, 0, 0], chargeDuration: 4 });
    await flush();
    const newest = vfx._visualRecords.at(-1);
    compileEffect(newest.effect, variants);
    const status = vfx.getVFXBudgetStatus();
    assert.ok(status.retainedExplosionMaterialCount <= status.maximumRetainedExplosionShaderMaterialCount);
    assert.ok(status.retainedExplosionShaderVariantCount <= status.maximumRetainedExplosionShaderVariantCount);
    assert.ok(status.activeVisualEffectCount <= 10);
    assert.ok(status.visualBudgetUsed <= 30);
  }
  assert.equal(vfx.getVFXBudgetStatus().retainedExplosionMaterialCount, 2);
  assert.equal(vfx.getVFXBudgetStatus().retainedExplosionShaderVariantCount, 2);
  assert.equal(renderer.info.programs.length, 2);
  vfx.clear();
  assert.equal(renderer.info.programs.length, 0);
});

test('active Explosion instances keep independent mutable materials', async () => {
  const { vfx } = makeManager();
  await vfx._texturesPromise;
  vfx.playEmberExplosion({ chargeDuration: 4 });
  vfx.playEmberExplosion({ chargeDuration: 4 });
  await flush();
  const effects = vfx._visualRecords.map((record) => record.effect);
  const materialsByEffect = effects.map((effect) => {
    const materials = [];
    effect.object3D.traverse((object) => {
      if (object.material) materials.push(...(Array.isArray(object.material) ? object.material : [object.material]));
    });
    return materials;
  });
  for (const material of materialsByEffect[0]) assert.ok(!materialsByEffect[1].includes(material));
  vfx.clear();
});

test('opt-in VFX diagnostics keep only the latest 100 lifecycle events', () => {
  const { vfx } = makeManager();
  assert.equal(vfx.setVfxDebugEnabled(true), true);
  for (let index = 0; index < 110; index++) {
    vfx._recordVfxDebug('test-event', { id: `g${index}`, gameplayRecord: { id: `g${index}` } });
  }
  const snapshot = vfx.getVfxDebugSnapshot();
  assert.equal(snapshot.events.length, 100);
  assert.equal(snapshot.events[0].gameplayId, 'g10');
  assert.equal(snapshot.events.at(-1).gameplayId, 'g109');
  vfx.clear();
  assert.equal(vfx.getVfxDebugSnapshot().events.length, 100);
  vfx.setVfxDebugEnabled(false);
  assert.equal(vfx.getVfxDebugSnapshot().events.length, 0);
});

test('comparative diagnostics are JSON-safe and remain available after clear', () => {
  const { vfx } = makeManager();
  vfx.setVfxDebugEnabled(true);
  vfx._vfxDebugComparison.initialVolley = { volleyId: 'volley:1', capturedAt: 1.4, qualityTier: 'FULL', instances: [{ visualId: 'visual:1', renderSubmissions: {}, renderBuffers: {}, renderState: {}, energy: {} }] };
  vfx._vfxDebugComparison.replacementVolley = { volleyId: 'volley:2', capturedAt: 2.9, qualityTier: 'FULL', instances: [{ visualId: 'visual:2', renderSubmissions: {}, renderBuffers: {}, renderState: {}, energy: {} }] };
  const report = vfx.getVFXDiagnosticComparison();
  assert.equal(report.renderSubmissionComparison.available, true);
  assert.doesNotThrow(() => JSON.stringify(report));
  vfx.clear();
  assert.equal(vfx.getVFXDiagnosticComparison().initialVolley.volleyId, 'volley:1');
  assert.equal(vfx.getVFXDiagnosticComparison().replacementVolley.volleyId, 'volley:2');
});

test('diagnostic comparison waits for and captures a distinct replacement volley', async () => {
  const { vfx, engine } = makeManager();
  vfx.setVfxDebugEnabled(true);
  for (let i = 0; i < 10; i++) vfx.playEmberExplosion({ chargeDuration: 4 });
  await flush();
  advance(vfx, engine, 0.05);
  assert.equal(vfx.getVFXDiagnosticComparison().initialVolley, null, 'capture waits for a completed main-camera render');
  advance(vfx, engine, 0.05);
  assert.ok(vfx.getVFXDiagnosticComparison().initialVolley.capturedAt <= 0.1);
  advance(vfx, engine, 1.3);
  const first = vfx.getVFXDiagnosticComparison();
  assert.equal(first.initialVolley.volleyId, 'volley:1');
  assert.ok(first.initialVolley.capturedAt >= 1.35, 'the initial snapshot is refreshed through the target comparison age');
  assert.equal(first.replacementVolley, null);
  assert.equal(first.validation.comparisonValid, false);
  assert.equal(first.validation.invalidReason, 'replacement-snapshot-missing');

  advance(vfx, engine, 0.2);
  assert.equal(vfx.getVFXDiagnosticComparison().replacementVolley, null, 'idle frames must not reuse the first volley');

  // Simulate the wall-clock gap between the two bursts while keeping this test fast.
  vfx._spawnTimes.length = 0;
  vfx._vfxCurrentVolley.lastRequest -= 1000;
  for (let i = 0; i < 10; i++) vfx.playEmberExplosion({ chargeDuration: 4 });
  await flush();
  assert.equal(vfx.getVFXBudgetStatus().visualEvictionCount, 10);
  const replacementVisuals = vfx._visualRecords.filter((record) => record.type === 'explosion' && record.replacedVisualIds.length);
  const probeMaterial = replacementVisuals[0].effect.billboards.instanced.material;
  const probeTexture = probeMaterial.map;
  vfx.setVfxDiagnosticIsolation('untexturedEmbers');
  assert.equal(replacementVisuals[0].effect.billboards.instanced.material.map, null);
  vfx.setVfxDiagnosticIsolation('disableDepthTest');
  assert.equal(replacementVisuals[0].effect.billboards.instanced.material.depthTest, false);
  vfx.setVfxDiagnosticIsolation('normalBlending');
  assert.equal(replacementVisuals[0].effect.billboards.instanced.material.blending, THREE.NormalBlending);
  vfx.setVfxDiagnosticIsolation('opaqueBasicMaterial');
  assert.equal(replacementVisuals[0].effect.billboards.instanced.material.isMeshBasicMaterial, true);
  assert.equal(replacementVisuals[0].effect.billboards.instanced.material.transparent, false);
  vfx.setVfxDiagnosticIsolation('rootSphere');
  assert.ok(replacementVisuals[0].effect.object3D.getObjectByName('VFXDiagnosticRootSphere'));
  vfx.setVfxDiagnosticIsolation(null);
  assert.equal(replacementVisuals[0].effect.billboards.instanced.material, probeMaterial);
  assert.equal(probeMaterial.map, probeTexture);
  assert.equal(replacementVisuals[0].effect.object3D.getObjectByName('VFXDiagnosticRootSphere'), undefined);
  assert.equal(vfx.getVFXDiagnosticSummary().isolationResults.length, 6);
  advance(vfx, engine, 1.4);

  const comparison = vfx.getVFXDiagnosticComparison();
  assert.equal(comparison.initialVolley.volleyId, 'volley:1');
  assert.equal(comparison.replacementVolley.volleyId, 'volley:2');
  assert.equal(comparison.validation.distinctVolleyIds, true);
  assert.equal(comparison.validation.distinctGameplayIds, true);
  assert.equal(comparison.validation.distinctVisualIds, true);
  assert.equal(comparison.validation.comparisonValid, true);
  assert.ok(comparison.initialVolley.instances.every((item) => item.gameplayElapsed >= 1.3 && item.gameplayElapsed <= 1.7));
  assert.ok(comparison.replacementVolley.instances.every((item) => item.gameplayElapsed >= 1.3 && item.gameplayElapsed <= 1.7));
  assert.ok(vfx.getVFXDiagnosticSummary().replacementVolley.activeVisualCount > 0);

  vfx.clear();
  assert.equal(vfx.getVFXDiagnosticComparison().validation.comparisonValid, true);
  assert.equal(vfx.getVFXDiagnosticSummary().replacementVolley.volleyId, 'volley:2');
  assert.equal(vfx.getVFXDiagnosticSummary().isolationResults.length, 6);
});

test('a single volley can never become a valid comparison', async () => {
  const { vfx, engine } = makeManager();
  vfx.setVfxDebugEnabled(true);
  for (let i = 0; i < 10; i++) vfx.playEmberExplosion({ chargeDuration: 4 });
  await flush();
  advance(vfx, engine, 1.4);
  for (let i = 0; i < 100; i++) vfx.playEmberExplosion({ chargeDuration: 4 });
  assert.equal(vfx._vfxVolleySequence, 1, 'rejected requests must not create a diagnostic volley');
  advance(vfx, engine, 0.5);
  const comparison = vfx.getVFXDiagnosticComparison();
  assert.equal(comparison.initialVolley.volleyId, 'volley:1');
  assert.equal(comparison.replacementVolley, null);
  assert.equal(comparison.validation.comparisonValid, false);
  assert.equal(comparison.validation.replacementSnapshotCaptured, false);
  assert.equal(comparison.validation.invalidReason, 'replacement-snapshot-missing');
});

test('integrity validation rejects two snapshots of the same volley and instances', () => {
  const { vfx } = makeManager();
  vfx.setVfxDebugEnabled(true);
  const snapshot = { volleyId: 'volley:1', capturedAt: 1.4, qualityTier: 'FULL', replacedVisualIds: [], instances: [{ gameplayId: 'explosion:0', visualId: 'visual:1' }] };
  vfx._vfxDebugComparison.initialVolley = structuredClone(snapshot);
  vfx._vfxDebugComparison.replacementVolley = structuredClone(snapshot);
  const report = vfx.getVFXDiagnosticComparison();
  assert.equal(report.distinctVolleyIds, false);
  assert.equal(report.distinctGameplayIds, false);
  assert.equal(report.distinctVisualIds, false);
  assert.equal(report.comparisonValid, false);
  assert.equal(report.invalidReason, 'volley-ids-not-distinct');
});

test('visual priority refuses higher-priority victims and breaks equal-priority ties by age', () => {
  const { vfx } = makeManager();
  const fill = (priority, protectedUntil = 0) => Array.from({ length: 10 }, (_, index) => {
    const gameplayRecord = { id: `g${index}`, visual: null, visualRecord: null };
    const visual = { id: `v${index}`, type: 'thunderbolt', cost: 3, sequence: index, priority, protectedUntil, gameplayRecord, effect: null, handle: null };
    gameplayRecord.visualRecord = visual;
    vfx._visualRecords.push(visual);
    return visual;
  });

  const sustained = fill(70);
  const denied = vfx._requestVisual({ id: 'incoming', visual: null, visualRecord: null }, 'explosion', 40);
  assert.equal(denied, null);
  assert.equal(vfx._visualRecords.length, 10);
  assert.equal(vfx._visualRecords[0], sustained[0]);

  vfx._visualRecords.length = 0;
  const charging = fill(40);
  const replacement = vfx._requestVisual({ id: 'detonation', visual: null, visualRecord: null }, 'explosion', 100);
  assert.ok(replacement);
  assert.ok(!vfx._visualRecords.includes(charging[0]));
  assert.equal(vfx._visualRecords.length, 10);

  vfx._visualRecords.length = 0;
  fill(40, 1);
  const protectedResult = vfx._requestVisual({ id: 'protected', visual: null, visualRecord: null }, 'explosion', 100);
  assert.equal(protectedResult, null);
  assert.equal(vfx._visualRecords.length, 10);
  vfx.clear();
});

test('10,000 mixed request pairs are bounded by the shared per-second gameplay limit', () => {
  const { vfx, engine } = makeManager();
  const acceptedHandles = [];
  for (let index = 0; index < 10_000; index++) {
    const explosion = vfx.playEmberExplosion({ position: [0, 0, 0], chargeDuration: 4 });
    const thunderBolt = vfx.playThunderBolt({ position: [0, 0, 0], duration: 1 });
    if (!explosion.isFinished()) acceptedHandles.push(explosion);
    if (!thunderBolt.isFinished()) acceptedHandles.push(thunderBolt);
  }
  const status = vfx.getVFXBudgetStatus();
  assert.equal(acceptedHandles.length, 10);
  assert.equal(status.activeGameplayEffectCount, 10);
  assert.equal(status.acceptedRequests, 10);
  assert.equal(status.rateLimitedRequests, 19_990);
  assert.ok(status.activeVisualEffectCount <= 10);
  assert.ok(status.visualBudgetUsed <= 30);
  assert.ok(vfx._gameplayRecords.size <= 30);
  vfx.clear();
});

test('ThunderBolt impacts and pulses continue after visual eviction, with pause and stop respected', () => {
  const body = impactBody();
  const { vfx, engine, bolts, retainedBoltShaderHandles } = makeManager({ body });
  const handle = vfx.playThunderBolt({ position: [0, 0, 0], duration: 1 });
  const record = [...vfx._gameplayRecords.values()][0];
  vfx._removeVisual(record.visualRecord, true, false);
  assert.equal(vfx._gameplayRecords.has(record.id), true);

  advance(vfx, engine, 0.12);
  assert.equal(body.impacts, 1);
  advance(vfx, engine, 0.2);
  assert.equal(body.impacts, 1);
  advance(vfx, engine, 0.25);
  assert.equal(body.impacts, 2);
  handle.pause();
  advance(vfx, engine, 0.5);
  assert.equal(body.impacts, 2);
  handle.resume();
  advance(vfx, engine, 0.25);
  assert.equal(body.impacts, 3);
  handle.stop();
  advance(vfx, engine, 1);
  assert.equal(body.impacts, 3);
  assert.equal(handle.isFinished(), true);
  assert.equal(bolts[0].finished, true);
  vfx.clear();
});

test('ThunderBolt volleys replace oldest visuals through sustained phases without canceling gameplay', () => {
  const body = impactBody();
  const { vfx, engine, bolts, retainedBoltShaderHandles } = makeManager({ body });
  let rayCalls = 0;
  engine.physics = {
    bodies: new Map([[1, { body }]]),
    RAPIER: { Ray: class {}, QueryFilterFlags: { EXCLUDE_SENSORS: 1 } },
    world: { castRay() { rayCalls++; return null; } },
  };

  const firstVolley = [];
  for (let i = 0; i < 10_000; i++) {
    const handle = vfx.playThunderBolt({ position: [i, 2, 0], duration: 10 });
    if (!handle.isFinished()) firstVolley.push([...vfx._gameplayRecords.values()].at(-1));
  }
  assert.equal(firstVolley.length, 10, 'only ten requests are accepted in the rolling second');
  assert.equal(rayCalls, 10, 'rate rejected requests do not raycast');
  assert.equal(vfx._acceptedSpawnCount, 10);
  assert.equal(vfx._rateLimitedRejections, 9990);
  assert.equal(vfx._visualRecords.length, 10);
  assert.equal(vfx.getVFXBudgetStatus().activeGameplayEffectCount, 10);

  advance(vfx, engine, 3);
  assert.ok(firstVolley.every((record) => record.visualRecord.priority === 70), 'older instances are sustained');
  const impactsBeforeReplacement = body.impacts;
  const stopsBeforeReplacement = bolts.reduce((sum, bolt) => sum + bolt.stopImmediateCount, 0);
  vfx._spawnTimes = vfx._spawnTimes.map((time) => time - 1000);

  const secondVolley = [];
  for (let i = 0; i < 10; i++) {
    vfx.playThunderBolt({ position: [i, 2, 1], duration: 10 });
    secondVolley.push([...vfx._gameplayRecords.values()].at(-1));
  }
  assert.equal(rayCalls, 20);
  assert.ok(firstVolley.every((record) => record.visualRecord === null && record.visual === null));
  assert.ok(firstVolley.every((record) => vfx._gameplayRecords.has(record.id)), 'eviction preserves authoritative gameplay');
  assert.ok(secondVolley.every((record) => record.visualRecord?.handle?.state === 'GATHERING'));
  assert.equal(bolts.reduce((sum, bolt) => sum + bolt.stopImmediateCount, 0) - stopsBeforeReplacement, 10);
  assert.equal(retainedBoltShaderHandles.length, 10, 'evictions retain bounded representative ThunderBolt programs');
  assert.equal(body.impacts, impactsBeforeReplacement, 'visual replacement does not replay impacts');
  assert.equal(vfx._visualRecords.length, 10);
  assert.ok(vfx._visualRecords.every((visual) => visual.gameplayRecord === secondVolley.find((record) => record.id === visual.gameplayRecord.id)));

  const totalBeforeMixed = vfx._gameplayRecords.size;
  assert.equal(totalBeforeMixed, 20);
  advance(vfx, engine, 1);
  assert.ok(firstVolley.every((record) => record.initialImpactDone));
  assert.ok(firstVolley.every((record) => record.sustainedElapsed >= 0));

  vfx._spawnTimes = vfx._spawnTimes.map((time) => time - 1000);
  const thirdVolley = [];
  for (let i = 0; i < 10; i++) {
    vfx.playThunderBolt({ position: [i, 2, 2], duration: 10 });
    thirdVolley.push([...vfx._gameplayRecords.values()].at(-1));
  }
  assert.equal(vfx._gameplayRecords.size, 30);
  assert.equal(rayCalls, 30);
  vfx._spawnTimes.length = 0;
  for (let i = 0; i < 1000; i++) vfx.playThunderBolt({ position: [0, 2, 3], duration: 10 });
  assert.equal(rayCalls, 30, 'gameplay-capacity rejected requests do not raycast');
  assert.ok(thirdVolley.every((record) => record.visualRecord?.handle?.state === 'GATHERING'));
  assert.ok(vfx._gameplayRecords.size <= 30);
  assert.ok(vfx._visualRecords.length <= 10);
  assert.ok(vfx.getVFXBudgetStatus().visualBudgetUsed <= 30);

  // Release the remaining visual slots and ensure displaced records stay visual-less.
  for (const visual of [...vfx._visualRecords]) {
    visual.handle.finished = true;
    vfx._pruneVisualRecords();
  }
  assert.equal(vfx._visualRecords.length, 0);
  assert.ok(firstVolley.every((record) => record.visualRecord === null));
  vfx.clear();
  assert.equal(vfx._gameplayRecords.size, 0);
  assert.equal(vfx._visualRecords.length, 0);
});

test('ThunderBolt replacement chooses the oldest ThunderBolt before charging Explosions', async () => {
  const { vfx, engine } = makeManager();
  await vfx._texturesPromise;
  const explosions = [];
  for (let i = 0; i < 5; i++) {
    vfx.playEmberExplosion({ position: [i, 0, 0], chargeDuration: 4 });
    explosions.push([...vfx._gameplayRecords.values()].at(-1));
  }
  const oldBolts = [];
  for (let i = 0; i < 5; i++) {
    vfx.playThunderBolt({ position: [i, 2, 0], duration: 10 });
    oldBolts.push([...vfx._gameplayRecords.values()].at(-1));
  }
  await flush();
  for (const record of oldBolts) record.visualRecord.priority = 70;
  vfx._spawnTimes = vfx._spawnTimes.map((time) => time - 1000);
  const incoming = vfx.playThunderBolt({ position: [0, 2, 1], duration: 10 });
  const incomingRecord = [...vfx._gameplayRecords.values()].at(-1);

  assert.equal(incoming.isFinished(), false);
  assert.equal(oldBolts[0].visualRecord, null, 'oldest sustained ThunderBolt is the replacement victim');
  assert.ok(oldBolts.slice(1).every((record) => record.visualRecord));
  assert.ok(explosions.every((record) => record.visualRecord?.effect?.state === 'CONVERGING'));
  assert.equal(incomingRecord.visualRecord?.handle?.state, 'GATHERING');
  vfx.clear();
});

test('ThunderBolt replacement admits eligible visuals during startup, sustained, and dissipation phases', () => {
  const { vfx } = makeManager();
  for (const priority of [50, 70, 20]) { // gathering, sustained, and dissipating priorities
    vfx._visualRecords.length = 0;
    const older = Array.from({ length: 10 }, (_, index) => {
      const gameplayRecord = { id: `phase:${priority}:${index}`, type: 'thunderbolt', visual: null, visualRecord: null };
      const visual = {
        id: `phase-visual:${priority}:${index}`, type: 'thunderbolt', cost: 3,
        sequence: index, priority, protectedUntil: 0, gameplayRecord,
        effect: null, handle: null, pending: false,
      };
      gameplayRecord.visualRecord = visual;
      vfx._visualRecords.push(visual);
      return visual;
    });
    const incomingRecord = { id: `phase-incoming:${priority}`, type: 'thunderbolt', visual: null, visualRecord: null };
    const incoming = vfx._requestVisual(incomingRecord, 'thunderbolt', 50);
    assert.ok(incoming, `priority ${priority} should be replaceable`);
    assert.equal(vfx._visualRecords.includes(older[0]), false, 'oldest eligible ThunderBolt is replaced first');
    assert.equal(vfx._visualRecords.length, 10);
    assert.equal(incomingRecord.visualRecord, incoming);
  }
  vfx._visualRecords.length = 0;
});

test('ThunderBolt natural completion releases admission capacity and reset clears active replacements', () => {
  const { vfx, engine, bolts } = makeManager();
  const completedHandle = vfx.playThunderBolt({ position: [0, 2, 0], duration: 0.1 });
  const completedRecord = [...vfx._gameplayRecords.values()][0];
  advance(vfx, engine, 4);
  assert.equal(completedRecord.gameplayFinished, true);
  assert.equal(vfx._gameplayRecords.size, 0);
  bolts[0].finished = true;
  vfx._pruneVisualRecords();
  assert.equal(completedHandle.isFinished(), true);
  assert.equal(vfx._visualRecords.length, 0);

  vfx._spawnTimes = vfx._spawnTimes.map((time) => time - 1000);
  const replacement = vfx.playThunderBolt({ position: [0, 2, 1], duration: 10 });
  assert.equal(replacement.isFinished(), false);
  assert.equal(vfx._visualRecords.length, 1);
  vfx.clear();
  assert.equal(vfx._gameplayRecords.size, 0);
  assert.equal(vfx._visualRecords.length, 0);
  assert.equal(vfx._detonationVisualRecords.length, 0);
});

test('forced ThunderBolt eviction retains bounded representative shader materials until system reset', () => {
  const scene = new THREE.Scene();
  const texture = () => new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  const textures = { glow: texture(), impact: texture(), smoke: texture() };
  const system = new ThunderBoltSystem({ scene });
  system.initialized = true;
  system.textures = textures;
  const handle = system.spawnThunderBolt(0, 2, 0, 5);
  system.retainShaderProgramsFor(handle);
  const retained = system._retainedMaterials.map(({ material }) => material);
  assert.ok(retained.length > 0 && retained.length <= 13);
  let materialDisposals = 0;
  for (const material of retained) material.addEventListener('dispose', () => materialDisposals++);
  handle.stopImmediate();
  assert.equal(materialDisposals, 0, 'eviction keeps representative programs alive');
  assert.equal(system.getActiveCount(), 0);
  system.dispose();
  assert.equal(materialDisposals, retained.length, 'system reset releases the bounded retained materials');
  for (const item of Object.values(textures)) item.dispose();
});

test('real ThunderBolt runtime replaces an active instance and starts the new one normally', () => {
  const { vfx, engine, scene } = makeManager();
  const texture = () => new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  const textures = { glow: texture(), impact: texture(), smoke: texture() };
  const system = new ThunderBoltSystem({ scene });
  system.initialized = true;
  system.textures = textures;
  vfx._thunderBoltSystem = system;
  const firstVolley = [];
  for (let i = 0; i < 10; i++) {
    vfx.playThunderBolt({ position: [i, 2, 0], duration: 1 });
    firstVolley.push([...vfx._gameplayRecords.values()].at(-1));
  }
  assert.equal(system.getActiveCount(), 10);
  const firstHandleIds = new Set(firstVolley.map((record) => record.visual.id));
  vfx._spawnTimes = vfx._spawnTimes.map((time) => time - 1000);
  const incoming = vfx.playThunderBolt({ position: [0, 2, 1], duration: 1 });
  const incomingRecord = [...vfx._gameplayRecords.values()].at(-1);

  assert.equal(incoming.isFinished(), false);
  assert.equal(system.getActiveCount(), 10);
  assert.equal(incomingRecord.visualRecord.handle.state, 'GATHERING');
  assert.ok(!firstHandleIds.has(incomingRecord.visual.id));
  assert.equal(firstVolley[0].visualRecord, null);
  assert.ok(vfx._gameplayRecords.has(firstVolley[0].id));
  assert.ok(system._retainedMaterials.length > 0 && system._retainedMaterials.length <= 13);

  advance(vfx, engine, 8);
  assert.equal(system.getActiveCount(), 0, 'remaining real ThunderBolt visuals finish naturally');
  assert.equal(vfx._visualRecords.length, 0);
  assert.equal(vfx._gameplayRecords.size, 0);
  vfx.clear();
  system.dispose();
  for (const item of Object.values(textures)) item.dispose();
});

test('failed ThunderBolt placement does not consume an accepted spawn allowance', () => {
  const { vfx, engine } = makeManager();
  let shouldFail = true;
  engine.physics = {
    bodies: new Map(),
    RAPIER: { Ray: class {}, QueryFilterFlags: { EXCLUDE_SENSORS: 1 } },
    world: { castRay() { if (shouldFail) throw new Error('placement unavailable'); return null; } },
  };
  const rejected = vfx.playThunderBolt({ position: [0, 2, 0], duration: 1 });
  assert.equal(rejected.isFinished(), true);
  assert.equal(vfx._spawnTimes.length, 0);
  assert.equal(vfx._acceptedSpawnCount, 0);
  assert.equal(vfx._visualRecords.length, 0);

  shouldFail = false;
  const accepted = vfx.playThunderBolt({ position: [0, 2, 0], duration: 1 });
  assert.equal(accepted.isFinished(), false);
  assert.equal(vfx._spawnTimes.length, 1);
  assert.equal(vfx._acceptedSpawnCount, 1);
  assert.equal(vfx._visualRecords.length, 1);
  vfx.clear();
});

test('reset cancellation removes pending gameplay so delayed impacts cannot fire', () => {
  const body = impactBody();
  const { vfx, engine } = makeManager({ body });
  const handle = vfx.playEmberExplosion({ position: [0, 0, 0], chargeDuration: 0.1 });
  vfx.clear();
  advance(vfx, engine, 1);
  assert.equal(body.impacts, 0);
  assert.equal(handle.isFinished(), true);
  assert.equal(vfx.getVFXBudgetStatus().activeGameplayEffectCount, 0);
  assert.equal(vfx.getVFXBudgetStatus().activeVisualEffectCount, 0);
});
