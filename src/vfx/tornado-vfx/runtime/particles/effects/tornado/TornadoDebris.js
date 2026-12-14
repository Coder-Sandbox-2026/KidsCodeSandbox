import * as THREE from 'three';

export class TornadoDebris {
  constructor(config) {
    this.config = config;
    this.group = new THREE.Group();
    this.capacity = Math.max(0, Math.round(config.debrisCount));
    this.activeCount = this.capacity;
    this.rockCapacity = Math.ceil(this.capacity * .7);
    this.splinterCapacity = this.capacity - this.rockCapacity;
    this.dummy = new THREE.Object3D();
    this.rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.11, 0), new THREE.MeshStandardMaterial({ color: 0x4a4138, roughness: 1 }), this.rockCapacity);
    this.splinters = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(.12, 0), new THREE.MeshStandardMaterial({ color: 0x62564a, roughness: 1 }), this.splinterCapacity);
    this.rocks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.splinters.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.rocks, this.splinters);
    this.seeds = new Float32Array(this.capacity * 5);
    for (let i = 0; i < this.seeds.length; i++) this.seeds[i] = Math.random();
    this.originalColors = [this.rocks.material.color.clone(), this.splinters.material.color.clone()];
    this.setParticleCount(this.activeCount);
  }

  setParticleCount(value) {
    this.activeCount = Math.max(0, Math.min(this.capacity, Math.round(Number(value) || 0)));
    const rockCount = Math.min(this.rockCapacity, Math.ceil(this.activeCount * .7));
    const splinterCount = Math.min(this.splinterCapacity, this.activeCount - rockCount);
    this.rocks.count = rockCount;
    this.splinters.count = splinterCount;
    this.rocks.visible = rockCount > 0;
    this.splinters.visible = splinterCount > 0;
  }

  setDiagnostic(value) {
    if (value === 1) {
      this.rocks.material.color.set('#ff3b19');
      this.splinters.material.color.set('#ffc400');
    } else {
      this.rocks.material.color.copy(this.originalColors[0]);
      this.splinters.material.color.copy(this.originalColors[1]);
    }
  }

  update(time, field, intensity, phase) {
    if (this.activeCount === 0 || intensity <= .01) return;
    const rockCount = this.rocks.count;
    const splinterCount = this.splinters.count;
    this.updateMesh(this.rocks, 0, rockCount, time, field, intensity, phase);
    this.updateMesh(this.splinters, this.rockCapacity, splinterCount, time, field, intensity, phase);
  }

  updateMesh(mesh, start, count, time, field, intensity, phase) {
    for (let i = 0; i < count; i++) {
      const j = (start + i) * 5;
      const life = (this.seeds[j] + time * (.035 + this.seeds[j + 1] * .025)) % 1;
      const y = .15 + ((life + this.seeds[j + 2] * .18) % 1) * this.config.height;
      const center = field.centerAt(y, time);
      const radius = field.radiusAt(y) * (1.1 + this.seeds[j + 3] * .45);
      const angle = this.seeds[j + 1] * 6.28 + field.angleAt(y, time) * (1.2 + this.seeds[j + 4] * .35);
      const escape = phase > .78 ? phase * .6 : 0;
      this.dummy.position.set(center.x + Math.cos(angle) * radius * (1 + escape), this.config.groundHeight + y, center.z + Math.sin(angle) * radius * (1 + escape));
      const size = .45 + this.seeds[j + 4] * .9;
      this.dummy.scale.set(size, size * (.7 + this.seeds[j + 1]), size);
      this.dummy.rotation.set(time * (2 + this.seeds[j + 2] * 3), time * (1 + this.seeds[j + 3] * 4), time * (2 + this.seeds[j + 4] * 2));
      this.dummy.updateMatrix();
      mesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (count > 0) {
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, count * 16);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}

export class TornadoFineParticles {
  constructor(config, texture) {
    this.config = config;
    this.capacity = Math.max(0, Math.round(config.fineCount));
    this.activeCount = this.capacity;
    this.positions = new Float32Array(this.capacity * 3);
    this.sizes = new Float32Array(this.capacity);
    this.seeds = new Float32Array(this.capacity * 4);
    for (let i = 0; i < this.capacity; i++) {
      this.sizes[i] = .08 + Math.random() * .16;
      for (let j = 0; j < 4; j++) this.seeds[i * 4 + j] = Math.random();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));
    geometry.getAttribute('position').setUsage(THREE.DynamicDrawUsage);
    this.material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { map: { value: texture }, uColor: { value: new THREE.Color('#8b8172') }, uOpacity: { value: 0 }, uDebug: { value: 0 } },
      vertexShader: 'attribute float aSize;uniform float uOpacity;varying float vOpacity;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=aSize*260.0/(-mv.z);gl_Position=projectionMatrix*mv;vOpacity=uOpacity;}',
      fragmentShader: 'uniform sampler2D map;uniform vec3 uColor;uniform int uDebug;varying float vOpacity;void main(){if(uDebug==1){gl_FragColor=vec4(1.,.9,.05,.95);return;}float a=texture2D(map,gl_PointCoord).a*vOpacity;if(uDebug==2){gl_FragColor=vec4(vec3(texture2D(map,gl_PointCoord).a),.98);return;}if(a<.003)discard;gl_FragColor=vec4(uColor,a);}',
    });
    this.points = new THREE.Points(geometry, this.material);
    this.points.frustumCulled = false;
    this.setParticleCount(this.activeCount);
  }

  setParticleCount(value) {
    this.activeCount = Math.max(0, Math.min(this.capacity, Math.round(Number(value) || 0)));
    this.points.geometry.setDrawRange(0, this.activeCount);
    this.points.visible = this.activeCount > 0;
  }

  setDiagnostic(value) { this.material.uniforms.uDebug.value = value; }

  update(time, field, intensity) {
    if (this.activeCount === 0) return;
    this.material.uniforms.uOpacity.value = .62 * intensity;
    for (let i = 0; i < this.activeCount; i++) {
      const j = i * 4;
      const life = (this.seeds[j] + time * (.08 + this.seeds[j + 1] * .05)) % 1;
      const y = .1 + life * this.config.height;
      const center = field.centerAt(y, time);
      const radius = field.radiusAt(y) * (1.15 + this.seeds[j + 2] * .55);
      const angle = this.seeds[j + 3] * 6.28 + field.angleAt(y, time) * 1.4;
      this.positions[i * 3] = center.x + Math.cos(angle) * radius;
      this.positions[i * 3 + 1] = this.config.groundHeight + y;
      this.positions[i * 3 + 2] = center.z + Math.sin(angle) * radius;
    }
    const position = this.points.geometry.attributes.position;
    position.clearUpdateRanges();
    position.addUpdateRange(0, this.activeCount * 3);
    position.needsUpdate = true;
  }
}
