'use strict';
function SiteUI(icon, src) {
  const S = Site,
    G = S.X.G;
  const names = [
    'Watch',
    'Storage',
    'Network',
    'Plant',
    'Recovery',
    'Capacity',
    'Gateway',
    'Changes',
    'Repairs',
    'Impact',
    'Sites',
    'Failover',
    'Global',
  ];
  const goals = [
    'Maintain a rack without interrupting service.',
    'Protect shared data during a drive failure.',
    'Route around a failed carrier.',
    'Keep power and cooling online during an outage.',
    'Survive a zone failure or recover deleted data.',
    'Balance row power and handle a sudden increase in demand.',
    'Keep the site reachable when a router fails.',
    'Limit the impact of a broken deployment.',
    'Repair hardware or isolate a cooling leak.',
    'Stay online during a water restriction.',
    'Lease a second data center and serve its local customers.',
    'Keep a replica ready for a regional outage.',
    'Distribute requests across three data centers.',
  ];
  function monitor(w, tab, result) {
    const c = S.plan(w),
      r = w.s.site,
      m = S.metrics(w),
      a = w.stats();
    const shared = S.shared(c);
    const item = (k, v) => `<div><span>${k}</span><b>${v}</b></div>`;
    const age = r?.backup ? Math.floor((w.s.time - r.backup.t) / 20) + 's ago' : 'None';
    const x = r?.systems || S.X.fresh();
    const g = result?.systems?.geo || x.geo || G.fresh();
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
      [
        ['Peak row', Math.max(...S.X.load(w)) + ' kW'],
        ['Circuit', S.X.rowLimit(c) ? c.circuit + ' kW' : 'Off'],
        ['Site draw', w.watts + ' / ' + w.capacity + ' kW'],
      ],
      [
        ['Live uplinks', w.adjacent(w.ingress).filter((l) => !w.disabled(l)).length],
        ['Transfer', { single: 'None', cold: '1.6 s', hot: '150 ms' }[c.gateway]],
        ['Blocked', x.gatewayDrops],
      ],
      [
        ['Failed requests', x.badBuild],
        ['Rollback', x.rollbackMs === null ? '—' : x.rollbackMs + ' ms'],
        ['On time', a.score.toFixed(1) + '%'],
      ],
      [
        ['Crew arrival', c.crew === 'local' ? '150 ms' : '2.75 s'],
        ['Parts', c.parts === 'stock' ? '150 ms' : '2.25 s'],
        [
          'Repair time',
          ((c.crew === 'local' ? 0.15 : 2.75) + (c.parts === 'stock' ? 0.15 : 2.25)).toFixed(2) + ' s',
        ],
      ],
      [
        ['Facility', m.demand.toFixed(1) + ' kW'],
        ['Water', m.water.toFixed(1) + ' L/kWh'],
        ['CO₂e', m.carbon + ' g/kWh'],
        ['PUE', m.pue.toFixed(2)],
      ],
      [
        ['Data centers', 1 + G.leases(c).length],
        ['Remote power', m.remote.kw + ' kW'],
        ['Remote fees', m.remote.rent + ' cr'],
      ],
      [
        ['Primary', G.codes[g.leader]],
        ['Replica lag', c.mirror === 'off' ? 'Off' : g.version - g.copied + ' writes'],
        ['Recovery', g.rto === null ? '—' : g.rto + ' ms'],
      ],
      [
        ['Routed', g.sent.reduce((a, b) => a + b, 0)],
        ['Cross-region', g.cross],
        ['Max remote wait', Math.max(...g.peak) + ' ms'],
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
      <div class="row"><small>${series.length ? 'Last ' + series.length + 's' : 'New order'}</small><small>– – 1s target</small></div>
      <div class="meterRows">${panels[tab].map(([k, v]) => item(k, v)).join('')}</div>
      <div class="assetStrip">${tiles}</div>
      </section>`;
  }
  function rowMap(w, c, pick, locked) {
    const limit = S.X.rowLimit(c);
    return (
      '<div class="rowMap">' +
      S.X.load(w)
        .map((kw, y) => {
          const row = String.fromCharCode(65 + y);
          const tiles = Array.from({ length: 7 }, (_, x) => {
            const n = w.at(x, y);
            const disabled = locked || n === w.ingress || (!n && !pick);
            const temp = n?.temp ? Math.round(n.temp) + '°' : '';
            const title = n ? n.name + ' · ' + w.draw(n) + ' kW ' + temp : 'Move to ' + row + (x + 1);
            return `<button data-sitecell="${x},${y}" aria-label="${title}" title="${title}" ${disabled ? 'disabled' : ''} aria-pressed="${!!n && pick === n.uid}" class="${n ? (w.disabled(n) ? 'down' : 'occupied') : 'emptySlot'}">${n ? `<img alt="" src="${src(n.type)}"><small>${['cpu', 'gpu', 'cache'].includes(n.type) ? temp : n.name}</small>` : pick ? '＋' : ''}</button>`;
          }).join('');
          return `<section class="${limit && kw > limit ? 'over' : ''}"><div class="row"><b>Row ${row}</b><i><span style="width:${Math.min(100, (kw / (limit || 20)) * 100)}%"></span></i><b>${kw}${limit ? ' / ' + limit : ''} kW</b></div><div class="bays">${tiles}</div></section>`;
        })
        .join('') +
      '</div>'
    );
  }
  function geography(w, c, result) {
    const sites = G.leases(c);
    const g = result?.systems?.geo || w.s.site?.systems?.geo;
    const down = w.s.site?.fault?.id === 'blackout';
    const on = (i) => (i ? sites.includes(i) : !down);
    const pts = [
      [93, 69],
      [228, 51],
      [359, 98],
    ];
    const pins = pts
      .map(([x, y], i) => {
        const color = on(i)
          ? g?.leader === i || (!g && i === 0)
            ? '#ffd377'
            : '#6bffce'
          : i
            ? '#92a9bb'
            : '#ff937a';
        return `<g transform="translate(${x} ${y})" fill="${color}"><circle r="10" opacity=".22"/><circle r="5" stroke="#102838" stroke-width="2"/><text y="${i === 2 ? -15 : 23}" font-size="13" font-weight="800" text-anchor="middle">${G.codes[i]}</text></g>`;
      })
      .join('');
    const rows = G.cities
      .map((name, i) => {
        const n = g?.ok[i] || 0;
        const pool = G.pool(c, i);
        const capacity = i ? pool[0] + ' / ' + pool[1] : 'Hall';
        return `<div class="geoRow"><strong>${name}</strong><span>${!on(i) ? 'Offline' : capacity}</span><span>${g && g.sent[i] ? n + '/' + g.sent[i] : '—'}</span><span>${n ? Math.round(g.ms[i] / n) + ' ms' : '—'}</span></div>`;
      })
      .join('');
    return `<section class="geoMap">
     <svg viewBox="0 0 450 140" role="img" aria-label="Virginia, Frankfurt and Singapore data centers">
      <defs><pattern id="geoDots" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r="1.65" fill="#386076"/></pattern></defs>
      <path fill="url(#geoDots)" d="M10 35L40 18L87 23L105 15L152 29L125 45L139 50L90 76L81 94L55 74L43 48L20 52Z M92 95L113 89L147 107L126 129L120 139L106 128L108 115Z M146 8L193 11L166 40L153 33Z M191 62L215 45L220 27L240 15L265 30L350 12L391 20L443 40L413 50L405 74L372 71L363 91L376 104L345 93L324 70L312 96L284 64L265 77L235 57L212 68Z M207 66L248 64L266 88L245 125L233 135L215 98L193 89Z M367 118L395 103L419 119L403 136L370 134Z"/>
      <g fill="none" stroke-width="1.8" stroke-linecap="round">${[1, 2].map((i) => `<path d="${i === 1 ? 'M93 69 Q149 -6 228 51' : 'M93 69 Q226 -40 359 98'}" stroke="${on(i) && !down ? '#76dabd' : '#688396'}" stroke-dasharray="${on(i) && !down ? 'none' : '4 6'}"/>`).join('')}
      ${sites.length === 2 ? '<path d="M228 51 Q302 24 359 98" stroke="#77c3ff" stroke-dasharray="4 4"/>' : ''}</g>${pins}
     </svg>
     <div class="geoRow"><span>Site</span><span>Web / AI /s</span><span>On time</span><span>Mean</span></div>${rows}
     </section>`;
  }
  function render(w, tab, result, pick) {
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
    const available = Object.keys(S.cases)
      .filter((id) => S.cases[id][0] <= level)
      .sort((a, b) => S.cases[a][0] - S.cases[b][0]);
    const ids = available.filter((id) => S.cases[id][0] === tab + 1);
    const event = c.event === 'none' ? 'No outage' : S.cases[c.event][1];
    const heading = (text) => `<h3>${text}</h3>`;
    const note = (text) => `<p>${text}</p>`;
    const groups = (key, entries) => devices.map((n) => field(key, n.name, entries, n)).join('');
    const next =
      level < 6
        ? 'Finish an order, win a client or pass a new exercise.'
        : level < names.length
          ? 'Pass an exercise in ' + names[level - 1] + ' to unlock ' + S.chapters[level] + '.'
          : 'All systems unlocked';
    let content = '';
    if (tab >= level) {
      content =
        heading(S.chapters[tab] + ' unlocks at level ' + (tab + 1)) +
        note(goals[tab]) +
        note(next) +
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
          'Win every client and meet the scheduled incident target for +30% base pay. Rehearse to see the net payout.',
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
    } else if (tab === 4) {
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
    } else if (tab === 5) {
      content =
        heading('Row power and cooling') +
        field('circuit', 'Per row', { off: 'Off', 10: '10 kW', 20: '20 kW' }) +
        field('aisles', 'Aisles', { open: 'Open', sealed: 'Sealed' }) +
        note(
          locked
            ? 'Rack labels show temperatures.'
            : pick
              ? 'Choose an empty bay for ' + w.by(pick).name + '. Fiber stays connected.'
              : 'Select equipment and then an empty bay to move it. Rack labels show temperatures.',
        ) +
        rowMap(w, c, pick, locked) +
        note(
          'Excess draw slows the entire row. Sealed aisles prevent recirculation and cool racks by 7°C. The gateway and utility equipment draw power upstream.',
        ) +
        note('Plan for 12 requests/s. Check the gateway fiber, switch and rack speeds in Inspect.');
    } else if (tab === 6) {
      const links = w.adjacent(w.ingress);
      content =
        heading('Gateway failover') +
        field('gateway', 'Standby', { single: 'None', cold: 'Cold', hot: 'Hot' }) +
        note(
          'Cold standby takes 1.6s and draws 1 kW. Hot standby mirrors state for a 150 ms takeover at 2 kW.',
        ) +
        heading('Physical uplinks') +
        links
          .map((l, i) =>
            note(
              (i ? 'Backup' : 'Primary') +
                ' · Gateway → ' +
                w.by(l.a === 1 ? l.b : l.a).name +
                ' · ' +
                w.rate(l) +
                '/s',
            ),
          )
          .join('') +
        note(
          'Patch the gateway to a second switch. Connect that switch to both services or back to the first switch. A second carrier alone still shares the router.',
        ) +
        field('management', 'Management', { shared: 'In-band', separate: 'Out-of-band' }) +
        note(
          'A separate control network uses 1 kW. It lets you promote a cold standby early and speeds up software rollbacks.',
        );
    } else if (tab === 7) {
      const clients = active?.clients.filter((o) => o.kind !== 'batch') || [];
      content =
        heading('Software deployment') +
        field('rollout', 'Exposure', { all: 'All traffic', canary: '10% canary' }) +
        note(
          'A canary sends one in ten origin requests to the new build for 2s. It then expands to all traffic. CDN hits bypass the deployment.',
        ) +
        field('rollback', 'Rollback', { manual: 'Manual', auto: 'Automatic' }) +
        note(
          'Automatic rollback starts at the first error. Recovery takes ' +
            (c.management === 'separate' ? '200 ms' : '1.2s') +
            '. For manual control during contracts, set Watch to pause on incident.',
        ) +
        heading('Error budget') +
        (clients.length
          ? clients
              .map((o) => {
                const limit = o.total - Math.ceil((o.total * o.sla) / 100);
                return note(
                  o.name +
                    ' · ' +
                    (limit - (o.done - o.good)) +
                    ' of ' +
                    limit +
                    ' misses left at ' +
                    o.sla +
                    '% on time.',
                );
              })
              .join('')
          : note(
              'In the six-second exercise, you can miss up to 2 of 24 web requests and 1 of 12 AI requests. Live contracts use each client’s target.',
            ));
    } else if (tab === 8) {
      content =
        heading('Hardware repair') +
        field('crew', 'Technicians', { call: 'On call', local: 'On site' }) +
        field('parts', 'Spare parts', { order: 'Order', stock: 'In stock' }) +
        note(
          'Repair time includes crew arrival and parts delivery. Local staff cost 12 cr per shift and spares cost 8 cr. Keep another rack online to cover longer repairs.',
        ) +
        heading('Leak protection') +
        field('leak', 'Isolation', { manual: 'Manual', sensor: 'Sensor', valve: 'Auto valve' }) +
        note(
          'The affected row loses power after 250 ms. A valve closes in 100 ms. A sensor dispatches a crew in ' +
            (c.crew === 'local' ? '450 ms' : '1.6s') +
            '. Without detection, routine inspection takes 5s. You can intervene through Watch.',
        );
    } else if (tab === 9) {
      content =
        heading('Cooling water') +
        field('rejection', 'Heat rejection', { standard: 'Base', wet: 'Wet', hybrid: 'Hybrid', dry: 'Dry' }) +
        note(
          'Wet cooling cuts energy use but needs 1.6 L per IT kWh. Water loss limits racks to 25% speed. Hybrid uses half the water and runs at 90% speed during restrictions. Dry uses 2 kW and raises rack temperatures by 5°C.',
        ) +
        heading('Electricity supply') +
        field('energy', 'Power mix', { grid: 'Grid', green: 'Low carbon' }) +
        note('Low-carbon power costs more and reduces emissions from 420 to 60 g CO₂e per kWh.') +
        heading('Projected 50-second shift') +
        note(
          ((m.demand + m.remote.kw) / 72).toFixed(3) +
            ' kWh · ' +
            Math.round((m.it * m.water * 1000) / 72) +
            ' mL water · ' +
            (((m.demand + m.remote.kw) * m.carbon) / 72).toFixed(1) +
            ' g CO₂e at current load.',
        );
    } else {
      const sites = G.leases(c),
        first = G.cities[sites[0]] || 'No replica';
      const share = field('share', 'Remote share', { 0: '0%', 25: '25%', 50: '50%', 75: '75%' });
      const sizes = { off: 'Off', small: 'S', medium: 'M', large: 'L' };
      content = heading(S.chapters[tab]) + geography(w, c, result);
      if (tab === 10) {
        content +=
          note(
            'Virginia uses your hall. Lease remote capacity for contracts and regional exercises. Each site has separate power, web and AI queues.',
          ) +
          field('frankfurt', 'Frankfurt', sizes) +
          field('singapore', 'Singapore', sizes) +
          note('S · 3 web / 1 AI per second, 10 cr. M · 6 / 3, 20 cr. L · 12 / 6, 34 cr. Energy is extra.') +
          (c.gslb === 'weighted'
            ? share +
              note(
                'Split this share equally between remote sites. The regional launch sends its extra traffic directly to ' +
                  (sites.length ? first : 'the first leased site') +
                  '.',
              )
            : note('Global routing controls the traffic split.'));
      } else if (tab === 11) {
        content +=
          (sites.length === 2
            ? field('preferred', 'Recovery site', { 1: 'Frankfurt', 2: 'Singapore' })
            : heading('Recovery site · ' + first)) +
          field('mirror', 'Write log', { off: 'Off', async: 'Async', sync: 'Sync' }) +
          note(
            'Async copies writes 1s later. Sync waits for a remote acknowledgment before replying. This adds 100 ms to Virginia–Frankfurt writes or 250 ms to Virginia–Singapore.',
          ) +
          field('promote', 'Promotion', { manual: 'Manual', slow: '1.3s', fast: '200 ms' }) +
          note(
            'During a live blackout, use Watch to promote a manual replica. Nearest and adaptive routing can use both surviving sites after promotion. Virginia resumes service after catching up.',
          );
      } else {
        content +=
          field('gslb', 'Routing', { weighted: 'Fixed', nearest: 'Nearest', adaptive: 'Adaptive' }) +
          (c.gslb === 'weighted' ? share : '') +
          note(
            'Fixed sends a set share abroad. Nearest minimizes network time. Adaptive weighs network time and queue delays, so busy sites can spill traffic to a neighbor.',
          ) +
          note(
            'Regular demand is 60% Virginia, 20% Frankfurt and 20% Singapore. Round trips take 100 ms between Virginia and Frankfurt, 250 ms from Virginia to Singapore and 150 ms between the remote sites.',
          );
      }
      if (!sites.length && tab > 10)
        content += '<button class="siteGo" data-sitetab="10">Lease a data center</button>';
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
        ${result.scores ? `<p>Web ${result.scores[0]}% · AI ${result.scores[1]}% · P95 ${result.p95} ms</p>${S.X.cases[id] ? note(S.X.report(id, result.systems)) : ''}<p>${result.drops} transit drops · ${result.peak} peak I/O queue · ${result.deficient * 50} ms short of power · ${result.lost} writes lost${result.recovered ? ' · Restored in ' + result.recovered * 50 + ' ms' : ''}</p>` : ''}</div>`
            : ''
        }</div>`;
      })
      .join('');
    const danger = S.issue(w);
    const response =
      S.X.action(c, r?.fault) ||
      (fault === 'loss' && r.missing && !r.restoreAt && r.backup
        ? ['restore', 'Restore snapshot']
        : fault === 'grid' && c.generator === 'standby' && !r.fault.forced && w.s.time - r.fault.start < 20
          ? ['start', 'Transfer now']
          : fault === 'carrier' && c.carriers === 'dual' && !r.fault.forced
            ? ['switch', 'Move to B']
            : null);
    return `<div class="row"><h2>Operations center</h2><button class="cross" data-action="close" aria-label="Close">${icon('close')}</button></div>
      <nav aria-label="Site systems">${names
        .slice(0, 10)
        .map(
          (name, i) =>
            `<button aria-pressed="${tab === i}" data-sitetab="${i}">${i >= level ? icon('lock') : ''}${name}</button>`,
        )
        .join('')}</nav>
      ${
        level >= 10
          ? `<nav class="regionalTabs" aria-label="Global operations">${names
              .slice(10)
              .map(
                (name, i) =>
                  `<button aria-pressed="${tab === i + 10}" data-sitetab="${i + 10}">${i + 10 >= level ? icon('lock') : ''}${name}</button>`,
              )
              .join('')}</nav>`
          : ''
      }
      ${danger ? `<div class="siteAlert">${icon('warn')}<strong>${danger}</strong>${response ? `<button class="siteGo" data-react="${response[0]}">${response[1]}</button>` : ''}</div>` : ''}
      ${r?.fault?.forced && ['grid', 'carrier'].includes(fault) ? '<p>Manual transfer complete. Service is running on the backup.</p>' : ''}
      ${r?.restoreAt ? '<p>Restore in progress. Resume the hall to finish.</p>' : ''}
      <div class="siteGrid"><aside>
       ${monitor(w, Math.min(tab, level - 1), result)}
       <div class="siteLevel"><b>Level ${level} of ${names.length}</b>
       <div>${names.map((_, i) => `<i class="${i < level ? 'lit' : ''}"></i>`).join('')}</div></div>
       ${note((w.s.qualifications?.length || 0) + ' / ' + Object.keys(S.cases).length + ' exercises passed · ' + next)}
       ${note(S.managed(w) ? 'Estimated operating cost · ' + Math.ceil(m.cost) + ' cr per shift, including ' + m.rent + ' cr in leases. ' + event + (c.event === 'none' ? '' : ' · Cue ' + c.cue) : 'Changing site settings activates operating costs for contracts. Exercises and campaign play are free.')}
       ${locked ? note('Shift in progress. Design settings are locked until settlement.') : ''}
      </aside>
      <section class="siteControls">${content}${exercise}
      ${ids.length && !locked ? note('Exercises start at 4 web and 2 AI requests/s on a copy of the hall. After 3s warmup, keep both at 90% on time through a 6s outage with at most 0.5s of power loss. Each first pass earns a chip.') : ''}</section></div>
      <footer>${S.managed(w) && !locked ? '<button data-react="release">Release site services</button>' : '<span></span>'}
      <button data-action="contracts">Contracts</button><button class="siteGo" data-action="close">${locked ? 'Resume shift' : 'Back to hall'}</button></footer>`;
  }
  return { render };
}
