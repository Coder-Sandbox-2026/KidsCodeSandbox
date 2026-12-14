import test from 'node:test';
import assert from 'node:assert/strict';
import * as nodeModule from 'node:module';
import * as THREE from 'three';
import { RunLifecycle } from '../engine/RunLifecycle.js';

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
const { StudentDroneManager } = await import('../engine/StudentDroneManager.js');
const { DRONE_A_MODEL } = await import('../engine/droneConstants.js');
hook.deregister();

test('createWaypoint is registered as a student object and clears on API reset or destroy', t => {
  const savedDocument = globalThis.document;
  globalThis.document = new EventTarget();
  const scene = new THREE.Scene();
  const engine = { sceneManager: { scene }, scene, userMeshes: [], modelFactories: {} };
  const api = new GameAPI(engine, { innerHTML: '' }, () => {});
  t.after(() => {
    api.reset();
    api.waypointManager.dispose();
    if (savedDocument === undefined) delete globalThis.document;
    else globalThis.document = savedDocument;
  });
  const run = { active: true, assertActive() {}, bind: fn => fn };
  const scope = api.buildScope(run);
  const first = scope.createWaypoint();
  const second = scope.createWaypoint();
  assert.equal(first.count, 0);
  assert.equal(first.visible, true);
  first.addPoint(3.25, 1, -4.5);
  first.loop = true;
  assert.equal(first.count, 1);
  assert.equal(first.points[0].valid, false, 'systems remain available in levels without NavMeshes');
  assert.equal(api.waypointManager.systems.size, 2);
  first.destroy();
  assert.equal(api.waypointManager.systems.size, 1);
  assert.equal(api._objects.length, 1);
  api.reset();
  assert.equal(api.waypointManager.systems.size, 0);
  assert.equal(second.destroyed, true);
});

test('student execution views can call Drone methods and resolve wrapped WaypointSystem arguments', async t => {
  const savedDocument = globalThis.document;
  globalThis.document = new EventTarget();
  const scene = new THREE.Scene();
  const geometry = new THREE.BoxGeometry(0.4, 0.4, 0.4);
  const material = new THREE.MeshStandardMaterial();
  const engine = {
    sceneManager: { scene }, scene, userMeshes: [], modelFactories: {}, userUpdateCallbacks: [],
    models: { has: id => id === DRONE_A_MODEL, clone: () => {
      const root = new THREE.Group();
      root.add(new THREE.Mesh(geometry, material));
      return { root };
    } },
    audio: { attachDroneAudio: () => null, detachDroneAudio() {} },
    vfx: { _tornadoPhysics: { releaseDrone() {} } },
  };
  const drones = new StudentDroneManager(engine);
  engine.studentDrones = drones;
  const api = new GameAPI(engine, { innerHTML: '' }, () => {});
  const runs = new RunLifecycle();
  t.after(() => {
    runs.invalidate();
    api.reset();
    drones.dispose();
    api.waypointManager.dispose();
    geometry.dispose();
    material.dispose();
    if (savedDocument === undefined) delete globalThis.document;
    else globalThis.document = savedDocument;
  });

  const run = runs.begin();
  const scope = api.buildScope(run);
  let drone, patrol, patrol2;
  let failure;
  await run.execute(`
    let patrol = createWaypoint();
    patrol.addPoint(-32.46, 0.95, -12.63);
    let patrol2 = createWaypoint();
    patrol2.addPoint(-8.01, 0.95, 6.26);
    let drone = createDrone({ position: [-25.47, 3.48, -14.54], range: 10 });
    let drone2 = createDrone();
    drone.followWaypoint(patrol);
    drone2.followWaypoint(patrol);
    check(drone.movementMode, 'waypoint');
    drone.range = 15;
    check(drone.range, 15);
    drone.followWaypoint(patrol2);
    check(drone.movementMode, 'waypoint');
    drone.wander();
    check(drone.movementMode, 'wander');
    drone.wander(true);
    try { drone.movementMode = 'waypoint'; } catch (error) { check(error instanceof TypeError, true); }
    onUpdate(() => drone.wander());
    saveHandles(drone, patrol, patrol2, drone2);
  `, {
    ...scope,
    check: (actual, expected) => assert.equal(actual, expected),
    onUpdate: fn => scope.update(fn),
    saveHandles: (...values) => { [drone, patrol, patrol2] = values; },
  }, { error: error => { failure = error; } });
  assert.equal(failure, undefined, failure?.stack);
  const rawHandle = drones.getEntries()[0].handle;
  const methodDescriptor = Object.getOwnPropertyDescriptor(rawHandle, 'followWaypoint');
  assert.equal(methodDescriptor.configurable, false);
  assert.equal(methodDescriptor.writable, false, 'public methods remain non-writable');
  assert.equal(Object.getOwnPropertyDescriptor(rawHandle, 'wander').configurable, false);
  assert.equal(Object.getOwnPropertyDescriptor(rawHandle, 'destroy').configurable, false);
  assert.equal(drone.movementMode, 'wander');
  assert.equal(engine.userUpdateCallbacks.length, 1);
  engine.userUpdateCallbacks[0]();
  assert.equal(drone.movementMode, 'wander', 'method calls from student callbacks stay run guarded');

  let invalidArgumentError;
  await run.execute(`try { drone.followWaypoint({}); } catch (error) { setInvalidError(error.message); }`, {
    ...scope, drone, setInvalidError: value => { invalidArgumentError = value; },
  }, { error: error => { failure = error; } });
  assert.equal(failure, undefined, failure?.stack);
  assert.match(invalidArgumentError ?? '', /active waypoint system/);

  patrol.destroy();
  let destroyedSystemError;
  await run.execute(`try { drone.followWaypoint(patrol); } catch (error) { setDestroyedError(error.message); }`, {
    ...scope, drone, patrol, setDestroyedError: value => { destroyedSystemError = value; },
  }, { error: error => { failure = error; } });
  assert.equal(failure, undefined, failure?.stack);
  assert.match(destroyedSystemError ?? '', /active waypoint system/);

  let resetPatrol;
  await run.execute('saveResetPatrol(createWaypoint());', {
    ...scope, saveResetPatrol: value => { resetPatrol = value; },
  }, { error: error => { failure = error; } });
  api.reset();
  let resetSystemError;
  await run.execute('try { drone.followWaypoint(resetPatrol); } catch (error) { setResetError(error.message); }', {
    ...scope, drone, resetPatrol, setResetError: value => { resetSystemError = value; },
  }, { error: error => { failure = error; } });
  assert.equal(failure, undefined, failure?.stack);
  assert.match(resetSystemError ?? '', /active waypoint system/);

  const nextRun = runs.begin();
  let previousSessionError;
  await nextRun.execute(`
    const nextDrone = createDrone();
    try { nextDrone.followWaypoint(oldPatrol); } catch (error) { setPreviousError(error.message); }
  `, {
    ...api.buildScope(nextRun), oldPatrol: patrol,
    setPreviousError: value => { previousSessionError = value; },
  }, { error: error => { failure = error; } });
  assert.equal(failure, undefined, failure?.stack);
  assert.match(previousSessionError ?? '', /active waypoint system|no longer active/);
});

