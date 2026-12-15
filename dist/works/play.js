'use strict';
(() => {
  const $ = (id) => document.getElementById(id);
  const {
    World,
    W,
    H,
    HZ,
    spec,
    items,
    tech,
    missions,
    zones,
    specialty,
    turn,
    dx,
    dy,
    shift,
    key,
    sector,
    laneType,
    hasOut,
    shape,
  } = Factory;
  const icons = {
    coin: 'M12 2 21 7v10l-9 5-9-5V7z M15 9h-5l-2 3 2 3h5',
    crate: 'M12 2 21 7v10l-9 5-9-5V7z M3 7l9 5 9-5M12 12v10M8 4.5l9 5',
    bolt: 'M14 2 4 14h7l-1 8 10-12h-7z',
    pause: 'M6 4h4v16H6z M14 4h4v16h-4z',
    sound: 'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 4q8 8 0 16',
    mute: 'M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6-6 6',
    help: 'M22 12a10 10 0 11-20 0 10 10 0 1120 0 M9 9a3 3 0 116 0c0 3-3 2-3 5 M12 17v.1',
    menu: 'M3 6h18M3 12h18M3 18h18',
    tech: 'M5 5h14v14H5z M9 9h6v6H9z M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3',
    order: 'M9 5H5v16h14V5h-4 M9 3h6v4H9z M8 12h8M8 16h5',
    map: 'M2 6l6-3 8 3 6-3v15l-6 3-8-3-6 3z M8 3v15m8-12v15',
    flow: 'M2 12h5l3-8 4 16 3-8h5',
    plus: 'M4 12h16M12 4v16',
    minus: 'M4 12h16',
    center: 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6 M9 9h6v6H9z',
    rotate: 'M21 9a9 9 0 10-1 9 M21 3v6h-6',
    copy: 'M9 9h12v12H9zM5 15H3V3h12v2',
    delete: 'M4 7h16M10 4h4M6 7l1 14h10l1-14M10 10v7m4-7v7',
    undo: 'M9 4l-6 6 6 6M3 10h10q8 0 8 8v2',
    close: 'M5 5l14 14M19 5 5 19',
    next: 'M9 5l7 7-7 7',
    check: 'M4 12l5 5L20 6',
    pointer: 'M6 3l14 10-7 1-4 7z',
    down: 'M5 8l7 7 7-7',
  };
  const icon = (i) =>
    '<svg class="ico" viewBox="0 0 24 24" fill="' +
    (i === 'pause' ? 'currentColor' : 'none') +
    '" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="' +
    icons[i] +
    '"/></svg>';
  const drawTool = (t) => {
    if (Props[t]) return '<img alt="" class="art" src="' + Props[t].src + '">';
    let pic =
      t === 'belt' || t === 'bridge'
        ? '<rect x="10" y="19" width="56" height="39" rx="6" fill="#0a131c"/><rect x="11" y="18" width="54" height="33" rx="5" stroke="#98afbe" stroke-width="3" fill="#364856"/><path d="M17 22v25m10-25v25m10-25v25m10-25v25m10-25v25" stroke="#1d2833" stroke-width="6"/><path d="M23 25l9 10-9 9m18-19 9 10-9 9" stroke="#ffbc57" stroke-width="5" fill="none"/>'
        : t === 'split'
          ? '<rect x="12" y="14" width="52" height="50" rx="10" fill="#582e12"/><rect x="12" y="10" width="52" height="48" rx="9" fill="#f5a024" stroke="#ffdb86" stroke-width="3"/><path d="M17 34h36M43 26l10 8-10 8M31 34V20m-6 6 6-6 6 6M31 34v14m-6-6 6 6 6-6" fill="none" stroke="#362e2a" stroke-width="4" stroke-linejoin="round"/>'
          : '<path d="M22 13l38 28-20 2-10 18z" fill="#d4f6ff" stroke="#182534" stroke-width="6"/><path d="M22 13l38 28-20 2-10 18z" fill="#94c7de" stroke="#e0f7fc" stroke-width="3"/>';
    return '<svg viewBox="0 0 76 72" class="art" aria-hidden="true">' + pic + '</svg>';
  };
  const names = { inspect: 'Inspect', delete: 'Remove', copy: 'Copy', stamp: 'Blueprint' };
  const tools = ['belt', 'source', 'cpu', 'gpu', 'split', 'lab', 'cool', 'power', 'hub', 'inspect'];
  const prices = (n) => Math.floor(n).toLocaleString('en-US');
  const dirName = ['Right', 'Down', 'Left', 'Up'],
    arrows = ['→', '↓', '←', '↑'];
  const num = (x, y) => String.fromCharCode(65 + 1 + y) + (x + 2);
  const sectorName = (id) => num(...id.split(',').map(Number));
  const colorName = (i, plural = false) =>
    '<b style="color:' + items[i].color + '">' + items[i].name + (plural ? 's' : '') + '</b>';
  const show = (id, txt) => {
    const el = $(id);
    if (el._shown !== txt) {
      el.innerHTML = txt;
      el._shown = txt;
    }
  };
  const button = (act, title, kind = 'secondary') =>
    '<button class="' + kind + '" data-act="' + act + '">' + title + '</button>';
  const line = (title, value) => '<div class="line data"><span>' + title + '</span><b>' + value + '</b></div>';
  const bar = (ratio, color) =>
    '<div class="bar"><i style="width:' + Math.min(100, ratio * 100) + '%;background:' + color + '"></i></div>';
  const prefix = 'throughput.factory.';
  const read = (name, fallback = null) => {
    try {
      return JSON.parse(localStorage.getItem(prefix + name)) ?? fallback;
    } catch {
      return fallback;
    }
  };
  let storage = true;
  const write = (name, o) => {
    try {
      localStorage.setItem(prefix + name, JSON.stringify(o));
    } catch {
      storage = false;
    }
  };
  const prefs = read('options', {
    music: 0.55,
    effects: 0.72,
    muted: false,
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  });
  const sound = new FactoryAudio();
  let world;
  try {
    world = new World(read(read('mode') === 'challenge' ? 'challenge' : 'save'));
  } catch {
    world = new World();
  }
  const view = new Deck($('world'), world);
  const clipboardKey = () => (world.s.challenge ? 'challenge.print' : 'print');
  let speed = 1,
    prior = 1,
    drag = null,
    blueprint = read(clipboardKey()),
    dialog = '',
    toastTimer,
    inspectID = '',
    mobile = false;
  const selected = () => view.pick && world.at(view.pick.x, view.pick.y);
  const stage = () => world.s.stage;
  const clock = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  const play = (k, pan) => sound.play(k, pan);
  let lastShip = 0;
  const save = () => {
    const slot = world.s.challenge ? 'challenge' : 'save';
    write(slot, world.s);
    write('mode', slot);
    write(slot + '.sector', view.selected);
  };
  const pop = $('pop');
  const setAudio = () => {
    view.reduced = prefs.reduced;
    sound.setMix(prefs.muted ? 0 : prefs.music, prefs.muted ? 0 : prefs.effects);
    show('sound', icon(prefs.muted ? 'mute' : 'sound'));
    write('options', prefs);
  };
  function toast(msg, bad = false) {
    clearTimeout(toastTimer);
    $('notice').textContent = msg;
    $('notice').className = bad ? 'bad show' : 'show';
    toastTimer = setTimeout(() => ($('notice').className = ''), bad ? 2600 : 2250);
  }
  function collect() {
    for (const e of world.events) {
      if (e.type === 'freight') {
        view.fx(e, items[e.kind].color);
      } else if (e.type === 'ship') {
        if (world.s.tick - lastShip >= 11) {
          view.fx(e, items[e.kind].color, '+' + e.amount);
          play('ship');
          lastShip = world.s.tick;
        }
      } else {
        if (e.type === 'win') open('win');
        else if (e.msg) toast(e.msg, e.type === 'error');
        play(e.type);
      }
    }
    world.events.length = 0;
  }
  const zoneInfo = (id) => {
    const [name, type, m] = zones[id];
    return (
      '<b>' +
      name +
      '</b><small>' +
      (type ? '+' + Math.round((m - 1) * 100) + '% ' + spec[type].name : 'Starting sector') +
      '</small>'
    );
  };
  function toolInfo(t) {
    if (t === 'inspect') return 'Select a machine to manage it. Drag the floor to pan.';
    const s = spec[t];
    if (!s) return '';
    return (
      '<strong>' +
      s.name +
      ' <span class="gold">' +
      (s.cost ? prices(s.cost) + ' cr' : 'Free') +
      '</span></strong>' +
      (s.kw ? ' · ' + s.kw + ' MW' : '') +
      '<small>' +
      s.desc +
      '</small>'
    );
  }
  function choose(t) {
    drag = null;
    view.pick = null;
    view.hover = null;
    view.future = null;
    view.copyRect = null;
    hide();
    view.tool = t;
    $('world').style.cursor = t === 'inspect' ? 'grab' : 'crosshair';
    if (mobile && spec[t]) toast(spec[t].name + ' · ' + spec[t].cost + ' cr · ' + spec[t].desc);
    sync();
  }
  function setup() {
    document.querySelectorAll('[data-i]').forEach((el) => (el.innerHTML = icon(el.dataset.i)));
    $('build').innerHTML = tools
      .map(
        (t, i) =>
          '<button class="slot" data-tool="' +
          t +
          '"><kbd>' +
          ((i + 1) % 10) +
          '</kbd>' +
          drawTool(t) +
          (spec[t]?.name || names[t]) +
          '<small>' +
          (spec[t]?.cost ? icon('coin') + spec[t].cost : t === 'inspect' ? 'Pan' : 'Free') +
          '</small></button>',
      )
      .join('');
    setAudio();
    const last = read((world.s.challenge ? 'challenge' : 'save') + '.sector');
    if (world.s.sectors.includes(last)) view.go(last);
    if (stage() > 0 || world.s.challenge) view.tool = 'inspect';
    resize();
    sync();
  }
  function updateHud() {
    const w = world,
      s = w.s,
      g = w.goal();
    show('cash', prices(s.credits));
    $('paste').hidden = !blueprint;
    const activeZone = zones[view.selected];
    const local = [0, 0, 0, 0];
    for (const item of s.recent) if (item.sector === view.selected) local[item.kind] += 3;
    show(
      'readout',
      '<div class="line"><b>' +
        sectorName(view.selected) +
        ' · ' +
        activeZone[0] +
        '</b>' +
        icon('flow') +
        '</div>' +
        '<div class="exports">' +
        [1, 2, 3]
          .map(
            (i) =>
              '<span><span style="color:' +
              items[i].color +
              '">' +
              items[i].name +
              's</span><b>' +
              local[i] +
              '<small>/m</small></b></span>',
          )
          .join('') +
        '</div>',
    );
    document
      .querySelectorAll('.slot')
      .forEach((btn) => btn.classList.toggle('short', (spec[btn.dataset.tool]?.cost || 0) > s.credits));
    show('power', w.load + '<small> / ' + w.capacity + '</small><small class="unit"> MW</small>');
    $('elec').classList.toggle('bad', w.factor < 1);
    $('meter').firstChild.style.width = Math.min(100, (100 * w.load) / Math.max(1, w.capacity)) + '%';
    show('rpm', w.rate() + '<small> /min</small>');
    const parts = g.parts
      .map(
        (p) =>
          '<div class="goal"><div class="line"><span>' +
          p.label +
          '</span><strong>' +
          Math.min(p.done, p.target) +
          ' / ' +
          p.target +
          '</strong></div>' +
          bar(p.done / p.target, items[p.idx]?.color || '#ffbf5c') +
          '</div>',
      )
      .join('');
    show('scenarioLabel', s.challenge ? 'Main factory' : 'Troubleshoot');
    $('scenario').setAttribute('aria-label', s.challenge ? 'Return to main factory' : 'Try troubleshooting');
    const goalText =
      !s.challenge && s.stage === 0 && w.at(7, 2) && !w.at(9, 2)
        ? 'Keep dragging the line to the orange dock.'
        : g.hint;
    show(
      'mission',
      '<div><div class="line brow">' +
        (s.challenge
          ? 'Troubleshoot'
          : 'Goal ' + String(s.stage + 1).padStart(2, '0') + (s.stage < 10 ? ' / 10' : '')) +
        (s.sectors.length > 1 ? ' · ' + sectorName(view.selected) : '') +
        icon('next') +
        '</div><h1>' +
        g.title +
        '</h1></div><p>' +
        goalText +
        '</p><div class="targets">' +
        parts +
        '</div>',
    );
    show('chips', String(s.science));
    show('count', s.sectors.length + '/9');
    const o = s.order;
    $('contract').hidden = !o;
    show('timer', o ? clock(Math.max(0, Math.ceil(o.seconds - (s.tick - o.start) / HZ))) : icon('next'));
    if (o) {
      const sent = s.totals[o.kind] - o.base;
      show(
        'contract',
        line(items[o.kind].name + ' order', sent + '/' + o.qty) + bar(sent / o.qty, items[o.kind].color),
      );
    }
    for (const b of document.querySelectorAll('button[data-tool]')) {
      const t = b.dataset.tool,
        on = t === view.tool || (t === 'copy' && view.tool === 'stamp');
      b.classList.toggle('selected', on);
      b.classList.toggle('sel', on);
      b.setAttribute('aria-pressed', on);
    }
    for (const b of document.querySelectorAll('[data-speed]'))
      b.classList.toggle('sel', +b.dataset.speed === speed);
    for (const b of document.querySelectorAll('#views button'))
      b.classList.toggle('sel', view.overlay === b.dataset.act);
    document.querySelector('[data-act="undo"]').disabled = !w.history.length;
    show('arrow', arrows[view.dir]);
    const t = view.tool,
      selectedTool = spec[t];
    const tip =
      (!speed ? '<b class="gold">Paused</b> · ' : '') +
      (view.overlay === 'flow'
        ? 'Flow view · select a bottleneck'
        : view.overlay === 'power'
          ? 'Power view · ' + Math.round(w.factor * 100) + '% speed'
          : w.factor < 1
            ? '<b class="bad">Low power</b> · Add a reactor'
            : t === 'copy'
              ? 'Drag around the line you want to copy'
              : t === 'stamp'
                ? 'Place blueprint · R rotates · Esc cancels'
                : t === 'delete'
                  ? 'Drag to dismantle · full refund'
                  : t === 'inspect'
                    ? mobile
                      ? 'Drag to pan'
                      : 'Drag to pan · Scroll to zoom'
                    : t === 'belt'
                      ? mobile
                        ? 'Drag to lay belts'
                        : 'Drag to lay belts · Right-click to inspect'
                      : selectedTool.name +
                        ' · <b class="gold">' +
                        selectedTool.cost +
                        ' cr</b>' +
                        (hasOut(t)
                          ? ' · ' + arrows[view.dir] + ' ' + (mobile ? 'Rotate' : 'R to rotate')
                          : ''));
    show('context', tip);
    $('context').classList.toggle('highlight', w.factor < 1 || !speed);
    $('readout').style.visibility =
      !mobile && $('goals').getBoundingClientRect().bottom + 10 > $('readout').getBoundingClientRect().top
        ? 'hidden'
        : '';
  }
  function inspect() {
    const b = selected(),
      el = $('detail');
    el.hidden = !b;
    if (!b) {
      inspectID = '';
      return;
    }
    const w = world,
      sp = spec[b.type],
      id = JSON.stringify(shape(b)) + w.has('freight') + w.maxLevel();
    el.classList.toggle('west', !mobile && view.screen(b)[0] > innerWidth - 395);
    const desc =
      b.type === 'hub' && b.channel
        ? b.channel > 0
          ? 'Relays incoming cargo to a paired receiver. Only selling docks earn credits.'
          : 'Outputs freight from the paired sender. Rotate to aim the exit.'
        : sp.desc;
    if (inspectID !== id) {
      inspectID = id;
      const options = [
        'Balance open exits',
        'Straight first, overflow to sides',
        'Only data straight',
        'Only tokens straight',
        'Only models straight',
        'Only cores straight',
      ];
      el.innerHTML =
        '<div class="line"><h2>' +
        drawTool(b.type) +
        sp.name +
        (b.level > 1 ? ' ' + ['', 'I', 'II', 'III'][b.level] : '') +
        '</h2><button data-act="inspect" class="close" aria-label="Close">' +
        icon('close') +
        '</button></div>' +
        '<p>' +
        desc +
        '</p><div id="values"></div>' +
        (b.type === 'split'
          ? '<p>Routing rule</p><select id="rule" aria-label="Routing rule">' +
            options
              .map(
                (n, i) =>
                  '<option value="' + i + '" ' + (b.policy === i ? 'selected' : '') + '>' + n + '</option>',
              )
              .join('') +
            '</select><small> Side outputs skip full belts. Filters send other items to the sides.</small>'
          : '') +
        (b.type === 'hub' && w.has('freight')
          ? '<p>Dock mode</p><select id="freight" aria-label="Dock mode">' +
            [0, 1, -1, 2, -2, 3, -3, 4, -4]
              .map(
                (v) =>
                  '<option value="' +
                  v +
                  '" ' +
                  (b.channel === v ? 'selected' : '') +
                  '>' +
                  (v === 0 ? 'Sell exports' : v > 0 ? 'Send on channel ' + v : 'Receive on channel ' + -v) +
                  '</option>',
              )
              .join('') +
            '</select>'
          : '') +
        (w.canLevel(b) ? button('upgrade', 'Upgrade · ' + prices(w.upgradeCost(b)) + ' cr', 'primary') : '') +
        '<div class="row">' +
        (hasOut(b.type) || b.channel < 0 ? button('rotate', 'Rotate ' + arrows[b.d]) : '') +
        (!laneType(b.type) ? button('toggle', b.off ? 'Enable' : 'Disable') : '') +
        button('sell', b.paid ? 'Sell +' + b.paid : 'Remove', 'secondary sell') +
        '</div>';
    }
    const [state, reason] = w.diagnose(b);
    const normal = [
      'Running',
      'Moving',
      'Generating',
      'Shipping',
      'Cooling',
      'Empty',
      'Receiving',
      'Sending',
    ].includes(state);
    const stocks =
      sp.recipe
        ?.map((n, i) => (n ? line(items[i].name + ' input', b.input[i] + ' / ' + (n + 2)) : ''))
        .join('') || '';
    const capacity =
      b.type === 'hub'
        ? 120 * b.level * w.factor * specialty(b)
        : sp.cycles
          ? (60 * HZ * b.speed) / sp.cycles
          : laneType(b.type)
            ? (60 * HZ) / w.laneTicks
            : 0;
    show(
      'values',
      line('Status', '<span class="' + (normal ? 'good' : 'gold') + '">' + state + '</span>') +
        (!normal ? '<p>' + reason + '</p>' : '') +
        (state === 'Blocked' && w.near(b)?.type === 'belt' && w.near(b).d === turn(b.d, 2)
          ? '<button class="secondary" data-locate="' +
            key(w.near(b).x, w.near(b).y) +
            '">Inspect opposing belt ' +
            arrows[w.near(b).d] +
            '</button>'
          : '') +
        stocks +
        (capacity ? line('Capacity', Math.round(capacity) + ' /min') : '') +
        (specialty(b) > 1 ? line('Sector bonus', '+' + Math.round((specialty(b) - 1) * 100) + '%') : '') +
        (b.cooling ? line('Cooling boost', '+' + Math.round(b.cooling * 100) + '%') : '') +
        (sp.kw ? line('Power', w.draw(b) + ' MW') : '') +
        (b.type === 'power' ? line('Output', w.watts(b) + ' MW') : '') +
        (capacity ? line(b.type === 'hub' && !b.channel ? 'Shipped' : 'Processed', prices(b.done)) : ''),
    );
  }
  function edges() {
    const buttons = [];
    const left = $('goals').getBoundingClientRect().right + 50;
    for (const f of world.frontier()) {
      const location = { x: (f.sx + 0.5) * W - 0.5, y: (f.sy + 0.5) * H - 0.5 };
      const [cx, cy] = view.screen(location);
      if (
        view.zoom < 0.75 &&
        cx > left &&
        cx < innerWidth - 125 &&
        cy > 120 &&
        cy < $('tools').offsetTop - 70
      ) {
        buttons.push(
          '<button data-act="map" aria-label="View expansion options"  style="left:' +
            cx +
            'px;top:' +
            cy +
            'px">' +
            icon('plus') +
            sectorName(f.id) +
            ' · ' +
            prices(world.expansionPrice()) +
            ' cr</button>',
        );
      }
    }
    show('sceneButtons', buttons.join(''));
  }
  function sync() {
    collect();
    updateHud();
    inspect();
  }
  function resize() {
    mobile =
      !(innerHeight <= 525 && innerWidth > innerHeight) &&
      (innerWidth < 740 || innerWidth < innerHeight * 1.15);
    view.resize();
    edges();
    hide();
  }
  function guide() {
    return (
      '<p>Drag belts from a machine’s gold arrow into the next machine. Tap an existing machine to upgrade it. Taps need cyan crystal seams. Docks sell every finished product.</p>' +
      '<h3>Production recipes</h3>' +
      ['source', 'cpu', 'gpu', 'lab']
        .map(
          (t) =>
            '<div class="read line"><span>' +
            drawTool(t) +
            spec[t].name +
            '</span><b>' +
            [
              'Seam → ' + colorName(0),
              colorName(0) + ' → ' + colorName(1),
              '2 ' + colorName(1) + 's → ' + colorName(2),
              colorName(1) + ' + ' + colorName(2) + ' → ' + colorName(3),
            ][spec[t].out] +
            '</b></div>',
        )
        .join('') +
      '<h3>Build a reliable line</h3><p>Drop a processor or router onto a belt to replace it. Side feeds merge automatically. Drag all the way across a straight belt to bridge it. Select a router to balance, prioritize or filter its outputs.</p>' +
      '<p>Follow a queue to the first blocked machine. The flow view shows why it stopped. Coolers speed up nearby processors. If power is low, all machines slow down.</p>' +
      '<h3>Expand</h3><p>Buy a neighboring sector on the map. Lay belts across the seam. Each sector counts as active when a dock on it shipped in the last 20 seconds.</p>' +
      '<h3>Freight relays</h3><p>Research relays to connect distant lines. Set one dock to Send and another to Receive on the same channel. Rotate the receiver to aim its output. A blocked destination stops the transfer. Only a selling dock generates revenue.</p><h3>Shortcuts</h3><p>1–9 build · 0 inspect · R rotate · C copy · V paste · X remove · Ctrl Z undo · F flow · P power · Space pause · Esc cancel. Drag in Inspect mode or use the middle button to pan. Shift turns a belt corner the other way. Use arrow keys and Enter to place one tile.</p>'
    );
  }
  const tips = [
    'Drag from the last green token across the gap to the orange dock. You can also tap the dashed line.',
    'Pick GPU in the tray, then drop it onto the top belt between the CPU and the dock. Each model uses two tokens.',
    'The lower CPU is waiting for an exit. Place a dock immediately to its right. You now ship tokens and models at once.',
    'Upgrade a tap and its CPU. Click the yellow reactor to expand your power budget.',
    'Buy an adjacent sector. Build a tap on a seam, a CPU beside it and a dock at the end. Ship from two sectors within the same 20 seconds.',
    'Use a router after a CPU. Send tokens straight to a GPU and sideways to a foundry. Connect the GPU to another side of the same foundry.',
    'Keep one line for each product. Build more taps or use priority overflow on a router.',
    'Copy a line by dragging over its machines. Stamp the copy onto matching seams in a new sector.',
    'Use the flow view to find the first blocked output. Upgrade slow processors and docks, then expand.',
    'Run at least one shipping dock in four sectors. Each dock must ship within the last 20 seconds.',
  ];
  function goalPage() {
    const g = world.goal(),
      i = stage();
    if (g.guide)
      return (
        '<p>' +
        g.guide +
        '</p>' +
        g.parts
          .map(
            (p) =>
              '<div class="read">' +
              line(p.label, p.done + ' / ' + p.target) +
              bar(p.done / p.target, '#67f4b7') +
              '</div>',
          )
          .join('') +
        '<p class="gold">Reward · ' +
        prices(g.reward) +
        ' credits and ' +
        g.chips +
        ' research chips</p>' +
        button('map', 'Compare sectors', 'primary')
      );
    if (world.s.challenge)
      return (
        '<p>' +
        g.hint +
        '</p>' +
        g.parts
          .map(
            (p) =>
              '<div class="read">' +
              line(p.label, p.done + ' / ' + p.target) +
              bar(p.done / p.target, '#67f4b7') +
              '</div>',
          )
          .join('') +
        '<h3>Diagnostic tools</h3><p>Select a machine to check its inputs. Use Sectors to switch decks. The production report can take you straight to a queue.</p>' +
        (i === 0
          ? '<details><summary>Show a hint</summary><p>The B2 foundry needs tokens. Check the gold router upstream. On B3, look for arrows pointing at each other on the middle line.</p></details>'
          : '') +
        button('stats', 'Production report', 'primary')
      );
    return (
      '<p>' +
      (tips[i] || g.hint) +
      '</p>' +
      g.parts
        .map(
          (p) =>
            '<div class="read">' +
            line(p.label, prices(p.done) + ' / ' + prices(p.target)) +
            bar(p.done / p.target, items[p.idx]?.color || '#64ebab') +
            '</div>',
        )
        .join('') +
      '<p class="gold">Reward · ' +
      prices(g.reward) +
      ' credits and ' +
      g.chips +
      ' research chip' +
      (g.chips === 1 ? '' : 's') +
      '</p>' +
      '<h3>Factory milestones</h3>' +
      missions
        .map(
          ([n], j) =>
            '<div class="line read ' +
            (i === j ? 'gold' : i > j ? 'good' : 'sub') +
            '">' +
            (j + 1) +
            ' · ' +
            n +
            (i > j ? icon('check') : i === j ? 'Current' : '') +
            '</div>',
        )
        .join('')
    );
  }
  function tuning() {
    const id = view.selected,
      a = world.tuning(id),
      cost = world.tuneCost(id);
    const ready = world.s.credits >= cost.credits && world.s.science >= cost.chips;
    return (
      '<h3>' +
      sectorName(id) +
      ' · ' +
      zones[id][0] +
      ' upgrades</h3>' +
      (!world.s.totals[3]
        ? '<p>Export a core to unlock local upgrades.</p>'
        : '<p>Production +' +
          a.speed * 20 +
          '% · Power savings ' +
          a.efficiency * 12 +
          '% · ' +
          cost.level +
          '/5 slots</p>' +
          (cost.level < 5
            ? '<small>Next slot costs ' +
              prices(cost.credits) +
              ' cr and ' +
              cost.chips +
              ' chips.</small><div class="row">' +
              ['speed', 'efficiency']
                .map(
                  (k) =>
                    '<button class="secondary" data-tune="' +
                    k +
                    '" ' +
                    (ready ? '' : 'disabled') +
                    '>' +
                    (k === 'speed' ? '+20% production' : '−12% power use') +
                    '</button>',
                )
                .join('') +
              '</div>'
            : ''))
    );
  }
  function research() {
    const w = world;
    return (
      '<p>You have <b class="gold">' +
      w.s.science +
      ' chips</b>. Earn more from goals and orders. Research applies to the entire factory.</p>' +
      (w.s.totals[3] ? tuning() + '<h3>Factory research</h3>' : '') +
      Object.entries(tech)
        .map(([id, [name, cost, desc]]) => {
          const locked = id === 'trade' && !w.s.totals[3];
          return (
            '<button class="choice ' +
            (w.has(id) ? 'active' : '') +
            '" ' +
            (w.has(id) || locked ? 'disabled' : '') +
            ' data-research="' +
            id +
            '">' +
            icon(w.has(id) ? 'check' : 'tech') +
            '<span>' +
            name +
            '<small>' +
            desc +
            '</small></span><b class="gold">' +
            (w.has(id) ? 'Installed' : locked ? 'Ship a core' : cost + ' chips') +
            '</b></button>'
          );
        })
        .join('') +
      (w.has('agent')
        ? '<label class="line read">Repeat the last order<input type="checkbox" id="auto" ' +
          (w.s.auto ? 'checked' : '') +
          '></label>'
        : '')
    );
  }
  function orders() {
    const s = world.s,
      o = s.order;
    const list = [1, 2, 3]
      .map((k) => {
        const a = world.orderOffer(k),
          selected = o?.kind === k;
        return (
          '<button class="choice ' +
          (selected ? 'active' : '') +
          '" data-order="' +
          k +
          '" ' +
          (o ? 'disabled' : '') +
          '>' +
          drawTool(['', 'cpu', 'gpu', 'lab'][k]) +
          '<span>Ship ' +
          a.qty +
          ' ' +
          items[k].name.toLowerCase() +
          's<small>+' +
          a.reward +
          ' cr · +' +
          a.chips +
          ' chip' +
          (a.chips === 1 ? '' : 's') +
          '</small></span><b>' +
          (selected ? 'Active' : a.seconds + 's') +
          '</b></button>'
        );
      })
      .join('');
    return (
      '<p>Earn extra credits and research chips for products you already export. Orders start on acceptance and expire without a penalty. Your factory pauses while this window is open.</p>' +
      list +
      (o
        ? '<h3>' +
          (s.totals[o.kind] - o.base) +
          ' / ' +
          o.qty +
          ' shipped · ' +
          Math.ceil(o.seconds - (s.tick - o.start) / HZ) +
          's left</h3>' +
          bar((s.totals[o.kind] - o.base) / o.qty, items[o.kind].color) +
          '<div class="row">' +
          button('cancelorder', 'Abandon order') +
          '</div>'
        : '') +
      (world.has('agent')
        ? '<label class="line read">Automatically repeat orders<input type="checkbox" id="auto" ' +
          (s.auto ? 'checked' : '') +
          '></label>'
        : '<p>Research Auto dispatch to renew orders automatically.</p>')
    );
  }
  function map() {
    const w = world,
      front = w.frontier(),
      active = new Set(w.s.recent.map((r) => r.sector)),
      rates = w.sectorRates();
    return (
      '<p>' +
      (front.length
        ? 'Expand for ' + prices(w.expansionPrice()) + ' credits to add 96 tiles and four seams. '
        : 'All nine sectors are connected. ') +
      'Select a sector to travel.</p><p>Exports per minute · ' +
      [1, 2, 3].map((i) => colorName(i, true)).join(' / ') +
      '</p><div class="map">' +
      Array.from({ length: 9 }, (_, i) => {
        const k = key((i % 3) - 1, Math.floor(i / 3) - 1),
          owned = w.s.sectors.includes(k),
          buy = front.some((f) => f.id === k);
        return (
          '<button data-sector="' +
          k +
          '" class="' +
          (buy ? 'free' : view.selected === k ? 'selected' : '') +
          '" ' +
          (owned || buy ? '' : 'disabled') +
          '><span>' +
          sectorName(k) +
          ' · ' +
          (owned ? (active.has(k) ? 'Shipping' : 'Owned') : buy ? 'Expand' : 'Locked') +
          '</span>' +
          zoneInfo(k) +
          (owned
            ? '<span class="deckRates">' +
              [1, 2, 3]
                .map((i) => '<b style="color:' + items[i].color + '">' + rates[k][i] + '</b>')
                .join(' / ') +
              '</span>'
            : '') +
          '</button>'
        );
      }).join('') +
      '</div>' +
      line('Active in the last 20s', w.activeSectors() + ' / ' + w.s.sectors.length) +
      button('overview', 'See entire factory', 'primary')
    );
  }
  function report() {
    const w = world;
    const issues = [];
    for (const b of w.blocks) {
      const [status, reason] = w.diagnose(b);
      const next = w.near(b);
      if (status === 'Blocked' && next?.stall > 12 && next.cargo && b.type !== 'split') continue;
      if (
        ['Wrong input', 'Open end', 'Unpaired', 'Blocked'].includes(status) ||
        (status === 'Waiting' && b.type === 'lab')
      ) {
        const pos = sectorName(sector(b.x, b.y));
        issues.push(
          '<button class="choice" data-locate="' +
            key(b.x, b.y) +
            '">' +
            drawTool(b.type) +
            '<span>' +
            pos +
            ' · ' +
            spec[b.type].name +
            ' · ' +
            status +
            '<small>' +
            reason +
            '</small></span>' +
            icon('next') +
            '</button>',
        );
      }
    }
    return (
      '<p>Rates use the last 20 seconds. A sector counts when one of its docks ships in that window.</p>' +
      [1, 2, 3]
        .map(
          (k) =>
            '<div class="read">' +
            line(colorName(k, true), prices(w.s.totals[k]) + ' total · ' + w.rate(k) + '/min') +
            '</div>',
        )
        .join('') +
      [
        ['Peak throughput', w.s.peak + '/min'],
        ['Active sectors', w.activeSectors() + ' / ' + w.s.sectors.length],
      ]
        .map(([n, v]) => '<div class="read">' + line(n, v) + '</div>')
        .join('') +
      (issues.length ? '<h3>Inspect bottlenecks</h3>' + issues.slice(0, 6).join('') : '') +
      button('flow', 'Show flow on deck', 'primary') +
      [
        ['Orders filled', w.s.orders],
        ['Freight delivered', w.progressValue('freight') + '/min'],
        ['Machines', w.blocks.filter((b) => !laneType(b.type)).length],
        ['Power efficiency', Math.round(100 * w.factor) + '%'],
        ['Factory time', clock(w.s.tick / HZ)],
      ]
        .map(([n, v]) => '<div class="read">' + line(n, v) + '</div>')
        .join('')
    );
  }
  function options() {
    let network = location.protocol === 'file:' ? 'index.html' : './';
    if (globalThis.factoryArt) network = globalThis.throughputBundle ? '#network' : null;
    return (
      '<p>' +
      (storage
        ? 'Factory progress saves automatically on this device.'
        : 'Storage is unavailable. Progress lasts until you close this page.') +
      '</p>' +
      '<div class="settings">' +
      ['music', 'effects']
        .map(
          (k) =>
            '<label class="line">' +
            (k === 'music' ? 'Music' : 'Effects') +
            '<input type="range" min="0" max="100" value="' +
            Math.round(prefs[k] * 100) +
            '" id="' +
            k +
            '"></label>',
        )
        .join('') +
      '<label class="line">Mute all<input id="muted" type="checkbox" ' +
      (prefs.muted ? 'checked' : '') +
      '></label><label class="line">Reduced motion<input id="reduced" type="checkbox" ' +
      (prefs.reduced ? 'checked' : '') +
      '></label></div>' +
      button('close', 'Resume building', 'primary') +
      '<div class="row">' +
      button('help', 'How to play') +
      button('new', world.s.challenge ? 'Restart scenario' : 'New factory') +
      '</div><div class="row">' +
      button('challenge', world.s.challenge ? 'Main factory' : 'Troubleshoot') +
      '</div>' +
      (network ? '<a href="' + network + '">Play Network</a>' : '') +
      (globalThis.factoryArt || location.protocol === 'file:'
        ? ''
        : '<div class="row"><a href="orbital/">Orbital shifts</a><a href="classic/">Unity Classic</a></div>')
    );
  }
  function open(id) {
    dialog = id;
    hide();
    drag = null;
    view.hover = null;
    view.future = null;
    const pages = {
      help: ['Factory guide', guide],
      tech: ['Research', research],
      orders: ['Orders', orders],
      stats: ['Production', report],
      goals: [world.goal().title, goalPage],
      map: ['Sector map', map],
      menu: ['Options', options],
      challenge: world.s.challenge
        ? [
            'Return to your factory',
            () =>
              '<p>Your troubleshooting progress is saved separately. Resume building your original factory from where you left off.</p>' +
              button('switch', 'Return to main factory', 'primary'),
          ]
        : [
            'Troubleshoot',
            () =>
              '<p>Take over a running factory that can’t keep up with demand. Trace the queues, repair bottlenecks and raise its output. Your main factory is saved separately.</p>' +
              button('switch', read('challenge') ? 'Resume troubleshooting' : 'Enter the factory', 'primary'),
          ],
      win: [
        world.s.challenge ? 'Production restored' : 'Grid online',
        () =>
          '<p>' +
          (world.s.challenge
            ? 'Your repairs brought the station up to speed.'
            : 'All ten goals complete. Your factory can keep growing in deep orbit.') +
          '</p>' +
          [
            ['Time on station', clock(world.s.tick / HZ)],
            ['Peak throughput', world.s.peak + '/min'],
            ['Total shipments', prices(world.s.totals.reduce((a, b) => a + b, 0))],
            ['Orders filled', world.s.orders],
            ['Active sectors', world.activeSectors()],
          ]
            .map(([label, n]) => '<div class="read">' + line(label, n) + '</div>')
            .join('') +
          button('overview', 'View the entire factory', 'primary') +
          (world.s.challenge
            ? '<div class="row">' + button('switch', 'Return to main factory') + '</div>'
            : ''),
      ],
      new: [
        'Start over?',
        () =>
          '<p>This replaces your saved ' +
          (world.s.challenge ? 'troubleshooting scenario' : 'factory') +
          '. Your other game modes keep their saves.</p><div class="row">' +
          button('menu', 'Cancel') +
          button('reset', 'Start over', 'primary') +
          '</div>',
      ],
    };
    const [title, content] = pages[id];
    pop.innerHTML =
      '<button class="close" data-act="close" aria-label="Close">' +
      icon('close') +
      '</button><div class="brow">Throughput</div><h2>' +
      title +
      '</h2>' +
      content();
    if (!pop.open) pop.showModal();
    pop.scrollTop = 0;
  }
  function close() {
    dialog = '';
    pop.close();
    lastTick = performance.now();
  }

  function turnTool() {
    const b = selected();
    if (b && (hasOut(b.type) || b.channel < 0)) {
      const opts = { d: turn(b.d) };
      if (b.type === 'bridge') opts.overDir = turn(b.overDir);
      world.edit(b, opts);
    } else if (view.tool === 'stamp' && blueprint) {
      const { w, h, cells } = blueprint;
      blueprint = {
        w: h,
        h: w,
        cells: cells.map((c) => ({
          ...c,
          x: h - 1 - c.y,
          y: c.x,
          d: turn(c.d),
          overDir: c.type === 'bridge' ? turn(c.overDir) : undefined,
        })),
      };
    } else view.dir = turn(view.dir);
    play('rotate');
  }
  function setSpeed(value) {
    if (value === 0 && speed === 0) value = prior;
    if (speed) prior = speed;
    speed = value;
    play(speed ? 'resume' : 'pause');
  }
  function action(a) {
    const b = selected();
    hide();
    if (['help', 'tech', 'orders', 'stats', 'goals', 'map', 'menu', 'new', 'challenge'].includes(a)) open(a);
    else if (a === 'close') close();
    else if (a === 'reset') {
      close();
      blueprint = null;
      write(clipboardKey(), null);
      view.anim = [];
      world = world.s.challenge ? makeChallenge() : new World();
      view.w = world;
      view.go('0,0');
      view.overlay = '';
      view.dir = 0;
      lastShip = 0;
      speed = 1;
      choose(world.s.challenge ? 'inspect' : 'belt');
      edges();
    } else if (a === 'switch') {
      close();
      save();
      const to = world.s.challenge ? 'save' : 'challenge';
      world = read(to) ? new World(read(to)) : to === 'challenge' ? makeChallenge() : new World();
      blueprint = read(clipboardKey());
      view.w = world;
      view.go(read(to + '.sector', '0,0'));
      view.overlay = '';
      view.dir = 0;
      lastShip = 0;
      speed = 1;
      view.anim = [];
      choose(world.s.challenge || stage() ? 'inspect' : 'belt');
      edges();
    } else if (a === 'paste') choose('stamp');
    else if (a === 'sound') {
      prefs.muted = !prefs.muted;
      setAudio();
    } else if (a === 'rotate') turnTool();
    else if (a === 'inspect') choose('inspect');
    else if (a === 'undo') {
      if (world.undo()) {
        play('undo');
        view.pick = null;
        toast('Edit undone');
      }
    } else if (a === 'upgrade' && b) {
      if (world.upgrade(b)) {
        play('place');
        view.fx(b);
      }
    } else if (a === 'sell' && b) {
      if (world.build([{ x: b.x, y: b.y, type: null }])) {
        play('delete');
        view.pick = null;
      }
    } else if (a === 'toggle' && b) world.edit(b, { off: !b.off });
    else if (a === 'cancelorder') {
      world.s.order = null;
      world.s.auto = false;
      open('orders');
    } else if (a === 'flow' || a === 'power') {
      const fromDialog = pop.open;
      if (fromDialog) close();
      if (a === 'flow' && (fromDialog || view.overlay !== 'flow')) choose('inspect');
      view.overlay = !fromDialog && view.overlay === a ? '' : a;
    } else if (a === 'plus' || a === 'minus') view.zoomAt(a === 'plus' ? 1.23 : 1 / 1.23);
    else if (a === 'center') view.go(view.selected);
    else if (a === 'overview') {
      close();
      choose(view.tool === 'stamp' ? 'stamp' : 'inspect');
      const ss = world.s.sectors.map((k) => k.split(',').map(Number));
      const xs = ss.map((s) => s[0]),
        ys = ss.map((s) => s[1]);
      const bounds = (a) => [(Math.min(...a) + Math.max(...a) + 1) / 2, 1 + Math.max(...a) - Math.min(...a)];
      const [x, nx] = bounds(xs),
        [y, ny] = bounds(ys);
      view.focus = { x: x * W, y: y * H };
      view.zoom = 1 / Math.max(nx, ny);
      view.align();
    }
    view.future = null;
    view.hover = null;
    sync();
    edges();
    save();
  }
  function hide() {
    $('tip').hidden = true;
  }
  function hint(txt, x, y, above = false) {
    if (!txt) return hide();
    const el = $('tip');
    show('tip', txt);
    el.hidden = false;
    el.style.left =
      Math.max(8, Math.min(innerWidth - el.offsetWidth - 8, x + (above ? -el.offsetWidth / 2 : 18))) + 'px';
    el.style.top =
      Math.max(6, Math.min(innerHeight - el.offsetHeight - 6, y + (above ? -el.offsetHeight - 9 : 22))) + 'px';
  }
  function pathTo(path, dest, verticalFirst) {
    const p = path.at(-1);
    if (!p) return;
    let x = p.x,
      y = p.y;
    while (x !== dest.x || y !== dest.y) {
      if ((verticalFirst && y !== dest.y) || x === dest.x) y += Math.sign(dest.y - y);
      else x += Math.sign(dest.x - x);
      const back = path.findIndex((p) => p.x === x && p.y === y);
      if (back >= 0) path.splice(back + 1);
      else path.push({ x, y });
    }
  }
  const box = (a, b) => ({
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(a.x - b.x) + 1,
    h: Math.abs(a.y - b.y) + 1,
  });
  function proposal(path) {
    const t = view.tool,
      p = path.at(-1),
      b = world.at(p.x, p.y);
    let changes = [];
    if (t === 'belt') {
      if (path.length === 1) {
        if (b) return null;
        if (
          !world.s.challenge &&
          !stage() &&
          p.y === 2 &&
          p.x >= 7 &&
          p.x <= 9 &&
          world.at(10, 2)?.type === 'hub' &&
          [7, 8, 9].every((x) => !world.at(x, 2))
        ) {
          path = [7, 8, 9, 10].map((x) => ({ x, y: 2 }));
        }
      }
      const result = world.route(path, view.dir);
      return {
        changes: result.list || path.map((p) => ({ ...p, type: 'belt', d: view.dir })),
        error: result.error,
        cost: result.cost,
      };
    }
    if (t === 'delete') changes = path.map((p) => ({ ...p, type: null }));
    else if (t === 'stamp' && blueprint) {
      changes = blueprint.cells.map((c) => ({ ...c, x: c.x + p.x, y: c.y + p.y }));
    } else if (spec[t]) {
      if (b && (!laneType(b.type) || b.type === t)) return null;
      changes = [{ ...p, type: t, d: b?.d ?? view.dir }];
    } else return null;
    const plan = world.plan(changes);
    return { changes, error: plan.error, cost: plan.cost };
  }
  function preview(p, path = [p]) {
    view.hover = p;
    view.future = null;
    view.copyRect = null;
    if (!p) return;
    if (view.tool === 'copy') {
      view.copyRect = box(path[0], p);
      return;
    }
    view.future = proposal(path);
  }
  function tooltip(p, x, y) {
    if (!p || mobile || drag) return hide();
    const b = world.at(p.x, p.y),
      f = view.future;
    if (f?.error) return hint('<span class="bad">' + f.error + '</span>', x, y);
    if (f?.changes.length && f.cost)
      return hint('<b class="gold">' + (f.cost < 0 ? '+' : '−') + Math.abs(f.cost) + ' credits</b>', x, y);
    if (!b) {
      if (world.seams.some((q) => p.x === q.x && p.y === q.y))
        return hint('Crystal seam · Place a data tap', x, y);
      return hide();
    }
    const [state, desc] = world.diagnose(b);
    hint('<strong>' + spec[b.type].name + ' · ' + state + '</strong><small>' + desc + '</small>', x, y);
  }
  function finish(path) {
    const t = view.tool,
      p = path.at(-1),
      b = world.at(p.x, p.y);
    view.hover = null;
    view.copyRect = null;
    view.future = null;
    hide();
    if (t === 'copy') {
      const area = box(path[0], p);
      const cells = world.blocks
        .filter((q) => q.x >= area.x && q.y >= area.y && q.x < area.x + area.w && q.y < area.y + area.h)
        .map((q) => ({ ...shape(q), x: q.x - area.x, y: q.y - area.y }));
      if (!cells.length) return toast('Select an area with machines or belts.', true);
      blueprint = { w: area.w, h: area.h, cells };
      write(clipboardKey(), blueprint);
      choose('stamp');
      toast('Copied ' + cells.length + ' pieces · click to place');
      return;
    }
    const f = proposal(path);
    if (!f) {
      if (b) {
        choose('inspect');
        view.pick = p;
        play('select');
      } else view.pick = null;
    } else if (f.error) {
      toast(f.error, true);
      play('error');
    } else if (world.build(f.changes)) {
      play(t === 'belt' ? 'belt' : t === 'delete' ? 'delete' : 'place');
      for (const a of f.changes.slice(0, 15)) view.fx(a);
      if (!stage() && t === 'belt' && world.at(7, 2) && world.at(8, 2) && world.at(9, 2)) play('connect');
      view.pick = null;
    }
    sync();
    save();
  }
  function navigate(id) {
    if (!world.s.sectors.includes(id) && !world.expand(id)) {
      if (pop.open) {
        pop.querySelector('p').textContent = world.events.at(-1).msg;
        world.events.length = 0;
      }
      sync();
      return;
    }
    view.go(id);
    if (pop.open) close();
    choose(view.tool === 'stamp' ? 'stamp' : 'inspect');
    edges();
    save();
  }
  document.addEventListener('pointerdown', () => sound.unlock(), { capture: true });
  document.addEventListener('click', (e) => {
    const el = e.target.closest('button');
    if (!el || el.disabled) return;
    if (e.detail) el.blur();
    const { act, tool, speed: v, research, order, sector: k } = el.dataset;
    hide();
    if (el.dataset.locate) {
      const [x, y] = el.dataset.locate.split(',').map(Number);
      if (pop.open) close();
      view.go(sector(x, y));
      choose('inspect');
      view.pick = { x, y };
      view.overlay = 'flow';
      sync();
      edges();
      save();
      play('select');
    } else if (tool) {
      play('select');
      choose(tool === view.tool ? 'inspect' : tool);
    } else if (v !== undefined) {
      setSpeed(+v);
      sync();
    } else if (k) {
      navigate(k);
    } else if (el.dataset.tune) {
      if (world.tune(view.selected, el.dataset.tune)) {
        open('tech');
        sync();
        save();
      }
    } else if (research) {
      if (world.research(research)) {
        open('tech');
      } else if (!world.has(research)) {
        world.events.length = 0;
        play('error');
        el.querySelector('small').textContent =
          'You need ' + (tech[research][1] - world.s.science) + ' more chips. Fill an order to earn them.';
      }
      sync();
      save();
    } else if (order) {
      if (world.order(+order)) {
        close();
        play('connect');
        toast(items[+order].name + ' order accepted');
      }
      sync();
      save();
    } else if (act) {
      play('click');
      action(act);
    }
  });
  document.addEventListener('change', (e) => {
    if (e.target.id === 'freight' && selected()) {
      const b = selected();
      if (b.cargo) {
        toast('Wait for the dock to clear before switching.', true);
        e.target.value = String(b.channel);
        return;
      }
      world.edit(b, { channel: +e.target.value });
      sync();
      save();
    }
    if (e.target.id === 'rule' && selected()) {
      world.edit(selected(), { policy: +e.target.value });
      sync();
      save();
    }
    if (e.target.id === 'auto') {
      world.s.auto = e.target.checked;
      world.autoOrder();
      open(dialog);
      sync();
      save();
    }
  });
  pop.addEventListener('input', (e) => {
    const { id, value, checked } = e.target;
    if (id === 'auto') return;
    if (id === 'muted' || id === 'reduced') prefs[id] = checked;
    else if (id === 'music' || id === 'effects') {
      prefs[id] = +value / 100;
      prefs.muted = false;
      $('muted').checked = false;
    }
    setAudio();
  });
  pop.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });
  const canvas = $('world');
  canvas.oncontextmenu = (e) => {
    e.preventDefault();
    choose('inspect');
    const p = view.cell(e.clientX, e.clientY);
    if (p && world.at(p.x, p.y)) {
      view.pick = p;
      play('select');
      sync();
    }
  };
  canvas.onpointerdown = (e) => {
    if (e.button === 2 || drag) return;
    hide();
    const p = view.cell(e.clientX, e.clientY);
    canvas.setPointerCapture(e.pointerId);
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      pan: !p || view.tool === 'inspect' || e.button === 1 || e.altKey,
      initial: { ...view.focus },
      moved: false,
      path: p ? [p] : [],
    };
    if (!drag.pan) preview(p);
  };
  function extend(e, p) {
    if (!drag || drag.id !== e.pointerId) return;
    const x = e.clientX - drag.x,
      y = e.clientY - drag.y;
    if (Math.hypot(x, y) > 6) drag.moved = true;
    if (drag.pan) {
      if (!drag.moved) return;
      view.focus = { x: drag.initial.x - x / (view.z * 100), y: drag.initial.y - y / (view.z * 86.6) };
      view.align();
      const center = view.cell(...view.mid);
      if (center && view.zoom >= 0.75) view.selected = sector(center.x, center.y);
      edges();
      return;
    }
    if (!p) return;
    const path = drag.path,
      prev = path.at(-1);
    if (prev.x === p.x && prev.y === p.y) return;
    pathTo(path, p, e.shiftKey);
    preview(p, path);
    if (view.tool === 'belt' || view.tool === 'delete') play('belt');
  }
  canvas.onpointermove = (e) => {
    const p = view.cell(e.clientX, e.clientY);
    if (drag) return extend(e, p);
    if (e.pointerType === 'touch') return;
    preview(p);
    tooltip(p, e.clientX, e.clientY);
  };
  canvas.onpointerup = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const p = view.cell(e.clientX, e.clientY);
    extend(e, p);
    const current = drag;
    drag = null;
    if ((current.pan && current.moved) || !p) {
      preview(null);
      return;
    }
    if (current.path.length) finish(current.path);
  };
  canvas.onpointercancel = () => {
    drag = null;
    preview(null);
  };
  canvas.onpointerleave = () => {
    if (!drag) {
      preview(null);
      hide();
    }
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    hide();
    preview(null);
    view.zoomAt(Math.exp(-Math.max(-240, Math.min(240, e.deltaY)) * 0.0015), e.clientX, e.clientY);
    edges();
  };
  document.addEventListener('pointermove', (e) => {
    if (e.target === canvas || pop.open || drag || e.pointerType === 'touch') return;
    const b = e.target.closest('button[data-hint],button[data-tool]');
    if (!b) return hide();
    const r = b.getBoundingClientRect(),
      over = r.y > 100;
    hint(b.dataset.hint || toolInfo(b.dataset.tool), r.x + r.width / 2, over ? r.top : r.bottom - 10, over);
  });
  document.addEventListener('keydown', (e) => {
    sound.unlock();
    if (pop.open || e.target.tagName === 'SELECT') return;
    const k = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey) {
      if (k === 'z') {
        e.preventDefault();
        action('undo');
      }
      return;
    }
    if (k.startsWith('arrow')) {
      e.preventDefault();
      const d = ['arrowright', 'arrowdown', 'arrowleft', 'arrowup'].indexOf(k),
        p = view.hover || view.cell(...view.mid);
      if (!p) return;
      const q = shift(p, d);
      if (world.owns(q.x, q.y)) preview(q);
      canvas.focus();
      return;
    }
    if (e.repeat) return;
    if (k === 'enter' && view.hover && document.activeElement === canvas) {
      const p = view.hover;
      finish([p]);
      preview(p);
      return;
    }
    if (k === 'escape') {
      if (drag || view.tool !== 'inspect' || view.pick) choose('inspect');
      else open('menu');
      return;
    }
    if (k === ' ') {
      if (document.activeElement?.matches('button:focus-visible')) return;
      e.preventDefault();
      setSpeed(0);
      sync();
      return;
    }
    if (/^[0-9]$/.test(k)) {
      choose(tools[(+k + 9) % 10]);
      return;
    }
    if (k === 'x' || k === 'c') {
      choose(k === 'c' ? 'copy' : 'delete');
      return;
    }
    if (k === 'v' && blueprint) {
      choose('stamp');
      return;
    }
    if (k === 'r') {
      const p = view.hover;
      turnTool();
      if (p) preview(p);
      sync();
      save();
      return;
    }
    const act = {
      m: 'sound',
      f: 'flow',
      p: 'power',
      '?': 'help',
      home: 'center',
      '=': 'plus',
      '+': 'plus',
      '-': 'minus',
      t: 'tech',
      o: 'orders',
      g: 'map',
    }[k];
    if (act) {
      e.preventDefault();
      action(act);
    }
  });
  let accumulator = 0,
    lastTick = performance.now(),
    prevSave = 0,
    prevUI = 0;
  function frame(now) {
    const dt = Math.max(0, Math.min(0.25, (now - lastTick) * 0.001));
    lastTick = now;
    if (!document.hidden && !pop.open && speed) {
      accumulator += dt * speed * HZ;
      while (accumulator >= 1) {
        world.step();
        accumulator--;
      }
      collect();
    }
    if (now - prevUI > 140) {
      updateHud();
      inspect();
      sound.update(Math.min(1, world.rate() / 260 + 0.12), !speed || pop.open);
      prevUI = now;
    }
    if (now - prevSave > 3000) {
      save();
      prevSave = now;
    }
    view.draw(now / 1000, (world.s.tick + accumulator) / HZ, accumulator);
    requestAnimationFrame(frame);
  }
  window.addEventListener('resize', resize);
  window.addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => {
    save();
    lastTick = performance.now();
  });
  setup();
  document.fonts.ready.then(resize);
  requestAnimationFrame(frame);
})();
