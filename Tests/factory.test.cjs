'use strict';

// Run with node --test Tests/factory.test.cjs. All layouts use ordinary build,
// routing, upgrade, research and expansion commands at the player's prices.
const test = require('node:test');
const assert = require('node:assert/strict');
const { World, W, H, HZ, items, tech, shape } = require('../dist/works/factory.js');

const snapshot = (w) => JSON.parse(JSON.stringify(w.s));
const tick = (w, seconds) => {
  for (let i = 0; i < seconds * HZ; i++) w.step();
};
function until(w, predicate, seconds, reason) {
  const deadline = w.s.tick + seconds * HZ;
  while (!predicate() && w.s.tick < deadline) w.step();
  assert.ok(predicate(), reason + ' at ' + w.s.tick / HZ + 's: ' + JSON.stringify(w.goal().parts));
}
function build(w, ...cells) {
  const changes = cells.map(([type, x, y, d = 0]) => ({ type, x, y, d }));
  assert.ok(w.build(changes), w.events.at(-1)?.msg);
}
function line(w, x, y, endX, endY) {
  assert.ok(x === endX || y === endY);
  const path = [{ x, y }];
  while (x !== endX || y !== endY) {
    x += Math.sign(endX - x);
    y += Math.sign(endY - y);
    path.push({ x, y });
  }
  const proposal = w.route(path, 0);
  assert.ok(!proposal.error, proposal.error);
  assert.ok(w.build(proposal.list));
}
function upgrade(w, ...cells) {
  for (const [x, y] of cells) assert.ok(w.upgrade(w.at(x, y)), w.events.at(-1)?.msg);
}
function research(w, ...names) {
  for (const name of names) {
    const before = w.s.science;
    assert.ok(w.research(name), name + ' with ' + before + ' chips');
    assert.equal(w.s.science, before - tech[name][1]);
    assert.equal(w.research(name), false);
    assert.equal(w.s.science, before - tech[name][1]);
  }
}

// Fund late-game tests with normal shipments rather than granting unlocks.
function tokenFactory(chips) {
  const w = new World();
  line(w, 6, 2, 10, 2);
  while (w.s.science < chips) {
    const before = w.s.science;
    assert.ok(w.order(1));
    until(w, () => !w.s.order, w.s.order.seconds, 'funding order');
    assert.ok(w.s.science > before);
  }
  return w;
}

// Compact core plant. A router sends tokens both to the GPU and around it.
// As the foundry's token buffer fills, spare tokens flow into the GPU.
// tap → CPU → router → GPU
//                ↓      ↓
//              belt → foundry → dock
function corePlant(w, x, y) {
  build(
    w,
    ['source', x + 1, y + 1],
    ['cpu', x + 2, y + 1],
    ['split', x + 3, y + 1],
    ['gpu', x + 4, y + 1, 1],
    ['belt', x + 3, y + 2],
    ['lab', x + 4, y + 2],
    ['hub', x + 5, y + 2],
  );
}
function tunePlant(w, x, y) {
  build(w, ['cool', x + 3, y]);
  upgrade(w, [x + 1, y + 1], [x + 2, y + 1], [x + 4, y + 1]);
}

