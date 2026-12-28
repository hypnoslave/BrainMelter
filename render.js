/* Pattern and word renderer. Every pattern is one scalar field v(x, y); the palette is painted along fract(v). */
const MAX_BANDS = 8;
const HEART_N = 1024;
const lim = (v, a, b) => Math.min(b, Math.max(a, v));

const VERT = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;

const FRAG = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 uRes, uCenter, uLight, uShine;
uniform mat2 uMap; // screen to pattern: rotation, zoom, stretch, mirror
uniform bool uIsHeart;
uniform float uArms, uK, uCurve, uPhase, uSoft, uSoftGrow, uRelief, uVig, uVigStart, uCore, uGrain, uSeed;
uniform vec3 uVigC, uCoreC, uGrade;
uniform sampler2D uHeart;
uniform vec3 uCA[${MAX_BANDS}], uCB[${MAX_BANDS}];
uniform float uEA[${MAX_BANDS + 1}], uEB[${MAX_BANDS + 1}];
uniform int uNA, uNB;
uniform vec3 uWipe; // centre.xy, radius; radius < 0 means no wipe

float heartRadius(vec2 p){
  float a = abs(atan(p.x, p.y)) / 3.14159265 * float(${HEART_N - 1});
  int i = int(a);
  float r0 = texelFetch(uHeart, ivec2(i, 0), 0).r;
  float r1 = texelFetch(uHeart, ivec2(min(i + 1, ${HEART_N - 1}), 0), 0).r;
  return mix(r0, r1, fract(a));
}

// Returns the colour in rgb and the position across the band (0..1) in a.
vec4 paint(float x, float w, vec3 c[${MAX_BANDS}], float e[${MAX_BANDS + 1}], int n){
  vec3 col = vec3(0.); float u = .5;
  for (int i = 0; i < n; i++){
    float a = e[i], b = e[i + 1], cov = 0.;
    for (float k = -1.; k < 1.5; k++) cov += smoothstep(-w, w, x + k - a) - smoothstep(-w, w, x + k - b);
    col += c[i] * cov;
    if (x >= a && x < b) u = (x - a) / (b - a);
  }
  return vec4(col, u);
}

