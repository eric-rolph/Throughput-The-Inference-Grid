'use strict';

// Site services run on the same 50 ms clock as the physical hall. Design
// choices belong to the undoable floor. Live counters belong to the shift.
const Site = (() => {
  const X = typeof module === 'undefined' ? SiteSystems : require('./site-systems.js');
  const hz = 20;
  const chapters = ['Operations', 'Storage', 'Network', 'Facilities', 'Recovery', ...X.chapters];
  const cases = {
    ...X.cases,
    maintenance: [
      1,
      'Maintenance',
      'Take a working rack or switch offline. Patch a second path or add a replica first.',
    ],
    disk: [
      2,
      'Drive failure',
      'Keep shared storage online with a mirror or parity. Watch the reduced IOPS budget.',
    ],
    carrier: [
      3,
      'Carrier A down',
      'Lease two carriers. Move traffic to B before cached DNS answers cost too many requests.',
    ],
    grid: [
      4,
      'Utility loss',
      'Carry the hall through a power cut. A running generator transfers immediately.',
    ],
    bus: [4, 'Bus A down', 'Split power across A and B. Dual feeds can transfer to the surviving bus.'],
    zone: [5, 'Zone A down', 'Protect shared storage and serve both services through equipment in zone B.'],
    loss: [
      5,
      'Volume loss',
      'Restore the shared dataset from a recent snapshot. A live replica also inherits a deletion.',
    ],
  };
  const choices = {
    ...X.choices,
    storage: [2, 'local', 'nas', 'san'],
    raid: [2, 'stripe', 'mirror', 'parity'],
    carriers: [3, 'single', 'dual'],
    policy: [3, 'dns', 'bgp', 'balance'],
    ttl: [3, '2', '8'],
    vlan: [3, 'trunk', '10', '20'],
    role: [3, 'plain', 'leaf', 'spine'],
    generator: [4, 'off', 'standby', 'hot'],
    distribution: [4, 'single', 'split', 'dual'],
    coolant: [4, 'air', 'liquid'],
    bus: [4, 'A', 'B'],
    zone: [5, 'A', 'B'],
    replica: [5, 'off', 'async', 'sync'],
    backups: [5, 'off', '5', '15'],
    restore: [5, 'manual', 'auto'],
    response: [1, 'live', 'pause'],
    cue: [1, '1', '2', '3', '4', '5', '6', '7', '8'],
    event: [1, 'none', ...Object.keys(cases)],
  };
  const defaults = Object.fromEntries(Object.entries(choices).map(([key, v]) => [key, v[1]]));
  defaults.cue = '4';
  const plan = (w) => w.ingress.facility || defaults;
  const tier = (w) =>
    w.s.surge || Number.isInteger(w.s.incident)
      ? 0
      : X.advance(w, w.s.wins.length + w.s.career.won + (w.s.qualifications?.length || 0));
  function migrate(w) {
    if (w.ingress.facility) w.ingress.facility = { ...defaults, ...w.ingress.facility };
    if (w.s.site) w.s.site.systems ??= X.fresh();
  }
  const nodes = (w) => w.nodes.filter((n) => ['cpu', 'gpu', 'cache', 'switch', 'relay'].includes(n.type));
  const switchNode = (n) => n.type === 'switch' || n.type === 'relay';
  const managed = (w) => !!w.ingress.facility;
  const shared = (c) => c.storage !== 'local';
  const assigned = (n) => n.zone || 'A';
  const bus = (n) => n.bus || 'A';
  function init(w) {
    return (w.s.site ??= {
      io: [],
      systems: X.fresh(),
      operations: 0,
      peak: 0,
      version: 0,
      copy: 0,
      backup: null,
      alerts: [],
      fault: null,
      resolvers: [],
      lookups: 0,
      cursor: 0,
      recovered: 0,
      lost: 0,
      missing: false,
      restoreAt: 0,
      netDrops: 0,
      served: [0, 0],
      busy: 0,
    });
  }
  function note(w, msg, kind = 'warning') {
    const r = init(w);
    r.alerts.unshift({ msg, t: w.s.time });
    r.alerts.length = Math.min(8, r.alerts.length);
    if (!w.previewing) w.events.push({ kind, msg });
  }
  function configure(w, key, value, uid = 1) {
    const c = plan(w),
      n = w.by(uid),
      level = tier(w);
    if (!level || !n || w.s.career.active) return false;
    const device = ['vlan', 'role', 'bus', 'zone'].includes(key);
    if (
      device ? !nodes(w).includes(n) || (['vlan', 'role'].includes(key) && !switchNode(n)) : n !== w.ingress
    )
      return false;
    if (key === 'target') {
      if (!nodes(w).some((v) => v.uid === Number(value))) return false;
      value = Number(value);
    } else if (
      !Object.hasOwn(choices, key) ||
      choices[key][0] > level ||
      !choices[key].slice(1).includes(value)
    )
      return false;
    if (key === 'event' && value !== 'none' && cases[value][0] > level) return false;
    if ((device ? (n[key] ?? defaults[key]) : c[key]) === value) return false;
    w.saveEdit();
    if (device) n[key] = value;
    else n.facility = { ...c, [key]: value };
    if (!w.ingress.facility) w.ingress.facility = { ...defaults };
    const r = init(w);
    if (['carriers', 'policy', 'ttl'].includes(key)) r.resolvers = [];
    if (key === 'replica' && value === 'sync') r.copy = r.version;
    return w.change('select');
  }

  function release(w) {
    if (w.s.career.active || !managed(w)) return false;
    w.saveEdit();
    for (const n of nodes(w)) for (const key of ['bus', 'zone', 'vlan', 'role']) delete n[key];
    delete w.ingress.facility;
    return w.change('select');
  }
  // Access switches carry a single service VLAN or a trunk. Spines
  // interconnect leaves, and cannot terminate server ports.
  function passes(from, to, service) {
    const tag = service === 'web' || service === 'api' ? '10' : '20';
    if (switchNode(to) && to.vlan && to.vlan !== 'trunk' && to.vlan !== tag) return false;
    if (from.role === 'spine' && !switchNode(to)) return false;
    if (to.role === 'spine' && !switchNode(from) && from.type !== 'edge') return false;
    if (['leaf', 'spine'].includes(from.role) && from.role === to.role) return false;
    return true;
  }
  function disabled(w, n) {
    const f = w.s.site?.fault;
    if (!f) return false;
    if (X.cases[f.id]) return X.disabled(w, n, f);
    if (n.type === 'edge' || n.type === 'fiber') return false;
    if (f.id === 'maintenance') return n.uid === f.target;
    if (f.id === 'zone') return assigned(n) === 'A' && !['battery', 'power'].includes(n.type);
    if (f.id === 'bus') {
      const d = plan(w).distribution;
      return d === 'single' || (d === 'split' && bus(n) === 'A');
    }
    return false;
  }
  function power(w, normal) {
    const c = plan(w),
      f = w.s.site?.fault;
    if (f?.id !== 'grid') return normal;
    return c.generator === 'hot' || f.forced || (c.generator === 'standby' && w.s.time - f.start >= hz)
      ? 32
      : 0;
  }
  function overhead(w) {
    const c = plan(w);
    return (
      X.overhead(c) +
      (c.storage === 'san' ? 3 : c.storage === 'nas' ? 1 : 0) +
      (shared(c) && c.replica !== 'off' ? 1 : 0) +
      (c.generator === 'hot' ? 1 : 0) +
      (c.coolant === 'liquid' ? 2 : 0) +
      (c.distribution === 'dual' ? 1 : 0)
    );
  }
  function metrics(w) {
    const c = plan(w);
    const cooling =
      w.nodes.filter((n) => n.type === 'cool').reduce((a, n) => a + w.draw(n), 0) +
      (c.coolant === 'liquid' ? 2 : 0) +
      (c.rejection === 'dry' ? 2 : c.rejection === 'hybrid' ? 1 : 0);
    const it = Math.max(
      1,
      w.watts - cooling - (c.generator === 'hot' ? 1 : 0) - (c.distribution === 'dual' ? 1 : 0),
    );
    const demand = w.watts + it * (c.coolant === 'liquid' ? 0.06 : 0.18);
    const remote = X.G.costs(c);
    const rent =
      remote.rent +
      X.rent(c) +
      (c.storage === 'san' ? 24 : c.storage === 'nas' ? 9 : 0) +
      (shared(c) && c.replica !== 'off' ? 14 : 0) +
      (c.carriers === 'dual' ? 12 : 0) +
      (c.generator === 'hot' ? 15 : c.generator === 'standby' ? 6 : 0) +
      (c.distribution === 'dual' ? 8 : c.distribution === 'split' ? 3 : 0) +
      (c.coolant === 'liquid' ? 8 : 0) +
      (c.backups !== 'off' ? 4 : 0);
    const { kw, water, carbon, charge } = X.footprint(w, c, it, demand);
    return {
      it,
      demand: kw,
      pue: kw / it,
      rent,
      cost: rent + charge + remote.kw * (c.energy === 'green' ? 0.92 : 0.75),
      water,
      carbon,
      remote,
    };
  }
  function iops(w, restoring = false) {
    const c = plan(w),
      r = w.s.site;
    if (!shared(c)) return 0;
    if (r?.missing && !restoring) return 0;
    const disk = r?.fault?.id === 'disk';
    if (disk && c.raid === 'stripe') return 0;
    if (r?.fault?.id === 'zone' && c.replica === 'off') return 0;
    const raw = c.storage === 'san' ? 120 : 40;
    return Math.floor(raw * { stripe: 1, mirror: 0.8, parity: 0.65 }[c.raid] * (disk ? 0.55 : 1));
  }
  function admit(w, p) {
    const c = plan(w),
      r = init(w),
      f = r.fault;
    if (!X.gateway(w, p)) return false;
    r.tokens ??= [24, 24];
    const dual = c.carriers === 'dual';
    const elapsed = f?.id === 'carrier' ? w.s.time - f.start : -1;
    let path = 0;
    if (dual && c.policy === 'dns') {
      // Four client networks cache their answers independently. A health
      // change affects only a subsequent lookup, not an unexpired answer.
      const id = r.cursor++ % 4;
      let answer = r.resolvers[id];
      if (!answer || answer.expires <= w.s.time) {
        answer = { path: elapsed >= 0 ? 1 : 0, expires: w.s.time + Number(c.ttl) * hz };
        r.resolvers[id] = answer;
        r.lookups++;
      }
      path = answer.path;
    } else if (dual) {
      if (c.policy === 'balance') path = r.cursor++ % 2;
      if (elapsed >= 4) path = 1;
    }
    if (f?.id === 'carrier' && dual && f.forced) path = 1;
    if (elapsed >= 0 && !path) {
      r.netDrops++;
      p.reason = 'Carrier A unavailable';
      return false;
    }
    if (dual) {
      if (r.tokens[path] < 1) {
        r.netDrops++;
        p.reason = 'Carrier capacity';
        return false;
      }
      r.tokens[path]--;
    }
    r.served[path]++;
    return true;
  }
  function store(w, p) {
    const c = plan(w);
    if (!shared(c) || p.noise || p.production || p.cached) return false;
    const r = init(w);
    const rate = iops(w, !!r.restoreAt);
    if (!rate || r.io.length >= 48) {
      p.reason = 'Storage unavailable';
      w.finish(p, false);
      return true;
    }
    const ops = (p.client === 'batch' ? 4 : p.k ? 2 : 1) + (c.replica === 'sync' ? 1 : 0);
    const start = Math.max(w.s.time, r.busy, r.restoreAt);
    r.busy = start + (ops * hz) / rate;
    const due = Math.ceil(r.busy) + (c.storage === 'nas' ? 1 : 0) + (c.replica === 'sync' ? 1 : 0);
    r.io.push({ p, due, ops, since: w.s.time });
    r.peak = Math.max(r.peak, r.io.length);
    return true;
  }
  function completeIO(w, r) {
    if (r.restoreAt) return;
    while (r.io.length && (!iops(w) || r.io[0].due <= w.s.time || w.s.time - r.io[0].p.born >= 40)) {
      const { p, since, ops } = r.io.shift();
      const ok = !!iops(w) && w.s.time - p.born < 40;
      p.ioMs = (w.s.time - since) * 50;
      if (ok) {
        r.operations += ops;
        r.version++;
        if (plan(w).replica === 'sync') r.copy = r.version;
      } else p.reason = 'Storage timeout';
      w.finish(p, ok);
    }
    if (!r.io.length) r.busy = 0;
  }
  function snapshot(w) {
    const r = init(w);
    if (tier(w) < 5 || !shared(plan(w)) || r.missing || !iops(w)) return false;
    r.backup = { t: w.s.time, version: r.version };
    return true;
  }
  function respond(w, action) {
    const r = w.s.site,
      c = plan(w);
    if (!r?.fault) return false;
    const handled = X.respond(w, c, r.fault, action);
    if (handled) {
      note(w, handled, 'recover');
      return true;
    }
    if (action === 'restore' && r.missing && r.backup && !r.restoreAt) {
      r.restoreAt = w.s.time + 10;
      note(w, 'Restoring snapshot · 0.5s', 'recover');
    } else if (action === 'switch' && r.fault.id === 'carrier' && c.carriers === 'dual' && !r.fault.forced) {
      r.fault.forced = true;
      note(w, 'Traffic moved to carrier B', 'recover');
    } else if (action === 'start' && r.fault.id === 'grid' && c.generator === 'standby' && !r.fault.forced) {
      r.fault.forced = true;
      note(w, 'Generator transfer complete', 'recover');
    } else return false;
    w.refresh();
    return true;
  }

  function eligible(w, id) {
    const c = plan(w);
    if (!Object.hasOwn(cases, id) || tier(w) < cases[id][0]) return 'Unlock this exercise first.';
    if (
      id === 'maintenance' &&
      !nodes(w).some((n) => n.uid === c.target && !w.disabled(n) && w.connected.has(n.uid))
    )
      return 'Choose a connected, powered maintenance target.';
    if (X.cases[id]) return X.eligible(w, c, id);
    if (['disk', 'zone', 'loss'].includes(id) && !shared(c)) return 'Select NAS or SAN in Storage.';
    if (id === 'zone' && !nodes(w).some((n) => assigned(n) === 'A' && w.connected.has(n.uid)))
      return 'Keep an active device in zone A.';
    return '';
  }
  function begin(w, id) {
    const c = plan(w),
      r = init(w);
    r.fault = { id, start: w.s.time, target: c.target };
    X.start(w, c, r.fault);
    if (r.fault.link) w.flush(w.by(r.fault.link));
    if (id === 'loss') {
      r.missing = true;
      r.copy = 0;
      if (c.restore === 'auto' && r.backup) {
        r.restoreAt = w.s.time + 10;
        for (const job of r.io) job.due += 10;
        r.busy += 10;
      }
    }
    if (id === 'zone' && c.replica !== 'off') {
      r.lost += Math.max(0, r.version - r.copy);
      r.version = r.copy;
    }
    note(w, cases[id][1] + ' · Open Ops to respond');
    if (!w.previewing && c.response === 'pause') w.events.push({ kind: 'sitePause' });
    for (const n of w.nodes) if (disabled(w, n)) w.flush(n);
    w.refresh();
  }
  function end(w) {
    const r = w.s.site;
    if (!r?.fault) return;
    if (r.missing) {
      r.lost += r.version;
      r.version = 0;
      r.missing = false;
      r.restoreAt = 0;
      note(w, 'Emergency rebuild · Dataset reset');
    }
    r.fault = null;
    note(w, 'Service window closed', 'recover');
    w.refresh();
  }
  function clear(w) {
    const r = w.s.site;
    if (!r) return;
    end(w);
    r.systems = X.fresh();
    X.G.clear(r);
    if (X.G.leases(plan(w)).length) r.systems.geo = X.G.fresh();
    r.io = [];
    r.busy = 0;
    r.tokens = null;
    r.served = [0, 0];
    r.netDrops = 0;
    r.resolvers = [];
    r.lookups = r.cursor = 0;
    r.peak = r.operations = r.lost = r.recovered = 0;
  }
  function tick(w) {
    const r = init(w),
      c = plan(w),
      t = w.s.time,
      a = w.s.career.active;
    if (a?.service) {
      const start = (Number(c.cue) - 1) * 120;
      if (a.elapsed === start && a.service.event !== 'none') begin(w, a.service.event);
      if (a.elapsed === start + 120) end(w);
      const m = metrics(w);
      const x = (r.systems ??= X.fresh());
      x.kwh += (m.demand + m.remote.kw) / 72000;
      x.water += (m.water * m.it) / 72000;
      x.grams += (m.carbon * (m.demand + m.remote.kw)) / 72000;
      a.service.expense += m.cost / 1000;
      a.service.energy += m.demand;
      a.service.it += m.it;
    }
    X.tick(w, c, r, note);
    if (r.fault?.id === 'grid' && t - r.fault.start === hz) w.refresh();
    if (r.restoreAt && t >= r.restoreAt) {
      r.lost += Math.max(0, r.version - r.backup.version);
      r.version = r.backup.version;
      r.missing = false;
      r.restoreAt = 0;
      r.recovered = t - r.fault.start;
      note(w, 'Snapshot restored · ' + r.lost + ' writes rolled back', 'recover');
    }
    r.tokens ??= [24, 24];
    for (const i of [0, 1]) r.tokens[i] = Math.min(24, r.tokens[i] + 24 / hz);
    completeIO(w, r);
    if (shared(c)) {
      if (c.replica === 'sync' && !r.missing) r.copy = r.version;
      if (c.replica === 'async' && t % hz === 0 && !r.missing && r.fault?.id !== 'zone') r.copy = r.version;
      if (c.backups !== 'off' && (!r.backup || t - r.backup.t >= Number(c.backups) * hz)) snapshot(w);
    }
  }
  function bill(w, perfect, base) {
    const a = w.s.career.active.service;
    if (!a) return null;
    const r = init(w);
    const met = X.success(a.event, r.systems, plan(w));
    const bonus = perfect && met && a.event !== 'none' ? Math.floor(base * 0.3) : 0;
    const expense = Math.min(base + bonus, Math.ceil(a.expense));
    return {
      event: a.event,
      met,
      systems: r.systems,
      impact: tier(w) >= 10,
      bonus,
      expense,
      pue: a.energy / Math.max(1, a.it),
      peak: r.peak,
      drops: r.netDrops,
      lost: r.lost,
      recovered: r.recovered,
    };
  }
  function issue(w) {
    const c = plan(w),
      r = w.s.site;
    if (!r || !managed(w)) return '';
    if (r.missing) return r.backup ? 'Restore the snapshot' : 'Volume offline · No backup';
    if (r.fault && !r.fault.fixed)
      return cases[r.fault.id][1] + (r.fault.detail ? ' · ' + r.fault.detail : '');
    if (w.branchLoad?.some((v) => v > X.rowLimit(c))) return 'Row overload · Check Capacity';
    if (shared(c) && r.io.length >= 4) return 'Storage queue · ' + r.io.length + ' jobs';
    const failed = w.s.log.findLast((e) => e.reason);
    return failed?.reason || '';
  }
  // Exercises are isolated, cold-start runs with the player's actual floor.
  function exercise(w, id) {
    const error = eligible(w, id);
    if (error || w.s.career.active) return { pass: false, message: error || 'Finish the shift first.' };
    const lab = new w.constructor(w.s),
      s = lab.s;
    lab.previewing = true;
    lab.globalExercise = !!X.G.cases[id];
    Object.assign(s, {
      trial: null,
      stage: 0,
      elapsed: 0,
      ready: true,
      freeBuild: true,
      arrivals: [0, 0],
      serial: 0,
      log: [],
      history: [],
      rotation: [0, 0, 0],
      traces: [null, null],
    });
    delete s.perimeterStats;
    s.career.engaged = false;
    s.research.flow = null;
    for (const n of lab.all) Object.assign(n, { queue: [], tokens: 0, load: 0, used: 0 });
    if (!lab.ingress.facility) lab.ingress.facility = { ...defaults };
    init(lab);
    clear(lab);
    lab.refresh();
    const r = s.site;
    for (let t = 0; t < 3 * hz; t++) lab.step();
    const baseline = lab.stats();
    lab.advancedExercise = !!X.cases[id];
    begin(lab, id);
    s.log = [];
    let deficient = 0;
    const sent = [0, 0],
      ok = [0, 0];
    for (let t = 0; t < 6 * hz; t++) {
      lab.step();
      if (lab.factor < 1) deficient++;
      for (let i = s.log.length - 1; i >= 0 && s.log[i].t === s.time; i--) {
        const e = s.log[i];
        sent[e.k]++;
        if (e.good) ok[e.k]++;
      }
    }
    if (lab.advancedExercise) {
      // Count the actual outage cohort, including packets still in flight.
      lab.advancedExercise = false;
      lab.drainingRegions = lab.globalExercise;
      end(lab);
      for (let t = 0; t < hz; t++) lab.step();
      for (const k of [0, 1]) {
        sent[k] = r.systems.sent[k];
        ok[k] = r.systems.ok[k];
      }
    }
    const scores = sent.map((v, k) => (v ? Math.floor((100 * ok[k]) / v) : 0));
    const healthy = baseline.good && scores.every((n) => n >= 90) && deficient <= 10 && !r.missing;
    const pass = healthy && X.success(id, r.systems, plan(lab)) && (id !== 'loss' || !!r.recovered);
    const earned = pass && !w.s.qualifications?.includes(id);
    if (earned) {
      (w.s.qualifications ??= []).push(id);
      w.s.research.chips++;
    }
    const hint = !baseline.good
      ? 'Restore both services and power before the outage.'
      : r.missing
        ? 'Enable snapshots and automatic restore.'
        : cases[id][2];
    return {
      pass,
      earned,
      scores,
      systems: r.systems,
      deficient,
      peak: r.peak,
      lost: r.lost,
      recovered: r.recovered,
      drops: r.netDrops,
      p95: lab.stats().p95,
      message: earned ? 'Passed · +1 research chip' : pass ? 'Passed again' : hint,
    };
  }
  return {
    X,
    migrate,
    chapters,
    cases,
    release,
    tier,
    plan,
    managed,
    assigned,
    bus,
    nodes,
    shared,
    configure,
    passes,
    disabled,
    power,
    overhead,
    metrics,
    iops,
    admit,
    store,
    snapshot,
    respond,
    eligible,
    clear,
    tick,
    bill,
    issue,
    exercise,
  };
})();
if (typeof module !== 'undefined') module.exports = Site;
