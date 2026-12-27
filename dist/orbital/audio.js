// Original score for Throughput with optional switch and relay recordings.
(() => {
  'use strict';
  const beat = 60 / 94;
  const hz = (note) => 440 * 2 ** ((note - 69) / 12);
  const limit = (value, fallback = 0) => (Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback);

  // Two bars per chord. The first note is the bass, the rest are the pad voicing.
  const chords = {
    f: [42, 57, 61, 64, 68], // F#m9
    d: [38, 57, 61, 64, 66], // Dmaj9
    a: [45, 56, 59, 61, 64], // Amaj9
    e: [40, 56, 59, 64, 66], // Eadd9
    b: [35, 54, 57, 61, 64], // Bm11
    c: [37, 56, 59, 64, 68], // C#m7
  };
  const progression = 'fdaebdcefdacbdef';
  // Pairs of sixteenth-note offsets and chord tones, played above the bass.
  const phrases = [
    [
      [0, 2],
      [3, 3],
      [6, 1],
      [14, 4],
      [18, 3],
      [22, 2],
    ],
    [
      [2, 1],
      [6, 3],
      [9, 2],
      [15, 1],
      [20, 4],
      [26, 3],
      [28, 2],
    ],
    [
      [0, 4],
      [7, 3],
      [11, 2],
      [18, 1],
      [21, 2],
      [26, 3],
    ],
    [
      [4, 2],
      [10, 3],
      [12, 1],
      [16, 2],
    ],
  ];
  const cooldown = { trip: 0.6, alert: 1.2, reward: 0.25, online: 0.18, error: 0.22 };

  const accents = { click: 'switch', place: 'install', online: 'link', sell: 'unlink', trip: 'warning', upgrade: 'research' };
  window.GridAudio = class GridAudio {
    constructor() {
      this.music = 0.55;
      this.effects = 0.72;
      this.pressure = this.energy = 0;
      this.paused = this.disabled = false;
      this.last = Object.create(null);
      this.visibility = () => {
        if (!this.ctx) return;
        if (document.hidden) {
          clearInterval(this.timer);
          this.timer = null;
          this.ctx
            .suspend()
            .then(() => {
              // A quick task switch can make the tab visible mid-suspend.
              if (!document.hidden) this.unlock();
            })
            .catch(() => {});
        } else this.unlock();
      };
    }

    unlock() {
      if (this.disabled || document.hidden) return;
      try {
        if (!this.ctx) {
          const Audio = window.AudioContext || window.webkitAudioContext;
          if (!Audio) {
            this.disabled = true;
            return;
          }
          this.ctx = new Audio();
          this.build();
          document.addEventListener('visibilitychange', this.visibility);
        }
        if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
        if (!this.timer) {
          this.schedule();
          this.timer = setInterval(() => this.schedule(), 55);
        }
      } catch {
        // A denied or unavailable output device must never affect gameplay.
        this.disabled = true;
        this.ctx?.close().catch(() => {});
        this.ctx = null;
      }
    }

    build() {
      const c = this.ctx;
      const master = c.createDynamicsCompressor();
      master.threshold.value = -14;
      master.knee.value = 9;
      master.ratio.value = 6;
      master.attack.value = 0.002;
      master.release.value = 0.2;
      master.connect(c.destination);
      this.sfx = c.createGain();
      this.musicBus = c.createGain();
      this.sfx.connect(master);
      if (window.GridFoley && this.effects) this.foley = new window.GridFoley(this.ctx, this.sfx);
      this.musicBus.connect(master);
      this.tone = c.createBiquadFilter();
      this.tone.Q.value = -3;
      this.tone.connect(this.musicBus);
      this.keys = c.createGain();
      this.keys.connect(this.tone);
      this.musicBus.gain.value = this.music;
      this.sfx.gain.value = this.effects;
      this.mix();

      // Offset echoes alternate between the two sides of the hall. Only the
      // melodic instruments feed them, keeping the kick and UI transients dry.
      for (const [length, amount, pan] of [
        [0.75, 0.28, -0.65],
        [1.5, 0.17, 0.65],
      ]) {
        const delay = c.createDelay(2);
        delay.delayTime.value = length * beat;
        const low = c.createBiquadFilter();
        low.frequency.value = 2500;
        const send = c.createGain();
        send.gain.value = amount;
        this.keys.connect(delay).connect(low).connect(send);
        send.connect(delay);
        this.route(send, this.tone, pan);
      }

      // Gentle harmonics give the bass presence on small speakers.
      const wave = (partials) =>
        c.createPeriodicWave(new Float32Array(partials.length), new Float32Array(partials));
      this.pad = wave([0, 1, 0.36, 0.12, 0.08, 0.045, 0.02]);
      this.bass = wave([0, 1, 0.46, 0.23, 0.085, 0.05, 0.015, 0.012]);
      this.glass = wave([0, 1, 0.14, 0.015, 0.07, 0, 0.022]);
      this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.next = c.currentTime + 0.035;
      this.step = 0;
    }

    setMix(musicVolume, sfxVolume) {
      this.music = limit(musicVolume, this.music);
      this.effects = limit(sfxVolume, this.effects);
      if (!this.effects) this.foley?.stop();
      else if (this.sfx && window.GridFoley) this.foley ??= new window.GridFoley(this.ctx, this.sfx);
      this.mix();
    }

    mix() {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      this.musicBus.gain.setTargetAtTime(this.music * (this.paused ? 0.27 : 1), t, 0.045);
      this.sfx.gain.setTargetAtTime(this.effects, t, 0.012);
      this.tone.frequency.setTargetAtTime(this.paused ? 780 : 10000, t, 0.18);
    }

    update(intensity, paused) {
      this.pressure = limit(intensity);
      if (this.paused !== !!paused) {
        this.paused = !!paused;
        this.mix();
      }
    }

    route(node, bus, pan) {
      if (pan && this.ctx.createStereoPanner) {
        const panner = this.ctx.createStereoPanner();
        panner.pan.value = Math.max(-1, Math.min(1, pan));
        node.connect(panner).connect(bus);
      } else node.connect(bus);
    }

    // A voice is either an oscillator or filtered noise. Every source has a
    // finite lifetime, including those still sounding when the game is paused.
    voice(
      bus,
      time,
      wave,
      freq,
      level,
      length,
      pan = 0,
      endFreq = freq,
      attack = 0.004,
      sweep = length * 0.42,
    ) {
      const c = this.ctx;
      const env = c.createGain();
      let src, pitch;
      if (wave === 'noise') {
        src = c.createBufferSource();
        src.buffer = this.noise;
        src.loop = true;
        const filter = c.createBiquadFilter();
        filter.type = 'bandpass';
        pitch = filter.frequency;
        src.connect(filter).connect(env);
      } else {
        src = c.createOscillator();
        if (typeof wave === 'string') src.type = wave;
        else src.setPeriodicWave(wave);
        pitch = src.frequency;
        src.connect(env);
      }
      pitch.setValueAtTime(freq, time);
      if (endFreq !== freq) pitch.exponentialRampToValueAtTime(endFreq, time + sweep);
      const end = time + length;
      env.gain.setValueAtTime(0, time);
      env.gain.linearRampToValueAtTime(level, time + attack);
      if (wave === this.pad) env.gain.linearRampToValueAtTime(level * 0.75, end - 1.7);
      env.gain.exponentialRampToValueAtTime(0.00001, end);
      this.route(env, bus, pan);
      if (wave === 'noise') src.start(time, Math.random());
      else src.start(time);
      src.stop(end + 0.005);
    }

    schedule() {
      const t = this.ctx.currentTime;
      // Drop missed notes after a slow frame instead of catching up in a burst.
      if (this.next < t) this.next = t + 0.02;
      while (this.next < t + 0.22) {
        this.energy += (this.pressure - this.energy) * 0.09;
        if (this.music) this.score(this.next + (this.step % 2) * 0.012, this.step);
        this.next += beat / 4;
        this.step++;
      }
    }

    score(t, step) {
      const bar = Math.floor(step / 16);
      const slot = step % 16;
      const section = Math.floor(bar / 2);
      const pass = Math.floor(section / progression.length);
      const chord = chords[progression[section % progression.length]];
      const energy = this.energy;
      if (!(step % 32)) {
        for (let i = 1; i <= 4; i++) {
          const f = hz(chord[i]);
          const side = i % 2 ? 0.52 : -0.52;
          this.voice(this.tone, t, this.pad, f, 0.047, beat * 10, side, f * 1.002, 0.72);
          this.voice(this.tone, t, this.pad, f * 0.997, 0.026, beat * 10, -side, f, 1.18);
        }
      }
      if (this.paused) return;
      const thin = bar % 16 === 15 || (bar % 16 === 0 && energy < 0.45);
      const motif = phrases[(section + pass) % phrases.length];
      for (const [pos, key] of motif) {
        if (pos !== step % 32 || (section % 8 === 6 && pos > 10)) continue;
        const f = hz(chord[key] + 12);
        this.voice(this.keys, t, this.glass, f, 0.061, 1.82, (key - 2.5) * 0.24, f, 0.012);
        this.voice(this.keys, t, 'sine', f * 2.006, 0.018, 0.38);
      }
      if (slot === 0 || (!thin && slot === 8) || (energy > 0.34 && slot === 6)) {
        const f = hz(chord[0] + (slot === 6 ? 12 : 0));
        this.voice(this.tone, t + 0.025, this.bass, f, 0.165, slot === 6 ? 0.43 : 1.86, 0, f, 0.024);
      }
      if (thin) return;
      // Wind up the last half beat before every fourth bar resolves.
      if (slot === 14 && bar % 4 === 3) {
        this.voice(this.tone, t, 'noise', 560, 0.041 + energy * 0.051, 0.47, -0.29, 5200, 0.295);
        if (energy > 0.6) {
          this.voice(this.tone, t + beat * 0.25, 'noise', 5200, 0.045, 0.091, 0.2);
          this.voice(this.tone, t + beat * 0.375, 'noise', 7200, 0.054, 0.084, 0.4);
        }
      }
      if (energy > 0.49 && slot % 4 === 2) {
        const key = [2, 1, 4, 3][Math.floor(slot / 4)];
        this.voice(this.keys, t, 'triangle', hz(chord[key]), 0.053 * energy, 0.5, slot < 8 ? 0.35 : -0.35);
      }
      if (slot === 0 || slot === 10 || (slot === 6 && energy > 0.45) || (slot === 14 && energy > 0.8)) {
        this.voice(this.tone, t, 'sine', 145, 0.19 + energy * 0.09, 0.44, 0, 48, 0.002, 0.051);
        this.voice(this.tone, t, 'noise', 2300, 0.039, 0.06, 0, 320);
      }
      if (slot === 8 || (energy > 0.57 && slot % 8 === 4)) {
        this.voice(this.tone, t, 'triangle', 226, 0.062, 0.18, -0.1, 160);
        this.voice(this.tone, t + 0.012, 'noise', 2700, 0.077, 0.31, 0.13, 1520);
      }
      if (slot % 4 === 2 || (energy > 0.28 && !(slot % 2)) || (energy > 0.7 && slot === 15)) {
        this.voice(
          this.tone,
          t,
          'noise',
          7600,
          slot % 4 ? 0.033 : 0.016,
          slot === 6 ? 0.22 : 0.094,
          slot % 4 ? 0.38 : -0.3,
        );
      }
    }

    play(name, pan = 0) {
      if (!this.ctx || !this.effects || document.hidden) return;
      if (!Number.isFinite(pan)) pan = 0;
      const t = this.ctx.currentTime + 0.005;
      if (t - this.last[name] < (cooldown[name] || 0.045)) return;
      this.last[name] = t;
      this.foley?.play(accents[name] || name, 1, pan * 0.77);
      const sound = (wave, freq, level, length, end = freq, delay = 0, attack) =>
        this.voice(this.sfx, t + delay, wave, freq, level, length, pan * 0.77, end, attack);
      const bells = (notes, spacing = 0.07, length = 0.6, gain = 0.14) =>
        notes.forEach((n, i) => {
          sound(this.glass, hz(n), gain, length, hz(n), i * spacing, 0.009);
          sound('sine', hz(n) * 2.009, gain * 0.15, length * 0.6, hz(n) * 2, i * spacing);
        });
      switch (name) {
        case 'click':
          sound('noise', 3100, 0.123, 0.065, 900);
          sound('sine', 810, 0.115, 0.093, 566);
          break;
        case 'select':
          bells([69, 76], 0.044, 0.24, 0.1);
          break;
        case 'place':
          sound('triangle', 168 + Math.random() * 24, 0.34, 0.38, 68);
          sound('noise', 1260, 0.23, 0.22, 290);
          sound('noise', 4200, 0.14, 0.108, 1800, 0.085);
          sound('sine', 664, 0.1, 0.21, 655, 0.089);
          break;
        case 'online':
          bells([61, 68, 73], 0.063, 0.72, 0.091);
          break;
        case 'reward':
          bells([73, 76, 81, 85], 0.085, 0.96);
          break;
        case 'error':
          sound('triangle', 246, 0.22, 0.21, 191);
          sound('triangle', 205, 0.17, 0.27, 154, 0.1);
          break;
        case 'sell':
          sound('noise', 1400, 0.13, 0.25, 320);
          bells([76, 69, 64], 0.045, 0.37, 0.1);
          break;
        case 'boost':
          sound('noise', 280, 0.15, 1.24, 3400, 0, 0.39);
          sound('sine', 92, 0.21, 0.89, 368, 0, 0.13);
          bells([66, 73, 78, 80, 85], 0.095, 0.82, 0.085);
          break;
        case 'alert':
          bells([69, 69], 0.19, 0.34, 0.155);
          sound('triangle', 220, 0.19, 0.69);
          break;
        case 'trip':
          sound('noise', 4200, 0.24, 0.29, 640);
          sound('noise', 900, 0.29, 0.79, 160, 0.052);
          sound(this.bass, 166, 0.32, 1.29, 33);
          break;
        case 'success':
          sound(this.bass, 110, 0.16, 2.5);
          bells([57, 64, 69, 73, 76, 83, 81], 0.128, 2.25, 0.147);
          break;
        case 'defeat':
          sound(this.bass, 92, 0.18, 2.58, 46);
          bells([68, 64, 61, 54], 0.25, 1.88);
          break;
        case 'contract':
          sound('noise', 1900, 0.17, 0.27, 580);
          bells([57, 64, 71, 73], 0.068, 0.76);
          break;
        case 'upgrade':
          sound('triangle', 184, 0.17, 0.55, 368);
          bells([61, 66, 73, 78], 0.092, 1.02);
          break;
        case 'rotate':
          sound('noise', 850, 0.124, 0.29, 2600, 0, 0.045);
          sound('sine', 440, 0.066, 0.145, 330, 0.12);
          break;
        case 'pause':
          bells([68, 61], 0.072, 0.43, 0.11);
          break;
        case 'unpause':
          bells([61, 68], 0.072, 0.43, 0.11);
          break;
      }
    }
  };
})();
