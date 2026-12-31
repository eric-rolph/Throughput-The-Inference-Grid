'use strict';

// The campaign walkthrough uses the same edits, prices and outage controls
// available on the floor. No cash, timers or demand values are injected.
const test = require('node:test');
const assert = require('node:assert/strict');
const { Lab, hz, id } = require('../dist/network/sim.js');

const snapshot = (w) => JSON.parse(JSON.stringify(w.s));
function run(w, seconds) {
  for (let i = 0; i < seconds * hz; i++) w.step();
}
function install(w, type, x, y) {
  assert.ok(w.install(type, x, y), w.events.at(-1)?.msg);
  return w.at(x, y).uid;
}
function patch(w, a, ...destinations) {
  for (const b of destinations) assert.ok(w.patch(a, b), w.events.at(-1)?.msg);
}
function upgrade(w, ...parts) {
  for (const uid of parts) assert.ok(w.upgrade(uid), w.events.at(-1)?.msg);
}
function until(w, predicate, seconds) {
  for (let i = 0; i < seconds * hz && !predicate(); i++) w.step();
  assert.ok(predicate(), w.m[0] + ' timed out: ' + JSON.stringify(w.stats()));
}
function complete(w, name) {
  assert.equal(w.m[0], name);
  assert.equal(w.s.ready, false);
  const stage = w.s.stage;
  const cash = w.s.cash;
  assert.ok(cash >= 0);
  until(w, () => w.s.ready, 20);
  const stats = w.stats();
  for (const k of [0, 1]) {
    assert.ok(stats.sent[k] > 0);
    assert.ok(stats.ok[k] / stats.sent[k] >= (stage === 0 ? 0.95 : 0.97));
  }
  assert.ok(stats.p95 > 0 && stats.p95 <= 1000);
  assert.ok(stats.extra);
  assert.ok(w.s.hold >= w.need);
  assert.equal(w.s.wins.length, stage + 1);
  // The simulation pauses at a win. Neither time nor rewards can be farmed.
  const finished = snapshot(w);
  run(w, 1);
  assert.deepEqual(snapshot(w), finished);
  assert.ok(w.advance());
  assert.equal(w.s.stage, stage + 1);
  assert.equal(w.s.cash, cash + w.m[3]);
  assert.equal(w.s.hold, 0);
  assert.equal(w.s.ready, false);
  assert.equal(w.outage, false);
  assert.equal(w.advance(), false);
  assert.equal(w.s.cash, cash + w.m[3]);
  return stats;
}
function drill(w, type) {
  assert.ok(w.fault);
  until(w, () => w.stats().good, 15);
  assert.equal(w.stats().extra, false);
  const busiest = w.candidate();
  assert.equal(busiest.type, type);
  assert.ok(w.test(), w.events.at(-1)?.msg);
  assert.equal(w.s.trial, busiest.uid);
  assert.equal(w.rate(busiest), 0);
  assert.equal(w.diagnosis(busiest)[0], 'Outage');
  assert.equal(w.remove(busiest.uid), false);
  assert.equal(w.upgrade(busiest.uid), false);
  assert.equal(w.set(busiest.uid, 'off', true), false);
  assert.equal(w.s.hold, 0);
  assert.equal(w.need, 6);
  return busiest;
}

test('patching enforces endpoint type, physical port limits and undirected links', () => {
  const w = new Lab();
  const [gateway, sw, web, ai] = w.nodes.map((n) => n.uid);
  assert.equal(w.patch(sw, gateway), false);
  assert.equal(w.patch(web, ai), false);
  assert.equal(w.patch(gateway, ai), false);
  assert.equal(w.patch(sw, sw), false);
  assert.equal(w.links.length, 2);
  assert.equal(w.remove(gateway), false);
  assert.ok(!w.connected.has(ai));
  patch(w, sw, ai);
  assert.ok(w.connected.has(ai));
  const backup = install(w, 'switch', 2, 2);
  patch(w, backup, gateway, web, ai);
  const extra = install(w, 'switch', 2, 0);
  for (const endpoint of [gateway, web, ai]) assert.equal(w.patch(extra, endpoint), false);
  patch(w, extra, sw, backup);
  assert.ok(w.set(sw, 'off', true));
  assert.ok(w.connected.has(ai) && w.connected.has(web));
  assert.ok(w.set(backup, 'off', true));
  assert.ok(!w.connected.has(ai) && !w.connected.has(web));
});

