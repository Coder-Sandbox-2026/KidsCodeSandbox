import { CREATE_LEVEL_CHOICES, selectedStage } from './engine/stageSelection.js';
import { createChallengeValidator } from './challenges/challengeValidation.js';
import { CHALLENGE_LEVEL_CONFIG } from './challenges/challengeLevelConfig.js';
import { selectChallengeLevel } from './challenges/challengeSelection.js';
/**
 * main.js – Application entry point. Wires together the editor, engine,
 * API, and UI controls.
 */
import { EditorManager } from './editor/EditorManager.js';
import { GameEngine } from './engine/GameEngine.js';
import { GameAPI } from './api/GameAPI.js';
import { formatFriendlyError } from './editor/ErrorHandler.js';
import { appSettings } from './settings/appSettings.js';
import { mountSettingsPanel } from './settings/SettingsPanel.js';
import { mountChallengeUI } from './challenges/ChallengeUI.js';
import { mountSuccessUI } from './challenges/SuccessUI.js';
import { MobileControls } from './ui/MobileControls.js';
import { LoopLimitError } from './engine/loopGuard.js';
import { isAccessibleLevel } from './config/levelAccess.js';
import { PlayerCaughtSequence } from './engine/PlayerCaughtSequence.js';

// ===== Application State =====
const AppState = {
  mode: 'create', // 'create' | 'challenge'
  gameType: 'first-person',
  level: 1,
  challengeLevel: 1,

  setMode(mode) {
    this.mode = mode;
    const btn = document.getElementById('btn-mode');
    if (btn) {
      btn.textContent = `${mode.charAt(0).toUpperCase() + mode.slice(1)} ▾`;
      btn.title = `${mode} — ${mode === 'create' ? 'build your own game' : 'complete a pre-built game'}`;
    }
    // Game type and Create level selectors are visible only in Create mode.
    const gameTypeDropdown = document.getElementById('game-type-dropdown');
    if (gameTypeDropdown) gameTypeDropdown.style.display = mode === 'create' ? '' : 'none';
    const levelDropdown = document.getElementById('level-dropdown');
    if (levelDropdown) levelDropdown.style.display = mode === 'create' ? '' : 'none';

    // Challenge controls hidden by default via CSS; show during challenge mode
    document.getElementById('challenge-controls').classList.toggle('hidden', mode !== 'challenge');
  },

  setGameType(type) {
    this.gameType = type;
    const btn = document.getElementById('btn-game-type');
    if (type === 'first-person') btn.textContent = 'First Person ▾';
    // Future: add other game types
    document.querySelectorAll('#game-type-menu button').forEach(b => b.classList.toggle('active', b.dataset.gameType === type));
  },

  setLevel(level) {
    this.level = isAccessibleLevel(level) ? level : 1;
    level = this.level;
    const btn = document.getElementById('btn-level');
    btn.textContent = level === 16 ? 'Drone Test ▾' : `Level ${level} ▾`;
    document.querySelectorAll('#level-menu button').forEach(b => b.classList.toggle('active', parseInt(b.dataset.level) === level));
  },

  setChallengeLevel(level) {
    this.challengeLevel = isAccessibleLevel(level) ? level : 1;
    level = this.challengeLevel;
    document.getElementById('btn-challenge-level').textContent = `Challenge Level ${level} ▾`;
    document.querySelectorAll('#challenge-level-menu button').forEach(b => b.classList.toggle('active', Number(b.dataset.challengeLevel) === level));
  },
};

AppState.setMode('create');
AppState.setGameType('first-person');
AppState.setLevel(1);

// ===== Shared Dropdown Helper =====
const TOOLBAR_DROPDOWN_IDS = ['mode-menu', 'game-type-menu', 'level-menu', 'challenge-level-menu', 'music-menu'];

let _openDropdownMenu = null; // tracks which menu is currently open (null = none)

function closeAllToolbarDropdowns(exceptId = null) {
  TOOLBAR_DROPDOWN_IDS.forEach(id => {
    if (id !== exceptId) {
      const m = document.getElementById(id);
      if (m && !m.classList.contains('hidden')) {
        m.classList.add('hidden');
        if (id === 'music-menu') document.dispatchEvent(new Event('music-menu-closed'));
      }
    }
  });
}

