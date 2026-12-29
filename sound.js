/* Sound: music, a voice, more sounds, the sound of videos, a steady tone and the sound of the beat. One graph serves both the preview and the video. */
const RATE = 48000;
const REPEATS = { loop: 'Over and over', words: 'Again with the words', once: 'Once' };
const TONES = { binaural: 'Binaural', pulse: 'Pulsing', plain: 'Steady hum' };
const NOISES = { none: 'None', white: 'White', pink: 'Pink, like rain', brown: 'Brown, deep and soft' };
const TICKS = { none: 'None', drum: 'Soft drum', tick: 'Tick', heart: 'Heartbeat' };
const MOODS = { 2.5: 'Sleep', 6: 'Trance', 10: 'Calm', 18: 'Awake' };
const TRACKS = { music: 'Music', voice: 'Voice' };
const P = { unit: '%', scale: 100 }, S1 = { unit: 's' };
const SOUND = {
  volume: ['Volume', 0, 1.5, .01, { ...P, hard: [0, 4] }],
  from: ['Skip the first', 0, 120, .1, { ...S1, hard: [0, 36000] }],
  delay: ['Wait before it starts', 0, 30, .1, { ...S1, hard: [0, 3600] }],
  stay: ['Plays for', 0, 30, .1, { ...S1, hard: [0, 3600] }],
  rate: ['Speed and pitch', .5, 1.5, .01, { ...P, hard: [.1, 4] }],
  fadeIn: ['Fade in', 0, 15, .1, { ...S1, hard: [0, 600] }],
  fadeOut: ['Fade out at the end of the video', 0, 15, .1, { ...S1, hard: [0, 600] }],
  echo: ['Echo', 0, 1, .01, { ...P }],
  echoTime: ['Echo after', .05, 1.5, .01, { ...S1, hard: [.01, 5] }],
  sway: ['Drift from ear to ear', 0, 1, .01, { ...P }],
  swaySec: ['One drift takes', 1, 30, .5, { ...S1, hard: [.1, 600] }],
  base: ['Pitch', 60, 500, 1, { unit: 'Hz', hard: [20, 2000] }],
  beat: ['Difference between the ears', .5, 40, .1, { unit: 'Hz', hard: [.1, 200] }],
  noiseVolume: ['Noise volume', 0, 1, .01, { ...P, hard: [0, 4] }],
};
const MAX_SOUNDS = 12;
const newTrack = () => ({ file: '', name: '', from: 0, delay: 0, stay: 0, rate: 1, fadeIn: 0, fadeOut: 0, echo: 0, echoTime: .35, sway: 0, swaySec: 8, volume: .8, repeat: 'loop' });
function soundDefaults() {
  return {
    volume: 1, music: { ...newTrack(), volume: .7 }, voice: { ...newTrack(), volume: 1, repeat: 'words' }, more: [],
    tone: { on: false, kind: 'binaural', base: 140, beat: 6, volume: .3, noise: 'none', noiseVolume: .2 },
  };
}

/* ---------- files ----------
   Files are far too big for the saved settings, so they live in the browser's own database under an id: { name, data or blob }. */
