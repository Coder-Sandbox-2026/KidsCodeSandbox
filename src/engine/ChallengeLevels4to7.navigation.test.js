import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ChallengeLevel4, ChallengeLevel5, ChallengeLevel6, ChallengeLevel7 } from './ChallengeLevels.js';
import { EnvironmentResources } from './EnvironmentResources.js';
import { PhysicsManager } from './PhysicsManager.js';
import { WaypointManager } from '../api/WaypointSystem.js';
import { DroneController } from './DroneController.js';

async function fixture(t, Level) {
  const physics = new PhysicsManager();
  await physics.init();
  const scene = new THREE.Scene();
  const resources = new EnvironmentResources();
  const level = new Level(scene, physics, resources);
  t.after(() => {
    level.clear();
    resources.dispose();
    physics.world?.free();
    physics._eventQueue?.free();
  });
  return { physics, scene, resources, level };
}

const point = (x, y, z) => new THREE.Vector3(x, y, z);

function assertGeneratedNavigation(level, { ground = 1, elevated, components }) {
  const nav = level.navigation;
  assert.ok(nav);
  assert.equal(level.navigationStats.source, 'generated');
  assert.equal(level.navigationStats.groundSurfaceCount, ground);
  assert.equal(level.navigationStats.elevatedSurfaceCount, elevated);
  assert.equal(level.navigationStats.connectedComponentCount, components);
  assert.ok(level.navigationStats.triangleCount > 0);
  assert.ok(level.navigationStats.dropLinkCount > 0);
  assert.equal(level.navigationStats.warnings.length, 0);
  assert.ok(nav.triangles.every(({ a, b, c }) => b.clone().sub(a).cross(c.clone().sub(a)).length() > 1e-8));
}

test('Challenge Level 4 connects its ramped hill and keeps the separate bluff safely navigable', async t => {
  const { scene, level } = await fixture(t, ChallengeLevel4);
  level.build();
  assertGeneratedNavigation(level, { elevated: 3, components: 2 });
  const nav = level.navigation;
  assert.ok(nav.findPath(point(0, 0, 0), point(-28, 4, -28)), 'ground connects to the ramped west hill');
  assert.equal(nav.isPositionNavigable(point(32, 6, 25)), true, 'the east bluff top is navigable');
  assert.equal(nav.isPositionNavigable(point(32, 0, 25)), false, 'solid bluff volume is excluded from ground');
  assert.equal(nav.isPositionNavigable(point(25, 0, -20)), false, 'tower collider clearance is enforced');
  assert.equal(nav.isPositionNavigable(point(-28, 0, -4)), false, 'the low-clearance part of the ramp excludes ground');
  assert.equal(nav.getSurfaceHeightAtXZ(-28, -4, 0).surfaceType, 'ramp');
  assert.ok(nav.findPath(point(32, 6, 25), point(32, 0, 40), { allowDrops: true })?.selectedDropLinks.length,
    'the isolated bluff has a downhill pursuit route');
  assert.equal(level.navigationRoot.visible, false);
  nav.setDebugEnabled(true);
  nav.setDropLinksDebugEnabled(true);
  assert.ok(nav.debugRoot && scene.children.includes(nav.debugRoot));
  assert.ok(nav.dropLinkDebugRoot && scene.children.includes(nav.dropLinkDebugRoot));

  const manager = new WaypointManager({ sceneManager: { scene }, physics: level.physics, level,
    player: { position: point(0, 0.9, 0) } });
  const route = manager.createSystem();
  route.addPoint(0, 0.9, 0);
  route.addPoint(-28, 4.9, -28);
  assert.ok(route.points.every(item => item.valid));
  assert.ok(route.segments.every(segment => segment.valid));
  manager.dispose();

  const before = { triangles: level.navigationStats.triangleCount, links: level.navigationStats.dropLinkCount };
  const oldRoot = level.navigationRoot;
  level.clear();
  assert.equal(scene.children.includes(oldRoot), false);
  level.build();
  assert.deepEqual({ triangles: level.navigationStats.triangleCount, links: level.navigationStats.dropLinkCount }, before);
});

