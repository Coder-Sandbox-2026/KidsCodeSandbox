/**
 * Kid API completion metadata.
 *
 * Each item describes hover docs plus token-scoped Code Coach templates:
 *   off    — identifier only
 *   basic  — callable form with empty parentheses
 *   guided — useful syntax scaffold (args / callbacks)
 *   high   — most complete useful scaffold for that API
 *
 * These are API templates, not full-statement snippets.
 * "const player = findPlayer();" is a statement snippet and must not
 * be used as the normal findPlayer completion.
 *
 * Methods that take an optional object-literal also set `options` so hover
 * can show a collapsed summary plus "See all options".
 */
import { optionField } from './hoverDocs.js';
import { DEBUG_GOLD_STAR_ENABLED } from '../debug/debugGoldStarConfig.js';

export function call(name, guided, high = guided, extras = {}) {
  return { kind: 'token', off: name, basic: `${name}()`, guided, high, ...extras };
}

export function ident(name, assigned) {
  return {
    kind: 'token',
    off: name,
    basic: name,
    guided: assigned || name,
    high: assigned || name,
  };
}

export function statement(name, basic, guided, high) {
  return { label: name, kind: 'Keyword', detail: `Insert a ${name} statement`, doc: high, completion: {
    kind: 'statement', off: name, basic, guided, high,
  } };
}

/** Options for createCube / createSphere / createCone / createCylinder / createPlane / createGoldCoin / createCake */
export const SHAPE_OPTIONS = [
  optionField('position', '[x, y, z]', 'Where to put the object in the world.', { example: '[0, 3, -5]' }),
  optionField('rotation', '[x, y, z] degrees', 'Rotation uses degrees, such as [0, 90, 0].', { example: '[0, 90, 0]' }),
  optionField('scale', 'a number or [x, y, z]', 'Size in percent: 100 is normal, 50 is half, 200 is double.', { example: '100' }),
  optionField('color', 'text', 'A color name like "red" or a hex code like "#ff0000".', { example: '"red"' }),
  optionField('physics', 'true or false', 'If true, the object falls and can be pushed.', { example: 'true' }),
  optionField('collision', 'true or false', 'If true, the object notices when something touches it. This does not make it fall.', { example: 'true' }),
  optionField('ignorePlayer', 'true or false', 'If true, player touches do not run collision events or native collection actions. Physical blocking is unchanged.', { example: 'true' }),
  optionField('mass', 'a number', 'How heavy the object is when physics is on.', { example: '1' }),
  optionField('name', 'text', 'A name so you can find the object later.', { example: '"box"' }),
  optionField('bounciness', 'a number from 0 to 1', 'How much the object bounces.', { example: '0.5' }),
  optionField('friction', 'a number from 0 to 1', 'How much the object grips when it slides.', { example: '0.5' }),
  optionField('duration', 'a number', 'How many seconds the object stays before disappearing.', { example: '5' }),
];

export const LIGHT_SHAPE_OPTIONS = [
  ...SHAPE_OPTIONS,
  optionField('lightIntensity', 'a number from 0 to 10', 'Brightness of the real point light. Default 2.', { example: '2' }),
  optionField('lightRadius', 'a number above 0, up to 30', 'How far the light reaches. Default 8.', { example: '8' }),
];

/** Options for print() and setText() */
export const PRINT_OPTIONS = [
  optionField('x', 'a number', 'Left-to-right position on the screen, in pixels.', { example: '20' }),
  optionField('y', 'a number', 'Top-to-bottom position on the screen, in pixels.', { example: '20' }),
  optionField('color', 'text', 'A CSS color for the text.', { example: '"yellow"' }),
  optionField('size', 'a number', 'Font size in pixels.', { example: '24' }),
  optionField('duration', 'a number', 'How many seconds the text stays on screen. Default is 10. Use 0 to keep it forever.', { example: '30' }),
];

/** Options for playExplosion() */
export const EXPLOSION_OPTIONS = [
  optionField('position', '[x, y, z]', 'Where the explosion happens. Skip this to play it in front of you.', { example: '[0, 2, -8]' }),
  optionField('radius', 'a number', 'How wide the blast is. Default is 3. Maximum is 30.', { example: '3' }),
  optionField('chargeDuration', 'a number', 'The total time in seconds before the explosion detonates. This includes particle convergence and energy charging. Set to 0 to explode immediately.', { example: '1.5' }),
  optionField('power', 'a number', 'How strong the explosion is. Default is 100. Higher numbers create stronger explosions. Set to 0 for an explosion that does not push objects.', { example: '100' }),
];

/** Options for playThunderBolt() */
export const THUNDERBOLT_OPTIONS = [
  optionField('position', '[x, y, z]', 'Where the lightning strikes. Skip this to play it in front of you.', { example: '[0, 2, -8]' }),
  optionField('duration', 'a number', 'How many seconds the lightning stays active. Default is 2. Choose a value from 0 to 60.', { example: '5' }),
  optionField('power', 'a number', 'How strong each lightning impact is. Default is 100. Use 0 for a visual-only effect.', { example: '100' }),
];

/** Options for playTornado() */
export const TORNADO_OPTIONS = [
  optionField('position', '[x, y, z]', 'Where the tornado starts. Skip this to place it on the ground in front of you.', { example: '[10, 0, 5]' }),
  optionField('power', 'a number', 'Physical strength for the upcoming tornado physics. Default is 100; use 0 for no strength.', { example: '100' }),
  optionField('radius', 'a number from 0.05 to 10', 'The tornado size and future area of influence. Default is 1.', { example: '5' }),
];

export const ENABLE_PHYSICS_OPTIONS = [
  optionField('mass', 'a number', 'How heavy the object is.', { example: '1' }),
  optionField('bounciness', 'a number from 0 to 1', 'How much the object bounces.', { example: '0.5' }),
  optionField('friction', 'a number from 0 to 1', 'How much the object grips when it slides.', { example: '0.5' }),
];

export const SET_PHYSICS_OPTIONS = [
  optionField('enabled', 'true or false', 'Turn falling and being pushed on or off.', { example: 'true' }),
  ...ENABLE_PHYSICS_OPTIONS,
];

export const SET_COLLISION_OPTIONS = [
  optionField('enabled', 'true or false', 'Turn touch detection on or off.', { example: 'true' }),
];

export const PLAYER_SETTING_OPTIONS = [
  optionField('walkSpeed', 'a number', 'How fast the player walks. Must be 0 or greater.', { example: '8' }),
  optionField('jumpForce', 'a number', 'How strong the jump is. Must be 0 or greater.', { example: '12' }),
  optionField('gravity', 'a number', 'How fast the player falls. Must be 0 or greater.', { example: '20' }),
  optionField('airControl', 'a number from 0 to 1', 'How well you can steer while jumping (0 = none, 1 = full).', { example: '0.5' }),
  optionField('maxFallSpeed', 'a number', 'The fastest the player can fall.', { example: '40' }),
  optionField('acceleration', 'a number', 'How quickly the player reaches walk speed.', { example: '20' }),
  optionField('deceleration', 'a number', 'How quickly the player stops when you let go of WASD.', { example: '20' }),
  optionField('jumpCount', 'a whole number', 'How many jumps you get before you must land. Use 2 for a double jump.', { example: '2' }),
  optionField('movementEnabled', 'true or false', 'Set false to freeze walking and jumping. Looking around still works.', { example: 'true' }),
];

