'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Lab, hz, id } = require('../dist/network/sim.js');
const Research = require('../dist/network/research.js');
const Contracts = require('../dist/network/contracts.js');

const all = ['web', 'ai', 'batch'];
const live = ['web', 'ai'];
const shift = Contracts.duration + Contracts.drainTicks;
const cue = Contracts.cueTicks;
const save = (w) => JSON.parse(JSON.stringify(w.s));

function run(w, ticks) {
  for (let i = 0; i < ticks; i++) w.step();
}

function hall() {
  const w = new Lab();
  assert.ok(w.patch(2, 4));
  for (let t = 0; t < 10 * hz && !w.s.ready; t++) w.step();
  assert.equal(w.s.ready, true);
  assert.equal(w.s.wins.length, 1);
  return w;
}

test('First light gates bookings and work orders resume only after leaving the hall', () => {
  const fresh = new Lab();
  assert.ok(Contracts.eligible(fresh));
  assert.equal(Contracts.prepare(fresh), false);
  assert.equal(Contracts.start(fresh, live), false);
  assert.equal(Contracts.skip(fresh), false);

  const w = hall();
  assert.equal(Contracts.eligible(w), '');
  const before = save(w);
  for (const invalid of [null, [], 'web', ['web', 'web'], ['invalid']]) {
    assert.equal(Contracts.start(w, invalid), false);
    assert.deepEqual(save(w), before);
  }
  assert.ok(Contracts.prepare(w));
  assert.ok(w.s.career.engaged);
  assert.equal(w.advance(), false);
  assert.ok(Contracts.start(w, ['web']));
  assert.equal(Contracts.start(w, live), false);
  assert.equal(Contracts.leave(w), false);
  assert.equal(Contracts.skip(w), false);
  run(w, shift);
  assert.equal(w.s.career.shifts, 1);
  assert.equal(w.s.career.rank, 1);
  assert.equal(w.s.wins.length, 1);
  assert.equal(w.advance(), false);
  assert.ok(Contracts.leave(w));
  assert.equal(Contracts.leave(w), false);
  assert.ok(w.advance());
  assert.equal(w.s.stage, 1);
});

test('three clients share the live floor, drain, then settle once with a 20% bonus and four chips', () => {
  const w = hall();
  const { cash, career, research } = w.s;
  const chips = research.chips;
  assert.equal(cue, 6 * hz);
  assert.equal(shift, 50 * hz);
  assert.ok(Contracts.start(w, all));
  const { clients, board } = career.active;
  for (const uid of [id(1, 2), 2, 4]) assert.ok(w.upgrade(uid));
  const spent = cash - w.s.cash;
  run(w, 8 * cue);
  for (const client of clients) {
    assert.equal(client.total, 6 * client.rates.reduce((sum, n) => sum + n, 0));
    assert.equal(client.issued, client.total);
  }
  run(w, 2 * hz - 1);
  assert.equal(career.last, null);
  assert.equal(w.s.cash, cash - spent);
  assert.equal(research.chips, chips);
  w.step();

  const { last } = career;
  const base = board.offers.reduce((sum, o) => sum + o.pay, 0);
  assert.equal(last.perfect, true);
  assert.deepEqual(
    last.results.map((r) => r.kind),
    all,
  );
  for (const r of last.results) {
    assert.equal(r.good, r.total);
    assert.equal(r.earned, r.pay);
  }
  assert.equal(last.bonus, Math.floor(base * 0.2));
  assert.equal(last.paid, base + last.bonus);
  assert.equal(last.spent, spent);
  assert.equal(research.chips, chips + 4);
  assert.equal(career.won, 3);
  assert.equal(career.earnings, last.paid);
  assert.equal(career.active, null);
  assert.equal(Contracts.rewind(w, 0), false);
  assert.equal(w.undo(), false);
  run(w, shift);
  assert.equal(w.s.cash, cash - spent + last.paid);
  assert.equal(career.shifts, 1);
});

test('held batch clips still count against SLA and a partial win pays only the live client', () => {
  const w = hall();
  const c = w.s.career;
  c.program.fill('hold');
  assert.ok(Contracts.start(w, ['batch', 'web']));
  const [web, batch] = c.active.clients;
  assert.deepEqual(
    c.active.loads,
    web.rates.map((n, i) => [n, 0, batch.rates[i]]),
  );
  run(w, shift);
  assert.equal(batch.sent, 0);
  assert.ok(batch.total > 0);
  assert.deepEqual(
    c.last.results.map((r) => r.won),
    [true, false],
  );
  assert.equal(c.last.bonus, 0);
  assert.equal(c.last.paid, web.pay);
  assert.equal(c.last.chips, 1);
  assert.equal(c.rank, 0);
  assert.equal(Contracts.score({ ...web, good: 95, total: 100, sla: 95 }).won, true);
  assert.equal(Contracts.score({ ...web, good: 949, total: 1000, sla: 95 }).won, false);
});

