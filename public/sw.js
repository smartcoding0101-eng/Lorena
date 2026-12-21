// Service Worker para PWA Instalable y Notificaciones Push en Segundo Plano · El Jardín de Carla Lorena

self.addEventListener('install', () => {
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(self.clients.claim());
});

// Requisito mínimo de instalabilidad PWA (Chrome Android)
self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') return;
});

self.addEventListener('push', (event) => {
    let data = {};
    try {
        data = event.data ? event.data.json() : {};
    } catch (_) {
        data = { title: 'Nuevo aviso en El Jardín de Carla', body: event.data ? event.data.text() : '' };
    }

    const title = data.title || '💬 El Jardín de Carla Lorena';
    const options = {
        body: data.body || 'Tienes una nueva actividad.',
        icon: '/icons/icon-192.png',
        badge: '/icons/icon-192.png',
        tag: data.tag || 'carla-garden-alert',
        renotify: true,
        silent: false,
        vibrate: [220, 90, 220],
        data: {
            url: data.url || '/#inicio',
            status_id: data.status_id || null,
            comment_id: data.comment_id || null,
            open_private_chat: Boolean(data.open_private_chat),
        },
    };

    event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const payload = event.notification.data || {};
    const targetUrl = payload.url || '/#inicio';
    const statusId = payload.status_id || null;
    const openPrivateChat = Boolean(payload.open_private_chat);

    event.waitUntil(
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
            for (const client of windowClients) {
                if (client.url.startsWith(self.location.origin) && 'focus' in client) {
                    client.focus();
                    if (openPrivateChat) {
                        client.postMessage({ type: 'CARLA_OPEN_PRIVATE_CHAT' });
                    } else if (statusId) {
                        client.postMessage({ type: 'CARLA_OPEN_STATUS_CHAT', statusId });
                    }
                    return;
                }
            }
            if (self.clients.openWindow) {
                return self.clients.openWindow(targetUrl);
            }
        })
    );
});
