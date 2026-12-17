import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import * as THREE from 'three';
import { RunCancelledError } from './RunLifecycle.js';

// Node does not implement Vite's ?url imports. Only asset URL resolution is
// substituted; the API, engine, player, shapes and Rapier remain real modules.
const hook = registerHooks({
  resolve(specifier, context, next) {
    if (specifier.endsWith('?url')) {
      const asset = new URL(specifier, context.parentURL).href;
      return { url: `data:text/javascript,${encodeURIComponent(`export default ${JSON.stringify(asset)}`)}`, shortCircuit: true };
    }
    return next(specifier, context);
  },
});
const { GameEngine } = await import('./GameEngine.js');
const { GameAPI } = await import('../api/GameAPI.js');
const { PhysicsManager } = await import('./PhysicsManager.js');
const { Player } = await import('../api/Player.js');
const { AudioManager } = await import('../audio/AudioManager.js');
const { VFXManager } = await import('./VFXManager.js');
hook.deregister();

test('Run, Reset, level changes and simulation Stop preserve music until explicit music Stop', async t => {
  const h = await harness(t);
  const tracks = [];
  h.engine.audio = new AudioManager(() => {
    const track = { currentTime: 0, plays: 0, play() { this.plays++; return Promise.resolve(); }, pause() {} };
    tracks.push(track); return track;
  });
  h.engine.audio.playMusic();
  const track = tracks[0];
  track.currentTime = 15;
  h.begin(); h.engine.audio.playMusic();
  h.engine.reset(); h.engine.audio.playMusic();
  assert.equal(track.currentTime, 15);
  assert.equal(track.plays, 1);
  assert.equal(tracks.length, 1);
  h.engine.loadLevel('challenge-1');
  assert.equal(track.currentTime, 15);
  h.engine.stop();
  assert.equal(track.currentTime, 15);
  assert.equal(h.engine.audio.musicActive, true);
  h.engine.stop();
  h.engine.audio.stopMusic();
  assert.equal(track.currentTime, 0);
  assert.equal(h.engine.audio.musicActive, false);
});

class Element {
  constructor() { this.children = []; this.style = {}; this.offsetHeight = 16; }
  appendChild(child) { child.parentNode = this; this.children.push(child); }
  remove() { this.parentNode.children.splice(this.parentNode.children.indexOf(this), 1); this.parentNode = null; }
  set innerHTML(value) { for (const child of this.children) child.parentNode = null; this.children = []; }
}

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

test('pause and resume retain student callbacks and active gameplay effects', async t => {
  const h = await harness(t);
  const callback = () => {};
  let clearedEffects = 0;
  h.engine.userUpdateCallbacks.push(callback);
  h.engine.vfx.clear = () => { clearedEffects++; };
  h.engine._animId = 1;

  h.engine.pause();
  assert.equal(h.engine.running, false);
  assert.deepEqual(h.engine.userUpdateCallbacks, [callback]);
  assert.equal(clearedEffects, 0);

  h.engine._loop = () => {};
  h.engine.resume();
  assert.equal(h.engine.running, true);
  assert.deepEqual(h.engine.userUpdateCallbacks, [callback]);
  assert.equal(clearedEffects, 0);
});

const flushAsyncWork = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };

function makeTornadoRuntime(scene, init = async () => {}) {
  const instances = [];
  return {
    instances,
    async init() { await init(); return this; },
    spawnTornado(x = 0, y = 0, z = 0) {
      const object3D = new THREE.Group();
      object3D.position.set(x, y, z);
      scene.add(object3D);
      const instance = {
        object3D,
        config: { rotationDirection: 1 },
        state: 'SUSTAINED',
        phaseTime: 0,
        stop() { this.state = 'DESTABILIZING'; },
        stopImmediate() { this.state = 'FINISHED'; scene.remove(object3D); },
        pause() {},
        resume() {},
        setPosition(px, py, pz) { object3D.position.set(px, py, pz); },
        isFinished() { return this.state === 'FINISHED'; },
        dispose() { scene.remove(object3D); },
      };
      instances.push(instance);
      return instance;
    },
    update() {},
    stopAllImmediate() { for (const instance of instances) instance.stopImmediate(); },
    dispose() { this.stopAllImmediate(); },
  };
}

