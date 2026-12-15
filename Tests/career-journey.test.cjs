'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Lab, hz, id } = require('../dist/network/sim.js');
const Contracts = require('../dist/network/contracts.js');
const Research = require('../dist/network/research.js');
const Automation = require('../dist/network/automation.js');

test('First light to rank 12 with three clients per shift and no skips, grants or retries', () => {
  const w = new Lab();
  const { career, research } = w.s;
  const [gateway, sw, web, gpu] = w.nodes.map((n) => n.uid);
  const act = (ok) => assert.ok(ok, 'Rank ' + career.rank + ' · ' + w.events.at(-1)?.msg);
  function run(seconds) {
    for (let i = 0; i < seconds * hz; i++) w.step();
  }
  function upgrade(...parts) {
    for (const part of parts) act(w.upgrade(part));
  }
  function install(type, x, y, ...links) {
    act(w.install(type, x, y));
    const uid = w.at(x, y).uid;
    for (const other of links) act(w.patch(uid, other));
    return uid;
  }
  function shift(rank, goal) {
    assert.equal(career.rank, rank);
    assert.equal(career.index, rank);
    const budget = w.s.cash;
    act(Contracts.start(w, ['web', 'ai', 'batch']));
    run((Contracts.duration + Contracts.drainTicks) / hz);
    assert.equal(career.active, null);
    const { name, results, paid, promoted, goal: result } = career.last;
    assert.equal(results.length, 3);
    for (const client of results) {
      assert.ok(client.good * 100 >= client.total * client.sla, name + ' · ' + JSON.stringify(client));
    }
    assert.equal(result?.kind, goal);
    if (goal) assert.ok(result.met, name + ' · ' + result.text);
    assert.ok(promoted, name);
    assert.equal(career.rank, rank + 1);
    assert.equal(w.s.cash, budget + paid);
  }

  act(w.patch(sw, gpu));
  run(6);
  act(w.stay());
  const trunk = id(gateway, sw);
  upgrade(sw, gpu, trunk);
  shift(0);
  const ups = install('power', 0, 2);
  install('cool', 5, 1);
  upgrade(web, gateway, gpu, id(sw, gpu), id(sw, web));
  shift(1);

  // Between contracts the hall keeps serving traffic. Use those samples and
  // the earned milestone chips to build the entire production line.
  act(Research.buy(w, 'capture'));
  install('capture', 0, 0, sw);
  run(7);
  act(Research.buy(w, 'trainer'));
  install('trainer', 1, 0, sw);
  run(12);
  act(Research.buy(w, 'registry'));
  install('registry', 1, 1, sw);
  act(Research.buy(w, 'relay'));
  const spine = install('relay', 2, 2, gateway);
  const uplink = id(spine, gateway);
  upgrade(uplink, ups);
  run(1);
  act(Research.buy(w, 'autopatch'));
  act(Automation.autoPatch(w));
  run(1);
  act(Research.buy(w, 'modules'));
  act(Research.buy(w, 'battery'));
  install('battery', 1, 2);
  run(4);
  act(Research.buy(w, 'governor'));
  act(w.set(web, 'mode', 'auto'));
  run(1);
  act(Research.buy(w, 'reclaim'));
  act(w.set(web, 'mode', 'normal'));
  shift(2);
  act(Research.buy(w, 'cloud'));

  // Put inference on caches. Keep the GPU for the render backlog and use
  // Eco through the grid dip and the net power challenge.
  function cache(row) {
    const uid = install('cache', 4, row, sw, spine);
    upgrade(uid, uid, id(sw, uid), id(spine, uid));
    act(w.set(uid, 'inference', true));
    return uid;
  }
  cache(1);
  upgrade(sw, spine, gateway, web, id(web, spine), id(gpu, spine), uplink, trunk);
  act(w.set(gpu, 'mode', 'eco'));
  shift(3);
  shift(4, 'uplinks');
  act(Research.ship(w));
  shift(5, 'releases');
  shift(6, 'power');

  act(w.expand());
  const secondCache = cache(3);
  act(w.set(gpu, 'mode', 'normal'));
  shift(7, 'rows');
  shift(8, 'heat');
  shift(9, 'edge');
  act(Research.ship(w));
  const replica = install('cpu', 6, 0, sw, spine);
  upgrade(replica, replica, id(replica, sw), id(replica, spine));
  shift(10, 'rows');

  // The final rush outgrows a single surviving switch. Give the second
  // cache and web replica a third path while retaining their original one.
  const backup = install('relay', 3, 1, gateway);
  upgrade(backup, id(gateway, backup), id(gateway, backup));
  for (const uid of [replica, secondCache]) {
    act(w.remove(id(uid, spine)));
    act(w.patch(uid, backup));
    upgrade(id(uid, backup));
  }
  shift(11, 'combined');
  assert.equal(career.won, 36);
  assert.equal(career.shifts, 12);
  assert.equal(research.unlocked.length, 10);
});
