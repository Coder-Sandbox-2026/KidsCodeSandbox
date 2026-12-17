/** Shared admission and spawn reservations for student-created NPCs. */
export const STUDENT_NPC_LIMITS = Object.freeze({
  horse: 30,
  drone: 30,
  total: 50,
});

export class StudentNPCRegistry {
  constructor({ limits = STUDENT_NPC_LIMITS } = {}) {
    this.limits = { ...limits };
    this.instances = new Map();
    this.pending = new Map();
    this.nextToken = 1;
  }

  count(type) {
    let count = 0;
    for (const entry of this.instances.values()) if (entry.type === type) count++;
    for (const entry of this.pending.values()) if (entry.type === type) count++;
    return count;
  }

  reserve(type, typeLimit = this.limits[type]) {
    const typeCount = this.count(type);
    if (typeCount >= typeLimit) {
      const name = type === 'horse' ? 'Horses' : 'Drones';
      throw new Error(`You can create up to ${typeLimit} ${name} in this level.`);
    }
    const total = this.instances.size + this.pending.size;
    if (total >= this.limits.total) {
      throw new Error(`You can create up to ${this.limits.total} NPCs in this level. Remove an NPC before creating another.`);
    }
    const token = this.nextToken++;
    this.pending.set(token, { type, position: null, radius: 0 });
    return token;
  }

  setPendingPosition(token, position, radius = 0) {
    const entry = this.pending.get(token);
    if (!entry) return false;
    entry.position = position.clone?.() ?? { x: position.x, y: position.y, z: position.z };
    entry.radius = radius;
    return true;
  }

  isPositionReserved(position, radius = 0, exceptToken = null) {
    const overlaps = entry => entry.position
      && Math.hypot(position.x - entry.position.x, position.z - entry.position.z) < radius + entry.radius + 0.05
      && Math.abs(position.y - entry.position.y) < 2.5;
    for (const [token, entry] of this.pending) if (token !== exceptToken && overlaps(entry)) return true;
    return false;
  }

  commit(token, type, record, position, radius = 0) {
    const reservation = this.pending.get(token);
    if (!reservation) throw new Error('NPC spawn reservation is no longer active.');
    this.pending.delete(token);
    this.instances.set(record, { type, position: position.clone?.() ?? position, radius });
    return true;
  }

  release(token) { return this.pending.delete(token); }
  unregister(record) { return this.instances.delete(record); }
  clear() { this.pending.clear(); this.instances.clear(); }
}

export function getStudentNPCRegistry(engine) {
  if (!engine.studentNPCRegistry) engine.studentNPCRegistry = new StudentNPCRegistry();
  return engine.studentNPCRegistry;
}
