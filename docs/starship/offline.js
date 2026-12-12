/* Quiet Voyager only. Scope is this directory under either Pages source. */
const CACHE_PREFIX="fb21-voyager-room-";
const CACHE_NAME=CACHE_PREFIX+"acoustics-v2";
const scope=self.registration.scope;
const page=new URL("index.html",scope).href;
const files=["index.html","voyager.css","voyager.mjs","engine.mjs","scenes.mjs","worklet.mjs"];
const listed=new Set(files.map(file=>new URL(file,scope).href));
self.addEventListener("install",event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE_NAME);
    // addAll commits the required shell, or fails instead of claiming readiness.
    await cache.addAll([...listed].map(url=>new Request(url,{cache:"reload",credentials:"same-origin"})));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate",event=>{
  event.waitUntil((async()=>{
    await Promise.all((await caches.keys()).filter(k=>k.startsWith(CACHE_PREFIX)&&k!==CACHE_NAME).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch",event=>{
  if(event.request.method!=="GET")return;
  const url=new URL(event.request.url),exact=url.origin+url.pathname;
  let key=event.request.url;
  if(event.request.mode==="navigate"&&(exact===scope||exact===page))key=page;
  if(!listed.has(key))return;
  event.respondWith((async()=>{
    const cached=await (await caches.open(CACHE_NAME)).match(key);
    return cached??fetch(event.request);
  })());
});
