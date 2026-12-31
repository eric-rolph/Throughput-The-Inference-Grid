'use strict';

// Advanced contracts use simulated seconds, including the two-second drain.
// Rows share a branch circuit. The gateway and utility plant sit upstream.
const SiteSystems = (() => {
  const G = typeof module === 'undefined' ? SiteGlobal : require('./site-global.js');
  const chapters = [
    'Capacity',
    'Gateway resilience',
    'Change control',
    'Field service',
    'Sustainability',
    'Data centers',
    'Geographic redundancy',
    'Global load balancing',
  ];
  const cases = {
    ...G.cases,
    rush: [
      6,
      'Demand surge',
      'Serve 4 extra web and 2 extra AI requests per second. Keep each row within its circuit rating.',
    ],
    gateway: [
      7,
      'Gateway outage',
      'Lose the primary router and its uplink. Use a standby with a second physical path.',
    ],
    release: [
      8,
      'Faulty release',
      'Contain a bad deployment and restore the last working build. Keep each service within its error budget.',
    ],
    repair: [
      9,
      'Hardware failure',
      'Repair the busiest active server within two seconds. Replicas can cover the repair window.',
    ],
    leak: [
      9,
      'Cooling leak',
      'Isolate a pipe leak before it shuts down the busiest row. Use sensors or keep a second path outside that row.',
    ],
    drought: [
      10,
      'Water restriction',
      'Keep service healthy without cooling water for six seconds. Use a dry heat rejection path.',
    ],
  };
  const choices = {
    ...G.choices,
    circuit: [6, 'off', '10', '20'],
    aisles: [6, 'open', 'sealed'],
    gateway: [7, 'single', 'cold', 'hot'],
    management: [7, 'shared', 'separate'],
    rollout: [8, 'all', 'canary'],
    rollback: [8, 'manual', 'auto'],
    crew: [9, 'call', 'local'],
    parts: [9, 'order', 'stock'],
    leak: [9, 'manual', 'sensor', 'valve'],
    rejection: [10, 'standard', 'wet', 'hybrid', 'dry'],
    energy: [10, 'grid', 'green'],
  };
  function advance(w, base) {
    let level = Math.min(base, 6);
    while (
      level >= 6 &&
      level < chapters.length + 5 &&
      w.s.qualifications?.some((id) => cases[id]?.[0] === level)
    )
      level++;
    return level;
  }
  const rack = (n) => ['cpu', 'gpu', 'cache', 'trainer', 'registry', 'capture'].includes(n.type);
  const branch = (n) => rack(n) || ['switch', 'relay', 'cool'].includes(n.type);
  const rowLimit = (c) => Number(c?.circuit) || 0;
  function load(w) {
    const rows = Array(w.s.rows).fill(0);
    for (const n of w.nodes) if (branch(n)) rows[n.y] += w.draw(n);
    return rows;
  }
  function refresh(w) {
    w.branchLoad = rowLimit(w.ingress.facility) ? load(w) : null;
  }
  function factor(w, n) {
    if (!branch(n)) return 1;
    let f = w.branchLoad ? Math.min(1, rowLimit(w.ingress.facility) / Math.max(w.branchLoad[n.y], 1)) : 1;
    if (w.s.site?.fault?.id === 'drought' && rack(n)) {
      if (w.ingress.facility.rejection === 'wet') f *= 0.25;
      if (w.ingress.facility.rejection === 'hybrid') f *= 0.9;
    }
    return f;
  }
  function temperature(w, n) {
    const c = w.ingress.facility;
    if (!c) return 0;
    const row = w.branchLoad?.[n.y] || 0;
    const heat = c.aisles === 'sealed' ? -7 : Math.max(0, row - 7) * 1.5;
    const dry = w.s.site?.fault?.id === 'drought';
    if (c.rejection === 'wet' && dry) return heat + 44;
    if (c.rejection === 'dry' || (c.rejection === 'hybrid' && dry)) return heat + 5;
    return heat - (['wet', 'hybrid'].includes(c.rejection) ? 6 : 0);
  }
  function overhead(c) {
    return (
      (c.gateway === 'hot' ? 2 : c.gateway === 'cold' ? 1 : 0) +
      (c.management === 'separate' ? 1 : 0) +
      (c.rejection === 'dry' ? 2 : c.rejection === 'hybrid' ? 1 : 0)
    );
  }
  function rent(c) {
    return (
      (c.circuit === '20' ? 12 : 0) +
      (c.aisles === 'sealed' ? 6 : 0) +
      (c.gateway === 'hot' ? 15 : c.gateway === 'cold' ? 6 : 0) +
      (c.management === 'separate' ? 7 : 0) +
      (c.rollback === 'auto' ? 3 : 0) +
      (c.crew === 'local' ? 12 : 0) +
      (c.parts === 'stock' ? 8 : 0) +
      (c.leak === 'valve' ? 9 : c.leak === 'sensor' ? 3 : 0) +
      (c.rejection === 'hybrid' ? 8 : c.rejection === 'dry' ? 4 : 0)
    );
  }
  function footprint(w, c, it, demand) {
    const enabled = c.rejection && c.rejection !== 'standard';
    const restricted = w.s.site?.fault?.id === 'drought';
    const wet = enabled && !restricted && c.rejection !== 'dry';
    const water = wet ? (c.rejection === 'wet' ? 1.6 : 0.8) : 0;
    const kw = demand - (wet ? it * 0.07 : 0);
    const green = c.energy === 'green';
    const carbon = green ? 60 : 420;
    // Intensity in g CO2e/kWh and liters per IT kWh. Closed-loop plant
    // overhead is included above. Contract costs use game credits.
    return { kw, water, carbon, charge: kw * (green ? 0.92 : 0.75) + water * it * 0.08 };
  }
  function fresh() {
    return {
      sent: [0, 0],
      ok: [0, 0],
      badBuild: 0,
      rollbackMs: null,
      repairMs: null,
      isolatedMs: null,
      gatewayDrops: 0,
      standby: false,
      peakRow: 0,
      water: 0,
      grams: 0,
      kwh: 0,
    };
  }
  function hottest(w) {
    return w.nodes
      .filter(
        (n) =>
          ['gpu', 'cpu', 'cache'].includes(n.type) &&
          !w.disabled(n) &&
          n.mode !== 'drain' &&
          w.connected.has(n.uid),
      )
      .sort((a, b) => b.load * w.rate(b) - a.load * w.rate(a) || b.level - a.level || a.uid - b.uid)[0];
  }
  function eligible(w, c, id) {
    if (G.cases[id]) return G.eligible(c, id);
    if (id === 'rush' && !rowLimit(c)) return 'Choose a row circuit in Capacity before testing.';
    if (id === 'repair' && !hottest(w)) return 'Connect a working rack first.';
    if (id === 'drought' && (!c.rejection || c.rejection === 'standard'))
      return 'Choose a cooling system in Sustainability.';
    return '';
  }
  function start(w, c, f) {
    if (G.cases[f.id]) return G.start(w, c, f);
    const t = f.start;
    if (f.id === 'gateway') {
      f.link = w.adjacent(w.ingress).find((l) => !w.disabled(l))?.uid;
      f.ready = t + (c.gateway === 'hot' ? 3 : c.gateway === 'cold' ? 32 : Infinity);
      if (!Number.isFinite(f.ready)) f.ready = null;
    }
    if (f.id === 'release') f.samples = 0;
    if (f.id === 'repair') {
      const n = hottest(w);
      f.target = n?.uid;
      if (!n) return;
      f.ready = t + (c.crew === 'local' ? 3 : 55) + (c.parts === 'stock' ? 3 : 45);
      f.detail = n?.name;
    }
    if (f.id === 'leak') {
      const rows = load(w);
      f.row = rows.indexOf(Math.max(...rows));
      f.detail = 'Row ' + 'ABCDEF'[f.row];
      f.ready = t + (c.leak === 'valve' ? 2 : c.leak === 'sensor' ? (c.crew === 'local' ? 9 : 32) : 100);
    }
  }
  function disabled(w, n, f) {
    if (f.id === 'gateway') return !!f.link && n.uid === f.link;
    if (f.id === 'repair') return !!f.target && !f.fixed && n.uid === f.target;
    if (f.id === 'leak') return !f.fixed && f.tripped && branch(n) && n.y === f.row;
    return false;
  }
  function action(c, f) {
    if (f?.id === 'blackout') return G.action(c, f);
    if (!f || f.fixed) return null;
    if (f.id === 'release' && !f.revertAt) return ['rollback', 'Roll back'];
    if (f.id === 'leak' && !f.forced) return ['isolate', 'Isolate pipe'];
    if (f.id === 'gateway' && c.gateway === 'cold' && c.management === 'separate' && !f.forced)
      return ['takeover', 'Promote standby'];
    return null;
  }
  function respond(w, c, f, key) {
    if (f.id === 'blackout') return G.respond(w, c, f, key);
    if (action(c, f)?.[0] !== key) return '';
    const t = w.s.time;
    if (key === 'rollback') {
      f.revertAt = t + (c.management === 'separate' ? 3 : 15);
      return 'Rollback requested';
    }
    f.forced = true;
    f.ready = Math.min(f.ready, t + (key === 'takeover' ? 3 : c.crew === 'local' ? 4 : 15));
    return key === 'takeover' ? 'Standby starting' : 'Isolation requested';
  }
  function tick(w, c, r, note) {
    G.tick(w, c, r, note);
    const x = (r.systems ??= fresh()),
      f = r.fault,
      t = w.s.time;
    if (w.branchLoad) {
      if (t % 20 === 0) refresh(w);
      if (f?.id === 'rush') x.peakRow = Math.max(x.peakRow, ...w.branchLoad);
    }
    if (!f || f.fixed || !cases[f.id]) return;
    if (f.id === 'release' && f.revertAt && t >= f.revertAt) {
      f.fixed = true;
      x.rollbackMs = (t - f.start) * 50;
      note(w, 'Previous build restored', 'recover');
    }
    if (f.ready != null && t >= f.ready) {
      f.fixed = true;
      let msg = 'Standby gateway active';
      if (f.id === 'repair') {
        x.repairMs = (t - f.start) * 50;
        msg = f.detail + ' repaired';
      }
      if (f.id === 'leak') {
        x.isolatedMs = (t - f.start) * 50;
        msg = f.detail + ' leak isolated';
      }
      w.refresh();
      if (f.id === 'gateway') {
        x.standby =
          !!f.link &&
          w.adjacent(w.ingress).some((l) => !w.disabled(l) && w.public.has(l.a === 1 ? l.b : l.a));
        if (!x.standby) msg = 'Standby has no live uplink';
      }
      note(w, msg, f.id === 'gateway' && !x.standby ? 'warning' : 'recover');
    }
    if (f.id === 'leak' && !f.fixed && !f.tripped && t - f.start >= 5) {
      f.tripped = true;
      for (const n of w.nodes) if (disabled(w, n, f)) w.flush(n);
      note(w, f.detail + ' isolated from power');
      w.refresh();
    }
  }
  function arrivals(w) {
    G.arrivals(w);
    const f = w.s.site?.fault;
    if (f?.id !== 'rush') return;
    const t = w.s.time - f.start;
    if (t % 5 === 0) w.arrive(0, null, false, true);
    if (t % 10 === 2) w.arrive(1, null, false, true);
  }
  function record(w, p, extra) {
    const r = w.s.site;
    if (!r || p.noise) return;
    if (extra || w.advancedExercise) {
      p.probe = true;
      r.systems.sent[p.k]++;
    }
  }
  function gateway(w, p) {
    const r = w.s.site,
      f = r.fault;
    if (f?.id !== 'gateway' || (f.fixed && r.systems.standby)) return true;
    r.systems.gatewayDrops++;
    p.reason = 'Gateway unavailable';
    return false;
  }
  function deploy(w, p) {
    const r = w.s.site,
      f = r?.fault;
    if (f?.id !== 'release' || f.fixed || p.noise) return true;
    const c = w.ingress.facility;
    // A canary promotes after two seconds unless the health check stops it.
    if (c.rollout === 'canary' && w.s.time - f.start < 40 && f.samples++ % 10 !== 0) return true;
    r.systems.badBuild++;
    if (c.rollback === 'auto' && !f.revertAt) f.revertAt = w.s.time + (c.management === 'separate' ? 4 : 24);
    p.reason = 'Faulty release';
    return false;
  }
  function success(id, x, c) {
    if (G.cases[id]) return G.success(id, x.geo);
    if (id === 'rush') return x.peakRow <= rowLimit(c) && x.sent.every((n, k) => n && x.ok[k] * 10 >= n * 9);
    if (id === 'repair') return x.repairMs != null && x.repairMs <= 2000;
    if (id === 'release') return x.rollbackMs != null;
    if (id === 'leak') return x.isolatedMs != null;
    if (id === 'gateway') return x.standby;
    if (id === 'drought') return c.rejection === 'hybrid' || c.rejection === 'dry';
    return true;
  }
  function report(id, x) {
    if (G.cases[id]) return G.report(id, x.geo);
    const elapsed = (n) => (n == null ? 'pending' : n + ' ms');
    if (id === 'rush')
      return (
        'On time · Web ' +
        x.ok[0] +
        '/' +
        x.sent[0] +
        ' · AI ' +
        x.ok[1] +
        '/' +
        x.sent[1] +
        ' · Peak row ' +
        x.peakRow +
        ' kW'
      );
    if (id === 'gateway')
      return (
        (x.standby ? 'Backup active' : 'No backup path') + ' · ' + x.gatewayDrops + ' dropped during transfer'
      );
    if (id === 'release') return x.badBuild + ' failed requests · Rollback ' + elapsed(x.rollbackMs);
    if (id === 'repair') return 'Repair ' + elapsed(x.repairMs) + ' · Target 2,000 ms';
    if (id === 'leak')
      return (
        'Isolation ' +
        elapsed(x.isolatedMs) +
        (x.isolatedMs > 250 ? ' · Row lost power' : ' · Power protected')
      );
    if (id === 'drought') return 'Cooling water unavailable for 6s';
    return '';
  }
  return {
    G,
    report,
    choices,
    cases,
    chapters,
    advance,
    load,
    refresh,
    factor,
    rowLimit,
    temperature,
    overhead,
    rent,
    footprint,
    fresh,
    eligible,
    start,
    disabled,
    action,
    respond,
    tick,
    arrivals,
    record,
    gateway,
    deploy,
    success,
  };
})();
if (typeof module !== 'undefined') module.exports = SiteSystems;