/** Global API completions */
export const API_DOCS = [
  {
    label: 'createDrone', kind: 'Function', detail: 'Create a wandering DroneA',
    doc: 'createDrone(options?)\n\nCreates a student DroneA in its default wander mode. The default position is 5 units in front of you. chase and capture default to false. attack is stored for a future phase. range controls the horizontal wander radius from its fixed starting point and defaults to 10. patrolSpeed and chaseSpeed set movement speed in world units per second; defaults are 2 and 3. You can create up to 30 Drones and 50 NPCs total in a level.\n\nExample:\nconst drone = createDrone({ position: [0, 2, 5] });\ndrone.chase = true;\ndrone.destroy();',
    options: [
      optionField('position', '[x, y, z]', 'Where to put the Drone. Skip to use a point in front of the camera.', { example: '[10, 2, 5]' }),
      optionField('chase', 'true or false', 'Allow the Drone to chase when detection behavior is enabled. Default false.', { example: 'false' }),
      optionField('attack', 'true or false', 'Reserved for future combat behavior. Default false.', { example: 'false' }),
      optionField('capture', 'true or false', 'Use DroneA caught behavior when the Player is detected. Default false.', { example: 'false' }),
      optionField('patrolSpeed', 'a number 0 or greater', 'Patrol speed in world units per second. Default 2.', { example: '2' }),
      optionField('chaseSpeed', 'a number 0 or greater', 'Chase speed in world units per second. Default 3.5.', { example: '3.5' }),
      optionField('range', 'a number 0 or greater', 'Horizontal wander radius from the Drone’s fixed starting point. Default 10; 0 disables wandering translation.', { example: '10' }),
    ],
    completion: call('createDrone', 'createDrone({\n\tposition: [0, 2, 5],\n\tchase: false,\n\tattack: false,\n\tcapture: false,\n\trange: 10\n})', undefined, { currentDronePositionAtAccept: true }),
  },
  {
    label: 'createHorse', kind: 'Function', detail: 'Create a wandering Horse NPC',
    doc: 'createHorse(options?)\n\nCreates a Horse at a fixed half-size (50% of its imported model). With no options, it appears on nearby ground about 5 units in front of you. chase enables detection and pursuit and defaults to false. patrolSpeed defaults to 2 (0–10); chaseSpeed defaults to 6 and is higher than patrolSpeed (0–15). Speed settings are readable and writable while the Horse is active. range controls wandering destinations around the spawn point (default 8; 0 disables wandering). Horses use ground navigation and do not attack. You can create up to 30 Horses and 50 NPCs total in a level.\n\nExample:\nconst horse = createHorse({ chase: true, patrolSpeed: 2, chaseSpeed: 6 });\nhorse.chaseSpeed = 8;\nhorse.destroy();',
    options: [
      optionField('position', '[x, y, z]', 'Where to put the Horse. Nearby ground is found automatically; a point well above the ground falls under gravity.', { example: '[0, 0, 5]' }),
      optionField('rotation', '[0, y, 0] degrees', 'Initial heading around Y. The Horse faces local +Z and stays upright.', { example: '[0, 90, 0]' }),
      optionField('chase', 'true or false', 'Enable player detection and pursuit at creation. Default false.', { example: 'true' }),
      optionField('patrolSpeed', 'a number from 0 to 10', 'Wandering and patrol speed in world units per second. Default 2.', { example: '2' }),
      optionField('chaseSpeed', 'a number from 0 to 15', 'Pursuit speed in world units per second. Defaults to 6, above patrolSpeed.', { example: '6' }),
      optionField('range', 'a number 0 or greater', 'Horse wander destination radius. Default 8; 0 disables wandering.', { example: '8' }),
      optionField('name', 'text', 'A name for this Horse.', { example: '"Clover"' }),
      optionField('duration', 'a number', 'How many seconds the Horse stays before disappearing.', { example: '20' }),
    ],
    completion: call('createHorse', 'createHorse({\n\tchase: false,\n\trange: 8\n})'),
  },
  {
    label: 'createWaypoint', kind: 'Function', detail: 'Create a waypoint route',
    doc: 'createWaypoint()\n\nCreates a visible waypoint route. Add destinations with route.addPoint(x, y, z). Waypoints are checked against the active level NavMesh.\n\nExample:\nconst route = createWaypoint();\nroute.addPoint(0, 0, 5);\nroute.addPoint(10, 0, 5);',
    completion: call('createWaypoint', 'createWaypoint()'),
  },
  ...['Green', 'Yellow', 'Blue'].map(color => ({
    label: `findDoor${color}`, kind: 'Function', detail: `Find the ${color.toLowerCase()} door, if there is one`,
    doc: `findDoor${color}()\n\nFinds the ${color.toLowerCase()} door in this level, or null if there isn't one.`,
    completion: call(`findDoor${color}`, `findDoor${color}()`),
  })),
  {
    label: 'findDoorRed', kind: 'Function', detail: 'Find the red door, if there is one',
    doc: "findDoorRed()\n\nFinds the red door in this level, or null if there isn't one.",
    completion: call('findDoorRed', 'findDoorRed()'),
  },
  ...['Green', 'Yellow', 'Blue'].map(color => ({
    label: `findKey${color}`, kind: 'Function', detail: `Find the ${color.toLowerCase()} key, if there is one`,
    doc: `findKey${color}()\n\nFinds the ${color.toLowerCase()} key in this level, or null if there isn't one.\nUse key.onCollision(callback) to run code when the player touches it.`,
    completion: call(`findKey${color}`, `findKey${color}()`),
  })),
  {
    label: 'findKeyRed', kind: 'Function', detail: 'Find the red key, if there is one',
    doc: "findKeyRed()\n\nFinds the first Red Key in this level, or null if there isn't one.\nUse key.onCollision(callback) to run code when the player touches it.",
    completion: call('findKeyRed', 'findKeyRed()'),
  },
  {
    label: 'getPlayerPosition', kind: 'Function', detail: 'Get where you are',
    doc: 'getPlayerPosition()\n\nReturns your player body position as a fresh [x, y, z] array.\n\nExample:\nprint(getPlayerPosition());',
    completion: call('getPlayerPosition', 'getPlayerPosition()'),
  },
  {
    label: 'setPlayerPosition', kind: 'Function', detail: 'Move yourself to a position',
    doc: 'setPlayerPosition([x, y, z])\n\nTeleports your player body and stops its movement. Your view follows at eye height. Use three finite numbers.\n\nExample:\nsetPlayerPosition([0, 5, -10]);',
    completion: call('setPlayerPosition', 'setPlayerPosition([${1:0}, ${2:5}, ${3:-10}])'),
  },
  {
    label: 'getPlayerDirection', kind: 'Function', detail: 'Get which way you face',
    doc: 'getPlayerDirection()\n\nReturns a fresh horizontal [x, 0, z] direction with length 1. Looking up or down does not change it. Forward starts along -Z.\n\nExample:\nprint(getPlayerDirection());',
    completion: call('getPlayerDirection', 'getPlayerDirection()'),
  },
  {
    label: 'getPlayerLookDirection', kind: 'Function', detail: 'Gets the direction the player is looking, including up and down.',
    doc: 'getPlayerLookDirection()\n\nReturns a fresh [x, y, z] direction with length 1. It follows the camera when you look up or down.\n\nExample:\nball.move(getPlayerLookDirection(), 20);',
    completion: call('getPlayerLookDirection', 'getPlayerLookDirection()'),
  },
  {
    label: 'setPlayerDirection', kind: 'Function', detail: 'Choose which way you face',
    doc: 'setPlayerDirection([x, y, z])\n\nFaces you horizontally in this direction, keeping how far you look up or down. Y is ignored; X and Z cannot both be zero. Use three finite numbers.\n\nExample:\nsetPlayerDirection([1, 0, 0]);',
    completion: call('setPlayerDirection', 'setPlayerDirection([${1:1}, ${2:0}, ${3:0}])'),
  },
  // Placement API uses the same gate as the runtime scope and Monaco declarations.
  ...(DEBUG_GOLD_STAR_ENABLED ? [{
    label: 'createGoldStar',
    kind: 'Function',
    detail: 'Place a spinning gold star',
    doc: 'createGoldStar(options?)\n\nPlaces a GoldStar with pulsing glow and glitter.\nReturns a GoldStar GameObject with the usual position, rotation, scale and object methods.\nTouch detection is on by default; physics is off.\nDefault scale: 20%. Spins on Y at 0.01 radians per frame.\nUse getSpinRate() and setSpinRate(rate) to read or change spin.\nPlayer contact destroys the star.\n\nExample:\nconst star = createGoldStar({ position: [0, 2, 0], scale: 20 });',
    options: SHAPE_OPTIONS,
    completion: call('createGoldStar', 'createGoldStar({\n\tscale: 20\n})'),
  }] : []),
  {
    label: 'createCube',
    kind: 'Function',
    detail: 'Create a cube in the game world',
    doc: 'createCube(options)\n\nCreates a cube.\n\nOptions: position, scale, color, physics, mass, name\n\nExample:\ncreateCube({ position: [0, 5, 0], color: "red" });',
    options: SHAPE_OPTIONS,
    completion: call(
      'createCube',
      'createCube({\n\tcolor: "${1:red}"\n})',
      'createCube({\n\tcolor: "${1:red}",\n\tphysics: true\n})'
    ),
  },
  {
    label: 'createSphere',
    kind: 'Function',
    detail: 'Create a sphere in the game world',
    doc: 'createSphere(options)\n\nCreates a sphere.\n\nOptions: position, scale, color, physics, mass, name',
    options: SHAPE_OPTIONS,
    completion: call(
      'createSphere',
      'createSphere({\n\tcolor: "${1:blue}"\n})',
      'createSphere({\n\tcolor: "${1:blue}",\n\tphysics: true\n})'
    ),
  },
  {
    label: 'createCone',
    kind: 'Function',
    detail: 'Create a cone',
    doc: 'createCone(options)',
    options: SHAPE_OPTIONS,
    completion: call(
      'createCone',
      'createCone({\n\tcolor: "${1:green}"\n})',
      'createCone({\n\tcolor: "${1:green}",\n\tphysics: true\n})'
    ),
  },
  {
    label: 'createCylinder',
    kind: 'Function',
    detail: 'Create a cylinder',
    doc: 'createCylinder(options)',
    options: SHAPE_OPTIONS,
    completion: call(
      'createCylinder',
      'createCylinder({\n\tcolor: "${1:yellow}"\n})',
      'createCylinder({\n\tcolor: "${1:yellow}",\n\tphysics: true\n})'
    ),
  },
  ...['Cube', 'Sphere', 'Cone', 'Cylinder'].map(shape => ({
    label: `createLight${shape}`,
    kind: 'Function',
    detail: `Create a glowing ${shape.toLowerCase()} with a real light`,
    doc: `createLight${shape}(options)\n\nCreates a ${shape.toLowerCase()} with visible emission and a shadow-free point light matching its color. It otherwise behaves like the standard shape.\n\nDefaults: lightIntensity 2, lightRadius 8. Limits: 10 active light shapes, intensity 0–10, radius above 0–30, and scale above 0–500%. Returns null when the active-light limit is reached. Destroying lights or resetting the scene restores the budget.\n\nExample:\nconst light = createLight${shape}({ color: "cyan", lightIntensity: 3, lightRadius: 10 });`,
    options: LIGHT_SHAPE_OPTIONS,
    completion: call(
      `createLight${shape}`,
      `createLight${shape}({\n\tcolor: "cyan"\n})`,
      `createLight${shape}({\n\tcolor: "cyan",\n\tlightIntensity: \${1:2},\n\tlightRadius: \${2:8}\n})`
    ),
  })),
  {
    label: 'createPlane',
    kind: 'Function',
    detail: 'Create a flat plane',
    doc: 'createPlane(options)',
    options: SHAPE_OPTIONS,
    completion: call(
      'createPlane',
      'createPlane({\n\tcolor: "${1:white}"\n})',
      'createPlane({\n\tcolor: "${1:white}"\n})'
    ),
  },
  {
    label: 'createGoldCoin',
    kind: 'Function',
    detail: 'Place a gold coin you can collect',
    doc: 'createGoldCoin(options?)\n\nPlaces a spinning, collectible coin. Default position is your body position with Y + 0.5. Scale uses percentages: 100 normal, 50 half, 200 double. Rotation uses degrees. A coin spawned touching you arms after you leave it; returning collects it with a sound.\n\nExample:\nconst coin = createGoldCoin({ scale: 70 });\ncoin.setSpinRate(2);',
    options: SHAPE_OPTIONS.map(option => option.name === 'position' ? { ...option, playerYOffset: 0.5 } : option),
    completion: call(
      'createGoldCoin',
      'createGoldCoin()',
      'createGoldCoin({\n\tscale: ${1:100}\n})'
    ),
  },
  {
    label: 'createCake',
    kind: 'Function',
    detail: 'Place a cake you can collect',
    doc: 'createCake(options)\n\nPlaces a cake in the world.\nIt notices when the player touches it, but it does not fall\nor get pushed (unless you call enablePhysics()).\n\nOptions: position, scale, color, name, collision, physics\n\nExample:\nconst cake = createCake({ position: [0, 1, 2] });\ncake.onCollision((other) => {\n  if (other && other.isPlayer()) {\n    cake.destroy();\n    print("Yum!");\n  }\n});',
    options: SHAPE_OPTIONS,
    completion: call(
      'createCake',
      'createCake({scale: ${1:1}})',
      undefined,
      { basic: 'createCake({scale: ${1:1}})' }
    ),
  },
  {
    label: 'playExplosion',
    kind: 'Function',
    detail: 'Play the ember explosion effect',
    doc: 'playExplosion(options)\n\nPlays a fire ember explosion in the 3D world.\nWith no arguments, it plays in front of you.\nYou can also pass a player or object to play it there.\n\nOptions: position, radius, chargeDuration, power\n\nExample:\nplayExplosion();\nplayExplosion({ position: [0, 2, -8], radius: 3, chargeDuration: 1.5, power: 100 });\nonKeyPressed("KeyE", () => playExplosion());',
    options: EXPLOSION_OPTIONS,
    completion: call(
      'playExplosion',
      'playExplosion()',
      'playExplosion({\n\tposition: [0, 2, -8],\n\tradius: ${1:3},\n\tchargeDuration: ${2:1.5},\n\tpower: ${3:100}\n})'
    ),
  },
  {
    label: 'playThunderBolt',
    kind: 'Function',
    detail: 'Play a lightning strike effect',
    doc: 'playThunderBolt(options)\n\nPlay a lightning strike effect. With no arguments, it plays in front of the camera. Pass a player or object to play it at that game object’s location.\n\nOptions: position, duration, power\n\nExample:\nplayThunderBolt();\nplayThunderBolt({ position: [0, 2, -8], duration: 5, power: 250 });',
    options: THUNDERBOLT_OPTIONS,
    completion: call(
      'playThunderBolt',
      'playThunderBolt()',
      'playThunderBolt({\n\tposition: [0, 2, -8],\n\tduration: ${1:2},\n\tpower: ${2:100}\n})'
    ),
  },
  {
    label: 'playTornado',
    kind: 'Function',
    detail: 'Play a swirling tornado effect',
    doc: 'playTornado(options?)\n\nPlays the full Tornado effect on the ground. With no position, it appears in front of you.\n\nOptions: position, power, radius\n\nExample:\nplayTornado();\nplayTornado({ position: [10, 0, 5] });\nplayTornado({ position: [10, 0, 5], power: 200, radius: 5 });',
    options: TORNADO_OPTIONS,
    completion: call(
      'playTornado',
      'playTornado()',
      'playTornado({\n\tposition: [10, 0, 5],\n\tpower: ${1:100},\n\tradius: ${2:1}\n})'
    ),
  },

  {
    label: 'print',
    kind: 'Function',
    detail: 'Show text on screen',
    doc: 'print(text, options)\n\nShows text in the game for 10 seconds (then it disappears).\n\nOptions:\n  x, y     – screen position in pixels\n  color    – CSS color\n  size     – font size in pixels\n  duration – how many seconds to show (default 10)\n\nLines that share the same x and y stack together.\nWhen a line expires, the ones below it move up.\n\nprint("Hello!");\nprint("Stay longer", { duration: 30 });',
    options: PRINT_OPTIONS,
    completion: call('print', 'print("${1:Hello!}")'),
  },
  {
    label: 'setText',
    kind: 'Function',
    detail: 'Set named text on screen',
    doc: 'setText(id, text, options)',
    options: PRINT_OPTIONS,
    completion: call('setText', 'setText("${1:score}", "${2:Score: 0}")'),
  },
  {
    label: 'clearText',
    kind: 'Function',
    detail: 'Remove all screen text',
    doc: 'clearText()',
    completion: call('clearText', 'clearText()'),
  },
  {
    label: 'update',
    kind: 'Function',
    detail: 'Run code every frame',
    doc: 'update(callback)\n\nCalls your function every frame.\n\nExample:\nupdate((dt) => {\n  cube.rotation.y += 1;\n});',
    completion: call('update', 'update((${1:dt}) => {\n\t${0}\n})'),
  },
  {
    label: 'onUpdate',
    kind: 'Function',
    detail: 'Run code every frame (alias for update)',
    doc: 'onUpdate(callback)',
    completion: call('onUpdate', 'onUpdate((${1:dt}) => {\n\t${0}\n})'),
  },
  {
    label: 'wait',
    kind: 'Function',
    detail: 'Wait for milliseconds',
    doc: 'await wait(ms)\n\nPauses for the given number of milliseconds.',
    completion: call('wait', 'wait(${1:1000})', 'wait(${1:1000})', { leadingKeyword: 'await' }),
  },
  {
    label: 'random',
    kind: 'Function',
    detail: 'Random number between min and max',
    doc: 'random(min, max)',
    completion: call('random', 'random(${1:0}, ${2:10})'),
  },
  {
    label: 'distance',
    kind: 'Function',
    detail: 'Distance between two objects',
    doc: 'distance(a, b)',
    completion: call('distance', 'distance(${1:objectA}, ${2:objectB})'),
  },
  {
    label: 'destroy',
    kind: 'Function',
    detail: 'Remove an object from the world',
    doc: 'destroy(object)\n\nRemoves the object from the scene and physics.',
    completion: call('destroy', 'destroy(${1:object})'),
  },
  {
    label: 'findObject',
    kind: 'Function',
    detail: 'Find an object by name',
    doc: 'findObject(name)',
    completion: call('findObject', 'findObject("${1:name}")'),
  },
  {
    label: 'findPlayer',
    kind: 'Function',
    detail: 'Get the player you control',
    doc: 'findPlayer()\n\nFinds the player character (the person you walk around as).\nUse this to change walk speed, jump, or check if you are on the ground.\n\nExample:\nconst player = findPlayer();\nplayer.setWalkSpeed(8);\nif (player.isGrounded()) {\n  print("Standing!");\n}',
    completion: call('findPlayer', 'findPlayer()'),
  },
  {
    label: 'isKeyDown',
    kind: 'Function',
    detail: 'Check if a key is pressed',
    doc: 'isKeyDown(keyCode)\n\nReturns true if the key is currently held down.',
    completion: call('isKeyDown', 'isKeyDown("${1:Space}")'),
  },
  {
    label: 'onKeyDown',
    kind: 'Function',
    detail: 'Run code when a key is held down',
    doc: 'onKeyDown(key, callback)\n\nRuns your function when the key is down.\nIf you hold the key, this can fire again (keyboard repeat).\n\nUse onKeyPressed if you want it to run only once.\n\nExample:\nonKeyDown("KeyE", () => {\n  print("E is down");\n});',
    completion: call('onKeyDown', 'onKeyDown("${1:KeyE}", () => {\n\t${0}\n})'),
  },
  {
    label: 'onKeyPressed',
    kind: 'Function',
    detail: 'Run code once when a key is first pressed',
    doc: 'onKeyPressed(key, callback)\n\nRuns your function once when the key is first pressed.\nIt does not keep firing while you hold the key.\n\nExample:\nonKeyPressed("KeyE", () => {\n  print("You pressed E!");\n});',
    completion: call('onKeyPressed', 'onKeyPressed("${1:KeyE}", () => {\n\t${0}\n})'),
  },
  {
    label: 'onKeyReleased',
    kind: 'Function',
    detail: 'Run code when a key is let go',
    doc: 'onKeyReleased(key, callback)\n\nRuns your function when you let go of the key.\n\nExample:\nonKeyReleased("KeyE", () => {\n  print("You let go of E!");\n});',
    completion: call('onKeyReleased', 'onKeyReleased("${1:KeyE}", () => {\n\t${0}\n})'),
  },
  {
    label: 'console',
    kind: 'Property',
    detail: 'Lets your code send useful messages to the Console.',
    expandableDoc: true,
    doc: 'console.log(message)\n\nSafe console methods:\n  log, info, debug, warn, error\n  clear, assert, table\n  time, timeLog, timeEnd\n  count, countReset\n  group, groupCollapsed, groupEnd',
    completion: ident('console'),
  },
];

