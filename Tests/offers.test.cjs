'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { round } = require('../dist/network/offers.js');

const cues = Array.from({ length: 8 }, (_, i) => i);
const kinds = ['web', 'ai', 'batch'];
const events = ['power', 'heat', 'link', 'gpu', 'switch', 'cool', 'cache', 'surge'];
const peak = (offer) => Math.max(...offer.rates);
const onCue = (offers, i) => offers.reduce((sum, offer) => sum + offer.rates[i], 0);
const arrivals = (offer) => offer.rates.reduce((sum, rate) => sum + rate * 6, 0);
const required = (offer) => Math.ceil((arrivals(offer) * offer.sla) / 100);

test('the concert fits one starter service, but a full booking requires capacity planning', () => {
  const { name, offers, event } = round(0, 0);
  const [web, captions, clips] = offers;
  assert.equal(name, 'Neon Arena');
  assert.match(captions.brief, /caption/i);
  assert.match(clips.brief, /highlight/i);
  assert.equal(event.kind, 'power');
  assert.equal(event.value, 12);
  assert.equal(event.start, 4);
  assert.equal(event.end, 6);
  assert.ok(peak(web) <= 6 && peak(captions) <= 4 && peak(clips) <= 4);
  assert.ok(cues.slice(0, 4).some((i) => onCue(offers, i) > 8 && clips.rates[i] > 0));

  // Even perfect scheduling cannot use idle bandwidth before jobs arrive.
  const firstCue = Math.min(8, onCue(offers, 0)) * 6;
  assert.ok(required(web) + required(captions) + required(clips) > firstCue + 7 * 6 * 8);
  assert.ok(required(captions) + required(clips) > 4 * 48);

  // A 360-credit path: upgrade the uplink, switch and GPU to level II.
  // Compare nominal capacity even during the dip, without assuming a battery.
  for (const i of cues) {
    const power = i >= event.start && i < event.end ? event.value / 14 : 1;
    assert.ok(web.rates[i] <= 6 * power);
    assert.ok(captions.rates[i] + clips.rates[i] <= 8 * power);
    assert.ok(onCue(offers, i) <= 20 * power);
  }
});

test('board previews are repeatable, independent of call order and safe to edit locally', () => {
  for (const [index, level] of [
    [0, 0],
    [7, 1],
    [1000, 7],
    [412, 12],
  ]) {
    const board = round(index, level);
    const expected = JSON.parse(JSON.stringify(board));
    board.offers[0].rates.fill(0);
    board.event.name = 'changed';
    board.offers.pop();
    round(index + 1, level);
    assert.deepEqual(round(index, level), expected);
    assert.notDeepEqual(round(index + 1, level), expected);
  }
  assert.deepEqual(round(71, 12), round(71, 200));
});

test('any number of skips is safe for a new operator, and dangerous outages arrive later', () => {
  for (let index = 0; index < 256; index++) {
    const { offers, event } = round(index, 0);
    assert.ok(['power', 'heat', 'surge'].includes(event.kind));
    assert.ok(peak(offers[0]) <= 6);
    assert.ok(peak(offers[1]) <= 4);
    assert.ok(peak(offers[2]) <= 4);
    assert.ok(offers.every((offer) => offer.pay >= 250 && offer.pay <= 470));
    if (event.kind === 'power') assert.ok(event.value >= 10);
    for (let level = 1; level < 4; level++) {
      assert.ok(!['switch', 'link', 'gpu'].includes(round(index, level).event.kind));
    }
  }
});

test('all tiers give bounded, varied forecasts with real overlapping spikes and quiet periods', () => {
  const seen = new Set();
  const venues = new Set();
  const clients = kinds.map(() => new Set());
  const schedules = kinds.map(() => new Set());
  let highest = 0;
  for (let level = 0; level <= 12; level++) {
    for (let index = 0; index < 160; index++) {
      const { name, offers, event } = round(index, level);
      seen.add(event.kind);
      venues.add(name);
      assert.deepEqual(
        offers.map((offer) => offer.kind),
        kinds,
      );
      assert.equal(new Set(offers.map((offer) => offer.name)).size, 3);
      assert.ok(Number.isInteger(event.start) && Number.isInteger(event.end));
      assert.ok(event.start > 0 && event.start < event.end && event.end < 8);
      assert.ok(event.value > 0 && event.name && event.desc);
      if (['link', 'gpu', 'switch', 'cool', 'cache'].includes(event.kind)) assert.equal(event.value, 1);
      for (const [i, offer] of offers.entries()) {
        assert.ok(offer.name && offer.brief && Number.isInteger(offer.pay) && offer.pay > 0);
        assert.equal(offer.rates.length, 8);
        assert.ok(offer.rates.every((v) => Number.isInteger(v) && v >= 0));
        assert.ok(offer.repeat >= 0 && offer.repeat <= 1);
        assert.ok(offer.deadline >= 500 && offer.deadline <= 1000);
        assert.ok(offer.sla >= (i === 2 ? 84 : 95) && offer.sla < 100);
        assert.ok(peak(offer) > Math.min(...offer.rates));
        if (i === 2) assert.equal(offer.rates[7], 0);
        else if (event.kind === 'surge') {
          for (const cue of cues) {
            assert.equal(offer.rates[cue] === peak(offer), cue >= event.start && cue < event.end);
          }
        }
        if (level === 12) {
          clients[i].add(offer.name);
          schedules[i].add(offer.rates.join(','));
        }
      }
      assert.ok(peak(offers[0]) <= 35 && peak(offers[1]) <= 22);
      for (const cue of cues) highest = Math.max(highest, onCue(offers, cue));
    }
  }
  assert.equal(highest, 65);
  assert.deepEqual(seen, new Set(events));
  assert.ok(venues.size >= 120);
  assert.ok(clients.every((pool) => pool.size >= 50));
  assert.ok(schedules.every((pool) => pool.size >= 50));
});
