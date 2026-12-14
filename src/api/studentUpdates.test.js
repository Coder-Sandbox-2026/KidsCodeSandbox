import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as nodeModule from 'node:module';
import * as THREE from 'three';
import { studentCreationOptions } from './studentTransforms.js';
import { Player } from './Player.js';
import { PhysicsManager } from '../engine/PhysicsManager.js';
import { RunLifecycle } from '../engine/RunLifecycle.js';
import { API_DOCS } from '../editor/apiCompletions.js';
import { GAME_API_DTS } from '../editor/gameApiTypes.js';
let hook;
if (nodeModule.registerHooks) {
  hook = nodeModule.registerHooks({ resolve(specifier, context, next) {
    if (specifier.endsWith('?url')) return {
      url: `data:text/javascript,${encodeURIComponent(`export default ${JSON.stringify(new URL(specifier, context.parentURL).href)}`)}`,
      shortCircuit: true,
    };
    return next(specifier, context);
  } });
} else {
  await nodeModule.register(new URL('../engine/viteUrlLoader.js', import.meta.url), import.meta.url);
  hook = { deregister() {} };
}
const { GameAPI } = await import('./GameAPI.js');
const { createShapeFactories } = await import('./ShapeFactory.js');
const { createModelFactories } = await import('./ModelFactory.js');
const { AudioManager } = await import('../audio/AudioManager.js');
const { VFXManager } = await import('../engine/VFXManager.js');
const { EMBER_EXPLOSION_PHASES } = await import('../vfx/ember-explosion-vfx/index.js');
hook.deregister();

