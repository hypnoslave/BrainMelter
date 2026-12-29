/* The user's own files as layers: pictures, moving pictures and videos. They stay on this device and are never uploaded. */
const MEDIA = { image: 'Picture', gif: 'GIF', video: 'Video' };
const FILE = {
  negative: ['Negative', 0, 1, .01, { ...P }],
  tint: ['One colour', 0, 1, .01, { ...P }],
  keyReach: ['How much to remove', 0, 1, .01, { ...P, hard: [0, 3] }],
  keySoft: ['Softness of the edge', 0, 1, .01, { ...P, hard: [0, 3] }],
  corner: ['Round corners', 0, 1, .01, { ...P }],
  rim: ['Border', 0, .3, .005, { ...P, hard: [0, 2] }],
  tileGap: ['Gap', 0, 1, .01, { ...P, hard: [0, 20] }],
  around: ['Copies around', 1, 24, 1, { hard: [1, 120] }],
  nest: ['Size of the next copy', .1, .95, .01, { ...P, hard: [.02, .99] }],
  delay: ['Appears after', 0, 30, .1, { ...S1, hard: [0, 3600], anim: false }],
  stay: ['Stays for', 0, 30, .1, { ...S1, hard: [0, 3600], anim: false }],
  from: ['Skip the first', 0, 60, .1, { ...S1, hard: [0, 36000], anim: false }],
  rate: ['Speed', .25, 3, .05, { ...P, hard: [.1, 8], anim: false }],
  volume: ['Volume', 0, 1.5, .01, { ...P, hard: [0, 4], anim: false }],
};
WHOLE.add('around');
const fileLook = () => ({
  ...plainLook(), bands: [], arms: 1, density: .8, curve: 0, flow: .2, depth: 0, soft: 0, zoom: .7, breath: { in: 2.1, hold: 0, out: 2.1, rest: 0, ease: 'smooth' },
  file: '', name: '', media: 'image', lay: 'once', fit: 'whole', mask: 'none', corner: 0, rim: 0, rimColor: '#ffffff',
  tint: 0, tintColor: '#f7c437', negative: 0, keyOut: false, keyColor: '#00ff00', keyReach: .4, keySoft: .15,
  tileGap: 0, brick: false, flip: false, glide: 'right', around: 4, nest: .5, front: false,
  repeat: 'loop', delay: 0, stay: 0, from: 0, rate: 1, volume: 1,
  in: 'snap', out: 'snap', inTime: .45, outTime: .45, ease: 'smooth', fadeToo: true, zoomFrom: .5, dist: .5, spin: 90,
});

/* ---------- reading files ----------
   A file becomes { kind, w, h, dur } with `el` for a still picture, `make` for a moving one or `url` for a video. */
