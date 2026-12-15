'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Lab, cols, hz, price, kit } = require('../dist/network/sim.js');
const Automation = require('../dist/network/automation.js');
const Contracts = require('../dist/network/contracts.js');
const Ops = require('../dist/network/ops.js');

function run(w, ticks) {
  for (let i = 0; i < ticks; i++) w.step();
}

// Clear First light for real, then fund isolated hardware scenarios.
function hall(cash = 5000) {
  const w = new Lab();
  assert.ok(w.patch(2, 4));
  run(w, 8 * hz);
  assert.ok(w.stay());
  w.s.cash = cash;
  return w;
}

function start(w, rules = {}) {
  Object.assign(w.s.career.rules, rules);
  assert.ok(Contracts.start(w, ['web', 'ai']));
  return w.s.career.active;
}

function build(w, type, x, y) {
  assert.ok(w.install(type, x, y));
  return w.at(x, y);
}

// A short, precisely located queue for testing the purchase decision
// without having to congest every preceding hop on the same route.
function jam(w, uid) {
  const path = [1, '1-2', 2, '2-3', 3];
  const i = path.indexOf(uid);
  w.by(uid).load = 1;
  for (let j = 0; j < 3; j++) w.enqueue({ born: w.s.time, k: 0, path, i });
}

function inert(w) {
  const snapshot = structuredClone([w.s, w.events, w.edits]);
  Ops.tick(w);
  assert.deepEqual([w.s, w.events, w.edits], snapshot);
}

test('rules neither spend nor touch the design outside a shift or while disabled', () => {
  const w = hall();
  build(w, 'gpu', 6, 0);
  jam(w, 2);
  const rules = { scale: true, wiring: true, energy: true, thermal: true };
  Object.assign(w.s.career.rules, rules);
  inert(w);
  start(w, { scale: false, wiring: false, energy: false, thermal: false });
  jam(w, '1-2');
  inert(w);
});

test('wiring honors research, connects replicas and adds fallback links as one undoable edit', () => {
  const w = hall();
  const sw = build(w, 'switch', 3, 0);
  const rack = build(w, 'cpu', 6, 0);
  const spare = build(w, 'gpu', 6, 1);
  assert.ok(w.set(spare.uid, 'mode', 'drain'));
  start(w, { wiring: true });
  inert(w);
  assert.equal(w.connected.has(rack.uid), false);
  w.s.research.unlocked.push('autopatch');
  const cash = w.s.cash;
  Ops.tick(w);
  assert.equal(w.connected.has(rack.uid), true);
  assert.equal(w.adjacent(spare).length, 0);
  assert.equal(w.adjacent(w.ingress).length, 2);
  assert.equal(w.adjacent(w.by(3)).length, 2);
  assert.ok(w.connected.has(sw.uid));
  assert.equal(w.s.cash, cash);
  assert.equal(w.events.at(-1).kind, 'link');
  inert(w);
  assert.ok(w.undo());
  assert.equal(w.connected.has(rack.uid), false);
  assert.equal(w.connected.has(sw.uid), false);
});

test('energy anticipates a utility cap, boosts queued work, and returns manual clocks on release', () => {
  const w = hall();
  w.set(3, 'mode', 'boost');
  w.set(4, 'mode', 'eco');
  const a = start(w, { energy: true });
  const cpu = w.by(3),
    gpu = w.by(4);
  assert.equal(cpu.opsMode, 'eco');
  a.loads[0] = [1, 2, 4];
  Ops.tick(w);
  assert.equal(gpu.opsMode, 'boost');
  assert.ok(w.rate(gpu) > kit.gpu.rate);
  a.board.event = { kind: 'power', start: 1, end: 2, value: 9 };
  Ops.tick(w);
  assert.equal(gpu.opsMode, 'normal');
  assert.ok(w.watts <= 9);
  assert.equal(gpu.mode, 'eco');
  w.s.career.rules.energy = false;
  Ops.tick(w);
  assert.equal(cpu.mode, 'boost');
  assert.equal(gpu.mode, 'eco');
  assert.ok(w.nodes.every((n) => !('opsMode' in n)));
  assert.equal(w.powerFactor, w.factor);
  inert(w);
});

test('drained, offline and disconnected racks stay out of the energy controller', () => {
  const w = hall();
  const spare = build(w, 'gpu', 6, 0);
  w.set(3, 'mode', 'drain');
  w.set(4, 'off', true);
  start(w, { energy: true });
  assert.equal(w.connected.has(spare.uid), false);
  assert.ok(w.nodes.every((n) => !('opsMode' in n)));
  inert(w);
});

