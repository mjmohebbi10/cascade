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
  line: ['Power line', 'Link two sites', 'cable', 'Select two sites to connect.'],
  shield: ['Shield', 'Block a strike', 'shield', 'Choose a site marked with a lightning bolt.'],
  battery: ['Battery', 'Power one district', 'battery', 'Pick a district for backup power.'],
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
function notice(text, ms = 2700) {
  clearTimeout(noticeTimer);
  $('notice').hidden = !text;
  $('notice').textContent = text;
  if (text) noticeTimer = setTimeout(() => notice(''), ms);
}
const showButton = (a, i, t, disable = false) =>
  `<button data-action="${a}" ${disable ? 'disabled' : ''}>${ic(i)}${t}</button>`;
// The IDs in the map stay fixed when the same puzzle is rearranged for a phone.
function mission() {
  const k = map.nodes.filter(district).length;
  $('mission').innerHTML = sandbox
    ? `<div class="eyebrow"><span class="modepill">${ic('box')} Sandbox</span></div><h1>Free build</h1><p>${map.nodes.length} sites · ${k} district${k === 1 ? '' : 's'} · ${map.danger.length} at risk</p>`
    : `<div class="eyebrow"><button class="level" data-action="levels" aria-label="Level ${level + 1}, choose level">${ic('layers')} Level ${two(level + 1)} ${ic('chevron-down')}</button>${stars(progress[level])}</div><h1>${map.title}</h1><p>Keep all ${k} districts powered.</p>`;
}
function resize() {
  const w = board.clientWidth,
    h = board.clientHeight;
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
      if (level === 1) {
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
  const base = map.links.length;
  let svg = `<defs><filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4"/></filter></defs>`;
  state.lines.forEach(([a, b], i) => {
    const alive = state.depth.has(a) && state.depth.has(b);
    if ((state.depth.get(a) ?? Infinity) > (state.depth.get(b) ?? Infinity)) [a, b] = [b, a];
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
    const color = !alive ? '#52637b' : i >= base ? '#6eb4ff' : '#38dfc5';
    const lw = vw < 620 ? 3.1 : 4.8;
    svg += `<g stroke="${color}" fill="none" stroke-linecap="round"><path d="${path}" stroke-width="${lw + 8}" stroke-opacity=".115"/><path d="${path}" stroke-width="${lw + 3.5}" stroke-opacity=".19"/><path d="${path}" stroke-width="${lw}" ${!alive ? 'stroke-dasharray="4 9"' : ''}/>${alive ? `<path class="flow" d="${path}" stroke-width="${lw * 0.68}" stroke="#d9fff7" style="animation-delay:-${(i % 4) * 0.26}s"/>` : ''}</g>`;
    if (sandbox && tool === 'delete' && phase === 'plan')
      svg += `<path data-edge="${i}" d="${path}" stroke="transparent" stroke-width="26" fill="none" style="pointer-events:stroke;cursor:pointer"/>`;
  });
  $('wires').innerHTML = svg;
  islands.innerHTML = map.nodes
    .map((n) => {
      const id = n.id,
        failed = state.down.has(id),
        off = !state.powered.has(id),
        risk = map.danger.includes(id),
        guard = state.shields.has(id),
        bat = state.batteries.has(id),
        warn = risk && !guard && !failed;
      const icon = failed ? 'x' : guard ? 'shield-check' : bat ? 'battery-charging' : warn ? 'zap' : '';
      const pick =
        (tool === 'shield' && warn) ||
        (tool === 'battery' && district(n) && !bat) ||
        (tool === 'line' && start !== null && id !== start && !state.graph.get(start)?.includes(id));
      const classes = [
        pick ? 'pickable' : '',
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
          : bat
            ? 'on backup'
            : warn
              ? 'at risk'
              : off
                ? 'offline'
                : 'powered';
      return `<button aria-label="${tagName}, ${label}" data-id="${id}" class="island ${classes}" style="top:${y}px;left:${x}px" ${phase === 'running' ? 'aria-disabled="true"' : ''}><span class="halo"></span><img class="piece" alt="" draggable="false" src="assets/${n.kind}.webp">${icon ? `<span class="tag">${ic(icon)}</span>` : ''}<span class="name"><b class="status-dot"></b>${tagName}</span></button>`;
    })
    .join('');
  if (selected !== undefined)
    islands.querySelector('[data-id="' + selected + '"]')?.focus({ preventScroll: true });
}
function forecast() {
  return `<div class="forecast">${art('cloud')}<div class="forecast-tag">${ic('cloud-lightning')} Forecast</div><h2>Lightning storm</h2><p>${map.forecast}</p></div>`;
}
function actionRow() {
  return `<div class="actions">${showButton('undo', 'undo-2', 'Undo', !plan.length && (!sandbox || !historyStack.length))}${showButton('reset', sandbox ? 'trash-2' : 'rotate-ccw', sandbox ? 'Clear' : 'Reset', !sandbox && !plan.length)}</div>`;
}
function runblock() {
  return `<div class="runblock">${actionRow()}<button data-action="run" class="primary">${ic('play')} Run simulation</button></div>`;
}
function gamepanel() {
  const money = map.budget - cost(plan);
  return `${forecast()}<div class="spread budget"><span>Budget</span><span class="cost">${coin}${money}</span></div>
 <div class="tools"><div class="group-title"><h2 class="${tool ? 'toolstep' : ''}">${tool === 'line' ? (start === null ? 'Pick the first site' : 'Pick the second site') : tool === 'shield' ? 'Tap a threatened site' : tool === 'battery' ? 'Tap a district' : 'Build tools'}</h2><button class="hint" data-action="hint">${ic('lightbulb')} Hint</button></div>
 ${Object.keys(price)
   .map((t) => {
     const [title, desc, pic] = info[t],
       num = count(map, plan, t);
     const hint = Number.isFinite(num) ? (num === 0 ? 'None left' : num + ' left') : desc;
     return `<button class="tool" data-tool="${t}" aria-pressed="${tool === t}" ${num === 0 || price[t] > money ? 'disabled' : ''}><span class="tile">${art(pic)}</span><span class="tooltext"><strong>${title}</strong><small>${hint}</small></span><span class="cost">${coin}${price[t]}</span></button>`;
   })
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
  resize();
}
function selectTool(t) {
  if (phase !== 'plan') return;
  if (!sandbox && (price[t] > map.budget - cost(plan) || count(map, plan, t) === 0)) return;
  tool = tool === t ? '' : t;
  start = null;
  sound();
  renderPanel();
  renderGrid();
  notice(
    !sandbox ? '' : tool ? (names[t] ? 'Tap empty space to place ' + names[t] + '.' : info[t][3]) : '',
  );
}
function addPlan(p) {
  const error = valid(map, plan, p);
  if (error) {
    notice(error);
    return;
  }
  plan.push(p);
  drafts[level] = plan;
  start = null;
  tool = '';
  sound('build');
  notice('');
  redraw();
}
function inspect(id) {
  const n = byId(id);
  const s = display();
  const text = s.down.has(id)
    ? 'was struck by lightning.'
    : s.batteries.has(id)
      ? 'has a local battery.'
      : s.shields.has(id)
        ? 'is protected by a shield.'
        : !s.powered.has(id)
          ? 'has no path to a live source.'
          : map.danger.includes(id)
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
  if (phase === 'done' || !tool) {
    inspect(id);
    return;
  }
  if (tool === 'line') {
    if (start === null) {
      start = id;
      sound();
      if (sandbox) notice('Now choose the other end of the line.');
      else renderPanel();
      renderGrid();
      return;
    }
    if (start === id) {
      start = null;
      notice('Line cancelled.');
      renderPanel();
      renderGrid();
      return;
    }
    if (!sandbox) {
      addPlan({ type: 'line', a: start, b: id });
      return;
    }
    if (map.links.some((e) => same(e, start, id)))
      return notice('These two sites are already connected.');
    updateMap((m) => m.links.push([start, id]));
    return;
  }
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
  start = null;
  tool = '';
  $('flashes').innerHTML = '';
  notice('');
}
function begin() {
  if (phase !== 'plan') return;
  if (sandbox && (!map.nodes.some(source) || !map.nodes.some(district)))
    return notice('Add a power source and a district to test the grid.');
  tool = '';
  start = null;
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
      $('flashes').innerHTML = map.danger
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
    if (!sandbox) {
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
  const step = (i, title, t) => `<div class="step">${ic(i)}<div><h3>${title}</h3><p>${t}</p></div></div>`;
  dialog(
    sandbox ? 'Sandbox guide' : 'How to play',
    `<div class="steps">${
      sandbox
        ? step(
            'box',
            'Build your own grid',
            'Choose a site, then tap an empty spot. Add up to 12 sites. Wind, solar and hydro generate power. Homes, hospitals, factories and downtown need it.',
          ) +
          step(
            'cable',
            'Connect and move',
            'Select Link, then tap two sites. Lines work in both directions. Move lets you drag a site or tap a site and its new location. Erase removes a site or line.',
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
        : step(
            'target',
            'Keep every district online',
            'Homes, hospitals, factories and downtown need power. Wind, solar and hydro supply it. All working sites can pass power along lines in either direction.',
          ) +
          step(
            'cloud-lightning',
            'Check the storm forecast',
            'Orange bolts mark the sites that will fail together. A failed site cannot send or receive power. Lines can cross without connecting.',
          ) +
          step(
            'cable',
            'Choose a tool, then tap the grid',
            'A power line connects two sites. A shield protects a marked site. A battery keeps one district online but cannot power its neighbours.',
          ) +
          step(
            'star',
            'Run the simulation',
            'Try as often as you like. Spend the lowest possible amount for three stars, up to 50 more for two, or finish within budget for one. Your best stars save in this browser.',
          )
    }</div><button class="primary" data-action="close">Got it</button>`,
  );
}
function analysis() {
  const prior = simulate(map, [], true),
    r = results;
  dialog(
    'Storm analysis',
    `<p class="explain">Compare the same strikes with and without your upgrades. A district stays online if it has a live route or its own battery.</p><div class="comparison"><b>District</b><b>Original</b><b>Your plan</b>
 ${r.targets.map((n) => `<strong>${n.name}</strong><span>${prior.powered.has(n.id) ? 'Online' : 'Offline'}</span><span class="${r.powered.has(n.id) ? 'good' : 'bad'}">${r.depth.has(n.id) ? r.depth.get(n.id) + (r.depth.get(n.id) === 1 ? ' link' : ' links') : r.batteries.has(n.id) ? 'Battery' : 'Offline'}</span>`).join('')}</div>
 <p class="explain">Link counts show the shortest route to a working source. This puzzle assumes unlimited generation and line capacity.</p><button class="primary" data-action="close">Back to grid</button>`,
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
  if (phase !== 'plan') return;
  if (sandbox && historyStack.length) {
    custom = map = historyStack.pop();
    store('map', map);
  } else if (!sandbox) plan.pop();
  tool = '';
  start = null;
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
$('challenges').onclick = () => (sandbox ? setMode(false) : choose());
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
    tool = '';
    start = null;
    notice('');
    renderPanel();
    renderGrid();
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
    ['1', '2', '3'].includes(e.key)
  )
    selectTool(['line', 'shield', 'battery'][+e.key - 1]);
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
board.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary || e.button !== 0 || e.target.closest('.mission,.boardfooter') || phase === 'running')
    return;
  const node = e.target.closest('.island');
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
  gesture = null;
  renderGrid();
});
board.addEventListener('pointerup', (e) => {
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
redraw();
new ResizeObserver(resize).observe(board);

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
