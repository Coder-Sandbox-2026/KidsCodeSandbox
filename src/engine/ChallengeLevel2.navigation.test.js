import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ChallengeLevel2 } from './ChallengeLevels.js';
import { EnvironmentResources } from './EnvironmentResources.js';
import { PhysicsManager } from './PhysicsManager.js';
import { WaypointManager } from '../api/WaypointSystem.js';
import { DroneController } from './DroneController.js';

async function fixture(t) {
  const physics = new PhysicsManager();
  await physics.init();
  const scene = new THREE.Scene();
  const resources = new EnvironmentResources();
  const level = new ChallengeLevel2(scene, physics, resources);
  t.after(() => {
    level.clear();
    resources.dispose();
    physics.world?.free();
    physics._eventQueue?.free();
  });
  return { physics, scene, level };
}

test('Challenge Level 2 builds connected ground, bluff, bridge, and ramp navigation with clearance', async t => {
  const { scene, level } = await fixture(t);
  level.build();
  const nav = level.navigation;
  assert.ok(nav);
  assert.equal(level.navigationStats.source, 'generated');
  assert.equal(level.navigationStats.triangleCount, 146);
  assert.equal(level.navigationStats.connectedComponentCount, 1);
  assert.equal(level.navigationStats.dropLinkCount, 32);
  assert.equal(level.navigationStats.dropLinkCandidateCount, 72);
  assert.ok(level.navigationStats.dropLinkRejectedCount > 0, 'unsafe and obstructed candidates are rejected');
  assert.equal(level.navigationStats.groundSurfaceCount, 1);
  assert.equal(level.navigationStats.elevatedSurfaceCount, 4);
  assert.equal(level.navigationStats.warnings.length, 0);
  assert.ok(nav.triangles.every(triangle => triangle.a.isVector3 && triangle.b.isVector3 && triangle.c.isVector3
    && triangle.b.clone().sub(triangle.a).cross(triangle.c.clone().sub(triangle.a)).length() > 1e-8));

  const point = (x, y, z) => new THREE.Vector3(x, y, z);
  assert.equal(nav.isPositionNavigable(point(0, 0, 0)), true);
  assert.equal(nav.isPositionNavigable(point(0, 0, -20)), true, 'ground beneath the bridge remains walkable');
  assert.equal(nav.isPositionNavigable(point(0, 6, -20)), true, 'the bridge top remains independently walkable');
  assert.equal(nav.getSurfaceHeightAtXZ(0, -20, 0).surfaceType, 'ground');
  assert.equal(nav.getSurfaceHeightAtXZ(0, -20, 6).surfaceType, 'elevated');
  assert.equal(nav.isPositionNavigable(point(-14, 0, 0)), true, 'ground beneath the high ramp section remains walkable');
  assert.equal(nav.getSurfaceHeightAtXZ(-14, 0, 0).surfaceType, 'ground');
  assert.equal(nav.getSurfaceHeightAtXZ(-14, 0, 5).surfaceType, 'ramp',
    'low-clearance ground beneath the ramp is excluded in favor of the physical ramp surface');
  assert.equal(nav.isPositionNavigable(point(-14, 0, 5)), false,
    'vertical projection does not mistake the ramp surface for the obstructed floor');
  assert.equal(nav.isPositionNavigable(point(-14, 6, -20)), true, 'western hill top is walkable');
  assert.equal(nav.isPositionNavigable(point(-2, 6, -20)), true, 'bridge top is walkable');
  assert.equal(nav.isPositionNavigable(point(-2, 6, -21.8)), false, 'bridge edge clearance is enforced');
  assert.equal(nav.isPositionNavigable(point(10, 6, -20)), true, 'eastern hill top is reachable across the bridge');
  assert.equal(nav.isPositionNavigable(point(10, 0, -20)), false, 'floor below the eastern hill is excluded');
  assert.equal(nav.isPositionNavigable(point(-36, 0, -30)), false, 'tower collider clearance is excluded');
  assert.equal(nav.isPositionNavigable(point(-69.2, 0, 0)), false, 'boundary wall clearance is enforced');
  assert.ok(nav.findPath(point(0, 0, 0), point(-14, 6, -20)), 'ground reaches the west hill by ramp');
  assert.ok(nav.findPath(point(-14, 6, -20), point(10, 6, -20)), 'the bridge joins both hill tops');
  assert.ok(nav.findPath(point(0, 0, 0), point(10, 6, -20)), 'ground reaches both bluffs');
  const towerDetour = nav.findPath(point(-42, 0, -30), point(-30, 0, -30));
  assert.ok(towerDetour, 'ground routes around a solid tower');
  const towerClearance = position => {
    const dx = Math.max(0, Math.abs(position.x + 36) - 1.5);
    const dz = Math.max(0, Math.abs(position.z + 30) - 1.5);
    return Math.hypot(dx, dz);
  };
  assert.ok(towerDetour.every(position => towerClearance(position) >= 0.55 - 1e-4),
    'route stays outside the tower and its clearance');
  assert.equal(nav.findPath(point(0, 0, 0), point(-36, 0, -30)), null, 'solid tower positions are rejected');

  assert.equal(level.navigationRoot.visible, false, 'navigation root stays hidden during play');
  assert.ok(level.navigationRoot.children.every(mesh => mesh.visible === false), 'navigation meshes stay hidden');
  nav.setDebugEnabled(true);
  assert.ok(nav.debugRoot && scene.children.includes(nav.debugRoot), 'shared debug view shows generated surfaces');
  nav.setDropLinksDebugEnabled(true);
  assert.ok(nav.dropLinkDebugRoot && scene.children.includes(nav.dropLinkDebugRoot));
  nav.setDebugEnabled(false);
  assert.equal(nav.debugRoot, null);
});

