import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EnvironmentResources } from './EnvironmentResources.js';
import { ChallengeLevel1 } from './ChallengeLevel1.js';
import { PhysicsManager } from './PhysicsManager.js';
import { WaypointManager } from '../api/WaypointSystem.js';
import { DroneController, STUDENT_DRONE_SEARCH_CONFIG } from './DroneController.js';

test('Stage 1 waypoint routes use the stairs in both directions when a weighted drop is longer', async t => {
  const physics = new PhysicsManager();
  await physics.init();
  const scene = new THREE.Scene();
  const level = new ChallengeLevel1(scene, physics, new EnvironmentResources());
  const waypointManager = new WaypointManager({ sceneManager: { scene }, physics, level,
    player: { position: new THREE.Vector3(0, 1, 0) } });
  t.after(() => { waypointManager.dispose(); level.clear(); physics.world?.free(); physics._eventQueue?.free(); });
  level.build();
  physics.step(1 / 60);
  const cases = [];
  for (const [reverse, loop] of [[false, false], [false, true], [true, false], [true, true]]) {
    const system = waypointManager.createSystem();
    system.loop = loop;
    const a = [24.06, 4.95, -20.45], b = [24.05, 0.95, 11.44];
    for (const [x, y, z] of reverse ? [b, a] : [a, b]) system.addPoint(x, y, z);
    assert.ok(system.points.every(point => point.valid));
    assert.equal(system.segments.length, loop ? 2 : 1);
    assert.ok(system.segments.every(segment => segment.valid));
    cases.push({ reverse, loop, segments: system.segments, system });
  }
  for (const entry of cases) {
    for (const segment of entry.segments) {
      assert.deepEqual(segment.route.selectedDropLinks, [],
        `stairs should be preferred for ${entry.reverse ? 'reverse' : 'forward'} route, loop=${entry.loop}`);
      assert.ok(segment.route.some(point => Math.abs(point.x - 24) < 0.1 && point.z > 2 && point.z < 5),
        'the resolved route should pass through the staircase');
      assert.ok(segment.visualRoute.every(point => Math.abs(point.x - 24) < 0.1),
        'the displayed path should not stray sideways along the platform');
    }
  }
  const [forwardNoLoop, forwardLoop, reverseNoLoop, reverseLoop] = cases;
  const start = forwardNoLoop.system.points[0].resolvedPosition;
  const end = forwardNoLoop.system.points[1].resolvedPosition;
  const weightedDrop = level.navigation.findPath(start, end, { allowDrops: true });
  const walkingRoute = level.navigation.findPath(start, end);
  assert.equal(weightedDrop.selectedDropLinks.length, 1,
    'the generic weighted search reproduces the tempting side drop');
  assert.ok(walkingRoute.totalDistance < weightedDrop.totalDistance,
    'the stairs are physically shorter for these endpoints');
  assert.deepEqual(level.navigation.findWaypointPath(start, end).selectedDropLinks, [],
    'waypoint path selection should prefer the shorter physical stair route');
  const droneRoot = new THREE.Group();
  droneRoot.position.copy(start);
  droneRoot.position.y += 1.1;
  scene.add(droneRoot);
  scene.updateMatrixWorld(true);
  const drone = new DroneController(droneRoot, {
    studentCreated: true,
    studentBehavior: { chase: false, capture: false, patrolSpeed: 2, range: 10 },
    navigationManager: level.navigation,
    engine: { physics, player: { position: new THREE.Vector3(100, 1, 100) } }, physics,
    config: { navigationEnabled: false },
  });
  t.after(() => drone.clear());
  drone.followStudentWaypoint(forwardNoLoop.system);
  drone.studentWaypointIndex = 1;
  drone.virtualFeetWorld.copy(start);
  drone.groundSupported = true;
  drone._applyPosition = () => {};
  drone._faceDirection = () => {};
  assert.equal(drone._updateStudentWaypoint(1 / 60, () => {}), true);
  assert.deepEqual(drone.studentWaypointRoute.selectedDropLinks, [],
    'actual Drone waypoint planning should choose the same stair route as the visualization');
  assert.deepEqual(forwardLoop.segments[0].route.map(point => point.toArray()),
    forwardNoLoop.segments[0].route.map(point => point.toArray()));
  assert.deepEqual(reverseLoop.segments[0].route.map(point => point.toArray()),
    reverseNoLoop.segments[0].route.map(point => point.toArray()));
  const flat = waypointManager.createSystem();
  flat.addPoint(0, 0.95, 0);
  flat.addPoint(5, 0.95, 0);
  assert.equal(flat.segments[0].valid, true);
  assert.deepEqual(flat.segments[0].route.selectedDropLinks, []);
});

test('shared NavMesh selection routes nearby ground starts to the elevated platform through the stairs', async t => {
  const physics = new PhysicsManager();
  await physics.init();
  const scene = new THREE.Scene();
  const level = new ChallengeLevel1(scene, physics, new EnvironmentResources());
  level.build();
  t.after(() => { level.clear(); physics.world?.free(); physics._eventQueue?.free(); });
  const nearbyGround = new THREE.Vector3(12, 0, 4.5);
  const upperPlatform = new THREE.Vector3(24, 4, -20);
  const ascending = level.navigation.findPath(nearbyGround, upperPlatform);
  const descending = level.navigation.findPath(upperPlatform, nearbyGround);
  assert.ok(ascending && descending, 'both endpoints should resolve to a connected walking route');
  assert.ok(level.navigation.isRouteNavigable(ascending) && level.navigation.isRouteNavigable(descending));
  assert.ok(ascending.totalDistance < 40 && descending.totalDistance < 40,
    `routes should avoid a long cliff-side detour: up=${ascending.totalDistance}, down=${descending.totalDistance}`);
});

test('cliff-side starts use short valid routes to Stage 1 platform via the staircase', async t => {
  const physics = new PhysicsManager(); await physics.init();
  const scene = new THREE.Scene(); const level = new ChallengeLevel1(scene, physics, new EnvironmentResources()); level.build();
  t.after(() => { level.clear(); physics.world?.free(); physics._eventQueue?.free?.(); });
  const end = new THREE.Vector3(24, 4, -20);
  const before = [94.98, 170.96, 127.74, 93.81];
  const limits = [55, 60, 75, 50];
  for (const [index, start] of [[14, 0, -20], [34, 0, -20], [24, 0, -31], [18, 0, -15]].entries()) {
    const point = new THREE.Vector3(...start), route = level.navigation.findPath(point, end);
    assert.ok(route && level.navigation.isRouteNavigable(route));
    assert.equal(level.navigation._findTriangle(route[0]), level.navigation._nearestTriangle(point).index,
      'start projection should select the nearby ground surface');
    assert.ok(route.totalDistance < limits[index],
      `start=${start}: simplified route ${route.totalDistance.toFixed(2)}m should beat prior ${before[index].toFixed(2)}m detour`);
    assert.ok(route.some(p => p.x >= 14 && p.x <= 26 && p.z >= -16 && p.z <= 4),
      'route should approach the physically connected stair corridor');
  }
});

