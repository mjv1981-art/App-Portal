'use strict';

// Generated 44.1 kHz stereo samples, with synthesized cues as a fallback.
(() => {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  let context, master, muted = false;
  const local = location.protocol === 'file:';
  const voices = new Map();
  const sampleGains = {
    shot:.27, 'shot-twin':.38, 'shot-auto':.45,
    rocket:.25, freeze:.25, laser:.43,
    orbital:.27, 'orbital-impact':.72, storm:.28, 'storm-strike':.51,
    rift:.35, 'rift-pulse':.26, 'rift-collapse':.68
  };
  const stingers = ['boss-death','victory'];
  function fileFor(name) {
    return stingers.includes(name) ? name : 'td-' + name;
  }
  function makeVoice(name) {
    const voice = new Audio('audio/' + fileFor(name) + '.wav');
    voice.preload = 'auto';
    return voice;
  }
  function playLocal(name, gain) {
    const pool = voices.get(name) || [];
    let voice = pool.find(item => item.paused || item.ended);
    if (!voice && pool.length < 3) {
      voice = makeVoice(name);
      pool.push(voice);
      voices.set(name, pool);
    }
    if (!voice) return;
    voice.currentTime = 0;
    voice.volume = gain * .58;
    void voice.play().catch(() => { if (!muted) fallback(name); });
  }
  const now = () => context.currentTime;
  function ready() {
    if (!context) {
      context = new AudioContext({latencyHint:'interactive'});
      master = context.createGain();
      master.gain.value = muted ? 0 : .58;
      master.connect(context.destination);
    }
    if (context.state === 'suspended') void context.resume().catch(() => {});
  }
  function osc(frequency, endFrequency, duration, level, type='sine', delay=0, pan=0) {
    const t=now()+delay, o=context.createOscillator(), g=context.createGain(), p=context.createStereoPanner();
    o.type=type; o.frequency.setValueAtTime(frequency,t); o.frequency.exponentialRampToValueAtTime(Math.max(1,endFrequency),t+duration);
    g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(Math.max(.0002,level),t+.012); g.gain.exponentialRampToValueAtTime(.0001,t+duration);
    p.pan.value=pan; o.connect(g).connect(p).connect(master); o.start(t); o.stop(t+duration+.02);
  }
  function noise(duration, level, filter, delay=0, pan=0) {
    const t=now()+delay, n=Math.ceil(context.sampleRate*duration), b=context.createBuffer(1,n,context.sampleRate), a=b.getChannelData(0);
    for(let i=0;i<n;i++) a[i]=Math.random()*2-1;
    const src=context.createBufferSource(), f=context.createBiquadFilter(), g=context.createGain(), p=context.createStereoPanner();
    src.buffer=b; f.type='lowpass'; f.frequency.value=filter;
    g.gain.setValueAtTime(level,t); g.gain.exponentialRampToValueAtTime(.0001,t+duration);
    p.pan.value=pan; src.connect(f).connect(g).connect(p).connect(master); src.start(t);
  }
  const buffers = new Map();
  function fallback(name) {
    const fallbackNames = {
      'boss-death':'orbital', victory:'upgrade', 'orbital-impact':'orbital',
      'shot-twin':'shotTwin', 'shot-auto':'shotAuto',
      'storm-strike':'storm', 'rift-pulse':'rift', 'rift-collapse':'rift'
    };
    patterns[fallbackNames[name] || name]?.();
  }
  async function sample(name, gain, pan) {
    if (local) { playLocal(name, gain); return; }
    try {
      if (!buffers.has(name)) {
        const buffer = fetch('audio/' + fileFor(name) + '.wav').then(response => {
          if (!response.ok) throw new Error('Audio sample unavailable');
          return response.arrayBuffer();
        }).then(data => context.decodeAudioData(data));
        buffers.set(name, buffer);
      }
      const buffer = await buffers.get(name);
      if (muted) return;
      const source = context.createBufferSource();
      const volume = context.createGain();
      const stereo = context.createStereoPanner();
      source.buffer = buffer;
      volume.gain.value = gain;
      stereo.pan.value = pan;
      source.connect(volume).connect(stereo).connect(master);
      source.start();
    } catch {
      if (!muted) fallback(name);
    }
  }
  const patterns={
    shot(){osc(150,58,.12,.14);noise(.064,.14,3800)},
    shotTwin(){osc(170,49,.14,.19);noise(.068,.18,4000,0,-.35);noise(.067,.14,3200,.004,.35)},
    shotAuto(){osc(132,47,.115,.22);noise(.072,.19,3600)},
    rocket(){osc(180,60,.28,.12,'sawtooth',0,.18);noise(.22,.08,1800,0,.18)},
    freeze(){osc(1450,440,.25,.08,'sine',0,-.2);osc(2200,1100,.16,.036,'triangle',.04,.2)},
    laser(){osc(2580,420,.1,.20,'sine',0,-.12);osc(1390,150,.13,.12,'sine',.005,.12)},
    orbital(){noise(.78,.23,420,0);osc(84,24,.75,.22,'sine')},
    storm(){for(let i=0;i<4;i++){noise(.13,.17,2400,i*.16,(i%2?-.55:.55));osc(130,42,.35,.14,'triangle',i*.16)}},
    rift(){osc(440,38,.9,.18,'sine');osc(76,920,.42,.12,'triangle',.62);noise(.6,.08,650,.05)},
    build(){osc(180,640,.16,.075,'triangle');osc(860,1280,.12,.055,'sine',.12)},
    upgrade(){osc(300,1200,.3,.09,'triangle');osc(680,1700,.2,.045,'sine',.12)},
    sell(){osc(620,180,.2,.065,'triangle')},
    wave(){osc(190,470,.42,.09,'sawtooth');osc(380,760,.28,.05,'triangle',.16)},
    hit(){noise(.09,.07,1100);osc(130,48,.16,.06,'sine')}
  };
  function unlock() {
    ready();
    if (local && !voices.size) {
      for (const name of [...Object.keys(sampleGains), ...stingers]) voices.set(name, [makeVoice(name)]);
    }
  }
  window.bastionAudio = {
    play(name, pan = 0) {
      if (muted) return;
      ready();
      if (stingers.includes(name)) void sample(name, .6, 0);
      else if (Object.hasOwn(sampleGains, name)) void sample(name, sampleGains[name], pan);
      else patterns[name]?.();
    },
    setMuted(value) {
      muted = !!value;
      if (master) master.gain.setTargetAtTime(muted ? 0 : .58, now(), .02);
      if (muted) for (const pool of voices.values()) for (const voice of pool) voice.pause();
    },
    unlock
  };
  window.addEventListener('pointerdown', unlock, {once:true, passive:true});
  window.addEventListener('keydown', unlock, {once:true, passive:true});
})();
