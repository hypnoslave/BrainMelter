/* Pattern and word renderer. Every pattern is one scalar field v(x, y); the palette is painted along fract(v). */
const MAX_BANDS = 8;
const HEART_N = 1024;
const lim = (v, a, b) => Math.min(b, Math.max(a, v));

const VERT = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;

/* The parts of the shaders that patterns and pictures share: the outlines, and the warps that bend the plane. */
const OUTLINE = `uniform sampler2D uHeart;
uniform float uFold, uSwirl;
uniform vec3 uStar;   // points, inner radius, roundness
uniform vec3 uRipple; // size, count, phase
uniform vec3 uWobble; // size, count, phase
uniform vec2 uEyes;   // how many centres (-1: a linked pair), distance
const float PI = 3.14159265;
float heartRadius(vec2 p){
  float a = abs(atan(p.x, p.y)) / PI * float(${HEART_N - 1});
  int i = int(a);
  float r0 = texelFetch(uHeart, ivec2(i, 0), 0).r;
  float r1 = texelFetch(uHeart, ivec2(min(i + 1, ${HEART_N - 1}), 0), 0).r;
  return mix(r0, r1, fract(a));
}
// Straight edges between tips and inner corners, blended toward a petal curve.
float starRadius(vec2 p){
  float a = atan(p.x, p.y), half_ = PI / uStar.x;
  float b = abs(mod(a + half_, 2. * half_) - half_);
  float line = uStar.y * sin(half_) / (uStar.y * sin(half_ - b) + sin(b));
  return 1.2 * mix(line, mix(uStar.y, 1., .5 + .5 * cos(uStar.x * a)), uStar.z);
}
vec2 cmul(vec2 a, vec2 b){ return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
`;
const WARPS = `  // Warps. Each one bends the plane before the pattern is drawn on it.
  if (uFold > 1.5){
    float s = 2. * PI / uFold, a = abs(mod(atan(p.y, p.x), s) - .5 * s);
    p = length(p) * vec2(cos(a), sin(a));
  }
  if (uWobble.x != 0.) p *= 1. + uWobble.x * .4 * sin(uWobble.y * atan(p.y, p.x) + 2. * PI * uWobble.z);
  if (uRipple.x != 0.) p *= exp(uRipple.x * .35 * sin(2. * PI * (uRipple.y * .5 * length(p) - uRipple.z)));
  float share = 1.;
  if (uEyes.x > 1.5){
    vec2 z = p; float d = uEyes.y;
    for (int i = 1; i < int(uEyes.x); i++){ z = cmul(z, p); d *= uEyes.y; }
    p = z - vec2(d, 0.); share = 1. / uEyes.x;
  } else if (uEyes.x < 0.){
    vec2 a = p - vec2(uEyes.y, 0.), b = p + vec2(uEyes.y, 0.);
    p = cmul(a, vec2(b.x, -b.y)) / max(dot(b, b), 1e-6);
  }
  if (uSwirl != 0.){
    float a = uSwirl * share * log(max(length(p), 1e-4));
    p = cmul(p, vec2(cos(a), sin(a)));
  }
`;

