/** Application-owned generations. This guards the game API, not browser globals. */
import { createLoopGuard, instrumentLoops } from './loopGuard.js';
import { annotateWaypointNames } from './waypointNameTransform.js';

export class RunCancelledError extends Error {
  constructor() {
    super('This student run is no longer active.');
    this.name = 'RunCancelledError';
  }
}

export class RunLifecycle {
  constructor() {
    this.generation = 0;
    this.current = null;
  }

  begin() {
    this.invalidate();
    this.current = new StudentRun(this, this.generation);
    return this.current;
  }

  invalidate() {
    const previous = this.current;
    this.current = null;
    this.generation += 1;
    previous?.cancelWaits();
  }
}

class StudentRun {
  constructor(owner, id) {
    this.owner = owner;
    this.id = id;
    this.waits = new Set();
    this.views = new WeakMap();
    this.targets = new WeakMap();
    this.callbacks = new WeakMap();
  }

  get active() { return this.owner.current === this; }

  assertActive() {
    if (!this.active) throw new RunCancelledError();
  }

  wait(ms) {
    this.assertActive();
    const promise = new Promise((resolve, reject) => {
      const cancel = () => {
        clearTimeout(timer);
        reject(new RunCancelledError());
      };
      const timer = setTimeout(() => {
        this.waits.delete(cancel);
        if (this.active) resolve();
        else reject(new RunCancelledError());
      }, ms);
      this.waits.add(cancel);
    });
    // An unused wait() should not cause an unhandled cancellation rejection.
    // Awaiting the original promise still receives cancellation.
    promise.catch(() => {});
    return promise;
  }

  cancelWaits() {
    for (const cancel of this.waits) cancel();
    this.waits.clear();
  }

  callback(fn) {
    if (typeof fn !== 'function') return fn; // Keep existing API validation.
    if (this.callbacks.has(fn)) return this.callbacks.get(fn);
    const run = this;
    const guarded = function (...args) {
      if (!run.active) return;
      try {
        const result = fn.apply(run.view(this), args.map(value => run.view(value)));
        if (result && typeof result.then === 'function') {
          return Promise.resolve(result).catch(error => {
            if (run.active && !(error instanceof RunCancelledError)) throw error;
          });
        }
        return result;
      } catch (error) {
        if (run.active && !(error instanceof RunCancelledError)) throw error;
      }
    };
    this.callbacks.set(fn, guarded);
    return guarded;
  }

  argument(value) {
    if (typeof value === 'function') return this.callback(value);
    return this.targets.get(value) || value;
  }

  bind(fn, receiver) {
    return (...args) => {
      this.assertActive();
      return this.view(fn.apply(receiver, args.map(value => this.argument(value))));
    };
  }

  /**
   * Stable run-specific views also protect retained players, vectors, methods,
   * and callback payloads after an arbitrary await. Engine internals keep raw
   * objects, so rendering, physics synchronization and cleanup are unchanged.
   */
  view(value) {
    if (value === null || typeof value !== 'object' || value instanceof Promise) return value;
    if (this.targets.has(value)) return value;
    if (this.views.has(value)) return this.views.get(value);
    const methods = new Map();
    const needsFacade = Reflect.ownKeys(value).some(key => {
      const descriptor = Reflect.getOwnPropertyDescriptor(value, key);
      return descriptor && !descriptor.configurable && 'value' in descriptor
        && descriptor.writable === false && typeof descriptor.value === 'function';
    });
    const proxyTarget = needsFacade ? Object.create(Object.getPrototypeOf(value)) : value;
    const proxy = new Proxy(proxyTarget, {
      get: (_target, key) => {
        this.assertActive();
        const member = Reflect.get(value, key, value);
        if (typeof member !== 'function') return this.view(member);
        if (!methods.has(member)) methods.set(member, this.bind(member, value));
        return methods.get(member);
      },
      set: (_target, key, next) => {
        this.assertActive();
        return Reflect.set(value, key, this.argument(next), value);
      },
      defineProperty: (target, key, descriptor) => {
        this.assertActive();
        if (needsFacade && descriptor.configurable !== true) return false;
        return Reflect.defineProperty(value, key, descriptor);
      },
      deleteProperty: (_target, key) => {
        this.assertActive();
        return Reflect.deleteProperty(value, key);
      },
      ...(needsFacade ? {
        has: (_target, key) => { this.assertActive(); return Reflect.has(value, key); },
        ownKeys: () => { this.assertActive(); return Reflect.ownKeys(value); },
        getOwnPropertyDescriptor: (_target, key) => {
          this.assertActive();
          const descriptor = Reflect.getOwnPropertyDescriptor(value, key);
          return descriptor ? { ...descriptor, configurable: true } : undefined;
        },
        preventExtensions: () => false,
        setPrototypeOf: () => false,
      } : {}),
    });
    this.views.set(value, proxy);
    this.targets.set(proxy, value);
    return proxy;
  }

  /** Retain the existing async wrapper and report only this run's outcome. */
  async execute(code, scope, { success, error } = {}) {
    try {
      this.assertActive();
      const loopGuardName = '__kidsCodeLoopTick';
      const waypointNameHelper = `__$kidsWaypointName_${this.id}_internal`;
      const namedCode = annotateWaypointNames(code, waypointNameHelper);
      const guardedCode = instrumentLoops(namedCode, loopGuardName);
      const executionScope = {
        ...scope,
        [waypointNameHelper]: (waypoint, name) => {
          if (waypoint && typeof waypoint === 'object') waypoint.displayName = name;
          return waypoint;
        },
      };
      const execute = new Function(
        loopGuardName,
        ...Object.keys(executionScope),
        `"use strict"; return (async () => {\n${guardedCode}\n})();`
      );
      await execute(createLoopGuard(), ...Object.values(executionScope));
      if (this.active) success?.();
    } catch (cause) {
      if (this.active && !(cause instanceof RunCancelledError)) error?.(cause);
    }
  }
}
