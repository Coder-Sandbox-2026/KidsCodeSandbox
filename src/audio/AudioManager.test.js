import test from 'node:test';
import assert from 'node:assert/strict';
import * as nodeModule from 'node:module';
import * as THREE from 'three';

let hook;
if (nodeModule.registerHooks) {
  hook = nodeModule.registerHooks({
    resolve(specifier, context, next) {
      if (specifier.endsWith('?url')) return {
        url: `data:text/javascript,${encodeURIComponent(`export default ${JSON.stringify(new URL(specifier, context.parentURL).href)}`)}`,
        shortCircuit: true,
      };
      return next(specifier, context);
    },
  });
} else {
  await nodeModule.register(new URL('../engine/viteUrlLoader.js', import.meta.url), import.meta.url);
  hook = { deregister() {} };
}
const { AudioManager } = await import('./AudioManager.js');
hook.deregister();

function fakeAudioContext() {
  const sources = [];
  const gains = [];
  let resumeCalls = 0;
  let decodeCalls = 0;
  const destination = { kind: 'destination' };
  const context = {
    currentTime: 1,
    state: 'running',
    destination,
    createGain() {
      const gain = {
        gain: {
          value: 1, events: [],
          setValueAtTime(value, time) { this.value = value; this.events.push(['set', value, time]); },
          setTargetAtTime(value, time, constant) { this.value = value; this.events.push(['target', value, time, constant]); },
          linearRampToValueAtTime(value, time) { this.value = value; this.events.push(['ramp', value, time]); },
          cancelScheduledValues(time) { this.events.push(['cancel', time]); },
        },
        connections: [], disconnected: false,
        connect(target) { this.connections.push(target); },
        disconnect() { this.disconnected = true; },
      };
      gains.push(gain); return gain;
    },
    createBufferSource() {
      const source = {
        connections: [], started: false, stopAt: null, disconnected: false,
        detune: { value: 0, setValueAtTime(value) { this.value = value; }, setTargetAtTime(value) { this.value = value; } },
        playbackRate: { value: 1, setValueAtTime(value) { this.value = value; }, setTargetAtTime(value) { this.value = value; } },
        connect(target) { this.connections.push(target); },
        disconnect() { this.disconnected = true; },
        start() { this.started = true; },
        stop(when) { this.stopAt = when ?? context.currentTime; queueMicrotask(() => this.onended?.()); },
      };
      sources.push(source); return source;
    },
    createPanner() {
      return { connect() {}, disconnect() {}, setPosition() {}, setOrientation() {}, panningModel: 'equalpower' };
    },
    resume() { resumeCalls++; this.state = 'running'; return Promise.resolve(); },
    decodeAudioData(bytes) { decodeCalls++; return Promise.resolve({ byteLength: bytes.byteLength, decoded: true }); },
  };
  return { context, sources, gains, destination, get resumeCalls() { return resumeCalls; }, get decodeCalls() { return decodeCalls; } };
}

function makeAudio() {
  const manager = new AudioManager(() => ({ play() {}, pause() {}, currentTime: 0 }), {});
  const fake = fakeAudioContext();
  manager.listener = { context: fake.context, getInput: () => fake.destination };
  const buffer = { decoded: true };
  let loads = 0;
  manager._loadBuffer = (name) => {
    if (manager._buffers.has(name)) return Promise.resolve(manager._buffers.get(name));
    if (manager._bufferPromises.has(name)) return manager._bufferPromises.get(name);
    loads++;
    const request = Promise.resolve(buffer).then((decoded) => { manager._buffers.set(name, decoded); return decoded; });
    manager._bufferPromises.set(name, request);
    return request;
  };
  return {
    manager, context: fake.context, sources: fake.sources, gains: fake.gains, destination: fake.destination,
    get resumeCalls() { return fake.resumeCalls; },
    get decodeCalls() { return fake.decodeCalls; },
    get loads() { return loads; },
  };
}
const flush = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); };

test('same-frame owners share one decoded buffer and one non-positional looping voice', async () => {
  const audio = makeAudio();
  for (let i = 0; i < 10; i++) audio.manager.startExplosionCharging(`owner:${i}`, 'frame:1');
  await flush();
  assert.equal(audio.loads, 1);
  assert.equal(audio.sources.length, 1);
  assert.equal(audio.sources[0].buffer.decoded, true);
  assert.equal(audio.sources[0].loop, true);
  assert.equal(audio.manager._explosionChargingGroups.get('frame:1').owners.size, 10);
  for (let i = 0; i < 9; i++) audio.manager.releaseExplosionCharging(`owner:${i}`);
  assert.equal(audio.manager._explosionChargingVoices.size, 1);
  audio.manager.releaseExplosionCharging('owner:9');
  assert.equal(audio.manager._explosionChargingVoices.size, 0);
});