test('the starter factory can clear ten campaign goals and six Deep orbit projects', () => {
  const w = new World();
  function complete(stage) {
    assert.equal(w.s.stage, stage - 1);
    const before = w.s.totals.slice();
    const { title, parts } = w.goal();
    until(w, () => w.s.stage >= stage, 45, title);
    for (const p of parts) {
      if (p.idx > 0) assert.ok(w.s.totals[p.idx] - before[p.idx] >= p.target - p.done, title);
      if (p.type === 'active') assert.ok(w.activeSectors() >= p.target);
      if (p.type === 'rate') assert.ok(w.rate() >= p.target);
    }
    assert.equal(w.s.won, stage === 10);
    assert.ok(w.s.credits >= 0 && w.s.science >= 0);
  }

  line(w, 6, 2, 10, 2);
  complete(1);
  build(w, ['gpu', 5, 2]);
  assert.ok(w.order(2));
  complete(2);
  build(w, ['hub', 6, 5]);
  complete(3);
  upgrade(w, [9, 5], [1, 2], [4, 2]);
  complete(4);

  assert.ok(w.expand('1,0'));
  corePlant(w, W, 0);
  research(w, 'chips', 'grid', 'express');
  assert.ok(w.order(3));
  complete(5);
  upgrade(w, [W + 1, 1], [W + 2, 1], [W + 4, 2]);
  build(w, ['cool', W + 3, 0]);
  complete(6);
  research(w, 'agent');
  assert.ok(w.s.auto && w.s.order.kind === 3);
  upgrade(w, [W + 4, 1]);
  // Sell spare tokens from a second seam while the foundry processes cores.
  build(w, ['source', W + 1, 4], ['cpu', W + 2, 4], ['hub', W + 3, 4]);
  complete(7);
  assert.ok(w.s.orders > 2);

  research(w, 'wafer', 'mining');
  assert.ok(w.expand('-1,0'));
  build(w, ['power', -5, 1]);
  upgrade(w, [-5, 1]);
  corePlant(w, -W, 0);
  tunePlant(w, -W, 0);
  complete(8);
  research(w, 'tier');
  upgrade(w, [4 - W, 2], [9, 5], [1, 2]);
  complete(9);
  assert.ok(w.expand('0,1'));
  corePlant(w, 0, H);
  tunePlant(w, 0, H);
  upgrade(w, [4, H + 2]);
  corePlant(w, -W, 3);
  complete(10);
  assert.equal(w.s.sectors.length, 4);
  assert.equal(w.events.filter((e) => e.type === 'win').length, 1);
  assert.ok(w.s.tick <= 150 * HZ, 'excessive waiting between builds');
  until(w, () => w.s.stage > 10, 45, 'continue after victory');
  assert.equal(w.goal().title, 'Deep orbit 2');
  assert.equal(w.goal().parts[0].done, 0);

  // Fulfil the remaining five projects through real shipments on the same save.
  tick(w, 30);
  assert.equal(w.s.stage, 11, 'waiting alone cannot solve the freight project');
  research(w, 'freight');
  build(w, ['power', 6, 1], ['power', 7, 1], ['power', 8, 1], ['power', 9, 1]);
  upgrade(w, [6, 1], [7, 1], [8, 1], [9, 1], [5, 2]);
  build(w, ['hub', W + 7, 5], ['hub', W + 8, 5]);
  assert.ok(w.edit(w.at(6, 5), { channel: 1 }));
  assert.ok(w.edit(w.at(W + 7, 5), { channel: -1 }));
  until(w, () => w.s.stage >= 12, 35, 'freight');
  assert.equal(w.goal().parts[0].type, 'mixed');
  for (const [x, y] of [
    [W, 0],
    [0, H],
  ]) {
    build(w, ['source', x + 1, y + 6], ['cpu', x + 2, y + 6], ['gpu', x + 3, y + 6], ['hub', x + 4, y + 6]);
    upgrade(w, [x + 1, y + 6], [x + 2, y + 6], [x + 3, y + 6]);
  }
  build(w, ['source', 1, H + 4], ['cpu', 2, H + 4], ['hub', 3, H + 4]);
  upgrade(w, [1, H + 4], [2, H + 4]);
  until(w, () => w.s.stage >= 13, 40, 'mixed sectors');
  assert.equal(w.progressValue('mixed'), 2);
  assert.ok(w.expand('0,-1'));
  build(w, ['source', 1, 1 - H], ['cpu', 2, 1 - H], ['hub', 3, 1 - H], ['power', 6, 2 - H]);
  upgrade(w, [1, 1 - H], [2, 1 - H], [6, 2 - H]);
  until(w, () => w.s.stage >= 14, 40, 'product rates');
  until(w, () => w.s.stage >= 15, 40, 'regional throughput');
  assert.equal(w.progressValue('tuned'), 0);
  for (const id of ['1,0', '-1,0', '0,1']) assert.ok(w.tune(id, 'speed'));
  until(w, () => w.s.stage >= 16, 45, 'local specialization');
  assert.equal(w.goal().title, 'Deep orbit 7');
  assert.equal(w.events.filter((e) => e.type === 'win').length, 1);
});

