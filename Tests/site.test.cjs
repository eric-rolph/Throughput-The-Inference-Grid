'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Lab, hz } = require('../dist/network/sim.js');
const S = require('../dist/network/site.js');
const M = require('../dist/network/contracts.js');
const F = require('../dist/network/forecast.js');
const step = (w, n) => {
  for (let i = 0; i < n; i++) w.step();
};
function hall(level = 5) {
  const w = new Lab();
  w.patch(2, 4);
  step(w, 120);
  w.stay();
  w.s.career.won = level - 1;
  return w;
}
function set(w, key, v, uid) {
  assert.ok(S.configure(w, key, v, uid), key + '=' + v);
}
function drill(w, id) {
  const result = S.exercise(w, id);
  assert.ok(result.pass, id + JSON.stringify(result));
  return result;
}
function protect(w) {
  set(w, 'storage', 'nas');
  set(w, 'raid', 'mirror');
}
test('first light unlocks operations, then successful jobs and certifications open the rest once', () => {
  const fresh = new Lab();
  assert.equal(S.tier(fresh), 0);
  assert.equal(S.configure(fresh, 'event', 'maintenance'), false);
  const w = hall(1);
  assert.equal(S.tier(w), 1);
  assert.equal(S.configure(w, 'storage', 'san'), false);
  assert.equal(S.configure(w, 'vlan', '10', 2), false);
  assert.equal(S.exercise(w, 'grid').pass, false);
  set(w, 'target', '3');
  assert.equal(S.exercise(w, 'maintenance').pass, false);
  assert.ok(w.install('cpu', 4, 1));
  assert.ok(w.patch(2, 5));
  const cash = w.s.cash,
    time = w.s.time,
    chips = w.s.research.chips;
  assert.ok(drill(w, 'maintenance').earned);
  assert.equal(drill(w, 'maintenance').earned, false);
  assert.equal(S.tier(w), 2);
  assert.equal(w.s.cash, cash);
  assert.equal(w.s.time, time);
  assert.equal(w.s.research.chips, chips + 1);
  protect(w);
  drill(w, 'disk');
  assert.equal(S.tier(w), 3);
  set(w, 'carriers', 'dual');
  set(w, 'policy', 'bgp');
  drill(w, 'carrier');
  assert.equal(S.tier(w), 4);
  set(w, 'generator', 'hot');
  assert.ok(w.install('power', 0, 2));
  drill(w, 'grid');
  assert.equal(S.tier(w), 5);
  assert.equal(S.tier(new Lab(w.s)), 5);
});
test('shared storage adds I/O after compute and changes power, capacity, latency and disk survival', () => {
  const w = hall(),
    watts = w.watts;
  set(w, 'storage', 'nas');
  assert.equal(w.watts, watts + 1);
  assert.equal(S.iops(w), 40);
  step(w, 100);
  assert.ok(w.s.site.operations > 0);
  assert.ok(w.s.traces[0].ioMs >= 100);
  assert.equal(S.exercise(w, 'disk').pass, false);
  set(w, 'raid', 'parity');
  assert.equal(S.iops(w), 26);
  drill(w, 'disk');
  set(w, 'storage', 'san');
  assert.equal(S.iops(w), 78);
  assert.equal(w.watts, watts + 3);
  assert.ok(w.undo());
  assert.equal(S.iops(w), 26);
  const copy = new Lab(w.s);
  step(copy, 40);
  step(w, 40);
  assert.deepEqual(copy.s.site, w.s.site);
});
test('DNS expiry and BGP convergence drop different numbers of requests under the same outage', () => {
  const w = hall();
  assert.equal(S.exercise(w, 'carrier').pass, false);
  set(w, 'carriers', 'dual');
  set(w, 'ttl', '8');
  const slow = S.exercise(w, 'carrier');
  set(w, 'ttl', '2');
  const fast = S.exercise(w, 'carrier');
  set(w, 'policy', 'bgp');
  const bgp = drill(w, 'carrier');
  assert.ok(slow.drops > fast.drops && fast.drops > bgp.drops);
  set(w, 'policy', 'balance');
  step(w, hz * 3);
  assert.ok(w.s.site.served.every((n) => n > 0));
});
test('service VLANs and leaf-spine paths operate on the actual physical fabric', () => {
  const w = hall();
  set(w, 'vlan', '10', 2);
  assert.ok(w.route(0, false));
  assert.equal(w.route(1, false), null);
  set(w, 'vlan', '20', 2);
  assert.equal(w.route(0, false), null);
  assert.ok(w.route(1, false));
  set(w, 'vlan', 'trunk', 2);
  set(w, 'role', 'spine', 2);
  assert.equal(w.route(0, false), null);
  w.install('switch', 4, 1);
  w.patch(2, 5);
  w.patch(3, 5);
  set(w, 'role', 'leaf', 5);
  assert.ok(w.route(0, false).includes(5));
  set(w, 'role', 'leaf', 2);
  w.remove('2-3');
  assert.equal(w.route(0, false), null);
});
test('bus transfer, generator startup and liquid cooling affect service and efficiency', () => {
  const w = hall();
  assert.equal(S.exercise(w, 'grid').pass, false);
  set(w, 'generator', 'standby');
  assert.equal(S.exercise(w, 'grid').pass, false);
  set(w, 'generator', 'hot');
  drill(w, 'grid');
  assert.equal(S.exercise(w, 'bus').pass, false);
  set(w, 'distribution', 'split');
  for (const uid of [2, 3, 4]) set(w, 'bus', 'B', uid);
  drill(w, 'bus');
  set(w, 'bus', 'A', 4);
  assert.equal(S.exercise(w, 'bus').pass, false);
  set(w, 'distribution', 'dual');
  drill(w, 'bus');
  w.install('power', 0, 2);
  const air = new Lab(w.s);
  set(w, 'coolant', 'liquid');
  step(air, 200);
  step(w, 200);
  assert.ok(w.by(3).temp < air.by(3).temp);
  assert.ok(S.metrics(w).pue > 1);
});
test('a second zone needs compute and a replica, volume loss needs an independent backup', () => {
  const w = hall();
  w.install('power', 0, 2);
  protect(w);
  assert.ok(w.install('cpu', 4, 1));
  w.patch(2, 6);
  for (const uid of [2, 4, 6]) set(w, 'zone', 'B', uid);
  assert.equal(S.exercise(w, 'zone').pass, false);
  set(w, 'replica', 'sync');
  assert.equal(drill(w, 'zone').lost, 0);
  assert.equal(S.exercise(w, 'loss').pass, false);
  set(w, 'backups', '5');
  set(w, 'restore', 'auto');
  const restored = drill(w, 'loss');
  assert.equal(restored.recovered, 10);
  assert.ok(restored.lost > 0);
});
test('rehearsal, save and rewind agree on maintenance windows, metered costs and service premium', () => {
  const w = hall();
  set(w, 'event', 'carrier');
  set(w, 'carriers', 'dual');
  set(w, 'policy', 'bgp');
  set(w, 'cue', '2');
  const original = JSON.stringify(w.s);
  const forecast = F.run(w, ['web']);
  assert.equal(JSON.stringify(w.s), original);
  assert.ok(forecast.service.bonus > 0 && forecast.service.expense > 0, JSON.stringify(forecast));
  assert.equal(forecast.paid, 310 + 93 - forecast.service.expense);
  assert.ok(M.start(w, ['web']));
  step(w, 125);
  assert.ok(w.s.site.fault);
  assert.equal(S.configure(w, 'policy', 'dns'), false);
  const copy = new Lab(w.s);
  assert.ok(M.rewind(w, 0));
  step(w, 1000);
  step(copy, 875);
  for (const x of [w, copy]) {
    assert.equal(x.s.career.last.paid, forecast.paid);
    assert.deepEqual(x.s.career.last.service, forecast.service);
    assert.equal(x.s.site.fault, null);
  }
});
test('manual incident response restores a snapshot and abort clears only transient failures', () => {
  const w = hall();
  protect(w);
  set(w, 'event', 'loss');
  set(w, 'cue', '2');
  assert.ok(M.start(w, ['web']));
  step(w, 80);
  assert.ok(S.snapshot(w));
  step(w, 42);
  assert.ok(w.s.site.missing);
  assert.ok(S.respond(w, 'restore'));
  step(w, 11);
  assert.ok(!w.s.site.missing && w.s.site.lost > 0);
  assert.ok(M.abort(w));
  assert.equal(w.s.site.fault, null);
  assert.equal(S.plan(w).storage, 'nas');
});