/** Beginner-friendly JavaScript statement templates. */
export const KEYWORD_DOCS = [
  statement('if', 'if (condition) {\n\t\n}', 'if (${1:condition}) {\n\t${0}\n}', '// Check if a condition is true\nif (${1:condition}) {\n\t// Code here runs when the condition is true\n\t${0}\n}'),
  statement('if else', 'if (condition) {\n\t\n} else {\n\t\n}', 'if (${1:condition}) {\n\t${2}\n} else {\n\t${0}\n}', '// Choose between two paths\nif (${1:condition}) {\n\t// Code here runs when the condition is true\n\t${2}\n} else {\n\t// Code here runs otherwise\n\t${0}\n}'),
  statement('function', 'function myFunction() {\n\t\n}', 'function ${1:myFunction}() {\n\t${2}\n}\n${0}', '// Create a function you can call later\nfunction ${1:myFunction}() {\n\t${2:// Your code here}\n}\n\n${0}'),
  statement('for', 'for (;;) {\n\t\n}', 'for (let i = 0; i < ${1:5}; i++) {\n\t${0}\n}', '// Repeat this code 5 times\nfor (let i = 0; i < ${1:5}; i++) {\n\t// Code to repeat\n\t${0}\n}'),
  statement('while', 'while (condition) {\n\t\n}', 'while (${1:condition}) {\n\t${0}\n}', '// Repeat while this condition is true\nwhile (${1:condition}) {\n\t// Code to repeat\n\t// Make sure the condition can eventually become false\n\t${0}\n}'),
];

