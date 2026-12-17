import * as THREE from 'three';
import coin from '../assets/audio/coin.ogg?url';
import jump from '../assets/audio/jump.ogg?url';
import charging from '../assets/audio/charging.ogg?url';
import explosion from '../assets/audio/explosion.ogg?url';
import robotLoop from '../assets/audio/robot_loop.ogg?url';
import sirenUrl from '../assets/audio/siren.ogg?url';
import horseReactionUrl from '../assets/audio/Horse.ogg?url';
import tornadoLoopUrl from '../assets/audio/tornado.ogg?url';
import thunderLoopUrl from '../assets/audio/thunder.ogg?url';
import { MUSIC_TRACKS } from './musicTracks.js';

const DEFAULT_DRONE_AUDIO = Object.freeze({
  droneAudioEnabled: true,
  droneAudioVolume: 0.6,
  droneAudioRefDistance: 2.0,
  droneAudioMaxDistance: 15.0,
  droneAudioRolloffFactor: 1.5,
  droneAudioFadeDuration: 0.25,
  droneAudioDirectionalAttenuationEnabled: false,
  droneAudioRearVolumeMultiplier: 0.7,
});

const MUSIC_MASTER_VOLUME_MULTIPLIER = 0.3;
const MAX_EXPLOSION_CHARGING_VOICES = 4;
const MAX_NPC_POSITIONAL_VOICES = 4;
const EXPLOSION_CHARGING_FADE_SECONDS = 0.03;
const LOOP_AUDIO_CONFIG = Object.freeze({
  tornado: { url: tornadoLoopUrl, maxDistance: 90, refDistance: 14, volume: 0.66, voices: 4, loop: false, restartInterval: 1.25, restartFade: 0.02 },
  thunderbolt: { url: thunderLoopUrl, maxDistance: 120, refDistance: 18, volume: 0.28, voices: 4, loop: true },
});

export class AudioManager {
  constructor(createAudio = url => new Audio(url), tracks = MUSIC_TRACKS) {
    this.createAudio = createAudio;
    this.tracks = tracks;
    this.sounds = new Map();
    this.musicTracks = new Map();
    this.musicVolume = 0.2;
    this.musicMuted = false;
    this.preferredMusic = null;
    this._musicPreview = null;
    this._musicActualVolume = this.musicVolume;
    this._musicTargetVolume = this.musicVolume;
    this._musicFadeRemaining = 0;
    this._droneSources = new Set();
    this._audioForward = new THREE.Vector3();
    this._audioTowardDrone = new THREE.Vector3();
    this._buffers = new Map();
    this._bufferPromises = new Map();
    this._npcSoundAssets = new Map();
    this._npcSoundStates = new Map();
    this._npcSoundVoices = [];
    this._npcSoundDue = [];
    this._npcSoundPosition = new THREE.Vector3();
    this._loopAudioRecords = new Map();
    this._loopAudioPools = new Map();
    this._loopAudioElapsed = 0;
    this._loopAudioPriorityElapsed = 0;
    this._loopAudioSelection = new Map();
    this._gameplayPaused = false;
    this._reactionCooldowns = new WeakMap();
    this.registerNPCPositionalSound('horse-tornado', horseReactionUrl);
    this._explosionChargingGroups = new Map();
    this._explosionChargingOwnerGroups = new Map();
    this._explosionChargingVoices = new Set();
    this._explosionChargingFadeVoice = null;
    this._explosionChargingBus = null;
    this._explosionChargingSequence = 0;
    this._maxExplosionChargingVoices = MAX_EXPLOSION_CHARGING_VOICES;
    this.listener = null;
    this.listenerCamera = null;
    this.listenerScene = null;
    this.siren = null;
    this.sirenVolume = 0;
    this.sirenTargetVolume = 0;
    this.sirenFadeRemaining = 0;
    this._sirenStopTimer = null;
    this.caughtAudioActive = false;
    this.caughtAudioFinishing = false;
    this.caughtMusicMultiplier = 1;
    this.caughtSirenVolume = 0.8;
    this.caughtDroneAudioMultiplier = 0;
    this.caughtAudioFadeDuration = 0.3;
    this.musicGeneration = 0;
  }

  _play(audio) {
    try { audio.play()?.catch(() => {}); } catch { /* Browser audio may be unavailable. */ }
  }

  playSfx(name) {
    const urls = { coin, jump, charging, explosion };
    if (!urls[name]) return;
    let sound = this.sounds.get(name);
    if (!sound) {
      try { sound = this.createAudio(urls[name]); } catch { return; }
      this.sounds.set(name, sound);
    }
    sound.currentTime = 0;
    this._play(sound);
  }

  startExplosionCharging(ownerId, frameGroupId) {
    if (ownerId == null || frameGroupId == null || this._explosionChargingOwnerGroups.has(ownerId)) return false;
    const groupId = String(frameGroupId);
    let group = this._explosionChargingGroups.get(groupId);
    if (!group) {
      group = { id: groupId, sequence: ++this._explosionChargingSequence, owners: new Set(), voice: null, pending: false, displaced: false };
      this._explosionChargingGroups.set(groupId, group);
    }
    group.owners.add(ownerId);
    this._explosionChargingOwnerGroups.set(ownerId, group);
    if (group.voice || group.pending || group.displaced) return true;
    this._requestExplosionChargingVoice(group);
    return true;
  }

  resumeExplosionCharging(ownerId, previousGroupId, resumeFrameGroupId) {
    const previous = this._explosionChargingGroups.get(String(previousGroupId));
    const groupId = previous && !previous.displaced ? previous.id : `resume:${String(resumeFrameGroupId)}:${String(previousGroupId)}`;
    return this.startExplosionCharging(ownerId, groupId) ? groupId : null;
  }