test('repeat books the next board after a perfect double, then stops on a broken route', () => {
  const w = hall();
  const c = w.s.career;
  c.rules.repeat = true;
  assert.ok(Contracts.start(w, live));
  run(w, shift);
  const first = c.last;
  assert.equal(first.bonus, Math.floor(first.results.reduce((sum, r) => sum + r.pay, 0) * 0.1));
  assert.ok(first.bonus > 0);
  assert.equal(c.streak, 1);
  assert.equal(c.index, 1);
  assert.equal(c.active.elapsed, 0);
  assert.deepEqual(
    c.active.clients.map((o) => o.kind),
    live,
  );
  assert.ok(w.remove(id(2, 4)));
  run(w, shift);
  assert.equal(c.active, null);
  assert.equal(c.rules.repeat, false);
  assert.equal(c.streak, 0);
  assert.equal(c.shifts, 2);
  assert.equal(c.last.results.find((o) => o.kind === 'ai').good, 0);
  assert.equal(c.earnings, first.paid + c.last.paid);
});

test('rewinding restores the lab, credits, research, charge and queues together without duplicate refunds', () => {
  const w = hall();
  assert.ok(w.advance());
  assert.ok(Contracts.start(w, all));
  run(w, cue);
  const control = new Lab(save(w));
  for (const invalid of [-1, 0.5, 1]) assert.equal(Contracts.rewind(w, invalid), false);
  for (let i = 0; i < 2; i++) {
    w.step();
    assert.ok(Research.buy(w, 'battery'));
    assert.ok(w.expand());
    assert.ok(w.install('power', 0, 3));
    assert.ok(w.install('battery', 1, 3));
    run(w, cue + 5);
    assert.ok(w.s.research.energy > 0);
    assert.ok(w.s.cash < control.s.cash);
    assert.ok(Contracts.rewind(w, 1));
    assert.equal(Contracts.rewind(w, 2), false);
    assert.equal(w.undo(), false);
    assert.equal(w.s.cash, control.s.cash);
    assert.equal(w.s.rows, control.s.rows);
    assert.deepEqual(w.s.research, control.s.research);
    assert.equal(w.s.career.active.elapsed, cue);
  }
  run(w, shift - cue);
  run(control, shift - cue);
  assert.deepEqual(save(w), save(control));
});

test('a grid dip starts and ends at cue boundaries and survives a save with traffic in flight', () => {
  const w = hall();
  const { event } = Contracts.board(w);
  assert.equal(event.kind, 'power');
  assert.ok(Contracts.start(w, all));
  assert.ok(w.install('power', 0, 0));
  const supply = w.supply;
  assert.ok(supply > event.value);
  run(w, event.start * cue);
  assert.equal(w.supply, supply);
  w.step();
  assert.equal(w.supply, event.value);
  assert.ok(w.all.some((n) => n.queue.some((p) => p.client)));
  const loaded = new Lab(save(w));
  assert.equal(loaded.supply, event.value);
  assert.equal(Contracts.rewind(loaded, 0), false);
  for (const lab of [w, loaded]) {
    run(lab, (event.end - event.start) * cue - 1);
    assert.equal(lab.supply, event.value);
    lab.step();
    assert.equal(lab.supply, supply);
    assert.ok(lab.checkpoints[event.end]);
    run(lab, shift - event.end * cue - 1);
    assert.equal(lab.s.career.shifts, 1);
  }
  assert.deepEqual(save(loaded), save(w));
});

function perfect(w, selection) {
  assert.ok(Contracts.start(w, selection));
  run(w, shift);
  assert.equal(w.s.career.last.perfect, true);
  return w.s.career.last;
}

function openRow(w, name, cost) {
  const { cash, rows } = w.s;
  assert.deepEqual(w.expansion, { name, cost });
  assert.ok(w.expand());
  assert.equal(w.s.rows, rows + 1);
  assert.equal(w.s.cash, cash - cost);
  assert.equal(w.expansion, null);
}

