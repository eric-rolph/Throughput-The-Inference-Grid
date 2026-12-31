'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Lab } = require('../dist/network/sim.js');
const S = require('../dist/network/site.js');
const M = require('../dist/network/contracts.js');
const F = require('../dist/network/forecast.js');
function step(w, n) {
  for (let i = 0; i < n; i++) w.step();
}
function hall(advanced = true) {
  const w = new Lab();
  w.patch(2, 4);
  step(w, 120);
  w.stay();
  w.s.career.won = 5;
  w.s.cash = 5000;
  if (advanced) w.s.qualifications = ['rush', 'gateway', 'release', 'repair'];
  w.install('power', 0, 2);
  return w;
}
function expand(w) {
  for (const u of ['1-2', 2, 3, 4]) assert.ok(w.upgrade(u));
}
function backup(w) {
  assert.ok(w.install('switch', 4, 2));
  assert.ok(w.patch(1, 6));
  assert.ok(w.patch(6, 2));
}
function set(w, values) {
  for (const [k, v] of Object.entries(values)) assert.ok(S.configure(w, k, v), k + '=' + v);
}
function drill(w, id, pass = true) {
  const r = S.exercise(w, id);
  assert.equal(r.pass, pass, id + JSON.stringify(r));
  return r.systems;
}
test('demand surge scores all 72 requests and only a healthy, adequately wired design advances', () => {
  const w = hall(false);
  assert.equal(S.tier(w), 6);
  assert.ok(!S.configure(w, 'gateway', 'hot'));
  set(w, { circuit: '10' });
  assert.deepEqual(drill(w, 'rush', false).sent, [48, 24]);
  expand(w);
  const chips = w.s.research.chips;
  drill(w, 'rush');
  drill(w, 'rush');
  assert.equal(w.s.research.chips, chips + 1);
  assert.equal(S.tier(w), 7);
  drill(w, 'gateway', false);
  set(w, { gateway: 'hot' });
  drill(w, 'gateway', false);
  backup(w);
  assert.ok(drill(w, 'gateway').standby);
  assert.equal(S.tier(w), 8);
  assert.ok(!S.configure(w, 'event', 'leak'));
  set(w, { rollout: 'canary', rollback: 'auto', management: 'separate' });
  drill(w, 'release');
  assert.equal(S.tier(w), 9);
  set(w, { leak: 'valve' });
  drill(w, 'leak');
  assert.equal(S.tier(w), 10);
  assert.equal(S.tier(new Lab(w.s)), 10);
});
test('branch overdraw throttles only its own row and moving a rack recovers headroom', () => {
  const w = hall();
  expand(w);
  set(w, { circuit: '10' });
  const gpu = w.by(4),
    speed = w.rate(gpu);
  assert.ok(w.move(3, 3, gpu.y));
  assert.ok(w.rate(gpu) < speed);
  assert.match(S.issue(w), /overload/);
  drill(w, 'rush', false);
  assert.ok(w.undo());
  assert.equal(w.rate(w.by(4)), speed);
  drill(w, 'rush');
});
test('canary limits errors before rollback and manual response survives a save', () => {
  const w = hall();
  drill(w, 'release', false);
  set(w, { rollback: 'auto' });
  const all = drill(w, 'release', false);
  set(w, { rollout: 'canary' });
  const small = drill(w, 'release');
  assert.ok(small.badBuild < all.badBuild);
  set(w, { rollback: 'manual', event: 'release', cue: '1', management: 'separate' });
  M.start(w, ['web']);
  step(w, 2);
  const clone = new Lab(w.s);
  assert.ok(S.respond(clone, 'rollback'));
  step(clone, 4);
  assert.equal(clone.s.site.fault.fixed, true);
  assert.equal(w.s.site.fault.fixed, undefined);
});
test('repair targets require crew and spares. Leak shutoff protects a loaded branch', () => {
  const w = hall();
  drill(w, 'repair', false);
  set(w, { crew: 'local' });
  drill(w, 'repair', false);
  set(w, { parts: 'stock' });
  assert.equal(drill(w, 'repair').repairMs, 300);
  drill(w, 'leak', false);
  set(w, { leak: 'valve' });
  assert.equal(drill(w, 'leak').isolatedMs, 100);
});
test('water restriction, footprint and bonus are simulated during rehearsal without editing the site', () => {
  const w = hall();
  set(w, { rejection: 'wet', event: 'drought' });
  drill(w, 'drought', false);
  assert.equal(F.run(w, ['web']).service.bonus, 0);
  set(w, { rejection: 'hybrid' });
  drill(w, 'drought');
  const grid = F.run(w, ['web']).service;
  assert.ok(grid.bonus > 0 && grid.systems.water > 0);
  set(w, { energy: 'green', rejection: 'dry' });
  drill(w, 'drought');
  const dry = F.run(w, ['web']).service;
  assert.ok(dry.systems.grams < grid.systems.grams && dry.systems.kwh > grid.systems.kwh);
  assert.equal(dry.systems.water, 0);
  assert.equal(w.s.site.systems.kwh, 0);
});
test('older saves initialize incident statistics and defaults without buying changes', () => {
  const w = hall();
  set(w, { generator: 'hot' });
  delete w.ingress.facility.circuit;
  delete w.s.site.systems;
  const copy = new Lab(w.s);
  assert.equal(S.plan(copy).circuit, 'off');
  assert.equal(copy.s.site.systems.badBuild, 0);
  assert.equal(S.plan(copy).generator, 'hot');
});

test('a live surge counts only extra traffic, and rewind restores energy and admission counters', () => {
  const w = hall();
  expand(w);
  set(w, { circuit: '10', event: 'rush', cue: '2' });
  assert.ok(M.start(w, ['web']));
  step(w, 245);
  const first = structuredClone(w.s.site.systems);
  assert.deepEqual(first.sent, [24, 12]);
  assert.ok(M.rewind(w, 1));
  assert.deepEqual(w.s.site.systems.sent, [0, 0]);
  assert.ok(w.s.site.systems.kwh < first.kwh);
  step(w, 125);
  assert.deepEqual(w.s.site.systems, first);
});
test('out-of-band control shortens standby and leak response during live incidents', () => {
  const w = hall();
  backup(w);
  set(w, { gateway: 'cold', event: 'gateway', cue: '1', management: 'separate' });
  assert.ok(M.start(w, ['web']));
  step(w, 1);
  assert.ok(S.respond(w, 'takeover'));
  assert.ok(!S.respond(w, 'takeover'));
  step(w, 3);
  assert.ok(w.s.site.systems.standby);
  assert.ok(w.disabled(w.by('1-2')));
  step(w, 120);
  assert.ok(!w.disabled(w.by('1-2')));
  M.abort(w);
  set(w, { crew: 'local', event: 'leak' });
  assert.ok(M.start(w, ['web']));
  step(w, 1);
  assert.ok(S.respond(w, 'isolate'));
  step(w, 4);
  assert.equal(w.s.site.systems.isolatedMs, 200);
  assert.ok(!w.s.site.fault.tripped);
});