  releaseExplosionCharging(ownerId) {
    const group = this._explosionChargingOwnerGroups.get(ownerId);
    if (!group) return false;
    this._explosionChargingOwnerGroups.delete(ownerId);
    group.owners.delete(ownerId);
    if (group.owners.size === 0) {
      group.pending = false;
      this._explosionChargingGroups.delete(group.id);
      if (group.voice) this._fadeExplosionChargingVoice(group.voice);
    }
    return true;
  }

  _requestExplosionChargingVoice(group) {
    if (group.pending || group.displaced || group.owners.size === 0) return;
    group.pending = true;
    this._loadBuffer('charging', charging).then(buffer => {
      group.pending = false;
      if (!buffer || this._explosionChargingGroups.get(group.id) !== group || group.owners.size === 0 || group.displaced) {
        if (this._explosionChargingGroups.get(group.id) === group && group.owners.size === 0) this._explosionChargingGroups.delete(group.id);
        return;
      }
      this._playExplosionChargingGroup(group, buffer);
    });
  }

  _playExplosionChargingGroup(group, buffer) {
    if (group.voice || group.displaced || group.owners.size === 0) return;
    const listener = this.listener;
    const context = listener?.context;
    if (!context?.createBufferSource || !context?.createGain) return;
    let source;
    let gain;
    try {
      source = context.createBufferSource();
      gain = context.createGain();
      source.buffer = buffer;
      source.loop = true;
      gain.gain.setValueAtTime?.(0, context.currentTime);
      gain.connect(this._getExplosionChargingBus(context));
      source.connect(gain);
    } catch {
      try { source?.disconnect?.(); gain?.disconnect?.(); } catch { /* partially connected */ }
      return;
    }

    const maximum = Math.max(1, Math.floor(Number(this._maxExplosionChargingVoices) || MAX_EXPLOSION_CHARGING_VOICES));
    if (this._explosionChargingVoices.size >= maximum) {
      const oldest = [...this._explosionChargingVoices].sort((a, b) => a.sequence - b.sequence)[0];
      if (oldest) {
        oldest.group.displaced = true;
        oldest.group.voice = null;
        this._fadeExplosionChargingVoice(oldest, false);
      }
    }

    const voice = {
      group, source, gain, sequence: group.sequence, disposed: false,
      ramp: { from: 0, target: 0, start: context.currentTime, end: context.currentTime },
    };
    group.voice = voice;
    this._explosionChargingVoices.add(voice);
    source.onended = () => this._disposeExplosionChargingVoice(voice);
    try { source.start(); } catch {
      this._disposeExplosionChargingVoice(voice);
      group.voice = null;
      group.displaced = true;
      return;
    }
    this._normalizeExplosionChargingMix();
  }

  _getExplosionChargingBus(context) {
    if (this._explosionChargingBus?.context === context) return this._explosionChargingBus;
    const bus = context.createGain();
    bus.gain.setValueAtTime?.(1, context.currentTime);
    bus.connect(this.listener?.getInput?.() || context.destination);
    this._explosionChargingBus = bus;
    return bus;
  }

  _currentExplosionChargingGain(voice, now) {
    const { from, target, start, end } = voice.ramp;
    if (end <= start || now >= end) return target;
    if (now <= start) return from;
    return from + (target - from) * ((now - start) / (end - start));
  }

  _scheduleExplosionChargingGain(voice, target, now, end) {
    const param = voice.gain?.gain;
    if (!param || voice.disposed) return;
    const from = this._currentExplosionChargingGain(voice, now);
    try {
      param.cancelScheduledValues?.(now);
      param.setValueAtTime?.(from, now);
      if (end > now) param.linearRampToValueAtTime?.(target, end);
      else param.setValueAtTime?.(target, now);
    } catch { /* gain automation may be unavailable in test/headless contexts */ }
    voice.ramp = { from, target, start: now, end };
  }

  _normalizeExplosionChargingMix() {
    const context = this.listener?.context;
    if (!context) return;
    const now = context.currentTime;
    const end = now + EXPLOSION_CHARGING_FADE_SECONDS;
    const activeCount = this._explosionChargingVoices.size;
    const activeTarget = activeCount ? 1 / activeCount : 0;
    for (const voice of this._explosionChargingVoices) this._scheduleExplosionChargingGain(voice, activeTarget, now, end);
    if (this._explosionChargingFadeVoice) this._scheduleExplosionChargingGain(this._explosionChargingFadeVoice, 0, now, end);
  }

  _fadeExplosionChargingVoice(voice, normalize = true) {
    if (voice.disposed) return;
    this._explosionChargingVoices.delete(voice);
    if (voice.group.voice === voice) voice.group.voice = null;
    if (this._explosionChargingFadeVoice && this._explosionChargingFadeVoice !== voice) {
      this._stopExplosionChargingVoice(this._explosionChargingFadeVoice);
    }
    this._explosionChargingFadeVoice = voice;
    const context = this.listener?.context;
    if (!context) { this._stopExplosionChargingVoice(voice); return; }
    const now = context.currentTime;
    const end = now + EXPLOSION_CHARGING_FADE_SECONDS;
    if (normalize) this._normalizeExplosionChargingMix();
    try { voice.source.stop(end); } catch { this._disposeExplosionChargingVoice(voice); }
  }

  _stopExplosionChargingVoice(voice) {
    if (!voice || voice.disposed) return;
    this._explosionChargingVoices.delete(voice);
    if (this._explosionChargingFadeVoice === voice) this._explosionChargingFadeVoice = null;
    if (voice.group.voice === voice) voice.group.voice = null;
    try { voice.source.stop(); } catch { /* already stopped */ }
    this._disposeExplosionChargingVoice(voice);
  }