async function harness(t) {
  const saved = { document: globalThis.document, requestAnimationFrame: globalThis.requestAnimationFrame, cancelAnimationFrame: globalThis.cancelAnimationFrame };
  globalThis.document = Object.assign(new EventTarget(), { createElement: () => new Element(), pointerLockElement: null });
  globalThis.requestAnimationFrame = () => 1;
  globalThis.cancelAnimationFrame = () => {};
  const engine = new GameEngine({});
  engine.sceneManager = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera() };
  engine.renderer = { render() {} };
  engine.physics = new PhysicsManager();
  await engine.physics.init();
  engine.player = new Player(engine.camera, engine.physics);
  engine.player.engine = engine;
  const yellowDoor = { keyColor: 'yellow', lockDoor(locked) { this.locked = locked; } };
  const greenDoor = { keyColor: 'green', lockDoor(locked) { this.locked = locked; } };
  const greenKey = {
    mesh: new THREE.Group(),
    onCollision(callback) { this.collisionCallback = callback; },
  };
  const keyFixtureHost = new THREE.Group();
  keyFixtureHost.add(greenKey.mesh);
  engine.keys = new Map([['green', new Set([greenKey])]]);
  engine.level = {
    doors: new Map([['yellow', yellowDoor], ['green', greenDoor]]),
    build() {}, clear() {},
  };
  engine.levelLoaded = true;
  engine.running = true;
  engine._animId = 1;
  engine.vfx = { clear() {}, update() {}, releaseTyphoonTextures() {}, retainTyphoonTextures() {} };
  const output = [];
  const hud = new Element();
  const api = new GameAPI(engine, hud, message => output.push(message), () => { output.length = 0; });
  const begin = () => {
    const run = engine.beginStudentRun();
    api.reset();
    return { run, scope: api.buildScope(run) };
  };
  const invalidate = action => {
    if (action === 'Run') return begin();
    if (action === 'Reset') engine.reset();
    else engine.clearScene();
    api.reset();
  };
  t.after(() => {
    engine.runs.invalidate();
    engine.stop();
    engine.clearUserObjects();
    engine.player.dispose();
    engine.physics.world.free();
    engine.physics._eventQueue.free();
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  });
  return { engine, api, hud, output, begin, invalidate };
}

test('print observer detects successful runtime calls only', async t => {
  const h = await harness(t);
  const { run } = h.begin();
  let prints = 0;
  const scope = h.api.buildScope(run, { onPrint: () => prints++ });
  await run.execute('// print("comment");\nconst text = "print";', scope);
  assert.equal(prints, 0);
  await run.execute('const say = print; say("hello");', scope);
  assert.equal(prints, 1);
  h.api.hud.print = () => { throw new Error('print failed'); };
  assert.throws(() => scope.print('failure'), /print failed/);
  assert.equal(prints, 1);
});

test('old print observers cannot report after a new run or reset', async t => {
  const h = await harness(t);
  const { run } = h.begin();
  let prints = 0;
  const oldScope = h.api.buildScope(run, { onPrint: () => prints++ });
  const gate = deferred();
  const pending = run.execute('await gate; print("late");', { ...oldScope, gate: gate.promise });
  const next = h.begin();
  gate.resolve();
  await pending;
  assert.equal(prints, 0);
  assert.throws(() => oldScope.print('stale'), RunCancelledError);
  const nextScope = h.api.buildScope(next.run, { onPrint: () => prints++ });
  h.engine.reset();
  assert.throws(() => nextScope.print('reset'), RunCancelledError);
  assert.equal(prints, 0);
});