/** Object member completions (shown after cube.) */
export const MEMBER_DOCS = [
  { label: 'chase', kind: 'Property', detail: 'Allow this NPC to pursue the Player', doc: 'chase\n\nReadable and writable. Defaults to false. Drones and Horses detect and pursue the Player using their species-specific movement.', completion: ident('chase', 'chase = ${1:true}') },
  { label: 'patrolSpeed', kind: 'Property', detail: 'Horse wandering and patrol speed', doc: 'horse.patrolSpeed\n\nReadable and writable. World units per second, from 0 to 10. Defaults to 2; changes apply during the current activity.', completion: ident('patrolSpeed', 'patrolSpeed = ${1:2}') },
  { label: 'chaseSpeed', kind: 'Property', detail: 'Horse player pursuit speed', doc: 'horse.chaseSpeed\n\nReadable and writable. World units per second, from 0 to 15. Defaults to 6, above patrolSpeed. Distant pursuit uses this speed; close approach eases toward patrolSpeed.', completion: ident('chaseSpeed', 'chaseSpeed = ${1:6}') },
  { label: 'attack', kind: 'Property', detail: 'Reserved Drone behavior setting', doc: 'drone.attack\n\nReadable and writable boolean reserved for future combat behavior. It currently has no gameplay effect.', completion: ident('attack', 'attack = ${1:false}') },
  { label: 'capture', kind: 'Property', detail: 'Enable the existing caught behavior', doc: 'drone.capture\n\nReadable and writable. Defaults to false. When true, uses DroneA detection and caught behavior.', completion: ident('capture', 'capture = ${1:true}') },
  { label: 'range', kind: 'Property', detail: 'NPC wander radius', doc: 'range\n\nReadable and writable nonnegative number. Defaults to 10 for Drones and 8 for Horses. Controls wandering around the starting point; 0 disables wandering.', completion: ident('range', 'range = ${1:10}') },
  { label: 'movementMode', kind: 'Property', detail: 'Current NPC movement mode', doc: 'drone.movementMode\n\nRead-only. Returns "wander" or "waypoint" (Horses can also return "idle"). Use followWaypoint() or wander() to change the mode.', completion: ident('movementMode') },
  { label: 'followWaypoint', kind: 'Method', detail: 'Follow a waypoint route', doc: 'followWaypoint(patrol, idleFrequency?)\n\nMakes a Horse or Drone follow the ordered points in a waypoint system created with createWaypoint(). idleFrequency is a number from 0 (never stop) to 100 (frequent, longer rests).', completion: call('followWaypoint', 'followWaypoint(${1:patrol}, ${2:0})') },
  { label: 'wander', kind: 'Method', detail: 'Switch this NPC to Wander mode', doc: 'wander(resetOrigin?)\n\nResumes wandering around the established starting area. Pass true to reset the origin when safely grounded.', completion: call('wander', 'wander(${1:false})') },
  { label: 'setWanderRange', kind: 'Method', detail: 'Set Horse wander radius', doc: 'horse.setWanderRange(distance)\n\nSets a nonnegative wander destination radius. 0 disables wandering.', completion: call('setWanderRange', 'setWanderRange(${1:8})') },
  { label: 'setWanderMode', kind: 'Method', detail: 'Enable or disable Horse wandering', doc: 'horse.setWanderMode(enabled)\n\nTrue resumes wandering instead of waypoint patrol. False disables wandering without cancelling patrol or chase.', completion: call('setWanderMode', 'setWanderMode(${1:true})') },
  { label: 'destroy', kind: 'Method', detail: 'Remove this object', doc: 'destroy()\n\nRemoves this object and releases the resources it owns.', completion: call('destroy', 'destroy()') },
  { label: 'x', kind: 'Property', detail: 'X coordinate or component', doc: 'point.x\n\nReads or changes the horizontal X component.', completion: ident('x') },
  { label: 'y', kind: 'Property', detail: 'Y coordinate or component', doc: 'point.y\n\nReads or changes the vertical Y component.', completion: ident('y') },
  { label: 'z', kind: 'Property', detail: 'Z coordinate or component', doc: 'point.z\n\nReads or changes the depth Z component.', completion: ident('z') },
  { label: 'set', kind: 'Method', detail: 'Set all three vector components',
    doc: 'vector.set(x, y, z)\n\nSets the X, Y, and Z components of this position, rotation, or scale vector.',
    completion: call('set', 'set(${1:0}, ${2:0}, ${3:0})') },
  { label: 'length', kind: 'Property', detail: 'Number of items or characters',
    doc: 'value.length\n\nFor a list, returns its number of items. For text, returns its number of characters.', completion: ident('length') },
  { label: 'includes', kind: 'Method', detail: 'Check whether a list contains a value',
    doc: 'list.includes(value)\n\nReturns true when the list contains the given value.', completion: call('includes', 'includes(${1:value})') },
  { label: 'indexOf', kind: 'Method', detail: 'Find a value in a list',
    doc: 'list.indexOf(value)\n\nReturns the position of the first matching item, or -1 if the list does not contain it.', completion: call('indexOf', 'indexOf(${1:value})') },
  { label: 'join', kind: 'Method', detail: 'Join list items into text',
    doc: 'list.join(separator)\n\nCombines the list items into text, using the separator between items.', completion: call('join', 'join("${1:, }")') },
  { label: 'slice', kind: 'Method', detail: 'Copy part of a list or text',
    doc: 'value.slice(start, end)\n\nReturns a copy of a list range or part of a text value.', completion: call('slice', 'slice(${1:0}, ${2:1})') },
  { label: 'map', kind: 'Method', detail: 'Make a new list by changing each item',
    doc: 'list.map(callback)\n\nRuns a callback for each item and returns a new list of its results.', completion: call('map', 'map((${1:item}) => ${2:item})') },
  { label: 'filter', kind: 'Method', detail: 'Make a list containing matching items',
    doc: 'list.filter(callback)\n\nReturns a new list with only the items accepted by the callback.', completion: call('filter', 'filter((${1:item}) => ${2:true})') },
  { label: 'forEach', kind: 'Method', detail: 'Run code once for each list item',
    doc: 'list.forEach(callback)\n\nRuns the callback once for every item in the list.', completion: call('forEach', 'forEach((${1:item}) => {\n\t${0}\n})') },
  { label: 'push', kind: 'Method', detail: 'Add an item to the end of a list',
    doc: 'list.push(value)\n\nAdds the given item to the end of the list.', completion: call('push', 'push(${1:value})') },
  { label: 'pop', kind: 'Method', detail: 'Remove the last item from a list',
    doc: 'list.pop()\n\nRemoves and returns the last item in the list.', completion: call('pop', 'pop()') },
  { label: 'displayName', kind: 'Property', detail: 'Name shown for this waypoint route',
    doc: 'route.displayName\n\nThe display name captured when this route was assigned to a variable.', completion: ident('displayName') },
  {
    label: 'addPoint', kind: 'Method', detail: 'Add a waypoint at a world position',
    doc: 'route.addPoint(x, y, z)\n\nAdds a destination to the end of the route. You can also pass [x, y, z] or { x, y, z }. Nearby NavMesh positions are checked and snapped safely. Selecting this completion inserts your current Player coordinates.\n\nExample:\nroute.addPoint(12.35, 0.9, -8.42);',
    completion: call('addPoint', 'addPoint(0, 0, 0)', 'addPoint(0, 0, 0)', { currentPositionAtAccept: true }),
    currentPositionAtAccept: true,
  },
  {
    label: 'removePoint', kind: 'Method', detail: 'Remove a waypoint by its one-based number',
    doc: 'route.removePoint(index)\n\nRemoves the numbered waypoint. Waypoint numbers start at 1, so removePoint(1) removes the first point.\n\nExample:\nroute.removePoint(2);',
    completion: call('removePoint', 'removePoint(${1:1})'),
  },
  {
    label: 'clear', kind: 'Method', detail: 'Clear the current contents',
    doc: 'clear()\n\nRemoves the current contents without deleting the object. The object can be used again afterward.',
    completion: call('clear', 'clear()'),
  },
  { label: 'visible', kind: 'Property', detail: 'Show or hide all route visuals',
    doc: 'route.visible\n\nSet true to show markers and route lines. Set false to hide the visuals while keeping the waypoint data.',
    completion: ident('visible', 'visible = ${1:true}') },
  { label: 'loop', kind: 'Property', detail: 'Connect the last waypoint back to the first',
    doc: 'route.loop\n\nSet true to add a closing route segment from the final waypoint back to Waypoint 1. It defaults to false.',
    completion: ident('loop', 'loop = ${1:true}') },
  { label: 'count', kind: 'Property', detail: 'Read how many waypoints are in this route',
    doc: 'route.count\n\nRead-only number of waypoints in the route.', completion: ident('count') },
  {
    label: 'lockDoor', kind: 'Method', detail: 'Lock or unlock a door',
    doc: 'door.lockDoor(locked)\n\nUse true to lock the door or false to unlock it.',
    completion: call('lockDoor', 'lockDoor(${1:true})'),
  },
  { label: 'getSpinRate', kind: 'Method', detail: 'Read collectible spin rate', doc: 'star.getSpinRate()\n\nGoldCoin: speed multiplier, default 1. GoldStar: radians per frame, default 0.01.', completion: call('getSpinRate', 'getSpinRate()') },
  { label: 'setSpinRate', kind: 'Method', detail: 'Set collectible spin rate', doc: 'star.setSpinRate(rate)\n\nGoldCoin uses a speed multiplier: 0 stops, 0.5 half, 1 normal, 2 double. GoldStar uses radians per frame. Use 0 to stop or a negative number to reverse. Returns the star.', completion: call('setSpinRate', 'setSpinRate(${1:0.01})') },
  {
    label: 'move', kind: 'Method', detail: 'Pushes the object in a direction.',
    doc: 'object.move(direction, force)\n\ndirection — The direction the object should move.\nforce — The requested change in speed.\n\nThe direction is adjusted to length 1, and mass is accounted for so the same force gives the same acceleration at every scale. Physics turns on automatically if needed.\n\nExample:\nball.move(getPlayerLookDirection(), 20);',
    completion: call('move', 'move(${1:direction}, ${2:5})'),
  },

  { label: 'position', kind: 'Property', detail: 'Object position (x, y, z)', completion: ident('position') },
  { label: 'rotation', kind: 'Property', detail: 'Object rotation in degrees (x, y, z)', completion: ident('rotation') },
  { label: 'scale', kind: 'Property', detail: 'Object scale in percent (100 is normal)', completion: ident('scale') },
  { label: 'color', kind: 'Property', detail: 'Set object color', completion: ident('color', 'color = "${1:red}"') },
  { label: 'lightIntensity', kind: 'Property', detail: 'Light brightness (0 to 10)', doc: 'light.lightIntensity\n\nReads or changes light brightness. Must be finite and from 0 to 10.', completion: ident('lightIntensity', 'lightIntensity = ${1:2}') },
  { label: 'lightRadius', kind: 'Property', detail: 'Light reach (above 0 to 30)', doc: 'light.lightRadius\n\nReads or changes how far the light reaches. Must be finite, above 0, and no more than 30.', completion: ident('lightRadius', 'lightRadius = ${1:8}') },
  { label: 'setColor', kind: 'Method', detail: 'Set object color', completion: call('setColor', 'setColor("${1:red}")') },
  { label: 'setLightIntensity', kind: 'Method', detail: 'Set light brightness (0 to 10)', doc: 'light.setLightIntensity(value)\n\nSets bounded light brightness and returns the light shape.', completion: call('setLightIntensity', 'setLightIntensity(${1:2})') },
  { label: 'setLightRadius', kind: 'Method', detail: 'Set light reach (above 0 to 30)', doc: 'light.setLightRadius(value)\n\nSets bounded light reach and returns the light shape.', completion: call('setLightRadius', 'setLightRadius(${1:8})') },
  { label: 'setScale', kind: 'Method', detail: 'Set object scale in percent', completion: call('setScale', 'setScale(${1:100}, ${2:100}, ${3:100})') },
  { label: 'rotate', kind: 'Method', detail: 'Rotate by degrees', completion: call('rotate', 'rotate(${1:0}, ${2:45}, ${3:0})') },
  {
    label: 'enablePhysics',
    kind: 'Method',
    detail: 'Make this object fall and get pushed',
    doc: 'object.enablePhysics()\n\nTurns on gravity and momentum.\nThe object becomes solid (the player cannot walk through it).\nThis is separate from enableCollision().',
    completion: call('enablePhysics', 'enablePhysics()'),
    options: ENABLE_PHYSICS_OPTIONS,
  },
  {
    label: 'disablePhysics',
    kind: 'Method',
    detail: 'Stop falling and being pushed',
    doc: 'object.disablePhysics()\n\nTurns off gravity and momentum.\nCollision detection stays on if you already enabled it.',
    completion: call('disablePhysics', 'disablePhysics()'),
  },
  { label: 'setPhysics', kind: 'Method', detail: 'Configure physics', completion: call('setPhysics', 'setPhysics({ enabled: true })', 'setPhysics({ enabled: true, mass: ${1:1} })'), options: SET_PHYSICS_OPTIONS },
  {
    label: 'enableCollision',
    kind: 'Method',
    detail: 'Notice when something touches this object',
    doc: 'object.enableCollision()\n\nStart noticing touches without making the object fall.\nThe player can walk through it (great for coins).\n\nExample:\ncoin.enableCollision();\ncoin.onCollision((other) => {\n  if (other && other.isPlayer()) coin.destroy();\n});',
    completion: call('enableCollision', 'enableCollision()'),
  },
  {
    label: 'disableCollision',
    kind: 'Method',
    detail: 'Stop noticing touches',
    completion: call('disableCollision', 'disableCollision()'),
  },
  {
    label: 'setCollision',
    kind: 'Method',
    detail: 'Turn collision detection on or off',
    completion: call('setCollision', 'setCollision({ enabled: true })', 'setCollision({ enabled: ${1:true} })'),
    options: SET_COLLISION_OPTIONS,
  },
  { label: 'physicsEnabled', kind: 'Property', detail: 'True if this object can fall', completion: ident('physicsEnabled') },
  { label: 'collisionEnabled', kind: 'Property', detail: 'True if this object notices touches', completion: ident('collisionEnabled') },
  { label: 'destroy', kind: 'Method', detail: 'Remove this object', completion: call('destroy', 'destroy()') },
  { label: 'name', kind: 'Property', detail: 'Object name', completion: ident('name') },
  { label: 'mass', kind: 'Property', detail: 'Object mass', completion: ident('mass', 'mass = ${1:1}') },
  { label: 'bounciness', kind: 'Property', detail: 'Object bounciness (0-1)', completion: ident('bounciness', 'bounciness = ${1:0.5}') },
  { label: 'friction', kind: 'Property', detail: 'Object friction (0-1)', completion: ident('friction', 'friction = ${1:0.5}') },
  {
    label: 'onClick',
    kind: 'Method',
    detail: 'Run code when this object is clicked',
    doc: 'object.onClick(callback)\n\nRuns your function when this object is clicked.\nThe callback receives an event with point, distance, and gameObject.\n\nExample:\ncube.onClick((event) => {\n  cube.color = "red";\n  print(event.point);\n});',
    completion: call('onClick', 'onClick((${1:event}) => {\n\t${0}\n})'),
  },
  {
    label: 'onCollision',
    kind: 'Method',
    detail: 'Run code when this object starts touching something',
    doc: 'object.onCollision(callback)\n\nRuns your function once when this object starts touching something.\nIt does not keep firing every frame while they stay touching.\n`other` is the thing you hit (use other.isPlayer() for the player),\nor null for the ground or level.\n\nThis turns on collision detection. It does NOT turn on gravity.\nCollectibles (coins, cake) already detect touches by default.\n\nExample:\ncoin.onCollision((other) => {\n  if (other && other.isPlayer()) {\n    coin.destroy();\n    print("You got the coin!");\n  }\n});',
    completion: call('onCollision', 'onCollision((${1:other}) => {\n\t// Run this code when this object touches something\n\tif (${1:other}) {\n\t\t// ${1:other} is the object that was touched\n\t\t${0}\n\t}\n})'),
  },
  {
    label: 'isPlayer',
    kind: 'Method',
    detail: 'True if this is the player',
    doc: 'other.isPlayer()\n\nReturns true only for the player you control.\nUse this inside onCollision to detect player touches.\n\nExample:\nif (other.isPlayer()) {\n  print("The player touched me!");\n}',
    completion: call('isPlayer', 'isPlayer()'),
  },
  { label: 'stop', kind: 'Method', detail: 'Stop this visual effect',
    doc: 'handle.stop()\n\nStops this effect and its gameplay behavior.', completion: call('stop', 'stop()') },
  { label: 'dispose', kind: 'Method', detail: 'Cancel and release this visual effect',
    doc: 'handle.dispose()\n\nCancels this effect and releases its owned resources.', completion: call('dispose', 'dispose()') },
  { label: 'pause', kind: 'Method', detail: 'Pause this visual effect',
    doc: 'handle.pause()\n\nPauses this effect while keeping its handle available.', completion: call('pause', 'pause()') },
  { label: 'resume', kind: 'Method', detail: 'Resume this visual effect',
    doc: 'handle.resume()\n\nResumes an effect that was paused.', completion: call('resume', 'resume()') },
  { label: 'setPosition', kind: 'Method', detail: 'Move this visual effect',
    doc: 'handle.setPosition(x, y, z)\n\nMoves this effect to a new world position.', completion: call('setPosition', 'setPosition(${1:0}, ${2:0}, ${3:0})') },
  { label: 'isFinished', kind: 'Method', detail: 'Check whether this effect has finished',
    doc: 'handle.isFinished()\n\nReturns true when this effect has finished or was cancelled.', completion: call('isFinished', 'isFinished()') },
];

