// Cache the public app shell, never files, thumbnails or private inputs.
const NAME = 'boombatsa-anh-nhe-v2';
const SHELL = ['./','./style.css','./app.js'].map(x=>new URL(x,self.registration.scope).href);
self.addEventListener('install', e=>e.waitUntil(caches.open(NAME).then(c=>c.addAll(SHELL))));
self.addEventListener('activate', e=>e.waitUntil((async()=>{
  for(const key of await caches.keys()) if(key.startsWith('boombatsa-anh-nhe-') && key!==NAME) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e=>{
  const u = new URL(e.request.url);
  if(e.request.method!=='GET' || !u.href.startsWith(self.registration.scope)) return;
  u.search = '';u.hash='';
  const key = u.href===self.registration.scope+'index.html' ? SHELL[0] : u.href;
  if (!SHELL.includes(key)) return;
  e.respondWith((async()=>{
    const hit = await (await caches.open(NAME)).match(key);
    return hit || fetch(e.request);
  })());
});