  _disposeExplosionChargingVoice(voice) {
    if (!voice || voice.disposed) return;
    voice.disposed = true;
    this._explosionChargingVoices.delete(voice);
    if (this._explosionChargingFadeVoice === voice) this._explosionChargingFadeVoice = null;
    if (voice.group.voice === voice) voice.group.voice = null;
    try { voice.source.disconnect?.(); voice.gain.disconnect?.(); } catch { /* already disconnected */ }
    this._normalizeExplosionChargingMix();
  }

  stopExplosionChargingVoices() {
    for (const group of this._explosionChargingGroups.values()) {
      group.pending = false;
      group.displaced = true;
      group.voice = null;
      group.owners.clear();
    }
    this._explosionChargingGroups.clear();
    this._explosionChargingOwnerGroups.clear();
    for (const voice of [...this._explosionChargingVoices]) this._stopExplosionChargingVoice(voice);
    if (this._explosionChargingFadeVoice) this._stopExplosionChargingVoice(this._explosionChargingFadeVoice);
    this._explosionChargingFadeVoice = null;
  }

  playMusic(name = 'Track01') {
    if (!this.tracks[name]) {
      const matched = Object.keys(this.tracks).find(track => track.replace(/\s+/g, '') === name.replace(/\s+/g, ''));
      if (matched) name = matched;
    }
    if (!this.tracks[name]) return;
    if (this._musicPreview) {
      this.stopMusicPreview(false);
      this.musicActive = false;
    }
    if (this.musicName === name && this.musicActive) return;
    this.stopMusic();
    try {
      if (!this.musicTracks.has(name)) this.musicTracks.set(name, this.createAudio(this.tracks[name]));
      this.music = this.musicTracks.get(name);
    } catch { return; }
    this.musicName = name;
    this.music.loop = true;
    this._musicActualVolume = this._musicTargetVolume = this._musicVolumeTarget();
    this.music.volume = this._musicActualVolume;
    this.musicActive = true;
    const music = this.music;
    const generation = this.musicGeneration;
    try {
      music.play()?.catch(() => { if (this.musicGeneration === generation) this.musicActive = false; });
    } catch { this.musicActive = false; }
  }

  playMusicForLevel(levelId = 'default') {
    if (this.preferredMusic && this.tracks[this.preferredMusic]) {
      this.playMusic(this.preferredMusic);
      return;
    }
    const match = /^challenge-(\d+)$/.exec(levelId);
    const level = match ? Number(match[1]) : 0;
    this.playMusic(level >= 16 ? 'RoboticTrack' : level >= 12 ? 'Frozen' : 'Track01');
  }

  _musicVolumeTarget() {
    const caughtMultiplier = this.caughtAudioActive ? this.caughtMusicMultiplier : 1;
    return (this.musicMuted ? 0 : this.musicVolume * MUSIC_MASTER_VOLUME_MULTIPLIER * caughtMultiplier);
  }

  setPreferredMusic(name = null) {
    this.preferredMusic = name && this.tracks[name] ? name : null;
    if (this.preferredMusic) this.playMusic(this.preferredMusic);
  }

  setMusicMuted(muted) {
    this.musicMuted = Boolean(muted);
    this._musicTargetVolume = this._musicVolumeTarget();
    this._musicActualVolume = this._musicTargetVolume;
    this._musicFadeRemaining = 0;
    if (this.music) this.music.volume = this._musicActualVolume;
  }

  previewMusic(name) {
    if (!this.tracks[name]) return false;
    this.stopMusicPreview(false);
    const prior = { name: this.musicName, time: this.music?.currentTime || 0, active: Boolean(this.musicActive) };
    if (this.music) this.music.pause();
    let preview = this.musicTracks.get(name);
    if (!preview) {
      try { preview = this.createAudio(this.tracks[name]); } catch {
        if (prior.active && this.music) this._play(this.music);
        return false;
      }
      this.musicTracks.set(name, preview);
    }
    this.music = preview;
    this.musicName = name;
    this.music.loop = false;
    this.music.currentTime = 0;
    this.music.volume = this._musicVolumeTarget();
    this.musicActive = true;
    this._musicPreview = { prior, preview };
    preview.onended = () => {
      if (this._musicPreview?.preview === preview) this.stopMusicPreview(true);
    };
    this._play(preview);
    return true;
  }

  stopMusicPreview(restore = true) {
    const session = this._musicPreview;
    if (!session) return false;
    session.preview.pause();
    session.preview.onended = null;
    session.preview.loop = true;
    session.preview.currentTime = 0;
    this._musicPreview = null;
    if (restore) {
      const { prior } = session;
      this.music = prior.name ? this.musicTracks.get(prior.name) : null;
      this.musicName = prior.name || null;
      this.musicActive = Boolean(prior.active && this.music);
      if (this.music) {
        this.music.currentTime = prior.time;
        this.music.volume = this._musicVolumeTarget();
        if (this.musicActive) this._play(this.music);
      }
    }
    return true;
  }

  setMusicVolume(volume) {
    this.musicVolume = Math.max(0, Math.min(1, volume));
    this._musicTargetVolume = this._musicVolumeTarget();
    if (!this.caughtAudioActive) {
      this._musicActualVolume = this._musicTargetVolume;
      this._musicFadeRemaining = 0;
    }
    if (this.music) this.music.volume = this._musicActualVolume;
  }

  stopMusic() {
    this.stopMusicPreview(false);
    this.musicGeneration = (this.musicGeneration ?? 0) + 1;
    if (this.music) { this.music.pause(); this.music.currentTime = 0; }
    this.musicActive = false;
  }

