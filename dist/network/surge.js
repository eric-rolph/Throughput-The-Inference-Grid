'use strict';

// Surge shares the campaign's packet model. Time only passes during a wave.
// All state required to resume, including the last draft, lives in the lab.
const Surge = (() => {
  const api = () => (typeof module === 'undefined' ? Network : require('./sim.js'));
  const waves = [
    ['First signal', 5, 3, 400],
    ['Rush hour', 9, 5, 410],
    ['Model drop', 10, 9, 450],
    ['Heat wave', 16, 10, 500],
    ['Flash sale', 23, 12, 540],
    ['Midnight', 26, 18, 600],
  ];
  const mods = {
    fiber: ['Wideband', 'All fiber carries 50% more traffic.', 'patch'],
    clock: ['Turbo cores', 'Web and AI racks process 25% more requests.', 'chip'],
    grid: ['Substation', 'Add 12 kW of permanent power.', 'power'],
    fabric: ['Fast lane', 'Gateway and switches run 40% faster.', 'hall'],
    frost: ['Cold front', 'Lower ambient temperature by 18°C.', 'heat'],
    bank: ['Cash advance', 'Take 300 extra credits for this build.', 'coin'],
    pulse: ['Long pulse', 'Overdrive lasts 9 seconds instead of 5.', 'timer'],
    spare: ['Spare fuse', 'Get another retry for a failed wave.', 'undo'],
  };
  const decks = [
    ['fiber', 'clock', 'bank'],
    ['grid', 'fabric', 'pulse'],
    ['frost', 'clock', 'spare'],
    ['fabric', 'fiber', 'grid'],
    ['pulse', 'bank', 'spare'],
  ];
  const target = 90;
  const today = () => new Date().toISOString().slice(0, 10);
  const phase = (r) => Math.min(3, Math.floor(r.tick / (5 * api().hz)));
  function forecast(day, index) {
    const [name, web, ai, cash] = waves[index];
    // A daily run shifts the mix and the timing of the peak, never the
    // total peak demand. The saved date survives a midnight rollover.
    const seed = day ? Math.floor(Date.parse(day) / 86400000) + index * 17 : 0;
    const shift = day && index ? (seed % 3) - 1 : 0;
    const a = web + shift,
      b = ai - shift;
    const phases = [
      [Math.ceil(a * 0.6), Math.ceil(b * 0.6)],
      [a, b],
      [Math.ceil(a * 0.72), b],
      [0, 0],
    ];
    if (day && seed % 2) [phases[1], phases[2]] = [phases[2], phases[1]];
    return { name, web: a, ai: b, cash, phases, peak: day && seed % 2 ? 2 : 1 };
  }
  function draft(r) {
    const eligible = (key) => !r.mods.includes(key);
    const pool = decks[r.index].filter(eligible);
    for (const key of Object.keys(mods)) {
      if (pool.length >= 3) break;
      if (eligible(key) && !pool.includes(key)) pool.push(key);
    }
    return pool;
  }
  function setup(w, index) {
    const s = w.s,
      r = s.surge;
    const plan = forecast(r.day, index);
    Object.assign(r, {
      index,
      plan,
      state: 'build',
      tick: 0,
      burn: 0,
      fired: false,
      sent: [0, 0],
      ok: [0, 0],
      peakQueue: 0,
      bottleneck: '',
      hot: '',
      deficit: 0,
    });
    Object.assign(s, {
      elapsed: 0,
      log: [],
      history: [],
      traces: [null, null],
      arrivals: [0, 0],
      serial: 0,
      rotation: [0, 0, 0],
      stage: index < 3 ? 1 : 4,
    });
    for (const n of w.all) Object.assign(n, { tokens: 0, used: 0, load: 0, queue: [] });
    for (const n of w.nodes) n.temp = 34;
    delete s.perimeterStats;
    w.pulses = [];
    w.edits = [];
    w.refresh();
  }
  function create(day = '') {
    const { Lab } = api();
    const w = new Lab();
    w.patch(2, 4);
    w.events = [];
    w.s.surge = { day, mods: [], score: 0, fuses: 1, cleared: 0 };
    setup(w, 0);
    return w;
  }
  function mission(r) {
    const p = r.plan;
    const [web, ai] = r.state === 'live' ? p.phases[phase(r)] : [p.web, p.ai];
    return [p.name, web, ai, 0, 'Finish 90% of each service within one second.'];
  }
  function start(w) {
    const r = w.s.surge;
    if (r.state !== 'build') return false;
    r.state = 'live';
    return true;
  }
  function fire(w) {
    const r = w.s.surge;
    if (r.state !== 'live' || r.fired || phase(r) === 3) return false;
    r.fired = true;
    r.burn = (r.mods.includes('pulse') ? 9 : 5) * api().hz;
    return w.change('upgrade', 'Overdrive · +60% capacity');
  }
  function multiplier(r, type) {
    const perk = type === 'fiber' ? 'fiber' : ['switch', 'edge'].includes(type) ? 'fabric' : 'clock';
    return (r.burn ? 1.6 : 1) * (r.mods.includes(perk) ? { fiber: 1.5, fabric: 1.4, clock: 1.25 }[perk] : 1);
  }
  function after(w) {
    const s = w.s,
      r = s.surge;
    const { hz } = api();
    if (r.burn) r.burn--;
    r.tick++;
    r.deficit = Math.max(r.deficit, w.watts - w.capacity);
    for (const n of w.all) {
      if (n.temp >= 83) r.hot = n.name;
      if (n.queue.length > r.peakQueue) {
        r.peakQueue = n.queue.length;
        r.bottleneck = w.label(n);
      }
    }
    if (r.tick < 16 * hz) return;
    // After the one-second drain any outstanding packet is past deadline.
    for (const n of w.all) w.flush(n);
    r.burn = 0;
    const clear = r.sent.every((n, k) => n > 0 && r.ok[k] * 100 >= target * n);
    r.perfect = r.sent.every((n, k) => n === r.ok[k]);
    r.points = clear ? 1000 + r.ok[0] + r.ok[1] + (r.perfect ? 500 : 0) + (r.fired ? 0 : 100) : 0;
    r.score += r.points;
    if (clear) r.cleared++;
    r.state = clear ? (r.cleared === waves.length ? 'won' : 'draft') : r.fuses ? 'retry' : 'lost';
    w.events.push({ kind: 'wave' });
  }
  function next(w, perk) {
    const r = w.s.surge;
    if (r.state === 'retry' && perk === 'retry') {
      r.fuses--;
      setup(w, r.index);
    } else if (r.state === 'draft' && draft(r).includes(perk)) {
      r.mods.push(perk);
      if (perk === 'bank') w.s.cash += 300;
      if (perk === 'spare') r.fuses++;
      w.s.cash += waves[r.index + 1][3];
      setup(w, r.index + 1);
    } else return false;
    return true;
  }
  return {
    waves,
    target,
    today,
    create,
    forecast,
    mission,
    start,
    fire,
    multiplier,
    after,
    phase,
    next,
    draft,
    mods,
  };
})();
if (typeof module !== 'undefined') module.exports = Surge;
