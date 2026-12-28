const $ = id => document.getElementById(id);
const clamp = lim;
const el = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'class') n.className = v;
    else if (k in n) n[k] = v;
    else n.setAttribute(k, v);
  }
  n.append(...kids);
  return n;
};
const svg = (tag, attrs = {}) => {
  const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
};

/* ---------- every editable value: label, slider min, slider max, step, options ----------
   `hard` is what may be typed; the slider covers the useful part of it. */
const PCT = { unit: '%', scale: 100 }, DEG = { unit: '°' }, SEC = { unit: 's' };
const LOOK = {
  arms: ['Arms', 1, 12, 1, { hard: [0, 60] }],
  density: ['Rings', .2, 6, .05, { hard: [0, 60] }],
  curve: ['Bend', -.4, 1.4, .02, { hard: [-3, 4] }],
  zoom: ['Size', .2, 3, .01, { ...PCT, hard: [.01, 50] }],
  x: ['Left and right', -.5, .5, .005, { ...PCT, hard: [-5, 5] }],
  y: ['Down and up', -.5, .5, .005, { ...PCT, hard: [-5, 5] }],
  angle: ['Rotation', -180, 180, 1, { ...DEG, hard: [-36000, 36000] }],
  stretch: ['Stretch', .4, 2.5, .01, { ...PCT, hard: [.05, 20] }],
  hWidth: ['Heart width', .7, 1.6, .01, { ...PCT, hard: [.3, 3] }],
  hLobe: ['Lobe height', .9, 1.6, .01, { ...PCT, hard: [.4, 3] }],
  hCleft: ['Cleft height', .4, 1.1, .01, { ...PCT, hard: [.1, 3] }],
  hBelly: ['Roundness', .1, 1.1, .01, { ...PCT, hard: [.02, 2] }],
  hTip: ['Tip length', .6, 1.6, .01, { ...PCT, hard: [.2, 4] }],
  soft: ['Soft edges', 0, 1, .01, { ...PCT, hard: [0, 2] }],
  softGrow: ['Softer toward the rim', 0, 1, .01, { ...PCT, hard: [0, 5] }],
  relief: ['Relief', 0, 1, .01, { ...PCT, hard: [0, 4] }],
  light: ['Light direction', 0, 360, 1, { ...DEG, hard: [-36000, 36000] }],
  shine: ['Shine', 0, 2, .01, { ...PCT, hard: [0, 10] }],
  shineSize: ['Shine sharpness', 1, 30, .5, { hard: [.2, 200] }],
  core: ['Centre dot', 0, 1, .01, { ...PCT, hard: [0, 5] }],
  vignette: ['Dark corners', 0, 1, .01, { ...PCT, hard: [0, 3] }],
  vigStart: ['Corners begin at', 0, 2, .01, { ...PCT, hard: [-2, 5] }],
  grain: ['Grain', 0, 1, .01, { ...PCT, hard: [0, 3] }],
  hue: ['Hue shift', -180, 180, 1, { ...DEG, hard: [-3600, 3600] }],
  sat: ['Colour strength', 0, 2, .01, { ...PCT, hard: [0, 5] }],
  bright: ['Overall brightness', 0, 2, .01, { ...PCT, hard: [0, 5] }],
  contrast: ['Contrast', 0, 2, .01, { ...PCT, hard: [0, 10] }],
  drift: ['Colour drift', 0, 30, .5, { unit: '/min', hard: [-600, 600] }],
  flow: ['Spin', -2, 2, .05, { unit: '/s', hard: [-20, 20] }],
  turn: ['Rotate the whole picture', -90, 90, 1, { unit: '°/s', hard: [-3600, 3600] }],
  depth: ['Breathing depth', 0, .9, .01, { ...PCT, hard: [-3, 3] }],
  breathZoom: ['Size with the breath', 0, .8, .01, { ...PCT, hard: [-.95, .95] }],
};
const STYLE = {
  weight: ['Weight', 100, 900, 10, {}],
  size: ['Size', .04, .4, .005, { ...PCT, hard: [.005, 3] }],
  spacing: ['Letter spacing', -.1, .5, .01, { ...PCT, hard: [-1, 5] }],
  line: ['Line height', .7, 2.5, .02, { ...PCT, hard: [.1, 10] }],
  width: ['Wrap at width', .2, 1, .01, { ...PCT, hard: [.05, 5] }],
  x: ['Left and right', -.5, .5, .005, { ...PCT, hard: [-3, 3] }],
  y: ['Down and up', -.5, .5, .005, { ...PCT, hard: [-3, 3] }],
  rotate: ['Tilt', -180, 180, 1, { ...DEG, hard: [-36000, 36000] }],
  opacity: ['Opacity', 0, 1, .01, { ...PCT, to: 0 }],
  outline: ['Outline', 0, 1, .02, { ...PCT, hard: [0, 6] }],
  glow: ['Shadow or glow blur', 0, 1, .01, { ...PCT, hard: [0, 6] }],
  shadowX: ['Shadow right', -.3, .3, .005, { ...PCT, hard: [-5, 5] }],
  shadowY: ['Shadow down', -.3, .3, .005, { ...PCT, hard: [-5, 5] }],
  inTime: ['Entrance takes', 0, 3, .05, { ...SEC, hard: [0, 60], anim: false }],
  outTime: ['Exit takes', 0, 3, .05, { ...SEC, hard: [0, 60], anim: false }],
  zoomFrom: ['Zoom from', 0, 3, .02, { ...PCT, hard: [0, 50] }],
  dist: ['Travel distance', 0, 1, .01, { ...PCT, hard: [0, 10] }],
  spin: ['Spin amount', -360, 360, 5, { ...DEG, hard: [-36000, 36000] }],
  grow: ['Grow while shown', -.5, 1, .01, { ...PCT, hard: [-1, 20] }],
  letterSpeed: ['Letters a second', 1, 60, 1, { hard: [.1, 1000], anim: false }],
  wordSpeed: ['Words a second', .5, 12, .1, { hard: [.05, 200], anim: false }],
  blinkOn: ['Visible for', .05, 3, .01, { ...SEC, hard: [.01, 60], anim: false }],
  blinkOff: ['Hidden for', .05, 3, .01, { ...SEC, hard: [.01, 60], anim: false }],
  blinkLow: ['Opacity when hidden', 0, 1, .01, PCT],
  blinkSoft: ['Blink softness', 0, 1, .01, PCT],
  boxWidth: ['Box width', .1, 1, .01, { ...PCT, hard: [.02, 3] }],
  boxHeight: ['Box height', .5, 3, .05, { ...PCT, hard: [.05, 20] }],
  boxGap: ['Gap above box', -1, 3, .05, { ...PCT, hard: [-10, 10] }],
  boxText: ['Answer text size', .2, 1.5, .01, { ...PCT, hard: [.02, 10] }],
  boxRadius: ['Corner roundness', 0, 1.5, .01, { ...PCT, hard: [0, 10] }],
  boxFade: ['Box opacity', 0, 1, .01, { ...PCT, to: 0 }],
  boxBorder: ['Border thickness', 0, .3, .005, { ...PCT, hard: [0, 3] }],
  holderFade: ['Placeholder opacity', 0, 1, .01, { ...PCT, to: 0 }],
  typeDelay: ['Typing starts after', 0, 5, .05, { ...SEC, hard: [0, 60], anim: false }],
  typeSpeed: ['Letters typed a second', .5, 30, .5, { hard: [0, 1000], anim: false }],
  cursorOn: ['Cursor visible for', .05, 2, .01, { ...SEC, hard: [.01, 60], anim: false }],
  cursorOff: ['Cursor hidden for', 0, 2, .01, { ...SEC, hard: [0, 60], anim: false }],
  cursorWidth: ['Cursor width', .01, .3, .005, { ...PCT, hard: [0, 3] }],
};
const COLOURS = {
  coreColor: 'Dot colour', vigColor: 'Corner colour', color: 'Word colour', outlineColor: 'Outline colour', glowColor: 'Shadow or glow colour',
  boxFill: 'Box colour', boxBorderColor: 'Border colour', boxColor: 'Answer colour', c: 'Band colour',
};
const nameOf = key => COLOURS[key] || (LOOK[key] || STYLE[key] || ['Band width'])[0];
const MOVES = { snap: 'Snap', fade: 'Fade', zoom: 'Zoom', up: 'Rise', down: 'Drop', left: 'Slide left', right: 'Slide right', spin: 'Spin' };

