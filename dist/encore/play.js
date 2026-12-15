'use strict';
const $ = (id) => document.getElementById(id),
  txt = (id, v) => ($(id).textContent = v);
const { shows, initial, preview, suggest, limit } = Encore;
let show,
  state,
  control,
  historyLog = [],
  rules;
const hallLink = $('hallLink');
if (globalThis.throughputBundle) hallLink.href = '#network';
else if (location.protocol !== 'file:') hallLink.href = '../';
const pop = $('modal');
$('wave').innerHTML = [9, 16, 7, 19, 34, 23, 41, 28, 17, 9, 23, 12, 26, 14, 5]
  .map((h) => '<i style="height:' + h + 'px"></i>')
  .join('');
for (let i = 1; i <= 4; i++) {
  const wire = $('a' + i);
  for (const extra of ['', 'dots']) {
    const path = wire.cloneNode();
    path.id = 'wire' + i + extra;
    path.setAttribute('class', (i % 2 ? '' : 'sub ') + extra);
    wire.parentNode.appendChild(path);
  }
}
function liveWire(i, active) {
  for (const end of ['', 'dots']) $('wire' + i + end).classList.toggle('inactive', !active);
}
function draft() {
  const auto = suggest(show, state);
  if (rules.clips === 'auto') control.clips = auto.clips;
  else if (rules.clips !== 'hold') control.clips = Number(rules.clips);
  if (rules.bond === 'auto') control.bond = auto.bond;
  if (rules.bond === 'live') control.bond = show.live[state.turn] > 6;
  if (rules.bond === 'demand') control.bond = show.live[state.turn] + control.clips > 6;
  if (rules.cool === 'auto') control.cool = auto.cool;
  else if (rules.cool !== 'hold') control.cool = state.heat >= Number(rules.cool);
}
let timer = null;
function stop() {
  clearInterval(timer);
  timer = null;
  txt('watch', '▶ Run set');
  $('watch').classList.remove('playing');
}
$('watch').onclick = () => {
  if (timer !== null) {
    stop();
    return;
  }
  txt('watch', 'Ⅱ Pause');
  $('watch').classList.add('playing');
  txt('report', 'Running · Change a control to pause.');
  timer = setInterval(() => {
    if (document.hidden || pop.open) return stop();
    step();
  }, 1800);
};
document.addEventListener(
  'click',
  (e) => {
    if (!e.target.closest('#watch')) stop();
  },
  true,
);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stop();
});
function begin() {
  stop();
  show = shows[+$('tour').value];
  historyLog = [];
  state = initial();
  rules = { bond: 'hold', cool: 'hold', clips: 'hold' };
  control = { bond: false, cool: false, clips: 2 };
  txt('report', '');
  paint();
}
function detail(i) {
  const h = historyLog[i];
  const note = h ? ' · ' + h.p.made + ' clips · ' + (show.live[i] - h.p.served) + ' missed · Rewind here' : '';
  return show.labels[i] + ' · ' + show.live[i] + ' live · ' + show.grid[i] + ' kW' + note;
}
function paint() {
  const t = state.turn,
    done = t >= 8;
  const i = done ? 7 : t;
  const start = done ? historyLog[7].start : state;
  const live = show.live[i],
    grid = show.grid[i];
  const p = done ? historyLog[7].p : preview(show, state, control);
  const { next, served, made, draw, gpu, slots, reason } = p;
  const loss = live - served;
  const s = served + made;
  txt('goal', show.goal);
  txt('clips', state.clips + ' / ' + show.goal);
  txt('lost', state.missed);
  $('lost').classList.toggle('bad', !!state.missed);
  txt('turn', done ? 'Show over' : 'Cue ' + (i + 1) + ' / 8');
  txt('label', show.labels[i]);
  $('cues').innerHTML =
    '<div><span>Setlist</span><span>Live</span><span>Grid kW</span></div>' +
    show.live
      .map((l, j) => {
        const h = historyLog[j],
          miss = h && h.p.served < l;
        return (
          '<button class="cue ' +
          (h ? (miss ? 'dropped' : 'done') : '') +
          (show.grid[j] <= 6 ? ' dip' : '') +
          '" aria-pressed="' +
          (j === t) +
          '" data-cue="' +
          j +
          '" title="' +
          detail(j) +
          '" aria-label="' +
          detail(j) +
          '"><b><small>' +
          (h ? (miss ? '×' : '✓') : j + 1) +
          '</small>' +
          show.labels[j] +
          '</b><em>' +
          (h ? (miss ? '×' : '✓') : j + 1) +
          '</em><span>' +
          l +
          '</span><span>' +
          show.grid[j] +
          (show.grid[j] <= 6 ? ' ↓' : '') +
          '</span></button>'
        );
      })
      .join('');
  const dip = show.grid.findIndex((k) => k <= 6);
  txt(
    'peek',
    done
      ? 'Choose any cue to rewind'
      : i < dip
        ? 'Grid dips to ' + show.grid[dip] + ' kW on cue ' + (dip + 1)
        : i === dip
          ? 'Power dip · Draw on reserves'
          : i === 7
            ? 'Last chance to render'
            : 'Next · ' + detail(i + 1),
  );
  txt('fload', s + ' / ' + slots);
  txt('fcap', control.bond ? 'Both links active' : 'Primary link only');
  txt('temps', start.heat + ' → ' + next.heat + '°');
  $('temps').classList.toggle('bad', next.heat > 80);
  txt('capacity', gpu === 6 ? 'Throttled · 6 slots' : '10 slots · Limit 80°C');
  txt('served', served + '/' + live);
  txt('jobs', '+' + made);
  txt('plan', made + ' of ' + control.clips + ' clips rendered');
  $('trunk').classList.toggle('off', !control.bond);
  $('compute').classList.toggle('off', !control.cool);
  $('compute').classList.toggle('hot', start.heat > 80);
  liveWire(2, control.bond);
  liveWire(4, made > 0);
  for (const id of ['bond', 'cool']) {
    $(id).setAttribute('aria-pressed', String(control[id]));
    txt(id, control[id] ? 'On' : 'Off');
    $(id).disabled = done;
  }
  for (const btn of document.querySelectorAll('[data-clips]')) {
    btn.setAttribute('aria-pressed', String(control.clips === +btn.dataset.clips));
    btn.disabled = done;
  }
  txt('watts', draw + ' kW draw');
  txt('supply', grid + ' kW grid');
  txt('battery', start.charge + ' → ' + next.charge + ' / ' + limit);
  $('meter').innerHTML = Array.from(
    { length: limit },
    (_, k) =>
      '<i class="' +
      (k < start.charge ? (k < next.charge ? 'full' : 'used') : k < next.charge ? 'gain' : '') +
      '"></i>',
  ).join('');
  const help = {
    'Fiber full': 'Switch on the second link to add four slots.',
    'Power exhausted': 'Save power by switching off unused gear or rewinding to charge earlier.',
    'GPU throttled': 'Cool the rack one cue earlier to restore full capacity.',
    'GPU at capacity': 'The GPU handles ten jobs per cue. Schedule more clips earlier.',
  };
  let tip = '';
  if (done) tip = 'Review the result or rewind to improve your best run.';
  else if (loss) tip = '<strong>' + loss + ' missed live.</strong> ' + help[reason];
  else if (next.heat > 80 && i < 7)
    tip = '<strong>Heat warning.</strong> Only six GPU slots next cue. Cool now or move some clips.';
  else if (reason) tip = '<strong>' + reason + '.</strong> ' + help[reason];
  else if (i < dip && dip - i <= 2)
    tip =
      '<strong>Save ' +
      (show.live[dip] + 2 - show.grid[dip]) +
      ' charge.</strong> The grid dip needs a second link and backup power for captions.';
  else if (i === dip) tip = '<strong>Live covered.</strong> The flywheel is filling the gap in grid power.';
  else if (!i && control.bond && control.clips === 4)
    tip =
      '<strong>Early push.</strong> More clips now leave ' +
      next.charge +
      ' reserve. Try banking power and cooling before the rush.';
  else if (!i)
    tip = '<strong>Preview.</strong> Try the second link and four clips. What happens to your reserve?';
  else if (i === 7)
    tip =
      '<strong>Final forecast.</strong> ' +
      next.clips +
      ' of ' +
      show.goal +
      ' clips, ' +
      next.missed +
      ' captions lost.';
  else
    tip =
      '<strong>Live covered.</strong> ' +
      (show.live[i + 1] > 6 ? 'Next cue needs both links.' : 'You can use spare capacity for highlight clips.');
  $('note').innerHTML = tip;
  $('note').classList.toggle('alert', loss > 0 && !done);
  $('watch').disabled = done;
  $('undo').disabled = !t;
  $('rules').disabled = done;
  $('fit').disabled = done;
  txt('rules', Object.values(rules).some((m) => m !== 'hold') ? 'Rules on' : 'Set rules');
  txt('go', done ? 'Results' : loss ? 'Run with loss ›' : 'Run cue ' + (i + 1) + ' ›');
  $('go').classList.toggle('loss', !!loss && !done);
}
function rewind(i) {
  if (!historyLog[i]) return;
  const prev = historyLog[i];
  state = prev.start;
  control = { ...prev.options };
  rules = { ...prev.rules };
  historyLog.length = i;
  txt('report', 'Rewound to ' + show.labels[i] + '.');
  paint();
}
function step() {
  if (state.turn === 8) return results();
  const i = state.turn,
    p = preview(show, state, control);
  historyLog.push({ start: state, p, options: { ...control }, rules: { ...rules } });
  txt('report', show.labels[i] + ' · ' + p.served + '/' + show.live[i] + ' live · +' + p.made + ' clips');
  state = p.next;
  if (state.turn < 8) draft();
  $('desk').classList.remove('kick');
  void $('desk').offsetWidth;
  $('desk').classList.add('kick');
  paint();
  if (state.turn === 8) {
    stop();
    results();
  }
}
function modal(html) {
  pop.innerHTML = html;
  if (!pop.open) pop.showModal();
  pop.scrollTop = 0;
}
function results() {
  const clear = !state.missed && state.clips >= show.goal;
  const i = historyLog.findIndex((h, k) => h.p.served < show.live[k]);
  const watch = historyLog.findIndex((h) => h.p.reason);
  const tip = clear
    ? 'The broadcast stayed live and the replay is ready. ' +
      (state.clips > show.goal ? 'You found the maximum output.' : 'There is room for one extra clip.')
    : i >= 0
      ? 'The first lost caption was in ' +
        show.labels[i] +
        '. ' +
        historyLog[i].p.reason +
        '. Rewind a cue or two and make room for the peak.'
      : 'Every caption made it. The editor needs ' +
        (show.goal - state.clips) +
        ' more clip' +
        (show.goal - state.clips > 1 ? 's' : '') +
        '. ' +
        (watch >= 0
          ? 'Check ' + show.labels[watch] + ' for a bottleneck.'
          : 'Use low-demand cues to push extra clips.');
  modal(
    '<h2>' +
      (clear ? 'Standing ovation' : i >= 0 ? 'Lost the feed' : 'One more take') +
      '</h2><div class="result"><span>' +
      state.missed +
      ' missed</span><span>' +
      state.clips +
      ' / ' +
      show.goal +
      ' clips</span></div><p>' +
      tip +
      '</p><p>Clips per cue · Pick a cue to rewind</p><div class="log">' +
      historyLog
        .map(
          (h, j) =>
            '<button class="' +
            (h.p.served < show.live[j] ? 'miss' : '') +
            '" data-back="' +
            j +
            '" title="' +
            detail(j) +
            '">' +
            (j + 1) +
            '<small>+' +
            h.p.made +
            '</small></button>',
        )
        .join('') +
      '</div><button class="primary" id="again">' +
      (clear ? 'Play next show' : 'Restart show') +
      '</button><button data-close>Review floor</button>',
  );
  $('again').onclick = () => {
    pop.close();
    if (clear) $('tour').value = String(1 - Number($('tour').value));
    begin();
  };
}