test('Stage 1 builds one connected generated NavMesh, exposes debug safely, and cleans up on rebuild', async t => {
  const physics = new PhysicsManager();
  await physics.init();
  t.after(() => physics.world?.free());
  const scene = new THREE.Scene();
  const level = new ChallengeLevel1(scene, physics, new EnvironmentResources());
  const point = (x, y, z) => new THREE.Vector3(x, y, z);

  for (let reset = 0; reset < 2; reset++) {
    level.build();
    physics.step(1 / 60);
    const nav = level.navigation;
    assert.ok(nav);
    assert.equal(level.navigationStats.triangleCount, 156);
    assert.equal(nav.getConnectedComponentCount(), 1);
    assert.equal(nav.isPositionNavigable(point(0, 0, 0)), true);
    assert.equal(nav.isPositionNavigable(point(-30, 0, -28)), false, 'tree collider clearance is excluded');
    assert.equal(nav.isPositionNavigable(point(-31, 0, -18)), false, 'rotated rock footprint clearance is excluded');
    assert.equal(nav.isPositionNavigable(point(-18, 0, -14)), false, 'isolated platform projection is excluded');
    assert.equal(nav.isPositionNavigable(point(24, 0, -23)), false, 'the floor below the cliff is excluded');
    assert.equal(nav.isPositionNavigable(point(24, 4, -23)), true, 'the raised cliff is walkable');
    assert.equal(nav.isPositionNavigable(point(33.3, 4, -23)), false, 'the cliff edge clearance is enforced');
    assert.equal(nav.isPositionNavigable(point(24, 2, -6)), true, 'the stair ramp is walkable');
    assert.ok(nav.findPath(point(0, 0, 0), point(24, 4, -23)), 'ground has a route to the cliff');
    assert.ok(nav.findPath(point(24, 4, -23), point(0, 0, 0)), 'the route works in reverse');

    const waypointManager = new WaypointManager({ sceneManager: { scene }, physics, level,
      player: { position: point(0, 0.9, 0) } });
    const route = waypointManager.createSystem();
    route.addPoint(0, 0.9, 0);
    route.addPoint(24, 4.9, -23);
    route.addPoint(-30, 1.5, -28);
    assert.equal(route.points[0].valid, true, 'Rapier ray check permits a vertical ground snap');
    assert.equal(route.points[1].valid, true, 'Rapier ray check permits a vertical cliff snap');
    assert.equal(route.segments[0].valid, true, 'the NavMesh path connects ground waypoints to the cliff');
    assert.equal(route.points[2].valid, false, 'tree trunk clearance is outside horizontal snap range');
    const myPoint = waypointManager.createSystem();
    myPoint.displayName = 'myPoint';
    myPoint.loop = true;
    myPoint.addPoint(-32.46, 0.95, -12.63);
    myPoint.addPoint(-8.01, 0.95, 6.26);
    myPoint.addPoint(-29.15, 0.95, 6.79);
    const point2 = waypointManager.createSystem();
    point2.displayName = 'point2';
    point2.loop = true;
    point2.addPoint(23.57, 0.95, 10.16);
    point2.addPoint(23.71, 4.95, -18.69);
    point2.addPoint(47.07, 0.95, -25.06);

    for (const system of [myPoint, point2]) {
      assert.equal(system.count, 3, 'the exact reported example creates all three points');
      assert.equal(system.segments.length, 3, 'each three-point loop has exactly three directed segments');
      assert.deepEqual(system.segments.map(segment => [segment.fromIndex, segment.toIndex]), [[1, 2], [2, 3], [3, 1]]);
      for (const segment of system.segments) {
        assert.equal(segment.systemId, system.id);
        assert.equal(segment.fromPoint, system.points[segment.fromIndex - 1]);
        assert.equal(segment.toPoint, system.points[segment.toIndex - 1]);
        if (segment.valid) {
          assert.ok(segment.route[0].distanceTo(segment.fromPoint.resolvedPosition) < 1e-5);
          assert.ok(segment.route.at(-1).distanceTo(segment.toPoint.resolvedPosition) < 1e-5);
          assert.ok(segment.visualRoute.length >= 2);
          assert.equal(segment.visualRoute[0].x, segment.route[0].x);
          assert.equal(segment.visualRoute[0].z, segment.route[0].z);
        }
      }
    }
    assert.equal(myPoint.points.every(point => point.valid), true, 'myPoint snaps to its own Stage 1 surfaces');
    assert.equal(point2.points.every(point => point.valid), true, 'point2 snaps to its own Stage 1 surfaces');
    assert.ok([...myPoint.points, ...point2.points].every(point => point.visualAnchor
      && point.visualAnchor.y >= point.resolvedPosition.y + 0.15),
    'valid waypoint rings use terrain-aligned surface anchors with clearance');
    assert.ok([...myPoint.points, ...point2.points].every(point => !point.terrainQueryFallback
      && Number.isFinite(point.terrainCorrection)),
    'bounded Rapier queries resolve Stage 1 ground, stair, and raised-cliff surfaces');
    assert.deepEqual(waypointManager.getDiagnostics().crossSystemOwnershipWarnings, [],
      JSON.stringify(waypointManager.getDiagnostics().crossSystemOwnershipWarnings));
    assert.equal(myPoint.displayName, 'myPoint');
    assert.equal(point2.displayName, 'point2');
    const walkingCliffExit = nav.findPath(point2.points[1].resolvedPosition, point2.points[2].resolvedPosition);
    const shortcut = point2.segments[1];
    assert.deepEqual(shortcut.route.selectedDropLinks.length, 1,
      'the elevated-to-ground segment selects a generated downward link');
    assert.ok(shortcut.route.totalDistance < walkingCliffExit.totalDistance * 0.75,
      'the shortcut is substantially shorter than returning down the staircase');
    assert.deepEqual(shortcut.route.traversals.map(traversal => traversal.type), ['WALK', 'DROP', 'WALK']);
    assert.equal(shortcut.route.traversals[1].traversalDirection, 'DOWN');
    assert.equal(nav.isRouteNavigable(shortcut.route), true, 'drop metadata validates only its intentional off-mesh edges');
    assert.equal(point2.segments[0].route.selectedDropLinks.length, 0,
      'Waypoint 1 to the cliff remains an ordinary staircase route');
    assert.equal(point2.segments[2].route.selectedDropLinks.length, 0,
      'the loop closure from lower ground uses the staircase in the upward direction');
    const reverseRoute = nav.findPath(point2.points[2].resolvedPosition, point2.points[1].resolvedPosition,
      { allowDrops: true });
    assert.deepEqual(reverseRoute.selectedDropLinks, [], 'a downward link is never traversed upward');
    assert.equal(nav.isRouteNavigable(reverseRoute), true,
      'the reverse walking route remains validated against the staircase NavMesh');
    const selectedLink = nav.dropLinkById.get(shortcut.route.selectedDropLinks[0]);
    assert.equal(nav.triangles[nav._findTriangle(selectedLink.startPosition)].surfaceType, 'elevated');
    assert.equal(nav.triangles[selectedLink.toTriangle].surfaceType, 'ground');
    assert.ok(selectedLink.dropDistance <= nav.dropLinkConfig.maxDropHeight);
    assert.ok(selectedLink.departurePosition.y > 4, 'the departure point clears the cliff top before descent');
    assert.ok(nav._dropPathClearsBlockers(selectedLink.startPosition,
      selectedLink.departurePosition, selectedLink.landingPosition));
    assert.ok(nav._landingHasClearance(selectedLink.landingPosition, 'ground'));
    assert.ok(shortcut.visualTraversals.some(traversal => traversal.type === 'DROP'),
      'the terrain-aligned visualization retains a distinct drop interval');
    const visualDrop = shortcut.visualTraversals.find(traversal => traversal.type === 'DROP');
    assert.equal(shortcut.visualRoute.slice(visualDrop.startIndex, visualDrop.endIndex + 1).length, 3,
      'the airborne interval is not resampled onto the upper cliff or lower surface');
    assert.ok(point2._arrowRoutes.some(arrow => arrow.traversalType === 'DROP'
      && arrow.traversalDirection === 'DOWN'), 'drop arrows follow the descending route tangent');
    const linkDiagnostics = nav.getDiagnostics();
    assert.equal(linkDiagnostics.generatedDropLinkCount, level.navigationStats.dropLinkCount);
    assert.ok(linkDiagnostics.validDropLinkCount > 0);
    assert.ok(linkDiagnostics.rejectedDropLinkCount > 0);
    assert.equal(linkDiagnostics.dropLinkDebugVisible, false, 'drop debug is hidden by default');
    assert.equal(nav.setDropLinksDebugEnabled(true), true);
    assert.equal(linkDiagnostics.dropLinkDebugVisible, false, 'diagnostics are snapshots');
    assert.ok(nav.dropLinkDebugRoot.children.length >= 2);
    nav.setDropLinksDebugEnabled(false);
    assert.deepEqual(nav.findPath(point(0, 0, 0), point(8, 0, 8), { allowDrops: true }).selectedDropLinks, [],
      'ordinary ground routes remain walking-only');

    const secondMesh = point2.validMarkers;
    const sharedGeometry = secondMesh.geometry;
    const sharedMaterial = secondMesh.material;
    let sharedGeometryDisposed = false;
    let sharedMaterialDisposed = false;
    sharedGeometry.addEventListener('dispose', () => { sharedGeometryDisposed = true; });
    sharedMaterial.addEventListener('dispose', () => { sharedMaterialDisposed = true; });
    const secondSegments = [...point2.segments];
    myPoint.visible = false;
    assert.equal(point2.group.visible, true, 'hiding one system leaves the other visible');
    myPoint.removePoint(2);
    assert.equal(myPoint.count, 2);
    assert.equal(point2.count, 3, 'removing one system point does not change the other system');
    assert.deepEqual(point2.segments, secondSegments, 'removing one system point preserves the other segments');
    myPoint.clear();
    assert.equal(myPoint.count, 0);
    assert.equal(point2.count, 3, 'clearing one system leaves the other route intact');
    myPoint.destroy();
    assert.equal(point2.group.visible, true);
    assert.equal(point2.validMarkers.geometry, sharedGeometry);
    assert.equal(sharedGeometryDisposed, false, 'destroying one owner keeps the shared geometry alive');
    assert.equal(sharedMaterialDisposed, false, 'destroying one owner keeps the shared material alive');
    assert.equal(secondMesh.count, 3);
    point2.destroy();
    waypointManager.dispose();

    assert.equal(nav.debugRoot, null, 'debug geometry starts hidden');
    nav.setDebugEnabled(true);
    const debug = nav.debugRoot;
    assert.ok(debug && scene.children.includes(debug));
    assert.equal(debug.children.length, 2, 'one batched surface and one batched edge mesh');
    nav.setDebugEnabled(true);
    assert.equal(nav.debugRoot, debug, 'repeated enable does not duplicate debug geometry');
    nav.setDebugEnabled(false);
    nav.setDebugEnabled(false);
    assert.equal(nav.debugRoot, null);

    level.clear();
    assert.equal(scene.children.some(object => object.name === 'NavMesh' || object.name === 'NavMesh_Debug'), false);
  }
  level.clear();
});

