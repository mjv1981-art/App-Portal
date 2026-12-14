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
      prepareSupport();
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

  // One dry contact. Render the broadband layers once at a fixed sample rate
  // so the fracture timing is identical on phones and desktops.
  function renderStone() {
    const rate = 44100;
    const samples = new Float32Array(Math.round(rate * .415));
    let seed = 31281;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    // Difference of low-pass filters, with no oscillator or resonant feedback.
    function grit(start, duration, low, high, gain, decay, attack = .0002) {
      const a = 1 - Math.exp(-2 * Math.PI * low / rate);
      const b = 1 - Math.exp(-2 * Math.PI * high / rate);
      const first = Math.round(start * rate);
      const count = Math.min(samples.length - first, Math.round(rate * duration));
      let slow = 0, fast = 0, body = 0;
      for (let i = 0; i < count; i++) {
        const white = random() * 2 - 1;
        fast += b * (white - fast);
        slow += a * (white - slow);
        body += b * (fast - slow - body);
        const u = i / count;
        const edge = Math.min(1, (i + 1) / (attack * rate), (1 - u) * 8);
        samples[first + i] += (high < 400 ? body : fast - slow) * gain * edge * Math.exp(-decay * u);
      }
    }

    // Body and torn edges start together. The cracks fuse within 26 ms.
    grit(0, .192, 29, 122, 15.5, 4.5, .002);
    grit(0, .107, 84, 364, 4.2, 4.1);
    grit(0, .064, 310, 2600, 1.3, 4.8);
    for (const ms of [0, 1.1, 3.8, 4.6, 9.3, 14, 15.7, 25.3]) {
      grit(ms / 1000, .004 + random() * .009, 720, 4900 + random() * 5900,
        1.35 / (1 + ms * .1), 4, .00004);
    }

    // Small chips tumble over a bed of grit. Shorten and darken each scrape.
    for (let i = 0; i < 94; i++) {
      const u = random() ** 1.4;
      grit(.028 + u * .348, .004 + random() * .014, 550 + random() * 1300,
        2800 + random() * 5800, (.08 + random() * .58) * (1 - .83 * u), 4);
    }
    for (let i = 0; i < 55; i++) {
      const u = i / 55;
      grit(.044 + u * .328 + random() * .009, .023 + .028 * (1 - u),
        190, 730 + (1 - u) * 1700, (.13 + random() * .31) * (1 - u), 2, .005);
    }
    for (let i = 0; i < samples.length; i++) samples[i] = .94 * Math.tanh(samples[i] * 1.55);
    return samples;
  }

  // Use the same seeded, filtered PCM technique as renderStone. Each layer
  // has its own bandwidth and envelope. Air and vocal resonances below are dry.
  function renderSupport(name, seconds, seed) {
    const rate = 44100;
    const mix = new Float32Array(Math.round(seconds * rate));
    function rand() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    function rush(at, length, low, high, gain, rise, fall, turbulence = 0) {
      const start = Math.round(at * rate);
      const n = Math.min(Math.round(length * rate), mix.length - start);
      const a = 1 - Math.exp(-2 * Math.PI * low / rate);
      const b = 1 - Math.exp(-2 * Math.PI * high / rate);
      let slow = 0, fast = 0, edge = 0, gust = 0, target = 0, next = 0;
      for (let i = 0; i < n; i++) {
        if (i >= next) {
          target = rand() * 2 - 1;
          next = i + 180 + rand() * 1250;
        }
        gust += .007 * (target - gust);
        const white = 2 * rand() - 1;
        slow += a * (white - slow);
        fast += b * (white - fast);
        edge += b * (fast - slow - edge);
        const envelope = Math.min(1, (i + 1) / (rise * rate), (n - i) / (fall * rate));
        mix[start + i] += gain * edge * envelope * (1 + turbulence * gust);
      }
    }

    // A damped band of air. Move its centre continuously without
    // resetting the filter state when the throat or air speed changes.
    function resonance() {
      let low = 0, band = 0;
      return (input, hz, damping) => {
        const f = 2 * Math.sin(Math.PI * hz / rate);
        low += f * band;
        band += f * (input - low - damping * band);
        return band;
      };
    }

    if (name === 'dive') {
      // The visible descent lasts 280 ms. Air shearing off two uneven
      // edges makes a split whistle that disappears just before contact.
      const air = resonance(), edge = resonance();
      const entry = 1160 + rand() * 1060, drop = .42 + rand() * .26;
      let drift = 0;
      for (let i = 0; i < mix.length; i++) {
        const u = i / mix.length;
        drift += .008 * (rand() - .5 - drift);
        const hz = entry * (1 - drop * u ** 1.37 + .79 * drift);
        const wind = rand() * 2 - 1;
        const whistle = air(wind, hz, .047) + .54 * edge(wind, hz * 1.48, .094);
        mix[i] += .146 * whistle * Math.min(1, u * 4, (1 - u) * 11) * (.45 + .55 * u);
      }
      rush(0, seconds, 150, 1150, 1.37, .24, .033, .53);
      rush(.08, .19, 45, 290, 2.9, .16, .03, .48);
      for (let i = 0; i < 13; i++) {
        rush(.10 + rand() * .14, .027, 850, 4900, .125, .009, .017);
      }
    } else if (name === 'cry') {
      // Uneven vocal-fold pulses alternate with a slower, ragged growl.
      // Opening the jaw raises the resonances, then the cry breaks into air.
      const chest = resonance(), throat = resonance(), rasp = resonance();
      let phase = 0, deep = 0, jitter = 0, pressure = 0, fold = 1;
      for (let i = 0; i < mix.length; i++) {
        const t = i / rate;
        const open = Math.min(1, t / .24) * Math.exp(-Math.max(0, t - .28) * 2.6);
        const force = Math.min(1, t / .085, (seconds - t) / .6);
        jitter += .005 * (rand() * 2 - 1 - jitter);
        phase += (68 + 264 * open ** 1.45) * (1 + jitter * 1.7) / rate;
        deep += (47 + 31 * open) * (1 - jitter) / rate;
        if (phase >= 1) {
          phase -= 1;
          fold = .48 + .52 * rand();
        }
        if (deep >= 1) deep -= 1;
        const pulse = (Math.exp(-phase * 8) - .125) * fold;
        const growl = Math.exp(-deep * 6) - .166;
        const breath = (rand() * 2 - 1) * (.28 + .6 * Math.abs(growl));
        const airflow = pulse * (1.15 + growl) + growl * .86 + breath;
        pressure += .24 * (airflow - pressure);
        const voice = .69 * chest(pressure, 165 + 155 * open, .65)
          + .44 * throat(airflow, 415 + 555 * open, .31)
          + .23 * rasp(airflow, 1240 + 780 * open, .24);
        mix[i] += force * voice * (1 + .34 * Math.min(1, t / .52));
      }
      rush(.08, .64, 520, 3600, .4, .13, .46, .75);
      rush(.19, seconds - .19, 90, 650, 1.72, .19, .6, .55);
    } else if (name === 'wing') {
      // A broad downstroke, then the membrane folds back through the air.
      rush(.035, .35, 41, 192, 2.46, .087, .26, .47);
      rush(0, .42, 65, 405, 2.35, .105, .31, .42);
      rush(.036, .27, 380, 1850, .58, .085, .18, .55);
      rush(.29, .26, 510, 2850, .18, .13, .13, .75);
      for (let i = 0; i < 12; i++) {
        rush(.07 + rand() * .18, .012 + rand() * .038, 640, 3200, .13, .003, .033);
      }
    } else if (name === 'fire') {
      // A single moving jet through the whole sweep. The damage pulses
      // update its position, never restart the attack.
      rush(0, .29, 320, 4200, .96, .012, .27, .43);
      rush(.006, .51, 95, 820, 1.86, .042, .46, .46);
      rush(.02, seconds - .04, 54, 245, 1.69, .16, .32, .74);
      rush(0, seconds, 100, 570, 1.28, .11, .31, .6);
      rush(0, seconds - .09, 510, 2100, .48, .07, .22, .7);
      rush(.012, seconds - .03, 1850, 6500, .13, .05, .24, .68);
      for (let at = .12; at < seconds - .4; at += .13 + rand() * .32) {
        rush(at, .25 + rand() * .19, 240, 1250, .62, .083, .26, .5);
      }
      for (let i = 0; i < 160; i++) {
        rush(rand() * (seconds - .04), .004 + rand() * .016, 1400, 4200 + 4750 * rand(),
          .12 + .31 * rand(), .00025, .014);
      }
    } else if (name === 'charge') {
      // Strain builds in the rock beneath the growing sky flare.
      rush(0, seconds, 39, 195, 4.65, .54, .063, .71);
      rush(.05, .55, 170, 940, .91, .46, .07, .56);
      for (let i = 0; i < 32; i++) {
        const u = 1 - rand() ** 1.7;
        rush(.54 * u, .02 + rand() * .055, 380, 1120 + rand() * 1700,
          .12 + u * .47, .001, .047, .43);
      }
    } else if (name === 'discharge') {
      // The whole fault opens once. Low pressure and a broad midrange
      // split arrive together so the first frame reads on small speakers.
      rush(0, .23, 40, 216, 7.9, .003, .22, .35);
      rush(0, .155, 174, 1530, 2.75, .0006, .15, .38);
      rush(0, .059, 1100, 7300, 1.39, .0001, .058, .44);
      // Offset masses of stone subside at different speeds. Leave gaps
      // between them instead of sustaining a continuous low-frequency bed.
      for (const at of [.025, .115, .30, .415, .62, .84, 1.02]) {
        const weight = (1 - at / 1.32) ** .84;
        rush(at, .29, 32, 145, 7.7 * weight, .036, .21, .79);
        rush(at, .19, 104, 525, 2.14 * weight, .014, .17, .7);
        for (let i = 0; i < 9; i++) {
          const start = at + rand() * .117;
          const width = .015 + rand() * .063;
          rush(start, width, 190, 660 + rand() * 1550, weight * (.38 + rand() * .84),
            .0007, width * .92, .52);
        }
      }
      // Fine debris continues briefly after the last slab settles.
      for (let i = 0; i < 195; i++) {
        const u = rand() ** 1.32;
        const width = .003 + rand() * .024;
        rush(u * 1.29, width, 670, 2100 + rand() * 4500,
          (1 - u) ** .74 * (.15 + .59 * rand()), .0002, width * .94);
      }
    }
    for (let i = 0; i < mix.length; i++) mix[i] = .93 * Math.tanh(mix[i]);
    return mix;
  }

  const sounds = new Map();
  const voices = new Set();
  let jet;

  // Use the reviewed stereo mixes as complete performances. The original
  // procedural effects are a fallback if a download is unavailable.
  const recordings = new Map();
  let recordedCast = false;
  let performanceVoice;

  async function loadRecording(key, file) {
    try {
      const response = await fetch(`assets/audio/support-${file}.wav`);
      if (!response.ok) return;
      const buffer = await context.decodeAudioData(await response.arrayBuffer());
      recordings.set(key, buffer);
    } catch {
      // Offline and local-file runs can still use the synthesized sounds.
    }
  }

  function playRecording(key, offset) {
    const source = context.createBufferSource();
    source.buffer = recordings.get(key);
    source.connect(effectsGain);
    voices.add(source);
    performanceVoice = source;
    source.onended = () => {
      voices.delete(source);
      if (performanceVoice === source) performanceVoice = null;
    };
    source.start(context.currentTime, offset);
  }

  function prepareSupport() {
    if (/^https?:$/.test(location.protocol)) {
      void loadRecording('cry', 'dragon');
      void loadRecording('dive', 'firestorm');
      void loadRecording('charge', 'armageddon-pressure');
      void loadRecording('discharge', 'armageddon-fracture');
    }
    function cache(key, samples) {
      const buffer = context.createBuffer(1, samples.length, 44100);
      buffer.getChannelData(0).set(samples);
      sounds.set(key, buffer);
    }
    cache('stone', renderStone());
    for (let i = 0; i < 4; i++) cache('dive' + i, renderSupport('dive', .274, 35 + i * 572));
    cache('cry', renderSupport('cry', 1.42, 1275));
    cache('wing', renderSupport('wing', .56, 187));
    cache('fire', renderSupport('fire', 3.78, 512));
    cache('charge', renderSupport('charge', .62, 7211));
    cache('discharge', renderSupport('discharge', 1.34, 913));
  }

  function support(cue, x, { hit = 0, offset = 0 } = {}) {
    // Select one sound path for the entire cast. A late download must not
    // layer a second explosion or a second roar over an active performance.
    const opening = cue === 'cry' || cue === 'charge' || (cue === 'dive' && hit === 0);
    if (opening) {
      recordedCast = recordings.has(cue) && (cue !== 'charge' || recordings.has('discharge'));
    }
    if (!context || suspended || document.hidden || phase !== 'battle' || preferences.muted || !preferences.effects) return;
    if (recordedCast) {
      if (opening || cue === 'discharge') playRecording(cue, offset);
      // After a pause or mute, the existing combat events give the position
      // in the sweep. Skip the already heard opening on resume.
      else if (!performanceVoice && cue === 'fire') playRecording('cry', .35 + offset);
      else if (!performanceVoice && cue === 'dive') playRecording('dive', .43 * hit + offset);
      return;
    }
    const now = context.currentTime;
    const position = Math.max(-.78, Math.min(.78, (x - 540) / 610));
    if (cue === 'fire' && jet) {
      jet.pan?.pan.setTargetAtTime(position, now, .07);
      return;
    }
    const source = context.createBufferSource();
    source.buffer = sounds.get(cue === 'dive' ? 'dive' + hit % 4 : cue);
    const gain = context.createGain();
    const pan = context.createStereoPanner?.();
    const levels = { dive: .5, cry: .61, wing: .66, fire: .7, charge: .6, discharge: .83 };
    // Keep the approved first contact intact. Give the following stones
    // a quieter, uneven cadence without pitch or waveform changes.
    gain.gain.value = cue === 'stone' ? [1, .64, .73, .6, .79, .66, .84][hit] ?? .68 : levels[cue];
    source.connect(gain);
    if (pan) {
      pan.pan.value = position;
      gain.connect(pan);
      pan.connect(effectsGain);
    } else gain.connect(effectsGain);
    if (cue === 'fire') jet = { source, pan };
    voices.add(source);
    source.onended = () => {
      voices.delete(source);
      if (jet?.source === source) jet = null;
    };
    // Resume mid-sweep after mute or rotation without replaying ignition.
    source.start(now, offset);
  }

  function stopCues() {
    for (const source of voices) source.stop();
    voices.clear();
    performanceVoice = null;
    jet = null;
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