function openRules() {
  const fields = [
    [
      'bond',
      'Second link',
      [
        ['hold', 'Keep my last setting'],
        ['live', 'On above six live jobs'],
        ['demand', 'On above six total jobs'],
        ['auto', 'Auto · Look ahead one cue'],
      ],
    ],
    [
      'cool',
      'Chiller',
      [
        ['hold', 'Keep my last setting'],
        ['60', 'On at 60°C'],
        ['70', 'On at 70°C'],
        ['78', 'On at 78°C'],
        ['auto', 'Auto · Look ahead one cue'],
      ],
    ],
    [
      'clips',
      'Clip request',
      [
        ['hold', 'Keep my last setting'],
        ['0', 'Pause renders'],
        ['2', 'Request two clips'],
        ['4', 'Request four clips'],
        ['auto', 'Auto · Look ahead one cue'],
      ],
    ],
  ];
  modal(
    '<h2>Program the show</h2><p>Set the starting controls for each cue. Auto looks one cue ahead. Press Run set to watch the show. Adjust a control during playback to pause and override that cue.</p>' +
      fields
        .map(
          ([k, label, opts]) =>
            '<label>' +
            label +
            '<select id="rule-' +
            k +
            '">' +
            opts
              .map(
                ([val, text]) =>
                  '<option value="' +
                  val +
                  '" ' +
                  (rules[k] === val ? 'selected' : '') +
                  '>' +
                  text +
                  '</option>',
              )
              .join('') +
            '</select></label>',
        )
        .join('') +
      '<button class="primary" id="apply">Apply rules</button><button id="autoAll">Auto all</button><button data-close>Cancel</button>',
  );
  function apply(all) {
    for (const k of Object.keys(rules)) rules[k] = all ? 'auto' : $('rule-' + k).value;
    draft();
    pop.close();
    paint();
  }
  $('apply').onclick = () => apply(false);
  $('autoAll').onclick = () => apply(true);
}
$('help').onclick = () =>
  modal(
    '<h2>Run a live concert</h2><p>Fans need subtitles right now. The replay team needs highlight clips by the end of the show. Deliver every caption and meet the clip target.</p><ol><li>Read the setlist. <strong>Live</strong> is caption demand. <strong>Grid</strong> is available power. Look for a dip.</li><li>Set your links, cooling and clips. Each completed job uses one fiber slot, one GPU slot and 1 kW. Captions always go first. Extra clips that don’t fit are skipped.</li><li>Watch the preview. Heat above 80°C cuts the next cue to six GPU slots. A caption adds 1°C and a clip adds 2°C. The room loses 4°C per cue, plus 16°C with the chiller.</li><li>Spare grid power charges the flywheel. Each reserve unit covers a 1 kW shortfall for one cue. You can store six.</li></ol><p>Use <strong>Auto cue</strong> for a suggestion, <strong>Set rules</strong> to automate, and <strong>Undo</strong> to change your mind. Run set plays all remaining cues with your rules. Tap a control to take over. Changing shows resets the run.</p><button class="primary" data-close>Back to the show</button>',
  );
