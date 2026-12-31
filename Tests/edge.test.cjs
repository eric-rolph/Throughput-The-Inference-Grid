'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Lab, hz } = require('../dist/network/sim.js');
const Edge = require('../dist/network/edge.js');
const Contracts = require('../dist/network/contracts.js');
const Traffic = require('../dist/network/traffic.js');
const Forecast = require('../dist/network/forecast.js');
const preflight = require('../dist/network/preflight.js');

function run(w, ticks) {
  for (let i = 0; i < ticks; i++) w.step();
}
function hall() {
  const w = new Lab();
  w.patch(2, 4);
  run(w, hz * 6);
  w.stay();
  return w;
}
function secure(w) {
  for (const k of ['web', 'ai']) assert.ok(Edge.configure(w, k, 'inspect'));
  assert.ok(Edge.configure(w, 'cdn', 'metro'));
}
test('edge policies are optional, affordable, persisted and reversible', () => {
  const w = hall(),
    cash = w.s.cash,
    watts = w.watts;
  assert.equal(Edge.active(w), false);
  assert.equal(Edge.configure(w, 'web', 'invalid'), false);
  assert.equal(Edge.configure(w, 'cdn', 'constructor'), false);
  secure(w);
  assert.equal(w.watts, watts + 1);
  assert.equal(w.s.cash, cash - 90);
  assert.ok(Edge.configure(w, 'cdn', 'global'));
  assert.equal(w.s.cash, cash - 220);
  assert.ok(Edge.configure(w, 'cdn', 'off'));
  assert.equal(w.s.cash, cash);
  w.undo();
  assert.equal(w.s.cash, cash - 220);
  assert.deepEqual(Edge.settings(new Lab(w.s)), Edge.settings(w));
  w.undo();
  w.undo();
  w.undo();
  w.undo();
  assert.equal(Edge.active(w), false);
  assert.equal(w.s.cash, cash);
  w.s.cash = 10;
  assert.equal(Edge.configure(w, 'cdn', 'metro'), false);
  assert.equal(w.s.cash, 10);
});
test('cache fills only on successful repeats, expires, and purges in-flight fills', () => {
  const w = hall();
  Edge.configure(w, 'cdn', 'metro');
  w.s.serial = 0;
  w.s.arrivals = [0, 0];
  run(w, 5);
  Edge.invalidate(w);
  run(w, 5);
  assert.equal(Edge.stats(w).expires, 0);
  run(w, 50);
  assert.ok(Edge.stats(w).expires > w.s.time);
  run(w, 30);
  const hits = Edge.stats(w).hits;
  assert.ok(hits > 0);
  assert.ok(w.s.log.some((e) => e.cached && e.edge === 'CDN' && e.latency === 50));
  w.set('2-3', 'off', true);
  run(w, 4 * hz);
  assert.ok(Edge.stats(w).hits > hits);
  run(w, 12 * hz);
  const end = Edge.stats(w).hits;
  run(w, 4 * hz);
  assert.equal(Edge.stats(w).hits, end);
  assert.equal(w.stats().ok[0], 0);
});
test('CDN spillover reaches origin, and deny covers even a warm cache', () => {
  const w = hall();
  Edge.configure(w, 'cdn', 'metro');
  Edge.tick(w);
  Edge.stats(w).expires = w.s.time + 10;
  for (let i = 0; i < 6; i++) assert.equal(Edge.admit(w, { k: 0 }, true), 'CDN');
  assert.equal(Edge.admit(w, { k: 0 }, true), '');
  assert.equal(Edge.admit(w, { k: 1 }, false), '');
  Edge.configure(w, 'web', 'deny');
  assert.equal(Edge.admit(w, { k: 0 }, true), 'Firewall denied');
  assert.equal(Traffic.audit(w, 'web').denied, true);
  assert.ok(preflight(w).issues.some((i) => i.key === 'edge'));
});
test('unwanted jobs consume capacity without counting as customer completions', () => {
  const w = hall();
  Edge.configure(w, 'feed', 'public');
  const clean = new Lab(w.s);
  for (const kind of ['web', 'ai']) Edge.configure(clean, kind, 'inspect');
  run(w, hz * 10);
  run(clean, hz * 10);
  assert.equal(Edge.stats(w).noise, 60);
  assert.equal(Edge.stats(clean).blocked, 60);
  assert.equal(Edge.stats(w).blocked, 0);
  assert.equal(clean.stats().score, 100);
  assert.ok(w.stats().score < clean.stats().score);
  assert.ok(w.stats().sent[0] <= 21);
  assert.ok(w.ingress.load > clean.ingress.load);
  assert.equal(Edge.stats(clean).origin, 60);
});
test('shared inspection limit, hardware upgrade and denied requests affect actual SLAs', () => {
  const w = hall();
  Edge.configure(w, 'ai', 'inspect');
  Edge.tick(w);
  w.reserved = new Map();
  for (let i = 0; i < 21; i++) w.arrive(1);
  assert.equal(Edge.stats(w).overload, 1);
  assert.equal(w.s.traces[1].edge, 'Firewall capacity');
  assert.equal(w.s.traces[1].good, false);
  assert.equal(Edge.capacity(w), 20);
  assert.ok(w.upgrade(1));
  assert.equal(Edge.capacity(w), 40);
  Edge.configure(w, 'ai', 'deny');
  // Allow the original burst to time out before measuring a full denial window.
  run(w, 8 * hz);
  assert.equal(w.stats().ok[1], 0);
  assert.equal(w.stats().sent[1], 10);
  assert.equal(w.stats().score > 0, true);
});
test('public launch uses cold, isolated test traffic and pays once', () => {
  const w = hall();
  assert.equal(Traffic.challenge(w, 'launch').pass, false);
  secure(w);
  const first = Traffic.challenge(w, 'launch');
  assert.ok(first.earned, JSON.stringify(first));
  assert.equal(first.results[0].report.blocked, 48);
  const original = JSON.stringify(w.s);
  assert.equal(Traffic.challenge(w, 'launch').earned, false);
  assert.equal(JSON.stringify(w.s), original);
});
test('public shift forecast matches payout, rewind and mid-shift save, with no cross-shift cache', () => {
  const w = hall();
  w.advance();
  secure(w);
  Edge.configure(w, 'feed', 'public');
  for (const uid of [2, 3, '1-2', '2-3']) assert.ok(w.upgrade(uid));
  const original = JSON.stringify(w.s);
  const f = Forecast.run(w, ['web']);
  assert.equal(JSON.stringify(w.s), original);
  assert.ok(f.publicBonus > 0, JSON.stringify(f));
  assert.equal(f.perimeter.blocked, 288);
  assert.ok(f.perimeter.hits > 0);
  assert.equal(f.paid, f.results[0].pay + Math.floor(f.results[0].pay * 0.15));
  Contracts.start(w, ['web']);
  assert.equal(Edge.configure(w, 'feed', 'normal'), false);
  run(w, 6 * hz + 10);
  assert.ok(Contracts.rewind(w, 0));
  run(w, 8 * hz);
  const saved = new Lab(w.s);
  run(saved, Contracts.duration + Contracts.drainTicks - 8 * hz);
  assert.equal(saved.s.career.last.paid, f.paid);
  assert.deepEqual(saved.s.career.last.perimeter, f.perimeter);
  assert.equal(Edge.stats(saved).hits, 0);
  assert.equal(Edge.stats(saved).expires, 0);
});
test('denied render work cannot earn pay or public bonuses, even with other services protected', () => {
  const w = hall();
  secure(w);
  Edge.configure(w, 'feed', 'public');
  Edge.configure(w, 'batch', 'deny');
  const report = Forecast.run(w, ['batch']);
  assert.equal(report.paid, 0);
  assert.ok(report.cues.some((c) => c.issue.includes('Render')));
  assert.ok(report.perimeter.denied > 0);
});

test('upstream hits bypass the hall, production samples and physical promotion targets', () => {
  const w = hall();
  secure(w);
  w.s.research.unlocked.push('capture');
  assert.ok(w.install('capture', 1, 0));
  assert.ok(w.patch(2, w.at(1, 0).uid));
  w.s.career.level = 4;
  assert.ok(Contracts.start(w, ['web']));
  const a = w.s.career.active;
  Edge.tick(w);
  Edge.stats(w).expires = w.s.time + 100;
  w.s.serial = 0;
  const samples = w.s.research.flow?.samples[0].length ?? 0;
  const jobs = w.s.total;
  w.arrive(0, a.clients[0]);
  assert.equal(w.s.traces[0].edge, 'CDN');
  assert.equal(w.s.total, jobs + 1);
  assert.equal(a.clients[0].good, 1);
  assert.equal(a.samples.jobs, 0);
  assert.equal(w.s.research.flow?.samples[0].length ?? 0, samples);
  assert.equal(w.ingress.queue.length, 0);
});