const FRAG = `#version 300 es
precision highp float;
out vec4 o; // colour; in alpha the opacity for a layer, or how much of band 1 is here for the bottom pattern
uniform vec2 uRes, uCenter, uLight, uShine;
uniform mat2 uMap; // screen to pattern: rotation, zoom, stretch, mirror
uniform int uShape; // 0 round, 1 heart, 2 star
uniform float uArms, uK, uCurve, uPhase, uSoft, uSoftGrow, uRelief, uVig, uVigStart, uCore, uGrain, uSeed;
uniform vec3 uVigC, uCoreC, uGrade;
uniform vec3 uCA[${MAX_BANDS}], uCB[${MAX_BANDS}];
uniform float uEA[${MAX_BANDS + 1}], uEB[${MAX_BANDS + 1}], uOA[${MAX_BANDS}], uOB[${MAX_BANDS}]; // band edges and opacities
uniform bool uIsLayer;
uniform vec3 uBack; // seen through the bottom pattern
uniform int uNA, uNB;
uniform vec3 uWipe; // centre.xy, radius; radius < 0 means no wipe

${OUTLINE}
// Returns the colour times its opacity in rgb and the position across the band (0..1) in a.
vec4 paint(float x, float w, vec3 c[${MAX_BANDS}], float e[${MAX_BANDS + 1}], float op[${MAX_BANDS}], int n, out float first, out float solid){
  vec3 col = vec3(0.); float u = .5;
  first = 0.; solid = 0.;
  for (int i = 0; i < n; i++){
    float a = e[i], b = e[i + 1], cov = 0.;
    for (float k = -1.; k < 1.5; k++) cov += smoothstep(-w, w, x + k - a) - smoothstep(-w, w, x + k - b);
    col += c[i] * cov * op[i]; solid += cov * op[i];
    if (i == 0) first = cov;
    if (x >= a && x < b) u = (x - a) / (b - a);
  }
  return vec4(col, u);
}

void main(){
  float m = min(uRes.x, uRes.y);
  vec2 q = (2. * gl_FragCoord.xy - uRes) / m;
  vec2 p = uMap * (q - uCenter);
  float Q = length(q);

${WARPS}
  float R = max(length(p), 1e-4);
  float r = uShape == 1 ? R / heartRadius(p) : uShape == 2 ? R / starRadius(p) : R;
  float l = log(r) * share;
  float rad = uK * (abs(uCurve) < .004 || uEyes.x < 0. ? l : (exp(uCurve * l) - 1.) / uCurve);

  // The angle has a seam, so its gradient comes from p, which has none.
  float turn = uArms / (2. * PI);
  vec2 px1 = dFdx(p), py1 = dFdy(p);
  vec2 g = vec2(dFdx(rad), dFdy(rad)) + turn * vec2(p.x * px1.y - p.y * px1.x, p.x * py1.y - p.y * py1.x) / (R * R);
  float px = length(g);
  float w = clamp(px * .75 + uSoft * .3 * mix(1., Q, uSoftGrow), 1e-5, .5);
  float x = fract(rad + turn * atan(p.y, p.x) - uPhase);

  float first, firstOld, solid, solidOld;
  vec4 c = paint(x, w, uCB, uEB, uOB, uNB, first, solid);
  if (uWipe.z >= 0.){
    float inside = 1. - smoothstep(uWipe.z - .12, uWipe.z, distance(q, uWipe.xy));
    c = mix(paint(x, w, uCA, uEA, uOA, uNA, firstOld, solidOld), c, inside);
    first = mix(firstOld, first, inside); solid = mix(solidOld, solid, inside);
  }
  vec3 col = c.rgb / max(solid, 1e-4);

  float light = -dot(g / max(px, 1e-6), uLight) * cos(PI * c.a);
  float relief = uRelief * (1. - smoothstep(.12, .45, px)) * (1. - uSoft * .6);
  col *= max(0., 1. + .8 * relief * light);
  col += pow(max(light, 0.), uShine.y) * relief * uShine.x * (col + .04);

  if (uCore > 0.){
    float rc = exp(l), edge = max(fwidth(rc), 1e-4) + uSoft * uCore * .5;
    float away = smoothstep(uCore - edge, uCore + edge, rc);
    col = mix(uCoreC, col, away); solid = mix(1., solid, away);
  }
  col = mix(col, uVigC, clamp(uVig * smoothstep(uVigStart, uVigStart + 1.75, Q), 0., 1.));

  col = clamp(col, 0., 1.);
  col = mix(col * 12.92, 1.055 * pow(col, vec3(1. / 2.4)) - .055, step(.0031308, col));
  col = mix(vec3(dot(col, vec3(.2126, .7152, .0722))), col, uGrade.x) * uGrade.y;
  col = (col - .5) * uGrade.z + .5;
  float noise = fract(sin(dot(gl_FragCoord.xy + uSeed, vec2(12.9898, 78.233))) * 43758.5453) - .5;
  if (!uIsLayer) col = mix(uBack, clamp(col, 0., 1.), clamp(solid, 0., 1.));
  o = vec4(clamp(col + noise * (1. / 255. + uGrain * .5), 0., 1.), clamp(uIsLayer ? solid : first, 0., 1.));
}`;

/* ---------- the user's own pictures and videos ----------
   A file is drawn on the same bent plane as a pattern: once, tiled, as an endless zoom, or along the arms of a spiral. */
const LAYS = { once: 'Once', tile: 'Tiled', tunnel: 'Endless zoom', spiral: 'Along a spiral' };
const MASKS = { none: 'The whole picture', circle: 'Circle', heart: 'Heart', star: 'Star' };
const GLIDES = { right: 'To the right', left: 'To the left', up: 'Up', down: 'Down', rise: 'Up and right', sink: 'Down and right' };
const GLIDE_WAYS = { right: [1, 0], left: [-1, 0], up: [0, 1], down: [0, -1], rise: [1, 1], sink: [1, -1] };
const FITS = { whole: 'Show it whole', fill: 'Fill the frame' };
const PICTURE = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 uRes, uCenter;
uniform mat2 uMap;
uniform sampler2D uPic;
uniform vec2 uHalf;  // half the picture, where the short side of the frame is 2
uniform vec4 uCell;  // gap, copies around, size of the next copy, shift of every second row
uniform vec2 uGlide;
uniform vec4 uArm;   // arms, rings, bend, phase
uniform vec4 uKey;   // colour to remove, how much of it
uniform float uKeySoft;
uniform vec4 uGrade; // strength, brightness, contrast, hue in radians
uniform vec4 uTint, uRim; // colour and strength, colour and width
uniform vec3 uEdge;  // round corners, softness, negative
uniform int uLay, uMask;
uniform bool uFlip;
const vec3 LUM = vec3(.2126, .7152, .0722);
${OUTLINE}
vec3 yuv(vec3 c){ float y = dot(c, LUM); return vec3(y, (c.b - y) * .54, (c.r - y) * .64); }