test('routes are atomic, and a free belt lets the starter factory recover from a jam', () => {
  const w = new World();
  tick(w, 10);
  assert.equal(w.s.totals[1], 0);
  assert.equal(w.diagnose(w.at(6, 2))[0], 'Open end');
  const before = snapshot(w);
  assert.ok(
    w.route(
      [
        { x: 6, y: 2 },
        { x: 8, y: 2 },
      ],
      0,
    ).error,
  );
  assert.ok(
    w.route(
      [
        { x: 3, y: 1 },
        { x: 4, y: 1 },
        { x: 5, y: 1 },
      ],
      0,
    ).error,
  );
  assert.equal(
    w.build([
      { type: 'belt', x: 7, y: 2 },
      { type: 'source', x: 7, y: 3 },
    ]),
    false,
  );
  assert.equal(w.build([1, 2, 3].map((x) => ({ type: 'lab', x, y: 0 }))), false);
  assert.equal(w.expand('1,1'), false);
  assert.deepEqual(snapshot(w), before);
  line(w, 6, 2, 10, 2);
  assert.equal(w.s.credits, before.credits);
  tick(w, 10);
  assert.ok(w.s.totals[1] >= 6);
  const { credits, totals, stage } = snapshot(w);
  assert.ok(w.undo());
  assert.equal(w.at(7, 2), undefined);
  assert.equal(w.s.credits, credits);
  assert.deepEqual(w.s.totals, totals);
  assert.equal(w.s.stage, stage);
});

test('undo restores the price and level of a dismantled processor without duplicating cargo', () => {
  const w = new World();
  const initial = w.s.credits;
  upgrade(w, [4, 2]);
  const upgraded = w.at(4, 2);
  assert.equal(w.upgrade(upgraded), false);
  const balance = w.s.credits;
  tick(w, 5);
  assert.ok(upgraded.cargo);
  build(w, [null, 4, 2]);
  assert.equal(w.s.credits, balance + upgraded.paid);
  assert.ok(w.undo());
  assert.equal(w.s.credits, balance);
  assert.equal(w.at(4, 2).level, 2);
  assert.equal(w.at(4, 2).cargo, null);
  assert.ok(w.undo());
  assert.equal(w.at(4, 2).level, 1);
  assert.equal(w.s.credits, initial);
});

test('bridged token and model lanes cross without mixing, even when one exit backs up', () => {
  const w = new World();
  line(w, 4, 2, 10, 2);
  build(w, ['gpu', 5, 5, 3], ['hub', 5, 0]);
  line(w, 5, 5, 5, 0);
  const bridge = w.at(5, 2);
  assert.equal(bridge.type, 'bridge');
  assert.equal(bridge.cargo.kind, 1);
  assert.ok(
    w.route(
      [
        { x: 5, y: 3 },
        { x: 5, y: 2 },
        { x: 6, y: 2 },
      ],
      0,
    ).error,
  );
  tick(w, 25);
  const [, tokens, models] = w.s.totals;
  assert.ok(tokens > 0 && models > 0);
  assert.equal(w.at(10, 2).done, tokens);
  assert.equal(w.at(5, 0).done, models);
  assert.ok(w.edit(w.at(10, 2), { off: true }));
  tick(w, 20);
  assert.equal(w.s.totals[1], tokens);
  assert.ok(w.s.totals[2] > models);
  assert.equal(bridge.cargo.kind, 1);
});

test('router alternates exits, prefers the straight line on demand, and respects a strict token filter', () => {
  const w = new World();
  build(w, ['split', 5, 2], ['hub', 6, 2], ['hub', 5, 3], ['hub', 5, 1]);
  const counts = () => [w.at(6, 2).done, w.at(5, 3).done, w.at(5, 1).done];
  tick(w, 15);
  const sold = counts();
  assert.ok(Math.min(...sold) > 0 && Math.max(...sold) - Math.min(...sold) <= 1);
  assert.ok(w.edit(w.at(5, 2), { policy: 1 }));
  tick(w, 10);
  assert.ok(counts()[0] > sold[0]);
  assert.deepEqual(counts().slice(1), sold.slice(1));
  assert.ok(w.edit(w.at(6, 2), { off: true }));
  tick(w, 10);
  assert.ok(counts()[1] + counts()[2] > sold[1] + sold[2]);
  assert.ok(w.edit(w.at(5, 2), { policy: 3 }));
  const blocked = counts();
  tick(w, 10);
  assert.deepEqual(counts(), blocked);
  assert.equal(w.at(5, 2).cargo.kind, 1);
});

