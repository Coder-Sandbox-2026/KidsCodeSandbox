const LIMIT = 400;
const EPS = 0.025;
const STALL_MS = 5000;
const arr = value => value?.toArray?.() ?? (Array.isArray(value) ? [...value] : null);

/** Opt-in, bounded, serializable diagnostics for student NPC waypoint movement. */
export class NPCNavigationDiagnostics {
  constructor() { this.enabled = false; this.history = []; this.states = new Map(); }
  setEnabled(value) { this.enabled = Boolean(value); return this.enabled; }
  _event(data) {
    this.history.push({ time: performance.now(), ...data });
    if (this.history.length > LIMIT) this.history.splice(0, this.history.length - LIMIT);
  }
  update(type, record, dt = null) {
    if (!this.enabled) return null;
    const c = record.controller, id = `${type}:${record.id}`, now = performance.now();
    const horse = type === 'horse', pos = horse ? c.position : c.virtualFeetWorld;
    const sys = c.studentWaypointSystem ?? null, index = c.studentWaypointIndex ?? 0;
    const wp = sys?.points?.[index] ?? null;
    const dest = wp?.resolvedPosition ?? c.destination ?? c.studentActiveMovementTarget ?? null;
    const path = horse ? c.route : c.studentWaypointRoute ?? c.studentWanderRoute;
    const pathIndex = horse ? c.routeIndex : c.studentWaypointRouteIndex ?? c.studentWanderRouteIndex ?? null;
    const vel = horse ? c.body?.linvel?.() : c.studentMovementDiagnostics?.actualHorizontalVelocity;
    const actualVelocity = vel ? [vel.x, vel.y ?? 0, vel.z] : null;
    const grounded = horse ? c.grounded : c.groundSupported;
    const idle = Boolean(c.patrolIdleActive || c.studentWaypointIdle?.active);
    const blocker = c.studentMovementDiagnostics?.collisionBlockage ?? null;
    const routeFailure = c.studentWaypointRouteFailureReason ?? null;
    const routeResult = routeFailure ? 'failure' : path?.length ? 'success' : sys ? 'pending' : null;
    const toDest = pos && dest ? Math.hypot(pos.x - dest.x, pos.z - dest.z) : null;
    let remaining = path?.length && Number.isInteger(pathIndex) ? 0 : null;
    if (path?.length && Number.isInteger(pathIndex)) for (let i = Math.max(1, pathIndex); i < path.length; i++) remaining += path[i - 1].distanceTo(path[i]);
    const snap = {
      id, type, position: arr(pos), movementState: c.state ?? c.verticalState ?? c.studentMode ?? null,
      animation: horse ? c.currentAnimation ?? null : c.studentAnimation ?? null,
      waypoint: sys ? { id: sys.id, index, destination: arr(wp?.resolvedPosition), loop: Boolean(sys.loop), idleFrequency: c.patrolIdleScheduler?.frequency ?? c.studentWaypointIdle?.frequency ?? null } : null,
      requestedDestination: arr(dest), routeRequestTimestamp: c.studentWaypointLastRouteRequestTime ?? null,
      routeRequestOutcome: routeResult, routeFailureReason: routeFailure,
      currentPath: path?.map(arr) ?? null, pathNodeIndex: pathIndex, pathNodeCount: path?.length ?? null, remainingPathDistance: remaining,
      desiredMovementDirection: horse && Number.isFinite(c.desiredHeading) ? [Math.sin(c.desiredHeading), 0, Math.cos(c.desiredHeading)] : c.studentActiveMovementTarget && pos ? [c.studentActiveMovementTarget.x - pos.x, 0, c.studentActiveMovementTarget.z - pos.z] : null,
      desiredSpeed: c.desiredMovementSpeed ?? c.studentRequestedMovementSpeed ?? c.studentCurrentSpeed ?? null,
      actualLinearVelocity: actualVelocity, desiredFacing: c.desiredHeading ?? c.studentDesiredYaw ?? null, actualFacing: c.actualHeading ?? c.studentYaw ?? null,
      grounded: typeof grounded === 'boolean' ? grounded : null, blockedDuration: c.blockedElapsed ?? c.studentWaypointBlockedElapsed ?? null,
      blockingCollider: blocker ? { handle: blocker.handle ?? null, type: blocker.constructor?.name ?? null, name: blocker.name ?? null, position: arr(blocker.position) } : null,
      idleTimerRemaining: c.idleRemaining ?? c.studentWaypointIdle?.idleRemaining ?? null,
      timeSinceMeaningfulMovementMs: null, timeSinceMeaningfulProgressMs: null,
      externalForceRecovery: horse ? { active: Boolean(c.externalForceActive), elapsed: c.recoveryElapsed ?? null, stableElapsed: c.stableElapsed ?? null } : { active: Boolean(c._isInjuredState?.()), state: c.verticalState ?? null },
      stoppedReason: c.studentMovementSuppressedReason ?? routeFailure ?? (idle ? 'intentional waypoint idle' : c.externalForceActive ? 'external-force recovery' : null), physicsUpdateDt: dt,
    };
    const prior = this.states.get(id), moved = prior && pos.distanceTo(prior.pos) > EPS;
    const progress = moved && (prior.dist == null || toDest == null || toDest < prior.dist - 0.01);
    snap.timeSinceMeaningfulMovementMs = prior ? now - (moved ? now : prior.movementAt) : 0;
    snap.timeSinceMeaningfulProgressMs = prior ? now - (progress ? now : prior.progressAt) : 0;
    const event = (name, extra = {}) => this._event({ id, type, event: name, position: snap.position, destination: snap.requestedDestination, waypointIndex: index, state: snap.movementState, ...extra });
    if (!prior || prior.state !== snap.movementState) event('movement-state-change', { previous: prior?.state ?? null });
    if (prior && prior.index !== index) { event('waypoint-arrival'); event('waypoint-index-advanced', { previous: prior.index }); }
    if (prior && prior.grounded !== grounded) event('grounding-change', { grounded });
    if (prior && prior.idle !== idle) event(idle ? 'idle-started' : 'idle-completed');
    if (prior && prior.external !== Boolean(c.externalForceActive)) event(c.externalForceActive ? 'external-recovery-started' : 'external-recovery-completed');
    const signature = `${routeResult}:${routeFailure}:${path?.length ?? 0}`;
    if (prior && prior.route !== signature) event(routeFailure ? 'route-rejected' : path?.length ? 'route-accepted' : 'route-exhausted', { outcome: routeResult, reason: routeFailure });
    if (prior && Boolean(blocker) !== prior.blocked) event(blocker ? 'movement-blocked' : 'movement-unblocked', { blocker: snap.blockingCollider });
    const stallClass = !sys || idle || c.externalForceActive ? null : routeFailure ? 'unsuccessful-routes' : blocker ? 'collider-blocked' : c.desiredMovementSpeed > 0.1 && !moved ? 'physically-stationary-or-turning' : moved && !progress ? 'moving-without-progress' : null;
    const stalled = Boolean(stallClass && prior && now - prior.progressAt >= STALL_MS);
    if (stalled && !prior.stalled) event('stall-detected', { classification: stallClass, snapshot: { ...snap, currentPath: snap.currentPath?.map(p => [...p]) ?? null } });
    if (prior?.stalled && !stalled) event('stall-resolved');
    this.states.set(id, { pos: pos.clone(), dist: toDest, state: snap.movementState, index, grounded, idle, external: Boolean(c.externalForceActive), blocked: Boolean(blocker), route: signature, stalled,
      movementAt: moved || !prior ? now : prior.movementAt, progressAt: progress || !prior ? now : prior.progressAt });
    return snap;
  }
  snapshot(managers, dt = null) {
    if (!this.enabled) return [];
    const out = [];
    for (const [type, manager] of managers) for (const record of manager?.getEntries?.() ?? []) out.push(this.update(type, record, dt));
    return out;
  }
  getHistory() { return JSON.parse(JSON.stringify(this.history)); }
}