const files = Object.create(null); // by id; null when the file is not on this device
const MOST_PX = 4096;
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const once = (node, good, bad = 'error', ms = 20000) => new Promise((yes, no) => {
  const timer = setTimeout(() => no(new Error('timeout')), ms), stop = f => () => { clearTimeout(timer); f(); };
  node.addEventListener(good, stop(yes), { once: true }); node.addEventListener(bad, stop(() => no(new Error(bad))), { once: true });
});
const newCanvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
async function readStill(blob) {
  const img = new Image(), url = URL.createObjectURL(blob);
  try {
    img.src = url;
    await once(img, 'load');
    // Drawings without a fixed size are drawn large, so they stay sharp.
    let w = img.naturalWidth || 1000, h = img.naturalHeight || 1000;
    const k = Math.min(MOST_PX / Math.max(w, h), /svg/.test(blob.type) ? 1600 / Math.max(w, h) : 1);
    if (k !== 1) { w *= k; h *= k; }
    const el = newCanvas(w, h);
    const ctx = el.getContext('2d');
    ctx.drawImage(img, 0, 0, el.width, el.height);
    ctx.getImageData(0, 0, 1, 1); // fails now rather than later when a browser refuses to read this kind of drawing
    return { kind: 'image', el, w: el.width, h: el.height, dur: 0 };
  } finally { URL.revokeObjectURL(url); }
}
/* Takes a GIF apart. Its frames stay packed and are drawn when their time comes, so long ones need little memory. */
function readGif(b) {
  const two = i => b[i] | b[i + 1] << 8, w = two(6), h = two(8), frames = [];
  if (!w || !h || w * h > 4e7) throw new Error('not a GIF');
  let at = 13, all = null, next = { how: 0, delay: 0, clear: -1 };
  const table = n => b.subarray(at, at += 3 * n), blocks = () => { const out = []; for (let n; (n = b[at++]);) out.push(b.subarray(at, at += n)); return out; };
  if (b[10] & 128) all = table(2 << (b[10] & 7));
  while (at < b.length) {
    const kind = b[at++];
    if (kind === 0x21) {
      if (b[at++] === 0xf9 && b[at] === 4) next = { how: b[at + 1] >> 2 & 7, delay: two(at + 2), clear: b[at + 1] & 1 ? b[at + 4] : -1 };
      blocks();
    } else if (kind === 0x2c) {
      const f = { ...next, x: two(at), y: two(at + 2), w: two(at + 4), h: two(at + 6), lace: !!(b[at + 8] & 64) }, own = b[at + 8];
      at += 9;
      f.table = own & 128 ? table(2 << (own & 7)) : all;
      f.min = b[at++]; f.data = blocks();
      if (f.table && f.w && f.h && f.min > 0 && f.min < 9) frames.push(f);
      next = { how: 0, delay: 0, clear: -1 };
    } else break; // the end, or damage
  }
  if (!frames.length) throw new Error('empty GIF');
  return { w, h, frames };
}
function unpackGif({ data, min, w, h }) {
  const out = new Uint8Array(w * h), before = new Uint16Array(4096), last = new Uint8Array(4096), pile = new Uint8Array(4097), clear = 1 << min;
  let size = min + 1, next = clear + 2, old = -1, first = 0, hold = 0, bits = 0, at = 0;
  for (let i = 0; i < clear; i++) last[i] = i;
  for (const part of data) for (const byte of part) {
    hold |= byte << bits; bits += 8;
    while (bits >= size) {
      const code = hold & ((1 << size) - 1);
      hold >>>= size; bits -= size;
      if (code === clear) { size = min + 1; next = clear + 2; old = -1; continue; }
      if (code === clear + 1 || code > next) return out;
      if (old < 0) { out[at++] = first = old = code; continue; }
      let n = 0, c = code;
      if (code === next) { pile[n++] = first; c = old; }
      while (c > clear) { pile[n++] = last[c]; c = before[c]; }
      pile[n++] = first = last[c];
      while (n) out[at++] = pile[--n];
      if (next < 4096) { before[next] = old; last[next++] = first; if (next === 1 << size && size < 12) size++; }
      old = code;
      if (at >= out.length) return out;
    }
  }
  return out;
}
/* Plays a GIF onto its own canvas. Going back starts again from the first frame. */
function playGif({ w, h, frames }) {
  const el = newCanvas(w, h), ctx = el.getContext('2d', { willReadFrequently: true }), image = ctx.createImageData(w, h), px = new Uint32Array(image.data.buffer);
  let index = -1, kept = null;
  const wipeOut = f => { for (let y = f.y; y < Math.min(h, f.y + f.h); y++) px.fill(0, y * w + Math.min(f.x, w), y * w + Math.min(w, f.x + f.w)); };
  const draw = f => {
    const was = frames[index];
    if (was?.how === 2) wipeOut(was); else if (was?.how === 3 && kept) px.set(kept);
    if (f.how === 3) kept = px.slice();
    const dots = unpackGif(f), colours = new Uint32Array(256);
    for (let i = 0; i * 3 < f.table.length; i++) colours[i] = (255 << 24 | f.table[i * 3 + 2] << 16 | f.table[i * 3 + 1] << 8 | f.table[i * 3]) >>> 0;
    let row = 0;
    for (const [start, by] of f.lace ? [[0, 8], [4, 8], [2, 4], [1, 2]] : [[0, 1]]) for (let y = start; y < f.h; y += by, row++) {
      if (f.y + y >= h) continue;
      for (let x = 0, i = row * f.w, j = (f.y + y) * w + f.x; x < f.w && f.x + x < w; x++, i++, j++) if (dots[i] !== f.clear) px[j] = colours[dots[i]];
    }
  };
  return { el, stamp: 0, show(i) {
    if (i === index) return;
    if (i < index) { index = -1; kept = null; px.fill(0); }
    while (index < i) { draw(frames[index + 1]); index++; }
    ctx.putImageData(image, 0, 0);
    this.stamp++;
  } };
}
/* times: when each frame ends, in seconds. */
const moving = (w, h, delays, make) => { let t = 0; const times = delays.map(d => t += d); return { kind: 'gif', w, h, dur: t, times, make }; };
/* Moving WebP, PNG and AVIF pictures, in browsers that can take them apart. Elsewhere they stand still. */
async function readMoving(blob) {
  if (!window.ImageDecoder || !/webp|png|avif/.test(blob.type) || !await ImageDecoder.isTypeSupported(blob.type)) return null;
  const d = new ImageDecoder({ data: await blob.arrayBuffer(), type: blob.type });
  try {
    await d.tracks.ready; await d.completed;
    const n = d.tracks.selectedTrack.frameCount;
    if (n < 2) return null;
    const delays = [], shots = [];
    let w, h;
    for (let i = 0; i < n; i++) {
      const { image } = await d.decode({ frameIndex: i }), k = Math.min(1, Math.sqrt(6e7 / n / (image.displayWidth * image.displayHeight)));
      w ??= Math.max(1, Math.round(image.displayWidth * k)); h ??= Math.max(1, Math.round(image.displayHeight * k));
      shots.push(await createImageBitmap(image, { resizeWidth: w, resizeHeight: h }));
      delays.push((image.duration || 1e5) / 1e6);
      image.close();
    }
    return moving(w, h, delays, () => {
      const el = newCanvas(w, h), ctx = el.getContext('2d');
      let index = -1;
      return { el, stamp: 0, show(i) { if (i === index) return; index = i; ctx.clearRect(0, 0, w, h); ctx.drawImage(shots[i], 0, 0); this.stamp++; } };
    });
  } finally { d.close(); }
}
function newVideo(url) {
  const v = Object.assign(document.createElement('video'), { muted: true, playsInline: true, loop: true, preload: 'auto', disableRemotePlayback: true, src: url });
  v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
  return v;
}
async function readVideo(blob) {
  const url = URL.createObjectURL(blob), v = newVideo(url);
  try {
    v.load();
    await once(v, 'loadedmetadata');
    // Recordings from a browser do not know their own length until someone looks for the end.
    if (!Number.isFinite(v.duration)) { v.currentTime = 1e7; await once(v, 'durationchange').catch(() => {}); }
    if (!v.videoWidth) throw new Error('no picture');
    const dur = Number.isFinite(v.duration) ? v.duration : 0;
    if (dur < .02) throw new Error('no length');
    return { kind: 'video', w: v.videoWidth, h: v.videoHeight, dur, url };
  } catch (e) { URL.revokeObjectURL(url); throw e; } finally { v.removeAttribute('src'); v.load(); }
}
async function readFile(blob, kind) {
  const head = new Uint8Array(await blob.slice(0, 6).arrayBuffer());
  if (String.fromCharCode(...head).startsWith('GIF8')) {
    const g = readGif(new Uint8Array(await blob.arrayBuffer()));
    // Like browsers do, a frame without a sensible time gets a tenth of a second.
    return moving(g.w, g.h, g.frames.map(f => (f.delay < 2 ? .1 : f.delay / 100)), () => playGif(g));
  }
  return kind === 'video' ? readVideo(blob) : await readMoving(blob).catch(() => null) || readStill(blob);
}
/* The sound of a video, exactly as long as its picture, so both stay together when they repeat. */
function readFilmSound(id, blob) {
  if (id in decoded) return;
  if (blob.size > 2e8 || files[id].dur > 1200) { decoded[id] = null; return toast('This video is long, so it plays without its sound'); }
  fetching[id] ??= (async () => {
    let b = null;
    try {
      const got = await decode(await blob.arrayBuffer());
      if (got.numberOfChannels) {
        b = new AudioBuffer({ numberOfChannels: got.numberOfChannels, length: Math.max(1, Math.round(files[id].dur * RATE)), sampleRate: RATE });
        for (let c = 0; c < b.numberOfChannels; c++) b.copyToChannel(got.getChannelData(c).subarray(0, b.length), c);
      }
    } catch { /* a silent video */ }
    decoded[id] = b;
    delete fetching[id];
    showSound();
    if (tab === 'Motion' || tab === 'Sound') renderBody();
  })();
}
/* Brings back the files the layers name. */
const opening = Object.create(null);
function fetchFiles() {
  for (const m of S.mix) {
    const l = m.looks.file, id = m.pattern === 'file' && l.file;
    if (!id || id in files || opening[id]) continue;
    opening[id] = (async () => {
      let blob = null;
      try { ({ blob } = await fileOf(id)); files[id] = await readFile(blob, l.media); } catch { files[id] = null; }
      delete opening[id];
      if (files[id]?.kind === 'video') readFilmSound(id, blob);
      refresh();
    })();
  }
  return Promise.all(Object.values(opening));
}

