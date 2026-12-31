'use strict';

// Production packets share the hall's fiber, switch and receiver queues with
// ordinary service requests. The producer has already processed the source
// material, so a batch enters its first fiber without charging that rack twice.
const Pipeline = (() => {
  const recipes = {
    capture: {
      k: 2,
      output: 'data',
      cap: 80,
      ticks: 25,
      service: 0,
      action: 'Recording',
      description: 'Copies four on-time web replies into one dataset.',
    },
    trainer: {
      k: 3,
      output: 'models',
      cap: 40,
      ticks: 79,
      service: 1,
      action: 'Training',
      upstream: 'capture',
      input: 'data',
      cost: 3,
      reserve: 1,
      description: 'Combines three datasets and four AI results into a model.',
    },
    registry: {
      k: 4,
      output: 'releases',
      cap: 24,
      ticks: 166,
      action: 'Publishing',
      upstream: 'trainer',
      input: 'models',
      cost: 2,
      reserve: 0,
      description: 'Packages two models into a release you can ship.',
    },
  };
  const samplesPerBatch = 4;
  const sampleLife = 60; // Three seconds of live activity, never a lifetime backlog.

  function flow(w) {
    const r = w.s.research;
    r.flow ??= { samples: [[], []], lines: {}, serial: 0, turn: 0 };
    return r.flow;
  }

  function online(w, n) {
    return !w.disabled(n) && n.mode !== 'drain' && w.connected.has(n.uid) && w.rate(n) > 0;
  }

  // Only Lab.finish's successful, on-time web and inference requests are
  // eligible. A completed service can contribute to at most one batch.
  function service(w, p) {
    if (p.production || !w.s.research || (p.k !== 0 && p.k !== 1)) return;
    const kind = p.k === 0 ? 'capture' : 'trainer';
    if (!w.nodes.some((n) => n.type === kind && online(w, n)) || w.powerFactor < 1) return;
    const samples = flow(w).samples[p.k];
    samples.push({ source: p.path.at(-1), time: w.s.time });
    if (samples.length > 64) samples.shift();
  }

  // Search backwards from the receiving machine. Only switches and relays
  // forward internal traffic; a gateway with two uplinks is not a cross-link.
  // Prefer a less congested path if alternatives exist.
  function pathsTo(w, dest) {
    const paths = new Map([[dest.uid, { cost: 0, path: [dest.uid] }]]);
    const open = new Set([dest.uid]);
    while (open.size) {
      let uid;
      for (const id of open) {
        if (uid === undefined || paths.get(id).cost < paths.get(uid).cost) uid = id;
      }
      open.delete(uid);
      const current = paths.get(uid);
      for (const [link, n] of w.neighbors.get(uid)) {
        if (n.type === 'edge' || !online(w, n) || w.disabled(link)) continue;
        if (w.ingress.facility) {
          const site = typeof module === 'undefined' ? Site : require('./site.js');
          if (!site.passes(w.by(uid), n, 'ai')) continue;
        }
        const transit = n.type === 'switch' || n.type === 'relay';
        const cost =
          current.cost +
          (link.queue.length + 1) / w.rate(link) +
          (transit ? (n.queue.length + 1) / w.rate(n) : 0);
        if (paths.get(n.uid)?.cost <= cost) continue;
        paths.set(n.uid, { cost, path: [n.uid, link.uid, ...current.path] });
        if (transit) open.add(n.uid);
      }
    }
    return paths;
  }

  function limits(w, n) {
    if (n.off) return ['Off', 'Enable this machine to resume.'];
    if (w.disabled(n)) return ['Outage', 'Wait for service to return.'];
    if (!w.connected.has(n.uid)) return ['Unlinked', 'Patch this machine to a switch with a working uplink.'];
    if (w.powerFactor < 1)
      return ['Low power', 'Production pauses during overload. Use Eco on a rack or add a UPS.'];
    if (!online(w, n)) return ['Waiting', 'Restore this machine to service.'];
    return null;
  }

  function reservations(w) {
    const counts = { data: 0, models: 0, releases: 0 };
    const { lines } = flow(w);
    for (const n of w.nodes) {
      if (lines[n.uid]?.pending) counts[recipes[n.type].output]++;
    }
    return counts;
  }

  function prepare(w, n, pending) {
    const r = w.s.research,
      recipe = recipes[n.type],
      f = flow(w);
    if (r[recipe.output] + pending[recipe.output] >= recipe.cap) {
      const tip =
        n.type === 'registry'
          ? 'Spend a release to make room.'
          : n.type === 'capture'
            ? 'Connect a trainer to use data.'
            : 'Connect a registry to publish models.';
      return { wait: ['Store full', tip] };
    }
    if (recipe.input) {
      // Batches in flight reserve inputs without spending them. The last
      // dataset stays on hand for research, even with many competing trainers.
      const available = r[recipe.input] - pending[recipe.output] * recipe.cost;
      if (available < recipe.cost + recipe.reserve) {
        return {
          wait:
            n.type === 'trainer'
              ? ['Need data', 'Record four datasets. Training uses three and keeps one in reserve.']
              : ['Need models', 'Publish two trained models as one release.'],
        };
      }
    }
    const paths = pathsTo(w, n);
    const samples = [];
    if (recipe.service !== undefined) {
      for (const sample of f.samples[recipe.service]) {
        if (!paths.has(sample.source)) continue;
        samples.push(sample);
        if (samples.length === samplesPerBatch) break;
      }
      if (samples.length < samplesPerBatch) {
        const kind = recipe.service ? 'AI' : 'web';
        const misses = w.s.log.some((e) => e.k === recipe.service && !e.good);
        const hint = misses
          ? 'Check the service queues. Late replies cannot be used.'
          : 'Connect to the same switch network as a live ' + kind + ' rack.';
        return { wait: ['Need ' + kind, samples.length + '/4 recent ' + kind + ' replies. ' + hint] };
      }
    }
    if (!recipe.upstream) return { path: paths.get(samples[0].source).path, samples };
    let route;
    for (const source of w.nodes) {
      if (source.type !== recipe.upstream) continue;
      const option = paths.get(source.uid);
      if (option && (!route || option.cost < route.cost)) route = option;
    }
    if (!route)
      return {
        wait: [
          'No route',
          'Link this machine to an active ' +
            (n.type === 'trainer' ? 'recorder' : 'trainer') +
            ' through switches or relays.',
        ],
      };
    return { path: route.path, samples };
  }

  function step(w) {
    if (!w.s.research) return;
    const machines = w.nodes.filter((n) => recipes[n.type]);
    if (!machines.length && !w.s.research.flow) return;
    const f = flow(w);
    for (const key of Object.keys(f.lines)) if (!w.by(+key)) delete f.lines[key];
    for (const list of f.samples) {
      while (list.length && w.s.time - list[0].time >= sampleLife) list.shift();
    }
    if (!machines.length) return;
    const counts = reservations(w);
    const start = f.turn % machines.length;
    for (let i = 0; i < machines.length; i++) {
      const index = (start + i) % machines.length;
      const n = machines[index],
        spec = recipes[n.type];
      const line = (f.lines[n.uid] ??= { made: 0, work: 0, pending: 0, load: 0 });
      n.produced = line.made;
      line.wait = limits(w, n);
      if (!line.wait) {
        line.work = Math.max(0, line.work - w.rate(n) / 4);
        if (!line.pending && !line.work && w.s.career.active?.holdProduction)
          line.wait = ['Paused', 'Live traffic has priority. Adjust the production rule in Contracts.'];
        else if (!line.pending && !line.work) {
          const batch = prepare(w, n, counts);
          line.wait = batch.wait || null;
          if (!line.wait) {
            if (batch.samples.length) {
              const k = spec.service;
              f.samples[k] = f.samples[k].filter((s) => !batch.samples.includes(s));
            }
            line.pending = ++f.serial;
            line.work = spec.ticks;
            // Lab.enqueue also generates the correctly directed visual pulse
            // each time the packet enters an actual fiber in this path.
            w.enqueue({ production: line.pending, k: spec.k, path: batch.path, i: 1, born: w.s.time });
            if (line.pending) counts[spec.output]++;
            f.turn = index + 1;
          }
        }
      }
      line.load += ((line.wait ? 0 : 1) - line.load) * 0.08;
      n.load = line.wait ? 0 : line.load;
    }
  }

  // Called by Lab.finish before recording service statistics. A failed route
  // releases its reservation. Only delivery can convert the input materials.
  function finished(w, p, ok) {
    const uid = p.path.at(-1),
      n = w.by(uid),
      r = w.s.research;
    const line = r?.flow?.lines[uid];
    if (!line || line.pending !== p.production) return;
    line.pending = 0;
    if (!ok || !n || limits(w, n) || p.path.some((id) => w.disabled(w.by(id)))) {
      line.work = 0;
      return;
    }
    const spec = recipes[n.type];
    if (r[spec.output] >= spec.cap) return;
    if (spec.input) {
      if (r[spec.input] < spec.cost + spec.reserve) return;
      r[spec.input] -= spec.cost;
    }
    r[spec.output]++;
    r.made[spec.output]++;
    if (spec.output === 'releases' && r.made.releases === 1)
      w.events.push({ kind: 'upgrade', msg: 'First release · Ship for 60 credits or save it' });
    n.produced = ++line.made;
  }

  function status(w, n) {
    const spec = recipes[n.type];
    const line = w.s.research?.flow?.lines[n.uid];
    const problem = limits(w, n);
    if (problem) return problem;
    if (!line) return ['Starting', 'Waiting for production traffic.'];
    if (line.wait) {
      // Recheck on inspection because paused players can repair a link
      // before the next simulation tick.
      const next = prepare(w, n, reservations(w));
      if (next.wait) return next.wait;
    }
    return [spec.action, spec.description + (line.pending ? ' Batch in transit.' : '')];
  }

  function seconds(w, n) {
    return w.rate(n) ? Number((((recipes[n.type].ticks / 20) * 4) / w.rate(n)).toFixed(2)) : '–';
  }
  function progress(w, n) {
    const line = w.s.research.flow?.lines[n.uid];
    return !line || line.wait ? 0 : 1 - line.work / recipes[n.type].ticks;
  }
  return { service, step, finished, status, seconds, progress };
})();
if (typeof module !== 'undefined') module.exports = Pipeline;
