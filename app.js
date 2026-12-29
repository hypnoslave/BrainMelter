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

/* Phones and narrow windows get their own layout: preview on top, tabs at the bottom, settings in between. */
const phone = matchMedia('(max-width: 860px), (max-height: 520px) and (pointer: coarse)');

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
  points: ['Points', 3, 16, 1, { hard: [2, 60] }],
  tip: ['Point depth', 0, .9, .01, { ...PCT, hard: [-1, .98] }],
  petal: ['Rounded', 0, 1, .01, { ...PCT, hard: [0, 2] }],
  eyeGap: ['Distance between centres', .1, 1.5, .01, { ...PCT, hard: [.02, 5] }],
  swirl: ['Swirl', -3, 3, .02, { hard: [-20, 20] }],
  fold: ['Mirror slices', 0, 24, 1, { hard: [0, 120] }],
  ripple: ['Ripple', 0, 1, .01, { ...PCT, hard: [-4, 4] }],
  rippleCount: ['Ripple count', .5, 12, .1, { hard: [0, 60] }],
  rippleSpeed: ['Ripple speed', -2, 2, .05, { unit: '/s', hard: [-20, 20] }],
  wobble: ['Wobble', 0, 1, .01, { ...PCT, hard: [-2.4, 2.4] }],
  wobbleCount: ['Wobble count', 1, 16, 1, { hard: [0, 60] }],
  wobbleSpeed: ['Wobble speed', -2, 2, .05, { unit: '/s', hard: [-20, 20] }],
  soft: ['Soft edges', 0, 1, .01, { ...PCT, hard: [0, 2] }],
  softGrow: ['Softer toward the rim', 0, 1, .01, { ...PCT, hard: [0, 5] }],
  relief: ['Shading', 0, 1, .01, { ...PCT, hard: [0, 4] }],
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
  far: ['How far it goes', -10, 10, .1, { hard: [-1000, 1000] }],
  farTurn: ['Rotate on the way', -720, 720, 5, { ...DEG, hard: [-36000, 36000] }],
  farZoom: ['Zoom on the way', .2, 5, .05, { unit: '×', hard: [.01, 100] }],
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
const MIX = {
  amount: ['Opacity', 0, 1, .01, { ...PCT, to: 0 }],
  reach: ['Area size', 0, 2, .01, { ...PCT, hard: [0, 10] }],
  edge: ['Area softness', 0, 1, .01, { ...PCT, hard: [0, 4] }],
  slices: ['Slices', 1, 24, 1, { hard: [1, 120] }],
  areaTurn: ['Turn the area', -180, 180, 1, { ...DEG, hard: [-36000, 36000] }],
  glass: ['Glass bend', -1, 1, .01, { ...PCT, hard: [-10, 10] }],
};
const FX = {
  bloom: ['Glow', 0, 1, .01, { ...PCT, hard: [0, 4] }],
  bloomSize: ['Glow size', .05, 1.5, .01, { ...PCT, hard: [.01, 4] }],
  split: ['Colour split', 0, 1, .01, { ...PCT, hard: [0, 8] }],
  zoomBlur: ['Zoom blur', 0, 1, .01, { ...PCT, hard: [0, 2.4] }],
  trail: ['Afterimage', 0, 1, .01, { ...PCT, hard: [0, 1] }],
  trailTime: ['Fades within', .05, 4, .05, { ...SEC, hard: [.02, 30] }],
  trailZoom: ['Grows on the way', -1, 1, .02, { hard: [-10, 10] }],
  trailTurn: ['Turns on the way', -180, 180, 1, { unit: '°/s', hard: [-3600, 3600] }],
  trailHue: ['Changes colour on the way', -360, 360, 5, { unit: '°/s', hard: [-3600, 3600] }],
  cutSize: ['Cut-out size', .1, 2, .01, { ...PCT, hard: [.01, 10] }],
  cutTurn: ['Turn the cut-out', -180, 180, 1, { ...DEG, hard: [-36000, 36000] }],
};
const BEAT = {
  bpm: ['Tempo', 40, 200, 1, { unit: '/min', hard: [10, 400], anim: false }],
  shift: ['First beat at', 0, 2, .01, { ...SEC, hard: [0, 60], anim: false }],
  sharp: ['Sharpness', 0, 1, .01, { ...PCT, anim: false }],
  zoom: ['Size', 0, .6, .01, { ...PCT, hard: [-.9, 4], anim: false }],
  glow: ['Glow', 0, 1, .01, { ...PCT, hard: [0, 4], anim: false }],
  push: ['Spin in steps', 0, 1, .01, { ...PCT, hard: [-3, 5], anim: false }],
  hue: ['Colour shift', -180, 180, 1, { ...DEG, hard: [-3600, 3600], anim: false }],
  bright: ['Brightness', -.5, .5, .01, { ...PCT, hard: [-1, 4], anim: false }],
  split: ['Colour split', 0, 1, .01, { ...PCT, hard: [0, 8], anim: false }],
  words: ['Size of the words', 0, .5, .01, { ...PCT, hard: [-.9, 4], anim: false }],
  tickVolume: ['Volume of the beat sound', 0, 1, .01, { ...PCT, hard: [0, 3], anim: false }],
};
const COLOURS = {
  coreColor: 'Dot colour', vigColor: 'Corner colour', color: 'Word colour', outlineColor: 'Outline colour', glowColor: 'Shadow or glow colour',
  tintColor: 'Which colour', rimColor: 'Border colour', keyColor: 'Colour to remove',
  back: 'Background colour', key: 'Screen colour', boxFill: 'Box colour', boxBorderColor: 'Border colour', boxColor: 'Answer colour', c: 'Band colour',
};
const BAND = { w: ['Band width'], a: ['Band opacity'] };
const nameOf = key => COLOURS[key] || (LOOK[key] || STYLE[key] || MIX[key] || FX[key] || BAND[key] || FILE[key])[0];
const MOVES = { snap: 'Snap', fade: 'Fade', zoom: 'Zoom', up: 'Rise', down: 'Drop', left: 'Slide left', right: 'Slide right', spin: 'Spin' };
const CAPS = { none: 'As typed', upper: 'ALL CAPITALS', lower: 'all lowercase' };
const ALIGN = { left: 'Left', center: 'Centre', right: 'Right' };
const BACKING = { colour: 'One colour', clear: 'See-through', green: 'Green screen' };
const CUTS = { none: 'Whole frame', circle: 'Circle', heart: 'Heart', star: 'Star' };
const EVERY = { .5: 'Twice a beat', 1: 'Every beat', 2: 'Every second beat', 4: 'Every fourth beat', 8: 'Every eighth beat' };
const FOLLOW = { tempo: 'The tempo', music: 'The bass of the music' };
const FORMATS = { mp4: 'MP4 video', gif: 'GIF', webm: 'WebM video' };
const REVEAL = { all: 'All at once', letters: 'Letter by letter', words: 'Word by word', single: 'One word at a time' };