/* Files that are being read right now. Whoever needs them all waits for `allRead`. */
const reading = new Set();
function whileReading(job) { const done = () => reading.delete(job); reading.add(job); job.then(done, done); return job; }
const stillReading = () => reading.size > 0 || [fetching, opening].some(x => Object.keys(x).length);
async function allRead() { while (stillReading()) await Promise.allSettled([...reading, ...Object.values(fetching), ...Object.values(opening)]); }

/* ---------- adding files ---------- */
const ENDINGS = { image: /\.(png|jpe?g|gif|webp|avif|svg|bmp|ico|heic|heif)$/i, video: /\.(mp4|m4v|mov|webm|mkv|ogv|3gp)$/i, audio: /\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|weba)$/i };
const kindOf = f => ['image', 'video', 'audio'].find(k => f.type.startsWith(k + '/')) || Object.keys(ENDINGS).find(k => ENDINGS[k].test(f.name));
const newFileLayer = (id, name, media) => ({ pattern: 'file', looks: { file: { ...fileLook(), file: id, name: name.slice(0, 200), media } }, ...layerDefaults() });
async function takeIn(file, kind) {
  const f = await readFile(file, kind), id = newId();
  files[id] = f;
  // Small ones are copied first: some browsers lose the link to the original when it is moved or changed.
  const blob = file.size < 5e7 ? new Blob([await file.arrayBuffer()], { type: file.type }) : file;
  keepFile(id, { name: file.name, blob });
  if (f.kind === 'video') readFilmSound(id, blob);
  return { id, media: f.kind };
}
/* The first sound becomes the music, the next ones lie over it. Gives the reason when it did not work. */
async function addTune(file) {
  const place = S.sound.music.file ? 'new' : 'music', wrong = await addSound(place, file, file.name);
  if (wrong) return wrong;
  chosen.Sound = place === 'new' ? 'More sounds' : 'Music'; openTab('Sound'); toast('Sound added');
}
/* Any number of files at once, from the file picker, dropped on the page or pasted. `swap` is the layer whose file gets replaced. */
const addFiles = (list, swap = null) => whileReading(addEach([...list], swap));
async function addEach(list, swap) {
  const nth = S.mix.indexOf(swap), wrong = new Map(); // reason: names of the files it stopped
  let added = 0;
  for (const file of list) {
    const kind = kindOf(file), no = why => { wrong.set(why, [...wrong.get(why) || [], file.name || 'the pasted file']); };
    if (!kind || (swap && kind === 'audio')) { no(swap ? 'not a picture or video' : 'not a picture, video or sound'); continue; }
    if (file.size > 5e8) { no('over 500 MB'); continue; }
    if (kind === 'audio') { toast('Reading the sound'); const why = await addTune(file); if (why) no(why); else added++; continue; }
    if (!swap && S.mix.length + 1 >= MAX_LAYERS) { no(`all ${MAX_LAYERS} layers are in use`); continue; }
    toast('Reading the file');
    let got;
    try { got = await takeIn(file, kind); } catch {
      if (kind === 'video' && !swap && !await addTune(file)) { added++; continue; } // a video file with only sound in it
      no(kind === 'video' ? 'this browser cannot play that video, but MP4 with H.264 works everywhere' : 'this browser cannot open that picture'); continue;
    }
    commit();
    if (swap) {
      const home = S.mix[nth]?.looks.file; // Undo may have drawn up the layers anew while the file was read
      if (!home) { no('its layer is gone'); continue; }
      Object.assign(home, { file: got.id, name: file.name.slice(0, 200), media: got.media, from: 0 });
    } else {
      S.mix.push(newFileLayer(got.id, file.name || 'Pasted picture', got.media));
      layer = S.mix.length; asking = false; added++;
    }
    changed(); commit();
    if (got.media === 'video') Promise.resolve(fetching[got.id]).then(() => { if (decoded[got.id] && !player.on && !rec) setSound(true); });
    chosen.Mix = 'This layer';
    refresh(); openTab('Mix');
    toast(swap ? 'File replaced' : `Added. Drag it on the preview, ${phone.matches ? 'pinch' : 'scroll'} to resize.`);
    if (swap) break;
  }
  if (wrong.size) {
    const names = all => all.slice(0, 3).join(', ') + (all.length > 3 ? ` and ${all.length - 3} more` : '');
    toast(`${added ? `${added} added. ` : ''}Not added: ${[...wrong].map(([why, all]) => `${names(all)} (${why})`).join(', ')}`, true);
  }
  return added;
}
let swapping = null;
function pickFiles(swap = null) {
  const input = $('ownfile');
  swapping = swap;
  input.multiple = !swap;
  input.accept = swap ? 'image/*,video/*' : 'image/*,video/*,audio/*,.mp3,.m4a,.wav,.ogg,.flac';
  input.click();
}
document.getElementById('ownfile').onchange = async e => {
  const list = [...e.target.files];
  e.target.value = '';
  await addFiles(list, swapping);
};
{
  // Files can be dropped anywhere on the page.
  const over = e => [...e.dataTransfer?.types || []].includes('Files');
  let deep = 0;
  const mark = on => document.getElementById('app').classList.toggle('dropping', on);
  addEventListener('dragenter', e => { if (over(e)) { e.preventDefault(); deep++; mark(true); } });
  addEventListener('dragleave', e => { if (over(e) && --deep <= 0) { deep = 0; mark(false); } });
  addEventListener('dragover', e => { if (over(e)) e.preventDefault(); });
  addEventListener('drop', e => {
    if (!over(e)) return;
    e.preventDefault(); deep = 0; mark(false);
    if (!rec && !document.querySelector('dialog[open]')) addFiles([...e.dataTransfer.files]);
  });
  addEventListener('paste', e => {
    const list = [...e.clipboardData?.files || []], field = e.target.closest?.('textarea, input:not([type=range], [type=checkbox], [type=color])');
    if (field && e.clipboardData.types.includes('text/plain')) return; // office programs add a picture of the copied text
    if (list.length && !rec && !document.querySelector('dialog[open]')) { e.preventDefault(); addFiles(list); }
  });
}

