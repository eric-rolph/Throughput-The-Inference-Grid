'use strict';
function SiteUI(icon, src) {
  const S = Site;
  const names = ['Watch', 'Storage', 'Network', 'Plant', 'Recovery'];
  const goals = [
    'Maintain a rack without interrupting service.',
    'Protect shared data during a drive failure.',
    'Route around a failed carrier.',
    'Keep power and cooling online during an outage.',
    'Survive a zone failure or recover deleted data.',
  ];
  function monitor(w, tab) {
    const c = S.plan(w),
      r = w.s.site,
      m = S.metrics(w),
      a = w.stats();
    const shared = S.shared(c);
    const item = (k, v) => `<div><span>${k}</span><b>${v}</b></div>`;
    const age = r?.backup ? Math.floor((w.s.time - r.backup.t) / 20) + 's ago' : 'None';
    const panels = [
      [
        ['Web / AI per second', a.rate.map((n) => n.toFixed(1)).join(' / ')],
        ['On time', a.score.toFixed(1) + '%'],
        ['Power', w.watts + ' / ' + w.capacity + ' kW'],
      ],
      [
        ['Shared IOPS', S.iops(w)],
        ['Queued / peak', (r?.io.length || 0) + ' / ' + (r?.peak || 0)],
        ['Completed I/O', r?.operations || 0],
      ],
      [
        ['DNS lookups', r?.lookups || 0],
        ['Carrier A', r?.served[0] || 0],
        ['Carrier B', c.carriers === 'dual' ? r?.served[1] || 0 : 'Offline'],
        ['Transit drops', r?.netDrops || 0],
      ],
      [
        ['IT equipment', m.it + ' kW'],
        ['Total facility', m.demand.toFixed(1) + ' kW'],
        ['PUE', m.pue.toFixed(2)],
      ],
      [
        ['Volume', shared ? (r?.missing ? 'Unavailable' : (r?.version || 0) + ' writes') : 'Local'],
        [
          'Replica lag',
          c.replica === 'off' || !shared
            ? 'Offline'
            : Math.max(0, (r?.version || 0) - (r?.copy || 0)) + ' writes',
        ],
        ['Last snapshot', age],
      ],
    ];
    const series = w.s.history.slice(-30).map((v) => v[2]);
    const max = Math.max(1100, ...series);
    const points = series
      .map((v, i) => 4 + (i * 252) / Math.max(series.length - 1, 1) + ',' + (76 - (68 * v) / max))
      .join(' ');
    const line = 76 - 68000 / max;
    const tiles = S.nodes(w)
      .map(
        (n) =>
          `<span class="${w.disabled(n) ? 'down' : ''}"><img alt="" src="${src(n.type)}">${n.name}<small>${tab === 4 ? 'Zone ' + S.assigned(n) : tab === 3 ? 'Bus ' + (c.distribution === 'single' ? 'A' : c.distribution === 'dual' ? 'A+B' : S.bus(n)) : tab === 2 && ['relay', 'switch'].includes(n.type) ? n.vlan || 'trunk' : Math.round(n.load * 100) + '%'}</small></span>`,
      )
      .join('');
    return `<section class="telemetry">
      <div class="row"><strong>P95 latency</strong><b>${a.p95} ms</b></div>
      <svg viewBox="0 0 260 82" class="scope" role="img" aria-label="Recent P95 latency. Dashed line at one second.">
       <path d="M4 25H256M4 50H256M4 76H256M67 3V76M130 3V76M193 3V76" stroke="#385262" fill="none"/>
       <path d="M4 ${line}H256" stroke="#ffaf71" stroke-dasharray="4 4"/>
       <polyline points="${points || '4,76 256,76'}" fill="none" stroke="#63f3c7" stroke-width="2.5" stroke-linejoin="round"/>
      </svg>
      <div class="row"><small>Last ${series.length}s</small><small>– – 1s target</small></div>
      <div class="meterRows">${panels[tab].map(([k, v]) => item(k, v)).join('')}</div>
      <div class="assetStrip">${tiles}</div>
      </section>`;
  }
  function render(w, tab, result) {
    const level = S.tier(w),
      c = S.plan(w),
      r = w.s.site,
      active = w.s.career.active,
      locked = !!active;
    const m = S.metrics(w),
      devices = S.nodes(w),
      fault = r?.fault?.id;
    const disable = locked ? 'disabled' : '';
    function field(key, title, values, n = w.ingress) {
      const v = n === w.ingress ? c[key] : (n[key] ?? (key === 'vlan' ? 'trunk' : Object.keys(values)[0]));
      return `<div class="siteField"><strong>${title}</strong><div role="group" aria-label="${title}">${Object.entries(
        values,
      )
        .map(
          ([k, name]) =>
            `<button ${disable} data-sitekey="${key}" data-asset="${n.uid}" data-value="${k}" aria-pressed="${String(v) === k}">${name}</button>`,
        )
        .join('')}</div></div>`;
    }
    function select(key, title, values) {
      return `<label class="siteField"><strong>${title}</strong><select data-siteselect="${key}" ${disable}>${values.map(([k, name]) => `<option ${k === '' ? 'disabled' : ''} value="${k}"  ${String(k) === String(c[key] ?? '') ? 'selected' : ''}>${name}</option>`).join('')}</select></label>`;
    }
    const available = Object.keys(S.cases).filter((id) => S.cases[id][0] <= level);
    const ids = available.filter((id) => S.cases[id][0] === tab + 1);
    const event = c.event === 'none' ? 'No outage' : S.cases[c.event][1];
    const heading = (text) => `<h3>${text}</h3>`;
    const note = (text) => `<p>${text}</p>`;
    const groups = (key, entries) => devices.map((n) => field(key, n.name, entries, n)).join('');
    let content = '';
    if (tab >= level) {
      content =
        heading(S.chapters[tab] + ' unlocks at level ' + (tab + 1)) +
        note(goals[tab]) +
        note('Complete a work order, win a client or pass a new exercise for each level.') +
        `<button class="siteGo" data-sitetab="${level - 1}">Go to ${S.chapters[level - 1]} ${icon('next')}</button>`;
    } else if (tab === 0) {
      content =
        heading('Maintenance window') +
        select('target', 'Equipment', [['', 'Choose device'], ...devices.map((n) => [n.uid, n.name])]) +
        note('Add a replica or a second route, then test the equipment offline on a copy of this hall.') +
        heading('Next contract') +
        select('event', 'Incident', [['none', 'No outage'], ...available.map((id) => [id, S.cases[id][1]])]) +
        select(
          'cue',
          'Six-second cue',
          Array.from({ length: 8 }, (_, i) => [
            i + 1,
            'Cue ' + (i + 1) + ' · ' + 6 * i + '–' + (6 * i + 6) + 's',
          ]),
        ) +
        (c.event !== 'none' ? field('response', 'On incident', { live: 'Stay live', pause: 'Pause' }) : '') +
        note(
          'Win every client during a scheduled incident for +30% base pay. Rehearse to see the net payout.',
        ) +
        (c.event !== 'none' && S.eligible(w, c.event) && !locked ? note(S.eligible(w, c.event)) : '') +
        (r?.alerts.length
          ? heading('Incident log') +
            r.alerts
              .slice(0, 4)
              .map((e) => note(Math.floor((w.s.time - e.t) / 20) + 's ago · ' + e.msg))
              .join('')
          : '');
    } else if (tab === 1) {
      content =
        heading('Shared storage') +
        field('storage', 'Access', { local: 'Local', nas: 'NAS', san: 'SAN' }) +
        note(
          'NAS shares files at 40 raw IOPS. SAN delivers blocks at 120 IOPS with less delay. Local disks bypass the shared queue.',
        ) +
        field('raid', 'Array', { stripe: 'RAID 0', mirror: 'RAID 1', parity: 'RAID 5' }) +
        note(
          'Striping is fastest but fails with one drive. Mirroring retains 80% of raw throughput and parity retains 65%. A failed drive slows protected arrays further.',
        ) +
        note('Web uses 1 operation, inference 2 and rendering 4. Local cache and CDN hits skip the array.');
    } else if (tab === 2) {
      content =
        heading('Internet transit') +
        field('carriers', 'Carriers', { single: 'A only', dual: 'A + B' }) +
        field('policy', 'Routing', { dns: 'DNS', bgp: 'BGP', balance: 'BGP split' }) +
        field('ttl', 'DNS TTL', { 2: '2s', 8: '8s' }) +
        note(
          'A second carrier adds a backup route. Four DNS resolvers cache answers until their TTL expires. BGP switches in 200 ms. Split traffic to use both 24/s circuits.',
        ) +
        heading('Leaf and spine') +
        note(
          'Leaves connect racks. Spines connect leaves or the gateway. Use a trunk for all services, VLAN 10 for web and API, or VLAN 20 for workers and renders.',
        ) +
        devices
          .filter((n) => ['switch', 'relay'].includes(n.type))
          .map(
            (n) =>
              field('role', n.name, { plain: 'Flat', leaf: 'Leaf', spine: 'Spine' }, n) +
              field('vlan', 'VLAN', { trunk: 'Trunk', 10: '10', 20: '20' }, n),
          )
          .join('');
    } else if (tab === 3) {
      content =
        heading('Utility and cooling') +
        field('generator', 'Generator', { off: 'Off', standby: 'Standby', hot: 'Running' }) +
        note(
          'Backup delivers 32 kW. Standby starts in 1s. Running adds 1 kW and transfers immediately. Flywheels cover startup.',
        ) +
        field('coolant', 'Cooling', { air: 'Air', liquid: 'Liquid' }) +
        note(
          'Liquid cooling uses 2 kW and lowers rack targets by 24°C. PUE is total facility power divided by IT power. Lower is better.',
        ) +
        field('distribution', 'Distribution', { single: 'A only', split: 'Split', dual: 'Dual' }) +
        note('Split equipment between buses A and B or use dual feeds for automatic transfer at +1 kW.') +
        (c.distribution === 'split' ? groups('bus', { A: 'Bus A', B: 'Bus B' }) : '');
    } else {
      content =
        heading('Disaster recovery') +
        field('replica', 'Replica', { off: 'Off', async: 'Async', sync: 'Sync' }) +
        note(
          'Zone B receives a copy every second in async mode. Sync protects every write at the cost of an extra operation and 50 ms.',
        ) +
        field('backups', 'Snapshots', { off: 'Off', 5: '5s', 15: '15s' }) +
        field('restore', 'Recovery', { manual: 'Manual', auto: 'Auto' }) +
        note(
          'Replicas share deletions. Restore the last independent snapshot in 0.5s. More frequent snapshots reduce lost writes.',
        ) +
        `<button class="siteGo" data-react="snapshot" ${!S.iops(w) ? 'disabled' : ''}>Take snapshot</button>` +
        heading('Availability zones') +
        note(
          'Zone A hosts the primary array. Give B a complete switch and rack path to the gateway. Cooling in A also goes offline.',
        ) +
        groups('zone', { A: 'Zone A', B: 'Zone B' });
    }

    const exercise = ids
      .map((id) => {
        const [_, title, desc] = S.cases[id];
        const passed = w.s.qualifications?.includes(id);
        return `<div class="siteExercise"><div class="row"><strong>${passed ? icon('check') : ''}${title}</strong><button class="siteGo" data-exercise="${id}" ${disable}>${passed ? 'Retest' : 'Run exercise'}</button></div>
        ${note(desc)}
        ${
          result?.id === id
            ? `<div role="status" class="siteResult ${result.pass ? 'ok' : ''}"><b>${result.message}</b>
        ${result.scores ? `<p>Web ${result.scores[0]}% · AI ${result.scores[1]}% · P95 ${result.p95} ms</p><p>${result.drops} transit drops · ${result.peak} peak I/O queue · ${result.deficient * 50} ms short of power · ${result.lost} writes lost${result.recovered ? ' · Restored in ' + result.recovered * 50 + ' ms' : ''}</p>` : ''}</div>`
            : ''
        }</div>`;
      })
      .join('');
    const danger = S.issue(w);
    const response =
      fault === 'loss' && r.missing && !r.restoreAt && r.backup
        ? ['restore', 'Restore snapshot']
        : fault === 'grid' && c.generator === 'standby' && !r.fault.forced && w.s.time - r.fault.start < 20
          ? ['start', 'Transfer now']
          : fault === 'carrier' && c.carriers === 'dual' && !r.fault.forced
            ? ['switch', 'Move to B']
            : null;
    return `<div class="row"><h2>Operations center</h2><button class="cross" data-action="close" aria-label="Close">${icon('close')}</button></div>
      <nav aria-label="Site systems">${names.map((name, i) => `<button aria-pressed="${tab === i}" data-sitetab="${i}">${i >= level ? icon('lock') : ''}${name}</button>`).join('')}</nav>
      ${danger ? `<div class="siteAlert">${icon('warn')}<strong>${danger}</strong>${response ? `<button class="siteGo" data-react="${response[0]}">${response[1]}</button>` : ''}</div>` : ''}
      ${r?.fault?.forced ? '<p>Manual transfer complete. Service is running on the backup.</p>' : ''}
      ${r?.restoreAt ? '<p>Restore in progress. Resume the hall to finish.</p>' : ''}
      <div class="siteGrid"><aside>
       ${monitor(w, Math.min(tab, level - 1))}
       <div class="siteLevel"><b>Level ${level} of 5</b>
       <div>${names.map((_, i) => `<i class="${i < level ? 'lit' : ''}"></i>`).join('')}</div></div>
       ${note(level < 5 ? 'Next · ' + S.chapters[level] + '. Finish an order, win a client or pass a new exercise.' : (w.s.qualifications?.length || 0) + ' / 7 exercises passed · All systems unlocked')}
       ${note(S.managed(w) ? 'Estimated operating cost · ' + Math.ceil(m.cost) + ' cr per shift, including ' + m.rent + ' cr in leases. ' + event + (c.event === 'none' ? '' : ' · Cue ' + c.cue) : 'Changing site settings activates operating costs for contracts. Exercises and campaign play are free.')}
       ${locked ? note('Shift in progress. Design settings are locked until settlement.') : ''}
      </aside>
      <section class="siteControls">${content}${exercise}
      ${ids.length && !locked ? note('Exercises use a copy at 4 web and 2 AI requests/s. After 3s warmup, keep both at 90% on time through a 6s outage with at most 0.5s of power loss. Each first pass earns a chip.') : ''}</section></div>
      <footer>${S.managed(w) && !locked ? '<button data-react="release">Release site services</button>' : '<span></span>'}
      <button data-action="contracts">Contracts</button><button class="siteGo" data-action="close">${locked ? 'Resume shift' : 'Back to hall'}</button></footer>`;
  }
  return { render };
}