/* ---------- state ---------- */
const KEY = 'midasspiral.v1'; // from before the project was renamed: another key would lose every saved look
const TRAVEL = { one: 'One way', both: 'Go and return', forever: 'Forever' };
const PATTERNS = { spiral: 'Spiral', heart: 'Hearts', wide: 'Whirl', star: 'Star' };
const EYES = { 1: 'One', 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six', pair: 'Two, one flows into the other' };
const MAX_LAYERS = 8;
/* under: it lies behind the main pattern. The main pattern has these settings too, in S.over, for what lies behind it. */
const layerDefaults = () => ({ off: false, under: false, mode: 'blend', amount: 1, area: 'all', reach: .6, edge: .1, slices: 6, areaTurn: 0, glass: 0 });
const FRAMES = { '9:16': 9 / 16, '4:5': 4 / 5, '1:1': 1, '16:9': 16 / 9, Custom: 0 };
const bandsOf = colours => colours.map(c => ({ c, w: 1, a: 1 }));
/* Every second band clear, so what lies below shows through the gaps. */
const gaps = bands => bands.map((b, i) => ({ ...b, a: i % 2 ? 0 : 1 }));
/* New colours keep the see-through bands of the old ones, and the widths when there are as many bands. */
const keepClear = (bands, old) => bands.map((b, i) => ({ ...b, a: old[i % old.length].a, w: bands.length === old.length ? old[i].w : b.w }));
const PALETTES = {
  Midas: ['#f7c437', '#000000'],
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
/* What every type of one spiral has in common: its colours and its finish. Shape and motion stay with each type. */
const WORN = ['drift', 'hue', 'sat', 'bright', 'contrast', 'relief', 'light', 'shine', 'shineSize', 'vignette', 'vigStart', 'vigColor'];
function wear(to, from) {
  if (to === from) return to;
  const mods = { ...to.mods };
  to.bands = from.bands;
  for (const k of WORN) { to[k] = from[k]; delete mods[k]; if (from.mods?.[k]) mods[k] = from.mods[k]; }
  if (Object.keys(mods).length) to.mods = mods; else delete to.mods;
  return to;
}
function share(s) { for (const o of [s, ...s.mix]) for (const l of Object.values(o.looks)) wear(l, o.looks[o.pattern]); }
const FINISH = { flat: { relief: 0, vignette: 0 }, soft: { relief: .25, shine: .15, vignette: .08 }, solid: { relief: .5, shine: .55, vignette: .15 } };
const GOLDS = ['#f7c437', '#5b3204', '#ffe596', '#a86a0c', '#fbd45c', '#3a1d02', '#d9971c', '#fff3c9'];
const newMessage = (text, dur = 1.5, gap = 1, type = false) => ({ text, dur, gap, type, answer: '' });

const plainLook = () => ({
  zoom: 1, x: 0, y: 0, angle: 0, stretch: 1, mirror: false,
  hWidth: 1.13, hLobe: 1.11, hCleft: .97, hBelly: .5, hTip: .96,
  soft: .05, softGrow: 0, relief: 0, light: 326, shine: .55, shineSize: 7,
  core: 0, coreColor: '#000000', vignette: 0, vigStart: .35, vigColor: '#000000', grain: 0,
  hue: 0, sat: 1, bright: 1, contrast: 1, drift: 0, turn: 0, breathZoom: 0,
  points: 5, tip: .4, petal: 0, eyes: '1', eyeGap: .6, swirl: 0, fold: 0, ripple: 0, rippleCount: 4, rippleSpeed: .3, wobble: 0, wobbleCount: 5, wobbleSpeed: .2,
  travel: 'one', far: 2, farTurn: 0, farZoom: 1, trip: { in: 5, hold: 0, out: 5, rest: 0, ease: 'smooth' },
});

function defaults() {
  return {
    v: 2, pattern: 'spiral', frame: '9:16', custom: { w: 1080, h: 1350 },
    ex: { format: 'mp4', runs: 1, seconds: 12, loop: true, short: 1080, fps: 60, mbps: 12, sound: true, kbps: 192, gifShort: 480, gifFps: 25, dither: .5 },
    looks: {
      spiral: { ...plainLook(), bands: bandsOf(PALETTES.Midas), arms: 2, density: 2.4, curve: .6, flow: .35, depth: .4, breath: { in: 2.1, hold: 0, out: 2.1, rest: 0, ease: 'smooth' } },
      heart: { ...plainLook(), bands: bandsOf(PALETTES.Midas), arms: 0, density: 1.3, curve: .1, flow: .3, depth: .2, breath: { in: 2.1, hold: 0, out: 2.1, rest: 0, ease: 'smooth' } },
      wide: { ...plainLook(), bands: bandsOf(PALETTES.Midas), arms: 2, density: .75, curve: 0, flow: .35, depth: .45, breath: { in: 2, hold: 0, out: 2, rest: 0, ease: 'smooth' } },
      star: { ...plainLook(), bands: bandsOf(PALETTES.Midas), arms: 1, density: 1.7, curve: .35, swirl: .5, flow: .35, depth: .25, breath: { in: 2.1, hold: 0, out: 2.1, rest: 0, ease: 'smooth' } },
    },
    mix: [], over: layerDefaults(), fx: {
      back: '#000000', backing: 'colour', key: '#00ff00', cut: 'none', cutSize: 1, cutTurn: 0, bloom: 0, bloomSize: .5, split: 0, zoomBlur: 0,
      trail: 0, trailMode: 'light', trailTime: .6, trailZoom: 0, trailTurn: 0, trailHue: 0,
    },
    beat: { on: false, bpm: 120, shift: 0, follow: 'tempo', every: '1', pulse: 'kick', sharp: .3, zoom: .06, glow: .25, push: 0, hue: 0, bright: 0, split: 0, words: .08, tick: 'none', tickVolume: .5 },
    sound: soundDefaults(),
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
  for (const l of Object.values(s.looks)) if (l.trip && 'on' in l.trip) { l.travel ??= l.trip.on ? 'both' : 'one'; delete l.trip.on; }
  // Shading used to be on from the start. Where nobody changed it, it follows the new flat default.
  if (!s.v) for (const o of [s, ...s.mix || []]) for (const [k, l] of Object.entries(o.looks)) {
    if (l.relief === ({ spiral: .45, star: .4 }[k] || 0) && l.vignette === .15 && !l.mods?.relief && !l.mods?.vignette) Object.assign(l, FINISH.flat);
  }
  fill(s, d);
  for (const m of s.mix) {
    fill(m, layerDefaults());
    for (const k in m.looks) fill(m.looks[k], d.looks[k] || fileLook());
    m.looks[m.pattern] ??= d.looks[m.pattern] || fileLook();
  }
  for (const o of [s, ...s.mix]) for (const l of Object.values(o.looks)) for (const b of l.bands) b.a ??= 1;
  for (const o of s.sound.more) fill(o, newTrack());
  for (const m of w.items) { fill(m, newMessage('')); if (m.own) fill(m.own, d.words.style); }
  if (!(s.frame in FRAMES)) s.frame = '9:16';
  share(s);
  return s;
}
function stored(key) { try { return localStorage.getItem(key); } catch { return null; } }
function load() {
  try {
    const text = localStorage.getItem(KEY), s = JSON.parse(text);
    // Each type had its own colours before. Keep that save, as only the open type's colours carry over.
    if (s && !s.v) localStorage.setItem(KEY + '.before-shared-colours', text);
    if (s && s.looks && ['spiral', 'heart', 'wide'].every(k => s.looks[k]) && s.words) return normalise(s);
  } catch { /* unreadable save: start fresh */ }
  return defaults();
}
/* What this tab last read or wrote in the storage that all tabs share. Anything else there comes from another tab. */
let known = stored(KEY), saving = true, told = false;
let S = load();
let tab = 'Colour', band = 0, msg = 0, playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
const calm = !playing;
/* Pattern 0 is the bottom one, kept in S itself; S.mix holds the ones laid over it. The tabs edit the chosen layer. */
let layer = 0;
const owner = () => S.mix[layer - 1] || S;
const look = () => owner().looks[owner().pattern];
const patternNow = () => owner().pattern;
const isFile = () => patternNow() === 'file';
/* The numbers of all layers from back to front. 0 is the main pattern. */
const ordered = (s = S) => { const all = s.mix.map((_, i) => i + 1), back = i => s.mix[i - 1].under; return [...all.filter(back), 0, ...all.filter(i => !back(i))]; };
const layerNo = i => ordered().indexOf(i) + 1;
const kindName = x => (x.pattern === 'file' ? MEDIA[x.look.media] : PATTERNS[x.pattern]);
const styleNow = () => S.words.items[msg]?.own || S.words.style;

/* Undo keeps whole snapshots; edits closer than 500 ms count as one step. */
let history = [], ahead = [], saved = JSON.stringify(S), saveTimer;
function changed() {
  share(S);
  keepTime(S);
  showFinish();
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
  ahead.length = 0;
  saved = now;
  store(); showSteps();
  loadFonts();
}
/* One step back, or forward again: takes a snapshot from one list and puts the present one on the other. */
function travel(from, to) {
  commit();
  if (!from.length) return;
  to.push(saved);
  saved = from.pop();
  S = JSON.parse(saved);
  store(); showSteps();
  wipe = null;
  refresh();
}
const undo = () => travel(history, ahead), redo = () => travel(ahead, history);
function showSteps() { $('undo').disabled = !history.length; $('redo').disabled = !ahead.length; }

/* ---------- keeping designs ---------- */
const OWN = KEY + '.own', SHARED = KEY + '.shared', BY = KEY + '.by'; // earlier designs, the shared one opened last, and the tab that saved last
const thisTab = Math.random().toString(36).slice(2, 10);
/* Saves the design. When another tab has saved one in the meantime, that one goes to the earlier designs instead of getting lost. */
function store() {
  try {
    const there = localStorage.getItem(KEY);
    if (there && there !== known && there !== saved) {
      keepDesign(there, localStorage.getItem(BY));
      if (!told) toast(`BrainMelter is open in another tab too. The design from there is kept under ${phone.matches ? 'Pattern, All settings' : 'File'}.`, true);
      told = true;
    }
    localStorage.setItem(KEY, saved); localStorage.setItem(BY, thisTab);
    known = saved; saving = true;
  } catch {
    if (saving) toast('This browser cannot save your design, so it is gone when you close the page. Export all settings to keep it.', true);
    saving = false;
  }
}
/* Designs that something else took the place of, oldest first: { text, at: time, by: other tab }. Before, this was a single design. */
function keptDesigns() {
  try { const v = JSON.parse(localStorage.getItem(OWN)); return Array.isArray(v) ? v : v ? [{ text: JSON.stringify(v), at: 0 }] : []; } catch { return []; }
}
function keepDesign(text, by = '') {
  const list = keptDesigns().filter(x => x.text !== text && !(by && x.by === by)); // one for each tab
  list.push({ text, at: Date.now(), by });
  if (list.length > 6) list.splice(1, list.length - 6); // the oldest is most likely the one with the most work in it
  localStorage.setItem(OWN, JSON.stringify(list));
}
/* A shared design that nobody changed need not be kept: its link still opens it. */
const keepPresent = () => { if (stored(SHARED) !== saved) keepDesign(saved); };
function bringBack(x) {
  commit();
  try {
    keepPresent();
    const list = keptDesigns().filter(o => o.text !== x.text);
    if (list.length) localStorage.setItem(OWN, JSON.stringify(list)); else localStorage.removeItem(OWN);
  } catch { /* storage full: Undo still has it */ }
  replaceAll(normalise(JSON.parse(x.text)), 'Your design is back');
}

/* Canvas text does not trigger web font loading by itself, and accented letters live in separate font files. */
function loadFonts() {
  const jobs = S.words.items.map(m => [m.own || S.words.style, m]);
  return Promise.all(jobs.map(([s, m]) => {
    const all = m.text + m.answer + s.holder;
    return document.fonts.load(fontCss(s, 40), all + all.toLocaleUpperCase() + all.toLocaleLowerCase() || 'A').catch(() => {});
  }));
}

/* ---------- beat ---------- */
/* Animated values that follow the beat count in beats. Their seconds come from the tempo. */
function keepTime(s) {
  const every = o => { for (const m of Object.values(o?.mods || {})) if (m.beats) m.sec = clamp(m.beats * 60 / s.beat.bpm, .02, 3600); };
  every(s.over);
  for (const o of [s, ...s.mix]) { every(o); for (const l of Object.values(o.looks)) { every(l); l.bands.forEach(every); } }
  [s.fx, s.words.style, ...s.words.items.map(m => m.own)].forEach(every);
}
/* Seconds between two pushes. A looped video gets a whole number of them. */
function pushSec(b, D) {
  const p = b.every * 60 / b.bpm;
  return D ? D / Math.max(1, Math.round(D / p)) : p;
}
/* How hard the beat pushes at a moment, 0..1. */
function beatAt(b, t, D) {
  if (!b.on) return 0;
  return followsBass(b) ? bassAt(t) : pulseAt(b.pulse, b.sharp, (t - b.shift) / pushSec(b, D));
}

/* ---------- flash safety: warn, never block ---------- */
const EASE_PEAK = { smooth: Math.PI / 2, straight: 1, soft: 3, sharp: 3, spring: 4.7 }; // fastest moment against the average
/* Values that do nothing in the current way of travelling. */
const idle = (l, key) => (l.travel === 'both' ? key === 'flow' : ['far', 'farTurn', 'farZoom'].includes(key))
  || (l.travel === 'forever' && ['depth', 'breathZoom'].includes(key));
/* A quick answer from the numbers alone: does any one layer, value or word flash too fast by itself? */
function flashGuess(s) {
  const limit = 1 / 3;
  const fast = (o, l) => Object.entries(o.mods || {}).some(([key, m]) => m.sec < limit && !(l && idle(l, key)));
  const words = s.words?.on && s.words.items.some(m => { const st = m.own || s.words.style; return fast(st) || (st.blink && st.blinkOn + st.blinkOff < limit); });
  const b = s.beat, pulses = b?.on && !followsBass(b) ? b.bpm / 60 / b.every * (b.pulse === 'heart' ? 2 : 1) : 0;
  const jolt = pulses > 3 && (Math.abs(b.bright) >= .1 || b.glow >= .3 || Math.abs(b.hue) >= 30);
  return !!words || jolt || fast(s.fx) || stack(s).filter(shown).some(({ look: l, mix }) => {
    const top = k => Math.max(Math.abs(l[k]), Math.abs(l.mods?.[k]?.to ?? 0));
    const b = l.breath, t = l.trip, away = Math.max(...[l.farZoom, l.mods?.farZoom?.to ?? 1].map(z => Math.abs(Math.log(z))));
    const swing = l.travel === 'forever' ? 0 : top('density') * top('depth') * Math.PI / Math.min(b.in, b.out) * .6;
    const travel = l.travel === 'both' ? (top('far') + top('farTurn') / 360 * top('arms') + away * top('density')) * EASE_PEAK[t.ease] / Math.min(t.in, t.out) : top('flow');
    const waves = 2 * Math.PI * top('density') * (.35 * top('ripple') * top('rippleSpeed') + .4 * top('wobble') * top('wobbleSpeed'));
    const share = mix ? Math.min(1, Math.max(mix.amount, mix.mods?.amount?.to ?? 0)) : 1;
    const passes = share * (travel + top('turn') / 360 * top('arms') + swing + waves) * Math.floor(l.bands.length / 2);
    return passes > 3 || fast(l, l) || l.bands.some(x => fast(x)) || (!!mix && fast(mix));
  });
}
/* Layers can flash together in ways no formula catches, so the finished picture is measured too: small, at four
   moments, one second each. A flash is a pair of opposite brightness changes of a tenth or more. The limit is
   three in a second; this already warns on reaching it over a twentieth of the picture, as the moments are samples. Yields between frames so it can run in slices. */
let meterGl;
/* Takes picture after picture and marks in `over` the points that flashed too often. */
function flashCounter(over) {
  const n = over.length, peak = new Float32Array(n), way = new Int8Array(n), turns = new Uint8Array(n);
  let first = true;
  return d => {
    for (let i = 0; i < n; i++) {
      const y = .2126 * linear[d[i * 4]] + .7152 * linear[d[i * 4 + 1]] + .0722 * linear[d[i * 4 + 2]], gap = y - peak[i];
      if (first) peak[i] = y;
      else if (gap * way[i] > 0) peak[i] = y;
      else if (Math.abs(gap) >= .1 && Math.min(y, peak[i]) < .8) { way[i] = Math.sign(gap); peak[i] = y; if (++turns[i] > 5) over[i] = 1; }
    }
    first = false;
  };
}
const linear = Float32Array.from({ length: 256 }, (_, i) => toLinear(i / 255)), shareOf = over => over.reduce((sum, x) => sum + x, 0) / over.length;
function* flashMeter(s) {
  const a = frameRatio(), w = Math.max(8, Math.round(Math.sqrt(3600 * a))), h = Math.max(8, Math.round(w / a)), n = w * h, fps = 30;
  const c = el('canvas', { width: w, height: h }), ctx = c.getContext('2d', { willReadFrequently: true });
  const layers = stack(s).filter(shown), over = new Uint8Array(n);
  meterGl ??= new PatternRenderer();
  let now = 0;
  const move = dt => { layers.forEach(x => advance(x.clock, resolveLook(x.look, x.clock.all), dt, 0, {}, s.beat)); now += dt; };
  for (const start of [0, 3.7, 8.3, 14.9]) {
    while (now < start) move(1 / fps);
    const see = flashCounter(over);
    for (let f = 0; f <= fps; f++) {
      const { drawn, fx } = picture(s, layers, now, 0, null, '~');
      ctx.drawImage(meterGl.draw(w * 4, h * 4, drawn, { ...fx, trail: 0 }), 0, 0, w, h); // an afterimage only softens flashes
      see(ctx.getImageData(0, 0, w, h).data);
      move(1 / fps);
      yield;
    }
  }
  return shareOf(over) > .05;
}
/* The meter cannot run ahead through a video, so while one plays the preview itself is watched, second by second. */
const live = { bad: false, clean: 0, since: 0, last: 0, over: null, see: null, ctx: null };
function watchFlashes(now) {
  if (!stack().some(x => x.pattern === 'file' && x.look.media === 'video' && shown(x))) { if (live.bad) { live.bad = false; showRisk(); } live.see = null; return; }
  if (now - live.last < 30) return;
  live.last = now;
  live.ctx ??= el('canvas', { width: 48, height: 48 }).getContext('2d', { willReadFrequently: true });
  if (!live.see || now - live.since > 1000) {
    if (live.see) {
      const bad = shareOf(live.over) > .05, was = live.bad;
      live.clean = bad ? 0 : live.clean + 1;
      live.bad = bad || (live.bad && live.clean < 8);
      if (live.bad !== was) $('risk').hidden = !riskNow();
    }
    live.over = new Uint8Array(48 * 48); live.see = flashCounter(live.over); live.since = now;
  }
  live.ctx.drawImage(view, 0, 0, 48, 48);
  live.see(live.ctx.getImageData(0, 0, 48, 48).data);
}
const pictureOf = s => JSON.stringify([s.pattern, s.looks[s.pattern], s.over, s.mix, s.fx, s.beat, frameRatio()]);
let meter = null, meterTimer, measured = { of: '', bad: false };
const riskNow = () => flashGuess(S) || measured.bad || live.bad;
function flashRisk(s = S) {
  if (flashGuess(s) || (s === S && live.bad)) return true;
  if (pictureOf(s) === measured.of) return measured.bad;
  const run = flashMeter(s);
  let r; do r = run.next(); while (!r.done);
  return r.value;
}
function showRisk() {
  $('risk').hidden = !riskNow();
  meter = null;
  clearTimeout(meterTimer);
  meterTimer = setTimeout(() => {
    const of = pictureOf(S);
    if (of !== measured.of) meter = { of, run: flashMeter(structuredClone({ pattern: S.pattern, looks: S.looks, over: S.over, mix: S.mix, fx: S.fx, beat: S.beat })) };
  }, 400);
}
/* A few milliseconds of measuring per drawn frame, so the preview stays smooth. */
function runMeter() {
  const until = performance.now() + 4;
  while (meter && performance.now() < until) {
    const r = meter.run.next();
    if (!r.done) continue;
    measured = { of: meter.of, bad: r.value };
    meter = null;
    $('risk').hidden = !riskNow();
  }
}

/* ---------- drawing loop ---------- */
let stageGl, thumbGl, clearGl, frontGl;
try { stageGl = new PatternRenderer(); thumbGl = new PatternRenderer(); }
catch (e) {
  $('hint').textContent = 'This page needs WebGL 2. Turn on hardware acceleration or try another browser.';
  throw e;
}
const view = $('view'), vctx = view.getContext('2d');
/* mix: the clocks of the layers above, made when needed.
   swell: how much of the breathing shows, 0..1; null means take it from the look at once. */
const newClock = () => ({ phase: 0, trip: 0, swell: null, breath: 0, drift: 0, turn: 0, ripple: 0, wobble: 0, all: 0, mix: null });
const clock = { ...newClock(), words: 0 };
/* Every layer with its pattern, look and clock. The main pattern comes first; ordered() tells how they lie. */
const stack = (s = S) => [
  { pattern: s.pattern, look: s.looks[s.pattern], over: s.over || layerDefaults(), clock: s === S ? clock : newClock() },
  ...s.mix.map((mix, i) => ({ pattern: mix.pattern, look: mix.looks[mix.pattern], mix, clock: s === S ? ((clock.mix ??= [])[i] ??= { ...newClock(), all: clock.all }) : newClock() })),
];
const shown = x => !(x.mix || x.over).off;
const activeClock = () => stack()[layer].clock;
let wipe = null, rec = null, last = performance.now(), frameNo = 0;

const swellOf = l => (l.travel === 'forever' ? 0 : 1);
/* Speeds are added up step by step, so changing or animating a speed never makes the picture jump. */
function advance(c, l, dt, D = 0, fix = {}, beat = S.beat) {
  // Spinning in steps: faster on the beat and slower between, the same distance overall.
  const mean = beat?.on && beat.push && (followsBass(beat) ? bassMean() : pulseMean(beat.pulse, beat.sharp));
  const go = mean ? 1 + beat.push * (beatAt(beat, c.all, D) / mean - 1) : 1;
  if (l.travel === 'both') {
    // A looped video gets whole round trips, so it ends where it started.
    const len = breathLength(l.trip);
    c.trip += dt / (D ? D / Math.max(1, Math.round(D / len)) : len);
  } else c.phase += l.flow * dt * go;
  const swell = swellOf(l);
  c.swell = c.swell === null ? swell : c.swell + clamp(swell - c.swell, -Math.abs(dt), Math.abs(dt)); // fades over a second
  c.drift += l.drift / 60 * dt;
  c.turn += l.turn / 360 * dt * go;
  c.ripple += l.rippleSpeed * dt;
  c.wobble += l.wobbleSpeed * dt;
  c.breath += dt / breathLength(l.breath);
  for (const k in fix) c[k] += fix[k] * dt;
  c.all += dt;
}
/* For the main clock this moves the whole stack, so all layers stay in time, in videos too. */
function step(c, l, dt) {
  if (c !== clock) return advance(c, l, dt);
  const D = rec?.loop || 0, all = stack(), fixes = D ? (rec.fixes ??= all.map(x => loopFixes(x, D))) : [];
  all.forEach((x, i) => advance(x.clock, resolveLook(x.look, x.clock.all, D), dt, D, fixes[i]));
}
/* A loop is seamless when every motion completes whole cycles. This finds the small speed corrections that make it so. */
function loopFixes({ pattern, look: l }, D) {
  const n = Math.max(1, Math.round(D * (rec?.fps || S.ex.fps))), sum = newClock();
  for (let i = 0; i < n; i++) advance(sum, resolveLook(l, i * D / n, D), D / n, D);
  const whole = (v, key) => l.mods?.[key] ? Math.round(v) : v ? Math.sign(v) * Math.max(1, Math.round(Math.abs(v))) : 0;
  const same = symmetry(pattern, l), pair = pattern === 'file' && l.lay === 'tile' && (l.brick || l.flip) ? .5 : 1, fix = (key, value, k = 1) => (whole(sum[key] * k, value) / k - sum[key]) / D;
  return {
    phase: fix('phase', 'flow', pair), drift: fix('drift', 'drift'), turn: fix('turn', 'turn', same),
    ripple: fix('ripple', 'rippleSpeed'), wobble: fix('wobble', 'wobbleSpeed'), breath: fix('breath', 'breath'),
  };
}
/* How many times a pattern looks the same during one full turn. */
function symmetry(pattern, l) {
  const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
  if (l.stretch !== 1 || ['stretch', 'arms', 'points', 'fold', 'wobble', 'wobbleCount'].some(k => l.mods?.[k])) return 1;
  if (l.fold > 1) return l.fold;
  let n = l.eyes === 'pair' ? 1 : +l.eyes > 1 ? +l.eyes : pattern === 'heart' || pattern === 'file' ? 1 : pattern === 'star' ? gcd(l.points, l.arms) : l.arms;
  if (l.wobble) n = gcd(n, l.wobbleCount);
  return Math.max(1, n);
}
function drawClock(c, l) {
  const out = { ...c, breath: breathAt(l.breath, c.breath) * (c.swell ?? swellOf(l)), zoom: 1 };
  if (l.travel === 'both') {
    const k = (breathAt(l.trip, c.trip) + 1) / 2; // 0 at the start, 1 at the far end
    out.phase += l.far * k; out.turn += l.farTurn / 360 * k; out.zoom = l.farZoom ** k;
  }
  return out;
}
/* What to draw at moment t: every shown layer and the effects, with the push of the beat in them. `drawn` goes from back to front;
   `front` lies over the words. who: a mark for whoever plays the files apart from the preview, such as the flash meter. */
function picture(s, all, t, D, wipe, who = '') {
  const b = s.beat, p = beatAt(b, t, D), fx = { ...resolve(s.fx, t, D) }, keys = keysOf(all, who), covers = all.some(x => x.mix?.under && shown(x));
  if (fx.backing === 'green') fx.back = fx.key;
  if (p) { fx.bloom += b.glow * p; fx.split += b.split * p; }
  const made = all.map((x, i) => {
    if (!shown(x)) return null;
    const { pattern, look: own, clock: c, over: o } = x, at = {};
    let l = resolveLook(own, c.all, D), mix = x.mix, pic = null;
    // The main pattern mixes with what is behind it only when there is something to mix.
    if (o && (covers || o.amount !== 1 || o.mode !== 'blend' || o.area !== 'all' || o.mods)) mix = o;
    mix = mix ? resolve(mix, t, D) : null;
    if (pattern === 'file') {
      const now = fileNow(l, who ? t : showTime(), who ? 0 : filmLoop(), keys[i], who);
      if (!now) return null;
      ({ l, pic } = now); mix = { ...mix, amount: mix.amount * now.alpha };
    }
    Object.assign(at, drawClock(c, l));
    if (p) { l = { ...l, bright: l.bright * Math.max(0, 1 + b.bright * p), hue: l.hue + b.hue * p }; at.zoom *= Math.max(.02, 1 + b.zoom * p); }
    return { pattern, l, clock: at, wipe: wipe?.layer === i ? wipe : null, mix, pic, main: !!o, under: !!x.mix?.under, front: pattern === 'file' && own.front };
  }).filter(Boolean);
  return { drawn: [...made.filter(x => x.under), ...made.filter(x => x.main), ...made.filter(x => !x.under && !x.main && !x.front)], front: made.filter(x => x.front), fx, push: p };
}
const seeThrough = () => S.fx.backing === 'clear' && !rec?.flat;
/* dt: seconds since the last drawn frame. */
function compose(ctx, W, H, dt = 1 / 60) {
  const { drawn, front, fx, push } = picture(S, stack(), clock.all, rec?.loop, wipe), clear = seeThrough();
  const gl = clear ? (clearGl ??= new PatternRenderer(true)) : stageGl, image = gl.draw(W, H, drawn, fx, dt), cut = fx.cut !== 'none';
  if (clear) ctx.clearRect(0, 0, W, H);
  else if (cut) { ctx.fillStyle = fx.back; ctx.fillRect(0, 0, W, H); }
  ctx.save();
  if (cut) ctx.clip(outline(fx, W, H));
  ctx.drawImage(image, 0, 0);
  ctx.restore();
  ctx.save();
  if (push) { const k = Math.max(.02, 1 + S.beat.words * push); ctx.translate(W / 2, H / 2); ctx.scale(k, k); ctx.translate(-W / 2, -H / 2); }
  drawWords(ctx, W, H, S.words, clock.words);
  ctx.restore();
  for (const x of front) {
    // Over the words there is no pattern to look at, so ways of showing that need one count as everywhere.
    const { mode, area } = x.mix, mix = { ...x.mix, mode: 'blend', area: area in AREAS_FRONT ? area : 'all', glass: 0 };
    ctx.save();
    ctx.globalCompositeOperation = MODES_2D[mode];
    ctx.drawImage((frontGl ??= new PatternRenderer(true)).draw(W, H, [{ ...x, mix }]), 0, 0);
    ctx.restore();
  }
}
const MODES_2D = { blend: 'source-over', difference: 'difference', multiply: 'multiply', screen: 'screen', overlay: 'overlay', lighten: 'lighten', darken: 'darken', add: 'lighter', colour: 'color' };
const AREAS_FRONT = Object.fromEntries(['all', 'centre', 'outside', 'ring', 'slices'].map(k => [k, AREAS[k]]));
/* The edge of the cut-out. Hearts and stars use the outlines set in the Shape tab. */
let heartEdge = { key: '' };
function outline({ cut, cutSize, cutTurn }, W, H) {
  const path = new Path2D(), size = Math.min(W, H) / 2 * cutSize, n = 720;
  let radius = () => 1;
  if (cut === 'heart') {
    const l = S.looks.heart, key = [l.hWidth, l.hLobe, l.hCleft, l.hBelly, l.hTip].join();
    if (heartEdge.key !== key) { const r = heartTable(l); heartEdge = { key, r, most: Math.max(...r) }; }
    radius = a => heartEdge.r[Math.round(Math.abs(a > Math.PI ? 2 * Math.PI - a : a) / Math.PI * (HEART_N - 1))] / heartEdge.most;
  } else if (cut === 'star') {
    const l = S.looks.star, half = Math.PI / l.points, inner = Math.cos(half) * (1 - l.tip);
    radius = a => {
      const b = Math.abs((a + half) % (2 * half) - half), line = inner * Math.sin(half) / (inner * Math.sin(half - b) + Math.sin(b));
      return line + (inner + (1 - inner) * (.5 + .5 * Math.cos(l.points * a)) - line) * l.petal;
    };
  }
  for (let i = 0; i < n; i++) {
    const a = i / n * 2 * Math.PI, r = radius(a) * size, at = a + cutTurn * Math.PI / 180;
    path.lineTo(W / 2 + Math.sin(at) * r, H / 2 - Math.cos(at) * r);
  }
  path.closePath();
  return path;
}
const frameRatio = () => FRAMES[S.frame] || S.custom.w / S.custom.h;
function layout() {
  if (rec) return;
  const box = $('stage').getBoundingClientRect(), full = isFull();
  const pad = full ? 0 : phone.matches ? 8 : 24;
  // On phones: too short to stack Flat / Solid, play and full screen in one column.
  $('app').classList.toggle('short', !full && box.height < ($('sound').hidden ? 215 : 267));
  const fit = top => {
    let w = box.width - pad * 2, h = box.height - pad * 2 - top;
    if (!full) { const a = frameRatio(); if (w / h > a) w = h * a; else h = w / a; }
    return [w, h];
  };
  let top = 0, [w, h] = fit(0);
  // In a narrow window the picture goes below Flat / Solid instead of under it.
  if (!full && !phone.matches && (box.width - w) / 2 < $('finish').offsetWidth + 24 && (box.height - h) / 2 < 60) [w, h] = fit(top = 36);
  $('stage').style.paddingTop = top ? top + 'px' : '';
  const dpr = Math.min(devicePixelRatio || 1, 2);
  view.style.width = w + 'px'; view.style.height = h + 'px';
  const W = Math.max(2, Math.round(w * dpr)), H = Math.max(2, Math.round(h * dpr));
  if (view.width !== W || view.height !== H) { view.width = W; view.height = H; compose(vctx, W, H); }
}
function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(.1, (now - last) / 1000);
  last = now;
  if (awake !== (!!rec || (playing && isFull()))) keepAwake(!awake);
  runSound(); runFiles();
  if (rec) return rec.recorder ? recordFrame(now) : undefined;
  if (playing) {
    step(clock, null, dt);
    const total = wordsLength(S.words);
    clock.words = total ? (clock.words + dt) % total : 0;
    followSound();
  }
  if (wipe) { wipe.r += dt * (1.2 + wipe.r * 2.2); if (wipe.r > 5.5) wipe = null; }
  compose(vctx, view.width, view.height, playing ? dt : 1 / 60); // on pause an afterimage settles into the still picture
  drawThumbs(playing ? dt : 0);
  if (playing) watchFlashes(now);
  if (meter) runMeter();
  syncTime();
}
function drawThumbs(dt) {
  const paint = frameNo++ % 4 === 0, seen = patternsBox.isConnected && !patternsBox.hidden, looks = owner().looks, now = activeClock();
  const small = (ctx, pattern, l, c) => { l = resolveLook(l, c.all); ctx.drawImage(thumbGl.draw(180, 180, [{ pattern, l, clock: drawClock(c, l) }]), 0, 0); };
  if (!isFile()) for (const [key, t] of Object.entries(thumbs)) {
    const l = looks[key] || wear({ ...S.looks[key] }, look()), c = key === patternNow() ? now : t.clock;
    if (c !== now) step(c, resolveLook(l, c.all), dt);
    if (paint && seen) small(t.ctx, key, l, c);
  }
  if (paint && !$('layers').hidden && !(phone.matches && tab === 'Words')) {
    const all = stack(), keys = keysOf(all);
    all.forEach((x, i) => { if (!chips[i]) return; if (x.pattern === 'file') drawChip(chips[i], x.look, keys[i]); else small(chips[i], x.pattern, x.look, x.clock); });
  }
}

/* ---------- colour changes spread outward from a point ---------- */
function setBands(bands, x = 0, y = 0) {
  const l = look();
  if (!calm) wipe = { from: l.bands, x, y, r: 0, layer };
  l.bands = bands;
  band = clamp(band, 0, bands.length - 1);
  changed();
  if (tab === 'Colour') renderBody();
}
function turnToGold(x, y) {
  const l = look();
  setBands(l.bands.map((b, i) => ({ c: GOLDS[i], w: b.w, a: b.a })), x, y);
}

/* ---------- reusable controls ---------- */
let syncs = [];
const opened = {};
function group(title, kids, open = false) {
  const id = tab + title;
  return el('details', { open: opened[id] ?? open, ontoggle: e => { opened[id] = e.target.open; } }, el('summary', {}, title), el('div', { class: 'stack' }, ...kids));
}
/* Names the group that loose controls belong to on phones, where each tab shows one group at a time. */
const part = (title, nodes) => { nodes.forEach(n => { n.dataset.part = title; }); return nodes; };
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
  const rail = el('div', { class: 'rail' }, range);
  slideByTouch(rail, range, () => obj[key], set);
  num.addEventListener('input', () => { if (num.value !== '') set(num.valueAsNumber / sc); });
  num.addEventListener('blur', show);
  show();
  syncs.push(show);
  const box = el('span', { class: 'num' }, num, ...(o.unit ? [el('span', {}, o.unit)] : []));
  if (o.anim === false) return el('div', { class: 'field' }, el('span', {}, label), box, rail);
  const a = animator(label, obj, key, m => slider('Goes to', m, 'to', min, max, stepBy, { ...o, anim: false, after: null, whole: WHOLE.has(key) }),
    () => o.to ?? (obj[key] > (min + max) / 2 ? obj[key] - (max - min) * .3 : obj[key] + (max - min) * .3));
  return el('div', { class: 'field' }, el('span', {}, label), a.button, box, rail, a.panel);
}
/* On touch screens the range ignores fingers and the strip around it takes over. The value moves by how far the finger
   travels, so it never jumps when touched, and swiping up or down over it still scrolls. A tap jumps to that spot. */
function slideByTouch(rail, range, get, set) {
  rail.addEventListener('pointerdown', e => {
    if (e.target === range) return;
    const box = range.getBoundingClientRect(), lo = +range.min, hi = +range.max, stepBy = +range.step, knob = 28, from = clamp(get(), lo, hi);
    const to = v => set(+(lo + Math.round((clamp(v, lo, hi) - lo) / stepBy) * stepBy).toFixed(4));
    let start = null;
    const move = ev => {
      if (ev.pointerId !== e.pointerId) return;
      if (start === null) {
        const d = ev.clientX - e.clientX;
        if (Math.abs(d) < 5) return;
        start = e.clientX + Math.sign(d) * 5; rail.classList.add('held');
      }
      to(from + (ev.clientX - start) / (box.width - knob) * (hi - lo));
    };
    const end = ev => {
      if (ev.pointerId !== e.pointerId) return;
      removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
      rail.classList.remove('held');
      if (ev.type === 'pointerup' && start === null) to(lo + (ev.clientX - box.left - knob / 2) / (box.width - knob) * (hi - lo));
    };
    addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  });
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
    panel.append(target(m), m.beats ? slider('One cycle takes', m, 'beats', .5, 32, .5, { unit: 'beats', hard: [.125, 256], anim: false })
      : slider('One cycle takes', m, 'sec', .1, 20, .1, { ...SEC, hard: [.02, 3600], anim: false }),
      el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: !!m.beats, onchange: e => {
        // Starts with the number of beats nearest to the present speed.
        if (e.target.checked) { const now = m.sec * S.beat.bpm / 60; m.beats = [.5, 1, 2, 4, 8, 16, 32].reduce((a, b) => (Math.abs(Math.log(b / now)) < Math.abs(Math.log(a / now)) ? b : a)); } else delete m.beats;
        changed(); draw();
      } }), 'In time with the beat'),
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
/* Objects list whole-number keys first, so choices with a key like .5 are put in order here. */
const inOrder = options => Object.entries(options).sort((a, b) => a[0] - b[0] || 0);
function segmented(node, options, current, pick, label) {
  node.replaceChildren(...inOrder(options).map(([k, name]) =>
    el('button', { type: 'button', role: 'radio', 'aria-checked': String(k === String(current)), onclick: () => pick(k) }, name)));
  if (label) { node.setAttribute('role', 'radiogroup'); node.setAttribute('aria-label', label); }
  return node;
}
function choose(label, obj, key, options, after, id = 'c-' + key) {
  const s = el('select', { id, onchange: e => { obj[key] = e.target.value; changed(); after?.(); } },
    ...inOrder(options).map(([v, name]) => el('option', { value: v }, name)));
  s.value = obj[key];
  return el('label', { class: 'pick' }, label, s);
}
function check(label, obj, key, after, id = 'c-' + key) {
  return el('label', { class: 'check' },
    el('input', { type: 'checkbox', id, checked: obj[key], onchange: e => { obj[key] = e.target.checked; changed(); after?.(); } }), label);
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

/* ---------- flat or solid: one choice for every spiral and type ---------- */
const FINISHES = { flat: 'Flat', soft: 'Soft', solid: 'Solid' };
function finishNow() {
  const l = S.looks[S.pattern], most = Math.max(...stack().filter(x => x.pattern !== 'file').map(x => x.look.relief));
  return most > .35 ? 'solid' : most > 0 || l.vignette > 0 ? 'soft' : 'flat';
}
function setFinish(name) {
  if (rec) return;
  commit();
  for (const { look: l, pattern } of stack()) {
    if (pattern === 'file') continue;
    Object.assign(l, FINISH[name]);
    for (const k of ['relief', 'vignette']) if (l.mods?.[k]) delete l.mods[k];
    if (l.mods && !Object.keys(l.mods).length) delete l.mods;
  }
  changed(); renderBody();
}
/* The button on the preview. With soft or hand-made shading neither side is marked. */
let finishShown;
function showFinish() {
  const now = finishNow();
  if (now !== finishShown) segmented($('finish'), { flat: 'Flat', solid: 'Solid' }, finishShown = now, setFinish, 'Flat or solid');
}
const finishCtl = () => el('div', { class: 'pick' }, 'Look', segmented(el('div', { class: 'seg' }), FINISHES, finishNow(), setFinish, 'Flat or solid'));

/* ---------- which spiral the colours belong to ---------- */
const PLACES = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth'];
let asking = false; // the second spiral's section is open although there is no second spiral yet
const noSecond = () => asking && !S.mix.length;
function whose() {
  const n = S.mix.length + 1, names = n > 2 ? PLACES.slice(0, n).map((_, i) => String(layerNo(i))) : S.mix[0]?.pattern === 'file' ? ['Pattern', MEDIA[S.mix[0].looks.file.media]] : ['First spiral', 'Second spiral'];
  return segmented(el('div', { class: 'seg' }), { ...names }, noSecond() ? 1 : layer, k => {
    if (+k && !S.mix.length) { asking = true; renderBody(); } else pickLayer(+k);
  }, 'Spiral to colour');
}
/* Switching a spiral off keeps its settings, so switching it on again brings it back as it was. */
function overlayCheck(label) {
  const m = S.mix[layer - 1] || S.over;
  return el('label', { class: 'check' }, el('input', { type: 'checkbox', id: 'c-overlay', checked: !noSecond() && !m.off, onchange: e => {
    if (noSecond()) return addLayer(S.pattern);
    commit(); m.off = !e.target.checked; changed(); refresh();
  } }), label);
}

/* ---------- colour tab ---------- */
function colourTab() {
  if (isFile()) return fileColourTab();
  const over = noSecond() || layer > 0, m = S.mix[layer - 1], onPhone = phone.matches;
  const top = [whose(), ...(over ? [overlayCheck(`${PLACES[noSecond() ? 1 : layer]} overlapping spiral`)] : [])];
  const finish = part('Flat or solid', [finishCtl(), ...(onPhone ? [el('p', { class: 'note' }, 'Flat is plain colour. Solid adds light and shadow, so the bands look round.')] : [el('hr')])]);
  if (over && (noSecond() || m.off)) {
    top.push(el('p', { class: 'note' }, 'Lays another spiral over the ones below. It has its own colours, type and strength.'));
    return onPhone ? [...part('Palettes', top), ...finish] : [...finish, ...top];
  }
  const extra = !over ? [] : [
    segmented(el('div', { class: 'seg' }), PATTERNS, m.pattern, usePattern, 'Type of this spiral'),
    fromTable(MIX, m, 'amount'), check('Wind it the other way', look(), 'mirror')];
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
    const sum = total(), knobs = [], squares = svg('pattern', { id: 'squares', width: 10, height: 10, patternUnits: 'userSpaceOnUse' });
    squares.append(svg('rect', { width: 10, height: 10, fill: '#fff' }), svg('path', { d: 'M0 0h5v5H0zM5 5h5v5H5z', fill: '#b4b6ba' }));
    ring.append(squares);
    l.bands.forEach((x, i) => {
      const a0 = at / sum * 2 * Math.PI; at += x.w;
      const a1 = at / sum * 2 * Math.PI, sel = i === band, r = sel ? 92 : 88;
      const [x0, y0] = pt(a0 + .012, r), [x1, y1] = pt(a1 - .012, r);
      const arc = svg('path', {
        d: `M${x0} ${y0}A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1} ${y1}`,
        fill: 'none', stroke: x.c, 'stroke-opacity': x.a, 'stroke-width': sel ? 40 : 28, class: 'arc', tabindex: 0, role: 'button',
        'aria-label': `Band ${i + 1}, ${x.c}${x.a < 1 ? `, ${pct(x.a)} opaque` : ''}`, 'aria-pressed': sel,
      });
      ring.append(svg('path', { d: arc.getAttribute('d'), fill: 'none', stroke: 'var(--line)', 'stroke-width': sel ? 42 : 30 }));
      if (x.a < 1) ring.append(svg('path', { d: arc.getAttribute('d'), fill: 'none', stroke: 'url(#squares)', 'stroke-width': sel ? 40 : 28 }));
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

  /* Phones show the bands as a flat strip, which leaves room for the sliders. */
  const strip = el('div', { class: 'strip' }), cells = [], grips = [];
  function drawStrip() {
    if (!cells.length) l.bands.forEach((x, i) => {
      cells.push(el('button', { type: 'button', 'aria-pressed': String(i === band), onclick: () => { band = i; renderBody(); } }, el('i')));
      if (i === l.bands.length - 1) return;
      const k = el('span', { class: 'cut' });
      let start, pair;
      k.addEventListener('pointerdown', () => { start = x.w; pair = x.w + l.bands[i + 1].w; });
      dragging(k, (ev, e0) => {
        const sum = total(), min = sum * .02;
        x.w = clamp(start + (ev.clientX - e0.clientX) / strip.clientWidth * sum, min, pair - min);
        l.bands[i + 1].w = pair - x.w;
        drawStrip(); syncs.forEach(f => f()); changed();
      });
      grips.push(k);
    });
    if (!strip.children.length) strip.append(...cells, ...grips);
    showShare();
    let at = 0;
    l.bands.forEach((x, i) => {
      at += x.w;
      cells[i].style.flexGrow = x.w / total() * 100;
      cells[i].setAttribute('aria-label', `Band ${i + 1}, ${x.c}, ${pct(x.a)} opaque`);
      cells[i].firstChild.style.cssText = `background:${x.c};opacity:${x.a}`;
      if (grips[i]) grips[i].style.left = at / total() * 100 + '%';
    });
  }
  const flat = onPhone, drawBands = flat ? drawStrip : drawRing;

  const tints = [];
  function applyHsv() { b.c = hsvToHex(hsv.h % 360, hsv.s, hsv.v); hexInput.value = b.c; paintTints(); drawBands(); }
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
  paintTints(); drawBands();
  hexInput.addEventListener('change', () => {
    const v = readHex(hexInput.value);
    if (v) { b.c = v; changed(); renderBody(); } else { hexInput.value = b.c; toast('Use a hex colour such as #F7C437'); }
  });

  const add = () => {
    const [h, s, v] = hexToHsv(b.c), next = structuredClone(l.bands);
    next.splice(band + 1, 0, { c: hsvToHex((h + 28) % 360, s, v > .5 ? v * .6 : Math.min(1, v + .4)), w: b.w, a: 1 });
    band++;
    setBands(next);
  };
  const shuffle = () => {
    const h0 = Math.random() * 360, spread = [25, 60, 120, 180][Math.random() * 4 | 0];
    setBands(l.bands.map((x, i) => ({ w: x.w, a: x.a, c: hsvToHex((h0 + spread * i) % 360, .5 + Math.random() * .5, i % 2 ? .1 + Math.random() * .3 : .8 + Math.random() * .2) })));
  };
  const move = colourAnimator('Band colour', b, 'c');

  const bands = part('Bands', [
    ...(onPhone ? [whose()] : [...top, ...extra]),
    ...(flat ? [strip, el('div', { class: 'row under' }, share, hexInput)] : [el('div', { class: 'ringwrap' }, ring, el('div', { class: 'ringmid' }, hexInput, share))]),
    el('div', { class: 'row' },
      button('Add band', add, { disabled: l.bands.length >= MAX_BANDS }),
      button('Remove', () => setBands(structuredClone(l.bands).filter((_, i) => i !== band)), { disabled: l.bands.length <= 2 }),
      button('Surprise me', shuffle)),
    ...fields,
    el('div', { class: 'field' }, el('span', {}, 'Animate this colour'), move.button, move.panel),
    slider('Band opacity', b, 'a', 0, 1, .01, { ...PCT, to: 0, after: drawBands }),
    slider('Band width', b, 'w', .1, 4, .05, { after: drawBands, hard: [.01, 100] }),
  ]);
  const palettes = part('Palettes', [
    ...(onPhone ? top : []),
    el('div', { class: 'pals' }, ...Object.entries(PALETTES).map(([name, cs]) => {
      const stops = cs.map((c, i) => `${c} ${i / cs.length * 100}% ${(i + 1) / cs.length * 100}%`).join(',');
      const i = el('i'); i.style.background = `linear-gradient(90deg, ${stops})`;
      return el('button', { type: 'button', onclick: () => { band = 0; setBands(keepClear(bandsOf(cs), l.bands)); } }, i, name);
    })),
    button('Turn it to gold', () => turnToGold(0, 0), { style: 'flex:none' }),
    ...(onPhone ? extra : []),
  ]);
  const all = group('All colours together', [...(onPhone ? [whose()] : []), ...['drift', 'hue', 'sat', 'bright', 'contrast'].map(k => lookCtl(k))], true);
  return flat ? [...palettes, ...bands, all, ...finish] : [...finish, ...bands, el('hr'), ...palettes, all];
}

/* ---------- shape tab ---------- */
const OUTLINES = { Star: [5, .4, 0], Flower: [6, .45, 1], Triangle: [3, 0, 0], Square: [4, 0, 0], Hexagon: [6, 0, 0], Burst: [12, .6, 0] };
/* Bending the plane works the same for patterns and pictures. */
const warpCtls = () => [
  lookCtl('swirl'), lookCtl('fold'), el('p', { class: 'note' }, 'Mirror slices fold the picture like a kaleidoscope. 0 is off.'),
  ...['ripple', 'rippleCount', 'rippleSpeed', 'wobble', 'wobbleCount', 'wobbleSpeed'].map(k => lookCtl(k)),
];
function shapeTab() {
  if (isFile()) return fileShapeTab();
  const l = look(), o = owner(), pattern = o.pattern;
  const few = label => slider(label, l, 'arms', 0, 6, 1, LOOK.arms[4]);
  return [
    group('Pattern', [
      pattern === 'heart' ? few('Twist') : pattern === 'star' ? few('Arms') : lookCtl('arms'),
      ...['density', ...(l.eyes === 'pair' ? [] : ['curve']), 'zoom'].map(k => lookCtl(k)),
    ], true),
    ...(pattern === 'heart' ? [group('Heart outline', ['hWidth', 'hLobe', 'hCleft', 'hBelly', 'hTip'].map(k => lookCtl(k)), true)] : []),
    ...(pattern === 'star' ? [group('Star outline', [
      el('div', { class: 'three' }, ...Object.entries(OUTLINES).map(([n, [points, tip, petal]]) =>
        button(n, () => { Object.assign(l, { points, tip, petal }); changed(); renderBody(); }))),
      ...['points', 'tip', 'petal'].map(k => lookCtl(k)),
    ], true)] : []),
    group('Centres', [
      choose('How many', l, 'eyes', EYES, renderBody),
      ...(l.eyes === '1' ? [] : [lookCtl('eyeGap')]),
    ], true),
    group('Warp', warpCtls(), true),
    group('Edges and light', ['soft', 'softGrow', 'relief', 'light', 'shine', 'shineSize'].map(k => lookCtl(k))),
    group('Position', [...['x', 'y', 'angle', 'stretch'].map(k => lookCtl(k)), check('Mirror', l, 'mirror')]),
    group('Centre dot, corners and grain', [
      lookCtl('core'), colourCtl(l, 'coreColor'), lookCtl('vignette'), lookCtl('vigStart'), colourCtl(l, 'vigColor'), lookCtl('grain'),
    ]),
    button(`Reset ${PATTERNS[pattern]}`, () => { commit(); o.looks[pattern] = wear(defaults().looks[pattern], l); band = 0; wipe = null; changed(); refresh(); }, { style: 'flex:none' }),
  ];
}

/* ---------- motion tab ---------- */
let curveDots = [];
/* Timing editor for a there-and-back movement. `at` names the clock that runs it. */
function curveEditor(b, at, { title, names, note, presets }) {
  const W = 350, H = 130, top = 28, bot = 102;
  const g = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'breath', role: 'img', 'aria-label': title });
  const path = svg('path'), dot = svg('circle', { r: 6, class: 'now' });
  const keys = ['in', 'hold', 'out', 'rest'], pts = keys.map(() => svg('circle', { r: 8, class: 'pt' }));
  const grabs = keys.map(() => svg('circle', { r: phone.matches ? 22 : 12, class: 'grab' }));
  g.append(path, dot, ...pts, ...grabs);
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
      for (const n of [pts[i], grabs[i]]) { n.setAttribute('cx', X(t)); n.setAttribute('cy', i < 2 ? top : bot); }
      if (nums[k] && document.activeElement !== nums[k]) nums[k].value = +b[k].toFixed(3);
    });
  }
  grabs.forEach((p, i) => {
    let start;
    p.addEventListener('pointerdown', () => { start = b[keys[i]]; });
    dragging(p, (ev, e0) => {
      const d = (ev.clientX - e0.clientX) / g.getBoundingClientRect().width * W / (W - 28) * span;
      b[keys[i]] = Math.round(clamp(start + d, low[keys[i]], 60) * 10) / 10;
      draw(); changed();
    }, () => { span = fit(); draw(); });
  });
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
  curveDots.push(() => {
    const now = activeClock()[at], x = now - Math.floor(now);
    dot.setAttribute('cx', X(x * breathLength(b))); dot.setAttribute('cy', Y(breathAt(b, x)));
  });
  return [g, four,
    el('p', { class: 'note' }, note),
    choose('Curve', b, 'ease', EASE_NAMES, draw, `c-${at}-ease`),
    el('div', { class: 'row' }, ...Object.entries(presets).map(([n, v]) =>
      button(n, () => { keys.forEach((k, i) => { b[k] = v[i]; }); changed(); renderBody(); }, { style: 'flex:auto;white-space:nowrap' })))];
}
const breathEditor = b => curveEditor(b, 'breath', {
  title: 'Breathing curve', names: { in: 'Tighten', hold: 'Hold', out: 'Loosen', rest: 'Rest' },
  note: 'Seconds for each part of the breath. Drag the points or type a number.',
  presets: { Pulse: [.9, 0, .9, 0], Calm: [4, 0, 6, 0], Box: [4, 4, 4, 4], '4-7-8': [4, 7, 8, 0] },
});
const tripEditor = b => curveEditor(b, 'trip', {
  title: 'Go and return curve', names: { in: 'Go', hold: 'Stay there', out: 'Return', rest: 'Wait' },
  note: 'Seconds for each part, repeated without end. A looped video stretches or squeezes this to fit whole round trips.',
  presets: { Even: [5, 0, 5, 0], 'Slow return': [3, 0, 7, 0], Pauses: [4, 1.5, 4, 1.5], Long: [15, 0, 15, 0] },
});
/* Switching keeps colours and rotation where they are. Only "Zoom on the way" snaps back. */
function setTravel(way) {
  const l = look();
  if (l.travel === way) return;
  const c = activeClock(), { phase, turn } = drawClock(c, resolveLook(l, c.all));
  Object.assign(c, { phase, turn, trip: 0 });
  l.travel = way;
  changed(); renderBody();
}
function movingValues() {
  const out = [], all = stack();
  const take = (obj, where, l) => Object.keys(obj.mods || {}).forEach(key => { if (!l || !idle(l, key)) out.push({ obj, key, where }); });
  all.forEach(({ pattern, look: l, mix }, i) => {
    if (mix?.off) return;
    const kind = kindName({ pattern, look: l }), name = all.length > 1 ? `${layerNo(i)} ${kind}` : kind;
    take(l, name, l);
    l.bands.forEach((b, j) => take(b, `${name}, band ${j + 1}`));
    if (mix) take(mix, name);
  });
  take(S.over, 'Main pattern');
  take(S.fx, 'Whole picture');
  take(S.words.style, 'Words');
  S.words.items.forEach(m => m.own && take(m.own, m.text || 'Empty'));
  return out;
}
function motionTab() {
  const l = look(), list = movingValues(), file = isFile(), lies = file && l.lay === 'once'; // one picture has nothing that runs through it
  return [
    ...(file ? fileTiming() : []),
    segmented(el('div', { class: 'seg' }), TRAVEL, l.travel, setTravel, 'Travel'),
    ...(l.travel === 'both' ? [
      ...(lies ? [] : [lookCtl('far'), el('p', { class: 'note' }, `${file ? 'Copies' : 'Colour cycles'} before it turns back. Below zero sets off the other way.`)]),
      lookCtl('farTurn'), lookCtl('farZoom'), ...tripEditor(l.trip),
    ] : [
      ...(lies ? [] : [lookCtl('flow', l.travel === 'forever' || file ? 'Speed' : patternNow() === 'heart' ? 'Flow' : 'Spin'), ...(file && l.lay === 'tile' ? [choose('Moves', l, 'glide', GLIDES)] : [])]),
      el('p', { class: 'note' }, `${lies ? '' : `${file ? 'Copies' : 'Colour cycles'} a second. Below zero runs the other way.`}${l.travel === 'forever' ? ' It never turns back: breathing is off here, and its settings are kept.' : ''}`),
    ]),
    lookCtl('turn'),
    ...(l.travel === 'forever' ? [] : [group('Breathing', [lookCtl('depth'), lookCtl('breathZoom'), ...breathEditor(l.breath)], true)]),
    group('Everything you have animated', list.length ? list.map(({ obj, key, where }) => {
      const m = obj.mods[key], every = m.beats ? `${m.beats} beat${m.beats === 1 ? '' : 's'}` : `${+m.sec.toFixed(2)} s`;
      return el('div', { class: 'moving' }, el('span', {}, nameOf(key), el('small', {}, `${where}, ${WAVES[m.wave].toLowerCase()}, every ${every}`)),
        el('button', { type: 'button', class: 'quiet', onclick: () => { delete obj.mods[key]; if (!Object.keys(obj.mods).length) delete obj.mods; changed(); renderBody(); } }, 'Stop'));
    }) : [el('p', { class: 'note' }, 'None yet. Press the wave button beside any value to make it move.')], true),
  ];
}

