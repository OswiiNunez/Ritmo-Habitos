/* El build añade la lista exacta de recursos con hash. Nunca se cachea /api. */
importScripts('/precache.js');
const CACHE = `ritmo-${self.__BUILD_ID}`;
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(self.__PRECACHE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('ritmo-') && k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
  const url = new URL(event.request.url);
  if (event.request.method!=='GET' || url.origin!==self.location.origin || url.pathname.startsWith('/api/') || url.pathname==='/sw.js' || url.pathname==='/precache.js') return;
  if (event.request.mode==='navigate') {
    event.respondWith(fetch(event.request).catch(()=>caches.match('/index.html')));
  } else if (self.__PRECACHE.includes(url.pathname)) {
    // Vite puede añadir Vary: Origin. El precache y los módulos usan modos CORS
    // distintos; son recursos públicos del mismo origen con URL exacta versionada.
    event.respondWith(caches.match(event.request,{ignoreVary:true}).then(hit=>hit || fetch(event.request)));
  }
});
function show(data) {
  const category = ['agua','ejercicio','estudio','personal'].includes(data.category) ? data.category : 'all';
  return self.registration.showNotification(String(data.title || 'Tu momento en Ritmo').slice(0,120),{
    body:String(data.body || 'Un pequeño paso cuenta. Vuelve a tus hábitos.').slice(0,300),
    icon:'/icons/icon-192.png',badge:'/icons/icon-192.png',tag:`ritmo-${category}`,renotify:true,
    data:{url:category==='all'?'/':`/?category=${category}`}
  });
}
self.addEventListener('message',event=>{
  if (event.data?.type==='SIMULATE_NOTIFICATION') event.waitUntil(show(event.data));
});
self.addEventListener('push',event=>{
  let data = {};
  try { data = event.data?.json() || {}; } catch { data = {body:event.data?.text()}; }
  event.waitUntil(show(data));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    const url = new URL(event.notification.data?.url || '/',self.location.origin);
    if (url.origin !== self.location.origin) return;
    const windows = await self.clients.matchAll({type:'window',includeUncontrolled:true});
    for (const client of windows) {
      if (new URL(client.url).origin===url.origin) {
        await client.navigate(url.href);
        return client.focus();
      }
    }
    return self.clients.openWindow(url.href);
  })());
});