  attachListener(camera) {
    if (!camera) return null;
    if (!this.listener) this.listener = new THREE.AudioListener();
    if (this.listener.parent !== camera) camera.add(this.listener);
    this.listenerCamera = camera;
    let sceneRoot = camera;
    while (sceneRoot.parent) sceneRoot = sceneRoot.parent;
    this.listenerScene = sceneRoot;
    // Decode this shared asset while the audio context is already available.
    this._loadBuffer('charging', charging);
    for (const [name, url] of this._npcSoundAssets) this._loadBuffer(name, url);
    for (const group of this._explosionChargingGroups.values()) {
      if (group.owners.size && !group.voice && !group.pending && !group.displaced) this._requestExplosionChargingVoice(group);
    }
    return this.listener;
  }

  registerNPCPositionalSound(name, url) {
    if (!name || !url) return false;
    this._npcSoundAssets.set(name, url);
    if (this.listener) this._loadBuffer(name, url);
    return true;
  }

  updateNPCPositionalSound(owner, root, active, dt, config) {
    if (this._gameplayPaused || !owner || !root || !config?.name || !this._npcSoundAssets.has(config.name)) return;
    let state = this._npcSoundStates.get(owner);
    if (!active) {
      if (!state) return;
      state.active = (state.sustainedUntil || 0) > this._loopAudioElapsed;
      if (state.active && !state.voice) state.remaining = Math.max(0, state.remaining - Math.max(0, Number(dt) || 0));
      else if (!state.active && !state.voice) this._npcSoundStates.delete(owner);
      return;
    }
    if (!state) {
      state = { owner, root, config, active: true, remaining: 0, voice: null, sequence: 0 };
      this._npcSoundStates.set(owner, state);
    } else {
      state.root = root;
      state.config = config;
      state.active = true;
      if (!state.voice) state.remaining = Math.max(0, state.remaining - Math.max(0, Number(dt) || 0));
    }
  }

  releaseNPCPositionalSound(owner) {
    const state = this._npcSoundStates.get(owner);
    if (!state) return false;
    state.active = false;
    state.reactionPending = false;
    if (state.voice) {
      const voice = state.voice;
      state.voice = null;
      voice.state = null;
      voice.pausedByGameplay = false;
      try { voice.source.stop(); } catch { /* voice may already have ended */ }
      voice.source.removeFromParent?.();
    }
    this._npcSoundStates.delete(owner);
    return true;
  }

  playNPCReactionSound(owner, root, { name = 'horse-tornado', config = null, sustained = false, cooldown = 1.2 } = {}) {
    if (this._gameplayPaused || !owner || !root || !this._npcSoundAssets.has(name)) return false;
    let state = this._npcSoundStates.get(owner);
    if (!state) {
      state = { owner, root, config: { name, intervalMin: 2, intervalMax: 5, volume: 0.65, refDistance: 2, maxDistance: 30, rolloffFactor: 1.5, ...config }, active: false, remaining: 0, voice: null, sequence: 0 };
      this._npcSoundStates.set(owner, state);
    }
    state.root = root;
    if (config) state.config = { ...state.config, ...config, name };
    const now = this._loopAudioElapsed;
    const allowedAt = this._reactionCooldowns.get(owner) || 0;
    if (sustained) state.sustainedUntil = now + 1.5;
    if ((!sustained || !state.reactionStarted) && now >= allowedAt && !state.voice) {
      state.remaining = 0;
      state.reactionPending = true;
      if (sustained) state.reactionStarted = true;
      this._reactionCooldowns.set(owner, now + Math.max(0.25, cooldown));
    }
    state.active = Boolean(state.active || sustained);
    return true;
  }

  setLoopingPositionalSound(owner, type, position, active = true, paused = false) {
    if (!owner || !LOOP_AUDIO_CONFIG[type] || !position) return;
    let record = this._loopAudioRecords.get(owner);
    if (!active) { if (record) record.active = false; return; }
    if (!record) {
      record = { owner, type, position: new THREE.Vector3(), active: true, paused: false, audible: false, gain: 0, source: null, nextRestartAt: null };
      this._loopAudioRecords.set(owner, record);
    }
    record.type = type;
    record.position.set(position.x, position.y, position.z);
    record.active = true;
    record.paused = Boolean(paused);
  }

  releaseLoopingPositionalSound(owner) {
    const record = this._loopAudioRecords.get(owner);
    if (!record) return;
    if (record.source) {
      for (const pool of this._loopAudioPools.values()) {
        const voice = pool.find(item => item.source === record.source);
        if (!voice) continue;
        try { voice.source.stop(); } catch { /* source may already have stopped */ }
        voice.source.setVolume(0);
        voice.record = null;
        voice.gain = 0;
        voice.restartPendingUntil = null;
        voice.restartFadeInUntil = null;
        break;
      }
    }
    record.source = null;
    this._loopAudioRecords.delete(owner);
    for (const selected of this._loopAudioSelection.values()) selected.delete(record);
  }

  _scheduleLoopVoiceGain(voice, volume, duration) {
    const gain = voice.source.gain?.gain;
    const context = this.listener?.context;
    if (!gain || !context) { voice.source.setVolume(volume); return; }
    const now = context.currentTime;
    try {
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(gain.value, now);
      gain.linearRampToValueAtTime(volume, now + Math.max(0.005, duration));
    } catch { voice.source.setVolume(volume); }
  }