/* ---------- mix tab ---------- */
/* A scene is { base: [pattern, changes], mix: [[pattern, changes, layer settings]], fx }. `colours` names a palette or lists colours; `clear` makes every second band see-through;
   `bandShare` is the width of the first of two bands. */
const waving = (to, sec, wave = 'smooth') => ({ to, sec, wave, shift: 0, duty: .5 });
const SCENES = {
  'Star gate': {
    base: ['star', { colours: 'Midas', arms: 0, points: 6, tip: .4, swirl: .7, density: 1.5, flow: .4, travel: 'forever' }],
    mix: [['star', { colours: 'Midas', arms: 0, points: 6, tip: .4, swirl: -.7, density: 1.5, flow: .4, travel: 'forever', relief: 0 }, { mode: 'difference' }]],
    fx: { bloom: .35 },
  },
  'Twin suns': { base: ['spiral', { colours: 'Midas', eyes: 'pair', eyeGap: .55, angle: 60, arms: 2, density: 1.7, flow: .4, depth: 0 }], fx: { bloom: .3 } },
  Weave: {
    base: ['spiral', { colours: ['#f7c437', '#000000'], arms: 6, density: 1.2, curve: 0, flow: .4, travel: 'forever' }],
    mix: [['spiral', { colours: ['#a54cff', '#1c0638'], arms: 6, density: 1.2, curve: 0, flow: .4, travel: 'forever', mirror: true }, { mode: 'blend', area: 'dark', reach: .3, edge: 0 }]],
  },
  'Rose window': { base: ['star', { colours: 'Lapis', fold: 12, points: 5, tip: .5, arms: 2, swirl: 1.2, density: 1.6, flow: .3, depth: .2 }], fx: { bloom: .25 } },
  'Love potion': {
    base: ['heart', { colours: ['#ff4f8b', '#2a0318'], density: 1.2, flow: .35 }],
    mix: [['spiral', { colours: ['#ffc2d6', '#ff2f77'], arms: 5, density: .6, curve: 0, flow: -.3, relief: 0 }, { mode: 'blend', area: 'bands' }]],
    fx: { bloom: .3 },
  },
  'Black hole': {
    base: ['wide', { colours: ['#ffb000', '#120202', '#ff5a1f', '#000000'], arms: 3, density: 1.4, curve: 0, flow: -.4, travel: 'forever', core: .16, soft: .25, vignette: .6 }],
    fx: { bloom: .7, bloomSize: .8, zoomBlur: .25 },
  },
  Liquid: { base: ['wide', { colours: 'Lagoon', arms: 1, density: 1.6, curve: .5, flow: .25, ripple: .35, rippleCount: 3, rippleSpeed: .25, wobble: .3, wobbleCount: 4, wobbleSpeed: .15, depth: .15, relief: .5 }], fx: {} },
  Portal: {
    base: ['spiral', { colours: 'Bone', arms: 4, density: 2, flow: .4, travel: 'forever', relief: 0 }],
    mix: [['star', { colours: ['#ff5a1f', '#2a0506', '#ffb000'], points: 5, tip: .4, swirl: .5, flow: -.4 }, { mode: 'blend', area: 'centre', reach: .35, edge: .04, mods: { reach: waving(.95, 6) } }]],
    fx: { split: .12 },
  },
  Lace: {
    base: ['spiral', { colours: ['#3a1d02', '#000000'], arms: 6, density: 2, curve: 0, flow: .2, travel: 'forever', relief: 0 }],
    mix: [['spiral', { colours: 'Midas', clear: true, arms: 6, density: 2, curve: 0, flow: .3, travel: 'forever', bandShare: .45 }], ['spiral', { colours: ['#fff3c9', '#000000'], clear: true, arms: 6, density: 2, curve: 0, flow: .3, travel: 'forever', mirror: true, bandShare: .22 }, { amount: .9 }]],
    fx: { bloom: .25 },
  },
  Silk: {
    base: ['wide', { colours: ['#1c0638', '#2b0a55'], arms: 2, density: .9, flow: .2, soft: .2 }],
    mix: [['wide', { colours: ['#ff4f8b', '#000000'], clear: true, arms: 3, density: .9, flow: .3, soft: .08, relief: .5 }, { amount: .6 }], ['wide', { colours: ['#7bdff2', '#000000'], clear: true, arms: 2, density: 1.1, flow: .25, soft: .08, relief: .5, mirror: true }, { amount: .55 }], ['wide', { colours: ['#ffd166', '#000000'], clear: true, arms: 1, density: 1.3, flow: .3, soft: .08, relief: .5, bandShare: .35 }, { amount: .55 }]],
  },
  Stardust: {
    base: ['spiral', { colours: ['#1c3fd6', '#0a1550'], arms: 3, density: 1.4, flow: .3, relief: .2 }],
    mix: [['star', { colours: ['#f3d9a0', '#000000'], clear: true, arms: 0, points: 5, tip: .5, density: 1.1, swirl: .6, flow: .3, bandShare: .4 }], ['star', { colours: ['#ffffff', '#000000'], clear: true, arms: 0, points: 5, tip: .5, density: 1.1, swirl: -.6, flow: .3, bandShare: .25 }, { amount: .8 }]],
    fx: { bloom: .35 },
  },
  'Heart veil': {
    base: ['spiral', { colours: ['#ff4f8b', '#ffc2d6'], arms: 4, density: .9, curve: 0, flow: .25, relief: 0 }],
    mix: [['heart', { colours: ['#5a0630', '#000000'], clear: true, density: 1.2, flow: .35 }, { amount: .85 }], ['heart', { colours: ['#ffffff', '#000000'], clear: true, density: 1.2, flow: -.3, bandShare: .2 }, { amount: .7 }]],
  },
};
function buildScene({ base, mix = [], fx = {} }, finish = finishNow()) {
  const d = defaults(), strength = { flat: 0, soft: .5, solid: 1 }[finish];
  const made = ([pattern, { colours, clear, bandShare, relief = .45, ...rest }]) => {
    const bands = bandsOf(PALETTES[colours] || colours);
    if (bandShare) { bands[0].w = bandShare; bands[1].w = 1 - bandShare; }
    return { ...structuredClone(d.looks[pattern]), ...FINISH[finish], relief: relief * strength, ...structuredClone(rest), bands: clear ? gaps(bands) : bands };
  };
  return {
    pattern: base[0], looks: { [base[0]]: made(base) }, fx: { ...d.fx, ...structuredClone(fx) }, beat: d.beat,
    mix: mix.map(m => ({ pattern: m[0], looks: { [m[0]]: made(m) }, ...layerDefaults(), ...structuredClone(m[2]) })),
  };
}
function useScene(scene) {
  commit();
  // The user's own files stay where they are.
  const own = S.mix.filter(m => m.pattern === 'file'), behind = own.some(m => m.under && !m.off), main = scene.looks[scene.pattern];
  if (behind && main.bands.every(b => b.a > .95)) main.bands = gaps(main.bands);
  S.pattern = scene.pattern; Object.assign(S.looks, scene.looks); S.over = layerDefaults();
  S.mix = [...own.filter(m => m.under), ...scene.mix.slice(0, MAX_LAYERS - 1 - own.length), ...own.filter(m => !m.under)];
  // The kind of background is chosen for the video, not for one look.
  S.fx = { ...scene.fx, backing: S.fx.backing, key: S.fx.key };
  layer = 0; band = 0; wipe = null; clock.mix = null;
  changed(); refresh();
}
/* Random, but only within ranges that look good and stay under the flash limit. */
function randomScene() {
  const pick = list => list[Math.random() * list.length | 0], between = (a, b) => a + Math.random() * (b - a), odds = p => Math.random() < p;
  const one = (clear = false) => {
    const pattern = pick(Object.keys(PATTERNS)), star = pattern === 'star', still = odds(.5);
    return [pattern, {
      clear, colours: pick(Object.keys(PALETTES)), density: between(.7, 2.4), curve: odds(.5) ? 0 : between(0, .7), flow: between(.2, .5) * (odds(.3) ? -1 : 1), travel: still ? 'forever' : 'one',
      arms: pattern === 'heart' ? 0 : star ? pick([0, 1, 2, 3]) : pick([1, 2, 3, 4, 6]), relief: odds(.6) ? between(.2, .6) : 0,
      points: pick([3, 4, 5, 6, 8]), tip: between(0, .6), petal: odds(.4) ? 1 : 0, swirl: star || odds(.3) ? between(-1.2, 1.2) : 0,
      fold: odds(.25) ? pick([4, 6, 8, 12]) : 0, eyes: odds(.3) ? pick(['2', '3', 'pair']) : '1', eyeGap: between(.4, .8), angle: pick([0, 0, 30, 60, 90]),
      ripple: odds(.25) ? between(.1, .35) : 0, rippleCount: between(2, 5), wobble: odds(.25) ? between(.1, .3) : 0, wobbleCount: pick([3, 4, 5, 6]),
    }];
  };
  for (let i = 0; i < 40; i++) {
    const mix = Array.from({ length: pick([0, 1, 1, 2]) }, () => {
      const clear = odds(.6);
      if (clear) return [...one(true), { amount: between(.6, 1) }];
      return [...one(), { mode: pick(['difference', 'screen', 'overlay', 'multiply']), area: pick(['all', 'centre', 'slices', 'bands', 'dark']), slices: pick([3, 4, 6, 8]) }];
    });
    const s = buildScene({ base: one(), mix, fx: { bloom: odds(.5) ? between(.2, .5) : 0, split: odds(.2) ? .15 : 0, zoomBlur: odds(.15) ? .2 : 0 } });
    if (!flashRisk(s)) return s;
  }
  return buildScene(SCENES['Star gate']);
}
/* Small pictures of the ready mixes, drawn once. */
let sceneTiles = null, tilesFinish;
function scenes() {
  if (tilesFinish !== finishNow()) { sceneTiles = null; tilesFinish = finishNow(); }
  sceneTiles ??= Object.entries(SCENES).map(([name, def]) => {
    const c = el('canvas', { width: 180, height: 180 }), s = buildScene(def);
    const layers = stack(s).map(x => {
      for (let i = 0; i < 45; i++) advance(x.clock, resolveLook(x.look, x.clock.all), 1 / 30);
      const l = resolveLook(x.look, x.clock.all);
      return { pattern: x.pattern, l, clock: drawClock(x.clock, l), mix: x.mix && resolve(x.mix, 1.5) };
    });
    c.getContext('2d').drawImage(thumbGl.draw(180, 180, layers, s.fx), 0, 0);
    return el('button', { type: 'button', onclick: () => useScene(buildScene(def)) }, c, name);
  });
  return el('div', { class: 'scenes' }, ...sceneTiles);
}
const readyMixes = () => [scenes(), button('Surprise me', () => useScene(randomScene()), { style: 'flex:none' }),
  el('p', { class: 'note' }, 'These replace your patterns and keep your words and files. Undo brings your patterns back.')];
