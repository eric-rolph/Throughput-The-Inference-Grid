'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { shows, initial, preview, suggest, limit } = require('../dist/encore/sim.js');

const controls = [];
for (const bond of [false, true])
  for (const cool of [false, true])
    for (const clips of [0, 2, 4]) {
      controls.push({ bond, cool, clips });
    }

function play(show, policy) {
  let state = initial();
  for (const live of show.live) {
    const action = policy(show, state);
    assert.ok(controls.some((v) => Object.keys(v).every((k) => v[k] === action[k])));
    const result = preview(show, state, action);
    assert.ok(!result.made || result.served === live);
    state = result.next;
  }
  return state;
}

// Paths with equal heat and charge have identical future choices. Keep the
// highest score at each such state and one witness plan for that score.
function frontier(show) {
  let states = [{ s: initial(), path: [] }];
  for (const live of show.live) {
    const best = new Map();
    for (const { s, path } of states)
      for (const action of controls) {
        const { next, served } = preview(show, s, action);
        if (served < live) continue;
        const key = next.heat * (limit + 1) + next.charge;
        if (!best.has(key) || next.clips > best.get(key).s.clips)
          best.set(key, { s: next, path: [...path, action] });
      }
    states = [...best.values()];
  }
  return states.sort((a, b) => b.s.clips - a.s.clips);
}

test('fiber, power and heat constrain service independently, with captions first', () => {
  const show = shows[0];
  const state = Object.freeze(initial());
  const full = { bond: true, cool: false, clips: 4 };
  const base = preview(show, state, { ...full, bond: false });
  assert.deepEqual([base.slots, base.served, base.made, base.reason], [6, 4, 2, 'Fiber full']);
  assert.equal(base.next.charge, limit);
  assert.equal(base.draw, 6);
  const boost = preview(show, state, full);
  assert.deepEqual([boost.slots, boost.served, boost.made, boost.reason], [10, 4, 4, '']);
  assert.equal(boost.draw, 10);
  assert.equal(boost.next.charge, 3);
  const dip = { ...state, turn: 4, charge: 2 };
  const short = preview(show, dip, full);
  assert.deepEqual([short.served, short.made, short.next.missed], [6, 0, 1]);
  assert.equal(short.next.charge, 0);
  assert.equal(short.reason, 'Power exhausted');
  const saved = preview(show, { ...dip, charge: 4 }, full);
  assert.deepEqual([saved.served, saved.made, saved.next.missed], [7, 1, 0]);
  assert.equal(saved.draw, 10);
});

test('crossing 80°C affects the next cue and cooling takes a full cue to restore capacity', () => {
  const full = { bond: true, cool: false, clips: 4 };
  const hot = preview(shows[0], { ...initial(), heat: 80 }, full);
  assert.equal(hot.gpu, 10);
  assert.equal(hot.next.heat, 88);
  const cooled = preview(shows[0], hot.next, { ...full, cool: true });
  assert.equal(cooled.gpu, 6);
  assert.equal(cooled.reason, 'GPU throttled');
  assert.equal(cooled.next.heat, 74);
  assert.equal(preview(shows[0], cooled.next, full).gpu, 10);
});

for (const show of shows) {
  test(show.name + ' rewards planning ahead while keeping all captions live', () => {
    assert.deepEqual([show.live.length, show.grid.length, show.labels.length], [8, 8, 8]);
    assert.ok(show.labels.every((label) => label.length < 11));
    const ranked = frontier(show);
    const auto = play(show, suggest);
    const greedy = play(show, () => ({ bond: true, cool: true, clips: 4 }));
    const winners = ranked.filter((path) => path.s.clips >= show.goal);
    assert.equal(ranked[0].s.clips, show.goal + 1);
    assert.ok(winners.length >= 2);
    assert.equal(auto.missed, 0);
    assert.equal(auto.clips, show.goal - 1);
    assert.ok(greedy.missed > 0);
    for (const action of controls) {
      const fixed = play(show, () => action);
      assert.ok(fixed.missed > 0 || fixed.clips < show.goal);
    }
    for (const { s, path } of winners) {
      assert.deepEqual(
        play(show, (_, state) => path[state.turn]),
        s,
      );
      assert.deepEqual(preview(show, s, path[0]).next, s);
      assert.ok(path.some((a) => a.cool) && path.some((a) => !a.bond));
    }
  });
}