for (const action of ['Run', 'Reset', 'Clear']) {
  test(`${action} cancels old wait before createCube (A/B/C)`, async t => {
    const h = await harness(t);
    const { run, scope } = h.begin();
    const reports = [];
    const pending = run.execute('await wait(60000); createCube(); print("old");', scope, {
      success: () => reports.push('success'), error: e => reports.push(e),
    });
    assert.equal(run.waits.size, 1);
    h.invalidate(action);
    await pending;
    assert.equal(h.engine.userMeshes.length, 0);
    assert.equal(h.hud.children.length, 0);
    assert.deepEqual(h.output, []);
    assert.deepEqual(reports, []);
    assert.equal(run.waits.size, 0);
  });

  test(`${action} guards arbitrary await and retained player/object references`, async t => {
    const h = await harness(t);
    const { run, scope } = h.begin();
    const cube = scope.createCube();
    const player = scope.findPlayer();
    const setSpeed = player.setWalkSpeed;
    const position = cube.position;
    const gate = deferred();
    let resumed = false;
    const pending = run.execute('await gate; resumed(); createCube();', {
      ...scope, gate: gate.promise, resumed: () => { resumed = true; },
    });
    h.invalidate(action);
    gate.resolve();
    await pending;
    assert.equal(resumed, true, 'native promises can resume; API access must still be denied');
    assert.equal(h.engine.userMeshes.length, 0);
    assert.throws(() => setSpeed(99), RunCancelledError);
    assert.throws(() => { player.name = 'old'; }, RunCancelledError);
    assert.throws(() => { position.x = 99; }, RunCancelledError);
    assert.throws(() => scope.findPlayer(), RunCancelledError);
    assert.equal(h.engine.player.getWalkSpeed(), 7);
  });
}

test('current API preserves identity, chaining, vector access, callbacks and physics', async t => {
  const h = await harness(t);
  const { scope } = h.begin();
  const cube = scope.createCube({ name: 'cube', physics: true });
  assert.equal(cube, scope.findObject('cube'));
  assert.equal(cube.setColor('red'), cube);
  assert.equal(cube.position.set(1, 2, 3), cube.position);
  assert.equal(scope.findPlayer().setWalkSpeed(8), scope.findPlayer());
  assert.equal(h.engine.player.getWalkSpeed(), 8);
  assert.equal(h.engine.physics.bodies.size, 1);
  let other;
  cube.onCollision(actor => { other = actor; });
  h.engine._notifyCollisionPair(h.api._objects[0], h.engine.player);
  assert.equal(other, scope.findPlayer());
  let clicked;
  cube.onClick(event => { clicked = event.gameObject; event.gameObject.color = 'blue'; });
  h.api._objects[0]._triggerClick({ gameObject: h.api._objects[0], point: new THREE.Vector3() });
  assert.equal(clicked, cube);
  assert.equal(cube.color, '#0000ff');
  scope.console.log(scope.findPlayer());
  assert.match(h.output[0], /player/);
  scope.destroy(cube);
  assert.equal(h.engine.physics.bodies.size, 0);
});

test('ignorePlayer suppresses player events but keeps other collision events', async t => {
  const h = await harness(t);
  const { scope } = h.begin();
  const ignored = scope.createCube({ ignorePlayer: true, collision: true });
  const other = scope.createSphere({ collision: true });
  let ignoredHits = 0, otherHits = 0, playerHits = 0;
  ignored.onCollision(() => { ignoredHits++; });
  other.onCollision(() => { otherHits++; });
  scope.findPlayer().onCollision(() => { playerHits++; });
  const [ignoredRaw, otherRaw] = h.api._objects;

  h.engine._notifyCollisionPair(ignoredRaw, h.engine.player);
  assert.deepEqual([ignoredHits, playerHits], [0, 0]);
  h.engine._notifyCollisionPair(ignoredRaw, otherRaw);
  assert.deepEqual([ignoredHits, otherHits], [1, 1]);
});

test('old update, click, collision, player and keyboard callbacks cannot fire in Run 2 (D)', async t => {
  const h = await harness(t);
  const { scope } = h.begin();
  const cube = scope.createCube();
  let calls = 0;
  const hit = () => { calls++; };
  scope.update(hit);
  cube.onClick(hit);
  cube.onCollision(hit);
  scope.findPlayer().onCollision(hit);
  scope.onKeyDown('KeyE', hit);
  scope.onKeyPressed('KeyE', hit);
  scope.onKeyReleased('KeyE', hit);
  const raw = h.api._objects[0];
  const oldCallbacks = [h.engine.userUpdateCallbacks[0], raw._onClick, raw._onCollision,
    h.engine.player._onCollision, ...h.api._keyHandlers.map(handler => handler.fn)];
  for (const callback of oldCallbacks) callback();
  assert.equal(calls, oldCallbacks.length);
  const current = h.begin();
  for (const callback of oldCallbacks) callback();
  h.engine.player._triggerCollision(null);
  assert.equal(calls, oldCallbacks.length);
  assert.throws(() => scope.update(hit), RunCancelledError);
  current.scope.onKeyPressed('KeyE', hit);
  h.api._emitKey({ code: 'KeyE' }, 'pressed');
  assert.equal(calls, oldCallbacks.length + 1);
});

