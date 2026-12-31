'use strict';

const Automation = (() => {
  const { Lab, kit, cols, price, id } =
    typeof module !== 'undefined' && module.exports ? require('./sim.js') : Network;
  const fabric = (n) => n?.type === 'switch' || n?.type === 'relay';
  const endpoint = (n) => kit[n?.type]?.ports > 0 && n.type !== 'edge' && !fabric(n);
  const distance = (u, v) => Math.abs(u.x - v.x) + Math.abs(u.y - v.y);
  const lockedPatch = 'Research Auto patch first.';
  const lockedPods = 'Research Modules first.';

  // Keep proposed links in a private graph so hovering the tool never changes
  // live routes. A disabled cable still occupies a physical port.
  function planPatch(w) {
    const links = [];
    if (!w.has('autopatch')) return { links, error: lockedPatch };
    const gateway = w.ingress;
    // Never let auto-patch expose a private worker by adding a shared uplink.
    const reserved = (n) =>
      n?.ltm?.zone === 'private' || (n?.vlan && n.vlan !== 'trunk') || (n?.role && n.role !== 'plain');
    const protectedRack = (n) => w.adjacent(n).some((l) => reserved(w.by(l.a === n.uid ? l.b : l.a)));
    const active = w.nodes.filter((n) => !w.disabled(n));
    const switches = active.filter((n) => fabric(n) && !reserved(n));
    const racks = active.filter((n) => endpoint(n) && !protectedRack(n));
    const neighbors = new Map(w.nodes.map((n) => [n, new Set()]));
    const free = new Map(w.nodes.map((n) => [n, w.ports(n) - w.adjacent(n).length]));
    function connect(u, v) {
      neighbors.get(u).add(v);
      neighbors.get(v).add(u);
    }
    for (const l of w.links) {
      const u = w.by(l.a),
        v = w.by(l.b);
      if (!w.disabled(l) && !w.disabled(u) && !w.disabled(v) && !reserved(u) && !reserved(v)) connect(u, v);
    }
    function reachable(skip, start = gateway) {
      const seen = new Set([start]);
      for (const u of seen) {
        if (u !== start && !fabric(u)) continue;
        for (const v of neighbors.get(u)) if (v !== skip) seen.add(v);
      }
      return seen;
    }
    function canLink(u, v) {
      return free.get(u) > 0 && free.get(v) > 0 && !neighbors.get(u).has(v) && !w.by(id(u.uid, v.uid));
    }
    function add(u, v) {
      links.push({ a: u.uid, b: v.uid });
      connect(u, v);
      for (const n of [u, v]) free.set(n, free.get(n) - 1);
    }
    function nearest(u, options) {
      return options
        .filter((v) => canLink(u, v))
        .sort((a, b) => distance(u, a) - distance(u, b) || free.get(b) - free.get(a) || a.uid - b.uid)[0];
    }

    // One uplink brings a whole disconnected group of switches online.
    // Use a working switch as the upstream only after the gateway fills up.
    let live = reachable();
    for (const sw of switches) {
      if (live.has(sw)) continue;
      const upstream = canLink(sw, gateway)
        ? gateway
        : nearest(
            sw,
            switches.filter((n) => live.has(n)),
          );
      if (upstream) {
        add(upstream, sw);
        live = reachable();
      }
    }
    const online = switches.filter((sw) => live.has(sw));
    for (const rack of racks) {
      if (live.has(rack)) continue;
      const sw = nearest(rack, online);
      if (sw) add(sw, rack);
    }

    // Two switches on the same trunk still share a point of failure. If a
    // cross-link is already present, give the second branch its own uplink.
    if (racks.length && neighbors.get(gateway).size === 1) {
      const second = nearest(gateway, online);
      if (second) add(gateway, second);
    }

    // Internal jobs cannot hop through the internet gateway. Join separate
    // fabrics only when a machine actually lacks a route to its input.
    const inputs = { capture: ['cpu'], trainer: ['capture', 'gpu'], registry: ['trainer'] };
    for (const sink of racks) {
      if (!neighbors.get(sink).size || sink.mode === 'drain') continue;
      for (const type of inputs[sink.type] || []) {
        const sources = racks.filter(
          (rack) =>
            rack.mode !== 'drain' &&
            (rack.type === type || (type === 'gpu' && rack.type === 'cache' && rack.inference)),
        );
        const branch = reachable(gateway, sink);
        if (!sources.length || sources.some((n) => branch.has(n))) continue;
        const remote = new Set();
        for (const source of sources) for (const n of reachable(gateway, source)) remote.add(n);
        const from = online.filter((n) => branch.has(n));
        const to = online.filter((n) => remote.has(n));
        for (const u of [sink, ...from]) {
          const v = nearest(u, to);
          if (v) {
            add(u, v);
            break;
          }
        }
      }
    }
    // Only add a backup if it covers every switch outage that would currently
    // isolate this rack. Racks with the fewest alternatives get first choice.
    const failures = online.map((sw) => reachable(sw));
    const options = [];
    for (const rack of racks) {
      if (!free.get(rack) || !neighbors.get(rack).size) continue;
      const risks = failures.filter((seen) => !seen.has(rack));
      if (!risks.length) continue;
      const candidates = online.filter((sw) => canLink(rack, sw) && risks.every((seen) => seen.has(sw)));
      options.push({ rack, candidates });
    }
    options.sort((a, b) => a.candidates.length - b.candidates.length);
    for (const { rack, candidates } of options) {
      const backup = nearest(rack, candidates);
      if (backup) add(backup, rack);
    }
    return { links, error: '' };
  }

  function autoPatch(w) {
    const { links, error } = planPatch(w);
    if (!links.length) return w.fail(error || 'No new paths available. Check switch capacity.');
    w.saveEdit();
    for (const { a, b } of links) w.links.push(w.makeLink(a, b));
    return w.change('link', 'Patched ' + links.length + (links.length === 1 ? ' fiber' : ' fibers'));
  }

  function copy(w, uid) {
    if (!w.has('modules')) return w.fail(lockedPods);
    const root = w.by(uid);
    if (!fabric(root)) return w.fail('Select a switch or relay to copy.');
    const cell = (n) => ({
      type: n.type,
      dx: n.x - root.x,
      dy: n.y - root.y,
      level: n.level,
      mode: n.mode,
      ...(n.role ? { role: n.role } : {}),
      ...(n.vlan ? { vlan: n.vlan } : {}),
      ...(n.bus ? { bus: n.bus } : {}),
      ...(n.zone ? { zone: n.zone } : {}),
      ...(n.ltm ? { ltm: { ...n.ltm } } : {}),
    });
    const cells = [cell(root)];
    for (const link of w.adjacent(root)) {
      const rack = w.by(link.a === uid ? link.b : link.a);
      if (endpoint(rack)) {
        const part = { ...cell(rack), fiber: link.level };
        if (rack.type === 'cache' && rack.inference) part.inference = true;
        cells.push(part);
      }
    }
    w.s.research.print = { name: root.name, cells };
    return w.change('select', 'Copied ' + root.name + ' · Select an empty bay to place the pod.');
  }

  const levelOK = (n) => Number.isInteger(n) && n >= 1 && n <= 3;
  function upgrades(type, target) {
    let cost = 0;
    for (let level = 1; level < target; level++) cost += price({ type, level });
    return cost;
  }
  function preview(w, x, y) {
    const cells = [];
    let cost = 0,
      error = '';
    if (!w.has('modules')) return { cells, cost, error: lockedPods };
    const print = w.s.research.print;
    if (!Array.isArray(print?.cells) || !print.cells.length)
      return { cells, cost, error: 'Copy a switch or relay first.' };
    const reserved = new Set();
    for (const [i, part] of print.cells.entries()) {
      if (
        !part ||
        !levelOK(part.level) ||
        !Number.isInteger(part.dx) ||
        !Number.isInteger(part.dy) ||
        (i === 0 ? !fabric(part) || part.dx || part.dy : !endpoint(part) || !levelOK(part.fiber))
      )
        return { cells: [], cost: 0, error: 'Invalid pod. Copy the equipment again.' };
      const { type, level } = part;
      if (['relay', 'capture', 'trainer', 'registry'].includes(type) && !w.has(type))
        error ||= 'Research ' + kit[type].name + ' first.';
      if ((part.mode === 'auto' && !w.has('governor')) || (part.inference && !w.has('cloud')))
        error ||= 'Research the copied operating mode first.';
      cost += kit[type].cost + upgrades(type, level) + (i ? upgrades('fiber', part.fiber) : 0);
      const cx = x + part.dx,
        cy = y + part.dy;
      cells.push({ type, x: cx, y: cy });
      if (!Number.isInteger(cx) || !Number.isInteger(cy) || cx < 0 || cx >= cols || cy < 0 || cy >= w.s.rows)
        error ||= 'The pod extends outside the hall.';
      else if (reserved.has(cy * cols + cx) || w.at(cx, cy)) error ||= 'The pod needs empty bays.';
      reserved.add(cy * cols + cx);
    }
    if (w.s.cash < cost) error ||= 'Need ' + (cost - w.s.cash) + ' more credits.';
    return { cells, cost, error };
  }

  function paste(w, x, y) {
    const { cells, cost, error } = preview(w, x, y);
    if (error) return w.fail(error);
    // Stage purchases on an isolated Lab. All normal limits and purchase
    // prices apply, with no partial edits or lost undo entries on failure.
    const build = new Lab(w.s);
    const failed = () => w.fail(build.events.at(-1)?.msg || 'Could not place this pod.');
    function raise(uid, level) {
      while (build.by(uid).level < level) if (!build.upgrade(uid)) return false;
      return true;
    }
    let root;
    for (const [i, cell] of cells.entries()) {
      const part = w.s.research.print.cells[i];
      if (!build.install(cell.type, cell.x, cell.y)) return failed();
      const n = build.at(cell.x, cell.y);
      if (w.ingress.facility)
        for (const key of ['role', 'vlan', 'bus', 'zone']) if (part[key]) n[key] = part[key];
      if (part.ltm) n.ltm = { ...part.ltm };
      if (!raise(n.uid, part.level)) return failed();
      if (part.mode && part.mode !== 'normal' && !build.set(n.uid, 'mode', part.mode)) return failed();
      if (part.inference && !build.set(n.uid, 'inference', true)) return failed();
      if (!i) root = n;
      else if (!build.patch(root.uid, n.uid) || !raise(id(root.uid, n.uid), part.fiber)) return failed();
    }
    const internal = root.ltm?.zone === 'private';
    const candidates = build.nodes.filter(
      (n) =>
        fabric(n) && n !== root && build.connected.has(n.uid) && (n.ltm?.zone === 'private') === internal,
    );
    candidates.sort((a, b) => distance(root, a) - distance(root, b));
    const uplink = (internal ? candidates : [build.ingress, ...candidates]).find(
      (n) => !build.patchError(n.uid, root.uid),
    );
    if (uplink && !build.patch(uplink.uid, root.uid)) return failed();
    if (w.s.cash - build.s.cash !== cost) return w.fail('The pod price changed. Copy it again.');
    w.saveEdit();
    w.nodes.push(...build.nodes.slice(w.nodes.length));
    w.links.push(...build.links.slice(w.links.length));
    w.s.next = build.s.next;
    w.s.cash = build.s.cash;
    return w.change('install', root.name + (uplink ? ' pod online' : ' pod placed · Needs an uplink'));
  }

  return { planPatch, autoPatch, copy, preview, paste };
})();
if (typeof module !== 'undefined') module.exports = Automation;
