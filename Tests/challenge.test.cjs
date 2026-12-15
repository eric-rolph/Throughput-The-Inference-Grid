'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { World, HZ, turn } = require('../dist/works/factory.js');
const { makeChallenge } = require('../dist/works/challenge.js');

function fixRouter(w) {
  assert.ok(w.edit(w.at(5, 2), { policy: 0 }));
}
function fixBelt(w) {
  for (let i = 0; i < 2; i++) {
    const belt = w.at(18, 4);
    assert.ok(w.edit(belt, { d: turn(belt.d) }));
  }
}
function run(w, seconds) {
  let peak = w.rate();
  for (let i = 0; i < HZ * seconds; i++) {
    w.step();
    peak = Math.max(peak, w.rate());
  }
  return peak;
}

test('troubleshooting opens on two live decks without carrying over build history or warmup rewards', () => {
  const w = makeChallenge();
  assert.ok(w.s.challenge);
  assert.equal(w.s.stage, 0);
  assert.equal(w.goal().title, 'Traffic jam');
  assert.deepEqual(Object.fromEntries(w.goal().parts.map((p) => [p.type, p.target])), {
    rate: 320,
    core: 10,
    active: 2,
  });
  assert.equal(w.s.tick, 0);
  assert.equal(w.history.length, 0);
  assert.equal(w.events.length, 0);
  assert.deepEqual(w.s.base, w.s.totals);
  assert.deepEqual(w.s.totals, [0, 0, 0, 0]);
  assert.ok(w.blocks.every((b) => b.done === 0));
  assert.equal(w.activeSectors(), 2);
  assert.ok(w.rate(1) && w.rate(2));
  assert.equal(w.factor, 1);
  assert.equal(w.at(5, 4).type, 'bridge');
  assert.equal(w.diagnose(w.at(9, 5))[0], 'Waiting');
  assert.equal(w.diagnose(w.at(17, 4))[0], 'Blocked');
  assert.ok(run(w, 60) < 320);
  assert.equal(w.s.totals[3], 0);
  assert.equal(w.s.won, false);
  assert.equal(w.s.stage, 0);
  assert.equal(
    w.events.some((e) => e.type === 'win'),
    false,
  );
});

test('each repair fixes one symptom, and neither repair alone meets both targets', () => {
  const home = makeChallenge();
  fixRouter(home);
  assert.ok(run(home, 60) < 320);
  assert.ok(home.s.totals[3] >= 10);
  const compute = makeChallenge();
  fixBelt(compute);
  assert.ok(run(compute, 60) > 280);
  assert.equal(compute.s.totals[3], 0);
  assert.ok(!home.s.won && !compute.s.won);
  assert.equal(home.s.stage, 0);
  assert.equal(compute.s.stage, 0);
});

test('balancing the router and rotating the reversed belt restores sustained throughput without new hardware', () => {
  const w = makeChallenge();
  const credits = w.s.credits;
  fixRouter(w);
  fixBelt(w);
  assert.equal(w.s.credits, credits);
  const restored = new World(JSON.parse(JSON.stringify(w.s)));
  const goal = restored.goal();
  run(restored, 25);
  assert.ok(restored.s.won);
  assert.equal(restored.s.stage, 1);
  assert.equal(restored.s.science, goal.chips);
  const sales = restored.events.filter((e) => e.type === 'ship').reduce((n, e) => n + e.amount, 0);
  assert.equal(restored.s.credits, credits + sales + goal.reward);
  assert.equal(restored.goal().title, 'Deep orbit 1');
  assert.ok(restored.s.totals[3] >= 10);
  assert.ok(restored.rate() >= 320);
  assert.equal(restored.activeSectors(), 2);
  assert.ok(restored.at(5, 4).done > w.at(5, 4).done);
  run(restored, 30);
  assert.ok(restored.rate() >= 320);
  assert.equal(restored.events.filter((e) => e.type === 'win').length, 1);
  assert.equal(restored.s.stage, 1);
});
