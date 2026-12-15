'use strict';

// Each incident uses the normal rolling service objective. The floor has no
// purchasing budget, so the operator has to recover the installed equipment.
function incidentMission(round = 0) {
  switch (round) {
    case 0:
      return [
        'Dark fiber',
        10,
        7,
        0,
        'AI traffic has stopped. The lower bank has gone dark.',
        'Patch GW-01 to SW-02 in row C. Then check the power switch on GPU-01 in row A.',
      ];
    case 1:
      return [
        'Stuck on primary',
        13,
        7,
        0,
        'The first bank is swamped while its replicas sit idle.',
        'Set GW-01 to Least delay. GPU-02 is still draining after maintenance. Return it to Normal.',
      ];
    case 2:
      return [
        'Power trip',
        14,
        7,
        0,
        'Restore backup power and web capacity within the power budget.',
        'Enable UPS-01 and SSD-01. Both AI racks are in Boost. Return at least one to Normal to fit the 30 kW supply.',
      ];
    default:
      throw new RangeError('Unknown fault hunt incident');
  }
}

function makeIncident(round = 0) {
  const { Lab, hz, id } = typeof module !== 'undefined' && module.exports ? require('./sim.js') : Network;
  const w = new Lab();
  const s = w.s;
  const [gateway, top, web, gpu] = w.nodes;
  // One switch per aisle. Each feeds a web rack and an AI rack. A shared
  // cache at the center takes repeat traffic off the two web queues.
  Object.assign(s, { incident: round, stage: 1, cash: 5000 });
  top.y = 0;
  web.x = 4;
  Object.assign(gpu, { x: 6, y: 0 });
  const add = (type, x, y) => {
    if (!w.install(type, x, y)) throw Error('Invalid incident layout');
    return w.at(x, y);
  };
  const bottom = add('switch', 2, 2);
  const replica = add('cpu', 4, 2);
  const spare = add('gpu', 6, 2);
  const cache = add('cache', 3, 1);
  const ups = add('power', 0, 2);
  add('cool', 5, 1);
  const join = (a, b) => {
    if (!w.patch(a.uid, b.uid)) throw Error('Invalid incident link');
  };
  // The starting hall already has GW-01 → SW-01 → WEB-01.
  join(top, gpu);
  join(top, cache);
  join(bottom, replica);
  join(bottom, spare);
  join(gateway, bottom);
  for (const uid of [gateway.uid, top.uid, bottom.uid, id(gateway.uid, top.uid), id(gateway.uid, bottom.uid)]) {
    if (!w.upgrade(uid)) throw Error('Invalid incident upgrade');
  }

  if (round === 0) {
    w.remove(id(gateway.uid, bottom.uid));
    w.set(gpu.uid, 'off', true);
  } else if (round === 1) {
    w.set(gateway.uid, 'dispatch', 'primary');
    w.set(spare.uid, 'mode', 'drain');
  } else {
    w.set(ups.uid, 'off', true);
    w.set(cache.uid, 'off', true);
    w.set(gpu.uid, 'mode', 'boost');
    w.set(spare.uid, 'mode', 'boost');
  }

  // Preserve five seconds of measurements and live packets. Exclude the
  // operator-independent warmup from the stopwatch and lifetime counters.
  for (const part of w.all) part.paid = 0;
  s.cash = 0;
  for (let tick = 0; tick < 12 * hz; tick++) w.step();
  Object.assign(s, { incidentStart: s.time, total: 0, drops: 0, best: 0 });
  w.edits.length = 0;
  w.events.length = 0;
  return w;
}

if (typeof module !== 'undefined') module.exports = { makeIncident, incidentMission };
