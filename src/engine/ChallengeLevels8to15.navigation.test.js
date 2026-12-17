import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ChallengeLevel8, ChallengeLevel9, ChallengeLevel10, ChallengeLevel11,
  SnowValleyLevel, SnowMazeLevel, FrozenLabyrinthLevel, FrozenHighlandsLevel } from './ChallengeLevels.js';
import { prepareLevel15NavMesh } from './Level15NavMeshAsset.js';
import { DRONE_STATES, DroneController } from './DroneController.js';
import { EnvironmentResources } from './EnvironmentResources.js';
import { PhysicsManager } from './PhysicsManager.js';
import { WaypointManager } from '../api/WaypointSystem.js';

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
  return { physics, scene, level };
}

const point = (x, y, z) => new THREE.Vector3(x, y, z);

function assertGenerated(level, { elevated, components }) {
  assert.ok(level.navigation);
  assert.equal(level.navigationStats.source, 'generated');
  assert.equal(level.navigationStats.groundSurfaceCount, 1);
  assert.equal(level.navigationStats.elevatedSurfaceCount, elevated);
  assert.equal(level.navigationStats.connectedComponentCount, components);
  assert.ok(level.navigationStats.triangleCount > 0);
  assert.equal(level.navigationStats.warnings.length, 0);
  assert.ok(level.navigation.triangles.every(({ a, b, c }) =>
    b.clone().sub(a).cross(c.clone().sub(a)).length() > 1e-8));
}

test('Challenge Level 8 connects its meadow to one hill and provides a safe bluff drop', async t => {
  const { level } = await fixture(t, ChallengeLevel8);
  level.build();
  assertGenerated(level, { elevated: 3, components: 2 });
  const nav = level.navigation;
  assert.ok(nav.findPath(point(0, 0, 0), point(-36, 4, 0)), 'the western hill is reachable by its ramp');
  assert.equal(nav.isPositionNavigable(point(-30, 0, 28)), false, 'cylinder clearance is enforced');
  assert.equal(nav.isPositionNavigable(point(-36, 0, 0)), false, 'solid hill volume is excluded');
  const drop = nav.findPath(point(0, 6, -40), point(0, 0, -25), { allowDrops: true });
  assert.ok(drop?.selectedDropLinks.length, 'the separate northern hill has a downhill route');
  assert.equal(nav.findPath(point(0, 0, 0), point(0, 6, -40)), null, 'the bluff is not falsely connected uphill');
  assert.equal(nav.isPositionNavigable(point(0, 0, -69.2)), false, 'boundary clearance is enforced');
});

test('Challenge Level 9 preserves its arch, ramp, bluff, and low-platform clearances', async t => {
  const { scene, level } = await fixture(t, ChallengeLevel9);
  level.build();
  assertGenerated(level, { elevated: 3, components: 2 });
  const nav = level.navigation;
  assert.ok(nav.findPath(point(0, 0, 0), point(-28, 5, 26)), 'the west ramp connects its hill');
  assert.equal(nav.isPositionNavigable(point(-28, 0, -26)), true, 'the space under the decorative lintel remains open');
  assert.equal(nav.isPositionNavigable(point(-32, 0, -26)), false, 'the arch support is blocked');
  assert.equal(nav.isPositionNavigable(point(-18, 0, 15)), false, 'the low platform blocks floor clearance');
  assert.equal(nav.isPositionNavigable(point(-23, 2, 17)), false,
    'platforms embedded in the solid hill are not exposed as walkable surfaces');
  assert.ok(nav.findPath(point(32, 7, -32), point(40, 0, -32), { allowDrops: true })?.selectedDropLinks.length,
    'the east bluff has a safe downhill route');
  const manager = new WaypointManager({ sceneManager: { scene }, physics: level.physics, level,
    player: { position: point(0, 0.9, 0) } });
  const route = manager.createSystem();
  route.addPoint(0, 0.9, 0);
  route.addPoint(-28, 5.9, 26);
  assert.ok(route.points.every(item => item.valid));
  assert.ok(route.segments.every(segment => segment.valid));
  manager.dispose();
});

