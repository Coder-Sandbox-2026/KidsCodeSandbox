import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import * as nodeModule from 'node:module';

let hook;
if (nodeModule.registerHooks) {
  hook = nodeModule.registerHooks({ resolve(specifier, context, next) {
    if (specifier.endsWith('?url')) return {
      url: `data:text/javascript,${encodeURIComponent(`export default ${JSON.stringify(new URL(specifier, context.parentURL).href)}`)}`,
      shortCircuit: true,
    };
    return next(specifier, context);
  } });
} else {
  await nodeModule.register(new URL('./viteUrlLoader.js', import.meta.url), import.meta.url);
  hook = { deregister() {} };
}
const { ModelLoader } = await import('./ModelLoader.js');
const { HORSE_MODEL } = await import('./horseConstants.js');
hook.deregister();

test('Horse template clones keep skin and bones independent while sharing geometry and materials', () => {
  const geometry = new THREE.BufferGeometry();
  const material = new THREE.MeshStandardMaterial();
  const template = new THREE.Group();
  const bone = new THREE.Bone();
  bone.name = 'AnimalArmature';
  const skin = new THREE.SkinnedMesh(geometry, material);
  skin.add(bone);
  template.add(skin);
  template.updateMatrixWorld(true);
  skin.bind(new THREE.Skeleton([bone]));

  const loader = new ModelLoader();
  loader._models.set(HORSE_MODEL, {
    template, animations: [], colliderParts: [], materialStyle: 'shared', shadowCasterNames: [],
  });
  const a = loader.clone(HORSE_MODEL).root;
  const b = loader.clone(HORSE_MODEL).root;
  const skinA = a.getObjectByProperty('isSkinnedMesh', true);
  const skinB = b.getObjectByProperty('isSkinnedMesh', true);
  assert.notEqual(skinA.skeleton, skinB.skeleton);
  assert.notEqual(skinA.skeleton.bones[0], skinB.skeleton.bones[0]);
  assert.equal(skinA.geometry, geometry);
  assert.equal(skinB.geometry, geometry);
  assert.equal(skinA.material, material);
  assert.equal(skinB.material, material);
  assert.deepEqual(loader.clone(HORSE_MODEL).animations, []);
  geometry.dispose();
  material.dispose();
});
