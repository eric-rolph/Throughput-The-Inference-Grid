'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Lab, id, hz } = require('../dist/network/sim.js');
const { planPatch, autoPatch, copy, preview, paste } = require('../dist/network/automation.js');

// These are isolated tool tests. Start with funding and the relevant
// research, then build every fixture through the normal purchase API.
function hall(...unlocked) {
  const w = new Lab();
  w.s.research.unlocked = unlocked;
  w.s.cash = 10000;
  w.refresh();
  return w;
}
function install(w, type, x, y) {
  assert.ok(w.install(type, x, y), w.events.at(-1)?.msg);
  return w.at(x, y).uid;
}
function patch(w, a, ...others) {
  for (const b of others) assert.ok(w.patch(a, b), w.events.at(-1)?.msg);
}
const ids = (links) => links.map(({ a, b }) => id(a, b)).sort();
const snapshot = (w) => JSON.parse(JSON.stringify(w.s));
const value = (w) => w.s.cash + w.all.reduce((sum, part) => sum + part.paid, 0);
function restoredFloor(w, before) {
  const restored = snapshot(w);
  assert.deepEqual(restored.nodes, before.nodes);
  // Lab.undo initializes temperature on all parts. Only machines use it.
  const cables = (links) => links.map(({ temp, ...link }) => link);
  assert.deepEqual(cables(restored.links), cables(before.links));
  assert.equal(restored.cash, before.cash);
}

test('research gates planning, wiring and blueprint tools without changing the floor', () => {
  const w = hall();
  const before = snapshot(w);
  assert.equal(planPatch(w).links.length, 0);
  assert.ok(planPatch(w).error);
  assert.equal(autoPatch(w), false);
  assert.equal(copy(w, 2), false);
  assert.ok(preview(w, 1, 1).error);
  assert.equal(paste(w, 1, 1), false);
  assert.deepEqual(snapshot(w), before);
  assert.equal(w.edits.length, 0);
});

test('one patch action connects both services to independent switches and undoes in one step', () => {
  const w = hall('autopatch');
  const second = install(w, 'switch', 2, 2);
  const before = snapshot(w);
  const plan = planPatch(w);
  assert.deepEqual(ids(plan.links), [id(1, second), id(2, 4), id(3, second), id(4, second)].sort());
  assert.deepEqual(snapshot(w), before);
  const edits = w.edits.length;
  assert.ok(autoPatch(w));
  assert.equal(w.edits.length, edits + 1);
  assert.equal(w.s.cash, before.cash);
  assert.equal(new Set(ids(w.links)).size, w.links.length);
  assert.equal(autoPatch(w), false);
  for (const failed of [2, second]) {
    const outage = new Lab(w.s);
    assert.ok(outage.set(failed, 'off', true));
    assert.ok(outage.connected.has(3) && outage.connected.has(4));
  }
  assert.ok(w.undo());
  restoredFloor(w, before);
});

test('auto patch preserves disabled ports and connects unserved racks before spending ports on backups', () => {
  const w = hall('autopatch');
  const b = install(w, 'switch', 2, 2);
  const spare = install(w, 'cache', 1, 0);
  const unplugged = install(w, 'gpu', 4, 2);
  const off = install(w, 'cpu', 4, 0);
  const power = install(w, 'power', 0, 2);
  patch(w, b, 1, 3, spare, off);
  patch(w, 2, spare, off);
  assert.ok(w.set(off, 'off', true));
  assert.ok(w.set(id(b, 3), 'off', true));
  // Each switch has one free port. There are exactly two unserved racks.
  assert.equal(planPatch(w).links.length, 2);
  assert.ok(autoPatch(w));
  assert.ok(w.connected.has(4) && w.connected.has(unplugged));
  assert.equal(w.by(id(b, 3)).off, true);
  assert.equal(w.adjacent(w.by(power)).length, 0);
  for (const n of w.nodes) assert.ok(w.adjacent(n).length <= w.ports(n));
  assert.equal(planPatch(w).links.length, 0);
});

