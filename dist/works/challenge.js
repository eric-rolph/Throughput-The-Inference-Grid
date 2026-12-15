'use strict';

// Two live decks. Every packet in the opening scene is produced by a real
// machine during warmup, including the queues at the two damaged lines.
function makeChallenge() {
  const { World, HZ } = typeof module !== 'undefined' && module.exports ? require('./factory.js') : Factory;
  const world = new World();
  Object.assign(world.s, {
    blocks: {},
    sectors: ['0,0', '1,0'],
    credits: 20000,
    tech: ['grid'],
  });
  world.rebuild();
  const east = 0,
    south = 1,
    west = 2,
    north = 3;
  const cells = [];
  const add = (type, x, y, d = east, options = {}) => cells.push({ type, x, y, d, ...options });
  const belt = (x, y, d) => add('belt', x, y, d);

  // Home station. The model line and its token bypass meet at the foundry.
  // A strict straight-through filter strands the entire bypass.
  add('source', 1, 2);
  belt(2, 2);
  add('cpu', 3, 2);
  belt(4, 2);
  add('split', 5, 2, east, { policy: 3 });
  belt(6, 2);
  add('gpu', 7, 2);
  belt(8, 2);
  belt(9, 2, south);
  belt(9, 3, south);
  belt(9, 4, south);
  add('lab', 9, 5);
  belt(10, 5);
  add('hub', 11, 5);
  belt(5, 3, south);
  add('bridge', 5, 4, east, { overDir: south });
  belt(5, 5);
  belt(6, 5);
  belt(7, 5);
  belt(8, 5);
  add('cool', 7, 1);
  add('cool', 10, 4);
  add('power', 10, 1);

  // The lower two taps keep shipping. The bridge isolates their cargo.
  add('source', 1, 5, north);
  belt(1, 4);
  belt(2, 4);
  add('cpu', 3, 4);
  belt(4, 4);
  belt(6, 4);
  add('hub', 7, 4);
  add('cool', 3, 3);
  add('source', 8, 6, west);
  belt(7, 6, west);
  belt(6, 6, west);
  add('cpu', 5, 6, west);
  belt(4, 6, west);
  belt(3, 6, west);
  belt(2, 6, west);
  add('hub', 1, 6);
  add('cool', 5, 7);

  // Compute bay. Two healthy model lines frame a reversed token belt.
  for (const y of [1, 4, 6]) {
    add('source', 13, y);
    belt(14, y);
    add('cpu', 15, y);
    belt(16, y);
    if (y === 4) belt(17, y);
    else add('gpu', 17, y);
    belt(18, y, y === 4 ? west : east);
    belt(19, y);
    belt(20, y);
    add('hub', 21, y);
  }
  add('cool', 16, 2);
  add('cool', 16, 5);
  add('power', 19, 3);
  if (!world.build(cells)) throw Error('Invalid troubleshooting layout');
  for (const [x, y] of [
    [1, 2],
    [3, 2],
    [10, 1],
    [19, 3],
  ]) {
    if (!world.upgrade(world.at(x, y))) throw Error('Invalid troubleshooting upgrade');
  }

  for (let i = 0; i < HZ * 40; i++) world.step();
  const s = world.s;
  // Keep the rolling production window, but start the player's clock at zero.
  for (const block of world.blocks) {
    block.last -= s.tick;
    block.done = 0;
  }
  for (const sale of s.recent) sale.tick -= s.tick;
  Object.assign(s, {
    challenge: true,
    stage: 0,
    won: false,
    tick: 0,
    credits: 480,
    science: 0,
    base: [0, 0, 0, 0],
    totals: [0, 0, 0, 0],
    peak: world.rate(),
  });
  world.history.length = 0;
  world.events.length = 0;
  return world;
}

if (typeof module !== 'undefined') module.exports = { makeChallenge };