/* ---------- state ---------- */
const KEY = 'midasspiral.v1';
const PATTERNS = { spiral: 'Spiral', heart: 'Hearts', wide: 'Whirl' };
const FRAMES = { '9:16': 9 / 16, '4:5': 4 / 5, '1:1': 1, '16:9': 16 / 9, Custom: 0 };
const bandsOf = colours => colours.map(c => ({ c, w: 1 }));
const PALETTES = {
  Midas: ['#f7c437', '#5b3204'],
  Venom: ['#32c80f', '#000000'],
  Lapis: ['#1c3fd6', '#f3d9a0', '#0a1550'],
  Peony: ['#ff4f8b', '#5a0630', '#ffc2d6'],
  Lagoon: ['#00b8a9', '#073b4c', '#c8fff4'],
  Ember: ['#ff5a1f', '#2a0506', '#ffb000'],
  Orchid: ['#a54cff', '#1c0638'],
  Sherbet: ['#ff8fa3', '#ffd166', '#7bdff2', '#b8a1ff'],
  Moss: ['#c3d350', '#26351c', '#7b8f3a'],
  Bone: ['#f5f5f5', '#111111'],
};
const GOLDS = ['#f7c437', '#5b3204', '#ffe596', '#a86a0c', '#fbd45c', '#3a1d02', '#d9971c', '#fff3c9'];
const newMessage = (text, dur = 1.5, gap = 1, type = false) => ({ text, dur, gap, type, answer: '' });

function defaults() {
  const base = {
    zoom: 1, x: 0, y: 0, angle: 0, stretch: 1, mirror: false,
    hWidth: 1.13, hLobe: 1.11, hCleft: .97, hBelly: .5, hTip: .96,
    soft: .05, softGrow: 0, relief: 0, light: 326, shine: .55, shineSize: 7,
    core: 0, coreColor: '#000000', vignette: .15, vigStart: .35, vigColor: '#000000', grain: 0,
    hue: 0, sat: 1, bright: 1, contrast: 1, drift: 0, turn: 0, breathZoom: 0,
  };
  return {
    pattern: 'spiral', frame: '9:16', custom: { w: 1080, h: 1350 },
    ex: { runs: 1, seconds: 12, loop: true, short: 1080, fps: 60, mbps: 12 },
    looks: {
      spiral: { ...base, bands: bandsOf(PALETTES.Midas), relief: .45, arms: 2, density: 2.4, curve: .6, flow: .35, depth: .4, breath: { in: 2.1, hold: 0, out: 2.1, rest: 0, ease: 'smooth' } },
      heart: { ...base, bands: bandsOf(PALETTES.Peony), arms: 0, density: 1.3, curve: .1, flow: .3, depth: .2, breath: { in: 2.1, hold: 0, out: 2.1, rest: 0, ease: 'smooth' } },
      wide: { ...base, bands: bandsOf(PALETTES.Lagoon), arms: 2, density: .75, curve: 0, flow: .35, depth: .45, breath: { in: 2, hold: 0, out: 2, rest: 0, ease: 'smooth' } },
    },
    words: {
      on: true, lead: 0,
      items: [newMessage('Welcome back.'), newMessage('Follow the spiral'), newMessage('Breathe in, breathe out', 2), newMessage('I am calm', 3.5, .5, true)],
      style: {
        font: 'Figtree', fontName: '', weight: 300, italic: false, size: .13, spacing: 0, line: 1.18, caps: 'none', align: 'center', width: .88, fit: true,
        x: 0, y: 0, rotate: 0, opacity: 1, color: '#ffffff', outline: .22, outlineColor: '#000000', glow: 0, glowColor: '#000000', shadowX: 0, shadowY: 0,
        in: 'snap', out: 'snap', inTime: .45, outTime: .45, ease: 'smooth', fadeToo: true, zoomFrom: .5, dist: .25, spin: 90, grow: 0,
        reveal: 'all', letterSpeed: 14, wordSpeed: 3,
        blink: false, blinkOn: .5, blinkOff: .5, blinkLow: 0, blinkSoft: 0, blinkBox: false,
        boxWidth: .88, boxHeight: 1.25, boxGap: .45, boxText: .62, boxRadius: .22, boxFill: '#000000', boxFade: .62, boxBorder: .04, boxBorderColor: '#ffffff',
        boxColor: '#ffffff', holder: '', holderFade: .6, typeDelay: .35, typeSpeed: 4, cursor: true, cursorOn: .55, cursorOff: .45, cursorWidth: .04,
      },
    },
  };
}
function fill(target, from) {
  for (const k in from) {
    if (target[k] === undefined) target[k] = structuredClone(from[k]);
    else if (from[k] && typeof from[k] === 'object' && !Array.isArray(from[k])) fill(target[k], from[k]);
  }
  return target;
}
/* Brings saves from earlier versions up to date without losing any setting. */
function normalise(s) {
  const d = defaults(), w = s.words;
  if (!w.style) {
    const bold = w.font === 'FigtreeBold', font = FONTS[w.font] ? w.font : 'Figtree', st = w.style = { font, weight: bold ? 700 : FONTS[font].weight };
    for (const k of ['size', 'color', 'outline', 'outlineColor']) if (w[k] !== undefined) st[k] = w[k];
    if (w.enter === 'fade') st.in = st.out = 'fade';
    if (w.enter === 'swell') Object.assign(st, { in: 'zoom', out: 'zoom', zoomFrom: .82, grow: .05 });
    for (const k of ['font', 'size', 'color', 'outline', 'outlineColor', 'enter']) delete w[k];
  }
  fill(s, d);
  for (const m of w.items) { fill(m, newMessage('')); if (m.own) fill(m.own, d.words.style); }
  if (!(s.frame in FRAMES)) s.frame = '9:16';
  return s;
}
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.looks && Object.keys(PATTERNS).every(k => s.looks[k]) && s.words) return normalise(s);
  } catch { /* unreadable save: start fresh */ }
  return defaults();
}
let S = load();
let tab = 'Colour', band = 0, msg = 0, playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
const calm = !playing;
const look = () => S.looks[S.pattern];
const styleNow = () => S.words.items[msg]?.own || S.words.style;

