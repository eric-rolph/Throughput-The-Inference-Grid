'use strict';

// Virtual services live on GW-01. Policies are immutable per edit so the
// normal hall undo stack and contract checkpoints can restore them.
const Traffic = (() => {
  const site = () => (typeof module === 'undefined' ? Site : require('./site.js'));
  const edge = () => (typeof module === 'undefined' ? Edge : require('./edge.js'));
  const services = ['web', 'ai', 'batch'];
  const fabric = (n) => n.type === 'switch' || n.type === 'relay';
  const member = (n, service) => {
    if (service === 'api') return n.type === 'cpu';
    if (service === 'web') return ['cpu', 'cache'].includes(n.type);
    return n.type === 'gpu' || (service === 'ai' && n.type === 'cache' && n.inference);
  };
  const role = (n, service) => n.ltm?.[service] || 'active';
  const custom = (w) => w.nodes.some((n) => n.ltm && Object.keys(n.ltm).length);
  const tiered = (w) => w.ingress.ltm?.tier === 'api';
  const policy = (w, service) => w.ingress.ltm?.[service] || 'inherit';
  const privateSwitch = (n) => fabric(n) && n.ltm?.zone === 'private';

  function configure(w, uid, key, value) {
    if (Number.isInteger(w.s.incident)) return false;
    const n = w.by(uid);
    if (!n) return false;
    const allowed =
      n.type === 'edge'
        ? key === 'tier'
          ? ['direct', 'api']
          : services.includes(key)
            ? ['inherit', 'least', 'round', 'primary']
            : []
        : fabric(n) && key === 'zone'
          ? ['shared', 'private']
          : [...services, 'api'].includes(key) && member(n, key)
            ? ['active', 'standby', 'exclude']
            : [];
    if (!allowed.includes(value) || (n.ltm?.[key] ?? allowed[0]) === value) return false;
    n.ltm ??= {};
    w.saveEdit();
    n.ltm = { ...n.ltm, [key]: value };
    if (value === allowed[0]) delete n.ltm[key];
    return w.change('select');
  }

  function reset(w) {
    if (Number.isInteger(w.s.incident) || !custom(w)) return false;
    w.saveEdit();
    for (const n of w.nodes) if (n.ltm) n.ltm = {};
    return w.change('select');
  }

  // Each segment has its own path through the same physical queues. A web
  // process may originate a second leg, but racks never forward transit traffic.
  function paths(w, source, service, repeat = false) {
    const best = new Map([[source.uid, { cost: 0, path: [source.uid] }]]);
    const todo = new Set([source.uid]);
    const endpoints = [];
    const wait = (n) => (n.queue.length + 1 + (w.reserved?.get(n.uid) || 0) * 0.65) / w.rate(n);
    while (todo.size) {
      let u;
      for (const k of todo) if (!u || best.get(k).cost < best.get(u).cost) u = k;
      const from = best.get(u);
      todo.delete(u);
      for (const [l, n] of w.neighbors.get(u)) {
        if (n === source || n.type === 'edge' || w.disabled(n) || w.disabled(l) || n.mode === 'drain')
          continue;
        if (source === w.ingress && privateSwitch(n)) continue;
        if (w.ingress.facility && !site().passes(w.by(u), n, service)) continue;
        if (!fabric(n) && (!member(n, service) || (service === 'web' && n.type === 'cache' && !repeat)))
          continue;
        const cost = from.cost + wait(l) + wait(n);
        if ((best.get(n.uid)?.cost ?? Infinity) <= cost) continue;
        best.set(n.uid, { cost, path: [...from.path, l.uid, n.uid], n });
        if (fabric(n)) todo.add(n.uid);
        else if (!endpoints.includes(n.uid)) endpoints.push(n.uid);
      }
    }
    return endpoints.map((uid) => best.get(uid));
  }

  function available(entries, service) {
    const active = entries.filter((e) => role(e.n, service) === 'active');
    return active.length ? active : entries.filter((e) => role(e.n, service) === 'standby');
  }

  function frontEnds(w) {
    return paths(w, w.ingress, 'api')
      .map((entry) => ({
        ...entry,
        back: paths(w, entry.n, 'ai').filter((e) => role(e.n, 'ai') !== 'exclude'),
      }))
      .filter((e) => e.back.length);
  }
  function candidates(w, service, repeat = false) {
    if (service !== 'ai' || !tiered(w)) return paths(w, w.ingress, service, repeat);
    // Do not select an API server whose entire downstream pool is unavailable.
    const front = frontEnds(w);
    const best = new Map();
    for (const a of available(front, 'api'))
      for (const b of a.back) {
        const cost = a.cost + b.cost;
        if ((best.get(b.n.uid)?.cost ?? Infinity) <= cost) continue;
        best.set(b.n.uid, { n: b.n, cost, path: [...a.path, ...b.path.slice(1)] });
      }
    return [...best.values()];
  }

  function choose(w, service, repeat, preview = false) {
    let choices = available(candidates(w, service, repeat), service);
    if (!choices.length) return null;
    const hits = choices.filter((a) => service === 'web' && a.n.type === 'cache' && a.cost < 1);
    if (hits.length) choices = hits;
    const rule = policy(w, service);
    const dispatch = rule === 'inherit' ? w.s.dispatch : rule;
    if (dispatch === 'least') choices.sort((a, b) => a.cost - b.cost);
    else choices.sort((a, b) => a.n.uid - b.n.uid);
    if (dispatch !== 'round') return choices[0].path;
    const pool = hits.length ? 2 : service === 'web' ? 0 : service === 'batch' && rule !== 'inherit' ? 3 : 1;
    const cursor = w.s.rotation[pool] || 0;
    if (!preview) w.s.rotation[pool] = cursor + 1;
    return choices[cursor % choices.length].path;
  }

  // Probe every single failure without advancing time or rotating a live pool.
  function audit(w, service) {
    const Lab = w.constructor;
    const copy = new Lab(w.s);
    if (edge().settings(copy)[service] === 'deny') return { path: null, failures: [], denied: true };
    const path = choose(copy, service, false, true);
    const failures = [];
    if (!path) return { path, failures };
    // Only components on a working path can break all available paths.
    for (const uid of new Set(path.slice(1))) {
      if (copy.disabled(copy.by(uid))) continue;
      copy.by(uid).off = true;
      copy.refresh();
      if (!choose(copy, service, false, true)) failures.push(uid);
      copy.by(uid).off = false;
      copy.refresh();
    }
    return { path, failures };
  }

  const challenges = {
    launch: [
      'Public launch',
      'Test 10 web and 2 AI requests per second plus 6 unwanted requests. Block all unwanted traffic and serve at least 32 web requests from the CDN in 8 seconds.',
    ],
    reserve: [
      'Hot standby',
      'Set one AI worker to Standby. Keep service up when the active worker goes offline.',
    ],
    enclave: [
      'Private inference',
      'Enable the API tier. Connect a web rack to both a shared and a private switch. Give AI workers only private paths.',
    ],
    redundant: [
      'Switch redundancy',
      'Keep both services available after the loss of any single online switch.',
    ],
  };

  // Use a standard synthetic load for comparable results at every campaign
  // stage. The clone gets the actual clocks, heat, power, port and queue model.
  function challenge(w, id) {
    if (
      !Object.hasOwn(challenges, id) ||
      w.s.surge ||
      w.s.career.active ||
      Number.isInteger(w.s.incident) ||
      !w.s.wins.length
    )
      return { pass: false, message: 'Run tests between shifts after First light.' };
    const trial = new w.constructor(w.s);
    const s = trial.s;
    const launch = id === 'launch';
    edge().reset(trial);
    site().clear(trial);
    if (launch) {
      trial.ingress.perimeter = { ...edge().settings(trial), feed: 'public' };
    } else if (trial.ingress.perimeter) trial.ingress.perimeter.feed = 'normal';
    s.career.engaged = false;
    Object.assign(s, {
      stage: 0,
      ready: true,
      freeBuild: true,
      trial: null,
      arrivals: [0, 0],
      elapsed: 0,
      log: [],
      history: [],
      rotation: [0, 0, 0],
      serial: 0,
      traces: [null, null],
    });
    s.research.flow = null;
    for (const part of trial.all) Object.assign(part, { tokens: 0, queue: [], used: 0, load: 0 });
    trial.refresh();
    const first = choose(trial, 'ai', false, true);
    const fail = (message) => ({ pass: false, message });
    if (!first || !choose(trial, 'web', false, true))
      return fail('Restore both Web and AI routes before testing.');
    let outages = [];
    if (id === 'reserve') {
      const primary = trial.by(first.at(-1));
      if (role(primary, 'ai') !== 'active') return fail('Bring an active AI worker online first.');
      outages = [primary];
    }
    if (id === 'enclave') {
      if (!tiered(trial) || !first.some((uid) => privateSwitch(trial.by(uid))))
        return fail('Route inference through a web rack and a private switch.');
      if (paths(trial, trial.ingress, 'ai').length)
        return fail('An AI worker still has a direct path. Remove its shared link.');
    }
    if (id === 'redundant') outages = trial.nodes.filter((n) => fabric(n) && !trial.disabled(n));
    const cases = [null, ...outages];
    const results = [];
    for (const fault of cases) {
      const test = new w.constructor(s);
      test.edgeDrill = launch;
      test.s.trial = fault?.uid ?? null;
      test.refresh();
      const path = choose(test, 'ai', false, true);
      if (fault && id === 'reserve' && (!path || role(test.by(path.at(-1)), 'ai') !== 'standby'))
        return fail(
          'With ' +
            fault.name +
            ' out, traffic must reach a standby worker. Keep just one active worker for this test.',
        );
      for (let tick = 0; tick < 160; tick++) test.step();
      const stats = test.stats();
      const scores = stats.ok.map((n, k) => (stats.sent[k] ? (100 * n) / stats.sent[k] : 0));
      const report = launch ? edge().stats(test) : null;
      const protectedLaunch = !launch || (report.blocked === 48 && report.hits >= 32);
      const pass = protectedLaunch && scores.every((score) => score >= 97) && test.factor >= 1;
      results.push({ fault: fault?.name, report, pass, scores, p95: stats.p95, power: test.factor < 1 });
      if (!pass) break;
    }
    const pass = results.every((result) => result.pass);
    const report = results[0].report;
    const hint = report?.denied
      ? 'Allow both services through the firewall'
      : report?.overload
        ? 'Upgrade GW-01 for more firewall capacity'
        : report && report.blocked < 48
          ? 'Inspect Web and Inference in Edge'
          : report && report.hits < 32
            ? 'Enable the CDN and keep the origin online'
            : 'Load test failed';
    const earned = pass && !w.s.certificates?.includes(id);
    if (earned) {
      (w.s.certificates ??= []).push(id);
      w.s.research.chips++;
    }
    return {
      pass,
      earned,
      results,
      message: earned ? 'Certified · +1 research chip' : pass ? 'Verified again' : hint,
    };
  }

  return {
    custom,
    frontEnds,
    challenges,
    challenge,
    available,
    services,
    fabric,
    privateSwitch,
    role,
    policy,
    tiered,
    member,
    configure,
    reset,
    paths,
    candidates,
    choose,
    audit,
  };
})();
if (typeof module !== 'undefined') module.exports = Traffic;
