'use strict';

const Encore = (() => {
  const limit = 6;
  const shows = [
    {
      name: 'Neon Arena',
      live: [4, 6, 8, 5, 7, 8, 6, 8],
      grid: [9, 11, 12, 10, 6, 12, 10, 13],
      goal: 17,
      labels: ['Doors', 'Opening', 'Chorus', 'Solo', 'Duet', 'Drop', 'Finale', 'Encore'],
    },
    {
      name: 'Midnight Festival',
      live: [6, 8, 4, 8, 7, 5, 8, 7],
      grid: [10, 11, 10, 12, 10, 12, 5, 14],
      goal: 16,
      labels: ['Sunset', 'Anthem', 'Acoustic', 'Remix', 'Mashup', 'Drums', 'Midnight', 'Fireworks'],
    },
  ];

  function initial() {
    return { turn: 0, heat: 61, charge: 4, missed: 0, clips: 0 };
  }

  function preview(show, state, { bond, cool, clips }) {
    const { turn, heat, charge } = state;
    const slots = bond ? 10 : 6;
    const gpu = heat > 80 ? 6 : 10;
    if (turn >= show.live.length)
      return { next: { ...state }, served: 0, made: 0, draw: 0, slots, gpu, reason: 'Show complete' };
    const live = show.live[turn];
    const supply = show.grid[turn] + charge;
    const overhead = (bond ? 2 : 0) + (cool ? 2 : 0);
    const capacity = Math.min(slots, gpu, supply - overhead);
    const served = Math.min(capacity, live);
    const made = Math.min(capacity - served, clips);
    const draw = overhead + served + made;
    const next = {
      turn: turn + 1,
      heat: Math.max(36, heat + served + 2 * made - 4 - (cool ? 16 : 0)),
      charge: Math.min(limit, supply - draw),
      missed: state.missed + live - served,
      clips: state.clips + made,
    };
    let reason = '';
    if (served + made < live + clips) {
      if (capacity === gpu && heat > 80) reason = 'GPU throttled';
      else if (capacity === slots && !bond) reason = 'Fiber full';
      else if (capacity === supply - overhead) reason = 'Power exhausted';
      else reason = 'GPU at capacity';
    }
    return { next, served, made, draw, slots, gpu, reason };
  }

  // Auto protects the current live feed and looks one cue ahead. A human can
  // reserve energy earlier or choose a cheaper moment to cool the racks.
  function suggest(show, state) {
    const t = state.turn + 1;
    const live = show.live[t] || 0;
    const reserve = Math.max(0, live + (live > 6 ? 2 : 0) - (show.grid[t] || 0));
    let choice,
      best = -Infinity;
    for (const bond of [false, true])
      for (const cool of [false, true])
        for (const clips of [0, 2, 4]) {
          const options = { bond, cool, clips };
          const { served, made, next, draw } = preview(show, state, options);
          const shortage = Math.max(0, reserve - next.charge);
          const hot = next.heat > 80 && live > 6;
          const score = served * 1000 - shortage * 100 - (hot ? 300 : 0) + made * 20 - draw;
          if (score > best) {
            best = score;
            choice = options;
          }
        }
    return choice;
  }

  return { shows, initial, preview, suggest, limit };
})();
if (typeof module !== 'undefined') module.exports = Encore;
