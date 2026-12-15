'use strict';

// Run with node --test Tests/orbit.test.cjs. No browser or npm packages needed.
const test = require('node:test');
const assert = require('node:assert/strict');
const { Run, HZ, at, get, preview, isRack, source, network, watt, dist, range } = require('../dist/sim.js');

const save = (r) => JSON.parse(JSON.stringify(r.save()));
const tick = (r, ticks) => {
  for (let i = 0; i < ticks; i++) r.step();
};
const build = (r, type, x, y) =>
  assert.ok(r.build(type, x, y), `Cannot place ${type} at ${x},${y} with ${r.s.cash} credits`);
const act = (r, x, y, action = 'upgrade') =>
  assert.ok(r.action(at(r.s, x, y).id, action), `Cannot ${action} at ${x},${y}`);

function checkSupply(r) {
  const hubs = r.s.units.filter(source);
  let traffic = 0;
  for (const b of r.s.units) {
    let supply = 0;
    for (const h of hubs) {
      const kw = b.feeds[h.id] || 0;
      assert.ok(kw >= 0);
      if (kw) assert.ok(dist(h, b) <= range(r.s, h));
      supply += kw;
    }
    assert.equal(supply, b.power ? watt(b) : 0);
    if (isRack(b)) {
      if (b.link) traffic += network(b);
      if (!b.running) assert.equal(b.rate, 0);
    }
  }
  assert.ok(traffic <= r.g.link);
  for (const h of hubs) {
    assert.ok(h.load <= h.cap);
    assert.equal(
      h.load,
      r.s.units.reduce((sum, b) => sum + (b.feeds[h.id] || 0), 0),
    );
  }
}

// A reproducible player strategy using the same actions as the UI, including
// build costs, the actual draft, orbital hazards and both delivery thresholds.
const plans = [
  [
    'threads',
    (r) => {
      act(r, 2, 5);
      act(r, 4, 4);
    },
  ],
  [
    'express',
    (r) => {
      build(r, 'lab', 3, 4);
      act(r, 0, 3);
      act(r, 3, 2);
      act(r, 2, 4);
    },
  ],
  [
    'grant',
    (r) => {
      build(r, 'gpu', 5, 5);
      act(r, 5, 5);
      build(r, 'cool', 5, 4);
      act(r, 5, 4);
    },
  ],
  [
    'helium',
    (r) => {
      build(r, 'lab', 4, 5);
      build(r, 'relay', 0, 4);
      act(r, 6, 5);
      build(r, 'cpu', 5, 3);
      act(r, 5, 3);
    },
  ],
  [
    'turbo',
    (r) => {
      build(r, 'pdu', 4, 7);
      build(r, 'gpu', 5, 7);
      act(r, 5, 7);
      build(r, 'cool', 4, 6);
      act(r, 4, 6);
      build(r, 'lab', 5, 6);
      act(r, 0, 4);
    },
  ],
  [
    null,
    (r) => {
      build(r, 'gpu', 3, 7);
      act(r, 3, 7);
      build(r, 'lab', 3, 6);
      build(r, 'relay', 0, 5);
      act(r, 4, 7);
      if (r.s.risk) {
        build(r, 'gpu', 6, 6);
        act(r, 6, 6);
        build(r, 'cool', 7, 6);
        act(r, 7, 6);
        build(r, 'pdu', 7, 7);
      }
    },
  ],
];

function dispatch(r, priorities = true) {
  assert.ok(r.launch());
  for (let t = 0; t < r.m.seconds * HZ; t++) {
    assert.equal(r.s.phase, 'live');
    if (r.s.charge === 1) assert.ok(r.ability('boost'));
    if (priorities && r.s.priority) assert.ok(r.route(r.s.priority.id));
    if (t % HZ === 0) checkSupply(r);
    r.step();
  }
}

test('standard campaign remains winnable without clicking any priority jobs', () => {
  const r = new Run();
  for (const [perk, prepare] of plans) {
    prepare(r);
    dispatch(r, false);
    assert.ok(r.met(), r.m.name);
    assert.equal(r.s.routes, 0);
    if (perk) assert.ok(r.next(perk));
  }
  assert.equal(r.s.phase, 'won');
});

