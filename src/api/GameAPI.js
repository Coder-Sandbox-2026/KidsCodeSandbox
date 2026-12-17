import { DEBUG_GOLD_STAR_ENABLED } from '../debug/debugGoldStarConfig.js';
/**
 * GameAPI.js – Builds the global API object injected into the user's code scope.
 * All kid-friendly functions (createCube, print, etc.) live here.
 */
import { createShapeFactories } from './ShapeFactory.js';
import { createModelFactories } from './ModelFactory.js';
import { GameObject } from './GameObject.js';
import { HUD } from './HUD.js';
import { Actor } from '../engine/Actor.js';
import { studentCreationOptions, studentObject } from './studentTransforms.js';
import { WaypointManager } from './WaypointSystem.js';

const MAX_FORMAT_DEPTH = 8;

function normalizeKey(key) {
  return typeof key === 'string' ? key.toLowerCase() : key;
}

function isPlainObject(value) {
  if (value === null || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Turn values into plain text, similar to console.log, without exposing
 * functions or engine / Three.js internals.
 */
function formatValue(value, seen = new Set(), depth = 0, quoteStrings = false) {
  if (value === null || value === undefined) return String(value);

  const t = typeof value;
  if (t === 'string') return quoteStrings ? JSON.stringify(value) : value;
  if (t === 'number' || t === 'boolean' || t === 'bigint') return String(value);
  if (t === 'function') return '[function]';
  if (t === 'symbol') return '[symbol]';
  if (t !== 'object') return String(value);

  if (depth > MAX_FORMAT_DEPTH) return '[...]';

  // Three.js scene-graph nodes (meshes, cameras, groups, …)
  if (value.isObject3D) return '[3D object]';

  // Kid-facing game objects: public fields only, never mesh/engine/physics
  if (value instanceof Actor) {
    const summary = {};
    try { summary.name = value.name; } catch { /* ignore */ }
    try { if (value instanceof GameObject) summary.color = value.color; } catch { /* ignore */ }
    try {
      const p = value.position;
      if (p) summary.position = { x: p.x, y: p.y, z: p.z };
    } catch { /* ignore */ }
    try { summary.isPlayer = value.isPlayer(); } catch { /* ignore */ }
    return formatValue(summary, seen, depth, quoteStrings);
  }

  if (value.isVector2) return `{ x: ${value.x}, y: ${value.y} }`;
  if (value.isVector3 || value.isEuler) {
    return `{ x: ${value.x}, y: ${value.y}, z: ${value.z} }`;
  }

  if (seen.has(value)) return '[Circular]';

  if (Array.isArray(value)) {
    seen.add(value);
    const inner = value.map((item) => formatValue(item, seen, depth + 1, true));
    seen.delete(value);
    return `[${inner.join(', ')}]`;
  }

  if (!isPlainObject(value)) {
    const name = value.constructor && value.constructor.name;
    return name ? `[${name}]` : '[object]';
  }

  seen.add(value);
  const parts = Object.keys(value).map((key) => {
    let inner;
    try {
      inner = formatValue(value[key], seen, depth + 1, true);
    } catch {
      inner = '[object]';
    }
    return `${key}: ${inner}`;
  });
  seen.delete(value);
  return parts.length ? `{ ${parts.join(', ')} }` : '{}';
}

function formatArgs(args) {
  return Array.from(args, (arg) => formatValue(arg)).join(' ');
}

class DoorHandle {
  constructor(engine, level, door, report = () => {}) {
    this._engine = engine;
    this._level = level;
    this._door = door;
    this._report = report;
  }

  lockDoor(locked) {
    const currentDoor = this._level?.doors?.get(this._door.keyColor) ?? this._level?.door;
    if (this._engine.level !== this._level || currentDoor !== this._door) {
      throw new Error('This door is no longer in the current level.');
    }
    this._door.lockDoor(locked);
    this._report('lockDoor', locked);
    return this;
  }
}

export class GameAPI {
  constructor(engine, hudOverlay, consoleFn, clearConsoleFn) {
    this.engine = engine;
    this.hud = new HUD(hudOverlay);
    this._consoleFn = consoleFn;
    this._clearConsoleFn = clearConsoleFn || (() => {});

    this._objects = [];
    this._expirations = new Map();
    this._expirationTimer = null;
    this.shapes = createShapeFactories(engine);
    this.models = engine.modelFactories ?? createModelFactories(engine);
    this.waypointManager = engine.waypointManager ?? new WaypointManager(engine);
    engine.waypointManager = this.waypointManager;
    this._keysDown = new Set();
    this._keyHandlers = [];

    this._groupDepth = 0;
    this._timers = new Map();
    this._counts = new Map();

    document.addEventListener('pointerlockchange', () => this._keysDown.clear());
    document.addEventListener('blur', () => this._keysDown.clear(), true);
    document.addEventListener('keydown', (e) => {
      if (!engine.player?.input.active) return;
      if (e.repeat && !this._keysDown.has(e.code)) return;
      this._keysDown.add(e.code);
      this._emitKey(e, 'down');
      if (!e.repeat) this._emitKey(e, 'pressed');
    });
    document.addEventListener('keyup', (e) => {
      this._keysDown.delete(e.code);
      if (engine.player?.input.active) this._emitKey(e, 'released');
    });
  }

  _emitKey(event, type) {
    const code = normalizeKey(event.code);
    const key = normalizeKey(event.key);
    for (const handler of this._keyHandlers) {
      if ((handler.type || 'down') !== type) continue;
      if (handler.key === code || handler.key === key) {
        handler.fn();
      }
    }
  }

  _write(type, args) {
    const indent = '  '.repeat(this._groupDepth);
    this._consoleFn(indent + formatArgs(args), type);
  }

  /** Safe console used by kid code — not the real browser console. */
  _createConsole() {
    const self = this;
    return Object.freeze({
      log: (...args) => self._write('info', args),
      info: (...args) => self._write('info', args),
      debug: (...args) => self._write('info', args),
      warn: (...args) => self._write('warn', args),
      error: (...args) => self._write('error', args),

      clear: () => {
        self._clearConsoleFn();
        self._groupDepth = 0;
      },

      assert: (ok, ...args) => {
        if (!ok) self._write('error', ['Assertion failed:', ...args]);
      },

      table: (data) => {
        if (data == null) {
          self._write('info', [data]);
          return;
        }
        if (Array.isArray(data)) {
          data.forEach((row, i) => self._write('info', [`[${i}]`, row]));
          return;
        }
        if (typeof data === 'object') {
          for (const [key, val] of Object.entries(data)) {
            self._write('info', [`${key}:`, val]);
          }
          return;
        }
        self._write('info', [data]);
      },

      time: (label = 'default') => {
        self._timers.set(String(label), performance.now());
      },
      timeLog: (label = 'default', ...args) => {
        const start = self._timers.get(String(label));
        if (start === undefined) {
          self._write('warn', [`Timer "${label}" does not exist`]);
          return;
        }
        self._write('info', [`${label}: ${Math.round(performance.now() - start)}ms`, ...args]);
      },
      timeEnd: (label = 'default') => {
        const key = String(label);
        const start = self._timers.get(key);
        if (start === undefined) {
          self._write('warn', [`Timer "${key}" does not exist`]);
          return;
        }
        self._write('info', [`${key}: ${Math.round(performance.now() - start)}ms`]);
        self._timers.delete(key);
      },

      count: (label = 'default') => {
        const key = String(label);
        const n = (self._counts.get(key) || 0) + 1;
        self._counts.set(key, n);
        self._write('info', [`${key}: ${n}`]);
      },
      countReset: (label = 'default') => {
        self._counts.set(String(label), 0);
      },

      group: (...args) => {
        if (args.length) self._write('info', args);
        self._groupDepth += 1;
      },
      groupCollapsed: (...args) => {
        if (args.length) self._write('info', args);
        self._groupDepth += 1;
      },
      groupEnd: () => {
        self._groupDepth = Math.max(0, self._groupDepth - 1);
      },
    });
  }

  /** Build the flat API dictionary injected as globals into user code */
  buildScope(run, { onPrint, onCall } = {}) {
    run.assertActive();
    const self = this;
    const engine = this.engine;
    const report = (name, value) => { if (run.active) onCall?.(name, value); };
    const consoleAPI = this._createConsole();
    const log = consoleAPI.log;
    const observedConsole = { ...consoleAPI, log: (...args) => {
      log(...args);
      report('console.log');
    } };
    if (engine.player) engine.player._onJumpForceChanged = run.callback(value => report('setJumpForce', value));
    const kidConsole = Object.freeze(Object.fromEntries(
      Object.entries(observedConsole).map(([name, fn]) => [name, run.bind(fn)])
    ));

    const wrapCreate = (fn, name) => (opts) => {
      const obj = fn(studentCreationOptions(opts));
      if (!obj) return null;
      self._objects.push(obj);
      self._expirations ??= new Map();
      const destroy = obj.destroy;
      obj.destroy = function (...args) {
        try { return destroy.apply(this, args); }
        finally {
          const index = self._objects.indexOf(obj);
          if (index >= 0) self._objects.splice(index, 1);
          self._expirations.delete(obj);
          if (!self._processingExpirations) self._scheduleExpiration();
        }
      };
      const duration = Number(opts?.duration);
      if (Number.isFinite(duration) && duration > 0) {
        self._expirations.set(obj, performance.now() + duration * 1000);
        self._scheduleExpiration();
      }
      if (name) report(name);
      return studentObject(obj);
    };

    const scope = {
      createCube: wrapCreate(this.shapes.createCube, 'createCube'),
      createSphere: wrapCreate(this.shapes.createSphere, 'createSphere'),
      createCone: wrapCreate(this.shapes.createCone, 'createCone'),
      createCylinder: wrapCreate(this.shapes.createCylinder, 'createCylinder'),
      createLightCube: wrapCreate(this.shapes.createLightCube, 'createLightCube'),
      createLightSphere: wrapCreate(this.shapes.createLightSphere, 'createLightSphere'),
      createLightCone: wrapCreate(this.shapes.createLightCone, 'createLightCone'),
      createLightCylinder: wrapCreate(this.shapes.createLightCylinder, 'createLightCylinder'),
      createPlane: wrapCreate(this.shapes.createPlane),
      createGoldCoin: wrapCreate(this.models.createGoldCoin),
      createCake: wrapCreate(this.models.createCake),
      createWaypoint: wrapCreate(() => self.waypointManager.createSystem(), 'createWaypoint'),
      createDrone: (options = {}) => {
        const drone = engine.studentDrones?.create(studentCreationOptions(options));
        if (drone) report('createDrone');
        return studentObject(drone);
      },
      createHorse: wrapCreate(options => engine.studentHorses?.create(options) ?? null, 'createHorse'),
      ...(DEBUG_GOLD_STAR_ENABLED ? {
        createGoldStar: wrapCreate(this.models.createGoldStar),
      } : {}),

      playExplosion: (opts) => engine.vfx?.playEmberExplosion(opts, run) ?? null,
      playThunderBolt: (opts) => engine.vfx?.playThunderBolt(opts, run) ?? null,
      playTornado: (opts) => engine.vfx?.playTornado(opts, run) ?? null,

      print: (text, opts) => {
        this.hud.print(text, opts);
        this._consoleFn(String(text), 'info');
        if (run.active) onPrint?.(text);
        report('print', text);
      },
      setText: (id, text, opts) => this.hud.setText(id, text, opts),
      clearText: () => this.hud.clear(),

      update: (fn) => { engine.userUpdateCallbacks.push(fn); },
      onUpdate: (fn) => { engine.userUpdateCallbacks.push(fn); },

      wait: (ms) => run.wait(ms),
      random: (min = 0, max = 1) => min + Math.random() * (max - min),
      distance: (a, b) => {
        const pa = a.position || a;
        const pb = b.position || b;
        return Math.sqrt(
          (pa.x - pb.x) ** 2 + (pa.y - pb.y) ** 2 + (pa.z - pb.z) ** 2
        );
      },

      destroy: (obj) => { if (obj && obj.destroy) obj.destroy(); },
      findObject: (name) => studentObject(self._objects.find(o => o.name === name) || null),
      findKeyRed: () => {
        const key = [...(engine.keys?.get('red') ?? engine.redKeys ?? [])]
          .find(item => {
            if (!item || item._destroyed || !item.mesh?.parent) return false;
            for (let node = item.mesh; node; node = node.parent) {
              if (!node.visible) return false;
            }
            return true;
          });
        console.info(`[RedKeyDebug] findKeyRed() -> ${key ? 'active key' : 'null'}.`);
        if (key) report('findKeyRed');
        return studentObject(key || null);
      },
      findDoorRed: () => {
        return getDoor('red');
      },
      findDoorGreen: () => getDoor('green'),
      findDoorYellow: () => getDoor('yellow'),
      findDoorBlue: () => getDoor('blue'),
      findKeyGreen: () => getKey('green', report),
      findKeyYellow: () => getKey('yellow'),
      findKeyBlue: () => getKey('blue'),
      findPlayer: () => {
        const player = engine.findPlayer();
        if (player) report('findPlayer');
        return player;
      },
      getPlayerPosition: () => engine.findPlayer().getPlayerPosition(),
      setPlayerPosition: (position) => engine.findPlayer().setPlayerPosition(position),
      getPlayerDirection: () => engine.findPlayer().getPlayerDirection(),
      getPlayerLookDirection: () => engine.findPlayer().getPlayerLookDirection(),
      setPlayerDirection: (direction) => engine.findPlayer().setPlayerDirection(direction),

      isKeyDown: (key) => !!engine.player?.input.active
        && Array.from(self._keysDown).some(pressed => normalizeKey(pressed) === normalizeKey(key)),
      onKeyDown: (key, fn) => {
        self._keyHandlers.push({ key: normalizeKey(key), fn, type: 'down' });
      },
      onKeyPressed: (key, fn) => {
        self._keyHandlers.push({ key: normalizeKey(key), fn, type: 'pressed' });
      },
      onKeyReleased: (key, fn) => {
        self._keyHandlers.push({ key: normalizeKey(key), fn, type: 'released' });
      },

      log: (...args) => kidConsole.log(...args),
      Math,
      console: kidConsole,
    };
    function getDoor(color) {
      const level = engine.level;
      const door = level?.doors?.get(color) ?? null;
      if (door) report(`findDoor${color[0].toUpperCase()}${color.slice(1)}`);
      if (door) door.keyColor = color;
      return door ? new DoorHandle(engine, level, door, report) : null;
    }
    function getKey(color, observer = report) {
      const key = [...(engine.keys?.get(color) ?? [])].find(item => !item?._destroyed && item.mesh?.parent);
      if (key) report(`findKey${color[0].toUpperCase()}${color.slice(1)}`);
      return studentObject(key || null, observer);
    }
    return Object.fromEntries(Object.entries(scope).map(([name, value]) => [
      name, typeof value === 'function' ? run.bind(value) : value,
    ]));
  }

  reset() {
    if (this.engine.player) this.engine.player._onJumpForceChanged = null;
    this.waypointManager?.clear();
    this._objects = [];
    this._expirations ??= new Map();
    this._expirations.clear();
    clearTimeout(this._expirationTimer);
    this._expirationTimer = null;
    this._keyHandlers = [];
    this._groupDepth = 0;
    this._timers.clear();
    this._counts.clear();
    this.hud.clear();
  }

  _scheduleExpiration() {
    clearTimeout(this._expirationTimer);
    this._expirationTimer = null;
    if (!this._expirations?.size) return;
    const now = performance.now();
    let next = Infinity;
    for (const expiresAt of this._expirations.values()) next = Math.min(next, expiresAt);
    this._expirationTimer = setTimeout(() => {
      this._expirationTimer = null;
      const current = performance.now();
      this._processingExpirations = true;
      try {
        for (const [object, expiresAt] of [...this._expirations]) {
          if (expiresAt <= current) object.destroy();
        }
      } finally {
        this._processingExpirations = false;
      }
      this._scheduleExpiration();
    }, Math.max(0, next - now));
  }
}
