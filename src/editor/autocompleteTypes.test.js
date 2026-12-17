import test from 'node:test';
import assert from 'node:assert/strict';
import { create as createTypeScriptWorker } from '../../node_modules/monaco-editor/esm/vs/languages/features/typescript/tsWorker.js';
import { GAME_API_DTS } from './gameApiTypes.js';
import { registerAutocomplete } from './AutocompleteProvider.js';

const PRIMARY_URI = uri('file:///autocomplete-regression.js');
const INFERENCE_URI = uri('file:///autocomplete-inference-regression.js');
const API_LIB_URI = 'file:///kids-code-api.d.ts';

function uri(path) {
  return { path: new URL(path).pathname, toString: () => path };
}

function textModel(modelUri) {
  let value = '';
  let version = 1;
  const offsetAt = position => {
    const lines = value.split('\n');
    return lines.slice(0, position.lineNumber - 1).join('\n').length
      + (position.lineNumber > 1 ? 1 : 0) + position.column - 1;
  };
  const positionAt = offset => {
    const prefix = value.slice(0, offset);
    const lines = prefix.split('\n');
    return { lineNumber: lines.length, column: lines.at(-1).length + 1 };
  };
  return {
    uri: modelUri,
    get version() { return version; },
    getValue: () => value,
    setValue(next) { value = next; version++; },
    getOffsetAt: offsetAt,
    getPositionAt: positionAt,
    getLineContent(lineNumber) { return value.split('\n')[lineNumber - 1] ?? ''; },
    getWordUntilPosition(position) {
      const line = this.getLineContent(position.lineNumber);
      let startColumn = position.column;
      while (startColumn > 1 && /[\w$]/.test(line[startColumn - 2])) startColumn--;
      let endColumn = position.column;
      while (/[\w$]/.test(line[endColumn - 1] ?? '')) endColumn++;
      return { startColumn, endColumn };
    },
    getValueInRange(range) {
      return value.slice(offsetAt({ lineNumber: range.startLineNumber, column: range.startColumn }),
        offsetAt({ lineNumber: range.endLineNumber, column: range.endColumn }));
    },
  };
}

function makeLanguageService() {
  const model = textModel(PRIMARY_URI);
  const inferenceModel = textModel(INFERENCE_URI);
  const worker = createTypeScriptWorker({ getMirrorModels: () => [model, inferenceModel] }, {
    compilerOptions: {
      allowNonTsExtensions: true,
      allowJs: true,
      checkJs: true,
      noLib: false,
      noEmit: true,
      target: 99,
      module: 99,
      lib: ['es2020'],
    },
    extraLibs: { [API_LIB_URI]: { content: GAME_API_DTS, version: 1 } },
    customWorkerPath: null,
    inlayHintsOptions: {},
  });
  let provider;
  const languages = {
    CompletionItemKind: { Function: 1, Method: 2, Property: 3, Keyword: 4 },
    CompletionItemInsertTextRule: { InsertAsSnippet: 4 },
    registerCompletionItemProvider(_language, registered) { provider = registered; return { dispose() {} }; },
    registerHoverProvider() { return { dispose() {} }; },
  };
  registerAutocomplete({ languages }, {
    getJavaScriptWorker: async () => async () => worker,
    getInferenceModel: () => inferenceModel,
  });
  return { model, provider, worker };
}

const service = makeLanguageService();

async function suggestionsAt(sourceWithCursor) {
  const offset = sourceWithCursor.indexOf('|');
  const source = sourceWithCursor.slice(0, offset) + sourceWithCursor.slice(offset + 1);
  const prefix = sourceWithCursor.slice(0, offset);
  const lines = source.split('\n');
  const beforeLines = prefix.split('\n');
  const position = { lineNumber: beforeLines.length, column: beforeLines.at(-1).length + 1 };
  service.model.setValue(source);
  return await service.provider.provideCompletionItems(service.model, position, {}, {
    isCancellationRequested: false,
  });
}

async function labels(source) {
  return (await suggestionsAt(source)).suggestions.map(item => item.label);
}