test('Challenge Level 10 connects both pyramid ramps and adds isolated floating platforms', async t => {
  const { scene, level } = await fixture(t, ChallengeLevel10);
  level.build();
  assertGenerated(level, { elevated: 7, components: 4 });
  const nav = level.navigation;
  assert.ok(nav.findPath(point(0, 0, 0), point(-28, 8, -30)), 'the first pyramid ramp reaches its top');
  assert.ok(nav.findPath(point(0, 0, 0), point(32, 4.5, 22)), 'the second pyramid ramp reaches its top');
  assert.equal(nav.isPositionNavigable(point(-28, 0, -30)), false, 'solid pyramid tiers exclude the floor');
  assert.equal(nav.getSurfaceHeightAtXZ(-28, -30, 8).surfaceType, 'elevated');
  assert.ok(nav.findPath(point(32, 4.5, 22), point(45, 0, 22), { allowDrops: true })?.selectedDropLinks.length,
    'the smaller pyramid exposes a safe edge beyond its tiers');
  assert.ok(nav.findPath(point(-48, 13.3, 18), point(-48, 0, 18), { allowDrops: true })?.selectedDropLinks.length,
    'a floating platform can drop to the meadow');
  const manager = new WaypointManager({ sceneManager: { scene }, physics: level.physics, level,
    player: { position: point(0, 0.9, 0) } });
  const route = manager.createSystem();
  route.addPoint(0, 0.9, 0);
  route.addPoint(-28, 8.9, -30);
  assert.ok(route.points.every(item => item.valid));
  assert.ok(route.segments.every(segment => segment.valid));
  manager.dispose();
});

test('Challenge Level 11 connects three stepped pyramids without connecting its floaters', async t => {
  const { level } = await fixture(t, ChallengeLevel11);
  level.build();
  assertGenerated(level, { elevated: 10, components: 5 });
  const nav = level.navigation;
  for (const [x, y, z] of [[32, 10, -32], [-35, 7.2, -24], [-32, 4.8, 32]]) {
    assert.ok(nav.findPath(point(0, 0, 0), point(x, y, z)), `pyramid at ${x}, ${z} is ramp-connected`);
    assert.equal(nav.isPositionNavigable(point(x, 0, z)), false, 'solid pyramid interiors are excluded');
  }
  assert.ok(nav.findPath(point(32, 10, -32), point(32, 0, -5), { allowDrops: true })?.selectedDropLinks.length);
  assert.equal(nav.findPath(point(0, 0, 0), point(5, 14.3, -45)), null,
    'an unsupported floating platform is not falsely connected to ground');
});

test('Challenge Level 12 exposes its lookout and step tops with safe downhill routes', async t => {
  const { level } = await fixture(t, SnowValleyLevel);
  level.build();
  assertGenerated(level, { elevated: 8, components: 9 });
  const nav = level.navigation;
  assert.ok(Math.abs(nav.getSurfaceHeightAtXZ(18, -31, 4.4)?.height - 4.4) < 1e-4);
  assert.ok(Math.abs(nav.getSurfaceHeightAtXZ(18, -8, 0.55)?.height - 0.55) < 1e-4);
  assert.equal(nav.isPositionNavigable(point(18, 0, -8)), false, 'the stair footprint is solid ground clearance');
  assert.ok(nav.findPath(point(18, 0.55, -8), point(18, 0, -4), { allowDrops: true })?.selectedDropLinks.length,
    'a low snow step exposes its safe descent');
});

test('Challenge Levels 13 and 14 follow their open maze corridors', async t => {
  for (const [Level, entrance, exit, interior] of [
    [SnowMazeLevel, point(-25, 0, 11), point(-5.5, 0, -12), point(-25, 0, 16.5)],
    [FrozenLabyrinthLevel, point(-15, 0, 19), point(15, 0, -15), point(-15, 0, 22)],
  ]) {
    const { level } = await fixture(t, Level);
    level.build();
    assert.equal(level.navigationStats.source, 'generated');
    assert.equal(level.navigationStats.warnings.length, 0);
    assert.ok(level.navigation.findPath(entrance, exit), `${Level.name} main corridor connects its doors`);
    assert.ok(level.navigation.findPath(entrance, interior), `${Level.name} entrance reaches its adjacent cell`);
    assert.equal(level.navigation.getConnectedComponentCount(), 1);
  }
});