// One copy. q: the place in it, 0 in the middle. gx and gy: how far q moves from one pixel to the next. The colour comes out times its opacity.
vec4 cell(vec2 q, vec2 gx, vec2 gy){
  float m = min(uHalf.x, uHalf.y), d;
  vec2 way = q / max(length(q), 1e-5); // straight out through the nearest edge
  if (uMask == 0){
    float r = min(uEdge.x, 1.) * m;
    vec2 a = abs(q) - uHalf + r;
    d = length(max(a, 0.)) + min(max(a.x, a.y), 0.) - r;
    way = sign(q) * (min(a.x, a.y) > 0. ? normalize(a) : a.x > a.y ? vec2(1., 0.) : vec2(0., 1.));
  } else d = length(q) - m * (uMask == 1 ? 1. : uMask == 2 ? .82 * heartRadius(q) : .83 * starRadius(q));
  float px = max(length(vec2(dot(way, gx), dot(way, gy))), 1e-6);
  float solid = 1. - smoothstep(-uEdge.y * m - .5 * px, .5 * px, d);
  if (solid <= 0.) return vec4(0.);
  vec2 k = vec2(.5, -.5) / uHalf;
  vec4 t = textureGrad(uPic, q * k + .5, gx * k, gy * k);
  float a = t.a;
  vec3 c = t.rgb / max(a, 1e-4);
  if (uKey.a > 0.){
    // Coloured screens are told by their colour, so shadows on them go too. Black, white and grey are told by brightness.
    vec3 key = yuv(uKey.rgb), v = yuv(c);
    float hue = smoothstep(.04, .16, length(key.yz)), reach = uKey.a * .75;
    float far = length((v - key) * vec3(mix(1., .18, hue), vec2(mix(1., 1.6, hue))));
    float keep = smoothstep(reach, reach + max(uKeySoft * .5, .004), far);
    // Takes the glow of the screen off what stays.
    vec2 glow = key.yz / max(length(key.yz), 1e-4);
    float spill = max(dot(v.yz, glow), 0.) * hue * (1. - smoothstep(reach * 1.9, reach * 2.5 + .1, far));
    c.b -= spill * glow.x / .54; c.r -= spill * glow.y / .64; c.g += spill * (glow.x / .54 * LUM.b + glow.y / .64 * LUM.r) / LUM.g;
    a *= keep;
  }
  if (uGrade.w != 0.){
    float s = sin(uGrade.w), e = cos(uGrade.w);
    vec3 axis = vec3(.57735);
    c = c * e + cross(axis, c) * s + axis * dot(axis, c) * (1. - e);
  }
  c = mix(vec3(dot(c, LUM)), c, uGrade.x) * uGrade.y;
  c = clamp((c - .5) * uGrade.z + .5, 0., 1.);
  c = mix(c, 1. - c, uEdge.z);
  if (uTint.a > 0.){
    float y = dot(c, LUM);
    c = mix(c, y < .5 ? uTint.rgb * y * 2. : mix(uTint.rgb, vec3(1.), y * 2. - 1.), uTint.a);
  }
  if (uRim.a > 0.){
    float k = smoothstep(-uRim.a * m - .5 * px, -uRim.a * m + .5 * px, d);
    c = mix(c, uRim.rgb, k); a = mix(a, 1., k);
  }
  return vec4(clamp(c, 0., 1.), 1.) * clamp(a, 0., 1.) * solid;
}

