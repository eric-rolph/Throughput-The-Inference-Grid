'use strict';

function TrafficUI(icon, src) {
  const { fabric, privateSwitch, role, member, policy, tiered, paths, candidates, available, audit } =
    Traffic;
  const tabs = {
    web: 'Web',
    ai: 'Inference',
    batch: 'Render',
    fabric: 'Fabric',
    edge: 'Edge',
    tests: 'Trials',
  };
  const modes = { least: 'Least delay', round: 'Round robin', primary: 'Primary' };
  const roles = { active: 'Active', standby: 'Standby', exclude: 'Out' };
  const gear = (n) => `<img src="${src(n.type)}" alt="">`;
  function select(n, key, selected, values) {
    return `<div class="policy" role="group" aria-label="${n.name} ${key}">${Object.entries(values)
      .map(
        ([k, v]) =>
          `<button data-setting="${key}" data-target="${n.uid}" data-value="${k}" aria-pressed="${selected === k}">${v}</button>`,
      )
      .join('')}</div>`;
  }
  function route(w, service) {
    const { path, failures, denied } = audit(w, service);
    if (denied)
      return `<div class="noRoute">${icon('warn')} Firewall denies this service. <button data-pool="edge">Review Edge ${icon('next')}</button></div>`;
    if (!path) {
      const api = service === 'ai' && tiered(w);
      const missing = api && !available(paths(w, w.ingress, 'api'), 'api').length;
      return `<div class="noRoute">${icon('warn')}<span><b>No route for ${tabs[service]}</b><small>${
        missing
          ? 'Connect an API web rack to a shared switch and include it in the API pool.'
          : api
            ? 'Patch a web rack and an AI worker to the same fabric. Check both pools below.'
            : 'Include an online worker and patch it to a shared switch. Private switches block direct traffic.'
      }</small></span></div>`;
    }
    const track = path
      .map((uid) => {
        const n = w.by(uid);
        const wire = n.type === 'fiber';
        const label = wire ? Number(w.rate(n).toFixed(1)) + '/s' : n.name;
        return `<button data-focus="${uid}" aria-label="Inspect ${w.label(n)}" class="${wire ? 'trunk' : 'hop'} ${failures.includes(uid) ? 'critical' : ''}">
        ${wire ? '' : gear(n)}<span>${label}</span></button>`;
      })
      .join('');
    return `<div class="flow">${track}</div><p class="weak">${
      failures.length
        ? 'Single points of failure · ' + failures.map((uid) => w.label(w.by(uid))).join(', ')
        : 'A route survives each single link or device failure after the gateway.'
    }</p>`;
  }
  function pool(w, service, label) {
    const members = w.nodes.filter((n) => member(n, service));
    const list = service === 'api' ? Traffic.frontEnds(w) : candidates(w, service, true);
    const online = available(list, service);
    if (service === 'web') {
      for (const e of available(candidates(w, 'web', false), 'web'))
        if (!online.some((item) => item.n === e.n)) online.push(e);
    }
    return (
      `<h3>${label}<small>${online.length} ready / ${members.length}</small></h3>` +
      (members
        .map((n) => {
          const state = w.disabled(n)
            ? 'Offline'
            : n.mode === 'drain'
              ? 'Draining'
              : role(n, service) === 'exclude'
                ? 'Excluded'
                : !list.some((e) => e.n === n)
                  ? 'No route'
                  : !online.some((e) => e.n === n)
                    ? 'Reserve'
                    : role(n, service) === 'standby'
                      ? 'Failover'
                      : n.type === 'cache' && service === 'web'
                        ? 'Repeats'
                        : 'Serving';
          return `<div class="member"><button data-focus="${n.uid}">${gear(n)}<span>${n.name}
          <small class="${['Offline', 'No route'].includes(state) ? 'bad' : ''}">${state} · ${Number(w.rate(n).toFixed(1))}/s · Q${n.queue.length}</small></span></button>
          ${select(n, service, role(n, service), roles)}</div>`;
        })
        .join('') || '<p>Install a compatible rack and patch it to the network.</p>')
    );
  }
  function servicePage(w, service) {
    const api = service === 'ai' && tiered(w);
    return `<section class="map"><div class="row"><b>${tabs[service]} VIP</b><small>Next ${service === 'web' ? 'uncached ' : ''}request · Tap a hop</small></div>
      ${route(w, service)}</section>
      ${
        service === 'ai'
          ? `<div class="inferencePath"><h3>Inference path</h3>
        ${select(w.ingress, 'tier', api ? 'api' : 'direct', { direct: 'Direct', api: 'Via web API' })}</div>
        <p>${api ? 'Every AI job uses a web rack, then a worker. Both stages consume capacity. Use Fabric to isolate workers.' : 'Send inference straight to a worker, or add a web API tier for private back ends.'}</p>`
          : ''
      }
      <h3>Dispatch policy</h3>
      ${select(w.ingress, service, policy(w, service), { inherit: 'Gateway', ...modes })}
      <p>Gateway follows GW-01 (${modes[w.s.dispatch]}). ${service === 'batch' ? 'Renders use GPUs directly, even with an API tier.' : service === 'web' ? 'Caches take repeat requests only.' : 'Inference and render jobs can use separate pools.'}</p>
      ${api ? pool(w, 'api', 'API web racks') : ''}
      ${pool(w, service, service === 'web' ? 'Web pool' : service === 'ai' ? 'AI worker pool' : 'Render pool')}
      <p>Standby takes over when no active member has a working path. Out removes a rack from this pool only. In-flight jobs keep their route.</p>`;
  }
  function fabricPage(w) {
    return `<section class="map"><b>Private back end</b><div class="example">${[
      'edge',
      'switch',
      'cpu',
      'switch',
      'gpu',
    ]
      .map(
        (type, i) => `<span>${gear({ type })}${['Gateway', 'Shared', 'API', 'Private', 'Worker'][i]}</span>`,
      )
      .join('')}</div>
      <p>Give a web rack two links. One faces the gateway. The other reaches the AI worker through a private switch.</p></section>
      <h3>Switch access</h3><p>Shared switches pass all traffic. Private switches carry internal traffic only. Direct web, inference and render jobs cannot enter them.</p>
      ${w.nodes
        .filter(fabric)
        .map(
          (
            n,
          ) => `<div class="member"><button data-focus="${n.uid}">${gear(n)}<span>${n.name}<small>${w.adjacent(n).length} / ${w.ports(n)} ports · ${Number(w.rate(n).toFixed(1))}/s</small></span></button>
        ${select(n, 'zone', privateSwitch(n) ? 'private' : 'shared', { shared: 'Shared', private: 'Private' })}</div>`,
        )
        .join('')}
      <p>Remove any direct shared links to the worker for full isolation. Auto patch leaves private switches and their attached racks to you.</p>
      <button class="jump" data-pool="ai">Inference path · ${tiered(w) ? 'Via web API' : 'Direct'} ${icon('next')}</button>`;
  }
  function edgePage(w) {
    const p = Edge.settings(w),
      r = Edge.stats(w);
    const ttl = Math.max(0, Math.ceil((r.expires - w.s.time) / 20));
    const live = p.feed === 'public';
    const room = w.s.cash + Edge.plans[p.cdn].cost;
    function buttons(key, label, values) {
      return `<div class="policy" role="group" aria-label="${label}">${Object.entries(values)
        .map(
          ([value, title]) =>
            `<button data-perimeter="${key}" data-value="${value}" aria-pressed="${p[key] === value}" ${key === 'cdn' && Edge.plans[value].cost > room ? 'disabled' : ''}>${title}</button>`,
        )
        .join('')}</div>`;
    }
    const stage = (glyph, title, value) => `<div>${icon(glyph)}<b>${title}</b><small>${value}</small></div>`;
    const fields = ['web', 'ai', 'batch']
      .map(
        (k) =>
          `<div class="ruleRow"><strong>${tabs[k]}</strong>${buttons(k, tabs[k] + ' firewall', { open: 'Open', inspect: 'Inspect', deny: 'Deny' })}</div>`,
      )
      .join('');
    const alert = Edge.issue(w, w.s.career.active?.clients.map((c) => c.kind) ?? ['web', 'ai']);
    const count = r.denied + r.overload;
    return `<section class="map entrance">
      <div class="row"><b>Edge traffic</b><small>${w.s.career.active ? 'This shift' : w.s.surge ? 'This wave' : 'This order'} · ${w.s.cash} cr available</small></div>
      <div class="edgePath">
        ${stage('globe', live ? 'Public' : 'Standard', r.noise + ' unwanted')}
        ${stage('shield', 'Firewall', r.blocked + ' blocked')}
        ${stage('cloud', 'CDN', r.hits + ' hits')}
        ${stage('routes', 'To hall', r.origin + ' requests')}
      </div>
      <p class="weak">${r.inspected} inspected · ${r.denied} denied · ${r.overload} over limit · ${r.repeats ? Math.round((100 * r.hits) / r.repeats) + '% of repeats served by CDN' : 'No CDN lookups yet'}</p>
      ${alert ? `<p class="edgeAlert">${icon('warn')} ${alert}</p>` : count ? '<p>Past drops stay in this report until the next workload.</p>' : ''}
    </section>
    <h3>Firewall <small>${Edge.capacity(w)}/s shared · ${Edge.inspecting(p) ? '+1 kW' : 'Idle'}</small></h3>
    ${fields}
    <p>Open passes everything. Inspect blocks unwanted traffic and uses 1 kW total. Excess requests drop at the limit. Upgrade GW-01 to raise it. Deny blocks everyone.</p>
    <h3>Content delivery network <small>${p.cdn === 'off' ? 'Off' : ttl ? 'Warm · ' + ttl + 's' : 'Cold'}</small></h3>
    ${buttons('cdn', 'CDN capacity', { off: 'Off', metro: '6/s · 90 cr', global: '16/s · 220 cr' })}
    <div class="cacheInfo"><p>The first successful repeat primes the CDN for 12s. Hits take 50 ms. Misses and overflow go to the hall. Switching plans refunds the old price and clears the cache.</p>
    <button data-perimeter="purge" ${!ttl ? 'disabled' : ''}>Purge</button></div>
    ${
      !w.s.surge
        ? `<div class="ruleRow exposure"><strong>Traffic</strong>${w.s.career.active || !w.s.wins.length ? `<b>${live ? 'Public' : 'Standard'}</b>` : buttons('feed', 'Incoming traffic', { normal: 'Standard', public: 'Public' })}</div>
    <p>${w.s.career.active ? 'Locked during a shift. ' : !w.s.wins.length ? 'Unlock after First light. ' : ''}Public adds 4 unwanted web and 2 unwanted AI requests per second. Block at least 95% and win every signed client for +15% base pay. Include Web or Inference.</p>
    <button class="jump" data-pool="tests">Try Public launch on a copy of your hall ${icon('next')}</button>`
        : ''
    }`;
  }

  function trials(w, report) {
    const allowed = !w.s.surge && !w.s.career.active && w.s.wins.length;
    return `<section class="map"><b>Architecture trials</b><p>Test a copy of this hall. Standard trials use 4 web and 2 AI requests per second. After 3s of warmup, keep both services at 97% on time for the final 5s with enough power. Each first pass earns one chip.</p></section>
      ${!allowed ? '<p>Run trials in the campaign between shifts after First light.</p>' : ''}
      ${Object.entries(Traffic.challenges)
        .map(([id, [name, desc]]) => {
          const earned = w.s.certificates?.includes(id);
          const result = report?.id === id ? report.result : null;
          return `<section class="qualification"><div class="row"><b>${name} ${earned ? icon('check') : ''}</b>
          <button data-trial="${id}" ${allowed ? '' : 'disabled'}>${earned ? 'Retest' : 'Run test'}</button></div>
          <p>${desc}</p>${
            result
              ? `<div class="verdict ${result.pass ? 'passed' : ''}" role="status"><b>${result.message}</b>
          ${(result.results || []).map((r) => `<small>${r.fault ? r.fault + ' down' : 'Baseline'} · Web ${Math.floor(r.scores[0])}% · AI ${Math.floor(r.scores[1])}% · ${r.power ? 'Power shortfall' : r.p95 + ' ms'}${r.report ? ' · ' + r.report.blocked + '/48 blocked · ' + r.report.hits + ' CDN hits' : ''}</small>`).join('')}</div>`
              : ''
          }</section>`;
        })
        .join('')}`;
  }
  function render(w, tab, report) {
    return `<div class="row"><h2>Local traffic manager</h2><button data-action="close" class="cross" aria-label="Close">${icon('close')}</button></div>
      <nav aria-label="Services and architecture">${Object.entries(tabs)
        .map(([k, v]) => `<button data-pool="${k}" aria-pressed="${k === tab}">${v}</button>`)
        .join('')}</nav>
      ${tab === 'edge' ? edgePage(w) : tab === 'tests' ? trials(w, report) : tab === 'fabric' ? fabricPage(w) : servicePage(w, tab)}
      <footer>${tab === 'edge' ? '<button data-action="guide">How to play</button>' : `<button data-netreset ${Traffic.custom(w) ? '' : 'disabled'}>Reset LTM</button>`}<button class="cta" data-action="close">Back to hall</button></footer>`;
  }
  return { render };
}