test('Challenge Level 2 downward routes use validated, efficient hill, bridge, and ramp drop links', async t => {
  const { level } = await fixture(t);
  level.build();
  const nav = level.navigation;
  const point = (x, y, z) => new THREE.Vector3(x, y, z);
  const sources = new Set(nav.dropLinks.map(link => nav.triangles[link.fromTriangle].surfaceName));
  for (const surfaceName of ['NavMesh_west-hill', 'NavMesh_east-hill', 'NavMesh_bridge', 'NavMesh_west-hill-ramp']) {
    assert.ok(sources.has(surfaceName), `${surfaceName} should have safe downhill exits`);
  }
  for (const link of nav.dropLinks) {
    assert.equal(link.traversalDirection, 'DOWN');
    assert.ok(link.dropDistance > 0 && link.dropDistance <= nav.dropLinkConfig.maxDropHeight);
    assert.equal(nav.triangles[link.toTriangle].surfaceType, 'ground');
    assert.ok(nav._dropPathClearsBlockers(link.startPosition, link.departurePosition, link.landingPosition),
      `${link.id} must clear hills, bridge, obstacles and its landing`);
    assert.ok(nav._landingHasClearance(link.landingPosition, 'ground'), `${link.id} needs a clear landing`);
  }

  const cases = [
    { name: 'hill', start: point(-14, 6, -20), target: point(-2, 0, -20), source: 'NavMesh_west-hill' },
    { name: 'bridge', start: point(-2, 6, -20), target: point(2, 0, -20), source: 'NavMesh_bridge' },
    { name: 'ramp', start: point(-14, 3.6, -5), target: point(-10, 0, -5), source: 'NavMesh_west-hill-ramp' },
  ];
  for (const scenario of cases) {
    const route = nav.findPath(scenario.start, scenario.target, { allowDrops: true });
    const walkingRoute = nav.findPath(scenario.start, scenario.target);
    assert.ok(route?.selectedDropLinks.length, `${scenario.name} pursuit selects a downhill link`);
    assert.ok(route.totalDistance < walkingRoute.totalDistance,
      `${scenario.name} drop route should beat the route back to the ramp`);
    const link = nav.dropLinkById.get(route.selectedDropLinks[0]);
    assert.equal(link.sourceSurface, scenario.source);
    assert.equal(nav.isRouteNavigable(route), true);
    const uphill = nav.findPath(link.landingPosition, link.startPosition, { allowDrops: true });
    assert.equal(uphill.selectedDropLinks.length, 0, 'a downhill link cannot be traversed uphill');
  }
  const underpassRoute = nav.findPath(point(-2, 0, -20), point(0, 0, 0), { allowDrops: true });
  assert.ok(underpassRoute);
  assert.equal(underpassRoute.selectedDropLinks.length, 0, 'ground travel under the bridge needs no drop');
  const groundDroneChase = nav.findPath(point(-5, 0, -20), point(2, 0, -20), { allowDrops: true });
  assert.ok(groundDroneChase, 'a ground Drone can pursue a Player along the underpass');
  assert.equal(groundDroneChase.selectedDropLinks.length, 0);
  assert.ok(nav.findPath(point(-5, 0, -20), point(2, 6, -20), { allowDrops: true }),
    'a ground Drone can route up to a Player on the bridge by the ramp');
});

