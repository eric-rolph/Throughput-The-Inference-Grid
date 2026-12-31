'use strict';
function ContractsUI(icon, action, src) {
  const M = Contracts;
  const label = { web: 'Web', ai: 'Inference', batch: 'Render' };
  const money = (n) => n.toLocaleString('en-US') + ' cr';
  const groups = (xs, fn) => xs.map(fn).join('');
  const button = (k, t, cls = '', disabled = false) =>
    '<button data-market="' +
    k +
    '" class="' +
    cls +
    '" ' +
    (disabled ? 'disabled' : '') +
    '>' +
    t +
    '</button>';
  const cap = (t) => t[0].toUpperCase() + t.slice(1);
  const title = (left, right) => '<div class="mkRow"><b>' + left + '</b><span>' + right + '</span></div>';
  const tag = (t) => '<strong class="mkTag">' + t + '</strong>';
  const total = (o) => o.rates.reduce((s, n) => s + 6 * n, 0);
  const target = (o) => Math.ceil((o.sla * (o.total ?? total(o))) / 100);
  const note = (e) => e.name + ' · Cue ' + (e.start + 1) + (e.end > e.start + 1 ? '–' + e.end : '');
  function head(w, page) {
    const c = w.s.career;
    const tab = (k, t) => button(k, t, page === k ? 'active' : '');
    return (
      '<nav>' +
      tab('board', c.active ? 'Live shift' : 'Contracts') +
      tab('rules', 'Automation') +
      tab('projects', 'Projects') +
      (c.last ? tab('receipt', 'Results') : '') +
      '<span>' +
      icon('coin') +
      money(w.s.cash) +
      '</span>' +
      '<button data-action="close" class="cross" aria-label="Close">' +
      icon('close') +
      '</button>' +
      '</nav>'
    );
  }
  function advance(c) {
    if (c.level < c.rank) return 'Practice tier · earn full pay';
    if (c.rank === 12) return 'Top tier · rotating engineering targets';
    return (
      'To advance, win ' +
      ['', 'any booking', '2+ together', 'all 3 together'][M.required(c.level)] +
      (c.level >= 4 ? ' + meet target' : '')
    );
  }
  function client(o, selected, live) {
    const batch = o.kind === 'batch';
    return (
      '<button class="client ' +
      o.kind +
      '" data-offer="' +
      o.kind +
      '" aria-pressed="' +
      selected +
      '" ' +
      (live ? 'disabled' : '') +
      '>' +
      '<span class="clientTop"><i>' +
      (selected ? icon('check') : '') +
      '</i>' +
      label[o.kind] +
      '<strong>' +
      money(o.pay) +
      '</strong></span>' +
      '<b>' +
      o.name +
      '</b><span class="brief">' +
      o.brief +
      '</span><span class="terms">' +
      (live
        ? o.good + ' / ' + target(o) + ' on target'
        : batch
          ? target(o) + ' of ' + total(o) + ' by close'
          : o.sla + '% in ' + o.deadline + ' ms · ' + Math.max(...o.rates) + '/s peak') +
      '</span></button>'
    );
  }
  function timeline(w, b, forecast) {
    const c = w.s.career,
      a = c.active,
      e = b.event,
      loads = a?.loads || M.loads(b, c.selection);
    const sum = (ns) => ns.reduce((s, n) => s + n, 0);
    const peak = Math.max(1, ...loads.map(sum));
    const batch = c.selection.includes('batch');
    const bars = groups(loads, (ns, i) => {
      const now = a && i === a.cue;
      const hit = i >= e.start && i < e.end;
      const f = forecast?.cues?.[i];
      const heights = groups(
        ns,
        (n, k) => '<i class="' + M.kinds[k] + '" style="height:' + (100 * n) / peak + '%"></i>',
      );
      const detail = ns.map((n, k) => n + ' ' + label[M.kinds[k]]).join(' · ');
      const canRewind = !!w.checkpoints[i] && i <= a?.cue;
      return (
        '<div class="mkCue' +
        (hit ? ' risk' : '') +
        (now ? ' current' : '') +
        '" title="' +
        detail +
        '">' +
        '<span class="sum">' +
        sum(ns) +
        '</span><div class="bars">' +
        heights +
        '</div>' +
        '<b>' +
        (i + 1) +
        '</b>' +
        (batch
          ? '<button data-program="' +
            i +
            '" aria-label="Cue ' +
            (i + 1) +
            ' dispatch, ' +
            c.program[i] +
            '" ' +
            (a && i < a.cue ? 'disabled' : '') +
            '>' +
            cap(c.program[i]) +
            '</button>'
          : '') +
        (f
          ? '<span class="sample ' +
            (f.issue ? 'flag' : '') +
            '" title="' +
            f.issue +
            '">' +
            f.power +
            ' kW<br>' +
            f.peak +
            '°C</span>'
          : '') +
        (a
          ? '<button data-rewind="' +
            i +
            '" aria-label="Rewind to cue ' +
            (i + 1) +
            '" ' +
            (canRewind ? '' : 'disabled') +
            '>' +
            icon('undo') +
            '</button>'
          : '') +
        '</div>'
      );
    });
    return (
      '<div class="demand">' +
      title('Demand · req/s', '8 cues × 6s + 2s to finish') +
      '<div class="scoreGrid">' +
      bars +
      '</div>' +
      '<div class="incident">' +
      icon('warn') +
      '<b>' +
      e.name +
      ' · Cue ' +
      (e.start + 1) +
      (e.end > e.start + 1 ? '–' + e.end : '') +
      '</b> ' +
      e.desc +
      '</div>' +
      (batch
        ? '<p>Renders require a GPU. Tap Auto to hold, match arrivals or burst. Auto uses spare capacity.</p>'
        : '') +
      (a
        ? '<p>Rewind restores your floor and budget to the start of a recorded cue. Reloading clears these checkpoints.</p>'
        : '') +
      '</div>'
    );
  }
  function scores(data) {
    return groups(
      data.results,
      (r) =>
        '<div class="result ' +
        r.kind +
        '"><b>' +
        r.name +
        '</b><span>' +
        r.good +
        ' / ' +
        target(r) +
        ' needed</span><strong class="' +
        (r.won ? 'pass' : 'flag') +
        '">' +
        (r.won ? '+' + money(r.pay) : 'Missed') +
        '</strong></div>',
    );
  }
  function goalPanel(goal, live = false, top = false) {
    if (!goal) return '';
    return (
      '<div class="engGoal">' +
      title(
        (top ? 'Engineering challenge' : 'Promotion target') + ' · ' + goal.title,
        goal.text ? '<b class="' + (goal.met ? 'pass' : 'flag') + '">' + goal.text + '</b>' : '',
      ) +
      (live && goal.met ? '' : '<p>' + goal.hint + '</p>') +
      '</div>'
    );
  }
  function siteSummary(result) {
    const a = result.service;
    const extra = a?.systems;
    const stats = extra
      ? (a.impact
          ? '<p>' +
            extra.kwh.toFixed(3) +
            ' kWh · ' +
            Math.round(extra.water * 1000) +
            ' mL water · ' +
            extra.grams.toFixed(1) +
            ' g CO₂e</p>'
          : '') +
        (extra.geo
          ? '<p>' +
            Site.X.G.codes
              .map((code, i) => code + ' ' + extra.geo.ok[i] + '/' + extra.geo.sent[i])
              .join(' · ') +
            ' on time · ' +
            extra.geo.cross +
            ' cross-region</p>'
          : '') +
        (Site.X.cases[a.event]
          ? '<p>' + Site.X.report(a.event, extra) + (a.met ? '' : ' · Incident target missed') + '</p>'
          : '')
      : '';
    return a
      ? `<p>Site costs −${money(a.expense)} · Incident bonus +${money(a.bonus)} · PUE ${a.pue.toFixed(2)} · Peak I/O queue ${a.peak} · Transit drops ${a.drops} · Lost writes ${a.lost}${a.recovered ? ' · Restored in ' + a.recovered * 50 + ' ms' : ''}</p>` +
          stats
      : '';
  }
  function edgeSummary(result) {
    const e = result.perimeter;
    return e
      ? '<p>CDN ' +
          e.hits +
          ' hits · ' +
          e.blocked +
          '/' +
          e.noise +
          ' unwanted blocked · ' +
          (e.denied + e.overload) +
          ' customer drops at firewall · Public bonus +' +
          money(result.publicBonus) +
          '</p>'
      : '';
  }
  function report(f) {
    if (f.error) return '<p>' + f.error + '</p>';
    const issue = f.cues.findIndex((s) => s.issue);
    return (
      '<div class="forecast">' +
      title('Rehearsal · ' + money(f.paid), 'Auto spend ' + money(f.spent)) +
      scores(f) +
      edgeSummary(f) +
      siteSummary(f) +
      '<p>' +
      (issue < 0 ? 'No bottleneck detected' : 'Cue ' + (issue + 1) + ' · ' + f.cues[issue].issue) +
      ' · Your hall is unchanged.</p></div>'
    );
  }
  function board(w, f, stopping) {
    const c = w.s.career,
      a = c.active,
      b = M.board(w),
      err = a
        ? ''
        : M.eligible(w) || (Site.plan(w).event !== 'none' ? Site.eligible(w, Site.plan(w).event) : ''),
      n = c.selection.length;
    const selected = b.offers.filter((o) => c.selection.includes(o.kind)),
      base = selected.reduce((s, o) => s + o.pay, 0);
    const exposed = Edge.settings(w).feed === 'public';
    const eligible = exposed && selected.some((o) => o.kind !== 'batch');
    const site = Site.plan(w);
    const max =
      (site.event !== 'none' ? Math.floor(base * 0.3) : 0) +
      base +
      Math.floor(base * (n - 1) * 0.1) +
      (eligible ? Math.floor(base * 0.15) : 0);
    const tier =
      '<div class="tier">' +
      button('lower', '−', '', !!a || !c.level) +
      'Tier ' +
      (c.level + 1) +
      button('higher', '+', '', !!a || c.level === c.rank) +
      '</div>';
    return (
      '<section class="booking"><div class="venue"><div>' +
      tag('Shift ' + (c.index + 1) + ' / ' + (a ? 'Paused · cue ' + (a.cue + 1) : advance(c))) +
      '<h2>' +
      b.name +
      '</h2></div>' +
      tier +
      (a ? '' : button('skip', 'New offers')) +
      '</div>' +
      '<div class="clients">' +
      groups(a ? a.clients : b.offers, (o) => client(o, c.selection.includes(o.kind), !!a)) +
      '</div>' +
      goalPanel(a ? M.progress(w) : f?.goal || M.requirement(c), !!a, c.level === 12) +
      timeline(w, b, f) +
      (Site.managed(w)
        ? `<p><button data-action="site">Operations ${icon('next')}</button> ${site.event === 'none' ? 'Standard shift' : Site.cases[site.event][1] + ' · Cue ' + site.cue + ' · +30% for all clients and incident target'} · Est. cost ${money(Math.ceil(Site.metrics(w).cost))}</p>`
        : '') +
      (exposed
        ? '<p>Public · 6 unwanted requests/s · ' +
          (eligible
            ? 'Block 95% and win all for +15% base pay'
            : 'Include Web or Inference for the public bonus') +
          '</p>'
        : '') +
      (f ? report(f) : '') +
      (err ? '<p class="flag">' + err + '</p>' : '') +
      (a
        ? '<footer>' +
          button(
            stopping ? 'confirmAbort' : 'abort',
            stopping ? 'Confirm · lose payout' : 'End shift',
            'danger',
          ) +
          '<span>Priority · ' +
          (label[a.priority] || 'Arrival order') +
          '</span>' +
          button('resume', 'Resume shift ' + icon('next'), 'gold') +
          '</footer>'
        : '<footer><div><strong>' +
          money(max) +
          (Site.managed(w) ? ' gross' : '') +
          '</strong><small>' +
          (n > 1 ? 'Includes ' + (n - 1) * 10 + '% if all win' : 'Stack up to 3 for +20%') +
          '</small></div>' +
          button('build', 'Build first', '', !!err) +
          button('rehearse', 'Rehearse', '', !!err || !n) +
          button('start', 'Start shift ' + icon('next'), 'gold', !!err || !n) +
          '</footer>') +
      '</section>'
    );
  }
  function projects(w) {
    const c = w.s.career,
      r = w.s.research;
    return (
      '<section>' +
      tag('Permanent projects / ' + money(w.s.cash) + ' + ' + r.chips + ' chips') +
      '<h2>Campus upgrades</h2><p>Invest between shifts. Each project applies to the whole hall and stays installed when you return to work orders.</p>' +
      '<div class="campus">' +
      groups(Object.keys(M.projects), (k) => {
        const p = M.projects[k],
          reason = M.blocked(w, k),
          known = c.projects.includes(k);
        return (
          '<article><img src="' +
          src(p.type) +
          '" alt=""><h3>' +
          p.name +
          '</h3><span>' +
          p.wins +
          ' wins · ' +
          p.requires +
          '</span>' +
          '<p>' +
          p.desc +
          '</p><b>' +
          (known ? 'Online' : money(p.cost) + ' + ' + p.chips + ' chips') +
          '</b>' +
          '<button data-invest="' +
          k +
          '" ' +
          (reason ? 'disabled' : 'class="gold"') +
          '>' +
          (reason || 'Install') +
          '</button></article>'
        );
      }) +
      '</div><footer><div>' +
      c.won +
      ' contracts won</div>' +
      action('research', 'Research', 'mkResearch') +
      button('rules', 'Automation') +
      button('board', c.active ? 'Live controls' : 'Contracts', 'gold') +
      '</footer></section>'
    );
  }
  function rules(w) {
    const c = w.s.career,
      r = c.rules;
    const toggle = (k, name, t, locked = false) =>
      '<button data-rule="' +
      k +
      '" aria-pressed="' +
      r[k] +
      '" ' +
      (locked ? 'disabled' : '') +
      '><span><b>' +
      name +
      '</b><small>' +
      t +
      '</small></span><i>' +
      (locked ? icon('lock') : r[k] ? 'On' : 'Off') +
      '</i></button>';
    const choices = (k, t, xs) =>
      '<div class="choice"><b>' +
      t +
      '</b>' +
      groups(
        xs,
        (v) =>
          '<button data-choice="' +
          k +
          '" data-value="' +
          v +
          '" aria-pressed="' +
          (r[k] === v) +
          '">' +
          ({ auto: 'Deadline', fifo: 'Arrival', ai: 'AI', batch: 'Render', web: 'Web' }[v] ?? v) +
          '</button>',
      ) +
      '</div>';
    return (
      '<section>' +
      tag('Runs during every shift') +
      '<h2>Automation</h2>' +
      choices('priority', 'Serve first', ['auto', 'fifo', 'web', 'ai', 'batch']) +
      '<div class="policies">' +
      toggle('protect', 'Protect live traffic', 'Hold renders during congestion or low power.') +
      toggle('production', 'Defer production', 'Delay new factory jobs when service queues build.') +
      toggle('energy', 'Manage rack clocks', 'Balance speed, heat and spare power automatically.') +
      toggle('thermal', 'Stage cooling', 'Start chillers as racks warm up. Idle the rest.') +
      toggle(
        'wiring',
        'Patch & fail over',
        w.has('autopatch') ? 'Connect new racks and add backup paths.' : 'Research auto-patching to enable.',
        !w.has('autopatch'),
      ) +
      toggle(
        'scale',
        'Buy capacity',
        'Spend up to ' +
          (r.expand ? '3,000' : '1,000') +
          ' cr per shift on upgrades, UPS, cooling or a copied pod.',
      ) +
      toggle(
        'expand',
        'Provision rows',
        c.projects.includes('provision')
          ? 'Buy a row to fit a copied pod. Raises the limit to 3,000 cr with Buy capacity.'
          : 'Install Pod provisioning in Projects.',
        !c.projects.includes('provision'),
      ) +
      toggle('repeat', 'Auto-book shifts', 'Reuse these clients on new jobs. Stop on a missed target.') +
      '</div>' +
      choices('reserve', 'Keep in reserve', [0, 200, 500, 1000, 2000]) +
      (c.actions.length
        ? '<div class="log">' +
          title('Recent actions', 'Newest first') +
          groups(c.actions, (t) => '<div>' + t + '</div>') +
          '</div>'
        : '') +
      '<footer>' +
      button('board', c.active ? 'Live controls' : 'Review offers') +
      button(
        c.active ? 'resume' : 'build',
        c.active ? 'Resume shift' : 'Build first',
        'gold',
        !c.active && !!M.eligible(w),
      ) +
      '</footer></section>'
    );
  }
  function receipt(w) {
    const c = w.s.career,
      r = c.last;
    const worst = r.timeline.reduce((best, v, i) => (v.missed > r.timeline[best].missed ? i : best), 0);
    const headline = r.perfect ? 'All contracts met' : r.paid ? 'Partial payout' : 'Targets missed';
    const misses = r.timeline[worst].missed;
    return (
      '<section class="receipt">' +
      tag(r.name + ' / Tier ' + (r.level + 1)) +
      '<h2>' +
      headline +
      '</h2>' +
      '<div class="winnings"><strong>+' +
      money(r.paid) +
      '</strong><span>' +
      icon('chip') +
      ' +' +
      r.chips +
      ' research</span><span>' +
      c.streak +
      ' streak</span></div>' +
      scores(r) +
      edgeSummary(r) +
      siteSummary(r) +
      goalPanel(r.goal, true, r.level === 12) +
      '<p>Stack bonus +' +
      money(r.bonus) +
      ' · Net build cost ' +
      money(r.spent) +
      '</p>' +
      '<div class="outlook">' +
      title(r.event.name, 'Cues ' + (r.event.start + 1) + '–' + r.event.end) +
      (misses
        ? 'Most late requests in cue ' + (worst + 1) + ' · ' + misses + ' missed. Check routing and priority.'
        : r.perfect
          ? 'All signed workloads met their targets.'
          : 'Try Burst in a quiet cue or add GPU capacity for deferred work.') +
      '</div>' +
      '<p class="progression">' +
      (r.promoted ? 'Tier ' + (r.level + 2) + ' unlocked. ' : '') +
      (r.permit ? 'Build row ' + r.permit + ' unlocked. ' : '') +
      c.won +
      ' contracts won · ' +
      (c.won < 12
        ? (c.won < 5 ? 5 : 12) - c.won + ' until row ' + (c.won < 5 ? 'E' : 'F')
        : money(c.earnings) + ' earned') +
      '</p>' +
      (c.history.length > 1
        ? '<details><summary>Recent shifts</summary>' +
          groups(c.history, (h) =>
            title(h.name + ' · Tier ' + (h.level + 1), h.wins + ' / ' + h.total + ' won · ' + money(h.paid)),
          ) +
          '</details>'
        : '') +
      '<footer>' +
      button(c.active ? 'resume' : 'build', 'Data hall') +
      action('research', 'Research', 'mkResearch') +
      button('board', c.active ? 'Live controls' : 'Next offers ' + icon('next'), 'gold') +
      '</footer></section>'
    );
  }
  function shift(w, show, $) {
    const c = w.s.career,
      a = c.active,
      b = M.board(w),
      e = b.event;
    const remaining = a ? Math.ceil((M.duration + M.drainTicks - a.elapsed) / 20) : 0;
    const meter = (o) => {
      return (
        '<button class="contractMeter ' +
        o.kind +
        '" data-priority="' +
        o.kind +
        '" id="client-' +
        o.kind +
        '" title="Serve ' +
        o.name +
        ' first. Select again for automatic priority.">' +
        '<span class="mkRow"><b>' +
        o.name +
        '</b><span id="goal-' +
        o.kind +
        '"></span></span>' +
        '<span class="progressTrack"><i id="bar-' +
        o.kind +
        '"></i></span></button>'
      );
    };
    const batch = a?.clients.find((o) => o.kind === 'batch');
    const details = a
      ? '<div class="segments">' +
        groups(
          a.loads,
          (_, i) =>
            '<i class="' +
            (a.cue === i ? 'current' : i < a.cue ? 'past' : i >= e.start && i < e.end ? 'risk' : '') +
            '"></i>',
        ) +
        '</div>' +
        '<div class="meterGroup">' +
        groups(a.clients, meter) +
        '</div><small class="priorityTip">Select a client to give it priority.</small>'
      : '<p>' +
        c.won +
        ' wins · ' +
        (c.won < 12 ? 'Row ' + (c.won < 5 ? 'E at 5' : 'F at 12') : money(c.earnings) + ' earned') +
        '</p>';
    const incident = w.s.site?.fault
      ? Site.cases[w.s.site.fault.id][1] + ' · Open Ops'
      : a?.hit
        ? a.outageName
          ? a.outageName + ' offline'
          : e.desc
        : a?.cue >= e.end
          ? 'Incident cleared'
          : note(e);
    show(
      'missionIntro',
      tag(a ? 'Cue ' + (a.cue + 1) + '/8 · ' + remaining + 's' : 'Next shift · Tier ' + (c.level + 1)) +
        '<h1>' +
        b.name +
        '</h1><small class="' +
        (a?.hit || w.s.site?.fault ? 'flag' : '') +
        '">' +
        incident +
        '</small>',
    );
    show('missionProgress', details);
    for (const o of a?.clients || []) {
      const lost = o.kind !== 'batch' && o.done - o.good > o.total - target(o);
      const status = lost ? 'Missed' : o.good >= target(o) ? 'Met' : o.good + ' / ' + target(o);
      const btn = $('client-' + o.kind);
      btn.classList.toggle('failed', lost);
      btn.classList.toggle('first', a.priority === o.kind);
      btn.setAttribute('aria-pressed', c.rules.priority === o.kind);
      show('goal-' + o.kind, status);
      $('bar-' + o.kind).style.width = Math.min(100, (100 * o.good) / target(o)) + '%';
    }
    const goal = a ? M.progress(w) : M.requirement(c);
    $('engineeringProgress').hidden = !goal;
    if (goal) show('engineeringProgress', '<b>' + (goal.text || 'Engineering') + '</b> · ' + goal.title);
    $('dispatchBatch').hidden = !batch;
    if (batch) {
      $('dispatchBatch').dataset.program = a.cue;
      show(
        'dispatchBatch',
        'Render · ' +
          cap(c.program[a.cue]) +
          '<span>' +
          (a.pausedBatch ? 'Held · ' : '') +
          batch.backlog +
          ' waiting</span>',
      );
    }
    show('liveBoard', a ? 'Live controls' : 'Review offers ' + icon('next'));
    $('orders').hidden = !!a;
    $('undoCue').hidden = !a;
    if (a) {
      $('undoCue').dataset.rewind = a.cue;
      $('undoCue').disabled = !w.checkpoints[a.cue];
    }
    $('opAction').hidden = !c.actions.length;
    show('opAction', c.actions[0] || '');
  }
  return {
    shift,
    render(w, page, f, stopping) {
      return (
        head(w, page) +
        (page === 'rules'
          ? rules(w)
          : page === 'receipt'
            ? receipt(w)
            : page === 'projects'
              ? projects(w)
              : board(w, f, stopping))
      );
    },
  };
}