test('Challenge Level 15 links its snow platforms by ramps and blocks low underpasses', async t => {
  const navAsset = fs.readFileSync(new URL('../assets/Levels/First Person/Level15_NavMesh.glb', import.meta.url));
  await prepareLevel15NavMesh({ loader: { loadAsync: () => new Promise((resolve, reject) => {
    const buffer = navAsset.buffer.slice(navAsset.byteOffset, navAsset.byteOffset + navAsset.byteLength);
    new GLTFLoader().parse(buffer, '', resolve, reject);
  }) } });
  const { level } = await fixture(t, FrozenHighlandsLevel);
  level.build();
  assert.equal(level.navigationStats.source, 'imported');
  assert.equal(level.navigationStats.triangleCount, 344);
  assert.equal(level.navigationStats.warnings.length, 0);
  const nav = level.navigation;
  assert.equal(nav.getConnectedComponentCount(), 1);
  const importedMeshes = [];
  level.navigationRoot.traverse(object => { if (object.isMesh) importedMeshes.push(object); });
  assert.equal(importedMeshes.length, 4, 'ground, ramps, platforms, and bridges retain separate categories');
  assert.ok(importedMeshes.every(mesh => !mesh.visible), 'imported NavMesh is hidden during gameplay');
  assert.deepEqual(new Set(importedMeshes.map(mesh => mesh.userData.navSurfaceCategory)),
    new Set(['ground', 'ramp', 'platform', 'bridge']));
  assert.ok(nav.dropLinkCandidateCount > 0, 'the imported NavMesh generates exposed-edge candidates');
  assert.ok(nav.dropLinks.length >= 100, 'dense downhill shortcuts cover exposed elevated edges');
  assert.ok(nav.dropLinks.every(link => link.traversalDirection === 'DOWN'
    && link.destinationSurfaceType && link.dropDistance > 0 && link.dropDistance <= nav.dropLinkConfig.maxDropHeight),
  'every generated link is a directional, bounded descent to a labeled surface');
  assert.ok(nav.dropLinks.some(link => link.startPosition.y > 5.5), 'the high platform has downhill shortcuts');
  assert.ok(nav.dropLinks.some(link => link.startPosition.y > 3.5 && link.startPosition.y < 4.5),
    'the bridge and intermediate platforms have downhill shortcuts');
  const categoryStats = nav.getDiagnostics().dropLinkStatsByCategory;
  assert.deepEqual(new Set(Object.keys(categoryStats)), new Set(['platform', 'bridge', 'ramp']));
  assert.equal(Object.values(categoryStats).reduce((sum, item) => sum + item.candidates, 0),
    nav.dropLinkCandidateCount);
  assert.equal(Object.values(categoryStats).reduce((sum, item) => sum + item.accepted, 0), nav.dropLinks.length);
  assert.equal(Object.values(categoryStats).reduce((sum, item) => sum + item.rejected, 0), nav.dropLinkRejectedCount);
  assert.ok(Object.values(categoryStats).every(item => Object.values(item.rejectionReasons)
    .reduce((sum, count) => sum + count, 0) === item.rejected), 'rejected links report categorized reasons');
  for (const [x, z, y] of [
    [0, 39, 0], [0, 32, 1], [0, 25, 2],
    [0, 6, 4], [0, 10.5, 3], [0, 15, 2],
    [0, -7, 6], [0, -2.5, 5], [0, 2, 4],
    [-22, 18, 0], [-22, 11, 2], [-22, 4, 4],
  ]) assert.ok(Math.abs(nav.getSurfaceHeightAtXZ(x, z, y)?.height - y) < 0.08,
    `ramp coverage at (${x}, ${z}) matches the physical slope`);
  for (const [x, z, y] of [[0, 20, 2], [0, -12, 6], [24, -12, 6], [-22, -20, 4], [0, 4, 4]]) {
    assert.ok(Math.abs(nav.getSurfaceHeightAtXZ(x, z, y)?.height - y) < 0.02,
      `walkable platform at (${x}, ${z}) uses the body top elevation`);
  }
  assert.equal(nav.isPositionNavigable(point(0, 0, 32)), false,
    'low-clearance space below the first ramp is excluded');
  assert.equal(nav.isPositionNavigable(point(0, 0, 4)), true,
    'ground below the sufficiently elevated main bridge remains navigable');
  for (const [low, high] of [
    [point(0, 0, 39), point(0, 2, 25)],
    [point(0, 2, 15), point(0, 4, 6)],
    [point(0, 4, 2), point(0, 6, -7)],
    [point(-22, 0, 18), point(-22, 4, 4)],
  ]) {
    assert.ok(nav.findPath(low, high), 'each ramp is navigable upward');
    assert.ok(nav.findPath(high, low), 'each ramp is navigable downward');
  }
  assert.ok(nav.findPath(point(0, 0, 42), point(0, 2, 20)), 'the first ramp reaches the low platform');
  assert.ok(nav.findPath(point(0, 2, 20), point(0, 6, -12)), 'connected ramps reach the high platform');
  assert.ok(nav.findPath(point(0, 0, 42), point(0, 6, -7)), 'the main route is traversable upward');
  assert.ok(nav.findPath(point(0, 6, -7), point(0, 0, 42)), 'the main route is traversable downward');
  assert.ok(nav.findPath(point(-22, 0, 20), point(-22, 4, 4)), 'the western ramp route reaches the overpass');
  assert.ok(nav.findPath(point(0, 0, 0), point(0, 4, 4)), 'the open overpass connects across the meadow');
  assert.ok(nav.findPath(point(0, 6, -12), point(24, 6, -12)), 'the connected elevated platforms share a route');
  assert.equal(nav.dropLinkDebugRoot, null, 'drop-link visualization is disabled by default');
  assert.equal(nav.setDropLinksDebugEnabled(true), true, 'the established drop-link overlay works for Level 15');
  assert.equal(nav.dropLinkDebugRoot.children.filter(child => child.name.startsWith('NavMesh_DropLinks_')
    && child.name.endsWith('_DebugLines')).length, 4, 'separate colored lines show source categories and physical edges');
  assert.equal(nav.dropLinkDebugRoot.children.filter(child => child.name.startsWith('NavMesh_DropLinkArrow_')).length,
    nav.dropLinks.length, 'the overlay includes an arrow for every downhill link');
  nav.setDropLinksDebugEnabled(false);
  assert.equal(nav.dropLinkDebugRoot, null);
  const dropRoute = nav.findPath(point(0, 6, -12), point(0, 0, -7), { allowDrops: true });
  const rampRoute = nav.findPath(point(0, 6, -12), point(0, 0, -7));
  assert.ok(dropRoute?.selectedDropLinks?.length, 'a lower ground target can select a downhill shortcut');
  assert.ok(nav.isRouteNavigable(dropRoute), 'drop route smoothing preserves explicit traversal points');
  assert.ok(dropRoute.estimatedTraversalCost < rampRoute.estimatedTraversalCost,
    'the shortcut has a lower movement cost than returning to the ramps');
  const groundRoute = nav.findPath(point(-40, 0, 0), point(40, 0, 0), { allowDrops: true });
  assert.ok(groundRoute, 'ordinary ground pursuit remains connected');
  assert.equal(groundRoute.selectedDropLinks.length, 0, 'ground pursuit does not introduce an unnecessary fall');
  nav.setDebugEnabled(true);
  assert.ok(nav.debugRoot?.visible, 'the standard NavMesh debug visualization can display imported triangles');
  nav.setDebugEnabled(false);
  assert.equal(nav.debugRoot, null);
});