test('recycling refunds attached fiber, undo restores upgrades, and rejected edits cost nothing', () => {
  const w = new Lab();
  const start = w.s.cash;
  const sw = w.at(2, 1).uid;
  assert.equal(w.install('cpu', 2, 1), false);
  assert.equal(w.install('cpu', 3, 3), false);
  assert.equal(w.install('cpu', -1, 0), false);
  const cache = install(w, 'cache', 4, 0);
  patch(w, sw, cache);
  const link = id(cache, sw);
  upgrade(w, link);
  const balance = w.s.cash;
  assert.equal(w.install('gpu', 4, 1), false);
  assert.equal(w.s.cash, balance);
  assert.ok(w.remove(cache));
  assert.equal(w.by(link), undefined);
  assert.equal(w.s.cash, start);
  assert.ok(w.undo());
  assert.equal(w.by(link).level, 2);
  assert.ok(w.connected.has(cache));
  assert.equal(w.s.cash, balance);
  assert.ok(w.undo());
  assert.equal(w.by(link).level, 1);
  assert.equal(w.s.cash + w.by(cache).paid, start);
});

test('cooling reaches diagonally and UPS availability limits clock speed under overload', () => {
  const w = new Lab();
  const web = w.at(5, 0);
  const cool = install(w, 'cool', 3, 2);
  assert.ok(web.cooled);
  assert.equal(w.cooled({ x: 6, y: 0 }), false);
  assert.ok(w.set(cool, 'off', true));
  assert.ok(!web.cooled);
  assert.ok(w.set(cool, 'off', false));
  const normal = w.rate(web);
  const ups = install(w, 'power', 0, 2);
  assert.ok(w.set(w.at(5, 2).uid, 'mode', 'boost'));
  assert.equal(w.factor, 1);
  assert.equal(w.rate(web), normal);
  assert.ok(w.set(ups, 'off', true));
  assert.ok(w.watts > w.capacity);
  assert.ok(Math.abs(w.rate(web) - (normal * w.capacity) / w.watts) < 1e-8);
  assert.ok(w.set(ups, 'off', false));
  assert.equal(w.rate(web), normal);
});

test('both services must meet the rolling SLA, and draining a rack stops new assignments', () => {
  const w = new Lab();
  const sw = w.at(2, 1);
  const ai = w.at(5, 2);
  run(w, 10);
  const stats = w.stats();
  assert.equal(stats.seconds, 5);
  assert.equal(stats.rate[0], w.m[1]);
  assert.equal(stats.rate[1], 0);
  assert.equal(stats.bad, w.m[2] * 5);
  assert.equal(w.s.hold, 0);
  assert.equal(w.advance(), false);
  assert.equal(w.test(), false);
  assert.equal(w.diagnosis(ai)[0], 'Unlinked');
  patch(w, sw.uid, ai.uid);
  assert.ok(w.set(ai.uid, 'mode', 'drain'));
  run(w, 6);
  assert.equal(w.diagnosis(ai)[0], 'Draining');
  assert.equal(w.stats().rate[1], 0);
  assert.ok(w.set(ai.uid, 'mode', 'normal'));
  run(w, 3);
  assert.ok(w.stats().rate[1] > 0);
  assert.equal(w.stats().good, false);
  complete(w, 'First light');
});