void main(){
  vec2 p = uMap * ((2. * gl_FragCoord.xy - uRes) / min(uRes.x, uRes.y) - uCenter);
${WARPS}
  vec2 gx = dFdx(p), gy = dFdy(p);
  vec4 c;
  if (uLay == 0) c = cell(p, gx, gy);
  else if (uLay == 1){
    vec2 size = 2. * uHalf * (1. + uCell.x), t = p / size - uGlide * uArm.w;
    t.x += uCell.w * .5 * mod(floor(t.y + .5), 2.);
    vec2 id = floor(t + .5), f = t - id;
    if (uFlip) f *= 1. - 2. * mod(id, 2.);
    c = cell(f * size, gx, gy);
  } else if (uLay == 2){
    // Copies inside copies. The smallest one that holds this point lies on top; larger ones show through its clear parts.
    float grow = -log(uCell.z), edge = log(max(max(abs(p.x) / uHalf.x, abs(p.y) / uHalf.y), 1e-5)) / grow;
    float n = ceil(edge - uArm.w);
    c = vec4(0.);
    for (int i = 0; i < 6; i++){
      float z = exp(-(n + float(i) + uArm.w) * grow);
      c += cell(p * z, gx * z, gy * z) * (1. - c.a);
      if (c.a > .99) break;
    }
  } else {
    float R = max(length(p), 1e-4), l = log(R) * share, turn = 1. / (2. * PI);
    float rad = uArm.y * (abs(uArm.z) < .004 ? l : (exp(uArm.z * l) - 1.) / uArm.z);
    // The angle has a seam, so its gradient comes from p, which has none.
    vec2 round_ = turn * vec2(p.x * gx.y - p.y * gx.x, p.x * gy.y - p.y * gy.x) / (R * R), out_ = vec2(dFdx(rad), dFdy(rad)) + uArm.x * round_;
    float at = turn * atan(p.y, p.x);
    vec2 size = 2. * uHalf * (1. + uCell.x), f = vec2(-at * uCell.y, rad + uArm.x * at - uArm.w);
    c = cell((fract(f) - .5) * size, vec2(-uCell.y * round_.x, out_.x) * size, vec2(-uCell.y * round_.y, out_.y) * size);
  }
  o = vec4(c.rgb / max(c.a, 1e-4), c.a);
}`;

/* ---------- mixing ----------
   Lays one painted layer over what is below it. The bottom pattern's first band stays in alpha. */
const BLENDS = {
  blend: 'Lay over', difference: 'Difference', multiply: 'Multiply', screen: 'Screen', overlay: 'Overlay',
  lighten: 'Lighter wins', darken: 'Darker wins', add: 'Add light', colour: 'Colour only',
};
const AREAS = {
  all: 'Everywhere', centre: 'Inside a circle', outside: 'Outside a circle', ring: 'In a ring', slices: 'In slices',
  bands: 'Inside the bottom band 1', dark: 'In the dark parts', light: 'In the light parts',
};
const COMP = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 uRes;
uniform sampler2D uBelow, uLayer, uMask; // uMask: where the first band of the main pattern is
uniform int uMode, uArea;
uniform float uAmount, uGlass;
uniform vec4 uPlace; // reach, softness, slices, angle
const vec3 LUM = vec3(.2126, .7152, .0722);
void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  float m = min(uRes.x, uRes.y);
  vec2 q = (2. * gl_FragCoord.xy - uRes) / m;
  float d = length(q), px = 2. / m;
  vec4 below = texture(uBelow, uv);
  vec3 a = below.rgb;
  float band = texture(uMask, uv).a;
  vec2 at = uv;
  if (uGlass != 0.){
    // Averaging nearby points rounds the band edges, so the bend is smooth like a lens.
    float thick = band;
    for (float i = 0.; i < 16.; i++){
      float t = i * 2.39996, reach = .05 * sqrt((i + .5) / 16.);
      thick += texture(uMask, uv + vec2(cos(t), sin(t)) * reach * m / uRes).a;
    }
    at += q / max(d, .15) * (thick / 17. - .5) * uGlass * .16 * m / uRes;
  }
  vec4 top = texture(uLayer, at);
  vec3 b = top.rgb;

  float s = max(uPlace.y * .5, px), k = 1.;
  if (uArea == 1) k = 1. - smoothstep(uPlace.x - s, uPlace.x + s, d);
  else if (uArea == 2) k = smoothstep(uPlace.x - s, uPlace.x + s, d);
  else if (uArea == 3) k = 1. - smoothstep(.22 - min(s, .22), .22 + s, abs(d - uPlace.x));
  else if (uArea == 4){
    float t = abs(fract((atan(q.y, q.x) + uPlace.w) / 6.2831853 * uPlace.z) - .5) * 2.;
    float e = clamp(max(uPlace.y * .5, px * uPlace.z / (3.14159 * max(d, 1e-3))), 0., .5);
    k = smoothstep(.5 - e, .5 + e, t);
  }
  else if (uArea == 5) k = band;
  else if (uArea > 5){
    k = smoothstep(uPlace.x * .5 - s * .5, uPlace.x * .5 + s * .5, dot(a, LUM));
    if (uArea == 6) k = 1. - k;
  }

  vec3 c = b;
  if (uMode == 1) c = abs(a - b);
  else if (uMode == 2) c = a * b;
  else if (uMode == 3) c = 1. - (1. - a) * (1. - b);
  else if (uMode == 4) c = mix(2. * a * b, 1. - 2. * (1. - a) * (1. - b), step(.5, a));
  else if (uMode == 5) c = max(a, b);
  else if (uMode == 6) c = min(a, b);
  else if (uMode == 7) c = min(a + b, 1.);
  else if (uMode == 8){
    float want = dot(a, LUM);
    c = b + want - dot(b, LUM);
    float lo = min(c.r, min(c.g, c.b)), hi = max(c.r, max(c.g, c.b));
    if (lo < 0.) c = want + (c - want) * want / max(want - lo, 1e-4);
    if (hi > 1.) c = want + (c - want) * (1. - want) / max(hi - want, 1e-4);
  }
  o = vec4(mix(a, c, k * uAmount * top.a), below.a);
}`;

/* ---------- effects on the finished picture ---------- */
const BLUR = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 uRes, uStep;
uniform bool uBright;
uniform sampler2D uScene;
void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  vec3 sum = vec3(0.); float total = 0.;
  for (float i = -12.; i < 12.5; i++){
    float w = exp(-i * i / 32.);
    vec3 c = texture(uScene, uv + uStep * i).rgb;
    if (uBright) c *= smoothstep(.35, .95, max(c.r, max(c.g, c.b)));
    sum += c * w; total += w;
  }
  o = vec4(sum / total, 1.);
}`;
const POST = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 uRes;
uniform float uSplit, uZoom, uBloom;
uniform sampler2D uScene, uGlow;
void main(){
  vec2 uv = gl_FragCoord.xy / uRes, c = uv - .5;
  float seed = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  float n = uZoom > 0. ? 24. : 1.;
  vec3 col = vec3(0.);
  for (float i = 0.; i < n; i++){
    float k = 1. - uZoom * .4 * (i + seed) / n;
    col += vec3(texture(uScene, .5 + c * k).r, texture(uScene, .5 + c * k * (1. - uSplit * .06)).g, texture(uScene, .5 + c * k * (1. - uSplit * .12)).b);
  }
  col /= n;
  if (uBloom > 0.) col = 1. - (1. - col) * (1. - min(texture(uGlow, uv).rgb * uBloom, 1.));
  o = vec4(clamp(col + (seed - .5) / 255., 0., 1.), 1.);
}`;