test('NPC positional one-shots prioritize nearby owners, cap voices at four, and repeat only while active', async () => {
  const { manager } = makeAudio();
  manager.registerNPCPositionalSound('horse-tornado', 'horse.ogg');
  await flush();
  const config = { name: 'horse-tornado', intervalMin: 2, intervalMax: 5, volume: 0.65,
    refDistance: 2, maxDistance: 15, rolloffFactor: 1.5 };
  const owners = [12, 3, 9, 6, 4].map((x, index) => {
    const root = new THREE.Group(); root.position.x = x;
    return { owner: { index }, root };
  });
  for (const item of owners) manager.updateNPCPositionalSound(item.owner, item.root, true, 1 / 60, config);
  manager.update(1 / 60, { position: new THREE.Vector3() });

  assert.equal(manager._npcSoundVoices.length, 4, JSON.stringify(manager._npcSoundVoices.map(v => ({ active: !!v.state, playing: v.source.isPlaying }))));
  assert.equal(manager._npcSoundVoices.filter(voice => voice.state).length, 4, JSON.stringify(manager._npcSoundVoices.map(v => ({ active: !!v.state, playing: v.source.isPlaying }))));
  const nearest = owners.find(item => item.root.position.x === 3);
  const nearestState = manager._npcSoundStates.get(nearest.owner);
  assert.ok(nearestState.voice, 'closest audible Horse receives a voice first');
  assert.equal(nearestState.voice.source.parent, nearest.root, 'positional source follows the Horse root');

  const originalRandom = Math.random;
  Math.random = () => 0.5;
  try {
    const voice = nearestState.voice;
    voice.source.source.onended();
    assert.equal(nearestState.voice, null);
    assert.equal(nearestState.remaining, 3.5, 'repeat delay begins after playback and is randomized within 2-5 seconds');
    for (const item of owners) manager.updateNPCPositionalSound(item.owner, item.root, true, 3.6, config);
    manager.update(3.6, { position: new THREE.Vector3() });
    assert.ok(nearestState.voice, 'sound repeats after its simulation timer elapses');

    manager.releaseNPCPositionalSound(nearest.owner);
    const playingVoice = nearestState.voice;
    playingVoice.source.source.onended();
    assert.equal(manager._npcSoundStates.has(nearest.owner), false, 'released owner has no delayed playback state');
  } finally { Math.random = originalRandom; }

  for (const item of owners) manager.releaseNPCPositionalSound(item.owner);
  manager.stopTransientAudio();
});

test('looping VFX audio pools positional voices, prioritizes four sources, and releases expired owners', async () => {
  const audio = makeAudio();
  const scene = new THREE.Scene();
  audio.manager.listenerScene = scene;
  audio.manager._buffers.set('loop-tornado', { duration: 1, decoded: true });
  audio.manager._buffers.set('loop-thunderbolt', { duration: 1, decoded: true });
  for (let i = 0; i < 5; i++) {
    audio.manager.setLoopingPositionalSound(`tornado:${i}`, 'tornado', new THREE.Vector3(i + 1, 0, 0));
  }
  audio.manager._updateLoopingPositionalAudio(new THREE.Vector3(), 0.1);
  const pool = audio.manager._loopAudioPools.get('tornado');
  assert.equal(pool.length, 4);
  assert.equal(pool.filter(voice => voice.record).length, 4);
  assert.ok(pool.every(voice => voice.source.panner.panningModel === 'HRTF'));
  assert.ok(pool.every(voice => voice.source.parent === scene));
  const far = audio.manager._loopAudioRecords.get('tornado:4');
  assert.equal(far.source, null);
  audio.manager.releaseLoopingPositionalSound('tornado:0');
  audio.manager._updateLoopingPositionalAudio(new THREE.Vector3(), 0.3);
  assert.equal(audio.manager._loopAudioRecords.get('tornado:4').source !== null, true);
  audio.manager.stopTransientAudio();
  assert.equal(scene.children.some(child => child.isPositionalAudio), false);
});

test('staggered groups support four voices and fifth replaces oldest without restarting it', async () => {
  const audio = makeAudio();
  for (let i = 0; i < 4; i++) audio.manager.startExplosionCharging(`owner:${i}`, `frame:${i}`);
  await flush();
  assert.equal(audio.manager._explosionChargingVoices.size, 4);
  audio.manager.startExplosionCharging('owner:4', 'frame:4');
  await flush();
  assert.equal(audio.sources.filter((source) => source.started).length, 5);
  assert.equal(audio.manager._explosionChargingVoices.size, 4);
  assert.equal(audio.sources[0].stopAt, audio.context.currentTime + 0.03);
  assert.equal(audio.manager._explosionChargingGroups.get('frame:0').displaced, true);
  await flush();
  audio.manager.releaseExplosionCharging('owner:4');
  assert.equal(audio.manager._explosionChargingVoices.size, 3);
  assert.equal(audio.sources.filter((source) => source.started).length, 5, 'displaced voice does not restart when a slot opens');
});

