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

    const isIncomingCall = data.kind === 'incoming_call';
    const title = data.title || '💬 El Jardín de Carla Lorena';
    const options = {
        body: data.body || 'Tienes una nueva actividad.',
        icon: '/icons/icon-192.png',
        badge: '/icons/icon-192.png',
        tag: data.tag || 'carla-garden-alert',
        renotify: true,
        silent: false,
        requireInteraction: Boolean(data.require_interaction || isIncomingCall),
        vibrate: isIncomingCall ? [450, 180, 450, 180, 450] : [220, 90, 220],
        data: {
            kind: data.kind || 'generic',
            url: data.url || '/#inicio',
            status_id: data.status_id || null,
            comment_id: data.comment_id || null,
            call_uuid: data.call_uuid || null,
            open_private_chat: Boolean(data.open_private_chat),
        },
    };

    if (isIncomingCall) {
        options.actions = [
            { action: 'answer', title: '📞 Contestar' },
            { action: 'open', title: 'Abrir chat' },
        ];
    } else if (data.open_private_chat) {
        options.actions = [
            { action: 'reply', type: 'text', title: 'Responder', placeholder: 'Escribe tu respuesta...' },
        ];
    }

    event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const payload = event.notification.data || {};
    const targetUrl = payload.url || '/#inicio';
    const statusId = payload.status_id || null;
    const openPrivateChat = Boolean(payload.open_private_chat);
    const callUuid = payload.call_uuid || null;
    const action = event.action || '';
    const inlineReply = action === 'reply' && typeof event.reply === 'string'
        ? event.reply.trim()
        : '';

    event.waitUntil(
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
            for (const client of windowClients) {
                if (client.url.startsWith(self.location.origin) && 'focus' in client) {
                    client.focus();
                    if (openPrivateChat) {
                        client.postMessage({
                            type: 'CARLA_OPEN_PRIVATE_CHAT',
                            inlineReply,
                            incomingCallUuid: callUuid,
                            callAction: action === 'answer' ? 'answer' : '',
                        });
                    } else if (statusId) {
                        client.postMessage({ type: 'CARLA_OPEN_STATUS_CHAT', statusId });
                    }
                    return;
                }
            }
            if (self.clients.openWindow) {
                const urlWithReply = inlineReply
                    ? `${targetUrl}${targetUrl.includes('?') ? '&' : '?'}quick_reply=${encodeURIComponent(inlineReply)}`
                    : targetUrl;
                return self.clients.openWindow(urlWithReply);
            }
        })
    );
});
