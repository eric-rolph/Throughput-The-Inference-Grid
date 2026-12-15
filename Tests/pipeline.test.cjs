'use strict';

// node --test Tests/pipeline.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const { Lab, hz, id } = require('../dist/network/sim.js');
const Research = require('../dist/network/research.js');

function run(w, seconds) {
  for (let i = 0; i < seconds * hz; i++) w.step();
}
function until(w, predicate, seconds) {
  for (let i = 0; i < seconds * hz && !predicate(); i++) w.step();
  assert.ok(predicate(), 'Timed out. ' + JSON.stringify(w.s.research.made));
}
function add(w, type, x, y, upstream) {
  assert.ok(w.install(type, x, y), w.events.at(-1)?.msg);
  const n = w.at(x, y);
  if (upstream) assert.ok(w.patch(upstream, n.uid), w.events.at(-1)?.msg);
  return n;
}

// Earn the first two budgets through ordinary play. The fiber-cut job then
// provides continuous traffic until a test starts.
function start(stayAtLaunch = false) {
  const w = new Lab();
  assert.ok(w.patch(2, 4));
  until(w, () => w.s.ready, 15);
  assert.ok(w.advance());
  const ups = add(w, 'power', 0, 2);
  for (const part of ['1-2', 2, 3, 4]) assert.ok(w.upgrade(part));
  until(w, () => w.s.ready, 20);
  if (stayAtLaunch) w.s.freeBuild = true;
  else assert.ok(w.advance());
  return { w, ups, r: w.s.research };
}

// Isolate topology tests from research gating. Purchases and operating
// budgets still use ordinary player prices.
function hall(remote = false) {
  const { w, ups } = start();
  w.s.research.unlocked = ['capture', 'trainer', 'registry', 'relay'];
  const fabric = remote ? add(w, 'relay', 2, 2, 2).uid : 2;
  const recorder = add(w, 'capture', 3, 0, fabric);
  const trainer = add(w, 'trainer', 3, 1, 2);
  const registry = add(w, 'registry', 3, 2, fabric);
  assert.equal(w.factor, 1);
  return { w, ups, recorder, trainer, registry, fabric, r: w.s.research };
}

const serviceRequests = (w) =>
  w.s.total + w.s.drops + w.all.reduce((total, n) => total + n.queue.filter((p) => !p.production).length, 0);

function conserved(r) {
  assert.equal(r.data + 3 * r.made.models, r.made.data);
  assert.equal(r.models + 2 * r.made.releases, r.made.models);
  assert.ok(r.data >= 0 && r.models >= 0);
}

test('on-time web traffic funds a real research chain through the first paid release', () => {
  const { w, r } = start();
  assert.ok(Research.buy(w, 'capture'));
  add(w, 'capture', 3, 0, 2);
  assert.equal(Research.buy(w, 'trainer'), false);
  until(w, () => Research.check(w, 'trainer').ready, 9);
  assert.ok(Research.buy(w, 'trainer'));
  add(w, 'trainer', 3, 1, 2);
  assert.equal(Research.buy(w, 'registry'), false);
  until(w, () => Research.check(w, 'registry').ready, 12);
  assert.ok(Research.buy(w, 'registry'));
  add(w, 'registry', 3, 2, 2);
  const credits = w.s.cash;
  until(w, () => r.releases > 0, 3);
  assert.equal(w.s.cash, credits);
  assert.ok(Research.ship(w));
  assert.equal(w.s.cash, credits + 60);
  assert.equal(r.releases, 0);
  assert.equal(r.made.releases, 1);
  assert.equal(Research.ship(w), false);
  assert.equal(w.s.cash, credits + 60);
  conserved(r);
});

test('a recorder contends for the fully loaded web link and resumes after a capacity upgrade', () => {
  const { w, r } = start(true);
  const link = id(2, 3);
  assert.equal(w.rate(w.by(link)), w.m[1]);
  assert.ok(Research.buy(w, 'capture'));
  const recorder = add(w, 'capture', 3, 0, 2);
  run(w, 20);
  const recorded = r.made.data;
  assert.ok(recorded > 0);
  assert.ok(w.by(link).queue.length > 0);
  assert.ok(w.stats().p95 > 1000);
  run(w, 5);
  assert.equal(r.made.data, recorded, 'late web replies must not feed production');
  assert.equal(w.diagnosis(recorder)[0], 'Need web');
  assert.ok(w.upgrade(link));
  run(w, 12);
  assert.equal(w.stats().good, true);
  assert.ok(r.made.data > recorded);
});

