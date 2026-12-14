import * as THREE from 'three';
import { EffectLifecycle } from './EffectLifecycle.js';
export class ParticleEffect {
  constructor(options={}) { this.object3D=options.object3D||new THREE.Group(); this.state=EffectLifecycle.IDLE; this.playing=false; this.elapsed=0; this.elapsedRealTime=0; this.loop=options.loop??false; this.playbackRate=options.playbackRate??1; this.spawnSpeed=options.spawnSpeed??1; this.object3D.visible=false; }
  play(){if(this.state===EffectLifecycle.FINISHED)this.restart();if(this.state===EffectLifecycle.IDLE){this.state=EffectLifecycle.GATHERING;this.elapsed=0}this.playing=true;this.object3D.visible=true;return this}
  pause(){this.playing=false;return this}
  stop(){this.playing=false;this.state=EffectLifecycle.IDLE;this.elapsed=0;this.elapsedRealTime=0;this.object3D.visible=false;this.resetEffect?.();return this}
  restart(){this.stop();return this.play()}
  update(deltaTime){if(!this.playing)return;const realDt=Math.max(0,Math.min(deltaTime,.1));this.elapsedRealTime+=realDt;const dt=realDt*this.playbackRate*this.spawnSpeed;this.elapsed+=dt;this.updateLifecycle(dt);this.updateEffect?.(dt,this.elapsed)}
  updateLifecycle(_dt){}
  dispose(){this.playing=false;this.object3D.traverse(o=>{o.geometry?.dispose();if(o.material){const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>m.dispose())}if(o.isInstancedMesh)o.dispose()});this.object3D.clear()}
}