/** Shown after player. */
export const PLAYER_DOCS = [
  { label: 'isPlayer', kind: 'Method', detail: 'True — this is the player', doc: 'player.isPlayer()\n\nReturns true only for the player you control.\n\nExample:\nconst player = findPlayer();\nconsole.log(player.isPlayer());', completion: call('isPlayer', 'isPlayer()') },
  { label: 'isGrounded', kind: 'Method', detail: 'True if standing on the ground', doc: 'player.isGrounded()\n\nReturns true when the player is standing on the ground\nor a platform.\n\nExample:\nif (player.isGrounded()) {\n  print("You are standing on the ground!");\n}', completion: call('isGrounded', 'isGrounded()') },
  { label: 'position', kind: 'Property', detail: 'Player position (x, y, z)', completion: ident('position') },
  { label: 'name', kind: 'Property', detail: 'Player name', completion: ident('name') },
  { label: 'onCollision', kind: 'Method', detail: 'Run code when the player starts touching something', doc: 'player.onCollision(callback)\n\nRuns once when the player starts touching an object.\n\nExample:\nfindPlayer().onCollision((other) => {\n  if (other) print("Bumped into something!");\n});', completion: call('onCollision', 'onCollision((${1:other}) => {\n\t${0}\n})') },
  { label: 'setWalkSpeed', kind: 'Method', detail: 'How fast the player walks', doc: 'player.setWalkSpeed(speed)\n\nChanges how fast the player walks.\n\nspeed — Walking speed. Must be 0 or greater.\n\nExample:\nplayer.setWalkSpeed(8);', completion: call('setWalkSpeed', 'setWalkSpeed(${1:8})') },
  { label: 'getWalkSpeed', kind: 'Method', detail: 'Read the walk speed', doc: 'player.getWalkSpeed()\n\nReturns the current walk speed.\n\nExample:\nconsole.log(player.getWalkSpeed());', completion: call('getWalkSpeed', 'getWalkSpeed()') },
  { label: 'setJumpForce', kind: 'Method', detail: 'How high the player jumps', doc: 'player.setJumpForce(force)\n\nChanges how strong the jump is.\n\nforce — Jump power. Must be 0 or greater.\n\nExample:\nplayer.setJumpForce(12);', completion: call('setJumpForce', 'setJumpForce(${1:12})') },
  { label: 'getJumpForce', kind: 'Method', detail: 'Read the jump force', doc: 'player.getJumpForce()\n\nReturns the current jump force.\n\nExample:\nconsole.log(player.getJumpForce());', completion: call('getJumpForce', 'getJumpForce()') },
  { label: 'setGravity', kind: 'Method', detail: 'How strongly the player is pulled down', doc: 'player.setGravity(gravity)\n\nChanges how fast the player falls.\nThis only affects the player, not other objects.\n\ngravity — Fall strength. Must be 0 or greater.\n\nExample:\nplayer.setGravity(20);', completion: call('setGravity', 'setGravity(${1:20})') },
  { label: 'getGravity', kind: 'Method', detail: 'Read player gravity', doc: 'player.getGravity()\n\nReturns the player gravity strength.\n\nExample:\nconsole.log(player.getGravity());', completion: call('getGravity', 'getGravity()') },
  { label: 'setAirControl', kind: 'Method', detail: 'How much you can steer in the air', doc: 'player.setAirControl(value)\n\nHow well you can steer while jumping (0 = none, 1 = full).\n\nExample:\nplayer.setAirControl(0.5);', completion: call('setAirControl', 'setAirControl(${1:1})') },
  { label: 'getAirControl', kind: 'Method', detail: 'Read air control', doc: 'player.getAirControl()\n\nReturns air control from 0 to 1.', completion: call('getAirControl', 'getAirControl()') },
  { label: 'setMaxFallSpeed', kind: 'Method', detail: 'Fastest the player can fall', doc: 'player.setMaxFallSpeed(speed)\n\nLimits how fast the player can fall.\n\nExample:\nplayer.setMaxFallSpeed(40);', completion: call('setMaxFallSpeed', 'setMaxFallSpeed(${1:40})') },
  { label: 'getMaxFallSpeed', kind: 'Method', detail: 'Read the max fall speed', doc: 'player.getMaxFallSpeed()\n\nReturns the maximum fall speed.', completion: call('getMaxFallSpeed', 'getMaxFallSpeed()') },
  { label: 'setAcceleration', kind: 'Method', detail: 'How quickly the player speeds up', doc: 'player.setAcceleration(value)\n\nHow quickly the player reaches walk speed.\nA very large number feels instant (the default).\n\nExample:\nplayer.setAcceleration(20);', completion: call('setAcceleration', 'setAcceleration(${1:20})') },
  { label: 'getAcceleration', kind: 'Method', detail: 'Read acceleration', doc: 'player.getAcceleration()\n\nReturns how quickly the player speeds up.', completion: call('getAcceleration', 'getAcceleration()') },
  { label: 'setDeceleration', kind: 'Method', detail: 'How quickly the player slows down', doc: 'player.setDeceleration(value)\n\nHow quickly the player stops when you let go of WASD.\n\nExample:\nplayer.setDeceleration(20);', completion: call('setDeceleration', 'setDeceleration(${1:20})') },
  { label: 'getDeceleration', kind: 'Method', detail: 'Read deceleration', doc: 'player.getDeceleration()\n\nReturns how quickly the player slows down.', completion: call('getDeceleration', 'getDeceleration()') },
  { label: 'setJumpCount', kind: 'Method', detail: 'How many jumps before landing', doc: 'player.setJumpCount(count)\n\nHow many times you can jump before you must land.\nUse 1 for a normal jump. Use 2 for a double jump.\n\nExample:\nplayer.setJumpCount(2);', completion: call('setJumpCount', 'setJumpCount(${1:1})') },
  { label: 'getJumpCount', kind: 'Method', detail: 'Read the jump count', doc: 'player.getJumpCount()\n\nReturns how many jumps you get before landing.', completion: call('getJumpCount', 'getJumpCount()') },
  { label: 'setMovementEnabled', kind: 'Method', detail: 'Turn walking and jumping on or off', doc: 'player.setMovementEnabled(enabled)\n\nSet false to freeze walking and jumping.\nLooking around still works.\n\nExample:\nplayer.setMovementEnabled(false);', completion: call('setMovementEnabled', 'setMovementEnabled(${1:true})') },
  { label: 'getMovementEnabled', kind: 'Method', detail: 'Is walking enabled?', doc: 'player.getMovementEnabled()\n\nReturns true if the player can walk and jump.', completion: call('getMovementEnabled', 'getMovementEnabled()') },
  {
    label: 'setSettings',
    kind: 'Method',
    detail: 'Change several player settings at once',
    doc: 'player.setSettings(settings)\n\nChange several player settings at once.\n\nExample:\nplayer.setSettings({\n  walkSpeed: 8,\n  jumpForce: 12,\n  gravity: 20\n});',
    options: PLAYER_SETTING_OPTIONS,
    completion: call(
      'setSettings',
      'setSettings({\n\twalkSpeed: ${1:8},\n\tjumpForce: ${2:12}\n})',
      'setSettings({\n\twalkSpeed: ${1:8},\n\tjumpForce: ${2:12},\n\tgravity: ${3:20}\n})'
    ),
  },
  { label: 'getSettings', kind: 'Method', detail: 'Read all player settings', doc: 'player.getSettings()\n\nReturns an object with the current player settings.\n\nExample:\nconsole.log(player.getSettings());', completion: call('getSettings', 'getSettings()') },
];

