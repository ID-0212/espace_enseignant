'use strict';
// The agenda is a static app. Its encrypted data remains exclusively in localStorage.
const scope = self.registration.scope;
const prefix = 'agenda-enseignant-shell:' + scope + ':';
const cacheName = prefix + 'v1';
const url = name => new URL(name, scope).href;
const home = url('index.html');
const assets = ['manifest.webmanifest','icon-192.png','icon-512.png','icon-180.png'].map(url);
const navigationPaths = new Set([new URL(scope).pathname,new URL(home).pathname]);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll([home,...assets].map(address => new Request(address,{cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name=>name.startsWith(prefix)&&name!==cacheName).map(name=>caches.delete(name)));
    await self.clients.claim();
  })());
});
async function openAgenda(request) {
  const cache = await caches.open(cacheName);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const response = await fetch(request,{cache:'no-cache',signal:controller.signal});
    if (response.ok && response.headers.get('content-type')?.includes('text/html') && navigationPaths.has(new URL(response.url).pathname) && new URL(response.url).origin === self.location.origin) {
      const copy = response.clone();
      try { await cache.put(home,copy); } catch {}
      return response;
    }
    return (await cache.match(home)) || response;
  } catch {
    return (await cache.match(home)) || new Response('Ouvre une première fois l’agenda avec une connexion Internet.',{status:503,headers:{'content-type':'text/plain; charset=utf-8'}});
  } finally { clearTimeout(timer); }
}
async function staticAsset(request) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) { try { await cache.put(request,response.clone()); } catch {} }
  return response;
}
self.addEventListener('fetch', event => {
  const request=event.request;
  if(request.method!=='GET')return;
  const address=new URL(request.url);
  if(address.origin!==self.location.origin)return;
  if(request.mode==='navigate' && navigationPaths.has(address.pathname)) {
    event.respondWith(openAgenda(request));
  } else if(assets.includes(address.href)) {
    event.respondWith(staticAsset(request));
  }
});