/* ---------- afterimage ----------
   Each frame leaves a picture behind that fades, and on the way may grow, turn and change colour. */
const TRAILS = { echo: 'Soft echo', light: 'Trails of light', dark: 'Trails of shadow' };
const TRAIL = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 uRes;
uniform sampler2D uNew, uOld;
uniform mat2 uBack;  // where a point of the old picture was one frame ago
uniform float uKeep, uHue;
uniform int uHow;
void main(){
  vec4 now = texture(uNew, gl_FragCoord.xy / uRes);
  vec3 old = texture(uOld, uBack * (gl_FragCoord.xy - .5 * uRes) / uRes + .5).rgb;
  if (uHue != 0.){
    float s = sin(uHue), c = cos(uHue);
    vec3 k = vec3(.57735);
    old = clamp(old * c + cross(k, old) * s + k * dot(k, old) * (1. - c), 0., 1.);
  }
  vec3 col = uHow == 0 ? mix(now.rgb, old, uKeep) : uHow == 1 ? max(now.rgb, old * uKeep) : min(now.rgb, 1. - (1. - old) * uKeep);
  o = vec4(col, now.a);
}`;
const SHOW = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 uRes;
uniform sampler2D uNew, uOld;
uniform float uAmount;
void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  float grain = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
  o = vec4(clamp(mix(texture(uNew, uv).rgb, texture(uOld, uv).rgb, uAmount) + grain, 0., 1.), texture(uNew, uv).a);
}`;
/* The same picture on black and on white shows how see-through each point is. */
const CLEAR = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 uRes;
uniform sampler2D uDark, uBright;
void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  vec3 a = texture(uDark, uv).rgb, gap = texture(uBright, uv).rgb - a;
  float solid = clamp(1. - (gap.r + gap.g + gap.b) / 3., 0., 1.);
  solid = solid < .012 ? 0. : solid > .988 ? 1. : solid;
  o = vec4(min(a, vec3(solid)), solid);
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
const WHOLE = new Set(['arms', 'points', 'fold', 'wobbleCount', 'slices']);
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

