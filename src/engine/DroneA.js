import * as THREE from 'three';

// Base/minimum intensity for DroneA's emissive materials.
export const DRONE_EMISSIVE_INTENSITY = 1.8;
export const DRONE_EMISSIVE_PULSE_PERIOD = 1;
export const DRONE_EMISSIVE_PULSE_MIN = 0.55;
export const DRONE_EMISSIVE_PULSE_MAX = 2.0;
// Additional multiplier for the emissive material on DroneA's camera mesh.
export const DRONE_CAMERA_EMISSIVE_MULTIPLIER = 4;
const DRONE_EYE_BLUE = 'vec3(0.025, 0.12, 1.0)';

function isDroneCamera(object) {
  let current = object;
  while (current) {
    const name = String(current.userData?.name ?? current.name ?? '').trim();
    if (name.toLowerCase() === 'drone-camera') return true;
    current = current.parent;
  }
  return false;
}

function addDroneEyeColorShader(material) {
  const enabled = { value: 0 };
  material.userData ??= {};
  material.userData.droneEyeBlueEnabled = enabled;
  const originalOnBeforeCompile = material.onBeforeCompile;
  material.onBeforeCompile = function (shader, renderer) {
    originalOnBeforeCompile?.call(this, shader, renderer);
    shader.uniforms.droneEyeBlueEnabled = enabled;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      '#include <common>\nuniform float droneEyeBlueEnabled;',
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
       float droneEyeDiffuseRed = max(0.0, diffuseColor.r - max(diffuseColor.g, diffuseColor.b));
       float droneEyeDiffuseMask = smoothstep(0.02, 0.14, droneEyeDiffuseRed) * droneEyeBlueEnabled;
       float droneEyeDiffuseLevel = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
       diffuseColor.rgb = mix(diffuseColor.rgb, ${DRONE_EYE_BLUE} * droneEyeDiffuseLevel, droneEyeDiffuseMask);`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
       float droneEyeEmissiveRed = max(0.0, totalEmissiveRadiance.r - max(totalEmissiveRadiance.g, totalEmissiveRadiance.b));
       float droneEyeEmissiveMask = smoothstep(0.02, 0.14, droneEyeEmissiveRed) * droneEyeBlueEnabled;
       float droneEyeEmissiveLevel = max(totalEmissiveRadiance.r, max(totalEmissiveRadiance.g, totalEmissiveRadiance.b));
       totalEmissiveRadiance = mix(totalEmissiveRadiance, ${DRONE_EYE_BLUE} * droneEyeEmissiveLevel, droneEyeEmissiveMask);`,
    );
  };
  material.needsUpdate = true;
}

/** A stationary DroneA visual that preserves the model-authored material values. */
export class DroneA {
  constructor(root) {
    this.root = root;
    this.glowMaterial = null;
    this.materials = new Set();
    this.emissiveMaterials = new Set();
    this.cameraMaterials = new Set();

    root.traverse(object => {
      if (!object.isMesh || !object.material) return;
      const originalMaterials = Array.isArray(object.material) ? object.material : [object.material];
      // Every Drone owns mutable emissive materials, while cloned GLTF geometry
      // and texture maps remain shared through ModelLoader.
      const materials = originalMaterials.map(material => material?.clone?.() ?? material);
      if (materials.some((material, index) => material !== originalMaterials[index])) {
        object.material = Array.isArray(object.material) ? materials : materials[0];
      }
      for (const material of materials) {
        if (!material) continue;
        this.materials.add(material);
        if (material.emissive) {
          this.emissiveMaterials.add(material);
          if (isDroneCamera(object)) {
            this.cameraMaterials.add(material);
            addDroneEyeColorShader(material);
          }
        }
        if (!this.glowMaterial && material.name === 'Glow') this.glowMaterial = material;
      }
    });

    this.elapsed = 0;
    this._applyEmissiveIntensity(DRONE_EMISSIVE_INTENSITY);
    this.setEyeAlert(false);
  }

  /** Blue means unaware; alert restores the camera's model-authored red eye. */
  setEyeAlert(alerted) {
    const blueEnabled = alerted ? 0 : 1;
    for (const material of this.cameraMaterials) {
      const uniform = material.userData?.droneEyeBlueEnabled;
      if (uniform) uniform.value = blueEnabled;
    }
  }

  _applyEmissiveIntensity(intensity) {
    for (const material of this.emissiveMaterials) {
      material.emissiveIntensity = this.cameraMaterials.has(material)
        ? intensity * DRONE_CAMERA_EMISSIVE_MULTIPLIER
        : intensity;
    }
  }

  update(dt = 0) {
    this.elapsed += Math.max(0, dt || 0);
    const pulse = (1 + Math.cos((this.elapsed / DRONE_EMISSIVE_PULSE_PERIOD) * Math.PI * 2)) / 2;
    const pulseMultiplier = THREE.MathUtils.lerp(
      DRONE_EMISSIVE_PULSE_MIN,
      DRONE_EMISSIVE_PULSE_MAX,
      pulse,
    );
    this._applyEmissiveIntensity(DRONE_EMISSIVE_INTENSITY * pulseMultiplier);
  }

  clear() {
    for (const material of this.materials) material.dispose();
    this.glowMaterial = null;
    this.materials.clear();
    this.emissiveMaterials.clear();
    this.cameraMaterials.clear();
    this.elapsed = 0;
    this.root = null;
  }
}