/* ---------- showing files ----------
   Every layer has its own player, so one file can run in two layers at different times. */
const shows = Object.create(null);
function showOf(key, f) {
  const s = shows[key] ??= f.kind === 'image' ? { el: f.el, stamp: 1, show() {} } : f.kind === 'gif' ? f.make() : film(f);
  s.used = performance.now();
  return s;
}
function film(f) {
  const el = newVideo(f.url), s = { el, stamp: 0, video: true, sought: null }, fresh = () => { s.stamp++; };
  el.addEventListener('seeked', fresh); el.addEventListener('loadeddata', fresh);
  if (el.requestVideoFrameCallback) { const each = () => { fresh(); el.requestVideoFrameCallback(each); }; el.requestVideoFrameCallback(each); } else s.always = true;
  return s;
}
/* The player of each layer: file and which use of it this is. Empty for patterns and hidden layers. */
function keysOf(all, who = '') {
  const count = {};
  return all.map(x => { const id = x.pattern === 'file' && shown(x) && x.look.file; return id ? `${id}#${count[id] = (count[id] || 0) + 1}${who}` : ''; });
}
/* How much a looped video may change the speed of a file so that it ends where it began. A change in pitch is heard sooner than a change in speed is seen. */
const give = l => (l.volume > 0 && decoded[l.file] ? .05 : .35);
const whereIs = (l, f, t, D) => placeOf(l, t, f.dur, f.kind === 'video', D, give(l));
/* The length to fit into, for videos that are drawn frame by frame. A live recording plays as the preview does. */
const filmLoop = () => (rec && !rec.recorder && rec.loop) || 0;
/* The state of a file layer at moment t: its picture and its look with the entrance or exit in it. Null while it is away. */
function fileNow(l, t, D, key, who) {
  const f = files[l.file], p = f && !(who && f.kind === 'video') && whereIs(l, f, t, D);
  if (!p) return null;
  const still = f.kind === 'image' ? l.file : key, s = showOf(still, f);
  if (f.kind === 'gif') s.show(Math.max(0, f.times.findIndex(x => p.at < x - 1e-6)));
  if (s.video && (s.el.readyState < 2 || !s.stamp)) return null;
  let alpha = 1, { x, y, zoom, angle } = l;
  const a = frameRatio(), move = (kind, k, way) => {
    if (kind === 'snap' || k >= 1) return;
    const e = EASES[l.ease](k), left = 1 - e, d = l.dist * left * way;
    if (kind === 'fade' || l.fadeToo) alpha *= clamp(e, 0, 1);
    if (kind === 'zoom') zoom *= Math.max(.001, l.zoomFrom + (1 - l.zoomFrom) * e);
    else if (kind === 'up') y -= d * Math.min(1, a); else if (kind === 'down') y += d * Math.min(1, a);
    else if (kind === 'left') x += d * Math.min(1, 1 / a); else if (kind === 'right') x -= d * Math.min(1, 1 / a);
    else if (kind === 'spin') angle += l.spin * left * way;
  };
  move(l.in, l.inTime ? p.since / l.inTime : 1, 1);
  move(l.out, l.outTime ? p.left / l.outTime : 1, -1);
  return { alpha, l: { ...l, x, y, zoom, angle }, pic: { key: still, el: s.el, w: f.w, h: f.h, stamp: s.always ? performance.now() : s.stamp } };
}
/* Runs once a frame in the preview: keeps every video at the moment the show is at. */
function runFiles() {
  if (rec && !rec.recorder) return;
  const all = stack(), keys = keysOf(all), t = showTime(), go = playing || !!rec, busy = new Set();
  all.forEach((x, i) => {
    const l = x.look, f = keys[i] && files[l.file];
    if (f?.kind !== 'video') return;
    const s = showOf(keys[i], f), v = s.el, p = whereIs(l, f, t, 0);
    busy.add(keys[i]);
    s.sought = null;
    // Waits at its first picture, so it can appear without a delay.
    const first = Math.max(0, Math.min(l.from, f.dur - .05)), at = p ? p.at : first, len = f.dur - first;
    // How far it is behind, the short way round the loop.
    let late = at - v.currentTime;
    if (Math.abs(late) > len / 2) late -= Math.sign(late) * len;
    if (v.readyState < 2 && !s.woken) { s.woken = true; v.play().catch(() => {}); return; } // phones load nothing before the first play
    if (!p || !go) {
      if (!v.paused) v.pause();
      if (Math.abs(at - v.currentTime) > .03 && !v.seeking) v.currentTime = at;
      return;
    }
    // Small delays are made up by playing a little faster, large ones by jumping.
    const rate = clamp(l.rate * p.speed * (1 + (Math.abs(late) > .02 ? Math.round(clamp(late * 3, -.3, .3) * 20) / 20 : 0)), .0625, 16);
    if (v.playbackRate !== rate) v.playbackRate = rate;
    if (Math.abs(late) > (v.paused ? .05 : .25) && !v.seeking) v.currentTime = at;
    if (v.paused) v.play().catch(() => {});
  });
  for (const [k, s] of Object.entries(shows)) {
    if (s.video && !busy.has(k) && !s.el.paused) s.el.pause();
    if (performance.now() - s.used > 20000 && !busy.has(k)) { if (s.video) { s.el.removeAttribute('src'); s.el.load(); } delete shows[k]; }
  }
}
/* For exports: brings every video to exactly this moment and waits until its picture is there. */
function filesReady() {
  const all = stack(), keys = keysOf(all), t = showTime();
  return Promise.all(all.map((x, i) => {
    const l = x.look, f = keys[i] && files[l.file];
    if (f?.kind !== 'video') return null;
    const p = whereIs(l, f, t, filmLoop());
    return p && seekFilm(showOf(keys[i], f), clamp(p.at + .004, 0, f.dur - .01)); // a little late, as rounding could otherwise land on the frame before
  }));
}
function seekFilm(s, at) {
  const v = s.el;
  if (!v.paused) v.pause();
  if (s.sought === at) return null;
  s.sought = at;
  return new Promise(done => {
    const end = () => { clearTimeout(timer); v.removeEventListener('seeked', end); s.stamp++; done(); }, timer = setTimeout(end, 8000);
    v.addEventListener('seeked', end);
    v.currentTime = at;
  });
}
/* The small picture on the button of a file layer. */
function drawChip(ctx, l, key) {
  const f = files[l.file], s = f && (f.kind === 'image' ? f : shows[key]);
  ctx.clearRect(0, 0, 180, 180);
  if (!s || (s.video && s.el.readyState < 2)) return;
  const k = 180 / Math.max(f.w, f.h);
  ctx.drawImage(s.el, (180 - f.w * k) / 2, (180 - f.h * k) / 2, f.w * k, f.h * k);
}
/* The file layer under a point of the preview (0..1 from the top left), topmost first. Only files that lie there once can be picked. */
function fileAt(px, py) {
  const all = stack(), keys = keysOf(all), a = frameRatio(), fw = Math.max(1, a), fh = Math.max(1, 1 / a), t = showTime();
  const list = all.map((x, i) => ({ x, i })).filter(({ x, i }) => keys[i] && files[x.look.file] && x.look.lay === 'once' && !x.mix.under && whereIs(x.look, files[x.look.file], t, 0));
  list.sort((p, q) => q.x.look.front - p.x.look.front || q.i - p.i);
  return list.find(({ x }) => {
    const l = resolveLook(x.look, x.clock.all), f = files[l.file], shape = f.w / f.h, tall = l.fit === 'fill' ? Math.max(fh, fw / shape) : Math.min(fh, fw / shape);
    const dx = ((px - .5) - l.x) * 2 * fw, dy = ((.5 - py) - l.y) * 2 * fh, r = (l.angle + x.clock.turn * 360) * Math.PI / 180;
    const u = (dx * Math.cos(r) - dy * Math.sin(r)) / l.zoom / l.stretch, v = (dy * Math.cos(r) + dx * Math.sin(r)) / l.zoom;
    return Math.abs(u) <= tall * shape && Math.abs(v) <= tall;
  })?.i || 0;
}

