'use strict';
// A shift runs on Lab's actual network. Client identifiers travel with a
// packet until it completes or fails, even through queue flushes and saves.
const Contracts = (() => {
  const common = typeof module !== 'undefined' && module.exports;
  const offers = () => (common ? require('./offers.js') : Offers);
  const site = () => (common ? require('./site.js') : Site);
  const edge = () => (common ? require('./edge.js') : Edge);
  const ops = () => (common ? require('./ops.js') : Ops);
  const hz = 20,
    cueTicks = 6 * hz,
    duration = 8 * cueTicks,
    drainTicks = 2 * hz;
  const kinds = ['web', 'ai', 'batch'];
  const modes = ['auto', 'hold', 'steady', 'burst'];
  const clone = (x) => JSON.parse(JSON.stringify(x));
  function init(w) {
    w.s.career ??= {
      index: 0,
      rank: 0,
      won: 0,
      shifts: 0,
      streak: 0,
      earnings: 0,
      selection: ['web', 'ai'],
      level: 0,
      program: Array(8).fill('auto'),
      rules: {
        wiring: false,
        scale: false,
        thermal: false,
        energy: false,
        protect: true,
        production: true,
        repeat: false,
        reserve: 200,
        priority: 'auto',
      },
      engaged: false,
      active: null,
      last: null,
      actions: [],
      history: [],
    };
    w.s.career.projects ??= [];
    w.s.career.rules.expand ??= false;
    w.checkpoints = [];
  }
  const projects = {
    backbone: {
      name: 'Optical backbone',
      type: 'relay',
      tech: 'autopatch',
      requires: 'Auto patch',
      wins: 5,
      cost: 1800,
      chips: 3,
      desc: 'Adds two gateway ports. All fibers touching an optical spine carry 25% more traffic.',
    },
    liquid: {
      name: 'Liquid cooling',
      type: 'cool',
      tech: 'reclaim',
      requires: 'Heat recovery',
      wins: 12,
      cost: 2600,
      chips: 5,
      desc: 'Cooled racks in Eco run at normal speed and keep their lower power draw.',
    },
    provision: {
      name: 'Pod provisioning',
      type: 'switch',
      tech: 'modules',
      parent: 'backbone',
      requires: 'Modules + Optical backbone',
      wins: 15,
      cost: 3200,
      chips: 5,
      desc: 'Unlock automatic row purchases for copied pods and an optional 3,000 cr per-shift limit.',
    },
    foundry: {
      name: 'Model foundry',
      type: 'trainer',
      tech: 'cloud',
      parent: 'liquid',
      requires: 'Edge cloud + Liquid cooling',
      wins: 20,
      cost: 4200,
      chips: 7,
      desc: 'Double production speed on cooled recorders, trainers and registries. Their traffic still competes for network capacity.',
    },
  };
  function blocked(w, key) {
    const c = w.s.career,
      p = projects[key];
    if (!p || Number.isInteger(w.s.incident)) return 'Unavailable';
    if (c.projects.includes(key)) return 'Installed';
    if (c.won < p.wins) return p.wins + ' contracts required';
    if (!w.has(p.tech) || (p.parent && !c.projects.includes(p.parent))) return p.requires + ' required';
    if (c.active || (w.outage && !w.s.ready)) return 'Install between shifts';
    if (w.s.research.chips < p.chips) return 'Need ' + (p.chips - w.s.research.chips) + ' more chips';
    if (w.s.cash < p.cost) return 'Need ' + (p.cost - w.s.cash) + ' more credits';
    return '';
  }
  function invest(w, key) {
    const p = projects[key],
      reason = blocked(w, key);
    if (reason) return w.fail(reason);
    w.s.cash -= p.cost;
    w.s.research.chips -= p.chips;
    w.s.career.projects.push(key);
    // The investment is permanent, so earlier build snapshots may no longer refund this budget.
    w.edits = [];
    return w.change('upgrade', p.name + ' installed');
  }
  function board(w) {
    const c = w.s.career;
    return c.active?.board || offers().round(c.index, c.level);
  }
  function loads(b, selection) {
    return Array.from({ length: 8 }, (_, i) =>
      kinds.map((k) => (selection.includes(k) ? b.offers.find((o) => o.kind === k).rates[i] : 0)),
    );
  }
  function mission(w) {
    const a = w.s.career.active;
    if (!a)
      return [
        'Between shifts',
        4,
        2,
        0,
        'Expand your hall or book the next shift.',
        'Use Contracts to choose customers and rehearse the next shift.',
      ];
    const [web, ai, batch] = a.loads[a.cue];
    return [a.board.name, web, ai + batch, 0, 'Keep your signed clients on target.', a.board.event.desc];
  }
  function eligible(w) {
    if (Number.isInteger(w.s.incident)) return 'Return to the main hall.';
    if (!w.s.wins.length) return 'Connect SW-01 to GPU-01 and finish First light.';
    if (w.s.career.active) return 'A shift is already running.';
    if (w.outage && !w.s.ready) return 'End the current outage drill first.';
    return '';
  }
  function clearTraffic(w) {
    const s = w.s;
    edge().reset(w);
    site().clear(w);
    s.log = [];
    s.history = [];
    s.traces = [null, null];
    s.arrivals = [0, 0];
    s.elapsed = 0;
    if (!s.ready) s.hold = 0;
    w.edits = [];
    w.pulses = [];
    // Never delete in-flight production reservations. They still need to
    // arrive or fail on the edited topology to release their inputs.
    for (const n of w.all) {
      n.queue = n.queue.filter((p) => p.production);
      n.load = 0;
      n.used = 0;
      n.tokens = 0;
    }
    w.refresh();
  }
  function start(w, selection) {
    const s = w.s,
      c = s.career,
      err = eligible(w);
    if (err) return w.fail(err);
    if (
      !Array.isArray(selection) ||
      !selection.length ||
      selection.some((k) => !kinds.includes(k)) ||
      new Set(selection).size !== selection.length
    )
      return w.fail('Choose at least one customer.');
    const event = site().plan(w).event;
    if (event !== 'none' && site().eligible(w, event)) return w.fail(site().eligible(w, event));
    if (s.ready && !s.freeBuild) w.stay();
    const b = board(w);
    c.engaged = true;
    c.selection = [...selection];
    c.actions = [];
    w.checkpoints = [];
    const clients = b.offers
      .filter((o) => selection.includes(o.kind))
      .map((o) => ({
        ...o,
        sent: 0,
        done: 0,
        good: 0,
        issued: 0,
        total: o.rates.reduce((n, v) => n + v, 0) * 6,
        progress: 0,
        backlog: 0,
      }));
    c.active = {
      service: w.ingress.facility ? { event, expense: 0, energy: 0, it: 0 } : null,
      board: b,
      clients,
      cue: 0,
      elapsed: 0,
      loads: loads(b, selection),
      heat: 0,
      limit: null,
      cash: s.cash,
      income: s.research.income,
      priority: 'fifo',
      pausedBatch: false,
      goal: requirement(c),
      samples: {
        jobs: 0,
        links: {},
        rows: {},
        net: 0,
        peak: 0,
        releases: s.research.made.releases,
        edge: s.research.edgeJobs,
      },
      timeline: Array.from({ length: 8 }, () => ({
        missed: 0,
        failed: 0,
        peak: 0,
        watts: 0,
        delivered: 0,
        clipped: 0,
      })),
    };
    clearTraffic(w);
    checkpoint(w);
    apply(w);
    return w.change('jump', b.name + ' · ' + clients.length + ' signed');
  }
  function leave(w) {
    const c = w.s.career;
    if (c.active || !c.engaged) return false;
    c.engaged = false;
    clearTraffic(w);
    return w.change('select', 'Work orders resumed');
  }
  function checkpoint(w) {
    if (!w.previewing) w.checkpoints[w.s.career.active.cue] = clone(w.s);
  }
  function rewind(w, cue) {
    const a = w.s.career.active;
    if (!a || !Number.isInteger(cue) || cue < 0 || cue > a.cue || !w.checkpoints[cue])
      return w.fail('Choose a recorded cue from this run.');
    // Restore purchases, energy, products and money together. A settled
    // shift never exposes its checkpoints and can pay only once.
    w.s = clone(w.checkpoints[cue]);
    w.checkpoints.length = cue + 1;
    w.edits = [];
    w.pulses = [];
    w.events = [];
    w.refresh();
    apply(w);
    return w.change('recover', 'Rewound to cue ' + (cue + 1) + ' · Floor and budget restored');
  }
  function target(w, kind) {
    const pool =
      kind === 'link'
        ? w.adjacent(w.ingress)
        : w.nodes.filter((n) => {
            if (!w.connected.has(n.uid) && !['cool'].includes(n.type)) return false;
            if (kind === 'switch') return ['switch', 'relay'].includes(n.type);
            if (kind === 'gpu') return n.type === 'gpu' || (n.type === 'cache' && n.inference);
            return kind === n.type;
          });
    return pool
      .filter((n) => !n.off)
      .sort((a, b) => b.load * w.rate(b) - a.load * w.rate(a) || b.level - a.level)[0];
  }
  function apply(w) {
    const s = w.s,
      c = s.career,
      a = c.active,
      e = a.board.event;
    const hit = a.cue >= e.start && a.cue < e.end;
    a.heat = hit && e.kind === 'heat' ? e.value : 0;
    a.limit = hit && e.kind === 'power' ? e.value : null;
    if (hit && !a.hit) {
      a.hit = true;
      const outage = ['link', 'gpu', 'switch', 'cool', 'cache'].includes(e.kind) ? target(w, e.kind) : null;
      if (outage) {
        s.trial = outage.uid;
        a.outageName = w.label(outage);
        w.edits = [];
        w.flush(outage);
      }
      w.events.push({ kind: 'warning', msg: e.name + (outage ? ' · ' + a.outageName + ' offline' : '') });
    } else if (!hit && a.hit) {
      a.hit = false;
      s.trial = null;
      w.events.push({ kind: 'recover', msg: 'Normal operations restored' });
    }
    w.refresh();
    configure(w);
  }
  function prioritize(w) {
    const c = w.s.career,
      a = c.active;
    if (!a) return;
    const live = a.clients.filter((o) => o.kind !== 'batch').sort((a, b) => a.deadline - b.deadline);
    a.priority = c.rules.priority === 'auto' ? live[0]?.kind || 'fifo' : c.rules.priority;
  }
  function configure(w) {
    prioritize(w);
    ops().tick(w);
  }
  function before(w) {
    const a = w.s.career.active;
    if (a.elapsed >= duration) return;
    const cue = Math.floor(a.elapsed / cueTicks);
    if (a.cue !== cue) {
      a.cue = cue;
      checkpoint(w);
      apply(w);
    } else if (a.elapsed && a.elapsed % hz === 0) configure(w);
  }
  function renderRate(w, a, mode, b) {
    if (!b || mode === 'hold') return 0;
    const [web, ai, batch] = a.loads[a.cue];
    if (mode === 'steady') return Math.max(1, batch);
    if (mode === 'burst') return Math.max(8, batch * 2, Math.ceil(b.backlog / 2));
    const traffic = common ? require('./traffic.js') : Traffic;
    if (traffic.custom(w)) {
      // Reserve only the capacity shared with the active inference pool.
      const pool = (service) => traffic.available(traffic.candidates(w, service), service).map((e) => e.n);
      const render = pool('batch');
      const capacity = (members) => members.reduce((total, n) => total + w.rate(n), 0);
      const dedicated = capacity(pool('ai').filter((n) => !render.includes(n)));
      const spare = capacity(render) - Math.max(0, ai - dedicated);
      const uplinks = w
        .adjacent(w.ingress)
        .filter((l) => !traffic.privateSwitch(w.by(l.a === 1 ? l.b : l.a)));
      return Math.max(
        0,
        Math.floor(Math.min(spare, Math.min(capacity(uplinks), w.rate(w.ingress)) - web - ai) + 1e-6),
      );
    }
    const free = w.nodes.filter((n) => w.connected.has(n.uid) && n.mode !== 'drain');
    const gpu = free.filter((n) => n.type === 'gpu').reduce((v, n) => v + w.rate(n), 0);
    const edge = free.filter((n) => n.inference).reduce((v, n) => v + w.rate(n), 0);
    const uplink = w.adjacent(w.ingress).reduce((v, l) => v + w.rate(l), 0);
    const ceiling = Math.min(gpu, gpu + edge - ai, Math.min(uplink, w.rate(w.ingress)) - web - ai);
    return Math.max(0, Math.floor(ceiling + 1e-6));
  }
  function arrivals(w) {
    const c = w.s.career,
      a = c.active;
    if (a.elapsed >= duration) return;
    let batch;
    for (const client of a.clients) {
      client.progress += client.rates[a.cue];
      while (client.progress >= hz) {
        client.progress -= hz;
        client.issued++;
        if (client.kind === 'batch') client.backlog++;
        else {
          client.sent++;
          w.arrive(client.kind === 'web' ? 0 : 1, client);
        }
      }
      if (client.kind === 'batch') batch = client;
    }
    if (w.ingress.perimeter) edge().background(w);
    // A request from a backstage job uses the same AI rack, switch,
    // gateway and fibers as a caption. Deferred work has a finite deadline.
    const pressure = w.all.some((n) => n.queue.length >= (n.type === 'fiber' ? 3 : 4)) || w.factor < 0.94;
    a.holdProduction = c.rules.production && pressure;
    a.pausedBatch = !!batch && (c.program[a.cue] === 'hold' || (c.rules.protect && pressure));
    if (batch) {
      const rate = a.pausedBatch ? 0 : renderRate(w, a, c.program[a.cue], batch);
      a.rate = rate;
      a.tokens = Math.min((a.tokens || 0) + rate / hz, 1 + rate / hz);
      while (rate > 0 && batch.backlog && a.tokens >= 1 - 1e-7) {
        a.tokens = Math.max(0, a.tokens - 1);
        batch.backlog--;
        batch.sent++;
        w.arrive(1, batch);
      }
    }
  }
  function finish(w, p, ok, latency) {
    const a = w.s.career.active,
      client = a?.clients.find((o) => o.kind === p.client);
    if (!client) return false;
    const batch = p.client === 'batch';
    const good = !!ok && (batch || latency <= client.deadline);
    client.done++;
    const cue = a.timeline[p.cue];
    if (good) {
      client.good++;
      if (a.goal && !p.edge) {
        const s = a.samples,
          link = p.path[1],
          row = w.by(p.path.at(-1)).y;
        s.jobs++;
        s.links[link] = (s.links[link] || 0) + 1;
        s.rows[row] = (s.rows[row] || 0) + 1;
      }
      if (batch) cue.clipped++;
      else cue.delivered++;
    } else if (batch) {
      client.backlog++;
      cue.failed++;
    } else cue.missed++;
    return good;
  }

  function score(client) {
    const won = client.good * 100 >= client.total * client.sla;
    return {
      name: client.name,
      kind: client.kind,
      good: client.good,
      total: client.total,
      sla: client.sla,
      won,
      deadline: client.deadline,
      pay: client.pay,
      earned: won ? client.pay : 0,
    };
  }
  // Each promotion tests a different property of the running data center.
  // Count completed customer packets only, never stale links or idle replicas.
  function requirement(c) {
    if (c.level < 4) return null;
    const cycle = c.level === 12;
    const variant = cycle ? 4 + ((c.index * 3) % 8) : c.level;
    const goals = {
      4: [
        'uplinks',
        cycle ? 3 : 2,
        'gateway links each carrying ≥10% of deliveries',
        'Wire separate switches to the gateway and split the racks between them.',
      ],
      5: [
        'releases',
        cycle ? 4 : 1,
        cycle ? 'new releases from your production line' : 'new release from your production line',
        'Connect a recorder, trainer and registry. Keep web and AI jobs flowing and make room in storage.',
      ],
      6: [
        'power',
        cycle ? 43 : 36,
        'kW average net draw or less',
        'Use Eco clocks, stage cooling and recover heat. Extra UPS units raise supply only.',
      ],
      7: [
        'rows',
        cycle ? 4 : 3,
        'rack rows each serving ≥10% of deliveries',
        'Spread web and AI replicas across rows. Try round robin on the gateway.',
      ],
      8: [
        'heat',
        cycle ? 60 : 68,
        '°C peak temperature or less',
        'Cool every busy rack and wait for the floor to cool before starting.',
      ],
      9: [
        'edge',
        cycle ? 240 : 100,
        'AI jobs served on caches',
        'Unlock Edge cloud and turn on inference at a connected cache. Sign the AI client.',
      ],
      10: [
        'rows',
        cycle ? 5 : 4,
        'rack rows each serving ≥10% of deliveries',
        'Buy extra rows. Balance work across them with round robin or separate switch paths.',
      ],
      11: [
        'combined',
        cycle ? 4 : 3,
        'new releases at ≤46 kW average net draw',
        'Tune production, rack clocks and heat recovery together.',
      ],
    };
    const [kind, value, unit, hint] = goals[variant];
    return { kind, value, title: value + ' ' + unit, hint };
  }
  function progress(w) {
    const a = w.s.career.active,
      g = a?.goal;
    if (!g) return null;
    const samples = a.samples;
    const average = Math.ceil((samples.net / Math.max(1, a.elapsed)) * 10) / 10;
    const count = (key) => Object.values(samples[key]).filter((n) => n * 10 >= samples.jobs).length;
    const made = w.s.research.made.releases - samples.releases;
    const current = {
      uplinks: count('links'),
      rows: count('rows'),
      power: average,
      heat: samples.peak,
      releases: made,
      edge: w.s.research.edgeJobs - samples.edge,
      combined: made,
    }[g.kind];
    const met = ['power', 'heat'].includes(g.kind)
      ? current <= g.value
      : current >= g.value && (g.kind !== 'combined' || average <= 46);
    const text = current + ' / ' + g.value + (g.kind === 'combined' ? ' · ' + average + ' kW' : '');
    return { ...g, current, text, met };
  }
  function required(level) {
    return level < 2 ? 1 : level < 7 ? 2 : 3;
  }
  function prepare(w) {
    if (eligible(w)) return false;
    if (w.s.ready && !w.s.freeBuild) w.stay();
    if (!w.s.career.engaged) {
      w.s.career.engaged = true;
      clearTraffic(w);
    }
    return true;
  }
  function settle(w) {
    const s = w.s,
      c = s.career,
      a = c.active;
    const results = a.clients.map(score),
      wins = results.filter((r) => r.won).length;
    const perfect = wins === results.length;
    const goal = progress(w);
    const passed = perfect && (!goal || goal.met);
    const bonus =
      perfect && wins > 1 ? Math.floor(results.reduce((n, r) => n + r.pay, 0) * (wins - 1) * 0.1) : 0;
    const basePay = results.reduce((v, o) => v + o.earned, 0);
    const perimeter = s.perimeterStats ?? null;
    const publicBonus =
      perfect &&
      perimeter?.noise &&
      perimeter.blocked * 100 >= perimeter.noise * 95 &&
      results.some((r) => r.kind !== 'batch')
        ? Math.floor(basePay * 0.15)
        : 0;
    const service = site().bill(w, perfect, basePay);
    const paid = basePay + bonus + publicBonus + (service ? service.bonus - service.expense : 0);
    const spent = a.cash + (s.research.income - a.income) - s.cash;
    const chips = wins + (perfect && wins === 3 ? 1 : 0);
    const projected = c.won + wins;
    c.last = {
      goal,
      name: a.board.name,
      index: c.index,
      level: c.level,
      event: a.board.event,
      timeline: a.timeline,
      results,
      paid,
      bonus,
      publicBonus,
      service,
      perimeter,
      spent,
      chips,
      perfect,
      permit: c.won < 5 && projected >= 5 ? 'E' : c.won < 12 && projected >= 12 ? 'F' : null,
    };
    c.shifts++;
    c.earnings += paid;
    c.won = projected;
    c.streak = perfect ? c.streak + 1 : 0;
    c.history.unshift({ name: c.last.name, wins, total: results.length, paid, level: c.level });
    c.history.length = Math.min(c.history.length, 6);
    if (passed && c.level === c.rank && wins >= required(c.level) && c.rank < 12) {
      c.last.promoted = true;
      c.rank = Math.min(12, c.rank + 1);
      c.level = c.rank;
    }
    c.index++;
    s.cash += paid;
    s.research.chips += chips;
    s.trial = null;
    c.active = null;
    w.checkpoints = [];
    ops().reset(w);
    clearTraffic(w);
    if (c.rules.repeat && passed) {
      start(w, c.selection);
      w.events.push({ kind: 'upgrade', msg: c.last.name + ' · +' + paid + ' cr · Next shift booked' });
    } else {
      if (!passed) c.rules.repeat = false;
      w.events.push({ kind: 'settled', msg: c.last.name + ' · ' + paid + ' credits' });
    }
  }
  function after(w) {
    const a = w.s.career.active,
      rec = a.timeline[a.cue];
    if (a.goal) a.samples.net += Math.max(0, w.watts - w.s.research.recovered);
    if (a.elapsed % 5 === 0) {
      rec.peak = Math.max(rec.peak, Math.round(Math.max(0, ...w.nodes.map((n) => n.temp))));
      if (a.goal) a.samples.peak = Math.max(a.samples.peak, rec.peak);
      rec.watts = Math.max(rec.watts, w.watts);
    }
    if (++a.elapsed >= duration + drainTicks) settle(w);
  }
  function skip(w) {
    const c = w.s.career;
    if (c.active || !w.s.wins.length || Number.isInteger(w.s.incident)) return false;
    c.index++;
    return true;
  }
  function abort(w) {
    const c = w.s.career;
    if (!c.active) return false;
    c.rules.repeat = false;
    c.active = null;
    w.s.trial = null;
    w.checkpoints = [];
    c.streak = 0;
    ops().reset(w);
    clearTraffic(w);
    return w.change('warning', 'Shift stopped · Build retained, no payout');
  }
  return {
    init,
    projects,
    blocked,
    invest,
    prepare,
    required,
    requirement,
    progress,
    mission,
    board,
    loads,
    start,
    eligible,
    leave,
    before,
    after,
    arrivals,
    finish,
    rewind,
    abort,
    skip,
    score,
    configure,
    prioritize,
    kinds,
    modes,
    cueTicks,
    duration,
    drainTicks,
  };
})();
if (typeof module !== 'undefined') module.exports = Contracts;