// ===== Mode Navigation =====
const modeMenu = document.getElementById('mode-menu');
document.getElementById('btn-mode').addEventListener('click', (e) => {
  e.stopPropagation();
  const isOpening = !modeMenu.classList.contains('hidden');
  closeAllToolbarDropdowns(isOpening ? null : 'mode-menu');
  if (!isOpening) _openDropdownMenu = modeMenu;
  else _openDropdownMenu = null;
  modeMenu.classList.toggle('hidden');
});

// Mode option selection — click on a button inside the mode menu
modeMenu.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-mode]');
  if (!btn) return;
  AppState.setMode(btn.dataset.mode);
  modeMenu.classList.add('hidden');
});

// Game type dropdown
const gameTypeBtn = document.getElementById('btn-game-type');
const gameTypeMenu = document.getElementById('game-type-menu');
gameTypeBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  const isOpening = !gameTypeMenu.classList.contains('hidden');
  closeAllToolbarDropdowns(isOpening ? null : 'game-type-menu');
  if (!isOpening) _openDropdownMenu = gameTypeMenu;
  else _openDropdownMenu = null;
  gameTypeMenu.classList.toggle('hidden');
});

// Level dropdown
const levelBtn = document.getElementById('btn-level');
const levelMenu = document.getElementById('level-menu');
levelMenu.replaceChildren(...CREATE_LEVEL_CHOICES.map(({ level, label }) => {
  const button = document.createElement('button');
  button.dataset.level = level;
  button.textContent = label;
  button.classList.toggle('active', level === AppState.level);
  return button;
}));
levelBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  const isOpening = !levelMenu.classList.contains('hidden');
  closeAllToolbarDropdowns(isOpening ? null : 'level-menu');
  if (!isOpening) _openDropdownMenu = levelMenu;
  else _openDropdownMenu = null;
  levelMenu.classList.toggle('hidden');
});

const challengeLevelMenu = document.getElementById('challenge-level-menu');
challengeLevelMenu.querySelectorAll('[data-challenge-level]').forEach(button => {
  button.hidden = !isAccessibleLevel(Number(button.dataset.challengeLevel));
});
document.getElementById('btn-challenge-level').addEventListener('click', (e) => {
  e.stopPropagation();
  const isOpening = challengeLevelMenu.classList.contains('hidden');
  closeAllToolbarDropdowns(isOpening ? 'challenge-level-menu' : null);
  _openDropdownMenu = isOpening ? challengeLevelMenu : null;
  challengeLevelMenu.classList.toggle('hidden', !isOpening);
});

// Outside-click: close all open dropdown menus (but not the one being opened by its button)
document.addEventListener('click', (e) => {
  if (_openDropdownMenu && !_openDropdownMenu.contains(e.target)) {
    const wasMusicMenu = _openDropdownMenu.id === 'music-menu';
    _openDropdownMenu.classList.add('hidden');
    _openDropdownMenu = null;
    if (wasMusicMenu) document.dispatchEvent(new Event('music-menu-closed'));
  }
});

// Challenge mode controls
const challengeRunBtn = document.getElementById('btn-challenge-run');
const challengeStopBtn = document.getElementById('btn-challenge-stop');
const challengeResetBtn = document.getElementById('btn-challenge-reset');

