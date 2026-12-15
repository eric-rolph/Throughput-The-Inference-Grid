/* Throughput: The Inference Grid. Deterministic orbital simulation, 10 ticks/s.
   This file has no DOM, timers, or audio. The renderer consumes its event queue. */
'use strict';
const Grid = (() => {
  const N = 9,
    HZ = 10;
  const hardware = {
    cpu: ['CPU rack', 300, 14, 1, 2, '#5deaff', 'Processes 2 jobs/s. Low heat, low power.'],
    gpu: ['GPU rack', 750, 34, 3, 5, '#cc97ff', 'Processes 5 jobs/s including GPU orders. Needs cooling.'],
    cool: ['Cooler', 350, 10, 0, 0, '#72bfff', 'Cools racks within 2.5 tiles. Strongest up close.'],
    pdu: ['Power hub', 400, 0, 0, 0, '#ffbf54', 'Adds 90 kW of local power within 3.25 tiles.'],
    relay: ['Uplink', 400, 0, 0, 0, '#39edc5', 'Adds 7 Gbps to the entire station. Self-powered.'],
    battery: ['Battery', 350, 6, 0, 0, '#b8f376', 'Recharges both abilities 50% faster. Bonuses stack.'],
    lab: [
      'Amplifier',
      550,
      16,
      0,
      0,
      '#ff93b6',
      'Boosts adjacent racks by 30%, including diagonals. One per rack.',
    ],
    core: ['Reactor', 0, 0, 0, 0, '#ff9954', 'Supplies 90 kW of local power within 3.25 tiles.'],
  };
  const spec = Object.fromEntries(
    Object.entries(hardware).map(([key, [name, cost, kw, bw, rate, color, desc]]) => [
      key,
      { name, cost, kw, bw, rate, color, desc },
    ]),
  );
  const tools = Object.keys(spec).slice(0, 7);
  const hazards = {
    rush: ['Rush hour', 'Jobs count 50% more. Time your boost.'],
    sun: ['Solar flare', 'All racks gain 26°C of ambient heat.'],
    eclipse: ['Eclipse', 'Local power capacity drops 25%.'],
    jam: ['Signal loss', 'Each uplink loses 2 Gbps.'],
    frost: ['Cold front', 'Racks run 30°C cooler. Boost now.'],
  };
  // Name, duration, total jobs, required GPU jobs (included in total), payout, orbital event, briefing.
  const missions = [
    ['First light', 30, 300, 0, 1050, 'rush', 'Bring the station online for the first colony downlink.'],
    ['PicoChat', 34, 600, 320, 1250, 'sun', 'Keep the colony calling home through a solar flare.'],
    ['Blind orbit', 36, 1080, 500, 1550, 'jam', 'Route navigation data as the relay drifts out of sight.'],
    ['Night side', 38, 1650, 890, 1800, 'eclipse', 'The city below needs power. Run on a smaller grid.'],
    ['Deep archive', 40, 2380, 1420, 2100, 'sun', 'Recover the flight records before the next flare.'],
    ['Nimbus AI', 45, 3350, 2000, 2400, 'jam', 'Train a new flight model and guide the fleet home.'],
  ];
  const perks = {
    copper: ['Heavy busbars', 'Every hub and the reactor supply 25 kW more.', 'power'],
    radius: ['Long reach', 'Extend all power zones by one tile.', 'range'],
    helium: ['Liquid helium', 'All racks run 12°C cooler.', 'cool'],
    optics: ['Fiber weave', 'Every uplink gains 3 Gbps.', 'relay'],
    threads: ['Hyperthreading', 'CPU racks process 60% more jobs.', 'cpu'],
    matrix: ['Tensor cores', 'GPU racks process 22% more jobs.', 'gpu'],
    turbo: ['Redline', 'Overclock lasts 4 seconds longer.', 'boost'],
    grant: ['Capital grant', 'Take 900 credits immediately.', 'coin'],
    salvage: ['Salvage crew', 'Sell any hardware for its full cost.', 'sell'],
    express: ['Fast lane', 'Priority routes pay twice the jobs and credits.', 'bolt'],
    sink: ['Heat sinks', 'Coolers reach another tile and remove 10°C more heat.', 'cool'],
    cell: ['Fast charge', 'Ability recharge speed increases by 75%.', 'battery'],
  };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const key = (x, y) => x + y * N;
  function dailySeed(epoch) {
    // Adjacent dates otherwise give near-identical first LCG samples.
    const value = Math.imul(Math.floor(epoch / 86400000), 0x9e3779b1);
    return (value ^ (value >>> 16)) >>> 0;
  }
  function random(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
  function shuffle(a, seed) {
    const r = random(seed);
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  const clone = (data) => JSON.parse(JSON.stringify(data));
  function newUnit(id, type, x, y, paid = 0, stage = -1) {
    return { id, type, x, y, paid, stage, level: 1, off: false, heat: 24, trip: 0, extra: 0 };
  }
  function create(mode, seed) {
    const units = [
      ['core', 3, 2],
      ['relay', 0, 3],
      ['pdu', 6, 5],
      ['cpu', 4, 4],
      ['gpu', 2, 5],
      ['cool', 2, 4],
    ].map(([t, x, y], i) => newUnit(i, t, x, y, spec[t].cost));
    const pads = {};
    const spots = shuffle(
      Array.from({ length: N * N }, (_, i) => i).filter(
        (i) => !units.some((b) => i === key(b.x, b.y)) && i !== 50,
      ),
      seed,
    );
    for (let i = 0; i < 8; i++) pads[spots[i]] = i < 4 ? 'cold' : 'fast';
    pads[50] = 'fast';
    return {
      mode,
      seed,
      units,
      pads,
      next: units.length,
      stage: 0,
      phase: 'plan',
      cash: 1100,
      perks: [],
      time: 0,
      score: 0,
      stars: 0,
      records: [],
      retry: 0,
      delivery: 0,
      gpu: 0,
      peak: 24,
      trips: 0,
      charge: 1,
      boost: 0,
      vent: 0,
      priority: null,
      routes: 0,
      banked: 0,
      risk: false,
    };
  }
  function mission(s) {
    const i = s.stage,
      extra = Math.max(0, i - 5);
    let [name, seconds, target, gpu, pay, event, brief] = missions[Math.min(i, 5)];
    if (extra) {
      name = 'Orbit ' + (i + 1);
      seconds = 45;
      target = 3350 + extra * 500;
      gpu = 2000 + extra * 240;
      brief = 'Hold the line against increasing demand.';
    }
    if (s.mode === 'daily' || extra) {
      const r = random(s.seed + i * 4391);
      event = ['sun', 'jam', 'eclipse', 'rush', 'frost'][Math.floor(r() * 5)];
      if (!extra) {
        brief = 'Today’s route has different demand and orbital conditions.';
        target = Math.round(target * (0.95 + r() * 0.14));
      }
    }
    const base = target;
    if (s.risk) {
      target = Math.round(target * 1.25);
      pay += 550;
    }
    return {
      name,
      seconds,
      target,
      gpu,
      pay,
      event,
      brief,
      base,
      start: Math.floor(seconds * 0.4),
      end: Math.floor(seconds * 0.4) + 10,
    };
  }
  const isRack = (b) => !!spec[b.type].rate;
  const source = (b) => b.type === 'core' || b.type === 'pdu';
  const has = (s, p) => s.perks.includes(p);
  const range = (s, b) =>
    source(b)
      ? 3.25 + Number(has(s, 'radius'))
      : b.type === 'cool'
        ? 2.5 + Number(has(s, 'sink'))
        : b.type === 'lab'
          ? 1.45
          : 0;
  const get = (s, id) => s.units.find((b) => b.id === id);
  const at = (s, x, y) => s.units.find((b) => b.x === x && b.y === y);
  const canUpgrade = (b) => b.level === 1 && (isRack(b) || source(b) || ['cool', 'relay'].includes(b.type));
  const upgradeCost = (b) => ({ cpu: 250, gpu: 520, cool: 240, pdu: 300, core: 300, relay: 300 })[b.type];
  const watt = (b) => (b.off ? 0 : Math.ceil(spec[b.type].kw * (b.level === 2 ? 1.55 : 1)));
  const network = (b) => (b.off ? 0 : spec[b.type].bw + (isRack(b) && b.level === 2 ? 1 : 0));
  const refund = (s, b) =>
    Math.floor(b.paid * ((b.stage === s.stage && s.phase === 'plan') || has(s, 'salvage') ? 1 : 0.7));
  const liveEvent = (s, m) => (s.time >= m.start * HZ && s.time < m.end * HZ ? m.event : null);

  // Solve power as a small, deterministic flow network. A rack can share
  // overlapping feeds, so a new hub can relieve an already overloaded one.
  function routePower(s, e) {
    const hubs = s.units.filter(source);
    const loads = s.units.filter((b) => watt(b) > 0);
    for (const h of hubs) {
      h.cap = Math.floor(
        (90 + (has(s, 'copper') ? 25 : 0) + (h.level - 1) * 60) * (e === 'eclipse' ? 0.75 : 1),
      );
      h.load = 0;
    }
    for (const b of s.units) {
      b.power = !b.off;
      b.feeds = {};
      b.issue = b.off ? 'Offline' : '';
    }
    const choices = new Map(
      loads.map((b) => [
        b,
        hubs.filter((h) => dist(h, b) <= range(s, h)).sort((u, v) => dist(u, b) - dist(v, b)),
      ]),
    );
    function draw(b, amount, seen) {
      for (const h of choices.get(b)) {
        if (seen.has(h)) continue;
        seen.add(h);
        if (h.load < h.cap) {
          const use = Math.min(amount, h.cap - h.load);
          b.feeds[h.id] = (b.feeds[h.id] || 0) + use;
          h.load += use;
          return use;
        }
        for (const other of loads) {
          if (other === b || !(other.feeds[h.id] > 0)) continue;
          const moved = draw(other, Math.min(amount, other.feeds[h.id]), seen);
          if (moved) {
            other.feeds[h.id] -= moved;
            b.feeds[h.id] = (b.feeds[h.id] || 0) + moved;
            return moved;
          }
        }
      }
      return 0;
    }
    for (const b of loads) {
      let need = watt(b);
      while (need) {
        const got = draw(b, need, new Set());
        if (!got) break;
        need -= got;
      }
      if (need) {
        for (const h of choices.get(b)) h.load -= b.feeds[h.id] || 0;
        b.power = false;
        b.feeds = {};
        b.issue = choices.get(b).length ? 'Hub full' : 'No power';
      }
    }
    return { capacity: hubs.reduce((n, h) => n + h.cap, 0), watts: loads.reduce((n, b) => n + watt(b), 0) };
  }
  function solve(s) {
    const m = mission(s),
      event = liveEvent(s, m);
    const g = routePower(s, event);
    Object.assign(g, { event, rate: 0, gpu: 0, net: 0, link: 0, heat: 24, issues: [], batteries: 0 });
    const racks = s.units.filter(isRack),
      cool = [],
      amp = [];
    for (const b of s.units) {
      b.rate = 0;
      if (!b.power) continue;
      if (b.type === 'relay') {
        b.cap = 7 + (b.level - 1) * 5 + Number(has(s, 'optics')) * 3 - (event === 'jam' ? 2 : 0);
        g.link += b.cap;
      }
      if (b.type === 'cool') cool.push(b);
      if (b.type === 'lab') amp.push(b);
      if (b.type === 'battery') g.batteries++;
    }
    let free = g.link;
    for (const b of racks) {
      const line = network(b);
      b.link = false;
      if (b.power) {
        g.net += line;
        if (free >= line) {
          free -= line;
          b.link = true;
        } else b.issue = 'No link';
      }
      if (b.trip > 0) b.issue = 'Rebooting';
      b.running = b.link && !b.trip;
    }
    for (const b of racks) {
      const gpu = b.type === 'gpu';
      const pad = s.pads[key(b.x, b.y)];
      let temp =
        24 +
        (event === 'sun' ? 26 : event === 'frost' ? -30 : 0) -
        (has(s, 'helium') ? 12 : 0) -
        (pad === 'cold' ? 18 : 0);
      for (const r of racks) {
        if (!r.running) continue;
        const delta = dist(b, r);
        const heat = (r.type === 'gpu' ? 44 : 21) + (r.level - 1) * 14 + (s.boost ? 18 : 0);
        temp += heat * (r === b ? 1 : Math.max(0, 1 - delta / 2.6) * 0.48);
      }
      for (const c of cool) {
        const d = dist(b, c),
          radius = range(s, c);
        if (d <= radius)
          temp -= (45 + 22 * (c.level - 1) + (has(s, 'sink') ? 10 : 0)) * (1 - (0.55 * d) / radius);
      }
      b.target = Math.max(18, temp + b.extra - (s.vent ? 42 : 0));
      if (s.phase === 'plan') b.heat = b.target;
      g.heat = Math.max(g.heat, b.heat);
      b.amped = amp.some((a) => dist(a, b) <= range(s, a));
      if (!b.running) continue;
      let speed = spec[b.type].rate + (b.level - 1) * (gpu ? 3 : 2);
      speed *= gpu ? (has(s, 'matrix') ? 1.22 : 1) : has(s, 'threads') ? 1.6 : 1;
      speed *=
        (b.amped ? 1.3 : 1) * (pad === 'fast' ? 1.25 : 1) * (s.boost ? 1.75 : 1) * (event === 'rush' ? 1.5 : 1);
      if (b.heat >= 70) {
        speed *= b.heat >= 90 ? 0.25 : 0.6;
        b.issue = 'Hot';
      }
      b.rate = speed;
      g.rate += speed;
      if (gpu) g.gpu += speed;
    }
    g.issues = s.units.filter((b) => b.issue && !b.off);
    return g;
  }
  function check(s, type, x, y, move = null) {
    if (!tools.includes(type) || x < 0 || y < 0 || x >= N || y >= N) return 'Outside the deck';
    if (at(s, x, y)) return 'Tile occupied';
    if (move === null && spec[type].cost > s.cash)
      return 'Need ' + (spec[type].cost - Math.floor(s.cash)) + ' more credits';
    if (spec[type].kw && !s.units.some((h) => source(h) && dist(h, { x, y }) <= range(s, h)))
      return 'Build a power hub nearby';
    return '';
  }
  function install(s, type, x, y) {
    const cost = spec[type].cost;
    const b = newUnit(s.next++, type, x, y, cost, s.stage);
    s.units.push(b);
    s.cash -= cost;
    return b;
  }
  function preview(s, type, x, y, move = null) {
    const error = check(s, type, x, y, move);
    if (error) return { error };
    const test = clone(s);
    const b = move === null ? install(test, type, x, y) : Object.assign(get(test, move), { x, y });
    const g = solve(test);
    const h = test.units
      .filter(source)
      .filter((h) => dist(h, b) <= range(test, h))
      .sort((a, c) => (b.feeds[c.id] || 0) - (b.feeds[a.id] || 0))[0];
    let hint = b.issue;
    if (!hint && isRack(b) && b.target >= 70) hint = 'Cooling needed';
    return { hint, b, g, h };
  }

  class Run {
    constructor(mode = 'campaign', seed = 731) {
      this.s = create(mode, seed);
      this.events = [];
      this.undo = [];
      this.checkpoint = clone(this.s);
      this.refresh();
    }
    refresh() {
      this.m = mission(this.s);
      this.g = solve(this.s);
    }
    save() {
      return { version: 1, state: this.s, checkpoint: this.checkpoint };
    }
    static load(data) {
      if (data?.version !== 1 || !data.state?.units?.length || !data.checkpoint?.units?.length)
        throw Error('Incompatible save');
      const r = new Run();
      r.s = clone(data.state);
      r.checkpoint = clone(data.checkpoint);
      r.refresh();
      return r;
    }
    emit(type, text, id) {
      this.events.push({ type, text, id });
    }
    change() {
      if (this.s.phase === 'plan') {
        if (this.undo.length >= 60) this.undo.shift();
        this.undo.push(clone(this.s));
      }
    }
    revert() {
      if (!this.undo.length || this.s.phase !== 'plan') return false;
      this.s = this.undo.pop();
      this.refresh();
      return true;
    }
    build(type, x, y) {
      if (!['plan', 'live'].includes(this.s.phase)) return false;
      const error = check(this.s, type, x, y);
      if (error) {
        this.emit('error', error);
        return false;
      }
      this.change();
      const b = install(this.s, type, x, y);
      this.refresh();
      this.emit('place', '', b.id);
      return true;
    }
    move(id, x, y) {
      const s = this.s,
        b = get(s, id);
      if (s.phase !== 'plan' || !b || b.type === 'core') return false;
      const error = check(s, b.type, x, y, id);
      if (error) {
        this.emit('error', error);
        return false;
      }
      this.change();
      b.x = x;
      b.y = y;
      this.refresh();
      this.emit('place', '', id);
      return true;
    }
    action(id, kind) {
      const s = this.s,
        b = get(s, id);
      if (!b || !['plan', 'live'].includes(s.phase)) return false;
      if (kind === 'upgrade' && canUpgrade(b)) {
        const cost = upgradeCost(b);
        if (s.cash < cost) {
          this.emit('error', 'Need ' + (cost - Math.floor(s.cash)) + ' more credits');
          return false;
        }
        this.change();
        b.level++;
        s.cash -= cost;
        b.paid += cost;
        this.emit('upgrade', '', id);
      } else if (kind === 'sell' && b.type !== 'core') {
        this.change();
        s.cash += refund(s, b);
        s.units.splice(s.units.indexOf(b), 1);
        this.emit('sell', '', id);
      } else if (kind === 'toggle' && spec[b.type].kw) {
        this.change();
        b.off = !b.off;
        this.emit('click', '', id);
      } else return false;
      this.refresh();
      this.validatePriority();
      return true;
    }
    risk() {
      if (this.s.phase !== 'plan') return;
      this.s.risk = !this.s.risk;
      for (const snap of this.undo) snap.risk = this.s.risk;
      this.refresh();
    }
    launch() {
      const s = this.s;
      if (s.phase !== 'plan') return false;
      this.undo = [];
      s.phase = 'live';
      s.peak = this.g.heat;
      this.emit('contract', '', 0);
      return true;
    }
    ability(kind) {
      const s = this.s;
      if (s.phase !== 'live' || s.charge < 1 || !['boost', 'vent'].includes(kind)) return false;
      s.charge = 0;
      if (kind === 'boost') s.boost = (has(s, 'turbo') ? 10 : 6) * HZ;
      else {
        s.vent = 7 * HZ;
        for (const b of s.units) {
          b.trip = 0;
          b.heat = Math.max(18, b.heat - 40);
          b.extra = 0;
        }
      }
      this.refresh();
      this.emit('boost', kind === 'vent' ? 'Venting heat' : 'Overclock active', 0);
      return true;
    }
    validatePriority() {
      const s = this.s;
      if (s.priority && (s.time >= s.priority.until || !get(s, s.priority.id)?.running)) s.priority = null;
    }
    route(id) {
      const s = this.s,
        b = get(s, id);
      if (s.phase !== 'live' || !s.priority || s.priority.id !== id || !b?.running) return false;
      const mult = has(s, 'express') ? 2 : 1;
      const jobs = Math.ceil(b.rate * 3.5 * mult);
      s.delivery += jobs;
      if (b.type === 'gpu') s.gpu += jobs;
      s.routes++;
      s.cash += 45 * mult;
      s.priority = null;
      b.extra += 20;
      b.heat += 20;
      s.peak = Math.max(b.heat, s.peak);
      this.refresh();
      this.emit('reward', '+' + jobs + ' jobs  ·  +' + 45 * mult + ' cr', id);
      return true;
    }
    step() {
      const s = this.s,
        m = this.m,
        g = this.g;
      if (s.phase !== 'live') return;
      s.delivery += g.rate / HZ;
      s.gpu += g.gpu / HZ;
      const revenue = (g.rate * 0.14) / HZ;
      s.cash += revenue;
      s.banked += revenue;
      s.time++;
      s.charge = Math.min(
        1,
        s.charge + (1 + g.batteries * 0.5 + (has(s, 'cell') ? 0.75 : 0)) / (14 * HZ) + 1e-12,
      );
      if (s.boost) s.boost--;
      if (s.vent) s.vent--;
      for (const b of s.units) {
        if (!isRack(b)) continue;
        b.extra = Math.max(0, b.extra - 0.28);
        b.heat += (b.target - b.heat) * 0.065;
        s.peak = Math.max(s.peak, b.heat);
        if (b.trip > 0) b.trip--;
        else if (b.heat >= 100 && b.running) {
          b.trip = 5 * HZ;
          s.trips++;
          b.extra = 0;
          this.emit('trip', spec[b.type].name + ' overheated · reboot in 5s', b.id);
        }
      }
      this.refresh();
      this.validatePriority();
      if (this.g.event && g.event !== this.g.event) this.emit('alert', hazards[this.g.event][0], 0);
      if (s.time % (10 * HZ) === 5 * HZ) {
        const eligible = s.units.filter((b) => b.running && b.heat < 96);
        const b = eligible[Math.floor(random(s.seed + s.time * 519 + s.stage * 4781)() * eligible.length)];
        if (b) {
          s.priority = { id: b.id, until: s.time + 5 * HZ };
          this.emit('online', '', b.id);
        }
      }
      if (s.time >= m.seconds * HZ) this.finish();
    }
    met() {
      return this.s.delivery + 1e-6 >= this.m.target && this.s.gpu + 1e-6 >= this.m.gpu;
    }
    bank() {
      if (this.s.phase !== 'live' || !this.met()) return false;
      this.finish();
      return true;
    }
    finish() {
      const s = this.s;
      if (s.phase !== 'live') return;
      s.priority = null;
      if (!this.met()) {
        s.phase = 'lost';
        this.emit('defeat', '');
        return;
      }
      const stars = 1 + Number(s.trips === 0) + Number(s.delivery + 1e-6 >= this.m.target * 1.2);
      const pay = this.m.pay + (stars - 1) * 125;
      const score = Math.floor(s.delivery) + stars * 250 + s.routes * 50 + (s.risk ? 500 : 0);
      s.cash += pay;
      s.stars += stars;
      s.score += score;
      s.records.push({ score, stars, pay });
      s.phase = s.stage === 5 ? 'won' : 'draft';
      this.emit('success', '');
    }
    draft() {
      const s = this.s;
      const cards = shuffle(
        Object.keys(perks).filter((k) => k !== 'grant' && !has(s, k)),
        s.seed + s.stage * 983,
      );
      return [...cards.slice(0, 2), 'grant'];
    }
    next(perk) {
      const s = this.s;
      if (!['won', 'draft'].includes(s.phase) || !this.draft().includes(perk)) return false;
      if (perk === 'grant') s.cash += 900;
      else s.perks.push(perk);
      Object.assign(s, {
        stage: s.stage + 1,
        phase: 'plan',
        time: 0,
        delivery: 0,
        gpu: 0,
        peak: 24,
        trips: 0,
        boost: 0,
        vent: 0,
        priority: null,
        routes: 0,
        charge: 1,
        risk: false,
        banked: 0,
      });
      for (const b of s.units) {
        b.heat = 24;
        b.trip = 0;
        b.extra = 0;
      }
      this.refresh();
      this.checkpoint = clone(s);
      this.undo = [];
      return true;
    }
    retry() {
      const count = this.s.retry + 1;
      this.s = clone(this.checkpoint);
      this.s.retry = count;
      this.events = [];
      this.undo = [];
      this.refresh();
    }
  }
  const art = (key) => globalThis.throughputArt?.[key] || 'art/' + key + '.png';
  return {
    N,
    HZ,
    Run,
    spec,
    tools,
    dailySeed,
    art,
    hazards,
    perks,
    mission,
    check,
    preview,
    dist,
    key,
    at,
    get,
    range,
    watt,
    network,
    isRack,
    source,
    canUpgrade,
    upgradeCost,
    refund,
    random,
    solve,
  };
})();
if (typeof module !== 'undefined') module.exports = Grid;
