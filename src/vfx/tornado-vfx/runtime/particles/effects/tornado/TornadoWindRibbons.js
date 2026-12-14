import * as THREE from 'three';
export class TornadoWindRibbons {
  constructor(config, texture) {
    this.config = config;
    this.group = new THREE.Group();
    this.items = [];
    this.activeCount = Math.max(0, Math.round(config.ribbonCount));
    this.capacity = this.activeCount;
    for (let k = 0; k < this.capacity; k++) {
      const points = 22;
      const positions = new Float32Array(points * 2 * 3);
      const uv = new Float32Array(points * 2 * 2);
      const indices = [];
      for (let i = 0; i < points; i++) {
        const v = i / (points - 1);
        uv.set([0, v, 1, v], i * 4);
        if (i < points - 1) {
          const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
          indices.push(a, b, d, a, d, c);
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geometry.setIndex(indices);
      const material = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
        uniforms: { map: { value: texture }, uColor: { value: new THREE.Color(config.windColor) }, uOpacity: { value: 0 }, uTime: { value: 0 }, uDebug: { value: 0 } },
        vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: 'uniform sampler2D map;uniform vec3 uColor;uniform float uOpacity;uniform int uDebug;varying vec2 vUv;void main(){vec4 tex=texture2D(map,vUv);if(uDebug==1){gl_FragColor=vec4(.1,.8,1.,.95);return;}if(uDebug==2){gl_FragColor=vec4(vec3(tex.a),.98);return;}float a=tex.a*uOpacity;if(a<.003)discard;gl_FragColor=vec4(uColor,a);}',
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.items.push({ geometry, positions, material, mesh, seed: k * .73 + Math.random() * 2 });
    }
    this.setRibbonCount(this.activeCount);
  }

  setRibbonCount(value) {
    this.activeCount = Math.max(0, Math.min(this.capacity, Math.round(Number(value) || 0)));
    this.items.forEach((item, index) => { item.mesh.visible = index < this.activeCount; });
  }

  setDiagnostic(value) { this.items.forEach(item => { item.material.uniforms.uDebug.value = value; }); }

  update(time, field, intensity) {
    for (let index = 0; index < this.activeCount; index++) {
      const item = this.items[index];
      const points = item.positions.length / 6;
      const seed = item.seed;
      item.material.uniforms.uOpacity.value = .22 * intensity * (.65 + .35 * Math.sin(time * 1.7 + seed));
      for (let i = 0; i < points; i++) {
        const v = i / (points - 1), y = .4 + v * this.config.height * 1.02;
        const center = field.centerAt(y, time);
        const radius = field.radiusAt(y) * (1.03 + .1 * Math.sin(v * 10 + seed));
        const angle = seed + v * (Math.PI * 2.2 + index * .4) + field.angleAt(y, time) * .22 + time * (1.5 + index * .16);
        const x = center.x + Math.cos(angle) * radius, z = center.z + Math.sin(angle) * radius;
        const width = .08 + .12 * Math.sin(v * Math.PI) * (.6 + .4 * Math.sin(time * 3 + seed));
        const wx = Math.cos(angle) * width, wz = Math.sin(angle) * width, p = i * 6;
        item.positions[p] = x - wx; item.positions[p + 1] = y; item.positions[p + 2] = z - wz;
        item.positions[p + 3] = x + wx; item.positions[p + 4] = y; item.positions[p + 5] = z + wz;
      }
      item.geometry.attributes.position.needsUpdate = true;
    }
  }
}