test('multi-hop production uses real fiber queues without inflating service totals or traces', () => {
  const { w, recorder, trainer, registry, fabric, r } = hall(true);
  const before = serviceRequests(w);
  const directions = new Map();
  const queued = new Set();
  const trunk = id(2, fabric);
  for (let i = 0; i < 50 * hz; i++) {
    w.step();
    for (const p of w.by(trunk).queue) if (p.production) queued.add(p.k);
    for (const pulse of w.pulses) {
      if (pulse.uid === trunk && pulse.k >= 2) directions.set(pulse.k, pulse.from);
    }
    conserved(r);
    for (const n of [recorder, trainer, registry]) assert.ok(n.load >= 0 && n.load <= 1);
  }
  assert.deepEqual(queued, new Set([2, 3, 4]));
  assert.deepEqual(
    directions,
    new Map([
      [2, 2],
      [3, fabric],
      [4, 2],
    ]),
  );
  assert.equal(serviceRequests(w) - before, 50 * (w.m[1] + w.m[2]));
  assert.equal(w.s.traces.length, 2);
  assert.ok(w.s.log.every((p) => p.k === 0 || p.k === 1));
  assert.equal(w.stats().good, true);
  assert.ok(recorder.produced >= 30 && recorder.produced <= 50);
  assert.ok(trainer.produced >= 10 && trainer.produced <= 14);
  assert.ok(registry.produced >= 4 && registry.produced <= 6);
  assert.deepEqual(r.made, { data: recorder.produced, models: trainer.produced, releases: registry.produced });
  assert.equal(r.releases, registry.produced);
});

test('training waits for live AI work and manufacturing stops on brownouts and disconnections', () => {
  const { w, ups, recorder, trainer, registry, r } = hall();
  assert.ok(w.set(4, 'off', true));
  run(w, 12);
  assert.ok(r.data >= 4);
  assert.equal(r.models, 0);
  assert.equal(w.diagnosis(trainer)[0], 'Need AI');
  assert.ok(w.set(4, 'off', false));
  until(w, () => r.releases > 0, 15);
  const before = { ...r.made };
  assert.ok(w.set(ups.uid, 'off', true));
  assert.ok(w.factor < 1);
  run(w, 10);
  assert.deepEqual(r.made, before);
  assert.equal(w.diagnosis(registry)[0], 'Low power');
  assert.ok(w.set(ups.uid, 'off', false));
  assert.ok(w.remove(id(2, recorder.uid)));
  assert.equal(w.diagnosis(recorder)[0], 'Unlinked');
  run(w, 12);
  assert.deepEqual(r.made, before);
  assert.ok(w.patch(2, recorder.uid));
  assert.ok(w.set(trainer.uid, 'off', true));
  run(w, 10);
  assert.ok(r.made.data > before.data);
  assert.equal(r.made.models, before.models);
  assert.ok(w.set(trainer.uid, 'off', false));
  until(w, () => r.made.models > before.models, 8);
  conserved(r);
});

test('an in-flight model survives reload and a cut fiber returns its reservation exactly once', () => {
  const { w, recorder, fabric, r } = hall(true);
  const firstHop = id(recorder.uid, fabric);
  until(w, () => w.by(firstHop).queue.some((p) => p.production && p.k === 3), 12);
  const saved = JSON.parse(JSON.stringify(w.s));
  const interrupted = new Lab(saved);
  const before = r.data;
  const drops = w.s.drops;
  assert.ok(interrupted.remove(firstHop));
  const stopped = interrupted.s.research;
  assert.equal(stopped.data, before);
  assert.equal(stopped.made.models, 0);
  assert.equal(interrupted.s.drops, drops);
  assert.ok(interrupted.undo());
  until(interrupted, () => stopped.made.models >= 1, 6);
  conserved(stopped);
  const resumed = new Lab(saved);
  run(w, 15);
  run(resumed, 15);
  assert.ok(resumed.s.research.releases > 0);
  assert.deepEqual(resumed.s, w.s);
  conserved(resumed.s.research);
});

test('parallel trainers cannot double-spend the last dataset or grow stock without a bound', () => {
  const { w, trainer, r } = hall();
  const second = add(w, 'trainer', 4, 1, 2);
  until(w, () => r.data > 0, 5);
  for (let i = 0; i < 60 * hz; i++) {
    w.step();
    conserved(r);
    assert.ok(r.data >= 1, 'a dataset must remain available for research');
  }
  assert.ok(trainer.produced > 0 && second.produced > 0);
  assert.equal(trainer.produced + second.produced, r.made.models);
  run(w, 430);
  assert.ok(r.data >= 60 && r.models >= 30 && r.releases >= 20);
  const full = { ...r.made };
  run(w, 20);
  assert.deepEqual(r.made, full);
  // A downstream purchase should restart production without resetting unlock totals.
  assert.ok(Research.ship(w));
  until(w, () => r.releases > 0, 12);
  assert.equal(r.made.releases, full.releases + 1);
  conserved(r);
});