test('student transform units and coin lifecycle use real API and physics', async t => {
  const saved = globalThis.document;
  globalThis.document = new EventTarget();
  const physics = new PhysicsManager();
  await physics.init();
  const scene = new THREE.Scene(), sounds = [];
  const engine = { scene, sceneManager: { scene }, physics, RAPIER: physics.RAPIER, userMeshes: [],
    audio: { playSfx: name => sounds.push(name) },
    models: { has: () => true, clone: () => ({ root: new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial()) }) } };
  engine.player = new Player(new THREE.PerspectiveCamera(), physics);
  engine.player.engine = engine;
  engine.findPlayer = () => engine.player;
  const api = Object.assign(Object.create(GameAPI.prototype), { engine, _objects: [],
    shapes: createShapeFactories(engine), models: createModelFactories(engine), _createConsole: () => ({}) });
  const run = new RunLifecycle().begin(), scope = api.buildScope(run);
  t.after(() => {
    for (const object of [...api._objects]) object.destroy();
    engine.player.dispose(); physics.world.free(); physics._eventQueue.free();
    if (saved === undefined) delete globalThis.document; else globalThis.document = saved;
  });
  for (const scale of [50, 100, 200]) {
    scope.createCube({ scale, rotation: [45, 90, 180] });
    const raw = api._objects.at(-1);
    assert.equal(raw.scale.x, scale / 100);
    assert.equal(raw.rotation.y, Math.PI / 2);
    raw.destroy();
  }
  const options = studentCreationOptions({ scale: [100, 50, 200], rotation: [-90, 1, -45] });
  assert.deepEqual(options.scale, [1, 0.5, 2]);
  assert.equal(options.rotation[0], -Math.PI / 2);
  assert.equal(options.rotation[1], Math.PI / 180);
  const cube = scope.createCube({ scale: [100, 50, 200] });
  cube.setScale(50); assert.equal(api._objects.at(-1).scale.x, 0.5);
  cube.rotation.y = 90; assert.equal(api._objects.at(-1).rotation.y, Math.PI / 2);
  cube.scale.x = 200; assert.equal(api._objects.at(-1).scale.x, 2);
  cube.destroy();
  const ball = scope.createSphere();
  ball.move([10, 0, 0], 4);
  const ballRaw = api._objects.at(-1);
  assert.equal(ballRaw.physicsEnabled, true);
  assert.ok(Math.abs(ballRaw._physicsInfo.body.linearDamping() - 0.05) < 1e-6);
  assert.ok(Math.abs(ballRaw._physicsInfo.body.angularDamping() - 0.5) < 1e-6);
  assert.ok(Math.abs(ballRaw._physicsInfo.collider.friction() - 0.9) < 1e-6);
  assert.ok(ballRaw._physicsInfo.body.linvel().x > 0);
  assert.ok(Math.abs(ballRaw._physicsInfo.body.linvel().y) < 1e-12);
  ball.destroy();
  const tiny = scope.createCube({ scale: 0.1, physics: true });
  const normal = scope.createCube({ scale: 100, physics: true });
  tiny.move([1, 0, 0], 4);
  normal.move([1, 0, 0], 4);
  const tinySpeed = api._objects.at(-2)._physicsInfo.body.linvel().x;
  const normalSpeed = api._objects.at(-1)._physicsInfo.body.linvel().x;
  assert.ok(Math.abs(tinySpeed - normalSpeed) < 1e-5, `${tinySpeed} vs ${normalSpeed}`);
  tiny.destroy(); normal.destroy();

  const light = scope.createLightSphere({ color: 'cyan', lightIntensity: 3, lightRadius: 9 });
  const lightRaw = api._objects.at(-1);
  assert.equal(lightRaw._light.isPointLight, true);
  assert.equal(lightRaw._light.castShadow, false);
  assert.equal(light.lightIntensity, 3);
  light.setColor('red');
  assert.equal(lightRaw._light.color.getHexString(), 'ff0000');
  assert.throws(() => light.setLightRadius(Infinity), TypeError);
  assert.throws(() => { light.scale.x = 501; }, RangeError);
  assert.throws(() => light.scale.multiplyScalar(10), RangeError);
  light.lightIntensity = 4;
  assert.equal(lightRaw._light.intensity, 4);
  light.destroy();
  const savedWarn = console.warn;
  console.warn = () => {};
  try {
    const lights = Array.from({ length: 10 }, () => scope.createLightCube());
    assert.ok(lights.every(Boolean));
    assert.equal(scope.createLightCone(), null);
    lights[0].destroy();
    const replacement = scope.createLightCylinder();
    assert.ok(replacement);
    replacement.destroy();
    for (const item of lights.slice(1)) item.destroy();
  } finally {
    console.warn = savedWarn;
  }
  const lasting = scope.createCube();
  const expiring = scope.createSphere({ physics: true, duration: 0.02 });
  const expiringRaw = api._objects.at(-1);
  const expiringPhysicsId = expiringRaw._physicsInfo.id;
  await new Promise(resolve => setTimeout(resolve, 60));
  assert.equal(expiringRaw._destroyed, true);
  assert.equal(physics.bodies.has(expiringPhysicsId), false);
  assert.equal(api._expirations.has(expiringRaw), false);
  assert.equal(lasting._destroyed, false);
  lasting.destroy();
  engine.player.setPlayerPosition([0, 2, 0]);
  scope.createGoldCoin({ scale: 70 });
  const coin = api._objects.at(-1);
  assert.deepEqual(coin.position.toArray(), [0, 2.5, 0]);
  assert.equal(coin.scale.x, 0.7);
  assert.equal(coin._collectionArmed, false);
  coin.updateCoin(1); assert.equal(coin.rotation.y, 0.6);
  coin.setSpinRate(2); coin.updateCoin(1); assert.ok(Math.abs(coin.rotation.y - 1.8) < 1e-12);
  coin.setSpinRate(0); coin.updateCoin(1); assert.ok(Math.abs(coin.rotation.y - 1.8) < 1e-12);
  coin._triggerCollision(engine.player); assert.equal(coin._destroyed, false);
  assert.deepEqual(sounds, []);
  engine.player.setPlayerPosition([10, 2, 0]); coin.updateCoin(0);
  assert.equal(coin._collectionArmed, true);
  engine.player.setPlayerPosition([0, 2, 0]);
  let callbackState;
  coin.onCollision(other => {
    callbackState = { player: other.isPlayer(), destroyed: coin._destroyed, sounds: sounds.length };
  });
  coin._triggerCollision(engine.player); coin._triggerCollision(engine.player);
  assert.deepEqual(callbackState, { player: true, destroyed: false, sounds: 0 });
  assert.deepEqual(sounds, ['coin']);
  assert.equal(engine.goldCoins.size, 0); assert.equal(api._objects.length, 0);
  assert.equal(coin._kinematicInfo, null);
  const selfDestroyed = api.models.createGoldCoin({ position: [20, 3, 4], scale: 1 });
  selfDestroyed.onCollision(() => selfDestroyed.destroy());
  selfDestroyed._triggerCollision(engine.player);
  assert.deepEqual(sounds, ['coin'], 'callback destruction prevents native reward');
  const callbackThrew = api.models.createGoldCoin({ position: [20, 3, 4], scale: 1 });
  callbackThrew.onCollision(() => { throw new Error('coin callback failed'); });
  assert.throws(() => callbackThrew._triggerCollision(engine.player), /coin callback failed/);
  assert.equal(callbackThrew._destroyed, true);
  assert.deepEqual(sounds, ['coin', 'coin'], 'native reward runs once after a thrown callback');
  const explicit = api.models.createGoldCoin({ position: [20, 3, 4], scale: 1 });
  assert.deepEqual(explicit.position.toArray(), [20, 3, 4]);
  assert.equal(explicit.scale.x, 1); assert.equal(explicit._collectionArmed, true); explicit.destroy();
  const movement = engine.player.movementController;
  movement.grounded = false; movement._tryJump(engine.player.getSettings()); assert.equal(sounds.length, 2);
  movement.grounded = true; movement._tryJump(engine.player.getSettings()); assert.equal(sounds.at(-1), 'jump');
  movement._tryJump(engine.player.getSettings()); assert.equal(sounds.length, 3);
  assert.equal(typeof scope.playTornado, 'function');
  assert.equal(typeof scope.playExplosion, 'function');
  assert.equal(typeof VFXManager.prototype.playTornado, 'function');
  assert.equal(API_DOCS.some(item => item.label === 'playTornado'), true);
  assert.match(GAME_API_DTS, /declare function playTornado/);
  assert.match(GAME_API_DTS, /interface TornadoOptions/);
  assert.doesNotMatch(GAME_API_DTS, /TornadoOptions[\s\S]*?duration\??:/);
  assert.equal('playEmberExplosion' in scope, false);
  let error;
  await run.execute('playEmberExplosion();', scope, { error: cause => { error = cause; } });
  assert.ok(error instanceof ReferenceError);
  assert.equal(API_DOCS.some(item => item.label === 'playEmberExplosion'), false);
  assert.equal(GAME_API_DTS.includes('declare function playEmberExplosion'), false);
  assert.ok(API_DOCS.find(item => item.label === 'createGoldCoin').options.some(option => option.name === 'scale'));
  assert.ok(API_DOCS.find(item => item.label === 'createCube').options.some(option => option.name === 'ignorePlayer'));
  assert.ok(API_DOCS.find(item => item.label === 'createLightCube').options.some(option => option.name === 'lightRadius'));
  assert.match(GAME_API_DTS, /createLightSphere/);
});

