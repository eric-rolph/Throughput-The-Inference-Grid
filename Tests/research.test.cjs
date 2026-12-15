'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Lab, hz } = require('../dist/network/sim.js');
const { makeIncident } = require('../dist/network/incident.js');
const Research = require('../dist/network/research.js');
const run = (w, seconds) => {
  for (let t = 0; t < seconds * hz; t++) w.step();
};
function first() {
  const w = new Lab();
  assert.ok(w.patch(2, 4));
  run(w, 12);
  assert.ok(w.s.ready);
  return w;
}

test('existing campaign saves receive previous job grants exactly once and keep their topology', () => {
  const a = first();
  delete a.s.research;
  const b = new Lab(a.s);
  assert.deepEqual(b.nodes, a.nodes);
  assert.deepEqual(b.links, a.links);
  assert.equal(b.s.research.chips, 2);
  for (const id of ['battery', 'relay', 'capture']) assert.ok(Research.check(b, id).ready);
  assert.ok(Research.buy(b, 'capture'));
  assert.equal(Research.buy(b, 'capture'), false);
  const c = new Lab(b.s);
  assert.equal(c.s.research.chips, 0);
  assert.ok(c.has('capture'));
  assert.equal(Research.buy(c, 'relay'), false);
});

test('hardware and software require research, including when an incident is active', () => {
  const w = new Lab();
  for (const k of Research.hardware) assert.equal(w.install(k, 0, 0), false);
  assert.equal(w.set(3, 'mode', 'auto'), false);
  w.s.research.chips = 100;
  assert.equal(Research.buy(w, 'trainer'), false);
  assert.equal(Research.buy(w, 'autopatch'), false);
  assert.equal(Research.buy(w, 'cloud'), false);
  const hunt = makeIncident(0);
  hunt.s.research.chips = 10;
  assert.equal(Research.buy(hunt, 'capture'), false);
  assert.equal(hunt.stay(), false);
  assert.equal(hunt.has('capture'), false);
});

test('post-win building is opt-in and persists without repeating rewards or awards', () => {
  const w = first(),
    time = w.s.time;
  run(w, 10);
  assert.equal(w.s.time, time);
  assert.ok(w.stay());
  assert.equal(w.stay(), false);
  assert.ok(Research.buy(w, 'battery'));
  assert.ok(w.install('battery', 1, 0));
  run(w, 8);
  assert.equal(w.s.research.chips, 1);
  assert.deepEqual(w.s.research.awards, ['governor']);
  const b = new Lab(w.s);
  run(b, 15);
  assert.equal(b.s.wins.length, 1);
  assert.ok(b.s.time > time);
  assert.equal(b.s.research.chips, 1);
  assert.ok(b.advance());
  assert.equal(b.s.freeBuild, false);
  assert.equal(b.s.cash, 1145);
  assert.equal(b.advance(), false);
});

test('a flywheel supplies a burst, runs dry, recharges and keeps its bounded charge on reload', () => {
  const w = first();
  w.stay();
  Research.buy(w, 'battery');
  w.install('battery', 1, 0);
  run(w, 24);
  const r = w.s.research;
  assert.equal(r.energy, 80);
  assert.equal(w.capacity, 22);
  assert.ok(w.set(4, 'mode', 'boost'));
  assert.ok(w.set(3, 'mode', 'boost'));
  assert.equal(w.watts, 16);
  assert.equal(w.factor, 1);
  run(w, 20);
  assert.ok(Math.abs(r.energy - 40) < 0.01);
  const b = new Lab(w.s);
  run(b, 22);
  assert.equal(b.s.research.energy, 0);
  assert.ok(b.factor < 1);
  assert.equal(b.powerFactor, b.factor);
  assert.ok(b.set(4, 'mode', 'normal'));
  run(b, 6);
  assert.ok(b.s.research.energy > 10);
  assert.equal(b.factor, 1);
  assert.ok(b.remove(b.at(1, 0).uid));
  run(b, 1);
  assert.equal(b.s.research.energy, 0);
  assert.equal(b.capacity, 14);
});

test('undo does not rewind research progress, sales or paid hardware', () => {
  const w = first();
  w.stay();
  const r = w.s.research;
  r.unlocked = ['capture', 'trainer', 'registry'];
  assert.ok(w.install('trainer', 1, 0));
  r.releases = 3;
  assert.ok(Research.ship(w));
  assert.equal(w.s.cash, 450);
  assert.ok(w.undo());
  assert.equal(w.s.cash, 580);
  assert.equal(r.releases, 0);
  assert.equal(Research.ship(w), false);
  assert.equal(r.income, 180);
  assert.equal(w.at(1, 0), undefined);
  assert.ok(w.has('trainer'));
});

test('edge jobs unlock two more rows, auto-sales and undo keep each credit in the right place', () => {
  const w = first();
  w.stay();
  const r = w.s.research;
  r.unlocked = Object.keys(Research.tree);
  r.autosell = true;
  w.s.cash = 2000;
  assert.ok(w.expand());
  assert.equal(w.expansion, null);
  assert.ok(w.install('cache', 1, 0));
  const cache = w.at(1, 0);
  assert.ok(w.patch(2, cache.uid));
  assert.ok(w.set(cache.uid, 'inference', true));
  assert.ok(w.set(4, 'off', true));
  run(w, 42);
  assert.ok(r.edgeJobs < 100);
  assert.equal(w.expand(), false);
  run(w, 12);
  assert.ok(r.edgeJobs >= 100);
  assert.ok(w.expand());
  assert.equal(w.s.rows, 5);
  const cash = w.s.cash;
  assert.ok(w.expand());
  assert.equal(w.s.rows, 6);
  assert.equal(w.expansion, null);
  r.releases = 3;
  run(w, 1);
  assert.equal(w.s.cash, cash - 750 + 180);
  assert.equal(r.releases, 0);
  assert.ok(w.undo());
  assert.equal(w.s.rows, 5);
  assert.equal(w.s.cash, cash + 180);
  assert.ok(w.expand());
  assert.ok(w.install('cpu', 6, 5));
  assert.equal(w.install('cpu', 6, 6), false);
});