/** Shown after console. */
export const CONSOLE_DOCS = [
  { label: 'log', kind: 'Method', detail: 'Print a message', doc: 'console.log(message)\n\nWrites a message to the Console panel.', completion: call('log', 'log(${1:"Hello!"})') },
  { label: 'info', kind: 'Method', detail: 'Print an info message', doc: 'console.info(message)', completion: call('info', 'info(${1:"Hello!"})') },
  { label: 'debug', kind: 'Method', detail: 'Print a debug message', doc: 'console.debug(message)', completion: call('debug', 'debug(${1:"Hello!"})') },
  { label: 'warn', kind: 'Method', detail: 'Print a warning', doc: 'console.warn(message)', completion: call('warn', 'warn(${1:"Careful!"})') },
  { label: 'error', kind: 'Method', detail: 'Print an error', doc: 'console.error(message)', completion: call('error', 'error(${1:"Oops!"})') },
  { label: 'clear', kind: 'Method', detail: 'Clear the current contents', doc: 'clear()\n\nRemoves the current contents without deleting the object. The object can be used again afterward.', completion: call('clear', 'clear()') },
  { label: 'assert', kind: 'Method', detail: 'Warn if something is not true', doc: 'console.assert(ok, message)\n\nPrints an error only if ok is false.', completion: call('assert', 'assert(${1:true}, "${2:message}")') },
  { label: 'table', kind: 'Method', detail: 'Print a list or object as lines', doc: 'console.table(data)', completion: call('table', 'table(${1:data})') },
  { label: 'time', kind: 'Method', detail: 'Start a timer', doc: 'console.time(label)', completion: call('time', 'time("${1:default}")') },
  { label: 'timeLog', kind: 'Method', detail: 'Print how long a timer has run', doc: 'console.timeLog(label)', completion: call('timeLog', 'timeLog("${1:default}")') },
  { label: 'timeEnd', kind: 'Method', detail: 'Stop a timer and print the time', doc: 'console.timeEnd(label)', completion: call('timeEnd', 'timeEnd("${1:default}")') },
  { label: 'count', kind: 'Method', detail: 'Count how many times this ran', doc: 'console.count(label)', completion: call('count', 'count("${1:default}")') },
  { label: 'countReset', kind: 'Method', detail: 'Reset a counter', doc: 'console.countReset(label)', completion: call('countReset', 'countReset("${1:default}")') },
  { label: 'group', kind: 'Method', detail: 'Start an indented group', doc: 'console.group(title)', completion: call('group', 'group(${1:"Group"})') },
  { label: 'groupCollapsed', kind: 'Method', detail: 'Start an indented group', doc: 'console.groupCollapsed(title)', completion: call('groupCollapsed', 'groupCollapsed(${1:"Group"})') },
  { label: 'groupEnd', kind: 'Method', detail: 'End an indented group', doc: 'console.groupEnd()', completion: call('groupEnd', 'groupEnd()') },
];

export function findCompletion(label, catalog = API_DOCS) {
  const item = catalog.find((entry) => entry.label === label);
  if (!item) throw new Error(`Unknown API completion: ${label}`);
  return item;
}

export function findHoverEntry(word) {
  return API_DOCS.find((d) => d.label === word)
    || KEYWORD_DOCS.find((d) => d.label === word)
    || CONSOLE_DOCS.find((d) => d.label === word)
    || PLAYER_DOCS.find((d) => d.label === word)
    || MEMBER_DOCS.find((d) => d.label === word)
    || null;
}