const decoded = Object.create(null); // id: AudioBuffer, or null when the file is not on this device
async function database(mode, act) {
  const db = await new Promise((yes, no) => {
    const q = indexedDB.open('brainmelter', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('sounds');
    q.onsuccess = () => yes(q.result); q.onerror = () => no(q.error);
  });
  try {
    return await new Promise((yes, no) => {
      const t = db.transaction('sounds', mode), q = act(t.objectStore('sounds'));
      t.oncomplete = () => yes(q.result); t.onerror = t.onabort = () => no(t.error);
    });
  } finally { db.close(); }
}
/* Files the browser has no room for stay in memory until the page closes, so they can still be exported. */
const loose = Object.create(null);
function keepFile(id, file) {
  loose[id] = file;
  return database('readwrite', s => s.put(file, id)).then(() => { delete loose[id]; },
    () => toast('This browser has no room for the file, so it is gone when you close the page. Export all settings to keep it.', true));
}
const fileOf = async id => loose[id] || database('readonly', s => s.get(id));
const decode = data => new OfflineAudioContext(2, 1, RATE).decodeAudioData(data);
/* Fetches the files the settings name. Resolves when all that can be found are ready. */
const fetching = Object.create(null);
function fetchSounds() {
  return Promise.all(ownTracks().map(([, o]) => o.file).filter(id => id && !(id in decoded)).map(id => fetching[id] ??= (async () => {
    try { const { data, blob } = await fileOf(id); decoded[id] = await decode(data || await blob.arrayBuffer()); } catch { decoded[id] = null; }
    delete fetching[id];
    if (tab === 'Sound') renderBody();
    showSound();
  })()));
}
/* track: 'music', 'voice', the settings of one of the other sounds, or 'new'. Gives the reason when it did not work. */
async function addSound(track, file, name) {
  if (file.size > 80e6) return 'over 80 MB';
  if (track === 'new' && S.sound.more.length >= MAX_SOUNDS) return `all ${MAX_SOUNDS} sounds are in use`;
  const nth = S.sound.more.indexOf(track), before = track.file;
  const data = await file.arrayBuffer();
  let buffer;
  try { buffer = await decode(data.slice(0)); } catch { return 'this browser cannot read the sound in it'; }
  const id = newId();
  decoded[id] = buffer;
  keepFile(id, { name, data });
  commit();
  // Undo may have drawn up the settings anew while the file was read.
  const place = track === 'new' ? newTrack() : S.sound[track] || S.sound.more.find((o, i) => i === nth && o.file === before);
  if (!place) return 'its place is gone';
  if (track === 'new') S.sound.more.push(place);
  Object.assign(place, { file: id, name: name.slice(0, 200), from: 0 });
  changed(); commit();
  setSound(true); fromTop();
  if (tab === 'Sound') renderBody();
}
/* Files that no saved design uses any more are removed when the page opens, but only if no other tab is open: it may still need them. */
async function tidySounds() {
  const { locks } = navigator, name = 'brainmelter-open';
  if (!locks) return;
  await locks.request(name, { ifAvailable: true }, async alone => {
    if (!alone) return;
    const used = Object.values(localStorage).join();
    const ids = await database('readonly', s => s.getAllKeys());
    await Promise.all(ids.filter(id => !used.includes(id)).map(id => database('readwrite', s => s.delete(id))));
  }).catch(() => {});
  locks.request(name, { mode: 'shared' }, () => new Promise(() => {})); // held until this tab closes
}

/* ---------- what plays ---------- */
const wordsTotal = () => (S.words.on ? wordsLength(S.words) : 0);
/* When something is there and which part of its file runs: one plan for sounds, pictures and videos, so they stay together.
   film: the length of the file matters. D: length of a looped video, or 0. give: how much the speed may change so that whole rounds fit into D.
   Gives seconds: it comes back every `cycle` (0: it comes once), after `delay`, for `long`; the file plays from `from` for `len`. */
function planOf(o, dur, film, D = 0, give = 0) {
  const from = Math.max(0, Math.min(o.from, dur - .05)), len = dur - from, total = o.repeat === 'words' ? wordsTotal() : 0;
  let { delay, stay, rate } = o, cycle = 0, long = stay || Infinity;
  const fit = every => { const n = D ? Math.round(D / every) : 0, k = n * every / D; return n && Math.abs(k - 1) <= give ? k : 1; };
  if (total) { cycle = total; long = Math.max(0, Math.min(stay || (film ? len / rate : Infinity), total - delay)); }
  else if (o.repeat === 'once') long = stay || (film ? len / rate : Infinity);
  else if (stay) { const k = fit(delay + stay); cycle = (delay + stay) / k; delay /= k; long = stay / k; rate *= k; }
  else if (dur && !delay) rate *= fit(len / rate);
  return { cycle, delay, long, rate, from, len };
}
/* What a plan means at moment t, or null while the thing is away: the place in the file, seconds since it came and until it goes. */
function placeOf(o, t, dur, film, D, give) {
  const p = planOf(o, dur, film, D, give), now = t + 1e-6, since = (p.cycle ? now - Math.floor(now / p.cycle) * p.cycle : now) - p.delay;
  if (since < 0 || since >= p.long) return null;
  return { at: p.len > 0 ? p.from + since * p.rate % p.len : 0, since, left: p.long - since, speed: p.rate / o.rate };
}
const ownTracks = () => [...Object.keys(TRACKS).map(k => [k, S.sound[k]]), ...S.sound.more.map((o, i) => ['more' + i, o])];
/* All that has a file: { key, o: settings, b: its sound, dur, film, give }. Videos bring their sound along. */
function tracksNow() {
  const films = S.mix.flatMap((m, i) => {
    const l = m.pattern === 'file' && !m.off && m.looks.file;
    if (!l || l.media !== 'video' || !(l.volume > 0) || !files[l.file]) return [];
    const { file, from, delay, stay, rate, repeat, volume } = l;
    return [{ key: 'film' + i, film: true, give: give(l), dur: files[file].dur, o: { ...newTrack(), file, from, delay, stay, rate, repeat, volume, fadeIn: l.in === 'snap' ? 0 : l.inTime, fadeOut: l.out === 'snap' ? 0 : l.outTime } }];
  });
  return [...ownTracks().map(([key, o]) => ({ key, o, give: 0 })), ...films].filter(x => decoded[x.o.file]).map(x => { const b = decoded[x.o.file]; return { ...x, b, dur: x.dur || b.duration }; });
}
const trackBuffer = k => decoded[S.sound[k].file] || null;
const hasSound = () => !!(tracksNow().length || S.sound.tone.on || S.beat.tick !== 'none');
/* Seconds into the file of a track at a moment, or null while it is silent. */
function placeIn(k, t) {
  const b = trackBuffer(k);
  return b ? placeOf(S.sound[k], t, b.duration, true)?.at ?? null : null;
}
const noises = {};
function noiseBuffer(kind) {
  if (noises[kind]) return noises[kind];
  const n = RATE * 8, mix = RATE / 4, buffer = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: RATE });
  for (let c = 0; c < 2; c++) {
    const raw = new Float32Array(n + mix), out = buffer.getChannelData(c), b = [0, 0, 0, 0, 0, 0];
    let low = 0;
    for (let i = 0; i < raw.length; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'brown') raw[i] = (low = (low + .02 * w) / 1.02) * 3.5;
      else if (kind === 'pink') {
        b[0] = .99886 * b[0] + w * .0555179; b[1] = .99332 * b[1] + w * .0750759; b[2] = .969 * b[2] + w * .153852;
        b[3] = .8665 * b[3] + w * .3104856; b[4] = .55 * b[4] + w * .5329522; b[5] = -.7616 * b[5] - w * .016898;
        raw[i] = (b[0] + b[1] + b[2] + b[3] + b[4] + b[5] + w * .5362) * .11;
      } else raw[i] = w * .35;
    }
    // The end fades into the beginning, so the repeat cannot be heard.
    for (let i = 0; i < n; i++) { const k = i < mix ? i / mix : 1; out[i] = raw[i] * Math.sqrt(k) + (k < 1 ? raw[n + i] * Math.sqrt(1 - k) : 0); }
  }
  return noises[kind] = buffer;
}
function tickBuffer(kind, period) {
  const n = Math.max(1, Math.round(period * RATE)), buffer = new AudioBuffer({ numberOfChannels: 1, length: n, sampleRate: RATE }), out = buffer.getChannelData(0);
  const hit = (at, loud, low, long) => {
    let phase = 0;
    for (let i = 0; i < RATE * .5; i++) {
      const t = i / RATE;
      phase += 2 * Math.PI * (low + low * 1.6 * Math.exp(-t * 32)) / RATE;
      out[(Math.round(at * n) + i) % n] += loud * Math.sin(phase) * Math.min(1, t * 400) * Math.exp(-t / long) * (1 - t * 2);
    }
  };
  if (kind === 'tick') for (let i = 0; i < Math.min(n, RATE * .04); i++) { const t = i / RATE; out[i] += .7 * Math.sin(2 * Math.PI * 1500 * t) * Math.exp(-t / .006); }
  else if (kind === 'heart') { hit(0, .9, 48, .09); hit(.3, .6, 56, .07); } else hit(0, .95, 50, .14);
  return buffer;
}
/* Straight up to four fifths of full loudness, then bending, so loud mixes stay clean. The curve covers four times full loudness. */
let limitCurve;
function limiter(ctx) {
  limitCurve ??= Float32Array.from({ length: 16385 }, (_, i) => { const x = (i / 8192 - 1) * 4, a = Math.abs(x); return Math.sign(x) * (a < .8 ? a : .8 + .2 * Math.tanh((a - .8) / .2)); });
  const pre = ctx.createGain(), bend = ctx.createWaveShaper();
  pre.gain.value = .25; bend.curve = limitCurve;
  pre.connect(bend);
  return [pre, bend];
}
/* Builds all that is heard from `at` seconds into the show. D is the length of a video, or 0 for the endless preview. */
function buildSound(ctx, out, at, D) {
  const start = ctx.currentTime + (D ? 0 : .04), s = S.sound, sources = [], levels = {}, total = wordsTotal();
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const [pre, bend] = limiter(ctx), door = gain(1, out);
  bend.connect(door);
  const master = levels.volume = gain(s.volume, pre);
  const play = (node, when = 0, offset) => { if (offset === undefined) node.start(start + when); else node.start(start + when, offset); sources.push(node); return node; };
  const loop = (buffer, to, offset) => { const n = ctx.createBufferSource(); n.buffer = buffer; n.loop = true; n.connect(to); return play(n, 0, ((offset % buffer.duration) + buffer.duration) % buffer.duration); };
  /* Up from silence after `begin` and down to it before `end`, both in seconds of the show. */
  const fades = (param, begin, end, up, down) => {
    if (up > 0 && at < begin + up) {
      param.setValueAtTime(Math.max(0, at - begin) / up, start + Math.max(0, begin - at));
      param.linearRampToValueAtTime(1, start + begin + up - at);
    }
    if (down > 0 && end > at && end < Infinity) {
      const len = Math.min(down, Math.max(.01, end - Math.max(at, begin + up)));
      param.setValueAtTime(1, start + end - len - at);
      param.linearRampToValueAtTime(0, start + end - at);
    }
  };
  const again = []; // sounds that come round after round, planned a while ahead
  for (const { key, o, b, dur, film, give: may } of tracksNow()) {
    const p = planOf(o, dur, true, D, may), level = levels[key] = gain(o.volume, master), fade = gain(1, level), into = gain(1, fade);
    if (o.sway > 0) {
      const pan = ctx.createStereoPanner(), lfo = ctx.createOscillator(), wide = ctx.createGain();
      wide.gain.value = o.sway; lfo.frequency.value = 1 / o.swaySec;
      lfo.connect(wide); wide.connect(pan.pan); into.disconnect(); into.connect(pan); pan.connect(fade); play(lfo);
    }
    const input = gain(1, into);
    if (o.echo > 0) {
      const late = ctx.createDelay(5), more = ctx.createGain(), wet = ctx.createGain();
      late.delayTime.value = o.echoTime; more.gain.value = o.echo * .75; wet.gain.value = o.echo;
      input.connect(late); late.connect(more); more.connect(late); late.connect(wet); wet.connect(into);
    }
    /* One appearance: `begin` is when it starts in the show. */
    const run = begin => {
      const src = ctx.createBufferSource(), end = begin + p.long, since = Math.max(0, at - begin);
      if (end <= at || p.long <= 0) return;
      src.buffer = b; src.playbackRate.value = p.rate;
      if (p.long * p.rate > p.len + 1e-4) { src.loop = true; src.loopStart = p.from; src.loopEnd = p.from + p.len; }
      if (film && (o.fadeIn || o.fadeOut)) { const g = gain(1, input); fades(g.gain, begin, end, o.fadeIn, o.fadeOut); src.connect(g); } else src.connect(input);
      play(src, Math.max(0, begin - at), p.from + since * p.rate % p.len);
      if (end < Infinity) src.stop(start + end - at);
    };
    if (p.cycle) {
      let n = Math.floor(at / p.cycle);
      again.push(until => { for (let i = 0; n * p.cycle < until && i < 200; i++, n++) run(n * p.cycle + p.delay); return n * p.cycle; });
    } else run(p.delay);
    if (!film) fades(fade.gain, p.delay, p.cycle || p.long === Infinity ? D || Infinity : D ? Math.min(D, p.delay + p.long) : p.delay + p.long, o.fadeIn, o.fadeOut);
  }
  /* Plans the rounds of the next ten minutes. Waiting sounds cost time too, so a video plans half a minute at a time where the browser
     can stop in between, or else all of it. Gives the moment up to which everything is planned. */
  const plan = from => {
    const goal = !D ? from + 600 : ctx.suspend ? Math.min(D, from + 30) : D;
    let until = goal;
    for (const f of again) { let to = f(goal); while (D && to < goal) to = f(goal); if (!D) until = Math.min(until, to); }
    return again.length ? until : Infinity;
  };
  const until = plan(at);
  const tone = s.tone, whole = f => (D ? Math.max(1, Math.round(f * D)) / D : f); // whole waves, so a looped video has no click
  if (tone.on) {
    const level = levels.tone = gain(tone.volume * .5, master);
    const wave = (f, to) => { const o = ctx.createOscillator(); o.frequency.value = whole(f); o.connect(to); return play(o); };
    if (tone.kind === 'binaural') {
      const ears = ctx.createChannelMerger(2), side = i => { const g = ctx.createGain(); g.connect(ears, 0, i); return g; };
      ears.connect(level);
      wave(Math.max(1, tone.base - tone.beat / 2), side(0)); wave(tone.base + tone.beat / 2, side(1));
    } else if (tone.kind === 'pulse') {
      const swell = gain(.5, level), half = ctx.createGain();
      half.gain.value = .5; half.connect(swell.gain);
      wave(tone.beat, half); wave(tone.base, swell);
    } else wave(tone.base, level);
    if (tone.noise !== 'none') loop(noiseBuffer(tone.noise), levels.noise = gain(tone.noiseVolume, master), at);
  }
  if (S.beat.tick !== 'none') {
    const period = pushSec(S.beat, D);
    loop(tickBuffer(S.beat.tick, period), levels.tick = gain(S.beat.tickVolume, master), at - S.beat.shift);
  }
  return { sources, levels, door, plan, until };
}
/* The sound of a whole video, or null when there is none. */
async function renderSound(D) {
  await Promise.all([fetchSounds(), fetchFiles()]);
  await Promise.all(Object.values(fetching));
  if (!hasSound()) return null;
  const ctx = new OfflineAudioContext(2, Math.max(1, Math.round(D * RATE)), RATE), { door, plan } = buildSound(ctx, ctx.destination, 0, D), soft = Math.min(.004, D / 4);
  door.gain.setValueAtTime(0, 0); door.gain.linearRampToValueAtTime(1, soft / 8); // short, so a beat at the very start keeps its punch
  door.gain.setValueAtTime(1, D - soft); door.gain.linearRampToValueAtTime(0, D);
  if (ctx.suspend) for (let t = 15; t < D; t += 15) ctx.suspend(t).then(() => { plan(t); ctx.resume(); });
  return ctx.startRendering();
}