test('Level 15 Drone pursues off the imported high platform and resumes after landing', async t => {
  const navAsset = fs.readFileSync(new URL('../assets/Levels/First Person/Level15_NavMesh.glb', import.meta.url));
  await prepareLevel15NavMesh({ loader: { loadAsync: () => new Promise((resolve, reject) => {
    const buffer = navAsset.buffer.slice(navAsset.byteOffset, navAsset.byteOffset + navAsset.byteLength);
    new GLTFLoader().parse(buffer, '', resolve, reject);
  }) } });
  const { physics, scene, level } = await fixture(t, FrozenHighlandsLevel);
  level.build();
  const nav = level.navigation;
  const player = { position: point(0, 1.4, -7), isGrounded: () => true };
  const root = new THREE.Group();
  root.name = 'StudentDroneA_Level15Drop';
  root.position.set(0, 7.1, -12);
  scene.add(root);
  scene.updateMatrixWorld(true);
  const drone = new DroneController(root, {
    studentCreated: true,
    studentBehavior: { chase: true, capture: false, chaseSpeed: 4, range: 30 },
    navigationManager: level.navigation,
    engine: { physics, player }, physics,
    config: { hoverHeight: 1.1, collisionRadius: 0.45, groundDetectionRadius: 0.25,
      navigationEnabled: true },
  });
  drone.detection = {
    detectionState: 'DETECTED', lastKnownPlayerPosition: player.position.clone(),
    checkTargetVisibility() { return true; }, update() {}, dispose() {},
  };
  t.after(() => drone.clear());
  let sawDescent = false;
  let completedDrop = false;
  let selectedLinkId = null;
  for (let frame = 0; frame < 1200 && !completedDrop; frame++) {
    physics.step(1 / 60);
    drone.update(1 / 60);
    selectedLinkId ??= drone.studentDropDiagnostics.activeDropLinkId;
    sawDescent ||= drone.studentDropDiagnostics.traversalPhase === 'DESCEND';
    completedDrop = drone.studentDropDiagnostics.traversalCompletionReason === 'validated landing surface reached';
  }
  assert.ok(drone.studentDropDiagnostics.selectedRouteTraversalTypes.includes('DROP'));
  const selectedLink = level.navigation.dropLinkById.get(selectedLinkId);
  assert.equal(selectedLink?.sourceSurfaceCategory, 'platform', 'this traversal departs the horizontal upper platform');
  assert.ok(selectedLink.physicalEdgePosition.distanceTo(selectedLink.startPosition) > 0.4,
    'the NavMesh source is inset from the collider edge');
  const physicalEdgeClearance = selectedLink.departurePosition.clone()
    .sub(selectedLink.physicalEdgePosition).dot(selectedLink.physicalEdgeNormal);
  assert.ok(physicalEdgeClearance >= nav.dropLinkConfig.agentRadius
    + nav.dropLinkConfig.departureClearance - 0.01,
  'the controlled departure clears the actual physical edge normal by Drone radius plus clearance');
  assert.equal(sawDescent, true, 'the Drone uses the existing falling state');
  assert.equal(completedDrop, true, 'the Drone physically lands on supported lower terrain');
  assert.equal(drone.studentMode, 'CHASE');
  assert.ok(Math.abs(drone.virtualFeetWorld.y) < 0.2);
  assert.equal(level.navigation.isPositionNavigable(drone.virtualFeetWorld), true,
    `the final supported Drone position must remain on the imported ground NavMesh: ${drone.virtualFeetWorld.toArray()}`);

  player.position.set(8, 1.4, -7);
  drone.detection.lastKnownPlayerPosition.copy(player.position);
  for (let frame = 0; frame < 60; frame++) {
    physics.step(1 / 60);
    drone.update(1 / 60);
  }
  assert.equal(drone.studentMode, 'CHASE', 'pursuit continues after landing as the Player moves');
  assert.equal(drone.studentPostLandingRouteRefreshResult, 'succeeded');
  assert.notEqual(drone.state, DRONE_STATES.STRANDED,
    'a transient airborne position outside the NavMesh does not start unintended recovery');
});