  _updateLoopingPositionalAudio(playerPosition, dt) {
    this._loopAudioElapsed += dt;
    if (!playerPosition || !this.listener) return;
    this._loopAudioPriorityElapsed += dt;
    const refreshPriority = this._loopAudioPriorityElapsed >= 0.2;
    if (refreshPriority) this._loopAudioPriorityElapsed %= 0.2;
    for (const [type, config] of Object.entries(LOOP_AUDIO_CONFIG)) {
      let pool = this._loopAudioPools.get(type);
      if (!pool) { pool = []; this._loopAudioPools.set(type, pool); }
      const candidates = [];
      for (const record of this._loopAudioRecords.values()) {
        if (!record.active || record.paused || record.type !== type) continue;
        const d2 = record.position.distanceToSquared(playerPosition);
        if (d2 <= config.maxDistance ** 2) candidates.push({ record, d2 });
      }
      let selected = this._loopAudioSelection.get(type);
      if (refreshPriority || !selected) {
        candidates.sort((a, b) => a.d2 - b.d2);
        selected = new Set(candidates.slice(0, config.voices).map(item => item.record));
        this._loopAudioSelection.set(type, selected);
      } else {
        const current = new Set(candidates.map(item => item.record));
        selected = new Set([...selected].filter(record => current.has(record)));
        this._loopAudioSelection.set(type, selected);
      }
      while (pool.length < Math.min(config.voices, candidates.length)) {
        try {
          const source = new THREE.PositionalAudio(this.listener);
          source.setDistanceModel?.('exponential');
          source.setRefDistance(config.refDistance);
          source.setMaxDistance(config.maxDistance);
          source.setRolloffFactor(1.3);
          source.panner && (source.panner.panningModel = 'HRTF');
          source.setLoop(config.loop); source.setVolume(0);
          this.listenerScene?.add(source);
          pool.push({ source, record: null, gain: 0 });
        } catch { break; }
      }
      const buffers = this._buffers.get(`loop-${type}`);
      if (!buffers) this._loadBuffer(`loop-${type}`, config.url).then(() => {});
      const buffer = this._buffers.get(`loop-${type}`);
      const assigned = new Set();
      for (const voice of pool) {
        if (voice.record && (!selected.has(voice.record) || !voice.record.active || voice.record.paused)) {
          if (voice.record.source === voice.source) voice.record.source = null;
          voice.record = null;
          voice.restartPendingUntil = null;
          voice.restartFadeInUntil = null;
        } else if (voice.record) assigned.add(voice.record);
      }
      for (const voice of pool) {
        if (!voice.record) {
          const next = candidates.find(item => selected.has(item.record) && !assigned.has(item.record));
          if (next) { voice.record = next.record; next.record.source = voice.source; }
        }
        const record = voice.record;
        if (record) assigned.add(record);
        const mixScale = selected.size > 1 ? 1 / Math.sqrt(selected.size) : 1;
        const target = buffer && record && selected.has(record) && !record.paused ? config.volume * mixScale : 0;
        if (record) voice.source.position.copy(record.position);
        if (buffer && !voice.source.buffer) { voice.source.setBuffer(buffer); voice.source.setLoop(config.loop); }
        const step = Math.min(1, dt / 0.2);
        const now = this._loopAudioElapsed;
        let scheduledRestart = false;
        if (type === 'tornado' && target > 0 && record) {
          const fade = config.restartFade;
          if (voice.restartPendingUntil != null) {
            if (now >= voice.restartPendingUntil) {
              try { voice.source.stop(); } catch { /* source may have ended naturally */ }
              voice.source.setVolume(0);
              this.resume();
              try { voice.source.play(); } catch {}
              this._scheduleLoopVoiceGain(voice, target, fade);
              voice.restartPendingUntil = null;
              voice.restartFadeInUntil = now + fade;
              record.nextRestartAt = now + config.restartInterval;
              voice.gain = target;
            } else scheduledRestart = true;
          } else if (!voice.source.isPlaying) {
            if (record.nextRestartAt == null || now >= record.nextRestartAt) {
              voice.source.setVolume(0);
              this.resume();
              try { voice.source.play(); } catch {}
              this._scheduleLoopVoiceGain(voice, target, fade);
              voice.restartFadeInUntil = now + fade;
              record.nextRestartAt = now + config.restartInterval;
              voice.gain = target;
            }
          } else if (record.nextRestartAt != null && now >= record.nextRestartAt) {
            this._scheduleLoopVoiceGain(voice, 0, fade);
            voice.restartPendingUntil = now + fade;
            scheduledRestart = true;
          }
          if (voice.restartFadeInUntil != null) {
            if (now < voice.restartFadeInUntil) scheduledRestart = true;
            else voice.restartFadeInUntil = null;
          }
        }
        if (!scheduledRestart) {
          voice.gain += (target - voice.gain) * step;
          voice.source.setVolume(voice.gain);
        }
        if (target === 0 && voice.gain < 0.002 && voice.source.isPlaying) { voice.source.pause(); voice.record && (voice.record.source = null); voice.record = null; }
      }
    }
    for (const [owner, record] of this._loopAudioRecords) if (!record.active && !record.source) this._loopAudioRecords.delete(owner);
  }

  _createNPCPositionalVoice() {
    if (!this.listener) return null;
    try {
      const source = new THREE.PositionalAudio(this.listener);
      source.setDistanceModel?.('exponential');
      if (source.panner) source.panner.panningModel = 'HRTF';
      const voice = { source, state: null };
      const onEnded = source.onEnded.bind(source);
      source.onEnded = () => {
        onEnded();
        const state = voice.state;
        voice.state = null;
        source.removeFromParent?.();
        if (state?.voice === voice) state.voice = null;
        if (!state) return;
        if (state.active) {
          const min = Math.max(0, Number(state.config.intervalMin) || 2);
          const max = Math.max(min, Number(state.config.intervalMax) || 5);
          state.remaining = min + Math.random() * (max - min);
        } else this._npcSoundStates.delete(state.owner);
      };
      this._npcSoundVoices.push(voice);
      return voice;
    } catch { return null; }
  }

