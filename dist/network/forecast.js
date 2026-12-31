'use strict';

// Rehearse one board with the live simulation. The forecast observes queues
// and equipment, while Contracts remains the sole authority on SLA and pay.
const Forecast = (() => {
  const cjs = typeof module !== 'undefined' && module.exports;
  const inference = (n) => n.type === 'gpu' || (n.type === 'cache' && n.inference);

  function noRoute(w, ai, batch = false) {
    const traffic = cjs ? require('./traffic.js') : Traffic;
    if (traffic.custom(w) && !traffic.choose(w, batch ? 'batch' : ai ? 'ai' : 'web', false, true))
      return 'Check the ' + (batch ? 'render' : ai ? 'inference' : 'web') + ' pool and switch access in LTM';
    const failed = w.by(w.s.trial);
    if (failed && failed.type !== 'cool') return 'Add a backup path around ' + w.label(failed);
    const rack = w.nodes.find((n) => (batch ? n.type === 'gpu' : ai ? inference(n) : n.type === 'cpu'));
    if (rack) {
      if (rack.off || rack.sleep) return 'Power on ' + rack.name;
      if (rack.mode === 'drain') return 'Stop draining ' + rack.name;
      return 'Restore a path from ' + w.ingress.name + ' to ' + rack.name;
    }
    const sw = w.nodes.find((n) => ['switch', 'relay'].includes(n.type) && w.connected.has(n.uid));
    if (!sw) return 'Link a switch to ' + w.ingress.name;
    return 'Connect a ' + (ai ? 'GPU' : 'web rack') + ' to ' + sw.name;
  }

  function energy(w, deficit, compute) {
    let target;
    for (const n of w.nodes) {
      const mode = n.opsMode || (n.mode === 'auto' ? n.clock : n.mode);
      if (!compute(n) || w.disabled(n) || mode === 'eco' || mode === 'drain') continue;
      if (!target || w.draw(n) > w.draw(target)) target = n;
    }
    const action = target ? 'Set ' + target.name + ' to Eco' : 'Add backup power for ' + w.ingress.name;
    return action + ' · ' + deficit + ' kW short';
  }

  function measure(w, sample, compute) {
    const draw = w.watts;
    if (w.ingress.facility && !sample.route) {
      const problem = w.s.log.findLast((e) => e.t === w.s.time && e.reason);
      if (problem) sample.route = problem.reason;
    }
    if (w.ingress.perimeter && !sample.route) {
      const edge = cjs ? require('./edge.js') : Edge;
      sample.route = edge.issue(
        w,
        w.s.career.active.clients.map((c) => c.kind),
      );
    }
    const supply = w.capacity;
    sample.power = Math.max(draw, sample.power);
    sample.capacity = Math.min(supply, sample.capacity);
    // Never infer an overload from extrema recorded at different times.
    if (draw - supply > sample.deficit) {
      sample.deficit = draw - supply;
      sample.powerIssue = energy(w, sample.deficit, compute);
    }
    for (const n of w.nodes) {
      if (compute(n) && !w.disabled(n) && n.temp > sample.peak) {
        sample.peak = n.temp;
        sample.hottest = n.name;
      }
    }
    for (let k = 0; k < w.s.traces.length; k++) {
      const trace = w.s.traces[k];
      if (!sample.route && trace?.tick === w.s.time && !trace.edge && !trace.path.length)
        sample.route = noRoute(w, k);
    }
  }

  // The scheduler can hold work without ever admitting a packet to a queue.
  // Inspect the backlog at cue boundaries, but only flag it if the batch loses.
  function deferred(w) {
    const { active, program } = w.s.career;
    if (!active.clients.some((n) => n.kind === 'batch' && n.backlog)) return '';
    const gpu = w.nodes.find(
      (n) => n.type === 'gpu' && !w.disabled(n) && n.mode !== 'drain' && w.connected.has(n.uid),
    );
    const traffic = cjs ? require('./traffic.js') : Traffic;
    if (!gpu || !traffic.choose(w, 'batch', false, true)) return noRoute(w, true, true);
    if (program[active.cue] === 'hold') return 'Release held work to ' + gpu.name;
    return 'Free batch capacity on ' + gpu.name;
  }

  function queued(w, item, samples) {
    // Priority scheduling can move the oldest job away from the head. Record
    // actual residence time, not queue size alone. A backed-up slow rack can
    // cost more time than a much longer queue at a high-speed switch.
    for (const p of item.queue) {
      if (!p.client) continue;
      const sample = samples[p.cue];
      const wait = w.s.time - p.entered + 1;
      if (wait <= sample.wait) continue;
      sample.wait = wait;
      sample.device = w.label(item);
      sample.upgradable = item.level < 3;
    }
  }

  function report(sample, timeline, hz, batchLost) {
    const { power, capacity, peak, route, powerIssue, wait, device, hottest } = sample;
    const { missed, failed } = timeline;
    let issue = route || powerIssue || '';
    if (!issue && peak >= 83) issue = 'Cool ' + hottest + ' · ' + Math.round(peak) + '°C';
    if (!issue && wait && (missed || failed || (batchLost && wait >= hz / 2))) {
      issue =
        (sample.upgradable ? 'Upgrade ' : 'Split load on ') +
        device +
        ' · ' +
        (wait * 1000) / hz +
        ' ms queued';
    }
    if (!issue && batchLost) issue = sample.deferred;
    return { power, capacity, peak: Math.round(peak), issue, missed };
  }

  function run(w, selection) {
    const { Lab, hz, compute } = cjs ? require('./sim.js') : Network;
    const { start, cueTicks, duration, drainTicks } = cjs ? require('./contracts.js') : Contracts;
    const sim = new Lab(w.s);
    sim.previewing = true;
    const career = sim.s.career;
    career.rules.repeat = false;
    if (!start(sim, selection)) {
      return { error: sim.events.at(-1)?.msg || 'This shift is unavailable.' };
    }

    const samples = Array.from({ length: duration / cueTicks }, () => ({
      power: 0,
      capacity: Infinity,
      peak: 0,
      deficit: 0,
      wait: 0,
    }));
    // The last two seconds only drain work. Count waits against the original
    // cue, but don't extend its six-second power and temperature window.
    let tick = 0;
    for (; tick < duration + drainTicks && career.active; tick++) {
      sim.step();
      if (tick < duration) {
        const sample = samples[Math.floor(tick / cueTicks)];
        measure(sim, sample, compute);
        if ((tick + 1) % cueTicks === 0) sample.deferred = deferred(sim);
      }
      for (const n of sim.nodes) if (n.queue.length) queued(sim, n, samples);
      for (const l of sim.links) if (l.queue.length) queued(sim, l, samples);
    }
    if (tick < duration || career.active || !career.last) return { error: 'The rehearsal could not settle.' };
    const { results, paid, spent, timeline } = career.last;
    const batchLost = results.some((r) => r.kind === 'batch' && !r.won);
    const cues = samples.map((sample, i) => report(sample, timeline[i], hz, batchLost));
    return {
      cues,
      results,
      paid,
      spent,
      goal: career.last.goal,
      service: career.last.service,
      publicBonus: career.last.publicBonus,
      perimeter: career.last.perimeter,
    };
  }

  return { run };
})();

if (typeof module !== 'undefined') module.exports = Forecast;