test('student Drone chase projects the detected Player body point onto Stage 1 NavMesh', async t => {
  const physics = new PhysicsManager();
  await physics.init();
  t.after(() => { physics.world?.free(); physics._eventQueue?.free(); });
  const scene = new THREE.Scene();
  const level = new ChallengeLevel1(scene, physics, new EnvironmentResources());
  level.build();
  physics.step(1 / 60);
  const player = { position: new THREE.Vector3(5, 1.4, 0) };
  const root = new THREE.Group();
  root.position.set(-5, 1.3, 0);
  scene.add(root);
  scene.updateMatrixWorld(true);
  const drone = new DroneController(root, {
    studentCreated: true,
    studentBehavior: { chase: true, capture: false },
    navigationManager: level.navigation,
    engine: { physics, player }, physics,
    config: { movementEnabled: false, navigationEnabled: false },
  });
  t.after(() => { drone.clear(); level.clear(); });
  drone.detection = {
    detectionState: 'DETECTED',
    lastKnownPlayerPosition: player.position.clone(),
    update() {}, dispose() {},
  };

  assert.equal(level.navigation.isPositionNavigable(player.position), false,
    'the Player body height is intentionally outside Stage 1 vertical tolerance');
  assert.equal(level.navigation.findPath(drone.virtualFeetWorld, player.position), null,
    'the unprojected detected Player endpoint reproduces the route rejection');
  drone.update(1 / 10);
  physics.step(1 / 10);

  assert.equal(drone.studentPathfindingSucceeded, true);
  assert.ok(Math.abs(drone.studentResolvedNavigationDestination.y) < 0.01,
    'the Player destination resolves to ground beneath the Player');
  assert.ok(drone.studentRoute.length >= 2, 'chase route is assigned without patrol waypoints');
  assert.ok(drone.studentActualHorizontalVelocity.length() > 0,
    `detected Drone did not move: ${drone.studentMovementSuppressedReason}`);
  assert.equal(drone.studentMovementSuppressedReason, 'none');

  player.position.set(10, 1.4, 0);
  drone.detection.lastKnownPlayerPosition.set(100, 1.4, 0);
  drone.detection.detectionState = 'UNAWARE';
  drone.update(1 / 10);
  drone.update(1 / 10);
  assert.equal(drone.studentMode, 'CHASE', 'temporary visibility loss retains the active engagement');
  assert.ok(drone.studentLostVisibilityElapsed > 0);
  drone.update(90);
  assert.equal(drone.studentMode, 'IDLE', 'persistent visibility loss abandons pursuit after its timeout');
  assert.equal(drone.studentRoute, null);
  assert.equal(drone.studentGiveUpReason, 'player out of sight for timeout');
  const idlePosition = root.getWorldPosition(new THREE.Vector3());
  drone.update(1 / 10);
  const stoppedPosition = root.getWorldPosition(new THREE.Vector3());
  assert.ok(Math.hypot(stoppedPosition.x - idlePosition.x, stoppedPosition.z - idlePosition.z) < 0.15,
    `abandoned pursuit should hold the Drone in place (moved ${idlePosition.distanceTo(stoppedPosition)})`);

  player.position.set(stoppedPosition.x + 51, 1.4, stoppedPosition.z);
  drone.detection.detectionState = 'DETECTED';
  drone.detection.lastKnownPlayerPosition.copy(player.position);
  drone.studentMode = 'CHASE';
  drone.update(1 / 60);
  assert.equal(drone.studentMode, 'IDLE', 'absolute pursuit distance abandons immediately');
  assert.equal(drone.studentGiveUpReason, 'absolute pursuit distance exceeded');

  drone.detection.detectionState = 'DETECTED';
  player.position.set(stoppedPosition.x + 2, 1.4, stoppedPosition.z);
  drone.detection.lastKnownPlayerPosition.copy(player.position);
  drone.studentMode = 'CHASE';
  drone.studentTargetVisible = true;
  drone.studentApproaching = true;
  const beforeHold = root.getWorldPosition(new THREE.Vector3());
  drone.update(1 / 10);
  const afterHold = root.getWorldPosition(new THREE.Vector3());
  assert.equal(drone.studentApproaching, false);
  assert.equal(drone.studentActiveMovementTarget, null);
  assert.equal(drone.studentMovementSuppressedReason, 'within preferred stopping distance');
  assert.ok(Math.hypot(afterHold.x - beforeHold.x, afterHold.z - beforeHold.z) < 0.01,
    `the final movement output must be suppressed inside the preferred distance (moved ${beforeHold.distanceTo(afterHold)})`);

  player.position.set(stoppedPosition.x + 3.5, 1.4, stoppedPosition.z);
  drone.detection.lastKnownPlayerPosition.copy(player.position);
  drone.update(1 / 10);
  assert.equal(drone.studentApproaching, false, 'remain in the hysteresis band without toggling pursuit');
  player.position.set(stoppedPosition.x + 4.2, 1.4, stoppedPosition.z);
  drone.detection.lastKnownPlayerPosition.copy(player.position);
  drone.update(1 / 10);
  assert.equal(drone.studentApproaching, true, 'resume pursuit beyond the configured resume threshold');
});

test('airborne Player tracking keeps a reachable chase route and ignores vertical-only jumps', async t => {
  const physics = new PhysicsManager();
  await physics.init();
  t.after(() => { physics.world?.free(); physics._eventQueue?.free(); });
  const scene = new THREE.Scene();
  const level = new ChallengeLevel1(scene, physics, new EnvironmentResources());
  level.build();
  physics.step(1 / 60);
  const player = { position: new THREE.Vector3(5, 2.2, 0), isGrounded: () => false };
  const root = new THREE.Group();
  root.position.set(-5, 1.3, 0);
  scene.add(root);
  scene.updateMatrixWorld(true);
  const drone = new DroneController(root, {
    studentCreated: true,
    studentBehavior: { chase: true, capture: false, chaseSpeed: 2 },
    navigationManager: level.navigation,
    engine: { physics, player }, physics,
    config: { movementEnabled: true, navigationEnabled: false },
  });
  t.after(() => { drone.clear(); level.clear(); });
  drone.detection = {
    detectionState: 'DETECTED',
    lastKnownPlayerPosition: player.position.clone(),
    update() {}, dispose() {},
  };

  const dt = 1 / 60;
  for (let frame = 0; frame < 120; frame++) {
    player.position.y = frame % 2 ? 2.2 : 3.0;
    physics.step(dt);
    drone.update(dt);
  }
  const route = drone.studentRoute;
  assert.ok(route?.length >= 2, 'airborne Player projection should produce a reachable chase route');
  assert.equal(drone.studentMode, 'CHASE');
  assert.equal(drone.studentPlayerNavigationDiagnostics.airborne, true);
  assert.ok(Math.abs(drone.studentPlayerNavigationDiagnostics.trackingPosition[1] - player.position.y) < 1e-6,
    'tracking retains the actual three-dimensional Player position');
  assert.ok(Math.abs(drone.studentResolvedNavigationDestination.y) < 0.01,
    'pathfinding uses the physical ground beneath the jumping Player');
  assert.ok(Math.hypot(drone.root.position.x + 5, drone.root.position.z) > 0.1,
    'the Drone continues horizontal pursuit while the Player jumps vertically');

  drone._resolvePlayerNavigationSurface = () => ({
    point: null, surface: null, reason: 'forced temporary projection miss',
  });
  for (let frame = 0; frame < 20; frame++) {
    physics.step(dt);
    drone.update(dt);
  }
  assert.equal(drone.studentRoute, route, 'a temporary projection failure preserves the existing valid route');
  assert.equal(drone.studentPlayerNavigationDiagnostics.routePreserved, true);
  assert.equal(drone.studentMode, 'CHASE', 'a failed airborne projection alone does not abandon pursuit');
});

test('student chase selects a valid downward link and does not replan during descent', async t => {
  const physics = new PhysicsManager();
  await physics.init();
  t.after(() => { physics.world?.free(); physics._eventQueue?.free(); });
  const scene = new THREE.Scene();
  const level = new ChallengeLevel1(scene, physics, new EnvironmentResources());
  level.build();
  const player = {
    position: new THREE.Vector3(47.07, 2.5, -25.06),
    isGrounded: () => false,
  };
  const root = new THREE.Group();
  root.name = 'StudentDroneA';
  root.position.set(23.71, 5.1, -18.69);
  scene.add(root);
  scene.updateMatrixWorld(true);
  const drone = new DroneController(root, {
    studentCreated: true,
    studentBehavior: { chase: true, capture: false, chaseSpeed: 4, range: 10 },
    navigationManager: level.navigation,
    engine: { physics, player }, physics,
    config: { hoverHeight: 1.1, collisionRadius: 0.45, groundDetectionRadius: 0.25,
      navigationEnabled: false },
  });
  t.after(() => { drone.clear(); level.clear(); });
  let chaseTargetVisible = true;
  drone.detection = {
    get detectionState() { return chaseTargetVisible ? 'DETECTED' : 'NONE'; },
    lastKnownPlayerPosition: player.position.clone(),
    checkTargetVisibility() { return chaseTargetVisible; },
    update() {}, dispose() {},
  };
  const dt = 1 / 60;
  let selectedDrop = false;
  let sawDescent = false;
  let maximumDownwardSpeed = 0;
  const measuredFreeFallVelocities = [];
  const measuredFreeFallAccelerations = [];
  let previousRootY = root.getWorldPosition(new THREE.Vector3()).y;
  let previousMeasuredVelocity = 0;
  let completedDrop = false;
  let forcedVisibilityLoss = false;
  let chaseTargetReplaced = false;
  let framesAfterChaseRetarget = 0;
  let airborneGroundProjectionObserved = false;
  const lostSightSearchPoint = new THREE.Vector3(23.57, 0.95, 10.16);
  for (let frame = 0; frame < 1800 && !completedDrop; frame++) {
    physics.step(dt);
    drone.update(dt);
    airborneGroundProjectionObserved ||= Math.abs(drone.studentResolvedNavigationDestination?.y ?? 100) < 0.01;
    if (drone.studentDropDiagnostics.traversalPhase === 'DESCEND' && !chaseTargetReplaced) {
      player.position.copy(lostSightSearchPoint);
      drone.detection.lastKnownPlayerPosition.copy(lostSightSearchPoint);
      chaseTargetReplaced = true;
    }
    if (chaseTargetReplaced && !forcedVisibilityLoss) {
      framesAfterChaseRetarget++;
      if (framesAfterChaseRetarget >= 24) {
        chaseTargetVisible = false;
        forcedVisibilityLoss = true;
      }
    }
    const rootY = root.getWorldPosition(new THREE.Vector3()).y;
    const measuredVelocity = (rootY - previousRootY) / dt;
    const measuredAcceleration = (measuredVelocity - previousMeasuredVelocity) / dt;
    previousRootY = rootY;
    previousMeasuredVelocity = measuredVelocity;
    selectedDrop ||= drone.studentRoute?.traversals?.some(item => item.type === 'DROP') ?? false;
    sawDescent ||= drone.studentDropDiagnostics.traversalPhase === 'DESCEND';
    maximumDownwardSpeed = Math.max(maximumDownwardSpeed, -measuredVelocity);
    if (drone.studentDropDiagnostics.traversalPhase === 'DESCEND' && frame % 6 === 0) {
      measuredFreeFallVelocities.push(-measuredVelocity);
      measuredFreeFallAccelerations.push(-measuredAcceleration);
    }
    completedDrop ||= drone.studentDropDiagnostics.traversalCompletionReason === 'validated landing surface reached';
  }
  assert.equal(drone.studentPlayerNavigationDiagnostics.airborne, true,
    'the Player remains airborne while its lower physical surface is projected');
  assert.equal(airborneGroundProjectionObserved, true,
    'the airborne Player target resolves to the physical ground below, not the body height');
  assert.equal(selectedDrop, true, 'chase pathfinding must include a validated downward link');
  assert.equal(sawDescent, true, 'chase must execute the selected drop traversal');
  assert.ok(maximumDownwardSpeed > 1, `gravity did not accelerate the drop: max speed=${maximumDownwardSpeed}`);
  assert.ok(measuredFreeFallVelocities.length >= 2
    && measuredFreeFallVelocities.at(-1) > measuredFreeFallVelocities[0],
  `actual root did not accelerate downward during free fall: ${measuredFreeFallVelocities}`);
  assert.ok(measuredFreeFallAccelerations.some(acceleration => acceleration > 6 && acceleration < 13),
    `measured root acceleration did not approximate configured gravity: ${measuredFreeFallAccelerations}`);
  assert.equal(completedDrop, true, `chase did not finish its drop: ${drone.studentDropDiagnostics.traversalPhase} ${drone.studentDropDiagnostics.traversalCompletionReason}`);
  assert.ok(Math.abs(drone.virtualFeetWorld.y) < 0.2,
    `Drone did not stabilize at the lower hover surface: ${drone.virtualFeetWorld.y}`);
  assert.equal(forcedVisibilityLoss, true, 'visibility must be lost during the deliberate descent');
  assert.equal(drone.studentMode, 'CHASE', 'falling and landing must preserve behavioral chase intent');
  assert.ok(drone.studentLostVisibilityElapsed > 0,
    'drop completion must not reset the existing lost-visibility persistence timer');
  assert.equal(drone.studentChaseTerminationReason, null,
    'temporary visibility loss during a short drop must not terminate pursuit');
  for (let frame = 0; frame < 90 && drone.studentPostLandingRouteRefreshResult === 'pending'; frame++) {
    physics.step(dt);
    drone.update(dt);
  }
  assert.equal(drone.studentPostLandingRouteRefreshResult, 'succeeded',
    `post-landing chase route did not refresh from its retained destination: ${drone.studentPlayerProjectionFailureReason}`);
  assert.ok(drone.studentRoute?.length, 'hidden Player pursuit must retain a route to the last valid destination');
  const lowerPosition = root.getWorldPosition(new THREE.Vector3());
  for (let frame = 0; frame < 30; frame++) {
    physics.step(dt);
    drone.update(dt);
  }
  const resumedPosition = root.getWorldPosition(new THREE.Vector3());
  assert.ok(Math.hypot(resumedPosition.x - lowerPosition.x, resumedPosition.z - lowerPosition.z) > 0.1,
    'chase must move toward the retained destination after landing while the Player is hidden');
});