test('manually typed and autocomplete-formatted key code execute identically', async t => {
  const h = await harness(t);
  const sources = [
    'onKeyPressed("keyB", () => { print("Hello!"); });',
    'onKeyPressed("KeyB", () => { print("Hello!"); });',
  ];

  for (const code of sources) {
    const { run, scope } = h.begin();
    await run.execute(code, scope);
    h.api._emitKey({ code: 'KeyB', key: 'b' }, 'pressed');
  }

  const { run, scope } = h.begin();
  document.pointerLockElement = {};
  h.api._keysDown.add('KeyB');
  await run.execute('if (isKeyDown("keyB")) print("down");', scope);

  assert.deepEqual(h.output, ['Hello!', 'Hello!', 'down']);
});

test('async callbacks already in flight cannot mutate a retained player after await', async t => {
  const h = await harness(t);
  const { scope } = h.begin();
  const player = scope.findPlayer();
  const gate = deferred();
  scope.update(async () => { await gate.promise; player.setWalkSpeed(99); });
  const pending = h.engine.userUpdateCallbacks[0]();
  h.begin();
  gate.resolve();
  await pending;
  assert.equal(h.engine.player.getWalkSpeed(), 7);
});

test('stale console, HUD and completion/error reporting cannot affect Run 2 (F)', async t => {
  const h = await harness(t);
  const { run, scope } = h.begin();
  const gate = deferred();
  const reports = [];
  const pending = run.execute('await gate; throw new Error("old failure");', { ...scope, gate: gate.promise }, {
    success: () => reports.push('old success'), error: e => reports.push(e.message),
  });
  const current = h.begin();
  current.scope.print('current', { duration: 0 });
  current.scope.setText('score', 'current score');
  for (const call of [() => scope.print('old'), () => scope.setText('score', 'old'),
    () => scope.clearText(), () => scope.console.clear(), () => scope.console.log('old'),
    () => scope.console.error('old'), () => scope.console.count(), () => scope.log('old')]) {
    assert.throws(call, RunCancelledError);
  }
  gate.resolve();
  await pending;
  assert.deepEqual(h.output, ['current']);
  assert.equal(h.hud.children.length, 2);
  assert.equal(h.api.hud.namedTexts.get('score').textContent, 'current score');
  assert.deepEqual(reports, []);
});

test('catch/finally cannot bypass invalidation, even when wait cancellation is caught', async t => {
  const h = await harness(t);
  const { run, scope } = h.begin();
  const attempts = [];
  const pending = run.execute(`
    try { await wait(60000); }
    catch { try { createCube(); } catch { mark('create blocked'); } }
    finally { try { print('old'); } catch { mark('print blocked'); } }
  `, { ...scope, mark: value => attempts.push(value) });
  h.begin();
  await pending;
  assert.deepEqual(attempts, ['create blocked', 'print blocked']);
  assert.equal(h.engine.userMeshes.length, 0);
  assert.deepEqual(h.output, []);
});

test('Stop keeps ownership, waits and keyboard behavior unchanged', async t => {
  const h = await harness(t);
  const { run, scope } = h.begin();
  let keys = 0;
  scope.onKeyPressed('KeyE', () => { keys++; });
  scope.update(() => {});
  const pending = run.execute('await wait(0); createCube();', scope);
  h.engine.stop();
  assert.equal(run.active, true);
  assert.equal(h.engine.userUpdateCallbacks.length, 0);
  assert.equal(h.engine.player.input.enabled, false);
  h.api._emitKey({ code: 'KeyE' }, 'pressed');
  await pending;
  assert.equal(keys, 1);
  assert.equal(h.engine.userMeshes.length, 1);
});

