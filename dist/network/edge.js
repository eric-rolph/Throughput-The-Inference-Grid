'use strict';

// The perimeter is upstream of the hall. Only misses and unfiltered traffic
// enter the LTM. Keep counters outside the design so undo can't replay work.
const Edge = (() => {
  const plans = {
    off: { rate: 0, cost: 0 },
    metro: { rate: 6, cost: 90 },
    global: { rate: 16, cost: 220 },
  };
  const defaults = { web: 'open', ai: 'open', batch: 'open', cdn: 'off', feed: 'normal' };
  const settings = (w) => w.ingress.perimeter || defaults;
  const active = (w) => !!w.ingress.perimeter;
  const inspecting = (p) => [p.web, p.ai, p.batch].includes('inspect');
  const capacity = (w) => Math.floor(w.rate(w.ingress));
  const ttl = 12 * 20;
  function blank() {
    return {
      repeats: 0,
      hits: 0,
      blocked: 0,
      noise: 0,
      denied: 0,
      overload: 0,
      origin: 0,
      inspected: 0,
      expires: 0,
      generation: 0,
      filter: null,
      delivery: null,
    };
  }
  const stats = (w) => w.s.perimeterStats || blank();
  function reset(w) {
    if (!w.s.perimeterStats) return;
    for (const n of w.all) for (const p of n.queue) delete p.fill;
    delete w.s.perimeterStats;
  }
  function invalidate(w) {
    const r = w.s.perimeterStats;
    if (r) {
      r.delivery = null;
      r.expires = 0;
      r.generation++;
    }
  }
  function configure(w, key, value) {
    if (Number.isInteger(w.s.incident) || !Object.hasOwn(defaults, key)) return false;
    const prev = settings(w);
    const next = { ...prev, [key]: value };
    if (key === 'feed' && (w.s.career.active || w.s.surge || !w.s.wins.length)) return false;
    const allowed =
      key === 'feed'
        ? ['normal', 'public']
        : key === 'cdn'
          ? Object.keys(plans)
          : ['open', 'inspect', 'deny'];
    if (!allowed.includes(value) || prev[key] === value) return false;
    const cost = plans[next.cdn].cost - plans[prev.cdn].cost;
    if (cost > w.s.cash) return w.fail('Need ' + (cost - w.s.cash) + ' more credits.');
    w.saveEdit();
    w.s.cash -= cost;
    if (key === 'cdn') invalidate(w);
    if (Object.keys(defaults).every((k) => defaults[k] === next[k])) delete w.ingress.perimeter;
    else w.ingress.perimeter = next;
    return w.change('select');
  }

  // One second of burst capacity, replenished on the simulation's 50 ms clock.
  function tick(w) {
    if (!active(w)) return;
    const r = (w.s.perimeterStats ??= blank());
    const p = settings(w);
    const rate = plans[p.cdn].rate;
    const limit = capacity(w);
    r.delivery = Math.min(rate, (r.delivery ?? rate) + rate / 20);
    r.filter = Math.min(limit, (r.filter ?? limit) + limit / 20);
  }
  function background(w) {
    if (settings(w).feed !== 'public') return;
    if (w.s.elapsed % 5 === 0) w.arrive(0, null, true);
    if (w.s.elapsed % 10 === 2) w.arrive(1, null, true);
  }
  function admit(w, p, repeat) {
    const rule = settings(w);
    const r = (w.s.perimeterStats ??= blank());
    const policy = rule[p.client || (p.k ? 'ai' : 'web')];
    if (p.noise) r.noise++;
    if (policy === 'inspect') {
      if (r.filter < 1 - 1e-7) {
        if (!p.noise) r.overload++;
        return 'Firewall capacity';
      }
      r.filter = Math.max(0, r.filter - 1);
      r.inspected++;
    }
    if (policy === 'deny' || (p.noise && policy === 'inspect')) {
      if (p.noise) r.blocked++;
      else r.denied++;
      return 'Firewall denied';
    }
    if (p.noise) return '';
    if (repeat && rule.cdn !== 'off') {
      r.repeats++;
      if (r.expires > w.s.time && r.delivery >= 1 - 1e-7) {
        r.delivery = Math.max(0, r.delivery - 1);
        r.hits++;
        return 'CDN';
      }
      if (r.expires <= w.s.time) p.fill = r.generation;
    }
    r.origin++;
    return '';
  }
  // Popular web content is a single working set per order or signed shift.
  // Purges invalidate in-flight fills as well as the currently served copy.
  function fill(w, p) {
    const r = w.s.perimeterStats;
    if (r && p.fill === r.generation && r.expires <= w.s.time && settings(w).cdn !== 'off')
      r.expires = w.s.time + ttl;
  }
  function issue(w, services) {
    const p = settings(w);
    for (const k of services)
      if (p[k] === 'deny')
        return 'Allow ' + { web: 'Web', ai: 'Inference', batch: 'Render' }[k] + ' in the edge firewall';
    if (w.s.log.some((e) => e.edge === 'Firewall capacity'))
      return 'Upgrade GW-01 for more firewall capacity';
    if (p.feed === 'public' && (p.web === 'open' || p.ai === 'open'))
      return 'Inspect public Web and Inference traffic';
    return '';
  }
  return {
    plans,
    active,
    inspecting,
    settings,
    capacity,
    configure,
    tick,
    background,
    admit,
    fill,
    stats,
    reset,
    invalidate,
    issue,
  };
})();
if (typeof module !== 'undefined') module.exports = Edge;