const SHAPES = { spiral: 0, heart: 1, wide: 0, star: 2 };
class PatternRenderer {
  /* clear: keeps see-through parts see-through instead of filling them with the background. */
  constructor(clear = false) {
    this.canvas = document.createElement('canvas');
    this.clear = clear;
    const gl = this.gl = this.canvas.getContext('webgl2', { alpha: clear, antialias: false });
    if (!gl) throw new Error('WebGL 2 is not available');
    this.init();
    this.canvas.addEventListener('webglcontextlost', e => e.preventDefault());
    this.canvas.addEventListener('webglcontextrestored', () => this.init());
  }
  init() {
    const gl = this.gl;
    this.programs = {}; this.textures = {}; this.trails = {}; this.pics = {}; this.heartKey = '';
    // Finer numbers let a fading picture vanish completely. With 8 bits a faint ghost would stay.
    this.fine = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    // Unit 0 always holds the heart outline; painted layers use the other units.
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    this.use('pattern', FRAG);
  }
  /* Switches to a program, compiled on first use. Afterwards this.u(name) finds its uniforms. */
  use(name, frag) {
    const gl = this.gl;
    let p = this.programs[name];
    if (!p) {
      const prog = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(prog, s);
      }
      gl.bindAttribLocation(prog, 0, 'a');
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      const loc = {};
      p = this.programs[name] = { prog, u: key => (loc[key] ??= gl.getUniformLocation(prog, key)) };
    }
    gl.useProgram(p.prog);
    this.u = p.u;
  }
  /* Draws the next pass into a named texture, or onto the canvas when the name is null. */
  target(name, w, h) {
    const gl = this.gl;
    if (name) {
      let t = this.textures[name];
      if (!t || t.w !== w || t.h !== h) {
        t ??= this.textures[name] = { tex: gl.createTexture(), fb: gl.createFramebuffer() };
        t.w = w; t.h = h;
        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, t.tex);
        if (this.fine && name.startsWith('trail')) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
        else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
        for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.MIRRORED_REPEAT);
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
        gl.bindTexture(gl.TEXTURE_2D, null);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
    } else gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.uniform2f(this.u('uRes'), w, h);
  }
  read(uniform, name, unit) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, this.textures[name].tex);
    gl.uniform1i(this.u(uniform), unit);
  }
  fill() { this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); }
  size(w, h) { if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; } }
  heart(l) {
    const key = [l.hWidth, l.hLobe, l.hCleft, l.hBelly, l.hTip].join();
    if (key === this.heartKey) return;
    this.heartKey = key;
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, HEART_N, 1, 0, gl.RED, gl.FLOAT, heartTable(l));
  }
  bands(suffix, bands, hueShift) {
    const gl = this.gl, col = new Float32Array(MAX_BANDS * 3), edge = new Float32Array(MAX_BANDS + 1).fill(1), solid = new Float32Array(MAX_BANDS);
    const total = bands.reduce((s, b) => s + b.w, 0);
    let at = 0;
    bands.forEach((b, i) => {
      let hex = b.c;
      if (hueShift) { const [h, s, v] = hexToHsv(hex); hex = hsvToHex((((h + hueShift * 360) % 360) + 360) % 360, s, v); }
      col.set(linearRgb(hex), i * 3);
      solid[i] = lim(b.a ?? 1, 0, 1);
      edge[i] = at / total; at += b.w;
    });
    gl.uniform3fv(this.u('uC' + suffix), col);
    gl.uniform1fv(this.u('uE' + suffix), edge);
    gl.uniform1fv(this.u('uO' + suffix), solid);
    gl.uniform1i(this.u('uN' + suffix), bands.length);
  }
  /* A layer is { pattern, l, clock, wipe, mix }. l: resolved look.
     clock: { phase, breath (-1..1), drift, turn (turns), zoom (factor), ripple, wobble, all (s) }. wipe: { from: bands, x, y, r } or null */
  paint(target, w, h, { pattern, l, clock, wipe, mix, pic }, back = '#000000') {
    const gl = this.gl, rad = Math.PI / 180;
    if (pic) return this.paintFile(target, w, h, l, clock, pic);
    this.use('pattern', FRAG);
    this.target(target, w, h);
    const f = (name, v) => gl.uniform1f(this.u(name), v);
    gl.uniform1i(this.u('uShape'), SHAPES[pattern]);
    gl.uniform1i(this.u('uIsLayer'), mix ? 1 : 0);
    gl.uniform3fv(this.u('uBack'), hexToRgb(back));
    this.plane(w, h, l, clock);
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
    this.fill();
  }
  /* Where the plane lies and how it bends: the same for patterns and pictures. */
  plane(w, h, l, clock) {
    const gl = this.gl, min = Math.min(w, h), a = l.angle * Math.PI / 180 + clock.turn * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a);
    const z = Math.max(.001, l.zoom * clock.zoom * (1 + l.breathZoom * clock.breath)), sx = (l.mirror ? -1 : 1) / l.stretch;
    this.heart(l);
    gl.uniform1i(this.u('uHeart'), 0);
    gl.uniformMatrix2fv(this.u('uMap'), false, [c * sx / z, s / z, -s * sx / z, c / z]);
    gl.uniform2f(this.u('uCenter'), l.x * 2 * w / min, l.y * 2 * h / min);
    gl.uniform1f(this.u('uFold'), l.fold); gl.uniform1f(this.u('uSwirl'), l.swirl);
    gl.uniform3f(this.u('uStar'), l.points, Math.cos(Math.PI / l.points) * (1 - l.tip), l.petal);
    gl.uniform3f(this.u('uRipple'), l.ripple, l.rippleCount, clock.ripple % 1);
    gl.uniform3f(this.u('uWobble'), l.wobble, l.wobbleCount, clock.wobble % 1);
    gl.uniform2f(this.u('uEyes'), l.eyes === 'pair' ? -1 : +l.eyes, l.eyeGap);
  }
  /* pic: { key, el, w, h, stamp }. The picture goes to the graphics card again only when its stamp changes. */
  picture({ key, el, stamp }) {
    const gl = this.gl;
    let t = this.pics[key];
    gl.activeTexture(gl.TEXTURE1);
    if (!t) {
      t = this.pics[key] = { tex: gl.createTexture(), stamp: null };
      gl.bindTexture(gl.TEXTURE_2D, t.tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      const sharp = gl.getExtension('EXT_texture_filter_anisotropic'); // keeps bent pictures from blurring
      if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    } else gl.bindTexture(gl.TEXTURE_2D, t.tex);
    t.used = this.turn;
    if (t.stamp === stamp) return;
    // Colours are stored times their opacity, so clear edges blend without a dark rim.
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, el);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    t.stamp = stamp;
  }
  paintFile(target, w, h, l, clock, pic) {
    const gl = this.gl, min = Math.min(w, h), fw = w / min, fh = h / min, shape = pic.w / pic.h, tall = l.fit === 'fill' ? Math.max(fh, fw / shape) : Math.min(fh, fw / shape);
    const four = (name, colour, v) => gl.uniform4f(this.u(name), ...hexToRgb(colour), v);
    this.use('picture', PICTURE);
    this.target(target, w, h);
    this.plane(w, h, l, clock);
    this.picture(pic);
    gl.uniform1i(this.u('uPic'), 1);
    gl.uniform2f(this.u('uHalf'), tall * shape, tall);
    gl.uniform1i(this.u('uLay'), Object.keys(LAYS).indexOf(l.lay));
    gl.uniform1i(this.u('uMask'), Object.keys(MASKS).indexOf(l.mask));
    gl.uniform4f(this.u('uCell'), l.tileGap, Math.max(1, Math.round(l.around)), lim(l.nest, .02, .99), l.brick ? 1 : 0);
    gl.uniform2f(this.u('uGlide'), ...GLIDE_WAYS[l.glide]);
    gl.uniform1i(this.u('uFlip'), l.flip ? 1 : 0);
    // Two rows make one full step where every second one differs.
    gl.uniform4f(this.u('uArm'), l.arms, l.density * (1 + l.depth * clock.breath), l.curve, clock.phase % (l.lay === 'tile' ? 2 : 1));
    four('uKey', l.keyColor, l.keyOut ? Math.max(.001, l.keyReach) : 0);
    gl.uniform1f(this.u('uKeySoft'), l.keySoft);
    gl.uniform4f(this.u('uGrade'), l.sat, l.bright, l.contrast, (l.hue / 360 + clock.drift) % 1 * 2 * Math.PI);
    four('uTint', l.tintColor, l.tint); four('uRim', l.rimColor, l.rim);
    gl.uniform3f(this.u('uEdge'), l.corner, l.soft, l.negative);
    this.fill();
  }
  /* layers: bottom first. fx: resolved { back, split, zoomBlur, bloom, bloomSize, trail... }. dt: seconds since the last frame, for the afterimage. */
  draw(w, h, layers, fx = {}, dt = 1 / 60) {
    this.size(w, h);
    this.turn = (this.turn || 0) + 1;
    for (const [k, t] of Object.entries(this.pics)) if (this.turn - t.used > 600) { this.gl.deleteTexture(t.tex); delete this.pics[k]; }
    if (!this.clear) { this.scene(null, w, h, layers, fx, fx.back, dt); return this.canvas; }
    this.scene('dark', w, h, layers, fx, '#000000', dt);
    this.scene('bright', w, h, layers, fx, '#ffffff', dt);
    this.use('clear', CLEAR);
    this.target(null, w, h);
    this.read('uDark', 'dark', 1); this.read('uBright', 'bright', 2);
    this.fill();
    return this.canvas;
  }
  flat(target, w, h, back) {
    this.target(target, w, h);
    this.gl.clearColor(...hexToRgb(back), target ? 0 : 1);
    this.gl.clear(this.gl.COLOR_BUFFER_BIT);
  }
  /* Forgets the afterimage, so the next frame starts without one. */
  forget() { this.trails = {}; }
  /* Lays the fading old pictures over `now` and draws the result into `out`. */
  trail(out, now, w, h, fx, back, dt) {
    const gl = this.gl, old = 'trail' + back, fresh = 'trailnew' + back, was = this.trails[back];
    const kept = was && was.w === w && was.h === h && this.textures[old];
    const a = fx.trailTurn * Math.PI / 180 * dt, z = Math.exp(-fx.trailZoom * dt), c = Math.cos(a) * z, s = Math.sin(a) * z;
    this.use('trail', TRAIL);
    this.target(fresh, w, h);
    this.read('uNew', now, 1); this.read('uOld', kept ? old : now, 2);
    // The turn happens in pixels, so it stays round in a frame that is not square.
    gl.uniformMatrix2fv(this.u('uBack'), false, [c, s, -s, c]);
    gl.uniform1f(this.u('uKeep'), kept ? Math.exp(-dt / Math.max(.02, fx.trailTime)) : 0);
    gl.uniform1f(this.u('uHue'), fx.trailHue * Math.PI / 180 * dt);
    gl.uniform1i(this.u('uHow'), Object.keys(TRAILS).indexOf(fx.trailMode));
    this.fill();
    [this.textures[old], this.textures[fresh]] = [this.textures[fresh], this.textures[old]];
    if (!this.textures[fresh]) delete this.textures[fresh];
    this.trails[back] = { w, h };
    this.use('show', SHOW);
    this.target(out, w, h);
    this.read('uNew', now, 1); this.read('uOld', old, 2);
    gl.uniform1f(this.u('uAmount'), lim(fx.trail, 0, 1));
    this.fill();
  }
  /* Draws the whole picture into a named texture, or onto the canvas when `out` is null. */
  scene(out, w, h, layers, fx, back, dt) {
    // A bottom layer without mix settings fills the frame. Otherwise the plain background is the bottom.
    const gl = this.gl, whole = layers[0] && !layers[0].mix, over = layers.slice(whole ? 1 : 0).filter(x => x.mix.amount > 0), post = fx.split > 0 || fx.zoomBlur > 0 || fx.bloom > 0;
    const trail = fx.trail > 0, plain = !post && !trail;
    if (!trail) this.trails = {};
    const bottom = to => (whole ? this.paint(to, w, h, layers[0], back) : this.flat(to, w, h, back));
    if (!over.length && plain) return bottom(out);
    let below = 'a', next = 'b';
    bottom(below);
    // With something behind the main pattern, its first band is painted apart for the layers that look for it.
    const main = !whole && over.some(x => x.mix.area === 'bands' || x.mix.glass) && layers.find(x => x.main);
    if (main) this.paint('mask', w, h, { ...main, mix: null }, back);
    over.forEach((x, i) => {
      const m = x.mix;
      this.paint('layer', w, h, x);
      this.use('mix', COMP);
      this.target(plain && i === over.length - 1 ? out : next, w, h);
      this.read('uBelow', below, 1); this.read('uLayer', 'layer', 2);
      if (main) this.read('uMask', 'mask', 3); else gl.uniform1i(this.u('uMask'), 1);
      gl.uniform1i(this.u('uMode'), Object.keys(BLENDS).indexOf(m.mode));
      gl.uniform1i(this.u('uArea'), Object.keys(AREAS).indexOf(m.area));
      gl.uniform1f(this.u('uAmount'), m.amount);
      gl.uniform1f(this.u('uGlass'), m.glass);
      gl.uniform4f(this.u('uPlace'), m.reach, m.edge, m.slices, m.areaTurn * Math.PI / 180);
      this.fill();
      [below, next] = [next, below];
    });
    if (trail) { this.trail(post ? next : out, below, w, h, fx, back, dt); below = next; }
    if (post) {
      if (fx.bloom > 0) {
        const bw = Math.max(1, Math.round(w / 4)), bh = Math.max(1, Math.round(h / 4)), reach = fx.bloomSize * .012 * Math.min(w, h);
        this.use('blur', BLUR);
        for (const [to, from, x, y] of [['glow1', below, reach / w, 0], ['glow2', 'glow1', 0, reach / h]]) {
          this.target(to, bw, bh);
          this.read('uScene', from, 1);
          gl.uniform2f(this.u('uStep'), x, y);
          gl.uniform1i(this.u('uBright'), to === 'glow1' ? 1 : 0);
          this.fill();
        }
      }
      this.use('post', POST);
      this.target(out, w, h);
      this.read('uScene', below, 1);
      if (fx.bloom > 0) this.read('uGlow', 'glow2', 2); else gl.uniform1i(this.u('uGlow'), 1);
      gl.uniform1f(this.u('uSplit'), Math.max(0, fx.split));
      gl.uniform1f(this.u('uZoom'), Math.max(0, fx.zoomBlur));
      gl.uniform1f(this.u('uBloom'), Math.max(0, fx.bloom));
      this.fill();
    }
  }
}

