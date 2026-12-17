import * as THREE from 'three';

const EXPLOSION_IMPACT_PROFILE = Object.freeze({
  radius: 3,
  baseKick: 40,
  horizontalMultiplier: 1,
  minimumUpwardMultiplier: 0.5,
  distanceFalloff: 0.5,
});
const DEFAULT_POWER = 100;

function kick(position, center, profile, power = DEFAULT_POWER) {
  const x = position.x - center.x, y = position.y - center.y, z = position.z - center.z;
  const distance = Math.hypot(x, y, z);
  if (profile.impactHeight > 0) {
    if (y < 0 || (x * x + z * z) / (profile.radius * profile.radius)
      + (y * y) / (profile.impactHeight * profile.impactHeight) > 1) return null;
  } else if (distance > profile.radius) return null;
  const normalizedDistance = Math.min(distance / profile.radius, 1);
  const distanceMultiplier = 1 - profile.distanceFalloff * normalizedDistance;
  const strength = profile.baseKick * (Number(power) / DEFAULT_POWER) * distanceMultiplier;
  if (strength <= 0) return null;
  if (distance < 1e-6) return { x: 0, y: strength, z: 0 };
  return {
    x: x / distance * strength * profile.horizontalMultiplier,
    y: Math.max(y / distance * strength, strength * profile.minimumUpwardMultiplier),
    z: z / distance * strength * profile.horizontalMultiplier,
  };
}

function explosionDrones(engine) {
  const levelDrones = engine?.level?.drones ?? engine?.drones ?? [];
  return Array.isArray(levelDrones)
    ? [...levelDrones, ...(engine?.studentDrones?.getEntries?.() ?? [])]
    : (engine?.studentDrones?.getEntries?.() ?? []);
}

function droneBody(drone) {
  return drone?.controller?.collisionInfo?.body ?? drone?.collisionInfo?.body ?? null;
}

function dronePosition(drone, body) {
  if (body?.translation) return body.translation();
  return drone?.root?.getWorldPosition?.(new THREE.Vector3())
    ?? drone?.mesh?.getWorldPosition?.(new THREE.Vector3())
    ?? drone?.position
    ?? null;
}

function applyImpactToDrones(engine, center, profile, power) {
  const affectedBodies = new Set();
  for (const drone of explosionDrones(engine)) {
    const controller = drone?.controller ?? drone;
    const body = droneBody(drone);
    const position = dronePosition(drone, body);
    if (!controller?.triggerInjuredFall || !position) continue;
    const velocity = kick(position, center, profile, power);
    if (!velocity) continue;
    const affected = controller.triggerInjuredFall({
      linearVelocity: velocity,
      angularVelocity: {
        x: velocity.z * 0.2,
        y: (velocity.x - velocity.z) * 0.08,
        z: -velocity.x * 0.2,
      },
    });
    if (affected !== false && body?.handle !== undefined) affectedBodies.add(body.handle);
  }
  return affectedBodies;
}

export function applyRadialImpact(
  engine,
  center,
  profile,
  power = DEFAULT_POWER,
  onImpact = null,
) {
  if (!profile || !Number.isFinite(profile.radius) || profile.radius <= 0) return;
  if (!Number.isFinite(power) || power < 0) return;
  const affectedDroneBodies = applyImpactToDrones(engine, center, profile, power);
  for (const { body } of engine.physics?.bodies?.values() ?? []) {
    if (!body.isDynamic()) continue;
    if (affectedDroneBodies.has(body.handle)) continue;
    // Ground NPC body origins are at hoof height; use their actual mass center
    // so ground-level impacts fall inside profiles that exclude below-ground hits.
    const impactPoint = body._isGroundNPC ? (body.worldCom?.() ?? body.translation()) : body.translation();
    const velocity = kick(impactPoint, center, profile, power);
    if (!velocity) continue;
    const mass = body.mass();
    body.applyImpulse({ x: velocity.x * mass, y: velocity.y * mass, z: velocity.z * mass }, true);
    if (body._isGroundNPC && typeof onImpact === 'function') onImpact(body, velocity);
  }
  const player = engine.player;
  if (player?.body && player.movementController?.addKnockback) {
    const velocity = kick(player.body.translation(), center, profile, power);
    if (velocity) player.movementController.addKnockback(velocity);
  }
}

export function applyExplosionBlast(engine, center, radius, power = DEFAULT_POWER, onImpact = null) {
  applyRadialImpact(engine, center, { ...EXPLOSION_IMPACT_PROFILE, radius }, power, onImpact);
}