/* Undo keeps whole snapshots; edits closer than 500 ms count as one step. */
let history = [], saved = JSON.stringify(S), saveTimer;
function changed() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(commit, 500);
  showRisk();
}
function commit() {
  clearTimeout(saveTimer);
  const now = JSON.stringify(S);
  if (now === saved) return;
  history.push(saved);
  if (history.length > 80) history.shift();
  saved = now;
  try { localStorage.setItem(KEY, now); } catch { /* storage blocked: the page still works */ }
  $('undo').disabled = false;
  loadFonts();
}
function undo() {
  commit();
  if (!history.length) return;
  saved = history.pop();
  S = JSON.parse(saved);
  try { localStorage.setItem(KEY, saved); } catch { /* as above */ }
  $('undo').disabled = !history.length;
  wipe = null;
  refresh();
}

/* Canvas text does not trigger web font loading by itself, and accented letters live in separate font files. */
function loadFonts() {
  const jobs = S.words.items.map(m => [m.own || S.words.style, m]);
  return Promise.all(jobs.map(([s, m]) => {
    const all = m.text + m.answer + s.holder;
    return document.fonts.load(fontCss(s, 40), all + all.toLocaleUpperCase() + all.toLocaleLowerCase() || 'A').catch(() => {});
  }));
}

/* ---------- flash safety: warn, never block ---------- */
function flashRisk() {
  const l = look(), b = l.breath, limit = 1 / 3;
  const fast = o => Object.values(o.mods || {}).some(m => m.sec < limit);
  const top = k => Math.max(Math.abs(l[k]), Math.abs(l.mods?.[k]?.to ?? 0));
  const swing = top('density') * top('depth') * Math.PI / Math.min(b.in, b.out) * .6;
  const passes = (top('flow') + top('turn') / 360 * top('arms') + swing) * Math.floor(l.bands.length / 2);
  const words = S.words.on && S.words.items.some(m => { const s = m.own || S.words.style; return fast(s) || (s.blink && s.blinkOn + s.blinkOff < limit); });
  return passes > 3 || fast(l) || l.bands.some(fast) || words;
}
function showRisk() { $('risk').hidden = !flashRisk(); }

/* ---------- drawing loop ---------- */
let stageGl, thumbGl;
try { stageGl = new PatternRenderer(); thumbGl = new PatternRenderer(); }
catch (e) {
  $('hint').textContent = 'This page needs WebGL 2. Turn on hardware acceleration or try another browser.';
  throw e;
}
const view = $('view'), vctx = view.getContext('2d');
const newClock = () => ({ phase: 0, breath: 0, drift: 0, turn: 0, all: 0 });
const clock = { ...newClock(), words: 0 };
let wipe = null, rec = null, last = performance.now(), frameNo = 0;

/* Speeds are added up step by step, so changing or animating a speed never makes the picture jump. */
function step(c, l, dt, fix = {}) {
  c.phase += (l.flow + (fix.phase || 0)) * dt;
  c.drift += (l.drift / 60 + (fix.drift || 0)) * dt;
  c.turn += (l.turn / 360 + (fix.turn || 0)) * dt;
  c.breath += (1 / breathLength(l.breath) + (fix.breath || 0)) * dt;
  c.all += dt;
}
const drawClock = (c, l) => ({ ...c, breath: breathAt(l.breath, c.breath) });
function compose(ctx, W, H) {
  const l = resolveLook(look(), clock.all, rec?.loop);
  ctx.drawImage(stageGl.draw(W, H, S.pattern, l, drawClock(clock, l), wipe), 0, 0);
  drawWords(ctx, W, H, S.words, clock.words);
}
const frameRatio = () => FRAMES[S.frame] || S.custom.w / S.custom.h;
function layout() {
  if (rec) return;
  const box = $('stage').getBoundingClientRect(), full = !!document.fullscreenElement;
  const pad = full ? 0 : innerWidth < 860 ? 10 : 24;
  let w = box.width - pad * 2, h = box.height - pad * 2;
  if (!full) { const a = frameRatio(); if (w / h > a) w = h * a; else h = w / a; }
  const dpr = Math.min(devicePixelRatio || 1, 2);
  view.style.width = w + 'px'; view.style.height = h + 'px';
  const W = Math.max(2, Math.round(w * dpr)), H = Math.max(2, Math.round(h * dpr));
  if (view.width !== W || view.height !== H) { view.width = W; view.height = H; compose(vctx, W, H); }
}
function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(.1, (now - last) / 1000);
  last = now;
  if (rec) return rec.recorder ? recordFrame(now) : undefined;
  if (playing) {
    step(clock, resolveLook(look(), clock.all), dt);
    const total = wordsLength(S.words);
    clock.words = total ? (clock.words + dt) % total : 0;
  }
  if (wipe) { wipe.r += dt * (1.2 + wipe.r * 2.2); if (wipe.r > 5.5) wipe = null; }
  compose(vctx, view.width, view.height);
  drawThumbs(playing ? dt : 0);
  syncTime();
}
function drawThumbs(dt) {
  const paint = frameNo++ % 4 === 0;
  for (const [key, t] of Object.entries(thumbs)) {
    const c = key === S.pattern ? clock : t.clock, l = resolveLook(S.looks[key], c.all);
    if (c !== clock) step(c, l, dt);
    if (paint) t.ctx.drawImage(thumbGl.draw(180, 180, key, l, drawClock(c, l), null), 0, 0);
  }
}

/* ---------- colour changes spread outward from a point ---------- */
function setBands(bands, x = 0, y = 0) {
  const l = look();
  if (!calm) wipe = { from: l.bands, x, y, r: 0 };
  l.bands = bands;
  band = clamp(band, 0, bands.length - 1);
  changed();
  if (tab === 'Colour') renderBody();
}
function turnToGold(x, y) {
  const l = look();
  l.relief = Math.max(l.relief, .6);
  setBands(l.bands.map((b, i) => ({ c: GOLDS[i], w: b.w })), x, y);
}

