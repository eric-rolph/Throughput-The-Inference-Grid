'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Lab, hz } = require('../dist/network/sim.js');
const { makeIncident, incidentMission } = require('../dist/network/incident.js');

function run(w, seconds) {
  for (let i = 0; i < seconds * hz; i++) w.step();
}
const device = (w, name) => w.nodes.find((n) => n.name === name).uid;
const enable = (name) => (w) => w.set(device(w, name), 'off', false);
const normal = (name) => (w) => w.set(device(w, name), 'mode', 'normal');

// Each repair corresponds to a patch or a setting in the inspector. The
// solver only uses machine labels the operator can see in the room.
const repairs = [
  [(w) => w.patch(device(w, 'GW-01'), device(w, 'SW-02')), enable('GPU-01')],
  [(w) => w.set(device(w, 'GW-01'), 'dispatch', 'least'), normal('GPU-02')],
  [enable('UPS-01'), enable('SSD-01'), normal('GPU-01')],
];

for (const [round, fixes] of repairs.entries()) {
  const mission = incidentMission(round);
  test(mission[0] + ' opens under live load with no warmup credit or salvage value', () => {
    const w = makeIncident(round);
    assert.deepEqual(w.m, mission);
    assert.equal(w.s.incident, round);
    assert.equal(w.s.stage, 1);
    assert.equal(w.target, 97);
    assert.equal(w.s.time, w.s.incidentStart);
    assert.equal(w.s.drops + w.s.total, 0);
    assert.ok(w.stats().bad > 0);
    assert.ok(w.pulses.length && w.s.history.length);
    assert.equal(w.events.length + w.edits.length, 0);
    assert.equal(w.s.cash, 0);
    assert.ok(w.all.every((part) => part.paid === 0));
    assert.equal(w.upgrade(w.ingress.uid), false);
    assert.equal(w.expand(), false);
    assert.ok(w.remove(device(w, 'SW-01')));
    assert.equal(w.s.cash, 0);
    assert.ok(w.undo());
    assert.equal(w.s.cash, 0);
  });

  test(mission[0] + ' stays broken while idle or with an incomplete repair', () => {
    const initial = makeIncident(round);
    // Cover every strict subset, including taking no action at all.
    for (let mask = 0; mask < (1 << fixes.length) - 1; mask++) {
      const w = new Lab(initial.s);
      for (const [i, fix] of fixes.entries()) {
        if (mask & (1 << i)) assert.ok(fix(w));
      }
      run(w, 30);
      assert.equal(w.s.ready, false, 'unexpected win with repair mask ' + mask);
      assert.equal(w.s.wins.length, 0);
      assert.equal(w.stats().good, false);
    }
  });

  test(mission[0] + ' survives a mid-repair reload and recovers both services for free', () => {
    let w = makeIncident(round);
    const start = w.s.incidentStart;
    run(w, 30);
    assert.ok(fixes[0](w));
    run(w, 2);
    w = new Lab(JSON.parse(JSON.stringify(w.s)));
    assert.deepEqual(w.m, mission);
    assert.equal(w.s.incidentStart, start);
    for (const fix of fixes.slice(1)) assert.ok(fix(w));
    const repaired = w.s.time;
    run(w, 20);
    assert.ok(w.s.ready);
    assert.ok(w.s.time - repaired >= hz * 5);
    assert.equal(w.s.wins.length, 1);
    assert.equal(w.s.cash, 0);
    assert.equal(w.factor, 1);
    const { good, ok, sent } = w.stats();
    assert.ok(good);
    for (const k of [0, 1]) {
      assert.ok(sent[k] > 0);
      assert.ok(ok[k] / sent[k] >= 0.97);
    }
    assert.equal(w.advance(), false);
  });
}
