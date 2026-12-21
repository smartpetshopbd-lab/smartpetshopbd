// Minimal service worker: makes the admin installable and keeps the app shell available offline.
const C = 'spsb-admin-v22', SHELL = ['./', 'admin.css', 'themes.js', 'extras.js', 'clock.js', 'i18n.js', 'i18n-en.json', 'app.js', 'studio.js', 'ops.js', 'ai.js', 'content.js', 'manifest.webmanifest', '../assets/logo-sm.webp', '../assets/logo.webp'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(SHELL)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname.startsWith('/data/')) return;
  e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request)));
});
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(clients.openWindow('/admin/#orders')); });