test('six high-risk contracts can be won, scored once each, and continued into endless play', () => {
  const r = new Run();
  for (const [i, [perk, prepare]] of plans.entries()) {
    assert.equal(r.s.stage, i);
    assert.equal(r.s.phase, 'plan');
    assert.equal(r.s.delivery, 0);
    assert.equal(r.s.gpu, 0);
    assert.equal(r.s.risk, false);
    const normal = r.m;
    r.risk();
    assert.ok(r.m.target > normal.target && r.m.pay > normal.pay);
    prepare(r);
    dispatch(r);
    assert.ok(r.met(), `${r.m.name} delivered ${r.s.delivery}/${r.m.target}, GPU ${r.s.gpu}/${r.m.gpu}`);
    assert.equal(r.s.phase, perk ? 'draft' : 'won');
    assert.equal(r.s.records.length, i + 1);
    assert.ok(r.s.records[i].pay >= r.m.pay);
    assert.equal(
      r.s.score,
      r.s.records.reduce((n, row) => n + row.score, 0),
    );
    assert.equal(
      r.s.stars,
      r.s.records.reduce((n, row) => n + row.stars, 0),
    );
    const result = save(r);
    r.step();
    r.finish();
    assert.equal(r.next('invented'), false);
    assert.deepEqual(save(r), result);
    if (perk) assert.ok(r.next(perk), `${perk} missing from ${r.draft()}`);
  }
  const lastTarget = r.m.base;
  assert.ok(r.next('grant'));
  assert.equal(r.s.stage, 6);
  assert.ok(r.m.target > lastTarget);
  assert.equal(r.s.records.length, 6);
});

test('CPU throughput alone cannot fulfill GPU orders and a retry unwinds the whole failed stage', () => {
  const r = new Run();
  plans[0][1](r);
  r.risk();
  dispatch(r);
  assert.ok(r.next('threads'));
  const start = save(r).state;
  act(r, 2, 5, 'sell');
  build(r, 'cpu', 5, 5);
  act(r, 5, 5);
  build(r, 'cpu', 5, 7);
  act(r, 5, 7);
  build(r, 'lab', 5, 6);
  act(r, 6, 5);
  build(r, 'cool', 4, 6);
  act(r, 4, 6);
  dispatch(r);
  assert.ok(r.s.delivery >= r.m.target && r.s.gpu < r.m.gpu);
  assert.equal(r.s.phase, 'lost');
  assert.equal(r.s.score, start.score);
  const restored = Run.load(save(r));
  restored.retry();
  assert.deepEqual(restored.s, { ...start, retry: start.retry + 1 });
  assert.equal(restored.revert(), false);
});

test('overlapping local feeds share watts, release partial reservations, and preview a working fix', () => {
  const r = new Run();
  build(r, 'gpu', 2, 1);
  const cpu = at(r.s, 4, 4);
  assert.equal(Object.values(cpu.feeds).filter((n) => n > 0).length, 2);
  checkSupply(r);
  act(r, 6, 5, 'sell');
  const gpu = at(r.s, 2, 1);
  assert.equal(gpu.power, false);
  assert.equal(gpu.rate, 0);
  checkSupply(r);
  const before = save(r);
  const proposed = preview(r.s, 'pdu', 3, 0);
  assert.deepEqual(save(r), before);
  assert.equal(proposed.g.issues.length, 0);
  build(r, 'pdu', 3, 0);
  assert.ok(gpu.running);
  assert.equal(r.g.rate, proposed.g.rate);
  checkSupply(r);
});

test('placement rules, refund and undo cannot create credits or duplicate tiles', () => {
  const r = new Run();
  const initial = save(r);
  assert.equal(r.build('gpu', 8, 0), false); // no nearby source
  assert.equal(r.build('cpu', 3, 2), false); // reactor
  assert.equal(r.build('relay', -1, 2), false);
  assert.equal(r.action(at(r.s, 3, 2).id, 'sell'), false);
  assert.deepEqual(save(r), initial);
  build(r, 'gpu', 5, 5);
  assert.equal(r.build('gpu', 5, 6), false); // too expensive
  act(r, 5, 5, 'sell');
  assert.equal(r.s.cash, initial.state.cash);
  assert.ok(r.revert() && r.revert());
  assert.deepEqual(save(r), initial);
  build(r, 'cpu', 5, 5);
  r.launch();
  assert.equal(r.revert(), false);
});

test('overclocking an uncooled GPU can trip it, while venting protects the same layout', () => {
  const r = new Run();
  act(r, 2, 4, 'sell');
  act(r, 2, 5);
  const gpu = at(r.s, 2, 5);
  assert.ok(gpu.heat >= 70);
  r.launch();
  const chilled = Run.load(save(r));
  assert.ok(r.ability('boost'));
  assert.equal(r.ability('vent'), false);
  assert.ok(chilled.ability('vent'));
  tick(r, HZ * 4);
  tick(chilled, HZ * 4);
  assert.ok(gpu.trip > 0);
  assert.equal(gpu.rate, 0);
  assert.equal(chilled.s.trips, 0);
  assert.ok(at(chilled.s, 2, 5).running);
  tick(r, HZ * 5);
  assert.ok(gpu.running);
});