/* ---------- reusable controls ---------- */
let syncs = [];
const opened = {};
function group(title, kids, open = false) {
  const id = tab + title;
  return el('details', { open: opened[id] ?? open, ontoggle: e => { opened[id] = e.target.open; } }, el('summary', {}, title), el('div', { class: 'stack' }, ...kids));
}
function slider(label, obj, key, min, max, stepBy, o = {}) {
  const sc = o.scale || 1, [lo, hi] = o.hard || [min, max];
  const num = el('input', { type: 'number', step: +(stepBy * sc).toFixed(4), 'aria-label': `${label}, exact value` });
  const range = el('input', { type: 'range', min, max, step: stepBy, 'aria-label': label });
  const show = () => {
    range.value = obj[key];
    range.style.setProperty('--p', clamp((obj[key] - min) / (max - min), 0, 1) * 100 + '%');
    if (document.activeElement !== num) num.value = +(obj[key] * sc).toFixed(o.digits ?? 3);
  };
  const set = v => {
    if (!Number.isFinite(v)) return;
    obj[key] = clamp(WHOLE.has(key) || o.whole ? Math.round(v) : v, lo, hi);
    show(); o.after?.(); changed();
  };
  range.addEventListener('input', () => set(+range.value));
  num.addEventListener('input', () => { if (num.value !== '') set(num.valueAsNumber / sc); });
  num.addEventListener('blur', show);
  show();
  syncs.push(show);
  const box = el('span', { class: 'num' }, num, ...(o.unit ? [el('span', {}, o.unit)] : []));
  if (o.anim === false) return el('div', { class: 'field' }, el('span', {}, label), box, range);
  const a = animator(label, obj, key, m => slider('Goes to', m, 'to', min, max, stepBy, { ...o, anim: false, after: null, whole: WHOLE.has(key) }),
    () => o.to ?? (obj[key] > (min + max) / 2 ? obj[key] - (max - min) * .3 : obj[key] + (max - min) * .3));
  return el('div', { class: 'field' }, el('span', {}, label), a.button, box, range, a.panel);
}
/* The wave button beside a value: makes it travel to a second value and back. */
function animator(label, obj, key, target, start) {
  const icon = svg('svg', { viewBox: '0 0 20 14', 'aria-hidden': 'true' });
  icon.append(svg('path', { d: 'M1 7c3-8 6-8 9 0s6 8 9 0' }));
  const button = el('button', { type: 'button', class: 'wave', id: 'a-' + key, title: `Animate ${label.toLowerCase()}`, 'aria-label': `Animate ${label.toLowerCase()}` }, icon);
  const panel = el('div', { class: 'anim' });
  const draw = () => {
    const m = obj.mods?.[key];
    button.setAttribute('aria-pressed', String(!!m));
    panel.hidden = !m;
    panel.replaceChildren();
    if (!m) return;
    panel.append(target(m), slider('One cycle takes', m, 'sec', .1, 20, .1, { ...SEC, hard: [.02, 3600], anim: false }),
      choose('Movement', m, 'wave', WAVES, draw),
      ...(m.wave === 'blink' ? [slider('Time at second value', m, 'duty', 0, 1, .01, { ...PCT, anim: false })] : []),
      slider('Start point', m, 'shift', 0, 1, .01, { ...PCT, anim: false }));
  };
  button.onclick = () => {
    if (obj.mods?.[key]) {
      delete obj.mods[key];
      if (!Object.keys(obj.mods).length) delete obj.mods;
    } else (obj.mods ??= {})[key] = { to: start(), sec: 2, wave: 'smooth', shift: 0, duty: .5 };
    changed();
    if (tab === 'Motion') renderBody(); else draw();
  };
  draw();
  return { button, panel };
}
const lookCtl = (key, label) => { const [name, a, b, s, o] = LOOK[key]; return slider(label || name, look(), key, a, b, s, o); };
const styleCtl = key => { const [name, a, b, s, o] = STYLE[key]; return slider(name, styleNow(), key, a, b, s, o); };
function colourInput(label, obj, key, after) {
  const pick = el('input', { type: 'color', value: obj[key], 'aria-label': label });
  const hex = el('input', { value: obj[key], maxLength: 7, spellcheck: false, 'aria-label': `${label}, hex` });
  const set = v => { obj[key] = v; pick.value = v; if (document.activeElement !== hex) hex.value = v; after?.(); changed(); };
  pick.addEventListener('input', () => set(pick.value));
  hex.addEventListener('input', () => { const v = readHex(hex.value); if (v) set(v); });
  hex.addEventListener('blur', () => { hex.value = obj[key]; });
  return el('span', { class: 'swatch' }, hex, pick);
}
function readHex(text) {
  let v = text.trim().replace(/^#?/, '#').toLowerCase();
  if (/^#[0-9a-f]{3}$/.test(v)) v = '#' + [...v.slice(1)].map(c => c + c).join('');
  return /^#[0-9a-f]{6}$/.test(v) ? v : null;
}
function colourCtl(obj, key) {
  const label = nameOf(key);
  const a = colourAnimator(label, obj, key);
  return el('div', { class: 'field' }, el('span', {}, label), a.button, colourInput(label, obj, key), a.panel);
}
const colourAnimator = (label, obj, key) => animator(label, obj, key,
  m => el('div', { class: 'field' }, el('span', {}, 'Goes to'), colourInput(`${label} goes to`, m, 'to')),
  () => { const [h, s, v] = hexToHsv(obj[key]); return hsvToHex((h + 40) % 360, s, v > .5 ? v * .5 : Math.min(1, v + .5)); });
function segmented(node, options, current, pick, label) {
  node.replaceChildren(...Object.entries(options).map(([k, name]) =>
    el('button', { type: 'button', role: 'radio', 'aria-checked': String(k === String(current)), onclick: () => pick(k) }, name)));
  if (label) { node.setAttribute('role', 'radiogroup'); node.setAttribute('aria-label', label); }
  return node;
}
function choose(label, obj, key, options, after) {
  const s = el('select', { id: 'c-' + key, onchange: e => { obj[key] = e.target.value; changed(); after?.(); } },
    ...Object.entries(options).map(([v, name]) => el('option', { value: v }, name)));
  s.value = obj[key];
  return el('label', { class: 'pick' }, label, s);
}
function check(label, obj, key, after) {
  return el('label', { class: 'check' },
    el('input', { type: 'checkbox', id: 'c-' + key, checked: obj[key], onchange: e => { obj[key] = e.target.checked; changed(); after?.(); } }), label);
}
function textCtl(label, obj, key, placeholder = '') {
  return el('label', { class: 'pick' }, label, el('input', { type: 'text', value: obj[key], placeholder, oninput: e => { obj[key] = e.target.value; changed(); } }));
}
const button = (label, onclick, more = {}) => el('button', { class: 'btn', type: 'button', onclick, ...more }, label);
function dragging(node, move, done) {
  node.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation();
    const m = ev => move(ev, e), up = () => {
      removeEventListener('pointermove', m); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      done?.();
    };
    addEventListener('pointermove', m); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
}
const pct = v => Math.round(v * 100) + '%';

/* ---------- colour tab ---------- */
function colourTab() {
  const l = look(), b = l.bands[band], total = () => l.bands.reduce((s, x) => s + x.w, 0);
  const ring = svg('svg', { viewBox: '-116 -116 232 232' });
  const hexInput = el('input', { value: b.c, maxLength: 7, spellcheck: false, 'aria-label': 'Hex colour' });
  const hsv = {};
  [hsv.h, hsv.s, hsv.v] = hexToHsv(b.c);
  const pt = (a, r) => [Math.sin(a) * r, -Math.cos(a) * r];
  const share = el('span', {});
  const showShare = () => { share.textContent = `Band ${band + 1} of ${l.bands.length}, ${pct(b.w / total())}`; };

  function drawRing() {
    const keepFocus = ring.contains(document.activeElement);
    ring.replaceChildren();
    showShare();
    let at = 0;
    const sum = total(), knobs = [];
    l.bands.forEach((x, i) => {
      const a0 = at / sum * 2 * Math.PI; at += x.w;
      const a1 = at / sum * 2 * Math.PI, sel = i === band, r = sel ? 92 : 88;
      const [x0, y0] = pt(a0 + .012, r), [x1, y1] = pt(a1 - .012, r);
      const arc = svg('path', {
        d: `M${x0} ${y0}A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1} ${y1}`,
        fill: 'none', stroke: x.c, 'stroke-width': sel ? 40 : 28, class: 'arc', tabindex: 0, role: 'button',
        'aria-label': `Band ${i + 1}, ${x.c}`, 'aria-pressed': sel,
      });
      const pick = () => { band = i; renderBody(); };
      arc.addEventListener('click', pick);
      arc.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); $('body').querySelectorAll('.arc')[i]?.focus(); } });
      ring.append(arc);
      if (sel && keepFocus) arc.focus();
      if (i < l.bands.length - 1) {
        const [kx, ky] = pt(a1, 90), k = svg('circle', { cx: kx, cy: ky, r: 9, class: 'knob' });
        k.addEventListener('pointerdown', e => dragKnob(e, i));
        knobs.push(k);
      }
    });
    ring.append(...knobs);
  }
  function dragKnob(e, i) {
    e.preventDefault();
    const sum = total(), before = l.bands.slice(0, i).reduce((s, x) => s + x.w, 0), pair = l.bands[i].w + l.bands[i + 1].w, min = sum * .02;
    const move = ev => {
      const box = ring.getBoundingClientRect();
      let a = Math.atan2(ev.clientX - box.left - box.width / 2, -(ev.clientY - box.top - box.height / 2));
      if (a < 0) a += 2 * Math.PI;
      const w = clamp(a / (2 * Math.PI) * sum - before, min, pair - min);
      l.bands[i].w = w; l.bands[i + 1].w = pair - w;
      drawRing(); syncs.forEach(f => f()); changed();
    };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }

  const tints = [];
  function applyHsv() { b.c = hsvToHex(hsv.h % 360, hsv.s, hsv.v); hexInput.value = b.c; paintTints(); drawRing(); }
  function paintTints() {
    const hue = Array.from({ length: 7 }, (_, i) => hsvToHex(i * 60 % 360, Math.max(.35, hsv.s), Math.max(.5, hsv.v)));
    const bars = [hue, [hsvToHex(hsv.h % 360, 0, hsv.v), hsvToHex(hsv.h % 360, 1, hsv.v)], ['#000000', hsvToHex(hsv.h % 360, hsv.s, 1)]];
    tints.forEach((n, i) => n.style.setProperty('--bar', `linear-gradient(to right, ${bars[i].join(',')})`));
  }
  const fields = [
    slider('Hue', hsv, 'h', 0, 360, 1, { ...DEG, after: applyHsv, anim: false, digits: 0 }),
    slider('Richness', hsv, 's', 0, 1, .01, { ...PCT, after: applyHsv, anim: false, digits: 0 }),
    slider('Brightness', hsv, 'v', 0, 1, .01, { ...PCT, after: applyHsv, anim: false, digits: 0 }),
  ];
  fields.forEach(f => { const i = f.querySelector('input[type=range]'); i.classList.add('tint'); tints.push(i); });
  paintTints(); drawRing();
  hexInput.addEventListener('change', () => {
    const v = readHex(hexInput.value);
    if (v) { b.c = v; changed(); renderBody(); } else { hexInput.value = b.c; toast('Use a hex colour such as #F7C437'); }
  });

  const add = () => {
    const [h, s, v] = hexToHsv(b.c), next = structuredClone(l.bands);
    next.splice(band + 1, 0, { c: hsvToHex((h + 28) % 360, s, v > .5 ? v * .6 : Math.min(1, v + .4)), w: b.w });
    band++;
    setBands(next);
  };
  const shuffle = () => {
    const h0 = Math.random() * 360, spread = [25, 60, 120, 180][Math.random() * 4 | 0];
    setBands(l.bands.map((x, i) => ({ w: x.w, c: hsvToHex((h0 + spread * i) % 360, .5 + Math.random() * .5, i % 2 ? .1 + Math.random() * .3 : .8 + Math.random() * .2) })));
  };
  const move = colourAnimator('Band colour', b, 'c');

  return [
    el('div', { class: 'ringwrap' }, ring, el('div', { class: 'ringmid' }, hexInput, share)),
    el('div', { class: 'row' },
      button('Add band', add, { disabled: l.bands.length >= MAX_BANDS }),
      button('Remove', () => setBands(structuredClone(l.bands).filter((_, i) => i !== band)), { disabled: l.bands.length <= 2 }),
      button('Surprise me', shuffle)),
    ...fields,
    el('div', { class: 'field' }, el('span', {}, 'Animate this colour'), move.button, move.panel),
    slider('Band width', b, 'w', .1, 4, .05, { after: drawRing, hard: [.01, 100] }),
    el('hr'),
    el('div', { class: 'pals' }, ...Object.entries(PALETTES).map(([name, cs]) => {
      const stops = cs.map((c, i) => `${c} ${i / cs.length * 100}% ${(i + 1) / cs.length * 100}%`).join(',');
      const i = el('i'); i.style.background = `linear-gradient(90deg, ${stops})`;
      return el('button', { type: 'button', onclick: () => { band = 0; setBands(bandsOf(cs)); } }, i, name);
    })),
    button('Turn it to gold', () => turnToGold(0, 0)),
    group('All colours together', ['drift', 'hue', 'sat', 'bright', 'contrast'].map(k => lookCtl(k)), true),
  ];
}

