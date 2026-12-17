import * as THREE from 'three';

const seededValue = (seed, index) => {
  const value = Math.sin(seed * 12.9898 + index * 78.233) * 43758.5453;
  return value - Math.floor(value);
};

export class BillboardCloud {
  constructor({ texture, count, grid = [1, 1], color = '#fff', opacity = .7, brightness = 1, useTextureColor = false, colorVariation = 0, mode = 0, shadingInfluence = .4, edgeSoftness = 1, randomSeed }) {
    this.texture = texture;
    this.grid = grid;
    this.randomSeed = randomSeed;
    this.count = 0;
    this.geometry = new THREE.InstancedBufferGeometry();
    this.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3));
    this.geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    this.geometry.setIndex([0, 1, 2, 0, 2, 3]);
    this.offset = new Float32Array(0);
    this.scale = new Float32Array(0);
    this.rotation = new Float32Array(0);
    this.frame = new Float32Array(0);
    this.life = new Float32Array(0);
    this.variation = new Float32Array(0);
    this.resize(count);
    this.material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: true, premultipliedAlpha: false,
      blending: THREE.NormalBlending, side: THREE.DoubleSide,
      uniforms: {
        map: { value: texture }, uGrid: { value: new THREE.Vector2(...grid) }, uAtlasPadding: { value: .0025 },
        uColor: { value: new THREE.Color(color) }, uBrightness: { value: brightness },
        uUseTextureColor: { value: useTextureColor ? 1 : 0 }, uColorVariation: { value: colorVariation },
        uOpacity: { value: opacity }, uMode: { value: mode }, uShadingInfluence: { value: shadingInfluence },
        uEdgeSoftness: { value: edgeSoftness }, uDebug: { value: 0 }, uShaderDebug: { value: 0 }
      },
      vertexShader: `attribute vec3 aOffset;attribute vec2 aScale;attribute float aRotation;attribute float aFrame;attribute float aLife;attribute float aVariation;uniform vec2 uGrid;uniform float uAtlasPadding;varying vec2 vUv;varying vec2 vLocalUv;varying float vLife;varying float vVariation;void main(){float col=mod(aFrame,uGrid.x),row=floor(aFrame/uGrid.x);vec2 p=position.xy*aScale;float c=cos(aRotation),s=sin(aRotation);p=mat2(c,-s,s,c)*p;vec4 center=modelViewMatrix*vec4(aOffset,1.);center.xy+=p;gl_Position=projectionMatrix*center;vec2 cellUv=uv*(1.-2.*uAtlasPadding)+uAtlasPadding;vUv=(cellUv+vec2(col,row))/uGrid;vLocalUv=uv;vLife=aLife;vVariation=aVariation;}`,
      fragmentShader: `uniform sampler2D map;uniform vec3 uColor;uniform float uBrightness;uniform float uColorVariation;uniform float uOpacity;uniform int uMode;uniform float uShadingInfluence;uniform float uEdgeSoftness;uniform int uDebug;uniform int uShaderDebug;varying vec2 vUv;varying vec2 vLocalUv;varying float vLife;varying float vVariation;void main(){vec4 tex=texture2D(map,vUv);if(uDebug==1){gl_FragColor=vec4(1.,.22,.04,.92);return;}if(uShaderDebug==1){gl_FragColor=vec4(tex.rgb,1.);return;}if(uShaderDebug==2){gl_FragColor=vec4(vec3(tex.a),1.);return;}vec3 tint=uColor*(1.+(vVariation-.5)*2.*uColorVariation);float alpha=tex.a*uOpacity*vLife;vec3 rgb=tint;if(uMode==1){rgb=tex.rgb*uBrightness;}else if(uMode==2){rgb=tint*uBrightness;}else if(uMode==3){rgb=mix(vec3(1.),tex.rgb,uShadingInfluence)*tint*uBrightness;}else if(uMode==4){vec2 q=vLocalUv-.5;float radial=length(q*vec2(1.,.88))*2.;float edge=smoothstep(1.,mix(.48,.08,uEdgeSoftness),radial);alpha=edge*(.78+.22*sin(vLocalUv.x*9.+sin(vLocalUv.y*7.)))*uOpacity*vLife;rgb=tint*uBrightness;}if(uShaderDebug==3){gl_FragColor=vec4(rgb,1.);return;}if(uShaderDebug==4){gl_FragColor=vec4(vec3(alpha),1.);return;}if(alpha<=.001)discard;gl_FragColor=vec4(rgb,alpha);}`
    });
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
  }

  resize(count, allowShrink = false) {
    const next = Math.max(0, Math.floor(Number(count) || 0));
    if ((!allowShrink && next <= this.count) || next === this.count) return;
    const old = [this.offset, this.scale, this.rotation, this.frame, this.life, this.variation];
    this.count = next;
    this.offset = new Float32Array(next * 3);
    this.scale = new Float32Array(next * 2);
    this.rotation = new Float32Array(next);
    this.frame = new Float32Array(next);
    this.life = new Float32Array(next);
    this.variation = new Float32Array(next);
    if (!allowShrink) {
      this.offset.set(old[0]); this.scale.set(old[1]); this.rotation.set(old[2]); this.frame.set(old[3]); this.life.set(old[4]); this.variation.set(old[5]);
    }
    for (let i = allowShrink ? 0 : old[5].length; i < next; i++) this.variation[i] = this.randomSeed == null ? Math.random() : seededValue(this.randomSeed, i + 813);
    const dynamic = (array, itemSize) => new THREE.InstancedBufferAttribute(array, itemSize).setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('aOffset', dynamic(this.offset, 3));
    this.geometry.setAttribute('aScale', dynamic(this.scale, 2));
    this.geometry.setAttribute('aRotation', dynamic(this.rotation, 1));
    this.geometry.setAttribute('aFrame', dynamic(this.frame, 1));
    this.geometry.setAttribute('aLife', dynamic(this.life, 1));
    this.geometry.setAttribute('aVariation', new THREE.InstancedBufferAttribute(this.variation, 1));
    this.geometry.instanceCount = next;
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
  }

  setOpacity(value) { this.material.uniforms.uOpacity.value = value; }
  setColorSettings(color, brightness, variation) { this.material.uniforms.uColor.value.set(color); this.material.uniforms.uBrightness.value = brightness; this.material.uniforms.uColorVariation.value = variation; }
  setMode(value) { this.material.uniforms.uMode.value = value; }
  setShadingInfluence(value) { this.material.uniforms.uShadingInfluence.value = value; }
  setEdgeSoftness(value) { this.material.uniforms.uEdgeSoftness.value = value; }
  setDiagnostic(value) { this.material.uniforms.uDebug.value = value; }
  setShaderDiagnostic(value) { this.material.uniforms.uShaderDebug.value = value; }

  updateInstance(i, x, y, z, sx, sy, rotation, frame, life) {
    const offset = i * 3, scale = i * 2;
    this.offset[offset] = x; this.offset[offset + 1] = y; this.offset[offset + 2] = z;
    this.scale[scale] = sx; this.scale[scale + 1] = sy;
    this.rotation[i] = rotation; this.frame[i] = frame; this.life[i] = life;
  }

  commit(activeCount = this.count) {
    const count = Math.max(0, Math.min(this.count, Math.floor(Number(activeCount) || 0)));
    this.geometry.instanceCount = count;
    if (!count) return;
    for (const [name, size] of [['aOffset', 3], ['aScale', 2], ['aRotation', 1], ['aFrame', 1], ['aLife', 1]]) {
      const attribute = this.geometry.attributes[name];
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, count * size);
      attribute.needsUpdate = true;
    }
  }
}
