'use strict';
(() => {
  const $ = (id) => document.getElementById(id),
    { Lab, kit, compute, hz, id, price, clamp, missions, mission, reserve, medals } = Network;
  const paths = {
    shield: 'M12 2 3 6v6q0 6 9 10 9-4 9-10V6z M8 12l3 3 5-6',
    globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20',
    routes: 'M3 2h6v6H3zM15 2h6v6h-6zM9 16h6v6H9zM6 8v4h12V8m-6 4v4',
    surge: 'M1 13h5l3-9 5 16 3-10 2 3h4',
    chip: 'M5 5h14v14H5z M9 9h6v6H9z M8 2v3m4-3v3m4-3v3M8 19v3m4-3v3m4-3v3M2 8h3m-3 4h3m-3 4h3M19 8h3m-3 4h3m-3 4h3',
    lock: 'M5 10h14v11H5z M8 10V7a4 4 0 1 1 8 0v3M12 14v3',
    cloud: 'M7 19h-1a5 5 0 0 1-1-10 7 7 0 0 1 13.6-1A5.6 5.6 0 0 1 18 19h-1M12 22V12m-4 4 4-4 4 4',
    coin: 'M12 2 21 7v10l-9 5-9-5V7z M15 9h-5l-2 3 2 3h5',
    power: 'M14 2 4 14h7l-1 8 10-12h-7z',
    timer: 'M21 14a9 9 0 1 1-18 0 9 9 0 1 1 18 0M10 2h4m-2 3V2m0 12 4-5m2-2 2-2',
    pulse: 'M2 12h5l4-9 4 17 3-8h4',
    heat: 'M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0M12 9v8',
    menu: 'M3 6h18M3 12h18M3 18h18',
    pause: 'M8 5v14M16 5v14',
    plus: 'M4 12h16M12 4v16',
    hall: 'M2 5h20v14H2zM6 9h3v6H6zM15 9h3v6h-3z',
    help: 'M22 12a10 10 0 11-20 0 10 10 0 1120 0 M9 9a3 3 0 116 0c0 3-3 2-3 5 M12 17v.1',
    hint: 'M9 21h6M9 17c0-3-4-3-4-8a7 7 0 1114 0c0 5-4 5-4 8zM12 17v-6m-2-2 2 2 2-2',
    close: 'M5 5l14 14M19 5 5 19',
    next: 'M9 5l7 7-7 7',
    sound: 'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 4q8 8 0 16',
    mute: 'M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6-6 6',
    patch: 'M7 3h6v6H7zM10 9v7a4 4 0 0 0 8 0v-3M8 1v2m4-2v2m4 4h4v6h-4zm1-2v2m2-2v2M3 6v6m0 3v1',
    inspect: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6M7 10h6m-3-3v6',
    remove: 'M4 7h16M10 4h4M6 7l1 14h10l1-14M10 10v7m4-7v7',
    undo: 'M4 9h10a6 6 0 0 1 0 12h-3M9 4 4 9l5 5',
    check: 'M4 12l5 5L20 6',
    warn: 'M12 2 1 21h22zM12 9v5m0 3v.1',
  };
  const icon = (name) =>
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="' +
    (name === 'pause' ? 4 : 2) +
    '" stroke-linejoin="round" stroke-linecap="round"><path d="' +
    paths[name] +
    '"/></svg>';
  const show = (key, v) => {
    const el = $(key);
    if (el && el.contentCache !== v) {
      el.innerHTML = v;
      el.contentCache = v;
    }
  };
  const storeKey = 'throughput.network.';
  let storage = true;
  const read = (k, alt) => {
    try {
      return JSON.parse(localStorage.getItem(storeKey + k)) ?? alt;
    } catch {
      return alt;
    }
  };
  const write = (k, v) => {
    try {
      localStorage.setItem(storeKey + k, JSON.stringify(v));
    } catch {
      storage = false;
    }
  };
  let w;
  try {
    const slot = read('slot');
    w = new Lab(read(['hunt', 'surge'].includes(slot) ? slot : 'save'));
  } catch {
    w = new Lab();
  }
  const prefs = read('options', {
    muted: false,
    music: 0.45,
    effects: 0.68,
    reduced: matchMedia('(prefers-reduced-motion:reduce)').matches,
  });
  const g = {
    lab: w,
    tool: w.s.stage || w.s.career.engaged ? 'inspect' : 'patch',
    origin: null,
    selected: null,
    overlay: '',
    reduced: prefs.reduced,
    src: (t) => globalThis.networkArt?.[t] || 'network/props/' + t + '.png',
  };
  const sound = new NetworkAudio();
  const tray = ['patch', 'inspect', 'switch', 'cpu', 'gpu', 'cache', 'power', 'cool', 'remove', 'undo'];
  const toolName = (t) =>
    kit[t]?.name || { patch: 'Patch', inspect: 'Inspect', remove: 'Recycle', undo: 'Undo' }[t];
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const time = (t) => Math.floor(t / hz / 60) + ':' + String(Math.floor(t / hz) % 60).padStart(2, '0');
  const awards = () => w.s.wins.filter((v) => v.stage < 8).reduce((n, v) => n + medals(v), 0);
  const action = (k, txt, cls = 'flat') =>
    '<button class="' + cls + '" data-action="' + k + '">' + txt + '</button>';
  const row = (key, value) => '<div class="row data"><span>' + key + '</span><b>' + value + '</b></div>';
  const stat = (label, on) =>
    '<div class="check ' + (on ? 'ok' : '') + '">' + (on ? icon('check') : '<i></i>') + label + '</div>';
  const hunting = () => Number.isInteger(w.s.incident);
  const elapsed = () => Math.max(0, w.s.time - (w.s.incidentStart || 0));
  const save = () => {
    const slot = w.s.surge ? 'surge' : hunting() ? 'hunt' : 'save';
    write(slot, w.s);
    write('slot', slot);
  };
  const siteUI = SiteUI(icon, g.src);
  const trafficUI = TrafficUI(icon, g.src);
  const rush = SurgeUI(icon, action, fmt);
  const bestTimes = read('personalBests', [null, null, null]);
  const pop = $('modal'),
    stage = $('stage');
  let speed = 1,
    previous = 1,
    pointer = null,
    detailKey = '',
    timer,
    page = '',
    lastTick = performance.now(),
    acc = 0,
    prevUi = 0,
    lastSave = 0;
  function mix() {
    sound.setMix(prefs.muted ? 0 : prefs.music, prefs.muted ? 0 : prefs.effects);
    show('sound', icon(prefs.muted ? 'mute' : 'sound'));
    g.reduced = prefs.reduced;
    document.body.classList.toggle('reduced', prefs.reduced);
    write('options', prefs);
  }
  mix();
  for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = icon(el.dataset.icon);
  $('bench').innerHTML = tray
    .map(
      (t, i) =>
        '<button data-tool="' +
        t +
        '" class="' +
        (kit[t] ? 'gear' : 'utility') +
        '" aria-label="' +
        toolName(t) +
        '"><kbd>' +
        ((i + 1) % 10) +
        '</kbd>' +
        (kit[t] ? '<img draggable="false" src="' + g.src(t) + '" alt="">' : icon(t)) +
        '<strong>' +
        toolName(t) +
        '</strong>' +
        (kit[t] ? '<small>' + icon('coin') + kit[t].cost + '</small>' : '') +
        '</button>',
    )
    .join('');
  const researchUI = ResearchUI(g, icon, action);
  const hall = new Hall(g);
  function toast(msg, bad = false) {
    clearTimeout(timer);
    $('toast').textContent = msg;
    $('toast').className = 'visible' + (bad ? ' bad' : '');
    timer = setTimeout(() => ($('toast').className = ''), bad ? 3100 : 1800);
  }
  function events() {
    if (w.s.career.engaged && w.events.some((e) => ['install', 'link'].includes(e.kind))) {
      if (w.s.rows * 7 !== hall.slots.length) hall.resize();
      else hall.layout();
    }
    for (const e of w.events) {
      if (e.kind === 'sitePause') {
        openSite();
        save();
        continue;
      }
      if (e.kind === 'wave') {
        const r = w.s.surge;
        write(rush.key(r), Math.max(r.score, read(rush.key(r), 0)));
        save();
        sound.play(r.points ? 'win' : 'recover');
        dialog('waveResult');
        continue;
      }
      if (e.kind === 'settled') {
        save();
        sound.play(w.s.career.last.paid ? 'win' : 'recover');
        openMarket('receipt');
        continue;
      }
      if (e.kind === 'deliver') {
        const n = w.by(e.uid);
        if (n) sound.play('deliver', (n.x - 3) / 4);
      } else {
        sound.play(e.kind);
        if (e.kind === 'win') {
          if (hunting()) {
            const ix = w.s.incident;
            bestTimes[ix] = Math.min(bestTimes[ix] || Infinity, elapsed());
            write('personalBests', bestTimes);
          }
          save();
          dialog('win');
        } else if (e.msg) toast(e.msg, e.kind === 'fail' || e.kind === 'warning');
      }
    }
    w.events.length = 0;
  }
  function pick(tool) {
    g.moving = null;
    if (hunting() && kit[tool]) return toast('Fault hunt uses installed hardware only.');
    if (tool === 'undo') {
      if (w.undo()) {
        g.origin = g.selected = null;
        redraw();
      } else events();
      return;
    }
    g.tool = tool;
    g.origin = null;
    g.selected = null;
    pointer = null;
    hall.dragAt = null;
    $('hover').hidden = true;
    hall.hover = null;
    update();
  }
  function inspect(uid) {
    g.moving = null;
    g.selected = uid;
    g.origin = null;
    g.tool = 'inspect';
    detailKey = '';
    sound.play('select');
    update();
  }
  function redraw() {
    events();
    hall.hover = null;
    hall.dragAt = null;
    if (w.s.rows !== hall.slots.length / 7) hall.resize();
    else hall.layout();
    update();
    save();
  }
  function patch(u, v) {
    if (w.by(id(u, v))) {
      inspect(id(u, v));
      return;
    }
    if (w.patch(u, v)) {
      hall.flash('link', id(u, v));
      g.origin = null;
      if (w.s.stage === 0) g.tool = 'inspect';
      redraw();
    } else events();
  }
  function hit(p) {
    const el = document.elementFromPoint(p.clientX, p.clientY)?.closest('[data-cell],[data-wire]');
    const rect = stage.getBoundingClientRect(),
      q = { x: p.clientX - rect.x, y: p.clientY - rect.y };
    if (g.moving) {
      const x = Math.floor((q.x - hall.px) / hall.cw);
      const y = Math.floor((q.y - hall.py) / hall.ch);
      if (x < 0 || x >= Network.cols || y < 0 || y >= w.s.rows) return { q };
      return { uid: w.at(x, y)?.uid, x, y, q };
    }
    const [x, y] = (el?.dataset.cell || '').split(',').map(Number);
    const uid = el?.dataset.uid
      ? +el.dataset.uid
      : (el?.dataset.wire ?? (kit[g.tool] || g.tool === 'paste' ? null : hall.hit(q)));
    return { uid, x, y, q };
  }
  function movable(n) {
    return n && !hunting() && n.type !== 'fiber' && n.type !== 'edge' && n.uid !== w.s.trial;
  }
  function relocate(x, y) {
    const uid = g.moving;
    pick('inspect');
    if (w.move(uid, x, y)) {
      hall.flash('install', uid);
      redraw();
    } else events();
  }
  function use({ uid, x, y }) {
    if (g.moving) return relocate(x, y);
    const n = w.by(uid);
    if (g.tool === 'paste' && Number.isInteger(y)) {
      if (Automation.paste(w, x, y)) {
        pick('inspect');
        redraw();
      } else events();
      return;
    }
    if (g.tool === 'remove') {
      if (n && w.remove(uid)) redraw();
      else events();
      return;
    }
    if (g.tool === 'patch' && n && kit[n.type]?.ports) {
      if (g.origin === uid) {
        inspect(uid);
        return;
      }
      if (g.origin) patch(g.origin, uid);
      else {
        g.origin = uid;
        sound.play('select');
        update();
      }
    } else if (n) inspect(uid);
    else if (kit[g.tool] && Number.isInteger(y)) {
      if (w.install(g.tool, x, y)) {
        const newNode = w.at(x, y);
        hall.flash('install', newNode.uid);
        if (kit[newNode.type].ports) {
          g.origin = newNode.uid;
          g.tool = 'patch';
        } else g.tool = 'inspect';
        redraw();
      } else events();
    } else {
      g.origin = null;
      g.selected = null;
      update();
    }
  }
  function detail() {
    const n = w.by(g.selected),
      el = $('inspect');
    el.hidden = !n;
    if (!n) {
      detailKey = '';
      return;
    }
    const wire = n.type === 'fiber',
      blocked = w.s.trial === n.uid;
    const key = [
      n.uid,
      n.level,
      n.off,
      n.mode,
      w.s.dispatch,
      n.paid,
      blocked,
      w.s.cash,
      w.links.length,
      n.inference,
      w.s.research.unlocked.length,
    ].join('|');
    if (key !== detailKey) {
      detailKey = key;
      $('rail').scrollTop = 0;
      const buttons = (items, active, k) =>
        '<div class="modes">' +
        items
          .map(
            ([value, name]) =>
              '<button data-' +
              k +
              '="' +
              value +
              '" class="' +
              (active === value ? 'on' : '') +
              '">' +
              name +
              '</button>',
          )
          .join('') +
        '</div>';
      const links = wire
        ? ''
        : w
            .adjacent(n)
            .map(
              (l) =>
                '<button class="port" data-focus="' +
                l.uid +
                '">' +
                icon('patch') +
                w.by(l.a === n.uid ? l.b : l.a).name +
                '<b>' +
                w.rate(l) +
                '/s</b>' +
                icon('next') +
                '</button>',
            )
            .join('');
      el.innerHTML =
        '<div class="row"><span class="serial">' +
        (wire ? 'Optical link' : kit[n.type].name) +
        ' · Level ' +
        n.level +
        '</span><button class="cross" data-action="closeDetail" aria-label="Close">' +
        icon('close') +
        '</button></div><h2>' +
        (wire ? w.label(n) : n.name) +
        '</h2><div id="diagnosis"></div>' +
        (!blocked && !hunting() && n.level < 3
          ? action('upgrade', 'Upgrade · ' + price(n) + ' cr', 'cta')
          : '') +
        (!blocked && compute(n)
          ? '<h3>Operating mode</h3>' +
            buttons(
              [
                ['normal', 'Normal'],
                ['eco', 'Eco'],
                ['boost', 'Boost'],
                ['drain', 'Drain'],
                ...(w.has('governor') ? [['auto', 'Auto']] : []),
              ],
              n.mode,
              'mode',
            ) +
            '<p>' +
            {
              auto: 'Clocks follow demand, temperature and power.',
              normal: 'Standard speed and power draw.',
              eco: w.s.career.projects.includes('liquid')
                ? 'Full speed with cooling, 78% elsewhere.'
                : 'Use less power at 78% speed.',
              boost: '55% faster with more heat and power draw.',
              drain: 'Clear the queue and redirect new work to other racks.',
            }[n.mode] +
            '</p>'
          : '') +
        (n.type === 'edge'
          ? '<h3>Load balancing</h3>' +
            buttons(
              [
                ['least', 'Least delay'],
                ['round', 'Round robin'],
                ['primary', 'Primary'],
              ],
              w.s.dispatch,
              'dispatch',
            ) +
            '<p>' +
            {
              least: 'Choose the shortest estimated wait across paths and replicas.',
              round: 'Rotate requests across available replicas.',
              primary: 'Prefer the first replica until it goes offline.',
            }[w.s.dispatch] +
            '</p>'
          : '') +
        (!hunting() && n.type === 'edge' ? action('perimeter', icon('shield') + ' Firewall & CDN') : '') +
        (!hunting() && (n.type === 'edge' || Traffic.fabric(n) || compute(n))
          ? action('deviceLtm', icon('routes') + (Traffic.fabric(n) ? 'Switch access' : 'Traffic pools'))
          : '') +
        (w.has('modules') && ['switch', 'relay'].includes(n.type) ? action('copy', 'Copy pod layout') : '') +
        (w.has('cloud') && n.type === 'cache'
          ? action('inference', n.inference ? 'Disable AI inference' : 'Deploy AI on this cache')
          : '') +
        (links ? '<h3>Fiber ports</h3>' + links : '') +
        (!blocked
          ? '<div class="pair">' +
            (!wire && kit[n.type].ports ? action('connect', 'Patch') : '') +
            (movable(n) ? action('move', 'Move') : '') +
            (n.type !== 'edge' ? action('off', n.off ? 'Enable' : 'Disable') : '') +
            '</div>' +
            (n.type !== 'edge'
              ? action('remove', 'Recycle' + (n.paid ? ' +' + n.paid + ' cr' : ''), 'quiet')
              : '')
          : '');
      el.scrollTop = 0;
    }
    const [state, reason] = w.diagnosis(n),
      normal = [
        'Online',
        'Cooling',
        'Supplying',
        'Charging',
        'Charged',
        'Standby',
        'Recording',
        'Training',
        'Publishing',
      ].includes(state);
    const upgrade = { ...n, level: n.level + 1 };
    const estimated = () => {
      if (n.type === 'power') return '+16 kW supply';
      if (n.type === 'cool') return n.level + 2 + ' bays';
      if (n.type === 'battery') return '+80 kJ';
      const rate = ['capture', 'trainer', 'registry'].includes(n.type)
        ? Pipeline.seconds(w, upgrade) + ' s/cycle'
        : Number(w.rate(upgrade).toFixed(1)) + '/s';
      return rate + (wire ? '' : ' · ' + w.draw(upgrade) + ' kW');
    };
    show(
      'diagnosis',
      '<p class="state ' +
        (normal ? 'healthy' : '') +
        '">' +
        state +
        '</p><p>' +
        reason +
        '</p>' +
        (['capture', 'trainer', 'registry'].includes(n.type) ? row('Batches made', n.produced || 0) : '') +
        (n.opsMode
          ? row('Shift clock', n.opsMode)
          : n.mode === 'auto'
            ? row('Auto clock', n.clock || 'normal')
            : '') +
        (!blocked && !hunting() && n.level < 3 && !w.disabled(n) ? row('Next level', estimated()) : '') +
        (wire || kit[n.type].ports
          ? (['capture', 'trainer', 'registry'].includes(n.type)
              ? row('Cycle time', Pipeline.seconds(w, n) + ' s')
              : row('Capacity', Number(w.rate(n).toFixed(1)) + ' req/s')) +
            row('Utilization', Math.round(n.load * 100) + '%') +
            row('Queue', n.queue.length)
          : '') +
        (!wire && kit[n.type].ports ? row('Ports used', w.adjacent(n).length + ' / ' + w.ports(n)) : '') +
        (!wire
          ? row(
              n.type === 'power' ? 'Supply' : 'Power',
              (n.type === 'power' ? (n.off ? 0 : n.level * 16) : w.draw(n)) + ' kW',
            )
          : '') +
        (Site.managed(w) && n.role ? row('Switch role', n.role) : '') +
        (Site.managed(w) && n.vlan ? row('VLAN', n.vlan) : '') +
        (Site.managed(w) && Site.nodes(w).includes(n) && Site.tier(w) >= 5
          ? row('Zone', Site.assigned(n))
          : '') +
        (compute(n) ? row('Temperature', Math.round(n.temp) + '°C' + (n.cooled ? ' · cooled' : '')) : ''),
    );
  }
  function bottlenecks() {
    const problems = [];
    const s = w.stats();
    if (w.factor < 1)
      problems.push({ msg: 'Power shortfall', action: 'Use Eco on a rack or install a UPS.' });
    const siteIssue = Site.issue(w);
    if (siteIssue) problems.push({ msg: 'Operations', action: siteIssue, site: true, rank: 320 });
    if (!hunting() && Edge.active(w)) {
      const issue = Edge.issue(w, w.s.career.active?.clients.map((c) => c.kind) ?? ['web', 'ai']);
      if (issue) problems.push({ msg: 'Edge traffic', action: issue, ltm: 'edge', rank: 275 });
    }
    if (!hunting() && Traffic.custom(w)) {
      const services = w.s.career.active ? w.s.career.active.clients.map((c) => c.kind) : ['web', 'ai'];
      for (const service of services)
        if (!Traffic.choose(w, service, false, true))
          problems.push({
            msg: { web: 'Web', ai: 'AI', batch: 'Render' }[service] + ' pool unreachable',
            action: 'Review pool membership, switch access and API paths.',
            ltm: service,
            rank: 250,
          });
    }
    const useful = (n) =>
      n.type === 'cpu' || n.type === 'gpu' || n.type === 'cache' || Research.hardware.includes(n.type);
    for (const n of w.all) {
      const [status, reason] = w.diagnosis(n);
      if (
        ['Throttled', 'Saturated'].includes(status) ||
        (status === 'Unlinked' && useful(n)) ||
        (compute(n) && n.temp >= 75 && !n.off)
      ) {
        problems.push({
          uid: n.uid,
          msg:
            (n.type === 'fiber' ? 'Fiber ' + w.label(n) : n.name) + ' · ' + (n.temp >= 75 ? 'Hot' : status),
          action: n.temp >= 75 ? 'Add cooling nearby.' : reason,
          rank: n.queue.length + (status === 'Unlinked' ? 100 : n.temp >= 75 ? 25 : 0),
        });
      }
    }
    if (!problems.length && !s.good && s.seconds > 1.4) {
      const k = Number(
        s.ok[1] < s.sent[1] ||
          (!s.sent[0] && s.sent[1]) ||
          (w.s.career.active && !w.s.career.selection.includes('web')),
      );
      if (
        !w.nodes.some(
          (n) =>
            (n.type === (k ? 'gpu' : 'cpu') || (k && n.inference)) &&
            w.connected.has(n.uid) &&
            n.mode !== 'drain',
        )
      )
        problems.push({
          msg: (k ? 'AI' : 'Web') + ' route missing',
          action: 'Connect a live ' + (k ? 'GPU' : 'web rack') + ' to a switch.',
        });
    }
    return problems.sort((a, b) => (b.rank ?? 200) - (a.rank ?? 200));
  }
  function chart() {
    const el = $('chart'),
      x = el.clientWidth,
      y = el.clientHeight;
    if (!x || !y) return;
    const c = el.getContext('2d');
    el.width = x * 2;
    el.height = y * 2;
    c.scale(2, 2);
    c.lineWidth = 1;
    c.strokeStyle = '#cfd8dc';
    c.beginPath();
    for (let i = 0; i < 4; i++) {
      const h = 3 + (i * (y - 6)) / 3;
      c.moveTo(0, h);
      c.lineTo(x, h);
    }
    c.stroke();
    const max = Math.max(1, w.s.surge?.plan.web || w.m[1], w.s.surge?.plan.ai || w.m[2]) * 1.15;
    for (const [i, color] of ['#008ccd', '#884bda'].entries()) {
      const arr = w.s.history.slice(-22).map((a) => a[i]);
      if (!arr.length) continue;
      c.beginPath();
      c.strokeStyle = color;
      c.lineWidth = 2.2;
      c.lineJoin = 'round';
      let last;
      arr.forEach((v, j) => {
        last = y - 3 - ((y - 6) * v) / max;
        c.lineTo(x - 4 - ((arr.length - 1 - j) * x) / 22, last);
      });
      c.stroke();
      c.lineTo(x - 4, y);
      c.lineTo(x - 4 - ((arr.length - 1) * x) / 22, y);
      c.fillStyle = color + '12';
      c.fill();
      c.beginPath();
      c.arc(x - 4, last, 3, 0, Math.PI * 2);
      c.fillStyle = color;
      c.fill();
    }
  }
  function traceProbe() {
    const active = g.overlay === 'probe',
      index = g.channel || 0;
    $('status').classList.toggle('probing', active);
    $('pathView').hidden = !active;
    if (!active) {
      g.trace = null;
      return;
    }
    const tr = w.s.traces[index];
    g.trace = tr;
    const route = tr?.path
      .map((uid, i) => {
        const n = w.by(uid);
        if (!n) return '';
        const label = n.type === 'fiber' ? 'Fiber' : n.name;
        const ms = tr.waits[i];
        return (
          '<button data-focus="' +
          uid +
          '" class="' +
          (n.type === 'fiber' ? 'hop' : '') +
          '">' +
          label +
          '<small>' +
          (ms === undefined ? '–' : ms + 'ms') +
          '</small></button>'
        );
      })
      .join('<i>›</i>');
    show(
      'pathView',
      '<button class="service" data-action="channel">' +
        (index ? 'AI' : 'Web') +
        ' ⇄</button>' +
        (tr?.dc
          ? '<button data-sitetab="10">' +
            Site.X.G.cities[tr.dc] +
            ' · ' +
            (tr.ok ? tr.latency + 'ms' : 'Dropped') +
            '</button>'
          : tr?.edge
            ? '<button data-pool="edge">' + (tr.edge === 'CDN' ? 'CDN hit · 50 ms' : tr.edge) + '</button>'
            : route || '<span>' + (tr ? 'No live route' : 'Waiting for a request') + '</span>') +
        (tr?.ioMs ? '<button data-sitetab="1">I/O<small>' + tr.ioMs + 'ms</small></button>' : '') +
        (tr?.path.length ? '<b>' + (tr.ok ? tr.latency + 'ms' : 'Dropped') + '</b>' : '') +
        action('probe', icon('close'), 'xtrace'),
    );
  }
  function buildGoal(w) {
    const r = w.s.research;
    if (w.factor < 1)
      return 'Short ' + (w.watts - w.capacity) + ' kW. Switch the AI rack to Eco or add a UPS.';
    const offline = w.nodes.find(
      (n) => !n.off && Research.hardware.includes(n.type) && kit[n.type].ports && !w.connected.has(n.uid),
    );
    if (offline) {
      if (offline.type === 'relay') return 'Patch ' + offline.name + ' to the gateway.';
      const free = w.nodes.some(
        (n) =>
          ['switch', 'relay'].includes(n.type) && w.connected.has(n.uid) && w.adjacent(n).length < w.ports(n),
      );
      return free
        ? 'Patch ' + offline.name + ' to a live switch.'
        : 'Out of ports. Inspect your switch and upgrade it.';
    }
    if (w.has('registry') && !r.made.releases) return 'Publish a release. Ship it for 60 credits.';
    if (w.has('cloud')) return researchUI.hint(w, 'cloud');
    const next = researchUI.next(w);
    if (Research.check(w, next).ready || !r.unlocked.length) return researchUI.hint(w, next);
    if (r.releases) return 'Ship releases for credits or save two for Edge cloud.';
    return researchUI.hint(w, next);
  }
  function update() {
    const a = w.stats(),
      s = w.s,
      m = w.m;
    show('credits', fmt(s.cash));
    show('watts', w.watts + '<small> / ' + w.capacity + ' kW</small>');
    show('latency', a.p95 ? a.p95 + '<small> ms</small>' : '–');
    show('sla', a.sent[0] + a.sent[1] ? a.score.toFixed(1) + '%' : '–');
    $('watts').classList.toggle('low', w.factor < 1);
    $('sla').classList.toggle('low', !a.good && a.bad > 0);
    show(
      'hunt',
      icon(hunting() ? 'hall' : 'timer') +
        '<span>' +
        (hunting() ? 'Incident menu' : 'Fault hunt') +
        '<small>' +
        (hunting() ? 'Restart or return to campaign' : 'Race the clock on a live network') +
        '</small></span>' +
        icon('next'),
    );
    show(
      'jobNo',
      hunting()
        ? 'Incident ' + (s.incident + 1) + '/3 · ' + time(elapsed())
        : s.stage < 8
          ? 'Work order ' + String(s.stage + 1).padStart(2, '0') + ' / 08'
          : 'Overtime · ' + (s.stage - 7),
    );
    const engaged = !!s.career.engaged;
    $('site').hidden = !Site.tier(w);
    $('tech').setAttribute('aria-label', 'Research · ' + s.research.chips + ' chips');
    $('site').classList.toggle('incident', !!w.s.site?.fault && !w.s.site.fault.fixed);
    $('ltm').hidden = hunting();
    $('ltm').classList.toggle('active', Traffic.custom(w) || Edge.active(w));
    $('contracts').hidden = hunting() || !s.wins.length;
    $('ticket').hidden = engaged || !!s.surge;
    $('wave').hidden = !s.surge;
    $('hunt').hidden = !!s.surge;
    $('dryRun').hidden = hunting() || (s.stage === 0 && !s.freeBuild);
    document.body.classList.toggle('surging', !!s.surge);
    document.body.classList.toggle('overdriven', !!s.surge?.burn);
    if (s.surge) rush.rail(s.surge, show, $);
    $('shift').hidden = !engaged;
    if (engaged) contractUI.shift(w, show, $);
    const building = s.ready && s.freeBuild && !engaged;
    $('ticket').classList.toggle('building', !!building);
    $('tech').hidden = $('discovery').hidden = hunting() || !!s.surge;
    $('shipMobile').hidden = hunting() || !s.research.releases;
    show('shipMobile', 'Ship +' + 60 * s.research.releases);
    if (!hunting() && !s.surge) {
      const next = researchUI.next(w),
        ready = Research.check(w, next).ready;
      $('tech').classList.toggle('researchReady', ready);
      show('tech', 'Research ' + researchUI.chip(s.research.chips));
      show('discovery', researchUI.strip(w));
      if (building) {
        show('jobNo', 'Order complete · Build mode');
        const upcoming = mission(s.stage + 1);
        show(
          'advanceBuild',
          action('next', 'Start ' + upcoming[0] + ' · +' + fmt(upcoming[3]) + ' cr', 'cta'),
        );
      }
    }
    $('advanceBuild').hidden = !building;
    show('job', building ? 'Free build' : m[0]);
    if (!building) show('advanceBuild', '');
    const goal = building ? buildGoal(w) : m[4];
    const showDemand =
      building && $('discovery').offsetWidth && goal === researchUI.hint(w, researchUI.next(w));
    const nextJob = mission(s.stage + 1);
    const learning = !s.stage && !s.ready && !engaged;
    const firstTip = w.nodes.some((n) => n.type === 'gpu' && w.connected.has(n.uid))
      ? 'AI connected. Keep both services online to unlock contracts.'
      : !w.by(2) || !w.by(4)
        ? 'Install a switch and an AI rack. Patch both services back to the gateway.'
        : g.origin === 2
          ? 'Now select GPU-01 to bring inference online.'
          : g.origin === 4
            ? 'Finish the link at SW-01.'
            : 'Use Patch to link SW-01 to GPU-01. Blue traffic is already live.';
    show(
      'summary',
      learning
        ? firstTip
        : showDemand
          ? 'Next load · ' + nextJob[1] + ' web/s + ' + nextJob[2] + ' AI/s'
          : goal,
    );
    const extra = w.fault
      ? w.outage
        ? w.label(w.by(s.trial)) + ' offline'
        : 'Run the outage test'
      : m[6] === 'heat'
        ? 'Peak ' + a.peak + '°C · limit 74°C'
        : m[6] === 'cache'
          ? a.hitRate.toFixed(1) + ' / 6 cache hits per sec'
          : m[6] === 'power'
            ? s.rows >= 4
              ? 'Row D · ' + w.watts + ' / 29 kW'
              : 'Open row D · 29 kW limit'
            : '';
    show(
      'criteria',
      stat(w.target + '% on time per service', a.good) +
        (extra ? stat(extra, a.extra) : '') +
        (w.factor < 1
          ? '<div class="check over">Power exceeds supply by ' + (w.watts - w.capacity) + ' kW</div>'
          : ''),
    );
    $('test').hidden = !w.fault || !!building;
    $('test').disabled = !a.good && !w.outage;
    show(
      'test',
      w.outage
        ? 'End test and restore'
        : { link: 'Cut uplink', rack: 'Restart AI rack', switch: 'Fail a switch' }[m[6]] || 'Run test',
    );
    const clearing = s.log.filter((e) => !e.good).at(-1);
    const recover = clearing && s.time - clearing.t >= hz && !a.good;
    show('hold', recover ? 'Recovering' : s.hold ? 'Stable service' : 'Hold target');
    show(
      'duration',
      recover
        ? Math.ceil(5 - (s.time - clearing.t) / hz) + 's to clear'
        : Math.floor(s.hold) + ' / ' + w.need + 's',
    );
    $('streak').style.width = (s.hold / w.need) * 100 + '%';
    show(
      'rates',
      ['Web', 'Inference']
        .map(
          (name, k) =>
            '<div class="row rate k' +
            k +
            '"><i></i>' +
            name +
            '<b>' +
            Number(a.rate[k].toFixed(1)) +
            ' <small>/ ' +
            m[k + 1] +
            '</small></b></div>',
        )
        .join(''),
    );
    chart();
    const issue = bottlenecks()[0];
    g.issue = issue?.uid;
    $('alerts').classList.toggle('issue', !!issue);
    show(
      'alerts',
      icon(issue ? 'warn' : 'pulse') +
        '<span>' +
        (issue
          ? issue.msg
          : s.surge?.state === 'build'
            ? 'Ready for traffic'
            : a.good
              ? 'All systems healthy'
              : 'Measuring traffic') +
        '</span>' +
        icon('next'),
    );
    show('bays', w.nodes.length + ' / ' + s.rows * 7 + ' bays');
    const expansion = w.expansion;
    $('more').hidden = !expansion || hunting();
    if (expansion)
      show('more', '<i>' + icon('plus') + '</i> Row ' + expansion.name + ' <b>' + expansion.cost + '</b>');
    document.body.classList.toggle('hunting', hunting());
    const focus = w.by(g.origin),
      tool = g.tool;
    const item = kit[tool];
    const gridLimit = s.career.active?.limit ?? Infinity;
    const supply = w.capacity + (tool === 'power' ? Math.min(16, gridLimit - w.supply) : 0);
    const demand = w.watts + (item?.watts || 0);
    show(
      'actionTip',
      g.moving
        ? 'Move ' + w.by(g.moving)?.name + ' · Choose an empty bay'
        : item
          ? '<strong>' +
            item.name +
            '</strong> · ' +
            (s.cash >= item.cost
              ? fmt(s.cash - item.cost) + ' cr left'
              : 'Need ' + (item.cost - s.cash) + ' cr') +
            ' · ' +
            demand +
            '/' +
            supply +
            ' kW' +
            (demand > supply ? ' · Overload' : '')
          : !speed
            ? '<strong>Paused</strong> · Build or press Space to resume'
            : s.surge?.state === 'build' && tool === 'inspect'
              ? 'Build phase · Inspect racks and fiber to upgrade before starting'
              : focus
                ? '<strong>' + focus.name + '</strong> · Choose a second device'
                : tool === 'patch'
                  ? s.stage === 0 && !s.ready && w.by(2) && w.by(4) && !w.connected.has(4)
                    ? 'Patch <strong>SW-01</strong> to <strong>GPU-01</strong> with two clicks or a drag'
                    : 'Select two devices to patch a fiber'
                  : tool === 'remove'
                    ? 'Select equipment or fiber to recycle'
                    : tool === 'inspect'
                      ? hunting()
                        ? 'Inspect the network to find the fault'
                        : 'Inspect a rack or fiber · Drag equipment to move it'
                      : tool === 'paste'
                        ? 'Place ' +
                          s.research.print.name +
                          ' pod · ' +
                          Automation.preview(w, 0, 0).cost +
                          ' cr · Choose a switch bay'
                        : kit[tool].name + ' · Select an empty bay',
    );
    $('status').classList.toggle('shortage', !!item && (s.cash < item.cost || demand > supply));
    $('lamp').classList.toggle('paused', !speed);
    $('cancel').hidden = !g.moving && !focus && !kit[tool] && tool !== 'remove' && tool !== 'paste';
    for (const el of document.querySelectorAll('[data-speed]'))
      el.classList.toggle('on', +el.dataset.speed === speed);
    for (const el of document.querySelectorAll('.layer'))
      el.classList.toggle('on', el.dataset.action === g.overlay);
    for (const el of document.querySelectorAll('[data-tool]')) {
      const t = el.dataset.tool;
      el.setAttribute('aria-pressed', g.tool === t);
      el.classList.toggle('on', g.tool === t);
      el.classList.toggle('short', kit[t]?.cost > s.cash);
      if (t === 'undo') el.disabled = !w.edits.length;
      if (kit[t]) el.disabled = hunting();
    }
    traceProbe();
    hall.update();
    detail();
  }

  const contractUI = ContractsUI(icon, action, g.src);
  function openMarket(tab = 'board', forecast = null, stopping = false) {
    if (hunting() || w.s.surge) return;
    const scroll = page === tab ? pop.scrollTop : 0;
    page = tab;
    $('hover').hidden = true;
    pop.className = 'market';
    pop.innerHTML = contractUI.render(w, tab, forecast, stopping);
    if (!pop.open) pop.showModal();
    pop.scrollTop = scroll;
    pointer = null;
  }
  function marketAction(d) {
    if (hunting() || w.s.surge) return;
    const c = w.s.career,
      k = d.market;
    sound.play('click');
    if (d.rewind !== undefined) {
      if (Contracts.rewind(w, +d.rewind)) {
        if (speed) previous = speed;
        speed = 0;
        acc = 0;
        detailKey = '';
        close();
        pick('inspect');
        redraw();
      } else events();
      return;
    }
    if (d.invest) {
      if (!Contracts.invest(w, d.invest)) return events();
      detailKey = '';
      redraw();
    }
    if (d.priority) {
      c.rules.priority = c.rules.priority === d.priority ? 'auto' : d.priority;
      Contracts.prioritize(w);
      save();
      update();
      return;
    }
    if (d.program !== undefined) {
      const i = +d.program,
        m = Contracts.modes;
      c.program[i] = m[(m.indexOf(c.program[i]) + 1) % m.length];
      if (!pop.open) {
        save();
        update();
        return;
      }
    }
    if (d.offer && !c.active)
      c.selection = c.selection.includes(d.offer)
        ? c.selection.filter((x) => x !== d.offer)
        : [...c.selection, d.offer];
    if (d.rule) c.rules[d.rule] = !c.rules[d.rule];
    if (d.choice) {
      c.rules[d.choice] = d.choice === 'reserve' ? +d.value : d.value;
      if (c.active) Contracts.prioritize(w);
    }
    if (k === 'rehearse') {
      openMarket('board', Forecast.run(w, c.selection));
      pop.scrollTop = pop.scrollHeight;
      return;
    }
    if (k === 'start') {
      if (!Contracts.start(w, c.selection)) return events();
      speed = speed || previous || 1;
      acc = 0;
    }
    if (k === 'build' && !Contracts.prepare(w)) return;
    if (k === 'leave') Contracts.leave(w);
    if (k === 'confirmAbort') Contracts.abort(w);
    if (['start', 'resume', 'build', 'leave', 'confirmAbort'].includes(k)) {
      if (k === 'resume') speed = speed || previous || 1;
      close();
      pick('inspect');
      redraw();
      return;
    }
    if (k === 'skip') Contracts.skip(w);
    if (k === 'higher' || k === 'lower') c.level = clamp(c.level + (k === 'higher' ? 1 : -1), 0, c.rank);
    save();
    update();
    openMarket(['board', 'rules', 'receipt', 'projects'].includes(k) ? k : page, null, k === 'abort');
  }
  let project = '';
  function openResearch(id) {
    if (hunting() || w.s.surge) return;
    project = id || researchUI.next(w);
    page = 'research';
    $('hover').hidden = true;
    pop.className = 'labMap';
    pop.innerHTML = researchUI.board(w, project);
    if (!pop.open) pop.showModal();
    pop.scrollTop = 0;
    pointer = null;
  }
  function returnFloor() {
    if (w.s.ready && !w.s.freeBuild) w.stay();
    close();
    pick('inspect');
    redraw();
  }
  function dialog(type) {
    pop.className = type === 'win' && !hunting() ? 'orderWin' : '';
    const s = w.s,
      a = w.stats(),
      m = w.m,
      n = mission(s.stage + 1);
    let title, html;
    page = type;
    $('hover').hidden = true;
    if (pointer?.relocating) g.moving = null;
    pointer = null;
    if (['surge', 'waveResult', 'forecast'].includes(type)) {
      const locked = type === 'waveResult';
      pop.className = 'surgeModal' + (type === 'surge' ? ' night' : '');
      pop.innerHTML =
        '<div class="row"><span class="serial">' +
        (type === 'forecast' ? 'Dry run' : 'Throughput') +
        '</span>' +
        (locked
          ? ''
          : '<button class="cross" aria-label="Close" data-action="close">' + icon('close') + '</button>') +
        '</div>' +
        (locked
          ? rush.result(s.surge, read)
          : type === 'surge'
            ? rush.intro(s.surge || read('surge')?.surge, !!s.surge, read)
            : rush.prediction(preflight(w), !!s.surge));
      if (!pop.open) pop.showModal();
      pop.scrollTop = 0;
      return;
    }
    if (type === 'hunt') {
      title = hunting() ? 'Fault hunt · ' + time(elapsed()) : 'Fault hunt';
      html =
        '<p>Three live incidents. Restore service with the equipment already installed. Your time stops while paused or reading this screen. Your campaign has its own save.</p>' +
        (hunting()
          ? action('campaign', 'Back to campaign', 'cta')
          : read('hunt') && !read('hunt').ready
            ? action('resumeHunt', 'Resume incident', 'cta')
            : '') +
        '<h3>Start an incident</h3>' +
        [0, 1, 2]
          .map(
            (i) =>
              '<button class="jump" data-round="' +
              i +
              '"><span><b>' +
              (i + 1) +
              ' · ' +
              incidentMission(i)[0] +
              '</b><small>' +
              (bestTimes[i] ? 'Best time ' + time(bestTimes[i]) : 'No time recorded') +
              '</small></span>' +
              icon('next') +
              '</button>',
          )
          .join('') +
        '<p>Starting an incident replaces the current attempt. Your best times stay saved.</p>';
    } else if (type === 'plan') {
      title = m[0];
      html =
        '<p>' +
        m[4] +
        '</p>' +
        row('Web requests', m[1] + ' per second') +
        row('Inference requests', m[2] + ' per second') +
        row('Each service', w.target + '% within 1 second') +
        row('Maintain for', w.need + ' consecutive seconds') +
        '<h3>Engineering hint</h3><p>' +
        m[5] +
        '</p>' +
        (!hunting() && s.stage < 8
          ? '<h3>Bonus stars</h3><p>Finish with at least ' +
            fmt(reserve[s.stage]) +
            ' credits and P95 at or below 350 ms. Each target adds a star.</p>'
          : '') +
        action('trace', 'Find bottlenecks', 'cta');
    } else if (type === 'trace') {
      const issues = bottlenecks();
      title = 'Traffic report';
      html =
        (s.career.active
          ? '<p>Live contracts use their own deadlines. Inference includes renders. Rates and latency cover the last five seconds.</p>'
          : '<p>Each service must respond in one second. Rates and latency use the last five seconds. P95 is the time within which 95% of completed requests returned.</p>') +
        ['Web', 'Inference'].map((k, i) => row(k + ' on time', a.ok[i] + ' / ' + a.sent[i])).join('') +
        row('Late or dropped', a.bad) +
        row('P95 latency', a.p95 + ' ms') +
        row('Cache hits', a.hitRate.toFixed(1) + '/s') +
        '<h3>Inspect bottlenecks</h3>' +
        (issues
          .map(
            (b) =>
              '<button class="jump" ' +
              (b.site
                ? 'data-action="site"'
                : b.ltm
                  ? 'data-pool="' + b.ltm + '"'
                  : b.uid
                    ? 'data-focus="' + b.uid + '"'
                    : 'data-action="power"') +
              '><span><b>' +
              b.msg +
              '</b><small>' +
              b.action +
              '</small></span>' +
              icon('next') +
              '</button>',
          )
          .join('') || '<p>No blocked routes. Check capacity and the work order conditions.</p>') +
        action('load', 'View queues', 'cta');
    } else if (type === 'menu') {
      title = 'Control room';
      html =
        '<p>' +
        (storage
          ? 'Saved automatically in this browser. The factory and data hall have independent saves.'
          : 'Storage is unavailable. Your changes last until you leave this page.') +
        '</p>' +
        ['music', 'effects']
          .map(
            (k) =>
              '<label class="row">' +
              (k === 'music' ? 'Music' : 'Effects') +
              '<input type="range" min="0" max="100" value="' +
              Math.round(100 * prefs[k]) +
              '" id="' +
              k +
              '"></label>',
          )
          .join('') +
        '<label class="row">Mute all<input type="checkbox" id="muted" ' +
        (prefs.muted ? 'checked' : '') +
        '></label><label class="row">Reduced motion<input type="checkbox" id="reduced" ' +
        (prefs.reduced ? 'checked' : '') +
        '></label>' +
        action('guide', 'How to play') +
        (Site.tier(w) ? action('site', icon('hall') + ' Operations center') : '') +
        (hunting() ? '' : action('perimeter', icon('shield') + ' Firewall & CDN')) +
        (hunting() ? '' : action('ltm', icon('routes') + ' Local traffic manager')) +
        action('surge', icon('surge') + (s.surge ? ' Surge menu' : ' Play Surge · Six waves')) +
        action('hunt', hunting() ? 'Fault hunt and campaign' : 'Play Fault hunt') +
        '<h3>Game modes</h3><a class="jump" id="encoreLink" href="' +
        (globalThis.throughputBundle
          ? '#encore'
          : location.protocol === 'file:'
            ? 'encore/index.html'
            : 'encore/') +
        '"><span><b>Encore</b><small>Keep a concert live through a power dip</small></span>' +
        icon('next') +
        '</a><div class="pair"><a id="factoryLink" href="factory.html">Orbital Factory</a>' +
        (globalThis.networkArt
          ? ''
          : '<a href="orbital/">Shifts</a>' +
            (location.protocol === 'file:' ? '' : '<a href="classic/">Classic</a>')) +
        '</div>' +
        (hunting() || s.surge
          ? action('campaign', 'Return to campaign', 'quiet')
          : action('restart', 'Reset data hall', 'quiet'));
    } else if (type === 'guide') {
      title = 'Running your hall';
      html =
        '<p>Patch your gateway to a switch, then the switch to both rack types. Watch the blue web and violet inference requests. Click a cable badge or use Inspect to see the queue and upgrade a bottleneck.</p>' +
        '<h3>Surge · S</h3><p>Choose Classic or the daily run. Dry run (F) tests the next wave on a copy. Fire Overdrive (B) once per wave. Earn 1,000 points per clear, one per on-time request, 500 for a perfect wave and 100 for unused Overdrive.</p>' +
        '<h3>Live contracts · C</h3><p>After First light, stack clients for a bonus. Each pays separately and awards a research chip. Rehearse your hall, then use Build first to make changes. Amber renders share AI racks with violet inference. Keep client traffic moving while the factory runs.</p><p>Set Automation rules before a shift. Rewind restores the whole hall, including credits, to the start of a cue. A reload keeps your shift but clears rewind points. Return to Work orders between shifts.</p>' +
        '<h3>Research · R</h3><p>Every work order pays two chips. Pick a project and build it. The first time you reach each branch milestone you earn a bonus chip. Keep building between orders to run your production lines. Ship releases for credits, or stockpile two to deploy AI on caches.</p>' +
        '<h3>Keep requests moving</h3><p>Each link and device has a capacity in requests per second. A queue adds latency. Work orders allow one second per request. Contracts set their own deadlines. Failed requests leave the five-second window as you recover.</p>' +
        '<h3>Operations · O</h3><p>After First light, open Ops. Each completed order, client win or first exercise pass adds a level. Pick a maintenance target and build a backup path. Test your design on a copy. Unlock shared storage, networking, facilities and disaster recovery. Site settings add operating costs to shifts. Select a six-second incident before signing to earn an extra 30% if all clients win.</p>' +
        '<h3>Firewall and CDN · E</h3><p>Choose Edge in LTM. Inspect unwanted public traffic before it takes up rack and fiber capacity. Deny closes a service for everyone. CDN hits serve repeat web requests in 50 ms, bypassing local queues and recorders. Public traffic is optional after First light. Try the Public launch trial before signing a contract.</p>' +
        '<h3>Local traffic manager · L</h3><p>Set different policies for web, inference and renders. Pick standby workers or dedicate GPUs to a single service. Route inference through a web API before the worker. In Fabric, use private switches for the back end. Trials award research chips after First light.</p>' +
        '<h3>Trace a request</h3><p>Choose Trace and switch between Web and AI at the bottom of the floor. The path shows the most recent request and how long it spent at each hop. Select a hop to inspect it.</p><h3>Build for failure</h3><p>Patch racks to two switches for redundancy. The gateway selects a path and a replica automatically. Inspect it to change the load balancer. Drain a rack to move new traffic away before maintenance.</p>' +
        '<h3>Balance your budget</h3><p>Clearing work orders funds the next build. Recycle gear to recover its cost. An overloaded power feed slows the whole hall. Hot racks throttle at 83°C. Cooling and UPS units need no fiber.</p>' +
        '<h3>Controls</h3><p>1–9 tools · 0 undo · Space pause · C contracts · R research · T trace · Q queues · H heat · P power · M mute · Esc cancel. Right-click to inspect. Select a device twice with Patch to open its settings.</p>' +
        action('close', 'Back to the hall', 'cta');
    } else if (type === 'restart') {
      title = 'Reset this hall?';
      html =
        '<p>This replaces your data hall and work orders. Your other game saves are kept.</p><div class="pair">' +
        action('menu', 'Cancel') +
        action('reset', 'Start fresh', 'cta') +
        '</div>';
    } else {
      if (hunting()) {
        title = 'Incident resolved';
        html =
          '<p>Service restored. Both web and inference traffic are within target.</p>' +
          row('Repair time', time(elapsed())) +
          row('Personal best', time(bestTimes[s.incident] || elapsed())) +
          row('On time', a.score.toFixed(1) + '%') +
          row('P95 latency', a.p95 + ' ms') +
          (s.incident < 2
            ? '<button class="cta" data-round="' + (s.incident + 1) + '">Next incident</button>'
            : '') +
          action('hunt', 'All incidents') +
          action('campaign', 'Back to campaign');
      } else {
        title = s.stage === 7 ? 'Data center online' : s.stage > 7 ? 'Incident resolved' : m[0] + ' complete';
        const count = medals(s.wins.at(-1));
        html =
          (s.stage < 8
            ? '<div class="medals" aria-label="' +
              count +
              ' stars">' +
              [0, 1, 2]
                .map(
                  (i) =>
                    '<span class="' +
                    (i < count ? 'earned' : '') +
                    '"><svg viewBox="0 0 24 24" fill="currentColor"><path d="m12 1 3.5 7 7.5 1-5.6 5.5 1.5 7.5-6.9-3.6L5.1 22l1.5-7.5L1 9l7.5-1z"/></svg></span>',
                )
                .join('') +
              '<b>' +
              awards() +
              ' / 24 campaign stars</b></div>'
            : '') +
          '<p>' +
          (s.stage === 7
            ? 'All eight work orders cleared. Your hall survived a live switch outage. Stay on call to stress-test this design.'
            : w.fault
              ? 'The backup path kept both services running. Your equipment will return online.'
              : 'Both services met the response target.') +
          '</p>' +
          row('On time', a.score.toFixed(1) + '%') +
          row('P95 latency', a.p95 + ' ms') +
          row('Power draw', w.watts + ' kW') +
          row('Credits kept', fmt(s.cash)) +
          (s.stage < 8
            ? '<p class="bonus">Bonus stars for P95 ≤ 350 ms and ' +
              fmt(reserve[s.stage]) +
              ' credits kept.</p>'
            : '') +
          (s.stage >= 7
            ? row('Requests served', fmt(s.total)) +
              row('Late or dropped', fmt(s.drops)) +
              row('Total time', time(s.time))
            : '') +
          action(
            'contracts',
            icon('pulse') +
              '<span>Run live contracts<small>Stack clients · automate your hall</small></span>' +
              icon('next'),
            'openBoard',
          ) +
          action(
            'site',
            icon('hall') + ' Ops · Level ' + Site.tier(w) + ' · ' + Site.chapters[Site.tier(w) - 1],
          ) +
          researchUI.prize(w) +
          '<h3>Next · ' +
          n[0] +
          '</h3><p>' +
          n[4] +
          '</p>' +
          action(
            'next',
            (s.stage >= 7 ? 'Stay on call' : 'Next work order') + ' · +' + fmt(n[3]) + ' cr',
            'cta',
          ) +
          (s.stage >= 7 ? action('menu', 'Options and game modes', 'quiet') : '');
      }
    }
    pop.innerHTML =
      '<div class="row"><span class="serial">' +
      (type === 'win' ? 'Service verified' : 'Throughput') +
      '</span>' +
      (type === 'win' ? '' : action('close', icon('close'), 'cross')) +
      '</div><h2>' +
      title +
      '</h2>' +
      html;
    if ($('factoryLink') && globalThis.networkArt) $('factoryLink').href = '#factory';
    if (!pop.open) pop.showModal();
    pop.scrollTop = 0;
  }
  function close() {
    pop.close();
    page = '';
    lastTick = performance.now();
    if (rush.pending(w.s.surge)) dialog('waveResult');
    else if (w.s.ready && !w.s.freeBuild) dialog('win');
  }
  function speedTo(v) {
    if (v === 0 && !speed) v = previous;
    if (speed) previous = speed;
    speed = v;
    sound.play(speed ? 'resume' : 'pause');
    update();
  }
  function switchLab(to) {
    save();
    w = g.lab = to;
    g.moving = null;
    g.tool = hunting() || w.s.stage || w.s.career.engaged ? 'inspect' : 'patch';
    g.origin = g.selected = null;
    g.overlay = '';
    speed = 1;
    acc = 0;
    pointer = null;
    detailKey = '';
    clearTimeout(timer);
    $('toast').className = '';
    close();
    hall.resize();
    update();
    save();
  }
  function takePerk(perk) {
    if (!Surge.next(w, perk)) return;
    sound.play('upgrade');
    close();
    g.overlay = '';
    pick('inspect');
    redraw();
  }
  let siteTab = 0,
    sitePick = null;
  function openSite(tab = 0, result = null) {
    if (!Site.tier(w)) return;
    const offset = page === 'site' && tab === siteTab ? pop.scrollTop : 0;
    if (tab !== 5 || page !== 'site') sitePick = null;
    siteTab = tab;
    page = 'site';
    $('hover').hidden = true;
    pointer = null;
    pop.className = 'sitePanel';
    pop.innerHTML = siteUI.render(w, tab, result, sitePick);
    if (!pop.open) pop.showModal();
    pop.scrollTop = offset;
    if (result) pop.querySelector('.siteResult')?.scrollIntoView({ block: 'nearest' });
  }
  function siteAction(d) {
    if (!Site.tier(w)) return;
    if (d.sitetab !== undefined) return openSite(Number(d.sitetab));
    let result = null;
    if (d.sitecell) {
      if (siteTab !== 5 || Site.tier(w) < 6 || w.s.career.active) return;
      const [x, y] = d.sitecell.split(',').map(Number),
        n = w.at(x, y);
      if (n) sitePick = sitePick === n.uid ? null : n.uid;
      else if (sitePick && w.move(sitePick, x, y)) sitePick = null;
    } else if (d.exercise) {
      result = { id: d.exercise, ...Site.exercise(w, d.exercise) };
      sound.play(result.earned ? 'win' : result.pass ? 'select' : 'warning');
    } else if (d.react === 'snapshot') {
      if (!Site.snapshot(w)) return;
    } else if (d.react === 'release') {
      if (!Site.release(w)) return;
    } else if (d.react) {
      if (!Site.respond(w, d.react)) return;
    } else if (!Site.configure(w, d.sitekey, d.value, Number(d.asset || 1))) return;
    detailKey = '';
    redraw();
    openSite(siteTab, result);
  }
  pop.addEventListener('change', (e) => {
    const key = e.target.dataset.siteselect;
    if (key) siteAction({ sitekey: key, value: e.target.value });
  });
  let poolTab = 'web';
  function openTraffic(tab = poolTab, report = null) {
    if (hunting()) return;
    const scroll = page === 'ltm' && poolTab === tab ? pop.scrollTop : 0;
    page = 'ltm';
    poolTab = tab;
    $('hover').hidden = true;
    pointer = null;
    pop.className = 'routing';
    pop.innerHTML = trafficUI.render(w, tab, report);
    if (!pop.open) pop.showModal();
    pop.scrollTop = scroll;
    if (report) pop.querySelector('.verdict')?.scrollIntoView({ block: 'nearest' });
  }
  function trafficAction(d) {
    if (hunting()) return;
    if (d.pool) return openTraffic(d.pool);
    if (d.perimeter) {
      if (d.perimeter === 'purge') Edge.invalidate(w);
      else if (!Edge.configure(w, d.perimeter, d.value)) return events();
      detailKey = '';
      redraw();
      return openTraffic('edge');
    }
    if (d.trial) {
      const result = Traffic.challenge(w, d.trial);
      if (result.earned) {
        save();
        sound.play('win');
        update();
      }
      return openTraffic('tests', { id: d.trial, result });
    }
    const changed =
      d.netreset !== undefined ? Traffic.reset(w) : Traffic.configure(w, +d.target, d.setting, d.value);
    if (changed) {
      detailKey = '';
      redraw();
      openTraffic();
    }
  }
  function act(k) {
    const n = w.by(g.selected);
    $('hover').hidden = true;
    if (k === 'site') return openSite();
    if (k === 'perimeter') return openTraffic('edge');
    if (k === 'ltm') return openTraffic();
    if (k === 'deviceLtm' && n)
      return openTraffic(Traffic.fabric(n) ? 'fabric' : n.type === 'gpu' ? 'ai' : 'web');
    if (k === 'surge' || (k === 'plan' && w.s.surge)) return dialog('surge');
    if (k === 'waveResult') return dialog(k);
    if (k === 'resumeSurge') return switchLab(new Lab(read('surge')));
    if (['newSurge', 'dailySurge', 'replaySurge'].includes(k))
      return switchLab(
        Surge.create(k === 'dailySurge' ? Surge.today() : k === 'replaySurge' ? w.s.surge.day : ''),
      );
    if (k === 'retrySurge') return takePerk('retry');
    if (k === 'forecast') {
      if (hunting() || w.s.career.engaged || (w.s.surge && w.s.surge.state !== 'build')) return;
      return dialog(k);
    }
    if (k === 'launch' && w.s.surge && Surge.start(w)) {
      if (!speed) speedTo(1);
      acc = 0;
      lastTick = performance.now();
      sound.play('jump');
      pick('inspect');
      save();
      return;
    }
    if (k === 'fire' && w.s.surge && Surge.fire(w)) return redraw();
    if (k === 'contracts' || (k === 'plan' && w.s.career.engaged)) openMarket();
    else if (k === 'research') openResearch();
    else if (k === 'stay' || k === 'returnFloor') returnFloor();
    else if (k === 'autopatch') {
      if (pop.open) returnFloor();
      if (Automation.autoPatch(w)) {
        pick('inspect');
        redraw();
      } else events();
    } else if (k === 'copy' && n) {
      if (Automation.copy(w, n.uid)) {
        pick('paste');
        redraw();
      } else events();
    } else if (k === 'paste' && w.s.research.print) {
      if (pop.open) returnFloor();
      pick('paste');
    } else if (k === 'inference' && n) {
      if (w.set(n.uid, 'inference', !n.inference)) redraw();
    } else if (k === 'ship' || k === 'autosell') {
      if (k === 'ship') Research.ship(w);
      else if (w.has('cloud')) w.s.research.autosell = !w.s.research.autosell;
      redraw();
      if (page === 'research') openResearch(project);
    } else if (['plan', 'trace', 'menu', 'guide', 'restart', 'hunt'].includes(k)) dialog(k);
    else if (k === 'close') close();
    else if (k === 'campaign') switchLab(new Lab(read('save')));
    else if (k === 'resumeHunt') switchLab(new Lab(read('hunt')));
    else if (k === 'channel') {
      g.channel = g.channel ? 0 : 1;
      update();
    } else if (k === 'next') {
      w.advance();
      close();
      g.overlay = '';
      pick('inspect');
      redraw();
    } else if (k === 'reset') {
      w = g.lab = new Lab();
      g.moving = null;
      close();
      g.overlay = '';
      speed = 1;
      g.origin = g.selected = null;
      g.tool = 'patch';
      hall.resize();
      redraw();
    } else if (k === 'move' && movable(n)) {
      pick('inspect');
      g.moving = n.uid;
      update();
    } else if (k === 'connect' && n) {
      pick('patch');
      g.origin = n.uid;
      update();
    } else if (k === 'upgrade' && n) {
      if (w.upgrade(n.uid)) {
        hall.flash('upgrade', n.uid);
        redraw();
      } else events();
    } else if (k === 'off' && n) {
      if (w.set(n.uid, 'off', !n.off)) redraw();
    } else if (k === 'remove' && n) {
      if (w.remove(n.uid)) {
        g.selected = null;
        redraw();
      } else events();
    } else if (k === 'closeDetail' || k === 'cancel') pick('inspect');
    else if (k === 'expand') {
      if (w.expand()) redraw();
      else events();
    } else if (k === 'test') {
      if (w.test()) redraw();
      else events();
    } else if (k === 'sound') {
      prefs.muted = !prefs.muted;
      mix();
    } else if (['load', 'heat', 'power', 'probe'].includes(k)) {
      const want = pop.open || g.overlay !== k;
      if (pop.open) close();
      g.overlay = want ? k : '';
      update();
    }
  }
  document.addEventListener('pointerdown', () => sound.unlock(), { capture: true });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (e.detail) b.blur();
    const d = b.dataset;
    if (b.closest('#stage')) {
      if (!e.detail && d.cell)
        use({ uid: d.uid ? +d.uid : null, x: +d.cell.split(',')[0], y: +d.cell.split(',')[1] });
      else if (!e.detail && d.wire) inspect(d.wire);
      return;
    }
    if (
      d.invest ||
      d.priority ||
      d.market ||
      d.choice ||
      d.rule ||
      d.offer ||
      d.program !== undefined ||
      d.rewind !== undefined
    )
      return marketAction(d);
    if (d.sitetab !== undefined || d.sitecell || d.exercise || d.react || d.sitekey) return siteAction(d);
    if (d.pool || d.perimeter || d.trial || d.setting || d.netreset !== undefined) return trafficAction(d);
    if (d.speed !== undefined) return speedTo(+d.speed);
    if (d.perk) return takePerk(d.perk);
    if (d.round !== undefined) {
      switchLab(makeIncident(+d.round));
      return;
    }
    if (d.tech) {
      sound.play('select');
      openResearch(d.tech);
      return;
    }
    if (d.buy || d.place) {
      const id = d.buy || d.place;
      if (d.buy && !Research.buy(w, id)) return events();
      if (!w.has(id)) return;
      if (Research.hardware.includes(id)) {
        returnFloor();
        pick(id);
        toast(kit[id].name + ' · Select an empty bay');
      } else {
        redraw();
        openResearch(id);
      }
      return;
    }
    if (d.tool) {
      sound.play('select');
      pick(d.tool);
      return;
    }
    if (d.focus) {
      if (pop.open) close();
      inspect(d.focus.includes('-') ? d.focus : +d.focus);
      return;
    }
    if ((d.mode || d.dispatch) && g.selected) {
      if (w.set(g.selected, d.mode ? 'mode' : 'dispatch', d.mode || d.dispatch)) redraw();
      return;
    }
    if (d.action) {
      sound.play('click');
      act(d.action);
    }
  });
  pop.addEventListener('input', (e) => {
    const { id, value, checked } = e.target;
    if (id === 'muted' || id === 'reduced') prefs[id] = checked;
    else if (id === 'music' || id === 'effects') {
      prefs[id] = +value / 100;
      prefs.muted = false;
      $('muted').checked = false;
    }
    mix();
  });
  pop.addEventListener('cancel', (e) => {
    e.preventDefault();
    if (page !== 'win' && page !== 'waveResult') close();
  });
  function tooltip(text, x, y) {
    const el = $('hover');
    el.hidden = !text;
    if (!text) return;
    show('hover', text);
    el.style.left = clamp(x - el.offsetWidth / 2, 6, innerWidth - el.offsetWidth - 6) + 'px';
    el.style.top = (y - el.offsetHeight - 10 > 2 ? y - el.offsetHeight - 10 : y + 36) + 'px';
  }
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || pop.open || pointer) return;
    const b = e.target.closest('[data-tool]');
    if (!b) {
      $('hover').hidden = true;
      return;
    }
    const t = b.dataset.tool,
      rect = b.getBoundingClientRect();
    if (hunting() && kit[t])
      return tooltip(
        'Repair this incident with the equipment on the floor.',
        rect.left + rect.width / 2,
        rect.top,
      );
    const desc =
      kit[t]?.desc ||
      {
        patch: 'Click two devices or drag to connect them.',
        inspect: 'Inspect and upgrade equipment or fiber. Drag a device to move it with its connections.',
        remove: 'Recover the full purchase price of a device or fiber.',
        undo: 'Undo the last build or settings change.',
      }[t];
    tooltip(
      '<b>' + toolName(t) + (kit[t] ? ' · ' + kit[t].watts + ' kW' : '') + '</b><br>' + desc,
      rect.left + rect.width / 2,
      rect.top,
    );
  });
  stage.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const p = hit(e);
    if (p.uid) inspect(p.uid);
    else pick('inspect');
  });
  stage.onpointerdown = (e) => {
    if (e.button !== 0 || pointer || pop.open) return;
    $('hover').hidden = true;
    const p = hit(e);
    pointer = { ...p, id: e.pointerId, clientX: e.clientX, clientY: e.clientY };
    stage.setPointerCapture(e.pointerId);
  };
  stage.onpointermove = (e) => {
    if (
      pointer &&
      e.pointerId === pointer.id &&
      g.tool === 'inspect' &&
      !g.moving &&
      movable(w.by(pointer.uid)) &&
      Math.hypot(e.clientX - pointer.clientX, e.clientY - pointer.clientY) > 12
    ) {
      g.moving = pointer.uid;
      pointer.relocating = true;
      g.selected = null;
      update();
    }
    const { uid, x, y, q } = hit(e);
    hall.hover = w.by(uid) || (Number.isInteger(y) ? { x, y } : null);
    if (
      pointer &&
      g.tool === 'patch' &&
      kit[w.by(pointer.uid)?.type]?.ports &&
      Math.hypot(q.x - pointer.q.x, q.y - pointer.q.y) > 8
    ) {
      g.origin = pointer.uid;
      hall.dragAt = q;
      pointer.drag = true;
    }
  };
  stage.onpointerup = (e) => {
    if (!pointer || pointer.id !== e.pointerId) return;
    const p = hit(e),
      was = pointer;
    pointer = null;
    hall.dragAt = null;
    hall.hover = null;
    if (was.relocating) {
      if (p.y === undefined || p.uid === was.uid) pick('inspect');
      else relocate(p.x, p.y);
    } else if (was.drag) {
      if (p.uid && p.uid !== was.uid) patch(was.uid, p.uid);
      else update();
    } else if (p.uid === was.uid && Math.hypot(was.q.x - p.q.x, was.q.y - p.q.y) < 17) use(was);
  };
  stage.onpointerleave = () => {
    if (!pointer) hall.hover = null;
  };
  stage.onpointercancel = () => {
    if (pointer?.relocating) pick('inspect');
    pointer = null;
    hall.dragAt = null;
    hall.hover = null;
  };
  document.addEventListener('keydown', (e) => {
    sound.unlock();
    if (pop.open || e.repeat) return;
    const k = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey) {
      if (k === 'z') {
        e.preventDefault();
        pick('undo');
      }
      return;
    }
    if (k === ' ' && !e.target.matches('button:focus-visible')) {
      e.preventDefault();
      speedTo(0);
      return;
    }
    if (k === 'escape') {
      if (g.moving || g.selected || g.origin || g.tool !== 'inspect') pick('inspect');
      else act('menu');
      return;
    }
    if (/^\d$/.test(k)) {
      pick(tray[(+k + 9) % 10]);
      return;
    }
    const action = {
      o: 'site',
      l: 'ltm',
      e: 'perimeter',
      s: 'surge',
      f: 'forecast',
      b: 'fire',
      c: 'contracts',
      r: 'research',
      t: 'probe',
      q: 'load',
      h: 'heat',
      p: 'power',
      m: 'sound',
      '?': 'guide',
    }[k];
    if (action) act(action);
  });
  function frame(now) {
    const dt = Math.min(0.2, Math.max(0, now - lastTick) / 1000);
    lastTick = now;
    if (
      !document.hidden &&
      !pop.open &&
      speed &&
      (!w.s.ready || w.s.freeBuild) &&
      (!w.s.surge || w.s.surge.state === 'live')
    ) {
      acc += dt * speed * hz;
      while (acc >= 1) {
        w.step();
        acc--;
        if (
          ['settled', 'wave'].includes(w.events.at(-1)?.kind) ||
          w.events.some((e) => e.kind === 'sitePause')
        ) {
          acc = 0;
          break;
        }
      }
      events();
    }
    if (now - prevUi > 170) {
      update();
      prevUi = now;
      sound.update(clamp((w.m[1] + w.m[2]) / 34, 0, 1), !speed || pop.open || document.hidden, w.outage);
    }
    if (now - lastSave > 2400) {
      save();
      lastSave = now;
    }
    hall.draw(now, acc);
    requestAnimationFrame(frame);
  }
  window.addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => {
    save();
    lastTick = performance.now();
  });
  new ResizeObserver(() => hall.resize()).observe(stage);
  update();
  if (rush.pending(w.s.surge)) dialog('waveResult');
  else if (w.s.ready && !w.s.freeBuild) dialog('win');
  requestAnimationFrame(frame);
})();
