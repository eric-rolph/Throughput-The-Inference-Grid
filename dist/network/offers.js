'use strict';

const Offers = (() => {
  // One client of each kind, always in the same order. All rates are arrivals
  // per second for six seconds. Batch work can wait until the shift ends.
  function openingNight() {
    return {
      name: 'Neon Arena',
      offers: [
        {
          name: 'Lantern Tickets',
          kind: 'web',
          brief: 'Keep the seat map live as the doors open.',
          rates: [2, 4, 5, 3, 4, 2, 4, 5],
          pay: 310,
          sla: 95,
          deadline: 1000,
          repeat: 0.6,
        },
        {
          name: 'Clearline Live',
          kind: 'ai',
          brief: 'Caption the concert as the band plays.',
          rates: [2, 3, 3, 2, 2, 3, 3, 2],
          pay: 430,
          sla: 96,
          deadline: 900,
          repeat: 0,
        },
        {
          name: 'Encore Cut',
          kind: 'batch',
          brief: 'Render highlights before the crew packs up.',
          rates: [1, 3, 4, 2, 1, 3, 3, 0],
          pay: 270,
          sla: 86,
          deadline: 1000,
          repeat: 0,
        },
      ],
      event: powerDip(4, 6, 12),
    };
  }

  // A venue ties the work together, even when the schedule and clients change.
  // Columns are venue, web service, AI service and deferred work.
  const venues = [
    [
      'Marathon',
      'Track runners at every checkpoint.',
      'Read bib numbers at the finish line.',
      'Render personal finish videos.',
    ],
    [
      'Night Market',
      'Serve menus for the food stalls.',
      'Translate orders for visiting chefs.',
      'Process the evening’s product photos.',
    ],
    [
      'Film Fest',
      'Publish screening times and seats.',
      'Subtitle interviews on the red carpet.',
      'Cut the festival trailer.',
    ],
    [
      'Spaceport',
      'Stream the launch countdown.',
      'Track the rocket in telescope feeds.',
      'Stitch the orbital panoramas.',
    ],
    [
      'Grand Prix',
      'Update lap times for the grandstand.',
      'Detect overtakes on track cameras.',
      'Render the fastest laps.',
    ],
    [
      'Gallery',
      'Refresh the auction catalog.',
      'Transcribe bids from the floor.',
      'Restore the archive scans.',
    ],
    [
      'Cup Final',
      'Update the live scoreboard.',
      'Track players across the pitch.',
      'Cut a reel of every goal.',
    ],
    [
      'Music Hall',
      'Serve the crowd’s song requests.',
      'Caption the acoustic set.',
      'Mix the encore recordings.',
    ],
    [
      'Fashion Week',
      'Publish the runway collection.',
      'Identify outfits for the live feed.',
      'Retouch the backstage portraits.',
    ],
    [
      'Game Expo',
      'Refresh the tournament brackets.',
      'Translate the live commentary.',
      'Render each team’s best plays.',
    ],
    [
      'Harbor',
      'Serve ferry departure boards.',
      'Identify arriving vessels.',
      'Build a time lapse of the docks.',
    ],
    [
      'Science Fair',
      'Publish the demonstration schedule.',
      'Caption the keynote for classrooms.',
      'Clean up the microscope footage.',
    ],
  ];
  const places = [
    'Summit',
    'Ember',
    'Pacific',
    'Lark',
    'Silver',
    'Iris',
    'Linden',
    'Delta',
    'Vista',
    'Alpine',
    'Orchid',
    'Cedar',
    'Solar',
  ];
  const brands = [
    'Copper',
    'Bluejay',
    'North',
    'Violet',
    'Nimbus',
    'Echo',
    'Atlas',
    'Juniper',
    'Pearl',
    'Cobalt',
    'Signal',
    'Flint',
    'Arrow',
    'Crescent',
    'Sable',
    'Amber',
  ];
  const suffixes = [
    ['Pages', 'Portal', 'Wire', 'Online', 'Digital', 'Board'],
    ['Vision', 'Live', 'Lens', 'Labs', 'AI', 'Sense'],
    ['Studio', 'Films', 'Media', 'Works', 'Post', 'Pictures'],
  ];

  // Mix the board number locally. Opening a preview or reloading a save never
  // advances a shared random stream.
  function random(index) {
    let seed = index >>> 0;
    return (count) => {
      seed = (seed + 0x9e3779b9) >>> 0;
      let n = Math.imul(seed ^ (seed >>> 16), 0x21f0aaad);
      n = Math.imul(n ^ (n >>> 15), 0x735a2d97);
      return Math.floor((((n ^ (n >>> 15)) >>> 0) / 4294967296) * count);
    };
  }

  function powerDip(start, end, value) {
    return {
      kind: 'power',
      name: 'Grid dip',
      start,
      end,
      value,
      desc: 'Utility capped at ' + value + ' kW before flywheel backup.',
    };
  }

  const outages = {
    link: ['Fiber work', 'gateway link'],
    gpu: ['Driver update', 'AI rack'],
    switch: ['Network update', 'switch'],
    cool: ['Fan service', 'cooler'],
    cache: ['Cache rebuild', 'cache'],
  };
  function eventFor(level, roll) {
    // Skipping offers cannot trigger an outage before the player has earned
    // enough for redundant paths. The first and last cues stay clear.
    const pool = ['surge', 'heat', 'power'];
    if (level >= 2) pool.push('cool', 'cache');
    if (level >= 4) pool.push('link', 'gpu');
    if (level >= 5) pool.push('switch');
    const kind = pool[roll(pool.length)];
    const start = 2 + roll(5);
    const end = Math.min(7, start + 1 + roll(2));
    if (kind === 'power') return powerDip(start, end, 12 + Math.round(level * 2.6));
    if (kind === 'heat') {
      const value = level === 0 ? 3 : 6 + level + roll(3);
      return {
        kind,
        start,
        end,
        value,
        name: 'Heat wave',
        desc: 'Ambient temperature rises by ' + value + '°C.',
      };
    }
    if (kind === 'surge') {
      return {
        kind,
        start,
        end,
        value: 1,
        name: 'Flash crowd',
        desc: 'Both live feeds peak together. Rates include the surge.',
      };
    }
    const [name, device] = outages[kind];
    return { kind, start, end, value: 1, name, desc: 'The busiest ' + device + ' goes offline.' };
  }

  // Demand as a percentage of the client's peak. Rotate live curves to
  // create overlapping or complementary peaks. Render queues get a final
  // catch-up cue, so the last release never arrives at the deadline.
  const liveShapes = [
    [100, 80, 58, 45, 32, 43, 62, 74],
    [100, 77, 53, 74, 92, 66, 38, 60],
    [100, 92, 86, 74, 71, 82, 85, 93],
    [100, 46, 36, 40, 44, 55, 73, 91],
  ];
  const batchShapes = [
    [100, 95, 85, 63, 42, 31, 15, 0],
    [0, 65, 100, 96, 45, 80, 30, 0],
    [54, 60, 70, 75, 90, 100, 53, 0],
    [95, 25, 40, 100, 24, 90, 35, 0],
  ];
  function schedule(roll, peak, level, event, batch) {
    const shapes = batch ? batchShapes : liveShapes;
    const shape = shapes[roll(shapes.length)];
    const phase = batch ? 0 : roll(8);
    return Array.from({ length: 8 }, (_, cue) => {
      const base = shape[(cue + phase) % 8];
      if (base === 0) return 0;
      if (!batch && event.kind === 'surge' && cue >= event.start && cue < event.end) return peak;
      const ceiling = !batch && event.kind === 'surge' ? 0.78 : 1;
      const load = base / 100;
      const fill = (level + roll(5)) / 40;
      const rate = Math.max(1, Math.round(peak * ceiling * (load + (1 - load) * fill)));
      // An uncooled starter rack can absorb a brief peak, not a whole show
      // at its nameplate rate. Give it room to cool between bursts.
      return !level && !batch && base < 100 ? Math.min(rate, peak - 1) : rate;
    });
  }

  function round(index, level) {
    index = Math.max(0, Math.floor(index || 0));
    level = Math.min(12, Math.max(0, Math.floor(level || 0)));
    if (!index && !level) return openingNight();
    const roll = random(index);
    const venue = venues[(index * 5) % venues.length];
    const name = places[(index * 7) % places.length] + ' ' + venue[0];
    const event = eventFor(level, roll);
    const peaks = [5 + Math.round(level * 2.5), 3 + Math.round((level * 19) / 12), 3 + level];
    const first = roll(brands.length);
    const offers = ['web', 'ai', 'batch'].map((kind, i) => {
      const batch = kind === 'batch';
      const rates = schedule(roll, peaks[i], level, event, batch);
      const premium = roll(3);
      const sla = batch ? 84 + premium * 3 + Math.floor(level / 3) : 95 + premium + Math.floor(level / 6);
      const deadline = batch ? 1000 : 1000 - 100 * premium - 25 * level;
      const brand = brands[(first + 5 * i) % brands.length];
      const name = brand + ' ' + suffixes[i][roll(suffixes[i].length)];
      const repeat = i === 0 ? (25 + roll(13) * 5) / 100 : 0;
      const pay = [290, 340, 250][i] + level * 25 + premium * 40 + roll(6) * 10;
      return { name, kind, brief: venue[i + 1], rates, pay, sla, deadline, repeat };
    });
    const [web, ai, batch] = offers;
    batch.rates = batch.rates.map((rate, i) => Math.min(rate, 65 - web.rates[i] - ai.rates[i]));
    return { name, offers, event };
  }

  return { round };
})();

if (typeof module !== 'undefined') module.exports = Offers;
