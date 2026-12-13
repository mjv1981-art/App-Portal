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
    if (!Context) return;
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
    // Keep local-file media on native playback while allowing synthesized cues.
    if (!context || !/^https?:$/.test(location.protocol)) return;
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

  let noise;
  const voices = new Set();

  function support(cue, x) {
    if (!context || suspended || document.hidden || phase !== 'battle' || preferences.muted || !preferences.effects) return;
    const now = context.currentTime;
    if (!noise) {
      noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const pan = context.createStereoPanner?.();
    if (pan) {
      pan.pan.value = Math.max(-.78, Math.min(.78, (x - 540) / 610));
      pan.connect(effectsGain);
    }
    function layer(kind, from, to, peak, attack, length, delay = 0, q = .72) {
      const start = now + delay;
      const envelope = context.createGain();
      envelope.gain.setValueAtTime(0, start);
      envelope.gain.linearRampToValueAtTime(peak, start + attack);
      envelope.gain.exponentialRampToValueAtTime(.0001, start + length);
      envelope.connect(pan || effectsGain);
      const tone = kind === 'sine' || kind === 'triangle';
      const source = tone ? context.createOscillator() : context.createBufferSource();
      const filter = tone ? source : context.createBiquadFilter();
      filter.type = kind;
      filter.frequency.setValueAtTime(from, start);
      filter.frequency.exponentialRampToValueAtTime(to, start + length * .72);
      if (!tone) {
        source.buffer = noise;
        filter.Q.value = q;
        source.connect(filter);
      }
      filter.connect(envelope);
      voices.add(source);
      source.onended = () => voices.delete(source);
      if (tone) source.start(start);
      else source.start(start, Math.random() * .5);
      source.stop(start + length);
    }
    if (cue === 'wing') {
      layer('lowpass', 1050, 100, 1.2, .13, .64);
      layer('sine', 93, 34, .26, .12, .49);
      layer('bandpass', 490, 1470, .34, .09, .35, .32);
    } else if (cue === 'breath') {
      layer('bandpass', 480 + Math.random() * 270, 105, .85, .09, .64);
      layer('highpass', 1900, 5400, .062, .06, .47);
      layer('triangle', 75 + Math.random() * 12, 42, .105, .08, .52);
      for (let i = 0; i < 3; i++) layer('bandpass', 4100, 700, .19, .002, .048, Math.random() * .2);
    } else if (cue === 'fall') {
      layer('bandpass', 2600, 370, .66, .22, .33, 0, 3);
      layer('sine', 920, 142, .062, .21, .31);
    } else if (cue === 'boom') {
      layer('sine', 128 + Math.random() * 18, 32, .61, .008, .68);
      layer('lowpass', 1950, 94, 1.45, .012, 1.13);
      layer('highpass', 870, 3900, .25, .003, .16);
      layer('bandpass', 330, 84, .74, .07, 1.3, .08);
      for (let i = 0; i < 8; i++) layer('bandpass', 2200 + Math.random() * 2000, 460, .24, .002, .085, .05 + Math.random() * .32);
    }
  }

  function stopCues() {
    for (const source of voices) source.stop();
    voices.clear();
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

  return { show, startBattle, finishBattle, suspend, play, support };
})();
