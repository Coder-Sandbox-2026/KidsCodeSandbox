import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { NavigationManager } from '../engine/NavigationManager.js';
import { ProceduralNavMeshGenerator } from '../engine/ProceduralNavMeshGenerator.js';
import { WaypointManager } from './WaypointSystem.js';

function fixture({ blocked = false, nav = true } = {}) {
  const scene = new THREE.Scene();
  let navigation = null;
  let generated = null;
  if (nav) {
    generated = new ProceduralNavMeshGenerator().generate({ surfaces: [
      { id: 'west', type: 'ground', bounds: { minX: -10, maxX: -1, minZ: -5, maxZ: 5 } },
      { id: 'east', type: 'ground', bounds: { minX: 1, maxX: 10, minZ: -5, maxZ: 5 } },
    ] });
    scene.add(generated.root);
    navigation = new NavigationManager(generated.root);
  }
  const engine = {
    scene,
    sceneManager: { scene },
    level: navigation ? { navigation, navigationStats: { source: 'generated' } } : {},
    physics: blocked ? { world: { castRay: () => ({ timeOfImpact: 0.1 }) }, RAPIER: {
      Ray: class Ray { constructor(origin, direction) { this.origin = origin; this.direction = direction; } },
      QueryFilterFlags: { EXCLUDE_SENSORS: 8 },
    } } : null,
  };
  const manager = new WaypointManager(engine);
  return { scene, engine, manager, generated };
}

test('waypoint systems preserve point order, validate placement, and expose an NPC-ready route snapshot', () => {
  const { manager, scene, generated } = fixture();
  const first = manager.createSystem();
  const second = manager.createSystem();
  assert.equal(first.visible, true);
  assert.equal(first.loop, false);
  assert.equal(first.count, 0);
  first.addPoint(-5, 0.9, 0);
  first.addPoint([-4.5, 0, -1.25]);
  second.addPoint({ x: 5, y: 0, z: 0 });
  assert.equal(first.count, 2);
  assert.equal(first.points[0].valid, true);
  assert.equal(first.points[0].resolvedPosition.y, 0);
  assert.equal(first.points[0].snapped, true);
  assert.equal(first.points[0].snapDistance.vertical, 0.9);
  assert.equal(first.points[1].requestedPosition.x, -4.5);
  assert.equal(first.segments.length, 1);
  assert.equal(first.segments[0].valid, true);
  assert.ok(first.segments[0].route.length >= 2, 'the active NavMesh supplies a route');

  const unchanged = first.segments[0];
  first.addPoint(0, 0, 0); // This point sits in the gap between the two NavMesh islands.
  assert.equal(first.points[2].valid, false);
  assert.equal(first.points[2].validationFailureReason, 'No NavMesh surface is within the waypoint snapping range.');
  assert.equal(first.segments[0], unchanged, 'appending a point does not revalidate unchanged segments');
  assert.equal(first.segments[1].valid, false);
  first.loop = true;
  assert.equal(first.loop, true);
  assert.equal(first.segments.at(-1).fromIndex, 3);
  assert.equal(first.segments.at(-1).toIndex, 1);

  first.removePoint(2);
  assert.equal(first.count, 2);
  assert.equal(first.points[1].waypointNumber, 2);
  assert.equal(first.segments[0].fromIndex, 1);
  assert.equal(first.segments[0].toIndex, 2);
  assert.throws(() => first.removePoint(0), /one-based/);
  assert.throws(() => first.addPoint(Number.NaN, 0, 0), /finite coordinates/);
  assert.throws(() => first.addPoint('1', 0, 0), /finite coordinates/);
  assert.throws(() => { first.count = 99; }, TypeError);

  const snapshot = first.getNavigationData();
  assert.equal(snapshot.revision, first.revision);
  assert.equal(snapshot.waypoints[0].valid, true);
  assert.equal(snapshot.loop, true);
  first.visible = false;
  assert.equal(first.group.visible, false);
  assert.equal(first.points.length, 2, 'hiding leaves waypoint data intact');

  const diagnostics = manager.getDiagnostics();
  assert.equal(diagnostics.activeWaypointSystemCount, 2);
  assert.equal(diagnostics.totalWaypointCount, 3);
  assert.equal(diagnostics.activeNavMeshSource, 'generated');
  first.clear();
  assert.equal(first.count, 0);
  assert.equal(first.loop, true);
  first.destroy();
  assert.equal(manager.systems.size, 1);
  assert.equal(scene.children.some(child => child.name === first.group.name), false);
  manager.dispose();
  generated?.root.traverse(object => { if (object.isMesh) { object.geometry.dispose(); object.material.dispose(); } });
});

test('waypoint snapping rejects blocked snaps and keeps systems usable without a NavMesh', () => {
  const blocked = fixture({ blocked: true });
  const blockedSystem = blocked.manager.createSystem();
  blockedSystem.addPoint(-5, 0.9, 0);
  assert.equal(blockedSystem.points[0].valid, false);
  assert.match(blockedSystem.points[0].validationFailureReason, /solid object blocks/);
  blocked.manager.dispose();
  blocked.generated.root.traverse(object => { if (object.isMesh) { object.geometry.dispose(); object.material.dispose(); } });

  const empty = fixture({ nav: false });
  const route = empty.manager.createSystem();
  route.addPoint(0, 0, 0);
  assert.equal(route.count, 1);
  assert.equal(route.points[0].valid, false);
  assert.match(route.points[0].validationFailureReason, /No registered NavMesh/);
  empty.manager.dispose();
});

test('direction indicator cap leaves every later route segment in the batched path line', () => {
  const { manager } = fixture({ nav: false });
  const navigation = {
    triangles: [{}],
    getNearbyPoints: position => [{ position: position.clone(), distance: 0,
      horizontalDistance: 0, verticalDistance: 0, triangleIndex: 0, surfaceName: 'test', surfaceType: 'ground' }],
    findPath: (start, end) => [start.clone(), end.clone()],
    isRouteNavigable: () => true,
  };
  manager.engine.level.navigation = navigation;
  const system = manager.createSystem();
  system.loop = true;
  system.addPoint(0, 0, 0);
  system.addPoint(100, 0, 0);
  system.addPoint(100, 0, 100);

  assert.equal(system.segments.length, 3);
  assert.deepEqual(system.segments.map(segment => [segment.fromIndex, segment.toIndex]), [[1, 2], [2, 3], [3, 1]]);
  assert.equal(system._arrowRoutes.length, 64);
  assert.ok(system._validLine, 'all 3 valid segments share the batched path line');
  const expectedLineVertices = system.segments.reduce((sum, segment) => sum + (segment.visualRoute.length - 1) * 2, 0);
  assert.equal(system._validLine.geometry.attributes.position.count, expectedLineVertices,
    'hitting the arrow limit never breaks segment path generation');
  assert.ok(system.segments.every(segment => segment.route[0].equals(segment.fromPoint.resolvedPosition)
    && segment.route.at(-1).equals(segment.toPoint.resolvedPosition)));
  assert.ok(system.segments.every(segment => segment.visualRoute !== segment.route));
  manager.dispose();
});

