import * as THREE from 'three';

/** App-owned placement settings, deliberately separate from the exported effect config. */
export const THUNDERBOLT_GROUND_PLACEMENT = Object.freeze({
  enabled: true,
  maxDistance: 100,
  originOffset: 0.05,
  surfaceOffset: 0.01,
});

const DOWN = Object.freeze({ x: 0, y: -1, z: 0 });

/** Snap to the nearest solid standalone or fixed-body Rapier collider beneath the impact point. */
export function resolveThunderBoltGroundPosition(physics, requestedPosition, settings = THUNDERBOLT_GROUND_PLACEMENT) {
  const requested = requestedPosition?.isVector3
    ? requestedPosition.clone()
    : new THREE.Vector3(requestedPosition?.x, requestedPosition?.y, requestedPosition?.z);
  if (!settings.enabled || !physics?.world || !physics?.RAPIER) return requested;

  const { maxDistance, originOffset, surfaceOffset } = settings;
  const ray = new physics.RAPIER.Ray(
    { x: requested.x, y: requested.y + originOffset, z: requested.z },
    DOWN,
  );
  const hit = physics.world.castRay(
    ray,
    maxDistance,
    true,
    physics.RAPIER.QueryFilterFlags?.EXCLUDE_SENSORS,
    undefined,
    undefined,
    undefined,
    collider => {
      if (!collider || collider.isSensor?.()) return false;
      // Level floors may be standalone colliders with no rigid-body parent.
      // If a body exists, accept only fixed stage geometry.
      const body = collider.parent?.();
      return !body || body.isFixed?.() === true;
    },
  );
  if (!hit?.collider || !Number.isFinite(hit.timeOfImpact)) return requested;

  requested.y = requested.y + originOffset - hit.timeOfImpact + surfaceOffset;
  return requested;
}
