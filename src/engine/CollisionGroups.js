// Rapier InteractionGroups pack the membership mask in the high 16 bits and
// the filter mask in the low 16 bits.
export const GROUND_NPC_GROUP_BIT = 1 << 14;
export const GROUND_NPC_COLLISION_GROUPS = ((GROUND_NPC_GROUP_BIT << 16) | 0xffff) >>> 0;
export const GROUND_NPC_PROXY_COLLISION_GROUPS =
  ((GROUND_NPC_GROUP_BIT << 16) | GROUND_NPC_GROUP_BIT) >>> 0;
export const GROUND_NPC_REPLACED_SURFACE_GROUPS =
  ((0xffff << 16) | (0xffff ^ GROUND_NPC_GROUP_BIT)) >>> 0;
export const WORLD_COLLISION_GROUPS =
  (((0xffff ^ GROUND_NPC_GROUP_BIT) << 16) | 0xffff) >>> 0;