test('dispatch changes move real load between replicas without losing web traffic', () => {
  const w = new Lab();
  const [gw, sw, web] = w.nodes.map((n) => n.uid);
  const spare = install(w, 'cpu', 4, 1);
  patch(w, sw, spare);
  const served = (uid) => Math.round(w.by(uid).load * w.rate(w.by(uid)));
  function check(policy, expected) {
    assert.ok(w.set(gw, 'dispatch', policy));
    run(w, 6);
    assert.deepEqual([served(web), served(spare)], expected);
    assert.equal(w.stats().ok[0], w.stats().sent[0]);
    assert.equal(w.stats().rate[0], 4);
  }
  check('primary', [4, 0]);
  check('round', [2, 2]);
  assert.ok(w.set(web, 'mode', 'drain'));
  check('least', [0, 4]);
});

test('the starter hall clears all eight missions and every on-call demand tier at normal prices', () => {
  const w = new Lab();
  const [gw, a, web, ai] = w.nodes.map((n) => n.uid);
  patch(w, a, ai);
  complete(w, 'First light');

  // Web demand is exactly 8/s. A basic rack link must sustain its advertised
  // rate even though 8/s is not an integer number of requests per tick.
  const ups = install(w, 'power', 0, 2);
  upgrade(w, id(gw, a), a, web, ai);
  assert.equal(w.rate(w.by(id(a, web))), 8);
  const launch = complete(w, 'Launch traffic');
  assert.deepEqual(launch.rate, [8, 5]);

  // One path is healthy, but cannot survive an uplink cut. Cancel the failed
  // test, add a genuinely independent path, then certify the second design.
  assert.equal(w.test(), false);
  run(w, 8);
  assert.equal(w.s.ready, false);
  assert.equal(drill(w, 'fiber').uid, id(gw, a));
  run(w, 8);
  assert.equal(w.stats().good, false);
  assert.equal(w.s.ready, false);
  assert.ok(w.test());
  assert.equal(w.outage, false);
  const b = install(w, 'switch', 2, 2);
  patch(w, b, gw, web, ai);
  upgrade(w, id(gw, b), b);
  drill(w, 'fiber');
  run(w, 2);
  // A mid-outage save includes all pending requests and their original paths.
  const loaded = new Lab(snapshot(w));
  assert.ok(loaded.outage);
  run(w, 2);
  run(loaded, 2);
  assert.deepEqual(snapshot(loaded), snapshot(w));
  complete(w, 'Fiber cut');

  run(w, 12);
  assert.ok(w.stats().peak >= 75);
  assert.equal(w.stats().extra, false);
  assert.equal(w.s.ready, false);
  install(w, 'cool', 6, 1);
  const cooled = complete(w, 'Hot aisle');
  assert.ok(cooled.peak < 75);

  // Give repeated requests their own dual-homed SSD, retaining the web rack
  // for misses. Each path must also handle the eventual loss of a switch.
  assert.equal(w.stats().extra, false);
  const cache = install(w, 'cache', 4, 0);
  patch(w, cache, a, b);
  upgrade(w, gw, cache, id(a, cache), id(b, cache), id(a, web), id(b, web));
  const cached = complete(w, 'Cache rush');
  assert.ok(cached.hitRate >= 6 && cached.hitRate < cached.rate[0]);

  const replica = install(w, 'gpu', 5, 1);
  patch(w, replica, a, b);
  upgrade(w, replica, ups);
  drill(w, 'gpu');
  complete(w, 'Rolling update');

  assert.ok(w.expand());
  assert.equal(w.s.rows, 4);
  assert.equal(w.expand(), false);
  run(w, 8);
  assert.ok(w.stats().good);
  assert.ok(w.watts > 29);
  assert.equal(w.stats().extra, false);
  for (const rack of [ai, replica]) assert.ok(w.set(rack, 'mode', 'eco'));
  assert.ok(w.watts <= 29);
  complete(w, 'Power ceiling');

  for (const rack of [ai, replica]) assert.ok(w.set(rack, 'mode', 'normal'));
  upgrade(w, a, b, id(gw, a), id(gw, b), web);
  drill(w, 'switch');
  complete(w, 'Final cutover');

  // On call starts with an AI rack restart at 10/s. Either surviving replica
  // must handle this alone, then keep serving through link and switch outages.
  upgrade(w, ai, replica, id(a, ai), id(b, ai), id(a, replica), id(b, replica));
  function incident(i) {
    drill(w, ['gpu', 'fiber', 'switch'][(i - 1) % 3]);
    complete(w, 'On call ' + i);
  }
  for (let i = 1; i <= 3; i++) incident(i);

  // At the top tier (34 web + 19 AI per second), one surviving switch
  // cannot possibly keep up. Add a third fabric and independent capacity
  // in row D before demand crosses that limit.
  const c = install(w, 'switch', 2, 0);
  patch(w, c, gw);
  const trunk = id(gw, c);
  upgrade(w, gw, c, c, trunk, trunk, ups);
  const third = install(w, 'gpu', 5, 3);
  patch(w, third, c);
  upgrade(w, third, third, id(third, c));
  incident(4);
  const spare = install(w, 'cache', 4, 3);
  patch(w, spare, c);
  upgrade(w, spare, id(spare, c));
  incident(5);
  upgrade(w, cache, id(cache, a), id(cache, b));
  for (let i = 6; i <= 30; i++) incident(i);
  assert.deepEqual(w.m.slice(1, 3), [34, 19]);
});

