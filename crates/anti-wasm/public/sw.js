self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  // Network-first passthrough so live Antigravity Hub and SSE streams are never stale
  if (event.request.method !== 'GET') return;
});
