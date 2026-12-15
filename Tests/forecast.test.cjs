'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Lab, hz, id } = require('../dist/network/sim.js');
const Research = require('../dist/network/research.js');
const Contracts = require('../dist/network/contracts.js');
const Forecast = require('../dist/network/forecast.js');

const all = Object.freeze(['web', 'ai', 'batch']);

function hall() {
  const w = new Lab();
  assert.ok(w.patch(2, 4));
  for (let i = 0; i < 10 * hz && !w.s.ready; i++) w.step();
  assert.equal(w.s.wins.length, 1);
  return w;
}

function rehearse(w, selection) {
  // Check the whole live Lab, including queues, edits, events and checkpoints.
  const before = structuredClone({ ...w });
  const prediction = Forecast.run(w, selection);
  assert.deepEqual({ ...w }, before);
  return prediction;
}

// Play the same shift on the live hall after checking isolation. In particular,
// accounting for late jobs must agree with the *originating* cue at settlement.
function compare(w, selection) {
  const forecast = rehearse(w, selection);
  assert.equal(forecast.error, undefined);
  assert.equal(forecast.cues.length, 8);
  assert.ok(Contracts.start(w, selection));
  const readings = Array.from({ length: 8 }, () => ({ power: 0, capacity: Infinity, peak: 0 }));
  for (let tick = 0; tick < Contracts.duration + Contracts.drainTicks; tick++) {
    w.step();
    if (tick >= Contracts.duration) continue;
    const reading = readings[Math.floor(tick / Contracts.cueTicks)];
    reading.power = Math.max(reading.power, w.watts);
    reading.capacity = Math.min(reading.capacity, w.capacity);
    reading.peak = Math.max(reading.peak, w.stats().peak);
  }
  const { last } = w.s.career;
  assert.deepEqual(forecast.results, last.results);
  assert.equal(forecast.paid, last.paid);
  assert.equal(forecast.spent, last.spent);
  for (const [i, cue] of forecast.cues.entries()) {
    const { issue, missed, ...metrics } = cue;
    assert.equal(typeof issue, 'string');
    assert.equal(missed, last.timeline[i].missed);
    assert.deepEqual(metrics, readings[i]);
  }
  return forecast;
}

test('rehearsal rejects locked, malformed and already running bookings without touching the hall', () => {
  assert.ok(rehearse(new Lab(), ['web']).error);
  const w = hall();
  for (const selection of [undefined, [], ['bad'], ['web', 'web']]) {
    assert.ok(rehearse(w, selection).error);
  }
  assert.ok(Contracts.start(w, all));
  for (let i = 0; i < Contracts.cueTicks + 5; i++) w.step();
  assert.ok(w.checkpoints[1]);
  assert.ok(rehearse(w, ['ai']).error);
});

test('a healthy shift is repeatable, never advances the live board and stops after just one payout', () => {
  const w = hall();
  assert.ok(w.install('cool', 4, 1));
  w.s.career.rules.repeat = true;
  const forecast = rehearse(w, ['web']);
  assert.ok(forecast.cues.every((c) => !c.issue && !c.missed));
  assert.ok(forecast.paid > 0);
  assert.deepEqual(compare(w, ['web']), forecast);
  assert.equal(w.s.career.shifts, 1);
  assert.ok(w.s.career.active, 'only the real auto-booking should start another shift');
});

test('nested research traffic, policy purchases and final prices survive a dry run unchanged', () => {
  const w = hall();
  assert.ok(w.advance());
  assert.ok(Research.buy(w, 'capture'));
  assert.ok(w.install('capture', 0, 0));
  assert.ok(w.patch(2, w.at(0, 0).uid));
  for (let i = 0; i < 10 * hz && !w.s.research.flow?.serial; i++) w.step();
  assert.ok(w.all.some((n) => n.queue.some((p) => p.production)));
  assert.ok(w.install('gpu', 4, 2));
  assert.ok(w.watts > w.capacity);
  Object.assign(w.s.career.rules, { scale: true, reserve: 100, protect: false });
  w.s.career.program[2] = 'burst';
  const forecast = compare(w, all);
  assert.ok(forecast.spent > 0);
});

test('the grid dip pinpoints a real power deficit and names the rack to throttle', () => {
  const w = hall();
  assert.ok(w.set(4, 'mode', 'boost'));
  assert.ok(w.install('power', 0, 2));
  const { event } = Contracts.board(w);
  const { cues } = compare(w, ['ai']);
  for (const [i, cue] of cues.entries()) {
    if (i >= event.start && i < event.end) {
      assert.ok(cue.capacity < cue.power);
      assert.match(cue.issue, /GPU-01.*kW/);
    } else assert.ok(cue.capacity >= cue.power);
  }
});

test('a disconnected GPU identifies the missing route even for unscheduled batch work', () => {
  const w = hall();
  assert.ok(w.remove(id(2, 4)));
  const live = rehearse(w, ['ai']);
  assert.ok(live.cues.every((c) => c.missed > 0 && /GPU-01/.test(c.issue)));
  const deferred = compare(w, ['batch']);
  assert.equal(deferred.paid, 0);
  assert.ok(deferred.cues.some((c) => /GPU-01/.test(c.issue)));
  assert.ok(deferred.cues.every((c) => !c.missed));
});

test('cooling relieves heat but an unprotected burst exposes the congested uplink', () => {
  const w = hall();
  const hot = rehearse(w, all);
  assert.ok(hot.cues.some((c) => c.peak >= 83 && /Cool GPU-01/.test(c.issue)));
  assert.ok(w.install('cool', 4, 1));
  w.s.career.program.fill('burst');
  w.s.career.rules.protect = false;
  const rush = compare(w, all);
  assert.ok(rush.cues.every((c) => c.peak < 83));
  assert.ok(rush.cues.some((c) => /GW-01.*SW-01.*queued/.test(c.issue)));
  assert.ok(w.s.career.last.timeline.some((c) => c.failed > 0));
  const live = rush.results.filter((r) => r.kind !== 'batch');
  assert.equal(
    rush.cues.reduce((sum, c) => sum + c.missed, 0),
    live.reduce((sum, r) => sum + r.total - r.good, 0),
  );
});
