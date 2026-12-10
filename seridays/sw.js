// SeriDays service worker: app shell (network-first), posters + libraries (cache-first), push notifications.
const C='seridays-v4',IMG='seridays-img-v1',LIB='seridays-lib-v1',IH=['image.tmdb.org','s4.anilist.co','static.tvmaze.com'],LH=['cdn.jsdelivr.net','fonts.googleapis.com','fonts.gstatic.com'];
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>![C,IMG,LIB].includes(x)).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
const cacheFirst=(r,name,max)=>caches.open(name).then(c=>c.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok||res.type==='opaque'){c.put(r,res.clone());if(max)c.keys().then(k=>{if(k.length>max)c.delete(k[0])})}return res})));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET')return;
 if(IH.includes(u.hostname)){e.respondWith(cacheFirst(r,IMG,400));return}
 if(LH.includes(u.hostname)){e.respondWith(cacheFirst(r,LIB,60));return}
 if(u.origin!==location.origin||u.pathname.startsWith('/api/'))return;
 e.respondWith(fetch(r).then(res=>{const cp=res.clone();caches.open(C).then(c=>c.put(r,cp));return res}).catch(()=>caches.match(r).then(m=>m||caches.match('/'))));});
self.addEventListener('push',e=>{let d={};try{d=e.data?e.data.json():{}}catch(x){d={title:'SeriDays',body:e.data&&e.data.text()}}
 e.waitUntil(self.registration.showNotification(d.title||'SeriDays',{body:d.body||'',icon:'/moon-icon-192.png',badge:'/moon-icon-192.png',tag:d.tag,renotify:!!d.tag,data:{url:d.url||'/'}}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const url=(e.notification.data&&e.notification.data.url)||'/';
 e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(L=>{for(const w of L){if('focus' in w){w.navigate(url).catch(()=>{});return w.focus()}}return self.clients.openWindow(url)}))});