test('a chained switch cannot masquerade as an independent backup', () => {
  const w = hall('autopatch');
  const direct = install(w, 'switch', 1, 2);
  const chained = install(w, 'switch', 4, 2);
  patch(w, direct, 1);
  patch(w, 2, chained, 4);
  assert.ok(autoPatch(w));
  assert.ok(w.by(id(4, direct)));
  assert.equal(w.by(id(4, chained)), undefined);
  assert.equal(w.by(id(chained, direct)), undefined);
  assert.ok(w.set(2, 'off', true));
  assert.ok(w.connected.has(3) && w.connected.has(4));
});

test('a saved pod copies levels, modes and internal fiber without copying running jobs', () => {
  const w = hall('modules');
  patch(w, 2, 4);
  for (const uid of [2, 3, id(2, 3), 4, id(2, 4), id(2, 4)]) assert.ok(w.upgrade(uid));
  assert.ok(w.set(3, 'mode', 'eco'));
  assert.ok(w.set(4, 'mode', 'boost'));
  for (let i = 0; i < hz; i++) w.step();
  assert.ok(w.all.some((part) => part.queue.length));
  assert.equal(copy(w, 3), false);
  assert.ok(copy(w, 2));
  const print = w.s.research.print;
  assert.equal(print.cells.length, 3);
  for (const part of print.cells) {
    for (const key of ['uid', 'paid', 'queue', 'temp', 'tokens', 'load', 'used']) assert.ok(!(key in part));
  }
  // Editing the source after copying must not alter the stored design.
  assert.ok(w.set(3, 'mode', 'normal'));
  const loaded = new Lab(snapshot(w));
  const before = snapshot(loaded);
  const quote = preview(loaded, 1, 1);
  assert.equal(quote.error, '');
  assert.deepEqual(quote.cells, [
    { type: 'switch', x: 1, y: 1 },
    { type: 'cpu', x: 4, y: 0 },
    { type: 'gpu', x: 4, y: 2 },
  ]);
  assert.equal(quote.cost, 140 + 100 + 210 + 130 + 90 + 280 + 170 + 90 + 180);
  assert.deepEqual(snapshot(loaded), before);
  const assets = value(loaded);
  assert.ok(paste(loaded, 1, 1));
  const root = loaded.at(1, 1),
    web = loaded.at(4, 0),
    gpu = loaded.at(4, 2);
  assert.equal(loaded.edits.length, 1);
  assert.equal(before.cash - loaded.s.cash, quote.cost);
  assert.equal(value(loaded), assets);
  assert.deepEqual([root.level, web.level, gpu.level], [2, 2, 2]);
  assert.deepEqual([web.mode, gpu.mode], ['eco', 'boost']);
  assert.equal(loaded.by(id(root.uid, web.uid)).level, 2);
  assert.equal(loaded.by(id(root.uid, gpu.uid)).level, 3);
  assert.ok(loaded.by(id(1, root.uid)));
  for (const n of [root, web, gpu]) {
    assert.ok(loaded.connected.has(n.uid));
    assert.deepEqual(n.queue, []);
    assert.equal(n.load + n.used + n.tokens, 0);
  }
  // Recycle the clone including both upgraded fibers, undo all three sales,
  // then undo the entire placement. No sequence can generate extra credit.
  for (const n of [root, web, gpu]) {
    assert.ok(loaded.remove(n.uid));
    assert.equal(value(loaded), assets);
  }
  assert.equal(loaded.s.cash, before.cash);
  for (let i = 0; i < 4; i++) {
    assert.ok(loaded.undo());
    assert.equal(value(loaded), assets);
  }
  restoredFloor(loaded, before);
  assert.equal(loaded.undo(), false);
});

test('a blocked, out-of-bounds or unaffordable stamp leaves no partial purchases or edits', () => {
  const w = hall('modules');
  assert.ok(preview(w, 1, 1).error);
  assert.ok(copy(w, 2));
  for (const [x, y] of [
    [2, 1],
    [1, 0],
    [4, 1],
    [1.5, 1],
  ]) {
    assert.ok(preview(w, x, y).error);
    assert.equal(paste(w, x, y), false);
  }
  const quote = preview(w, 1, 1);
  w.s.cash = quote.cost - 1;
  const before = snapshot(w);
  assert.ok(preview(w, 1, 1).error);
  assert.equal(paste(w, 1, 1), false);
  assert.deepEqual(snapshot(w), before);
  assert.equal(w.edits.length, 0);
  w.s.cash++;
  assert.ok(paste(w, 1, 1));
  assert.equal(w.s.cash, 0);
  assert.ok(w.undo());
  assert.equal(w.s.cash, quote.cost);
});