test('operator pause, carrier override, release and undo keep gateway state consistent', () => {
  const w = hall();
  set(w, 'carriers', 'dual');
  set(w, 'ttl', '8');
  set(w, 'event', 'carrier');
  set(w, 'cue', '2');
  set(w, 'response', 'pause');
  assert.ok(M.start(w, ['web']));
  step(w, 121);
  assert.ok(w.events.some((e) => e.kind === 'sitePause'));
  assert.equal(w.s.site.lookups, 4); // All four resolvers still hold their first 8-second answers.
  assert.equal(S.release(w), false);
  assert.ok(S.respond(w, 'switch'));
  const drops = w.s.site.netDrops;
  step(w, 110);
  assert.equal(w.s.site.netDrops, drops);
  assert.ok(w.s.site.served[1] > 0);
  assert.equal(w.s.site.lookups, 8); // Each resolver refreshed during the second cue.
  M.abort(w);
  set(w, 'vlan', '10', 2);
  assert.equal(w.route(1, false), null);
  assert.ok(S.release(w));
  assert.ok(!S.managed(w));
  assert.ok(w.route(1, false));
  assert.ok(w.undo());
  assert.equal(w.route(1, false), null);
});
test('generator transfer during standby covers the remaining utility outage', () => {
  const w = hall();
  set(w, 'generator', 'standby');
  set(w, 'event', 'grid');
  set(w, 'cue', '2');
  M.start(w, ['web']);
  step(w, 121);
  assert.equal(w.supply, 0);
  assert.ok(S.respond(w, 'start'));
  assert.equal(w.supply, 32);
  step(w, 120);
  assert.equal(w.supply, 14);
});
test('storage overload spills work past the service deadline. A SAN drains the same sustained load', () => {
  const w = hall();
  w.s.cash += 5000;
  for (const id of [1, 2, 3, 4, '1-2', '2-3', '2-4']) {
    w.upgrade(id);
    w.upgrade(id);
  }
  for (const x of [0, 1, 2]) w.install('power', x, 2);
  w.install('cool', 5, 1);
  set(w, 'storage', 'nas');
  set(w, 'raid', 'parity');
  set(w, 'replica', 'sync');
  w.s.stage = 4;
  const fast = new Lab(w.s);
  set(fast, 'storage', 'san');
  step(w, 200);
  step(fast, 200);
  assert.ok(w.s.site.peak > fast.s.site.peak);
  assert.ok(w.stats().score < fast.stats().score);
  assert.ok(w.s.log.some((e) => e.reason === 'Storage timeout'));
});
test('a shared data plane never charges an edge cache hit for array I/O', () => {
  const w = hall();
  const edge = require('../dist/network/edge.js');
  protect(w);
  edge.configure(w, 'cdn', 'metro');
  edge.tick(w);
  edge.stats(w).expires = w.s.time + 100;
  w.s.serial = 0;
  w.arrive(0);
  assert.equal(w.s.traces[0].edge, 'CDN');
  assert.equal(w.s.site.io.length, 0);
  assert.equal(w.s.site.operations, 0);
});