void main(){
  float m = min(uRes.x, uRes.y);
  vec2 q = (2. * gl_FragCoord.xy - uRes) / m;
  vec2 p = uMap * (q - uCenter);
  float Q = length(q);
  float R = max(length(p), 1e-4);
  float r = uIsHeart ? R / heartRadius(p) : R;
  float l = log(r);
  float rad = uK * (abs(uCurve) < .004 ? l : (exp(uCurve * l) - 1.) / uCurve);

  // The angle has a seam, so its gradient is analytic; the radial part has none.
  float turn = uArms / 6.2831853;
  vec2 g = vec2(dFdx(rad), dFdy(rad)) + turn * (transpose(uMap) * vec2(-p.y, p.x)) / (R * R) * (2. / m);
  float px = length(g);
  float w = clamp(px * .75 + uSoft * .3 * mix(1., Q, uSoftGrow), 1e-5, .5);
  float x = fract(rad + turn * atan(p.y, p.x) - uPhase);

  vec4 c = paint(x, w, uCB, uEB, uNB);
  if (uWipe.z >= 0.){
    float inside = 1. - smoothstep(uWipe.z - .12, uWipe.z, distance(q, uWipe.xy));
    c = mix(paint(x, w, uCA, uEA, uNA), c, inside);
  }
  vec3 col = c.rgb;

  float light = -dot(g / max(px, 1e-6), uLight) * cos(3.14159265 * c.a);
  float relief = uRelief * (1. - smoothstep(.12, .45, px)) * (1. - uSoft * .6);
  col *= max(0., 1. + .8 * relief * light);
  col += pow(max(light, 0.), uShine.y) * relief * uShine.x * (col + .04);

  float edge = max(fwidth(r), 1e-4) + uSoft * uCore * .5;
  if (uCore > 0.) col = mix(uCoreC, col, smoothstep(uCore - edge, uCore + edge, r));
  col = mix(col, uVigC, clamp(uVig * smoothstep(uVigStart, uVigStart + 1.75, Q), 0., 1.));

  col = clamp(col, 0., 1.);
  col = mix(col * 12.92, 1.055 * pow(col, vec3(1. / 2.4)) - .055, step(.0031308, col));
  col = mix(vec3(dot(col, vec3(.2126, .7152, .0722))), col, uGrade.x) * uGrade.y;
  col = (col - .5) * uGrade.z + .5;
  float noise = fract(sin(dot(gl_FragCoord.xy + uSeed, vec2(12.9898, 78.233))) * 43758.5453) - .5;
  o = vec4(clamp(col + noise * (1. / 255. + uGrain * .5), 0., 1.), 1.);
}`;

/* Heart outline as radius per angle from "up", measured midway between cleft and tip. */
function heartTable(l) {
  const c = l.hCleft, L = Math.max(l.hLobe, c), W = l.hWidth, k = W / 1.13, T = l.hTip;
  const curves = [
    [[0, c], [.12 * k, c + (L - c) * .79], [.28 * k, L], [.48 * k, L]],
    [[.48 * k, L], [.88 * k, L], [W, .31 + (L - .31) * .56], [W, .31]],
    [[W, .31], [W, -.2], [l.hBelly, -.65 * T], [0, -T]],
  ];
  const pts = [];
  for (const b of curves) for (let i = 0; i <= 700; i++) {
    const t = i / 700, s = 1 - t, w = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
    const x = b.reduce((v, q, j) => v + q[0] * w[j], 0), y = b.reduce((v, q, j) => v + q[1] * w[j], 0);
    pts.push([Math.atan2(Math.max(x, 0), y), Math.max(.02, Math.hypot(x, y))]);
  }
  const out = new Float32Array(HEART_N);
  let j = 0;
  for (let i = 0; i < HEART_N; i++) {
    const a = Math.PI * i / (HEART_N - 1);
    while (j < pts.length - 2 && pts[j + 1][0] < a) j++;
    const [a0, r0] = pts[j], [a1, r1] = pts[j + 1];
    out[i] = r0 + (r1 - r0) * lim((a - a0) / ((a1 - a0) || 1), 0, 1);
  }
  return out;
}

/* ---------- colour ---------- */
const toLinear = c => (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
const toGamma = c => (c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055);
function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => v / 255);
}
function rgbToHex(rgb) {
  return '#' + rgb.map(v => Math.round(lim(v, 0, 1) * 255).toString(16).padStart(2, '0')).join('');
}
const linearRgb = hex => hexToRgb(hex).map(toLinear);
function mixHex(a, b, k) {
  const x = linearRgb(a), y = linearRgb(b);
  return rgbToHex(x.map((v, i) => toGamma(v + (y[i] - v) * k)));
}
function hexToHsv(hex) {
  const [r, g, b] = hexToRgb(hex), v = Math.max(r, g, b), d = v - Math.min(r, g, b);
  let h = 0;
  if (d) h = v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, v ? d / v : 0, v];
}
function hsvToHex(h, s, v) {
  const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return rgbToHex([f(5), f(3), f(1)]);
}

/* ---------- animated values ----------
   Any object may carry mods: { key: { to, sec, wave, shift, duty } }. The value travels from its base to `to` and back. */
const WAVES = { smooth: 'Smooth', straight: 'Straight', blink: 'Blink', ramp: 'Ramp, then jump', random: 'Random' };
const WHOLE = new Set(['arms']);
function waveAt(m, t, loop) {
  const count = loop ? Math.max(1, Math.round(loop / m.sec)) : 0;
  const x = t / (loop ? loop / count : m.sec) + m.shift, f = x - Math.floor(x);
  switch (m.wave) {
    case 'straight': return 1 - Math.abs(1 - 2 * f);
    case 'blink': return f < 1 - m.duty ? 0 : 1;
    case 'ramp': return f;
    case 'random': {
      let i = Math.floor(x);
      if (count) i = ((i % count) + count) % count;
      const h = Math.sin(i * 127.1 + 311.7) * 43758.5453;
      return h - Math.floor(h);
    }
    default: return (1 - Math.cos(2 * Math.PI * f)) / 2;
  }
}
function resolve(obj, t, loop) {
  const mods = obj.mods && Object.entries(obj.mods);
  if (!mods?.length) return obj;
  const out = { ...obj };
  for (const [key, m] of mods) {
    const k = waveAt(m, t, loop), a = obj[key];
    out[key] = typeof a === 'string' ? mixHex(a, m.to, k) : a + (m.to - a) * k;
    if (WHOLE.has(key)) out[key] = Math.round(out[key]);
  }
  return out;
}
function resolveLook(l, t, loop) {
  const out = resolve(l, t, loop);
  if (!l.bands.some(b => b.mods)) return out;
  return { ...out, bands: l.bands.map(b => resolve(b, t, loop)) };
}

class PatternRenderer {
  constructor() {
    this.canvas = document.createElement('canvas');
    const gl = this.gl = this.canvas.getContext('webgl2', { alpha: false, antialias: false });
    if (!gl) throw new Error('WebGL 2 is not available');
    this.init();
    this.canvas.addEventListener('webglcontextlost', e => e.preventDefault());
    this.canvas.addEventListener('webglcontextrestored', () => this.init());
  }
  init() {
    const gl = this.gl, prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    this.heartKey = '';
    this.loc = {};
    this.u = name => (this.loc[name] ??= gl.getUniformLocation(prog, name));
  }
  heart(l) {
    const key = [l.hWidth, l.hLobe, l.hCleft, l.hBelly, l.hTip].join();
    if (key === this.heartKey) return;
    this.heartKey = key;
    const gl = this.gl;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, HEART_N, 1, 0, gl.RED, gl.FLOAT, heartTable(l));
  }
  bands(suffix, bands, hueShift) {
    const gl = this.gl, col = new Float32Array(MAX_BANDS * 3), edge = new Float32Array(MAX_BANDS + 1).fill(1);
    const total = bands.reduce((s, b) => s + b.w, 0);
    let at = 0;
    bands.forEach((b, i) => {
      let hex = b.c;
      if (hueShift) { const [h, s, v] = hexToHsv(hex); hex = hsvToHex((((h + hueShift * 360) % 360) + 360) % 360, s, v); }
      col.set(linearRgb(hex), i * 3);
      edge[i] = at / total; at += b.w;
    });
    gl.uniform3fv(this.u('uC' + suffix), col);
    gl.uniform1fv(this.u('uE' + suffix), edge);
    gl.uniform1i(this.u('uN' + suffix), bands.length);
  }
  /* l: resolved look. clock: { phase, breath (-1..1), drift, turn (turns), all (s) }. wipe: { from: bands, x, y, r } or null */
  draw(w, h, pattern, l, clock, wipe) {
    const gl = this.gl, min = Math.min(w, h), rad = Math.PI / 180;
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    gl.viewport(0, 0, w, h);
    const f = (name, v) => gl.uniform1f(this.u(name), v);
    gl.uniform2f(this.u('uRes'), w, h);
    gl.uniform1i(this.u('uIsHeart'), pattern === 'heart' ? 1 : 0);
    this.heart(l);
    const a = l.angle * rad + clock.turn * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a);
    const z = Math.max(.01, l.zoom * (1 + l.breathZoom * clock.breath)), sx = (l.mirror ? -1 : 1) / l.stretch;
    gl.uniformMatrix2fv(this.u('uMap'), false, [c * sx / z, s / z, -s * sx / z, c / z]);
    gl.uniform2f(this.u('uCenter'), l.x * 2 * w / min, l.y * 2 * h / min);
    gl.uniform2f(this.u('uLight'), Math.sin(l.light * rad), Math.cos(l.light * rad));
    gl.uniform2f(this.u('uShine'), l.shine, l.shineSize);
    f('uArms', l.arms);
    f('uK', l.density * (1 + l.depth * clock.breath));
    f('uCurve', l.curve);
    f('uPhase', clock.phase % 1);
    f('uSoft', l.soft); f('uSoftGrow', l.softGrow);
    f('uRelief', l.relief);
    f('uVig', l.vignette); f('uVigStart', l.vigStart);
    f('uCore', l.core);
    f('uGrain', l.grain); f('uSeed', l.grain ? (clock.all * 60 | 0) % 997 : 0);
    gl.uniform3fv(this.u('uVigC'), linearRgb(l.vigColor));
    gl.uniform3fv(this.u('uCoreC'), linearRgb(l.coreColor));
    gl.uniform3f(this.u('uGrade'), l.sat, l.bright, l.contrast);
    const hue = clock.drift % 1 + l.hue / 360;
    this.bands('B', l.bands, hue);
    this.bands('A', wipe ? wipe.from : l.bands, hue);
    gl.uniform3f(this.u('uWipe'), wipe ? wipe.x : 0, wipe ? wipe.y : 0, wipe ? wipe.r : -1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return this.canvas;
  }
}

/* ---------- breath ----------
   x is 0..1 through one cycle; result -1 (loose) .. 1 (tight). */
const EASES = {
  smooth: k => k * k * (3 - 2 * k),
  straight: k => k,
  soft: k => 1 - (1 - k) ** 3,
  sharp: k => k ** 3,
  spring: k => 1 + 2.70158 * (k - 1) ** 3 + 1.70158 * (k - 1) ** 2,
};
const EASE_NAMES = { smooth: 'Smooth', straight: 'Straight', soft: 'Soft landing', sharp: 'Slow start', spring: 'Springy' };
const breathLength = b => b.in + b.hold + b.out + b.rest;
function breathAt(b, x) {
  const e = b.ease === 'smooth' ? k => (1 - Math.cos(Math.PI * k)) / 2 : EASES[b.ease];
  let t = (x - Math.floor(x)) * breathLength(b);
  if (t < b.in) return 2 * e(t / b.in) - 1;
  if ((t -= b.in) < b.hold) return 1;
  if ((t -= b.hold) < b.out) return 1 - 2 * e(t / b.out);
  return -1;
}

/* ---------- words ---------- */
const FONTS = {
  Figtree: { family: 'Figtree', name: 'Clean', weight: 300 },
  Gloock: { family: 'Gloock', name: 'Serif', weight: 400 },
  Unbounded: { family: 'Unbounded', name: 'Round', weight: 500 },
  Caveat: { family: 'Caveat', name: 'Handwritten', weight: 600 },
  Bebas: { family: 'Bebas Neue', name: 'Tall', weight: 400 },
  Mono: { family: 'Space Mono', name: 'Typewriter', weight: 400 },
};
function fontCss(s, px) {
  const own = s.fontName.replace(/["\\;{}]/g, '').trim();
  return `${s.italic ? 'italic ' : ''}${Math.round(s.weight)} ${px}px ${own ? `"${own}", ` : ''}"${FONTS[s.font].family}", system-ui, sans-serif`;
}
const wordsLength = w => w.items.length ? w.items.reduce((s, m) => s + m.dur + m.gap, w.lead) : 0;
function messageAt(words, t) {
  if ((t -= words.lead) < 0) return null;
  for (const m of words.items) {
    if (t < m.dur) return { m, t };
    if ((t -= m.dur + m.gap) < 0) return null;
  }
  return null;
}
function wrap(ctx, text, max) {
  const lines = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/)) {
      const next = line ? line + ' ' + word : word;
      if (line && ctx.measureText(next).width > max) { lines.push(line); line = word; } else line = next;
    }
    lines.push(line);
  }
  return lines;
}
function blinkAt(s, t) {
  if (!s.blink) return 1;
  const len = s.blinkOn + s.blinkOff, x = t % len, w = s.blinkSoft * Math.min(s.blinkOn, s.blinkOff);
  const up = t < len || !w ? 1 : EASES.smooth(lim(x / w, 0, 1));
  const down = w ? 1 - EASES.smooth(lim((x - s.blinkOn) / w, 0, 1)) : x < s.blinkOn ? 1 : 0;
  return s.blinkLow + (1 - s.blinkLow) * Math.min(up, down);
}
function drawWords(ctx, W, H, words, time) {
  if (!words.on) return;
  const hit = messageAt(words, time);
  if (!hit) return;
  const { m, t } = hit, s = resolve(m.own || words.style, t), min = Math.min(W, H);
  const cased = x => (s.caps === 'upper' ? x.toLocaleUpperCase() : s.caps === 'lower' ? x.toLocaleLowerCase() : x);
  let text = cased(m.text);
  if (s.reveal === 'single') {
    const parts = text.split(/\s+/).filter(Boolean);
    text = parts[Math.min(parts.length - 1, Math.floor(t * s.wordSpeed))] ?? '';
  }

  // Entrance and exit
  let alpha = 1, scale = 1 + s.grow * t / m.dur, dx = 0, dy = 0, rot = s.rotate;
  const move = (kind, k, way) => {
    if (kind === 'snap') return;
    const e = EASES[s.ease](k), left = 1 - e, d = s.dist * min * left * way;
    if (kind === 'fade' || s.fadeToo) alpha *= lim(e, 0, 1);
    if (kind === 'zoom') scale *= s.zoomFrom + (1 - s.zoomFrom) * e;
    else if (kind === 'up') dy += d;
    else if (kind === 'down') dy -= d;
    else if (kind === 'left') dx += d;
    else if (kind === 'right') dx -= d;
    else if (kind === 'spin') rot -= s.spin * left * way;
  };
  move(s.in, s.inTime ? lim(t / s.inTime, 0, 1) : 1, 1);
  move(s.out, s.outTime ? lim((m.dur - t) / s.outTime, 0, 1) : 1, -1);
  alpha *= lim(s.opacity, 0, 1);
  const blink = blinkAt(s, t);

  ctx.save();
  ctx.translate(W / 2 + s.x * W + dx, H / 2 - s.y * H + dy);
  ctx.rotate(rot * Math.PI / 180);
  ctx.scale(scale, scale);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';

  let size = Math.max(1, min * s.size);
  const max = W * s.width;
  const setFont = px => {
    ctx.font = fontCss(s, px);
    if ('letterSpacing' in ctx) ctx.letterSpacing = s.spacing * px + 'px';
  };
  setFont(size);
  if (s.fit) {
    const widest = Math.max(...text.split(/\s+/).map(x => ctx.measureText(x).width));
    if (widest > max) { size *= max / widest; setFont(size); }
  }
  const lines = wrap(ctx, text, max), widths = lines.map(x => ctx.measureText(x).width), block = Math.max(...widths);
  const lh = size * s.line, boxH = m.type ? size * s.boxHeight : 0, gap = m.type ? size * s.boxGap : 0;
  const top = -(lines.length * lh + gap + boxH) / 2;

  ctx.globalAlpha = alpha * blink;
  let letters = s.reveal === 'letters' ? Math.floor(t * s.letterSpeed) + 1 : Infinity;
  let count = s.reveal === 'words' ? Math.floor(t * s.wordSpeed) + 1 : Infinity;
  const shade = on => {
    ctx.shadowColor = on ? s.glowColor : 'transparent';
    ctx.shadowBlur = on ? s.glow * size * scale : 0;
    ctx.shadowOffsetX = on ? s.shadowX * size * scale : 0;
    ctx.shadowOffsetY = on ? s.shadowY * size * scale : 0;
  };
  const shadow = s.glow > 0 || s.shadowX || s.shadowY;
  lines.forEach((line, i) => {
    const x = s.align === 'left' ? -block / 2 : s.align === 'right' ? block / 2 - widths[i] : -widths[i] / 2, y = top + lh * (i + .5);
    let part = line;
    if (letters !== Infinity) { part = line.slice(0, Math.max(0, letters)); letters -= line.length; }
    if (count !== Infinity) { const ws = line.split(' '); part = ws.slice(0, Math.max(0, count)).join(' '); count -= ws.length; }
    if (!part) return;
    shade(shadow);
    if (s.outline > 0) {
      ctx.lineWidth = size * .28 * s.outline;
      ctx.strokeStyle = s.outlineColor;
      ctx.strokeText(part, x, y);
      shade(false);
    }
    ctx.fillStyle = s.color;
    ctx.fillText(part, x, y);
    shade(false);
  });

  if (m.type) {
    const a = alpha * (s.blinkBox ? blink : 1), bw = W * s.boxWidth, y = top + lines.length * lh + gap, mid = y + boxH / 2;
    ctx.beginPath();
    ctx.roundRect(-bw / 2, y, bw, boxH, Math.min(size * s.boxRadius, boxH / 2));
    ctx.globalAlpha = a * s.boxFade;
    ctx.fillStyle = s.boxFill;
    ctx.fill();
    ctx.globalAlpha = a;
    if (s.boxBorder > 0) {
      ctx.lineWidth = size * s.boxBorder;
      ctx.strokeStyle = s.boxBorderColor;
      ctx.stroke();
    }
    ctx.clip();
    setFont(size * s.boxText);
    ctx.fillStyle = s.boxColor;
    const flat = cased((m.answer || m.text).replace(/\s+/g, ' ')), n = Math.floor(Math.max(0, t - s.typeDelay) * s.typeSpeed);
    const typed = flat.slice(0, n), tw = ctx.measureText(typed).width, pad = size * .35;
    const x0 = tw > bw - pad * 2 ? bw / 2 - pad - tw : -tw / 2;
    ctx.fillText(typed, x0, mid);
    if (!typed && s.holder) {
      ctx.globalAlpha = a * s.holderFade;
      const hint = cased(s.holder);
      ctx.fillText(hint, -ctx.measureText(hint).width / 2, mid);
      ctx.globalAlpha = a;
    }
    if (s.cursor && t % (s.cursorOn + s.cursorOff) < s.cursorOn) {
      ctx.fillRect(x0 + tw + size * .05, mid - boxH * .26, Math.max(1, size * s.cursorWidth), boxH * .52);
    }
  }
  ctx.restore();
}
