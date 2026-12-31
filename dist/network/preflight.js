'use strict';

// Run a private copy of the real hall. Keep queues, current temperature,
// unfinished work, routing choices and power constraints intact.
function preflight(lab) {
  const node = typeof module !== 'undefined' && module.exports;
  const { Lab, hz } = node ? require('./sim.js') : Network;
  const traffic = node ? require('./traffic.js') : Traffic;
  const surge = node ? require('./surge.js') : Surge;
  const w = new Lab(lab.s),
    s = w.s,
    r = s.surge;
  if (s.career.engaged || Number.isInteger(s.incident) || (r && r.state !== 'build')) return null;
  if (s.freeBuild) w.advance();
  if (r) surge.start(w);
  const demand = w.m.slice(1, 3);
  const seconds = r ? 16 : 18;
  const problems = new Map();
  const flag = (key, label, action, rank = 0) => {
    if ((problems.get(key)?.rank ?? -1) < rank) problems.set(key, { key, label, action, rank });
  };
  const record = () => {
    if (w.ingress.facility) {
      const issue = (node ? require('./site.js') : Site).issue(w);
      if (issue) flag('site', 'Operations', issue, 270);
    }
    if (w.ingress.perimeter) {
      const edge = node ? require('./edge.js') : Edge;
      const issue = edge.issue(w, ['web', 'ai']);
      if (issue) flag('edge', 'Firewall', issue, 260);
    }
    if (w.factor < 1) {
      const gap = w.watts - w.capacity;
      flag('power', gap + ' kW short', 'Install a UPS or switch a rack to Eco.', 300 + gap);
    }
    for (const n of w.all) {
      const name = w.label(n);
      if (!n.off && ['cpu', 'gpu', 'cache', 'switch'].includes(n.type) && !w.connected.has(n.uid))
        flag(n.uid, name + ' is isolated', 'Patch this device to a live path.', 100);
      if (n.temp >= 83 || (w.m[6] === 'heat' && n.temp >= 75))
        flag(n.uid, name + ' reaches ' + Math.round(n.temp) + '°C', 'Add cooling within two bays.', n.temp);
      if (n.queue.length > 1)
        flag(
          n.uid,
          name + ' · queue of ' + n.queue.length,
          n.level < 3
            ? 'Inspect and upgrade or split the traffic.'
            : 'Add a parallel path to share the load.',
          n.queue.length,
        );
    }
  };
  let drill = '';
  for (let tick = 0; tick < seconds * hz; tick++) {
    if (w.fault && !w.outage && tick >= 2 * hz && w.stats().good && w.test()) drill = w.label(w.by(s.trial));
    w.step();
    if (tick % 5 === 0) record();
    if (s.ready) break;
  }
  const stats = w.stats();
  const pass = r ? r.points > 0 : s.ready;
  const ok = r ? r.ok : stats.ok,
    sent = r ? r.sent : stats.sent;
  const rates = ok.map((v, k) => (sent[k] ? (100 * v) / sent[k] : 0));
  if (!pass)
    for (const [k, type] of ['cpu', 'gpu'].entries()) {
      if (!traffic.choose(w, k ? 'ai' : 'web', false, true))
        flag(type, (k ? 'AI' : 'Web') + ' has no route', 'Check LTM pool membership and switch paths.', 250);
    }
  return {
    name: w.m[0],
    pass,
    rates,
    sent,
    ok,
    demand,
    drill,
    hint: w.m[5],
    issues: [...problems.values()].sort((a, b) => b.rank - a.rank).slice(0, 4),
  };
}
if (typeof module !== 'undefined') module.exports = preflight;