  _playNPCPositionalVoice(state, buffer) {
    let voice = this._npcSoundVoices.find(item => !item.state && !item.source.isPlaying);
    if (!voice && this._npcSoundVoices.length < MAX_NPC_POSITIONAL_VOICES) {
      voice = this._createNPCPositionalVoice();
    }
    if (!voice) return false;
    const { source } = voice;
    const config = state.config;
    source.setRefDistance?.(Math.max(0.01, Number(config.refDistance) || 2));
    source.setMaxDistance?.(Math.max(0.1, Number(config.maxDistance) || 15));
    source.setRolloffFactor?.(Math.max(0, Number(config.rolloffFactor) || 1.5));
    source.setBuffer(buffer);
    source.setLoop(false);
    source.setVolume(Math.max(0, Math.min(1, Number(config.volume) || 0.65)));
    voice.state = state;
    state.voice = voice;
    state.reactionPending = false;
    state.root.add(source);
    try { this.resume(); source.play(); return true; }
    catch {
      if (source.isPlaying) {
        try { source.stop(); } catch { /* failed source is discarded from this playback */ }
      }
      voice.state = null;
      state.voice = null;
      source.removeFromParent?.();
      return false;
    }
  }

  _updateNPCPositionalVoices(playerPosition) {
    this._npcSoundDue.length = 0;
    if (this._gameplayPaused || !playerPosition) return;
    for (const state of this._npcSoundStates.values()) {
      if ((!state.active && !state.reactionPending) || state.voice || state.remaining > 0) continue;
      const buffer = this._buffers.get(state.config.name);
      if (!buffer) {
        const min = Math.max(0, Number(state.config.intervalMin) || 2);
        const max = Math.max(min, Number(state.config.intervalMax) || 5);
        state.remaining = min + Math.random() * (max - min);
        continue;
      }
      state.root.getWorldPosition(this._npcSoundPosition);
      const distanceSq = this._npcSoundPosition.distanceToSquared(playerPosition);
      const maxDistance = Math.max(0.1, Number(state.config.maxDistance) || 15);
      if (distanceSq > maxDistance * maxDistance) {
        const min = Math.max(0, Number(state.config.intervalMin) || 2);
        const max = Math.max(min, Number(state.config.intervalMax) || 5);
        state.remaining = min + Math.random() * (max - min);
        continue;
      }
      this._npcSoundDue.push({ state, buffer, distanceSq });
    }
    this._npcSoundDue.sort((a, b) => a.distanceSq - b.distanceSq);
    for (const { state, buffer } of this._npcSoundDue) {
      if (!this._playNPCPositionalVoice(state, buffer)) {
        const min = Math.max(0, Number(state.config.intervalMin) || 2);
        const max = Math.max(min, Number(state.config.intervalMax) || 5);
        state.remaining = min + Math.random() * (max - min);
      }
    }
    this._npcSoundDue.length = 0;
  }

  resume() {
    const context = this.listener?.context;
    if (context?.state !== 'suspended') return;
    try { context.resume?.()?.catch?.(() => {}); } catch { /* Browser autoplay policy may reject synchronously. */ }
  }

  pauseGameplayAudio() {
    if (this._gameplayPaused) return;
    this._gameplayPaused = true;
    for (const pool of this._loopAudioPools.values()) for (const voice of pool) {
      if (!voice.source.isPlaying) continue;
      voice.source.setVolume(0);
      voice.source.pause();
      voice.pausedByGameplay = true;
      voice.restartPendingUntil = null;
      voice.restartFadeInUntil = null;
      if (voice.record && voice.record.type === 'tornado') {
        voice.record.nextRestartAt = this._loopAudioElapsed + LOOP_AUDIO_CONFIG.tornado.restartInterval;
      }
    }
    for (const voice of this._npcSoundVoices) {
      if (!voice.state || !voice.source.isPlaying) continue;
      voice.source.pause();
      voice.pausedByGameplay = true;
    }
  }

  resumeGameplayAudio() {
    if (!this._gameplayPaused) return;
    this._gameplayPaused = false;
    this.resume();
    for (const pool of this._loopAudioPools.values()) for (const voice of pool) {
      if (!voice.pausedByGameplay) continue;
      voice.pausedByGameplay = false;
      if (!voice.record?.active || voice.record.paused) continue;
      try { voice.source.play(); } catch { /* audio context may await a user gesture */ }
    }
    for (const voice of this._npcSoundVoices) {
      if (!voice.pausedByGameplay) continue;
      voice.pausedByGameplay = false;
      if (!voice.state || this._npcSoundStates.get(voice.state.owner) !== voice.state) continue;
      try { voice.source.play(); } catch { /* Browser audio may remain suspended until a user gesture. */ }
    }
  }

  _loadBuffer(name, url) {
    if (this._buffers.has(name)) return Promise.resolve(this._buffers.get(name));
    if (this._bufferPromises.has(name)) return this._bufferPromises.get(name);
    const load = name === 'charging'
      ? this._fetchAndDecodeExplosionCharging(url)
      : new Promise((resolve, reject) => {
        try {
          new THREE.AudioLoader().load(url, resolve, undefined, reject);
        } catch (error) { reject(error); }
      });
    const promise = load.then(buffer => {
      if (!buffer) throw new Error(`${name} audio decode returned no buffer.`);
      this._buffers.set(name, buffer);
      return buffer;
    }).catch(error => {
      this._bufferPromises.delete(name);
      console.warn(`[audio] Could not load ${name}:`, error);
      return null;
    });
    this._bufferPromises.set(name, promise);
    return promise;
  }

