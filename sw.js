const V="pioneer1-warehouse-v41";
const CORE=["./","index.html","version.json","manifest.webmanifest","jnl-login-logo.svg","jnl-crate-logo.svg","pioneer1-n-logo.svg","pioneer1-logo.svg","pioneer1-mark.svg","pioneer1-rig-background.jpg","icon-192.png","icon-512.png"];
const EXT=["https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js","https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js","https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore-compat.js","https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(CORE).then(()=>Promise.all(EXT.map(u=>c.add(new Request(u,{mode:"no-cors"})).catch(()=>{}))))).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
  const r=e.request;
  if(r.method!=="GET")return;
  const u=new URL(r.url);
  if(u.origin!==location.origin&&u.hostname!=="cdnjs.cloudflare.com"&&u.hostname!=="www.gstatic.com"&&u.hostname!=="cdn.jsdelivr.net")return;
  e.respondWith(
    fetch(r).then(res=>{const copy=res.clone();caches.open(V).then(c=>c.put(r,copy));return res})
    .catch(()=>caches.match(r).then(m=>m||(r.mode==="navigate"?caches.match("index.html"):null)||new Response("Offline",{status:503})))
  );
});