test('music is looping, idempotent across Run/Reset calls, and stopped by Stop', () => {
  const instances = [];
  const audio = new AudioManager(url => {
    const sound = { url, currentTime: 0, plays: 0, play() { this.plays++; return Promise.resolve(); }, pause() { this.paused = true; } };
    instances.push(sound); return sound;
  });
  audio.playMusic(); const music = instances[0];
  assert.equal(music.loop, true); assert.equal(music.volume, 0.14);
  music.currentTime = 12; audio.playMusic(); audio.playMusic();
  audio.setMusicVolume(0.5); assert.equal(music.volume, 0.35);
  audio.setMusicVolume(0.2); assert.equal(music.volume, 0.14);
  assert.equal(music.currentTime, 12); assert.equal(music.plays, 1); assert.equal(instances.length, 1);
  audio.stopMusic(); assert.equal(music.currentTime, 0); assert.equal(music.paused, true);
});

test('level music switches to Frozen from Level 12 onward', () => {
  const instances = [];
  const audio = new AudioManager(url => {
    const sound = { url, play() { return Promise.resolve(); }, pause() {} };
    instances.push(sound); return sound;
  });
  audio.playMusicForLevel('challenge-11');
  audio.playMusicForLevel('challenge-12');
  audio.playMusicForLevel('challenge-15');
  audio.playMusicForLevel('challenge-11');
  assert.equal(instances.length, 2);
  assert.equal(instances[0].url, audio.tracks.Track01);
  assert.equal(instances[1].url, audio.tracks.Frozen);
});

test('caught audio attenuation is temporary and applies the DroneA multiplier', () => {
  const instances = [];
  const audio = new AudioManager(url => {
    const sound = { url, currentTime: 0, volume: 0, play() { return Promise.resolve(); }, pause() {} };
    instances.push(sound); return sound;
  });
  audio.playMusic();
  const music = instances[0];
  const root = new THREE.Group();
  root.position.set(1, 0, 0);
  root.updateMatrixWorld(true);
  const record = {
    root,
    config: { droneAudioEnabled: true, droneAudioVolume: 0.6, droneAudioMaxDistance: 15 },
    audible: false,
    isCaught: () => true,
    isInjured: () => false,
  };

  audio.beginCaughtAudio({ caughtMusicVolumeMultiplier: 0.2, caughtDroneAudioMultiplier: 0.5, caughtAudioFadeDuration: 0.3 });
  audio.update(0.3);
  assert.equal(music.volume, 0.028);
  assert.equal(audio._droneTargetGain(record, new THREE.Vector3(), null, 1), 0.3);

  audio.endCaughtAudio();
  audio.update(0.3);
  assert.equal(music.volume, 0.14);
});