// Grow the first work order's actual network. Avoid injected credits, score or unlocks.
function promotedHall() {
  const w = hall();
  assert.ok(w.advance());
  assert.ok(w.install('power', 0, 0));
  assert.ok(w.install('cool', 4, 1));
  openRow(w, 'D', 250);
  for (const uid of [id(1, 2), 2, 3, 4, id(2, 3), 1]) assert.ok(w.upgrade(uid));
  perfect(w, live);
  for (const uid of [id(2, 4), id(1, 2), 2, 3]) assert.ok(w.upgrade(uid));
  perfect(w, live);
  assert.ok(w.upgrade(4));
  return w;
}

test('client wins open rows E and F, while promotion requires a large enough booking', () => {
  assert.deepEqual([0, 1, 2, 6, 7, 12].map(Contracts.required), [1, 1, 2, 2, 3, 3]);
  const w = promotedHall();
  const c = w.s.career;
  assert.equal(c.rank, 2);
  assert.equal(c.won, 4);
  assert.equal(w.expand(), false);
  assert.equal(perfect(w, ['web']).permit, 'E');
  assert.equal(c.rank, 2);
  assert.equal(c.won, 5);
  openRow(w, 'E', 500);
  for (let won = 6; won <= 12; won++) {
    assert.equal(w.expansion, null);
    const result = perfect(w, ['web']);
    assert.equal(c.won, won);
    assert.equal(result.permit, won === 12 ? 'F' : null);
  }
  openRow(w, 'F', 750);
  assert.equal(w.expand(), false);
  assert.ok(w.install('cpu', 0, 5));
  assert.equal(c.history.length, 6);
  assert.ok(perfect(w, live).promoted);
  assert.equal(c.rank, 3);
});

test('a fiber outage can be replayed and aborted, keeping the build and voiding the unsettled payout', () => {
  const w = promotedHall();
  perfect(w, ['web']);
  perfect(w, live);
  perfect(w, live);
  assert.equal(w.s.career.rank, 4);
  for (let skipped = 0; skipped < 64 && Contracts.board(w).event.kind !== 'link'; skipped++) {
    assert.ok(Contracts.skip(w));
  }
  const { event } = Contracts.board(w);
  assert.equal(event.kind, 'link');
  const { index, last, earnings, won, shifts } = w.s.career;
  w.s.career.rules.repeat = true;
  assert.ok(Contracts.start(w, ['web']));
  assert.ok(w.install('power', 0, 2));
  const { cash } = w.s;
  run(w, event.start * cue);
  assert.equal(w.outage, false);
  w.step();
  assert.equal(w.s.trial, id(1, 2));
  assert.equal(w.connected.has(3), false);
  run(w, (event.end - event.start) * cue - 1);
  assert.equal(w.outage, true);
  assert.ok(w.s.career.active.timeline[event.start].missed > 0);
  w.step();
  assert.equal(w.outage, false);
  assert.ok(w.connected.has(3));
  assert.ok(Contracts.rewind(w, event.start));
  assert.equal(w.s.trial, id(1, 2));
  assert.ok(Contracts.abort(w));
  const c = w.s.career;
  assert.equal(c.active, null);
  assert.equal(c.rules.repeat, false);
  assert.equal(c.streak, 0);
  assert.equal(w.outage, false);
  assert.ok(w.connected.has(3));
  assert.equal(w.at(0, 2).type, 'power');
  assert.equal(w.s.cash, cash);
  assert.deepEqual([c.index, c.last, c.earnings, c.won, c.shifts], [index, last, earnings, won, shifts]);
  assert.equal(Contracts.abort(w), false);
  assert.equal(Contracts.rewind(w, 0), false);
  assert.ok(Contracts.skip(w));
  assert.equal(c.index, index + 1);
});

test('existing saves carry the installed floor and research into the new career', () => {
  const source = hall();
  const legacy = save(source);
  delete legacy.career;
  const imported = new Lab(legacy);
  assert.equal(imported.s.research.chips, 2);
  assert.equal(imported.s.cash, source.s.cash);
  assert.deepEqual(imported.links, source.links);
  assert.equal(imported.s.career.active, null);
  assert.equal(imported.s.career.rules.scale, false);
  assert.equal(imported.s.career.rules.expand, false);
  assert.ok(perfect(imported, ['web']).promoted);
});

