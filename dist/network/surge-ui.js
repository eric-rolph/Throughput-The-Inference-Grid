'use strict';

function SurgeUI(icon, action, fmt) {
  const { today, waves, mods, forecast, phase, draft } = Surge;
  const ended = (r) => ['won', 'lost'].includes(r.state);
  const pending = (r) => r && !['live', 'build'].includes(r.state);
  const key = (r) => (r.day ? 'best.' + r.day : 'best.classic');
  const percent = (ok, n) => (n ? Math.floor((1000 * ok) / n) / 10 + '%' : '–');
  const route = (day, index) =>
    waves
      .map((wave, i) => {
        const p = forecast(day, i);
        return `<div class="${i === index ? 'current' : ''}">
      <b>${i + 1}</b><span>${p.name}</span><strong>${p.web}</strong><strong>${p.ai}</strong></div>`;
      })
      .join('');
  // Draw the city from a fixed roofline so the illuminated windows line up
  // at every viewport size. The lower edge blends into the wave panel.
  function city() {
    const towers = [
      43, 31, 50, 37, 58, 64, 49, 61, 90, 53, 76, 105, 62, 95, 120, 75, 98, 58, 49, 76, 105, 64, 88, 56,
    ];
    return `<svg class="skyline" viewBox="0 0 480 140" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="nightSky" x2="0" y2="1"><stop stop-color="#101f3b"/><stop offset=".6" stop-color="#744692"/><stop offset="1" stop-color="#ff916b"/></linearGradient>
        <pattern id="windows" width="8" height="16" patternUnits="userSpaceOnUse">
          <path stroke="#55d5ff" stroke-width="2" d="M1 4h3m-3 5h5"/><path stroke="#ffcd7d" stroke-width="2" d="M1 14h4"/>
        </pattern>
      </defs>
      <path fill="url(#nightSky)" d="M0 0h480v140H0z"/>
      <circle cx="345" cy="77" r="52" fill="#ffb580" opacity=".35"/><circle cx="345" cy="77" r="45" fill="#ffda94"/>
      ${towers.map((h, i) => `<path fill="#382e59" d="M${i * 20} 140v-${h}h19v${h}Z"/>`).join('')}
      ${towers
        .map(
          (h, i) => `<g transform="translate(${i * 21},${156 - h})">
        <path fill="#0f2137" d="M0 140V0h20v140"/><path fill="url(#windows)" opacity="${i % 3 ? 0.43 : 0.78}" d="M3 4h13v${h}H3z"/>
        ${i % 3 ? '' : '<path stroke="#11223b" stroke-width="2" d="M10 0v-15"/><circle cy="-15" cx="10" r="2" fill="#ff7757"/>'}</g>`,
        )
        .join('')}
      <path d="M0 112H208l9-11 9 22 16-59 9 45h32l10-12 9 12h178" stroke="#5cf7e1" stroke-width="2.5" fill="none"/>
    </svg>`;
  }
  const backdrop = city().replaceAll('nightSky', 'waveSky').replaceAll('windows', 'waveWindows');
  function intro(saved, active, read) {
    const day = today();
    const best = (date) => fmt(read(key({ day: date }), 0));
    const running = saved && !ended(saved);
    return `<div class="sky">${city()}<h2>Surge</h2></div>
      <p>Keep the city online for six waves. Each service must finish <b>90% of its requests within one second</b>. Take one upgrade after each win.</p>
      ${
        running
          ? action(
              active ? (pending(saved) ? 'waveResult' : 'close') : 'resumeSurge',
              'Resume ' + (saved.day || 'Classic') + ' · Wave ' + (saved.index + 1),
              'cta',
            )
          : ''
      }
      <div class="course"><div><b>#</b><span>Peak demand</span><strong>Web/s</strong><strong>AI/s</strong></div>
      ${route(running ? saved.day : '', running ? saved.index : -1)}</div>
      <p>Build between waves. Press <b>B</b> or tap Overdrive for 60% more capacity once per wave. One spare fuse lets you retry.</p>
      ${running ? '<small>Starting another run replaces this one. Campaign progress is safe.</small>' : ''}
      <div class="startPair">
        ${action('newSurge', 'Classic<small>Best ' + best('') + '</small>', 'flat')}
        ${action('dailySurge', 'Daily challenge<small>Best ' + best(day) + '</small>', 'cta')}
      </div><small>Daily traffic changes at midnight UTC. Scores stay on this device.</small>
      ${active ? action('campaign', 'Back to campaign', 'flat') : ''}`;
  }
  function result(r, read) {
    const clear = r.state === 'draft' || r.state === 'won';
    const repair = r.deficit
      ? 'You ran short by ' + r.deficit + ' kW. Install a UPS or use Eco.'
      : r.hot
        ? r.hot + ' overheated. Install cooling within two bays.'
        : r.peakQueue > 1
          ? r.bottleneck + ' queued ' + r.peakQueue + ' requests. Try upgrading it or adding a second path.'
          : 'Check both service routes and save Overdrive for the peak.';
    const title = {
      draft: r.perfect ? 'Perfect wave' : 'Wave clear',
      won: 'City online',
      lost: 'Blackout',
      retry: 'Service failed',
    }[r.state];
    let body = `<h2>${title}</h2><p>${r.plan.name} · Wave ${r.index + 1} of 6 · ${r.day || 'Classic'}</p>
      ${serviceStats(r.ok, r.sent)}
      <div class="row data"><span>Score ${clear ? ' · +' + fmt(r.points) : ''}</span><b>${fmt(r.score)}</b></div>
      <p>${clear ? (r.perfect ? '+500 for perfect service. ' : '') + (!r.fired ? '+100 for saving Overdrive.' : '') : repair}</p>`;
    if (r.state === 'draft') {
      const p = forecast(r.day, r.index + 1);
      body += `<h3>Pick an upgrade for the rest of the run</h3>
        <p>${p.name} · ${p.web} web/s + ${p.ai} AI/s · +${p.cash}&nbsp;cr</p>
        ${draft(r)
          .map(
            (k) =>
              `<button class="jump" data-perk="${k}">${icon(mods[k][2])}<span><b>${mods[k][0]}</b><small>${mods[k][1]}</small></span>${icon('next')}</button>`,
          )
          .join('')}`;
    } else if (r.state === 'retry') {
      body +=
        '<p>Keep your equipment and credits. Rebuild before the next attempt.</p>' +
        action('retrySurge', 'Use a fuse · ' + r.fuses + ' left', 'cta');
    } else {
      body +=
        `<div class="row data"><span>${r.cleared} waves cleared · Personal best</span><b>${fmt(read(key(r), 0))}</b></div>` +
        action('replaySurge', 'Play again', 'cta') +
        action('surge', 'Choose a run');
    }
    return body + action('campaign', 'Back to campaign', 'quiet');
  }
  function serviceStats(ok, sent) {
    return ['Web', 'AI']
      .map(
        (label, i) =>
          `<div class="row data"><span>${label} on time · ${ok[i]} / ${sent[i]}</span><b>${percent(ok[i], sent[i])}</b></div>`,
      )
      .join('');
  }
  function rail(r, show, $) {
    const live = r.state === 'live',
      p = r.plan;
    const active = phase(r);
    const seconds = Math.ceil((320 - r.tick) / 20);
    const duration = r.mods.includes('pulse') ? 9 : 5;
    show(
      'wave',
      `<div class="waveHead">${backdrop}<div class="row"><span>${r.day ? 'Daily' : 'Surge'} · ${r.index + 1}/6</span><span id="countdown"></span></div>
        <h1>${p.name}</h1></div>
      <div class="schedule">${p.phases
        .slice(0, 3)
        .map(
          ([web, ai], i) =>
            `<div class="${p.peak === i ? 'peak' : ''}"><small>${i * 5}–${i * 5 + 5}s</small><b>${web}</b> + <em>${ai}</em></div>`,
        )
        .join('')}
        <i id="sweep"></i></div>
      <div class="waveGoal"><b id="successRates"></b><small>90% on time each</small></div>
      <div class="waveActions">${
        live
          ? action('fire', 'Overdrive', 'cta')
          : action('launch', 'Start wave ' + (r.index + 1), 'cta') + action('forecast', 'Dry run')
      }</div>
      <div class="waveInfo"><p>${
        live
          ? 'Overdrive adds 60% capacity for ' + duration + 's.'
          : 'Peak at ' + p.peak * 5 + 's. Build now or make repairs during the wave.'
      }</p>
        <div class="row"><b>${fmt(r.score)} pts</b><b>${r.fuses} ${r.fuses === 1 ? 'fuse' : 'fuses'}</b></div>
        ${r.mods.map((k) => `<span title="${mods[k][1]}">${icon(mods[k][2])}${mods[k][0]}</span>`).join('')}</div>
      <button class="waveMenu" data-action="surge">Run menu ${icon('next')}</button>`,
    );
    show('countdown', live ? (active === 3 ? 'Draining' : seconds + 's left') : 'Build');
    show(
      'successRates',
      live ? 'Web ' + percent(r.ok[0], r.sent[0]) + ' · AI ' + percent(r.ok[1], r.sent[1]) : 'Web + AI / sec',
    );
    $('sweep').style.left = Math.min(100, r.tick / 3) + '%';
    $('sweep').hidden = !live;
    if (live) {
      const btn = $('wave').querySelector('[data-action="fire"]');
      btn.disabled = r.fired || active === 3;
      btn.textContent = r.burn
        ? 'Boost · ' + Math.ceil(r.burn / 20) + 's'
        : r.fired
          ? 'Spent'
          : 'Overdrive · ' + duration + 's';
    }
  }
  function prediction(f, surge) {
    return `<h2>${f.pass ? 'On track' : 'At risk'}</h2><p>${f.name} · ${f.demand[0]} web/s + ${f.demand[1]} AI/s</p>
      ${serviceStats(f.ok, f.sent)}
      <p>${surge ? 'Full wave without Overdrive.' : 'Final five seconds of the test. ' + (f.drill ? 'Simulated outage · ' + f.drill + '.' : '')}
      Your hall and budget are unchanged.</p>
      ${f.issues.length ? '<h3>Inspect the forecast</h3>' : ''}
      ${f.issues
        .map(
          (
            i,
          ) => `<button class="jump" ${i.key === 'power' ? 'data-action="power"' : ['gpu', 'cpu'].includes(i.key) ? 'data-action="close"' : 'data-focus="' + i.key + '"'}>
        <span><b>${i.label}</b><small>${i.action}</small></span>${icon('next')}</button>`,
        )
        .join('')}
      ${!f.pass && f.hint ? '<p>' + f.hint + '</p>' : ''}
      ${action('close', 'Return to hall', 'cta')}`;
  }
  return { intro, result, pending, key, rail, prediction };
}
