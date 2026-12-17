import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ChallengeLevel3 } from './ChallengeLevels.js';
import { EnvironmentResources } from './EnvironmentResources.js';
import { PhysicsManager } from './PhysicsManager.js';
import { WaypointManager } from '../api/WaypointSystem.js';
import { DroneController } from './DroneController.js';

async function fixture(t) {
  const physics = new PhysicsManager();
  await physics.init();
  const scene = new THREE.Scene();
  const resources = new EnvironmentResources();
  const level = new ChallengeLevel3(scene, physics, resources);
  t.after(() => {
    level.clear();
    resources.dispose();
    physics.world?.free();
    physics._eventQueue?.free();
  });
  return { physics, scene, level };
}

test('Challenge Level 3 generates clear floor and hill surfaces with safe downhill links', async t => {
  const { scene, level } = await fixture(t);
  level.build();
  const nav = level.navigation;
  assert.ok(nav);
  assert.equal(level.navigationStats.source, 'generated');
  assert.equal(level.navigationStats.groundSurfaceCount, 1);
  assert.equal(level.navigationStats.elevatedSurfaceCount, 3);
  assert.equal(level.navigationStats.connectedComponentCount, 4);
  assert.equal(level.navigationStats.maxDropHeight, 10.12);
  assert.equal(level.navigationStats.warnings.length, 0);
  assert.ok(level.navigationStats.triangleCount > 20);
  assert.ok(nav.triangles.every(({ a, b, c }) => b.clone().sub(a).cross(c.clone().sub(a)).length() > 1e-8));

  const point = (x, y, z) => new THREE.Vector3(x, y, z);
  assert.equal(nav.isPositionNavigable(point(0, 0, 0)), true);
  assert.equal(nav.isPositionNavigable(point(-30, 8, -30)), true, 'west hill top is walkable');
  assert.equal(nav.isPositionNavigable(point(28, 10, -32)), true, 'northeast hill top is walkable');
  assert.equal(nav.isPositionNavigable(point(30, 7, 28)), true, 'southeast hill top is walkable');
  assert.equal(nav.isPositionNavigable(point(-30, 0, -30)), false, 'solid hill interiors are excluded from ground');
  assert.equal(nav.isPositionNavigable(point(-42, 0, -10)), false, 'cone collider clearance is excluded');
  assert.equal(nav.isPositionNavigable(point(-44, 0, -40)), false, 'tree collider clearance is excluded');
  assert.equal(nav.isPositionNavigable(point(-69.2, 0, 0)), false, 'boundary wall clearance is enforced');
  assert.equal(nav.findPath(point(0, 0, 0), point(-30, 8, -30)), null, 'the hills have no authored walking access');
  assert.equal(level.navigationRoot.visible, false);
  nav.setDebugEnabled(true);
  nav.setDropLinksDebugEnabled(true);
  assert.ok(nav.debugRoot && scene.children.includes(nav.debugRoot));
  assert.ok(nav.dropLinkDebugRoot && scene.children.includes(nav.dropLinkDebugRoot));
});

