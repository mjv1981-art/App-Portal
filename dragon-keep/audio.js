'use strict';

const battleAudio = (() => {
  const storageKey = 'dragon-keep.audio.v1';
  const defaults = { music: 65, effects: 80, muted: false };
  const cueNames = [
    'ui-select', 'wave-start', 'tower-place', 'tower-upgrade', 'enemy-defeat', 'victory', 'defeat',
    'ballista-shot', 'ballista-impact', 'frost-pulse', 'lightning', 'magic-switch', 'keep-hit'
  ];
  const voiceLimit = 3;
  const settings = document.querySelector('.battle-sound');
  const enable = document.getElementById('enable-audio');
  const master = document.getElementById('audio-mute');
  const musicControl = document.getElementById('battle-music');
  const effectsControl = document.getElementById('battle-effects');
  const channels = new Map();
  const lastPlayed = new Map();
  const priming = new Set();
  const routed = new WeakSet();
  const preferences = readSettings();
  let context;
  let musicGain;
  let effectsGain;
  let music;
  let musicName;
  let phase = 'campaign';
  let unlocked = false;
  let suspended = false;

  function validVolume(value, fallback) {
    return Number.isFinite(value) ? Math.round(Math.max(0, Math.min(100, value))) : fallback;
  }

  function readSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (saved) {
        return {
          music: validVolume(saved.music, defaults.music),
          effects: validVolume(saved.effects, defaults.effects),
          muted: saved.muted === true
        };
      }
    } catch {}
    return { ...defaults };
  }

  function saveSettings() {
    try { localStorage.setItem(storageKey, JSON.stringify(preferences)); } catch {}
  }

  function updateControls() {
    enable.hidden = unlocked;
    master.checked = preferences.muted;
    musicControl.value = preferences.music;
    effectsControl.value = preferences.effects;
    document.getElementById('music-value').value = `${preferences.music}%`;
    document.getElementById('effects-value').value = `${preferences.effects}%`;
  }

  function media(name) {
    const player = new Audio();
    player.preload = 'auto';
    player.src = `assets/audio/${name}.wav`;
    return player;
  }

  function startMixer() {
    const Context = window.AudioContext || window.webkitAudioContext;
    // File URLs play through native elements because media-source routing can reject local origins.
    if (!Context || !/^https?:$/.test(location.protocol)) return;
    try {
      context = new Context();
      musicGain = context.createGain();
      effectsGain = context.createGain();
      musicGain.connect(context.destination);
      effectsGain.connect(context.destination);
      resumeMixer();
    } catch {
      context = undefined;
      musicGain = undefined;
      effectsGain = undefined;
    }
  }

  function resumeMixer() {
    if (context && context.state !== 'running') void context.resume().catch(() => {});
  }

  function route(player, bus) {
    if (!context) return;
    try {
      context.createMediaElementSource(player).connect(bus);
      routed.add(player);
      player.volume = 1;
    } catch {}
  }

  function syncMusic() {
    const wanted = phase === 'battle' ? 'battle-loop' : phase === 'result' ? null : 'campaign-loop';
    const gain = .63 * preferences.music / 100;
    if (musicGain) musicGain.gain.value = preferences.muted ? 0 : gain;
    if (!unlocked || !wanted || preferences.muted || !preferences.music || suspended || document.hidden) {
      music?.pause();
      return;
    }
    resumeMixer();
    if (!music) {
      music = media(wanted);
      music.loop = true;
      musicName = wanted;
      route(music, musicGain);
    } else if (wanted !== musicName) {
      music.src = `assets/audio/${wanted}.wav`;
      musicName = wanted;
    }
    if (!routed.has(music)) music.volume = gain;
    if (music.paused) void music.play().catch(() => {});
  }

  function stopCues() {
    for (const player of channels.values()) {
      player.pause();
      player.currentTime = 0;
    }
    lastPlayed.clear();
  }

  function updateEffectsGain() {
    const muted = preferences.muted || !preferences.effects;
    const gain = .55 * preferences.effects / 100;
    if (effectsGain) effectsGain.gain.value = muted ? 0 : gain;
    for (const player of channels.values()) {
      if (!routed.has(player)) player.volume = gain;
      player.muted = muted || priming.has(player);
    }
    if (muted) stopCues();
  }

  function unlock(event) {
    if (!event.isTrusted || unlocked) return;
    unlocked = true;
    startMixer();
    updateControls();
    syncMusic();
    for (const name of cueNames) {
      const player = media(name);
      channels.set(name, player);
      priming.add(player);
      player.muted = true;
      // Start each reusable element silently on the gesture for autoplay policies.
      void player.play().finally(() => {
        priming.delete(player);
        player.pause();
        player.currentTime = 0;
        route(player, effectsGain);
        player.muted = preferences.muted || !preferences.effects;
      }).catch(() => {});
    }
    updateEffectsGain();
    master.focus();
  }

  enable.addEventListener('click', unlock);
  master.addEventListener('change', () => {
    preferences.muted = master.checked;
    updateEffectsGain();
    syncMusic();
    saveSettings();
  });
  musicControl.addEventListener('input', () => {
    preferences.music = Number(musicControl.value);
    updateControls();
    syncMusic();
    saveSettings();
  });
  effectsControl.addEventListener('input', () => {
    preferences.effects = Number(effectsControl.value);
    updateControls();
    updateEffectsGain();
    saveSettings();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopCues();
    syncMusic();
  });
  updateControls();

  function show(screenId) {
    settings.open = false;
    if (screenId === 'battle-screen') return;
    phase = 'campaign';
    suspended = false;
    stopCues();
    syncMusic();
  }

  function startBattle() {
    phase = 'battle';
    suspended = false;
    stopCues();
    if (musicName === 'battle-loop') music.currentTime = 0;
    syncMusic();
  }

  function finishBattle(won) {
    phase = 'result';
    syncMusic();
    play(won ? 'victory' : 'defeat');
  }

  function suspend(value) {
    suspended = value;
    if (value) stopCues();
    syncMusic();
  }

  function play(name) {
    if (suspended || document.hidden || preferences.muted || !preferences.effects) return;
    if (phase === 'result' && name !== 'victory' && name !== 'defeat') return;
    const player = channels.get(name);
    const now = performance.now();
    if (!player || player.muted || now - (lastPlayed.get(name) ?? -Infinity) < 100) return;
    const active = [...channels.values()].filter(voice => !priming.has(voice) && !voice.paused && !voice.ended);
    if (player.paused && active.length >= voiceLimit) {
      const oldest = active.reduce((first, second) => first.currentTime > second.currentTime ? first : second);
      oldest.pause();
    }
    lastPlayed.set(name, now);
    player.currentTime = 0;
    void player.play().catch(() => {});
  }

  return { show, startBattle, finishBattle, suspend, play };
})();