test('default student wander uses a fixed NavMesh origin and stays inside its range', async t => {
  const physics = new PhysicsManager();
  await physics.init();
  t.after(() => { physics.world?.free(); physics._eventQueue?.free(); });
  const scene = new THREE.Scene();
  const level = new ChallengeLevel1(scene, physics, new EnvironmentResources());
  level.build();
  const player = { position: new THREE.Vector3(100, 1.4, 100) };
  const root = new THREE.Group();
  root.position.set(0, 1.3, 0);
  scene.add(root);
  scene.updateMatrixWorld(true);
  const drone = new DroneController(root, {
    studentCreated: true,
    studentBehavior: { chase: false, capture: false, range: 10 },
    navigationManager: level.navigation,
    engine: { physics, player }, physics,
    config: { movementEnabled: false, navigationEnabled: false },
  });
  t.after(() => { drone.clear(); level.clear(); });
  drone.setStudentWanderOrigin(new THREE.Vector3(0, 0, 0));
  const origin = drone.studentWanderOrigin.clone();
  for (let i = 0; i < 1800; i++) {
    drone.update(1 / 60);
    physics.step(1 / 60);
  }
  const position = root.getWorldPosition(new THREE.Vector3());
  const distance = Math.hypot(position.x - origin.x, position.z - origin.z);
  assert.ok(distance <= 10.05, `wandered outside range: ${distance}`);
  assert.ok(Math.hypot(position.x - origin.x, position.z - origin.z) > 0.1,
    'WANDER did not select and follow any destination during the observation interval');
  assert.deepEqual(drone.studentWanderOrigin.toArray(), origin.toArray(), 'wander origin must remain fixed');
});

test('student waypoint traversal follows the supplied Stage 1 route through its directed drop link', async t => {
  const physics = new PhysicsManager();
  await physics.init();
  t.after(() => { physics.world?.free(); physics._eventQueue?.free(); });
  const scene = new THREE.Scene();
  const level = new ChallengeLevel1(scene, physics, new EnvironmentResources());
  level.build();
  const point = (x, y, z) => new THREE.Vector3(x, y, z);
  const player = { position: point(100, 1.4, 100) };
  const waypointManager = new WaypointManager({ sceneManager: { scene }, physics, level, player });
  const waypoints = waypointManager.createSystem();
  waypoints.loop = true;
  waypoints.addPoint(23.57, 0.95, 10.16);
  waypoints.addPoint(23.71, 4.95, -18.69);
  waypoints.addPoint(47.07, 0.95, -25.06);
  const dropRoute = level.navigation.findPath(waypoints.points[1].resolvedPosition,
    waypoints.points[2].resolvedPosition, { allowDrops: true });
  assert.equal(dropRoute.traversals.some(item => item.type === 'DROP'), true);

  const root = new THREE.Group();
  root.name = 'StudentDroneA';
  root.position.copy(waypoints.points[1].resolvedPosition);
  root.position.y += 1.1;
  scene.add(root);
  scene.updateMatrixWorld(true);
  const drone = new DroneController(root, {
    studentCreated: true,
    studentBehavior: { chase: false, capture: false, patrolSpeed: 2, range: 10 },
    navigationManager: level.navigation,
    engine: { physics, player }, physics,
    config: { hoverHeight: 1.1, collisionRadius: 0.45, groundDetectionRadius: 0.25,
      navigationEnabled: false },
  });
  t.after(() => { drone.clear(); waypointManager.dispose(); level.clear(); });
  drone.followStudentWaypoint(waypoints);
  drone.studentWaypointIndex = 1;
  let sawDropSelected = false;
  let sawClearEdge = false;
  let sawDescent = false;
  let sawStabilize = false;
  let sawDropComplete = false;
  const dt = 1 / 60;
  for (let frame = 0; frame < 2400 && !sawDropComplete; frame++) {
    physics.step(dt);
    drone.update(dt);
    sawDropSelected ||= drone.studentDropDiagnostics.currentRouteDropLinkCount > 0;
    sawClearEdge ||= drone.studentDropDiagnostics.traversalPhase === 'CLEAR_EDGE';
    sawDescent ||= drone.studentDropDiagnostics.traversalPhase === 'DESCEND';
    sawStabilize ||= drone.studentDropDiagnostics.traversalPhase === 'STABILIZE';
    sawDropComplete ||= drone.studentWaypointLastCompletedIndex === 2;
  }

  assert.equal(sawDropSelected, true, 'the controller must retain the WaypointSystem drop metadata');
  assert.equal(sawClearEdge, true, 'the collider must clear the edge before descending');
  assert.equal(sawDescent, true, 'the controlled drop phase must run');
  assert.equal(sawStabilize, true, 'the landing must stabilize before route advancement');
  assert.equal(sawDropComplete, true, `Waypoint 3 was not completed: phase=${drone.studentDropDiagnostics.traversalPhase} reason=${drone.studentDropDiagnostics.traversalCompletionReason} position=${drone.virtualFeetWorld.toArray()}`);
  assert.ok(Math.hypot(drone.virtualFeetWorld.x - waypoints.points[2].resolvedPosition.x,
    drone.virtualFeetWorld.z - waypoints.points[2].resolvedPosition.z) < 0.5);
});

test('Stage 1 cliff free fall follows measured gravity at 30, 60, and 100 FPS', async t => {
  for (const fps of [30, 60, 100]) {
    const physics = new PhysicsManager();
    await physics.init();
    const scene = new THREE.Scene();
    const level = new ChallengeLevel1(scene, physics, new EnvironmentResources());
    level.build();
    const player = { position: new THREE.Vector3(47.07, 2.5, -25.06), isGrounded: () => false };
    const root = new THREE.Group();
    root.name = `Stage1Drop${fps}`;
    root.position.set(23.71, 5.1, -18.69);
    scene.add(root);
    scene.updateMatrixWorld(true);
    const drone = new DroneController(root, {
      droneId: `Stage1Drop${fps}`,
      studentCreated: true,
      studentBehavior: { chase: true, capture: false, chaseSpeed: 4 },
      navigationManager: level.navigation,
      engine: { physics, player }, physics,
      config: { hoverHeight: 1.1, collisionRadius: 0.45, groundDetectionRadius: 0.25,
        navigationEnabled: false },
    });
    t.after(() => { drone.clear(); level.clear(); physics.world?.free(); physics._eventQueue?.free(); });
    drone.detection = {
      detectionState: 'DETECTED',
      lastKnownPlayerPosition: new THREE.Vector3(47.07, 2.5, -25.06),
      update() {}, dispose() {},
    };
    const dt = 1 / fps;
    let lastRootY = root.getWorldPosition(new THREE.Vector3()).y;
    let lastVelocity = 0;
    const falling = [];
    let completed = false;
    for (let frame = 0; frame < fps * 15 && !completed; frame++) {
      physics.step(dt);
      drone.update(dt);
      const rootY = root.getWorldPosition(new THREE.Vector3()).y;
      const velocity = (rootY - lastRootY) / dt;
      const acceleration = (velocity - lastVelocity) / dt;
      if (drone.verticalState === 'FALLING') falling.push({ velocity, acceleration });
      lastRootY = rootY;
      lastVelocity = velocity;
      completed = drone.studentDropDiagnostics.traversalCompletionReason
        === 'validated landing surface reached';
    }
    assert.ok(falling.length > 2, `${fps} FPS did not produce observable free fall`);
    assert.ok(-falling.at(-1).velocity > -falling[0].velocity,
      `${fps} FPS root velocity did not accelerate downward`);
    assert.ok(falling.some(sample => -sample.acceleration > 6 && -sample.acceleration < 14),
      `${fps} FPS measured acceleration did not approximate 9.81 m/s²`);
    assert.equal(completed, true, `${fps} FPS cliff traversal did not resume navigation: phase=${drone.studentDropDiagnostics.traversalPhase}, reason=${drone.studentDropDiagnostics.traversalCompletionReason}`);
    for (let frame = 0; frame < 30 && drone.studentPostLandingRouteRefreshResult === 'pending'; frame++) {
      physics.step(dt);
      drone.update(dt);
    }
    assert.equal(drone.studentPostLandingRouteRefreshResult, 'succeeded',
      `${fps} FPS visible chase did not refresh its route after landing`);
    assert.equal(drone.studentMode, 'CHASE', `${fps} FPS landing must preserve chase intent`);
  }
});

