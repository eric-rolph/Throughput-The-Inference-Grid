'use strict';
// Orthographic projection. A cell is 100 x 50 deck units, with its anchor at the floor.
class Deck {
  constructor(canvas) {
    this.el = canvas;
    this.c = canvas.getContext('2d');
    this.ship = new Image();
    this.ship.src = Grid.art('shuttle');
    this.art = {};
    this.zoom = 1;
    this.rot = 0;
    this.pan = [0, 0];
    this.layer = '';
    this.hover = null;
    this.focus = null;
    this.moving = null;
    this.pulses = [];
    this.tool = null;
    this.reduced = false;
    for (const k in Grid.spec) {
      const img = new Image();
      img.src = Grid.art(k);
      this.art[k] = img;
    }
    this.floor = document.createElement('canvas');
    this.floor.width = 2400;
    this.floor.height = 1392;
    this.resize();
  }
  resize() {
    const dpr = (this.dpr = Math.min(devicePixelRatio || 1, 2));
    const w = (this.w = innerWidth),
      h = (this.h = innerHeight);
    this.el.width = Math.round(w * dpr);
    this.el.height = Math.round(h * dpr);
    const rect = (id) => document.getElementById(id).getBoundingClientRect();
    const landscape = h <= 500 && w > h;
    const small = (w <= 760 || (w <= 1050 && w <= h)) && !landscape;
    const top = small ? rect('mission').bottom + (rect('assist').height || 0) + 14 : rect('top').bottom + 8;
    const bottom = (small ? rect('viewtools').top : rect('bottom').top) - 5;
    const left = small ? 7 : rect('mission').right + 6,
      right = small ? 7 : landscape ? 40 : 68;
    this.cx = (w + left - right) / 2;
    this.cy = (top + bottom) / 2 - 4;
    this.fit = Math.max(0.2, Math.min((w - left - right) / 928, (bottom - top) / 526));
    this.align();
  }
  align() {
    this.scale = this.zoom * this.fit;
    this.pan[0] = Math.min(425 * this.scale, Math.max(-425 * this.scale, this.pan[0]));
    this.pan[1] = Math.min(220 * this.scale, Math.max(-220 * this.scale, this.pan[1]));
    this.ox = this.cx + this.pan[0];
    this.oy = this.cy + this.pan[1];
  }
  magnify(f, x = this.cx, y = this.cy) {
    const v = Math.min(2.8, Math.max(0.68, this.zoom * f));
    this.pan = [x - this.cx - ((x - this.ox) * v) / this.zoom, y - this.cy - ((y - this.oy) * v) / this.zoom];
    this.zoom = v;
    this.align();
  }
  reset() {
    this.pan = [0, 0];
    this.zoom = 1;
    this.align();
  }
  point(x, y) {
    for (let k = 0; k < this.rot; k++) [x, y] = [8 - y, x];
    return [(x - y) * 50, (x + y - 8) * 25];
  }
  screen(x, y) {
    const [u, v] = this.point(x, y);
    return [this.ox + u * this.scale, this.oy + v * this.scale];
  }
  pick(mx, my, s, floorOnly = false) {
    const u = (mx - this.ox) / this.scale,
      v = (my - this.oy) / this.scale;
    let x = Math.round(4 + v / 50 + u / 100),
      y = Math.round(4 + v / 50 - u / 100);
    for (let k = 0; k < this.rot; k++) [x, y] = [y, 8 - x];
    if (s.priority && !floorOnly) {
      const b = Grid.get(s, s.priority.id),
        [a, c] = this.point(b.x, b.y);
      if (
        Math.abs(u - a) < Math.max(38, 39 / this.scale) &&
        Math.abs(v - c + 88) < Math.max(16, 12 / this.scale)
      )
        return { x: b.x, y: b.y };
    }
    // A building can be selected by its face as well as its base.
    if (!floorOnly) {
      let best = null,
        front = -Infinity;
      for (const b of s.units) {
        const [a, c] = this.point(b.x, b.y);
        const top = { core: 82, relay: 68, cool: 46, pdu: 62, gpu: 68, cpu: 60, lab: 71, battery: 70 }[b.type];
        const dx = Math.abs(u - a),
          dy = c - v;
        if (dx < 37 && dy > dx * 0.5 - 17 && dy < top - dx * 0.38 && c > front) {
          best = b;
          front = c;
        }
      }
      if (best) return { x: best.x, y: best.y };
    }
    return x >= 0 && x < 9 && y >= 0 && y < 9 ? { x, y } : null;
  }
  pulse(b, color, drop = false) {
    if (b) this.pulses.push({ x: b.x, y: b.y, color, t: this.t || 0, drop });
  }
  poly(pts, fill, line, width = 1, close = true) {
    const c = this.c;
    c.beginPath();
    for (const [x, y] of pts) c.lineTo(x, y);
    if (close) c.closePath();
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (line) {
      c.strokeStyle = line;
      c.lineWidth = width;
      c.stroke();
    }
  }
  line(a, b, color, width = 1) {
    this.poly([a, b], null, color, width, false);
  }
  diamond(x, y, r, fill, line, width = 1) {
    this.poly(
      [
        [x, y - r * 0.5],
        [x + r, y],
        [x, y + r * 0.5],
        [x - r, y],
      ],
      fill,
      line,
      width,
    );
  }
  glow(x, y, r, color, strength = 1, ratio = 1) {
    const c = this.c;
    c.save();
    c.translate(x, y);
    c.scale(1, ratio);
    c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color + '00');
    c.globalAlpha *= strength;
    c.fillStyle = g;
    c.fillRect(-r, -r, 2 * r, 2 * r);
    c.restore();
  }
  // Solar collectors, trusses and the armored deck edge are baked once into a
  // transparent layer. Projection stays fixed when the player rotates the grid.
  bake() {
    const prev = this.c,
      c = (this.c = this.floor.getContext('2d'));
    c.setTransform(2, 0, 0, 2, 1200, 720);
    c.clearRect(-600, -360, 1200, 696);
    c.lineJoin = 'round';
    const rand = Grid.random(654321);
    for (const dir of [-1, 1]) {
      c.save();
      c.scale(dir, 1);
      for (const offset of [0, 118]) {
        c.save();
        c.transform(1, -0.5, 1, 0.5, 140 + offset, -130 + offset * 0.5);
        c.fillStyle = '#162039';
        c.fillRect(-34, -15, 205, 30);
        for (const v of [-13, -5, 7, 13]) {
          c.fillStyle = v === -5 ? '#915931' : '#667c98';
          c.fillRect(-16, v, 180, 3);
        }
        c.fillStyle = '#22314a';
        c.fillRect(46, -54, 155, 108);
        for (let k = 0; k < 3; k++) {
          for (let j = 0; j < 2; j++) {
            const x = 48 + k * 51,
              y = -52 + j * 54;
            c.fillStyle = '#080e24';
            c.fillRect(x, y, 49, 50);
            c.strokeStyle = '#7e99bb';
            c.lineWidth = 1.6;
            c.strokeRect(x, y, 49, 50);
            for (let h = 0; h < 5; h++)
              for (let v = 0; v < 8; v++) {
                c.fillStyle = ['#244078', '#26386a', '#1e315e', '#283f7e'][Math.floor(rand() * 4)];
                c.fillRect(x + 1.5 + h * 9.4, y + 1.4 + v * 6, 8.7, 5.2);
              }
            c.fillStyle = '#7890ce';
            c.fillRect(x + 24, y + 1, 1.1, 48);
          }
        }
        c.restore();
      }
      c.save();
      c.transform(1, -0.5, 0, 1, 0, 222);
      for (let i = 0; i < 9; i++) {
        c.save();
        c.translate(i * 50, 0);
        c.fillStyle = '#060e20';
        c.fillRect(-0.3, 0, 51, 33);
        c.fillStyle = i % 3 === 1 ? '#1c324a' : '#142037';
        c.fillRect(1, 6, 48, 23);
        c.fillStyle = '#36526b';
        c.fillRect(2, 6, 46, 2);
        c.fillStyle = '#0b1221';
        c.fillRect(6, 12, 38, 12);
        if (i % 3 === 1) {
          for (let j = 0; j < 6; j++) {
            c.fillStyle = '#3f617d';
            c.fillRect(8 + j * 6, 13, 3, 10);
          }
        } else {
          c.fillStyle = '#335071';
          c.fillRect(5, 20, 40, 1.5);
          for (let j = 0; j < 3; j++) {
            c.fillStyle = j === 1 ? '#7ad9ff' : '#397caa';
            c.fillRect(9 + j * 11, 15, 9, 2);
          }
        }
        c.fillStyle = '#101829';
        c.fillRect(-4, 4, 8, 31);
        c.fillStyle = '#40607b';
        c.fillRect(-3, 7, 5, 21);
        c.fillStyle = '#788da2';
        c.fillRect(-3, 8, 1, 19);
        if (i % 2 === 0) {
          c.fillStyle = '#ffb55a';
          c.fillRect(-2, 14, 3, 8);
        }
        c.restore();
      }
      c.restore();
      for (const x of [100, 300]) this.glow(x, 239 - x * 0.5, 36, '#43afff', 0.33, 0.8);
      c.restore();
    }
    this.diamond(0, 0, 457, '#0b1425', '#6283a2', 2);
    this.diamond(0, 0, 453, '#13233b', '#263852', 4);
    this.diamond(0, 0, 449, '#0b1324', '#76d9ff', 1.6);
    for (let x = 0; x < 9; x++)
      for (let y = 0; y < 9; y++) {
        const u = (x - y) * 50,
          v = (x + y - 8) * 25;
        const shade = (x + y) % 2;
        this.diamond(u, v, 49, '#0d192d', '#2a3f5b', 1);
        const grad = c.createLinearGradient(u - 20, v - 23, u + 20, v + 24);
        grad.addColorStop(0, shade ? '#334c67' : '#2b435f');
        grad.addColorStop(1, shade ? '#1d304b' : '#192b45');
        this.diamond(u, v - 1, 47.5, grad, '#496480', 0.9);
        this.line([u - 44, v - 1], [u, v - 23], '#6786a4', 0.8);
        this.line([u + 44, v], [u, v + 22], '#122139', 1.3);
        for (const dx of [-35, 35]) this.diamond(u + dx, v - 1, 2.2, '#13273e', '#637f99', 0.45);
        for (const d of [-1, 1]) this.line([u + d * 3, v - 1.5], [u - d * 3, v + 1.5], '#6185a6', 1.1);
        if ((x * 31 + y * 23) % 5 === 0) {
          for (let i = 0; i < 4; i++)
            this.line([u - 16 + i * 4, v + 8 + i * 2], [u - 9 + i * 4, v + 4.5 + i * 2], '#112338', 1.8);
        }
      }
    for (const [a, b] of [
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ]) {
      c.save();
      c.transform(a, -b * 0.5, a, b * 0.5, 0, 226 * b);
      for (let i = 0; i < 9; i++) {
        const x = i * 50;
        c.fillStyle = '#344a60';
        c.fillRect(x, -5, 49, 6);
        c.fillStyle = '#72889b';
        c.fillRect(x + 1, -5, 47, 1);
        if (i % 4 === 0) {
          for (let j = 0; j < 6; j++) {
            this.line([x + 3 + j * 7, 0], [x + 8 + j * 7, -5], '#efad52', 3.3);
          }
        } else {
          c.fillStyle = '#0a1322';
          c.fillRect(x + 7, -4.2, 36, 4);
          c.fillStyle = '#6cdcff';
          c.fillRect(x + 9, -3.3, 32, 1.8);
        }
      }
      c.restore();
    }
    this.c = prev;
    this.baked = true;
  }
  pad(u, v, type) {
    const c = this.c,
      cold = type === 'cold',
      color = cold ? '#7aceff' : '#f6bc60';
    this.diamond(u, v, 33, cold ? '#233f64' : '#433b36', color + '77', 1.4);
    c.save();
    c.translate(u, v);
    c.scale(1, 0.62);
    if (cold) {
      for (let i = 0; i < 6; i++) {
        this.line([0, 0], [0, -13], color, 2.2);
        this.poly(
          [
            [-4, -10],
            [0, -6],
            [4, -10],
          ],
          null,
          color,
          1.7,
          false,
        );
        c.rotate(Math.PI / 3);
      }
    } else
      for (const x of [-6, 4])
        this.poly(
          [
            [x - 3, -10],
            [x + 5, 0],
            [x - 3, 10],
          ],
          null,
          color,
          3.5,
          false,
        );
    c.restore();
  }
  wire(a, b, color, t, flow) {
    const c = this.c,
      mid = this.point(b.x, a.y);
    const start = this.point(a.x, a.y),
      end = this.point(b.x, b.y);
    const pts = [start, mid, end];
    this.poly(pts, null, '#050e1ccc', 6, false);
    this.poly(pts, null, color + '88', 2.6, false);
    if (!flow) return;
    const d1 = Math.abs(mid[0] - start[0]),
      d2 = Math.abs(mid[0] - end[0]);
    for (let i = 0; i < d1 + d2; i += 52) {
      const d = (t * 74 + i) % (d1 + d2);
      const [x, y] = d < d1 ? start : mid,
        [x2, y2] = d < d1 ? mid : end;
      const p = d < d1 ? d / d1 : (d - d1) / d2;
      const u = x + (x2 - x) * p,
        v = y + (y2 - y) * p;
      this.glow(u, v, 8, color, 0.7);
      c.fillStyle = '#ddffff';
      c.fillRect(u - 1.7, v - 1.7, 3.4, 3.4);
    }
  }
  tag(x, y, text, color, main = false) {
    const c = this.c;
    c.save();
    c.translate(x, y);
    const z = Math.max(0.72, (main ? 1 : Math.max(0.72, this.scale)) / this.scale);
    c.scale(z, z);
    c.font = 'bold ' + (main ? 14 : 11) + 'px Saira, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const w = c.measureText(text).width + 12;
    c.beginPath();
    c.roundRect(-w / 2, -10, w, 20, 4);
    c.fillStyle = main ? color : '#091427';
    c.fill();
    c.strokeStyle = color;
    c.lineWidth = 1.2;
    c.stroke();
    c.fillStyle = main ? '#101b2e' : color;
    c.fillText(text, 0, 0.5);
    c.restore();
  }
  traffic(t) {
    const c = this.c;
    if (!this.ship.naturalWidth) return;
    // The service lane runs parallel to the station's port face.
    const cycle = (t + 6) % 26,
      x = -557 + cycle * 38;
    if (x > 160) return;
    c.save();
    c.translate(x, x * 0.5 + 301);
    c.scale(0.215, 0.215);
    c.translate(-256, -256);
    for (const [u, v] of [
      [73, 222],
      [178, 169],
    ]) {
      const length = 205 + Math.sin(t * 15) * 18;
      const trail = c.createLinearGradient(u, v, u - length, v - length * 0.5);
      trail.addColorStop(0, '#adffff');
      trail.addColorStop(0.22, '#4eeaffbd');
      trail.addColorStop(1, '#1885ff00');
      this.poly(
        [
          [u - 12, v + 21],
          [u + 12, v - 20],
          [u - length, v - length * 0.5],
        ],
        trail,
      );
      this.glow(u - 18, v - 8, 99, '#1acbff', 0.7);
    }
    c.drawImage(this.ship, 0, 0, 512, 512);
    this.glow(74, 222, 48, '#62eaff', 0.85);
    this.glow(178, 169, 46, '#62eaff', 0.85);
    c.restore();
  }
  atmosphere(run, t) {
    const c = this.c,
      s = run.s;
    if (s.phase !== 'live') return;
    const e = run.g.event;
    const color = { eclipse: '#735ef8', sun: '#ff6d32', jam: '#cc6cff', rush: '#ffc354', frost: '#63afff' }[e];
    if (color) {
      c.save();
      const g = c.createLinearGradient(0, 0, this.w, this.h * 0.42);
      g.addColorStop(0, color + '55');
      g.addColorStop(0.66, color + '00');
      g.addColorStop(1, color + '20');
      c.fillStyle = g;
      c.fillRect(0, 0, this.w, this.h);
      c.restore();
    }
    if (!run.met() && run.m.seconds - s.time / 10 < 6) {
      c.save();
      c.strokeStyle = '#ff5d44';
      c.lineWidth = 9;
      c.shadowBlur = 56;
      c.shadowColor = '#fd4224';
      c.globalAlpha = 0.24 + 0.18 * Math.sin(t * 8);
      c.strokeRect(0, 0, this.w, this.h);
      c.restore();
    }
  }
  draw(run, t) {
    if (!this.baked) this.bake();
    if (this.reduced) t = 0;
    this.t = t;
    const c = this.c,
      s = run.s,
      tool = this.tool,
      d = this.dpr;
    c.setTransform(d, 0, 0, d, 0, 0);
    c.clearRect(0, 0, this.w, this.h);
    this.atmosphere(run, t);
    c.save();
    c.translate(this.ox, this.oy);
    c.scale(this.scale, this.scale);
    this.traffic(t);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.drawImage(this.floor, -600, -360, 1200, 696);
    if (s.boost || s.vent) {
      const color = s.vent ? '#6ebeff' : '#50ffec';
      this.diamond(0, 0, 457, null, color, 3);
      c.save();
      this.diamond(0, 0, 450, '#00000000');
      c.clip();
      const sweep = ((t * 250) % 700) - 350;
      const g = c.createLinearGradient(0, sweep - 65, 0, sweep + 25);
      g.addColorStop(0, color + '00');
      g.addColorStop(0.75, color + '25');
      g.addColorStop(1, color + '00');
      c.fillStyle = g;
      c.fillRect(-455, sweep - 65, 910, 90);
      c.restore();
    }
    const active = Grid.get(s, this.focus);
    const pointed = this.hover && Grid.at(s, this.hover.x, this.hover.y);
    const area = active || pointed;
    const zones = s.units.filter(Grid.source);
    const showPower = this.layer === 'power' || (tool && Grid.spec[tool].kw > 0);
    const showHeat = this.layer === 'heat' || tool === 'cool';
    const recommended = tool === 'cpu' && s.stage === 0 && s.next === 6 && s.phase === 'plan';
    const hover = this.hover;
    for (let i = 0; i < 81; i++) {
      const x = i % 9,
        y = Math.floor(i / 9),
        b = { x, y };
      const [u, v] = this.point(x, y);
      if (s.pads[i]) this.pad(u, v, s.pads[i]);
      if (showPower) {
        const connected = zones.some((z) => Grid.dist(z, b) <= Grid.range(s, z));
        if (connected) this.diamond(u, v, 47, '#38edcf16', '#52c8bf60');
        else this.diamond(u, v, 48, '#080f227a');
      }
      if (showHeat) {
        const cooled = s.units.some((a) => a.type === 'cool' && a.power && Grid.dist(b, a) <= Grid.range(s, a));
        this.diamond(u, v, 47, cooled ? '#4d9cff59' : '#fd995233', cooled ? '#6aaeff' : '#d3975644');
      }
      for (const h of [area, tool && hover ? { ...hover, type: tool } : null]) {
        if (h && Grid.dist(h, b) <= Grid.range(s, h) && Grid.range(s, h) > 0) {
          const tint = Grid.spec[h.type].color;
          this.diamond(u, v, 46, tint + '32', tint + '99', 1.3);
        }
      }
    }
    const units = s.units.map((b) => ({ b, p: this.point(b.x, b.y) })).sort((a, b) => a.p[1] - b.p[1]);
    for (const { b } of units) {
      for (const hub of zones)
        if (b.feeds[hub.id]) {
          this.wire(hub, b, '#ffc45a', t + b.id, showPower || area === hub || b === area);
        }
    }
    const relays = s.units.filter((b) => b.type === 'relay');
    for (const { b } of units)
      if (b.running && relays.length) {
        const r = relays.reduce((p, a) => (Grid.dist(a, b) < Grid.dist(p, b) ? a : p));
        this.wire(r, b, Grid.spec[b.type].color, t * (s.boost ? 2.2 : 1) + b.id, true);
      }
    if (recommended) {
      const [u, v] = this.point(5, 5);
      this.diamond(u, v, 48, '#45f0cf44', '#80fff0', 2);
      this.diamond(u, v, 39 + Math.sin(t * 5) * 6, null, '#abfff1', 1.5);
    }
    if (hover) {
      const { x, y } = hover,
        [u, v] = this.point(x, y);
      const color = tool && !pointed && Grid.check(s, tool, x, y, this.moving) ? '#ff766a' : '#8dffed';
      this.diamond(u, v, 49, color + '3d', color, 2.8);
      if (tool && !pointed) units.push({ b: { x, y, type: tool, power: true }, p: [u, v], ghost: true });
    }
    if (active) this.diamond(...this.point(active.x, active.y), 49, '#59dfff66', '#eeffff', 2.5);
    this.pulses = this.pulses.filter((p) => t - p.t < 0.6 && !this.reduced);
    for (const pulse of this.pulses) {
      const [u, v] = this.point(pulse.x, pulse.y);
      c.globalAlpha = 1 - (t - pulse.t) / 0.6;
      this.diamond(u, v, 37 + (t - pulse.t) * 74, null, pulse.color, 3);
      c.globalAlpha = 1;
    }
    units.sort((a, b) => a.p[1] - b.p[1]);
    for (const {
      b,
      p: [u, v],
      ghost,
    } of units) {
      const color = Grid.spec[b.type].color,
        alarm = b.issue && !b.off;
      const dim = (!b.power || b.trip || (Grid.isRack(b) && !b.link)) && !ghost;
      const accel = s.priority?.id === b.id && !ghost;
      const hot = b.heat >= 70;
      c.save();
      c.translate(u, v);
      this.diamond(0, 0, 45, '#050c18bb');
      this.glow(0, -3, 61, alarm ? '#ff6043' : color, dim ? 0.1 : accel ? 0.88 : 0.42, 0.5);
      if (hot || accel) this.diamond(0, 0, 47, null, hot ? '#ff634b' : '#ffca68', 3.4);
      if (ghost) c.globalAlpha = 0.57;
      if (dim) c.globalAlpha = 0.46;
      if (this.moving === b.id) c.globalAlpha = 0.33;
      const img = this.art[b.type];
      const pulse = this.pulses.find((a) => a.x === b.x && a.y === b.y);
      const lift = pulse?.drop ? Math.max(0, 1 - (t - pulse.t) / 0.26) ** 2 * 29 : 0;
      if (img.naturalWidth) c.drawImage(img, -75, -112.5 - lift, 150, 150);
      if (!dim && !ghost) {
        if (b.type === 'core') this.glow(0, -74, 34, '#ff8a33', 0.36 + 0.12 * Math.sin(t * 4));
        if (b.type === 'relay') this.glow(-25, -61, 10, color, 0.63 + 0.36 * Math.sin(t * 3));
        if (b.type === 'lab') this.glow(0, -64, 24, color, 0.6);
        if (b.type === 'cool') {
          c.save();
          c.translate(0, -39);
          c.scale(1, 0.51);
          c.rotate(t * 4);
          for (let a = 0; a < 5; a++) {
            c.rotate((2 * Math.PI) / 5);
            this.poly(
              [
                [4, 0],
                [15, -6],
                [21, -3],
                [16, 2],
                [6, 3],
              ],
              '#a7eaff66',
            );
          }
          c.restore();
        }
        if (b.running) {
          this.glow(-10, -19 + Math.sin(t * 3) * 5, 21, color, 0.28);
          if (s.boost) this.glow(0, -38, 51, '#59ffff', 0.45);
        }
      }
      if (!ghost && b.trip) {
        for (let j = 0; j < 6; j++) {
          const f = (t * 0.8 + j / 6) % 1;
          c.globalAlpha = 0.67 * (1 - f);
          c.fillStyle = '#bccbe3';
          c.beginPath();
          c.arc(Math.sin(j * 23 + f * 3) * 11, -55 - f * 62, 3 + f * 10, 0, Math.PI * 2);
          c.fill();
        }
      }
      c.restore();
    }
    for (const pulse of this.pulses) {
      const [u, v] = this.point(pulse.x, pulse.y),
        f = (t - pulse.t) / 0.6;
      c.save();
      c.globalAlpha = 1 - f;
      for (let j = 0; j < 12; j++) {
        const a = j * 2.4;
        const dx = Math.cos(a) * (24 + 44 * f),
          dy = Math.sin(a) * (14 + 21 * f) - (25 + j * 4) * (1 - (2 * f - 1) ** 2);
        this.line([u + dx, v + dy], [u + dx + 3 * Math.cos(a), v + dy - 5], pulse.color, 2.2);
      }
      c.restore();
    }
    // Draw the action marker last, above the badges in dense clusters.
    for (const {
      b,
      p: [u, v],
      ghost,
    } of units.sort((a, b) => Number(a.b.id === s.priority?.id) - Number(b.b.id === s.priority?.id))) {
      if (ghost) continue;
      if (s.priority?.id === b.id) {
        this.tag(
          u,
          v - 88 + Math.sin(t * 4) * 3,
          'Route ' + Math.ceil((s.priority.until - s.time) / 10) + 's',
          '#ffcb6b',
          true,
        );
      } else if (b.issue || (showHeat && Grid.isRack(b)) || (this.layer === 'power' && Grid.source(b))) {
        const msg =
          b.issue === 'Hot' || (!b.issue && Grid.isRack(b))
            ? Math.round(b.heat) + '°'
            : b.issue || b.load + '/' + b.cap + ' kW';
        this.tag(u, v - 63, msg, b.off ? '#a7bed0' : b.issue ? '#ff877b' : '#9de1ff');
      } else if (b.level === 2) {
        c.save();
        c.translate(u + 22, v + 3);
        this.diamond(0, 0, 11, '#041627', '#49858e', 1);
        for (const y of [-1, 2])
          this.poly(
            [
              [-5, y + 1],
              [0, y - 1.5],
              [5, y + 1],
            ],
            null,
            '#7dfcea',
            1.7,
            false,
          );
        c.restore();
      }
    }
    for (const sign of [-1, 1]) {
      for (const x of [50, 250, 450])
        this.glow(sign * x, 243 - x * 0.5, 9, '#ff8c35', 0.45 + 0.3 * Math.sin(t * 3 + x));
    }
    c.restore();
  }
}