$('rules').onclick = openRules;
$('fit').onclick = () => {
  control = suggest(show, state);
  paint();
  txt('report', 'Auto selected settings for this cue.');
};
for (const id of ['cool', 'bond'])
  $(id).onclick = () => {
    control[id] = !control[id];
    paint();
  };
$('batch').onclick = (e) => {
  if (e.target.hasAttribute('data-clips')) {
    control.clips = +e.target.dataset.clips;
    paint();
  }
};
$('tour').onchange = begin;
$('go').onclick = step;
$('undo').onclick = () => rewind(state.turn - 1);
$('reset').onclick = () => {
  if (!state.turn) return begin();
  modal(
    '<h2>Restart this show?</h2><p>You can also select a previous cue to rewind just part of the set.</p><button class="primary" id="restart">Restart</button><button data-close>Cancel</button>',
  );
  $('restart').onclick = () => {
    pop.close();
    begin();
  };
};
$('cues').onclick = (e) => {
  const b = e.target.closest('[data-cue]');
  if (!b) return;
  const i = +b.dataset.cue;
  if (i < state.turn) rewind(i);
  else txt('report', detail(i));
};
pop.onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.hasAttribute('data-close')) pop.close();
  if (b.hasAttribute('data-back')) {
    pop.close();
    rewind(+b.dataset.back);
  }
};
begin();