test('200-unit stationary Drone fall tracks a physics-enabled cube at 30, 60, and 100 FPS', async t => {
  for (const fps of [30, 60, 100]) {
    const physics = new PhysicsManager();
    await physics.init();
    const scene = new THREE.Scene();
    const level = new ChallengeLevel1(scene, physics, new EnvironmentResources());
    level.build();
    const spawn = new THREE.Vector3(-25.47, 200, -14.54);
    const root = new THREE.Group();
    root.position.copy(spawn);
    scene.add(root);
    const drone = new DroneController(root, {
      studentCreated: true,
      studentBehavior: { chase: false, attack: false, capture: false, range: 0,
        patrolSpeed: 0, chaseSpeed: 0 },
      navigationManager: level.navigation,
      engine: { physics, player: null }, physics,
      config: { movementEnabled: false, navigationEnabled: false, hoverHeight: 1.1 },
    });
    const cubeMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
    cubeMesh.position.set(spawn.x + 3, spawn.y, spawn.z);
    scene.add(cubeMesh);
    const cube = physics.addDynamic(cubeMesh,
      physics.RAPIER.ColliderDesc.cuboid(0.5, 0.5, 0.5),
      { linearDamping: 0.05, angularDamping: 0.05 });
    t.after(() => {
      drone.clear(); level.clear(); physics.removeDynamic(cube.id);
      cubeMesh.geometry.dispose(); cubeMesh.material.dispose();
      physics.world?.free(); physics._eventQueue?.free();
    });

    const sampleTimes = [0.5, 1, 2, 3, 4, 5];
    const measured = [];
    let previousDroneY = root.position.y;
    let previousDroneVelocity = 0;
    let elapsed = 0;
    const dt = 1 / fps;
    for (let frame = 0; frame < fps * 5; frame++) {
      physics.step(dt);
      drone.update(dt);
      elapsed += dt;
      const droneY = root.getWorldPosition(new THREE.Vector3()).y;
      const droneVelocity = (droneY - previousDroneY) / dt;
      previousDroneY = droneY;
      previousDroneVelocity = droneVelocity;
      for (const time of sampleTimes) {
        if (!measured.some(sample => sample.time === time) && elapsed + 1e-7 >= time) {
          const cubePosition = cube.body.translation();
          const cubeVelocity = cube.body.linvel().y;
          measured.push({ time,
            droneDistance: 200 - droneY,
            cubeDistance: 200 - cubePosition.y,
            droneDownwardSpeed: -droneVelocity,
            cubeDownwardSpeed: -cubeVelocity,
          });
        }
      }
    }
    assert.equal(measured.length, sampleTimes.length);
    assert.ok(measured.at(-1).droneDownwardSpeed > 25,
      `${fps} FPS Drone still appears capped: ${JSON.stringify(measured.at(-1))}`);
    for (const sample of measured) {
      const displacementDifference = Math.abs(sample.droneDistance - sample.cubeDistance);
      assert.ok(displacementDifference <= Math.max(0.5, sample.cubeDistance * 0.16),
        `${fps} FPS at ${sample.time}s Drone/cube displacement diverged: ${JSON.stringify(sample)}`);
      assert.ok(Math.abs(sample.droneDownwardSpeed - sample.cubeDownwardSpeed)
        <= Math.max(0.75, sample.cubeDownwardSpeed * 0.16),
      `${fps} FPS at ${sample.time}s Drone/cube velocity diverged: ${JSON.stringify(sample)}`);
    }
    assert.ok(previousDroneVelocity < 0, `${fps} FPS Drone should be falling at 5s`);
  }
});

test('student Drone smoothly descends the actual Stage 1 staircase on a walking-only route', async t => {
  const physics = new PhysicsManager();
  await physics.init();
  t.after(() => { physics.world?.free(); physics._eventQueue?.free(); });
  const scene = new THREE.Scene();
  const level = new ChallengeLevel1(scene, physics, new EnvironmentResources());
  level.build();
  const start = new THREE.Vector3(23.71, 4, -18.69);
  const destination = new THREE.Vector3(23.57, 0, 10.16);
  const route = level.navigation.findPath(start, destination, { allowDrops: false });
  assert.ok(route?.length >= 2);
  assert.equal(route.traversals.some(item => item.type === 'DROP'), false);
  const root = new THREE.Group();
  root.position.copy(start);
  root.position.y += 1.1;
  scene.add(root);
  scene.updateMatrixWorld(true);
  const player = { position: new THREE.Vector3(100, 1.4, 100) };
  const drone = new DroneController(root, {
    studentCreated: true,
    studentBehavior: { chase: false, capture: false, patrolSpeed: 2 },
    navigationManager: level.navigation,
    engine: { physics, player }, physics,
    config: { hoverHeight: 1.1, collisionRadius: 0.45, groundDetectionRadius: 0.25,
      navigationEnabled: false },
  });
  t.after(() => { drone.clear(); level.clear(); });
  let routeIndex = 1;
  let maximumVerticalFrameChange = 0;
  const dt = 1 / 60;
  for (let frame = 0; frame < 3000 && routeIndex < route.length; frame++) {
    physics.step(dt);
    const target = route[routeIndex];
    const delta = target.clone().sub(drone.virtualFeetWorld);
    delta.y = 0;
    const distance = delta.length();
    if (distance < 0.15) {
      routeIndex++;
      continue;
    }
    const previousY = drone.virtualFeetWorld.y;
    const step = Math.min(distance, 2 * dt);
    drone._applyPosition(drone.virtualFeetWorld.clone().addScaledVector(delta.normalize(), step), dt);
    maximumVerticalFrameChange = Math.max(maximumVerticalFrameChange,
      Math.abs(drone.virtualFeetWorld.y - previousY));
  }
  assert.equal(routeIndex, route.length, `walking route stopped at ${routeIndex}/${route.length}, z=${drone.virtualFeetWorld.z}`);
  assert.ok(Math.hypot(drone.virtualFeetWorld.x - destination.x,
    drone.virtualFeetWorld.z - destination.z) < 0.4);
  assert.ok(Math.abs(drone.virtualFeetWorld.y) < 0.2,
    `Drone did not return to lower ground: y=${drone.virtualFeetWorld.y}`);
  assert.ok(maximumVerticalFrameChange < 0.2,
    `stair descent made an abrupt vertical change: ${maximumVerticalFrameChange}`);
});

test('student Drone waypoint loop keeps vertical support through both Stage 1 stair directions', async t => {
  const physics = new PhysicsManager();
  await physics.init();
  const scene = new THREE.Scene();
  const level = new ChallengeLevel1(scene, physics, new EnvironmentResources());
  const waypointManager = new WaypointManager({ sceneManager: { scene }, physics, level,
    player: { position: new THREE.Vector3(100, 1, 100) } });
  t.after(() => {
    waypointManager.dispose(); level.clear(); physics.world?.free(); physics._eventQueue?.free();
  });
  level.build();
  const waypoints = waypointManager.createSystem();
  waypoints.loop = true;
  waypoints.addPoint(23.57, 0.95, 10.16);
  waypoints.addPoint(23.71, 4.95, -18.69);
  const root = new THREE.Group();
  root.position.copy(waypoints.points[0].resolvedPosition);
  root.position.y += 1.1;
  scene.add(root);
  scene.updateMatrixWorld(true);
  const drone = new DroneController(root, {
    studentCreated: true,
    studentBehavior: { chase: false, capture: false, patrolSpeed: 2 },
    navigationManager: level.navigation,
    engine: { physics, player: { position: new THREE.Vector3(100, 1, 100) } },
    physics,
    config: { hoverHeight: 1.1, collisionRadius: 0.45, groundDetectionRadius: 0.25,
      navigationEnabled: false },
  });
  t.after(() => drone.clear());
  drone.followStudentWaypoint(waypoints);
  let lastWaypointIndex = drone.studentWaypointIndex;
  let completedDestinations = 0;
  let minimumFeetHeight = drone.virtualFeetWorld.y;
  let maximumVerticalFrameChange = 0;
  let fallingFrames = 0;
  const hoverClearance = [];
  const dt = 1 / 60;
  for (let frame = 0; frame < 2400 && completedDestinations < 3; frame++) {
    physics.step(dt);
    const previousFeetY = drone.virtualFeetWorld.y;
    drone.update(dt);
    minimumFeetHeight = Math.min(minimumFeetHeight, drone.virtualFeetWorld.y);
    maximumVerticalFrameChange = Math.max(maximumVerticalFrameChange,
      Math.abs(drone.virtualFeetWorld.y - previousFeetY));
    if (drone.verticalState === 'FALLING') fallingFrames++;
    const support = drone._queryGround(drone.virtualFeetWorld.x, drone.virtualFeetWorld.z,
      drone.virtualFeetWorld.y, 0.5, 0.5);
    if (support && drone.virtualFeetWorld.z >= -16 && drone.virtualFeetWorld.z <= 4) {
      hoverClearance.push(root.position.y - support.elevation);
    }
    if (drone.studentWaypointIndex !== lastWaypointIndex) {
      completedDestinations++;
      lastWaypointIndex = drone.studentWaypointIndex;
    }
  }
  assert.ok(completedDestinations >= 3,
    `loop did not traverse both stair directions: index=${drone.studentWaypointIndex}, position=${drone.virtualFeetWorld.toArray()}`);
  assert.ok(minimumFeetHeight >= -0.05,
    `Drone lost vertical support below the lower landing: y=${minimumFeetHeight}`);
  assert.ok(maximumVerticalFrameChange < 0.03,
    `stair-following vertical movement should be continuous: max frame change=${maximumVerticalFrameChange}`);
  assert.ok(fallingFrames < 20,
    `supported stair transitions should not repeatedly enter FALLING: frames=${fallingFrames}`);
  assert.ok(hoverClearance.length > 10);
  assert.ok(Math.min(...hoverClearance) > 0.65 && Math.max(...hoverClearance) < 1.4,
    `hover clearance should remain safe and bounded: ${Math.min(...hoverClearance)}–${Math.max(...hoverClearance)}`);
  assert.ok(Math.abs(drone.virtualFeetWorld.y - waypoints.points[0].resolvedPosition.y) < 0.15,
    `Drone did not return to the lower waypoint: y=${drone.virtualFeetWorld.y}`);
});