/* ---------- preview ----------
   While sound plays it leads: the pattern, the beat and the words read their time from it. */
const player = { on: false, ctx: null, graph: null, at: 0, zero: 0, key: '', due: 0, out: null, broken: false };
const soundKey = () => { const b = S.beat, quiet = o => ({ ...o, volume: 0, noiseVolume: 0 }); return JSON.stringify([tracksNow().map(x => [x.key, quiet(x.o)]), quiet(S.sound.tone), wordsTotal(), b.tick, b.bpm, b.every, b.shift]); };
const soundTime = () => Math.max(0, player.at + player.ctx.currentTime - player.zero - (player.ctx.outputLatency || player.ctx.baseLatency || 0));
function stopGraph() {
  const { graph, ctx } = player;
  if (!graph) return;
  player.graph = null;
  graph.door.gain.setTargetAtTime(0, ctx.currentTime, .01);
  graph.sources.forEach(n => n.stop(ctx.currentTime + .08));
  setTimeout(() => graph.door.disconnect(), 200);
}
function startGraph(at) {
  const { ctx } = player;
  stopGraph();
  Object.assign(player, { at, zero: ctx.currentTime + .04, key: soundKey(), due: 0 });
  player.graph = buildSound(ctx, player.out || ctx.destination, at, 0);
}
/* Runs once a frame: starts, stops and updates the sound to match the settings. */
function runSound() {
  const want = hasSound() && !mic && (rec ? !!(player.out && rec.recorder?.state === 'recording') : player.on && playing);
  if (!want) return stopGraph();
  // A call or a locked screen can stop the sound. The show goes on without it, and the sound joins in again where the show is.
  if (player.ctx.state !== 'running') { player.broken = true; return; }
  if (!player.graph || player.broken) { player.broken = false; return startGraph(showTime()); }
  if (player.key !== soundKey()) {
    // Waits for a slider to rest, so dragging does not stutter.
    const now = performance.now(), key = soundKey();
    if (player.next !== key) { player.next = key; player.due = now + 150; } else if (now >= player.due) startGraph(soundTime());
  }
  if (soundTime() > player.graph.until - 60) player.graph.until = player.graph.plan(player.graph.until);
  const { volume, tone } = S.sound, levels = { volume, tone: tone.volume * .5, noise: tone.noiseVolume, tick: S.beat.tickVolume };
  for (const x of tracksNow()) levels[x.key] = x.o.volume;
  for (const [k, g] of Object.entries(player.graph.levels)) if (k in levels && g.to !== levels[k]) { g.to = levels[k]; g.gain.setTargetAtTime(levels[k], player.ctx.currentTime, .02); }
}
/* Seconds since the start of the show, matching the words. */
const showTime = () => { const total = wordsTotal(); return total ? Math.max(0, Math.round((clock.all - clock.words) / total)) * total + clock.words : clock.all; };
function setShowTime(t) {
  const total = wordsTotal();
  stack().forEach(x => { x.clock.all = t; });
  if (total) clock.words = t % total;
}
function followSound() { if (player.graph && player.ctx.state === 'running' && !player.broken) setShowTime(soundTime()); }
/* Moves the words to a moment, and the sound with them. */
function jumpTo(t) {
  clock.words = t;
  if (player.graph) startGraph(showTime());
}
function fromTop() { setShowTime(0); clock.words = 0; if (player.graph) startGraph(0); }
/* Browsers allow sound only after a click or tap, so the page always opens silent. */
function wakeSound() { player.ctx ??= new AudioContext({ sampleRate: RATE }); return player.ctx.resume(); }
const wakeAgain = () => { if (player.on && !document.hidden && player.ctx.state !== 'running') wakeSound().catch(() => {}); };
for (const kind of ['pointerup', 'click', 'keydown']) addEventListener(kind, wakeAgain, true);
document.addEventListener('visibilitychange', wakeAgain);
let wakeTimer;
function setSound(on) {
  clearTimeout(wakeTimer);
  if (on) {
    wakeSound().catch(() => {});
    wakeTimer = setTimeout(() => { if (player.on && player.ctx.state !== 'running' && !rec) toast('Tap the preview to hear the sound'); }, 1500);
  }
  if (on && !player.on) fromTop();
  player.on = on;
  showSound();
}
function showSound() {
  const b = $('sound'), label = player.on ? 'Turn the sound off' : 'Turn the sound on', was = b.hidden;
  b.hidden = !hasSound();
  b.classList.toggle('off', !player.on);
  b.setAttribute('aria-label', label); b.title = label;
  if (was !== b.hidden) layout();
}