test('Level 15 Drones physically drop from each horizontal platform and overpass', async t => {
  const navAsset = fs.readFileSync(new URL('../assets/Levels/First Person/Level15_NavMesh.glb', import.meta.url));
  await prepareLevel15NavMesh({ loader: { loadAsync: () => new Promise((resolve, reject) => {
    const buffer = navAsset.buffer.slice(navAsset.byteOffset, navAsset.byteOffset + navAsset.byteLength);
    new GLTFLoader().parse(buffer, '', resolve, reject);
  }) } });
  const { physics, scene, level } = await fixture(t, FrozenHighlandsLevel);
  const scenarios = [
    { name: 'low snow platform', start: [0, 2, 20], target: [6, 0, 14] },
    { name: 'upper platform', start: [0, 6, -12], target: [-12, 0, -24] },
    { name: 'east platform and crossing overpass', start: [24, 6, -12], target: [12, 0, -24] },
    { name: 'west platform', start: [-22, 4, -20], target: [-34, 0, -26] },
    { name: 'main overpass', start: [0, 4, 4], target: [-12, 0, 8] },
    { name: 'crossing overpass', start: [12, 6, -12], target: [0, 0, -24] },
    { name: 'west overpass', start: [-22, 4, -6], target: [-34, 0, -18] },
  ];
  level.build();
  for (const [index, scenario] of scenarios.entries()) {
    if (index) level.clear();
    level.build();
    const player = { position: point(...scenario.target).add(point(0, 1.4, 0)), isGrounded: () => true };
    const root = new THREE.Group();
    root.name = `StudentDroneA_Level15Surface${index}`;
    root.position.set(scenario.start[0], scenario.start[1] + 1.1, scenario.start[2]);
    scene.add(root);
    scene.updateMatrixWorld(true);
    const drone = new DroneController(root, {
      studentCreated: true,
      studentBehavior: { chase: true, capture: false, chaseSpeed: 4, range: 40 },
      navigationManager: level.navigation,
      engine: { physics, player }, physics,
      config: { hoverHeight: 1.1, collisionRadius: 0.45, groundDetectionRadius: 0.25,
        navigationEnabled: true },
    });
    drone.detection = {
      detectionState: 'DETECTED', lastKnownPlayerPosition: player.position.clone(),
      checkTargetVisibility() { return true; }, update() {}, dispose() {},
    };
    let selectedLinkId = null;
    let completedDrop = false;
    for (let frame = 0; frame < 1800 && !completedDrop; frame++) {
      physics.step(1 / 60);
      drone.update(1 / 60);
      selectedLinkId ??= drone.studentDropDiagnostics.activeDropLinkId;
      completedDrop = drone.studentDropDiagnostics.traversalCompletionReason === 'validated landing surface reached';
    }
    const selectedLink = level.navigation.dropLinkById.get(selectedLinkId);
    assert.ok(selectedLink, `${scenario.name}: selected a downhill link`);
    assert.ok(['platform', 'bridge'].includes(selectedLink.sourceSurfaceCategory),
      `${scenario.name}: selected a horizontal-surface link`);
    assert.equal(drone.studentDropDiagnostics.traversalPhase, 'COMPLETE',
      `${scenario.name}: completed the drop (${JSON.stringify({ feet: drone.virtualFeetWorld.toArray(),
        start: selectedLink?.startPosition.toArray(), edge: selectedLink?.physicalEdgePosition.toArray(),
        departure: selectedLink?.departurePosition.toArray(), landing: selectedLink?.landingPosition.toArray(),
        category: selectedLink?.sourceSurfaceCategory, supported: drone.groundSupported,
        velocity: drone.verticalVelocity, movement: drone.studentMovementDiagnostics?.movementBlockageReason })})`);
    assert.equal(completedDrop, true, `${scenario.name}: reached physical ground support`);
    assert.equal(level.navigation.isPositionNavigable(drone.virtualFeetWorld), true,
      `${scenario.name}: landed on the imported NavMesh`);
    assert.equal(drone.studentMode, 'CHASE', `${scenario.name}: remained in pursuit`);
    assert.notEqual(drone.state, DRONE_STATES.STRANDED, `${scenario.name}: avoided unintended recovery`);
    drone.clear();
    root.removeFromParent();
  }
});