test('Challenge Level 3 hill exits are validated and directional', async t => {
  const { level } = await fixture(t);
  level.build();
  const nav = level.navigation;
  const expected = new Map([
    ['NavMesh_west-hill', [-30, 8, -30]],
    ['NavMesh_northeast-hill', [28, 10, -32]],
    ['NavMesh_southeast-hill', [30, 7, 28]],
  ]);
  const sources = new Set(nav.dropLinks.map(link => nav.triangles[link.fromTriangle].surfaceName));
  for (const [surface, [x, y, z]] of expected) {
    assert.ok(sources.has(surface), `${surface} should have an exit`);
    const start = new THREE.Vector3(x, y, z);
    const target = new THREE.Vector3(0, 0, 0);
    const route = nav.findPath(start, target, { allowDrops: true });
    assert.ok(route?.selectedDropLinks.length, `${surface} pursuit should choose a drop`);
    assert.equal(nav.findPath(start, target), null, 'there is no walking connection off this isolated hill');
    assert.equal(nav.isRouteNavigable(route), true);
    for (const link of nav.dropLinks.filter(item => item.sourceSurface === surface)) {
      assert.equal(link.traversalDirection, 'DOWN');
      assert.ok(link.dropDistance > 0 && link.dropDistance <= nav.dropLinkConfig.maxDropHeight);
      assert.equal(nav.triangles[link.toTriangle].surfaceType, 'ground');
      assert.ok(nav._dropPathClearsBlockers(link.startPosition, link.departurePosition, link.landingPosition));
      assert.ok(nav._landingHasClearance(link.landingPosition, 'ground'));
    }
    const selected = nav.dropLinkById.get(route.selectedDropLinks[0]);
    const uphill = nav.findPath(selected.landingPosition, selected.startPosition, { allowDrops: true });
    assert.equal(uphill, null, 'downhill links cannot be traversed uphill');
  }
});

test('Challenge Level 3 waypoints use generated floor navigation and rebuild cleanly', async t => {
  const { physics, scene, level } = await fixture(t);
  level.build();
  const original = {
    triangles: level.navigationStats.triangleCount,
    components: level.navigationStats.connectedComponentCount,
    vertices: level.navigationStats.vertexCount,
    links: level.navigationStats.dropLinkCount,
  };
  const manager = new WaypointManager({ sceneManager: { scene }, physics, level,
    player: { position: new THREE.Vector3(0, 0.9, 0) } });
  const route = manager.createSystem();
  route.addPoint(0, 0.9, 0);
  route.addPoint(20, 0.9, 20);
  assert.ok(route.points.every(item => item.valid));
  assert.ok(route.segments.every(segment => segment.valid));
  assert.equal(manager.getDiagnostics().activeNavMeshSource, 'generated');
  manager.dispose();

  const oldRoot = level.navigationRoot;
  level.clear();
  assert.equal(level.navigation, null);
  assert.equal(scene.children.includes(oldRoot), false);
  level.build();
  assert.deepEqual({ triangles: level.navigationStats.triangleCount,
    components: level.navigationStats.connectedComponentCount,
    vertices: level.navigationStats.vertexCount,
    links: level.navigationStats.dropLinkCount }, original);
  assert.notEqual(level.navigationRoot, oldRoot);
});

test('Drone pursuit physically drops from the Level 3 high hill and resumes on the floor', async t => {
  const physics = new PhysicsManager();
  await physics.init();
  const scene = new THREE.Scene();
  const resources = new EnvironmentResources();
  const level = new ChallengeLevel3(scene, physics, resources);
  level.build();
  const player = { position: new THREE.Vector3(40, 1.4, -32), isGrounded: () => true };
  const root = new THREE.Group();
  root.name = 'StudentDroneA_Level3HighHillDrop';
  root.position.set(28, 11.1, -32);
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
    detectionState: 'DETECTED', lastKnownPlayerPosition: player.position.clone(),
    checkTargetVisibility() { return true; }, update() {}, dispose() {},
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
  for (let frame = 0; frame < 1200 && !completedDrop; frame++) {
    physics.step(1 / 60);
    drone.update(1 / 60);
    sawDescent ||= drone.studentDropDiagnostics.traversalPhase === 'DESCEND';
    completedDrop = drone.studentDropDiagnostics.traversalCompletionReason === 'validated landing surface reached';
  }
  assert.ok(drone.studentDropDiagnostics.selectedRouteTraversalTypes.includes('DROP'));
  assert.equal(sawDescent, true);
  assert.equal(completedDrop, true, 'existing fall physics completes the ten-unit hill descent');
  assert.equal(drone.studentMode, 'CHASE');
  assert.ok(Math.abs(drone.virtualFeetWorld.y) < 0.2);
});