/* ---------- microphone ---------- */
let mic = null, micTimer, micComing = false;
async function recordVoice() {
  if (mic) return mic.stop();
  if (micComing) return;
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return toast('Recording needs a secure (https) address and a current browser');
  let stream;
  micComing = true;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } }); } catch { return toast('The browser did not allow the microphone'); } finally { micComing = false; }
  const parts = [], since = performance.now();
  mic = new MediaRecorder(stream);
  mic.ondataavailable = e => parts.push(e.data);
  mic.onstop = async () => {
    const type = mic.mimeType;
    clearInterval(micTimer); stream.getTracks().forEach(t => t.stop()); mic = null;
    const wrong = await whileReading(addSound('voice', new Blob(parts, { type }), 'Your recording'));
    if (wrong) toast(`Your recording could not be used: ${wrong}`, true);
    if (tab === 'Sound') renderBody();
  };
  // The words start again, so they can be read aloud in time.
  fromTop(); setPlaying(true); mic.start();
  micTimer = setInterval(() => { if ($('mic')) $('mic').textContent = `Stop recording, ${Math.round((performance.now() - since) / 1000)} s`; }, 250);
  if (tab === 'Sound') renderBody();
}

/* ---------- finding the beat ---------- */
/* Loudness of the bass and jumps in loudness, a hundred times a second. */
const energies = Object.create(null);
async function energyOf(id) {
  if (energies[id]) return energies[id];
  const b = decoded[id], rate = 8000, hop = 80, n = Math.max(hop, Math.ceil(b.duration * rate)), ctx = new OfflineAudioContext(2, n, rate);
  const src = ctx.createBufferSource(), low = ctx.createBiquadFilter(), ears = ctx.createChannelMerger(2), mono = new GainNode(ctx, { channelCount: 1, channelCountMode: 'explicit' });
  low.type = 'lowpass'; low.frequency.value = 150;
  src.buffer = b; src.connect(mono); mono.connect(low); low.connect(ears, 0, 0); mono.connect(ears, 0, 1); ears.connect(ctx.destination); src.start();
  const out = await ctx.startRendering(), m = Math.floor(n / hop);
  const loud = [0, 1].map(c => { const d = out.getChannelData(c), e = new Float32Array(m); for (let i = 0; i < m; i++) { let sum = 0; for (let j = 0; j < hop; j++) sum += d[i * hop + j] ** 2; e[i] = Math.sqrt(sum / hop); } return e; });
  const jumps = new Float32Array(m), top = e => Float32Array.from(e).sort()[Math.floor(e.length * .97)] || 1e-6;
  for (const e of loud) { const t = top(e); for (let i = 2; i < m; i++) jumps[i] += Math.max(0, Math.sqrt(e[i] / t) - Math.sqrt(e[i - 2] / t)); }
  // The push follows the bass: up at once, down within a fifth of a second.
  const push = new Float32Array(m), t = top(loud[0]);
  let now = 0;
  for (let i = 0; i < m; i++) { const x = Math.min(1, Math.max(0, loud[0][i] / t - .25) / .75); now = Math.max(x, now - .05); push[i] = now; }
  return energies[id] = { jumps, push, mean: push.reduce((a, x) => a + x, 0) / m };
}
/* The bass at a moment of the show. The first call for a file only starts the measuring. */
function bassNow() {
  const id = S.sound.music.file;
  if (!decoded[id]) return null;
  if (!energies[id]) {
    fetching['e' + id] ??= energyOf(id).catch(() => { energies[id] = { jumps: [0], push: [0], mean: 0 }; }).then(() => { delete fetching['e' + id]; });
    return null;
  }
  return energies[id];
}
function bassAt(t) {
  const e = bassNow(), at = e && placeIn('music', Math.max(0, t));
  return at === null || !e ? 0 : e.push[Math.min(e.push.length - 1, Math.floor(at * 100))];
}
/* Without music on this device the beat keeps to the tempo. */
const followsBass = b => b.follow === 'music' && !!S.sound.music.file && decoded[S.sound.music.file] !== null;
const bassMean = () => bassNow()?.mean || 0;
/* Tries every tempo with every starting point and keeps the one whose beats meet the most jumps in loudness. */
function findTempo(jumps) {
  const n = Math.min(jumps.length, 12000), wide = new Float32Array(n);
  for (let i = 0; i < n; i++) wide[i] = jumps[i] + .5 * ((jumps[i - 1] || 0) + (jumps[i + 1] || 0));
  const score = (bpm, by) => {
    const gap = 6000 / bpm;
    let best = [0, 0];
    for (let s = 0; s < gap; s += by) {
      let sum = 0, k = 0;
      for (let x = s; x < n - 1; x += gap, k++) { const i = x | 0; sum += wide[i] + (wide[i + 1] - wide[i]) * (x - i); }
      if (sum / k > best[0]) best = [sum / k, s];
    }
    return best;
  };
  let top = { points: 0 };
  // People feel tempos near 115 as the beat, so half and double tempos count a little less.
  const look = (from, to, step, by) => { for (let bpm = from; bpm <= to; bpm += step) { const [v, s] = score(bpm, by), points = v * Math.exp(-(Math.log2(bpm / 115) ** 2) * .5); if (points > top.points) top = { points, bpm, shift: s / 100 }; } };
  look(60, 190, .25, 2);
  if (!top.points) return null;
  look(top.bpm - .3, top.bpm + .3, .02, 1);
  return top;
}
async function matchTempo() {
  const m = S.sound.music;
  if (!decoded[m.file]) return;
  const found = findTempo((await energyOf(m.file)).jumps);
  if (!found) return toast('No clear beat in this music. Tap the tempo instead.');
  const heard = found.bpm * m.rate, whole = Math.round(heard); // most music is made at a whole tempo
  const bpm = Math.abs(heard - whole) < .12 ? whole : Math.round(heard * 100) / 100, gap = 60 / bpm, first = (found.shift - m.from) / m.rate + m.delay;
  commit();
  Object.assign(S.beat, { bpm, shift: Math.round(((first % gap) + gap) % gap * 100) / 100 });
  changed(); renderBody(); toast(`Found ${+bpm.toFixed(1)} beats a minute`);
}
let taps = [];
function tapTempo() {
  const now = performance.now();
  if (now - taps.at(-1) > 2500) taps = [];
  taps.push(now);
  if (taps.length > 12) taps.shift();
  if (taps.length < 3) return;
  S.beat.bpm = Math.round(clamp(60000 * (taps.length - 1) / (now - taps[0]), ...BEAT.bpm[4].hard) * 10) / 10;
  S.beat.shift = Math.round(showTime() % (60 / S.beat.bpm) * 100) / 100;
  syncs.forEach(f => f()); changed();
}
/* Rounds every message and pause to whole beats, so the words change on the beat. */
function wordsToBeat() {
  const beat = 60 / S.beat.bpm, w = S.words, near = (v, least) => Math.max(least, Math.round(v / beat)) * beat;
  // The first beat stays where the music has it. The last pause makes up for that, so one round is whole beats too.
  const first = S.beat.shift % beat, rest = first ? beat - first : 0, end = w.items.length - 1;
  commit();
  w.lead = near(w.lead - first, 0) + first;
  w.items.forEach((m, i) => { m.dur = near(m.dur, 1); m.gap = i === end ? near(m.gap - rest, 0) + rest : near(m.gap, 0); });
  changed(); commit(); refresh(); toast('The words now change on the beat');
}