test('members release independently and reset prevents stale asynchronous playback', async () => {
  const audio = makeAudio();
  audio.manager.startExplosionCharging('short', 'shared');
  audio.manager.startExplosionCharging('long', 'shared');
  audio.manager.releaseExplosionCharging('short');
  await flush();
  assert.equal(audio.sources.length, 1);
  assert.equal(audio.manager._explosionChargingGroups.get('shared').owners.size, 1);

  let resolveBuffer;
  audio.manager._loadBuffer = () => new Promise((resolve) => { resolveBuffer = resolve; });
  audio.manager.startExplosionCharging('stale', 'late');
  audio.manager.stopExplosionChargingVoices();
  resolveBuffer({ decoded: true });
  await flush();
  assert.equal(audio.manager._explosionChargingGroups.size, 0);
  assert.equal(audio.manager._explosionChargingOwnerGroups.size, 0);
  assert.equal(audio.manager._explosionChargingVoices.size, 0);
});

test('active voice gain is normalized and ramps smoothly as polyphony changes', async () => {
  const audio = makeAudio();
  for (let i = 0; i < 4; i++) audio.manager.startExplosionCharging(`owner:${i}`, `frame:${i}`);
  await flush();
  const activeGains = [...audio.manager._explosionChargingVoices].map((voice) => voice.gain.gain);
  assert.ok(activeGains.every((gain) => gain.events.some((event) => event[0] === 'ramp' && event[1] === 0.25)));
  assert.ok(activeGains.every((gain) => gain.events.some((event) => event[0] === 'ramp' && event[2] === 1.03)));
  audio.manager.stopExplosionChargingVoices();
});

test('charging loader rejects incomplete 206 media ranges and successfully retries', async () => {
  const audio = makeAudio();
  audio.manager._loadBuffer = AudioManager.prototype._loadBuffer.bind(audio.manager);
  const originalFetch = globalThis.fetch;
  let requests = 0;
  globalThis.fetch = async (_url, options) => {
    requests++;
    assert.equal(options.cache, 'no-store');
    if (requests === 1) return {
      status: 206,
      headers: { get(name) { return ({ 'content-range': 'bytes 0-999/118435', 'content-length': '1000' })[name] || null; } },
      arrayBuffer: async () => new ArrayBuffer(1000),
    };
    return {
      status: 200,
      headers: { get(name) { return ({ 'content-length': '8' })[name] || null; } },
      arrayBuffer: async () => new ArrayBuffer(8),
    };
  };
  const warn = console.warn;
  console.warn = () => {};
  try {
    assert.equal(await audio.manager._loadBuffer('charging', '/charging.ogg'), null);
    assert.equal(audio.manager._bufferPromises.has('charging'), false);
    assert.equal(audio.decodeCalls, 0, 'partial bytes never reach decodeAudioData');
    const buffer = await audio.manager._loadBuffer('charging', '/charging.ogg');
    assert.equal(buffer.byteLength, 8);
    assert.equal(audio.decodeCalls, 1);
    assert.equal(requests, 2);
    assert.equal(audio.manager._buffers.get('charging'), buffer);
  } finally {
    console.warn = warn;
    globalThis.fetch = originalFetch;
  }
});

test('decoded charging buffer is reused after voices end and context resumes at voice request', async () => {
  const audio = makeAudio();
  audio.manager._loadBuffer = AudioManager.prototype._loadBuffer.bind(audio.manager);
  const originalFetch = globalThis.fetch;
  let requests = 0;
  globalThis.fetch = async () => {
    requests++;
    return {
      status: 200,
      headers: { get(name) { return name === 'content-length' ? '8' : null; } },
      arrayBuffer: async () => new ArrayBuffer(8),
    };
  };
  try {
    audio.context.state = 'suspended';
    audio.manager.resume(); // Mirrors the existing viewport click/pointer-lock gesture.
    assert.equal(audio.resumeCalls, 1);
    audio.manager.startExplosionCharging('first', 'frame:1');
    await flush();
    const originalBuffer = audio.sources[0].buffer;
    audio.manager.releaseExplosionCharging('first');
    audio.manager.startExplosionCharging('second', 'frame:2');
    await flush();
    assert.equal(audio.sources[1].buffer, originalBuffer);
    assert.equal(requests, 1);
    assert.equal(audio.decodeCalls, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