test('Challenge Level 5 navigates its arches, ramp, hills, and stepped platforms', async t => {
  const { scene, level } = await fixture(t, ChallengeLevel5);
  level.build();
  assertGeneratedNavigation(level, { elevated: 7, components: 6 });
  const nav = level.navigation;
  assert.ok(nav.findPath(point(0, 0, 0), point(28, 4, -28)), 'the ramp joins the first hill to the floor');
  assert.equal(nav.isPositionNavigable(point(30, 0, 22)), true, 'the arch passage remains open at ground level');
  assert.equal(nav.isPositionNavigable(point(26, 0, 22)), false, 'an arch pillar blocks navigation');
  assert.equal(nav.isPositionNavigable(point(-20, 0, -14)), false, 'a low platform excludes unsafe ground clearance');
  assert.equal(nav.getSurfaceHeightAtXZ(-20, -14, 1).surfaceType, 'elevated');
  assert.equal(nav.isPositionNavigable(point(-26, 0, -22)), true, 'ground remains walkable below the high platform');
  assert.equal(nav.getSurfaceHeightAtXZ(-26, -22, 0).surfaceType, 'ground');
  assert.ok(nav.findPath(point(-34, 5, 26), point(-34, 0, 40), { allowDrops: true })?.selectedDropLinks.length,
    'the isolated north hill has a downhill pursuit route');
  assert.equal(nav.isPositionNavigable(point(0, 0, -60)), true);
  assert.equal(nav.isPositionNavigable(point(0, 0, -69.2)), false, 'boundary clearance is enforced');

  const manager = new WaypointManager({ sceneManager: { scene }, physics: level.physics, level,
    player: { position: point(0, 0.9, 0) } });
  const route = manager.createSystem();
  route.addPoint(0, 0.9, 0);
  route.addPoint(28, 4.9, -28);
  assert.ok(route.points.every(item => item.valid));
  assert.ok(route.segments.every(segment => segment.valid));
  manager.dispose();
});

test('Challenge Level 6 merges clustered tower clearance and routes around the groups', async t => {
  const { scene, level } = await fixture(t, ChallengeLevel6);
  level.build();
  assertGeneratedNavigation(level, { elevated: 3, components: 2 });
  const nav = level.navigation;
  assert.ok(nav.findPath(point(0, 0, 0), point(0, 5, -38)), 'the ramp connects the central hill');
  for (const [x, z] of [[-34, -20], [-30, -24], [-27, -16],
    [26, -18], [30, -22], [33, -16], [-30, 28], [-26, 24], [-23, 30]]) {
    assert.equal(nav.isPositionNavigable(point(x, 0, z)), false, `tower at ${x}, ${z} blocks ground navigation`);
  }
  const detour = nav.findPath(point(-42, 0, -20), point(-18, 0, -20));
  assert.ok(detour, 'a route goes around the first dense tower group');
  assert.equal(nav.isRouteNavigable(detour), true);
  assert.ok(nav.findPath(point(38, 7, 28), point(48, 0, 28), { allowDrops: true })?.selectedDropLinks.length,
    'the isolated bluff has a downhill exit');
  assert.equal(nav.isPositionNavigable(point(0, 0, -69.2)), false, 'boundary clearance is enforced');
  const manager = new WaypointManager({ sceneManager: { scene }, physics: level.physics, level,
    player: { position: point(0, 0.9, 0) } });
  const route = manager.createSystem();
  route.addPoint(0, 0.9, 0);
  route.addPoint(0, 5.9, -38);
  assert.ok(route.points.every(item => item.valid));
  assert.ok(route.segments.every(segment => segment.valid));
  manager.dispose();
});

test('Challenge Level 7 keeps the arch passage open and exposes safe routes from both hills', async t => {
  const { scene, level } = await fixture(t, ChallengeLevel7);
  level.build();
  assertGeneratedNavigation(level, { elevated: 4, components: 3 });
  const nav = level.navigation;
  assert.ok(nav.findPath(point(0, 0, 0), point(-34, 4, -32)), 'the west ramp joins its hill to the floor');
  assert.equal(nav.isPositionNavigable(point(28, 0, -24)), true, 'the passage beneath the arch remains open');
  assert.equal(nav.isPositionNavigable(point(24, 0, -24)), false, 'the arch support blocks ground navigation');
  assert.equal(nav.isPositionNavigable(point(-30, 0, 20)), false, 'the first tower cluster blocks navigation');
  assert.equal(nav.isPositionNavigable(point(22, 0, 22)), false, 'low platform clearance excludes its floor');
  assert.equal(nav.getSurfaceHeightAtXZ(22, 22, 0).surfaceName, 'NavMesh_platform');
  assert.ok(nav.findPath(point(34, 5, 30), point(48, 0, 30), { allowDrops: true })?.selectedDropLinks.length,
    'the separate east hill has a downhill exit');
  assert.ok(nav.findPath(point(22, 1.25, 22), point(28, 0, 22), { allowDrops: true })?.selectedDropLinks.length,
    'the raised platform has a validated drop to open ground');
  assert.equal(nav.isPositionNavigable(point(0, 0, -69.2)), false, 'boundary clearance is enforced');

  const manager = new WaypointManager({ sceneManager: { scene }, physics: level.physics, level,
    player: { position: point(0, 0.9, 0) } });
  const route = manager.createSystem();
  route.addPoint(0, 0.9, 0);
  route.addPoint(-34, 4.9, -32);
  assert.ok(route.points.every(item => item.valid));
  assert.ok(route.segments.every(segment => segment.valid));
  manager.dispose();
});

