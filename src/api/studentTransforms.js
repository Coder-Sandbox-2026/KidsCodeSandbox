/** Only editor-created options use percentages/degrees. Internal factories retain factors/radians. */
export function studentCreationOptions(options) {
  if (!options || typeof options !== 'object') return options;
  const result = { ...options };
  if (options.scale !== undefined) {
    result.scale = Array.isArray(options.scale)
      ? [0, 1, 2].map(i => (options.scale[i] ?? 100) / 100) : options.scale / 100;
  }
  if (options.rotation !== undefined) {
    result.rotation = [0, 1, 2].map(i => (options.rotation[i] ?? 0) * Math.PI / 180);
  }
  return result;
}

const views = new WeakMap();
const viewTargets = new WeakMap();
const viewObservers = new WeakMap();

/** Resolve a student-facing API view back to its registered internal object. */
export function resolveStudentObject(value) {
  return value && (typeof value === 'object' || typeof value === 'function')
    ? viewTargets.get(value) ?? value : value;
}

export function studentObject(object, onCall = null) {
  if (!object) return object;
  if (onCall) {
    const observers = viewObservers.get(object) ?? new Set();
    observers.add(onCall);
    viewObservers.set(object, observers);
  }
  if (views.has(object)) return views.get(object);
  const vectors = new Map();
  const methods = new Map();
  const method = (key, fn) => {
    if (!methods.has(key)) methods.set(key, fn);
    return methods.get(key);
  };
  let view;
  // The facade target has no fixed own properties. That lets this Proxy wrap
  // methods even when the approved API object has immutable own methods.
  view = new Proxy(Object.create(Object.getPrototypeOf(object)), {
    get(_facade, key) {
      if (key === 'scale' || key === 'rotation') {
        if (!vectors.has(key)) {
          const factor = key === 'scale' ? 100 : 180 / Math.PI;
          const value = object[key];
          vectors.set(key, new Proxy(value, {
            get(vector, axis) {
              if (['x', 'y', 'z'].includes(axis)) return vector[axis] * factor;
              if (axis === 'set' || axis === 'setScalar') return (...args) => {
                if (axis === 'setScalar') args = [args[0], args[0], args[0]];
                const converted = args.map(n => n / factor);
                if (key === 'scale') object._setScaleComponents(...converted);
                else value.set(...converted);
                return vectors.get(key);
              };
              if (axis === 'toArray') return () => ['x', 'y', 'z'].map(a => vector[a] * factor);
              const member = vector[axis];
              if (key === 'scale' && typeof member === 'function') return (...args) => {
                const candidate = value.clone();
                const result = candidate[axis](...args);
                if (!candidate.equals(value)) {
                  object._setScaleComponents(candidate.x, candidate.y, candidate.z);
                }
                return result === candidate ? vectors.get(key) : result;
              };
              return typeof member === 'function' ? member.bind(vector) : member;
            },
            set(vector, axis, next) {
              if (key === 'scale' && ['x', 'y', 'z'].includes(axis)) {
                const components = ['x', 'y', 'z'].map(a => a === axis ? next / factor : vector[a]);
                object._setScaleComponents(...components);
              } else {
                vector[axis] = ['x', 'y', 'z'].includes(axis) ? next / factor : next;
              }
              return true;
            },
          }));
        }
        return vectors.get(key);
      }
      if (key === 'setScale') return method(key, (...args) => { object.setScale(...args.map(n => n / 100)); return view; });
      if (key === 'onClick') return method(key, callback => {
        if (typeof callback !== 'function') throw new TypeError('onClick() expects a function');
        object.onClick(event => callback(event == null ? event : { ...event, gameObject: studentObject(event.gameObject) }));
        return view;
      });
      if (key === 'onCollision') return method(key, callback => {
        if (typeof callback !== 'function') throw new TypeError('onCollision() expects a function');
        for (const observer of viewObservers.get(object) ?? []) observer('onCollision');
        object.onCollision(other => callback(other?.mesh ? studentObject(other) : other));
        return view;
      });
      const member = Reflect.get(object, key, object);
      if (typeof member !== 'function') return member;
      return method(key, (...args) => {
        const result = member.apply(object, args);
        return result === object ? view : result;
      });
    },
    set(_facade, key, next) { return Reflect.set(object, key, next, object); },
    defineProperty(_facade, key, descriptor) {
      if (descriptor.configurable !== true) return false;
      return Reflect.defineProperty(object, key, descriptor);
    },
    deleteProperty(_facade, key) { return Reflect.deleteProperty(object, key); },
    has(_facade, key) { return Reflect.has(object, key); },
    ownKeys() { return Reflect.ownKeys(object); },
    getOwnPropertyDescriptor(_facade, key) {
      const descriptor = Reflect.getOwnPropertyDescriptor(object, key);
      return descriptor ? { ...descriptor, configurable: true } : undefined;
    },
    preventExtensions() { return false; },
    setPrototypeOf() { return false; },
  });
  views.set(object, view);
  viewTargets.set(view, object);
  return view;
}
