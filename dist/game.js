'use strict';
const $ = (s) => document.getElementById(s);
const {
  source,
  district,
  names,
  levels,
  simulate,
  valid,
  cost,
  score,
  price,
  empty,
  clean,
  same,
  count,
  optimum,
} = Grid;
const ic = (n, c = '') =>
  `<svg aria-hidden="true" class="ic ${c}" data-name="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icons[n]}</svg>`;
document.querySelectorAll('[data-i]').forEach((i) => (i.outerHTML = ic(i.dataset.i)));
const coin = `<span class="coin">${ic('zap')}</span>`;
const art = (type) => `<img draggable="false" alt="" src="assets/${type}.webp">`;
const stars = (k) =>
  `<span class="stars" aria-label="${k} out of 3 stars">${[1, 2, 3].map((i) => ic('star', i <= k ? 'earned' : '')).join('')}</span>`;
const two = (i) => String(i).padStart(2, '0');
const byId = (i) => map.nodes.find((n) => n.id === i);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
function read(key) {
  try {
    return JSON.parse(localStorage.getItem('cascade.v1.' + key));
  } catch {
    return null;
  }
}
function store(key, value) {
  try {
    localStorage.setItem('cascade.v1.' + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
const saved = read('progress');
let progress = levels.map((m, i) => ([1, 2, 3].includes(saved?.[i]) ? saved[i] : 0));
let level = Number.isInteger(read('level')) && levels[read('level')] ? read('level') : 0;
let soundOn = read('sound') !== false,
  ctx;
let map = levels[level],
  sandbox = false,
  plan = [],
  phase = 'plan',
  tool = '',
  start = null,
  historyStack = [],
  results = null;
let branch = null,
  preview = false,
  lesson = null;
const drilling = () => lesson !== null;
const routes = ['line', 'splitter'];
const drafts = levels.map(() => []);
let custom;
try {
  custom = clean(read('map') || levels[0]);
} catch {
  custom = clean(levels[0]);
}
let vw,
  vh,
  size,
  scale = 1,
  panX = 0,
  panY = 0,
  noticeTimer,
  gesture,
  lastRun = 0,
  elapsedStep = 0;
const board = $('board'),
  world = $('world'),
  islands = $('islands'),
  modal = $('modal'),
  panel = $('panel');
const info = {
  line: [
    'Power line',
    'Connect two sites',
    'cable',
    'Tap two sites or drag between them. One end needs a working power source. Power flows both ways.',
  ],
  splitter: [
    'Splitter',
    'Two lines at once',
    'splitter',
    'Tap a starting site, then two different destinations. Both lines share the start and one price.',
  ],
  generator: [
    'Generator',
    'Supply a network',
    'generator',
    'Install on a district. It generates power for itself and every site it can still reach.',
  ],
  rod: [
    'Lightning rod',
    'Redirect a strike',
    'rod',
    'Pick an orange bolt, then a safe farm, dam or hub. The second site takes the strike and goes offline.',
  ],
  shield: [
    'Shield',
    'Block a strike',
    'shield',
    'Protect one marked site and keep its lines intact. A protected hub still needs a power source.',
  ],
  battery: [
    'Battery',
    'Power one district',
    'battery',
    'Power just one district. A battery cannot supply its neighbours.',
  ],
  move: ['Move', '', 'move', 'Drag a site to move it.'],
  strike: ['Lightning', '', 'zap', 'Tap a source or substation to toggle a strike.'],
  delete: ['Remove', '', 'trash-2', 'Tap a site or a line to remove it.'],
};
function audioStart() {
  if (soundOn && !ctx) {
    try {
      ctx = new AudioContext();
    } catch {}
  }
  if (ctx?.state === 'suspended') ctx.resume().catch(() => {});
}
document.addEventListener('pointerdown', audioStart);
document.addEventListener('keydown', audioStart);
function sound(type = 'tap') {
  if (!ctx || !soundOn) return;
  const oscillator = ctx.createOscillator(),
    gain = ctx.createGain(),
    t = ctx.currentTime;
  const [a, b, d, v] = {
    tap: [520, 750, 0.075, 0.035],
    build: [350, 1200, 0.16, 0.04],
    strike: [170, 29, 0.56, 0.113],
    win: [500, 1530, 0.32, 0.045],
    lose: [250, 88, 0.25, 0.04],
  }[type];
  oscillator.type = type === 'strike' ? 'triangle' : 'sine';
  oscillator.frequency.setValueAtTime(a, t);
  oscillator.frequency.exponentialRampToValueAtTime(b, t + d);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(v, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + d);
  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start(t);
  oscillator.stop(t + d + 0.01);
}
function audioUI() {
  $('sound').innerHTML = ic(soundOn ? 'volume-2' : 'volume-x');
  $('sound').setAttribute('aria-label', soundOn ? 'Mute sound effects' : 'Enable sound effects');
  $('sound').title = $('sound').getAttribute('aria-label');
}
$('sound').onclick = () => {
  soundOn = !soundOn;
  store('sound', soundOn);
  audioUI();
  audioStart();
  sound();
};
let trace = [];
function notice(text, ms = 2700, path = []) {
  clearTimeout(noticeTimer);
  if (trace.length || path.length) {
    trace = path;
    renderGrid();
  }
  $('notice').hidden = !text;
  $('notice').textContent = text;
  if (text) noticeTimer = setTimeout(() => notice(''), ms);
}
const showButton = (a, i, t, disable = false) =>
  `<button data-action="${a}" ${disable ? 'disabled' : ''}>${ic(i)}${t}</button>`;
// Each lesson uses its own plan. Practice never spends a challenge budget.
const lessons = [
  {
    ...levels[0],
    title: 'Build a bypass',
    goal: 'Keep all 3 districts powered.',
    budget: 400,
    intro:
      'Farms make power. The substation sends it to the city. The orange bolt means it will fail, so build a way around it.',
    tasks: [
      {
        type: 'line',
        ids: [0, 3],
        action: 'Choose Power line',
        steps: ['Tap Wind Farm', 'Tap Hospital'],
        help: 'Tap Wind Farm, then Hospital. You can also drag from one to the other.',
        tips: ['A blue line will connect the hospital directly to wind power. It costs 100 coins.'],
      },
      {
        type: 'splitter',
        ids: [1, 4, 5],
        action: 'Choose Splitter',
        steps: ['Tap Solar Farm', 'Tap Downtown', 'Tap Homes'],
        help: 'Hospital is safe. Use a splitter to save Downtown and Homes with two lines from the same farm.',
        tips: [
          'Downtown will get the first line. A splitter costs 175 coins. Two separate lines cost 200.',
          'The dotted line goes to Downtown. Tap Homes to finish both lines and pay once.',
        ],
      },
    ],
    summary: 'Your blue lines carried power around the failed substation. A splitter saved 25 coins.',
  },
  {
    ...levels[2],
    title: 'Defend the hubs',
    goal: 'Keep all 4 districts powered.',
    budget: 400,
    intro:
      'The two hubs pass power between farms and districts. Lightning will hit both. A rod moves one strike to another site.',
    tasks: [
      {
        type: 'rod',
        ids: [2, 0],
        action: 'Choose Lightning rod',
        steps: ['Tap North Hub to save it', 'Divert to Wind Farm'],
        help: 'Save the hub so power can still pass through it.',
        tips: [
          'Wind Farm takes the strike instead. You can afford to lose it because Solar Farm still makes power.',
        ],
      },
      {
        type: 'shield',
        ids: [3],
        action: 'Choose Shield',
        steps: ['Tap South Hub'],
        help: 'Shield blocks a strike without sacrificing another site. Protect South Hub so solar power reaches both hubs.',
      },
    ],
    summary:
      'The wind farm went offline, but the shield kept South Hub working. Solar power reached all four districts.',
  },
  {
    ...levels[6],
    title: 'Make local power',
    goal: 'Keep all 3 districts powered.',
    budget: 400,
    links: [...levels[6].links, [3, 4]],
    intro:
      'The dam, wind farm and substation will fail. A generator at Hospital can power Homes through the line between them.',
    tasks: [
      {
        type: 'generator',
        ids: [3],
        action: 'Choose Generator',
        steps: ['Tap Hospital'],
        help: 'The generator makes power for its district and any others connected to it.',
      },
      {
        type: 'battery',
        ids: [5],
        action: 'Choose Battery',
        steps: ['Tap Factory'],
        help: 'Factory will be isolated. One battery keeps it online for 150 coins, but cannot power its neighbours.',
      },
    ],
    summary:
      'The generator powered two districts and the battery saved one. In Challenges, spend fewer coins to earn more stars.',
  },
];
function currentDrill() {
  return drilling() ? map.tasks[plan.length] : null;
}
function drillIndex() {
  return start === null ? 0 : branch === null ? 1 : 2;
}
function lessonTarget() {
  return currentDrill()?.ids[drillIndex()];
}
let returnMode = false;
function teach(i = 0) {
  if (!drilling()) returnMode = sandbox;
  stop();
  modal.close();
  lesson = i;
  sandbox = false;
  map = lessons[i];
  plan = [];
  document.body.classList.remove('editing');
  document.body.classList.add('training');
  $('challenges').setAttribute('aria-pressed', 'false');
  $('sandbox').setAttribute('aria-pressed', 'false');
  redraw(true);
}
function finishPractice() {
  setMode(returnMode);
}
function trainingPanel(r) {
  const task = currentDrill(),
    step = drillIndex(),
    finished = !task;
  const message = preview
    ? 'Check your routes'
    : finished
      ? 'Run the storm'
      : tool
        ? task.steps[step]
        : task.action;
  const desc = preview
    ? 'Tap a district to trace its supply in gold. Dim buildings lost power. Tap Show grid to go back.'
    : finished
      ? 'Green checks mean a district is safe. Tap After storm to preview, or run the simulation to see the result.'
      : !plan.length && !tool
        ? map.intro
        : (task.tips?.[step - 1] ?? task.help);
  $('announce').textContent = message + '. ' + desc;
  return `<div class="coach-top"><div class="spread"><strong>Learn to play</strong><button class="skip" data-action="finishPractice">Skip tutorial</button></div><div class="pace">${lessons.map((l, i) => `<b class="${i <= lesson ? 'filled' : ''}"></b>`).join('')}</div></div>
 <div class="forecast coach">${art(!tool && !plan.length ? 'cloud' : finished ? 'shield' : info[task.type][2])}
 <div class="forecast-tag">${finished ? 'Ready to test' : tool ? 'Site ' + (step + 1) + ' of ' + task.ids.length : 'Tool ' + (plan.length + 1) + ' of 2'}</div>
 <h2>${message}</h2><p>${desc}</p></div>
 ${meters(r)}
 <div class="tools practice-tools"><div class="group-title"><h2>Build tools</h2><button data-action="help" class="handbook">${ic('book-open')} Guide</button></div>${map.tasks.map((t) => toolCard(t.type, r, true)).join('')}</div>
 <div class="runblock"><div class="actions">${showButton('undo', 'undo-2', 'Undo', !plan.length && !tool)}${showButton('reset', 'rotate-ccw', 'Restart')}</div><button data-action="run" class="primary" ${finished ? '' : 'disabled'}>${ic('play')}Run simulation</button></div>`;
}
function trainingResult() {
  const again = lesson < 2;
  return `<div class="feedback success"><div class="result-top">${ic('circle-check')} Lesson ${lesson + 1} of 3</div><h2>${again ? 'Grid secured!' : 'Tutorial complete!'}</h2><p>${map.summary}</p></div>
 <div class="results"><div class="spread"><span>Districts saved</span><strong>${results.targets.length} / ${results.targets.length}</strong></div><div class="spread"><span>Coins left</span><span class="cost">${coin} ${map.budget - cost(plan)}</span></div></div>
 <div class="runblock"><div class="actions">${showButton('reset', 'rotate-ccw', 'Replay')}${showButton('analysis', 'chart-no-axes-column', 'Analysis')}</div><button class="primary" data-action="lessonNext">${again ? 'Next lesson' : returnMode ? 'Back to sandbox' : level === 0 ? 'Play First Light' : 'Back to challenges'}</button></div>`;
}
function mission() {
  const k = map.nodes.filter(district).length;
  if (drilling()) {
    $('mission').innerHTML =
      `<div class="eyebrow"><span class="modepill">${ic('book-open')} Tutorial ${lesson + 1}/3</span></div><h1>${map.title}</h1><p>${preview ? 'Storm preview · Tap Show grid to return' : map.goal}</p>`;
    return;
  }
  $('mission').innerHTML = sandbox
    ? `<div class="eyebrow"><span class="modepill">${ic('box')} Sandbox</span></div><h1>Free build</h1><p>${map.nodes.length} sites · ${k} district${k === 1 ? '' : 's'} · ${map.danger.length} at risk</p>`
    : `<div class="eyebrow"><button class="level" data-action="levels" aria-label="Level ${level + 1}, choose level">${ic('layers')} Level ${two(level + 1)} ${ic('chevron-down')}</button>${stars(progress[level])}</div><h1>${map.title}</h1><p>${preview ? 'Storm preview · Tap Show grid to return' : `Keep all ${k} districts powered.`}</p>`;
}
let boardWidth, boardHeight;
function resize() {
  const w = board.clientWidth,
    h = board.clientHeight;
  boardWidth = w;
  boardHeight = h;
  const mobile = w < 610;
  const pady = mobile ? (h < 393 ? 60 : 72) : Math.min(96, h * 0.12),
    padb = mobile ? 39 : Math.min(68, 0.085 * h);
  vw = Math.min(w, (h - pady - padb) * 1.92);
  vh = Math.min(h - pady - padb, vw * (mobile ? 1.17 : 0.844));
  size = Math.min(vh * (mobile ? 0.298 : 0.274), vw * (map.nodes.length > 6 ? 0.166 : 0.188));
  if (sandbox) size = Math.min(size, Math.min(vw * 0.148, vh * 0.235));
  Object.assign(world.style, { width: vw + 'px', height: vh + 'px', top: pady - padb + 'px' });
  islands.style.setProperty('--size', size + 'px');
  transform();
  renderGrid();
}
function transform() {
  const dx = (board.clientWidth * (scale - 1)) / 2,
    dy = (board.clientHeight * (scale - 1)) / 2;
  panX = Math.min(dx, Math.max(-dx, panX));
  panY = Math.min(dy, Math.max(-dy, panY));
  $('camera').style.transform = `translate(${panX}px,${panY}px) scale(${scale})`;
  $('less').disabled = scale <= 1;
  $('more').disabled = scale >= 1.8;
  board.classList.toggle('panned', scale > 1);
  board.style.cursor = scale > 1 ? 'grab' : '';
}
function fit() {
  scale = 1;
  panX = panY = 0;
  transform();
}
$('less').onclick = () => {
  scale = Math.max(1, scale - 0.2);
  if (scale < 1.05) scale = 1;
  transform();
};
$('more').onclick = () => {
  scale = Math.min(1.8, scale + 0.2);
  transform();
};
$('fit').onclick = fit;
// Reachability is computed once for a strike. Reveal the cascade one hop at a time.
function display() {
  if (preview && phase === 'plan' && !sandbox) return simulate(map, plan);
  if (phase === 'done') return results;
  const r = simulate(map, plan, false);
  if (phase === 'running' && elapsedStep >= 1) {
    const left = new Set(results.down);
    for (let i = 1; i < elapsedStep; i++) {
      for (const id of [...left])
        for (const nb of results.graph.get(id)) if (!results.powered.has(nb)) left.add(nb);
    }
    for (const id of left) {
      r.depth.delete(id);
      r.powered.delete(id);
    }
    r.down = results.down;
  }
  return r;
}
function pos(n) {
  let x = n.x,
    y = n.y;
  if (!sandbox && board.clientWidth < 610) {
    if (map.nodes.length <= 6) {
      if (!drilling() && level === 1) {
        [x, y] = [
          [17, 24],
          [17, 73],
          [45, 42],
          [76, 18],
          [84, 51],
          [65, 81],
        ][n.id];
      } else {
        x = [17, 17, 45, 72, 84, 71][n.id];
        y = [28, 75, 51, 17, 50, 82][n.id];
      }
    } else {
      [x, y] = [
        [13, 27],
        [14, 73],
        [39, 35],
        [39, 78],
        [65, 16],
        [86, 37],
        [85, 76],
        [62, 60],
      ][n.id];
    }
  }
  return [(vw * x) / 100, (vh * y) / 100];
}
// Position the isometric pieces and the SVG cables in one coordinate system.
function renderGrid() {
  if (!vw) return;
  const state = display(),
    selected = document.activeElement?.dataset?.id;
  board.classList.toggle('wiring', tool === 'line');
  const base = map.links.length;
  const projected = simulate(map, plan);
  let svg = `<defs><filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4"/></filter></defs>`;
  state.lines.forEach(([a, b], i) => {
    const alive = state.depth.has(a) && state.depth.has(b);
    const traced = trace.some((id, i) => i > 0 && same([trace[i - 1], id], a, b));
    const depth = traced ? projected.depth : state.depth;
    if ((depth.get(a) ?? Infinity) > (depth.get(b) ?? Infinity)) [a, b] = [b, a];
    const [x, y] = pos(byId(a)),
      [x2, y2] = pos(byId(b));
    const len = Math.max(1, Math.hypot(x2 - x, y2 - y)),
      ex = (x2 - x) / len,
      ey = (y2 - y) / len;
    let bend = 0;
    for (const n of map.nodes) {
      if (n.id === a || n.id === b) continue;
      const [px, py] = pos(n),
        t = (px - x) * ex + (py - y) * ey,
        d = (px - x) * -ey + (py - y) * ex;
      if (t > 0 && t < len && Math.abs(d) < size * 0.45) {
        bend = (d > 0 ? -1 : 1) * size * 1.3;
        break;
      }
    }
    const path = `M${x} ${y} Q${(x + x2) / 2 - ey * bend} ${(y + y2) / 2 + ex * bend} ${x2} ${y2}`;
    const color = !alive ? (i >= base ? '#597ba8' : '#52637b') : i >= base ? '#66b5ff' : '#38dfc5';
    const lw = vw < 620 ? 3.1 : 4.8;
    svg += `<g class="${traced ? 'traced' : ''}" stroke="${color}" fill="none" stroke-linecap="round"><path d="${path}" stroke-width="${lw + 8}" stroke-opacity=".115"/><path d="${path}" stroke-width="${lw + 3.5}" stroke-opacity=".19"/><path d="${path}" stroke-width="${lw}" ${!alive ? 'stroke-dasharray="4 9"' : ''}/>${alive ? `<path class="flow" d="${path}" stroke-width="${lw * 0.68}" stroke="#d9fff7" style="animation-delay:-${(i % 4) * 0.26}s"/>` : ''}</g>`;
    if (sandbox && tool === 'delete' && phase === 'plan')
      svg += `<path data-edge="${i}" d="${path}" stroke="transparent" stroke-width="26" fill="none" style="pointer-events:stroke;cursor:pointer"/>`;
  });
  if (tool === 'splitter' && branch !== null && start !== null) {
    const [x, y] = pos(byId(start)),
      [x2, y2] = pos(byId(branch));
    svg += `<path d="M${x} ${y}L${x2} ${y2}" stroke="#8dcbff" stroke-width="4" stroke-dasharray="8 6" fill="none"/>`;
  }
  $('wires').innerHTML = svg + '<g id="wireghost"></g>';
  islands.innerHTML = map.nodes
    .map((n) => {
      const id = n.id,
        failed = state.down.has(id),
        off = !state.powered.has(id),
        risk = state.threats.has(id),
        guard = state.shields.has(id),
        bat = state.batteries.has(id),
        warn = risk && !guard && !failed;
      const gen = state.generators.has(id),
        redirected = state.diverted.has(id);
      const icon = failed
        ? 'x'
        : guard
          ? 'shield-check'
          : gen
            ? 'power'
            : bat
              ? 'battery-charging'
              : redirected
                ? 'shield'
                : warn
                  ? 'zap'
                  : '';
      const pick = phase === 'plan' && !!tool && isTarget(id, projected);
      const classes = [
        trace.includes(id) ? 'traced' : '',
        pick ? 'pickable' : '',
        pick && drilling() ? 'tutorial-target' : '',
        gen ? 'gen' : '',
        redirected ? 'protected' : '',
        branch === id ? 'chosen' : '',
        phase === 'plan' && !sandbox && !preview && district(n) && projected.powered.has(id)
          ? 'secured'
          : '',
        warn ? 'warn' : '',
        off ? 'off' : '',
        failed ? 'struck' : '',
        guard ? 'guarded' : '',
        bat ? 'charged' : '',
        start === id ? 'chosen' : '',
      ].join(' ');
      const [x, y] = pos(n);
      const siblings = map.nodes.filter((m) => m.kind === n.kind);
      const tagName =
        sandbox && siblings.length > 1 ? names[n.kind] + ' ' + (siblings.indexOf(n) + 1) : n.name;
      const label = failed
        ? 'struck'
        : guard
          ? 'shielded'
          : gen
            ? 'local generator'
            : redirected
              ? 'strike diverted'
              : bat
                ? 'on backup'
                : warn
                  ? 'at risk'
                  : off
                    ? 'offline'
                    : 'powered';
      return `<button aria-label="${tagName}, ${label}" data-id="${id}" class="island ${classes}" style="top:${y}px;left:${x}px" ${phase === 'running' ? 'aria-disabled="true"' : ''}><span class="halo"></span><img class="piece" alt="" draggable="false" src="assets/${n.kind}.webp">${icon ? `<span class="tag">${ic(icon)}</span>` : ''}<span class="name"><b class="status-dot"></b><span class="saved-check">${ic('check')}</span>${tagName}</span></button>`;
    })
    .join('');
  if (selected !== undefined)
    islands.querySelector('[data-id="' + selected + '"]')?.focus({ preventScroll: true });
}
function forecast(r) {
  if (preview)
    return (
      '<div class="forecast">' +
      art('cable') +
      '<div class="forecast-tag">' +
      ic('eye') +
      ' Preview</div><h2>Check your routes</h2><p>Tap a district to trace its supply in gold. Dim buildings have lost power.</p></div>'
    );
  const list = (names) => new Intl.ListFormat('en').format(names);
  const struck = list([...r.down].map((id) => byId(id).name));
  const lost = list(r.lost.map((n) => n.name));
  let heading = 'Lightning storm',
    desc = map.forecast;
  const last = plan.at(-1);
  if (last) {
    const noPower = routes.includes(last.type) && !r.depth.has(last.a);
    if (r.win) {
      heading = r.diverted.size ? 'Strike redirected' : r.shields.size ? 'Shield active' : 'Grid ready';
      desc =
        'All ' + r.targets.length + ' districts will stay online. Run the simulation to score your plan.';
    } else if (noPower) {
      heading = 'Line needs power';
      desc = 'The new route has no live supply after the storm. Connect a source or install a generator.';
    } else if (last.type === 'rod' || last.type === 'shield') {
      heading = last.type === 'rod' ? 'Strike redirected' : 'Shield active';
      desc =
        (struck ? struck + ' will go offline. ' : 'All strikes blocked. ') +
        lost +
        ' still ' +
        (r.lost.length === 1 ? 'needs' : 'need') +
        ' power.';
    } else {
      heading = r.lost.length === 1 ? 'One district left' : r.lost.length + ' districts left';
      desc =
        lost +
        ' still ' +
        (r.lost.length === 1 ? 'needs' : 'need') +
        ' power. ' +
        (map.budget - cost(plan) < 90 ? 'Undo a move to recover coins.' : 'Add a route or backup power.');
    }
  }
  return `<div class="forecast">${art('cloud')}<div class="forecast-tag">${ic('cloud-lightning')} Forecast</div><h2>${heading}</h2><p>${desc}</p></div>`;
}
function actionRow() {
  return `<div class="actions">${showButton('undo', 'undo-2', 'Undo', !plan.length && (!sandbox || !historyStack.length))}${showButton('reset', sandbox ? 'trash-2' : 'rotate-ccw', sandbox ? 'Clear' : 'Reset', !sandbox && !plan.length)}</div>`;
}
function runblock() {
  return `<div class="runblock">${actionRow()}<button data-action="run" class="primary">${ic('play')} Run simulation</button></div>`;
}
function toolCard(t, r, teaching = false) {
  const [title, desc, pic] = info[t],
    num = count(map, plan, t);
  const error = toolProblem(t, r);
  const done = teaching && plan.some((p) => p.type === t);
  const active = teaching && currentDrill()?.type === t;
  const lock = teaching ? !active : !!error;
  const helper = done ? 'Placed' : error || desc;
  return `<button class="tool kit-${t} ${active && !tool ? 'tryme' : ''}" data-tool="${t}" aria-pressed="${tool === t}" aria-label="${title}, ${price[t]} coins. ${helper}" aria-disabled="${lock}" ${teaching && !active ? 'disabled' : ''}><span class="tile">${art(pic)}</span><span class="tooltext"><strong>${title}</strong>${teaching ? `<small>${helper}</small>` : ''}</span><span class="cost">${done ? ic('circle-check') : num === 0 ? (map.limits?.[t] === 0 ? 'None' : 'Used') : coin + price[t]}</span></button>`;
}
function toolPrompt() {
  if (!tool) return '';
  if (tool === 'line') return start === null ? 'Choose a starting site' : 'Now choose the other end';
  if (tool === 'splitter')
    return start === null
      ? 'Choose a starting site'
      : branch === null
        ? 'Pick destination 1 of 2'
        : 'Pick destination 2 of 2';
  if (tool === 'rod') return start === null ? 'Choose a site to spare' : 'Choose a site to sacrifice';
  return tool === 'shield' ? 'Choose a threatened site' : 'Choose a district';
}
function toolGuide(r) {
  const [label, , , explain] = info[tool];
  const stock = count(map, plan, tool);
  let description = explain;
  if (routes.includes(tool) && !r.depth.size)
    description =
      'No source survives. Add a generator or protect a source so your lines can carry power.';
  if (start !== null) {
    const first = byId(start).name;
    description =
      tool === 'rod'
        ? `Save ${first} by sending its strike to a different supply site. That site will fail.`
        : branch !== null
          ? `${first} will link to ${byId(branch).name} and one more site. Choose the last destination.`
          : r.depth.has(start)
            ? `${first} has power after the storm. Tap ${tool === 'line' ? 'a site' : 'two sites'} to share it.`
            : !r.depth.size
              ? 'This line will need power. Add a generator or save a source to make it work.'
              : `${first} needs power. Link it to a site with a surviving supply.`;
  }
  return `<div class="forecast explain-tool"><div class="forecast-tag">${ic('mouse-pointer-click')} ${label} ${Number.isFinite(stock) ? ' · ' + stock + ' left' : ''}</div><h2>${toolPrompt()}</h2><p>${description}</p><button aria-label="Cancel tool" class="canceltool" data-action="cancelTool">${ic('x')}</button></div>`;
}
function meters(r) {
  const k = r.targets.length - r.lost.length;
  return `<div class="meters"><div class="budget"><span>Budget</span><span class="cost">${coin}${map.budget - cost(plan)}</span></div><button data-action="preview" class="projected ${r.win ? 'safe' : ''}" aria-pressed="${preview}" title="Preview the grid after the storm" aria-label="${preview ? 'Show grid' : 'Preview storm'}, ${k} of ${r.targets.length} districts saved"><span>${ic('eye')} ${preview ? 'Show grid' : 'After storm'}</span><strong>${k} / ${r.targets.length} <small>safe</small></strong></button></div>`;
}
function gamepanel() {
  const r = simulate(map, plan);
  if (drilling()) return trainingPanel(r);
  return `${tool ? toolGuide(r) : forecast(r)}${meters(r)}
 <div class="tools toolkit"><div class="group-title"><h2>Build tools</h2><button class="hint" data-action="hint">${ic('lightbulb')} Hint</button></div>
 ${Object.keys(price)
   .map((t) => toolCard(t, r))
   .join('')}</div>${runblock()}`;
}
function editorPanel() {
  const key = (id, icon, text) =>
    `<button data-tool="${id}" aria-pressed="${tool === id}">${ic(icon)}${text}</button>`;
  return `<div class="builder"><div class="group-title"><h2>Grid editor</h2><button class="hint" data-action="tutorial">${ic('book-open')} Guide</button></div>
 <div class="editgrid">${Object.entries(names)
   .map(
     ([kind, label]) =>
       `<button data-tool="${kind}" aria-pressed="${tool === kind}">${art(kind)}${label}</button>`,
   )
   .join('')}</div>
 <div class="editkeys">${key('line', 'cable', 'Link')}${key('strike', 'zap', 'Strike')}${key('move', 'move', 'Move')}${key('delete', 'trash-2', 'Erase')}</div>
 <div class="files">${showButton('template', 'grid-2x2', 'Layouts')}${showButton('export', 'download', 'Save')}${showButton('import', 'upload', 'Load')}</div></div>${runblock()}`;
}
function renderPanel() {
  const current = document.activeElement,
    prevKey = current?.dataset?.tool,
    prevAct = current?.dataset?.action;
  panel.classList.toggle('report', phase === 'done');
  panel.classList.toggle('simulating', phase === 'running');
  if (phase === 'plan') panel.innerHTML = sandbox ? editorPanel() : gamepanel();
  if (phase === 'running')
    panel.innerHTML = `<div class="running"><div class="stormicon">${art('cloud')}</div><h2>Testing the grid…</h2><p id="stage">Storm approaching</p><div class="meter"><b></b></div></div><button class="secondary" data-action="stop">${ic('rotate-ccw')} Back to planning</button>`;
  if (phase === 'done') panel.innerHTML = afterPanel();
  if (prevKey) panel.querySelector('[data-tool="' + prevKey + '"]')?.focus({ preventScroll: true });
  if (prevAct) panel.querySelector('[data-action="' + prevAct + '"]')?.focus({ preventScroll: true });
}
function redraw(refit = false) {
  if (refit) fit();
  mission();
  renderPanel();
  board.classList.toggle('preview', preview);
  resize();
}
function allowedRod(n, r) {
  return !district(n) && !map.danger.includes(n.id) && !r.sacrifices.has(n.id);
}
function isTarget(id, r) {
  const n = byId(id);
  if (sandbox)
    return tool === 'line' && start !== null && id !== start && !r.graph.get(start).includes(id);
  if (drilling()) return id === lessonTarget();
  if (routes.includes(tool)) {
    if (r.down.has(id) || id === start || id === branch) return false;
    return start === null
      ? map.nodes.filter((m) => m.id !== id && !r.down.has(m.id) && !r.graph.get(id).includes(m.id))
          .length >= (tool === 'line' ? 1 : 2)
      : !r.graph.get(start).includes(id);
  }
  if (tool === 'rod' && start !== null) return allowedRod(n, r);
  if (['rod', 'shield'].includes(tool)) return r.down.has(id) && map.danger.includes(id);
  return district(n) && !r.batteries.has(id) && !r.generators.has(id);
}
function toolProblem(t, r) {
  if (!count(map, plan, t))
    return map.limits?.[t] === 0 ? 'Unavailable in this level' : 'All used. Undo to get one back.';
  if (price[t] > map.budget - cost(plan))
    return 'Need ' + (price[t] - map.budget + cost(plan)) + ' more coins';
  if (['shield', 'rod'].includes(t) && !map.danger.some((id) => r.down.has(id))) return 'No strikes left';
  if (t === 'rod' && !map.nodes.some((n) => allowedRod(n, r))) return 'No spare farm, dam or hub';
  if (
    ['battery', 'generator'].includes(t) &&
    !r.targets.some((n) => !r.batteries.has(n.id) && !r.generators.has(n.id))
  )
    return 'No free districts';
  if (
    routes.includes(t) &&
    !map.nodes.some(
      (n) =>
        !r.down.has(n.id) &&
        map.nodes.filter((m) => m.id !== n.id && !r.down.has(m.id) && !r.graph.get(n.id).includes(m.id))
          .length >= (t === 'line' ? 1 : 2),
    )
  )
    return 'No open route';
  return '';
}
function clearTool() {
  tool = '';
  start = null;
  branch = null;
  preview = false;
  wireCancel();
}
function selectTool(t) {
  if (phase !== 'plan') return;
  if (drilling() && currentDrill()?.type !== t)
    return notice('Follow the highlighted step or skip the tutorial.');
  if (!sandbox) {
    const error = toolProblem(t, simulate(map, plan));
    if (error) return notice(info[t][0] + ' · ' + error);
  }
  const next = tool === t ? '' : t;
  clearTool();
  tool = next;
  sound();
  redraw();
  notice(
    !sandbox
      ? ''
      : tool
        ? names[t]
          ? 'Tap empty space to place ' + names[t] + '.'
          : tool === 'line'
            ? 'Tap two sites or drag between them.'
            : info[t][3]
        : '',
  );
}
function addPlan(p) {
  const error = valid(map, plan, p);
  if (error) return notice(error);
  const before = simulate(map, plan);
  plan.push(p);
  if (!drilling()) drafts[level] = plan;
  const after = simulate(map, plan),
    rescued = before.lost.filter((n) => after.powered.has(n.id)),
    dropped = after.lost.filter((n) => before.powered.has(n.id));
  clearTool();
  sound('build');
  redraw();
  if (drilling()) {
    notice('');
    return;
  }
  let text = info[p.type][0] + ' placed';
  if (routes.includes(p.type)) text = p.type === 'splitter' ? 'Two lines built' : 'Line built';
  if (p.type === 'rod') text = 'Strike moved to ' + byId(p.b).name;
  if (dropped.length) text += ' · ' + dropped.length + ' newly at risk';
  else if (rescued.length)
    text +=
      ' · ' + (rescued.length === 1 ? rescued[0].name + ' saved' : rescued.length + ' districts saved');
  else if (routes.includes(p.type) && !after.depth.has(p.a))
    text += ' · Connect to a source to send power.';
  else if (!rescued.length) text += ' · No change in coverage';
  notice(text);
}
function firstEnd(id) {
  if (sandbox) return '';
  const r = simulate(map, plan);
  if (isTarget(id, r)) return '';
  if (tool === 'rod') return 'Pick a threatened site with an orange bolt first.';
  if (r.down.has(id)) return 'This site will fail. Choose a different site or shield it first.';
  return tool === 'splitter'
    ? 'Choose a start with two open connections.'
    : 'No new connections here. Try a different site.';
}
function pickEnd(id) {
  if (start === null) {
    const error = firstEnd(id);
    if (error) return notice(error);
    start = id;
    sound();
    notice(sandbox ? 'Now choose the other end of the line.' : '');
  } else if (id === start) {
    start = null;
    branch = null;
    notice('Start cleared. Choose another site.');
  } else if (sandbox) {
    if (map.links.some((e) => same(e, start, id)))
      return notice('These two sites are already connected.');
    return updateMap((m) => m.links.push([start, id]));
  } else if (tool === 'splitter' && branch === null) {
    const r = simulate(map, plan);
    if (!isTarget(id, r))
      return notice(
        r.down.has(id)
          ? 'This site will fail. Try a safe destination.'
          : 'Already connected. Pick a different destination.',
      );
    branch = id;
    sound();
    notice('');
  } else return addPlan({ type: tool, a: start, b: branch ?? id, ...(branch === null ? {} : { c: id }) });
  renderPanel();
  renderGrid();
}
function inspect(id) {
  const n = byId(id);
  const s = display();
  if (!sandbox && district(n)) {
    const projection = phase === 'done' ? s : simulate(map, plan);
    if (!projection.powered.has(id))
      return notice(
        n.name +
          (phase === 'done' ? ' lost power.' : ' will lose power.') +
          ' Try a new route or backup.',
      );
    const path = supplyPath(projection, id);
    return notice(
      n.name + ' gets power from ' + routeText(projection, id) + '.',
      3800,
      path.length ? path : [id],
    );
  }
  const text = s.down.has(id)
    ? 'was struck by lightning.'
    : s.batteries.has(id)
      ? 'has a local battery.'
      : s.shields.has(id)
        ? 'is protected by a shield.'
        : !s.powered.has(id)
          ? 'has no path to a live source.'
          : s.threats.has(id)
            ? 'is at risk. Use a shield or build a bypass.'
            : source(n)
              ? 'supplies the grid.'
              : district(n)
                ? 'needs power and can pass it on.'
                : 'routes power between sites.';
  notice(n.name + ' ' + text, 3400);
}
function clickSite(id) {
  if (phase === 'running') return;
  if (phase === 'plan' && drilling() && !tool && !preview && currentDrill() && !district(byId(id)))
    return notice(currentDrill().action + ' in the panel first.');
  if (phase === 'done' || !tool) {
    inspect(id);
    return;
  }
  if (drilling() && id !== lessonTarget())
    return notice('Tap ' + byId(lessonTarget()).name + ' to continue.');
  if (routes.includes(tool) || tool === 'rod') return pickEnd(id);
  if (!sandbox) {
    addPlan({ type: tool, a: id });
    return;
  }
  const n = byId(id);
  if (tool === 'strike') {
    if (district(n)) return notice('Select a source or substation for a strike.');
    updateMap(
      (m) => (m.danger = m.danger.includes(id) ? m.danger.filter((i) => i !== id) : m.danger.concat(id)),
    );
  } else if (tool === 'delete')
    updateMap((m) => {
      m.nodes = m.nodes.filter((n) => n.id !== id);
      m.links = m.links.filter((e) => !e.includes(id));
      m.danger = m.danger.filter((i) => i !== id);
    });
  else if (tool === 'move') {
    start = start === id ? null : id;
    renderGrid();
    notice(start !== null ? 'Tap an empty spot to move this site.' : '');
  } else notice('Choose an empty spot for your new site.');
}

function setMode(s, i = level) {
  if (drilling()) {
    store('training', true);
    lesson = null;
    document.body.classList.remove('training');
  }
  stop();
  modal.close();
  sandbox = s;
  if (s) {
    map = custom;
    plan = [];
  } else {
    level = i;
    store('level', level);
    map = levels[i];
    plan = drafts[i];
  }
  tool = '';
  start = null;
  document.body.classList.toggle('editing', s);
  $('sandbox').setAttribute('aria-pressed', String(s));
  $('challenges').setAttribute('aria-pressed', String(!s));
  redraw(true);
}
function stop() {
  lastRun++;
  phase = 'plan';
  elapsedStep = 0;
  results = null;
  clearTool();
  $('flashes').innerHTML = '';
  notice('');
}
function begin() {
  if (phase !== 'plan') return;
  if (sandbox && (!map.nodes.some(source) || !map.nodes.some(district)))
    return notice('Add a power source and a district to test the grid.');
  if (drilling() && currentDrill()) return notice('Finish the highlighted step first.');
  clearTool();
  notice('');
  phase = 'running';
  elapsedStep = 0;
  results = simulate(map, plan);
  redraw(true);
  const token = ++lastRun;
  const later = (ms, fn) =>
    setTimeout(
      () => {
        if (token === lastRun) fn();
      },
      reduced.matches ? ms * 0.4 : ms,
    );
  sound();
  later(420, () => {
    elapsedStep = 1;
    if (map.danger.length) sound('strike');
    $('stage').textContent = map.danger.length ? 'Lightning strikes' : 'Testing connections';
    if (!reduced.matches)
      $('flashes').innerHTML = [...results.threats]
        .map((id) => {
          const [x, y] = pos(byId(id));
          return `<svg class="flash" viewBox="0 0 100 330" preserveAspectRatio="none" style="left:${x}px;top:${y}px"><path d="M57 0 18 110 51 86 22 207 62 179 48 330 88 141 51 163 78 54 37 82Z" fill="currentColor"/></svg>`;
        })
        .join('');
    renderGrid();
  });
  later(970, () => {
    elapsedStep = 2;
    renderGrid();
    $('stage').textContent = 'Tracing power routes';
  });
  later(1430, () => {
    elapsedStep = 3;
    renderGrid();
  });
  later(1940, () => {
    phase = 'done';
    $('flashes').innerHTML = '';
    if (!sandbox && !drilling()) {
      progress[level] = Math.max(progress[level], score(map, plan));
      store('progress', progress);
    }
    sound(results.win ? 'win' : 'lose');
    redraw();
    $('announce').textContent = results.win
      ? 'All districts online.'
      : results.lost.length + ' districts offline.';
    if (results.win && !reduced.matches) celebrate();
  });
}
function celebrate() {
  Array.from({ length: 42 }, (_, i) => {
    const p = document.createElement('i');
    p.className = 'spark';
    p.style.background = ['#ffc55a', '#42f5c6', '#a497ff', '#6dc2ff'][i % 4];
    p.style.left = 20 + Math.random() * 60 + '%';
    p.style.top = '47%';
    board.append(p);
    const x = (Math.random() - 0.5) * vw * 0.95,
      y = vh * (0.22 + Math.random() * 0.42);
    const a = p.animate(
      [
        { transform: 'translate(0,0)', opacity: 0 },
        { transform: `translate(${x * 0.56}px,-${y}px) rotate(180deg)`, opacity: 1, offset: 0.38 },
        { transform: `translate(${x}px,${vh * 0.5}px) rotate(540deg)`, opacity: 0 },
      ],
      { duration: 1200 + Math.random() * 700, easing: 'ease-out' },
    );
    a.onfinish = () => p.remove();
    return p;
  });
}
function afterPanel() {
  if (drilling()) return trainingResult();
  const r = results,
    k = r.targets.length - r.lost.length,
    win = r.win,
    grade = sandbox ? 0 : score(map, plan);
  const prior = simulate(map, [], true),
    saved = prior.lost.length - r.lost.length,
    minimum = sandbox ? 0 : optimum(map);
  const lost = new Intl.ListFormat('en').format(r.lost.map((n) => n.name));
  const disconnected = new Intl.ListFormat('en').format(
    map.nodes.filter((n) => r.down.has(n.id)).map((n) => n.name),
  );
  const feedback = win
    ? sandbox
      ? 'All districts have a path to a live power source.'
      : grade === 3
        ? 'You kept every district online at the lowest possible cost.'
        : `All districts stayed online. Spend ${minimum} coins for three stars.`
    : `${sandbox ? 'No power reaches ' + lost + '. Add a line to a live source or change the strikes.' : (disconnected || 'A supply failure') + ' cut power to ' + lost + '. ' + (level === 0 ? 'Try a shield on the substation or build a path around it.' : 'Add a route around the strike or try a battery.')}`;
  return `<div class="feedback ${win ? 'success' : ''}"><div class="result-top">${ic(win ? 'trophy' : 'zap')}${sandbox ? 'Sandbox test' : 'Level ' + two(level + 1)}</div>
 <h2>${win ? 'Grid secured!' : k === 0 ? 'Blackout!' : 'Partial outage'}</h2>
 ${sandbox ? '' : stars(grade)}<p>${feedback}</p></div>
 <div class="results"><div class="spread"><span>Districts online</span><strong>${k} / ${r.targets.length}</strong></div>
 <div class="segments">${r.targets.map((n) => `<b class="${r.powered.has(n.id) ? 'on' : ''}"></b>`).join('')}</div>
 ${sandbox ? `<div class="spread"><span>Sites struck</span><strong>${r.down.size}</strong></div><div class="spread"><span>Working sources</span><strong>${map.nodes.filter((n) => source(n) && r.powered.has(n.id)).length}</strong></div>` : `<div class="spread"><span>Districts rescued</span><strong>${saved}</strong></div><div class="spread"><span>Spent</span><span class="cost">${coin} ${cost(plan)} / ${map.budget}</span></div>`}</div>
 <div class="runblock">${!sandbox ? `<div class="actions">${showButton('analysis', 'chart-no-axes-column', 'Analysis')}${win ? (grade === 3 ? showButton('reset', 'rotate-ccw', 'Replay') : showButton('stop', 'undo-2', 'Edit plan')) : showButton('hint', 'lightbulb', 'Hint')}</div>` : '<button data-action="risk" class="secondary">' + ic('chart-no-axes-column') + ' Test each site</button>'}
 <button data-action="${sandbox || !win ? 'stop' : level === levels.length - 1 ? 'levels' : 'next'}" class="primary">${sandbox ? 'Edit grid' : !win ? 'Edit plan' : level === levels.length - 1 ? 'View challenges' : 'Next level'}</button></div>`;
}
function dialog(title, body) {
  $('inside').innerHTML =
    `<div class="dialog-top"><h2 id="dialogTitle">${title}</h2><button aria-label="Close" class="iconbtn" data-action="close">${ic('x')}</button></div>${body}`;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
function choose(template = false) {
  dialog(
    template
      ? 'Load a layout'
      : progress.every((n) => n === 3)
        ? 'All 24 stars earned!'
        : progress.every(Boolean)
          ? 'All levels cleared!'
          : 'Choose a challenge',
    `<div class="spread total">${template ? 'Replaces your grid. You can undo this.' : `<span>${progress.filter(Boolean).length} / ${levels.length} cleared</span><span class="cost">${ic('star', 'earned')} ${progress.reduce((s, v) => s + v, 0)} / ${levels.length * 3}</span>`}</div>
 <div class="levels">${levels.map((m, i) => `<button class="levelcard ${i === level && !template ? 'selected' : ''}" data-level="${i}"><span class="num">${two(i + 1)}</span><span><strong>${m.title}</strong><small>${m.nodes.filter(district).length} districts · ${m.danger.length} strike${m.danger.length === 1 ? '' : 's'}</small></span>${template ? '' : stars(progress[i])}</button>`).join('')}</div>`,
  );
}
function how() {
  if (!sandbox) {
    dialog(
      'How to play',
      `<button class="primary replayhelp" data-action="teach">${ic('book-open')} ${drilling() ? 'Restart' : 'Replay'} tutorial</button>
  <div class="steps quickguide">
  <p>Farms and dams make power. Lines carry it both ways through working sites. Keep Homes, Downtown, Factory and Hospital online through every orange strike.</p>
  <p>Choose a tool, then tap the highlighted sites. Green checks show districts that will survive. Tap <strong>After storm</strong> to preview your plan. Tap a district to see its power route in gold. Undo refunds the last purchase.</p>
  <div class="manual">${Object.keys(price)
    .map(
      (t) =>
        `<div>${art(info[t][2])}<div><h3>${info[t][0]} <span>${price[t]} coins</span></h3><p>${info[t][3]}</p></div></div>`,
    )
    .join('')}</div>
  <p>Blue lines are yours. Crossing lines only connect at buildings. If a site fails, all its lines stop carrying power.</p>
  <p>Earn three stars for the cheapest win, two for up to 50 coins extra and one for any other win. Try Sandbox to build your own grid.</p></div><button class="secondary" data-action="close">Back to game</button>`,
    );
    return;
  }
  const step = (i, title, t) => `<div class="step">${ic(i)}<div><h3>${title}</h3><p>${t}</p></div></div>`;
  dialog(
    'Sandbox guide',
    `<div class="steps">${
      step(
        'box',
        'Build your own grid',
        'Choose a site, then tap an empty spot. Add up to 12 sites. Wind, solar and hydro generate power. Homes, hospitals, factories and downtown need it.',
      ) +
      step(
        'cable',
        'Connect and move',
        'Select Link and tap two sites or drag between them. Power flows both ways. Move lets you drag a site or tap a site and its new location. Erase removes a site or line.',
      ) +
      step(
        'zap',
        'Test failures',
        'Use Strike to mark or unmark a source or substation. Run the simulation to see which districts lose power. After your run, choose Test each site to see which failure hurts the most.',
      ) +
      step(
        'save',
        'Keep a copy',
        'Your layout saves in this browser when storage is available. Save downloads a JSON layout. Load opens a saved file.',
      )
    }</div><button class="primary" data-action="close">Got it</button>`,
  );
}
// Walk the simulation's distance labels back to one surviving source.
function supplyPath(r, id) {
  if (!r.depth.has(id)) return [];
  const path = [id];
  for (let d = r.depth.get(id); d > 0; d--) {
    const next = r.graph.get(path.at(-1)).find((other) => r.depth.get(other) === d - 1);
    path.push(next);
  }
  return path;
}
function routeText(r, id) {
  const source = supplyPath(r, id).at(-1);
  if (source === undefined) return r.batteries.has(id) ? 'a local battery' : 'no route';
  return r.generators.has(source) ? byId(source).name + ' generator' : byId(source).name;
}
function analysis() {
  const prior = simulate(map, [], true),
    r = results;
  dialog(
    'Storm analysis',
    `<p class="explain">Compare the original forecast with your plan. Check which supply reaches each district.</p><div class="comparison"><b>District</b><b>Original</b><b>Your plan</b>
 ${r.targets.map((n) => `<strong>${n.name}</strong><span>${prior.powered.has(n.id) ? 'Online' : 'Offline'}</span><span class="${r.powered.has(n.id) ? 'good' : 'bad'}">${r.powered.has(n.id) ? routeText(r, n.id) : 'Offline'}</span>`).join('')}</div>
 <p class="explain">Each online district lists its supply along a shortest working route. A battery only powers its own district.</p><button class="primary" data-action="close">Back to grid</button>`,
  );
}
// Preserve complete, small snapshots so every Sandbox edit can be undone.
function updateMap(change) {
  historyStack.push(structuredClone(map));
  if (historyStack.length > 60) historyStack.shift();
  change(map);
  custom = map;
  start = null;
  notice('');
  sound('build');
  store('map', map);
  redraw();
}
function reset() {
  if (drilling()) return teach(lesson);
  stop();
  if (sandbox) {
    updateMap((m) => Object.assign(m, empty()));
  } else {
    plan = [];
    drafts[level] = plan;
    redraw(true);
  }
}
function undo() {
  if (drilling() && tool) {
    clearTool();
    redraw();
    return;
  }
  if (phase !== 'plan') return;
  if (sandbox && historyStack.length) {
    custom = map = historyStack.pop();
    store('map', map);
  } else if (!sandbox) plan.pop();
  clearTool();
  notice('');
  redraw();
}
function exportMap() {
  const a = document.createElement('a'),
    file = { nodes: map.nodes, danger: map.danger, links: map.links };
  a.href = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' }));
  a.download = 'cascade-grid.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function importMap() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json';
  input.onchange = async () => {
    try {
      const f = input.files[0];
      if (!f) return;
      if (f.size > 64000) throw Error();
      const m = clean(JSON.parse(await f.text()));
      if (sandbox && phase === 'plan') {
        updateMap((old) => Object.assign(old, m));
        fit();
        notice('Grid loaded.');
      }
    } catch {
      notice('Choose a valid Cascade grid file.');
    }
  };
  input.click();
}
const actions = {
  teach: () => teach(),
  finishPractice,
  lessonNext: () => (lesson < 2 ? teach(lesson + 1) : finishPractice()),
  help: how,
  cancelTool: () => {
    clearTool();
    notice('');
    redraw();
  },
  preview: () => {
    preview = !preview;
    if (preview) {
      clearTool();
      preview = true;
    }
    notice('');
    redraw();
  },
  undo,
  reset,
  risk,
  run: begin,
  stop: () => {
    stop();
    redraw();
  },
  levels: () => choose(),
  next: () => setMode(false, level + 1),
  template: () => choose(true),
  close: () => modal.close(),
  tutorial: how,
  analysis,
  export: exportMap,
  import: importMap,
  hint: () =>
    dialog(
      'Level hint',
      `<p class="explain">${map.hint}</p><div class="spread target"><span>${stars(3)}</span><span class="cost">${coin} ${optimum(map)} coins</span></div><button class="primary" data-action="close">Try it</button>`,
    ),
};
$('how').onclick = how;
$('challenges').onclick = () => (sandbox || drilling() ? setMode(false) : choose());
$('sandbox').onclick = () => (sandbox ? how() : setMode(true));
modal.onclick = (e) => {
  if (e.target === modal) modal.close();
};
document.addEventListener('click', (e) => {
  const button = e.target.closest('button');
  if (!button || button.disabled) return;
  const { action, level: i, tool: t, id } = button.dataset;
  if (action && actions[action]) {
    if (action !== 'run') sound();
    actions[action]();
  } else if (i !== undefined) {
    modal.close();
    if (!sandbox) setMode(false, +i);
    else {
      updateMap((m) => Object.assign(m, clean(levels[+i])));
      fit();
    }
  } else if (t) selectTool(t);
  else if (id !== undefined) clickSite(+id);
});
document.addEventListener('keydown', (e) => {
  if (modal.open) return;
  if (e.key === 'Escape') {
    clearTool();
    notice('');
    redraw();
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    undo();
  }
  if (
    !sandbox &&
    phase === 'plan' &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    ['1', '2', '3', '4', '5', '6'].includes(e.key)
  )
    selectTool(Object.keys(price)[+e.key - 1]);
});
function point(e) {
  const r = world.getBoundingClientRect();
  return { x: (100 * (e.clientX - r.left)) / r.width, y: (100 * (e.clientY - r.top)) / r.height };
}
function place(e, id = null) {
  const { x, y } = point(e);
  if (x < 8 || x > 92 || y < 15 || y > 86) return notice('Place sites closer to the centre of the grid.');
  if (
    map.nodes.some(
      (n) => n.id !== id && Math.hypot(((x - n.x) * vw) / 100, ((y - n.y) * vh) / 100) < size * 0.98,
    )
  )
    return notice('Leave a little more space between sites.');
  if (id !== null) {
    updateMap(() => Object.assign(byId(id), { x, y }));
    return;
  }
  if (map.nodes.length >= 12) return notice('The sandbox holds up to 12 sites.');
  const next = Array.from({ length: 12 }, (_, i) => i).find((i) => !byId(i));
  updateMap((m) => m.nodes.push({ kind: tool, id: next, x, y, name: names[tool] }));
}
let wire = null;
function wireCancel() {
  if (wire && board.hasPointerCapture(wire.pointer)) board.releasePointerCapture(wire.pointer);
  wire = null;
  if ($('wireghost')) $('wireghost').replaceChildren();
  islands
    .querySelectorAll('.aiming,.linkstart')
    .forEach((el) => el.classList.remove('aiming', 'linkstart'));
}
function ghostLine(origin, e) {
  const node = document.elementFromPoint(e.clientX, e.clientY)?.closest('.island');
  const target = node ? Number(node.dataset.id) : null;
  if (target === origin) return wireCancelGhost();
  const [x, y] = pos(byId(origin)),
    c = point(e);
  const [a, b] = node ? pos(byId(target)) : [(c.x * vw) / 100, (c.y * vh) / 100];
  let color = '#8cdafa';
  if (node) {
    const existing = simulate(map, plan, false).graph.get(origin).includes(target);
    if (existing || (!sandbox && simulate(map, plan).down.has(target))) color = '#ff917d';
  }
  const ghost = $('wireghost');
  if (!ghost) return;
  const line = `M${x} ${y} L${a} ${b}`;
  ghost.innerHTML = `<g fill="none" stroke="${color}" stroke-linecap="round"><path d="${line}" stroke-width="10" opacity=".15"/><path d="${line}" stroke-width="3.8" stroke-dasharray="7 8"/>${node ? '' : `<circle cx="${a}" cy="${b}" r="6" stroke-width="2"/>`}</g>`;
  islands.querySelector('.aiming')?.classList.remove('aiming');
  node?.classList.add('aiming');
}
function wireCancelGhost() {
  $('wireghost')?.replaceChildren();
  islands.querySelector('.aiming')?.classList.remove('aiming');
}
board.addEventListener('pointerleave', () => {
  if (!wire) wireCancelGhost();
});
board.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary || e.button !== 0 || e.target.closest('.mission,.boardfooter') || phase === 'running')
    return;
  const node = e.target.closest('.island');
  if (node && tool === 'line' && (start === null || start === Number(node.dataset.id))) {
    wire = {
      a: Number(node.dataset.id),
      x: e.clientX,
      y: e.clientY,
      pointer: e.pointerId,
      started: false,
    };
    return;
  }
  const moving = sandbox && tool === 'move' && node && phase === 'plan';
  if (!moving && node) return;
  gesture = {
    x: e.clientX,
    y: e.clientY,
    id: e.pointerId,
    oldX: panX,
    oldY: panY,
    node,
    moving,
    drag: false,
    edge: e.target.dataset.edge,
  };
});
board.addEventListener('pointermove', (e) => {
  if (wire && wire.pointer === e.pointerId) {
    if (!wire.started && Math.hypot(e.clientX - wire.x, e.clientY - wire.y) < 7) return;
    if (!wire.started) {
      wire.started = true;
      board.setPointerCapture(e.pointerId);
      islands.querySelector('[data-id="' + wire.a + '"]')?.classList.add('linkstart');
    }
    ghostLine(wire.a, e);
    return;
  }
  if (
    !gesture &&
    e.pointerType === 'mouse' &&
    routes.includes(tool) &&
    start !== null &&
    phase === 'plan'
  )
    ghostLine(start, e);
  if (!gesture || gesture.id !== e.pointerId) return;
  const g = gesture,
    dx = e.clientX - g.x,
    dy = e.clientY - g.y;
  if (!g.drag && Math.hypot(dx, dy) < 7) return;
  g.drag = true;
  if (!board.hasPointerCapture(e.pointerId)) board.setPointerCapture(e.pointerId);
  if (g.moving) {
    g.node.style.transform = `translate(${dx / scale}px,${dy / scale}px)`;
  } else if (scale > 1) {
    panX = g.oldX + dx;
    panY = g.oldY + dy;
    transform();
  }
});
board.addEventListener('pointercancel', () => {
  wireCancel();
  gesture = null;
  renderGrid();
});
board.addEventListener('pointerup', (e) => {
  if (wire && wire.pointer === e.pointerId) {
    const { a, started } = wire;
    const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('.island');
    wireCancel();
    if (!started) return;
    if (!target || +target.dataset.id === a) return notice('Drop the line on a different building.');
    if (start === null) clickSite(a);
    if (start === a) clickSite(Number(target.dataset.id));
    return;
  }
  if (!gesture || gesture.id !== e.pointerId) return;
  const g = gesture;
  gesture = null;
  if (g.moving) {
    if (g.drag) {
      g.node.style.transform = '';
      place(e, +g.node.dataset.id);
    }
    return;
  }
  if (g.drag || !sandbox || phase !== 'plan') return;
  if (tool === 'delete' && g.edge !== undefined) return updateMap((m) => m.links.splice(+g.edge, 1));
  if (tool === 'move' && start !== null) return place(e, start);
  if (names[tool]) place(e);
});
audioUI();
if (!read('training')) teach();
else redraw();
// A panel change can already have resized the grid in redraw(). Avoid
// replacing a second set of tap targets as the player starts a gesture.
new ResizeObserver(() => {
  if (board.clientWidth !== boardWidth || board.clientHeight !== boardHeight) resize();
}).observe(board);

function risk() {
  const { rows, baseline } = Grid.vulnerability(map);
  const orderedLabel = (n) => {
    const sameType = map.nodes.filter((m) => m.kind === n.kind);
    return names[n.kind] + (sameType.length > 1 ? ' ' + (sameType.indexOf(n) + 1) : '');
  };
  const top = rows[0],
    max = top.impact.length,
    tied = rows.filter((row) => row.impact.length === max);
  const worst = orderedLabel(top.site);
  const finding = baseline.lost.length
    ? `${baseline.lost.length} already offline before the storm. Connect every district for a complete test.`
    : max === 0
      ? 'No single supply site can knock out a district. Try two strikes together.'
      : tied.length === 1
        ? `${worst} is the biggest risk. Try a second route to ${orderedLabel(top.impact[0])} that avoids it.`
        : `${tied.length} sites share the biggest risk. Try routing around ${worst} first.`;
  dialog(
    'Single-site failures',
    `<p class="explain">Each test takes one supply site offline. The bars show how many districts lose power compared with normal operation.</p>
 <div class="riskrows">${rows.map(({ site, impact }) => `<div class="riskrow"><strong>${orderedLabel(site)}</strong><div class="segments">${baseline.targets.map((_, i) => `<b class="${i < impact.length ? 'offline' : ''}"></b>`).join('')}</div><small>${impact.length} lost</small></div>`).join('')}</div><p class="impactnote">${finding}</p><button class="primary" data-action="close">Back to results</button>`,
  );
}
