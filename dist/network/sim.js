'use strict';
// The simulation is independent of the renderer. Every request traverses
// individual link, switching and compute queues on a 50 ms clock.
const Network = (() => {
  const hz = 20,
    cols = 7;
  const cjs = typeof module !== 'undefined' && module.exports;
  const site = () => (cjs ? require('./site.js') : Site);
  const surge = () => (cjs ? require('./surge.js') : Surge);
  const edge = () => (cjs ? require('./edge.js') : Edge);
  const traffic = () => (cjs ? require('./traffic.js') : Traffic);
  const tech = () => (cjs ? require('./research.js') : Research);
  const market = () => (cjs ? require('./contracts.js') : Contracts);
  const plant = () => (cjs ? require('./pipeline.js') : Pipeline);
  const fabric = (n) => n.type === 'switch' || n.type === 'relay';
  const mode = (n) => (n.mode === 'drain' ? 'drain' : n.opsMode || (n.mode === 'auto' ? n.clock : n.mode));
  const incident = (round) =>
    typeof module !== 'undefined' && module.exports
      ? require('./incident.js').incidentMission(round)
      : incidentMission(round);
  const kit = {
    edge: {
      name: 'Gateway',
      prefix: 'GW',
      cost: 0,
      watts: 1,
      ports: 2,
      rate: 20,
      desc: 'Internet ingress. Connect to two switches for redundant paths.',
    },
    switch: {
      name: 'Switch',
      prefix: 'SW',
      cost: 140,
      watts: 1,
      ports: 5,
      rate: 10,
      desc: 'Forwards requests over fiber. Link a second switch to give traffic an alternate path.',
    },
    cpu: {
      name: 'Web rack',
      prefix: 'WEB',
      cost: 210,
      watts: 3,
      ports: 2,
      rate: 6,
      desc: 'Runs the web service. Add replicas to share the load.',
    },
    gpu: {
      name: 'AI rack',
      prefix: 'GPU',
      cost: 280,
      watts: 5,
      ports: 2,
      rate: 4,
      desc: 'Runs inference jobs. Fast but power hungry under load.',
    },
    cache: {
      name: 'Cache',
      prefix: 'SSD',
      cost: 180,
      watts: 2,
      ports: 2,
      rate: 12,
      desc: 'Serves repeat web requests before they reach a web rack. New requests still need a web rack.',
    },
    capture: {
      name: 'Recorder',
      prefix: 'REC',
      cost: 70,
      watts: 1,
      ports: 2,
      rate: 4,
      desc: 'Copies completed web requests into datasets. Patch to a switch.',
    },
    trainer: {
      name: 'Trainer',
      prefix: 'ML',
      cost: 130,
      watts: 2,
      ports: 2,
      rate: 4,
      desc: 'Trains a model with 3 datasets and 4 AI results.',
    },
    registry: {
      name: 'Registry',
      prefix: 'REG',
      cost: 100,
      watts: 1,
      ports: 2,
      rate: 4,
      desc: 'Bundles two trained models into one release for sale.',
    },
    relay: {
      name: 'Optical spine',
      prefix: 'SP',
      cost: 240,
      watts: 2,
      ports: 10,
      rate: 32,
      desc: 'High-density switch. Connect up to ten devices at 32 req/s total.',
    },
    battery: {
      name: 'Flywheel',
      prefix: 'FW',
      cost: 95,
      watts: 0,
      ports: 0,
      desc: 'Stores surplus power. Supplies up to 8 kW during peaks.',
    },
    power: {
      name: 'UPS',
      prefix: 'UPS',
      cost: 160,
      watts: 0,
      ports: 0,
      desc: 'Adds 16 kW of usable power to the hall. No fiber required.',
    },
    cool: {
      name: 'Cooling',
      prefix: 'AC',
      cost: 120,
      watts: 2,
      ports: 0,
      desc: 'Cools racks within two bays in any direction. No fiber required.',
    },
  };
  // Optional medals reward latency as well as the cost of the installed design.
  const reserve = [400, 550, 600, 950, 900, 1100, 1500, 1400];
  const medals = (win) => 1 + Number(win.p95 <= 350) + Number(win.cash >= reserve[win.stage]);
  const missions = [
    [
      'First light',
      4,
      2,
      400,
      'Link the switch to the AI rack to unlock live contracts.',
      'Select SW-01 and then GPU-01. The patch tool also works by dragging. The blue web service is already live.',
    ],
    [
      'Launch traffic',
      8,
      5,
      840,
      'Handle a spike in both services.',
      'Check the busiest fiber first. Upgrade the gateway link and switch. Add power, then upgrade the racks or try Boost mode.',
    ],
    [
      'Fiber cut',
      6,
      3,
      350,
      'Build a second path and test the primary uplink.',
      'Patch a second switch into the gateway and both racks. Upgrade its uplink or join both switches with a cross-link. Start the cut test when ready.',
      'link',
    ],
    [
      'Hot aisle',
      10,
      7,
      540,
      'Keep busy racks below 75°C.',
      'Place cooling within two bays of hot racks. The blue coverage area shows the reach. Avoid Boost on a rack that still runs hot.',
      'heat',
    ],
    [
      'Cache rush',
      20,
      6,
      670,
      'Offload repeat web traffic to a cache.',
      'Install a cache on a switch. Most requests now repeat. CDN hits also count. Check the gateway, the switch and both uplinks for queues. Raise cache capacity or deploy another if needed.',
      'cache',
    ],
    [
      'Rolling update',
      10,
      6,
      780,
      'Take the busiest AI rack offline without interrupting service.',
      'Deploy a second AI rack, patch it in and verify its capacity. Start maintenance to take the busiest AI replica offline. The gateway will redirect new work.',
      'rack',
    ],
    [
      'Power ceiling',
      16,
      9,
      650,
      'Expand the floor. Serve the load on 29 kW.',
      'Open the fourth row. Use Eco mode, upgrade efficient hardware and switch off redundant capacity. UPS units raise the supply but the utility caps this test at 29 kW.',
      'power',
    ],
    [
      'Final cutover',
      20,
      11,
      900,
      'Keep both services healthy during a switch outage.',
      'Prepare an independent switch path. The busiest switch goes dark. Check its replacement’s capacity and connect racks to both switches.',
      'switch',
    ],
  ];
  function mission(i) {
    if (i < missions.length) return missions[i];
    const j = i - missions.length,
      t = Math.min(9, Math.floor(j / 3)),
      k = ['rack', 'link', 'switch'][j % 3];
    return [
      'On call ' + (j + 1),
      16 + t * 2,
      10 + t,
      500,
      'Survive the next ' + { rack: 'rack restart', link: 'fiber cut', switch: 'switch outage' }[k] + '.',
      'Keep spare capacity on an independent path. Requests grow every third incident. Back up each of your services before running the drill.',
      k,
    ];
  }
  const id = (a, b) => [Math.min(a, b), Math.max(a, b)].join('-');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const compute = (n) => ['cpu', 'gpu', 'cache'].includes(n.type);
  const price = (n) =>
    n.type === 'fiber'
      ? 90 * n.level
      : Math.max(100, Math.ceil((kit[n.type].cost * 0.6) / 10) * 10) * n.level;
  const copy = (v) => JSON.parse(JSON.stringify(v));
  function create(type, x, y, uid, number) {
    return {
      type,
      x,
      y,
      uid,
      name: kit[type].prefix + '-' + String(number).padStart(2, '0'),
      level: 1,
      paid: kit[type].cost,
      mode: 'normal',
      off: false,
      queue: [],
      tokens: 0,
      temp: 34,
      used: 0,
      load: 0,
    };
  }
  function fiber(a, b) {
    return { type: 'fiber', uid: id(a, b), a, b, level: 1, paid: 0, tokens: 0, queue: [], used: 0, load: 0 };
  }
  function fresh() {
    const nodes = [
      create('edge', 0, 1, 1, 1),
      create('switch', 2, 1, 2, 1),
      create('cpu', 5, 0, 3, 1),
      create('gpu', 5, 2, 4, 1),
    ];
    // Starter equipment retains its purchase value if the player rebuilds.
    return {
      version: 1,
      nodes,
      links: [fiber(1, 2), fiber(2, 3)],
      next: 5,
      rows: 3,
      stage: 0,
      cash: missions[0][3],
      time: 0,
      total: 0,
      drops: 0,
      trial: null,
      rotation: [0, 0, 0],
      elapsed: 0,
      hold: 0,
      serial: 0,
      dispatch: 'least',
      arrivals: [0, 0],
      history: [],
      log: [],
      ready: false,
      wins: [],
      best: 0,
    };
  }
  class Lab {
    constructor(save) {
      this.s = save?.version === 1 ? copy(save) : fresh();
      tech().init(this);
      market().init(this);
      if (this.ingress.facility || this.s.site) site().migrate(this);
      this.s.traces ??= [null, null];
      if (!Array.isArray(this.s.rotation)) this.s.rotation = [0, 0, 0];
      this.events = [];
      this.edits = [];
      this.pulses = [];
      this.refresh();
    }
    has(id) {
      return !Number.isInteger(this.s.incident) && this.s.research.unlocked.includes(id);
    }
    makeLink(a, b) {
      return fiber(a, b);
    }
    get m() {
      if (this.s.surge) return surge().mission(this.s.surge);
      if (Number.isInteger(this.s.incident)) return incident(this.s.incident);
      if (this.s.career.engaged) return market().mission(this);
      return mission(this.s.stage);
    }
    get nodes() {
      return this.s.nodes;
    }
    get links() {
      return this.s.links;
    }
    get all() {
      return [...this.nodes, ...this.links];
    }
    get fault() {
      return ['link', 'switch', 'rack'].includes(this.m[6]);
    }
    get need() {
      return this.s.stage === 0 ? 3 : this.fault ? 6 : 5;
    }
    get outage() {
      return this.s.trial !== null;
    }
    get target() {
      if (this.s.surge) return surge().target;
      return this.s.stage === 0 ? 95 : 97;
    }
    get ingress() {
      return this.nodes[0];
    }
    get watts() {
      return this.nodes.reduce((a, n) => a + this.draw(n), 0);
    }
    get capacity() {
      return this.supply + tech().backup(this);
    }
    get supply() {
      const power =
        14 +
        (this.s.surge?.mods.includes('grid') ? 12 : 0) +
        this.nodes.filter((n) => n.type === 'power' && !n.off).reduce((a, n) => a + n.level * 16, 0);
      const limit = Math.min(power, this.s.career.active?.limit ?? Infinity);
      return this.s.site?.fault ? site().power(this, limit) : limit;
    }
    get factor() {
      return Math.min(1, this.capacity / Math.max(1, this.watts));
    }
    at(x, y) {
      return this.nodes.find((n) => n.x === x && n.y === y);
    }
    by(uid) {
      return this.map.get(uid);
    }
    adjacent(n) {
      return this.links.filter((l) => l.a === n.uid || l.b === n.uid);
    }
    ports(n) {
      return (
        kit[n.type].ports +
        (fabric(n)
          ? 2 * (n.level - 1)
          : n.type === 'edge'
            ? n.level - 1 + (this.s.career.projects.includes('backbone') ? 2 : 0)
            : 0)
      );
    }
    draw(n) {
      if (this.disabled(n)) return 0;
      const multiplier = mode(n) === 'boost' ? 1.65 : mode(n) === 'eco' ? 0.62 : 1;
      const inspection = n.type === 'edge' && n.perimeter && edge().inspecting(n.perimeter) ? 1 : 0;
      const aux = n.type === 'edge' && n.facility ? site().overhead(this) : 0;
      return inspection + aux + Math.ceil(kit[n.type].watts * (1 + 0.46 * (n.level - 1)) * multiplier);
    }
    cooled(n) {
      return this.nodes.some(
        (c) =>
          c.type === 'cool' &&
          !this.disabled(c) &&
          Math.max(Math.abs(c.x - n.x), Math.abs(c.y - n.y)) <= c.level + 1,
      );
    }
    disabled(n) {
      return (
        !n ||
        n.off ||
        !!n.sleep ||
        this.s.trial === n.uid ||
        !!(this.s.site?.fault && site().disabled(this, n))
      );
    }
    rate(n) {
      if (this.disabled(n)) return 0;
      const boost = this.s.surge ? surge().multiplier(this.s.surge, n.type) : 1;
      const projects = this.s.career.projects;
      if (n.type === 'fiber') {
        const trunk =
          projects.includes('backbone') && (this.by(n.a)?.type === 'relay' || this.by(n.b)?.type === 'relay');
        return boost * [0, 8, 20, 48][n.level] * (trunk ? 1.25 : 1);
      }
      const base = boost * (kit[n.type].rate || 0) * [0, 1, 2, 3.5][n.level];
      return (
        base *
        (mode(n) === 'boost'
          ? 1.55
          : mode(n) === 'eco' && !(n.cooled && projects.includes('liquid'))
            ? 0.78
            : 1) *
        (n.cooled && projects.includes('foundry') && ['capture', 'trainer', 'registry'].includes(n.type)
          ? 2
          : 1) *
        (n.temp >= 83 ? 0.56 : 1) *
        (this.ingress.facility ? site().X.factor(this, n) : 1) *
        this.powerFactor
      );
    }
    refresh() {
      this.map = new Map(this.all.map((n) => [n.uid, n]));
      site().X.refresh(this);
      this.powerFactor = this.factor;
      this.neighbors = new Map(this.nodes.map((n) => [n.uid, []]));
      for (const l of this.links) {
        this.neighbors.get(l.a).push([l, this.by(l.b)]);
        this.neighbors.get(l.b).push([l, this.by(l.a)]);
      }
      for (const n of this.nodes) n.cooled = this.cooled(n);
      // Public reachability stops at private switches. A dual-homed API
      // worker can still reach an isolated back-end fabric through its other NIC.
      this.connected = new Set([1]);
      const walk = (nodes, internal) => {
        for (const uid of nodes) {
          const n = this.by(uid);
          if (
            this.disabled(n) ||
            (n.type !== 'edge' &&
              !fabric(n) &&
              !(
                internal &&
                n.type === 'cpu' &&
                this.public.has(uid) &&
                n.mode !== 'drain' &&
                n.ltm?.api !== 'exclude'
              ))
          )
            continue;
          for (const [l, v] of this.neighbors.get(uid)) {
            if (this.disabled(v) || this.disabled(l) || (!internal && v.ltm?.zone === 'private')) continue;
            if (internal && n.type === 'edge') continue;
            nodes.add(v.uid);
          }
        }
      };
      walk(this.connected, false);
      this.public = this.connected;
      if (this.ingress.ltm?.tier === 'api') {
        this.connected = new Set(this.public);
        walk(this.connected, true);
      }
    }
    fail(msg) {
      this.events.push({ kind: 'fail', msg });
      return false;
    }
    saveEdit() {
      const { nodes, links, cash, rows, dispatch } = this.s;
      const design = this.all.map(
        ({ queue, tokens, load, used, temp, produced, clock, opsMode, sleep, ...n }) => n,
      );
      this.edits.push({ design, cash: cash - this.s.research.income, rows, dispatch });
      if (this.edits.length > 50) this.edits.shift();
    }
    change(kind, msg) {
      this.refresh();
      this.events.push({ kind, msg });
      return true;
    }
    undo() {
      const edit = this.edits.pop();
      if (!edit) return this.fail('No changes to undo.');
      // Copy only simulation state from the live device. Optional settings
      // absent on the original (for example a fiber's off flag) must disappear.
      const parts = edit.design.map((n) => {
        const live = this.by(n.uid);
        const part = { tokens: 0, used: 0, load: 0, queue: [], ...n };
        if (n.type !== 'fiber') part.temp = 34;
        if (live)
          for (const key of [
            'queue',
            'tokens',
            'load',
            'used',
            'temp',
            'produced',
            'clock',
            'opsMode',
            'sleep',
          ])
            if (key in live) part[key] = live[key];
        return part;
      });
      if (this.ingress.perimeter?.cdn !== parts[0].perimeter?.cdn) edge().invalidate(this);
      const keep = new Set(parts.map((n) => n.uid));
      for (const n of this.all) if (!keep.has(n.uid)) this.flush(n);
      Object.assign(this.s, {
        nodes: parts.filter((n) => n.type !== 'fiber'),
        links: parts.filter((n) => n.type === 'fiber'),
        cash: edit.cash + this.s.research.income,
        rows: edit.rows,
        dispatch: edit.dispatch,
      });
      return this.change('unlink', 'Change undone');
    }
    install(type, x, y) {
      if (tech().hardware.includes(type) && !this.has(type)) return this.fail('Research this device first.');
      if (
        !kit[type] ||
        type === 'edge' ||
        ![x, y].every(Number.isInteger) ||
        x < 0 ||
        x >= cols ||
        y < 0 ||
        y >= this.s.rows ||
        this.at(x, y)
      )
        return this.fail('Choose an empty bay.');
      const cost = kit[type].cost;
      if (this.s.cash < cost)
        return this.fail('Need ' + (cost - this.s.cash) + ' more credits. Recycle unused gear.');
      this.saveEdit();
      const num =
        Math.max(0, ...this.nodes.filter((n) => n.type === type).map((n) => Number(n.name.split('-')[1]))) +
        1;
      const n = create(type, x, y, this.s.next++, num);
      this.nodes.push(n);
      this.s.cash -= cost;
      return this.change(
        'install',
        n.name + (kit[type].ports ? ' installed · Patch it to a switch' : ' online'),
      );
    }
    move(uid, x, y) {
      const n = this.by(uid);
      if (
        !n ||
        n.type === 'fiber' ||
        n.type === 'edge' ||
        uid === this.s.trial ||
        Number.isInteger(this.s.incident)
      )
        return this.fail('This device must stay in place.');
      if (![x, y].every(Number.isInteger) || x < 0 || x >= cols || y < 0 || y >= this.s.rows || this.at(x, y))
        return this.fail('Choose an empty bay.');
      this.saveEdit();
      Object.assign(n, { x, y });
      return this.change('install', n.name + ' moved to ' + 'ABCDEF'[y] + (x + 1));
    }
    get expansion() {
      const rows = this.s.rows;
      if (rows === 3) return { name: 'D', cost: 250 };
      if (rows >= 6 || (!tech().annex(this) && this.s.career.won < (rows === 4 ? 5 : 12))) return null;
      return { name: 'ABCDEF'[rows], cost: rows === 4 ? 500 : 750 };
    }
    expand() {
      const offer = this.expansion;
      if (!offer) return this.fail('No new rows available.');
      if (this.s.cash < offer.cost)
        return this.fail('You need ' + offer.cost + ' credits to open row ' + offer.name + '.');
      this.saveEdit();
      this.s.rows++;
      this.s.cash -= offer.cost;
      return this.change('install', 'Row ' + offer.name + ' online · 7 new bays');
    }
    patchError(a, b) {
      const u = this.by(a),
        v = this.by(b);
      if (!u || !v || a === b || !kit[u.type]?.ports || !kit[v.type]?.ports)
        return 'Choose two different network devices.';
      if (![u, v].some(fabric)) return 'Use a switch between endpoints.';
      if (this.by(id(a, b))) return 'Already connected. Select the fiber to upgrade it.';
      for (const n of [u, v])
        if (this.adjacent(n).length >= this.ports(n))
          return (
            n.name +
            (fabric(n) && n.level < 3
              ? ' is full. Inspect and upgrade it for two ports.'
              : ' has no free ports.')
          );
      return '';
    }
    patch(a, b) {
      const error = this.patchError(a, b);
      if (error) return this.fail(error);
      this.saveEdit();
      this.links.push(fiber(a, b));
      return this.change('link', this.by(a).name + ' linked to ' + this.by(b).name);
    }
    upgrade(uid) {
      const n = this.by(uid);
      if (!n || n.level >= 3 || this.s.trial === uid) return this.fail('Upgrade unavailable.');
      const cost = price(n);
      if (this.s.cash < cost) return this.fail('Need ' + (cost - this.s.cash) + ' more credits.');
      this.saveEdit();
      n.paid += cost;
      this.s.cash -= cost;
      n.level++;
      return this.change('upgrade', this.label(n) + ' upgraded to level ' + n.level);
    }
    label(n) {
      return n.type === 'fiber' ? this.by(n.a).name + ' ↔ ' + this.by(n.b).name : n.name;
    }
    flush(n) {
      for (const p of n.queue) this.finish(p, false);
      n.queue = [];
      n.used = 0;
      n.load = 0;
    }
    remove(uid) {
      const n = this.by(uid);
      if (!n || n.type === 'edge') return this.fail('The gateway stays in service.');
      const lost = n.type === 'fiber' ? [n] : [n, ...this.adjacent(n)];
      if (this.s.career.active?.service?.event === 'maintenance' && uid === this.ingress.facility?.target)
        return this.fail('Keep the maintenance target until the shift ends.');
      if (lost.some((v) => v.uid === this.s.trial))
        return this.fail('End the drill before removing failed equipment.');
      this.saveEdit();
      let refund = 0;
      for (const v of lost) {
        this.flush(v);
        refund += v.paid;
      }
      this.s.cash += refund;
      this.s.links = this.links.filter((v) => !lost.includes(v));
      this.s.nodes = this.nodes.filter((v) => !lost.includes(v));
      return this.change(
        'unlink',
        refund ? 'Recovered ' + refund + ' credits' : 'Removed ' + (n.name || 'fiber'),
      );
    }
    set(uid, key, value) {
      const n = this.by(uid);
      if (!n || this.s.trial === uid) return false;
      if (
        key === 'mode' &&
        compute(n) &&
        (['normal', 'boost', 'eco', 'drain'].includes(value) || (value === 'auto' && this.has('governor')))
      ) {
        this.saveEdit();
        delete n.opsMode;
        n.mode = value;
        n.clock = 'normal';
      } else if (key === 'inference' && n.type === 'cache' && this.has('cloud')) {
        this.saveEdit();
        n.inference = !!value;
      } else if (key === 'off' && n.type !== 'edge') {
        this.saveEdit();
        delete n.sleep;
        n.off = !!value;
        if (n.off) this.flush(n);
      } else if (key === 'dispatch' && n.type === 'edge' && ['least', 'round', 'primary'].includes(value)) {
        this.saveEdit();
        this.s.dispatch = value;
      } else return false;
      return this.change('select', 'Configuration applied');
    }

    candidate() {
      const t = this.m[6];
      const pool =
        t === 'link'
          ? this.adjacent(this.ingress)
          : this.nodes.filter((n) =>
              t === 'rack' ? n.type === 'gpu' || (n.type === 'cache' && n.inference) : fabric(n),
            );
      return pool
        .filter((n) => !n.off)
        .sort(
          (a, b) =>
            b.load * this.rate(b) - a.load * this.rate(a) || a.uid.toString().localeCompare(b.uid.toString()),
        )[0];
    }
    test() {
      if (!this.fault || this.s.ready) return false;
      if (this.outage) {
        this.s.trial = null;
        this.s.hold = 0;
        this.edits = [];
        return this.change('recover', 'Equipment restored · Drill reset');
      }
      const part = this.candidate();
      if (!part || !this.stats().good) return this.fail('Restore healthy service before starting the test.');
      this.s.trial = part.uid;
      this.flush(part);
      this.s.hold = 0;
      this.edits = [];
      return this.change('warning', this.label(part) + ' offline · Failover active');
    }
    route(kind, repeat, render = false) {
      return traffic().choose(this, render ? 'batch' : kind ? 'ai' : 'web', repeat);
    }
    finish(p, ok) {
      if (p.noise) return;
      if (p.production) return plant().finished(this, p, ok);
      if (ok && p.dc !== undefined) {
        const G = site().X.G;
        if (G.offline(this, p)) {
          ok = false;
          p.reason = 'Virginia offline';
        } else if (!p.transit && G.defer(this, p, 0)) return;
      }
      const latency = (this.s.time - p.born + 1) * 50;
      const good = p.client ? market().finish(this, p, ok, latency) : ok && latency <= 1000;
      if (p.dc !== undefined) site().X.G.finish(this, p, ok, good, latency);
      if (p.probe && good && this.s.site?.systems) this.s.site.systems.ok[p.k]++;
      if (good && this.s.surge) this.s.surge.ok[p.k]++;
      if (good) {
        this.s.total++;
        if (!p.edge && this.has('cloud') && p.k === 1 && this.by(p.path.at(-1))?.type === 'cache') {
          const r = this.s.research;
          if (++r.edgeJobs === 100)
            this.events.push({ kind: 'upgrade', msg: '100 edge jobs · Rows E and F available' });
        }
        if (p.fill !== undefined) edge().fill(this, p);
        if (!p.edge && this.has('capture')) plant().service(this, p);
      } else this.s.drops++;
      this.s.traces[p.k] = {
        edge: p.edge,
        dc: p.dc,
        ioMs: p.ioMs,
        reason: p.reason,
        ok,
        latency,
        good,
        path: p.path || [],
        waits: p.waits || [],
        tick: this.s.time,
      };
      this.s.log.push({
        t: this.s.time,
        k: p.k,
        good,
        edge: p.edge,
        reason: p.reason,
        latency: ok ? latency : 0,
        cached: good && p.cached,
      });
      if (ok && !p.edge && this.s.time % 3 === 0) this.events.push({ kind: 'deliver', uid: p.path.at(-1) });
    }
    arrive(k, client, noise = false, extra = false, marketRegion = 0) {
      const s = this.s;
      if (s.surge && !noise) s.surge.sent[k]++;
      const repeat =
        !noise &&
        !marketRegion &&
        k === 0 &&
        (client
          ? (s.serial++ * 37) % 100 < client.repeat * 100
          : s.serial++ % 10 < (this.edgeDrill || s.stage >= 4 ? 7 : 3));
      const p = { born: s.time, k, i: 0 };
      if (noise) p.noise = true;
      if (client) {
        p.client = client.kind;
        p.cue = s.career.active.cue;
      }
      if (extra || this.advancedExercise) site().X.record(this, p, extra);
      if (this.ingress.facility) site().X.G.assign(this, p, marketRegion);
      if (this.ingress.facility && p.market === undefined && !site().admit(this, p))
        return this.finish(p, false);
      if (this.ingress.perimeter) {
        const decision = edge().admit(this, p, repeat);
        if (decision) {
          p.edge = decision;
          p.cached = decision === 'CDN';
          return this.finish(p, p.cached);
        }
      }
      if (this.s.site?.fault && !site().X.deploy(this, p)) return this.finish(p, false);
      if (p.market !== undefined) {
        if (site().X.G.route(this, p)) return;
        if (!site().admit(this, p)) return this.finish(p, false);
      }
      const route = (p.path = this.route(k, repeat, client?.kind === 'batch'));
      p.cached = !k && route && this.by(route.at(-1))?.type === 'cache';
      if (!route) {
        if (this.ingress.facility) p.reason = 'Check VLANs, switch roles and LTM';
        return this.finish(p, false);
      }
      for (const u of route.slice(1)) this.reserved.set(u, (this.reserved.get(u) || 0) + 1);
      this.enqueue(p);
    }
    enqueue(p) {
      const n = this.by(p.path[p.i]);
      if (this.disabled(n) || n.queue.length >= 24) return this.finish(p, false);
      p.entered = this.s.time + (p.i ? 1 : 0);
      const priority = this.s.career.active?.priority;
      if (priority && priority !== 'fifo' && n.queue.length) {
        const rank = (q) => (q.client === priority ? 0 : q.client === 'batch' || q.production ? 2 : 1);
        const pos = n.queue.findIndex((q) => rank(q) > rank(p));
        if (pos >= 0) n.queue.splice(pos, 0, p);
        else n.queue.push(p);
      } else n.queue.push(p);
      if (n.type === 'fiber')
        this.pulses.push({
          uid: n.uid,
          from: p.path[p.i - 1],
          k: p.client === 'batch' ? 5 : p.k,
          time: this.s.time,
        });
    }
    stats() {
      const s = this.s,
        log = s.log;
      const ok = [0, 0],
        sent = [0, 0],
        latencies = [];
      let hits = 0;
      for (const e of log) {
        sent[e.k]++;
        if (e.good) ok[e.k]++;
        if (e.latency) latencies.push(e.latency);
        if (e.cached) hits++;
      }
      latencies.sort((a, b) => a - b);
      const score = log.length ? ((ok[0] + ok[1]) / log.length) * 100 : 0;
      const seconds = Math.max(1, Math.min(5, s.elapsed / hz));
      const p95 = latencies[Math.ceil(0.95 * latencies.length) - 1] || 0;
      const peak = Math.round(
        Math.max(0, ...this.nodes.filter((n) => compute(n) && !n.off).map((n) => n.temp)),
      );
      const good =
        (s.career.active
          ? sent.some(Boolean) && sent.every((n, i) => !n || (ok[i] / n) * 100 >= this.target - 0.001)
          : sent.every((n, i) => n > 0 && (ok[i] / n) * 100 >= this.target - 0.001)) &&
        s.elapsed >= hz * 1.5 &&
        this.factor >= 1;
      const hitRate = hits / seconds;
      const extra = this.fault
        ? this.outage
        : this.m[6] === 'heat'
          ? peak < 75 && s.elapsed >= hz * 6
          : this.m[6] === 'cache'
            ? hitRate >= 6
            : this.m[6] === 'power'
              ? s.rows >= 4 && this.watts <= 29
              : true;
      return {
        score,
        ok,
        sent,
        p95,
        peak,
        hitRate,
        good,
        extra,
        rate: ok.map((n) => n / seconds),
        seconds,
        bad: sent[0] + sent[1] - ok[0] - ok[1],
      };
    }
    progress() {
      const s = this.s,
        a = this.stats();
      if (s.time % hz === 0) {
        s.history.push([a.rate[0], a.rate[1], a.p95, a.score]);
        if (s.history.length > 36) s.history.shift();
        s.best = Math.max(s.best, Math.round(a.rate[0] + a.rate[1]));
      }
      if (s.ready || s.career.engaged || s.surge) return;
      if (a.good && a.extra) s.hold += 0.25;
      else s.hold = 0;
      if (s.hold >= this.need) {
        s.ready = true;
        s.wins.push({
          stage: s.stage,
          cash: s.cash,
          time: s.elapsed,
          score: a.score,
          p95: a.p95,
          watts: this.watts,
        });
        if (!Number.isInteger(s.incident)) s.research.chips += 2;
        this.events.push({ kind: 'win', msg: this.m[0] + ' complete' });
      }
    }
    stay() {
      if (!this.s.ready || this.s.freeBuild || Number.isInteger(this.s.incident)) return false;
      this.s.freeBuild = true;
      this.s.trial = null;
      this.edits = [];
      return this.change('recover', 'Build mode · Start the next job when ready');
    }
    advance() {
      if (!this.s.ready || this.s.career.engaged) return false;
      const s = this.s;
      if (Number.isInteger(s.incident)) return false;
      s.traces = [null, null];
      edge().reset(this);
      s.stage++;
      s.cash += this.m[3];
      s.trial = null;
      s.hold = 0;
      s.log = [];
      s.history = [];
      s.elapsed = 0;
      s.ready = false;
      s.freeBuild = false;
      s.arrivals = [0, 0];
      this.edits = [];
      this.refresh();
      this.events.push({ kind: 'jump', msg: this.m[0] + ' · +' + this.m[3] + ' credits' });
      return true;
    }
    step() {
      const s = this.s;
      if (s.ready && !s.freeBuild) return;
      if (s.surge && s.surge.state !== 'live') return;
      if (s.career.active) market().before(this);
      s.time++;
      s.elapsed++;
      while (s.log.length && s.log[0].t <= s.time - hz * 5) s.log.shift();
      while (this.pulses.length && this.pulses[0].time <= s.time - hz) this.pulses.shift();
      this.reserved = new Map();
      for (const n of this.all)
        for (const p of n.queue)
          for (let i = p.i + 1; i < p.path.length; i++) {
            const k = p.path[i];
            this.reserved.set(k, (this.reserved.get(k) || 0) + 1);
          }
      if (this.ingress.facility || s.site?.io.length) site().tick(this);
      if (this.ingress.perimeter) edge().tick(this);
      if (s.career.active) market().arrivals(this);
      else if (!this.drainingRegions)
        for (const k of [0, 1]) {
          s.arrivals[k] += this.edgeDrill && k === 0 ? 10 : this.m[1 + k];
          while (s.arrivals[k] >= hz) {
            s.arrivals[k] -= hz;
            this.arrive(k);
          }
        }
      if (s.site?.fault) site().X.arrivals(this);
      if (!s.career.active && this.ingress.perimeter) edge().background(this);
      const next = [];
      for (const n of this.all) {
        if (this.disabled(n)) continue;
        const capacity = this.rate(n);
        if (!capacity) continue;
        while (n.queue.length && s.time - n.queue[0].born >= 40) this.finish(n.queue.shift(), false);
        n.tokens = Math.min(1 + capacity / hz, n.tokens + capacity / hz);
        while (n.queue.length && n.tokens >= 1 - 1e-7) {
          const p = n.queue.shift();
          n.used++;
          n.tokens = Math.max(0, n.tokens - 1);
          p.waits ??= [];
          p.waits.push((s.time - (p.entered ?? s.time) + 1) * 50);
          if (++p.i === p.path.length) {
            if (!this.ingress.facility || !site().store(this, p)) this.finish(p, true);
          } else next.push(p);
        }
      }
      for (const p of next) this.enqueue(p);
      if (!(s.time % hz)) {
        for (const n of this.all) {
          const rate = this.rate(n);
          n.load = rate ? Math.min(1, n.used / rate) : 0;
          n.used = 0;
          if (compute(n)) {
            const ambient =
              (s.career.active ? 32 + s.career.active.heat : s.stage < 3 ? 28 : 40) -
              (s.surge?.mods.includes('frost') ? 18 : 0);
            const heat =
              (n.off ? 0 : n.load) *
              (s.career.active ? 54 : s.stage < 3 ? 42 : 59) *
              (mode(n) === 'boost' ? 1.33 : mode(n) === 'eco' ? 0.78 : 1);
            const liquid = this.ingress.facility?.coolant === 'liquid' ? 24 : 0;
            const target = Math.max(
              27,
              ambient + site().X.temperature(this, n) + heat - (n.cooled ? 38 : 0) - liquid,
            );
            n.temp = clamp(n.temp + (target - n.temp) * 0.42, 25, 104);
          }
        }
      }
      if (this.has('capture')) plant().step(this);
      if (!Number.isInteger(s.incident) && s.research.unlocked.length) tech().step(this);
      if (s.time % 5 === 0) this.progress();
      if (s.career.active) market().after(this);
      if (s.surge) surge().after(this);
    }
    diagnosis(n) {
      if (this.s.site?.fault && site().disabled(this, n)) return ['Offline', site().issue(this)];
      if (this.s.trial === n.uid) return ['Outage', 'This device is offline for the drill. Route around it.'];
      if (n.sleep) return ['Standby', 'Automation has paused this chiller to conserve power.'];
      if (n.off) return ['Off', 'Enable this device to restore service.'];
      if (n.type === 'battery') return tech().batteryStatus(this);
      if (['capture', 'trainer', 'registry'].includes(n.type)) return plant().status(this, n);
      if (n.type === 'power') return ['Supplying', 'Adds ' + n.level * 16 + ' kW to the shared power feed.'];
      if (n.type === 'cool') return ['Cooling', 'Cools racks within ' + (n.level + 1) + ' bays.'];
      if (n.mode === 'drain') return ['Draining', 'New work is sent to other replicas.'];
      if (n.type !== 'fiber' && !this.connected.has(n.uid))
        return ['Unlinked', 'Patch this device to a live switch.'];
      if (n.temp >= 83) return ['Throttled', 'Heat cuts this rack’s speed. Add cooling within two bays.'];
      if (this.factor < 1)
        return ['Low power', 'Switch a rack to Eco or install a UPS to restore full speed.'];
      if (n.queue.length >= 3 || (n.load >= 0.99 && n.queue.length))
        return [
          'Saturated',
          'Upgrade this ' +
            (n.type === 'fiber' ? 'fiber' : 'device') +
            ' or spread traffic over a second path.',
        ];
      return [
        'Online',
        n.type === 'fiber'
          ? 'Carries web and AI traffic. Upgrade to increase link capacity.'
          : kit[n.type].desc,
      ];
    }
  }
  return { Lab, kit, mission, missions, reserve, medals, hz, cols, id, compute, price, clamp };
})();
if (typeof module !== 'undefined') module.exports = Network;
