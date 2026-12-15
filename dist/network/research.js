'use strict';
const Research = (() => {
  const hardware = ['capture', 'trainer', 'registry', 'relay', 'battery'];
  const lanes = [
    ['capture', 'trainer', 'registry'],
    ['relay', 'autopatch', 'modules'],
    ['battery', 'governor', 'reclaim'],
  ];
  const tree = {
    capture: {
      name: 'Recorder',
      cost: 2,
      tag: 'Web → data',
      desc: 'Patch a recorder to a web rack’s switch. It turns four completed web requests into one dataset. Its batches share your service links.',
    },
    trainer: {
      name: 'Trainer',
      cost: 1,
      parents: ['capture'],
      tag: 'Data → models',
      desc: 'Route datasets and AI results to a trainer. Each model uses three datasets and four recent AI results. Keep one dataset in reserve.',
    },
    registry: {
      name: 'Registry',
      cost: 1,
      parents: ['trainer'],
      tag: 'Models → credits',
      desc: 'Connect a registry to your trainer’s network. It combines two models into a release. Ship each release for 60 credits or keep it for Edge cloud.',
    },
    relay: {
      name: 'Optical spine',
      cost: 2,
      tag: '10 ports · 32/s',
      desc: 'Build a high-density switch to feed a whole row. Patch it to the gateway or a live switch to bring Auto patch online.',
    },
    autopatch: {
      name: 'Auto patch',
      cost: 1,
      parents: ['relay'],
      tag: 'Wire the floor',
      icon: 'patch',
      desc: 'Route disconnected machines and add backup paths where ports allow. Apply the entire plan in one click and undo it as one edit.',
    },
    modules: {
      name: 'Modules',
      cost: 2,
      parents: ['autopatch'],
      tag: 'Copy whole pods',
      icon: 'hall',
      desc: 'Select a switch with attached racks and save a pod. Stamp that design in empty bays to replicate the hardware, modes and fiber upgrades.',
    },
    battery: {
      name: 'Flywheel',
      cost: 2,
      tag: 'Store spare kW',
      desc: 'Bank surplus electricity to ride out spikes. Each flywheel stores 80 kJ and can deliver up to 8 kW. No fiber needed.',
    },
    governor: {
      name: 'Governor',
      cost: 1,
      parents: ['battery'],
      tag: 'Autotune racks',
      icon: 'pulse',
      desc: 'Select Auto on a rack to change its clock with demand. It saves power at low load and boosts a busy rack if temperature and supply allow.',
    },
    reclaim: {
      name: 'Heat recovery',
      cost: 2,
      parents: ['governor'],
      tag: 'Heat → power',
      icon: 'heat',
      desc: 'Recover 2 kW per busy, cooled rack to recharge flywheels or power the floor. Keep a flywheel online. Racks must sustain at least 50% load.',
    },
    cloud: {
      name: 'Edge cloud',
      cost: 3,
      parents: ['registry', 'modules', 'reclaim'],
      tag: 'Deploy inference',
      desc: 'Spend two releases to deploy AI models on your caches. Each cache can now handle web hits and AI traffic. Automate sales. Serve 100 AI jobs on caches to unlock rows E and F.',
    },
  };
  const live = (w, n) => !w.disabled(n) && w.connected.has(n.uid);
  const batterySize = (w) =>
    w.nodes.reduce((sum, n) => sum + (n.type === 'battery' && !n.off ? n.level : 0), 0);
  function init(w) {
    w.s.research ??= {
      unlocked: [],
      chips: w.s.wins.length * 2,
      awards: [],
      data: 0,
      models: 0,
      releases: 0,
      made: { data: 0, models: 0, releases: 0 },
      print: null,
      edgeJobs: 0,
      income: 0,
      energy: 0,
      recovered: 0,
      autosell: false,
    };
  }
  function gates(w) {
    const r = w.s.research;
    return {
      trainer: [r.made.data, 4, 'Record datasets'],
      registry: [r.made.models, 2, 'Train models'],
      autopatch: [w.nodes.filter((n) => n.type === 'relay' && live(w, n)).length, 1, 'Link an optical spine'],
      modules: [
        w.nodes.filter((n) => ['switch', 'relay'].includes(n.type) && live(w, n) && w.adjacent(n).length >= 2)
          .length,
        2,
        'Wire two switches with 2+ links each',
      ],
      governor: [Math.floor(r.energy), 20, 'Store energy (kJ)'],
      reclaim: [
        w.nodes.filter((n) => n.cooled && n.mode === 'auto' && live(w, n)).length,
        1,
        'Cool a live rack in Auto',
      ],
      cloud: [r.releases, 2, 'Stock releases'],
    };
  }
  function check(w, id, goals = gates(w)) {
    const r = w.s.research,
      t = tree[id];
    if (!t || Number.isInteger(w.s.incident) || w.has(id)) return { ready: false, reason: 'Unavailable' };
    const missing = (t.parents || []).filter((k) => !w.has(k));
    const g = goals[id];
    const reason = missing.length
      ? 'Research ' + missing.map((k) => tree[k].name).join(' + ')
      : g && g[0] < g[1]
        ? g[2] + ' · ' + g[0] + '/' + g[1]
        : r.chips < t.cost
          ? w.s.wins.length
            ? 'Earn ' + (t.cost - r.chips) + ' more chip' + (t.cost - r.chips === 1 ? '' : 's')
            : 'Finish First light for 2 chips'
          : '';
    return { ready: !reason, reason, gate: g, missing };
  }
  function buy(w, id) {
    const result = check(w, id);
    if (!result.ready) return w.fail(result.reason);
    const r = w.s.research;
    r.chips -= tree[id].cost;
    r.unlocked.push(id);
    if (id === 'cloud') r.releases -= 2;
    return w.change('upgrade', tree[id].name + ' unlocked');
  }
  function ship(w, automatic = false) {
    const r = w.s.research;
    if (!w.has('registry') || !r.releases) return w.fail('Publish a release first.');
    const earned = r.releases * 60;
    r.releases = 0;
    r.income += earned;
    w.s.cash += earned;
    if (automatic) return true;
    return w.change('upgrade', 'Shipped releases · +' + earned + ' credits');
  }
  const stores = (w) => (w.has('battery') ? batterySize(w) : 0);
  const backup = (w) => {
    const size = stores(w);
    if (!size) return 0;
    const r = w.s.research;
    return r.recovered + Math.min(8 * size, Math.floor(r.energy * 20));
  };
  function batteryStatus(w) {
    const r = w.s.research,
      max = 80 * stores(w),
      base = w.supply + r.recovered,
      draw = w.watts;
    return [
      r.energy && draw > base
        ? 'Discharging'
        : r.energy >= max
          ? 'Charged'
          : draw < base
            ? 'Charging'
            : 'Standby',
      Math.floor(r.energy) +
        ' / ' +
        max +
        ' kJ stored · ' +
        r.recovered +
        ' kW recovered. ' +
        (draw < base ? 'Surplus power charges storage.' : 'Reduce draw below ' + base + ' kW to recharge.'),
    ];
  }
  function step(w) {
    const r = w.s.research,
      size = stores(w);
    if (w.has('battery')) {
      if (w.s.time % 20 === 0) {
        for (const n of w.nodes.filter((n) => n.mode === 'auto' && !n.off)) {
          const busy = n.queue.length > 1 || n.load > 0.9;
          const old = w.draw(n);
          n.clock = n.temp >= 76 || (!busy && n.load < 0.45) ? 'eco' : busy ? 'boost' : 'normal';
          if (
            n.clock === 'boost' &&
            w.watts > w.supply + r.recovered + Math.min(8 * size, Math.floor(r.energy / 3))
          )
            n.clock = 'normal';
          if (n.clock === 'normal' && w.draw(n) > old && w.watts > w.capacity) n.clock = 'eco';
        }
        r.recovered =
          size && w.has('reclaim')
            ? 2 *
              w.nodes.filter(
                (n) => n.cooled && n.load >= 0.5 && ['cpu', 'gpu', 'cache'].includes(n.type) && live(w, n),
              ).length
            : 0;
      }
      if (!size) r.recovered = 0;
      const spare = w.supply + r.recovered - w.watts;
      r.energy = Math.max(
        0,
        Math.min(size * 80, r.energy + Math.max(-size * 8, Math.min(size * 8, spare)) / 20),
      );
      w.powerFactor = w.factor;
    }
    if (w.has('cloud') && r.autosell && r.releases) ship(w, true);
    if (w.s.time % 5 !== 0) return;
    for (const [id, [v, need]] of Object.entries(gates(w))) {
      if (id === 'cloud' || !w.has(tree[id].parents[0]) || r.awards.includes(id) || v < need) continue;
      r.awards.push(id);
      r.chips++;
      w.events.push({ kind: 'upgrade', msg: tree[id].name + ' milestone · +1 chip' });
    }
  }
  const annex = (w) => w.has('cloud') && w.s.research.edgeJobs >= 100;
  return { init, gates, annex, hardware, lanes, tree, check, buy, step, backup, batteryStatus, ship };
})();
if (typeof module !== 'undefined') module.exports = Research;