test('Challenge Level 2 waypoints snap to shared navigation, rebuild deterministically, and clean up', async t => {
  const { physics, scene, level } = await fixture(t);
  level.build();
  const firstStats = { triangles: level.navigationStats.triangleCount,
    components: level.navigationStats.connectedComponentCount,
    vertices: level.navigationStats.vertexCount };
  const manager = new WaypointManager({ sceneManager: { scene }, physics, level,
    player: { position: new THREE.Vector3(0, 0.9, 0) } });
  const route = manager.createSystem();
  route.addPoint(0, 0.9, 0);
  route.addPoint(-14, 6.9, -20);
  route.addPoint(10, 6.9, -20);
  assert.ok(route.points.every(item => item.valid));
  assert.ok(route.points.every(item => Number.isFinite(item.resolvedPosition.y)));
  assert.ok(route.segments.every(segment => segment.valid));
  assert.equal(manager.getDiagnostics().activeNavMeshSource, 'generated');
  manager.dispose();

  const oldRoot = level.navigationRoot;
  level.clear();
  assert.equal(level.navigation, null);
  assert.equal(scene.children.includes(oldRoot), false);
  assert.equal(scene.children.some(object => object.name === 'NavMesh_Debug'), false);
  level.build();
  assert.deepEqual({ triangles: level.navigationStats.triangleCount,
    components: level.navigationStats.connectedComponentCount,
    vertices: level.navigationStats.vertexCount }, firstStats);
  assert.notEqual(level.navigationRoot, oldRoot);
});

test('Drone pursuit projects the underpass ground layer, drops from the bridge, and refreshes after landing', async t => {
  const physics = new PhysicsManager();
  await physics.init();
  const scene = new THREE.Scene();
  const resources = new EnvironmentResources();
  const level = new ChallengeLevel2(scene, physics, resources);
  level.build();
  const player = { position: new THREE.Vector3(2, 1.4, -20), isGrounded: () => true };
  const root = new THREE.Group();
  root.name = 'StudentDroneA_Level2Drop';
  root.position.set(-2, 7.1, -20);
  scene.add(root);
  scene.updateMatrixWorld(true);
  const drone = new DroneController(root, {
    studentCreated: true,
    studentBehavior: { chase: true, capture: false, chaseSpeed: 4, range: 30 },
    navigationManager: level.navigation,
    engine: { physics, player }, physics,
    config: { hoverHeight: 1.1, collisionRadius: 0.45, groundDetectionRadius: 0.25,
      navigationEnabled: false },
  });
  drone.detection = {
    detectionState: 'DETECTED',
    lastKnownPlayerPosition: player.position.clone(),
    checkTargetVisibility() { return true; },
    update() {}, dispose() {},
  };
  t.after(() => {
    drone.clear();
    level.clear();
    resources.dispose();
    physics.world?.free();
    physics._eventQueue?.free();
  });

  physics.step(1 / 60);
  const underBridgeProjection = drone._resolvePlayerNavigationSurface(player, player.position);
  assert.equal(underBridgeProjection.surface?.type, 'ground');
  assert.equal(underBridgeProjection.point?.y, 0, 'the lower physical ground wins beneath the bridge');
  player.position.set(2, 7.4, -20);
  const onBridgeProjection = drone._resolvePlayerNavigationSurface(player, player.position);
  assert.equal(onBridgeProjection.surface?.name, 'NavMesh_bridge', 'upper and lower layers project independently');
  player.position.set(2, 1.4, -20);
  drone.detection.lastKnownPlayerPosition.copy(player.position);

  const dt = 1 / 60;
  let sawDescent = false;
  let completedDrop = false;
  for (let frame = 0; frame < 900 && !completedDrop; frame++) {
    physics.step(dt);
    drone.update(dt);
    sawDescent ||= drone.studentDropDiagnostics.traversalPhase === 'DESCEND';
    completedDrop = drone.studentDropDiagnostics.traversalCompletionReason === 'validated landing surface reached';
  }
  assert.deepEqual(drone.studentDropDiagnostics.selectedRouteTraversalTypes, ['WALK', 'DROP', 'WALK']);
  assert.equal(sawDescent, true, 'the Drone enters its existing physical falling state');
  assert.equal(completedDrop, true, 'the Drone lands on the supported ground under the bridge');
  assert.equal(drone.studentMode, 'CHASE');
  assert.ok(Math.abs(drone.virtualFeetWorld.y) < 0.2);

  player.position.set(-4, 1.4, -10);
  drone.detection.lastKnownPlayerPosition.copy(player.position);
  for (let frame = 0; frame < 60; frame++) {
    physics.step(dt);
    drone.update(dt);
  }
  assert.equal(drone.studentMode, 'CHASE', 'pursuit persists after landing');
  assert.ok(drone.studentRoute?.length >= 2, 'a fresh route is planned after the Player changes direction');
  assert.deepEqual(drone.studentPlayerNavigationDiagnostics.projectedPosition, [-4, 0, -10]);
  assert.equal(drone.studentPostLandingRouteRefreshResult, 'succeeded');
});