test('a live filter change swaps the destinations of mixed tokens and models', () => {
  const w = new World();
  // Tokens enter from the left, models from below. The two docks face the
  // straight exit (right) and the free side exit (above).
  build(w, ['split', 7, 2], ['hub', 8, 2], ['hub', 7, 1], ['gpu', 6, 5]);
  line(w, 7, 5, 7, 2);
  for (const straight of [1, 2]) {
    assert.ok(w.edit(w.at(7, 2), { policy: straight + 2 }));
    const start = w.events.length;
    tick(w, 20);
    const sales = w.events.slice(start).filter((e) => e.type === 'ship');
    assert.deepEqual(new Set(sales.map((e) => e.kind)), new Set([1, 2]));
    for (const { x, y, kind } of sales) {
      assert.deepEqual([x, y], kind === straight ? [8, 2] : [7, 1]);
    }
  }
});

test('freight backs up without paying and resumes at the selling dock in the destination sector', () => {
  const w = tokenFactory(4);
  research(w, 'freight');
  assert.ok(w.expand('1,0'));
  build(w, ['hub', W + 1, 2], ['hub', W + 4, 2]);
  const sender = () => w.at(10, 2);
  const receiver = () => w.at(W + 1, 2);
  const outlet = () => w.at(W + 4, 2);
  assert.ok(w.edit(sender(), { channel: 2 }));
  assert.ok(w.edit(receiver(), { channel: -1 }));
  assert.ok(w.edit(outlet(), { off: true }));
  const { credits, totals } = snapshot(w);
  const firstEvent = w.events.length;
  tick(w, 21); // Age out all sales made before the relay was installed.
  assert.equal(w.diagnose(sender())[0], 'Unpaired');
  assert.equal(receiver().cargo, null);
  assert.equal(w.rate(), 0);

  assert.ok(w.edit(receiver(), { channel: -2 }));
  tick(w, 4);
  assert.equal(receiver().cargo.kind, 1);
  assert.equal(w.diagnose(sender())[0], 'Blocked');
  assert.equal(w.diagnose(receiver())[0], 'Blocked');
  assert.equal(w.edit(receiver(), { channel: 0 }), false);
  assert.equal(receiver().channel, -2);
  const sent = sender().done;
  line(w, W + 1, 2, W + 4, 2);
  tick(w, 6);
  assert.ok(sender().done > sent, 'the empty belts must accept cargo');
  assert.equal(w.diagnose(sender())[0], 'Blocked');
  assert.equal(w.s.credits, credits);
  assert.deepEqual(w.s.totals, totals);
  assert.equal(w.activeSectors(), 0);
  assert.equal(
    w.events.slice(firstEvent).some((e) => e.type === 'ship'),
    false,
  );

  assert.ok(w.edit(outlet(), { off: false }));
  until(w, () => outlet().done >= 5, 10, 'relay resumes');
  assert.ok(receiver().done >= outlet().done);
  assert.equal(w.s.credits, credits + 5 * items[1].price);
  assert.equal(w.s.totals[1], totals[1] + 5);
  assert.equal(w.s.recent.length, 5);
  assert.deepEqual(new Set(w.s.recent.map((sale) => sale.sector)), new Set(['1,0']));
  assert.equal(w.progressValue('freight'), 15);
  assert.ok(w.edit(outlet(), { off: true }));
  tick(w, 21);
  assert.equal(w.progressValue('freight'), 0);
  assert.deepEqual(w.s.recent, []);
});

test('raw freight survives a save in transit and needs a processor before it can be sold', () => {
  const w = tokenFactory(4);
  research(w, 'freight');
  assert.ok(w.expand('1,0'));
  assert.ok(w.edit(w.at(10, 2), { off: true }));
  build(w, ['hub', 3, 5], ['hub', W + 1, 1], ['hub', W + 2, 1]);
  assert.ok(w.edit(w.at(3, 5), { channel: 1 }));
  assert.ok(w.edit(w.at(W + 1, 1), { channel: -1 }));
  const { credits, totals } = snapshot(w);
  until(w, () => w.at(W + 1, 1).cargo?.hold > 0, 3, 'raw cargo dispatched');
  const inFlight = snapshot(w);
  assert.equal(w.undo(), false, 'undo cannot turn a loaded receiver into a seller');
  assert.deepEqual(snapshot(w), inFlight);
  const resumed = new World(snapshot(w));
  tick(resumed, 5);
  assert.equal(resumed.at(W + 1, 1).cargo.kind, 0);
  assert.deepEqual(resumed.s.totals, totals);
  assert.equal(resumed.s.credits, credits);
  assert.ok(resumed.edit(resumed.at(W + 1, 1), { d: 1 }));
  // Route the receiver down through a CPU and back up into the selling dock.
  build(resumed, ['cpu', W + 1, 2], ['belt', W + 2, 2, 3]);
  until(resumed, () => resumed.s.totals[1] > totals[1], 5, 'processed remote data');
  assert.equal(resumed.s.totals[0], 0);
  assert.equal(resumed.at(W + 2, 1).done, 1);
  assert.ok(resumed.progressValue('freight') >= 3);
});