// ===== Bootstrap =====
(async function main() {
  // DOM refs
  const editorContainer = document.getElementById('editor-container');
  const gameContainer = document.getElementById('game-container');
  gameContainer.tabIndex = -1;
  const hudOverlay = document.getElementById('hud-overlay');
  const playOverlay = document.getElementById('play-overlay');
  const consolePanel = document.getElementById('console-panel');
  const consoleOutput = document.getElementById('console-output');

  // ---- Console helpers ----
  function logToConsole(text, type = 'info') {
    const line = document.createElement('div');
    line.className = `console-line ${type}`;
    line.textContent = text;
    consoleOutput.appendChild(line);
    consoleOutput.scrollTop = consoleOutput.scrollHeight;
  }

  // ---- Editor ----
  const editor = new EditorManager(editorContainer, {
    getPlayerPosition: () => engine.findPlayer()?.position,
    getDroneSpawnPosition: () => engine.studentDrones?.getCameraSpawnPosition?.(),
  });

  // ---- Engine ----
  const engine = new GameEngine(gameContainer, { fpsDebug: true });
  const musicButton = document.getElementById('btn-music');
  const musicMenu = document.getElementById('music-menu');
  const musicTrack = document.getElementById('music-track');
  const musicPreview = document.getElementById('music-preview');
  const musicMute = document.getElementById('music-mute');
  const preferredMusic = appSettings.get('backgroundMusic');
  musicTrack.replaceChildren(...[
    new Option('Automatic (level default)', 'auto'),
    ...Object.keys(engine.audio.tracks).sort().map(name => new Option(name, name)),
  ]);
  musicTrack.value = engine.audio.tracks[preferredMusic] ? preferredMusic : 'auto';
  engine.audio.preferredMusic = musicTrack.value === 'auto' ? null : musicTrack.value;
  musicMute.checked = appSettings.get('muteBackgroundMusic') === 'on';
  engine.audio.setMusicMuted(musicMute.checked);
  appSettings.subscribe((values, key) => {
    if (key === 'backgroundMusic') {
      const name = engine.audio.tracks[values.backgroundMusic] ? values.backgroundMusic : null;
      engine.audio.setPreferredMusic(name);
      if (!name) engine.audio.playMusicForLevel(engine.levelId);
      musicTrack.value = name || 'auto';
      musicPreview.textContent = 'Preview Track';
    }
    if (key === 'muteBackgroundMusic') {
      musicMute.checked = values.muteBackgroundMusic === 'on';
      engine.audio.setMusicMuted(musicMute.checked);
    }
  });
  musicButton.addEventListener('click', event => {
    event.stopPropagation();
    const opening = musicMenu.classList.contains('hidden');
    closeAllToolbarDropdowns(opening ? 'music-menu' : null);
    musicMenu.classList.toggle('hidden', !opening);
    musicButton.setAttribute('aria-expanded', String(opening));
    _openDropdownMenu = opening ? musicMenu : null;
  });
  musicTrack.addEventListener('change', () => appSettings.set('backgroundMusic', musicTrack.value));
  musicMute.addEventListener('change', () => appSettings.set('muteBackgroundMusic', musicMute.checked ? 'on' : 'off'));
  musicPreview.addEventListener('click', event => {
    event.stopPropagation();
    if (engine.audio._musicPreview) {
      engine.audio.stopMusicPreview(true);
      musicPreview.textContent = 'Preview Track';
    } else if (engine.audio.previewMusic(musicTrack.value === 'auto'
      ? (engine.audio.musicName || 'Track01') : musicTrack.value)) musicPreview.textContent = 'Stop Preview';
  });
  musicMenu.addEventListener('keydown', event => event.stopPropagation());
  document.addEventListener('music-menu-closed', () => {
    musicButton.setAttribute('aria-expanded', 'false');
    if (engine.audio.stopMusicPreview(true)) musicPreview.textContent = 'Preview Track';
  });
  await engine.init();
  // Developer-only ThunderBolt budget controls; intentionally absent from GameAPI/editor completions.
  window.getVFXBudgetStatus = () => engine.vfx?.getVFXBudgetStatus?.() ?? null;
  window.setVFXAdaptiveQualityEnabled = (enabled) => engine.vfx?.setAdaptiveQualityEnabled?.(enabled) ?? false;
  window.setVFXQualityOverride = (tier) => engine.vfx?.setQualityOverride?.(tier) ?? null;
  window.setTornadoPhysicsDiagnosticsEnabled = (enabled = true) => engine.vfx?.setTornadoPhysicsDiagnosticsEnabled?.(enabled) ?? false;
  window.getTornadoPhysicsDiagnostics = () => engine.vfx?.getTornadoPhysicsDiagnostics?.() ?? null;
  window.setNPCNavigationDebug = enabled => engine.npcNavigationDiagnostics.setEnabled(enabled);
  window.getNPCNavigationDiagnostics = () => ({ enabled: engine.npcNavigationDiagnostics.enabled,
    horses: engine.studentHorses?.getDiagnostics?.() ?? null,
    drones: engine.studentDrones?.getDiagnostics?.() ?? null,
    monitored: engine.npcNavigationDiagnostics.snapshot([['horse', engine.studentHorses], ['drone', engine.studentDrones]]) });
  window.getNPCStallHistory = () => engine.npcNavigationDiagnostics.getHistory();
  if (import.meta.env.DEV) {
    window.getStudentHorseDiagnostics = () => engine.studentHorses?.getDiagnostics?.() ?? null;
    window.setStudentHorseColliderVisualization = enabled => engine.studentHorses?.setColliderVisualization?.(enabled) ?? false;
    window.setStudentHorseDestination = (id, x, y, z) => engine.studentHorses?.setDestination?.(id, [x, y, z]) ?? null;
    if (new URLSearchParams(window.location.search).get('horseNPCDebug') === '1') {
      engine.studentHorses?.setColliderVisualization(true);
    }
  }
  window.toggleNavMeshDebug = () => {
    const navigation = engine.level?.navigation;
    if (!navigation) return false;
    navigation.setDebugEnabled(!navigation.debugRoot);
    return Boolean(navigation.debugRoot);
  };
  window.setNavMeshDebugVisible = (visible) => {
    const navigation = engine.level?.navigation;
    if (!navigation) return false;
    navigation.setDebugEnabled(Boolean(visible));
    return Boolean(navigation.debugRoot);
  };
  window.setNavMeshDropLinksVisible = (visible) => {
    const navigation = engine.level?.navigation;
    if (!navigation) return false;
    return navigation.setDropLinksDebugEnabled(Boolean(visible));
  };
  window.getNavMeshDiagnostics = () => {
    const level = engine.level;
    const navigation = level?.navigation;
    const manager = navigation?.getDiagnostics?.() ?? {};
    const generated = level?.navigationStats;
    return {
      currentLevel: engine.levelId,
      source: generated?.source ?? (navigation ? 'imported' : null),
      registered: Boolean(manager.registered),
      debugVisible: Boolean(manager.debugVisible),
      dropLinkDebugVisible: Boolean(manager.dropLinkDebugVisible),
      dropLinkGenerationEnabled: Boolean(manager.dropLinkGenerationEnabled),
      generatedDropLinkCount: manager.generatedDropLinkCount ?? generated?.dropLinkCount ?? 0,
      validDropLinkCount: manager.validDropLinkCount ?? generated?.dropLinkCount ?? 0,
      rejectedDropLinkCount: manager.rejectedDropLinkCount ?? generated?.dropLinkRejectedCount ?? 0,
      dropLinkCandidateCount: manager.dropLinkCandidateCount ?? generated?.dropLinkCandidateCount ?? 0,
      dropLinkStatsByCategory: manager.dropLinkStatsByCategory ?? generated?.dropLinkStatsByCategory ?? {},
      maxDropHeight: manager.maxDropHeight ?? generated?.maxDropHeight ?? null,
      dropLinks: manager.dropLinks ?? [],
      vertexCount: manager.vertexCount ?? 0,
      triangleCount: manager.triangleCount ?? 0,
      connectedComponentCount: manager.connectedComponentCount ?? null,
      totalWalkableSurfaceArea: generated?.surfaceArea ?? manager.surfaceArea ?? 0,
      obstacleCutoutCount: generated?.obstacleCutoutCount ?? null,
      groundSurfaceCount: generated?.groundSurfaceCount ?? null,
      elevatedSurfaceCount: generated?.elevatedSurfaceCount ?? null,
      staircaseConnectionCount: generated?.staircaseConnectionCount ?? null,
      clearances: generated ? level.navigationClearances : null,
      generationTimeMs: generated?.generationTimeMs ?? null,
      validationWarnings: generated?.warnings ?? [],
    };
  };
  window.getWaypointDiagnostics = () => engine.waypointManager?.getDiagnostics?.() ?? {
    activeWaypointSystemCount: 0,
    totalWaypointCount: 0,
    activeNavMeshSource: null,
  };
  window.getStudentDroneDiagnostics = () => engine.studentDrones?.getDiagnostics?.() ?? {
    count: 0, pending: 0, limit: 10, drones: [],
  };
  if (new URLSearchParams(window.location.search).get('vfxDebug') === '1') {
    engine.vfx?.setVfxDebugEnabled?.(true);
    const overlay = document.createElement('div');
    overlay.id = 'vfx-debug-overlay';
    Object.assign(overlay.style, {
      position: 'fixed', right: '8px', top: '52px', zIndex: '2147483647',
      maxWidth: 'min(560px, 48vw)', maxHeight: '48vh', overflow: 'hidden',
      padding: '6px', background: 'rgba(8, 12, 22, 0.88)', color: '#d8f2ff',
      font: '11px/1.3 ui-monospace, monospace', pointerEvents: 'none',
      border: '1px solid #65b9db', borderRadius: '4px',
    });
    const copyButton = document.createElement('button');
    copyButton.type = 'button';
    copyButton.textContent = 'Copy log';
    copyButton.setAttribute('aria-label', 'Copy VFX diagnostic log');
    Object.assign(copyButton.style, { pointerEvents: 'auto', marginBottom: '4px', font: 'inherit', cursor: 'pointer' });
    const output = document.createElement('pre');
    output.setAttribute('aria-live', 'off');
    Object.assign(output.style, { maxHeight: '44vh', overflow: 'hidden', margin: '0', whiteSpace: 'pre-wrap', userSelect: 'text' });
    const isolation = document.createElement('select');
    isolation.setAttribute('aria-label', 'Replacement Explosion visual isolation');
    isolation.title = 'Temporary replacement Explosion visual isolation test';
    Object.assign(isolation.style, { pointerEvents: 'auto', marginLeft: '6px', font: 'inherit', maxWidth: '220px' });
    for (const [value, label] of [['', 'Isolation: off'], ['untexturedEmbers', 'Embers without texture'], ['opaqueBasicMaterial', 'Bright opaque material'], ['disableDepthTest', 'Disable depth test'], ['normalBlending', 'Normal blending'], ['rootSphere', 'Bright root sphere']]) {
      const option = document.createElement('option'); option.value = value; option.textContent = label; isolation.appendChild(option);
    }
    isolation.addEventListener('pointerdown', (event) => event.stopPropagation());
    isolation.addEventListener('change', () => engine.vfx?.setVfxDiagnosticIsolation?.(isolation.value || null));
    overlay.append(copyButton, isolation, output);
    const copyVfxLog = async () => {
      try {
        const snapshot = engine.vfx?.getVfxDebugSnapshot?.();
        if (!snapshot) throw new Error('VFX diagnostics are unavailable.');
        await navigator.clipboard.writeText(JSON.stringify(snapshot, null, 2));
        copyButton.textContent = 'Copied';
      } catch {
        copyButton.textContent = 'Copy failed';
      }
      window.setTimeout(() => { copyButton.textContent = 'Copy log'; }, 1400);
    };
    copyButton.addEventListener('pointerdown', (event) => event.stopPropagation());
    copyButton.addEventListener('click', async (event) => {
      event.stopPropagation();
      await copyVfxLog();
    });
    document.addEventListener('keydown', (event) => {
      const target = event.target;
      if (event.code !== 'KeyC' || event.repeat || event.ctrlKey || event.metaKey || event.altKey
        || target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName || '')
        || target?.closest?.('.monaco-editor, [contenteditable="true"]')) return;
      void copyVfxLog();
    });
    document.body.appendChild(overlay);
    const renderVfxDebug = () => {
      const snapshot = engine.vfx?.getVfxDebugSnapshot?.();
      if (!snapshot) return;
      const rows = snapshot.instances.map((item) =>
        `${item.gameplayId}/${item.visualId} ${item.phase} t=${Number(item.gameplayElapsed).toFixed(2)}/${Number(item.visualElapsed).toFixed(2)} attached=${item.attached} visible=${item.rootVisible} core=${item.coreVisible}:${Number(item.coreScale).toExponential(1)} opacity=${Number(item.coreOpacity).toFixed(2)} embers=${item.activeEmbers} updates=${item.updates} pos=${item.worldPosition.map((n) => n.toFixed(1)).join(',')} geom=${item.geometryCount} mat=${item.materialCount}/${item.materialValid} billboards=${item.emberRendererVisible}:${item.emberRendererCount}`,
      );
      output.textContent = [
        `VFX DEBUG | ${snapshot.currentQualityTier}`,
        `game ${snapshot.activeGameplayEffectCount}/${snapshot.maximumGameplayCapacity} visuals ${snapshot.activeVisualEffectCount}/${snapshot.maximumVisualEffectCount} budget ${snapshot.visualBudgetUsed}/${snapshot.maximumVisualBudget}`,
        `charging ${snapshot.activeChargingExplosionVisualCount} detonation ${snapshot.activeDetonationExplosionVisualCount} only ${snapshot.gameplayOnlyExplosionCount} evictions ${snapshot.visualEvictionCount}`,
        `pending ${snapshot.pendingVisualInitializationCount} failures ${snapshot.visualInitializationFailures} attached ${snapshot.chargingVisualSceneAttachmentCount} updated ${snapshot.chargingVisualsReceivingUpdates} visible cores ${snapshot.chargingVisualsWithVisibleCores} embers ${snapshot.activeConvergenceEmbers}`,
        ...rows.slice(0, 10),
        `RECENT EVENTS (newest last)`,
        ...snapshot.events.slice(-8).map((event) => `${event.timestamp.slice(11, 23)} ${event.event} ${event.gameplayId || '-'} ${event.visualId || '-'} ${event.detail || ''}`),
      ].join('\n');
    };
    renderVfxDebug();
    window.setInterval(renderVfxDebug, 250);
    window.getVFXDiagnosticSnapshot = () => engine.vfx?.getVfxDebugSnapshot?.() ?? null;
    window.getVFXDiagnosticHistory = () => [...(engine.vfx?._vfxDebugHistory ?? [])];
    window.getVFXDiagnosticComparison = () => engine.vfx?.getVFXDiagnosticComparison?.() ?? null;
    window.getVFXDiagnosticSummary = () => engine.vfx?.getVFXDiagnosticSummary?.() ?? null;
    window.setVFXDiagnosticIsolation = (mode) => engine.vfx?.setVfxDiagnosticIsolation?.(mode ?? null) ?? false;
  }
  const caughtSequence = new PlayerCaughtSequence({
    engine,
    host: document.getElementById('viewport-pane'),
    restart: () => resetGame(),
  });
  engine.caughtSequence = caughtSequence;
  engine.loadLevel(selectedStage(AppState).levelId);

  // ---- API ----
  const api = new GameAPI(engine, hudOverlay, logToConsole, () => {
    consoleOutput.innerHTML = '';
  });
  // Internal systems such as DroneA use the same on-screen HUD as student
  // print(), without exposing the GameAPI instance to level code.
  engine.onScreenPrint = (text, opts) => api.hud.print(text, opts);

  if (engine.modelLoadError) {
    logToConsole('⚠️ A 3D model did not load: ' + engine.modelLoadError.message, 'error');
  }

  let successUI = null;
  let mobileControls = null;
  function updateMusicVolume() {
    const playing = engine.running && document.hasFocus()
      && document.pointerLockElement === gameContainer
      && !editorContainer.contains(document.activeElement);
    engine.audio.setMusicVolume(playing ? 0.5 : 0.2);
  }
  window.addEventListener('blur', () => engine.audio.setMusicVolume(0.2));
  window.addEventListener('focus', updateMusicVolume);
  document.addEventListener('focusin', updateMusicVolume);
  function stopGame({ preserveSuccess = false, stopMusic = false } = {}) {
    caughtSequence.cancel({ restorePlayer: false });
    if (!preserveSuccess) successUI?.cancel();
    currentChallengeRun = null;
    engine.audio.stopTransientAudio?.();
    const wasRunning = engine.running;
    if (stopMusic) engine.audio.stopMusic();
    engine.stop();
    mobileControls?.setSessionActive(false);
    updateMusicVolume();
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
    playOverlay.classList.remove('hidden');
    if (wasRunning) logToConsole('⏹ Stopped. Press ▶ Run or click the viewport to play.', 'warn');
  }

  function pauseGame() {
    engine.pause();
    mobileControls?.setSessionActive(false);
    updateMusicVolume();
  }

  // ---- Pointer lock ----
  // Clicking the play overlay OR the game container requests pointer lock
  const requestLock = () => {
    if (caughtSequence.isActive()) return;
    gameContainer.focus({ preventScroll: true });
    engine.audio.playMusicForLevel(engine.levelId);
    engine.audio.resume?.();
    engine.resume();
    updateMusicVolume();
    if (mobileControls?.supported) {
      playOverlay.classList.add('hidden');
      mobileControls.setSessionActive(true);
    } else if (!document.pointerLockElement) {
      gameContainer.requestPointerLock();
    }
  };
  playOverlay.addEventListener('click', requestLock);
  gameContainer.addEventListener('click', requestLock);

  document.addEventListener('pointerlockchange', () => {
    if (caughtSequence.isActive()) return;
    const locked = !!document.pointerLockElement;
    const viewportPane = document.getElementById('viewport-pane');
    const waterDebugPointerFree = document.fullscreenElement === viewportPane
      && viewportPane?.dataset.waterDebugPointerFree === 'true';
    updateMusicVolume();
    playOverlay.classList.toggle('hidden', locked || waterDebugPointerFree);
    if (!locked && !waterDebugPointerFree) {
      pauseGame();
    }
  });

  const escapeGameplay = () => {
    if (document.pointerLockElement) document.exitPointerLock();
    else pauseGame();
  };

  // ---- Code execution ----
  let currentChallengeRun = null;
  let challengeStar = null;
  const selectedLevelId = () => selectedStage(AppState).levelId;
  async function runCode() {
    caughtSequence.cancel({ restorePlayer: false });
    successUI?.cancel();
    // Select the environment before creating a run: switching invalidates runs.
    engine.loadLevel(selectedLevelId());
    engine.audio.playMusicForLevel(engine.levelId);
    // Clean up previous run
    const run = engine.beginStudentRun();
    challengeStar = null;
    currentChallengeRun = AppState.mode === 'challenge' ? run : null;
    challengeUI.setComplete(false);
    api.reset();
    consoleOutput.innerHTML = '';
    editor._clearDecorations();

    engine.resume();
    updateMusicVolume();

    const code = editor.getCode();
    const challenge = challengeUI.currentChallenge;
    const validChallenge = () => run.active && currentChallengeRun === run
      && AppState.mode === 'challenge' && challengeUI.currentChallenge === challenge;
    const validator = currentChallengeRun === run ? createChallengeValidator(challenge, code, {
      isCurrent: validChallenge,
      onComplete: () => {
        challengeUI.setComplete(true);
        try {
          challengeStar = api.models.createGoldStar(CHALLENGE_LEVEL_CONFIG[AppState.challengeLevel].goldStar);
        } catch (error) {
          logToConsole('Could not place the challenge Gold Star: ' + error.message, 'error');
        }
      },
    }) : null;
    const scope = api.buildScope(run, currentChallengeRun === run ? {
      onCall: validator.observe,
    } : undefined);

    await run.execute(code, scope, {
      success: () => {
        validator?.succeeded();
        logToConsole('✅ Code is running!', 'info');
      },
      error: (err) => {
        if (err instanceof LoopLimitError) {
          logToConsole('⚠ Loop stopped: Your code repeated too many times. Check that your loop has a stopping condition.', 'warn');
          return;
        }
        const { friendly, line } = formatFriendlyError(err, code);
        logToConsole(friendly, 'error');
        editor.highlightError(line);
      },
    });
    if (validChallenge() && !validator.complete) challengeUI.setComplete(false, true);
  }

  // ---- Toolbar buttons ----
  const challengeUI = mountChallengeUI({
    viewport: document.getElementById('viewport-pane'),
    editor,
    runCode,
    getChallengeId: () => AppState.challengeLevel,
    onAdvance: selectChallenge,
  });
  function resetGame({ runStudentCode = true } = {}) {
    caughtSequence.cancel({ restorePlayer: false });
    successUI?.cancel();
    challengeUI.close();
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
    playOverlay.classList.remove('hidden');
    currentChallengeRun = null;
    challengeStar = null;
    engine.reset(selectedLevelId());
    if (runStudentCode) return runCode();
    api.reset();
    consoleOutput.innerHTML = '';
    editor._clearDecorations();
    challengeUI.setComplete(false);
  }
  successUI = mountSuccessUI({
    stop: () => stopGame({ preserveSuccess: true }),
    reset: resetGame,
    challengeUI,
    isChallenge: () => AppState.mode === 'challenge',
  });
  mobileControls = new MobileControls({
    host: document.getElementById('viewport-pane'),
    getInput: () => engine.findPlayer()?.input,
    isGameActive: () => engine.running,
    escapeAction: escapeGameplay,
    primaryAction: () => {
      api.shapes.createCube({
        color: 'red', physics: true, mass: 0, bounciness: 0.75,
      });
    },
    secondaryAction: () => {
      void engine.vfx?.playEmberExplosion({ radius: 10 });
    },
  });
  engine.onGoldStarCollected = star => {
    if (!selectedStage(AppState).challenge || star !== challengeStar) return;
    void successUI.collect();
  };

  function runAction() {
    successUI.cancel();
    engine.loadLevel(selectedLevelId());
    engine.audio.playMusicForLevel(engine.levelId);
    if (AppState.mode === 'challenge') {
      stopGame();
      challengeUI.show();
    }
    else runCode();
  }
  document.getElementById('btn-run').addEventListener('click', runAction);
  modeMenu.addEventListener('click', (event) => {
    if (event.target.closest('[data-mode]')) {
      successUI.cancel();
      currentChallengeRun = null;
      challengeStar?.destroy();
      challengeStar = null;
      challengeUI.setComplete(false);
      challengeUI.close();
      resetGame({ runStudentCode: false });
      stopGame();
    }
  });

  challengeLevelMenu.addEventListener('click', (event) => {
    const button = event.target.closest('[data-challenge-level]');
    if (!button) return;
    const level = Number(button.dataset.challengeLevel);
    if (!isAccessibleLevel(level) || !Object.hasOwn(CHALLENGE_LEVEL_CONFIG, level)) return;
    challengeLevelMenu.classList.add('hidden');
    _openDropdownMenu = null;
    selectChallenge(level);
  });

  function selectChallenge(level) {
    return selectChallengeLevel(level, {
      setLevel: level => AppState.setChallengeLevel(level),
      reset: () => resetGame({ runStudentCode: false }),
      stop: stopGame,
      show: () => challengeUI.show(),
    });
  }

  document.getElementById('btn-stop').addEventListener('click', () => stopGame({ stopMusic: true }));
  document.getElementById('btn-reset').addEventListener('click', resetGame);

  levelMenu.addEventListener('click', event => {
    const button = event.target.closest('[data-level]');
    if (!button || AppState.mode !== 'create') return;
    const level = Number(button.dataset.level);
    if (!isAccessibleLevel(level) || !CREATE_LEVEL_CHOICES.some(choice => choice.level === level)) return;
    AppState.setLevel(level);
    levelMenu.classList.add('hidden');
    _openDropdownMenu = null;
    resetGame({ runStudentCode: false });
    stopGame();
  });

  document.getElementById('btn-save').addEventListener('click', () => {
    editor.save();
    logToConsole('💾 Code saved!', 'info');
  });

  // ---- Console toggle ----
  document.getElementById('btn-console').addEventListener('click', () => {
    consolePanel.classList.toggle('hidden');
  });

  document.getElementById('console-clear').addEventListener('click', () => {
    consoleOutput.innerHTML = '';
  });

  // ---- Fullscreen viewport ----
  document.getElementById('btn-fs').addEventListener('click', () => {
    const vp = document.getElementById('viewport-pane');
    if (!document.fullscreenElement) {
      vp.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  });

  // ---- Challenge mode controls ----
  challengeRunBtn?.addEventListener('click', runAction);
  challengeStopBtn?.addEventListener('click', () => stopGame({ stopMusic: true }));
  challengeResetBtn?.addEventListener('click', resetGame);

  // ---- Resize handle ----
  const resizeHandle = document.getElementById('resize-handle');
  let resizing = false;
  resizeHandle.addEventListener('mousedown', (e) => {
    resizing = true;
    e.preventDefault();
  });
  document.addEventListener('mousemove', (e) => {
    if (!resizing) return;
    const editorPane = document.getElementById('editor-pane');
    const newWidth = Math.max(200, Math.min(window.innerWidth - 200, e.clientX));
    editorPane.style.width = newWidth + 'px';
  });
  document.addEventListener('mouseup', () => { resizing = false; });

  // Show console by default
  consolePanel.classList.remove('hidden');

  mountSettingsPanel(appSettings);

  logToConsole('🎮 Kids Code 3D ready! Press ▶ Run to start.', 'info');
})();