test('per-hop trace accounts for latency, no-route failures and cache hits', () => {
  const w = new Lab();
  run(w, 3);
  assert.equal(w.s.traces[1].ok, false);
  assert.deepEqual(w.s.traces[1].path, []);
  patch(w, 2, 4);
  run(w, 3);
  for (const t of w.s.traces) {
    assert.ok(t.ok);
    assert.equal(t.waits.length, t.path.length);
    assert.equal(
      t.waits.reduce((a, v) => a + v, 0),
      t.latency,
    );
    assert.ok(t.waits.every((n) => n >= 50));
  }
  const cache = install(w, 'cache', 3, 1);
  patch(w, 2, cache);
  until(w, () => w.s.traces[0].path.at(-1) === cache, 5);
  assert.equal(w.s.traces[1].path.at(-1), 4);
});

test('latency and reserve each earn a separate star', () => {
  const { medals, reserve } = require('../dist/network/sim.js');
  for (const [stage, cash] of reserve.entries()) {
    assert.equal(medals({ stage, cash, p95: 350 }), 3);
    assert.equal(medals({ stage, cash, p95: 400 }), 2);
    assert.equal(medals({ stage, cash: cash - 1, p95: 350 }), 2);
    assert.equal(medals({ stage, cash: cash - 1, p95: 400 }), 1);
  }
});

test('moving live racks preserves packets, upgrades, heat and fiber through undo', () => {
  const w = new Lab();
  patch(w, 2, 4);
  upgrade(w, 4);
  run(w, 1);
  const { cash } = w.s;
  const gpu = snapshot(w).nodes.find((n) => n.uid === 4);
  const wires = snapshot(w).links;
  assert.equal(w.move(4, 0, 1), false);
  assert.equal(w.move(1, 0, 0), false);
  assert.equal(w.move('2-4', 0, 0), false);
  assert.equal(w.move(4, 4, 2), true);
  assert.deepEqual(
    snapshot(w).nodes.find((n) => n.uid === 4),
    { ...gpu, x: 4 },
  );
  assert.equal(w.s.cash, cash);
  assert.ok(w.undo());
  assert.deepEqual(
    snapshot(w).nodes.find((n) => n.uid === 4),
    gpu,
  );
  assert.deepEqual(snapshot(w).links, wires);
});