const fromTable = (table, obj, key) => { const [name, a, b, st, o] = table[key]; return slider(name, obj, key, a, b, st, o); };
/* The palette colour that differs most from everything already visible. */
function standOut() {
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const seen = stack().flatMap(x => x.look.bands.filter(b => b.a > .3).map(b => rgb(b.c)));
  const gap = c => Math.min(...seen.map(s => Math.hypot(...rgb(c).map((v, i) => v - s[i]))));
  if (!seen.length) return PALETTES.Midas[0];
  return Object.values(PALETTES).map(p => p[0]).reduce((a, b) => (gap(b) > gap(a) ? b : a));
}
function addLayer(pattern) {
  commit();
  asking = false;
  const l = structuredClone(S.looks[pattern]), same = stack().filter(x => x.pattern === pattern).length;
  if (same) {
    // The same type again winds the other way, so the two cross.
    l.mirror = same % 2 ? !l.mirror : l.mirror;
    l.angle += 360 / Math.max(1, l.arms) / 4 * (same >> 1);
  }
  // One colour with clear gaps, a little slimmer, so the spiral below stays visible.
  l.bands = gaps(bandsOf([standOut(), '#000000']));
  l.bands[0].w = .8; l.bands[1].w = 1.2;
  S.mix.push({ pattern, looks: { [pattern]: l }, ...layerDefaults() });
  layer = S.mix.length; band = 0; chosen.Mix = 'This layer';
  changed(); refresh();
}
/* Changes the order of the layers. The chosen layer stays chosen and every layer keeps its own time. */
function arrange(act) {
  commit();
  const mine = S.mix[layer - 1], clocks = new Map(S.mix.map((m, i) => [m, clock.mix?.[i]]));
  act();
  layer = S.mix.indexOf(mine) + 1;
  clock.mix = S.mix.map(m => clocks.get(m));
  changed(); refresh();
}
const covered = () => S.looks[S.pattern].bands.every(b => b.a > .95) && S.over.amount > .95 && S.over.mode === 'blend' && S.over.area === 'all' && !S.over.off;
function moveLayer(by) {
  const list = ordered(), at = list.indexOf(layer), all = S.mix, was = all.some(m => m.under);
  if (!(at + by in list)) return;
  [list[at], list[at + by]] = [list[at + by], list[at]];
  arrange(() => { S.mix = list.filter(Boolean).map(i => Object.assign(all[i - 1], { under: list.indexOf(i) < list.indexOf(0) })); });
  if (!was && S.mix.some(m => m.under) && covered()) toast('The pattern now covers it. Clear some bands of the pattern to see it.');
}
function mixTab() {
  const file = isFile(), main = !layer, m = main ? S.over : S.mix[layer - 1], full = S.mix.length + 1 >= MAX_LAYERS, list = ordered(), at = list.indexOf(layer);
  const add = part('Add a layer', [
    button('Add your own file', () => pickFiles(), { disabled: full, id: 'lay-file', class: S.mix.some(m => m.pattern === 'file') ? 'btn wide' : 'gold wide' }),
    el('p', { class: 'note' }, full ? `That is all ${MAX_LAYERS} layers.` : 'Pictures, GIFs, videos or sounds, several at once. They stay on your device.'),
    el('p', { class: 'note' }, 'Or lay another pattern on top:'),
    el('div', { class: 'row' }, ...Object.entries(PATTERNS).map(([k, name]) => button(name, () => addLayer(k), { disabled: full, id: 'lay-' + k })))]);
  const clear = !file && look().bands.some(b => b.a < 1), front = file && look().front;
  const place = [
    ...(['centre', 'outside', 'ring'].includes(m.area) ? ['reach'] : []), ...(m.area === 'slices' ? ['slices', 'areaTurn'] : []),
    ...(['all', 'bands', 'dark', 'light'].includes(m.area) ? [] : ['edge']),
  ];
  const threshold = ['dark', 'light'].includes(m.area), single = main && !S.mix.length;
  return [
    ...(single ? [] : part('This layer', [
      ...(file ? fileHead(m) : []),
      overlayCheck(file ? 'Show this file' : main ? 'Show the main pattern' : 'Show this layer'),
      choose('How it mixes', m, 'mode', BLENDS), fromTable(MIX, m, 'amount'),
      ...(file ? [] : [
        button(clear ? 'Make every band solid' : 'Clear every second band', () => { const l = look(); setBands(clear ? l.bands.map(b => ({ ...b, a: 1 })) : gaps(l.bands)); renderBody(); }, { style: 'flex:none' }),
        el('p', { class: 'note' }, 'Clear bands show what lies below. Set the opacity of each band in Colour.'),
      ]),
      choose('Where it shows', m, 'area', front ? AREAS_FRONT : main ? Object.fromEntries(Object.entries(AREAS).filter(([k]) => k !== 'bands')) : AREAS, renderBody),
      ...(threshold ? [slider('Brightness limit', m, 'reach', 0, 2, .01, { unit: '%', scale: 50, hard: [0, 2] }), fromTable(MIX, m, 'edge')] : []),
      ...place.map(k => fromTable(MIX, m, k)),
      ...(main || front ? [] : [fromTable(MIX, m, 'glass'), el('p', { class: 'note' }, 'Glass bend lets the pattern below distort this one.')]),
      el('div', { class: 'row wrap' },
        button('Move down', () => moveLayer(-1), { disabled: at === 0 || front }), button('Move up', () => moveLayer(1), { disabled: at === list.length - 1 || front }),
        ...(main ? [] : [button('Remove', () => { commit(); S.mix.splice(layer - 1, 1); clock.mix?.splice(layer - 1, 1); layer = 0; band = 0; changed(); refresh(); })])),
    ])),
    ...add,
    ...(phone.matches ? [] : [group('Ready mixes', readyMixes(), true)]),
    group('Whole picture', ['bloom', 'bloomSize', 'split', 'zoomBlur'].map(k => fromTable(FX, S.fx, k)), true),
    group('Afterimage', [fromTable(FX, S.fx, 'trail'), choose('Kind', S.fx, 'trailMode', TRAILS),
      ...['trailTime', 'trailZoom', 'trailTurn', 'trailHue'].map(k => fromTable(FX, S.fx, k)),
      el('p', { class: 'note' }, 'The pattern leaves a fading picture of itself behind. The words stay sharp.')], true),
    group('Background', backgroundCtl(), true),
  ];
}