  async _fetchAndDecodeExplosionCharging(url) {
    const context = this.listener?.context;
    if (!context?.decodeAudioData) throw new Error('AudioContext is unavailable for charging audio decode.');
    const response = await fetch(url, { cache: 'no-store' });
    const bytes = await response.arrayBuffer();
    if (response.status === 206) {
      const range = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(response.headers.get('content-range') || '');
      if (!range || Number(range[1]) !== 0 || Number(range[2]) !== Number(range[3]) - 1 || bytes.byteLength !== Number(range[3])) {
        throw new Error('Charging audio response was an incomplete byte range.');
      }
    } else if (response.status !== 200) {
      throw new Error(`Charging audio request returned HTTP ${response.status}.`);
    }
    const contentLength = response.headers.get('content-length');
    if (contentLength && Number(contentLength) !== bytes.byteLength) {
      throw new Error('Charging audio response length did not match Content-Length.');
    }
    return context.decodeAudioData(bytes.slice(0));
  }

  preloadForLevel({ drones = false, keys = false } = {}) {
    if (drones) {
      this._loadBuffer('robotLoop', robotLoop);
      this._loadBuffer('siren', sirenUrl);
    }
    if (keys) this._loadBuffer('coin', coin);
  }

  attachDroneAudio(root, settings = {}) {
    if (!root || !this.listener) return null;
    const config = { ...DEFAULT_DRONE_AUDIO, ...settings };
    let source;
    try {
      source = new THREE.PositionalAudio(this.listener);
      source.setRefDistance?.(Math.max(0.01, Number(config.droneAudioRefDistance) || 2));
      source.setMaxDistance?.(Math.max(0.1, Number(config.droneAudioMaxDistance) || 15));
      source.setRolloffFactor?.(Math.max(0, Number(config.droneAudioRolloffFactor) || 1.5));
      source.setDistanceModel?.('exponential');
      if (source.panner) source.panner.panningModel = 'HRTF';
      root.add(source);
    } catch { return null; }

    const record = {
      root,
      source,
      config,
      position: new THREE.Vector3(),
      currentGain: 0,
      targetGain: 0,
      audible: false,
      playing: false,
      isInjured: settings.isInjured,
      isCaught: settings.isCaught,
    };
    this._droneSources.add(record);
    this._loadBuffer('robotLoop', robotLoop).then(buffer => {
      if (!buffer || !this._droneSources.has(record)) return;
      source.setBuffer(buffer);
      source.setLoop(true);
    });
    return record;
  }

  detachDroneAudio(record) {
    if (!record) return;
    this._droneSources.delete(record);
    try { record.source.stop(); } catch { /* already stopped */ }
    record.source.disconnect?.();
    record.source.removeFromParent?.();
  }

  _droneTargetGain(record, playerPosition, camera, activeCount) {
    const config = record.config;
    if (config.droneAudioEnabled === false || record.isInjured?.()) return 0;
    const caught = record.isCaught?.();
    if (caught && (!this.caughtAudioActive || this.caughtAudioFinishing)) return 0;
    const maxDistance = Math.max(0.1, Number(config.droneAudioMaxDistance) || 15);
    record.root.getWorldPosition(record.position);
    const distance = record.position.distanceTo(playerPosition);
    const hysteresis = 0.5;
    if (record.audible ? distance > maxDistance + hysteresis : distance <= maxDistance) record.audible = distance <= maxDistance;
    if (!record.audible) return 0;

    let directionGain = 1;
    if (config.droneAudioDirectionalAttenuationEnabled && camera) {
      camera.getWorldDirection(this._audioForward);
      this._audioTowardDrone.copy(record.position).sub(playerPosition).normalize();
      const dot = this._audioForward.dot(this._audioTowardDrone);
      const rear = Math.max(0, Math.min(1, Number(config.droneAudioRearVolumeMultiplier) || 0.7));
      directionGain = rear + (1 - rear) * ((dot + 1) * 0.5);
    }
    const mixGain = activeCount > 1 ? 1 / Math.sqrt(activeCount) : 1;
    const caughtMultiplier = caught ? this.caughtDroneAudioMultiplier : 1;
    return Math.max(0, Number(config.droneAudioVolume) || 0.6) * caughtMultiplier * directionGain * mixGain;
  }

  update(dt = 0, player = null, camera = this.listenerCamera) {
    const safeDt = Math.max(0, Number(dt) || 0);
    if (this.music && this._musicFadeRemaining > 0) {
      const amount = Math.min(1, safeDt / this._musicFadeRemaining);
      this._musicActualVolume = THREE.MathUtils.lerp(this._musicActualVolume, this._musicTargetVolume, amount);
      this._musicFadeRemaining = Math.max(0, this._musicFadeRemaining - safeDt);
      if (!this._musicFadeRemaining) this._musicActualVolume = this._musicTargetVolume;
      this.music.volume = this._musicActualVolume;
    }
    if (this.siren && this.sirenFadeRemaining > 0) {
      const amount = Math.min(1, safeDt / this.sirenFadeRemaining);
      this.sirenVolume = THREE.MathUtils.lerp(this.sirenVolume, this.sirenTargetVolume, amount);
      this.sirenFadeRemaining = Math.max(0, this.sirenFadeRemaining - safeDt);
      if (!this.sirenFadeRemaining) this.sirenVolume = this.sirenTargetVolume;
      this.siren.setVolume(this.sirenVolume);
    }
    const position = player?.position;
    if (!position) return;
    const candidates = [...this._droneSources].filter(record => (
      record.config.droneAudioEnabled !== false
      && !record.isInjured?.()
      && (!record.isCaught?.() || this.caughtAudioActive)
    ));
    const activeCount = candidates.filter(record => {
      record.root.getWorldPosition(record.position);
      return record.position.distanceTo(position) <= (Number(record.config.droneAudioMaxDistance) || 15);
    }).length;
    for (const record of this._droneSources) {
      const fade = Math.max(0.01, Number(record.config.droneAudioFadeDuration) || 0.25);
      record.targetGain = this._droneTargetGain(record, position, camera, activeCount);
      const amount = Math.min(1, safeDt / fade);
      record.currentGain = THREE.MathUtils.lerp(record.currentGain, record.targetGain, amount);
      if (!record.source.buffer) continue;
      if (record.targetGain > 0 && !record.source.isPlaying) {
        this.resume();
        try { record.source.play(); record.playing = true; } catch { /* autoplay or context unavailable */ }
      }
      record.source.setVolume(record.currentGain);
      if (record.targetGain <= 0 && record.currentGain < 0.001 && record.source.isPlaying) {
        record.source.pause();
        record.playing = false;
      }
    }
    this._updateNPCPositionalVoices(position);
    this._updateLoopingPositionalAudio(position, safeDt);
  }