for (const phase of ['textures', 'construction']) {
  for (const action of ['Run', 'Reset', 'Clear']) {
    test(`playEmberExplosion: ${action} invalidates pending ${phase} (E)`, async t => {
      const h = await harness(t);
      const gate = deferred();
      const started = deferred();
      let built = 0;
      let effect;
      const build = async staging => {
        built++;
        effect = { object3D: new THREE.Group(), disposed: false, on() {},
          dispose() { this.disposed = true; this.object3D.removeFromParent(); } };
        staging.add(effect.object3D);
        assert.notEqual(staging, h.engine.scene);
        started.resolve();
        if (phase === 'construction') await gate.promise;
        return effect;
      };
      h.engine.vfx = new VFXManager(h.engine, {
        loadVfxTextures: () => phase === 'textures' ? gate.promise : Promise.resolve({}),
        createTornadoRuntime: ({ scene }) => makeTornadoRuntime(scene),
        playEmberExplosion: build,
      });
      const { run } = h.begin();
      const handle = h.engine.vfx.playEmberExplosion({}, run);
      assert.equal(typeof handle.isFinished, 'function');
      if (phase === 'construction') await started.promise;
      h.invalidate(action);
      gate.resolve({});
      await flushAsyncWork();
      h.engine.vfx.update(0);
      assert.equal(handle.isFinished(), true);
      assert.equal(h.engine.vfx._gameplayRecords.size, 0);
      assert.equal(h.engine.vfx._visualRecords.length, 0);
      assert.equal(h.engine.vfx._effects.size, 0);
      assert.equal(h.engine.scene.children.includes(effect?.object3D), false);
      if (phase === 'textures') assert.equal(built, 0);
      else assert.equal(effect.disposed, true);
    });
  }
}

for (const action of ['Run', 'Reset', 'Clear']) {
  test(`playTornado: ${action} invalidates pending runtime initialization (E)`, async t => {
    const h = await harness(t);
    const gate = deferred();
    const started = deferred();
    let runtimeCount = 0;
    let spawned = 0;
    h.engine.vfx = new VFXManager(h.engine, {
      loadVfxTextures: async () => ({}),
      createTornadoRuntime: ({ scene }) => {
        const index = ++runtimeCount;
        const runtime = makeTornadoRuntime(scene, async () => {
          if (index === 1) { started.resolve(); await gate.promise; }
        });
        const spawn = runtime.spawnTornado.bind(runtime);
        runtime.spawnTornado = (...args) => { spawned++; return spawn(...args); };
        return runtime;
      },
      playEmberExplosion: async () => null,
    });
    const { run } = h.begin();
    const handle = h.engine.vfx.playTornado({}, run);
    await started.promise;
    h.invalidate(action);
    gate.resolve({});
    await flushAsyncWork();
    assert.equal(handle.isFinished(), true);
    assert.equal(spawned, 0);
    assert.equal(h.engine.vfx._gameplayRecords.size, 0);
    assert.equal(h.engine.vfx._visualRecords.length, 0);
  });
}

test('current VFX and toolbar VFX still attach to the scene', async t => {
  const h = await harness(t);
  const build = async staging => {
    const effect = { object3D: new THREE.Group(), on() {}, dispose() { this.object3D.removeFromParent(); } };
    staging.add(effect.object3D);
    return effect;
  };
  h.engine.vfx = new VFXManager(h.engine, {
    loadVfxTextures: async () => ({}),
    createTornadoRuntime: ({ scene }) => makeTornadoRuntime(scene),
    playEmberExplosion: build,
  });
  const { run, scope } = h.begin();
  assert.equal(scope.playTyphoon, undefined, 'legacy Typhoon API is hidden from student code');
  assert.equal(typeof scope.playTornado, 'function');
  const explosion = scope.playExplosion();
  const tornado = scope.playTornado();
  const toolbar = await h.engine.vfx.playEmberExplosion();
  await flushAsyncWork();
  assert.equal(typeof explosion.isFinished, 'function');
  assert.equal(typeof tornado.isFinished, 'function');
  assert.equal(typeof toolbar.isFinished, 'function');
  assert.equal(h.engine.vfx._effects.size, 2);
  assert.equal(h.engine.vfx._visualRecords.filter(record => record.type === 'tornado').length, 1);
  assert.equal(h.engine.vfx._effects.size + h.engine.vfx._visualRecords.filter(record => record.type === 'tornado').length, 3);
  assert.ok([...h.engine.vfx._effects].every(effect => effect.object3D.parent === h.engine.scene));
  assert.ok(h.engine.vfx._visualRecords.filter(record => record.type === 'tornado')
    .every(record => record.effect?.object3D.parent === h.engine.scene));
});


