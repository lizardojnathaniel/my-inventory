/* Pioneer 1 Warehouse durable offline mirror.
   localStorage remains the compatibility layer; IndexedDB adds recovery and a coalesced outbox. */
(function(){
 const NAME="pioneer1-warehouse-offline",VERSION=1;let pending;
 function open(){if(pending)return pending;pending=new Promise((resolve,reject)=>{if(!indexedDB){reject(Error("IndexedDB unavailable"));return}const r=indexedDB.open(NAME,VERSION);r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains("snapshots"))d.createObjectStore("snapshots",{keyPath:"id"});if(!d.objectStoreNames.contains("outbox"))d.createObjectStore("outbox",{keyPath:"id"})};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});return pending}
 async function write(store,value){const d=await open();return new Promise((resolve,reject)=>{const t=d.transaction(store,"readwrite");t.objectStore(store).put(value);t.oncomplete=()=>resolve(true);t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})}
 async function read(store,id){const d=await open();return new Promise((resolve,reject)=>{const r=d.transaction(store,"readonly").objectStore(store).get(id);r.onsuccess=()=>resolve(r.result||null);r.onerror=()=>reject(r.error)})}
 async function remove(store,id){const d=await open();return new Promise((resolve,reject)=>{const t=d.transaction(store,"readwrite");t.objectStore(store).delete(id);t.oncomplete=()=>resolve(true);t.onerror=()=>reject(t.error)})}
 window.PioneerOfflineStore={
  restore:async()=>{const x=await read("snapshots","inventory");return x&&x.data||null},
  save:async(snapshot,queue)=>{const x={id:"inventory",schema:1,updatedAt:Date.now(),data:snapshot};await write("snapshots",x);if(queue)await write("outbox",{id:"inventory",schema:1,queuedAt:Date.now(),snapshot:x});return true},
  acknowledge:()=>remove("outbox","inventory"),
  hasPending:async()=>!!(await read("outbox","inventory"))
 };
})();