function backgroundCtl() {
  const fx = S.fx, bottom = S.looks[S.pattern], open = bottom.bands.some(b => b.a < 1), clear = fx.backing === 'clear';
  return [
    choose('Background', fx, 'backing', BACKING, () => { showBacking(); renderBody(); }),
    ...(clear ? [] : [colourCtl(fx, fx.backing === 'green' ? 'key' : 'back')]),
    el('p', { class: 'note' }, 'The background shows through clear bands of the bottom pattern and around a cut-out.'
      + (clear ? ' GIF, WebM and still images keep it see-through. MP4 cannot, so there it becomes the background colour.' : fx.backing === 'green' ? ' A video editor can replace this colour with another video.' : '')),
    button(open ? 'Make the bottom bands solid' : 'Clear every second bottom band', () => {
      commit(); bottom.bands = open ? bottom.bands.map(b => ({ ...b, a: 1 })) : gaps(bottom.bands); changed(); renderBody();
    }, { style: 'flex:none' }),
    choose('Cut out', fx, 'cut', CUTS, renderBody),
    ...(fx.cut === 'none' ? [] : [fromTable(FX, fx, 'cutSize'), ...(fx.cut === 'circle' ? [] : [fromTable(FX, fx, 'cutTurn')])]),
    ...(fx.cut === 'heart' || fx.cut === 'star' ? [el('p', { class: 'note' }, `Its outline is the one set for ${PATTERNS[fx.cut]} in Shape.`)] : []),
  ];
}
/* A chequered board behind the preview marks what is see-through. */
const showBacking = () => view.classList.toggle('clear', S.fx.backing === 'clear');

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
      choose('Capitals', s, 'caps', CAPS), check('Italic', s, 'italic'),
    ], true),
    group('Colour, outline and shadow', [
      colourCtl(s, 'color'), styleCtl('opacity'), styleCtl('outline'), colourCtl(s, 'outlineColor'),
      styleCtl('glow'), colourCtl(s, 'glowColor'), ...ctl('shadowX', 'shadowY'),
    ]),
    group('Placement', [
      el('p', { class: 'note' }, 'While this tab is open you can also drag the words in the preview.'),
      ...ctl('x', 'y', 'rotate', 'width'),
      choose('Line up', s, 'align', ALIGN), check('Shrink long words to fit', s, 'fit'),
    ]),
    group('Entrance and exit', [
      choose('Entrance', s, 'in', MOVES, renderBody), styleCtl('inTime'), choose('Exit', s, 'out', MOVES, renderBody), styleCtl('outTime'),
      choose('Feel', s, 'ease', EASE_NAMES),
      ...(uses('zoom') ? ctl('zoomFrom') : []), ...(uses('up', 'down', 'left', 'right') ? ctl('dist') : []), ...(uses('spin') ? ctl('spin') : []),
      ...(uses('zoom', 'up', 'down', 'left', 'right', 'spin') ? [check('Fade as well', s, 'fadeToo')] : []),
      styleCtl('grow'),
      choose('Show the text', s, 'reveal', REVEAL, renderBody),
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
const patternsBox = $('patterns');
/* Phones only: what the desktop shows above its tabs and beside the timeline. */
function patternTab() {
  return [
    ...part('Patterns', [...(isFile() ? [button('Back to the main pattern', () => pickLayer(0), { style: 'flex:none' }), el('p', { class: 'note' }, 'Your own file is chosen now. Its settings are in the other tabs.')] : []), patternsBox, ...readyMixes()]),
    ...part('Frame shape', [segmented(el('div', { class: 'seg' }), frameNames, S.frame, pickFrame, 'Frame shape'), ...(S.frame === 'Custom' ? [el('div', { class: 'custom' }, ...customSize())] : [])]),
    ...part('All settings', fileTab()),
    ...(isApp ? [] : part('Install app', installSteps())),
  ];
}

/* ---------- all settings: export, import, reset ---------- */
const span = ([, min, max, , o]) => o.hard || [min, max];
const limits = table => Object.fromEntries(Object.entries(table).map(([key, row]) => [key, span(row)]));
const LIMITS = {
  look: limits(LOOK), file: { ...limits(STYLE), ...limits(LOOK), ...limits(FILE) }, style: limits(STYLE), mix: limits(MIX), fx: limits(FX), band: { w: [.01, 100], a: [0, 1] },
  curve: { in: [.05, 600], hold: [0, 600], out: [.05, 600], rest: [0, 600] }, custom: { w: [64, 7680], h: [64, 7680] },
  ex: { runs: [1, 100], seconds: [.5, 1800], short: [64, 4320], fps: [1, 240], mbps: [.2, 200], kbps: [32, 320], gifShort: [64, 1440], gifFps: [5, 50], dither: [0, 1] },
  beat: limits(BEAT), sound: limits(SOUND), words: { lead: [0, 600] }, item: { dur: [.05, 600], gap: [0, 600] }, mod: { sec: [.02, 3600], shift: [0, 1], duty: [0, 1] },
};
const CHOICES = {
  pattern: PATTERNS, frame: FRAMES, travel: TRAVEL, eyes: EYES, ease: EASE_NAMES, mode: BLENDS, area: AREAS,
  backing: BACKING, cut: CUTS, trailMode: TRAILS, every: EVERY, follow: FOLLOW, pulse: PULSES, format: FORMATS, tick: TICKS, repeat: REPEATS, kind: TONES, noise: NOISES,
  lay: LAYS, fit: FITS, mask: MASKS, glide: GLIDES, media: MEDIA,
  font: FONTS, caps: CAPS, align: ALIGN, in: MOVES, out: MOVES, reveal: REVEAL, wave: WAVES,
};
/* A settings file may come from anyone, so nothing in it is trusted: the result has the shape of `model`,
   with numbers inside the limits, known choices and real colours. Anything else becomes the default. */
function tidyValue(v, model, key, lim) {
  if (typeof model === 'number') return Number.isFinite(v) ? clamp(v, ...(lim[key] || [-1e5, 1e5])) : model;
  if (typeof v !== typeof model) return model;
  if (typeof model === 'boolean') return v;
  if (CHOICES[key]) return Object.hasOwn(CHOICES[key], v) ? v : model;
  if (key === 'file') return /^\w{0,40}$/.test(v) ? v : model;
  if (readHex(model)) return readHex(v) || model;
  return v.slice(0, 2000);
}
function tidy(raw, model, lim = {}) {
  const out = {}, mods = {};
  for (const [key, m] of Object.entries(model)) {
    if (typeof m === 'object') continue;
    out[key] = tidyValue(raw?.[key], m, key, lim);
    const mod = raw?.mods?.[key];
    if (mod && typeof mod === 'object' && (typeof m === 'number' || readHex(String(m)))) {
      mods[key] = { to: tidyValue(mod.to, out[key], key, lim), ...tidy(mod, { sec: 2, wave: 'smooth', shift: 0, duty: .5 }, LIMITS.mod),
        ...(mod.beats > 0 ? { beats: clamp(+mod.beats || 1, .125, 256) } : {}) };
    }
  }
  if (Object.keys(mods).length) out.mods = mods;
  return out;
}
function readSettings(text) {
  const file = JSON.parse(text), raw = file?.settings || file, d = defaults(), list = v => (Array.isArray(v) ? v : []);
  if (!Object.keys(PATTERNS).some(k => raw?.looks?.[k])) throw new Error('not a settings file');
  const readLook = (l, k) => {
    const m = d.looks[k] || fileLook(), bands = list(l?.bands).slice(0, MAX_BANDS).map(b => tidy(b, { c: '#000000', w: 1, a: 1 }, LIMITS.band));
    return { ...tidy(l, m, k === 'file' ? LIMITS.file : LIMITS.look), bands: bands.length > 1 ? bands : m.bands, trip: tidy(l?.trip, m.trip, LIMITS.curve), breath: tidy(l?.breath, m.breath, LIMITS.curve) };
  };
  const readLooks = (o, keys) => Object.fromEntries(keys.map(k => [k, readLook(o?.looks?.[k], k)]));
  const w = raw.words, style = s => tidy(s, d.words.style, LIMITS.style);
  const s = normalise({
    ...tidy(raw, d), v: d.v, custom: tidy(raw.custom, d.custom, LIMITS.custom), ex: tidy(raw.ex, d.ex, LIMITS.ex), fx: tidy(raw.fx, d.fx, LIMITS.fx),
    beat: tidy(raw.beat, d.beat, LIMITS.beat),
    sound: { ...tidy(raw.sound, d.sound, LIMITS.sound), ...Object.fromEntries(['music', 'voice', 'tone'].map(k => [k, tidy(raw.sound?.[k], d.sound[k], LIMITS.sound)])),
      more: list(raw.sound?.more).slice(0, MAX_SOUNDS).map(o => tidy(o, newTrack(), LIMITS.sound)) },
    over: tidy(raw.over, d.over, LIMITS.mix),
    looks: readLooks(raw, Object.keys(PATTERNS)),
    mix: list(raw.mix).slice(0, MAX_LAYERS - 1).map(m => {
      const { pattern } = m?.pattern === 'file' ? m : tidy(m, { pattern: 'spiral' });
      return { pattern, ...tidy(m, layerDefaults(), LIMITS.mix), looks: readLooks(m, pattern === 'file' ? ['file'] : Object.keys(PATTERNS).filter(k => k === pattern || m?.looks?.[k])) };
    }),
    words: {
      ...tidy(w, d.words, LIMITS.words), style: style(w?.style),
      items: (Array.isArray(w?.items) ? w.items : d.words.items).slice(0, 300).map(m => ({ ...tidy(m, newMessage(''), LIMITS.item), ...(m?.own ? { own: style(m.own) } : {}) })),
    },
  });
  if (!s.sound.music.file) s.beat.follow = 'tempo'; // links bring no music, so there is no bass to follow
  return s;
}
/* Swaps everything at once, as a single step for Undo. */
function replaceAll(s, message) {
  commit();
  S = s; layer = band = msg = 0; asking = false; wipe = null; clock.mix = null; clock.words = 0;
  changed(); commit(); refresh(); toast(message);
}
function saveFile(blob, name) {
  const a = el('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
async function exportSettings() {
  commit();
  const day = new Date().toLocaleDateString('sv'), text = JSON.stringify({ app: 'BrainMelter', saved: day, settings: S }, null, 1), save = isApp && iPhone ? shareInstead(saveFile) : saveFile;
  const json = new Blob([text], { type: 'application/json' }), own = await packFiles(S);
  // With files of the user's own in it, the design becomes a ZIP that holds them too.
  save(own.length ? await packZip([{ name: 'settings.json', blob: json }, ...own]) : json, `brainmelter-settings-${day}.${own.length ? 'zip' : 'json'}`);
  const lost = own.missing.join(', ');
  toast(lost ? `Settings saved, but without files that are not on this device: ${lost}` : 'Settings saved to your downloads', !!lost);
}
$('settingsfile').onchange = async e => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    replaceAll(await openSettings(file), 'Settings imported. Undo brings the old ones back.');
  } catch { toast('That file has no BrainMelter settings in it'); }
  e.target.value = ''; // so the same file can be chosen again
};

/* ---------- share link ----------
   The whole design sits in the link itself, after the #, which browsers never send to the server.
   Only what differs from the defaults goes in, packed small. */
function lean(o, d) {
  const out = {};
  for (const [k, v] of Object.entries(o)) {
    if (Array.isArray(v) || (v && typeof v === 'object' && !d?.[k])) out[k] = v;
    else if (v && typeof v === 'object') { const x = lean(v, d[k]); if (Object.keys(x).length) out[k] = x; } else if (v !== d?.[k]) out[k] = v;
  }
  return out;
}
function leanSettings(s) {
  const d = defaults(), looks = o => Object.fromEntries(Object.entries(o.looks).filter(([k]) => k === o.pattern || (o === s && k === s.fx.cut)).map(([k, l]) => {
    const x = lean(l, d.looks[k]);
    if (JSON.stringify(l.bands) === JSON.stringify(d.looks[k].bands)) delete x.bands;
    return [k, x];
  }));
  const out = { ...lean({ ...s, looks: undefined, mix: undefined, sound: undefined, words: undefined }, d), looks: looks(s) };
  // Files of the user's own stay on this device, and so do the layers that show them.
  const mix = s.mix.filter(m => m.pattern !== 'file');
  // How the main pattern mixes with files behind it means nothing without them, and a link must never open an empty picture.
  if (s.mix.some(m => m.under) && !mix.some(m => m.under)) delete out.over;
  else if (out.over?.off && mix.every(m => m.off)) delete out.over.off;
  if (mix.length) out.mix = mix.map(m => ({ ...lean({ ...m, looks: undefined, pattern: undefined }, layerDefaults()), pattern: m.pattern, looks: looks(m) }));
  // Of the sound a link carries only the tone and the volume.
  const { tone, volume } = lean(s.sound, d.sound);
  if (tone || volume !== undefined) out.sound = { ...(tone && { tone }), ...(volume !== undefined && { volume }) };
  const style = lean(s.words.style, d.words.style);
  out.words = { ...lean({ ...s.words, items: undefined, style: undefined }, d.words), ...(Object.keys(style).length ? { style } : {}),
    items: s.words.items.map(m => ({ ...lean({ ...m, own: undefined }, newMessage('')), ...(m.own ? { own: { ...lean(m.own, d.words.style), font: m.own.font } } : {}) })) };
  return out;
}
const through = (bytes, stream) => new Blob([bytes]).stream().pipeThrough(stream);
const toBase64 = bytes => { let t = ''; for (let i = 0; i < bytes.length; i += 8192) t += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(t).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, ''); };
async function makeLink() {
  const bytes = new TextEncoder().encode(JSON.stringify(leanSettings(S))), base = location.href.split('#')[0];
  if (!window.CompressionStream) return `${base}#j=${toBase64(bytes)}`;
  return `${base}#s=${toBase64(new Uint8Array(await new Response(through(bytes, new CompressionStream('deflate-raw'))).arrayBuffer()))}`;
}
async function readLink(hash) {
  const [, kind, code] = /^#([sj])=([\w-]+)$/.exec(hash) || [];
  if (!code || code.length > 4e5) throw new Error('not a share link');
  const bytes = fromBase64(code.replaceAll('-', '+').replaceAll('_', '/'));
  if (kind === 'j') return readSettings(new TextDecoder().decode(bytes));
  // Unpacks piece by piece and gives up on anything far larger than a real design.
  const reader = through(bytes, new DecompressionStream('deflate-raw')).getReader(), parts = [];
  for (let size = 0, r; !(r = await reader.read()).done;) { if ((size += r.value.length) > 3e6) throw new Error('too big'); parts.push(r.value); }
  return readSettings(await new Blob(parts).text());
}
/* Opens the design in the address. What was here before comes back with Undo, or later from the settings. */
async function openLink() {
  if (!/^#[sj]=/.test(location.hash)) return;
  const { hash } = location;
  window.history.replaceState(null, '', location.pathname + location.search); // so a reload keeps later changes
  let s;
  try { s = await readLink(hash); } catch { return toast('This link is damaged or incomplete'); }
  commit();
  if (JSON.stringify(leanSettings(S)) === JSON.stringify(leanSettings(s))) return;
  try { keepPresent(); } catch { /* storage blocked: Undo still works */ }
  setSound(false);
  const risky = flashRisk(s);
  replaceAll(s, risky ? 'This design flashes quickly, so it is paused. Press play if that is safe for you.' : 'Shared design opened. Undo brings yours back.');
  try { localStorage.setItem(SHARED, saved); } catch { /* as above */ }
  if (risky) { measured = { of: pictureOf(S), bad: true }; showRisk(); setPlaying(false); }
}
async function shareLink() {
  commit();
  let url;
  try { url = await makeLink(); } catch { return toast('The link could not be made'); }
  if (phone.matches && navigator.share) { try { await navigator.share({ title: 'BrainMelter', url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); toast('Link copied'); } catch { prompt('Copy this link', url); }
}
function fileTab() {
  const row = (label, act, note) => el('div', { class: 'act' }, button(label, act), el('p', { class: 'note' }, note));
  const own = usedFiles(S).length, kept = keptDesigns().reverse(), day = at => (at ? ' of ' + new Date(at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
  return [
    ...(saving ? [] : [el('p', { class: 'risk', style: 'margin:0' }, 'This browser cannot save your design. Export all settings before you close the page.')]),
    row('Share a link to this design', shareLink, `Whoever opens the link sees exactly this design and can change their own copy.${own ? ' Your own pictures, videos and sounds are not in it: use the export below for those.' : ''}`),
    ...(kept.length ? [el('div', { class: 'act' }, ...kept.map(x => button(`Bring back my design${day(x.at)}`, () => bringBack(x))),
      el('p', { class: 'note' }, 'From before you opened a shared link, or from another tab.'))] : []),
    row('Export all settings', exportSettings, `Saves everything you have set to a file: patterns, colours, motion, mix, words, sound and video options.${own ? ' Your own pictures, videos and sounds go in too, as one ZIP file.' : ''}`),
    row('Import all settings', () => $('settingsfile').click(), 'Opens such a file and replaces what you have now.'),
    row('Reset all settings', () => replaceAll(defaults(), 'Everything is reset. Undo brings it back.'), 'Puts everything back to the start.'),
    el('p', { class: 'note' }, 'Undo brings your old settings back after an import or a reset, until you close the page.'),
  ];
}

/* ---------- install as an app ---------- */
const isApp = matchMedia('(display-mode: standalone)').matches || !!navigator.standalone;
const iPhone = 'standalone' in navigator; // iPhones and iPads only
let installPrompt = null;
function installSteps() {
  const why = el('p', { class: 'note' }, 'BrainMelter then opens from your home screen like any other app, also without internet.');
  if (installPrompt) return [button('Install app', async () => {
    const p = installPrompt;
    installPrompt = null; // a browser lets each prompt be used once
    await p.prompt(); renderBody();
  }, { style: 'flex:none' }), why];
  if (iPhone) return [el('p', {}, 'Tap the Share button of your browser, then "Add to Home Screen".'), why,
    el('p', { class: 'note' }, 'The app keeps its own saved look, so it starts with the default one.')];
  return [el('p', {}, 'Open the menu of your browser, then choose "Install app" or "Add to Home screen".'), why];
}
addEventListener('beforeinstallprompt', e => {
  if (phone.matches) e.preventDefault(); // the button in the Pattern tab takes its place
  installPrompt = e;
  if (tab === 'Pattern') renderBody();
});
addEventListener('appinstalled', () => { installPrompt = null; toast('BrainMelter is installed'); });
// Not on a local address, so edits to the files show at once there.
if (location.protocol === 'https:') navigator.serviceWorker?.register('sw.js').catch(() => {});

/* An iPhone app on the home screen cannot download, so there a finished file goes through the share sheet.
   That sheet opens only from a tap, and a video finishes long after the last one: hence the extra button. */
let hush = false;
function shareInstead(save) {
  return (blob, name) => {
    const file = new File([blob], name, { type: blob.type }), kind = { json: 'settings are', zip: 'settings are', png: 'image is', gif: 'GIF is' }[name.split('.').pop()] || 'video is';
    const title = `Your ${kind} ready`;
    if (!navigator.canShare?.({ files: [file] })) return save(blob, name);
    hush = true; // skips the "saved to your downloads" message that follows
    $('readytitle').textContent = title;
    $('readysave').onclick = () => navigator.share({ files: [file] }).then(() => $('ready').close(), () => {});
    $('ready').showModal();
  };
}
$('readyclose').onclick = () => $('ready').close();
const ICONS = {
  Pattern: 'M12 12c0-1.5 2.5-1.5 2.5.7S11 16 9 14.5 7.5 8.5 11 7.5s7.5 2 7 6-5 7-9.5 5.5S2.5 13 4 8.5 9 3 13 3',
  Colour: 'M12 3.5c3.5 4 6 6.800 6 10.200a6 6 0 0 1-12 0c0-3.400 2.5-6.200 6-10.200z',
  Shape: 'M12 3.5l2.600 5.400 5.900.8-4.300 4.100 1.100 5.900-5.300-2.900-5.300 2.900 1.100-5.900L3.5 9.700l5.900-.8z',
  Motion: 'M4 9h13M13.5 5.5L17 9l-3.5 3.5M20 16H7M10.5 12.5L7 16l3.5 3.5',
  Mix: 'M9 3.5h11.5V15H9zM15 15v5.5H3.5V9H9',
  Sound: 'M4 9.500v5h3.500l5 4v-13l-5 4zM16 9a4.500 4.500 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11',
  Words: 'M5 7V5h14v2M12 5v14M9 19h6',
  File: 'M6 3.5h8l4 4v13H6z',
};
/* Shorter names for the strip of groups. */
const SHORT = {
  Pattern: 'Basics', 'All colours together': 'All colours', 'Heart outline': 'Outline', 'Star outline': 'Outline', 'Edges and light': 'Light',
  'Centre dot, corners and grain': 'Dot, corners, grain', 'Everything you have animated': 'Animated', 'Colour, outline and shadow': 'Colour and shadow', 'Entrance and exit': 'Entrance',
};
const FIRST = { Motion: 'Travel', Words: 'Message' };
const chosen = {}; // the open group of each tab
/* Splits a tab into its groups. A note marked as a rule heads every group after it; buttons after the last group close them. */
function groupsOf(nodes) {
  const out = new Map(), folded = [], tail = [];
  let head = [];
  for (const n of nodes) {
    if (n.tagName === 'DETAILS') { const kids = [...head, n.lastElementChild]; out.set(n.firstElementChild.textContent, kids); folded.push(kids); }
    else if (n.classList.contains('rule')) head = [n];
    else if (folded.length && !n.dataset.part) tail.push(n);
    else { const t = n.dataset.part || FIRST[tab]; out.set(t, [...(out.get(t) || []), n]); }
  }
  folded.forEach(kids => kids.push(...tail));
  return out;
}
const centre = (strip, chip) => { strip.scrollLeft = chip.offsetLeft - strip.offsetLeft - (strip.clientWidth - chip.offsetWidth) / 2; };
const TABS = { Pattern: patternTab, Colour: colourTab, Shape: shapeTab, Motion: motionTab, Mix: mixTab, Words: wordsTab, Sound: soundTab, File: fileTab }; // phones have File inside Pattern, wide screens show the patterns above the tabs
function renderBody() {
  syncs = []; curveDots = [];
  band = clamp(band, 0, look().bands.length - 1);
  const body = $('body'), panel = document.querySelector('.panel'), at = [body.scrollTop, panel.scrollTop], old = document.activeElement, focus = old?.id;
  // A control without an id is found again by its kind and name.
  const alike = n => [...body.querySelectorAll('button, select, summary, input[type=checkbox]')].filter(x => x.tagName === n.tagName && nameOfNode(x) === nameOfNode(n)), nth = !focus && body.contains(old) ? alike(old).indexOf(old) : -1;
  if (phone.matches) {
    const all = groupsOf(TABS[tab]()), names = [...all.keys()], strip = $('parts');
    if (!all.has(chosen[tab])) chosen[tab] = names[0];
    body.replaceChildren(...all.get(chosen[tab]));
    strip.replaceChildren(...names.map(n => el('button', { type: 'button', role: 'radio', 'aria-checked': String(n === chosen[tab]), onclick: () => showPart(n) }, SHORT[n] || n)));
    centre(strip, strip.children[names.indexOf(chosen[tab])]);
  } else body.replaceChildren(...TABS[tab]());
  [body.scrollTop, panel.scrollTop] = at;
  if (focus) $(focus)?.focus({ preventScroll: true });
  else if (nth >= 0) alike(old)[nth]?.focus({ preventScroll: true });
}
const nameOfNode = n => n.getAttribute('aria-label') || (n.closest('label') || n).textContent;
function showPart(name) { chosen[tab] = name; $('body').scrollTop = 0; renderBody(); if (!sheet) setSheet(HALF); }
function renderTabs() {
  $('app').dataset.tab = tab;
  $('tabs').replaceChildren(...Object.keys(TABS).filter(t => t !== (phone.matches ? 'File' : 'Pattern')).map(t => {
    const icon = svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' });
    icon.append(svg('path', { d: ICONS[t] }));
    return el('button', {
      type: 'button', role: 'tab', id: 't-' + t, 'aria-selected': String(t === tab),
      // On phones, pressing the open tab again folds the settings away to show more of the pattern.
      onclick: () => { if (phone.matches && t === tab && sheet && $('grip').offsetParent) setSheet(0); else openTab(t); },
    }, icon, el('span', {}, t));
  }));
}
function openTab(t) {
  if (tab !== t) { tab = t; $('body').scrollTop = 0; }
  if (!sheet) setSheet(HALF);
  renderTabs(); renderBody();
}

/* ---------- phone settings sheet: the share of the screen it takes ---------- */
const HALF = .3, TALL = .62;
let sheet = HALF;
function setSheet(v) {
  sheet = v;
  $('app').style.setProperty('--share', v);
  $('app').classList.toggle('folded', !v);
  $('app').classList.toggle('tall', v > .5);
  $('grip').setAttribute('aria-expanded', String(v > 0));
}
{
  let from, moved;
  $('grip').addEventListener('pointerdown', () => { from = $('body').offsetHeight; moved = false; });
  dragging($('grip'), (ev, e0) => {
    const d = ev.clientY - e0.clientY;
    if (!moved && Math.abs(d) < 5) return;
    moved = true; $('app').classList.add('sizing');
    setSheet(clamp((from - d) / $('app').offsetHeight, 0, TALL));
  }, () => {
    $('app').classList.remove('sizing');
    if (moved) setSheet([0, HALF, TALL].reduce((a, b) => (Math.abs(b - sheet) < Math.abs(a - sheet) ? b : a)));
  });
  // A press without a drag steps through the sizes; this also serves the keyboard.
  $('grip').onclick = () => { if (!moved) setSheet(sheet === HALF ? TALL : HALF); moved = false; };
}
/* Keeps the page inside what the on-screen keyboard leaves free. */
function fitKeyboard() {
  const v = window.visualViewport, app = $('app');
  if (!v || v.scale > 1.01) return;
  const typing = phone.matches && document.activeElement?.matches('textarea, input:not([type=range], [type=checkbox], [type=color])') && v.height < screen.height * .62;
  app.classList.toggle('typing', !!typing);
  if (phone.matches) app.style.setProperty('--vh', v.height + 'px'); else app.style.removeProperty('--vh');
  if (typing) { scrollTo(0, 0); document.activeElement.scrollIntoView({ block: 'nearest' }); }
}
window.visualViewport?.addEventListener('resize', fitKeyboard);

const thumbs = {};
/* Gives the chosen spiral another type. Its colours come along. */
function usePattern(k) {
  const o = owner();
  if (k === o.pattern) return;
  // Each type keeps its own clock, so switching never makes it jump.
  const c = activeClock(), from = thumbs[o.pattern].clock, to = thumbs[k].clock;
  for (const key in from) if (key !== 'mix') { from[key] = c[key]; c[key] = to[key]; }
  o.looks[k] = wear(o.looks[k] || structuredClone(S.looks[k]), look());
  o.pattern = k; wipe = null; changed(); refresh();
}
for (const [k, name] of Object.entries(PATTERNS)) {
  const c = el('canvas', { width: 180, height: 180 });
  const btn = el('button', { type: 'button', role: 'radio', onclick: () => usePattern(k) }, c, name);
  thumbs[k] = { ctx: c.getContext('2d'), btn, clock: newClock() };
  patternsBox.append(btn);
}

/* The strip of layers. Shown once there is something to choose between. */
let chips = [];
function renderLayers() {
  chips = [];
  $('layers').hidden = false;
  const all = stack(), list = ordered();
  $('layers').replaceChildren(...list.map((i, n) => {
    const c = el('canvas', { width: 180, height: 180 });
    chips[i] = c.getContext('2d');
    return el('button', { type: 'button', role: 'radio', 'aria-checked': String(i === layer), class: shown(all[i]) ? '' : 'off', onclick: () => pickLayer(i) }, c, `${n + 1} ${kindName(all[i])}`);
  }), phone.matches ? el('button', { type: 'button', class: 'more', 'aria-label': 'Add a layer', onclick: () => { chosen.Mix = 'Add a layer'; openTab('Mix'); } }, '+')
    : el('button', { type: 'button', class: 'more', title: 'Pictures, GIFs, videos or sounds', onclick: () => pickFiles() }, '+ Your own file'));
  // Keep the chosen layer in sight when the strip is wider than the panel.
  const strip = $('layers'), chip = strip.children[list.indexOf(layer)];
  centre(strip, chip);
  strip.scrollTop = chip.offsetTop - (strip.clientHeight - chip.offsetHeight) / 2;
}
function pickLayer(i) { asking = false; layer = i; band = 0; refresh(); }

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
      msg = i; jumpTo(startOf(i) + Math.min(.5, m.dur / 2)); openTab('Words'); renderTrack();
    } }, m.text || 'Empty');
    const space = el('div', { class: 'space' });
    // Each handle reaches into its own part only, so both can be held when there is no pause between them.
    const size = () => { clip.style.width = m.dur * PPS + 'px'; space.style.width = m.gap * PPS + 'px'; long.style.setProperty('--room', m.dur * PPS / 2 + 'px'); rest.style.setProperty('--room', m.gap * PPS / 2 + 'px'); };
    const long = pull(m, 'dur', .1, 600, '', 'Drag to change how long it shows', () => size()), rest = pull(m, 'gap', 0, 600, 'rest', 'Drag to change the pause', () => size());
    size();
    kids.push(clip, long, space, rest);
  });
  kids.push(el('button', { type: 'button', class: 'add', onclick: () => {
    w.items.push(newMessage('New message'));
    w.on = true; msg = w.items.length - 1; jumpTo(startOf(msg) + .5);
    chosen.Words = 'Message';
    changed(); openTab('Words'); renderTrack();
    const t = $('msgtext'); t.focus({ preventScroll: phone.matches }); t.select();
    $('scroller').scrollLeft = 1e6;
  } }, 'Add message'));
  track.replaceChildren(...kids);
}
const startOf = i => S.words.items.slice(0, i).reduce((s, m) => s + m.dur + m.gap, S.words.lead);
function syncTime() {
  const total = wordsLength(S.words);
  head.style.transform = `translateX(${clock.words * PPS}px)`;
  $('clock').textContent = `${clock.words.toFixed(1)} / ${total.toFixed(1)} s`;
  curveDots.forEach(f => f());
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
$('undo').onclick = undo; $('redo').onclick = redo;
$('sound').onclick = () => { setSound(!player.on); if (player.on) setPlaying(true); if (tab === 'Sound') renderBody(); };
/* iPhones allow full screen for videos only, so there the stage covers the page instead. */
const isFull = () => !!document.fullscreenElement || $('stage').classList.contains('cover');
let leaveTimer;
function showLeave() {
  $('leave').classList.remove('gone');
  clearTimeout(leaveTimer); leaveTimer = setTimeout(() => $('leave').classList.add('gone'), 2500);
}
function cover(on) { $('stage').classList.toggle('cover', on); layout(); if (on) showLeave(); }
$('full').onclick = () => { if (document.fullscreenEnabled) $('stage').requestFullscreen().catch(() => cover(true)); else cover(true); };
$('leave').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else cover(false); };
document.addEventListener('fullscreenchange', () => { layout(); if (isFull()) showLeave(); });
/* The screen stays on while a video is being made or the pattern plays in full screen. */
let awake = false, lock = null;
async function keepAwake(on) {
  awake = on;
  try {
    if (!on) { await lock?.release(); lock = null; } else lock = await navigator.wakeLock?.request('screen');
  } catch { /* not allowed or not supported: the screen dims as usual */ }
}
document.addEventListener('visibilitychange', () => { if (awake && !document.hidden) keepAwake(true); });
const evenPx = v => Math.max(64, Math.round(v / 2) * 2);
const frameNames = Object.fromEntries(Object.keys(FRAMES).map(k => [k, k]));
function pickFrame(k) { S.frame = k; changed(); renderFrames(); layout(); if (tab === 'Pattern') renderBody(); }
function customSize() {
  const side = (key, label) => el('input', {
    type: 'number', min: 64, max: 7680, step: 2, value: S.custom[key], 'aria-label': label,
    onchange: e => { S.custom[key] = evenPx(clamp(+e.target.value || 1080, 64, 7680)); e.target.value = S.custom[key]; changed(); layout(); },
  });
  return [side('w', 'Width in pixels'), '×', side('h', 'Height in pixels'), 'px'];
}
function renderFrames() {
  segmented($('frames'), frameNames, S.frame, pickFrame);
  $('custom').hidden = S.frame !== 'Custom';
  $('custom').replaceChildren(...customSize());
}
addEventListener('keydown', e => {
  // In a text field these keys belong to the text.
  if (rec || document.querySelector('dialog[open]') || e.target.closest?.('input:not([type=range], [type=checkbox], [type=color]), textarea')) return;
  const ctrl = e.ctrlKey || e.metaKey, pressed = e.key.toLowerCase();
  if (ctrl && (pressed === 'y' || (pressed === 'z' && e.shiftKey))) { e.preventDefault(); redo(); }
  else if (ctrl && pressed === 'z') { e.preventDefault(); undo(); }
  else if (e.key === 'Escape' && $('stage').classList.contains('cover')) cover(false);
  else if (e.key === ' ' && !e.target.closest?.('button, [role=button], summary, select, input:not([type=range])')) { e.preventDefault(); setPlaying(!playing); }
});
/* Arrow keys, Home and End move through a row of choices, as in other apps. */
addEventListener('keydown', e => {
  const one = '[role=radio], [role=tab]', from = e.target.closest?.(one), row = from?.closest('[role=radiogroup], [role=tablist]'), by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!row || rec || e.ctrlKey || e.metaKey || e.altKey || !(by || e.key === 'Home' || e.key === 'End')) return;
  const all = [...row.querySelectorAll(one)], home = row.closest('#body, dialog') || document, to = by ? (all.indexOf(from) + by + all.length) % all.length : e.key === 'Home' ? 0 : all.length - 1;
  e.preventDefault();
  all[to].click();
  // The choice may have drawn the row anew.
  const now = row.isConnected ? row : home.querySelector(`[role=radiogroup][aria-label="${CSS.escape(row.getAttribute('aria-label') || '')}"]`);
  now?.querySelectorAll(one)[to]?.focus();
});

