'use strict';

// One continuous run. Only the same purchases, edits and simulation steps
// available to a player can change the hall or its research inventory.
const test = require('node:test');
const assert = require('node:assert/strict');
const { Lab, hz, id } = require('../dist/network/sim.js');
const Research = require('../dist/network/research.js');
const Automation = require('../dist/network/automation.js');

test('grow a research lab, sell a release, then retire all GPUs and clear the campaign on edge inference', () => {
  const w = new Lab();
  const r = w.s.research;
  const [gateway, sw, web, gpu] = w.nodes.map((n) => n.uid);

  function action(result) {
    assert.ok(result, w.m[0] + ' · ' + w.events.at(-1)?.msg);
  }
  function install(type, x, y) {
    action(w.install(type, x, y));
    return w.at(x, y).uid;
  }
  function upgrade(...parts) {
    for (const uid of parts) action(w.upgrade(uid));
  }
  function until(goal, check, seconds = 20) {
    for (let i = 0; i < seconds * hz && !check(); i++) w.step();
    if (!check()) {
      assert.fail(
        w.m[0] +
          ' timed out waiting for ' +
          goal +
          ': ' +
          JSON.stringify({
            cash: w.s.cash,
            watts: w.watts,
            capacity: w.capacity,
            chips: r.chips,
            made: r.made,
            stock: r.releases,
            stats: w.stats(),
          }),
      );
    }
  }
  function research(key) {
    const chips = r.chips;
    const available = Research.check(w, key);
    assert.ok(available.ready, key + ' · ' + available.reason);
    action(Research.buy(w, key));
    assert.ok(w.has(key));
    assert.equal(r.chips, chips - Research.tree[key].cost);
  }
  function drill() {
    until('healthy service before outage', () => w.stats().good);
    action(w.test());
    assert.ok(w.outage);
  }
  function win(name) {
    assert.equal(w.m[0], name);
    until('work order completion', () => w.s.ready);
    assert.ok(w.stats().good && w.stats().extra);
    assert.equal(w.s.wins.length, w.s.stage + 1);
    assert.ok(w.s.cash >= 0);
  }

  assert.equal(w.install('capture', 0, 0), false);
  action(w.patch(sw, gpu));
  win('First light');
  assert.equal(r.chips, 2);
  action(w.advance());

  // Reserve bandwidth for datasets leaving the web rack as well as the
  // requests arriving at it. The training branch earns two of its own chips.
  research('capture');
  const ups = install('power', 0, 2);
  upgrade(id(gateway, sw), sw, web, gpu, id(web, sw));
  const recorder = install('capture', 0, 0);
  action(w.patch(sw, recorder));
  assert.equal(Research.check(w, 'trainer').ready, false);
  win('Launch traffic');
  action(w.stay());
  until('four recorded datasets', () => r.awards.includes('trainer'));
  assert.ok(r.data >= 4);
  research('trainer');
  const trainer = install('trainer', 1, 0);
  action(w.patch(sw, trainer));
  until('two trained models', () => r.awards.includes('registry'));
  assert.ok(r.models >= 2 && r.data >= 1);
  research('registry');
  const registry = install('registry', 1, 1);
  action(w.patch(sw, registry));
  until('first release', () => r.releases > 0);
  assert.equal(r.made.models, r.models + 2 * r.made.releases);
  assert.equal(r.made.data, r.data + 3 * r.made.models);
  const cash = w.s.cash;
  const shipped = r.releases;
  action(Research.ship(w));
  assert.equal(w.s.cash, cash + 60 * shipped);
  assert.equal(r.releases, 0);
  assert.equal(Research.ship(w), false);
  assert.equal(w.s.wins.length, 2);

  // An optical spine and automatic backup links must survive a real cut.
  action(w.advance());
  research('relay');
  const spine = install('relay', 2, 2);
  action(w.patch(gateway, spine));
  upgrade(id(gateway, spine));
  until('optical spine milestone', () => r.awards.includes('autopatch'));
  research('autopatch');
  action(Automation.autoPatch(w));
  for (const uid of [web, gpu, recorder, trainer, registry]) {
    assert.ok(w.by(id(spine, uid)));
  }
  drill();
  win('Fiber cut');

  // Store spare energy, let the governor run a cooled rack, and use the
  // recovered heat while both compute services are busy.
  action(w.advance());
  research('battery');
  const flywheel = install('battery', 1, 2);
  install('cool', 6, 1);
  upgrade(id(web, spine));
  until('charged flywheel', () => r.awards.includes('governor'));
  assert.ok(r.energy >= 20);
  research('governor');
  action(w.set(web, 'mode', 'auto'));
  until('cooled rack in Auto', () => r.awards.includes('reclaim'));
  research('reclaim');
  until('power from heat', () => r.recovered > 0);
  // Briefly remove the UPS feed. The busy racks and flywheel together
  // cover the deficit, so service is still at full speed during the cut.
  const charge = r.energy;
  action(w.set(ups, 'off', true));
  assert.ok(w.watts > w.supply + r.recovered);
  assert.equal(w.diagnosis(w.by(flywheel))[0], 'Discharging');
  for (let i = 0; i < hz; i++) {
    w.step();
    assert.equal(w.factor, 1);
  }
  assert.ok(r.energy < charge);
  action(w.set(ups, 'off', false));
  win('Hot aisle');

  action(w.advance());
  research('modules');
  const cache = install('cache', 4, 0);
  action(Automation.autoPatch(w));
  upgrade(gateway, ups, cache, id(sw, cache), id(spine, cache));
  assert.equal(w.set(cache, 'inference', true), false);
  win('Cache rush');
  assert.ok(w.stats().hitRate >= 6);

  // Rehome the current GPU, copy the entire upgraded rack and switch pod,
  // then let Auto patch add paths before the live maintenance drill.
  action(w.advance());
  action(w.remove(id(sw, gpu)));
  action(w.remove(id(spine, gpu)));
  const pod = install('switch', 4, 2);
  action(w.patch(gateway, pod));
  action(w.patch(pod, gpu));
  action(Automation.copy(w, pod));
  const quote = Automation.preview(w, 4, 1);
  assert.equal(quote.error, '');
  const budget = w.s.cash;
  action(Automation.paste(w, 4, 1));
  assert.equal(w.s.cash, budget - quote.cost);
  const clone = w.at(4, 1).uid;
  const replica = w.at(5, 1).uid;
  assert.equal(w.by(replica).type, 'gpu');
  assert.equal(w.by(replica).level, w.by(gpu).level);
  action(Automation.autoPatch(w));
  drill();
  assert.ok([gpu, replica].includes(w.s.trial));
  win('Rolling update');

  // Keep the next two releases for deployment. With the old equipment gone,
  // only the SSD can serve inference or supply fresh results to the trainer.
  action(w.stay());
  until('two releases in stock', () => r.releases >= 2, 30);
  const stock = r.releases;
  research('cloud');
  assert.equal(r.releases, stock - 2);
  assert.equal(r.unlocked.length, 10);
  assert.ok(Object.keys(Research.tree).every((key) => w.has(key)));
  assert.equal(r.awards.length, 6);
  assert.equal(new Set(r.awards).size, r.awards.length);
  action(w.set(cache, 'inference', true));
  for (const uid of [gpu, replica, pod, clone]) action(w.remove(uid));
  assert.ok(w.nodes.every((n) => n.type !== 'gpu'));

  action(w.advance());
  action(w.expand());
  win('Power ceiling');
  assert.ok(w.watts <= 29);
  assert.equal(w.by(web).clock, 'eco');
  assert.ok(w.s.traces[1].good);
  assert.equal(w.s.traces[1].path.at(-1), cache);
  const models = r.made.models;
  action(w.advance());
  upgrade(cache, sw, spine, id(sw, cache), id(spine, cache), id(gateway, sw), id(gateway, spine));
  drill();
  win('Final cutover');
  assert.equal(w.s.wins.length, 8);
  assert.ok(w.s.traces[1].good);
  assert.equal(w.s.traces[1].path.at(-1), cache);
  assert.ok(r.made.models > models);
  action(w.stay());
  const releases = r.made.releases;
  until('a fresh release from cache inference', () => r.made.releases > releases);
  assert.equal(r.made.releases, shipped + 2 + r.releases);
  assert.equal(r.made.data, r.data + 3 * r.made.models);
  assert.equal(r.made.models, r.models + 2 * r.made.releases);
  action(Research.ship(w));
  assert.equal(r.income, (r.made.releases - 2) * 60);

  // The first on-call restart should target a serving cache when the hall
  // has no GPUs. Its peer must take over both inference and web hits.
  action(w.advance());
  const backup = install('cache', 4, 1);
  action(w.set(backup, 'inference', true));
  action(Automation.autoPatch(w));
  upgrade(backup, backup, id(sw, backup), id(spine, backup));
  drill();
  assert.ok([cache, backup].includes(w.s.trial));
  const survivor = w.s.trial === cache ? backup : cache;
  win('On call 1');
  assert.ok(w.nodes.every((n) => n.type !== 'gpu'));
  assert.ok(w.stats().hitRate > 0);
  assert.ok(w.s.traces[1].good);
  assert.equal(w.s.traces[1].path.at(-1), survivor);
});
