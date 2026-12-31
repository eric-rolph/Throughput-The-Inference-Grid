'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Lab, hz } = require('../dist/network/sim.js');
const T = require('../dist/network/traffic.js');
const Automation = require('../dist/network/automation.js');
const preflight = require('../dist/network/preflight.js');

function hall() {
  const w = new Lab();
  w.patch(2, 4);
  for (let i = 0; i < 6 * hz; i++) w.step();
  assert.equal(w.s.wins.length, 1);
  w.advance();
  return w;
}
function add(w, type, x, y, ...neighbors) {
  assert.ok(w.install(type, x, y));
  const uid = w.at(x, y).uid;
  for (const peer of neighbors) assert.ok(w.patch(peer, uid));
  return uid;
}
function privateHall() {
  const w = hall();
  const sw = add(w, 'switch', 4, 2, 3, 4);
  w.remove('2-4');
  T.configure(w, 1, 'tier', 'api');
  T.configure(w, sw, 'zone', 'private');
  return w;
}
test('defaults keep direct routing and a pool edit follows undo and reload', () => {
  const w = hall();
  assert.deepEqual(w.route(1, false), [1, '1-2', 2, '2-4', 4]);
  const gpu = add(w, 'gpu', 6, 2, 2);
  // Fix dispatch to primary so traffic remaining from First light cannot
  // make the newly installed GPU the lowest-delay choice.
  w.set(1, 'dispatch', 'primary');
  T.configure(w, 4, 'ai', 'exclude');
  assert.equal(w.route(1, false).at(-1), gpu);
  assert.equal(w.route(1, false, true).at(-1), 4);
  assert.equal(new Lab(w.s).route(1, false).at(-1), gpu);
  assert.ok(w.undo());
  assert.equal(w.route(1, false).at(-1), 4);
  assert.equal(T.configure(w, 4, 'web', 'exclude'), false);
});
test('separate render and inference policies rotate independently and previews never consume turns', () => {
  const w = hall();
  const gpu = add(w, 'gpu', 6, 2, 2);
  T.configure(w, 1, 'ai', 'round');
  T.configure(w, 1, 'batch', 'round');
  assert.equal(w.route(1, false).at(-1), 4);
  assert.equal(w.route(1, false, true).at(-1), 4);
  const before = JSON.stringify(w.s);
  assert.equal(T.audit(w, 'ai').path.at(-1), gpu);
  assert.equal(JSON.stringify(w.s), before);
  assert.equal(w.route(1, false).at(-1), gpu);
  assert.equal(w.route(1, false, true).at(-1), gpu);
});
test('standby fails over on drain or cable loss and the award is paid only once', () => {
  const w = hall();
  add(w, 'power', 1, 2);
  const gpu = add(w, 'gpu', 6, 2, 2);
  T.configure(w, gpu, 'ai', 'standby');
  assert.equal(w.route(1, false).at(-1), 4);
  w.set(4, 'mode', 'drain');
  assert.equal(w.route(1, false).at(-1), gpu);
  w.undo();
  w.set('2-4', 'off', true);
  assert.equal(w.route(1, false).at(-1), gpu);
  w.undo();
  assert.equal(w.route(1, false).at(-1), 4);
  const chips = w.s.research.chips;
  assert.equal(T.challenge(w, 'reserve').earned, true);
  assert.equal(T.challenge(w, 'reserve').earned, false);
  assert.equal(w.s.research.chips, chips + 1);
  assert.equal(T.challenge(new Lab(w.s), 'reserve').earned, false);
  assert.deepEqual(T.audit(w, 'ai').failures, ['1-2', 2]);
});
test('private API path charges both tiers and forbids direct jobs or auto-patch bypass', () => {
  const w = privateHall();
  const route = [1, '1-2', 2, '2-3', 3, '3-5', 5, '4-5', 4];
  assert.deepEqual(w.route(1, false), route);
  assert.equal(w.route(1, false, true), null);
  assert.ok(w.connected.has(4));
  assert.ok(!w.public.has(4));
  const before = JSON.stringify(w.s);
  const report = T.challenge(w, 'enclave');
  assert.ok(report.pass, JSON.stringify(report));
  assert.equal(w.s.time, JSON.parse(before).time);
  assert.equal(w.s.cash, JSON.parse(before).cash);
  w.s.research.unlocked.push('autopatch');
  assert.ok(!Automation.planPatch(w).links.some((l) => [l.a, l.b].some((n) => [5, 4].includes(n.uid))));
  for (let i = 0; i < hz; i++) w.step();
  assert.deepEqual(w.s.traces[1].path, route);
  T.configure(w, 1, 'tier', 'direct');
  assert.equal(w.route(1, false), null);
  assert.ok(preflight(w).issues.some((i) => i.key === 'gpu'));
  assert.ok(w.undo());
  assert.deepEqual(w.route(1, false), route);
  w.set(3, 'off', true);
  assert.equal(w.route(1, false), null);
});
test('API workers with no backend do not strand requests while a viable peer exists', () => {
  const w = privateHall();
  const front = add(w, 'cpu', 4, 0, 2);
  T.configure(w, 3, 'api', 'standby');
  assert.ok(w.route(1, false).includes(3));
  w.patch(front, 5);
  assert.ok(w.route(1, false).includes(front));
  T.configure(w, front, 'web', 'exclude');
  assert.equal(w.route(0, false).at(-1), 3);
  T.reset(w);
  assert.equal(w.route(1, false), null);
  w.undo();
  assert.ok(w.route(1, false).includes(front));
});
test('redundancy trial rejects a shared switch and verifies independently wired paths', () => {
  const w = hall();
  assert.equal(T.challenge(w, 'redundant').pass, false);
  add(w, 'switch', 2, 2, 1, 3, 4);
  assert.deepEqual(T.audit(w, 'ai').failures, [4]);
  const result = T.challenge(w, 'redundant');
  assert.equal(result.results.length, 3);
  assert.ok(result.earned);
  w.set('1-2', 'off', true);
  assert.equal(T.challenge(w, 'redundant').pass, false);
});

test('private inference reserves web capacity and keeps renders on their own GPU in rehearsal and live play', () => {
  const Contracts = require('../dist/network/contracts.js');
  const Forecast = require('../dist/network/forecast.js');
  const w = privateHall();
  add(w, 'power', 1, 2);
  const render = add(w, 'gpu', 6, 0, 2);
  T.configure(w, render, 'ai', 'exclude');
  T.configure(w, 4, 'batch', 'exclude');
  for (const uid of [2, 3, '1-2', '2-3']) assert.ok(w.upgrade(uid));
  assert.equal(w.route(1, false).at(-1), 4);
  assert.equal(w.route(1, false, true).at(-1), render);
  w.s.career.rules.energy = true;
  const clients = ['web', 'ai', 'batch'];
  const initial = JSON.stringify(w.s);
  const prediction = Forecast.run(w, clients);
  assert.equal(prediction.error, undefined);
  assert.equal(JSON.stringify(w.s), initial);
  assert.ok(Contracts.start(w, clients));
  for (let t = 0; t < Contracts.duration + Contracts.drainTicks; t++) w.step();
  assert.deepEqual(w.s.career.last.results, prediction.results);
  assert.ok(prediction.paid > 0);
});
test('rehearsal identifies a private GPU unreachable from the direct render pool', () => {
  const Forecast = require('../dist/network/forecast.js');
  const w = privateHall();
  const result = Forecast.run(w, ['batch']);
  assert.equal(result.paid, 0);
  assert.ok(result.cues.some((c) => c.issue.includes('render pool')));
});
