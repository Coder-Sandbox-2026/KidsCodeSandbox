# ThunderBolt production source

This directory contains the recovered, unminified runtime source used to build
`../ThunderBolt.js`. The effect implementation was recovered from the
Particle Effects production source (`ThunderBoltProduction.js` and its local
particle components); the host wrapper carries the integrated adaptive quality,
shared light limit, and bounded shader retention behavior.

Rebuild with `npm run build:thunderbolt`. This writes a candidate first; pass
`--production` to write the production runtime after validation. The script
externalizes `three` and `three/*`, checks the installed host version is
0.185.1, and records its input and bundle metadata in
`../ThunderBolt.build.json`.

The runtime uses the existing three production textures: `glow.png`,
`impact_flash.png`, and `smoke_atlas.png`. Ground placement, impact callbacks,
shared VFX admission and eviction remain owned by `src/engine/VFXManager.js`.