function expectOnly(source, expected, forbidden) {
  return labels(source).then(actual => {
    assert.deepEqual([...actual].sort(), [...expected].sort(), source);
    for (const name of forbidden) assert.ok(!actual.includes(name), `${source}: unexpected ${name}`);
    assert.equal(actual.length, new Set(actual).size, `${source}: duplicate labels`);
  });
}

test('Drone, Waypoint, and shape members follow the receiver type', async () => {
  await expectOnly('let d = createDrone();\nd.|',
    ['attack', 'capture', 'chase', 'destroy', 'followWaypoint', 'movementMode', 'range', 'wander'],
    ['addPoint', 'bounciness', 'clear', 'collisionEnabled', 'color', 'count', 'position']);
  await expectOnly('const w = createWaypoint();\nw.|',
    ['addPoint', 'clear', 'count', 'destroy', 'displayName', 'loop', 'removePoint', 'visible'],
    ['attack', 'capture', 'chase', 'range', 'bounciness', 'position']);
  const shape = await labels('let box = createCube();\nbox.|');
  assert.ok(shape.includes('position'));
  assert.ok(shape.includes('bounciness'));
  assert.ok(!shape.some(name => ['addPoint', 'chase', 'capture', 'attack'].includes(name)));

  await expectOnly('const horse = createHorse();\nhorse.|',
    ['chase', 'chaseSpeed', 'destroy', 'followWaypoint', 'move', 'name', 'patrolSpeed', 'position', 'range', 'movementMode', 'wander', 'setWanderRange', 'setWanderMode'],
    ['mesh', 'physics', 'attack', 'setPosition']);
  assert.deepEqual(await labels('const horse = createHorse();\nhorse.position.|'), ['x', 'y', 'z']);

  const vector = await labels('const box = createCube();\nbox.position.|');
  assert.deepEqual(vector, ['x', 'y', 'z', 'set']);
  const coordinates = await labels('getPlayerPosition().|');
  assert.ok(coordinates.includes('length') && coordinates.includes('map'));
  assert.ok(!coordinates.some(name => ['addPoint', 'chase', 'capture'].includes(name)));
});

test('light, collectible, Player, key, and door types expose only supported members', async () => {
  const light = await labels('const lamp = createLightCube();\nlamp.|');
  assert.ok(light.includes('setLightIntensity'));
  assert.ok(light.includes('lightRadius'));
  assert.ok(!light.includes('addPoint') && !light.includes('chase'));

  const coin = await labels('const coin = createGoldCoin();\ncoin.|');
  assert.ok(coin.includes('getSpinRate') && coin.includes('setSpinRate'));
  assert.ok(!coin.includes('addPoint') && !coin.includes('chase'));

  const player = await labels('const player = findPlayer();\nplayer.|');
  assert.ok(player.includes('setWalkSpeed') && player.includes('isGrounded'));
  assert.ok(!player.includes('setColor') && !player.includes('destroy') && !player.includes('addPoint'));

  const key = await labels('const key = findKeyRed();\nkey.|');
  assert.ok(key.includes('onCollision') && key.includes('setColor'));
  assert.ok(!key.includes('lockDoor') && !key.includes('chase'));

  await expectOnly('const door = findDoorRed();\ndoor.|', ['lockDoor'],
    ['destroy', 'onCollision', 'addPoint', 'chase']);
});

test('Explosion, ThunderBolt, and Tornado return their actual handle members', async () => {
  const expected = ['dispose', 'isFinished', 'pause', 'resume', 'setPosition', 'stop'];
  for (const factory of ['playExplosion', 'playThunderBolt', 'playTornado']) {
    await expectOnly(`const handle = ${factory}();\nhandle.|`, expected,
      ['position', 'destroy', 'addPoint', 'chase']);
  }
});

test('language service resolves declarations, assignments, aliases, shadowing, and direct expressions', async () => {
  await expectOnly('let d;\nd = createDrone();\nd.|',
    ['attack', 'capture', 'chase', 'destroy', 'followWaypoint', 'movementMode', 'range', 'wander'], ['addPoint', 'position']);
  await expectOnly('const source = createWaypoint();\nconst alias = source;\nalias.|',
    ['addPoint', 'clear', 'count', 'destroy', 'displayName', 'loop', 'removePoint', 'visible'],
    ['chase', 'capture', 'attack']);
  await expectOnly('const object = createDrone();\nfunction example() {\n  const object = createWaypoint();\n  object.|\n}',
    ['addPoint', 'clear', 'count', 'destroy', 'displayName', 'loop', 'removePoint', 'visible'],
    ['chase', 'capture', 'attack']);
  await expectOnly('createWaypoint().|',
    ['addPoint', 'clear', 'count', 'destroy', 'displayName', 'loop', 'removePoint', 'visible'],
    ['chase', 'capture', 'attack']);
});