test('projects enforce costs, research, prerequisites and one-time installation across reloads', () => {
  const w = hall(),
    r = w.s.research,
    c = w.s.career;
  w.stay();
  assert.equal(Contracts.invest(w, 'backbone'), false);
  c.won = 20;
  w.s.cash = 20000;
  r.chips = 20;
  assert.equal(Contracts.invest(w, 'backbone'), false);
  r.unlocked.push('relay', 'autopatch', 'modules', 'reclaim', 'cloud', 'trainer');
  assert.equal(Contracts.invest(w, 'provision'), false);
  assert.equal(Contracts.invest(w, 'foundry'), false);
  assert.ok(w.install('relay', 1, 0));
  const relay = w.at(1, 0);
  assert.ok(w.patch(1, relay.uid));
  const fiber = w.by(id(1, relay.uid));
  assert.ok(w.install('power', 0, 0));
  assert.ok(w.install('cool', 4, 1));
  assert.ok(w.install('trainer', 3, 1));
  const trainer = w.at(3, 1);
  assert.ok(w.set(4, 'mode', 'eco'));
  const before = w.s.cash;
  assert.equal(w.ports(w.ingress), 2);
  assert.equal(w.rate(fiber), 8);
  assert.ok(Contracts.invest(w, 'backbone'));
  assert.equal(w.undo(), false);
  assert.equal(Contracts.invest(w, 'backbone'), false);
  assert.equal(w.ports(w.ingress), 4);
  assert.equal(w.rate(fiber), 10);
  assert.ok(w.rate(w.by(4)) < 4);
  assert.equal(w.rate(trainer), 4);
  assert.ok(Contracts.invest(w, 'liquid'));
  assert.ok(Contracts.invest(w, 'provision'));
  assert.ok(Contracts.invest(w, 'foundry'));
  assert.equal(w.rate(w.by(4)), 4);
  assert.equal(w.rate(trainer), 8);
  assert.equal(r.chips, 0);
  assert.equal(w.s.cash, before - 11800);
  assert.ok(w.set(w.at(4, 1).uid, 'off', true));
  const next = new Lab(save(w));
  assert.equal(next.rate(next.by(trainer.uid)), 4);
  assert.equal(next.rate(next.by(4)), 3.12);
  assert.deepEqual(next.s.career.projects, c.projects);
  assert.equal(next.ports(next.ingress), 4);
});

test('a missed engineering target pays clients but pauses auto-booking and promotion', () => {
  const w = promotedHall(),
    c = w.s.career;
  c.level = c.rank = 4;
  c.rules.repeat = true;
  for (let i = 0; i < 40 && Contracts.board(w).event.kind !== 'heat'; i++) Contracts.skip(w);
  assert.ok(Contracts.start(w, live));
  run(w, shift);
  assert.equal(c.active, null);
  assert.equal(c.last.goal.kind, 'uplinks');
  assert.equal(c.last.goal.met, false);
  assert.ok(c.last.perfect);
  assert.ok(c.last.paid > 0);
  assert.equal(c.rank, 4);
  assert.equal(c.rules.repeat, false);
});

test('cache inference offloads live clients but cannot render without an AI rack', () => {
  const w = hall();
  w.stay();
  w.s.research.unlocked.push('cloud');
  assert.ok(w.install('cache', 4, 1));
  const cache = w.at(4, 1);
  assert.ok(w.set(cache.uid, 'inference', true));
  assert.ok(w.patch(2, cache.uid));
  assert.ok(w.set(4, 'off', true));
  assert.equal(w.route(1, false).at(-1), cache.uid);
  assert.equal(w.route(1, false, true), null);
  assert.ok(Contracts.start(w, ['batch']));
  run(w, shift);
  assert.equal(w.s.career.last.paid, 0);
});

test('changing priority redirects admissions on a shared queue and leaves FIFO available', () => {
  const w = hall(),
    c = w.s.career;
  assert.ok(Contracts.start(w, all));
  for (const k of ['batch', 'web', 'ai']) w.enqueue({ path: [1], i: 0, client: k, born: w.s.time });
  assert.deepEqual(
    w.ingress.queue.map((q) => q.client),
    ['ai', 'web', 'batch'],
  );
  c.rules.priority = 'web';
  Contracts.prioritize(w);
  w.enqueue({ path: [1], i: 0, client: 'web', born: w.s.time });
  assert.equal(w.ingress.queue[0].client, 'web');
  c.rules.priority = 'fifo';
  Contracts.prioritize(w);
  w.enqueue({ path: [1], i: 0, client: 'ai', born: w.s.time });
  assert.equal(w.ingress.queue.at(-1).client, 'ai');
});