test('thermal puts redundant cooling to sleep, pre-cools for heat, and respects manual power switches', () => {
  const w = hall();
  const cool = [build(w, 'cool', 4, 0), build(w, 'cool', 4, 1)];
  const spare = build(w, 'cool', 5, 1);
  w.set(spare.uid, 'off', true);
  const a = start(w);
  a.loads = a.loads.map(() => [0, 0, 0]);
  for (const n of w.nodes) n.temp = 32;
  w.s.career.rules.thermal = true;
  const power = w.watts;
  Ops.tick(w);
  assert.ok(cool.every((n) => n.sleep && !n.off));
  assert.equal(w.watts, power - 2 * kit.cool.watts);
  a.board.event = { kind: 'heat', start: 1, end: 3, value: 12 };
  Ops.tick(w);
  assert.equal(cool.filter((n) => n.sleep).length, 1);
  assert.ok(w.by(3).cooled && w.by(4).cooled);
  assert.ok(spare.off && !spare.sleep);
  assert.ok(Contracts.abort(w));
  assert.equal(w.watts, power);
  assert.ok(w.nodes.every((n) => !('sleep' in n)));
  assert.ok(spare.off);
});

test('scale waits for actual congestion and respects reserve and purchase delay across a reload', () => {
  const w = hall(400);
  start(w, { scale: true, reserve: 311 });
  const link = w.by('1-2');
  link.load = 1;
  inert(w);
  jam(w, link.uid);
  inert(w);
  w.s.career.rules.reserve = 310;
  Ops.tick(w);
  assert.equal(link.level, 2);
  assert.equal(w.s.cash, 310);
  assert.equal(w.events.at(-1).kind, 'upgrade');
  w.s.career.rules.reserve = 200;
  w.flush(link);
  jam(w, 2);
  const resumed = new Lab(w.s);
  resumed.s.time += 5 * hz - 1;
  inert(resumed);
  resumed.s.time++;
  Ops.tick(resumed);
  assert.equal(resumed.by(2).level, 2);
  assert.equal(resumed.s.cash, 310 - price(w.by(2)));
  assert.equal(resumed.s.career.active.ops.spent, 400 - resumed.s.cash);
});

test('scale installs UPS for an overloaded floor and skips UPS when the utility limits delivery', () => {
  const w = hall();
  build(w, 'gpu', 4, 0);
  const a = start(w);
  w.s.career.rules.scale = true;
  a.limit = 10;
  w.refresh();
  assert.ok(w.factor < 1);
  inert(w);
  a.limit = null;
  w.refresh();
  assert.ok(w.factor < 1);
  Ops.tick(w);
  assert.equal(w.factor, 1);
  assert.equal(w.nodes.filter((n) => n.type === 'power').length, 1);
  assert.equal(a.ops.spent, kit.power.cost);
});

test('one well-placed chiller serves both hot racks before spending on upgrades', () => {
  const w = hall();
  const a = start(w, { scale: true });
  w.by(3).temp = 84;
  w.by(4).temp = 76;
  jam(w, 3);
  Ops.tick(w);
  assert.equal(w.by(3).level, 1);
  assert.ok(w.by(3).cooled && w.by(4).cooled);
  assert.equal(a.ops.spent, kit.cool.cost);
});

test('scale can deploy a compatible researched pod for a saturated max-tier replica', () => {
  const w = hall();
  w.s.research.unlocked.push('modules');
  assert.ok(Automation.copy(w, 2));
  build(w, 'power', 0, 0);
  assert.ok(w.upgrade(3) && w.upgrade(3));
  const a = start(w, { scale: true });
  jam(w, 3);
  w.s.research.unlocked = [];
  inert(w);
  w.s.research.unlocked.push('modules');
  Ops.tick(w);
  const added = w.nodes.filter((n) => n.type === 'cpu' && n.uid !== 3);
  assert.equal(added.length, 1);
  assert.ok(w.connected.has(added[0].uid));
  assert.equal(a.ops.spent, kit.switch.cost + kit.cpu.cost + kit.gpu.cost);
  assert.equal(w.factor, 1);
});

// A fully upgraded web pod costs 1,310 cr, beyond the ordinary 1,000
// credit policy. The optional second switch gives it a single-row shape.
function provisionHall({ horizontal = true, unlock = true, fill = true } = {}) {
  const w = hall(20000);
  w.s.career.won = 15;
  w.s.research.chips = 10;
  w.s.research.unlocked.push('relay', 'autopatch', 'modules');
  assert.ok(Contracts.invest(w, 'backbone'));
  if (unlock) assert.ok(Contracts.invest(w, 'provision'));
  const root = horizontal ? build(w, 'switch', 4, 0) : w.by(2);
  if (horizontal) assert.ok(w.patch(3, root.uid));
  for (const uid of [3, root.uid, w.adjacent(root).find((l) => l.a === 3 || l.b === 3).uid]) {
    assert.ok(w.upgrade(uid) && w.upgrade(uid));
  }
  assert.ok(Automation.copy(w, root.uid));
  build(w, 'power', 0, 0);
  if (fill) {
    for (let y = 0; y < w.s.rows; y++) for (let x = 0; x < cols; x++) if (!w.at(x, y)) build(w, 'power', x, y);
  }
  return w;
}