test('reassignment uses the latest assignment type, including an alias expression', async () => {
  await expectOnly('let object = createDrone();\nobject = createWaypoint();\nobject.|',
    ['addPoint', 'clear', 'count', 'destroy', 'displayName', 'loop', 'removePoint', 'visible'],
    ['chase', 'capture', 'attack', 'position']);
  await expectOnly('const route = createWaypoint();\nlet object = createDrone();\nobject = route;\nobject.|',
    ['addPoint', 'clear', 'count', 'destroy', 'displayName', 'loop', 'removePoint', 'visible'],
    ['chase', 'capture', 'attack', 'position']);
});

test('conditional assignments expose only members shared by the possible types', async () => {
  await expectOnly('let object = createDrone();\nif (Math.random() > 0.5) object = createWaypoint();\nobject.|',
    ['destroy'], ['addPoint', 'chase', 'capture', 'attack', 'position']);
});

test('unknown and any receivers do not receive a mixed API catalog', async () => {
  assert.deepEqual(await labels('let unknownReceiver;\nunknownReceiver.|'), []);
  assert.deepEqual(await labels('const unknownReceiver = /** @type {any} */ ({});\nunknownReceiver.|'), []);
});

test('Drone factory option properties stay scoped and use the active default range', async () => {
  const result = await suggestionsAt('createDrone({\n  |\n});');
  assert.deepEqual(result.suggestions.map(item => item.label), [
    'position', 'chase', 'attack', 'capture', 'patrolSpeed', 'chaseSpeed', 'range',
  ]);
  assert.ok(result.suggestions.find(item => item.label === 'range').insertText.includes('10'));
  assert.ok(result.suggestions.find(item => item.label === 'patrolSpeed').insertText.includes('2'));
  assert.ok(result.suggestions.find(item => item.label === 'chaseSpeed').insertText.includes('3.5'));
  assert.ok(!result.suggestions.some(item => ['color', 'physics', 'lightIntensity', 'addPoint'].includes(item.label)));

  const shapeOptions = await labels('createCube({\n  |\n});');
  assert.deepEqual([...shapeOptions].sort(), [
    'bounciness', 'collision', 'color', 'duration', 'friction', 'ignorePlayer',
    'mass', 'name', 'physics', 'position', 'rotation', 'scale',
  ].sort());
  const lightOptions = await labels('createLightCube({\n  |\n});');
  assert.ok(lightOptions.includes('lightIntensity') && lightOptions.includes('lightRadius'));
  assert.ok(lightOptions.includes('color') && lightOptions.includes('position'));
  assert.ok(!lightOptions.some(name => ['chase', 'capture', 'addPoint'].includes(name)));
  const remainingDroneOptions = await labels('createDrone({ chase: false, | });');
  assert.ok(!remainingDroneOptions.includes('chase'));
  assert.deepEqual(await labels('createHorse({\n  |\n});'),
    ['position', 'rotation', 'chase', 'patrolSpeed', 'chaseSpeed', 'range', 'name', 'duration']);
});

test('provider registration is idempotent across editor recreation', () => {
  let completionRegistrations = 0;
  let hoverRegistrations = 0;
  const languages = {
    CompletionItemKind: { Function: 1, Method: 2, Property: 3, Keyword: 4 },
    CompletionItemInsertTextRule: { InsertAsSnippet: 4 },
    registerCompletionItemProvider() { completionRegistrations++; return { dispose() {} }; },
    registerHoverProvider() { hoverRegistrations++; return { dispose() {} }; },
  };
  const monaco = { languages };
  registerAutocomplete(monaco);
  registerAutocomplete(monaco, { getPlayerPosition: () => null });
  assert.equal(completionRegistrations, 1);
  assert.equal(hoverRegistrations, 1);
});