/* ---------- touching the pattern ---------- */
/* One finger or the mouse bends the pattern, or moves the words or a picture. Two fingers set size and rotation. */
const fingers = new Map();
let grip = null, tapped = null, outside = false;
function takeHold() {
  const words = tab === 'Words', file = !words && isFile(), o = words ? styleNow() : look(), box = view.getBoundingClientRect(), [a, b] = [...fingers.values()];
  grip = { words, file, o, box, at: a, from: { ...o }, moved: grip?.moved || false, two: b && { far: Math.hypot(b.x - a.x, b.y - a.y), angle: Math.atan2(b.y - a.y, b.x - a.x) } };
}
const inTurn = d => ((d + 180) % 360 + 360) % 360 - 180;
view.addEventListener('pointerdown', e => {
  if (rec) return;
  if (isFull()) showLeave();
  if (e.isPrimary) {
    fingers.clear(); grip = null;
    // Taking hold of a picture chooses it.
    const b = view.getBoundingClientRect(), i = tab === 'Words' ? 0 : fileAt((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height);
    if (i && i !== layer) pickLayer(i);
    outside = !i;
  }
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (fingers.size < 3) takeHold();
});
addEventListener('pointermove', e => {
  if (!grip || !fingers.has(e.pointerId)) return;
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  const { words, file, o, box, at, from, two } = grip, [a, b] = [...fingers.values()];
  if (two && b) {
    const by = Math.hypot(b.x - a.x, b.y - a.y) / Math.max(20, two.far), turn = inTurn((Math.atan2(b.y - a.y, b.x - a.x) - two.angle) * 180 / Math.PI);
    const size = words ? 'size' : 'zoom', angle = words ? 'rotate' : 'angle', [lo, hi] = words ? [.02, 1] : [.1, 6];
    // Snaps upright, so a pinch alone does not tilt anything.
    const to = Math.round(inTurn(from[angle] + turn));
    o[size] = Math.round(clamp(from[size] * by, lo, hi) * 1000) / 1000;
    o[angle] = Math.abs(to) < 5 ? 0 : to;
  } else if (!two && !grip.done) {
    const dx = (a.x - at.x) / box.width, dy = (a.y - at.y) / box.height;
    if (!grip.moved && Math.hypot(a.x - at.x, a.y - at.y) < 5) return;
    if (words || file) {
      // Snaps to the middle, so centring by hand is easy.
      const snap = v => (Math.abs(v) < .015 ? 0 : v);
      o.x = Math.round(snap(clamp(from.x + dx, -1, 1)) * 1000) / 1000; o.y = Math.round(snap(clamp(from.y - dy, -1, 1)) * 1000) / 1000;
    } else {
      o.curve = Math.round(clamp(from.curve + dx * 1.2, -.4, 1.4) * 100) / 100;
      o.density = Math.round(clamp(from.density * Math.exp(-dy * 2), .2, 6) * 100) / 100;
    }
  } else return;
  grip.moved = true;
  $('hint').classList.add('gone');
  syncs.forEach(f => f()); changed();
});
function letGo(e) {
  if (!fingers.delete(e.pointerId) || !grip) return;
  // After a pinch the finger that stays down does nothing, so the pattern does not jump.
  if (fingers.size) { grip.done = true; grip.two = null; return; }
  const still = !grip.moved && !grip.done && e.type === 'pointerup', now = performance.now();
  grip = null;
  if (still && tapped && now - tapped.t < 400 && Math.hypot(e.clientX - tapped.x, e.clientY - tapped.y) < 30) {
    const b = view.getBoundingClientRect(), m = Math.min(b.width, b.height) / 2;
    tapped = null;
    $('hint').classList.add('gone');
    if (!isFile()) turnToGold((e.clientX - b.left - b.width / 2) / m, -(e.clientY - b.top - b.height / 2) / m);
  } else if (still && outside && isFile()) pickLayer(0); // a tap beside a picture goes back to the pattern
  else tapped = still ? { t: now, x: e.clientX, y: e.clientY } : null;
}
/* The wheel resizes a chosen picture, and turns it while Shift is held. */
view.addEventListener('wheel', e => {
  if (rec || tab === 'Words' || !isFile()) return;
  e.preventDefault();
  const l = look(), by = e.deltaY || e.deltaX;
  if (e.shiftKey) l.angle = Math.round(inTurn(l.angle + Math.sign(by) * 3)); else l.zoom = Math.round(clamp(l.zoom * Math.exp(-clamp(by, -200, 200) * .0012), .02, 20) * 1000) / 1000;
  syncs.forEach(f => f()); changed();
}, { passive: false });
addEventListener('pointerup', letGo);
addEventListener('pointercancel', letGo);

/* ---------- export lock ----------
   The export code ships encrypted in export.code.js, and its key in export.locked.js. The password opens that one and appears nowhere in this project. */
const fromBase64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
async function unlockExport(password) {
  const { salt, iv, rounds, data } = window.LOCKED_EXPORT;
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: fromBase64(salt), iterations: rounds }, raw, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const code = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(iv) }, key, fromBase64(data));
  // What the password unlocks is itself the key to the export code, so that code can change without the password.
  const inner = await crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', code), 'AES-GCM', false, ['decrypt']);
  const script = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(window.EXPORT_CODE.iv) }, inner, fromBase64(window.EXPORT_CODE.data));
  document.head.append(el('script', { textContent: new TextDecoder().decode(script) }));
  const save = isApp && iPhone ? shareInstead(window.download) : window.download;
  window.download = save;
}
$('export').onclick = () => {
  if (window.openExport) return window.openExport();
  if (!window.LOCKED_EXPORT || !window.EXPORT_CODE) return toast('Export is not set up yet. Run lock-export.mjs first.');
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

let toastTimer, warning = 0, later = [];
/* A warning stays long enough to be read. What comes meanwhile waits, except that the next warning may follow after three seconds. */
function toast(text, warn = false) {
  if (hush) { hush = false; if (!warn) return; }
  if (warning && !(warn && performance.now() - warning > 3000)) {
    later = later.filter(x => x[1] && x[0] !== text);
    if (text !== $('toast').textContent) later.push([text, warn]);
    return;
  }
  warning = warn && performance.now();
  $('toast').textContent = text; $('toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').classList.remove('on'); warning = 0; if (later.length) toast(...later.shift()); }, clamp(text.length * 65, 3200, 10000));
}

