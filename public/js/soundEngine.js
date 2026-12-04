/**
 * Studio-grade Web Audio API nature soundscapes & calming frequencies engine.
 * Works 100% offline with zero external audio files, smooth fade-in/out,
 * and persistent playback while chatting or practicing breathing exercises.
 */

export const SOUNDSCAPES = [
  {
    id: 'rain',
    title: 'Lluvia Suave en el Bosque',
    category: 'Naturaleza',
    subtitle: 'Ruido rosa filtrado con calidez orgánica para aquietar la mente',
    durationLabel: 'Continuo · Calma'
  },
  {
    id: 'ocean',
    title: 'Olas del Mar al Alba',
    category: 'Naturaleza',
    subtitle: 'Vaivén lento al ritmo de la respiración profunda',
    durationLabel: 'Continuo · Regulación'
  },
  {
    id: 'freq432',
    title: 'Frecuencia 432 Hz · Calma Profunda',
    category: 'Frecuencia',
    subtitle: 'Armónicos cálidos en 432 Hz para soltar tensión y ansiedad',
    durationLabel: '432 Hz · Serenidad'
  },
  {
    id: 'freq528',
    title: 'Frecuencia 528 Hz · Paz Interior',
    category: 'Frecuencia',
    subtitle: 'Acorde suave envolvente ideal para reflexión y descanso',
    durationLabel: '528 Hz · Armonía'
  },
  {
    id: 'binaural',
    title: 'Ondas Theta · Descanso y Sueño',
    category: 'Frecuencia',
    subtitle: 'Pulso suave de 6 Hz (ideal con audífonos) para insomnio o agotamiento',
    durationLabel: 'Theta 6 Hz · Sueño'
  }
];

class CalmingSoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.activeNodes = [];
    this.currentId = null;
    this.volume = 0.42;
    this.timerId = null;
    this.listeners = new Set();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    const snapshot = this.getState();
    for (const fn of this.listeners) fn(snapshot);
  }

  getState() {
    const active = SOUNDSCAPES.find((s) => s.id === this.currentId) || null;
    return {
      isPlaying: Boolean(this.currentId),
      currentId: this.currentId,
      currentTrack: active,
      volume: this.volume
    };
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    // iOS Safari Web Audio unlock pulse
    try {
      const buf = this.ctx.createBuffer(1, 1, 22050);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.ctx.destination);
      src.start(0);
    } catch {
      // Ignore if already unlocked
    }
  }

  createPinkNoiseBuffer(seconds = 4) {
    const sr = this.ctx.sampleRate;
    const len = sr * seconds;
    const buffer = this.ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const out = buffer.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
        b6 = white * 0.115926;
      }
    }
    return buffer;
  }

  stop(immediate = false) {
    clearTimeout(this.timerId);
    this.timerId = null;
    clearInterval(this.chimeInterval);
    this.chimeInterval = null;
    this.zenSceneNodes = null;

    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      try {
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
        this.masterGain.gain.linearRampToValueAtTime(0.0001, now + (immediate ? 0.05 : 0.45));
      } catch {
        // Ignore ramp errors
      }
    }

    const oldNodes = this.activeNodes;
    this.activeNodes = [];
    this.currentId = null;
    this.emit();

    setTimeout(() => {
      for (const n of oldNodes) {
        try {
          if (typeof n.stop === 'function') n.stop();
          if (typeof n.disconnect === 'function') n.disconnect();
        } catch {
          // Ignore already stopped nodes
        }
      }
    }, immediate ? 60 : 500);
  }

  setVolume(val) {
    this.volume = Math.min(1, Math.max(0.02, Number(val)));
    if (this.masterGain && this.ctx && this.currentId) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.08);
    }
    this.emit();
  }

  play(id, autoStopMinutes = 0) {
    if (this.currentId === id) {
      this.stop();
      return;
    }

    this.stop(true);
    this.ensureContext();

    const ctx = this.ctx;
    const now = ctx.currentTime;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(this.volume, now + 1.1);
    master.connect(ctx.destination);
    this.masterGain = master;
    this.activeNodes.push(master);

    if (id === 'rain') {
      const src = ctx.createBufferSource();
      src.buffer = this.createPinkNoiseBuffer(5);
      src.loop = true;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1150;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 180;

      src.connect(lp);
      lp.connect(hp);
      hp.connect(master);
      src.start();
      this.activeNodes.push(src, lp, hp);
    } else if (id === 'ocean') {
      const src = ctx.createBufferSource();
      src.buffer = this.createPinkNoiseBuffer(6);
      src.loop = true;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 540;

      const waveGain = ctx.createGain();
      waveGain.gain.value = 0.55;

      // Slow ocean swell LFO (~9 seconds per wave)
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.11;

      const lfoDepth = ctx.createGain();
      lfoDepth.gain.value = 0.36;

      lfo.connect(lfoDepth);
      lfoDepth.connect(waveGain.gain);

      src.connect(lp);
      lp.connect(waveGain);
      waveGain.connect(master);
      src.start();
      lfo.start();
      this.activeNodes.push(src, lp, waveGain, lfo, lfoDepth);
    } else if (id === 'freq432' || id === 'freq528') {
      const baseFreq = id === 'freq432' ? 432 : 528;
      const ratios = [0.5, 1, 1.5];
      const amps = [0.22, 0.24, 0.08];

      ratios.forEach((r, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = baseFreq * r;

        const g = ctx.createGain();
        g.gain.value = amps[idx];

        // Gentle warm shimmer LFO
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 0.14 + idx * 0.05;
        const lfoG = ctx.createGain();
        lfoG.gain.value = amps[idx] * 0.22;
        lfo.connect(lfoG);
        lfoG.connect(g.gain);

        osc.connect(g);
        g.connect(master);
        osc.start();
        lfo.start();
        this.activeNodes.push(osc, g, lfo, lfoG);
      });
    } else if (id === 'binaural') {
      // Gentle 6Hz Theta binaural pad (200Hz left / 206Hz right)
      const oscL = ctx.createOscillator();
      const oscR = ctx.createOscillator();
      oscL.type = 'sine';
      oscR.type = 'sine';
      oscL.frequency.value = 200;
      oscR.frequency.value = 206;

      const gainL = ctx.createGain();
      const gainR = ctx.createGain();
      gainL.gain.value = 0.22;
      gainR.gain.value = 0.22;

      if (typeof ctx.createStereoPanner === 'function') {
        const panL = ctx.createStereoPanner();
        const panR = ctx.createStereoPanner();
        panL.pan.value = -0.85;
        panR.pan.value = 0.85;
        oscL.connect(gainL).connect(panL).connect(master);
        oscR.connect(gainR).connect(panR).connect(master);
        this.activeNodes.push(panL, panR);
      } else {
        oscL.connect(gainL).connect(master);
        oscR.connect(gainR).connect(master);
      }

      oscL.start();
      oscR.start();
      this.activeNodes.push(oscL, oscR, gainL, gainR);
    } else if (id === 'zenGarden') {
      // Scene-adaptive Zen sanctuary ambience: soft morning breeze + pond shimmer + sparse pentatonic chimes
      const breezeSrc = ctx.createBufferSource();
      breezeSrc.buffer = this.createPinkNoiseBuffer(6);
      breezeSrc.loop = true;

      const breezeFilter = ctx.createBiquadFilter();
      breezeFilter.type = 'lowpass';
      breezeFilter.frequency.value = 680;

      const breezeGain = ctx.createGain();
      breezeGain.gain.value = 0.42;

      const swellLfo = ctx.createOscillator();
      swellLfo.type = 'sine';
      swellLfo.frequency.value = 0.09;
      const swellDepth = ctx.createGain();
      swellDepth.gain.value = 0.16;
      swellLfo.connect(swellDepth);
      swellDepth.connect(breezeGain.gain);

      breezeSrc.connect(breezeFilter).connect(breezeGain).connect(master);
      breezeSrc.start();
      swellLfo.start();

      // Warm adaptive harmonic pad (morphs smoothly per landing scene)
      const padOsc1 = ctx.createOscillator();
      const padOsc2 = ctx.createOscillator();
      padOsc1.type = 'sine';
      padOsc2.type = 'sine';
      padOsc1.frequency.value = 216; // 432Hz sub-octave
      padOsc2.frequency.value = 324; // warm fifth

      const padGain = ctx.createGain();
      padGain.gain.value = 0.07;

      padOsc1.connect(padGain);
      padOsc2.connect(padGain);
      padGain.connect(master);
      padOsc1.start();
      padOsc2.start();

      this.zenSceneNodes = { breezeFilter, breezeGain, padOsc1, padOsc2, padGain };
      this.activeNodes.push(
        breezeSrc,
        breezeFilter,
        breezeGain,
        swellLfo,
        swellDepth,
        padOsc1,
        padOsc2,
        padGain
      );

      // Sparse delicate Zen wind chime every 6–9 seconds
      const pentatonic = [432, 486, 540, 648, 729];
      this.chimeInterval = setInterval(() => {
        if (this.currentId !== 'zenGarden' || !this.ctx || !this.masterGain) return;
        if (document.hidden) return;
        const freq = pentatonic[Math.floor(Math.random() * pentatonic.length)];
        this.playSoftChimeTone(freq, 0.055);
      }, 6800);
    }

    this.currentId = id;
    if (autoStopMinutes > 0) {
      this.timerId = setTimeout(() => this.stop(), autoStopMinutes * 60 * 1000);
    }
    this.emit();
  }

  playSoftChimeTone(freq = 540, peak = 0.06) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2, now);

    const overGain = this.ctx.createGain();
    overGain.gain.value = 0.2;

    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(peak, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);

    osc.connect(g);
    overtone.connect(overGain).connect(g);
    g.connect(this.masterGain);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 3.3);
    overtone.stop(now + 3.3);
  }

  playWaterDrop(strong = true) {
    this.ensureContext();
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Realistic organic pond droplet pitch sweep
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const startFreq = strong ? 560 + Math.random() * 180 : 680 + Math.random() * 140;
    const endFreq = startFreq * 1.65;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.14);

    const peak = strong ? 0.11 : 0.035;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (strong ? 0.38 : 0.18));

    osc.connect(gain);
    gain.connect(this.masterGain || ctx.destination);
    osc.start(now);
    osc.stop(now + 0.42);
  }

  setLandingScene(sceneKey = 'pond') {
    if (this.currentId !== 'zenGarden' || !this.zenSceneNodes || !this.ctx) return;
    const now = this.ctx.currentTime;
    const { breezeFilter, breezeGain, padOsc1, padOsc2, padGain } = this.zenSceneNodes;

    if (sceneKey === 'pond') {
      // Crisp morning pond breeze + whisper-soft 432Hz warmth
      breezeFilter.frequency.setTargetAtTime(680, now, 0.7);
      breezeGain.gain.setTargetAtTime(0.42, now, 0.7);
      padOsc1.frequency.setTargetAtTime(216, now, 0.9);
      padOsc2.frequency.setTargetAtTime(324, now, 0.9);
      padGain.gain.setTargetAtTime(0.07, now, 0.8);
    } else if (sceneKey === 'pillars') {
      // Deeper calm 432Hz sanctuary resonance for pillars
      breezeFilter.frequency.setTargetAtTime(520, now, 0.7);
      breezeGain.gain.setTargetAtTime(0.32, now, 0.7);
      padOsc1.frequency.setTargetAtTime(216, now, 0.9);
      padOsc2.frequency.setTargetAtTime(432, now, 0.9);
      padGain.gain.setTargetAtTime(0.13, now, 0.8);
    } else if (sceneKey === 'stories') {
      // Warm 528Hz hopeful harmonic pad for testimonials
      breezeFilter.frequency.setTargetAtTime(460, now, 0.7);
      breezeGain.gain.setTargetAtTime(0.24, now, 0.7);
      padOsc1.frequency.setTargetAtTime(264, now, 0.9);
      padOsc2.frequency.setTargetAtTime(396, now, 0.9);
      padGain.gain.setTargetAtTime(0.14, now, 0.8);
    }
  }
}

export const soundEngine = new CalmingSoundEngine();