test('provisioning adds exactly one row and its online pod as a single paid, undoable action', () => {
  const w = provisionHall();
  const before = w.s.cash;
  const a = start(w, { scale: true, expand: true });
  inert(w); // A full floor alone is no reason to spend.
  jam(w, 3);
  Ops.tick(w);
  assert.equal(w.s.rows, 4);
  const added = w.nodes.filter((n) => n.y === 3);
  assert.deepEqual(
    added.map((n) => n.type),
    ['switch', 'cpu'],
  );
  assert.ok(added.every((n) => n.level === 3 && w.connected.has(n.uid)));
  assert.equal(w.s.cash, before - 1560);
  assert.equal(a.ops.spent, 1560);
  assert.match(w.s.career.actions[0], /Row D/);
  assert.equal(w.events.at(-1).kind, 'install');
  inert(w);
  assert.ok(w.undo());
  assert.equal(w.s.rows, 3);
  assert.equal(w.s.cash, before);
  assert.ok(added.every((n) => !w.by(n.uid)));
});

test('row buying needs both opt-ins and the provisioning project, even with ample cash', () => {
  const locked = provisionHall({ unlock: false });
  start(locked, { scale: true, expand: true });
  jam(locked, 3);
  inert(locked);
  const w = provisionHall();
  start(w, { scale: false, expand: true });
  jam(w, 3);
  inert(w);
  Object.assign(w.s.career.rules, { scale: true, expand: false });
  inert(w);
});

test('a powered pod must fit within both the remaining shift allowance and the cash above reserve', () => {
  const w = provisionHall();
  w.s.cash = 1759;
  const a = start(w, { scale: true, expand: true, reserve: 200 });
  jam(w, 3);
  inert(w); // The row fits the budget but the combined purchase is one credit over.
  w.s.cash++;
  a.ops = { spent: 1441 };
  inert(w);
  a.ops.spent = 1440;
  a.limit = w.watts;
  w.refresh();
  inert(w);
  a.limit = null;
  w.refresh();
  Ops.tick(w);
  assert.equal(w.s.rows, 4);
  assert.equal(w.s.cash, 200);
  assert.equal(a.ops.spent, 3000);
});

test('a pod that needs multiple new rows cannot trigger speculative expansion', () => {
  const w = provisionHall({ horizontal: false });
  start(w, { scale: true, expand: true });
  jam(w, 3);
  inert(w);
});

test('a pod can cross the new boundary with its anchor in an older row', () => {
  const w = provisionHall({ horizontal: false });
  assert.ok(w.remove(w.at(0, 2).uid) && w.remove(w.at(3, 1).uid));
  start(w, { scale: true, expand: true });
  jam(w, 3);
  Ops.tick(w);
  assert.equal(w.s.rows, 4);
  assert.equal(w.at(0, 2).type, 'switch');
  assert.equal(w.at(3, 1).type, 'cpu');
  assert.equal(w.at(3, 3).type, 'gpu');
  assert.ok(w.connected.has(w.at(3, 3).uid));
});

test('an authorized high-cost clone uses existing vacancies before considering new rows', () => {
  const w = provisionHall({ fill: false });
  const a = start(w, { scale: true, expand: false });
  jam(w, 3);
  inert(w);
  w.s.career.rules.expand = true;
  Ops.tick(w);
  assert.equal(w.s.rows, 3);
  assert.equal(a.ops.spent, 1310);
  assert.equal(w.nodes.filter((n) => n.type === 'cpu').length, 2);
});

test('scale stops at its per-shift spending cap and recent actions stay bounded', () => {
  const w = hall();
  build(w, 'power', 0, 0);
  const a = start(w, { scale: true });
  const before = w.s.cash;
  for (const uid of ['1-2', 1, 2, '2-3', 3]) {
    jam(w, uid);
    for (let i = 0; i < 2; i++) {
      Ops.tick(w);
      w.s.time += 5 * hz;
    }
    w.flush(w.by(uid));
  }
  assert.ok(a.ops.spent > 800 && a.ops.spent <= 1000);
  assert.equal(before - w.s.cash, a.ops.spent);
  assert.equal(w.s.career.actions.length, 5);
  assert.equal(w.by(3).level, 1);
});

test('an automated opening shift clears both contracts and resets transients on settlement', () => {
  const w = hall(400);
  start(w, { scale: true, energy: true, thermal: true });
  run(w, Contracts.duration + Contracts.drainTicks);
  assert.equal(w.s.career.active, null);
  assert.ok(w.s.career.last.perfect);
  assert.ok(w.s.career.last.spent > 0 && w.s.career.last.spent <= 200);
  assert.ok(w.by('1-2').level > 1);
  assert.ok(w.nodes.every((n) => !('sleep' in n) && !('opsMode' in n)));
  assert.ok(w.s.career.actions.some((action) => action.includes('GW-01')));
  inert(w);
});
