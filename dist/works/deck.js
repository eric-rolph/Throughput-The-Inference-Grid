'use strict';
// The view and the simulator use the same tile coordinates, including sectors
// to the left of the initial platform. Only the hull artwork is cached.
const Props = {};
for (const t of ['source', 'cpu', 'gpu', 'hub', 'power', 'lab', 'cool']) {
  const img = new Image();
  img.src = globalThis.factoryArt?.[t] || 'works/props/' + t + '.png';
  Props[t] = img;
}
const Deck = (() => {
  const { W, H, HZ, dx, dy, key, shift, turn, items, spec, laneType, hasOut } = Factory;
  const X = 100,
    Y = 86.6,
    A = '#ffb54f',
    green = '#61ffbf',
    ice = '#80efff',
    pink = '#ff7966';
  const center = (p) => [(p.x + 0.5) * X, (p.y + 0.5) * Y];
  const position = (p, d, offset) => {
    const [x, y] = center(p);
    return [x + dx[d] * offset, y + dy[d] * offset];
  };
  const between = (v, min, max) => Math.max(min, Math.min(v, max));
  function box(c, x, y, w, h, r, fill, line, lw = 1) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (line) {
      c.strokeStyle = line;
      c.lineWidth = lw;
      c.stroke();
    }
  }
  function grad(c, y, h, ...colors) {
    const g = c.createLinearGradient(0, y, 0, y + h);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }
  function path(c, points, fill, line, width = 1) {
    c.beginPath();
    for (const p of points) c.lineTo(...p);
    if (fill) {
      c.closePath();
      c.fillStyle = fill;
      c.fill();
    }
    if (line) {
      c.strokeStyle = line;
      c.lineWidth = width;
      c.stroke();
    }
  }
  function glow(c, x, y, r, col, a = 1) {
    c.save();
    c.globalAlpha *= a;
    c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col);
    g.addColorStop(1, col + '00');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
    c.restore();
  }
  function text(c, label, x, y, color, size = 16) {
    c.font = 'bold ' + size + 'px Space, sans-serif';
    c.fillStyle = color;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(label, x, y);
  }
  function chevron(c, x, y, d, col, w = 8) {
    c.save();
    c.translate(x, y);
    c.rotate((d * Math.PI) / 2);
    path(
      c,
      [
        [-w * 0.7, -w],
        [w * 0.1, -w],
        [w * 0.9, 0],
        [w * 0.1, w],
        [-w * 0.7, w],
        [0, 0],
      ],
      col,
    );
    c.restore();
  }
  function capsule(c, x, y, label, color) {
    c.save();
    c.font = 'bold 15px Space, sans-serif';
    const width = c.measureText(label).width + 16;
    box(c, x - width / 2, y - 12, width, 24, 6, '#0b1323', color, 1.4);
    text(c, label, x, y, color, 15);
    c.restore();
  }
  function renderFloor() {
    const floor = document.createElement('canvas'),
      c = floor.getContext('2d');
    floor.width = 2400;
    floor.height = Math.ceil(Y * H * 2);
    c.scale(2, 2);
    c.fillStyle = '#111a27';
    c.fillRect(0, 0, 1200, Y * H);
    const glint = c.createLinearGradient(145, 0, 940, 718);
    glint.addColorStop(0, '#42647b44');
    glint.addColorStop(0.55, '#101c3300');
    glint.addColorStop(1, '#0d10233b');
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        c.save();
        c.translate(i * X, j * Y);
        const k = (i + j) % 2;
        box(c, 1, 1, 98, Y - 1, 5, '#132436');
        box(
          c,
          1,
          1,
          98,
          Y - 3,
          5,
          grad(c, 0, Y, k ? '#34495e' : '#30455b', k ? '#283b50' : '#25384e'),
          '#46617a',
          0.9,
        );
        path(
          c,
          [
            [1, 11],
            [1, 5],
            [5, 1.5],
            [94, 1.5],
          ],
          null,
          '#87a5b557',
          1,
        );
        for (const x of [8, 92])
          for (const y of [8, Y - 10]) {
            box(c, x - 1.4, y - 1, 2.9, 3.5, 1.4, '#58768c');
            box(c, x - 1.4, y - 1, 2.9, 2.7, 1.2, '#17283e');
          }
        path(
          c,
          [
            [45, Y / 2],
            [55, Y / 2],
          ],
          null,
          '#59748b',
          1.2,
        );
        path(
          c,
          [
            [50, Y / 2 - 5],
            [50, Y / 2 + 5],
          ],
          null,
          '#59748b',
          1.2,
        );
        if ((i * 7 + j * 11) % 9 === 1) {
          for (let a = 0; a < 5; a++) box(c, 32 + a * 8, Y - 15, 5, 7, 1, '#1b2d43', '#435e75', 1);
        } else if ((i * 2 + j * 13) % 7 === 0) {
          path(
            c,
            [
              [10, Y - 19],
              [28, Y - 19],
              [34, Y - 12],
              [61, Y - 12],
            ],
            null,
            '#1b2c3c99',
            1,
          );
        }
        c.restore();
      }
    c.fillStyle = glint;
    c.fillRect(0, 0, W * X, H * Y);
    return floor;
  }
  function rail(c, x, y, d, L) {
    c.save();
    c.translate(x, y);
    c.rotate((d * Math.PI) / 2);
    box(c, -14, -20, L + 28, 20, 4, '#131d2d', '#56738a', 1);
    const count = Math.round(L / 100),
      width = L / count;
    for (let i = 0; i < count; i++) {
      const u = i * width;
      box(c, u, -21, width - 2, 17, 3, grad(c, -21, 18, '#8596a5', '#455c70', '#26354a'), '#111e31');
      box(c, u + 7, -17, width - 15, 10, 2, '#122035');
      if (i % 3 === 1) {
        for (let a = 0; a < 7; a++)
          path(
            c,
            [
              [u + 11 + a * 9, -8],
              [u + 17 + a * 9, -16],
            ],
            null,
            '#e49a43',
            4,
          );
      } else {
        box(c, u + 15, -15, width - 30, 4, 2, '#577791');
        box(c, u + 36, -15, width - 72, 4, 2, '#c8f8ff');
        glow(c, u + width / 2, -13, 17, '#77caff', 0.28);
      }
      box(c, u - 4, -23, 11, 22, 2, '#344c61', '#152439');
      box(c, u - 2, -22, 6, 15, 1, '#758898');
    }
    c.restore();
  }
  function hull(c, w, k) {
    const [sx, sy] = k.split(',').map(Number),
      a = W * X,
      b = H * Y,
      edge = (d) => !w.s.sectors.includes(key(sx + dx[d], sy + dy[d]));
    c.save();
    c.translate(sx * a, sy * b);
    if (edge(1)) {
      box(c, -10, b - 3, a + 19, 48, 8, '#091323', '#465571', 2);
      for (let i = 0; i < W; i++) {
        const x = i * X;
        box(c, x + 2, b + 10, 94, 29, 4, '#213045', '#111b2b');
        box(c, x + 7, b + 18, 83, 16, 3, '#091527');
        if (i % 3 === 1)
          for (let j = 0; j < 5; j++) box(c, x + 14 + j * 15, b + 22, 11, 5, 1, j % 2 ? '#f19e47' : '#ffcb6e');
        else for (let j = 0; j < 9; j++) box(c, x + 12 + j * 8.8, b + 20, 6, 12, 1, '#41536b');
        box(c, x - 7, b + 7, 14, 37, 3, '#2b3f54', '#101e32');
        box(c, x - 3, b + 16, 6, 21, 2, '#435c70');
      }
    }
    if (edge(0)) rail(c, a, 0, 1, b);
    if (edge(1)) rail(c, a, b, 2, a);
    if (edge(2)) rail(c, 0, b, 3, b);
    if (edge(3)) rail(c, 0, 0, 0, a);
    for (const [idx, x, y] of [
      [0, a, b],
      [1, 0, b],
      [2, 0, 0],
      [3, a, 0],
    ]) {
      if (!edge(idx) || !edge(turn(idx))) continue;
      box(c, x - 22, y - 16, 44, 41, 7, '#0b1927', '#101b30', 2);
      box(c, x - 22, y - 22, 44, 38, 6, grad(c, y - 22, 36, '#fdb34c', '#98551d'), '#ffcd86');
      box(c, x - 14, y - 15, 28, 23, 5, '#131f31', '#9c642c');
      box(c, x - 8, y - 10, 16, 10, 3, '#ffe699');
      glow(c, x, y - 4, 26, A, 0.45);
    }
    c.restore();
  }
  function drawItem(c, x, y, k, r = 16) {
    const color = items[k].color;
    c.save();
    c.translate(x, y);
    c.scale(r / 16, r / 16);
    glow(c, 0, 1, 26, color, 0.27);
    if (k === 0) {
      path(
        c,
        [
          [0, -16],
          [13, -2],
          [0, 15],
          [-13, -2],
        ],
        '#10577f',
        '#111c27',
        3,
      );
      path(
        c,
        [
          [0, -16],
          [13, -2],
          [0, 10],
          [-13, -2],
        ],
        color,
        '#a2faff',
        1,
      );
      path(
        c,
        [
          [-13, -2],
          [0, 10],
          [0, -6],
        ],
        '#168ad3',
      );
      path(
        c,
        [
          [0, -16],
          [0, -6],
          [-13, -2],
        ],
        '#d0ffff',
      );
    } else if (k === 3) {
      path(
        c,
        [
          [-14, -7],
          [0, -16],
          [14, -7],
          [14, 8],
          [0, 16],
          [-14, 8],
        ],
        '#d23170',
        '#0c142a',
        3,
      );
      path(
        c,
        [
          [-14, -7],
          [0, -16],
          [14, -7],
          [14, 4],
          [0, 12],
          [-14, 4],
        ],
        color,
        '#ffd4f0',
        2,
      );
      path(
        c,
        [
          [0, -11],
          [7, -2],
          [0, 7],
          [-7, -2],
        ],
        '#fff7c5',
      );
    } else {
      const t = k === 1;
      for (const z of t ? [0] : [6, -2, -10]) {
        box(c, -15, z - 10, 30, t ? 26 : 15, 5, '#091626');
        box(c, -13, z - 9, 26, t ? 23 : 12, 4, t ? '#139b73' : '#6d4ac7');
        box(c, -13, z - 11, 26, t ? 18 : 8, 4, color, t ? '#caffeb' : '#f3daff', 1.8);
        if (t) box(c, -5, z - 6, 10, 8, 2, '#1e956b', '#dafcef');
      }
    }
    c.restore();
  }
  // Connection shapes come from the actual directed graph. The same track is
  // drawn through elbows, merges and the two isolated channels on a bridge.
  function paths(w, b) {
    if (b.type === 'bridge') return [b.d, turn(b.d, 2)];
    const set = new Set([b.d]);
    for (let d = 0; d < 4; d++) {
      const n = w.near(b, d);
      if (!n) continue;
      if (
        (hasOut(n.type) || n.channel < 0) &&
        (n.d === turn(d, 2) || n.type === 'split' || n.overDir === turn(d, 2))
      )
        set.add(d);
      if (b.type === 'split' && (laneType(n.type) || spec[n.type].recipe?.length || n.type === 'hub'))
        set.add(d);
    }
    if (set.size === 1) set.add(turn(b.d, 2));
    return [...set];
  }
  function conveyor(c, dirs, d, phase, raised = false) {
    const len = (i) => (i % 2 ? Y / 2 : X / 2);
    c.lineCap = 'butt';
    for (const [width, color] of [
      [60, '#091523'],
      [54, '#687e90'],
      [48, '#172134'],
      [40, '#2c3c4d'],
    ]) {
      c.beginPath();
      for (const i of dirs) {
        c.moveTo(-dx[i] * 17, -dy[i] * 17);
        c.lineTo(dx[i] * (len(i) + 0.7), dy[i] * (len(i) + 0.7));
      }
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke();
      box(c, -width / 2, -width / 2, width, width, 7, color);
    }
    for (const i of dirs) {
      c.save();
      c.rotate(Math.PI * 0.5 * i);
      for (let r = 0; r < 2; r++) {
        box(c, 30 + r * 9, -26, 6, 2.8, 1, raised ? '#ffe1a3' : '#9daab0');
        box(c, 30 + r * 9, 23.5, 6, 2.8, 1, raised ? '#ffe1a3' : '#9daab0');
      }
      const l = len(i);
      c.beginPath();
      c.rect(0, -20, l, 40);
      c.clip();
      for (let u = -12; u < l + 15; u += 13)
        box(c, u + phase * 13 * (i === d ? 1 : -1), -19, 4, 38, 1, '#152334');
      c.restore();
    }
    chevron(c, dx[d] * 30, dy[d] * 30, d, raised ? '#ffeec1' : '#ffbf64', 9);
  }
  function structure(c, b) {
    const img = Props[b.type];
    if (!img?.naturalWidth) return;
    box(c, -46, -31, 92, 75, 11, '#040c1bcc');
    box(c, -47, -35, 94, 74, 10, '#17293c', '#6c869c', 1);
    c.drawImage(img, -75, -75, 150, 150);
  }
  function machine(c, b, w, time) {
    c.save();
    c.translate(...center(b));
    if (b.off) c.globalAlpha = 0.5;
    structure(c, b);
    const on = !b.off && w.factor > 0;
    if (on) {
      if (b.type === 'cool') {
        c.save();
        c.translate(0, -22.7);
        c.scale(1, 0.866);
        c.rotate(time * 4);
        for (let j = 0; j < 6; j++) {
          c.rotate(Math.PI / 3);
          path(
            c,
            [
              [7, 0],
              [18, -7],
              [30, -6],
              [26, 2],
              [8, 4],
            ],
            '#b9fef957',
          );
        }
        c.restore();
      } else if (b.type === 'source') glow(c, 0, -17, 46, ice, 0.25 + 0.12 * Math.sin(time * 2 + b.x));
      else if (b.type === 'hub') {
        const f = (time * 0.67) % 1;
        c.strokeStyle = 'rgba(255,197,105,' + 0.67 * (1 - f) + ')';
        c.lineWidth = 2;
        c.beginPath();
        c.ellipse(0, -36, 10 + 28 * f, 4 + 9 * f, 0, 0, Math.PI * 2);
        c.stroke();
        glow(c, 0, -36, 16, A, 0.68);
        if (w.s.tick - b.last < 5) glow(c, 0, -10, 68, '#ffc663', 0.5);
      } else if (b.work) {
        const color = items[spec[b.type].out].color;
        glow(c, 0, -20, 34, color, 0.48);
        box(c, -25, 27, 50, 6, 2, '#051323');
        box(c, -24, 28, Math.max(1, (48 * b.clock) / spec[b.type].cycles), 4, 2, color);
      }
    }
    if (hasOut(b.type) || b.channel < 0) {
      const x = dx[b.d] * 41,
        y = dy[b.d] * 36;
      box(c, x - 11, y - 10, 22, 20, 5, '#091421', '#708397', 1.2);
      chevron(c, x, y, b.d, A, 7);
    }
    if (b.level > 1) for (let i = 0; i < b.level - 1; i++) chevron(c, -31, -30 + i * 7, 3, '#fff2aa', 6);
    c.restore();
  }
  function tile(c, p, color, outline = true) {
    const [x, y] = center(p);
    box(c, x - 48, y - 41, 96, 82, 6, color + '35', outline ? color : null, 2.6);
  }
  function parcel(c, b, k, d, progress) {
    const f = k.from,
      p = Math.min(1, progress);
    const tx = dx[f],
      ty = dy[f],
      u = dx[d],
      v = dy[d];
    // Move two edges through the tile center, then queue visibly on the output.
    const a = Math.max(0, 1 - p * 2),
      z = Math.max(0, 2 * p - 1);
    const x = (a * tx + z * u) * 50,
      y = (a * ty + z * v) * 43.3;
    drawItem(c, x, y, k.kind);
  }
  class View {
    constructor(el, w) {
      this.el = el;
      this.w = w;
      this.c = el.getContext('2d');
      this.floor = renderFloor();
      this.focus = { x: W / 2, y: H / 2 };
      this.zoom = 1;
      this.hover = null;
      this.pick = null;
      this.tool = 'belt';
      this.overlay = '';
      this.dir = 0;
      this.drag = null;
      this.future = null;
      this.anim = [];
      this.selected = '0,0';
      this.reduced = false;
      this.resize();
    }
    resize() {
      this.width = innerWidth;
      this.height = innerHeight;
      this.dpr = Math.min(devicePixelRatio || 1, 2);
      this.el.width = this.width * this.dpr;
      this.el.height = this.height * this.dpr;
      const rect = (id) => document.getElementById(id).getBoundingClientRect();
      const landscape = this.height <= 525 && this.width > this.height;
      const portrait = !landscape && (this.width < 740 || this.width / this.height < 1.15);
      const left = portrait ? 8 : rect('goals').right + 12;
      const right = portrait ? 8 : 68;
      const top = portrait ? rect('goals').bottom + 10 : rect('head').bottom + 12;
      const bottom = rect('tools').top - (portrait ? 46 : 39);
      this.mid = [(this.width + left - right) / 2, (top + bottom) / 2];
      this.fit = Math.max(
        0.22,
        Math.min((this.width - left - right) / (X * W + 95), (bottom - top) / (Y * H + 106)),
      );
      this.align();
    }
    align() {
      this.z = this.fit * this.zoom;
      const owned = this.w.s.sectors.map((s) => s.split(',').map(Number));
      const xs = owned.map(([x]) => x * W),
        ys = owned.map(([, y]) => y * H);
      this.focus.x = between(this.focus.x, Math.min(...xs), Math.max(...xs) + W);
      this.focus.y = between(this.focus.y, Math.min(...ys), Math.max(...ys) + H);
      this.ox = this.mid[0] - this.focus.x * X * this.z;
      this.oy = this.mid[1] - this.focus.y * Y * this.z;
    }
    zoomAt(f, x = this.mid[0], y = this.mid[1]) {
      const next = between(this.zoom * f, 0.32, 3.2);
      this.focus.x += ((x - this.mid[0]) * (1 / this.zoom - 1 / next)) / (this.fit * X);
      this.focus.y += ((y - this.mid[1]) * (1 / this.zoom - 1 / next)) / (this.fit * Y);
      this.zoom = next;
      this.align();
    }
    go(k) {
      const [x, y] = k.split(',').map(Number);
      this.selected = k;
      this.focus = { x: (x + 0.5) * W, y: (y + 0.5) * H };
      this.zoom = 1;
      this.align();
    }
    cell(x, y) {
      const p = { x: Math.floor((x - this.ox) / this.z / X), y: Math.floor((y - this.oy) / this.z / Y) };
      return this.w.owns(p.x, p.y) ? p : null;
    }
    screen(p) {
      const [x, y] = center(p);
      return [this.ox + this.z * x, this.oy + this.z * y];
    }
    fx(p, color = '#ffce72', label = '') {
      if (this.anim.length < 60 && p && !this.reduced)
        this.anim.push({ p, color, label, t: performance.now() });
    }
    draw(t, scroll, frac) {
      const c = this.c,
        w = this.w,
        s = w.s;
      const time = this.reduced ? 0 : t;
      if (this.reduced) scroll = 0;
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      c.clearRect(0, 0, this.width, this.height);
      c.save();
      c.translate(this.ox, this.oy);
      c.scale(this.z, this.z);
      c.lineJoin = 'round';
      const visible = (x, y, r = 115) =>
        x >= -this.ox / this.z - r &&
        y >= -this.oy / this.z - r &&
        x <= (this.width - this.ox) / this.z + r &&
        y <= (this.height - this.oy) / this.z + r;
      const sectors = s.sectors.filter((k) => {
        const [x, y] = k.split(',').map(Number);
        return visible((x + 0.5) * W * X, (y + 0.5) * Y * H, 665);
      });
      for (const k of sectors) hull(c, w, k);
      for (const k of sectors) {
        const [sx, sy] = k.split(',').map(Number);
        c.drawImage(this.floor, sx * W * X, sy * H * Y, W * X, H * Y);
      }
      for (const p of w.seams)
        if (!w.at(p.x, p.y)) {
          const [x, y] = center(p);
          glow(c, x, y, 48, ice, 0.3);
          for (const [a, b, r] of [
            [-14, 5, 11],
            [13, 5, 10],
            [0, -6, 14],
          ])
            drawItem(c, x + a, y + b, 0, r);
          if (this.tool === 'source') tile(c, p, ice);
        }
      const under = this.hover && w.at(this.hover.x, this.hover.y);
      const selected = this.pick && w.at(this.pick.x, this.pick.y);
      const cool = this.tool === 'cool' ? this.hover : [under, selected].find((b) => b?.type === 'cool');
      if (cool)
        for (let x = cool.x - 1; x <= cool.x + 1; x++)
          for (let y = cool.y - 1; y <= cool.y + 1; y++) if (w.owns(x, y)) tile(c, { x, y }, ice);
      const blocks = w.blocks.filter((b) => visible(...center(b)));
      const phase = ((scroll * HZ) / (w.laneTicks * 0.14)) % 1;
      for (const b of blocks)
        if (laneType(b.type)) {
          c.save();
          c.translate(...center(b));
          conveyor(c, paths(w, b), b.d, phase);
          if (b.cargo) parcel(c, b, b.cargo, b.d, Math.min(0.83, (b.cargo.age + frac) / w.laneTicks));
          if (b.type === 'bridge') {
            conveyor(c, [b.overDir, turn(b.overDir, 2)], b.overDir, phase, true);
            if (b.over) parcel(c, b, b.over, b.overDir, Math.min(0.83, (b.over.age + frac) / w.laneTicks));
          }
          if (b.type === 'split') {
            box(c, -24, -24, 48, 48, 9, grad(c, -24, 48, '#ffc054', '#dc7616'), '#151a2a', 3);
            for (const dir of [b.d, turn(b.d, 1), turn(b.d, -1)])
              chevron(c, dx[dir] * 14, dy[dir] * 14, dir, '#2c2930', 6);
            if (b.policy >= 2) drawItem(c, 0, 0, b.policy - 2, 10);
            else box(c, -5, -5, 10, 10, 3, b.policy === 1 ? '#fff9ae' : '#473723');
          }
          c.restore();
        }
      for (const b of blocks) if (!laneType(b.type)) machine(c, b, w, scroll);
      for (const b of blocks) {
        const [x, y] = center(b);
        const jam = b.stall > 25;
        if (this.overlay === 'flow') {
          if (!laneType(b.type) || b.stall > 10) {
            const status = w.diagnose(b)[0];
            capsule(c, x, y + 20, status, jam || this.w.factor < 1 ? pink : status === 'Waiting' ? A : green);
          }
        } else if (this.overlay === 'power' && !laneType(b.type)) {
          capsule(
            c,
            x,
            y + 16,
            b.type === 'power' ? '+' + w.watts(b) : '-' + w.draw(b),
            b.type === 'power' ? green : A,
          );
        } else if (b.off) capsule(c, x, y, 'Off', '#e4ecff');
        else if (b.type === 'hub' && b.channel)
          capsule(c, x, y + 19, (b.channel < 0 ? 'IN ' : 'OUT ') + Math.abs(b.channel), ice);
        else if (
          jam &&
          b.cargo &&
          (b.type === 'belt' || b.type === 'split') &&
          (!w.near(b) || !laneType(w.near(b).type))
        ) {
          if (!s.challenge && s.stage === 0 && !w.near(b)) continue;
          box(c, x + 20, y - 36, 25, 23, 7, '#382419', A, 1.7);
          text(c, '!', x + 32, y - 24, A);
        }
      }
      if (
        !s.challenge &&
        s.stage === 0 &&
        w.at(6, 2)?.type === 'belt' &&
        !w.at(7, 2) &&
        w.at(10, 2)?.type === 'hub' &&
        this.tool === 'belt'
      ) {
        const yy = 2.5 * Y;
        c.save();
        c.setLineDash([10, 8]);
        c.lineDashOffset = -time * 18;
        box(c, 703, yy - 32, 290, 64, 12, '#ffc45016', '#ffcd70', 2.4);
        c.restore();
        for (let j = 0; j < 5; j++)
          chevron(c, 742 + j * 54, yy, 0, j === Math.floor(time * 5) % 5 ? '#ffffff' : '#ffcd6f', 12);
        c.save();
        c.translate(845, yy - 64);
        const zoom = Math.max(1, 0.82 / this.z);
        c.scale(zoom, zoom);
        capsule(c, 0, 0, this.z < 0.4 ? 'Tap to connect' : 'Drag a belt to the dock', A);
        c.restore();
      }
      if (
        !s.challenge &&
        s.stage === 1 &&
        this.tool === 'gpu' &&
        !w.blocks.some((b) => b.type === 'gpu') &&
        w.at(7, 2)?.type === 'belt'
      ) {
        tile(c, { x: 7, y: 2 }, A);
        capsule(c, 752, 2.5 * Y - 61, 'Install GPU here', A);
      }
      if (!s.challenge && s.stage === 2 && this.tool === 'hub' && w.at(5, 5) && !w.at(6, 5)) {
        tile(c, { x: 6, y: 5 }, A);
        capsule(c, 650, 5.5 * Y - 61, 'Ship tokens here', A);
      }
      if (selected) tile(c, selected, '#ffbb49');
      if (this.copyRect) {
        const { x, y, w, h } = this.copyRect;
        box(c, x * X, y * Y, w * X, h * Y, 5, '#50e4ff2b', ice, 3);
      }
      if (this.future) {
        for (const b of this.future.changes) {
          if (!b.type) {
            tile(c, b, pink);
            continue;
          }
          const [x, y] = center(b);
          c.save();
          c.translate(x, y);
          c.globalAlpha = 0.79;
          if (laneType(b.type)) conveyor(c, [b.d, turn(b.d, 2)], b.d, phase);
          else structure(c, b);
          if (hasOut(b.type)) chevron(c, dx[b.d] * 39, dy[b.d] * 35, b.d, '#fff5c5', 11);
          c.restore();
          tile(c, b, this.future.error ? pink : green);
        }
      } else if (this.hover) tile(c, this.hover, this.tool === 'delete' ? pink : '#a3ebff');
      const now = performance.now();
      this.anim = this.anim.filter((a) => now - a.t < 760);
      for (const { p, color, label, t: birth } of this.anim) {
        const f = (now - birth) / 760,
          [x, y] = center(p);
        c.save();
        c.globalAlpha = 1 - f * f;
        if (label) capsule(c, x, y - 38 - f * 42, label, color);
        else {
          for (let a = 0; a < 8; a++) {
            const m = (a * Math.PI) / 4;
            const u = x + Math.cos(m) * (28 + f * 44),
              v = y + Math.sin(m) * (18 + f * 40) - 25 * Math.sin(f * Math.PI);
            box(c, u, v, 5, 5, 1, color);
          }
        }
        c.restore();
      }
      c.restore();
    }
  }
  return View;
})();