/* ---------- shape tab ---------- */
function shapeTab() {
  const l = look(), heart = S.pattern === 'heart';
  return [
    group('Pattern', [
      heart ? slider('Twist', l, 'arms', 0, 6, 1, LOOK.arms[4]) : lookCtl('arms'),
      ...['density', 'curve', 'zoom'].map(k => lookCtl(k)),
    ], true),
    ...(heart ? [group('Heart outline', ['hWidth', 'hLobe', 'hCleft', 'hBelly', 'hTip'].map(k => lookCtl(k)), true)] : []),
    group('Edges and light', ['soft', 'softGrow', 'relief', 'light', 'shine', 'shineSize'].map(k => lookCtl(k)), true),
    group('Position', [...['x', 'y', 'angle', 'stretch'].map(k => lookCtl(k)), check('Mirror', l, 'mirror')]),
    group('Centre, corners and grain', [
      lookCtl('core'), colourCtl(l, 'coreColor'), lookCtl('vignette'), lookCtl('vigStart'), colourCtl(l, 'vigColor'), lookCtl('grain'),
    ]),
    button(`Reset ${PATTERNS[S.pattern]}`, () => { commit(); S.looks[S.pattern] = defaults().looks[S.pattern]; band = 0; wipe = null; changed(); refresh(); }, { style: 'flex:none' }),
  ];
}