test('explosion start plays charging immediately and later events do not replay it', async () => {
  const events = new Map(), sounds = [], impulses = [];
  const effect = { object3D: new THREE.Group(), config: {}, dispose() {},
    on(name, callback) { events.set(name, callback); } };
  const vfx = new VFXManager({ scene: new THREE.Scene(), audio: { playSfx: name => sounds.push(name) },
    physics: { bodies: new Map([[1, { body: { isDynamic: () => true, translation: () => ({ x: 1, y: 0, z: 0 }), mass: () => 1, applyImpulse: impulse => impulses.push(impulse) } }]]) } }, {
    loadVfxTextures: async () => ({}), playEmberExplosion: async () => ({ ...effect, object3D: new THREE.Group() }),
  });
  await vfx.playEmberExplosion({ position: [0, 0, 0] });
  assert.deepEqual(sounds, ['charging']);
  assert.equal(impulses.length, 0);
  for (let i = 0; i < 2; i++) {
    events.get('phase')({ phase: EMBER_EXPLOSION_PHASES.CHARGING });
    assert.equal(impulses.length, i === 0 ? 0 : 1);
    events.get('explode')();
  }
  assert.deepEqual(sounds, ['charging', 'explosion']);
  assert.equal(impulses.length, 1);
  assert.ok(impulses[0].x > 0);
  const firstExplode = events.get('explode');
  vfx.clear();
  firstExplode(); assert.equal(impulses.length, 1);
  await vfx.playEmberExplosion({ position: [0, 0, 0], radius: 5 });
  events.get('explode')(); events.get('explode')();
  assert.equal(impulses.length, 2);
  assert.ok(Math.abs(impulses[1].x - 40 * (1 - 1 / 5)) < 1e-8);
  await vfx.playEmberExplosion({ position: [0, 0, 0] });
  const disposedExplode = events.get('explode');
  vfx.clear(); disposedExplode();
  assert.equal(impulses.length, 2);
});


test('spherical blast uses real Rapier bodies, falloff, sleeping wakeup and upright player momentum', async t => {
  const { applyExplosionBlast } = await import('../engine/explosionBlast.js');
  const saved = globalThis.document;
  globalThis.document = new EventTarget();
  const physics = new PhysicsManager();
  await physics.init();
  const camera = new THREE.PerspectiveCamera();
  const player = new Player(camera, physics);
  t.after(() => {
    player.dispose(); physics.world.free(); physics._eventQueue.free();
    globalThis.document = saved;
  });
  const bodies = [[1, 0, 0], [4, 0, 0], [6, 0, 0], [0, 0, 0], [0, -2, 0], [1, 1, 1]].map(position => {
    const mesh = new THREE.Object3D(); mesh.position.fromArray(position);
    const { body } = physics.addDynamic(mesh, physics.RAPIER.ColliderDesc.ball(.1));
    body.recomputeMassPropertiesFromColliders(); return body;
  });
  const fixed = physics.addStaticBox(1, 0, 0, 1, 1, 1);
  physics.bodies.set('fixed-test', { body: fixed }); // Body capability is authoritative.
  const visual = new THREE.Object3D();
  const beforeCount = physics.bodies.size;
  player.setPlayerPosition([2, 0, 0]);
  const orientation = camera.quaternion.clone(), rotation = player.body.rotation();
  bodies[0].sleep();
  applyExplosionBlast({ physics, player }, new THREE.Vector3(), 5);
  assert.equal(bodies[0].isSleeping(), false);
  assert.ok(bodies[0].linvel().x > bodies[1].linvel().x);
  assert.equal(bodies[2].linvel().x, 0);
  assert.ok(bodies[4].linvel().y < 0);
  assert.ok(bodies[5].linvel().x > 0 && bodies[5].linvel().y > 0 && bodies[5].linvel().z > 0);
  assert.ok(Object.values(bodies[3].linvel()).every(Number.isFinite));
  assert.ok(bodies[3].linvel().y > 0);
  assert.equal(fixed.translation().x, 1);
  assert.equal(physics.bodies.size, beforeCount);
  assert.equal(visual.userData.gameObject, undefined);
  const movement = player.movementController;
  const initialKick = movement.knockbackVelocity.x;
  assert.ok(initialKick > 0);
  movement.update(1 / 60, { isDown: () => false, consumeJump: () => false }, 0);
  assert.ok(movement.knockbackVelocity.x > 0 && movement.knockbackVelocity.x < initialKick);
  assert.deepEqual(player.body.rotation(), rotation);
  assert.ok(camera.quaternion.equals(orientation));
  movement.knockbackVelocity.set(0, 0, 0);
  player.setPlayerPosition([20, 0, 0]);
  applyExplosionBlast({ physics, player }, new THREE.Vector3(), 5);
  assert.equal(movement.knockbackVelocity.length(), 0);
});