test('Drone can leave the exposed Level 2 ramp edge and land on the lower ground', async t => {
  const physics = new PhysicsManager();
  await physics.init();
  const scene = new THREE.Scene();
  const resources = new EnvironmentResources();
  const level = new ChallengeLevel2(scene, physics, resources);
  level.build();
  const player = { position: new THREE.Vector3(0, 1.4, -5), isGrounded: () => true };
  const root = new THREE.Group();
  root.name = 'StudentDroneA_Level2RampDrop';
  root.position.set(-14, 4.7, -5);
  scene.add(root);
  scene.updateMatrixWorld(true);
  const drone = new DroneController(root, {
    studentCreated: true,
    studentBehavior: { chase: true, capture: false, chaseSpeed: 4, range: 30 },
    navigationManager: level.navigation,
    engine: { physics, player }, physics,
    config: { hoverHeight: 1.1, collisionRadius: 0.45, groundDetectionRadius: 0.25,
      navigationEnabled: false },
  });
  drone.detection = {
    detectionState: 'DETECTED',
    lastKnownPlayerPosition: player.position.clone(),
    checkTargetVisibility() { return true; },
    update() {}, dispose() {},
  };
  t.after(() => {
    drone.clear();
    level.clear();
    resources.dispose();
    physics.world?.free();
    physics._eventQueue?.free();
  });

  let sawDescent = false;
  let completedDrop = false;
  for (let frame = 0; frame < 900 && !completedDrop; frame++) {
    physics.step(1 / 60);
    drone.update(1 / 60);
    sawDescent ||= drone.studentDropDiagnostics.traversalPhase === 'DESCEND';
    completedDrop = drone.studentDropDiagnostics.traversalCompletionReason === 'validated landing surface reached';
  }
  assert.ok(drone.studentDropDiagnostics.selectedRouteTraversalTypes.includes('DROP'));
  assert.equal(sawDescent, true);
  assert.equal(completedDrop, true, 'existing fall physics completes the ramp-edge descent');
  assert.equal(drone.studentMode, 'CHASE');
  assert.ok(Math.abs(drone.virtualFeetWorld.y) < 0.2);
});

test('Drone can leave a Level 2 hilltop and land on the lower ground', async t => {
  const physics = new PhysicsManager();
  await physics.init();
  const scene = new THREE.Scene();
  const resources = new EnvironmentResources();
  const level = new ChallengeLevel2(scene, physics, resources);
  level.build();
  const player = { position: new THREE.Vector3(0, 1.4, -20), isGrounded: () => true };
  const root = new THREE.Group();
  root.name = 'StudentDroneA_Level2HillDrop';
  root.position.set(-14, 7.1, -20);
  scene.add(root);
  scene.updateMatrixWorld(true);
  const drone = new DroneController(root, {
    studentCreated: true,
    studentBehavior: { chase: true, capture: false, chaseSpeed: 4, range: 30 },
    navigationManager: level.navigation,
    engine: { physics, player }, physics,
    config: { hoverHeight: 1.1, collisionRadius: 0.45, groundDetectionRadius: 0.25,
      navigationEnabled: false },
  });
  drone.detection = {
    detectionState: 'DETECTED',
    lastKnownPlayerPosition: player.position.clone(),
    checkTargetVisibility() { return true; },
    update() {}, dispose() {},
  };
  t.after(() => {
    drone.clear();
    level.clear();
    resources.dispose();
    physics.world?.free();
    physics._eventQueue?.free();
  });

  let completedDrop = false;
  for (let frame = 0; frame < 900 && !completedDrop; frame++) {
    physics.step(1 / 60);
    drone.update(1 / 60);
    completedDrop = drone.studentDropDiagnostics.traversalCompletionReason === 'validated landing surface reached';
  }
  assert.ok(drone.studentDropDiagnostics.selectedRouteTraversalTypes.includes('DROP'));
  assert.equal(completedDrop, true, 'six-unit hill drop uses existing gravity and landing behavior');
  assert.equal(drone.studentMode, 'CHASE');
  assert.ok(Math.abs(drone.virtualFeetWorld.y) < 0.2);
});