/* ---------- motion tab ---------- */
let breathDot = null;
function breathEditor(b) {
  const W = 350, H = 130, top = 28, bot = 102;
  const g = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'breath', role: 'img', 'aria-label': 'Breathing curve' });
  const path = svg('path'), dot = svg('circle', { r: 6, class: 'now' });
  const keys = ['in', 'hold', 'out', 'rest'], pts = keys.map(() => svg('circle', { r: 8, class: 'pt' }));
  g.append(path, dot, ...pts);
  const fit = () => Math.max(8, breathLength(b) * 1.15);
  let span = fit();
  const X = t => 14 + t / span * (W - 28), Y = v => bot - (v + 1) / 2 * (bot - top);
  const nums = {}, low = { in: .1, hold: 0, out: .1, rest: 0 };
  function draw() {
    const len = breathLength(b);
    path.setAttribute('d', 'M' + Array.from({ length: 161 }, (_, i) => `${X(i / 160 * len)} ${Y(breathAt(b, Math.min(i / 160, .99999)))}`).join('L'));
    let t = 0;
    keys.forEach((k, i) => {
      t += b[k];
      pts[i].setAttribute('cx', X(t)); pts[i].setAttribute('cy', i < 2 ? top : bot);
      if (nums[k] && document.activeElement !== nums[k]) nums[k].value = +b[k].toFixed(3);
    });
  }
  pts.forEach((p, i) => {
    let start;
    p.addEventListener('pointerdown', () => { start = b[keys[i]]; });
    dragging(p, (ev, e0) => {
      const d = (ev.clientX - e0.clientX) / g.getBoundingClientRect().width * W / (W - 28) * span;
      b[keys[i]] = Math.round(clamp(start + d, low[keys[i]], 60) * 10) / 10;
      draw(); changed();
    }, () => { span = fit(); draw(); });
  });
  const names = { in: 'Tighten', hold: 'Hold', out: 'Loosen', rest: 'Rest' };
  const four = el('div', { class: 'four' }, ...keys.map(k => {
    nums[k] = el('input', {
      type: 'number', min: low[k], step: .1, oninput: e => {
        if (e.target.value === '') return;
        b[k] = clamp(+e.target.value, low[k], 600); span = fit(); draw(); changed();
      }, onblur: draw,
    });
    return el('label', {}, names[k], nums[k]);
  }));
  draw();
  breathDot = () => {
    const x = clock.breath - Math.floor(clock.breath);
    dot.setAttribute('cx', X(x * breathLength(b))); dot.setAttribute('cy', Y(breathAt(b, x)));
  };
  return [g, four,
    el('p', { class: 'note' }, 'Seconds for each part of the breath. Drag the points or type a number.'),
    choose('Curve', b, 'ease', EASE_NAMES, draw),
    el('div', { class: 'row' }, ...Object.entries({ Pulse: [.9, 0, .9, 0], Calm: [4, 0, 6, 0], Box: [4, 4, 4, 4], '4-7-8': [4, 7, 8, 0] }).map(([n, v]) =>
      button(n, () => { keys.forEach((k, i) => { b[k] = v[i]; }); changed(); renderBody(); })))];
}
function movingValues() {
  const l = look(), out = [];
  const take = (obj, where) => Object.keys(obj.mods || {}).forEach(key => out.push({ obj, key, where }));
  take(l, PATTERNS[S.pattern]);
  l.bands.forEach((b, i) => take(b, `Band ${i + 1}`));
  take(S.words.style, 'Words');
  S.words.items.forEach(m => m.own && take(m.own, m.text || 'Empty'));
  return out;
}
function motionTab() {
  const l = look(), list = movingValues();
  return [
    lookCtl('flow', S.pattern === 'heart' ? 'Flow' : 'Spin'),
    el('p', { class: 'note' }, 'Colour cycles a second. Below zero runs the other way.'),
    lookCtl('turn'),
    group('Breathing', [lookCtl('depth'), lookCtl('breathZoom'), ...breathEditor(l.breath)], true),
    group('Values you have animated', list.length ? list.map(({ obj, key, where }) => {
      const m = obj.mods[key];
      return el('div', { class: 'moving' }, el('span', {}, nameOf(key), el('small', {}, `${where}, ${WAVES[m.wave].toLowerCase()}, every ${+m.sec.toFixed(2)} s`)),
        el('button', { type: 'button', class: 'quiet', onclick: () => { delete obj.mods[key]; if (!Object.keys(obj.mods).length) delete obj.mods; changed(); renderBody(); } }, 'Stop'));
    }) : [el('p', { class: 'note' }, 'None yet. Press the wave button beside any value to make it move.')], true),
  ];
}