test('active chase turns toward the tracked Player at zero speed, independent of approach routes', async t => {
  const physics = new PhysicsManager();
  await physics.init();
  const scene = new THREE.Scene();
  const level = new ChallengeLevel1(scene, physics, new EnvironmentResources());
  level.build();
  physics.step(1 / 60);
  const player = {
    position: new THREE.Vector3(0, 1.4, -4.5),
    isGrounded: () => true,
  };
  const root = new THREE.Group();
  root.position.set(0, 1.1, 0);
  scene.add(root);
  scene.updateMatrixWorld(true);
  const visibilityChecks = [];
  let detectionState = 'DETECTED';
  const characterCollisionSystem = {
    register() { return null; },
    setTarget() {},
    getApproachDestination() { return new THREE.Vector3(0, 0, 4); },
  };
  const drone = new DroneController(root, {
    studentCreated: true,
    studentBehavior: { chase: true, capture: false, chaseSpeed: 0 },
    navigationManager: level.navigation,
    engine: { physics, player, characterCollisionSystem },
    physics,
    config: { navigationEnabled: false, hoverHeight: 1.1 },
  });
  drone.detection = {
    get detectionState() { return detectionState; },
    lastKnownPlayerPosition: player.position.clone(),
    update() {
      if (detectionState === 'DETECTED') this.lastKnownPlayerPosition.copy(player.position);
    },
    checkTargetVisibility(options) {
      visibilityChecks.push(options);
      this.lastKnownPlayerPosition.copy(player.position);
      return true;
    },
    dispose() {},
  };
  t.after(() => { drone.clear(); level.clear(); physics.world?.free(); physics._eventQueue?.free(); });

  const start = root.getWorldPosition(new THREE.Vector3());
  drone.update(0.2);
  physics.step(0.2);
  detectionState = 'UNAWARE';
  drone.update(0.2);
  physics.step(0.2);

  assert.equal(drone.studentMode, 'CHASE');
  assert.equal(drone.studentTargetVisible, true);
  assert.ok(visibilityChecks.some(options => options.horizontalFOV === 360),
    'active pursuit should use omnidirectional horizontal visibility');
  assert.ok(drone.studentResolvedNavigationDestination?.z > 0,
    'the test approach route should point away from the Player');
  assert.equal(drone.studentCurrentSpeed, 0);

  const assertFacingPlayer = () => {
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(root.quaternion);
    const toPlayer = player.position.clone().sub(root.getWorldPosition(new THREE.Vector3()));
    toPlayer.y = 0;
    toPlayer.normalize();
    assert.ok(forward.dot(toPlayer) > 0.9,
      `Drone facing ${forward.toArray()} does not track Player direction ${toPlayer.toArray()}`);
  };
  assertFacingPlayer();

  player.position.set(0, 1.4, -2);
  drone.update(0.2);
  physics.step(0.2);
  assert.equal(drone.studentApproaching, false, 'the Drone should hold inside its 3-unit preferred distance');
  assertFacingPlayer();

  player.position.set(0, 1.4, -4.5);
  drone.update(0.2);
  physics.step(0.2);
  assert.equal(drone.studentApproaching, true, 'the Drone should resume pursuit beyond 4 units');
  assert.equal(drone.studentMode, 'CHASE', 'zero chase speed must not terminate active pursuit');
  assert.ok(Math.hypot(root.position.x - start.x, root.position.z - start.z) < 0.05,
    'zero chase speed should keep the Drone stationary');
  assertFacingPlayer();

  level.navigation.findPath = () => null;
  drone.studentRoute = null;
  drone.studentLastDestination = null;
  drone.studentRouteElapsed = Infinity;
  drone.update(0.2);
  physics.step(0.2);
  assert.equal(drone.studentMode, 'CHASE', 'route failure must not clear the active target');
  assert.equal(drone.studentTrackingUnreachable, true);
  assertFacingPlayer();
});

test('a moving chaser faces its resolved travel direction on an alternative approach route', async t => {
  const physics = new PhysicsManager();
  await physics.init();
  const scene = new THREE.Scene();
  const level = new ChallengeLevel1(scene, physics, new EnvironmentResources());
  level.build();
  const player = { position: new THREE.Vector3(0, 1.4, -4.5), isGrounded: () => true };
  const root = new THREE.Group();
  root.position.set(0, 1.1, 0);
  scene.add(root);
  scene.updateMatrixWorld(true);
  const characterCollisionSystem = {
    register() { return null; },
    setTarget() {},
    getApproachDestination() { return new THREE.Vector3(0, 0, 4); },
  };
  const drone = new DroneController(root, {
    studentCreated: true,
    studentBehavior: { chase: true, capture: false, chaseSpeed: 2 },
    navigationManager: level.navigation,
    engine: { physics, player, characterCollisionSystem },
    physics,
    config: { navigationEnabled: false, hoverHeight: 1.1 },
  });
  drone.detection = {
    detectionState: 'DETECTED',
    lastKnownPlayerPosition: player.position.clone(),
    update() {},
    checkTargetVisibility() { return true; },
    dispose() {},
  };
  t.after(() => { drone.clear(); level.clear(); physics.world?.free(); physics._eventQueue?.free(); });

  let sawTravel = false;
  const dt = 1 / 60;
  for (let frame = 0; frame < 30; frame++) {
    physics.step(dt);
    drone.update(dt);
    const velocity = drone.studentActualHorizontalVelocity;
    if (velocity.length() < 0.2) continue;
    sawTravel = true;
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(root.quaternion);
    forward.y = 0;
    forward.normalize();
    const travel = new THREE.Vector3(velocity.x, 0, velocity.y).normalize();
    const toPlayer = player.position.clone().sub(root.getWorldPosition(new THREE.Vector3()));
    toPlayer.y = 0;
    toPlayer.normalize();
    assert.ok(forward.dot(travel) > 0.9,
      `moving Drone should face travel ${travel.toArray()}, facing ${forward.toArray()}`);
    assert.ok(forward.dot(toPlayer) < 0,
      'the test approach is away from the Player, so movement facing must not turn back toward the Player');
  }
  assert.equal(sawTravel, true, 'the Drone should move along the alternative route');
  assert.ok(root.position.z > 0.3);
});

test('chase facing maps resolved X/Z velocity correctly across all eight directions', async t => {
  const physics = new PhysicsManager();
  await physics.init();
  const scene = new THREE.Scene();
  const level = new ChallengeLevel1(scene, physics, new EnvironmentResources());
  level.build();
  const player = { position: new THREE.Vector3(0, 1.4, -4.5), isGrounded: () => true };
  const root = new THREE.Group();
  root.position.set(0, 1.1, 0);
  scene.add(root);
  scene.updateMatrixWorld(true);
  const characterCollisionSystem = {
    register() { return null; },
    setTarget() {},
    getApproachDestination() { return new THREE.Vector3(4, 0, 4); },
  };
  const drone = new DroneController(root, {
    studentCreated: true,
    studentBehavior: { chase: true, capture: false, chaseSpeed: 2 },
    navigationManager: level.navigation,
    engine: { physics, player, characterCollisionSystem },
    physics,
    config: { navigationEnabled: false, hoverHeight: 1.1 },
  });
  drone.detection = {
    detectionState: 'DETECTED',
    lastKnownPlayerPosition: player.position.clone(),
    update() {},
    checkTargetVisibility() { return true; },
    dispose() {},
  };
  t.after(() => { drone.clear(); level.clear(); physics.world?.free(); physics._eventQueue?.free(); });

  const directions = [
    [1, 0], [-1, 0], [0, 1], [0, -1],
    [1, 1], [1, -1], [-1, 1], [-1, -1],
  ];
  const dt = 1 / 60;
  for (const [x, z] of directions) {
    root.quaternion.identity();
    root.updateMatrixWorld(true);
    drone.studentActualHorizontalVelocity.set(x, z);
    for (let frame = 0; frame < 120; frame++) {
      drone._faceChaseMovement(player.position, root.position, dt);
    }
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(root.quaternion).setY(0).normalize();
    const travel = new THREE.Vector3(x, 0, z).normalize();
    assert.ok(forward.dot(travel) > 0.99,
      `world forward ${forward.toArray()} did not align with X/Z travel ${travel.toArray()}`);
  }

  drone.studentActualHorizontalVelocity.set(0, 0);
  root.quaternion.identity();
  player.position.set(-3, 1.4, 0);
  drone.studentTargetVisible = true;
  for (let frame = 0; frame < 36; frame++) {
    drone._faceChaseMovement(player.position, root.position, dt);
  }
  const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(root.quaternion).setY(0).normalize();
  const toPlayer = player.position.clone().sub(root.position).setY(0).normalize();
  assert.ok(forward.dot(toPlayer) > 0.99, 'stationary chase facing should still track the Player');
});

