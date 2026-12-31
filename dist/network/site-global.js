'use strict';

// Remote sites are leased pools. All clocks, including transit, use 50 ms ticks.
const SiteGlobal = (() => {
  const cities = ['Virginia', 'Frankfurt', 'Singapore'];
  const codes = ['IAD', 'FRA', 'SIN'];
  const cases = {
    launch: [
      11,
      'Regional launch',
      'Serve at least 90% of 36 extra requests at the first leased site. The new market adds 4 web and 2 AI requests/s.',
    ],
    blackout: [
      12,
      'Virginia blackout',
      'Promote a replica within 500 ms with zero lost writes. Keep serving customers while Virginia is unreachable.',
    ],
    worldwide: [
      13,
      'Global premiere',
      'Frankfurt and Singapore each add 4 web and 2 AI requests/s. Serve 90% of each market locally within 450 ms.',
    ],
  };
  const choices = {
    frankfurt: [11, 'off', 'small', 'medium', 'large'],
    singapore: [11, 'off', 'small', 'medium', 'large'],
    share: [11, '0', '25', '50', '75'],
    preferred: [12, '1', '2'],
    mirror: [12, 'off', 'async', 'sync'],
    promote: [12, 'manual', 'slow', 'fast'],
    gslb: [13, 'weighted', 'nearest', 'adaptive'],
  };
  const sizes = { off: [0, 0, 0, 0], small: [3, 1, 4, 10], medium: [6, 3, 8, 20], large: [12, 6, 15, 34] };
  // Round-trip times between user regions and sites, in ticks.
  const rtt = [
    [0, 2, 5],
    [2, 0, 3],
    [5, 3, 0],
  ];
  const pool = (c, i) => sizes[i === 1 ? c.frankfurt : c.singapore] || sizes.off;
  const leases = (c) => [1, 2].filter((i) => pool(c, i)[0]);
  const recovery = (c) => (pool(c, Number(c.preferred))[0] ? Number(c.preferred) : leases(c)[0]);
  function costs(c) {
    const active = leases(c);
    const kw = active.reduce((v, i) => v + pool(c, i)[2], 0);
    const rent = active.reduce((v, i) => v + pool(c, i)[3], 0);
    return {
      kw,
      rent:
        rent +
        (active.length
          ? (c.mirror === 'sync' ? 12 : c.mirror === 'async' ? 5 : 0) +
            (c.promote === 'fast' ? 5 : 0) +
            (c.gslb === 'adaptive' ? 6 : 0)
          : 0),
    };
  }
  const zeros = () => [0, 0, 0];
  function fresh() {
    return {
      sent: zeros(),
      ok: zeros(),
      ms: zeros(),
      demand: zeros(),
      local: zeros(),
      sequence: [0, 0],
      version: 0,
      copied: 0,
      lost: 0,
      rto: null,
      leader: 0,
      peak: zeros(),
      cross: 0,
    };
  }
  function clear(r) {
    r.geoQueue = [];
    r.geoNext = [
      [0, 0],
      [0, 0],
      [0, 0],
    ];
    r.writeLog = [];
  }
  function eligible(c, id) {
    const sites = leases(c);
    if (!sites.length) return 'Lease a data center in Sites first.';
    if (id === 'worldwide' && sites.length < 2) return 'Lease both Frankfurt and Singapore in Sites.';
    return '';
  }
  function start(w, c, f) {
    if (f.id !== 'blackout') return;
    const r = w.s.site,
      g = r.systems.geo;
    f.detail = 'Primary offline';
    if (c.mirror !== 'off') {
      g.lost = g.version - g.copied;
      g.version = g.copied;
      r.lost += g.lost;
      r.writeLog = [];
      if (c.promote !== 'manual') f.promotion = f.start + (c.promote === 'fast' ? 4 : 26);
    }
  }
  function action(c, f) {
    if (f?.id === 'blackout' && c.mirror !== 'off' && !f.promotion) return ['promote', 'Promote replica'];
  }
  function respond(w, c, f, key) {
    if (key !== 'promote' || !action(c, f)) return '';
    f.promotion = w.s.time + 2;
    return 'Replica promotion requested';
  }
  function tick(w, c, r, note) {
    const g = r.systems.geo,
      f = r.fault,
      t = w.s.time;
    if (!g) return;
    if (f?.id === 'blackout' && !g.leader && f.promotion && t >= f.promotion) {
      g.leader = recovery(c);
      g.rto = (t - f.start) * 50;
      f.detail = cities[g.leader] + ' serving';
      note(w, f.detail + ' · ' + g.rto + ' ms', 'recover');
    }
    if (f?.id !== 'blackout' && g.leader) {
      g.leader = 0;
      g.copied = g.version;
      note(w, 'Virginia caught up and resumed service', 'recover');
    }
    while (r.writeLog.length && r.writeLog[0].due <= t) g.copied = r.writeLog.shift().version;
    const pending = r.geoQueue;
    r.geoQueue = [];
    for (const job of pending) {
      if (job.due <= t) w.finish(job.p, true);
      else r.geoQueue.push(job);
    }
  }
  function arrivals(w) {
    const f = w.s.site.fault;
    if (!['launch', 'worldwide'].includes(f.id)) return;
    const t = w.s.time - f.start;
    const targets = f.id === 'launch' ? [leases(w.ingress.facility)[0]] : [1, 2];
    for (const i of targets) {
      if (t % 5 === 1) w.arrive(0, null, false, true, i);
      if (t % 10 === 3) w.arrive(1, null, false, true, i);
    }
  }
  // The same customer sequence is used in rehearsals, rewinds and signed shifts.
  function assign(w, p, market) {
    if (p.noise || p.production || (!w.s.career.active && !w.globalExercise)) return;
    const c = w.ingress.facility,
      sites = leases(c);
    if (!sites.length) return;
    const r = w.s.site,
      g = (r.systems.geo ??= fresh());
    if (!r.geoQueue) clear(r);
    const n = market ? 0 : g.sequence[p.k]++;
    p.market = market || [0, 1, 0, 2, 0][n % 5];
    if (market) {
      p.launch = true;
      p.regionalLaunch = r.fault?.id === 'launch';
      g.demand[market]++;
    }
  }
  function marketIndex(g, p) {
    return p.launch ? g.demand[p.market] : g.sequence[p.k];
  }
  function route(w, p) {
    if (p.market === undefined) return;
    const r = w.s.site,
      c = w.ingress.facility,
      g = r.systems.geo;
    const sites = leases(c),
      out = r.fault?.id === 'blackout';
    let dc = 0;
    if (out && (!g.leader || c.gslb === 'weighted')) dc = g.leader;
    else if (r.fault?.id === 'launch' && p.launch) dc = p.market;
    else if (c.gslb === 'weighted') {
      const share = Number(c.share);
      const n = marketIndex(g, p);
      if (Math.floor((n * share) / 100) > Math.floor(((n - 1) * share) / 100))
        dc = sites[(Math.floor((n * share) / 100) - 1) % sites.length];
    } else {
      const delay = (i) => {
        const travel = rtt[p.market][i];
        if (c.gslb === 'nearest') return travel;
        if (i) return travel + Math.max(0, r.geoNext[i][p.k] - w.s.time);
        const home = w.nodes.filter(
          (v) => v.type === (p.k ? 'gpu' : 'cpu') && w.connected.has(v.uid) && !w.disabled(v),
        );
        const rate = home.reduce((a, v) => a + w.rate(v), 0);
        const queue = home.reduce((a, v) => a + v.queue.length, 0);
        return !rate ? Infinity : travel + (20 * queue) / rate;
      };
      dc = (out ? sites : [0, ...sites]).reduce((a, b) => (delay(b) < delay(a) ? b : a));
    }
    p.dc = dc;
    g.sent[dc]++;
    if (p.market !== dc) g.cross++;
    if (out && !dc) {
      p.reason = 'Waiting for regional failover';
      w.finish(p, false);
      return true;
    }
    if (!dc) return false;
    p.edge = cities[dc];
    const now = w.s.time,
      next = r.geoNext[dc],
      rate = pool(c, dc)[p.k];
    const start = Math.max(now, next[p.k]);
    if (start - now >= 20) {
      p.reason = 'Regional queue full';
      w.finish(p, false);
      return true;
    }
    next[p.k] = start + 20 / rate;
    g.peak[dc] = Math.max(g.peak[dc], Math.ceil(start - now) * 50);
    defer(w, p, Math.ceil(start - now) + 2);
    return true;
  }
  function defer(w, p, compute) {
    const r = w.s.site,
      c = w.ingress.facility;
    const sync = c.mirror === 'sync' && r.fault?.id !== 'blackout';
    // A write waits for the remote site or the recovery partner.
    const replica = p.dc || recovery(c);
    const delay = compute + rtt[p.market][p.dc] + (sync ? rtt[0][replica] : 0);
    if (!delay) return false;
    p.transit = true;
    r.geoQueue.push({ p, due: w.s.time + delay });
    return true;
  }
  function offline(w, p) {
    return p.dc === 0 && w.s.site.fault?.id === 'blackout';
  }
  function finish(w, p, ok, good, latency) {
    const r = w.s.site,
      g = r.systems.geo,
      c = w.ingress.facility;
    if (!ok) return;
    g.version++;
    if (c.mirror === 'sync' || g.leader) g.copied = g.version;
    else if (c.mirror === 'async') r.writeLog.push({ due: w.s.time + 20, version: g.version });
    if (!good) return;
    g.ok[p.dc]++;
    g.ms[p.dc] += latency;
    if (p.launch && p.market === p.dc && (p.regionalLaunch || latency <= 450)) g.local[p.dc]++;
  }
  function success(id, g) {
    if (!g) return false;
    if (id === 'blackout') return g.rto != null && g.rto <= 500 && g.lost === 0;
    const reached = (i) => g.demand[i] > 0 && g.local[i] * 10 >= g.demand[i] * 9;
    return id === 'launch' ? reached(1) || reached(2) : reached(1) && reached(2);
  }
  function report(id, g) {
    if (!g) return 'No regional traffic';
    if (id === 'blackout')
      return (
        (g.rto === null ? 'No promotion' : 'Recovered in ' + g.rto + ' ms') + ' · ' + g.lost + ' writes lost'
      );
    if (id === 'launch' || id === 'worldwide')
      return [1, 2]
        .filter((i) => g.demand[i])
        .map((i) => codes[i] + ' ' + g.local[i] + '/' + g.demand[i] + ' local')
        .join(' · ');
    return '';
  }
  return {
    fresh,
    cities,
    codes,
    cases,
    choices,
    sizes,
    rtt,
    pool,
    recovery,
    leases,
    costs,
    clear,
    eligible,
    start,
    action,
    respond,
    tick,
    arrivals,
    assign,
    route,
    defer,
    offline,
    finish,
    success,
    report,
  };
})();
if (typeof module !== 'undefined') module.exports = SiteGlobal;
