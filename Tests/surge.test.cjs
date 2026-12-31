'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Lab, hz } = require('../dist/network/sim.js');
const S = require('../dist/network/surge.js');
const preflight = require('../dist/network/preflight.js');
function step(w, ticks) {
  for (let i = 0; i < ticks; i++) w.step();
}
function finish(w) {
  assert.ok(S.start(w));
  step(w, 16 * hz);
  return w.s.surge;
}

test('build is untimed, no campaign rewards, a pending draft can only be spent once', () => {
  const w = S.create();
  step(w, 100);
  assert.equal(w.s.time, 0);
  const r = finish(w);
  assert.equal(r.state, 'draft');
  assert.equal(r.score, 1700);
  assert.equal(w.s.research.chips, 0);
  assert.equal(w.s.wins.length, 0);
  step(w, 100);
  assert.equal(w.s.time, 320);
  assert.equal(S.next(w, 'grid'), false);
  assert.equal(S.next(w, 'bank'), true);
  assert.equal(S.next(w, 'bank'), false);
  assert.equal(w.s.cash, 1110);
  assert.equal(w.undo(), false);
});

test('a missing AI route fails independently, consumes a fuse on retry, then ends', () => {
  const w = S.create();
  w.remove('2-4');
  const r = finish(w);
  assert.deepEqual(r.ok, [60, 0]);
  assert.equal(r.state, 'retry');
  assert.equal(r.score, 0);
  assert.ok(S.next(w, 'retry'));
  assert.equal(w.by('2-4'), undefined);
  finish(w);
  assert.equal(r.state, 'lost');
  assert.equal(S.next(w, 'retry'), false);
});

test('mid-wave save preserves overdrive, queue timing and score', () => {
  const w = S.create('2026-12-30');
  assert.equal(S.fire(w), false);
  S.start(w);
  step(w, 113);
  assert.ok(S.fire(w));
  assert.equal(w.rate(w.by('1-2')), 12.8);
  step(w, 21);
  const copy = new Lab(w.s);
  assert.equal(S.fire(copy), false);
  step(w, 186);
  step(copy, 186);
  assert.deepEqual(w.s.surge, copy.s.surge);
  assert.equal(copy.s.surge.score, 1600);
  assert.equal(copy.rate(copy.by('1-2')), 8);
  assert.equal(copy.s.surge.day, '2026-12-30');
});

test('dry runs simulate queues and leave the live state, undo stack and events intact', () => {
  const w = new Lab();
  w.patch(2, 4);
  step(w, 200);
  assert.ok(w.stay());
  const snapshot = JSON.stringify([w.s, w.edits, w.events, w.pulses]);
  const result = preflight(w);
  assert.equal(result.name, 'Launch traffic');
  assert.equal(result.pass, false);
  assert.ok(result.issues.some((i) => i.key === '1-2'));
  assert.equal(JSON.stringify([w.s, w.edits, w.events, w.pulses]), snapshot);
  const run = S.create();
  const preview = preflight(run);
  const actual = finish(run);
  assert.deepEqual(preview.ok, actual.ok);
  assert.deepEqual(preview.sent, actual.sent);
});

test('a budgeted route can clear all six waves and each daily traffic variant', () => {
  for (const day of ['', ...Array.from({ length: 6 }, (_, i) => '2026-12-' + (10 + i))]) {
    const w = S.create(day);
    const perks = ['fiber', 'grid', 'clock', 'fabric', 'bank'];
    const orders = [
      [],
      ['1-2', 2, 3, 4],
      [1, '2-3', '2-4', 4],
      ['cool', 2, 'power'],
      [3, '1-2'],
      ['2-3', '2-4'],
    ];
    for (const [i, parts] of orders.entries()) {
      if (i) assert.ok(S.next(w, perks[i - 1]));
      for (const uid of parts) {
        if (uid === 'cool') assert.ok(w.install('cool', 4, 1));
        else if (uid === 'power') assert.ok(w.install('power', 6, 1));
        else assert.ok(w.upgrade(uid));
      }
      const r = w.s.surge;
      assert.ok(S.start(w));
      step(w, 5 * hz);
      if (i > 0) assert.ok(S.fire(w));
      step(w, 11 * hz);
      assert.equal(
        r.state,
        i === 5 ? 'won' : 'draft',
        day + ' wave ' + (i + 1) + ' ' + r.ok + ' / ' + r.sent,
      );
    }
    assert.equal(w.s.surge.cleared, 6);
  }
});
