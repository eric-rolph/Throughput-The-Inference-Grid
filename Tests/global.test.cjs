'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Lab } = require('../dist/network/sim.js');
const S = require('../dist/network/site.js');
const M = require('../dist/network/contracts.js');
const F = require('../dist/network/forecast.js');
function step(w, n) {
  while (n--) w.step();
}
function hall(tier = 11) {
  const w = new Lab();
  w.patch(2, 4);
  step(w, 120);
  w.stay();
  w.s.career.won = 5;
  w.s.qualifications = ['rush', 'gateway', 'release', 'repair', 'drought', 'launch', 'blackout'].slice(
    0,
    tier - 6,
  );
  w.s.cash = 5000;
  w.install('power', 0, 2);
  return w;
}
function set(w, values) {
  for (const [k, v] of Object.entries(values)) assert.ok(S.configure(w, k, v), k + '=' + v);
}
function drill(w, id, pass = true) {
  const r = S.exercise(w, id);
  assert.equal(r.pass, pass, id + JSON.stringify(r));
  return r.systems?.geo;
}
test('progression from water restriction to local service across three regions', () => {
  const w = hall(10);
  assert.equal(S.tier(w), 10);
  assert.ok(!S.configure(w, 'singapore', 'medium'));
  set(w, { rejection: 'hybrid' });
  drill(w, 'drought');
  assert.equal(S.tier(w), 11);
  assert.ok(!S.configure(w, 'mirror', 'sync'));
  drill(w, 'launch', false);
  const price = S.metrics(w).cost;
  set(w, { frankfurt: 'small' });
  const small = drill(w, 'launch', false);
  assert.ok(small.peak[1] > 0);
  assert.ok(S.metrics(w).cost > price);
  set(w, { frankfurt: 'medium' });
  const start = drill(w, 'launch');
  assert.deepEqual(start.demand, [0, 36, 0]);
  assert.equal(start.local[1], 36);
  assert.equal(S.tier(w), 12);
  assert.ok(!S.configure(w, 'gslb', 'nearest'));
  drill(w, 'blackout', false);
  set(w, { mirror: 'async', promote: 'fast' });
  assert.ok(drill(w, 'blackout', false).lost > 0);
  set(w, { mirror: 'sync', promote: 'slow' });
  assert.equal(drill(w, 'blackout', false).rto, 1300);
  set(w, { promote: 'fast' });
  const failover = drill(w, 'blackout');
  assert.equal(failover.rto, 200);
  assert.equal(failover.lost, 0);
  assert.equal(S.tier(w), 13);
  drill(w, 'worldwide', false);
  set(w, { singapore: 'large' });
  drill(w, 'worldwide', false);
  set(w, { gslb: 'nearest' });
  const first = drill(w, 'worldwide');
  assert.ok(first.local[1] >= 33 && first.local[2] >= 33);
  const chips = w.s.research.chips;
  drill(w, 'worldwide');
  assert.equal(w.s.research.chips, chips);
  assert.equal(S.tier(new Lab(w.s)), 13);
});
test('signed clients use weighted pools and remote energy is billed without consuming local UPS capacity', () => {
  const w = hall(13);
  set(w, { singapore: 'medium', share: '50' });
  const power = w.watts,
    plan = S.metrics(w);
  const forecast = F.run(w, ['web']);
  const g = forecast.service.systems.geo;
  assert.ok(g.sent[0] > 0 && Math.abs(g.sent[0] - g.sent[2]) <= 1);
  assert.equal(g.sent[1], 0);
  assert.ok(g.ok[2] > 0);
  assert.equal(w.watts, power);
  assert.equal(plan.remote.kw, 8);
  assert.ok(M.start(w, ['web']));
  step(w, 1000);
  assert.deepEqual(w.s.career.last.service, forecast.service);
});
test('manual regional promotion survives reload and rewind restores both sites', () => {
  const w = hall(12);
  set(w, { singapore: 'medium', mirror: 'sync', cue: '2', event: 'blackout' });
  assert.ok(M.start(w, ['web']));
  step(w, 121);
  const clone = new Lab(w.s);
  for (const current of [clone, w]) {
    assert.ok(S.respond(current, 'promote'));
    assert.ok(!S.respond(current, 'promote'));
    step(current, 45);
    assert.equal(current.s.site.systems.geo.leader, 2);
  }
  assert.deepEqual(w.s.site.systems.geo, clone.s.site.systems.geo);
  assert.ok(M.rewind(w, 1));
  assert.equal(w.s.site.systems.geo.leader, 0);
  assert.equal(w.s.site.systems.geo.rto, null);
  step(w, 1);
  assert.ok(S.respond(w, 'promote'));
  step(w, 125);
  assert.equal(w.s.site.systems.geo.leader, 0);
});
test('adaptive routing steers away from a saturated remote queue, with independent AI capacity', () => {
  const w = hall(13);
  set(w, { frankfurt: 'small', singapore: 'large', gslb: 'adaptive' });
  assert.ok(M.start(w, ['web']));
  const g = w.s.site.systems.geo;
  for (let i = 0; i < 8; i++) w.arrive(0, null, false, true, 1);
  w.arrive(1, null, false, true, 1);
  assert.ok(g.sent[0] + g.sent[2] > 0 && g.sent[1] >= 2);
  assert.ok(w.s.site.geoQueue.some((j) => j.p.k === 1 && j.p.dc === 1));
});
test('global premiere uses demand per region and earns a bonus only when both local targets are met', () => {
  const w = hall(13);
  set(w, { frankfurt: 'large', singapore: 'large', event: 'worldwide', cue: '1' });
  assert.equal(F.run(w, ['web']).service.bonus, 0);
  set(w, { gslb: 'adaptive' });
  const f = F.run(w, ['web']);
  assert.ok(f.service.bonus > 0, JSON.stringify(f.service));
  assert.deepEqual(f.service.systems.geo.demand, [0, 36, 36]);
});

test('the preferred recovery site takes over while global routing uses both surviving pools', () => {
  const w = hall(13);
  set(w, {
    frankfurt: 'large',
    singapore: 'large',
    mirror: 'sync',
    preferred: '2',
    promote: 'fast',
    event: 'blackout',
    cue: '1',
    gslb: 'nearest',
  });
  assert.ok(M.start(w, ['web']));
  step(w, 100);
  const g = w.s.site.systems.geo;
  assert.equal(g.leader, 2);
  assert.ok(g.ok[1] > 0 && g.ok[2] > 0);
  assert.equal(g.ok[0], 0);
  step(w, 60);
  assert.equal(g.leader, 0);
  assert.ok(g.ok[0] > 0);
});
