/* Console Prumo: so recebe avisos. Nao guarda paginas, para o Console abrir sempre na versao nova. */
self.addEventListener('install', function(){ self.skipWaiting(); });
self.addEventListener('activate', function(e){ e.waitUntil(self.clients.claim()); });
self.addEventListener('push', function(e){
  var d = {}; try { d = e.data.json(); } catch (x) {}
  var i = new URL('../../prumo-demo/icon-192.png', self.registration.scope).href;
  e.waitUntil(self.registration.showNotification(d.t || 'Prumo', { body: d.c || 'Abra o Console para ver.', icon: i, tag: d.g, renotify: !!d.g, lang: 'pt-BR', data: { l: /^#[a-z]/.test(d.l || '') ? d.l : '' } }));
});
self.addEventListener('notificationclick', function(e){
  var l = e.notification.data.l, p = self.registration.scope; e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(c){
    var a = c.filter(function(x){ return x.url.indexOf(p) === 0; })[0];
    if (!a) return self.clients.openWindow(p + l);
    a.postMessage({ ir: l }); return a.focus();
  }));
});