test('a rack without bandwidth delivers nothing until another rack releases the link', () => {
  const r = new Run();
  act(r, 4, 4);
  build(r, 'gpu', 5, 5);
  const gpu = at(r.s, 5, 5);
  assert.ok(r.g.net > r.g.link && gpu.power);
  assert.equal(gpu.link, false);
  assert.equal(gpu.rate, 0);
  const initial = r.g.gpu;
  act(r, 4, 4, 'toggle');
  assert.ok(gpu.running && r.g.gpu > initial);
  checkSupply(r);
});

test('a powered battery accelerates the shared ability cooldown', () => {
  const r = new Run();
  build(r, 'battery', 4, 5);
  const idle = Run.load(save(r));
  act(idle, 4, 5, 'toggle');
  for (const game of [r, idle]) {
    game.launch();
    assert.ok(game.ability('boost'));
    tick(game, HZ * 10);
  }
  assert.ok(r.ability('vent'));
  assert.equal(idle.ability('vent'), false);
});

test('priority routes give one paid burst, impose heat, and expire if ignored or disconnected', () => {
  const r = new Run();
  r.launch();
  tick(r, HZ * 5);
  const { id, until } = r.s.priority;
  const ignored = Run.load(save(r));
  const offline = Run.load(save(r));
  const before = save(r).state;
  const b = get(r.s, id);
  assert.equal(r.route(-1), false);
  assert.ok(r.route(id));
  assert.equal(r.route(id), false);
  assert.equal(r.s.routes, 1);
  assert.ok(r.s.cash > before.cash && r.s.delivery > before.delivery);
  assert.ok(b.heat > get(before, id).heat);
  assert.equal(r.s.gpu - before.gpu, b.type === 'gpu' ? r.s.delivery - before.delivery : 0);
  tick(ignored, until - ignored.s.time);
  assert.equal(ignored.route(id), false);
  assert.ok(offline.action(id, 'toggle'));
  assert.equal(offline.s.priority, null);
});

test('a live JSON save resumes deterministically, including timed effects and pending priority', () => {
  const r = new Run('daily', 20261214);
  plans[0][1](r);
  r.launch();
  r.ability('boost');
  tick(r, HZ * 5);
  assert.ok(r.s.priority && r.s.boost);
  const resumed = Run.load(save(r));
  assert.deepEqual(resumed.s, r.s);
  assert.deepEqual(resumed.m, r.m);
  for (const game of [r, resumed]) {
    assert.ok(game.route(game.s.priority.id));
    tick(game, game.m.seconds * HZ - game.s.time);
  }
  assert.deepEqual(save(resumed), save(r));
  assert.deepEqual(resumed.draft(), r.draft());
  assert.throws(() => Run.load({ version: 0 }));
});

test('planning moves are free, preserve upgrades, undo cleanly and cannot move the reactor', () => {
  const run = new Run();
  const cpu = at(run.s, 4, 4);
  assert.ok(run.action(cpu.id, 'upgrade'));
  const bank = run.s.cash;
  assert.equal(run.move(cpu.id, 2, 5), false);
  assert.equal(run.move(0, 1, 1), false);
  assert.ok(run.move(cpu.id, 5, 5));
  assert.equal(at(run.s, 5, 5).level, 2);
  assert.equal(run.s.cash, bank);
  assert.ok(run.revert());
  assert.equal(at(run.s, 4, 4).level, 2);
  assert.ok(run.launch());
  assert.equal(run.move(cpu.id, 5, 5), false);
});

test('cash out only awards a completed shift once', () => {
  const r = new Run();
  plans[0][1](r);
  assert.ok(r.launch());
  assert.equal(r.bank(), false);
  tick(r, 24 * HZ);
  assert.ok(r.bank());
  const paid = r.s.cash;
  assert.equal(r.bank(), false);
  assert.equal(r.s.cash, paid);
  assert.equal(r.s.records.length, 1);
});

test('daily challenges stay fixed for a UTC day and change on the next days', () => {
  const { dailySeed } = require('../dist/sim.js');
  const day = Date.UTC(2026, 11, 14);
  assert.equal(dailySeed(day), dailySeed(day + 86399999));
  const week = Array.from({ length: 7 }, (_, i) => new Run('daily', dailySeed(day + 86400000 * i)));
  assert.ok(new Set(week.map((r) => r.m.event)).size >= 3);
  assert.equal(new Set(week.map((r) => JSON.stringify(r.s.pads))).size, 7);
});
