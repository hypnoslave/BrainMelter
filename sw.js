/* Keeps a copy of the app on the device, so it also opens without internet.
   The list of files comes from index.html itself, so nothing here changes when a new version is published. */
const CACHE = 'brainmelter', PAGE = new URL('./', location).href;
const stored = async what => (await caches.open(CACHE)).match(what);
const fresh = url => fetch(url, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`${r.status} ${url}`); return r; });

/* Stores a page with all its files. The page goes in last and old files go out after it,
   so the copy is complete at every moment. */
async function store(page) {
  const cache = await caches.open(CACHE), html = await page.clone().text();
  const links = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m => new URL(m[1].replaceAll('&amp;', '&'), PAGE));
  const own = links.filter(u => u.origin === location.origin).map(u => u.href);
  await Promise.all(own.map(async u => cache.put(u, await fresh(u))));
  await cache.put(PAGE, page);
  let css = '';
  const sheet = links.find(u => u.host === 'fonts.googleapis.com' && u.pathname !== '/')?.href;
  if (sheet) try {
    const r = await fresh(sheet);
    css = await r.clone().text();
    const files = [...css.matchAll(/\/\* latin(?:-ext)? \*\/[^}]*?url\(([^)]+)\)/g)].map(m => m[1]);
    await Promise.all([...new Set(files)].map(async u => { if (!await cache.match(u)) await cache.put(u, await fresh(u)); }));
    await cache.put(sheet, r);
  } catch { css = ''; /* without fonts the app still works, with the system font */ }
  for (const { url } of await cache.keys()) {
    const mine = url.startsWith(location.origin);
    if (mine ? url !== PAGE && !own.includes(url) : css && url !== sheet && !css.includes(url)) await cache.delete(url);
  }
}

addEventListener('install', e => { skipWaiting(); e.waitUntil(fresh(PAGE).then(store)); });
addEventListener('activate', e => e.waitUntil(Promise.all([clients.claim(), caches.delete('midasspiral')]))); // the copy under the old project name

/* The page: newest from the network, or the stored one when offline or when the network takes over 4 seconds. */
async function openPage(e) {
  const net = fresh(PAGE);
  e.waitUntil(net.then(r => store(r.clone())).catch(() => {}));
  const kept = await stored(PAGE);
  if (!kept) return (await net).clone();
  const late = new Promise(done => setTimeout(done, 4000, kept));
  return Promise.race([net.then(r => r.clone()).catch(() => kept), late]);
}
/* Files with a version never change, so the stored one is used at once. Others ask the network first. */
async function openFile(req, versioned) {
  const kept = await stored(req);
  if (versioned && kept) return kept;
  try { return await fetch(req, versioned ? {} : { cache: 'no-cache' }); } catch (err) { if (kept) return kept; throw err; }
}
async function openFont(req) {
  const kept = await stored(req.url);
  if (kept) return kept;
  const r = await fetch(req);
  if (r.ok) (await caches.open(CACHE)).put(req.url, r.clone());
  return r;
}
addEventListener('fetch', e => {
  const { request: req } = e, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.host)) return e.respondWith(openFont(req));
  if (!url.href.startsWith(PAGE)) return;
  const path = url.origin + url.pathname;
  if (req.mode === 'navigate') { if (path === PAGE || path === PAGE + 'index.html') e.respondWith(openPage(e)); return; }
  e.respondWith(openFile(req, url.searchParams.has('v')));
});
