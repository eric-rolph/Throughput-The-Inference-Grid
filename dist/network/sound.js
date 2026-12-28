// Patch Bay, an original instrumental in C minor. The audio clock runs
// independently of the simulation, including when the player changes speed.
(() => {
  'use strict';
  const stepTime = 60 / 108 / 4;
  const hz = (note) => 440 * 2 ** ((note - 69) / 12);
  const unit = (v) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0);
  const lockout = { warning: 1.5, recover: 0.7, win: 3, fail: 2, jump: 0.28, upgrade: 0.2 };

  // One bar per letter. Bass, then the close harmony for the electric keys.
  const chords = {
    c: [36, 55, 58, 62, 63], // Cm9
    f: [41, 55, 57, 62, 63], // F13
    a: [32, 55, 58, 60, 63], // Abmaj9
    e: [39, 55, 58, 62, 65], // Ebmaj9
    b: [34, 53, 56, 60, 62], // Bb9
    g: [43, 53, 56, 59, 62], // G7b9
    d: [38, 53, 57, 60, 64], // Dm9
  };
  const chart = ['ccffcebg', 'acebacdg', 'cccfccbg', 'afebafdg'];
  // [sixteenth, note, length in sixteenths]. Each call leaves room for
  // the snare and the answering phrase on the other side of the stereo field.
  const hook = [
    [
      [0, 67, 2],
      [3, 72, 2],
      [6, 75, 3],
      [10, 74, 1],
      [11, 72, 2],
      [14, 70, 2],
    ],
    [
      [2, 67, 2],
      [5, 70, 2],
      [7, 72, 4],
      [13, 66, 1],
      [14, 67, 2],
    ],
    [
      [0, 67, 2],
      [3, 72, 2],
      [6, 75, 3],
      [10, 77, 2],
      [13, 75, 1],
      [14, 74, 2],
    ],
    [
      [2, 72, 4],
      [8, 67, 2],
      [11, 65, 4],
    ],
    [
      [2, 75, 3],
      [6, 72, 2],
      [9, 70, 1],
      [10, 67, 4],
    ],
    [
      [0, 65, 2],
      [3, 67, 3],
      [8, 70, 2],
      [11, 72, 4],
    ],
    [
      [0, 74, 3],
      [5, 72, 2],
      [8, 65, 3],
      [13, 62, 2],
    ],
    [
      [2, 67, 4],
      [8, 65, 1],
      [10, 62, 1],
      [11, 59, 4],
    ],
  ];
  // Bass parts use offsets from the current root and include short ghost notes.
  const basslines = [
    [
      [0, 0, 2.8],
      [3, 12, 1],
      [6, 7, 1.5],
      [8, 0, 2],
      [11, 12, 1],
      [14, 7, 1.6],
    ],
    [
      [0, 0, 1.8],
      [2, 0, 0.6],
      [5, 7, 1.4],
      [7, 12, 2.4],
      [10, 0, 1.6],
      [13, 7, 2],
    ],
    [
      [0, 0, 4],
      [6, 12, 1.5],
      [9, 7, 2.5],
      [13, 0, 2.5],
    ],
    [
      [0, 0, 2],
      [3, 7, 1.8],
      [7, 0, 2],
      [10, 12, 1.5],
      [12, 7, 1],
    ],
  ];

  const accents = { upgrade: 'research' };
  window.NetworkAudio = class NetworkAudio {
    constructor() {
      this.music = 0.55;
      this.effects = 0.72;
      this.energy = this.drive = this.step = this.packets = 0;
      this.paused = this.incident = false;
      this.last = Object.create(null);
    }

    // Called by a gesture handler. Browsers may start suspended or refuse
    // output entirely. The rest of the game must still be playable.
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
          document.addEventListener('visibilitychange', () => {
            if (!this.ctx) return;
            if (!document.hidden) return this.unlock();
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
          this.timer = setInterval(() => this.schedule(), 50);
        }
      } catch {
        this.disabled = true;
        this.ctx?.close().catch(() => {});
        this.ctx = null;
      }
    }

    build() {
      const c = this.ctx;
      const master = c.createDynamicsCompressor();
      master.threshold.value = -14;
      master.knee.value = 11;
      master.ratio.value = 8;
      master.attack.value = 0.0018;
      master.release.value = 0.16;
      master.connect(c.destination);
      const gain = (bus, volume = 1) => {
        const node = c.createGain();
        node.gain.value = volume;
        node.connect(bus);
        return node;
      };
      this.fx = gain(master, this.effects);
      if (window.GridFoley && this.effects) this.foley = new window.GridFoley(this.ctx, this.fx);
      this.fan = gain(this.fx, 0);
      this.musicBus = gain(master, this.paused ? 0 : this.music);
      this.duck = gain(this.musicBus);
      this.band = c.createBiquadFilter();
      this.band.frequency.value = this.paused ? 820 : 10900;
      this.band.Q.value = -3;
      this.band.connect(this.duck);
      this.keys = gain(this.band);
      for (const [steps, pan, level] of [
        [3, -0.6, 0.22],
        [6, 0.6, 0.135],
      ]) {
        const echo = c.createDelay(1);
        echo.delayTime.value = steps * stepTime;
        const low = c.createBiquadFilter();
        low.frequency.value = 2240;
        const wet = gain(echo, level);
        this.keys.connect(echo).connect(low).connect(wet);
        this.route(wet, this.band, pan);
      }

      const wave = (a) => c.createPeriodicWave(new Float32Array(a.length), new Float32Array(a));
      this.bass = wave([0, 1, 0.64, 0.29, 0.063, 0.17, 0.044, 0.08, 0.017, 0.032]);
      this.tine = wave([0, 1, 0.16, 0.22, 0.03, 0.025, 0.072, 0.02]);
      this.lead = wave([0, 1, 0.43, 0.24, 0.14, 0.064, 0.04, 0.032, 0, 0.023]);
      this.pulse = wave([0, 1, 0, 0.29, 0, 0.12, 0, 0.07, 0, 0.032]);
      this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const samples = this.noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

      // A pair of diffuse cooling fans, mostly air with a quiet rotor tone.
      // Independent offsets keep the noise from collapsing to the centre.
      for (const side of [-1, 1]) {
        const air = c.createBufferSource();
        air.buffer = this.noise;
        air.loop = true;
        air.playbackRate.value = 1 + 0.07 * side;
        const filter = c.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 390 + side * 90;
        air.connect(filter);
        this.route(filter, this.fan, side * 0.48);
        air.start(0, Math.random());
        const rotor = c.createOscillator();
        rotor.frequency.value = hz(36) + side * 0.59;
        rotor.connect(gain(this.fan, 0.045));
        rotor.start();
      }
      this.next = c.currentTime + 0.034;
      this.mix();
    }

    setMix(music, effects) {
      this.music = unit(music);
      this.effects = unit(effects);
      if (!this.effects) this.foley?.stop();
      else if (this.fx && window.GridFoley) this.foley ??= new window.GridFoley(this.ctx, this.fx);
      this.mix();
    }

    mix() {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      this.fx.gain.setTargetAtTime(this.effects, t, 0.016);
      this.musicBus.gain.setTargetAtTime(this.music * (this.paused ? 0.17 : 1), t, 0.055);
      this.band.frequency.setTargetAtTime(this.paused ? 820 : 10900, t, 0.15);
      this.fan.gain.setTargetAtTime(this.paused ? 0.003 : this.incident ? 0.027 : 0.015, t, 0.49);
    }

    update(energy, paused, incident) {
      this.energy = unit(energy);
      if (this.paused === !!paused && this.incident === !!incident) return;
      this.paused = !!paused;
      this.incident = !!incident;
      this.mix();
    }

    route(node, bus, side) {
      if (!side || !this.ctx.createStereoPanner) {
        node.connect(bus);
        return;
      }
      const pan = this.ctx.createStereoPanner();
      pan.pan.value = Math.max(-1, Math.min(1, side));
      node.connect(pan).connect(bus);
    }

    // Tone and noise bursts share an envelope. Body is the fraction of the
    // note held before the release. Glide duration is independent of gate time.
    voice(bus, t, sound, f, gain, length, pan = 0, { to = f, glide = 0.055, attack = 0.003, body = 0 } = {}) {
      const c = this.ctx;
      const env = c.createGain();
      let source, pitch;
      if (sound === 'air') {
        source = c.createBufferSource();
        source.buffer = this.noise;
        source.loop = true;
        const filter = c.createBiquadFilter();
        filter.type = 'bandpass';
        pitch = filter.frequency;
        source.connect(filter).connect(env);
      } else {
        source = c.createOscillator();
        if (typeof sound === 'string') source.type = sound;
        else source.setPeriodicWave(sound);
        pitch = source.frequency;
        source.connect(env);
      }
      pitch.setValueAtTime(f, t);
      if (f !== to) pitch.exponentialRampToValueAtTime(to, t + glide);
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(gain, t + attack);
      if (body) env.gain.linearRampToValueAtTime(gain * 0.7, t + length * body);
      env.gain.exponentialRampToValueAtTime(gain * 0.012, t + length * 0.93);
      env.gain.linearRampToValueAtTime(0, t + length);
      this.route(env, bus, pan);
      if (sound === 'air') source.start(t, Math.random() * 2);
      else source.start(t);
      source.stop(t + length + 0.005);
    }

    schedule() {
      const t = this.ctx.currentTime;
      if (this.next < t) this.next = t + 0.02;
      while (this.next < t + 0.19) {
        this.drive += (this.energy - this.drive) * 0.105;
        if (this.music) this.score(this.next + (this.step % 2) * 0.016, this.step);
        this.next += stepTime;
        this.step++;
      }
    }

    harmony(bar) {
      return chords[chart[Math.floor(bar / 8) % 4][bar % 8]];
    }

    score(t, step) {
      const bar = Math.floor(step / 16);
      const part = Math.floor(bar / 8) % 4;
      const pass = Math.floor(bar / 32);
      const slot = step % 16;
      const chord = this.harmony(bar);
      const e = this.drive;
      const bus = this.band;
      const danger = this.incident;
      const breakbeat = part === 2 && bar % 8 < 4 && !danger;
      const rest = bar % 8 === 7 && slot > 11;
      // The keys ring through pauses and thin out behind the lead.
      const stab = slot === 0 || slot === 6 || (slot === 11 && !breakbeat && e > 0.24);
      if (stab && (!this.paused || slot === 0)) {
        const long = slot === 0 && (this.paused || breakbeat || bar % 2 === 0);
        for (let i = 1; i < 5; i++) {
          const f = hz(chord[i]);
          const side = (i % 2 ? 1 : -1) * 0.47;
          this.voice(this.keys, t + i * 0.004, this.tine, f, long ? 0.049 : 0.042, long ? 1.34 : 0.27, side, {
            body: long ? 0.21 : 0.15,
            attack: 0.009,
          });
        }
      }
      if (this.paused) return;
      const bass = basslines[breakbeat ? 2 : (bar + pass) % 4];
      for (const [when, note, gate] of bass) {
        if (slot !== when || rest) continue;
        const f = hz(chord[0] + note);
        const gain = (note === 12 ? 0.126 : 0.184) * (gate < 1 ? 0.58 : 1);
        this.voice(bus, t + 0.008, this.bass, f * 1.055, gain, gate * stepTime, 0, {
          to: f,
          glide: 0.022,
          body: 0.43,
        });
        this.voice(bus, t + 0.006, this.pulse, f * 2, 0.034, 0.084, 0.13);
      }
      if (slot === 15 && bar % 4 === 3 && !breakbeat) {
        const f = hz(this.harmony(bar + 1)[0]);
        this.voice(bus, t, this.bass, f * 1.5, 0.091, 0.135, 0, { to: f, glide: 0.094, body: 0.59 });
      }

      // A call, an answer, then a break. Change register and instrumentation
      // on the next pass instead of repeating the same lead indefinitely.
      const melody = hook[bar % 8];
      if (!breakbeat && (part === 0 || bar % 8 >= 4 || (part === 3 && e > 0.33))) {
        for (const [when, note, gate] of melody) {
          if (slot !== when) continue;
          const f = hz(note - (part === 1 || pass % 3 === 1 ? 12 : 0));
          const side = bar % 2 ? 0.2 : -0.2;
          const lead = (pass + part) % 2 ? this.pulse : this.lead;
          this.voice(
            this.keys,
            t,
            lead,
            f * (gate > 2 ? 0.938 : 1),
            danger ? 0.042 : 0.065,
            gate * stepTime,
            side,
            { to: f, glide: 0.042, attack: 0.009, body: 0.5 },
          );
          if (gate >= 3)
            this.voice(this.keys, t, 'sine', f * 0.501, 0.037, gate * stepTime, -side, { body: 0.38 });
        }
      }

      // Short packet clicks sit between the backbeat and kick.
      if (!rest && (slot === 0 || slot === 10 || (slot === 6 && !breakbeat) || (slot === 14 && e > 0.56))) {
        this.voice(bus, t, 'sine', 156, 0.18 + e * 0.056, 0.27, 0, { to: 50, glide: 0.044 });
        this.voice(bus, t, 'air', 2870, 0.048, 0.042, 0, { to: 510, glide: 0.024 });
      }
      if (slot === 4 || slot === 12) {
        this.voice(bus, t + 0.009, 'triangle', 211, 0.074, 0.137, -0.11, { to: 158 });
        this.voice(bus, t + 0.012, 'air', 2410, 0.092, 0.222, 0.12, { to: 1270 });
        if (e > 0.32) this.voice(bus, t + 0.027, 'air', 1780, 0.067, 0.11, -0.32);
      }
      if ((slot % 4 === 2 || (slot % 2 === 0 && e > 0.34)) && !rest) {
        this.voice(bus, t, 'air', 6850, slot % 4 ? 0.034 : 0.019, slot === 14 ? 0.157 : 0.076, 0.34);
      }
      if ([3, 7, 13].includes(slot) || (e > 0.72 && slot % 2 === 1)) {
        this.voice(bus, t, 'triangle', slot % 3 ? 1120 : 1530, 0.027, 0.045, slot % 3 ? -0.46 : 0.49, {
          to: 479,
          glide: 0.025,
        });
      }
      if (danger) {
        // Tighten the rhythm under an incident without speeding up the clock.
        if (slot % 2 === 0) {
          const f = hz(chord[[2, 1, 3, 1][(slot / 2) % 4]] - 12);
          this.voice(bus, t, this.pulse, f, 0.057, 0.18, slot % 4 ? 0.39 : -0.39, { body: 0.46 });
        }
        if (slot === 11 || slot === 15) {
          this.voice(bus, t, 'air', 890, 0.057, 0.134, 0.28, { to: 4820, glide: 0.097, attack: 0.093 });
        }
      }
    }

    play(kind, pan = 0) {
      if (!this.ctx || !this.effects || document.hidden) return;
      const t = this.ctx.currentTime + 0.005;
      const gap = kind === 'deliver' ? 0.59 + this.drive * 0.98 : lockout[kind] || 0.047;
      if (t - this.last[kind] < gap || (kind === 'deliver' && this.paused)) return;
      const rapidLink = kind === 'link' && t - this.last.link < 0.56;
      const rapidUnlink = kind === 'unlink' && t - this.last.unlink < 0.56;
      this.last[kind] = t;
      const side = Number.isFinite(pan) ? pan * 0.73 : 0;
      this.foley?.play(accents[kind] || kind, 1, side);
      const hit = (wave, f, gain, len, delay = 0, opts) =>
        this.voice(this.fx, t + delay, wave, f, gain, len, side, opts);
      const run = (notes, gap, gain, len, delay = 0) =>
        notes.forEach((n, i) =>
          hit(this.tine, hz(n), gain, len, delay + i * gap, { attack: 0.009, body: 0.12 }),
        );
      const snap = (strength, delay = 0) => {
        hit('air', 3350, 0.145 * strength, 0.069, delay, { to: 840, glide: 0.028 });
        hit('triangle', 686, 0.127 * strength, 0.081, delay + 0.009, { to: 322, glide: 0.03 });
      };
      if (['win', 'fail', 'recover', 'warning'].includes(kind)) {
        const volume = this.duck.gain;
        volume.cancelScheduledValues(t);
        volume.setTargetAtTime(0.38, t, 0.035);
        volume.setTargetAtTime(1, t + (kind === 'win' ? 1.94 : 0.55), 0.26);
      }
      switch (kind) {
        case 'click':
          snap(0.91);
          break;
        case 'select':
          snap(0.61);
          run([67, 72], 0.044, 0.087, 0.178);
          break;
        case 'link':
          snap(rapidLink ? 0.73 : 1.22);
          if (rapidLink) break;
          hit(this.pulse, 142, 0.143, 0.225, 0.019, { to: 261, glide: 0.083 });
          run([60, 67, 74], 0.049, 0.115, 0.31, 0.047);
          break;
        case 'unlink':
          hit('air', 1820, 0.148, 0.21, 0, { to: 630 });
          if (!rapidUnlink) run([70, 65, 60], 0.05, 0.089, 0.243);
          break;
        case 'install':
          hit(this.bass, 165, 0.278, 0.39, 0, { to: 64, glide: 0.097 });
          hit('air', 1260, 0.204, 0.264, 0, { to: 280 });
          snap(1.05, 0.097);
          run([55, 60], 0.057, 0.099, 0.31, 0.154);
          break;
        case 'upgrade':
          snap(0.78);
          hit(this.lead, 98, 0.111, 0.44, 0, { to: 392, glide: 0.218, attack: 0.061 });
          run([60, 63, 67, 72, 79], 0.073, 0.105, 0.62);
          break;
        case 'warning':
          hit('air', 1540, 0.09, 0.062, 0, { to: 520 });
          for (const delay of [0, 0.219]) {
            hit(this.pulse, 233, 0.151, 0.264, delay, { to: 207, glide: 0.13, body: 0.32 });
            hit('sine', 349, 0.062, 0.225, delay);
          }
          break;
        case 'recover':
          run([55, 60, 63, 67, 74], 0.083, 0.12, 0.77);
          hit('sine', hz(48), 0.126, 0.84, 0.222);
          break;
        case 'fail':
          hit('air', 2180, 0.131, 0.76, 0, { to: 207, glide: 0.49 });
          hit(this.bass, hz(48), 0.207, 1.58, 0, { to: hz(32), glide: 0.76 });
          run([67, 63, 60, 55, 48], 0.169, 0.106, 0.86);
          break;
        case 'win':
          hit('air', 870, 0.123, 1.18, 0, { to: 4750, glide: 0.49, attack: 0.37 });
          run([55, 60, 63, 67, 70, 74, 75, 79], 0.087, 0.107, 0.83);
          run([60, 64, 67, 74, 79], 0.042, 0.116, 1.88, 1.05);
          for (const [delay, n] of [
            [0, 36],
            [0.38, 43],
            [0.72, 34],
            [1.04, 36],
          ]) {
            hit(this.bass, hz(n), 0.178, delay > 1 ? 1.64 : 0.32, delay, { body: 0.32 });
          }
          break;
        case 'deliver': {
          const bar = Math.max(0, Math.floor((this.step - 1) / 16));
          const key = [2, 1, 4, 3, 1, 2, 3][this.packets++ % 7];
          const note = this.harmony(bar)[key];
          hit('air', 1210, 0.06, 0.107);
          run([note, note + 12], 0.063, 0.074 - this.drive * 0.028, 0.366);
          break;
        }
        case 'jump':
          hit('air', 235, 0.146, 0.73, 0, { to: 3510, attack: 0.249, glide: 0.39 });
          hit(this.lead, 98, 0.117, 0.53, 0, { to: 523, glide: 0.31, attack: 0.102 });
          snap(0.81, 0.33);
          break;
        case 'pause':
          run([67, 60], 0.066, 0.114, 0.272);
          break;
        case 'resume':
          run([60, 67], 0.066, 0.114, 0.272);
          break;
      }
    }
  };
})();
