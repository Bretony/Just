const CACHE_NAME = 'just-to-do-v1';
const ASSETS_TO_CACHE = [
    './',
    './index.html',
    './style.css?v=5',
    './script.js?v=5',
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

// Primește notificarea Push din Supabase chiar și când telefonul este închis
self.addEventListener('push', (event) => {
    let data = {
        title: 'JUST TO DO - Reminder',
        body: 'Aveți o sarcină programată acum!',
        taskId: null
    };

    if (event.data) {
        try {
            data = Object.assign(data, event.data.json());
        } catch (e) {
            data.body = event.data.text();
        }
    }

    const options = {
        body: data.body,
        icon: './icon-192.png',
        badge: './icon-192.png',
        vibrate: [300, 150, 300, 150, 400], // Vibrație puternică în buzunar
        tag: 'just-todo-alarm-' + (data.taskId || Date.now()),
        renotify: true,
        requireInteraction: true, // Rămâne pe ecran până o vezi
        data: {
            url: './index.html?playTask=' + (data.taskId || '')
        }
    };

    event.waitUntil(
        self.registration.showNotification(data.title, options)
    );
});

// Când atingi notificarea de pe ecranul blocat, deschide aplicația și redă vocea ta înregistrată!
self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const targetUrl = event.notification.data.url || './index.html';

    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
            for (const client of clientList) {
                if ('focus' in client) {
                    client.navigate(targetUrl);
                    return client.focus();
                }
            }
            if (clients.openWindow) {
                return clients.openWindow(targetUrl);
            }
        })
    );
});
