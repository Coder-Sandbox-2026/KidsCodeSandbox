import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Blob } from 'node:buffer';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { FrozenHighlandsLevel } from '../src/engine/ChallengeLevels.js';
import { EnvironmentResources } from '../src/engine/EnvironmentResources.js';
import { PhysicsManager } from '../src/engine/PhysicsManager.js';

if (!globalThis.Blob) globalThis.Blob = Blob;

class FileReaderPolyfill {
  result = null;
  onloadend = null;
  onload = null;
  onerror = null;

  _finish(value) {
    this.result = value;
    const event = { target: this };
    this.onloadend?.(event);
    this.onload?.(event);
  }

  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then(value => this._finish(value), error => this.onerror?.(error));
  }

  readAsDataURL(blob) {
    blob.arrayBuffer().then(value => this._finish(
      `data:${blob.type || 'application/octet-stream'};base64,${Buffer.from(value).toString('base64')}`,
    ), error => this.onerror?.(error));
  }
}
globalThis.FileReader = FileReaderPolyfill;

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const outputPath = path.resolve(scriptDir, '../ChallengeLevel15.glb');
const physics = new PhysicsManager();
const resources = new EnvironmentResources();
await physics.init();

try {
  const sourceScene = new THREE.Scene();
  const level = new FrozenHighlandsLevel(sourceScene, physics, resources);
  level.build();

  // Copy only visible visual meshes. Colliders and the generated NavMesh live
  // outside level.meshes and are deliberately not part of this Blender export.
  const exportScene = new THREE.Scene();
  exportScene.name = 'ChallengeLevel15_Visuals';
  for (const object of level.meshes) {
    if (!object.isMesh || !object.visible) continue;
    const visual = object.clone(false);
    visual.geometry = object.geometry;
    visual.material = object.material;
    visual.matrix.copy(object.matrix);
    visual.matrixAutoUpdate = object.matrixAutoUpdate;
    exportScene.add(visual);
  }
  exportScene.updateMatrixWorld(true);

  const glb = await new Promise((resolve, reject) => {
    new GLTFExporter().parse(exportScene, resolve, reject, { binary: true });
  });
  await fs.writeFile(outputPath, Buffer.from(glb));
  console.log(`Exported ${exportScene.children.length} visual meshes to ${outputPath}`);
} finally {
  resources.dispose();
  physics.world?.free();
  physics._eventQueue?.free();
}
