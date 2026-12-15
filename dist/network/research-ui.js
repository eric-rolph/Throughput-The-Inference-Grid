'use strict';
function ResearchUI(g, icon, action) {
  const { lanes, tree, check, hardware } = Research;
  const art = (id) =>
    hardware.includes(id)
      ? '<img draggable="false" src="' + g.src(id) + '" alt="">'
      : icon(tree[id].icon || 'cloud');
  const chip = (n) => '<span class="chips">' + icon('chip') + n + '</span>';
  const stock = (r) =>
    '<div class="stock"><span><b>' +
    r.data +
    '</b> Data</span><i>›</i><span><b>' +
    r.models +
    '</b> Model' +
    (r.models === 1 ? '' : 's') +
    '</span><i>›</i><span><b>' +
    r.releases +
    '</b> Release' +
    (r.releases === 1 ? '' : 's') +
    '</span></div>';
  const ids = Object.keys(tree);
  const available = (w) => {
    const gates = Research.gates(w);
    return ids.filter((k) => check(w, k, gates).ready);
  };
  const next = (w) => {
    const ready = available(w);
    if (ready.length) return ready.find((k) => tree[k].parents) || ready[0];
    for (const lane of lanes) {
      const id = lane.find((k) => !w.has(k));
      if (id && id !== lane[0]) return id;
    }
    return ids.find((k) => !w.has(k)) || 'cloud';
  };
  const hint = (w, id) => {
    const s = check(w, id),
      r = w.s.research;
    if (w.has('cloud'))
      return Research.annex(w)
        ? w.expansion
          ? 'Expand into row ' + w.expansion.name
          : '42 bays online · ' + r.income + ' cr earned'
        : 'AI jobs on caches · ' + r.edgeJobs + '/100';
    if (s.ready) return tree[id].name + ' ready to unlock';
    const missing = { trainer: 'capture', registry: 'trainer', autopatch: 'relay', governor: 'battery' };
    const part = missing[id];
    if (
      part &&
      !w.nodes.some((n) => n.type === part && !n.off && (!Network.kit[part].ports || w.connected.has(n.uid)))
    )
      return (part === 'battery' ? 'Install a ' : part === 'relay' ? 'Link an ' : 'Link a ') + tree[part].name;
    if (id === 'reclaim' && !w.nodes.some((n) => n.mode === 'auto')) return 'Select Auto on a cooled rack';
    if (!r.unlocked.length) return 'Earn 2 chips on your first job';
    if (id === 'cloud' && s.missing?.length) return 'Explore another branch';
    return s.reason;
  };
  function strip(w) {
    const r = w.s.research,
      id = next(w);
    const keys = hardware.filter((k) => w.has(k));
    return (
      '<button class="jumpLab" data-action="research">' +
      art(id) +
      '<span><b>' +
      (r.unlocked.length ? tree[id].name : 'Research') +
      '</b><small>' +
      hint(w, id) +
      '</small></span>' +
      icon('next') +
      '</button>' +
      (w.has('capture') ? stock(r) : '') +
      (keys.length
        ? '<div class="quickParts">' +
          keys
            .map(
              (k) =>
                '<button data-tool="' +
                k +
                '" aria-label="Place ' +
                tree[k].name +
                '" title="' +
                tree[k].name +
                '"><img alt="" src="' +
                g.src(k) +
                '"><small>' +
                Network.kit[k].cost +
                '</small></button>',
            )
            .join('') +
          '</div>'
        : '') +
      '<div class="autoRow">' +
      (w.has('autopatch') ? action('autopatch', 'Auto patch') : '') +
      (r.print ? action('paste', 'Place pod') : '') +
      (r.releases ? action('ship', 'Ship +' + 60 * r.releases) : '') +
      '</div>'
    );
  }
  function prize(w) {
    const r = w.s.research,
      choices = available(w).slice(0, 3);
    return (
      '<div class="prize"><div class="row"><b>' +
      (r.unlocked.length ? 'Research grant' : 'Pick your first project') +
      '</b>' +
      chip('+2') +
      '</div>' +
      (choices.length
        ? '<div class="prizeList">' +
          choices
            .map(
              (id) =>
                '<button data-tech="' +
                id +
                '">' +
                art(id) +
                '<b>' +
                tree[id].name +
                '</b><small>' +
                tree[id].tag +
                '</small></button>',
            )
            .join('') +
          '</div>'
        : '<button class="jumpLab" data-action="research">' +
          art(next(w)) +
          '<span>' +
          hint(w, next(w)) +
          '</span>' +
          icon('next') +
          '</button>') +
      '<div class="pair">' +
      action('research', 'Research tree') +
      action('stay', 'Keep building') +
      '</div></div>'
    );
  }
  function board(w, id) {
    const r = w.s.research,
      t = tree[id],
      known = w.has(id),
      gates = Research.gates(w),
      state = check(w, id, gates);
    function node(k) {
      const v = tree[k],
        done = w.has(k),
        open = check(w, k, gates).ready;
      return (
        '<button class="techNode ' +
        (done ? 'known' : open ? 'ready' : 'locked') +
        '" data-tech="' +
        k +
        '" aria-pressed="' +
        (k === id) +
        '"><span class="tileArt">' +
        art(k) +
        '</span><span class="tileText"><b>' +
        v.name +
        '</b><small>' +
        v.tag +
        '</small></span><span class="seal">' +
        (done ? icon('check') : open ? chip(v.cost) : icon('lock')) +
        '</span></button>'
      );
    }
    const titles = ['Model production', 'Network automation', 'Energy systems'];
    const branch = lanes.find((l) => l.includes(id));
    const child = branch ? branch[branch.indexOf(id) + 1] || 'cloud' : null;
    const part = Network.kit[id];
    const req = state.gate;
    const plan = id === 'autopatch' && known ? Automation.planPatch(w) : null;
    const btn = !known
      ? state.ready
        ? '<button class="cta" data-buy="' +
          id +
          '">Unlock' +
          (part ? ' & place' : '') +
          ' · ' +
          chip(t.cost) +
          (id === 'cloud' ? ' + 2 releases' : '') +
          '</button>'
        : '<div class="condition">' + icon('lock') + '<span>' + state.reason + '</span></div>'
      : part
        ? '<button class="cta" data-place="' + id + '">Place ' + t.name + ' · ' + part.cost + ' cr</button>'
        : id === 'autopatch'
          ? action('autopatch', 'Auto patch · ' + plan.links.length + ' new links', 'cta')
          : id === 'modules' && r.print
            ? action('paste', 'Place ' + r.print.name + ' pod', 'cta')
            : id === 'cloud'
              ? action('autosell', r.autosell ? 'Stop automatic sales' : 'Enable automatic sales', 'cta')
              : action('returnFloor', 'Back to the floor', 'cta');
    return (
      '<div class="researchMap"><div class="blueprint"><div class="row labTitle"><div><span class="serial">Engineering · ' +
      r.unlocked.length +
      ' / 10</span><h2>Research tree</h2></div>' +
      chip(r.chips) +
      '</div>' +
      lanes
        .map(
          (lane, i) =>
            '<div class="lane lane' +
            i +
            '"><h3>' +
            titles[i] +
            '</h3><div class="lineup">' +
            lane.map(node).join('<i class="traceLine"></i>') +
            '</div></div>',
        )
        .join('') +
      '<div class="finalTech">' +
      node('cloud') +
      '<span>Registry + Modules + Heat recovery</span></div>' +
      '<div class="legend"><span>' +
      icon('chip') +
      ' +2 per job</span><span>+1 per branch milestone</span></div></div>' +
      '<div class="schematic"><div class="row"><span class="serial">' +
      (known
        ? 'Unlocked'
        : state.ready
          ? 'Ready to research'
          : 'Locked · ' + t.cost + ' chip' + (t.cost === 1 ? '' : 's')) +
      '</span><button class="cross" data-action="close" aria-label="Close research">' +
      icon('close') +
      '</button></div>' +
      '<div class="heroArt">' +
      art(id) +
      '</div><h2>' +
      t.name +
      '</h2><p>' +
      t.desc +
      '</p>' +
      (part
        ? '<div class="partSpec">' +
          icon('coin') +
          part.cost +
          ' cr ' +
          icon('power') +
          part.watts +
          ' kW ' +
          (part.ports ? icon('patch') + part.ports + ' ports' : '') +
          '</div>'
        : '') +
      (id === 'cloud' && known
        ? '<div class="meter"><div class="row"><span>Edge jobs · Rows E and F</span><b>' +
          Math.min(100, r.edgeJobs) +
          ' / 100</b></div><i style="width:' +
          Math.min(100, r.edgeJobs) +
          '%"></i></div>'
        : '') +
      (child
        ? '<button class="leads" data-tech="' +
          child +
          '">Opens ' +
          tree[child].name +
          icon('next') +
          '</button>'
        : '') +
      (!known && req && !state.missing.length
        ? '<div class="meter"><div class="row"><span>' +
          req[2] +
          '</span><b>' +
          Math.min(req[0], req[1]) +
          ' / ' +
          req[1] +
          '</b></div><i style="width:' +
          Math.min(100, (req[0] / req[1]) * 100) +
          '%"></i></div>'
        : '') +
      '<div class="labActions">' +
      btn +
      (!known && !state.ready && state.gate && state.missing.length === 0
        ? action('returnFloor', 'Continue building')
        : '') +
      (w.has('capture') ? stock(r) : '') +
      (r.releases ? action('ship', 'Ship ' + r.releases + ' for ' + 60 * r.releases + ' credits') : '') +
      '</div></div></div>'
    );
  }
  return { board, next, strip, prize, chip, available, hint };
}
