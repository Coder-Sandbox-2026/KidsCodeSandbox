# Violent Tornado standalone effect

This folder contains the reusable tornado runtime and only the six textures it requires. It is independent of the Particle Preview application and uses the host project's Three.js instance.

## Requirements

- Three.js r187 or a compatible release exposing the APIs used by the package.
- An ES-module capable browser or bundler.
- A host scene, renderer, camera, and animation loop. The package does not create a renderer or requestAnimationFrame loop.

## Install and initialize

Copy the TornadoEffect folder into your effects directory, then import it:

~~~js
import { TornadoEffect } from './effects/TornadoEffect/index.js';

const tornado = new TornadoEffect({ scene, camera });
await tornado.init();
const instance = tornado.spawnTornado(10, 0, 5, 15, 3, 1, 2);

function animate(now) {
  requestAnimationFrame(animate);
  const deltaTime = Math.min((now - (animate.last || now)) / 1000, 0.1);
  animate.last = now;
  tornado.update(deltaTime);
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);
~~~

Call await tornado.init() before spawning. Initialization loads each PNG once from the package textures/ directory.

## Spawn parameters

spawnTornado(x, y, z, duration, radius = 1, scale = 1, speed = 1) uses world-space position, sustained-phase duration in seconds, horizontal radius multiplier, uniform scale multiplier, and overall playback speed multiplier. Duration 0 still runs gathering, forming, destabilizing, and dissipating phases. Spawn arguments apply to that instance and do not mutate the manager configuration.

## Public API

- init() and isReady() — load and query assets.
- spawnTornado(x, y, z, duration, radius, scale, speed) — create and attach an independent instance.
- update(deltaTime) and getActiveCount() — advance and inspect active instances.
- Instance methods: setPosition, setSpeed, pause, resume, stop, stopImmediate, isFinished.
- getConfig, setConfig, resetConfig — manage defaults for future instances. Existing instances keep their spawn-time configuration.
- stopAll() — gracefully enter ending phases; stopAllImmediate() — remove immediately.
- dispose() — remove instances and release package-owned geometry, materials, and textures. Host scene, renderer, camera, and Three.js resources are not disposed.

## Configuration

The exported config.js contains readable production tuning, including component visibility and dust rendering mode. Pass overrides to the constructor or call setConfig() before future spawns. Temporary diagnostics, preview camera state, renderer state, and preview background are not exported.

## Multiple instances

~~~js
const a = tornado.spawnTornado(0, 0, 0, 10, 2, 1, 1);
const b = tornado.spawnTornado(20, 0, 10, 30, 4, 1.5, 0.5);
b.pause();
b.resume();
a.stop();             // graceful ending
b.stopImmediate();    // immediate removal
~~~

## Performance and cleanup

Textures are shared by all instances, particle billboards remain instanced, and the runtime uses the existing compact shaders. Keep particle counts appropriate for the target device and call dispose() when the host no longer needs the effect.

The configuration used for this export was generated from the selected preview effect.