/* ---------- the tabs of a file layer ---------- */
const fileCtl = key => fromTable(FILE, look(), key);
const missing = l => (l.file && files[l.file] === null ? 'This file is not on this device. Choose it again.' : !files[l.file] ? 'Loading' : '');
function fileFacts(l) {
  const f = files[l.file];
  return missing(l) || `${f.w} × ${f.h}${f.dur ? `, ${f.dur.toFixed(1)} s` : ''}`;
}
/* The colour in the corners of the picture: nearly always the background someone wants gone. */
function cornerColour(l) {
  const f = files[l.file], key = keysOf(stack())[layer], s = f && (f.kind === 'image' ? f : shows[key]);
  if (!s) return null;
  const c = newCanvas(24, 24), ctx = c.getContext('2d', { willReadFrequently: true }), found = [];
  try { ctx.drawImage(s.el, 0, 0, 24, 24); } catch { return null; }
  const d = ctx.getImageData(0, 0, 24, 24).data;
  for (const [x, y] of [[1, 1], [22, 1], [1, 22], [22, 22]]) { const i = (y * 24 + x) * 4; if (d[i + 3] > 200) found.push([d[i], d[i + 1], d[i + 2]]); }
  if (!found.length) return null;
  // The corner most like the others, so a watermark in one of them does not matter.
  const far = (p, q) => Math.hypot(...p.map((v, i) => v - q[i])), best = found.reduce((p, q) => (found.reduce((s2, r) => s2 + far(q, r), 0) < found.reduce((s2, r) => s2 + far(p, r), 0) ? q : p));
  return rgbToHex(best.map(v => v / 255));
}
function fileColourTab() {
  const l = look(), set = c => () => { if (!c) return; l.keyColor = c; changed(); renderBody(); };
  return [
    group('Colours', [...['hue', 'sat', 'bright', 'contrast'].map(k => lookCtl(k)), fileCtl('negative'), fileCtl('tint'), colourCtl(l, 'tintColor'), lookCtl('drift')], true),
    group('Remove a colour', [
      check('Make one colour see-through', l, 'keyOut', () => { if (l.keyOut) l.keyColor = cornerColour(l) || l.keyColor; changed(); renderBody(); }),
      ...(l.keyOut ? [
        colourCtl(l, 'keyColor'),
        el('div', { class: 'row wrap' }, button('From the corners', () => set(cornerColour(l))()), button('Green', set('#00ff00')), button('White', set('#ffffff')), button('Black', set('#000000'))),
        fileCtl('keyReach'), fileCtl('keySoft'),
      ] : [el('p', { class: 'note' }, 'For green screens, and for logos on a white or black background.')]),
    ], true),
  ];
}
function setLay(k) {
  const l = look();
  l.lay = k;
  // Many copies need a smaller size, and an endless zoom fills the frame by itself.
  if (k === 'tile' && l.zoom > .5) l.zoom = .3;
  if (k === 'spiral') { const f = files[l.file]; l.around = Math.max(1, Math.round(2 * Math.PI * l.density * (f ? f.h / f.w : 1))); }
  changed(); renderBody();
}
function fileShapeTab() {
  const l = look(), m = owner();
  return [
    group('Layout', [
      choose('Shown', l, 'lay', LAYS, () => setLay(l.lay)),
      ...(l.lay === 'spiral' ? [] : [lookCtl('zoom'), segmented(el('div', { class: 'seg' }), FITS, l.fit, k => { l.fit = k; changed(); renderBody(); }, 'Size before zooming')]),
      ...(l.lay === 'tile' ? [fileCtl('tileGap'), check('Shift every second row', l, 'brick'), check('Mirror every second copy', l, 'flip')] : []),
      ...(l.lay === 'tunnel' ? [fileCtl('nest'), el('p', { class: 'note' }, 'Copies inside copies without end. Set the speed in Motion.')] : []),
      ...(l.lay === 'spiral' ? [lookCtl('arms'), lookCtl('density'), lookCtl('curve'), fileCtl('around'), fileCtl('tileGap')] : []),
    ], true),
    group('Position', [...['x', 'y', 'angle', 'stretch'].map(k => lookCtl(k)), check('Mirror', l, 'mirror'),
      button('Back to the middle', () => { commit(); Object.assign(l, { x: 0, y: 0, angle: 0, stretch: 1 }); changed(); renderBody(); }, { style: 'flex:none' })], true),
    group('Cut to a shape', [
      choose('Shape', l, 'mask', MASKS, renderBody),
      ...(l.mask === 'none' ? [fileCtl('corner')] : l.mask === 'heart' ? ['hWidth', 'hLobe', 'hCleft', 'hBelly', 'hTip'].map(k => lookCtl(k)) : l.mask === 'star' ? ['points', 'tip', 'petal'].map(k => lookCtl(k)) : []),
      lookCtl('soft'), fileCtl('rim'), colourCtl(l, 'rimColor'),
    ], true),
    group('Warp', [...warpCtls(), choose('Centres', l, 'eyes', EYES, renderBody), ...(l.eyes === '1' ? [] : [lookCtl('eyeGap')])]),
    button('Reset this file', () => { commit(); const { file, name, media } = l; m.looks.file = { ...fileLook(), file, name, media }; changed(); refresh(); }, { style: 'flex:none' }),
  ];
}
/* The part of the Motion tab that only files have. */
function fileTiming() {
  const l = look(), f = files[l.file], style = key => fromTable(STYLE, l, key), uses = (...k) => k.includes(l.in) || k.includes(l.out), film = l.media === 'video';
  return [
    group('When it shows', [
      choose(film ? 'Plays' : 'Shows', l, 'repeat', REPEATS, renderBody),
      fileCtl('delay'), fileCtl('stay'),
      el('p', { class: 'note' }, `0 seconds is until the end${film && l.repeat !== 'loop' ? ' of the video file' : ''}. ${l.repeat === 'words' ? 'The time starts again with every round of the words.' : l.repeat === 'loop' && l.stay ? 'Then it starts again.' : ''}`),
      ...(l.media === 'image' ? [] : [fileCtl('rate'), fileCtl('from')]),
      ...(film ? [fileCtl('volume'), ...(f && decoded[l.file] === null ? [el('p', { class: 'note' }, 'This video has no sound, or none that this browser can read.')] : [])] : []),
    ], true),
    group('Comes and goes', [
      choose('Comes in', l, 'in', MOVES, renderBody, 'c-filein'), ...(l.in === 'snap' ? [] : [style('inTime')]),
      choose('Goes out', l, 'out', MOVES, renderBody, 'c-fileout'), ...(l.out === 'snap' ? [] : [style('outTime')]),
      ...(uses('zoom') ? [style('zoomFrom')] : []), ...(uses('up', 'down', 'left', 'right') ? [style('dist')] : []), ...(uses('spin') ? [style('spin')] : []),
      ...(l.in === 'snap' && l.out === 'snap' ? [] : [choose('Curve', l, 'ease', EASE_NAMES, null, 'c-fileease')]),
      ...(uses('zoom', 'up', 'down', 'left', 'right', 'spin') ? [check('Fade as well', l, 'fadeToo')] : []),
    ], true),
  ];
}
/* A frame with the proportions of the file, at least as sharp as a full HD video. */
function frameLike(f) {
  const k = Math.max(1, 1080 / Math.min(f.w, f.h));
  commit();
  S.frame = 'Custom'; S.custom = { w: evenPx(clamp(f.w * k, 64, 7680)), h: evenPx(clamp(f.h * k, 64, 7680)) };
  fillFrame(look(), true); changed(); refresh();
}
/* The top of the Mix tab for a file. */
function fileHead(m) {
  const l = m.looks.file, full = l.fit === 'fill' && l.zoom === 1 && !l.x && !l.y && !l.angle;
  return [
    el('p', { class: 'file' }, l.name || MEDIA[l.media], el('small', {}, fileFacts(l))),
    el('div', { class: 'row wrap' },
      button('Replace', () => pickFiles(m)),
      button(full ? 'Make it smaller' : 'Fill the frame', () => { commit(); fillFrame(l, !full); changed(); refresh(); }, { disabled: l.lay !== 'once' }),
      button('Frame in its shape', () => frameLike(files[l.file]), { disabled: !files[l.file] || l.lay !== 'once' }),
      button(m.under ? 'Bring it to the front' : 'Put it behind the pattern', () => (m.under ? bringUp(m) : putBehind(m)))),
    check('In front of the words', l, 'front', () => { if (l.front && m.under) bringUp(m); else renderBody(); }),
  ];
}
const fillFrame = (l, on) => Object.assign(l, on ? { fit: 'fill', zoom: 1, x: 0, y: 0, angle: 0 } : { fit: 'whole', zoom: .7, x: 0, y: 0 });
/* As a backdrop the file fills the frame, and the pattern above gets see-through bands to show it. */
function putBehind(m) {
  arrange(() => {
    m.under = true; m.looks.file.front = false;
    if (m.looks.file.lay === 'once') fillFrame(m.looks.file, true);
    const main = S.looks[S.pattern];
    if (main.bands.every(b => b.a > .95) && S.over.amount > .95 && S.over.mode === 'blend') main.bands = gaps(main.bands);
  });
}
function bringUp(m) { arrange(() => { m.under = false; S.mix = [...S.mix.filter(x => x !== m), m]; }); }