import { CHALLENGES } from '../challenges/challengeCatalog.js';
import { createChallengeValidator } from '../challenges/challengeValidation.js';

test('number print preserves HUD, console, observer, options and undefined return', async t => {
  const h = await harness(t);
  const { run } = h.begin();
  const values = [];
  const scope = h.api.buildScope(run, { onPrint: value => values.push(value) });
  assert.equal(scope.print(9, { duration: 0, size: 24 }), undefined);
  assert.equal(h.hud.children[0].textContent, '9');
  assert.equal(h.hud.children[0].style.fontSize, '24px');
  assert.deepEqual(h.output, ['9']);
  assert.deepEqual(values, [9]);
  h.api.reset();
});

test('catalog answers complete through real run/API observations and stale observers cannot complete', async t => {
  const h = await harness(t);
  let completions = 0;
  let oldScope;
  for (const challenge of CHALLENGES) {
    const { run } = h.begin();
    const validator = createChallengeValidator(challenge, challenge.example, {
      isCurrent: () => run.active, onComplete: () => completions++,
    });
    const scope = h.api.buildScope(run, { onCall: validator.observe });
    const errors = [];
    await run.execute(challenge.example, scope, { success: validator.succeeded, error: e => errors.push(e) });
    assert.deepEqual(errors, [], challenge.title);
    assert.equal(validator.complete, true, challenge.title);
    oldScope = scope;
  }
  assert.equal(completions, CHALLENGES.length);
  h.begin();
  assert.throws(() => oldScope.findPlayer(), RunCancelledError);
  assert.equal(completions, CHALLENGES.length);
  h.api.reset();
});

test('only successful console, shape and jump-force calls report; stale player methods are guarded', async t => {
  const h = await harness(t);
  const { run } = h.begin();
  const calls = [];
  const scope = h.api.buildScope(run, { onCall: (name, value) => calls.push([name, value]) });
  scope.console.info('not log');
  const player = scope.findPlayer();
  assert.throws(() => player.setJumpForce(-1));
  scope.createSphere();
  player.setJumpForce(15);
  scope.console.log('hello');
  assert.deepEqual(calls.map(([name]) => name), ['findPlayer', 'createSphere', 'setJumpForce', 'console.log']);
  const setter = player.setJumpForce;
  h.begin();
  assert.throws(() => setter(20), RunCancelledError);
  assert.equal(calls.length, 4);
});


test('placement defaults use live unrounded player coordinates with explicit override and null fallback', async t => {
  const h = await harness(t);
  const { scope } = h.begin();
  // Models use the real ModelFactory with a small cloned visual fixture.
  h.engine.models = { has: () => true, clone: () => ({ root: new THREE.Group(), colliderParts: [] }) };
  for (const name of ['createCone', 'createCake']) {
    h.engine.player.body.setTranslation({ x: 5.25, y: 2, z: -8.75 }, true);
    const expected = h.engine.findPlayer().position.clone();
    const object = scope[name]({ collision: false });
    assert.deepEqual([...object.position.toArray()], expected.toArray());
    const explicit = [10.12345, 2, -4];
    assert.deepEqual([...scope[name]({ position: explicit, collision: false }).position.toArray()], explicit);
    h.engine.player.body.setTranslation({ x: 12.25, y: 4, z: 3 }, true);
    assert.deepEqual([...scope[name]({ collision: false }).position.toArray()], h.engine.findPlayer().position.toArray());
  }
  const findPlayer = h.engine.findPlayer;
  h.engine.findPlayer = () => null;
  assert.deepEqual([...scope.createCube().position.toArray()], [0, 0, 0]);
  assert.deepEqual([...scope.createCake({ collision: false }).position.toArray()], [0, 0, 0]);
  h.engine.findPlayer = () => { throw Error('not ready'); };
  assert.deepEqual([...scope.createCube().position.toArray()], [0, 0, 0]);
  h.engine.findPlayer = findPlayer;
});
