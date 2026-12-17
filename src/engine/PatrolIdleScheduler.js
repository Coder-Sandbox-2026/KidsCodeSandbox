const MOVE_POINTS = [0, 1, 25, 50, 75, 100];
const MOVE_MIN = [Infinity, 30, 23, 16, 10, 3];
const MOVE_MAX = [Infinity, 50, 39, 28, 17, 6];
const IDLE_MIN = [0, 1, 2, 3, 4, 5];
const IDLE_MAX = [0, 3, 6, 9, 12, 15];

function interpolate(points, values, value) {
  let index = 1;
  while (index < points.length - 1 && value > points[index]) index++;
  const t = (value - points[index - 1]) / (points[index] - points[index - 1]);
  if (!Number.isFinite(values[index - 1])) return values[index];
  return values[index - 1] + (values[index] - values[index - 1]) * t;
}

export function normalizeIdleFrequency(value = 0) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TypeError('idleFrequency must be a finite number from 0 to 100.');
  }
  return Math.max(0, Math.min(100, value));
}

/** Small per-NPC timer state for interruptible waypoint patrol rests. */
export class PatrolIdleScheduler {
  constructor(frequency = 0, random = Math.random) {
    this.random = random;
    this.setFrequency(frequency);
  }

  setFrequency(value) {
    this.frequency = normalizeIdleFrequency(value);
    this.movementElapsed = 0;
    this.idleRemaining = 0;
    this.idling = false;
    this.pendingIdle = false;
    this.movementInterval = this._nextMovementInterval();
  }

  _nextMovementInterval() {
    if (this.frequency <= 0) return Infinity;
    const min = interpolate(MOVE_POINTS, MOVE_MIN, this.frequency);
    const max = interpolate(MOVE_POINTS, MOVE_MAX, this.frequency);
    return min + this.random() * (max - min);
  }

  _nextIdleDuration() {
    const min = interpolate(MOVE_POINTS, IDLE_MIN, this.frequency);
    const max = interpolate(MOVE_POINTS, IDLE_MAX, this.frequency);
    return min + this.random() * (max - min);
  }

  update(dt, { moving = false, eligible = false, interrupted = false } = {}) {
    if (this.frequency <= 0) return false;
    if (interrupted) return false;
    const elapsed = Math.max(0, Number(dt) || 0);
    if (this.idling) {
      if (eligible) this.idleRemaining = Math.max(0, this.idleRemaining - elapsed);
      if (this.idleRemaining > 0) return true;
      this.idling = false;
      this.movementElapsed = 0;
      this.movementInterval = this._nextMovementInterval();
      return false;
    }
    if (moving && eligible) this.movementElapsed += elapsed;
    if (this.movementElapsed >= this.movementInterval) this.pendingIdle = true;
    if (this.pendingIdle && eligible) {
      this.pendingIdle = false;
      this.idling = true;
      this.idleRemaining = this._nextIdleDuration();
      return true;
    }
    return false;
  }

  get active() { return this.idling; }

  dispose() {
    this.idling = false;
    this.pendingIdle = false;
    this.idleRemaining = 0;
    this.movementElapsed = 0;
  }
}