test('relay pods include research endpoints and route through a live switch when gateway ports are full', () => {
  const w = hall('relay', 'capture', 'trainer', 'registry', 'battery', 'modules', 'autopatch');
  const relay = install(w, 'relay', 1, 0);
  const types = ['capture', 'trainer', 'registry'];
  const endpoints = types.map((type, i) => install(w, type, i + 2, 0));
  const battery = install(w, 'battery', 0, 2);
  patch(w, relay, 1, 2, ...endpoints);
  assert.ok(copy(w, relay));
  assert.deepEqual(
    w.s.research.print.cells.map((n) => n.type),
    ['relay', ...types],
  );
  const worth = value(w);
  assert.ok(paste(w, 1, 2));
  assert.equal(value(w), worth);
  const clone = w.at(1, 2);
  assert.equal(w.by(id(1, clone.uid)), undefined);
  assert.ok(w.connected.has(clone.uid));
  for (let i = 0; i < types.length; i++) assert.ok(w.connected.has(w.at(i + 2, 2).uid));
  assert.ok(autoPatch(w));
  for (const endpoint of endpoints) assert.equal(w.adjacent(w.by(endpoint)).length, 2);
  assert.equal(w.adjacent(w.by(battery)).length, 0);
});

test('separate production branches get a path for internal traffic without routing through the gateway', () => {
  const w = hall('autopatch', 'capture');
  const second = install(w, 'switch', 2, 2);
  const capture = install(w, 'capture', 3, 2);
  const power = install(w, 'power', 1, 0);
  patch(w, second, 1, capture);
  patch(w, 2, 4);
  assert.ok(w.connected.has(capture));
  // No recorder traffic reaches WEB-01 through the Internet ingress.
  for (let i = 0; i < hz * 2; i++) w.step();
  assert.equal(w.s.research.data, 0);
  assert.ok(autoPatch(w));
  assert.equal(w.adjacent(w.by(power)).length, 0);
  for (let i = 0; i < hz * 6; i++) w.step();
  assert.ok(w.s.research.data > 0);
  assert.equal(planPatch(w).links.length, 0);
});

test('automated cache settings persist, but transient clock state does not', () => {
  const w = hall('modules', 'governor', 'cloud');
  const cache = install(w, 'cache', 3, 1);
  patch(w, 2, cache);
  assert.ok(w.set(cache, 'inference', true));
  assert.ok(w.set(cache, 'mode', 'auto'));
  assert.ok(copy(w, 2));
  assert.ok(paste(w, 1, 2));
  const clone = w.at(2, 2);
  assert.equal(clone.mode, 'auto');
  assert.equal(clone.inference, true);
  assert.equal(clone.clock, 'normal');
});

test('Auto patch routes training traffic to edge inference when both cache ports are occupied', () => {
  const w = hall('autopatch', 'capture', 'trainer', 'cloud');
  assert.ok(w.remove(4));
  const remote = install(w, 'switch', 2, 2);
  const spare = install(w, 'switch', 3, 2);
  const cache = install(w, 'cache', 4, 2);
  const recorder = install(w, 'capture', 1, 0);
  const trainer = install(w, 'trainer', 2, 0);
  install(w, 'power', 1, 2);
  patch(w, remote, 1, spare, cache);
  patch(w, spare, cache);
  patch(w, 2, recorder, trainer);
  assert.ok(w.set(cache, 'inference', true));
  for (let t = 0; t < hz * 10; t++) w.step();
  assert.ok(w.stay());
  for (let t = 0; t < hz * 10; t++) w.step();
  assert.ok(w.s.research.data >= 4);
  assert.equal(w.s.research.models, 0);
  assert.ok(autoPatch(w));
  for (let t = 0; t < hz * 8; t++) w.step();
  assert.ok(w.s.research.models > 0);
});