test('single-chaser pursuit stops at preferred distance and refreshes after the Player reverses direction', async t => {
  const physics = new PhysicsManager();
  await physics.init();
  const scene = new THREE.Scene();
  const level = new ChallengeLevel1(scene, physics, new EnvironmentResources());
  level.build();
  const player = { position: new THREE.Vector3(5, 1.4, 0), isGrounded: () => true };
  const root = new THREE.Group();
  root.position.set(-5, 1.1, 0);
  scene.add(root);
  scene.updateMatrixWorld(true);
  const drone = new DroneController(root, {
    studentCreated: true,
    studentBehavior: { chase: true, capture: false, chaseSpeed: 2 },
    navigationManager: level.navigation,
    engine: { physics, player },
    physics,
    config: { navigationEnabled: false, hoverHeight: 1.1 },
  });
  drone.detection = {
    detectionState: 'DETECTED',
    lastKnownPlayerPosition: player.position.clone(),
    update() {},
    checkTargetVisibility() {
      this.lastKnownPlayerPosition.copy(player.position);
      return true;
    },
    dispose() {},
  };
  t.after(() => { drone.clear(); level.clear(); physics.world?.free(); physics._eventQueue?.free(); });

  const dt = 1 / 60;
  let sawMovement = false;
  for (let frame = 0; frame < 360; frame++) {
    physics.characterCollisionSystem.beginFrame();
    physics.step(dt);
    drone.update(dt);
    const velocity = drone.studentActualHorizontalVelocity;
    if (frame > 20 && velocity.length() > 0.2) {
      sawMovement = true;
      const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(root.quaternion);
      const travel = new THREE.Vector3(velocity.x, 0, velocity.y).normalize();
      assert.ok(forward.dot(travel) > 0.85,
        `Drone should face its resolved path direction (${forward.toArray()} vs ${travel.toArray()})`);
    }
  }
  assert.equal(sawMovement, true);
  const stoppedPosition = root.getWorldPosition(new THREE.Vector3());
  const stoppedDistance = Math.hypot(player.position.x - stoppedPosition.x, player.position.z - stoppedPosition.z);
  assert.equal(drone.studentApproaching, false, 'the Drone should stop inside its preferred distance');
  assert.ok(stoppedDistance >= 2.7 && stoppedDistance <= 3.2,
    `single chaser stopped at ${stoppedDistance.toFixed(2)} units instead of near 3`);
  assert.ok(drone.studentActualHorizontalVelocity.length() < 0.2,
    'the Drone should not keep translating through the Player stopping distance');
  let forward = new THREE.Vector3(0, 0, 1).applyQuaternion(root.quaternion);
  let toPlayer = player.position.clone().sub(stoppedPosition);
  toPlayer.y = 0;
  toPlayer.normalize();
  assert.ok(forward.dot(toPlayer) > 0.9, 'a stationary chaser should face the current Player position');

  player.position.set(-2, 1.4, 0);
  const oldX = stoppedPosition.x;
  for (let frame = 0; frame < 45; frame++) {
    physics.characterCollisionSystem.beginFrame();
    physics.step(dt);
    drone.update(dt);
  }
  assert.equal(drone.studentApproaching, true, 'moving the Player beyond 4 units should resume pursuit');
  assert.ok(drone.studentLastDestination?.x < 0,
    'the bounded route refresh should replace the obsolete route with the reversed Player position');
  assert.ok(root.position.x < oldX - 0.1, 'the Drone should pursue the Player after the direction change');
  forward = new THREE.Vector3(0, 0, 1).applyQuaternion(root.quaternion);
  assert.ok(forward.x < -0.7, 'the Drone should turn toward its new direction of travel');
});

test('three pursuing Drones hold settled destinations around a stationary elevated Player', async t => {
  const physics = new PhysicsManager();
  await physics.init();
  const scene = new THREE.Scene();
  const level = new ChallengeLevel1(scene, physics, new EnvironmentResources());
  level.build();
  const player = { position: new THREE.Vector3(0, 4.4, 0), isGrounded: () => false };
  const dt = 1 / 30;
  let activeDrones = [];
  const runScenario = async count => {
    const drones = Array.from({ length: count }, (_, index) => {
      const root = new THREE.Group();
      root.position.set(-5 - index * 1.5, 1.1, 0);
      scene.add(root);
      return new DroneController(root, {
        studentCreated: true,
        studentBehavior: { chase: true, capture: false, chaseSpeed: 2 },
        navigationManager: level.navigation,
        engine: { physics, player },
        physics,
        config: { navigationEnabled: false, hoverHeight: 1.1 },
      });
    });
    activeDrones = drones;
    for (const drone of drones) {
      drone.detection = {
        detectionState: 'DETECTED',
        lastKnownPlayerPosition: player.position.clone(),
        update() {},
        checkTargetVisibility() { return true; },
        dispose() {},
      };
    }
    let allSettledFrame = null;
    let positionsAfterFirst30Seconds = null;
    for (let frame = 0; frame < 1800; frame++) {
      physics.characterCollisionSystem.beginFrame();
      physics.step(dt);
      for (const drone of drones) drone.update(dt);
      if (allSettledFrame === null && drones.every(drone => !drone.studentApproaching)) allSettledFrame = frame;
      if (frame === 900) {
        positionsAfterFirst30Seconds = drones.map(drone => drone.root.getWorldPosition(new THREE.Vector3()));
      }
    }

    assert.notEqual(allSettledFrame, null,
      `${count} Drones should accept nearby pursuit positions: ${JSON.stringify(drones.map(drone => ({
        position: drone.root.getWorldPosition(new THREE.Vector3()).toArray(),
        distance: drone.studentDistanceFromPlayer,
        approaching: drone.studentApproaching,
        reservation: drone.characterRegistration?.approachPosition?.toArray?.() ?? null,
        route: drone.studentLastDestination?.toArray?.() ?? null,
        failure: drone.studentFailureElapsed,
        supported: drone.groundSupported,
        requestedSpeed: drone.studentRequestedMovementSpeed,
        collisionBlockage: drone.characterRegistration?.blockage,
        reason: drone.studentMovementSuppressedReason,
        velocity: drone.studentActualHorizontalVelocity.toArray(),
      })))}`);
    assert.ok(allSettledFrame < 900, `${count} Drones should settle before the final 30 seconds`);
    assert.ok(drones.every(drone => drone.studentMode === 'CHASE' && drone.studentTargetVisible),
      `${count} settled Drones should continue tracking the elevated Player`);
    const positionsAfterLast30Seconds = drones.map(drone => drone.root.getWorldPosition(new THREE.Vector3()));
    for (let index = 0; index < drones.length; index++) {
      const displacement = Math.hypot(
        positionsAfterLast30Seconds[index].x - positionsAfterFirst30Seconds[index].x,
        positionsAfterLast30Seconds[index].z - positionsAfterFirst30Seconds[index].z,
      );
      assert.ok(displacement < 0.15,
        `${count}-Drone scenario: settled Drone ${index} drifted ${displacement.toFixed(3)} units during the final 30 seconds`);
      assert.ok(drones[index].studentActualHorizontalVelocity.length() < 0.1,
        `${count}-Drone scenario: settled Drone ${index} should have no autonomous horizontal movement`);
    }
    for (let first = 0; first < drones.length; first++) {
      for (let second = first + 1; second < drones.length; second++) {
        const separation = Math.hypot(
          positionsAfterLast30Seconds[first].x - positionsAfterLast30Seconds[second].x,
          positionsAfterLast30Seconds[first].z - positionsAfterLast30Seconds[second].z,
        );
        assert.ok(separation > 0.9,
          `${count}-Drone scenario: Drones ${first} and ${second} settled only ${separation.toFixed(2)} units apart`);
      }
    }

    player.position.set(8, 4.4, 0);
    for (let frame = 0; frame < 60; frame++) {
      physics.characterCollisionSystem.beginFrame();
      physics.step(dt);
      for (const drone of drones) drone.update(dt);
    }
    assert.ok(drones.some(drone => drone.studentApproaching
      && drone.studentActualHorizontalVelocity.length() > 0.1),
    `${count}-Drone scenario should resume movement after the Player moves away`);
    for (const drone of drones) {
      drone.clear();
    }
    activeDrones = [];
    player.position.set(0, 4.4, 0);
  };
  t.after(() => {
    for (const drone of activeDrones) drone.clear();
    level.clear();
    physics.world?.free();
    physics._eventQueue?.free();
  });
  for (const count of [2, 5, 10]) await runScenario(count);
});

