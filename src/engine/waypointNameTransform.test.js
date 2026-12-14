import test from 'node:test';
import assert from 'node:assert/strict';
import { RunLifecycle } from './RunLifecycle.js';
import { annotateWaypointNames } from './waypointNameTransform.js';

test('waypoint naming annotates direct let, const, var, and assignment calls with AST ranges', () => {
  const source = [
    'let myWaypoint = createWaypoint();',
    'const patrol = createWaypoint();',
    'var route = createWaypoint();',
    'anotherRoute = createWaypoint();',
    'const nested = { value: createWaypoint() };',
  ].join('\n');
  const transformed = annotateWaypointNames(source, '__nameWaypoint');
  assert.match(transformed, /__nameWaypoint\(\(createWaypoint\(\)\), "myWaypoint"\)/);
  assert.match(transformed, /__nameWaypoint\(\(createWaypoint\(\)\), "patrol"\)/);
  assert.match(transformed, /__nameWaypoint\(\(createWaypoint\(\)\), "route"\)/);
  assert.match(transformed, /__nameWaypoint\(\(createWaypoint\(\)\), "anotherRoute"\)/);
  assert.equal((transformed.match(/__nameWaypoint\(/g) ?? []).length, 4,
    'object properties without a directly identifiable binding keep the fallback name');
  assert.equal(transformed.split('\n').length, source.split('\n').length);
});

test('run execution preserves assigned values and captures the exact variable spelling', async () => {
  const lifecycle = new RunLifecycle();
  const run = lifecycle.begin();
  const results = {};
  const scope = {
    createWaypoint: () => ({ displayName: 'Waypoint' }),
    results,
  };
  await run.execute(`
    let myWaypoint = createWaypoint();
    const patrol = createWaypoint();
    var route = createWaypoint();
    let anotherRoute;
    anotherRoute = createWaypoint();
    results.values = [myWaypoint, patrol, route, anotherRoute];
  `, scope);
  assert.deepEqual(results.values.map(value => value.displayName), [
    'myWaypoint', 'patrol', 'route', 'anotherRoute',
  ]);
  assert.equal(results.values.length, 4);
  lifecycle.invalidate();
});
