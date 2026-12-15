'use strict';
// All production, inventories and contracts live here. One tick is 50 ms.
const Factory = (() => {
  const W = 12,
    H = 8,
    HZ = 20;
  const dx = [1, 0, -1, 0],
    dy = [0, 1, 0, -1],
    turn = (d, by = 1) => (d + by + 4) % 4;
  const key = (x, y) => x + ',' + y;
  const sector = (x, y) => key(Math.floor(x / W), Math.floor(y / H));
  const shift = (p, d = p.d) => ({ x: p.x + dx[d], y: p.y + dy[d] });
  const direction = (a, b) => dx.findIndex((x, i) => a.x + x === b.x && a.y + dy[i] === b.y);
  const items = [
    { name: 'Data', color: '#58e4ff', price: 0 },
    { name: 'Token', color: '#63ffb7', price: 5 },
    { name: 'Model', color: '#cb9aff', price: 18 },
    { name: 'Core', color: '#ff88a8', price: 52 },
  ];
  const spec = {
    belt: {
      name: 'Belt',
      cost: 0,
      desc: 'Drag a route between machines. Drag across a straight belt to bridge it.',
    },
    source: {
      name: 'Data tap',
      cost: 120,
      kw: 6,
      cycles: 16,
      recipe: [],
      out: 0,
      desc: 'Extracts raw data from a crystal seam.',
    },
    cpu: {
      name: 'CPU',
      cost: 120,
      kw: 12,
      cycles: 25,
      recipe: [1],
      out: 1,
      desc: 'Turns one data packet into a token.',
    },
    gpu: {
      name: 'GPU',
      cost: 220,
      kw: 22,
      cycles: 38,
      recipe: [0, 2],
      out: 2,
      desc: 'Combines two tokens into one model.',
    },
    lab: {
      name: 'Foundry',
      cost: 360,
      kw: 32,
      cycles: 50,
      recipe: [0, 1, 1],
      out: 3,
      desc: 'Fuses a token and a model into a core. Feed it from two sides.',
    },
    split: {
      name: 'Router',
      cost: 35,
      desc: 'Splits a line across open outputs. Select it to set priorities or a filter.',
    },
    hub: {
      name: 'Dock',
      cost: 180,
      kw: 4,
      desc: 'Sells tokens, models and cores from any side. Cannot ship raw data.',
    },
    power: { name: 'Reactor', cost: 195, desc: 'Supplies 80 MW to every connected sector.' },
    cool: {
      name: 'Cooler',
      cost: 140,
      kw: 8,
      desc: 'Speeds up the eight surrounding processors by 50%. One bonus per machine.',
    },
    bridge: { name: 'Bridge', cost: 0, desc: 'Two straight belts cross without mixing their cargo.' },
  };
  const tech = {
    express: ['Express belts', 2, 'Double the speed of every belt and bridge.'],
    chips: ['Parallel compute', 3, 'CPUs work 50% faster.'],
    mining: ['Deep extraction', 3, 'All taps extract 60% faster.'],
    grid: ['Fusion power', 3, 'Reactors generate 50% more power.'],
    wafer: ['Tensor arrays', 4, 'GPUs and foundries work 50% faster.'],
    tier: ['Level III', 4, 'Unlock a third upgrade level for machines and docks.'],
    freight: [
      'Freight relays',
      4,
      'Pair a sending dock with a receiving dock. Transport cargo between sectors without a belt.',
    ],
    agent: ['Auto dispatch', 4, 'Automatically accept the next order of the last type you chose.'],
    trade: ['Premium exports', 5, 'Increase all shipping income by 50%.'],
  };
  const zones = {
    '0,0': ['Home station', '', 1],
    '-1,0': ['Crystal belt', 'source', 1.5],
    '1,0': ['Compute bay', 'cpu', 1.4],
    '0,-1': ['Solar field', 'power', 1.5],
    '0,1': ['Ice shelf', 'lab', 1.55],
    '-1,-1': ['North terminal', 'hub', 1.6],
    '1,-1': ['Tensor ridge', 'gpu', 1.6],
    '1,1': ['Silicon ring', 'source', 1.6],
    '-1,1': ['Deep foundry', 'lab', 1.6],
  };
  const specialty = (b) => {
    const [, type, factor] = zones[sector(b.x, b.y)];
    return b.type === type ? factor : 1;
  };
  const missions = [
    ['First shipment', 'Connect the top line to the dock.', 160, 1, { token: 6 }],
    ['Model training', 'Replace a belt after the CPU with a GPU.', 220, 1, { model: 4 }],
    [
      'Parallel lines',
      'Ship both products. Split the line or build a second one.',
      260,
      2,
      { token: 12, model: 6 },
    ],
    ['Break the limit', 'Upgrade taps and processors. Keep two lines running.', 350, 2, { rate: 65, level: 2 }],
    ['New frontier', 'Open Sectors, expand and ship from both decks.', 460, 2, { active: 2 }],
    ['Core assembly', 'Feed tokens and models into a foundry.', 480, 2, { core: 6 }],
    ['Balanced load', 'Ship all three products from your network.', 550, 3, { token: 24, model: 10, core: 8 }],
    ['Scale out', 'Build a third sector. Upgrade or copy your best line.', 800, 3, { active: 3, rate: 150 }],
    ['Factory network', 'Maintain a high rate while exporting cores.', 1000, 4, { core: 24, rate: 210 }],
    [
      'The inference grid',
      'Operate four sectors at industrial scale.',
      2400,
      5,
      { active: 4, rate: 285, core: 40 },
    ],
  ];
  // Deep orbit rotates between distinct engineering problems. Regional goals
  // share the same rolling 20-second window as the export counter and map.
  function project(number) {
    const cycle = Math.floor((number - 1) / 6);
    const [hint, needs, guide] = [
      [
        'Scale production across your decks.',
        { core: 52 + cycle * 12, rate: Math.min(1200, 325 + cycle * 120) },
        'Increase total exports. Copy a core plant onto a new seam or add cooling and upgrade its bottleneck.',
      ],
      [
        'Ship cargo through freight relays.',
        { freight: Math.min(360, 45 + cycle * 30), model: 20 + cycle * 5 },
        'Research Freight relays. Set two docks on different decks to Send and Receive on the same channel. Run the output to a processor or selling dock. Only completed deliveries in the last 20 seconds count.',
      ],
      [
        'Ship all three products on each target deck.',
        { mixed: Math.min(9, 2 + cycle), core: 42 + cycle * 8 },
        'Each qualifying sector must sell tokens, models and cores in the same 20 seconds. Check the three colored rates under its name on the sector map.',
      ],
      [
        'Balance all three export rates.',
        {
          tokensPerMin: Math.min(600, 180 + cycle * 60),
          modelsPerMin: Math.min(420, 120 + cycle * 45),
          coresPerMin: Math.min(360, 120 + cycle * 30),
        },
        'Hit all three rates in the same 20 seconds. Give each product a dedicated dock or use overflow routers to sell excess inputs.',
      ],
      [
        'Reach 60 exports/min on each target deck.',
        { regional: Math.min(9, 5 + cycle), token: 80 + cycle * 20 },
        'Each qualifying sector must ship at least 20 products in the last 20 seconds. Use the sector map to find the slowest lines.',
      ],
      [
        'Build a network of upgraded core plants.',
        { tuned: Math.min(9, 3 + cycle), active: Math.min(9, 5 + cycle), core: 72 + cycle * 12 },
        'Choose local upgrades in Research. Each qualifying upgraded sector must sell at least one core in the last 20 seconds. Other active sectors can sell any product.',
      ],
    ][(number - 1) % 6];
    return ['Deep orbit ' + number, hint, 1200 + number * 100, 4, needs, guide];
  }
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const laneType = (t) => ['belt', 'split', 'bridge'].includes(t);
  const hasOut = (t) => laneType(t) || !!spec[t].cycles;
  function make(type, x, y, d = 0) {
    return {
      type,
      x,
      y,
      d,
      level: 1,
      input: [0, 0, 0, 0],
      cargo: null,
      over: null,
      clock: 0,
      paid: spec[type].cost,
      stall: 0,
      done: 0,
      policy: 0,
      channel: 0,
      next: 0,
      off: false,
      last: -1000,
      work: false,
    };
  }
  function shape(b) {
    return {
      type: b.type,
      x: b.x,
      y: b.y,
      d: b.d,
      level: b.level,
      paid: b.paid,
      policy: b.policy,
      channel: b.channel,
      off: b.off,
      overDir: b.overDir,
    };
  }
  function seams(sx, sy) {
    const coords =
      sx || sy
        ? [
            [1, 1],
            [1, 4],
            [1, 6],
            [7, 3],
          ]
        : [
            [1, 2],
            [1, 5],
            [8, 6],
          ];
    return coords.map(([x, y]) => ({ x: x + sx * W, y: y + sy * H }));
  }
  function cargo(kind, from) {
    return { kind, from, age: 0 };
  }
  function start() {
    const b = {};
    function add(t, x, y, d = 0) {
      const n = make(t, x, y, d);
      b[key(x, y)] = n;
      return n;
    }
    for (const y of [2, 5]) {
      add('source', 1, y);
      for (const x of [2, 3]) add('belt', x, y).cargo = cargo(0, 2);
      add('cpu', 4, y);
    }
    add('cool', 4, 1);
    add('power', 9, 5);
    add('hub', 10, 2);
    for (const x of [5, 6]) add('belt', x, 2).cargo = cargo(1, 2);
    add('belt', 5, 5).cargo = cargo(1, 2);
    return {
      version: 2,
      tick: 0,
      blocks: b,
      sectors: ['0,0'],
      credits: 740,
      science: 0,
      tech: [],
      totals: [0, 0, 0, 0],
      upgrades: {},
      stage: 0,
      base: [0, 0, 0, 0],
      recent: [],
      order: null,
      orders: 0,
      lastOrder: null,
      auto: false,
      won: false,
      peak: 0,
    };
  }
  class World {
    constructor(data) {
      this.s = data ? clone(data) : start();
      this.s.deliveries ??= [];
      if (this.s.version !== 2 || !this.s.sectors.includes('0,0')) throw Error('Invalid factory save');
      this.history = [];
      this.events = [];
      this.rebuild();
    }
    at(x, y) {
      return this.s.blocks[key(x, y)];
    }
    near(b, d = b.d) {
      const p = shift(b, d);
      return this.at(p.x, p.y);
    }
    has(id) {
      return this.s.tech.includes(id);
    }
    owns(x, y) {
      return this.s.sectors.includes(sector(x, y));
    }
    emit(type, msg, b, more = {}) {
      this.events.push({ type, msg, x: b?.x, y: b?.y, ...more });
    }
    fail(msg) {
      this.emit('error', msg);
      return false;
    }
    tuning(zone) {
      return this.s.upgrades?.[zone] || { speed: 0, efficiency: 0 };
    }
    tuneCost(zone) {
      const t = this.tuning(zone),
        level = t.speed + t.efficiency;
      return { credits: 800 + 750 * level, chips: 3 + level, level };
    }
    tune(zone, type) {
      if (!['speed', 'efficiency'].includes(type) || !this.s.sectors.includes(zone) || this.s.totals[3] < 1)
        return false;
      const cost = this.tuneCost(zone);
      if (cost.level >= 5 || this.s.science < cost.chips || this.s.credits < cost.credits) return false;
      this.s.credits -= cost.credits;
      this.s.science -= cost.chips;
      const a = this.tuning(zone);
      a[type]++;
      this.s.upgrades ??= {};
      this.s.upgrades[zone] = a;
      this.rebuild();
      this.emit('research', zones[zone][0] + ' upgraded');
      return true;
    }
    draw(b) {
      const { efficiency } = this.tuning(sector(b.x, b.y));
      return b.off
        ? 0
        : Math.round((spec[b.type].kw || 0) * [0, 1, 1.6, 2.35][b.level] * (1 - 0.12 * efficiency));
    }
    watts(b) {
      return b.type === 'power' && !b.off ? 80 * b.level * (this.has('grid') ? 1.5 : 1) * specialty(b) : 0;
    }
    upgradeCost(b) {
      return Math.round(spec[b.type].cost * (b.level === 1 ? 0.8 : 1.6));
    }
    maxLevel() {
      return this.has('tier') ? 3 : 2;
    }
    canLevel(b) {
      return !laneType(b.type) && b.level < this.maxLevel();
    }
    rebuild() {
      this.blocks = Object.values(this.s.blocks);
      this.lanes = this.blocks.filter((b) => laneType(b.type));
      this.machines = this.blocks.filter((b) => spec[b.type].cycles);
      this.docks = this.blocks.filter((b) => b.type === 'hub');
      this.seams = this.s.sectors.flatMap((t) => seams(...t.split(',').map(Number)));
      this.load = this.blocks.reduce((a, b) => a + this.draw(b), 0);
      this.capacity = this.blocks.reduce((a, b) => a + this.watts(b), 0);
      this.factor = this.load ? Math.min(1, this.capacity / this.load) : 1;
      this.laneTicks = this.has('express') ? 4 : 8;
      const cooling = this.blocks.filter((b) => b.type === 'cool' && !b.off);
      for (const b of this.machines) {
        b.cooling = 0;
        if (b.type !== 'source')
          for (const c of cooling)
            if (Math.abs(c.x - b.x) <= 1 && Math.abs(c.y - b.y) <= 1)
              b.cooling = Math.max(b.cooling, 0.5 + 0.25 * (c.level - 1));
        const bonus =
          b.type === 'source'
            ? this.has('mining')
              ? 1.6
              : 1
            : b.type === 'cpu'
              ? this.has('chips')
                ? 1.5
                : 1
              : this.has('wafer')
                ? 1.5
                : 1;
        b.speed =
          (1 + 0.2 * this.tuning(sector(b.x, b.y)).speed) *
          specialty(b) *
          bonus *
          (1 + b.cooling) *
          this.factor *
          [0, 1, 1.8, 2.8][b.level];
      }
    }
    // Edits compare complete layouts before spending. Undo restores construction
    // costs and the changed cells only, never past shipments or a second payout.
    plan(changes) {
      const after = new Map(),
        before = new Map();
      let cost = 0;
      for (const change of changes) {
        const { x, y, type } = change,
          k = key(x, y);
        if (!Number.isInteger(x) || !Number.isInteger(y) || !this.owns(x, y))
          return { error: 'Expand into this sector first.' };
        if (after.has(k)) return { error: 'This route doubles back on itself.' };
        const b = this.at(x, y);
        if (!type) {
          if (!b) continue;
        } else {
          if (!spec[type]) return { error: 'Unknown machine.' };
          if (type === 'source' && !this.seams.some((p) => p.x === x && p.y === y))
            return { error: 'Build a tap on a cyan crystal seam.' };
          if (b && !laneType(b.type) && !change.edit) return { error: 'There’s already a machine here.' };
        }
        let n = null;
        if (type) {
          n = make(type, x, y, change.d ?? 0);
          if (change.edit && b) Object.assign(n, clone(b), change);
          else if (type === b?.type) {
            Object.assign(n, clone(b), change);
          } else Object.assign(n, change);
          delete n.edit;
          if (n.channel && !this.has('freight')) return { error: 'Research freight relays first.' };
          if (n.level > this.maxLevel()) return { error: 'Research Level III first.' };
          if (n.type === 'hub' && n.channel >= 0 && n.cargo)
            return { error: 'Let the receiving dock empty first.' };
          if (b?.type === 'belt' && type === 'bridge' && b.cargo) n.cargo = clone(b.cargo);
          if (b?.type === 'belt' && type === 'split' && b.cargo) n.cargo = clone(b.cargo);
          if (b && JSON.stringify(shape(n)) === JSON.stringify(shape(b))) continue;
        }
        before.set(k, b ? shape(b) : { x, y, type: null });
        after.set(k, n);
        cost += (n?.paid || 0) - (b?.paid || 0);
      }
      return {
        after,
        before,
        cost,
        error: cost > this.s.credits ? 'Need ' + (cost - this.s.credits) + ' more credits.' : '',
      };
    }
    build(changes) {
      const p = this.plan(changes);
      if (p.error) return this.fail(p.error);
      if (!p.after.size) return false;
      for (const [k, b] of p.after) {
        if (b) this.s.blocks[k] = b;
        else delete this.s.blocks[k];
      }
      this.s.credits -= p.cost;
      this.history.push({ cells: [...p.before.values()], cost: p.cost });
      if (this.history.length > 80) this.history.shift();
      this.rebuild();
      return true;
    }
    undo() {
      const last = this.history.at(-1);
      if (!last) return this.fail('No edits to undo.');
      if (this.s.credits + last.cost < 0)
        return this.fail('Earn enough credits to restore the removed machines.');
      if (
        last.cells.some(
          (b) =>
            b.type === 'hub' && b.channel >= 0 && this.at(b.x, b.y)?.cargo && this.at(b.x, b.y)?.type === 'hub',
        )
      )
        return this.fail('Let the receiving dock empty before undoing its connection.');
      for (const b of last.cells) {
        const k = key(b.x, b.y);
        if (!b.type) delete this.s.blocks[k];
        else {
          const current = this.s.blocks[k];
          this.s.blocks[k] = Object.assign(current?.type === b.type ? current : make(b.type, b.x, b.y), b);
        }
      }
      this.history.pop();
      this.s.credits += last.cost;
      this.rebuild();
      return true;
    }
    edit(b, opts) {
      return this.build([{ ...shape(b), ...opts, edit: true }]);
    }
    upgrade(b) {
      if (!this.canLevel(b)) return this.fail('Level limit reached.');
      return this.edit(b, { level: b.level + 1, paid: b.paid + this.upgradeCost(b) });
    }
    // The line tool follows a grid path. It can depart a machine, enter a
    // consumer and make perpendicular crossings without rerouting the old line.
    route(path, dir) {
      const list = [];
      for (let i = 0; i < path.length; i++) {
        const { x, y } = path[i],
          b = this.at(x, y);
        const prev = i > 0 ? direction(path[i - 1], path[i]) : -1;
        const d = i < path.length - 1 ? direction(path[i], path[i + 1]) : prev === -1 ? dir : prev;
        if (d < 0 || (i && prev < 0)) return { error: 'Keep the belt connected.' };
        if (b && !laneType(b.type)) {
          if (i === 0 && (hasOut(b.type) || b.channel < 0) && path.length > 1) {
            if (b.d !== d) list.push({ ...shape(b), edit: true, d });
          } else if (i !== path.length - 1 || b.type === 'source' || b.type === 'cool' || b.type === 'power')
            return { error: 'Route around the machine.' };
          continue;
        }
        if (b && i === path.length - 1 && i > 0 && b.d !== turn(prev, 2)) continue;
        if (b?.type === 'bridge') {
          if (i && prev !== d) return { error: 'Bridges only carry straight lines.' };
          list.push({ ...shape(b), edit: true, ...(d % 2 === b.d % 2 ? { d } : { overDir: d }) });
        } else if (b?.type === 'belt' && prev === d && d % 2 !== b.d % 2 && i < path.length - 1)
          list.push({ type: 'bridge', x, y, d: b.d, overDir: d });
        else list.push({ type: b?.type === 'split' ? 'split' : 'belt', x, y, d });
      }
      return { list, ...this.plan(list) };
    }
    expansionPrice() {
      return 340 + 240 * (this.s.sectors.length - 1);
    }
    frontier() {
      const seen = new Set(this.s.sectors),
        out = [];
      for (const k of this.s.sectors) {
        const [x, y] = k.split(',').map(Number);
        for (let i = 0; i < 4; i++) {
          const sx = x + dx[i],
            sy = y + dy[i],
            id = key(sx, sy);
          if (Math.abs(sx) > 1 || Math.abs(sy) > 1 || seen.has(id)) continue;
          seen.add(id);
          out.push({ sx, sy, id });
        }
      }
      return out;
    }
    expand(id) {
      const cost = this.expansionPrice();
      if (!this.frontier().some((b) => b.id === id)) return this.fail('Choose an adjacent sector.');
      if (this.s.credits < cost) return this.fail('Need ' + (cost - this.s.credits) + ' more credits.');
      this.s.credits -= cost;
      this.s.sectors.push(id);
      this.rebuild();
      this.emit('expand', zones[id][0] + ' online · four new seams');
      return true;
    }
    research(id) {
      if (!tech[id] || this.has(id)) return false;
      if (id === 'trade' && !this.s.totals[3])
        return this.fail('Export your first core to unlock premium exports.');
      if (this.s.science < tech[id][1]) return this.fail('Earn more chips from goals or orders.');
      this.s.science -= tech[id][1];
      this.s.tech.push(id);
      if (id === 'agent') {
        this.s.auto = true;
        this.autoOrder();
      }
      this.rebuild();
      this.emit('research', tech[id][0] + ' installed');
      return true;
    }
    orderOffer(kind) {
      const tier = Math.min(5, Math.floor(this.s.orders / 3));
      const qty = [0, 16, 6, 4][kind] + [0, 6, 3, 2][kind] * tier;
      return {
        kind,
        qty,
        reward: [0, 100, 180, 300][kind] + tier * 45,
        chips: kind === 3 ? 3 : kind,
        seconds: 45,
      };
    }
    order(kind) {
      if (this.s.order || ![1, 2, 3].includes(kind)) return false;
      this.s.lastOrder = kind;
      this.s.order = { ...this.orderOffer(kind), start: this.s.tick, base: this.s.totals[kind] };
      return true;
    }
    autoOrder() {
      if (this.s.auto && this.has('agent') && this.s.lastOrder) this.order(this.s.lastOrder);
    }
    rate(kind = null) {
      return this.s.recent.filter((a) => kind === null || a.kind === kind).length * 3;
    }
    activeSectors() {
      return new Set(this.s.recent.map((a) => a.sector)).size;
    }
    sectorRates() {
      const rates = Object.fromEntries(this.s.sectors.map((id) => [id, [0, 0, 0, 0]]));
      for (const sale of this.s.recent) rates[sale.sector][sale.kind] += 3;
      return rates;
    }
    progressValue(type) {
      if (type === 'rate') return this.rate();
      if (type === 'active') return this.activeSectors();
      if (type === 'level') return this.blocks.filter((b) => b.level >= 2).length;
      if (type === 'freight') return this.s.deliveries.length * 3;
      if (type === 'tokensPerMin') return this.rate(1);
      if (type === 'modelsPerMin') return this.rate(2);
      if (type === 'coresPerMin') return this.rate(3);
      return Object.entries(this.sectorRates()).filter(([id, r]) => {
        if (type === 'mixed') return r[1] && r[2] && r[3];
        if (type === 'regional') return r[1] + r[2] + r[3] >= 60;
        if (type === 'tuned') return r[3] && this.tuneCost(id).level > 0;
        return false;
      }).length;
    }
    goal() {
      const i = this.s.stage;
      const extra = this.s.challenge ? i : i >= missions.length ? i - missions.length + 1 : 0;
      const [title, hint, reward, chips, needs, guide] =
        this.s.challenge && !extra
          ? ['Traffic jam', 'Repair the lines in B2 and B3.', 1000, 5, { rate: 320, core: 10, active: 2 }]
          : extra
            ? project(extra)
            : missions[i];
      const parts = Object.entries(needs).map(([type, target]) => {
        const idx = ['data', 'token', 'model', 'core'].indexOf(type);
        const done = idx > 0 ? this.s.totals[idx] - this.s.base[idx] : this.progressValue(type);
        const label =
          idx > 0
            ? items[idx].name + 's'
            : {
                rate: 'Exports/min',
                active: 'Active sectors',
                level: 'Upgrades',
                freight: 'Freight/min',
                mixed: 'Mixed decks',
                regional: 'At 60/min',
                tuned: 'Tuned decks',
                tokensPerMin: 'Tokens/min',
                modelsPerMin: 'Models/min',
                coresPerMin: 'Cores/min',
              }[type];
        return { type, label, target, done, idx };
      });
      return { title, hint, reward, chips, parts, guide };
    }
    progress() {
      const s = this.s;
      if (s.order) {
        const o = s.order;
        if (s.totals[o.kind] - o.base >= o.qty) {
          s.orders++;
          s.credits += o.reward;
          s.science += o.chips;
          s.order = null;
          this.emit(
            'milestone',
            'Order filled · +' + o.reward + ' credits · +' + o.chips + ' chip' + (o.chips > 1 ? 's' : ''),
          );
          this.autoOrder();
        } else if (s.tick - o.start >= o.seconds * HZ) {
          s.order = null;
          this.emit('error', 'Order expired · no penalty');
          this.autoOrder();
        }
      }
      const goal = this.goal();
      if (goal.parts.every((p) => p.done >= p.target)) {
        s.stage++;
        s.base = [...s.totals];
        s.credits += goal.reward;
        s.science += goal.chips;
        const win = s.stage === (s.challenge ? 1 : missions.length);
        if (win) s.won = true;
        this.emit(
          win ? 'win' : 'milestone',
          goal.title +
            ' · +' +
            goal.reward +
            ' credits · +' +
            goal.chips +
            ' chip' +
            (goal.chips > 1 ? 's' : ''),
        );
      }
    }
    ship(b, k) {
      const s = this.s,
        amount = Math.round(items[k].price * (this.has('trade') ? 1.5 : 1));
      s.credits += amount;
      s.totals[k]++;
      b.done++;
      b.last = s.tick;
      s.recent.push({ kind: k, sector: sector(b.x, b.y), tick: s.tick });
      s.peak = Math.max(s.peak, s.recent.length * 3);
      this.emit('ship', '', b, { kind: k, amount });
    }
    receiver(sender) {
      return this.docks.find((b) => b.channel === -sender.channel && !b.off && !b.cargo);
    }
    accepts(n, kind, d) {
      if (!n || n.off) return false;
      if (n.type === 'hub')
        return n.clock <= 0 && this.factor > 0 && (!n.channel ? kind !== 0 : n.channel > 0 && this.receiver(n));
      if (n.type === 'bridge') return n.d === d ? !n.cargo : n.overDir === d && !n.over;
      if (laneType(n.type)) return !n.cargo && n.d !== turn(d, 2);
      const recipe = spec[n.type].recipe;
      return !!recipe?.[kind] && n.input[kind] < recipe[kind] + 2;
    }
    transfer(b, over = false) {
      const slot = over ? 'over' : 'cargo',
        c = b[slot];
      if (!c || b.off || (c.age < this.laneTicks && laneType(b.type))) return;
      let ports = [over ? b.overDir : b.d];
      if (b.type === 'split') {
        const sides = [turn(b.d, 1), turn(b.d, -1)],
          all = [b.d, ...sides];
        if (b.policy === 0) ports = all.slice(b.next).concat(all.slice(0, b.next));
        else if (b.policy === 1) ports = all;
        else ports = b.policy - 2 === c.kind ? [b.d] : sides;
        ports = ports.filter((d) => d !== c.from);
      }
      for (const d of ports) {
        const n = this.near(b, d);
        if (!this.accepts(n, c.kind, d)) continue;
        if (n.type === 'hub') {
          if (n.channel > 0) {
            const receiver = this.receiver(n);
            receiver.cargo = cargo(c.kind, null);
            receiver.cargo.hold = 6;
            receiver.cargo.relayed = c.relayed || sector(n.x, n.y) !== sector(receiver.x, receiver.y);
            n.last = this.s.tick;
            n.done++;
            this.emit('freight', '', receiver, { kind: c.kind });
          } else this.ship(n, c.kind);
          n.clock = 10 / (n.level * specialty(n));
        } else if (laneType(n.type)) {
          const packet = cargo(c.kind, turn(d, 2));
          if (c.relayed) packet.relayed = true;
          n[n.type === 'bridge' && d !== n.d ? 'over' : 'cargo'] = packet;
        } else n.input[c.kind]++;
        // Count each relayed parcel once, on actual delivery. A loop between
        // sending and receiving docks must not earn credit for a transfer.
        if (c.relayed && !laneType(n.type) && !n.channel) this.s.deliveries.push(this.s.tick);
        if (b.type === 'split') b.next = ([b.d, turn(b.d, 1), turn(b.d, -1)].indexOf(d) + 1) % 3;
        b[slot] = null;
        b.stall = 0;
        b.last = this.s.tick;
        if (laneType(b.type) || b.channel < 0) b.done++;
        return;
      }
      b.stall++;
    }
    step() {
      const s = this.s;
      s.tick++;
      while (s.recent.length && s.recent[0].tick <= s.tick - 20 * HZ) s.recent.shift();
      while (s.deliveries.length && s.deliveries[0] <= s.tick - 20 * HZ) s.deliveries.shift();
      for (const b of this.docks) b.clock = Math.max(0, b.clock - this.factor);
      for (const b of this.lanes) {
        if (b.cargo) b.cargo.age++;
        if (b.over) b.over.age++;
      }
      for (const b of this.machines) {
        if (b.off || b.cargo || !b.speed) continue;
        const { recipe, cycles, out } = spec[b.type];
        if (!b.work) {
          if (!recipe.every((need, i) => b.input[i] >= need)) continue;
          recipe.forEach((need, i) => (b.input[i] -= need));
          b.work = true;
        }
        b.clock += b.speed;
        if (b.clock >= cycles) {
          b.cargo = cargo(out, null);
          b.clock -= cycles;
          b.work = false;
          b.done++;
        }
      }
      // Serve the longest-waiting input first, independent of the number of
      // blocks on the board or an output dock's periodic cooldown.
      const waiting = this.blocks.filter((b) => b.cargo || b.over);
      waiting.sort((a, b) => b.stall - a.stall);
      for (const b of waiting) {
        if (b.channel < 0 && !this.factor) continue;
        if (b.cargo?.hold) b.cargo.hold--;
        else if (b.cargo) this.transfer(b);
        if (b.over) this.transfer(b, true);
      }
      if (!(s.tick % 5)) this.progress();
    }
    diagnose(b) {
      const sp = spec[b.type];
      if (b.off) return ['Off', 'Turn on to resume.'];
      if (this.factor < 1 && sp.kw) return ['Low power', 'Add or upgrade a reactor.'];
      if (b.type === 'power') return ['Generating', this.watts(b) + ' MW for all sectors.'];
      if (b.type === 'cool')
        return ['Cooling', 'Boosts adjacent processors by ' + (50 + (b.level - 1) * 25) + '%.'];
      if (b.type === 'hub' && b.channel) {
        if (!this.docks.some((d) => d.channel === -b.channel && !d.off))
          return ['Unpaired', 'Set another dock to the opposite mode on this channel.'];
        if (b.channel > 0 && !this.receiver(b)) return ['Blocked', 'Receiving dock has no free space.'];
        if (b.channel < 0 && b.stall > 12) return ['Blocked', 'Connect the receiver’s output to your line.'];
        return [b.channel < 0 ? 'Receiving' : 'Sending', 'Freight does not count as a sale.'];
      }
      if (b.type === 'hub')
        return [
          this.s.tick - b.last < 60 ? 'Shipping' : 'Waiting',
          'Feed tokens, models or cores from any side.',
        ];
      if (b.stall > 12 && (b.cargo || b.over)) {
        if (b.type === 'bridge') return ['Blocked', 'One crossing is backed up. Check both downstream paths.'];
        const n = this.near(b);
        if (b.type === 'split' && b.policy >= 2)
          return [
            'Blocked',
            'The filter has no free exit for ' +
              items[b.cargo.kind].name.toLowerCase() +
              '. Check the routing rule.',
          ];
        if (n?.type === 'belt' && n.d === turn(b.d, 2))
          return ['Blocked', 'The next belt points back at this one. Inspect it and rotate its output.'];
        if (!n) return ['Open end', 'Continue the belt or rotate its output.'];
        if (
          b.type !== 'split' &&
          ((n.type === 'hub' && !n.channel && b.cargo.kind === 0) ||
            (!laneType(n.type) && n.type !== 'hub' && !spec[n.type].recipe?.[b.cargo.kind]))
        )
          return ['Wrong input', items[b.cargo.kind].name + ' cannot enter ' + spec[n.type].name + '.'];
        return ['Blocked', 'Inspect the next machine or add another output.'];
      }
      if (laneType(b.type))
        return [b.cargo || b.over || this.s.tick - b.last < 40 ? 'Moving' : 'Empty', sp.desc];
      if (!b.work && !b.cargo && sp.recipe?.length) {
        const missing = sp.recipe.findIndex((n, i) => n > b.input[i]);
        if (missing >= 0) return ['Waiting', 'Needs ' + items[missing].name.toLowerCase() + ' input.'];
      }
      return ['Running', sp.desc];
    }
  }
  return {
    W,
    H,
    HZ,
    dx,
    dy,
    turn,
    shift,
    key,
    sector,
    items,
    spec,
    tech,
    missions,
    zones,
    specialty,
    laneType,
    hasOut,
    shape,
    direction,
    seams,
    World,
  };
})();
if (typeof module !== 'undefined') module.exports = Factory;
