// Service Worker para Notificaciones Push en Segundo Plano · El Jardín de Carla Lorena

self.addEventListener('install', () => {
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
    let data = {};
    try {
        data = event.data ? event.data.json() : {};
    } catch (_) {
        data = { title: 'Nuevo comentario en tu estado', body: event.data ? event.data.text() : '' };
    }

    const title = data.title || '💬 Nuevo comentario en El Jardín de Carla';
    const options = {
        body: data.body || 'Un visitante comentó en tu estado.',
        icon: '/favicon.ico',
        badge: '/favicon.ico',
        tag: data.tag || 'carla-status-comment',
        renotify: true,
        silent: false,
        vibrate: [220, 90, 220],
        data: {
            url: data.url || '/#inicio',
            status_id: data.status_id || null,
            comment_id: data.comment_id || null,
        },
    };

    event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const payload = event.notification.data || {};
    const targetUrl = payload.url || '/#inicio';
    const statusId = payload.status_id || null;

    event.waitUntil(
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
            for (const client of windowClients) {
                if (client.url.startsWith(self.location.origin) && 'focus' in client) {
                    client.focus();
                    if (statusId) {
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
