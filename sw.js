const CACHE_NAME = 'just-to-do-v1';
const ASSETS_TO_CACHE = [
    './',
    './index.html',
    './style.css?v=4',
    './script.js',
    './bg-urban.png',
    './manifest.json',
    './icon-192.png',
    './icon-512.png'
];

// Instalarea Service Worker-ului și salvarea fișierelor în cache
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            return cache.addAll(ASSETS_TO_CACHE);
        })
    );
    self.skipWaiting();
});

// Activarea și curățarea versiunilor vechi de cache
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cache) => {
                    if (cache !== CACHE_NAME) {
                        return caches.delete(cache);
                    }
                })
            );
        })
    );
    self.clients.claim();
});

// Servirea fișierelor din cache când nu ai semnal (ex: în tren)
self.addEventListener('fetch', (event) => {
    event.respondWith(
        caches.match(event.request).then((cachedResponse) => {
            return cachedResponse || fetch(event.request);
        })
    );
});