/* ---------- words tab ---------- */
function wordsTab() {
  const w = S.words, m = w.items[msg], s = styleNow(), out = [check('Show words', w, 'on', renderTrack)];
  if (m) {
    const move = d => { const j = msg + d; [w.items[msg], w.items[j]] = [w.items[j], w.items[msg]]; msg = j; changed(); renderTrack(); renderBody(); };
    out.push(
      el('textarea', { value: m.text, 'aria-label': 'Message', id: 'msgtext', oninput: e => { m.text = e.target.value; changed(); renderTrack(); } }),
      el('div', { class: 'row' },
        button('Earlier', () => move(-1), { disabled: msg === 0 }),
        button('Later', () => move(1), { disabled: msg === w.items.length - 1 }),
        button('Delete', () => { w.items.splice(msg, 1); msg = Math.max(0, msg - 1); clock.words = 0; changed(); renderTrack(); renderBody(); })),
      slider('On screen', m, 'dur', .3, 12, .1, { ...SEC, hard: [.05, 600], anim: false, after: renderTrack }),
      slider('Pause after', m, 'gap', 0, 8, .1, { ...SEC, hard: [0, 600], anim: false, after: renderTrack }),
      slider('Wait before the first message', w, 'lead', 0, 8, .1, { ...SEC, hard: [0, 600], anim: false, after: renderTrack }),
      check('Answer box that types by itself', m, 'type', renderBody),
      ...(m.type ? [textCtl('Answer', m, 'answer', 'Same as the message')] : []),
      el('label', { class: 'check' }, el('input', {
        type: 'checkbox', id: 'c-own', checked: !!m.own, onchange: e => {
          if (e.target.checked) m.own = structuredClone(w.style); else delete m.own;
          changed(); renderBody();
        },
      }), 'Give this message its own style'));
    if (m.own) out.push(button('Use this style for every message', () => {
      w.style = structuredClone(m.own); w.items.forEach(x => delete x.own); changed(); renderBody(); toast('Every message now uses this style');
    }, { style: 'flex:none' }));
  } else out.push(el('p', { class: 'note' }, 'No messages yet. Add one on the timeline.'));

  const fonts = el('div', { class: 'fonts', role: 'radiogroup', 'aria-label': 'Font' }, ...Object.entries(FONTS).map(([k, f]) =>
    el('button', {
      type: 'button', role: 'radio', 'aria-checked': String(s.font === k && !s.fontName), 'aria-label': f.name, title: f.name,
      style: `font:${f.weight} 24px "${f.family}"`, onclick: () => { s.font = k; s.fontName = ''; s.weight = f.weight; changed(); renderBody(); },
    }, 'Ag')));
  const uses = (...kinds) => kinds.includes(s.in) || kinds.includes(s.out);
  const ctl = (...keys) => keys.map(styleCtl);
  out.push(
    el('p', { class: 'note rule' }, m?.own ? 'Everything below changes this message only.' : 'Everything below changes all messages that have no style of their own.'),
    group('Blinking', [
      check('Blink', s, 'blink', renderBody),
      ...(s.blink ? [...ctl('blinkOn', 'blinkOff', 'blinkLow', 'blinkSoft'), check('Blink the answer box too', s, 'blinkBox')] : []),
    ], true),
    group('Lettering', [
      fonts, textCtl('Or a font on this computer', s, 'fontName', 'Font name'),
      ...ctl('size', 'weight', 'spacing', 'line'),
      choose('Capitals', s, 'caps', { none: 'As typed', upper: 'ALL CAPITALS', lower: 'all lowercase' }), check('Italic', s, 'italic'),
    ], true),
    group('Colour, outline and shadow', [
      colourCtl(s, 'color'), styleCtl('opacity'), styleCtl('outline'), colourCtl(s, 'outlineColor'),
      styleCtl('glow'), colourCtl(s, 'glowColor'), ...ctl('shadowX', 'shadowY'),
    ]),
    group('Placement', [
      el('p', { class: 'note' }, 'While this tab is open you can also drag the words in the preview.'),
      ...ctl('x', 'y', 'rotate', 'width'),
      choose('Line up', s, 'align', { left: 'Left', center: 'Centre', right: 'Right' }), check('Shrink long words to fit', s, 'fit'),
    ]),
    group('Entrance and exit', [
      choose('Entrance', s, 'in', MOVES, renderBody), styleCtl('inTime'), choose('Exit', s, 'out', MOVES, renderBody), styleCtl('outTime'),
      choose('Feel', s, 'ease', EASE_NAMES),
      ...(uses('zoom') ? ctl('zoomFrom') : []), ...(uses('up', 'down', 'left', 'right') ? ctl('dist') : []), ...(uses('spin') ? ctl('spin') : []),
      ...(uses('zoom', 'up', 'down', 'left', 'right', 'spin') ? [check('Fade as well', s, 'fadeToo')] : []),
      styleCtl('grow'),
      choose('Show the text', s, 'reveal', { all: 'All at once', letters: 'Letter by letter', words: 'Word by word', single: 'One word at a time' }, renderBody),
      ...(s.reveal === 'letters' ? ctl('letterSpeed') : s.reveal === 'all' ? [] : ctl('wordSpeed')),
    ]),
    group('Answer box', [
      ...ctl('typeDelay', 'typeSpeed'), textCtl('Placeholder', s, 'holder', 'None'), styleCtl('holderFade'),
      ...ctl('boxWidth', 'boxHeight', 'boxGap', 'boxText', 'boxRadius'),
      colourCtl(s, 'boxFill'), styleCtl('boxFade'), colourCtl(s, 'boxColor'), colourCtl(s, 'boxBorderColor'), styleCtl('boxBorder'),
      check('Cursor', s, 'cursor', renderBody), ...(s.cursor ? ctl('cursorOn', 'cursorOff', 'cursorWidth') : []),
    ]),
    button('Reset this style', () => {
      commit();
      const fresh = defaults().words.style;
      if (m?.own) m.own = fresh; else w.style = fresh;
      changed(); renderBody();
    }, { style: 'flex:none' }));
  return out;
}

/* ---------- panel ---------- */
const TABS = { Colour: colourTab, Shape: shapeTab, Motion: motionTab, Words: wordsTab };
function renderBody() {
  syncs = []; breathDot = null;
  band = clamp(band, 0, look().bands.length - 1);
  const body = $('body'), panel = document.querySelector('.panel'), at = [body.scrollTop, panel.scrollTop], focus = document.activeElement?.id;
  body.replaceChildren(...TABS[tab]());
  [body.scrollTop, panel.scrollTop] = at;
  if (focus) $(focus)?.focus({ preventScroll: true });
}
function renderTabs() {
  $('tabs').replaceChildren(...Object.keys(TABS).map(t => el('button', {
    type: 'button', role: 'tab', id: 't-' + t, 'aria-selected': String(t === tab), onclick: () => openTab(t),
  }, t)));
}
function openTab(t) { if (tab !== t) { tab = t; $('body').scrollTop = 0; } renderTabs(); renderBody(); }

const thumbs = {};
for (const [k, name] of Object.entries(PATTERNS)) {
  const c = el('canvas', { width: 180, height: 180 });
  const btn = el('button', { type: 'button', role: 'radio', onclick: () => {
    if (k === S.pattern) return;
    // Each pattern keeps its own clock, so switching never makes it jump.
    const from = thumbs[S.pattern].clock, to = thumbs[k].clock;
    for (const key in from) { from[key] = clock[key]; clock[key] = to[key]; }
    S.pattern = k; band = 0; wipe = null; changed(); refresh();
  } }, c, name);
  thumbs[k] = { ctx: c.getContext('2d'), btn, clock: newClock() };
  $('patterns').append(btn);
}