test('hidden Player pursuit continues, searches a fixed area, reacquires, and expires cleanly', async t => {
  const physics = new PhysicsManager();
  await physics.init();
  const scene = new THREE.Scene();
  const level = new ChallengeLevel1(scene, physics, new EnvironmentResources());
  level.build();
  const player = { position: new THREE.Vector3(10, 1.4, 0), isGrounded: () => true };
  const root = new THREE.Group();
  root.position.set(-8, 1.3, 0);
  scene.add(root);
  const drone = new DroneController(root, {
    studentCreated: true,
    studentBehavior: { chase: true, capture: false, chaseSpeed: 2, patrolSpeed: 1, range: 2 },
    navigationManager: level.navigation,
    engine: { physics, player },
    physics,
    config: { navigationEnabled: false, hoverHeight: 1.1 },
  });
  drone.setStudentWanderOrigin(new THREE.Vector3(-8, 0, 0));
  const originalWanderOrigin = drone.studentWanderOrigin.clone();
  let canSeePlayer = true;
  let detectionState = 'DETECTED';
  const eyeAlerts = [];
  const setEyeAlert = drone.visual.setEyeAlert.bind(drone.visual);
  drone.visual.setEyeAlert = alerted => {
    eyeAlerts.push(Boolean(alerted));
    setEyeAlert(alerted);
  };
  drone.detection = {
    get detectionState() { return detectionState; },
    lastKnownPlayerPosition: player.position.clone(),
    update() {
      if (canSeePlayer) this.lastKnownPlayerPosition.copy(player.position);
    },
    checkTargetVisibility() { return canSeePlayer; },
    dispose() {},
  };
  const step = dt => {
    physics.characterCollisionSystem.beginFrame();
    physics.step(dt);
    drone.update(dt);
  };
  t.after(() => {
    drone.clear();
    level.clear();
    physics.world?.free();
    physics._eventQueue?.free();
  });

  step(0.1);
  assert.equal(drone.studentMode, 'CHASE');
  canSeePlayer = false;
  detectionState = 'UNAWARE';
  player.position.set(12, 1.4, 0);
  const beforeContinuedPursuit = root.getWorldPosition(new THREE.Vector3());
  for (let frame = 0; frame < 6; frame++) step(0.1);
  assert.equal(drone.studentMode, 'CHASE', 'temporary occlusion should retain normal chase');
  assert.ok(drone.studentLostVisibilityElapsed > 0 && drone.studentLostVisibilityElapsed < 5);
  assert.ok(root.position.x > beforeContinuedPursuit.x + 0.1,
    'the Drone should pursue the hidden Player current position during the five-second grace period');
  assert.ok(Math.abs(drone.studentPlayerNavigationCandidate.x - player.position.x) < 1,
    'continued pursuit should refresh from the hidden Player position rather than stale last-known data');

  for (let frame = 0; frame < 60 && drone.studentMode === 'CHASE'; frame++) step(0.1);
  assert.equal(drone.studentMode, 'SEARCH', 'five seconds of continuous occlusion should begin Search');
  assert.ok(drone.studentSearchCenter?.isVector3, 'Search should establish a reachable NavMesh center');
  assert.ok(Math.hypot(drone.studentSearchCenter.x - player.position.x,
    drone.studentSearchCenter.z - player.position.z) < 2,
  'the Search center should be near the sampled Player position');
  const fixedSearchCenter = drone.studentSearchCenter.clone();
  step(0.1);
  const searchStartPosition = root.getWorldPosition(new THREE.Vector3());
  assert.equal(drone.studentMovementDiagnostics.activeSpeedSource, 'search');
  assert.ok(eyeAlerts.at(-1), 'the Drone eyes should remain alert red during Search');

  player.position.set(16, 1.4, 0);
  const destinations = new Set();
  for (let frame = 0; frame < 300; frame++) {
    step(0.1);
    const destination = drone.studentSearchState.lastDestination;
    if (destination) destinations.add(destination.toArray().map(value => value.toFixed(2)).join(','));
  }
  assert.equal(drone.studentMode, 'SEARCH');
  assert.ok(drone.studentLostVisibilityElapsed >= 35,
    'movement and destination changes must not reset continuous lost-target time');
  assert.ok(drone.studentSearchElapsed >= 30,
    'Search timing should continue while the Drone moves, idles, and scans');
  assert.ok(drone.studentSearchCenter.distanceTo(fixedSearchCenter) < 1e-5,
    'the hidden Player moving away must not drag the temporary Search center');
  assert.ok(destinations.size >= 2, 'Search should select varied destinations rather than repeat one point');
  assert.ok([...destinations].every(value => {
    const destination = new THREE.Vector3(...value.split(',').map(Number));
    return Math.hypot(destination.x - fixedSearchCenter.x, destination.z - fixedSearchCenter.z)
      <= STUDENT_DRONE_SEARCH_CONFIG.radius + 0.05;
  }), 'random Search destinations should stay inside the fixed search area');
  const afterSearchPosition = root.getWorldPosition(new THREE.Vector3());
  assert.ok(Math.hypot(afterSearchPosition.x - searchStartPosition.x,
    afterSearchPosition.z - searchStartPosition.z) > 0.2,
  'the Drone should move around the area during Search');
  assert.deepEqual(drone.studentWanderOrigin.toArray(), originalWanderOrigin.toArray(),
    'Search must preserve the configured Wander origin');

  drone.studentBehavior.chaseSpeed = 0;
  drone.studentSearchState.activity = 'TURN';
  drone.studentSearchState.activityElapsed = 0;
  drone.studentSearchState.activityDuration = 2;
  const currentForward = new THREE.Vector3(0, 0, 1).applyQuaternion(root.quaternion);
  const currentYaw = Math.atan2(currentForward.x, currentForward.z);
  drone.studentSearchState.turnTargetYaw = currentYaw + 1;
  drone.studentSearchState.turnSpeed = 1;
  const stationarySearchPosition = root.getWorldPosition(new THREE.Vector3());
  step(0.1);
  const zeroSpeedPosition = root.getWorldPosition(new THREE.Vector3());
  const scannedForward = new THREE.Vector3(0, 0, 1).applyQuaternion(root.quaternion);
  assert.ok(Math.hypot(zeroSpeedPosition.x - stationarySearchPosition.x,
    zeroSpeedPosition.z - stationarySearchPosition.z) < 0.01,
  'zero chaseSpeed should suppress Search translation');
  assert.ok(scannedForward.dot(currentForward) < 0.9999,
    'zero chaseSpeed should still allow Search scanning turns');
  drone.studentBehavior.chaseSpeed = 2;

  canSeePlayer = true;
  detectionState = 'DETECTED';
  drone.studentVisibilityCheckElapsed = Infinity;
  step(0.1);
  assert.equal(drone.studentMode, 'CHASE', 'reacquisition should interrupt Search immediately');
  assert.equal(drone.studentLostVisibilityElapsed, 0, 'reacquisition should reset lost-target timing');
  assert.equal(drone.studentSearchCenter, null, 'reacquisition should clear temporary Search destinations');

  canSeePlayer = false;
  detectionState = 'UNAWARE';
  drone.studentTargetVisible = false;
  drone.studentLostVisibilityElapsed = STUDENT_DRONE_SEARCH_CONFIG.continuedPursuitSeconds - 0.05;
  drone.studentVisibilityCheckElapsed = Infinity;
  step(0.1);
  assert.equal(drone.studentMode, 'SEARCH');
  drone._updateStudentPursuit(
    STUDENT_DRONE_SEARCH_CONFIG.searchDurationSeconds - drone.studentSearchElapsed - 0.2,
    player,
    player.position,
    false,
    true,
  );
  assert.equal(drone.studentMode, 'SEARCH', 'Search should remain active for its configured duration');
  drone._updateStudentPursuit(0.2, player, player.position, false, true);
  assert.equal(drone.studentMode, 'IDLE', 'the 90-second hidden-target persistence should expire');
  assert.equal(drone.studentGiveUpReason, 'player out of sight for timeout');
  assert.equal(drone.studentSearchCenter, null);
  assert.equal(drone.characterRegistration?.approachPosition, null,
    'pursuit expiration should release the Search destination reservation');
  drone._updateEyeAlertState();
  assert.equal(eyeAlerts.at(-1), false, 'expired pursuit should restore the normal eye color');
  assert.equal(drone.studentConfiguredMovementMode, 'WANDER');
  assert.deepEqual(drone.studentWanderOrigin.toArray(), originalWanderOrigin.toArray());
  step(0.1);
  assert.equal(drone.studentWanderActivity, 'RETURN',
    'after Search expires, Wander should return toward its original area');
  assert.equal(drone.studentMovementDiagnostics.activeSpeedSource, 'patrol return',
    'the return route should use normal patrol speed');
});

test('multiple searching Drones reserve distinct reachable destinations for groups of 2, 5, and 10', async t => {
  const physics = new PhysicsManager();
  await physics.init();
  const scene = new THREE.Scene();
  const level = new ChallengeLevel1(scene, physics, new EnvironmentResources());
  level.build();
  const player = { position: new THREE.Vector3(0, 1.4, 0), isGrounded: () => true };
  let activeDrones = [];
  const runScenario = async count => {
    const drones = Array.from({ length: count }, (_, index) => {
      const angle = index * Math.PI * 2 / count;
      const root = new THREE.Group();
      root.position.set(Math.cos(angle) * 7, 1.1, Math.sin(angle) * 7);
      scene.add(root);
      const drone = new DroneController(root, {
        studentCreated: true,
        studentBehavior: { chase: true, capture: false, chaseSpeed: 2, patrolSpeed: 1 },
        navigationManager: level.navigation,
        engine: { physics, player },
        physics,
        config: { navigationEnabled: false, hoverHeight: 1.1 },
      });
      drone.detection = {
        detectionState: 'UNAWARE',
        lastKnownPlayerPosition: player.position.clone(),
        update() {},
        checkTargetVisibility() { return false; },
        dispose() {},
      };
      drone.studentMode = 'CHASE';
      drone.studentLostVisibilityElapsed = STUDENT_DRONE_SEARCH_CONFIG.continuedPursuitSeconds - 0.1;
      drone.studentTargetVisible = false;
      drone.studentVisibilityCheckElapsed = Infinity;
      return drone;
    });
    activeDrones = drones;
    for (let frame = 0; frame < 100; frame++) {
      physics.characterCollisionSystem.beginFrame();
      physics.step(0.1);
      for (const drone of drones) drone.update(0.1);
    }
    assert.ok(drones.every(drone => drone.studentMode === 'SEARCH'),
      `${count} hidden Drones should each enter Search`);
    assert.ok(drones.every(drone => drone.studentSearchCenter?.isVector3),
      `${count} searching Drones should resolve reachable search centers`);
    assert.ok(drones.every(drone => drone.studentSearchState.lastDestination?.isVector3),
      `${count} searching Drones should select destinations independently`);
    for (const drone of drones) {
      const destination = drone.studentSearchState.lastDestination;
      assert.ok(level.navigation.isPositionNavigable(destination), 'search destination should be navigable');
      assert.ok(Math.hypot(destination.x - drone.studentSearchCenter.x,
        destination.z - drone.studentSearchCenter.z) <= STUDENT_DRONE_SEARCH_CONFIG.radius + 0.05,
      'search destination should remain inside its Drone’s fixed search radius');
    }
    for (let first = 0; first < drones.length; first++) {
      for (let second = first + 1; second < drones.length; second++) {
        const a = drones[first].studentSearchState.lastDestination;
        const b = drones[second].studentSearchState.lastDestination;
        const separation = Math.hypot(a.x - b.x, a.z - b.z);
        assert.ok(separation > 0.9,
          `${count} searching Drones chose destinations only ${separation.toFixed(2)} units apart`);
      }
    }
    for (const drone of drones) drone.clear();
    activeDrones = [];
    player.position.set(0, 1.4, 0);
  };
  t.after(() => {
    for (const drone of activeDrones) drone.clear();
    level.clear();
    physics.world?.free();
    physics._eventQueue?.free();
  });
  for (const count of [2, 5, 10]) await runScenario(count);
});