/* ---------- settings together with their files ----------
   One ZIP with settings.json and files/<id>/<name>, which any computer can open too. */
const usedFiles = s => [...new Map([s.sound.music, s.sound.voice, ...s.sound.more, ...s.mix.filter(m => m.pattern === 'file').map(m => m.looks.file)].filter(o => o.file).map(o => [o.file, o.name]))];
async function packFiles(s) {
  const out = [];
  out.missing = [];
  for (const [id, name] of usedFiles(s)) {
    const got = await fileOf(id).catch(() => null);
    if (!got) out.missing.push(name || 'a file');
    else out.push({ name: `files/${id}/${(name || 'file').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').slice(-120)}`, blob: got.blob || new Blob([got.data]) });
  }
  return out;
}
let crcTable;
async function crcOf(blob) {
  crcTable ??= Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n; });
  let crc = -1;
  for (let i = 0; i < blob.size; i += 4e6) for (const x of new Uint8Array(await blob.slice(i, i + 4e6).arrayBuffer())) crc = crcTable[(crc ^ x) & 255] ^ crc >>> 8;
  return ~crc >>> 0;
}
async function packZip(entries) {
  const parts = [], list = [];
  let at = 0;
  const head = (size, fields) => { const v = new DataView(new ArrayBuffer(size)); for (const [i, bytes, n] of fields) v[bytes === 4 ? 'setUint32' : 'setUint16'](i, n, true); return v.buffer; };
  for (const { name, blob } of entries) {
    const text = new TextEncoder().encode(name), crc = await crcOf(blob), size = blob.size;
    parts.push(head(30, [[0, 4, 0x04034b50], [4, 2, 20], [6, 2, 0x800], [12, 2, 33], [14, 4, crc], [18, 4, size], [22, 4, size], [26, 2, text.length]]), text, blob);
    list.push(head(46, [[0, 4, 0x02014b50], [4, 2, 20], [6, 2, 20], [8, 2, 0x800], [14, 2, 33], [16, 4, crc], [20, 4, size], [24, 4, size], [28, 2, text.length], [42, 4, at]]), text);
    at += 30 + text.length + size;
  }
  const dir = new Blob(list), end = head(22, [[0, 4, 0x06054b50], [8, 2, entries.length], [10, 2, entries.length], [12, 4, dir.size], [16, 4, at]]);
  return new Blob([...parts, dir, end], { type: 'application/zip' });
}
/* The entries of a ZIP as { name: () => Promise<Blob> }. Reads only what is asked for. */
async function openZip(blob) {
  const view = async (from, to) => new DataView(await blob.slice(from, to).arrayBuffer()), out = new Map();
  const start = Math.max(0, blob.size - 65557), tail = await view(start, blob.size);
  let e = tail.byteLength - 22;
  while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('not a ZIP');
  const n = tail.getUint16(e + 10, true), at = tail.getUint32(e + 16, true), dir = await view(at, at + tail.getUint32(e + 12, true));
  for (let i = 0, p = 0; i < Math.min(n, 500); i++) {
    if (dir.getUint32(p, true) !== 0x02014b50) throw new Error('damaged ZIP');
    const how = dir.getUint16(p + 10, true), size = dir.getUint32(p + 20, true), len = dir.getUint16(p + 28, true), from = dir.getUint32(p + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(dir.buffer, p + 46, len));
    p += 46 + len + dir.getUint16(p + 30, true) + dir.getUint16(p + 32, true);
    out.set(name, async (most = 1e9) => {
      const h = await view(from, from + 30), data = from + 30 + h.getUint16(26, true) + h.getUint16(28, true), raw = blob.slice(data, data + size);
      if (how === 0) return raw;
      if (how !== 8) throw new Error('unknown packing');
      const reader = raw.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = [];
      for (let sum = 0, r; !(r = await reader.read()).done;) { if ((sum += r.value.length) > most) throw new Error('too big'); parts.push(r.value); }
      return new Blob(parts);
    });
  }
  return out;
}
/* Reads an exported design: plain settings, or a ZIP that also brings the files. */
async function openSettings(file) {
  const zip = String.fromCharCode(...new Uint8Array(await file.slice(0, 2).arrayBuffer())) === 'PK' ? await openZip(file) : null;
  const inner = zip && [...zip.keys()].find(k => /(^|\/)settings\.json$/.test(k)), text = zip ? await zip.get(inner)(5e6) : file;
  if (text.size > 5e6) throw new Error('too big');
  const s = readSettings(await text.text());
  if (!zip) return s;
  // Every file gets a new name in this browser, so nothing that is already here can be overwritten.
  for (const [id] of usedFiles(s)) {
    const name = [...zip.keys()].find(k => k.includes(`files/${id}/`) && !k.endsWith('/'));
    if (!name) continue;
    const got = await zip.get(name)(5e8), ending = name.split('.').pop().toLowerCase(), fresh = newId();
    const type = { svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', avif: 'image/avif', gif: 'image/gif', jpg: 'image/jpeg', jpeg: 'image/jpeg', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime' }[ending] || '';
    await keepFile(fresh, { name: name.split('/').pop(), blob: got.slice(0, got.size, type) });
    for (const o of [s.sound.music, s.sound.voice, ...s.sound.more, ...s.mix.map(m => m.looks.file)]) if (o?.file === id) o.file = fresh;
  }
  return s;
}
