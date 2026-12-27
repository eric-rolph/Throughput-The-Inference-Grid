// "Transfer Window" — a score for a factory in 12/8. The score is synthesized under optional contact sounds.
(() => {
  'use strict';
  const tick = 60 / 88 / 3;
  const hz = (note) => 440 * 2 ** ((note - 69) / 12);
  const unit = (x) => (Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0);

  // Bass, then four upper voices. Each harmony lasts two bars.
  const chords = {
    e: [40, 55, 59, 62, 66], // Em9
    c: [36, 55, 59, 62, 64], // Cmaj9
    g: [43, 54, 57, 59, 62], // Gmaj9
    d: [38, 54, 57, 62, 64], // Dadd9
    a: [45, 55, 59, 60, 64], // Am9
    b: [35, 54, 57, 62, 66], // Bm7
    s: [38, 55, 57, 60, 64], // D9sus
    f: [42, 54, 57, 62, 64], // Dadd9/F#
  };
  const changes = 'ecgdecbdagfebcsdecbgcadsgebcaesd';
  // Dots leave room for the delay. Numbers index the chord from low to high.
  const phrases = [
    '2..3.1..4...3....2...1..',
    '..1..2.3......4..3.2....',
    '4....3..1...2..1.3....2.',
    '1....2.1....3...........',
    '3..2.1..2..4..3..1...2..',
    '...2.3.....1....4.3.....',
    '4.......3..2....1....2..',
    '..1..3..2...1...........',
  ];
  const cooldown = { belt: 0.068, connect: 0.29, error: 0.26, delete: 0.08, milestone: 0.5, win: 2.8 };

  const accents = { connect: 'link', delete: 'unlink', ship: 'deliver', expand: 'install' };
  window.FactoryAudio = class FactoryAudio {
    constructor() {
      this.music = 0.55;
      this.effects = 0.72;
      this.intensity = this.energy = 0;
      this.paused = false;
      this.last = Object.create(null);
      this.step = this.rollers = this.deliveries = 0;
    }

    unlock() {
      if (this.disabled || document.hidden) return;
      try {
        if (!this.ctx) {
          const Context = window.AudioContext || window.webkitAudioContext;
          if (!Context) {
            this.disabled = true;
            return;
          }
          this.ctx = new Context();
          this.build();
          document.addEventListener('visibilitychange', () => {
            if (!this.ctx) return;
            if (!document.hidden) {
              this.unlock();
              return;
            }
            clearInterval(this.timer);
            this.timer = null;
            this.ctx
              .suspend()
              .then(() => {
                if (!document.hidden) this.unlock();
              })
              .catch(() => {});
          });
        }
        if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
        if (!this.timer) {
          this.schedule();
          this.timer = setInterval(() => this.schedule(), 60);
        }
      } catch {
        // Audio output can be unavailable even after a user gesture.
        this.disabled = true;
        this.ctx?.close().catch(() => {});
        this.ctx = null;
      }
    }

    build() {
      const c = this.ctx;
      const master = c.createDynamicsCompressor();
      master.threshold.value = -14;
      master.knee.value = 10;
      master.ratio.value = 7;
      master.attack.value = 0.002;
      master.release.value = 0.19;
      master.connect(c.destination);
      this.sfx = c.createGain();
      this.sfx.gain.value = this.effects;
      this.sfx.connect(master);
      if (window.GridFoley && this.effects) this.foley = new window.GridFoley(this.ctx, this.sfx);
      this.mixBus = c.createGain();
      this.mixBus.gain.value = this.music * (this.paused ? 0.25 : 1);
      this.mixBus.connect(master);
      this.scoreBus = c.createBiquadFilter();
      this.scoreBus.Q.value = -3;
      this.scoreBus.frequency.value = this.paused ? 700 : 9600;
      this.scoreBus.connect(this.mixBus);
      this.keys = c.createGain();
      this.keys.connect(this.scoreBus);

      // Offbeat stereo repeats behind the keys. Percussion and tools stay dry.
      for (const [delayTicks, level, side] of [
        [2, 0.31, -0.62],
        [4, 0.21, 0.62],
      ]) {
        const echo = c.createDelay(2);
        echo.delayTime.value = delayTicks * tick;
        const filter = c.createBiquadFilter();
        filter.frequency.value = 2200;
        const wet = c.createGain();
        wet.gain.value = level;
        this.keys.connect(echo).connect(filter).connect(wet);
        wet.connect(echo);
        this.route(wet, this.scoreBus, side);
      }

      const wave = (partials) =>
        c.createPeriodicWave(new Float32Array(partials.length), new Float32Array(partials));
      this.pad = wave([0, 1, 0.26, 0.13, 0.07, 0.05, 0.024, 0.018]);
      this.bass = wave([0, 1, 0.51, 0.2, 0.08, 0.036, 0.01]);
      this.reed = wave([0, 1, 0.073, 0.22, 0.022, 0.051]);
      this.bell = wave([0, 1, 0.16, 0.02, 0.018, 0.046, 0, 0.015]);
      this.motor = wave([0, 1, 0.23, 0.11, 0.06, 0.18, 0.02, 0.12, 0.01, 0.04]);
      this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; ++i) data[i] = 2 * Math.random() - 1;
      this.next = c.currentTime + 0.032;
    }

    setMix(music, effects) {
      this.music = unit(music);
      this.effects = unit(effects);
      if (!this.effects) this.foley?.stop();
      else if (this.sfx && window.GridFoley) this.foley ??= new window.GridFoley(this.ctx, this.sfx);
      this.mix();
    }

    mix() {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      this.mixBus.gain.setTargetAtTime(this.music * (this.paused ? 0.25 : 1), t, 0.036);
      this.sfx.gain.setTargetAtTime(this.effects, t, 0.012);
      this.scoreBus.frequency.setTargetAtTime(this.paused ? 700 : 9600, t, 0.17);
    }

    update(intensity, paused) {
      this.intensity = unit(intensity);
      if (this.paused !== !!paused) {
        this.paused = !!paused;
        this.mix();
      }
    }

    route(node, bus, pan) {
      if (!pan || !this.ctx.createStereoPanner) {
        node.connect(bus);
        return;
      }
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.min(1, Math.max(-1, pan));
      node.connect(p).connect(bus);
    }

    // Short, self-terminating voices. A motor can sweep independently of its volume.
    voice(bus, t, wave, hz0, amp, duration, pan = 0, hz1 = hz0, attack = 0.004, sweep = duration * 0.44) {
      const c = this.ctx;
      const env = c.createGain();
      const end = t + duration;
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
      pitch.setValueAtTime(hz0, t);
      if (hz0 !== hz1) pitch.exponentialRampToValueAtTime(hz1, t + sweep);
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(amp, t + attack);
      if (wave === this.pad) env.gain.linearRampToValueAtTime(amp * 0.72, end - 1.6);
      env.gain.exponentialRampToValueAtTime(0.00001, end);
      this.route(env, bus, pan);
      if (wave === 'noise') src.start(t, Math.random());
      else src.start(t);
      src.stop(end + 0.004);
    }

    schedule() {
      const now = this.ctx.currentTime;
      if (this.next < now) this.next = now + 0.025;
      while (this.next < now + 0.22) {
        this.energy += (this.intensity - this.energy) * 0.09;
        if (this.music) this.score(this.next, this.step);
        this.step++;
        this.next += tick;
      }
    }

    score(t, step) {
      const section = Math.floor(step / 24);
      const slot = step % 12;
      const bar = Math.floor(step / 12);
      const pass = Math.floor(section / changes.length);
      const part = Math.floor(section / 4) % 8;
      const chord = chords[changes[section % changes.length]];
      const bus = this.scoreBus;
      const e = this.energy;
      // Slow pads over two bars. Opposing detune drifts narrow on resolution.
      if (!(step % 24)) {
        for (let i = 1; i < 5; i++) {
          const f = hz(chord[i]);
          const side = i % 2 ? -0.51 : 0.51;
          this.voice(bus, t, this.pad, f, 0.043, tick * 30, side, f * 1.002, 0.85);
          this.voice(bus, t, this.pad, f * 0.996, 0.025, tick * 30, -side, f, 1.25);
        }
      }
      if (this.paused) return;
      const bridge = part === 5 || bar % 16 === 15;
      const phrase = phrases[(section + pass * 3 + part) % phrases.length];
      const key = Number(phrase[step % 24]);
      if (key && !(bridge && slot > 5)) {
        const f = hz(chord[key] + (part === 3 || part === 5 ? 0 : 12));
        const wave = part === 2 || part === 6 ? this.reed : this.bell;
        this.voice(this.keys, t, wave, f, 0.062, 2.15, (key - 2.5) * 0.21, f, 0.019);
        this.voice(this.keys, t, 'sine', f * 2.018, 0.018, 0.35, 0, f * 2);
      }
      if (slot === 0 || (slot === 6 && !bridge) || (e > 0.47 && slot === 5)) {
        const f = hz(chord[0] + (slot === 5 ? 12 : 0));
        this.voice(bus, t + 0.034, this.bass, f, 0.152, slot === 5 ? 0.43 : 2.1, 0, f, 0.027);
      }
      if (bridge && e < 0.72) return;
      // As output grows, a rim pulse becomes a kit, then a moving inner voice
      // joins. Every eighth bar opens up for a transition.
      if (slot === 0 || (slot === 8 && e > 0.16) || (slot === 5 && e > 0.54)) {
        this.voice(bus, t, 'sine', 149, 0.125 + 0.127 * e, 0.49, 0, 49, 0.003, 0.061);
        this.voice(bus, t, 'noise', 2180, 0.043, 0.075, 0, 580);
      }
      if (slot === 6 || (e > 0.42 && slot % 6 === 3)) {
        this.voice(bus, t, 'triangle', 247, 0.059, 0.19, 0.21, 169);
        this.voice(bus, t + 0.014, 'noise', 2160, 0.034 + e * 0.057, 0.31, -0.12, 1480);
      }
      if ((e > 0.07 && slot % 3 === 2) || (e > 0.6 && slot % 3 === 0)) {
        this.voice(
          bus,
          t,
          'noise',
          6100,
          slot % 3 ? 0.035 : 0.018,
          slot === 8 ? 0.24 : 0.11,
          slot % 2 ? 0.42 : -0.42,
        );
      }
      if (e > 0.31 && slot % 3 === 2 && !bridge) {
        const index = [1, 2, 3, 2, 1, 4, 3, 2][Math.floor(step / 3) % 8];
        this.voice(this.keys, t, 'triangle', hz(chord[index]), 0.061 * e, 0.63, slot < 6 ? 0.36 : -0.36);
      }
      if (bar % 8 === 7 && slot === 9) {
        this.voice(bus, t, 'noise', 420, 0.05, tick * 4, -0.31, 4400, tick * 2.87);
        if (e > 0.66) {
          for (let i = 0; i < 3; i++) {
            this.voice(bus, t + tick * i, this.motor, 208 - i * 29, 0.093, 0.41, 0.4 - i * 0.4, 103 - i * 21);
          }
        }
      }
    }

    play(name, pan = 0) {
      if (!this.ctx || !this.effects || document.hidden) return;
      const t = this.ctx.currentTime + 0.005;
      if (t - this.last[name] < (cooldown[name] || 0.05)) return;
      if (name === 'ship' && (this.paused || t - this.last.ship < 1 + 2.6 * this.energy)) return;
      this.last[name] = t;
      const side = Number.isFinite(pan) ? pan * 0.73 : 0;
      this.foley?.play(accents[name] || name, 1, side);
      const hit = (wave, f, gain, length, end = f, delay = 0, attack) =>
        this.voice(this.sfx, t + delay, wave, f, gain, length, side, end, attack);
      const ring = (notes, gain, length, spacing = 0.078, delay = 0) =>
        notes.forEach((note, i) => {
          const f = hz(note);
          hit(this.bell, f, gain, length, f, delay + i * spacing, 0.012);
          hit('sine', f * 2.012, gain * 0.15, length * 0.51, f * 2, delay + i * spacing);
        });
      const latch = (delay, strength) => {
        hit('noise', 3150, 0.16 * strength, 0.106, 1130, delay);
        hit('triangle', 710, 0.083 * strength, 0.147, 478, delay + 0.012);
      };
      switch (name) {
        case 'click':
          latch(0, 1.12);
          break;
        case 'select':
          latch(0, 0.58);
          ring([64, 71], 0.094, 0.29, 0.044);
          break;
        case 'place':
          hit(this.motor, 149 + Math.random() * 21, 0.32, 0.58, 69);
          hit('noise', 1590, 0.22, 0.32, 265);
          hit(this.reed, 119, 0.092, 0.41, 278, 0.022, 0.072);
          latch(0.132, 0.97);
          break;
        case 'belt': {
          const roller = this.rollers++ % 5;
          const f = [314, 359, 352, 318, 391][roller] + Math.random() * 16;
          hit('triangle', f, 0.193, 0.17, f * 0.61);
          hit('noise', 1840, 0.16, 0.13, 540);
          if (roller === 0) latch(0.028, 0.5);
          break;
        }
        case 'rotate':
          hit(this.motor, 125, 0.101, 0.28, 256, 0, 0.049);
          hit('noise', 610, 0.124, 0.26, 2590, 0, 0.043);
          latch(0.116, 0.66);
          break;
        case 'delete':
          hit(this.motor, 245, 0.18, 0.4, 81);
          hit('noise', 2220, 0.16, 0.29, 412);
          break;
        case 'undo':
          hit('noise', 630, 0.14, 0.34, 1680, 0, 0.056);
          ring([71, 64], 0.12, 0.47);
          break;
        case 'error':
          hit(this.reed, 188, 0.16, 0.25, 160);
          hit(this.reed, 162, 0.14, 0.28, 129, 0.117);
          break;
        case 'connect':
          latch(0, 0.8);
          ring([55, 62, 67], 0.109, 0.74, 0.055, 0.037);
          break;
        case 'ship': {
          // A pneumatic catch on contact, then a soft note on the nearest
          // sixteenth triplet. Busy lines leave longer gaps between rewards.
          const grid = tick / 2;
          const delay = this.music ? (((this.next - t) % grid) + grid) % grid : 0;
          const step = Math.max(0, this.step - Math.round((this.next - t - delay) / tick));
          const chord = chords[changes[Math.floor(step / 24) % changes.length]];
          const index = [2, 3, 1, 4, 3, 2, 1][this.deliveries++ % 7];
          hit('noise', 1250, 0.094, 0.26, 500);
          ring([chord[index] + 12], 0.103 - 0.043 * this.energy, 1.24, 0, delay);
          hit('sine', hz(chord[0] + 12), 0.089, 0.97, hz(chord[0] + 12), delay);
          break;
        }
        case 'milestone':
          ring([62, 67, 71, 74, 76], 0.131, 1.34, 0.104);
          break;
        case 'research':
          hit('noise', 410, 0.117, 0.89, 3100, 0, 0.29);
          ring([59, 64, 66, 71, 76, 78], 0.104, 1.47, 0.103);
          break;
        case 'expand':
          hit(this.bass, 55, 0.201, 2.18, 73, 0, 0.097);
          hit('noise', 390, 0.192, 1.39, 1950, 0, 0.39);
          for (let i = 0; i < 3; i++) latch(0.14 * i, 0.83);
          ring([50, 57, 62, 67, 71], 0.115, 1.73, 0.121, 0.25);
          break;
        case 'pause':
          ring([69, 62], 0.11, 0.39);
          break;
        case 'resume':
          ring([62, 69], 0.11, 0.39);
          break;
        case 'win':
          hit(this.bass, 98, 0.188, 3.58);
          hit('noise', 490, 0.136, 1.82, 2540, 0, 0.69);
          ring([55, 62, 67, 71, 74, 81, 79], 0.137, 2.68, 0.16);
          ring([62, 67, 71, 74], 0.086, 3.18, 0.061, 1.02);
          break;
      }
    }
  };
})();