/* ---------- beat ----------
   How strong the push of the beat is, 0..1, at x (0..1) between one push and the next. */
const PULSES = { kick: 'Hit and fade', swell: 'Swell', heart: 'Heartbeat', gate: 'On and off' };
function pulseAt(kind, sharp, x) {
  x -= Math.floor(x);
  const hit = y => (y < 0 ? 0 : Math.min(1, y / .03) * Math.exp(-Math.max(0, y - .03) * (2 + sharp * 14)));
  if (kind === 'swell') return ((1 + Math.cos(2 * Math.PI * x)) / 2) ** (1 + sharp * 5);
  if (kind === 'heart') return Math.min(1, hit(x) + .65 * hit(x - .3));
  if (kind === 'gate') return EASES.smooth(lim(x / .03, 0, 1)) * (1 - EASES.smooth(lim((x - .5 * (1 - sharp * .8)) / .03, 0, 1)));
  return hit(x);
}
const pulseMeans = {};
function pulseMean(kind, sharp) {
  return pulseMeans[kind + sharp] ??= Array.from({ length: 400 }, (_, i) => pulseAt(kind, sharp, (i + .5) / 400)).reduce((a, b) => a + b, 0) / 400;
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
/* Browsers without letter spacing for canvas text get it letter by letter. Joined scripts stay as they are, since gaps would tear them apart. */
const JOINED = /[\u0590-\u08ff\u0900-\u0dff\ufb1d-\ufdff\ufe70-\ufeff]/;
const lettersOf = text => (window.Intl?.Segmenter ? Array.from(new Intl.Segmenter().segment(text), x => x.segment) : [...text]);
const spaced = (ctx, text) => (ctx.gapByHand && !JOINED.test(text) ? ctx.gapByHand : 0);
function widthOf(ctx, text) { const gap = spaced(ctx, text); return ctx.measureText(text).width + (gap ? gap * lettersOf(text).length : 0); }
/* draw: 'fillText' or 'strokeText' */
function putText(ctx, draw, text, x, y) {
  const gap = spaced(ctx, text);
  if (!gap) return ctx[draw](text, x, y);
  let before = '';
  // Each place is measured from the start of the line, which keeps the kerning between the letters.
  lettersOf(text).forEach((letter, i) => { before += letter; ctx[draw](letter, x + ctx.measureText(before).width - ctx.measureText(letter).width + i * gap, y); });
}
function wrap(ctx, text, max) {
  const lines = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/)) {
      const next = line ? line + ' ' + word : word;
      if (line && widthOf(ctx, next) > max) { lines.push(line); line = word; } else line = next;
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
    if ('letterSpacing' in ctx) ctx.letterSpacing = s.spacing * px + 'px'; else ctx.gapByHand = s.spacing * px;
  };
  setFont(size);
  if (s.fit) {
    const widest = Math.max(...text.split(/\s+/).map(x => widthOf(ctx, x)));
    if (widest > max) { size *= max / widest; setFont(size); }
  }
  const lines = wrap(ctx, text, max), widths = lines.map(x => widthOf(ctx, x)), block = Math.max(...widths);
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
      putText(ctx, 'strokeText', part, x, y);
      shade(false);
    }
    ctx.fillStyle = s.color;
    putText(ctx, 'fillText', part, x, y);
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
    const typed = flat.slice(0, n), tw = widthOf(ctx, typed), pad = size * .35;
    const x0 = tw > bw - pad * 2 ? bw / 2 - pad - tw : -tw / 2;
    putText(ctx, 'fillText', typed, x0, mid);
    if (!typed && s.holder) {
      ctx.globalAlpha = a * s.holderFade;
      const hint = cased(s.holder);
      putText(ctx, 'fillText', hint, -widthOf(ctx, hint) / 2, mid);
      ctx.globalAlpha = a;
    }
    if (s.cursor && t % (s.cursorOn + s.cursorOff) < s.cursorOn) {
      ctx.fillRect(x0 + tw + size * .05, mid - boxH * .26, Math.max(1, size * s.cursorWidth), boxH * .52);
    }
  }
  ctx.restore();
}
