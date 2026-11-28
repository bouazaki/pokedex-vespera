/* Service worker du Pokédex Vespera : l'appli marche hors ligne,
   et les images du ciel déjà vues restent disponibles sur le terrain. */
const VERSION = '8782d88caa';
const APP_CACHE = 'vespera-app-' + VERSION;
const SKY_CACHE = 'vespera-sky-v1';
const SKY_MAX = 900;
const SHELL = ['./', './index.html', './manifest.webmanifest', './apple-touch-icon.png', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP_CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('vespera-app-') && k !== APP_CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

async function trimSky(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - SKY_MAX; i++) await cache.delete(keys[i]);
}
async function sky(request) {
  const cache = await caches.open(SKY_CACHE);
  const hit = await cache.match(request.url);
  if (hit) return hit;
  let res;
  try { res = await fetch(request.url, { mode: 'cors' }); }
  catch (e) { try { res = await fetch(request.url, { mode: 'no-cors' }); } catch (e2) { return Response.error(); } }
  if (res && (res.ok || res.type === 'opaque')) { cache.put(request.url, res.clone()).then(() => trimSky(cache)); }
  return res;
}
async function shell(request) {
  const cache = await caches.open(APP_CACHE);
  const key = request.mode === 'navigate' ? './index.html' : request;
  const hit = await cache.match(key, { ignoreSearch: request.mode === 'navigate' });
  const update = fetch(request).then(res => { if (res.ok) cache.put(key, res.clone()); return res; }).catch(() => null);
  return hit || (await update) || Response.error();
}
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.hostname === 'alasky.cds.unistra.fr') e.respondWith(sky(e.request));
  else if (url.origin === self.location.origin) e.respondWith(shell(e.request));
});
