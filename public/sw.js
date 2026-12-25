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
    const isMusicSync = data.kind === 'music_sync';
    const isGameTurn = data.kind === 'game_turn';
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
            message_id: data.message_id || null,
            unread_count: typeof data.unread_count === 'number' ? data.unread_count : null,
            comment_id: data.comment_id || null,
            call_uuid: data.call_uuid || null,
            sync_music: Boolean(data.sync_music || isMusicSync),
            open_game: Boolean(data.open_game || isGameTurn),
            open_private_chat: Boolean(data.open_private_chat),
        },
    };

    if (typeof data.unread_count === 'number' && self.navigator?.setAppBadge) {
        self.navigator.setAppBadge(data.unread_count).catch(() => {});
    }

    if (isIncomingCall) {
        options.actions = [
            { action: 'answer', title: '📞 Contestar' },
            { action: 'reject', title: '📵 Rechazar' },
            { action: 'open', title: 'Abrir' },
        ];
    } else if (isMusicSync) {
        options.actions = [
            { action: 'listen', title: '🎧 Escuchar juntos' },
        ];
    } else if (isGameTurn) {
        options.actions = [
            { action: 'play_game', title: '🎮 Jugar mi turno' },
        ];
    } else if (data.open_private_chat) {
        options.actions = [
            { action: 'reply', type: 'text', title: '💬 Responder', placeholder: 'Escribe aquí para enviar...' },
            ...(data.message_id ? [{ action: 'love', title: '❤️ Me encanta' }] : []),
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
    const messageId = payload.message_id || null;
    const syncMusic = Boolean(payload.sync_music || event.action === 'listen');
    const openGame = Boolean(payload.open_game || event.action === 'play_game');
    const action = event.action || '';
    const inlineReply = action === 'reply' && typeof event.reply === 'string'
        ? event.reply.trim()
        : '';

    const fetchWithCsrf = (postUrl, bodyObj) => fetch('/private-chat/status?chat_focused=0', {
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
    })
        .then((res) => (res.ok ? res.json() : {}))
        .catch(() => ({}))
        .then((st) => fetch(postUrl, {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                ...(st.csrf_token ? { 'X-CSRF-TOKEN': st.csrf_token } : {}),
            },
            body: JSON.stringify(bodyObj),
        }));

    if (action === 'reject' && callUuid) {
        event.waitUntil(
            fetchWithCsrf(`/private-chat/calls/${encodeURIComponent(callUuid)}/reject`, { via_sw: true })
                .catch(() => {})
                .then(() => self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
                .then((clients) => {
                    clients.forEach((c) => c.postMessage?.({ type: 'CARLA_CALL_REJECTED', callUuid }));
                })
        );
        return;
    }

    if (action === 'love' && messageId) {
        event.waitUntil(
            fetchWithCsrf(`/private-chat/messages/${encodeURIComponent(messageId)}/react`, { emoji: '❤️' })
                .then(() => self.navigator?.clearAppBadge?.().catch(() => {}))
                .catch(() => {})
                .then(() => self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
                .then((clients) => {
                    clients.forEach((c) => c.postMessage?.({ type: 'CARLA_CHAT_REPLIED', messageId }));
                })
        );
        return;
    }

    if (action === 'reply' && inlineReply) {
        event.waitUntil(
            fetchWithCsrf('/private-chat/messages', {
                message_type: 'text',
                body: inlineReply,
                reply_to_id: messageId || null,
            })
                .then((res) => {
                    if (!res.ok) throw new Error('send_failed');
                    self.navigator?.clearAppBadge?.().catch(() => {});
                    return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
                        clients.forEach((c) => c.postMessage?.({ type: 'CARLA_CHAT_REPLIED', body: inlineReply }));
                    });
                })
                .catch(() => {
                    return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
                        for (const c of clients) {
                            if (c.url.startsWith(self.location.origin) && 'focus' in c) {
                                c.focus();
                                c.postMessage({ type: 'CARLA_OPEN_PRIVATE_CHAT', inlineReply, openPrivateChat: true });
                                return;
                            }
                        }
                        if (self.clients.openWindow) {
                            const sep = targetUrl.includes('?') ? '&' : '?';
                            return self.clients.openWindow(`${targetUrl}${sep}quick_reply=${encodeURIComponent(inlineReply)}`);
                        }
                    });
                })
        );
        return;
    }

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
                            syncMusic,
                            openGame,
                        });
                    } else if (statusId) {
                        client.postMessage({ type: 'CARLA_OPEN_STATUS_CHAT', statusId });
                    }
                    return;
                }
            }
            if (self.clients.openWindow) {
                const extras = [];
                if (inlineReply) extras.push(`quick_reply=${encodeURIComponent(inlineReply)}`);
                if (action === 'answer' && callUuid) extras.push('call_action=answer');
                if (syncMusic) extras.push('sync_music=1');
                if (openGame) extras.push('open_game=1');
                const sep = targetUrl.includes('?') ? '&' : '?';
                const finalUrl = extras.length > 0 ? `${targetUrl}${sep}${extras.join('&')}` : targetUrl;
                return self.clients.openWindow(finalUrl);
            }
        })
    );
});