test('Drones physically drop from Level 4 through Level 7 bluffs and resume pursuit', async t => {
  const cases = [
    { Level: ChallengeLevel4, start: [32, 7.1, 25], target: [32, 1.4, 40] },
    { Level: ChallengeLevel5, start: [-34, 6.1, 26], target: [-34, 1.4, 40] },
    { Level: ChallengeLevel6, start: [38, 8.1, 28], target: [48, 1.4, 28] },
    { Level: ChallengeLevel7, start: [34, 6.1, 30], target: [48, 1.4, 30] },
  ];
  for (const { Level, start, target } of cases) {
    const { physics, level } = await fixture(t, Level);
    level.build();
    const player = { position: point(...target), isGrounded: () => true };
    const root = new THREE.Group();
    root.name = `StudentDroneA_${Level.name}_drop`;
    root.position.set(...start);
    level.scene.add(root);
    level.scene.updateMatrixWorld(true);
    const drone = new DroneController(root, {
      studentCreated: true,
      studentBehavior: { chase: true, capture: false, chaseSpeed: 4, range: 30 },
      navigationManager: level.navigation,
      engine: { physics, player }, physics,
      config: { hoverHeight: 1.1, collisionRadius: 0.45, groundDetectionRadius: 0.25,
        navigationEnabled: false },
    });
    drone.detection = { detectionState: 'DETECTED', lastKnownPlayerPosition: player.position.clone(),
      checkTargetVisibility() { return true; }, update() {}, dispose() {} };
    t.after(() => drone.clear());
    let sawDescent = false;
    let completedDrop = false;
    for (let frame = 0; frame < 1200 && !completedDrop; frame++) {
      physics.step(1 / 60);
      drone.update(1 / 60);
      sawDescent ||= drone.studentDropDiagnostics.traversalPhase === 'DESCEND';
      completedDrop = drone.studentDropDiagnostics.traversalCompletionReason === 'validated landing surface reached';
    }
    assert.ok(drone.studentDropDiagnostics.selectedRouteTraversalTypes.includes('DROP'), `${Level.name} selects a drop`);
    assert.equal(sawDescent, true, `${Level.name} enters physical descent`);
    assert.equal(completedDrop, true, `${Level.name} lands on a supported ground surface`);
    assert.equal(drone.studentMode, 'CHASE', `${Level.name} pursuit continues after landing`);
  }
});

test('Levels 5 through 7 rebuild deterministically and dispose navigation resources', async t => {
  for (const Level of [ChallengeLevel5, ChallengeLevel6, ChallengeLevel7]) {
    const { scene, level } = await fixture(t, Level);
    level.build();
    const original = { triangles: level.navigationStats.triangleCount,
      components: level.navigationStats.connectedComponentCount,
      vertices: level.navigationStats.vertexCount, links: level.navigationStats.dropLinkCount };
    const oldRoot = level.navigationRoot;
    level.clear();
    assert.equal(level.navigation, null, `${Level.name} drops its graph on clear`);
    assert.equal(scene.children.includes(oldRoot), false, `${Level.name} removes its generated geometry`);
    level.build();
    assert.deepEqual({ triangles: level.navigationStats.triangleCount,
      components: level.navigationStats.connectedComponentCount,
      vertices: level.navigationStats.vertexCount, links: level.navigationStats.dropLinkCount }, original,
    `${Level.name} produces the same nav graph when rebuilt`);
  }
});