/* ---------- timeline ---------- */
const PPS = 76;
let head;
function renderTrack() {
  const track = $('track'), w = S.words;
  track.classList.toggle('off', !w.on);
  head = el('div', { class: 'head' });
  const pull = (obj, key, min, max, cls, title, size) => {
    const h = el('div', { class: 'pull ' + cls, title });
    let start;
    h.addEventListener('pointerdown', () => { start = obj[key]; });
    dragging(h, (ev, e0) => {
      obj[key] = Math.round(clamp(start + (ev.clientX - e0.clientX) / PPS, min, max) * 10) / 10;
      size(); changed(); syncs.forEach(f => f());
    });
    return h;
  };
  const kids = [head];
  if (w.items.length) {
    const lead = el('div', { class: 'space' }), size = () => { lead.style.width = w.lead * PPS + 'px'; };
    size();
    kids.push(lead, pull(w, 'lead', 0, 600, 'rest', 'Drag to wait before the first message', size));
  }
  w.items.forEach((m, i) => {
    const clip = el('button', { type: 'button', class: 'clip' + (i === msg ? ' sel' : ''), onclick: () => {
      msg = i; clock.words = startOf(i) + Math.min(.5, m.dur / 2); openTab('Words'); renderTrack();
    } }, m.text || 'Empty');
    const space = el('div', { class: 'space' });
    const size = () => { clip.style.width = m.dur * PPS + 'px'; space.style.width = m.gap * PPS + 'px'; };
    size();
    kids.push(clip, pull(m, 'dur', .1, 600, '', 'Drag to change how long it shows', size), space, pull(m, 'gap', 0, 600, 'rest', 'Drag to change the pause', size));
  });
  kids.push(el('button', { type: 'button', class: 'add', onclick: () => {
    w.items.push(newMessage('New message'));
    w.on = true; msg = w.items.length - 1; clock.words = startOf(msg) + .5;
    changed(); openTab('Words'); renderTrack();
    const t = $('msgtext'); t.focus({ preventScroll: innerWidth < 860 }); t.select();
    $('scroller').scrollLeft = 1e6;
  } }, 'Add message'));
  track.replaceChildren(...kids);
}
const startOf = i => S.words.items.slice(0, i).reduce((s, m) => s + m.dur + m.gap, S.words.lead);
function syncTime() {
  const total = wordsLength(S.words);
  head.style.transform = `translateX(${clock.words * PPS}px)`;
  $('clock').textContent = `${clock.words.toFixed(1)} / ${total.toFixed(1)} s`;
  breathDot?.();
}

/* ---------- transport ---------- */
function setPlaying(v) {
  playing = v;
  const s = svg('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' });
  s.append(svg('path', { d: v ? 'M3 2h3.5v12H3zM9.5 2H13v12H9.5z' : 'M4 1.5v13l10-6.5z' }));
  $('play').replaceChildren(s);
  $('play').setAttribute('aria-label', v ? 'Pause' : 'Play');
}
$('play').onclick = () => setPlaying(!playing);
$('undo').onclick = undo;
$('full').onclick = () => $('stage').requestFullscreen().catch(() => toast('Full screen is not available here'));
$('full').hidden = !document.fullscreenEnabled;
document.addEventListener('fullscreenchange', layout);
const evenPx = v => Math.max(64, Math.round(v / 2) * 2);
function renderFrames() {
  segmented($('frames'), Object.fromEntries(Object.keys(FRAMES).map(k => [k, k])), S.frame, k => { S.frame = k; changed(); renderFrames(); layout(); });
  const side = (key, label) => el('input', {
    type: 'number', min: 64, max: 7680, step: 2, value: S.custom[key], 'aria-label': label,
    onchange: e => { S.custom[key] = evenPx(clamp(+e.target.value || 1080, 64, 7680)); e.target.value = S.custom[key]; changed(); layout(); },
  });
  $('custom').hidden = S.frame !== 'Custom';
  $('custom').replaceChildren(side('w', 'Width in pixels'), '×', side('h', 'Height in pixels'), 'px');
}
addEventListener('keydown', e => {
  if (rec || $('dlg').open || e.target.closest?.('input:not([type=range]), textarea, select')) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
  else if (e.key === ' ' && !e.target.closest?.('button, [role=button], summary')) { e.preventDefault(); setPlaying(!playing); }
});

/* ---------- touching the pattern ---------- */
view.addEventListener('pointerdown', e => {
  if (rec) return;
  const words = tab === 'Words', o = words ? styleNow() : look(), box = view.getBoundingClientRect();
  const from = { x: o.x, y: o.y, curve: o.curve, density: o.density };
  let moved = false;
  const move = ev => {
    const dx = (ev.clientX - e.clientX) / box.width, dy = (ev.clientY - e.clientY) / box.height;
    if (!moved && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 5) return;
    moved = true;
    if (words) {
      // Snaps to the middle, so centring by hand is easy.
      const snap = v => (Math.abs(v) < .015 ? 0 : v);
      o.x = Math.round(snap(clamp(from.x + dx, -1, 1)) * 1000) / 1000; o.y = Math.round(snap(clamp(from.y - dy, -1, 1)) * 1000) / 1000;
    } else {
      o.curve = Math.round(clamp(from.curve + dx * 1.2, -.4, 1.4) * 100) / 100;
      o.density = Math.round(clamp(from.density * Math.exp(-dy * 2), .2, 6) * 100) / 100;
    }
    $('hint').classList.add('gone');
    syncs.forEach(f => f()); changed();
  };
  const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
});
view.addEventListener('dblclick', e => {
  if (rec) return;
  const b = view.getBoundingClientRect(), m = Math.min(b.width, b.height) / 2;
  $('hint').classList.add('gone');
  turnToGold((e.clientX - b.left - b.width / 2) / m, -(e.clientY - b.top - b.height / 2) / m);
});

/* ---------- export lock ----------
   The export code ships encrypted in export.locked.js. The password is the key, so it appears nowhere in this project. */
const fromBase64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
async function unlockExport(password) {
  const { salt, iv, rounds, data } = window.LOCKED_EXPORT;
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: fromBase64(salt), iterations: rounds }, raw, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const code = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(iv) }, key, fromBase64(data));
  document.head.append(el('script', { textContent: new TextDecoder().decode(code) }));
}
$('export').onclick = () => {
  if (window.openExport) return window.openExport();
  if (!window.LOCKED_EXPORT) return toast('Export is not set up yet. Run lock-export.mjs first.');
  if (!window.crypto?.subtle) return toast('Export needs a secure (https) address');
  $('lockerror').hidden = true;
  $('lock').showModal();
};
$('lockclose').onclick = () => $('lock').close();
$('lock').addEventListener('close', () => { $('password').value = ''; });
$('lockform').onsubmit = async e => {
  e.preventDefault();
  const go = $('unlock');
  go.disabled = true; go.textContent = 'Checking';
  $('lockerror').hidden = true;
  try {
    await unlockExport($('password').value);
    $('lock').close();
    window.openExport();
  } catch {
    $('lockerror').hidden = false;
    $('password').select();
  } finally {
    go.disabled = false; go.textContent = 'Unlock';
  }
};

let toastTimer;
function toast(text) {
  $('toast').textContent = text; $('toast').classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('on'), 3200);
}

/* ---------- start ---------- */
function refresh() {
  msg = clamp(msg, 0, Math.max(0, S.words.items.length - 1));
  for (const [k, t] of Object.entries(thumbs)) t.btn.setAttribute('aria-checked', String(k === S.pattern));
  renderTabs(); renderBody(); renderTrack(); renderFrames(); layout(); showRisk();
}
addEventListener('pagehide', commit);
new ResizeObserver(layout).observe($('stage'));
loadFonts();
setPlaying(playing);
refresh();
setTimeout(() => $('hint').classList.add('gone'), 9000);
requestAnimationFrame(tick);
