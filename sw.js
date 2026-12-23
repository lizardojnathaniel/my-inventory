const V="rig-site-warehouse-v139";
const CORE=["./","index.html","version.json","manifest.webmanifest","pioneer1-mark.svg","pioneer1-logo.svg","pioneer1-rig-background.jpg","icon-192.png","icon-512.png"];
const EXT=["https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js","https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js","https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore-compat.js","https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js"];
self.addEventListener("install",event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(V);
  const oldKeys=await caches.keys();
  for(const key of oldKeys){
   if(key===V)continue;
   const old=await caches.open(key);
   for(const path of CORE){
    const request=new Request(new URL(path,self.registration.scope).href);
    if(await cache.match(request))continue;
    const response=await old.match(request);
    if(response)await cache.put(request,response);
   }
  }
  await Promise.all([...CORE,...EXT].map(async path=>{
   try{
    const request=new Request(new URL(path,self.registration.scope).href,{cache:"reload",mode:path.startsWith("http")?"no-cors":"same-origin"});
    const response=await fetch(request);
    if(response&&response.ok)await cache.put(request,response);
    else if(response&&response.type==="opaque")await cache.put(request,response);
   }catch(error){}
  }));
  await self.skipWaiting();
 })());
});
self.addEventListener("activate",event=>{
 event.waitUntil((async()=>{
  await self.clients.claim();
  const keys=await caches.keys();
  await Promise.all(keys.filter(key=>key!==V).map(key=>caches.delete(key)));
 })());
});
self.addEventListener("fetch",event=>{
 const request=event.request;
 if(request.method!=="GET")return;
 const url=new URL(request.url);
 const local=url.origin===self.location.origin;
 const staticExternal=["www.gstatic.com","cdn.jsdelivr.net"].includes(url.hostname);
 if(!local&&!staticExternal)return;
 event.respondWith((async()=>{
  // Prefer the live app shell whenever online so desktop and browser users
  // receive navigation updates immediately; retain the cached shell offline.
  if(request.mode==="navigate"){
   try{
    const fresh=await fetch(request,{cache:"no-store"});
    if(fresh&&(fresh.ok||fresh.type==="opaque"))await (await caches.open(V)).put(new URL("index.html",self.registration.scope).href,fresh.clone());
    return fresh;
   }catch(error){
    const fallback=await caches.match(new URL("index.html",self.registration.scope).href);
    if(fallback)return fallback;
   }
  }
  const cached=await caches.match(request,{ignoreSearch:true});
  if(cached){
   fetch(request).then(response=>{
    if(response&&(response.ok||response.type==="opaque"))caches.open(V).then(cache=>cache.put(request,response));
   }).catch(()=>{});
   return cached;
  }
  try{
   const response=await fetch(request);
   if(response&&(response.ok||response.type==="opaque"))caches.open(V).then(cache=>cache.put(request,response.clone()));
   return response;
  }catch(error){
   return new Response("Offline — this resource has not been saved on this device yet.",{status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}});
  }
 })());
});