test('sector tuning requires an exported core, charges per slot and applies only to the selected sector', () => {
  const w = tokenFactory(5);
  assert.equal(w.tune('0,0', 'speed'), false);
  assert.equal(w.research('trade'), false);
  assert.ok(w.expand('1,0'));
  upgrade(w, [9, 5]);
  corePlant(w, W, 0);
  research(w, 'agent');
  until(w, () => w.s.totals[3] > 0, 20, 'first core');
  assert.equal(w.tune('1,0', 'efficiency'), false, 'insufficient chips');
  // Leave enough funds for a sixth slot to isolate the shared five-slot cap.
  until(w, () => w.s.science >= 33 && w.s.credits >= 16050, 1800, 'sector investment');
  assert.equal(w.tune('0,1', 'speed'), false, 'unowned sector');
  const home = w.at(4, 5),
    bay = w.at(W + 2, 1);
  assert.equal(home.speed, 1);
  assert.equal(bay.speed, 1.4, 'Compute bay specialty');
  for (const [i, kind] of ['speed', 'efficiency', 'speed', 'efficiency', 'speed'].entries()) {
    const { credits, science } = w.s;
    assert.ok(w.tune('1,0', kind));
    assert.equal(w.s.credits, credits - (800 + 750 * i));
    assert.equal(w.s.science, science - (3 + i));
  }
  assert.deepEqual(w.tuning('1,0'), { speed: 3, efficiency: 2 });
  assert.equal(bay.speed, 1.4 * 1.6);
  assert.equal(w.draw(bay), 9);
  assert.equal(home.speed, 1);
  assert.equal(w.draw(home), 12);
  const full = snapshot(w);
  assert.equal(w.tune('1,0', 'speed'), false);
  assert.equal(w.tune('1,0', 'efficiency'), false);
  assert.deepEqual(snapshot(w), full);
  const loaded = new World(full);
  assert.equal(loaded.at(W + 2, 1).speed, bay.speed);
  assert.equal(loaded.load, w.load);
});

test('a saved blueprint cannot bypass freight or Level III research in a new factory', () => {
  const old = tokenFactory(8);
  research(old, 'tier', 'freight');
  upgrade(old, [4, 2], [4, 2]);
  assert.ok(old.edit(old.at(10, 2), { channel: 3 }));
  const cpu = { ...shape(old.at(4, 2)), y: 0 };
  const dock = { ...shape(old.at(10, 2)), y: 0 };
  const belt = { ...shape(old.at(5, 2)), y: 0 };
  const w = tokenFactory(8);
  function reject(cells, reason) {
    const before = snapshot(w);
    const history = w.history.length;
    assert.match(w.plan(cells).error, reason);
    assert.equal(w.build(cells), false);
    assert.deepEqual(snapshot(w), before);
    assert.equal(w.history.length, history);
  }
  reject([belt, dock, cpu], /freight/i);
  research(w, 'freight');
  reject([belt, dock, cpu], /level III/i);
  research(w, 'tier');
  const credits = w.s.credits;
  assert.ok(w.build([belt, dock, cpu]));
  assert.equal(w.s.credits, credits - dock.paid - cpu.paid);
  assert.equal(w.at(4, 0).level, 3);
  assert.equal(w.at(4, 0).done, 0);
  assert.equal(w.at(10, 0).channel, 3);
  assert.equal(w.at(5, 0).cargo, null);
});

test('a saturated dock cannot starve a second belt when its cooldown divides the block count', () => {
  const w = new World();
  build(w, ['hub', 5, 3], ['cool', 4, 6]);
  line(w, 5, 5, 5, 3);
  line(w, 5, 2, 5, 3);
  upgrade(w, [9, 5], [1, 2], [4, 2]);
  // Exactly 20 blocks reproduces a phase lock with a 10-tick dock timer.
  build(w, ['belt', 0, 0], ['belt', 0, 1], ['belt', 0, 2]);
  tick(w, 30);
  upgrade(w, [1, 5], [4, 5]);
  const [a, b] = [w.at(5, 2), w.at(5, 4)];
  const [first, second] = [a.done, b.done];
  tick(w, 30);
  assert.ok(a.done > first && b.done > second, 'both inputs must keep moving');
});

