// Tiene una copia dell'app per usarla senza rete. Le immagini della mappa non vengono salvate.
const CACHE="bkk-v2";
const LOCAL=["./","index.html","style.css","app.js","data.enc.js","unlock.js","config.js","manifest.json","icon-192.png","icon-512.png"];
const CDN=["https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js","https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(async c=>{
  await c.addAll(LOCAL);
  await Promise.allSettled(CDN.map(u=>c.add(u)));
  await self.skipWaiting();
})));
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));
// Prima la rete (così vedi le modifiche), poi la copia salvata.
self.addEventListener("fetch",e=>{
  const u=e.request.url;
  if(e.request.method!=="GET"||!(u.startsWith(self.location.origin)||CDN.includes(u)))return;
  e.respondWith(fetch(e.request).then(r=>{
    if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy))}
    return r;
  }).catch(()=>caches.match(e.request,{ignoreSearch:true})));
});
