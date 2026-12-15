'use strict';
(() => {
  const $ = (id) => document.getElementById(id);
  const icons = {
    coin: 'M12 2 21 7v10l-9 5-9-5V7z M15 9h-5l-2 3 2 3h5',
    boost: 'M2 8l10-5 10 5M2 13l10-5 10 5M2 18l10-5 10 5',
    cpu: 'M5 5h14v14H5z M9 9h6v6H9z M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3',
    power: 'M14 2 4 14h7l-1 8 10-12h-7z',
    relay: 'M3 19V5m0 7h18m-5-5 5 5-5 5',
    link: 'M3 14v6m6-11v11m6-14v14m6-18v18',
    heat: 'M9 14V5a3 3 0 016 0v9a5 5 0 11-6 0z M12 10v8M18 5h3m-3 4h2',
    help: 'M22 12a10 10 0 11-20 0 10 10 0 1120 0 M9 9a3 3 0 116 0c0 3-3 2-3 5 M12 17v.1',
    menu: 'M3 6h18M3 12h18M3 18h18',
    play: 'M6 3v18l14-9z',
    pause: 'M7 4h3v16H7z M14 4h3v16h-3z',
    mute: 'M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6-6 6',
    sound: 'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 4q8 8 0 16',
    rotate: 'M21 9a9 9 0 10-1 9 M21 3v6h-6',
    plus: 'M12 4v16M4 12h16',
    minus: 'M4 12h16',
    fit: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6 M9 12h6m-3-3v6',
    cursor: 'M4 3l16 10h-7l-4 7z',
    undo: 'M3 10l6-6m-6 6 6 6 M4 10h10q7 0 7 6v3',
    clock: 'M22 12a10 10 0 11-20 0 10 10 0 1120 0 M12 6v6l4 2',
    star: 'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
    close: 'M5 5l14 14M19 5 5 19',
    check: 'M4 12l5 5L20 6',
    info: 'M22 12a10 10 0 11-20 0 10 10 0 1120 0 M12 11v6M12 7v.1',
    warn: 'M12 3 1 21h22z M12 10v4m0 3v.1',
    cool: 'M12 2v20 M3 7l18 10M3 17 21 7M9 4l3 3 3-3 M9 20l3-3 3 3 M3 10l4-1-1-4 M18 19l-1-4 4-1 M6 19l1-4-4-1 M18 5l-1 4 4 1',
    battery: 'M2 6h18v12H2z M22 10v4M6 10v4m4-4v4m4-4v4',
    sell: 'M4 7h16M10 4h4M6 7l1 14h10l1-14M10 10v7m4-7v7',
    range: 'M2 12h20M12 2v20 M20 12a8 8 0 11-16 0 8 8 0 1116 0',
    gpu: 'M3 4h18v16H3z M6 8h12M6 12h12M6 16h6',
  };
  function icon(k) {
    return (
      '<svg class="glyph" viewBox="0 0 24 24" fill="' +
      (['play', 'pause'].includes(k) ? 'currentColor' : 'none') +
      '" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="' +
      (icons[k] || icons.power) +
      '"/></svg>'
    );
  }
  const fmt = (n) => Math.floor(n + 1e-6).toLocaleString('en-US');
  const dec = (n) => String(+n.toFixed(1));
  const required = (n) => dec(Math.ceil(n * 10 - 1e-8) / 10);
  const pad = (n) => String(n).padStart(2, '0');
  const coords = (b) => String.fromCharCode(65 + b.x) + (b.y + 1);
  const clamp = (a, b, c) => Math.max(b, Math.min(a, c));
  function set(id, text) {
    const el = $(id);
    if (el._last !== text) {
      el.innerHTML = text;
      el._last = text;
    }
  }
  const storeKey = 'throughput.orbit.v1.';
  let saving = true;
  function read(k, fallback = null) {
    try {
      return JSON.parse(localStorage.getItem(storeKey + k)) ?? fallback;
    } catch {
      return fallback;
    }
  }
  function write(k, value) {
    try {
      localStorage.setItem(storeKey + k, JSON.stringify(value));
    } catch {
      saving = false;
    }
  }
  const prefs = read('prefs', {
    music: 0.55,
    effects: 0.72,
    mute: false,
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  });
  const audio = new GridAudio();
  let mode = read('active', 'campaign');
  function dailySeed() {
    return Grid.dailySeed(Date.now());
  }
  function load(which, reset = false) {
    if (!reset) {
      try {
        const data = read(which);
        if (data) return Grid.Run.load(data);
      } catch {
        /* A stale browser save should not prevent a new game. */
      }
    }
    return new Grid.Run(which, which === 'daily' ? dailySeed() : 731);
  }
  let run = load(mode),
    paused = run.s.phase === 'live',
    speed = 1,
    activeModal = '',
    messageTimer,
    actionKey = '',
    lastTick = 0,
    drag = null;
  const deck = new Deck($('deck'));
  const modal = $('modal');
  function save() {
    write('active', mode);
    write(mode, run.save());
    if (run.s.stage === 5 && run.s.phase === 'won') {
      const key = mode === 'daily' ? 'best.' + run.s.seed : 'best';
      write(key, Math.max(run.s.score, read(key, 0)));
    }
  }
  function mix() {
    write('prefs', prefs);
    audio.setMix(prefs.mute ? 0 : prefs.music, prefs.mute ? 0 : prefs.effects);
    deck.reduced = prefs.reduced;
    set('sound', icon(prefs.mute ? 'mute' : 'sound'));
    $('sound').setAttribute('aria-label', prefs.mute ? 'Enable audio' : 'Mute audio');
  }
  function toast(text, bad = false) {
    clearTimeout(messageTimer);
    $('toast').textContent = text;
    $('toast').className = 'show' + (bad ? ' bad' : '');
    messageTimer = setTimeout(() => ($('toast').className = ''), 2000);
  }
  function collect() {
    for (const e of run.events) {
      const b = Grid.get(run.s, e.id);
      audio.play(e.type, b ? (b.x - b.y) / 9 : 0);
      if (e.text) toast(e.text, ['trip', 'error'].includes(e.type));
      if (b) deck.pulse(b, e.type === 'trip' ? '#f86a61' : Grid.spec[b.type].color, e.type === 'place');
    }
    run.events.length = 0;
  }
  const statList = [
    ['coin', 'Credits', 'Hardware budget. Each job earns 0.14 credits.', '#ffc364'],
    ['cpu', 'Throughput', 'Jobs per second from all online racks.', '#55e6d6'],
    ['power', 'Power', 'Requested kW across all zones. Select a hub to see its local load.', '#ffbb54'],
    ['link', 'Bandwidth', 'Requested and available Gbps. Add an uplink for more.', '#99a7ff'],
    ['heat', 'Hottest rack', 'Throttles at 70°C. Shuts down for 5s at 100°C.', '#ff917e'],
  ];
  $('stats').innerHTML = statList
    .map(
      ([k, n, h, c], i) =>
        '<div class="stat" data-tip="' +
        h +
        '" style="--accent:' +
        c +
        '">' +
        icon(k) +
        '<div><small>' +
        n +
        '</small><strong id="stat' +
        i +
        '"></strong></div></div>',
    )
    .join('');
  $('hardware').innerHTML = Grid.tools
    .map((type, i) => {
      const b = Grid.spec[type];
      return (
        '<button class="item" data-tool="' +
        type +
        '" id="tool-' +
        type +
        '"><img alt="" src="' +
        Grid.art(type) +
        '"><kbd>' +
        (i + 1) +
        '</kbd>' +
        b.name +
        '<span class="cost">' +
        icon('coin') +
        b.cost +
        '</span></button>'
      );
    })
    .join('');
  document.querySelectorAll('[data-icon]').forEach((b) => (b.innerHTML = icon(b.dataset.icon)));
  function updateStats() {
    const g = run.g,
      s = run.s;
    set('stat0', fmt(s.cash));
    set('stat1', dec(g.rate) + ' <em>jobs/s</em>');
    set('stat2', g.watts + ' <em>/ ' + g.capacity + ' kW</em>');
    set('stat3', g.net + ' <em>/ ' + g.link + ' Gbps</em>');
    set('stat4', Math.round(g.heat) + '°C');
    $('stat2')
      .closest('.stat')
      .classList.toggle(
        'bad',
        g.issues.some((b) => ['No power', 'Hub full'].includes(b.issue)),
      );
    $('stat3')
      .closest('.stat')
      .classList.toggle('bad', g.net > g.link);
    $('stat4')
      .closest('.stat')
      .classList.toggle('bad', g.heat >= 70);
    for (const k of Grid.tools) {
      const b = $('tool-' + k);
      b.classList.toggle('short', s.cash < Grid.spec[k].cost);
      b.classList.toggle('selected', k === deck.tool);
      b.setAttribute('aria-pressed', k === deck.tool);
    }
    for (const b of document.querySelectorAll('#viewtools button,.edit button')) {
      const a = b.dataset.action;
      if (a === 'undo') b.disabled = !run.undo.length;
      if (['power', 'heat', 'clear'].includes(a)) {
        const on = a === 'clear' ? !deck.tool : deck.layer === a;
        b.classList.toggle('selected', on);
        b.setAttribute('aria-pressed', on);
      }
    }
  }
  function goal(label, done, target, kind = '') {
    return (
      '<div class="goal"><div class="between"><span class="label">' +
      label +
      '</span><b>' +
      fmt(done) +
      ' / ' +
      fmt(target) +
      '</b></div><div class="meter ' +
      kind +
      '"><i style="width:' +
      Math.min(100, (done / target) * 100) +
      '%"></i></div></div>'
    );
  }
  function mission() {
    const s = run.s,
      m = run.m,
      g = run.g,
      plan = s.phase === 'plan';
    set('stage', (mode === 'daily' ? 'Daily ' : 'Contract ') + pad(s.stage + 1) + (s.stage < 6 ? ' / 06' : ''));
    set(
      'steps',
      s.stage < 6
        ? Array.from(
            { length: 6 },
            (_, i) => '<i class="' + (i < s.stage ? 'done' : i === s.stage ? 'current' : '') + '"></i>',
          ).join('')
        : 'Endless',
    );
    set('title', m.name);
    set(
      'goals',
      goal('Jobs delivered', s.delivery, m.target) + (m.gpu ? goal('GPU jobs', s.gpu, m.gpu, 'gpu') : ''),
    );
    const t = s.time / 10;
    const h = Grid.hazards[m.event];
    $('mission').classList.toggle('live', !plan);
    const eventText =
      t < m.start
        ? h[0] + ' in ' + Math.ceil(m.start - t) + 's'
        : t < m.end
          ? h[0] + ' · ' + Math.ceil(m.end - t) + 's'
          : 'Clear skies';
    set(
      'forecast',
      '<div class="between"><span class="info">' +
        icon('clock') +
        '<strong>' +
        (plan ? m.seconds + 's shift' : '0:' + pad(Math.ceil(m.seconds - t)) + ' left') +
        '</strong></span><span class="reward">' +
        icon('coin') +
        '<strong>+' +
        fmt(m.pay) +
        '</strong></span></div><div class="info event" data-tip="' +
        h[1] +
        '">' +
        icon('bolt') +
        (plan ? h[0] + ' at ' + m.start + 's' : eventText) +
        '</div>',
    );
    const liveControls =
      '<div class="buttons"><button class="secondary" id="pause" data-action="pause"></button><button class="secondary" data-action="speed" id="speed"></button></div>' +
      '<div class="charge"><div class="between"><small>Shared charge</small><small id="percent"></small></div><div class="meter"><i id="charge"></i></div></div>' +
      '<div class="buttons"><button class="secondary" id="boost" data-action="boost" data-tip="Overclock · B · 75% more jobs and extra heat">' +
      icon('power') +
      'Boost</button><button class="secondary" id="vent" data-action="vent" data-tip="Vent · V · Cool all racks and restart them now">' +
      icon('cool') +
      'Vent</button></div>' +
      '<div id="dispatch"><button class="route secondary" id="route" data-action="route" data-tip="Priority jobs · E · Earn extra jobs and credits for 20°C of heat"></button><button class="primary" id="bank" data-action="bank" data-tip="Finish now and keep this score. A longer shift can earn more jobs and credits.">Cash out</button></div>';
    if (actionKey !== s.phase) {
      actionKey = s.phase;
      $('actions').innerHTML = plan
        ? '<button id="risk" aria-pressed="false" data-action="risk" data-tip="Raise the job target by 25% for 550 extra credits"><i></i>Extra 25% load<b>+550</b></button><button class="primary" id="launch" data-action="launch">' +
          icon('play') +
          'Start shift</button>'
        : liveControls;
    }
    if (plan) {
      $('risk').setAttribute('aria-pressed', s.risk);
      $('risk').querySelector('i').innerHTML = s.risk ? icon('check') : '';
    } else {
      set('pause', icon(paused ? 'play' : 'pause') + (paused ? 'Resume' : 'Pause'));
      set('speed', speed + '× speed');
      set('percent', s.charge >= 1 ? 'Ready' : Math.floor(s.charge * 100) + '%');
      $('charge').style.width = s.charge * 100 + '%';
      for (const k of ['boost', 'vent']) {
        $(k).disabled = s.charge < 1;
        $(k).classList.toggle('active', !!s[k]);
        set(
          k,
          icon(k === 'boost' ? 'power' : 'cool') +
            (s[k] ? Math.ceil(s[k] / 10) + 's' : k === 'boost' ? 'Boost' : 'Vent'),
        );
      }
      $('route').disabled = !s.priority;
      const next = 5 + 10 * Math.floor((t + 5) / 10);
      const cashOut = run.met();
      $('bank').hidden = !cashOut;
      $('route').hidden = cashOut && !s.priority;
      set(
        'route',
        s.priority
          ? 'Route ' +
              coords(Grid.get(s, s.priority.id)) +
              ' · ' +
              Math.ceil((s.priority.until - s.time) / 10) +
              's'
          : next < m.seconds
            ? 'Next priority in ' + Math.ceil(next - t) + 's'
            : 'Final stretch',
      );
    }
    const issue = g.issues[0];
    let hint = '',
      bad = false;
    if (deck.moving !== null) {
      hint =
        'Move <b>' + Grid.spec[deck.tool].name + '</b> to an empty tile for free. Click the pointer to cancel.';
    } else if (issue) {
      bad = true;
      hint =
        '<b>' +
        coords(issue) +
        ' · ' +
        issue.issue +
        '</b> ' +
        ({
          'Hub full': 'Add a nearby power hub or upgrade the one in range.',
          'No power': 'Place a power hub within 3 tiles.',
          'No link': 'Add or upgrade an uplink.',
          Hot: 'Place a cooler nearby. At 100°C the rack shuts down.',
          Rebooting: 'Vent to recover now, or wait for restart.',
        }[issue.issue] || '');
    } else if (plan && s.stage === 0 && s.next === 6 && deck.tool === 'cpu') {
      hint = 'Place a <b>CPU rack</b> on the glowing tile. Gold chevrons add 25% output.';
    } else if (plan) {
      const need = m.target / m.seconds;
      if (s.stage === 0 && m.event === 'rush' && !s.risk && g.rate >= 9.5)
        hint = '<b>Ready to launch.</b> Start the shift and use Boost during rush hour.';
      else if (m.gpu && g.gpu < m.gpu / m.seconds)
        hint =
          'Aim for <b>' +
          required(m.gpu / m.seconds) +
          ' GPU jobs/s</b>. You have ' +
          dec(g.gpu) +
          '. GPU jobs also count toward the total.';
      else
        hint =
          (g.rate < need
            ? 'Aim for <b>' + required(need) + ' jobs/s</b>. Use Boost or add racks. '
            : '<b>On pace.</b> ') + h[1];
    } else if (paused) hint = '<b>Paused.</b> Adjust the grid, then resume.';
    else if (s.priority) {
      const b = Grid.get(s, s.priority.id),
        mult = s.perks.includes('express') ? 2 : 1;
      const jobs = Math.ceil(b.rate * 3.5 * mult);
      hint =
        'Route <b>' +
        coords(b) +
        '</b> for ' +
        jobs +
        ' jobs and ' +
        45 * mult +
        ' credits. ' +
        Math.round(b.heat) +
        '°C → ' +
        Math.round(b.heat + 20) +
        '°C.';
      bad = b.heat + 20 >= 70;
    } else if (s.phase === 'live' && g.event) hint = '<b>' + h[0] + '.</b> ' + h[1];
    else if (run.met()) {
      const stretch = Math.ceil(m.target * 1.2 - 1e-6);
      hint =
        s.delivery + 1e-6 < stretch
          ? '<b>Quota met.</b> Stay for ' +
            fmt(stretch - Math.floor(s.delivery + 1e-6)) +
            ' more jobs to earn the output star.'
          : (s.trips ? '<b>Output star earned.</b> ' : '<b>Three stars!</b> ') +
            'Cash out now or stay for extra income.';
    } else if (s.boost) hint = '<b>Overclock active.</b> Watch your heat. Racks slow down at 70°C.';
    else if (s.vent) hint = '<b>Venting.</b> Add cooling before the effect wears off.';
    else if (s.stage > 0 && s.phase === 'live') {
      const remaining = Math.max(0.1, m.seconds - t);
      const gpu = Math.max(0, m.gpu - s.gpu) / remaining;
      const min = Math.max(0, m.target - s.delivery) / remaining;
      hint =
        'Required pace <b>' +
        required(min) +
        ' jobs/s</b>' +
        (gpu > 0
          ? ' including ' + required(gpu) + ' GPU. GPU output is ' + dec(g.gpu) + '/s.'
          : '. Build or boost to stay ahead.');
    } else hint = 'Boost for <b>75% more jobs</b> or vent heat. Both use the same charge.';
    $('assist').classList.toggle('bad', bad);
    set('assist', icon(bad ? 'warn' : 'info') + '<div>' + hint + '</div>');
    positionHint();
  }
  function positionHint() {
    const el = $('assist');
    const pos = $('mission').getBoundingClientRect().bottom + (innerHeight < 781 ? 6 : 10);
    el.style.top = pos + 'px';
    el.style.visibility =
      pos + el.offsetHeight < $('bottom').getBoundingClientRect().top ? 'visible' : 'hidden';
  }
  function inspection() {
    const s = run.s,
      b = Grid.get(s, deck.focus),
      el = $('inspector');
    el.hidden = !b;
    if (!b) return;
    const info = Grid.spec[b.type];
    const row = (a, v) =>
      '<div class="between readout"><span class="label">' + a + '</span><b>' + v + '</b></div>';
    const upgrade = Grid.canUpgrade(b);
    const bonus = {
      gpu: '+3 jobs/s · +19 kW · +1 Gbps',
      cpu: '+2 jobs/s · +8 kW · +1 Gbps',
      core: '+60 kW',
      pdu: '+60 kW',
      relay: '+5 Gbps',
      cool: 'Stronger cooling · +6 kW',
    };
    const title =
      '<div class="between"><h2><img alt="" src="' +
      Grid.art(b.type) +
      '">' +
      info.name +
      (b.level === 2 ? ' II' : '') +
      '</h2><button class="icon" data-action="clear" aria-label="Close inspection">' +
      icon('close') +
      '</button></div>';
    const reading =
      row('Bay ' + coords(b), b.issue || 'Online') +
      (Grid.source(b)
        ? row('Local load', b.load + ' / ' + b.cap + ' kW')
        : b.type === 'relay'
          ? row('Link', b.cap + ' Gbps')
          : row('Power', Grid.watt(b) + ' kW')) +
      (Grid.isRack(b)
        ? row('Output', dec(b.rate) + ' jobs/s') +
          row('Temperature', Math.round(b.heat) + '°C') +
          row('Bandwidth', Grid.network(b) + ' Gbps')
        : '');
    const actions =
      (upgrade
        ? '<button class="primary" data-action="upgrade">Upgrade · ' +
          Grid.upgradeCost(b) +
          '</button><small>' +
          bonus[b.type] +
          '</small>'
        : '') +
      '<div class="buttons">' +
      (info.kw
        ? '<button class="secondary" data-action="toggle">' + (b.off ? 'Turn on' : 'Turn off') + '</button>'
        : '') +
      (b.type !== 'core' && s.phase === 'plan'
        ? '<button class="secondary" data-action="move">Move</button>'
        : '') +
      (b.type !== 'core'
        ? '<button class="secondary" data-action="sell">Sell · ' + Grid.refund(s, b) + '</button>'
        : '') +
      '</div>';
    if (el.dataset.id !== String(b.id) || el.dataset.actions !== actions) {
      el.innerHTML =
        title +
        '<p>' +
        (b.level === 2 ? 'Upgraded · ' + bonus[b.type] : info.desc) +
        '</p><div id="reading"></div>' +
        actions;
      el.dataset.id = String(b.id);
      el.dataset.actions = actions;
    }
    set('reading', reading);
  }
  function sync() {
    collect();
    updateStats();
    mission();
    inspection();
    if (['draft', 'lost', 'won'].includes(run.s.phase) && !modal.open) outcome();
  }
  function clearSelection() {
    deck.hover = null;
    deck.focus = null;
    deck.tool = null;
    deck.moving = null;
    $('deck').style.cursor = 'grab';
    hideTip();
  }
  function choose(type) {
    const old = deck.tool;
    clearSelection();
    if (old !== type) {
      deck.tool = type;
      $('deck').style.cursor = 'crosshair';
      if (innerWidth <= 760) toast(Grid.spec[type].desc);
    }
    audio.play('select');
    sync();
  }
  function hit(cell) {
    if (!cell) {
      clearSelection();
      sync();
      return;
    }
    const { x, y } = cell,
      b = Grid.at(run.s, x, y);
    if (b && run.s.priority?.id === b.id) run.route(b.id);
    else if (b) {
      clearSelection();
      deck.focus = b.id;
      audio.play('select');
    } else if (deck.moving !== null) {
      if (run.move(deck.moving, x, y)) clearSelection();
    } else if (deck.tool) {
      if (run.build(deck.tool, x, y)) {
        deck.hover = null;
        hideTip();
        if (run.s.cash < Grid.spec[deck.tool].cost) clearSelection();
      }
    } else {
      deck.focus = null;
      const pad = run.s.pads[Grid.key(x, y)];
      if (pad) toast(pad === 'cold' ? 'Cold plate · 18°C cooler' : 'Fast lane · +25% rack output');
      else toast('Choose hardware from the tray');
    }
    sync();
    save();
  }
  function openDialog(type, content, locked = false) {
    activeModal = type;
    hideTip();
    deck.hover = null;
    drag = null;
    modal.innerHTML =
      (locked
        ? ''
        : '<button class="icon close" data-action="close" aria-label="Close">' + icon('close') + '</button>') +
      content;
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
  }
  function closeDialog() {
    activeModal = '';
    modal.close();
    lastTick = performance.now();
  }
  const heading = (label, title) => '<div class="eyebrow">' + label + '</div><h2>' + title + '</h2>';
  function outcome() {
    const s = run.s,
      m = run.m,
      lost = s.phase === 'lost',
      won = s.phase === 'won';
    const result = s.records.at(-1),
      stars = lost ? 0 : result.stars;
    const label = won ? 'Six contracts complete' : lost ? 'Contract missed' : 'Contract fulfilled';
    const summary = (n, v) => '<div><small>' + n + '</small><strong>' + v + '</strong></div>';
    const needed =
      m.gpu > s.gpu + 1e-6
        ? 'Add GPU capacity. You delivered ' + fmt(s.gpu) + ' of ' + fmt(m.gpu) + ' GPU jobs.'
        : 'Add or upgrade racks and use Boost during the shift.';
    const advice = s.trips
      ? 'Cooling failed ' + s.trips + ' time' + (s.trips === 1 ? '' : 's') + '. Add a cooler near hot racks. '
      : run.g.issues.length
        ? 'Check the marked racks before launch. '
        : '';
    const options = run
      .draft()
      .map((k) => {
        const [title, desc, i] = Grid.perks[k];
        return (
          '<button class="choice" data-perk="' +
          k +
          '">' +
          icon(i) +
          '<span>' +
          title +
          '<small>' +
          desc +
          '</small></span></button>'
        );
      })
      .join('');
    const next = Grid.mission({ ...s, stage: s.stage + 1, risk: false });
    const forecast =
      '<div class="next"><strong>Up next · ' +
      next.name +
      '</strong><p>' +
      next.brief +
      '</p><small>' +
      fmt(next.target) +
      ' jobs · ' +
      fmt(next.gpu) +
      ' GPU · ' +
      Grid.hazards[next.event][0] +
      '</small></div>';
    const html =
      heading(label, won ? 'Fleet home safe' : m.name) +
      '<div class="stars">' +
      [0, 1, 2]
        .map((n) => '<span class="' + (n >= stars ? 'empty' : '') + '">' + icon('star') + '</span>')
        .join('') +
      '</div>' +
      '<div class="summary">' +
      summary('Jobs', fmt(s.delivery) + ' / ' + fmt(m.target)) +
      summary('Routes', s.routes) +
      summary('Payout', lost ? '0' : '+' + fmt(result.pay)) +
      '</div>' +
      (lost
        ? '<p>' +
          advice +
          needed +
          ' Retry restores the budget and layout from the start of this contract.</p><button class="primary" data-action="retry">Retry contract</button>'
        : '<p>' +
          [
            s.trips ? 'Shutdown cost a star.' : 'No shutdowns.',
            s.delivery + 1e-6 >= m.target * 1.2
              ? Math.floor((s.delivery / m.target - 1) * 100 + 1e-6) + '% over target.'
              : 'Beat the quota by 20% for a star.',
          ].join(' ') +
          '</p>' +
          (won
            ? '<h3>' +
              s.stars +
              ' / 18 stars · ' +
              fmt(s.score) +
              ' points</h3><p>The colony fleet is back in orbit. Keep expanding the station or start another run.</p>'
            : forecast) +
          '<h3>' +
          (won ? 'Choose a perk for endless play' : 'Choose a perk for the next shift') +
          '</h3>' +
          options) +
      (mode === 'daily'
        ? '<div class="buttons"><button data-action="campaign" class="secondary">Resume campaign</button><button data-action="today" class="secondary">Restart daily</button></div>'
        : '<div class="buttons"><button data-action="new" class="secondary">New campaign</button><button data-action="daily" class="secondary">Daily challenge</button></div>');
    openDialog('outcome', html, true);
  }
  function gameMenu() {
    const s = run.s;
    const slider = (id, label) =>
      '<label>' +
      label +
      '<input id="' +
      id +
      '" type="range" min="0" max="100" value="' +
      Math.round(prefs[id] * 100) +
      '"></label>';
    const other = mode === 'daily' ? 'campaign' : 'daily';
    const current = read(other);
    const newDay = mode === 'daily' && s.seed !== dailySeed();
    openDialog(
      'menu',
      heading(s.stage >= 6 ? 'Endless' : mode === 'daily' ? 'Daily challenge' : 'Campaign', 'Station control') +
        '<p>' +
        fmt(s.score) +
        ' points · ' +
        s.stars +
        ' stars · ' +
        s.retry +
        ' retries<br>' +
        'Campaign best ' +
        fmt(read('best', 0)) +
        ' · Today’s best ' +
        fmt(read('best.' + dailySeed(), 0)) +
        '</p>' +
        (s.perks.length ? '<p>Perks · ' + s.perks.map((k) => Grid.perks[k][0]).join(', ') + '</p>' : '') +
        '<div class="settings">' +
        slider('music', 'Music') +
        slider('effects', 'Sound effects') +
        '<label>Reduce motion<input id="reduced" type="checkbox" ' +
        (prefs.reduced ? 'checked' : '') +
        '></label></div>' +
        '<button class="primary" data-action="close">Back to station</button><div class="buttons"><button class="secondary" data-action="restart">Retry contract</button><button class="secondary" data-action="new">New campaign</button></div>' +
        '<div class="buttons"><button class="secondary" data-action="help">How to play</button><button class="secondary" data-action="' +
        other +
        '">' +
        (current ? 'Resume ' : 'Play ') +
        (other === 'daily' ? 'daily challenge' : 'campaign') +
        '</button>' +
        (mode === 'daily'
          ? '<button class="secondary" data-action="today">' +
            (newDay ? 'Today’s challenge' : 'Restart daily') +
            '</button>'
          : '') +
        '</div>' +
        '<p style="margin-top:16px">' +
        (saving
          ? 'Autosaved on this device. Campaign and daily saves are separate.'
          : 'Storage unavailable. This run will end when you close the page.') +
        '</p>' +
        (globalThis.throughputArt || location.protocol === 'file:'
          ? ''
          : '<p><a href="../">Data Center</a> · <a href="../factory.html">Orbital Factory</a> · <a href="/classic/">Play Unity Classic</a></p>'),
    );
  }
  function help() {
    openDialog(
      'help',
      heading('Operator guide', 'How to play') +
        '<p>Build an orbital data center and deliver six contracts. Plan without a timer. Start each shift when ready. Keep building during the countdown, or pause to adjust.</p>' +
        '<h3>1 · Deliver enough jobs</h3><p>Choose a rack below, then click a lit tile. Gold chevrons give 25% more output. Snowflakes cool racks by 18°C. Click a building to upgrade, sell or switch it off. Purple GPU jobs also count toward the total.</p>' +
        '<h3>2 · Watch the limits</h3><p>Place power hubs near hardware. Overlapping zones share loads. Uplinks supply the whole station. Racks throttle at 70°C and shut down for 5 seconds at 100°C. Put coolers close to hot racks.</p>' +
        '<h3>3 · Play the rush</h3><p>Boost trades heat for 75% more jobs. Vent cools and restarts every rack. Both use one battery charge. Click a gold Route marker to process extra jobs and earn credits at a cost of 20°C on that rack.</p>' +
        '<h3>4 · Earn all three stars</h3><p>Hit both targets, avoid shutdowns, and exceed the main quota by 20%. Take a perk between contracts. Try a daily layout with new hazards, or keep playing after Nimbus.</p>' +
        '<h3>Controls</h3><div class="keyboard">' +
        [
          ['1–7', 'Choose hardware'],
          ['Arrows / Enter', 'Select a tile / interact'],
          ['Space / X', 'Start or pause / speed'],
          ['B / V / E', 'Boost / vent / priority route'],
          ['H / P', 'Heat / power zones'],
          ['Drag / scroll', 'Pan / zoom'],
          ['Shift + click', 'Target floor behind a rack'],
          ['R / F', 'Rotate / center'],
          ['Esc / right click', 'Cancel tool'],
          ['Ctrl Z', 'Undo in planning'],
        ]
          .map(([k, v]) => '<div class="between"><kbd>' + k + '</kbd>' + v + '</div>')
          .join('') +
        '</div><button class="primary" data-action="close">Back to station</button>',
    );
  }
  function resetView() {
    clearSelection();
    deck.reset();
    deck.rot = 0;
    deck.layer = '';
    deck.pulses = [];
    paused = false;
    speed = 1;
    actionKey = '';
    lastTick = performance.now();
    if (run.s.stage === 0 && run.s.phase === 'plan' && run.s.next === 6) deck.tool = 'cpu';
    if (run.s.phase === 'live') paused = true;
    sync();
    deck.resize();
  }
  function switchTo(which, reset) {
    save();
    mode = which;
    run = load(which, reset);
    closeDialog();
    resetView();
    save();
  }
  function confirmAction(action) {
    const daily = action === 'today';
    const retry = action === 'restart';
    openDialog(
      'confirm',
      heading(
        'Start over',
        retry ? 'Retry this contract?' : daily ? 'Restart the daily challenge?' : 'Start a new campaign?',
      ) +
        '<p>' +
        (retry
          ? 'Restore your grid from the start of this contract.'
          : 'This replaces your ' + (daily ? 'daily' : 'campaign') + ' save. Your best scores will stay.') +
        '</p>' +
        '<div class="buttons"><button class="secondary" data-action="cancel">Cancel</button><button class="danger" data-action="' +
        (retry ? 'retry' : daily ? 'resetdaily' : 'resetcampaign') +
        '">' +
        (retry ? 'Retry' : 'Start over') +
        '</button></div>',
      true,
    );
  }
  function doAction(a) {
    const s = run.s;
    hideTip();
    if (a === 'launch' && run.launch()) {
      clearSelection();
      paused = false;
      deck.layer = '';
      lastTick = performance.now();
    } else if (a === 'pause' && s.phase === 'live') {
      paused = !paused;
      lastTick = performance.now();
      audio.play(paused ? 'pause' : 'unpause');
    } else if (a === 'speed' && s.phase === 'live') speed = speed === 1 ? 2 : speed === 2 ? 3 : 1;
    else if (a === 'risk') run.risk();
    else if (a === 'bank') run.bank();
    else if (a === 'move' && s.phase === 'plan') {
      deck.moving = deck.focus;
      deck.focus = null;
      deck.hover = null;
      deck.tool = Grid.get(s, deck.moving).type;
      $('deck').style.cursor = 'move';
    } else if (a === 'boost' || a === 'vent') run.ability(a);
    else if (a === 'route' && s.priority) run.route(s.priority.id);
    else if (['sell', 'upgrade', 'toggle'].includes(a)) {
      if (run.action(deck.focus, a) && a === 'sell') clearSelection();
    } else if (a === 'clear') clearSelection();
    else if (a === 'undo') {
      if (run.revert()) {
        clearSelection();
        audio.play('sell');
      }
    } else if (a === 'rotate') {
      deck.rot = (deck.rot + 1) % 4;
      deck.hover = null;
      audio.play('rotate');
    } else if (a === 'fit') deck.reset();
    else if (a === 'in' || a === 'out') deck.magnify(a === 'in' ? 1.2 : 1 / 1.2);
    else if (a === 'heat' || a === 'power') {
      deck.layer = deck.layer === a ? '' : a;
    } else if (a === 'menu') gameMenu();
    else if (a === 'close') closeDialog();
    else if (a === 'cancel') {
      closeDialog();
    } else if (a === 'help') help();
    else if (a === 'sound') {
      prefs.mute = !prefs.mute;
      mix();
    } else if (a === 'new' || a === 'restart' || a === 'today') confirmAction(a);
    else if (a === 'resetdaily') return switchTo('daily', true);
    else if (a === 'resetcampaign') return switchTo('campaign', true);
    else if (a === 'daily' || a === 'campaign') return switchTo(a, false);
    else if (a === 'retry') {
      run.retry();
      closeDialog();
      resetView();
    }
    sync();
    save();
    deck.resize();
  }
  function hideTip() {
    $('tooltip').hidden = true;
  }
  function tip(content, x, y, over = false) {
    const el = $('tooltip');
    set('tooltip', content);
    el.hidden = false;
    const w = el.offsetWidth,
      h = el.offsetHeight;
    el.style.left = clamp(x + (over ? -w / 2 : 15), 8, innerWidth - w - 8) + 'px';
    el.style.top = clamp(y + (over ? -h - 10 : 15), 8, innerHeight - h - 8) + 'px';
  }
  function hoverTip(x, y) {
    const p = deck.hover;
    if (!p) return hideTip();
    const s = run.s,
      b = Grid.at(s, p.x, p.y),
      type = deck.tool;
    const pad = s.pads[Grid.key(p.x, p.y)];
    const padInfo = pad === 'fast' ? ' · +25% output' : pad === 'cold' ? ' · −18°C' : '';
    let html = '<b>' + coords(p) + padInfo + '</b>';
    if (b) {
      html +=
        Grid.spec[b.type].name +
        ' · ' +
        (b.issue ||
          (Grid.source(b)
            ? b.load + ' / ' + b.cap + ' kW'
            : Grid.isRack(b)
              ? dec(b.rate) + ' jobs/s · ' + Math.round(b.heat) + '°C'
              : 'Online'));
      html +=
        '<small>' + (s.priority?.id === b.id ? 'Click to route · +20°C' : 'Click to inspect') + '</small>';
    } else if (type) {
      const { error, hint, b: rack, h } = Grid.preview(s, type, p.x, p.y, deck.moving);
      if (error) html += '<span class="bad">' + error + '</span>';
      else {
        html +=
          Grid.spec[type].name + ' · ' + (deck.moving !== null ? 'Free move' : Grid.spec[type].cost + ' cr');
        if (Grid.isRack(rack))
          html +=
            '<small>' +
            dec(rack.rate) +
            ' jobs/s · ' +
            Math.round(rack.target) +
            '°C · ' +
            Grid.network(rack) +
            ' Gbps</small>';
        if (h && Grid.spec[type].kw)
          html += '<small>' + coords(h) + ' · ' + h.load + ' / ' + h.cap + ' kW</small>';
        if (hint) html += '<span class="bad">' + hint + '</span>';
      }
    } else if (!pad) return hideTip();
    tip(html, x, y);
  }
  document.addEventListener('pointerdown', () => audio.unlock(), { capture: true });
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn || btn.disabled) return;
    const { tool, action, perk } = btn.dataset;
    if (e.detail) btn.blur();
    if (tool) return choose(tool);
    if (perk) {
      if (run.next(perk)) {
        audio.play('upgrade');
        closeDialog();
        resetView();
        save();
      }
      return;
    }
    audio.play('click');
    doAction(action || btn.id);
  });
  modal.addEventListener('cancel', (e) => {
    e.preventDefault();
    if (activeModal !== 'outcome') doAction('close');
  });
  modal.addEventListener('input', (e) => {
    const el = e.target;
    if (el.id === 'reduced') prefs.reduced = el.checked;
    else {
      prefs[el.id] = +el.value / 100;
      prefs.mute = false;
    }
    mix();
  });
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || modal.open || drag) return;
    if (e.target === deck.el) {
      deck.hover = deck.pick(e.clientX, e.clientY, run.s, e.shiftKey);
      hoverTip(e.clientX, e.clientY);
      return;
    }
    deck.hover = null;
    const btn = e.target.closest('[data-tip],[data-tool]');
    if (!btn) return hideTip();
    let txt = btn.dataset.tip;
    if (btn.dataset.tool) {
      const b = Grid.spec[btn.dataset.tool];
      txt =
        '<b>' +
        b.name +
        ' · ' +
        b.cost +
        ' cr</b>' +
        b.desc +
        '<small>' +
        (b.kw ? b.kw + ' kW' : 'Self-powered') +
        (b.bw ? ' · ' + b.bw + ' Gbps' : '') +
        '</small>';
    }
    const r = btn.getBoundingClientRect();
    tip(txt, r.x + r.width / 2, r.y < 100 ? r.bottom : r.y, r.y >= 100);
  });
  deck.el.onpointerdown = (e) => {
    if (e.button === 2) return;
    deck.el.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, pan: deck.pan.slice(), id: e.pointerId, moved: false };
    hideTip();
  };
  deck.el.onpointermove = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 6 || drag.moved) {
      drag.moved = true;
      deck.hover = null;
      deck.pan = [drag.pan[0] + dx, drag.pan[1] + dy];
      deck.align();
    }
  };
  deck.el.onpointerup = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const click = !drag.moved;
    drag = null;
    if (click) hit(deck.pick(e.clientX, e.clientY, run.s, e.shiftKey));
  };
  deck.el.onpointercancel = () => (drag = null);
  deck.el.oncontextmenu = (e) => {
    e.preventDefault();
    doAction('clear');
  };
  deck.el.onwheel = (e) => {
    e.preventDefault();
    deck.magnify(e.deltaY < 0 ? 1.1 : 1 / 1.1, e.clientX, e.clientY);
    hideTip();
    deck.hover = null;
  };
  document.addEventListener('keydown', (e) => {
    audio.unlock();
    if (modal.open || e.altKey) return;
    const k = e.key.toLowerCase();
    if (e.metaKey || e.ctrlKey) {
      if (k === 'z') {
        e.preventDefault();
        doAction('undo');
      }
      return;
    }
    if (k.startsWith('arrow')) {
      e.preventDefault();
      const p = deck.hover || { x: 4, y: 4 };
      let [dx, dy] = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
      for (let i = 0; i < deck.rot; i++) [dx, dy] = [dy, -dx];
      deck.hover = { x: clamp(p.x + dx, 0, 8), y: clamp(p.y + dy, 0, 8) };
      deck.el.focus();
      hoverTip(...deck.screen(deck.hover.x, deck.hover.y));
      return;
    }
    if (e.repeat) return;
    if (k === 'enter' && document.activeElement === deck.el && deck.hover) {
      hit(deck.hover);
      return;
    }
    if (k === 'escape') return doAction(deck.focus !== null || deck.tool ? 'clear' : 'menu');
    if (/^[1-7]$/.test(k)) return choose(Grid.tools[+k - 1]);
    if (k === ' ' && document.activeElement?.matches('button:focus-visible')) return;
    const action = {
      ' ': run.s.phase === 'live' ? 'pause' : 'launch',
      h: 'heat',
      p: 'power',
      r: 'rotate',
      f: 'fit',
      '+': 'in',
      '=': 'in',
      '-': 'out',
      b: 'boost',
      v: 'vent',
      e: 'route',
      m: 'sound',
      '?': 'help',
      x: 'speed',
    }[k];
    if (action) {
      e.preventDefault();
      doAction(action);
    }
  });
  let debt = 0,
    frameTime = 0,
    anim = 0,
    prevSave = 0;
  function frame(now) {
    const elapsed = Math.max(0, Math.min(0.25, (now - lastTick) * 0.001));
    lastTick = now;
    const s = run.s;
    if (!modal.open && !paused) {
      anim += elapsed;
      if (s.phase === 'live') {
        debt += elapsed * speed;
        let updated = false;
        while (debt >= 0.1 && s.phase === 'live') {
          debt -= 0.1;
          run.step();
          updated = true;
        }
        if (updated) {
          if (s.phase !== 'live' || now - prevSave > 1500) {
            save();
            prevSave = now;
          }
          sync();
        }
      } else debt = 0;
    }
    if (now - frameTime > 150) {
      frameTime = now;
      audio.update(
        s.phase === 'live'
          ? clamp(0.28 + (run.g.event ? 0.25 : 0) + (s.boost ? 0.23 : 0) + run.g.issues.length * 0.15, 0.1, 1)
          : 0.05,
        paused || modal.open,
      );
    }
    deck.draw(run, anim);
    requestAnimationFrame(frame);
  }
  window.addEventListener('resize', () => {
    positionHint();
    deck.resize();
    hideTip();
  });
  window.addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (run.s.phase === 'live') paused = true;
      save();
      sync();
    }
    lastTick = performance.now();
  });
  mix();
  resetView();
  save();
  document.fonts.ready.then(() => {
    positionHint();
    deck.resize();
  });
  requestAnimationFrame(frame);
})();