  beginCaughtAudio(settings = {}) {
    if (this.caughtAudioActive) return;
    this.caughtAudioActive = true;
    this.caughtAudioFinishing = false;
    this.caughtMusicMultiplier = Math.max(0, Math.min(1, Number(settings.caughtMusicVolumeMultiplier) || 0.2));
    this.caughtSirenVolume = Math.max(0, Math.min(1, Number(settings.caughtSirenVolume) || 0.8));
    this.caughtDroneAudioMultiplier = Math.max(0, Math.min(1, Number(settings.caughtDroneAudioMultiplier) || 0));
    this.caughtAudioFadeDuration = Math.max(0.01, Number(settings.caughtAudioFadeDuration) || 0.3);
    this._musicTargetVolume = this._musicVolumeTarget();
    this._musicFadeRemaining = this.caughtAudioFadeDuration;
    this._startSiren();
  }

  _startSiren() {
    if (!this.listener) return;
    if (!this.siren) {
      try { this.siren = new THREE.Audio(this.listener); } catch { return; }
      this._loadBuffer('siren', sirenUrl).then(buffer => {
        if (!buffer || !this.siren || !this.caughtAudioActive || this.caughtAudioFinishing) return;
        this.siren.setBuffer(buffer);
        this.siren.setLoop(true);
        this.siren.setVolume(0);
        this.sirenTargetVolume = this.caughtSirenVolume;
        this.sirenFadeRemaining = this.caughtAudioFadeDuration;
        this.resume();
        try { this.siren.play(); } catch { /* autoplay or context unavailable */ }
      });
      return;
    }
    this.sirenTargetVolume = this.caughtSirenVolume;
    this.sirenFadeRemaining = this.caughtAudioFadeDuration;
    this.resume();
    if (!this.siren.isPlaying) try { this.siren.play(); } catch { /* autoplay or context unavailable */ }
  }

  finishCaughtAudio() {
    if (!this.caughtAudioActive) return 0;
    this.caughtAudioFinishing = true;
    this.sirenTargetVolume = 0;
    this.sirenFadeRemaining = this.caughtAudioFadeDuration;
    this._scheduleSirenFade(0, this.caughtAudioFadeDuration);
    if (this._sirenStopTimer) clearTimeout(this._sirenStopTimer);
    this._sirenStopTimer = setTimeout(() => {
      this.siren?.stop?.();
      this._sirenStopTimer = null;
    }, this.caughtAudioFadeDuration * 1000);
    return this.siren?.isPlaying ? this.caughtAudioFadeDuration : 0;
  }

  endCaughtAudio() {
    this.caughtAudioActive = false;
    this.caughtAudioFinishing = false;
    if (this._sirenStopTimer) clearTimeout(this._sirenStopTimer);
    this._sirenStopTimer = null;
    this.sirenTargetVolume = 0;
    this.sirenFadeRemaining = 0;
    this.sirenVolume = 0;
    this.siren?.setVolume?.(0);
    this.siren?.stop?.();
    this._musicTargetVolume = this.musicVolume;
    this._musicFadeRemaining = this.caughtAudioFadeDuration;
  }

  _scheduleSirenFade(target, duration) {
    const gain = this.siren?.gain?.gain;
    const context = this.listener?.context;
    if (!gain || !context) return;
    const now = context.currentTime;
    try {
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(this.sirenVolume, now);
      gain.linearRampToValueAtTime(target, now + Math.max(0.01, duration));
    } catch { /* WebAudio automation is optional in test/headless environments. */ }
  }

  stopSfx(name = null) {
    const sounds = name ? [this.sounds.get(name)] : this.sounds.values();
    for (const sound of sounds) {
      if (!sound) continue;
      sound.pause();
      sound.currentTime = 0;
    }
    if (name == null || name === 'charging') this.stopExplosionChargingVoices();
  }

  /** Stop effects and positional sources while preserving background music. */
  stopTransientAudio() {
    this.stopSfx();
    if (this._sirenStopTimer) clearTimeout(this._sirenStopTimer);
    this._sirenStopTimer = null;
    this.sirenTargetVolume = 0;
    this.sirenFadeRemaining = 0;
    this.sirenVolume = 0;
    this.siren?.setVolume?.(0);
    this.siren?.stop?.();
    for (const record of this._droneSources) {
      record.targetGain = 0;
      record.currentGain = 0;
      record.audible = false;
      record.source.setVolume(0);
      if (record.source.isPlaying) record.source.pause();
      record.playing = false;
    }
    this._npcSoundStates.clear();
    this._loopAudioRecords.clear();
    for (const pool of this._loopAudioPools.values()) for (const voice of pool) {
      if (voice.source.isPlaying) try { voice.source.stop(); } catch {}
      voice.source.removeFromParent?.();
      voice.record = null; voice.gain = 0; voice.pausedByGameplay = false;
    }
    this._loopAudioSelection.clear();
    for (const voice of this._npcSoundVoices) {
      voice.state = null;
      if (voice.source.isPlaying) {
        try { voice.source.stop(); } catch { /* the one-shot may have ended this frame */ }
      }
      voice.source.removeFromParent?.();
    }
  }
}