/* ---------- start ---------- */
function refresh() {
  if (phone.matches) {
    patternsBox.remove();
    if (tab === 'File') { tab = 'Pattern'; chosen.Pattern = 'All settings'; }
  } else {
    $('layers').before(patternsBox);
    if (tab === 'Pattern') tab = chosen.Pattern === 'All settings' ? 'File' : 'Colour';
  }
  msg = clamp(msg, 0, Math.max(0, S.words.items.length - 1));
  layer = clamp(layer, 0, S.mix.length);
  patternsBox.hidden = isFile();
  for (const [k, t] of Object.entries(thumbs)) t.btn.setAttribute('aria-checked', String(k === patternNow()));
  fetchSounds(); fetchFiles();
  renderLayers(); renderTabs(); renderBody(); renderTrack(); renderFrames(); showSound(); showBacking(); showFinish(); layout(); showRisk();
}
addEventListener('pagehide', commit);
phone.addEventListener('change', () => { refresh(); fitKeyboard(); });
new ResizeObserver(layout).observe($('stage'));
loadFonts();
if (phone.matches) tab = 'Pattern';
if (matchMedia('(pointer: coarse)').matches) $('hint').textContent = 'Drag to bend. Pinch to zoom and turn. Double-tap for gold.';
setSheet(HALF);
setPlaying(playing);
refresh();
fitKeyboard();
setTimeout(() => $('hint').classList.add('gone'), 9000);
tidySounds().catch(() => {});
openLink();
addEventListener('hashchange', openLink);
requestAnimationFrame(tick);
