'use strict';
const Hall = (() => {
  const { kit, cols, compute, clamp, hz } = Network;
  const colors = ['#55d5ff', '#cb8bff', '#ffca45', '#ff698c', '#55f6ad', '#ff9858'],
    green = '#54f5bd',
    red = '#ff805d',
    gold = '#ffc157';
  const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const pt = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  const $ = (id) => document.getElementById(id);
  function rect(c, x, y, w, h, r, fill, stroke, width = 1) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) {
      c.lineWidth = width;
      c.strokeStyle = stroke;
      c.stroke();
    }
  }
  function grad(c, y, h, ...colors) {
    const g = c.createLinearGradient(0, y, 0, y + h);
    colors.forEach((co, i) => g.addColorStop(i / (colors.length - 1), co));
    return g;
  }
  function line(c, a, b, color, w) {
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);
    c.lineWidth = w;
    c.strokeStyle = color;
    c.stroke();
  }
  function decal(c, label, x, y, size = 12, col = '#8799a9') {
    c.fillStyle = col;
    c.font = 'bold ' + size + 'px "Courier New",monospace';
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    c.fillText(label, x, y);
  }
  function along(path, s) {
    for (let i = 1; i < path.length; i++) {
      let len = d(path[i - 1], path[i]);
      if (s <= len) return pt(path[i - 1], path[i], s / len);
      s -= len;
    }
    return path.at(-1);
  }
  function pathLength(p) {
    return p.slice(1).reduce((v, b, i) => v + d(b, p[i]), 0);
  }
  function segmentDistance(q, a, b) {
    const l = d(a, b) ** 2 || 1;
    return d(q, pt(a, b, clamp(((q.x - a.x) * (b.x - a.x) + (q.y - a.y) * (b.y - a.y)) / l, 0, 1)));
  }
  function stroke(c, path, color, width, r = 18) {
    c.beginPath();
    c.moveTo(path[0].x, path[0].y);
    for (let j = 1; j < path.length - 1; j++) {
      const a = path[j - 1],
        b = path[j],
        z = path[j + 1];
      c.arcTo(b.x, b.y, z.x, z.y, Math.min(r, d(a, b) / 2, d(b, z) / 2));
    }
    c.lineTo(path.at(-1).x, path.at(-1).y);
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  function soften(points, r) {
    const path = [points[0]];
    for (let i = 1; i < points.length - 1; i++) {
      const a = points[i - 1],
        b = points[i],
        z = points[i + 1];
      const radius = Math.min(r, d(a, b) / 2, d(b, z) / 2);
      const u = pt(b, a, radius / d(a, b)),
        v = pt(b, z, radius / d(b, z));
      for (let j = 0; j <= 5; j++) {
        const t = j / 5;
        path.push(pt(pt(u, b, t), pt(b, v, t), t));
      }
    }
    path.push(points.at(-1));
    return path;
  }
  return class Hall {
    constructor(game) {
      this.g = game;
      this.canvas = $('plant');
      this.c = this.canvas.getContext('2d');
      this.back = document.createElement('canvas');
      this.bounds = {};
      this.hover = null;
      this.dragAt = null;
      this.sprites = {};
      this.flashes = [];
      for (const type of Object.keys(kit)) {
        const img = new Image();
        img.src = game.src(type);
        this.sprites[type] = img;
      }
      this.resize();
    }
    get w() {
      return this.g.lab;
    }
    pos(n) {
      return { x: this.px + this.cw * (n.x + 0.5), y: this.py + this.ch * (n.y + 0.5) };
    }
    name(n) {
      return 'ABCDEF'[n.y] + (n.x + 1);
    }
    resize() {
      const el = $('stage'),
        w = (this.width = el.clientWidth),
        h = (this.height = el.clientHeight);
      if (!w || !h) return;
      const dpi = (this.dpi = Math.min(devicePixelRatio || 1, 2));
      for (const a of [this.canvas, this.back]) {
        a.width = w * dpi;
        a.height = h * dpi;
        a.getContext('2d').scale(dpi, dpi);
      }
      this.cw = (w - 2 * clamp(w * 0.038, 9, 48)) / cols;
      this.ch = Math.min(this.cw * 1.6, (h - 2 * clamp(h * 0.066, 9, 56)) / this.w.s.rows);
      this.sz = Math.min(this.cw * 1.04, this.ch * 0.88, 167);
      this.px = (w - this.cw * cols) / 2;
      this.py = (h - this.ch * this.w.s.rows) / 2;
      this.flashes.length = 0;
      this.drawRoom();
      this.layout();
    }
    drawRoom() {
      const w = this.width,
        h = this.height,
        c = this.back.getContext('2d'),
        { px: x, py: y, cw: a, ch: b } = this;
      const ew = w - x * 2,
        eh = h - y * 2,
        r = Math.min(x, y),
        m = Math.min(1, a / 115, b / 107);
      rect(c, 0, 0, w, h, 0, grad(c, 0, h, '#111d28', '#192937', '#0d1923'));
      // Recessed conduits and cable trays under the raised floor.
      for (let k = 0; k < 2; k++) {
        c.save();
        if (k) {
          c.translate(w, h);
          c.rotate(Math.PI);
        }
        const band = Math.min(30, y * 0.68);
        for (let j = 0; j < 5; j++)
          rect(
            c,
            0,
            (j + 1) * band * 0.15,
            w,
            band * 0.14,
            0,
            grad(c, j * band * 0.15, band * 0.24, '#0b1823', j === 1 ? '#6b5141' : '#30495a', '#07141d'),
          );
        for (let t = 0; t < w; t += a * 0.81) {
          rect(c, t, 0, 10 * m, band * 0.95, 1, '#243644', '#0d1720');
          rect(c, t + 2, 1, 3 * m, band * 0.85, 1, '#4c6070');
          if (t > w * 0.32 && t < w * 0.65)
            rect(c, t + 12 * m, 2, a * 0.6, band * 0.8, 1, '#12202a', '#324455');
        }
        for (let t = x; t < w - x; t += a) {
          rect(
            c,
            t + 3 * m,
            y - 15 * m,
            a - 6 * m,
            14 * m,
            3,
            grad(c, y - 15 * m, 14 * m, '#627786', '#243646', '#101b28'),
            '#0a141d',
            2 * m,
          );
          rect(c, t + a * 0.2, y - 11 * m, a * 0.6, 5 * m, 1, '#0e1b27');
          rect(c, t + a * 0.29, y - 10 * m, a * 0.42, 2 * m, 1, '#8fb6ce');
        }
        for (let t = y; t < h - y - 1; t += b) {
          rect(c, x - 17 * m, t + 2, 16 * m, b - 4, 3, '#334657', '#091723', 2 * m);
          for (let j = 0; j < 11; j++)
            rect(c, x - 14 * m, t + ((j + 1) * b) / 13, 9 * m, 3 * m, 0, '#131f29');
        }
        c.restore();
      }
      rect(c, x - 3 * m, y - 3 * m, ew + 6 * m, eh + 6 * m, 4, '#111e2a', '#617585');
      for (let j = 0; j < this.w.s.rows; j++)
        for (let i = 0; i < cols; i++) {
          const x0 = x + i * a,
            y0 = y + j * b;
          c.save();
          c.translate(x0, y0);
          rect(c, 1, 1, a - 2, b - 2, 4 * m, grad(c, 0, b, '#455a6b', '#283b4b', '#1a2937'));
          rect(
            c,
            1.8,
            2.6,
            a - 3.6,
            b - 6 * m,
            3 * m,
            grad(c, 0, b, (i + j) % 2 ? '#324555' : '#334858', '#26394a'),
          );
          for (let n = 0; n < 2; n++) {
            c.save();
            if (n) {
              c.translate(a, b);
              c.rotate(Math.PI);
            }
            for (const z of [7 * m, a - 7 * m]) {
              rect(c, z - 1.2 * m, 7 * m, 3 * m, 3 * m, 1, '#577080');
              rect(c, z - 1.2 * m, 6 * m, 3 * m, 3 * m, 1, '#192e3b');
            }
            const xx = a * 0.18,
              yy = b * 0.23;
            line(c, { x: xx, y: yy + 10 * m }, { x: xx, y: yy }, '#556b7c', 1.4 * m);
            line(c, { x: xx, y: yy }, { x: xx + 10 * m, y: yy }, '#556b7c', 1.4 * m);
            c.restore();
          }
          const center = { x: a / 2, y: b / 2 };
          for (let k = 0; k < 2; k++)
            line(
              c,
              { x: center.x - 5 * m * k, y: center.y - 5 * m * (1 - k) },
              { x: center.x + 5 * m * k, y: center.y + 5 * m * (1 - k) },
              '#708596',
              1.5 * m,
            );
          if (m > 0.62) decal(c, this.name({ x: i, y: j }), a * 0.5, b * 0.89, 11 * m, '#778c9d');
          if ((i + 2 * j) % 3 === 0)
            for (let z = 0; z < 8; z++)
              rect(c, a * 0.5 + (z - 4) * 5 * m, b * 0.07, 3 * m, 5 * m, 0.5, '#172b3a');
          c.restore();
        }
      for (const tx of [x, w - x])
        for (const ty of [y, h - y]) {
          rect(c, tx - 9 * m, ty - 9 * m, 18 * m, 18 * m, 3, '#e6763b', '#1c242d', 1.8 * m);
          rect(c, tx - 4 * m, ty - 4 * m, 8 * m, 8 * m, 2, '#362e28', '#f7ad75');
        }
      const glow = c.createRadialGradient(w * 0.5, h * 0.35, 0, w * 0.5, h * 0.45, w * 0.72);
      glow.addColorStop(0, '#80c6ff16');
      glow.addColorStop(1, '#04142688');
      c.fillStyle = glow;
      c.fillRect(0, 0, w, h);
      // Aisle lamps cast light in from the upper and lower service trays.
      for (let i = 0; i < cols; i++) {
        for (const edge of [y, h - y]) {
          const mid = x + (i + 0.5) * a,
            top = edge === y;
          const lamp = c.createRadialGradient(mid, edge, 0, mid, edge, a * 0.75);
          lamp.addColorStop(0, '#69dfff26');
          lamp.addColorStop(1, '#3bafff00');
          rect(c, mid - a * 0.75, edge - a * 0.75, a * 1.5, a * 1.5, 0, lamp);
          rect(c, mid - a * 0.19, edge + (top ? -10 : 8) * m, a * 0.38, 2 * m, 1, '#8bdaf6');
        }
      }
    }
    // Try both cable directions through every aisle. Prefer bends that stay
    // clear of existing equipment and avoid sharing a trunk with another fiber.
    path(a, b) {
      const p = this.pos(a),
        q = this.pos(b),
        paths = [];
      const add = (...v) => paths.push(v.filter((n, i) => i === 0 || d(n, v[i - 1]) > 0.01));
      if (p.x === q.x || p.y === q.y) add(p, q);
      for (let i = 0; i <= cols; i++) {
        const x = this.px + i * this.cw;
        add(p, { x, y: p.y }, { x, y: q.y }, q);
      }
      for (let j = 0; j <= this.w.s.rows; j++) {
        const y = this.py + j * this.ch;
        add(p, { x: p.x, y }, { x: q.x, y }, q);
      }
      const cost = (v) => {
        let value = pathLength(v) + v.length * 8;
        for (let j = 1; j < v.length; j++) {
          const l = v[j - 1],
            r = v[j];
          if (j > 1 && j < v.length - 1) value += Math.abs(d(v[0], l) - d(r, v.at(-1))) * 0.2;
          for (const n of this.w.nodes)
            if (n !== a && n !== b && segmentDistance(this.pos(n), l, r) < this.sz * 0.45) value += 1000;
          for (const run of this.wires.values()) {
            for (let t = 0.2; t < 1; t += 0.2)
              if (run.path.slice(1).some((z, k) => segmentDistance(pt(l, r, t), run.path[k], z) < 7))
                value += 50;
          }
        }
        return value;
      };
      return paths.map((v) => [cost(v), v]).sort((u, v) => u[0] - v[0])[0][1];
    }
    layout() {
      const w = this.w;
      this.wires = new Map();
      this.slots = [];
      this.badges = [];
      $('floor').replaceChildren();
      $('wireStats').replaceChildren();
      const put = (parent, cls, x, y) => {
        const el = document.createElement('button');
        el.className = cls;
        el.style.left = x + 'px';
        el.style.top = y + 'px';
        $(parent).append(el);
        return el;
      };
      for (const l of w.links) {
        const path = this.path(w.by(l.a), w.by(l.b)),
          pts = soften(path, this.sz * 0.18),
          length = pathLength(pts);
        this.wires.set(l.uid, { path, pts, length });
        let best = -Infinity,
          place;
        for (let t = 0.2; t <= 0.81; t += 0.05) {
          const p = along(pts, length * t);
          const score =
            Math.min(...w.nodes.map((n) => d(p, this.pos(n))), ...this.badges.map((n) => d(p, n.pos))) -
            Math.abs(t - 0.5) * this.sz * 0.86;
          if (score > best) {
            best = score;
            place = p;
          }
        }
        const el = put('wireStats', 'jack', place.x, place.y);
        el.dataset.wire = l.uid;
        el.setAttribute('aria-label', 'Fiber ' + w.label(l));
        this.badges.push({ pos: place, el, l });
      }
      for (let j = 0; j < w.s.rows; j++)
        for (let i = 0; i < cols; i++) {
          const n = w.at(i, j),
            p = this.pos({ x: i, y: j }),
            el = put('floor', 'bay' + (n ? ' occupied' : ''), p.x, p.y);
          el.dataset.cell = i + ',' + j;
          el.setAttribute(
            'aria-label',
            n ? n.name + ' ' + kit[n.type].name : 'Empty bay ' + this.name({ x: i, y: j }),
          );
          el.style.width = (n ? this.sz * 0.83 : this.cw * 0.9) + 'px';
          el.style.height = (n ? this.sz * 1.05 : this.ch * 0.91) + 'px';
          if (n) {
            el.classList.toggle('stacked', !!w.at(i, j - 1) && this.ch - this.sz * 1.05 < 30);
            el.classList.toggle('narrow', this.cw < 93);
            el.dataset.uid = n.uid;
            el.innerHTML =
              '<img draggable="false" alt="" src="' +
              this.g.src(n.type) +
              '"><span class="rackname"><i></i>' +
              n.name +
              '<em></em></span><span class="health"></span><span class="tag"></span>';
          }
          this.slots.push({ n, el, i, j });
        }
      $('stage').style.setProperty('--unit', this.sz + 'px');
      this.update();
    }
    update() {
      const g = this.g,
        w = this.w;
      const starter = !w.s.ready && !w.s.stage && !w.connected.has(4) && w.by(2) && w.by(4);
      for (const { n, el } of this.slots) {
        if (!n) continue;
        el.classList.toggle('moving', n.uid === g.moving);
        const tag = el.querySelector('.tag'),
          [state] = w.diagnosis(n);
        el.classList.toggle('chosen', n.uid === g.selected || n.uid === g.origin);
        el.classList.toggle('dim', !!g.trace && !g.trace.path.includes(n.uid));
        el.classList.toggle('probed', !!g.trace && g.trace.path.includes(n.uid));
        el.classList.toggle('canLink', g.tool === 'patch' && !!g.origin && !w.patchError(g.origin, n.uid));
        el.classList.toggle('unlit', w.disabled(n) || state === 'Unlinked');
        el.classList.toggle(
          'cue',
          !!starter && n.uid === (g.origin === 2 ? 4 : g.origin === 4 ? 2 : 2) && g.tool === 'patch',
        );
        if (
          starter &&
          g.tool === 'patch' &&
          [2, 4].includes(n.uid) &&
          (!g.origin || [2, 4].includes(g.origin))
        ) {
          el.dataset.step = n.uid === g.origin ? '✓' : g.origin || n.uid === 4 ? '2' : '1';
        } else delete el.dataset.step;
        el.querySelector('em').textContent = n.level > 1 ? ' ' + ['', 'I', 'II', 'III'][n.level] : '';
        el.style.setProperty(
          '--led',
          w.disabled(n) || state === 'Unlinked' ? red : n.queue.length >= 3 || n.temp >= 80 ? gold : green,
        );
        el.classList.toggle('trouble', n.uid === g.issue && !starter && !g.trace);
        const crafting = ['capture', 'trainer', 'registry'].includes(n.type);
        const ready = crafting && ['Recording', 'Training', 'Publishing'].includes(state);
        const level =
          n.type === 'battery'
            ? w.s.research.energy /
              Math.max(
                1,
                80 * w.nodes.reduce((a, v) => a + (v.type === 'battery' && !v.off ? v.level : 0), 0),
              )
            : crafting
              ? Pipeline.progress(w, n)
              : n.load;
        el.style.setProperty('--progress', 100 * level + '%');
        tag.classList.toggle('producing', ready || (!n.off && n.type === 'battery'));
        if (crafting) {
          const cargo = {
            capture: ['Data', colors[2]],
            trainer: ['Model', colors[3]],
            registry: ['Release', colors[4]],
          }[n.type];
          el.style.setProperty('--cargo', cargo[1]);
          if (el.produced !== undefined && el.produced < n.produced && !g.reduced && !g.trace) {
            const b = document.createElement('span');
            b.className = 'batch';
            b.textContent = n.type === 'registry' && w.s.research.autosell ? '+60 cr' : '+1 ' + cargo[0];
            el.append(b);
            b.onanimationend = () => b.remove();
          }
          el.produced = n.produced || 0;
        }
        const metric =
          g.overlay === 'heat' && compute(n)
            ? Math.round(n.temp) + '°C'
            : g.overlay === 'load' && kit[n.type].ports
              ? Math.round(n.load * 100) + '% · Q' + n.queue.length
              : g.overlay === 'power'
                ? (n.type === 'power' ? '+' + 16 * n.level : w.draw(n)) + ' kW'
                : '';
        const compact = this.cw < 93 || el.classList.contains('stacked');
        tag.textContent =
          metric ||
          (n.perimeter && state === 'Online' && !n.queue.length
            ? n.perimeter.feed === 'public'
              ? 'Public'
              : n.perimeter.cdn !== 'off'
                ? 'CDN'
                : 'Firewall'
            : '') ||
          (n.vlan && n.vlan !== 'trunk' && state === 'Online' ? 'VLAN ' + n.vlan : '') ||
          (n.role && n.role !== 'plain' && state === 'Online'
            ? n.role === 'leaf'
              ? 'Leaf'
              : 'Spine'
            : '') ||
          (Traffic.privateSwitch(n) && state === 'Online' ? 'Private' : '') ||
          (Traffic.tiered(w) && n.type === 'cpu' && state === 'Online' && Traffic.role(n, 'api') !== 'exclude'
            ? 'API'
            : '') ||
          (n.type === 'gpu' && state === 'Online' && n.ltm?.ai === 'standby' ? 'AI standby' : '') ||
          (n.opsMode && state === 'Online' ? (compact ? n.opsMode : 'Auto · ' + n.opsMode) : '') ||
          (n.mode === 'auto' && state === 'Online'
            ? compact
              ? 'Auto'
              : 'Auto · ' + (n.clock || 'normal')
            : '') ||
          (n.inference && state === 'Online' ? (compact ? 'AI' : 'Web + AI') : '') ||
          (ready ? (compact ? '×' + (n.produced || 0) : state + ' · ' + (n.produced || 0)) : '') ||
          (!['Online', 'Cooling', 'Supplying', 'Saturated'].includes(state)
            ? state
            : n.queue.length > 2
              ? 'Queue ' + n.queue.length
              : n.mode !== 'normal'
                ? n.mode
                : '');
      }
      for (const { l, el } of this.badges) {
        el.textContent = w.disabled(l)
          ? 'CUT'
          : g.overlay === 'load' || l.queue.length > 1
            ? 'Q ' + l.queue.length
            : Math.round(w.rate(l)) + '/s';
        el.classList.toggle('warn', w.disabled(l) || l.queue.length > 1 || l.load >= 0.98);
        el.classList.toggle('chosen', l.uid === g.selected);
        el.classList.toggle('trouble', l.uid === g.issue && !g.trace);
        el.classList.toggle('dim', !!g.trace && !g.trace.path.includes(l.uid));
        el.hidden = this.sz < 80 && g.overlay !== 'load';
      }
    }
    flash(kind, uid) {
      if (!this.g.reduced) this.flashes.push({ kind, uid, t: performance.now() });
    }
    hit(p) {
      for (const [uid, r] of [...this.wires].reverse())
        if (r.path.slice(1).some((z, k) => segmentDistance(p, r.path[k], z) < 10)) return uid;
      return null;
    }
    draw(now, alpha) {
      const g = this.g,
        w = this.w,
        c = this.c,
        s = this.sz,
        m = clamp(s / 118, 0.47, 1.1),
        start = w.by(g.origin);
      c.drawImage(this.back, 0, 0, this.width, this.height);
      const moving = w.by(g.moving);
      const place = moving?.type || g.tool;
      const slot = this.hover,
        pod = g.tool === 'paste' && slot ? Automation.preview(w, slot.x, slot.y) : null,
        highlight =
          place === 'cool' && slot
            ? { ...slot, level: moving?.level || 1 }
            : w.by(g.selected)?.type === 'cool'
              ? w.by(g.selected)
              : null;
      for (const { n, i: x, j: y } of this.slots) {
        const pt = this.pos({ x, y }),
          a = this.cw * 0.93,
          b = this.ch * 0.93;
        const near =
          highlight &&
          Math.max(Math.abs(x - highlight.x), Math.abs(y - highlight.y)) <= (highlight.level || 1) + 1;
        const hovering = !n && slot && slot.x === x && slot.y === y && kit[place];
        if (n && !g.trace) {
          const heat = g.overlay === 'heat' && compute(n);
          const load = g.overlay === 'load' && kit[n.type].ports;
          const power = g.overlay === 'power';
          if (heat || load || power) {
            const value = heat ? (n.temp - 32) / 52 : load ? n.load : w.draw(n) / 10;
            const tone = w.disabled(n)
              ? '#859cb0'
              : power && n.type === 'power'
                ? green
                : value >= 0.82
                  ? red
                  : value >= 0.58
                    ? gold
                    : '#46cdfd';
            rect(c, pt.x - a / 2, pt.y - b / 2, a, b, 6, tone + '40', tone + 'bc', 2 * m);
          } else if (!w.disabled(n) && w.connected.has(n.uid)) {
            const tone = g.lab.s.surge?.burn
              ? green
              : n.type === 'gpu'
                ? colors[1]
                : n.type === 'cache'
                  ? '#9aff67'
                  : colors[0];
            const pool = c.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, s * 0.8);
            pool.addColorStop(0, tone + '73');
            pool.addColorStop(1, tone + '00');
            c.fillStyle = pool;
            c.fillRect(pt.x - s * 0.8, pt.y - s * 0.8, s * 1.6, s * 1.6);
          }
        }
        if (pod?.cells.some((part) => part.x === x && part.y === y)) {
          rect(
            c,
            pt.x - a / 2,
            pt.y - b / 2,
            a,
            b,
            6,
            pod.error ? '#fc634b30' : '#46ffbb30',
            pod.error ? red : green,
            2,
          );
        }
        if (near || hovering)
          rect(
            c,
            pt.x - a / 2,
            pt.y - b / 2,
            a,
            b,
            6,
            hovering ? '#ffab6027' : '#70dfff20',
            hovering ? '#ffb877' : '#4fccf7',
            1.6,
          );
        if (n) {
          const u = s * 0.85,
            v = s * 0.34;
          rect(c, pt.x - u / 2, pt.y + s * 0.07, u, v, 8, '#0a1724', '#587282', 1.4);
          rect(
            c,
            pt.x - u / 2 + 3,
            pt.y + s * 0.055,
            u - 6,
            v - 4,
            6,
            grad(c, pt.y, v, '#657788', '#263441'),
            '#17212d',
          );
        }
      }
      c.lineCap = 'round';
      c.lineJoin = 'round';
      for (const [uid, r] of this.wires) {
        const l = w.by(uid),
          over = l.queue.length >= 3,
          down = w.disabled(l),
          color =
            uid === g.selected
              ? gold
              : down
                ? red
                : over
                  ? gold
                  : w.s.surge?.burn
                    ? green
                    : [l.a, l.b].some((v) => w.by(v).type === 'gpu')
                      ? '#b991ff'
                      : '#41b5df';
        const traced = g.trace && g.trace.path.includes(uid);
        c.globalAlpha = g.trace && !traced ? 0.24 : 1;
        stroke(c, r.path, '#0e1b28', 13 * m, s * 0.18);
        stroke(c, r.path, '#587787', 9 * m, s * 0.18);
        stroke(c, r.path, '#193143', 6 * m, s * 0.18);
        if (down) c.setLineDash([6, 7]);
        stroke(c, r.path, traced ? colors[g.channel || 0] : color, (traced ? 5 : 2.8) * m, s * 0.18);
        c.setLineDash([]);
        c.globalAlpha = 1;
      }
      if (slot && !slot.uid && kit[place]) {
        const img = this.sprites[place],
          p = this.pos(slot);
        if (img.naturalHeight) {
          const height = s * 0.98,
            width = (height * img.naturalWidth) / img.naturalHeight;
          c.globalAlpha = moving || w.s.cash >= kit[place].cost ? 0.78 : 0.38;
          c.drawImage(img, p.x - width / 2, p.y - height * 0.58, width, height);
          c.globalAlpha = 1;
        }
      }
      if (!g.reduced && this.flashes.length) {
        this.flashes = this.flashes.filter((f) => now - f.t < 620);
        for (const f of this.flashes) {
          const n = w.by(f.uid);
          if (!n) continue;
          const t = clamp((now - f.t) / 620, 0, 1);
          c.globalAlpha = (1 - t) ** 2;
          if (n.type === 'fiber') {
            const r = this.wires.get(n.uid);
            if (r) stroke(c, r.path, green, (10 + 12 * t) * m, s * 0.18);
          } else {
            const p = this.pos(n);
            c.beginPath();
            c.arc(p.x, p.y, s * (0.32 + t * 0.64), 0, Math.PI * 2);
            c.strokeStyle = f.kind === 'upgrade' ? gold : green;
            c.lineWidth = 5 * m;
            c.stroke();
          }
          c.globalAlpha = 1;
        }
      }
      const ghost =
        start ||
        (!g.trace && g.tool === 'patch' && !w.s.ready && !w.s.stage && !w.connected.has(4) && w.by(2));
      if (ghost) {
        let target = start && this.dragAt ? this.dragAt : null;
        if (!target && slot && slot !== ghost && start && slot.uid && !w.patchError(start.uid, slot.uid))
          target = this.pos(slot);
        if (
          !target &&
          !w.s.ready &&
          !w.s.stage &&
          !w.connected.has(4) &&
          w.by(4) &&
          w.by(2) &&
          [2, 4].includes(ghost.uid)
        )
          target = this.pos(w.by(ghost.uid === 2 ? 4 : 2));
        if (target) {
          const p = this.pos(ghost),
            x = (p.x + target.x) / 2;
          const path = [p, { x, y: p.y }, { x, y: target.y }, target];
          c.setLineDash([8 * m, 7 * m]);
          c.lineDashOffset = g.reduced ? 0 : -now * 0.03;
          stroke(c, path, '#ffc177', 3.6 * m, s * 0.18);
          c.setLineDash([]);
          c.lineDashOffset = 0;
          if (!this.dragAt && !slot?.uid) {
            const dir = Math.sign(target.x - p.x),
              towards = dir || 1;
            const xx = target.x - towards * s * 0.69;
            if (dir && Math.abs(target.x - p.x) > s * 1.7) {
              for (const z of [0, 10]) {
                const tip = { x: xx - towards * z * m, y: target.y };
                for (const dy of [-6, 6])
                  line(c, tip, { x: tip.x - 6 * m * towards, y: tip.y + dy * m }, '#ffe2a4', 3 * m);
              }
            }
          }
        }
      }
      if (!g.reduced)
        for (const p of w.pulses) {
          const wire = this.wires.get(p.uid);
          if (
            !wire ||
            w.disabled(w.by(p.uid)) ||
            (g.trace && (!g.trace.path.includes(p.uid) || p.k !== (g.channel || 0)))
          )
            continue;
          const t = (w.s.time + alpha - p.time) / clamp(wire.length / (m * 33), 6, 18);
          if (t >= 1) continue;
          const back = p.from === w.by(p.uid).b;
          const a = along(wire.pts, wire.length * (back ? 1 - t : t)),
            b = along(wire.pts, wire.length * (back ? 1 - Math.max(0, t - 0.05) : Math.max(0, t - 0.05)));
          c.shadowColor = colors[p.k];
          c.shadowBlur = 9 * m;
          line(c, a, b, colors[p.k], 7 * m);
          c.shadowBlur = 0;
          line(c, a, b, '#fff', 2 * m);
        }
    }
  };
})();