test('an unpowered factory stops and diagnoses raw exports and missing ingredients on restart', () => {
  const w = new World();
  build(w, ['source', 8, 6], ['belt', 9, 6], ['belt', 10, 6, 3], ['lab', 6, 4]);
  line(w, 10, 6, 10, 2);
  assert.ok(w.load > w.capacity && w.factor < 1);
  assert.equal(w.diagnose(w.at(6, 4))[0], 'Low power');
  assert.ok(w.edit(w.at(9, 5), { off: true }));
  tick(w, 3);
  assert.ok(w.machines.every((b) => b.done === 0));
  assert.ok(w.edit(w.at(9, 5), { off: false }));
  upgrade(w, [9, 5]);
  tick(w, 6);
  assert.equal(w.factor, 1);
  assert.equal(w.diagnose(w.at(10, 3))[0], 'Wrong input');
  assert.equal(w.diagnose(w.at(6, 4))[0], 'Waiting');
  assert.equal(w.at(6, 4).done, 0);
  assert.equal(w.s.totals[0], 0);
});

test('expired orders are free, exclusive and never paid from historical shipments', () => {
  const w = new World();
  line(w, 6, 2, 10, 2);
  assert.ok(w.order(3));
  const duration = w.s.order.seconds;
  assert.equal(w.order(1), false);
  const control = new World();
  line(control, 6, 2, 10, 2);
  tick(w, duration);
  tick(control, duration);
  assert.equal(w.s.order, null);
  assert.equal(w.s.orders, 0);
  assert.equal(w.s.credits, control.s.credits);
  assert.equal(w.s.science, control.s.science);
  assert.ok(w.order(1));
  const { base, qty, reward, chips } = w.s.order;
  assert.ok(base >= qty);
  assert.equal(w.research('agent'), false);
  const { credits, science } = w.s;
  until(w, () => w.s.orders === 1, 25, 'token order');
  assert.ok(w.s.totals[1] >= base + qty);
  assert.equal(w.s.credits, credits + (w.s.totals[1] - base) * items[1].price + reward);
  assert.equal(w.s.science, science + chips);
  assert.equal(w.s.order, null);
});

test('active export rates age out, and auto dispatch renews a missed order without double booking', () => {
  const w = new World();
  line(w, 6, 2, 10, 2);
  for (let i = 1; i <= 3; i++) {
    assert.ok(w.order(1));
    until(w, () => w.s.orders === i, 25, 'dispatch research');
  }
  research(w, 'agent');
  const { start, seconds, kind, qty } = w.s.order;
  assert.equal(kind, 1);
  assert.equal(w.activeSectors(), 1);
  assert.ok(w.rate(1) > 0);
  assert.ok(w.edit(w.at(10, 2), { off: true }));
  tick(w, 20);
  assert.equal(w.rate(), 0);
  assert.equal(w.activeSectors(), 0);
  tick(w, seconds - 20);
  assert.equal(w.s.orders, 3);
  assert.equal(w.s.order.start, start + seconds * HZ);
  assert.equal(w.s.order.qty, qty);
  assert.equal(w.order(2), false);
  assert.ok(w.edit(w.at(10, 2), { off: false }));
  until(w, () => w.s.orders === 4, seconds, 'automatic renewal');
  assert.equal(w.s.order.kind, kind);
  assert.equal(w.s.order.base, w.s.totals[kind]);
});

test('autosave resumes a busy factory with in-flight cargo, order, clocks and research intact', () => {
  const w = new World();
  line(w, 6, 2, 10, 2);
  assert.ok(w.order(1));
  until(w, () => w.s.orders === 1, 25, 'research funding');
  research(w, 'express');
  assert.equal(w.laneTicks, 4);
  assert.ok(w.order(1));
  tick(w, 2);
  assert.ok(w.lanes.some((b) => b.cargo));
  const resumed = new World(snapshot(w));
  tick(w, 20);
  tick(resumed, 20);
  assert.equal(w.s.orders, 2);
  assert.deepEqual(snapshot(resumed), snapshot(w));
  assert.throws(() => new World({ version: -1 }));
});