/* ---------- sound tab ---------- */
let pickingFor = 'music';
document.getElementById('soundfile').onchange = async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  toast('Reading the file');
  const wrong = await whileReading(addSound(pickingFor, file, file.name));
  toast(wrong ? `${file.name} was not added: ${wrong}` : 'Sound added', !!wrong);
};
const clockText = sec => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
function soundTab() {
  const s = S.sound, b = S.beat, ctl = (table, obj, ...keys) => keys.map(k => { const [name, min, max, by, o] = table[k]; return slider(name, obj, k, min, max, by, { ...o, anim: false }); });
  const track = (o, k) => {
    const ready = decoded[o.file], voice = k === 'voice', music = k === 'music';
    const file = button(o.file ? 'Choose another file' : 'Choose a file', () => { pickingFor = S.sound[k] ? k : o; $('soundfile').click(); });
    return [
      ...(o.file ? [el('p', { class: 'file' }, o.name || TRACKS[k] || 'Sound', el('small', {}, ready ? clockText(ready.duration) : o.file in decoded ? 'This file is not on this device. Choose it again.' : 'Loading'))] : []),
      el('div', { class: 'row wrap' }, ...(voice ? [button(mic ? 'Stop recording' : 'Record your voice', recordVoice, { id: 'mic' })] : []), file,
        ...(o.file ? [button('Remove', () => { commit(); if (voice || music) Object.assign(o, { file: '', name: '' }); else s.more.splice(s.more.indexOf(o), 1); changed(); renderBody(); showSound(); })] : [])),
      ...(voice && !o.file ? [el('p', { class: 'note' }, 'While you record, the words start again and all other sound is off, so you can read them aloud.')] : []),
      ...(o.file ? [
        ...ctl(SOUND, o, 'volume'), choose('Plays', o, 'repeat', REPEATS, renderBody, 'c-repeat-' + k), ...ctl(SOUND, o, 'from', 'delay', 'stay'),
        el('p', { class: 'note' }, `0 seconds is until the end.${o.stay && o.repeat === 'loop' ? ' Then it waits and plays again.' : ''}`),
        ...ctl(SOUND, o, 'rate', 'fadeIn', 'fadeOut', 'echo', 'echoTime', 'sway', 'swaySec'),
      ] : []),
    ];
  };
  const films = S.mix.map((m, i) => ({ l: m.looks.file, i: i + 1 })).filter(x => x.l?.media === 'video' && decoded[x.l.file]);
  const t = s.tone;
  return [
    ...part('All sound', [
      hasSound() ? button(player.on ? 'Turn the sound off' : 'Turn the sound on', () => { setSound(!player.on); renderBody(); }, { style: 'flex:none' }) : el('p', { class: 'note' }, 'Add music, a voice, more sounds, a tone or a beat sound. It plays here and goes into the video.'),
      ...(hasSound() ? [...ctl(SOUND, s, 'volume'), button('Play from the start', () => { setPlaying(true); setSound(true); fromTop(); renderBody(); }, { style: 'flex:none' })] : []),
    ]),
    group('Music', track(s.music, 'music'), true),
    group('Voice', track(s.voice, 'voice'), true),
    group('More sounds', [
      ...s.more.map((o, i) => group(`${i + 1} ${o.name || 'Sound'}`, track(o, 'more' + i), i === s.more.length - 1)),
      button('Add a sound', () => { pickingFor = 'new'; $('soundfile').click(); }, { style: 'flex:none', disabled: s.more.length >= MAX_SOUNDS }),
      ...(s.more.length ? [] : [el('p', { class: 'note' }, 'Bells, whispers, effects: each has its own time, volume and echo.')]),
    ], true),
    ...(films.length ? [group('Your videos', films.map(({ l, i }) => slider(`${layerNo(i)} ${l.name || 'Video'}`, l, 'volume', 0, 1.5, .01, { ...P, hard: [0, 4], anim: false, after: showSound })), true)] : []),
    group('Tone', [
      check('Play a tone', t, 'on', () => { if (t.on) setSound(true); showSound(); renderBody(); }),
      ...(t.on ? [
        choose('Kind', t, 'kind', TONES, renderBody),
        ...(t.kind === 'plain' ? [] : [segmented(el('div', { class: 'seg' }), MOODS, t.beat, k => { t.beat = +k; changed(); renderBody(); }, 'Mood')]),
        ...ctl(SOUND, t, 'volume', 'base'),
        ...(t.kind === 'plain' ? [] : [slider(t.kind === 'pulse' ? 'Pulses a second' : SOUND.beat[0], t, 'beat', ...SOUND.beat.slice(1, 4), { ...SOUND.beat[4], anim: false })]),
        ...(t.kind === 'binaural' ? [el('p', { class: 'note' }, 'Each ear hears a slightly different pitch, so this works with headphones only.')] : []),
        choose('Noise behind it', t, 'noise', NOISES, renderBody), ...(t.noise === 'none' ? [] : ctl(SOUND, t, 'noiseVolume')),
      ] : []),
    ], true),
    group('Beat', [
      ...ctl(BEAT, b, 'bpm'),
      el('div', { class: 'row wrap' }, button('Tap the tempo', tapTempo), ...(trackBuffer('music') ? [button('Find it in the music', matchTempo)] : []),
        button('Half', () => { b.bpm = Math.max(10, b.bpm / 2); changed(); renderBody(); }), button('Double', () => { b.bpm = Math.min(400, b.bpm * 2); changed(); renderBody(); })),
      ...ctl(BEAT, b, 'shift'),
      check('Move the picture on the beat', b, 'on', renderBody, 'c-beat'),
      ...(b.on ? [
        ...(trackBuffer('music') ? [choose('It follows', b, 'follow', FOLLOW, renderBody)] : []),
        ...(followsBass(b) ? [] : [choose('How often', b, 'every', EVERY), choose('Movement', b, 'pulse', PULSES), ...ctl(BEAT, b, 'sharp')]),
        ...ctl(BEAT, b, 'zoom', 'glow', 'push', 'hue', 'bright', 'split', 'words'),
      ] : []),
      choose('Beat sound', b, 'tick', TICKS, () => { if (b.tick !== 'none') setSound(true); showSound(); renderBody(); }),
      ...(b.tick === 'none' ? [] : ctl(BEAT, b, 'tickVolume')),
      ...(S.words.items.length ? [button('Fit the words to the beat', wordsToBeat, { style: 'flex:none' })] : []),
      el('p', { class: 'note' }, 'Any animated value can follow the beat too: press its wave button and choose "In time with the beat".'),
    ], true),
  ];
}
