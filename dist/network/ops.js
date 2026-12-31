'use strict';

// A policy pass runs once a second, independent of playback speed. Clocks
// and chiller standby are temporary. Purchases are ordinary undoable edits.
const Ops = (() => {
  const cjs = typeof module !== 'undefined' && module.exports;
  const { Lab, cols, compute, hz, kit, price } = cjs ? require('./sim.js') : Network;
  const tools = () => (cjs ? require('./automation.js') : Automation);
  const distance = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  const live = (w, n) => !w.disabled(n) && n.mode !== 'drain' && w.connected.has(n.uid);

  function log(w, text, group = '') {
    const actions = (w.s.career.actions ??= []);
    // Keep the latest setting for each controller, leaving room for the
    // purchases and wiring changes that a player might want to undo.
    if (group) {
      const previous = actions.findIndex((a) => a.startsWith(group));
      if (previous >= 0) actions.splice(previous, 1);
    }
    actions.unshift(group + text);
    if (actions.length > 5) actions.length = 5;
  }

  function patch(w) {
    if (!w.has('autopatch')) return;
    // A rack drained for maintenance must not claim spare switch ports.
    const view = Object.create(w);
    view.disabled = (n) => w.disabled(n) || n.mode === 'drain';
    const { links } = tools().planPatch(view);
    if (!links.length) return;
    w.saveEdit();
    for (const { a, b } of links) w.links.push(w.makeLink(a, b));
    const text = 'Patched ' + links.length + (links.length === 1 ? ' fiber' : ' fibers');
    w.change('link', text);
    log(w, text);
  }

  function overrides(w, clocks, standby) {
    let clock = 0,
      sleep = 0,
      wake = 0;
    for (const n of w.nodes) {
      const mode = clocks?.get(n);
      if (n.opsMode !== mode) {
        if (mode) n.opsMode = mode;
        else delete n.opsMode;
        clock++;
      }
      const off = standby?.has(n) || undefined;
      if (n.sleep !== off) {
        if (off) n.sleep = true;
        else delete n.sleep;
        if (off) sleep++;
        else wake++;
      }
    }
    if (clock || sleep || wake) w.refresh();
    if (standby && (sleep || wake)) log(w, wake ? wake + ' started' : sleep + ' on standby', 'Cooling · ');
    if (clocks && clock) {
      const count = (mode) => [...clocks.values()].filter((m) => m === mode).length;
      log(
        w,
        count('eco') + ' eco · ' + count('normal') + ' normal · ' + count('boost') + ' boost',
        'Clocks · ',
      );
    }
  }

  function reset(w) {
    overrides(w);
  }

  function manage(w, active, rules) {
    if (!rules.thermal && !rules.energy) return reset(w);
    const { cue, loads, board } = active;
    const event = board.event;
    const imminent = event && event.start <= cue + 1 && cue < event.end;
    const heat = active.heat > 0 || (imminent && event.kind === 'heat');
    const racks = w.nodes.filter((n) => compute(n) && live(w, n));
    const base = (n) => w.rate({ ...n, opsMode: 'normal', temp: 34 }) / (w.powerFactor || 1);
    const capacity = (type) => racks.filter((n) => n.type === type).reduce((v, n) => v + base(n), 0);
    const traffic = cjs ? require('./traffic.js') : Traffic;
    const managed = traffic.custom(w);
    const pools = {};
    if (managed)
      for (const service of ['web', 'api', 'ai', 'batch']) {
        const choices =
          service === 'api'
            ? traffic.tiered(w)
              ? traffic.frontEnds(w)
              : []
            : traffic.candidates(w, service);
        const nodes = traffic.available(choices, service).map((e) => e.n);
        pools[service] = { nodes, total: nodes.reduce((sum, n) => sum + base(n), 0) };
      }
    const caches = managed
      ? traffic
          .available(traffic.candidates(w, 'web', true), 'web')
          .map((e) => e.n)
          .filter((n) => n.type === 'cache')
      : [];
    const cpu = capacity('cpu'),
      gpu = capacity('gpu'),
      cache = managed ? caches.reduce((sum, n) => sum + base(n), 0) : capacity('cache');
    const repeat = active.clients?.find((client) => client.kind === 'web')?.repeat ?? 0.3;
    // Include deferred inference batches when reserving headroom. Use real
    // measured traffic too, as a preferred replica can receive an uneven share.
    function forecast(n, [web, ai, batch = 0]) {
      const hits = Math.min(cache, web * repeat);
      if (managed) {
        const share = (service, rate) => (pools[service].nodes.includes(n) ? rate / pools[service].total : 0);
        if (n.type === 'cpu') return share('web', web - hits) + share('api', ai);
        if (n.type === 'gpu') return share('ai', ai) + share('batch', batch);
        return (caches.includes(n) ? hits / cache : 0) + share('ai', ai);
      }
      if (n.type === 'cpu') return (web - hits) / cpu;
      if (n.type === 'gpu') return (ai + batch) / gpu;
      return (hits + (n.inference ? Math.max(0, ai + batch - gpu) : 0)) / cache;
    }
    const demand = new Map();
    const hot = new Set();
    for (const n of racks) {
      const measured = (n.load * w.rate(n)) / base(n);
      const pressure = Math.max(forecast(n, loads[cue]), measured, n.queue.length >= 2 ? 1.1 : 0);
      demand.set(n, pressure);
      const peak = Math.max(pressure, forecast(n, loads[cue + 1] || loads[cue]));
      if (heat || n.temp >= (n.cooled ? 48 : 60) || peak >= (n.cooled ? 0.5 : 0.68)) hot.add(n);
    }
    const chillers = w.nodes.filter((n) => n.type === 'cool' && !w.disabled({ ...n, sleep: false }));
    const standby = rules.thermal ? new Set(chillers) : null;
    if (standby) {
      // Overlapping cooling does not stack. Start the unit covering the
      // most unserved racks first, preferring one that is already running.
      while (hot.size) {
        let best,
          covered = [];
        for (const c of standby) {
          const group = [...hot].filter((n) => distance(n, c) <= c.level + 1);
          if (group.length > covered.length || (group.length === covered.length && best?.sleep && !c.sleep)) {
            best = c;
            covered = group;
          }
        }
        if (!best) break;
        standby.delete(best);
        for (const n of covered) hot.delete(n);
      }
    }
    const clocks = rules.energy ? new Map() : null;
    if (clocks) {
      const cap = imminent && event.kind === 'power' ? Math.min(w.capacity, event.value) : w.capacity;
      let watts = w.watts;
      for (const c of chillers) watts += w.draw({ ...c, sleep: standby?.has(c) }) - w.draw(c);
      // Start at minimum draw. Grant normal clocks in order of need before
      // spending any remaining headroom on turbo for queued or peak work.
      racks.sort((a, b) => demand.get(b) - demand.get(a));
      const draw = (n, opsMode) => w.draw({ ...n, opsMode });
      for (const n of racks) {
        watts += draw(n, 'eco') - w.draw(n);
        clocks.set(n, 'eco');
      }
      for (const mode of ['normal', 'boost']) {
        for (const n of racks) {
          const boost = mode === 'boost';
          const uncooled = standby ? hot.has(n) : !n.cooled;
          if (n.temp >= 80 || (boost && (n.temp >= 73 || (uncooled && heat)))) continue;
          const threshold = boost ? (n.opsMode === mode ? 0.87 : 0.96) : n.opsMode === 'eco' ? 0.69 : 0.57;
          const cost = draw(n, mode) - draw(n, clocks.get(n));
          if (demand.get(n) >= threshold && watts + cost <= cap) {
            watts += cost;
            clocks.set(n, mode);
          }
        }
      }
    }
    overrides(w, clocks, standby);
  }

  function vacancies(w) {
    const bays = [];
    for (let x = 0; x < cols; x++) for (let y = 0; y < w.s.rows; y++) if (!w.at(x, y)) bays.push({ x, y });
    return bays;
  }

  function placement(w, bays) {
    for (const { x, y } of bays) {
      const { cost, error } = tools().preview(w, x, y);
      if (!error) return { cost, x, y };
    }
  }

  function scale(w, active, rules) {
    const { spent = 0, lastBuy = -Infinity } = active.ops || {};
    const reserve = Math.max(0, rules.reserve ?? 200);
    const provision = rules.expand && w.s.career.projects?.includes('provision');
    const budget = Math.min((provision ? 3000 : 1000) - spent, w.s.cash - reserve);
    if (!(budget >= 90) || w.s.time - lastBuy < 5 * hz) return;
    const bays = vacancies(w);

    // Lab emits the purchase toast and tracks the undo snapshot. Book only
    // successful purchases, retaining the cooldown across save and resume.
    function buy(cost, text, run) {
      if (cost > budget || !run()) return false;
      active.ops = { lastBuy: w.s.time, spent: spent + cost };
      log(w, text + ' · −' + cost);
      return true;
    }
    function upgrade(n) {
      buy(price(n), w.label(n) + ' → L' + (n.level + 1), () => w.upgrade(n.uid));
    }
    function install(type, bay) {
      buy(kit[type].cost, 'Added ' + kit[type].name, () => w.install(type, bay.x, bay.y));
    }
    function expandForPod(print) {
      const row = w.expansion;
      if (!row || row.cost >= budget) return;
      // Test the next legal row in isolation. A pod can straddle the old
      // boundary, so retry every free anchor, including the previous rows.
      const build = new Lab(w.s);
      if (!build.expand()) return;
      const plan = placement(build, vacancies(build));
      if (!plan || row.cost + plan.cost > budget) return;
      const cost = row.cost + plan.cost;
      if (!tools().paste(build, plan.x, plan.y)) return;
      const additions = build.nodes.slice(w.nodes.length);
      if (build.watts > build.capacity || !additions.every((n) => build.connected.has(n.uid))) return;
      if (w.s.cash - build.s.cash !== cost) return;

      // Commit as one edit: no paid empty row if the new pod couldn't
      // connect, and no waiting for the next scale pass to fill its bays.
      const text = 'Row ' + row.name + ' + ' + print.name + ' pod';
      return buy(cost, text, () => {
        w.saveEdit();
        w.nodes.push(...additions);
        w.links.push(...build.links.slice(w.links.length));
        w.s.next = build.s.next;
        w.s.rows = build.s.rows;
        w.s.cash = build.s.cash;
        return w.change('install', text + ' online');
      });
    }
    function power(extra = 0, followUp = 0) {
      // More UPS hardware cannot lift a utility cap.
      if (w.watts + extra > (active.limit ?? Infinity) || w.supply >= (active.limit ?? Infinity)) return;
      const ups = w.nodes.find((n) => n.type === 'power' && !w.disabled(n) && n.level < 3);
      if (ups && price(ups) + followUp <= budget && (price(ups) <= kit.power.cost || !bays.length))
        upgrade(ups);
      else if (bays.length && kit.power.cost + followUp <= budget) install('power', bays[0]);
    }
    if (w.watts > w.capacity) return power();
    const warm = w.nodes.filter((n) => compute(n) && live(w, n) && n.temp >= 73 && !n.cooled);
    if (warm.length) {
      const choices = [
        ...bays.map((bay) => ({ bay, radius: 2, cost: kit.cool.cost, watts: kit.cool.watts })),
        ...w.nodes
          .filter((n) => n.type === 'cool' && n.level < 3 && !w.disabled(n))
          .map((n) => ({
            bay: n,
            radius: n.level + 2,
            cost: price(n),
            watts: w.draw({ ...n, level: n.level + 1 }) - w.draw(n),
          })),
      ];
      for (const c of choices) c.cover = warm.filter((n) => distance(n, c.bay) <= c.radius).length;
      const c = choices
        .filter((c) => c.cover && c.cost <= budget)
        .sort((a, b) => b.cover - a.cover || a.cost - b.cost)[0];
      if (c) {
        if (w.watts + c.watts > w.capacity) return power(c.watts, c.cost);
        return c.bay.uid ? upgrade(c.bay) : install('cool', c.bay);
      }
    }

    // A busy but free-flowing cable is fine. Require evidence of a queue
    // and rank candidates by the approximate waiting time they add.
    const jammed = w.all.filter((n) => {
      if (n.load < 0.9 || n.queue.length < (n.load >= 0.99 ? 1 : 3)) return false;
      if (n.type === 'fiber') return !w.disabled(n) && live(w, w.by(n.a)) && live(w, w.by(n.b));
      return live(w, n) && (compute(n) || ['edge', 'switch', 'relay'].includes(n.type));
    });
    const delay = (n) => n.queue.length / w.rate(n);
    jammed.sort((a, b) => delay(b) - delay(a));
    for (const n of jammed) {
      if (n.level < 3 && price(n) <= budget) {
        const extra = n.type === 'fiber' ? 0 : w.draw({ ...n, level: n.level + 1 }) - w.draw(n);
        if (w.watts + extra > w.capacity) return power(extra, price(n));
        return upgrade(n);
      }
      if (!compute(n) || !w.has('modules') || w.s.dispatch === 'primary') continue;
      const print = w.s.research.print;
      if (!print?.cells?.some((p) => p?.type === n.type && p.mode !== 'drain')) continue;
      const uplink = w.nodes.some(
        (v) =>
          ['edge', 'switch', 'relay'].includes(v.type) && live(w, v) && w.adjacent(v).length < w.ports(v),
      );
      if (!uplink) continue;
      const plan = placement(w, bays);
      if (!plan) {
        if (provision && expandForPod(print)) return;
        continue;
      }
      const { cost, x, y } = plan;
      if (cost > budget || print.cells.length > w.ports(print.cells[0])) continue;
      const extra = print.cells.reduce((sum, p) => sum + w.draw(p), 0);
      if (w.watts + extra > w.capacity) return power(extra, cost);
      return buy(cost, 'Cloned ' + print.name, () => tools().paste(w, x, y));
    }
  }

  function tick(w) {
    const { active, rules } = w.s.career;
    if (!active) return reset(w);
    if (rules.wiring) patch(w);
    manage(w, active, rules);
    if (rules.scale) scale(w, active, rules);
  }
  return { tick, reset };
})();
if (typeof module !== 'undefined') module.exports = Ops;
