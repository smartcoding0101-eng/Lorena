// ═══════════════════════════════════════════════════════════════════════════
//  MOTOR DE NOTIFICACIONES SONORAS & WEB PUSH VAPID PARA ADMINISTRADOR
//  Nivel 1: Sonido dual anti-bloqueo (<audio> WAV + AudioContext) + Toast + Desktop Notification
//  Nivel 2: Service Worker (/sw.js) + Web Push VAPID incluso navegador cerrado
// ═══════════════════════════════════════════════════════════════════════════

const STORAGE_ALERT_SOUND_KEY = 'carla_admin_status_sound_alerts_v1';

function buildCrystalChimeWavDataUrl() {
    const sampleRate = 22050;
    const durationSec = 0.52;
    const numSamples = Math.floor(sampleRate * durationSec);
    const buffer = new ArrayBuffer(44 + numSamples * 2);
    const view = new DataView(buffer);

    const writeStr = (offset, str) => {
        for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
    };

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + numSamples * 2, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, numSamples * 2, true);

    for (let i = 0; i < numSamples; i++) {
        const t = i / sampleRate;
        // Dos campanas armónicas tipo WhatsApp/cristal: A5 (880 Hz) -> E6 (1318.51 Hz)
        let sample = 0;
        if (t < 0.24) {
            const env1 = Math.min(1, t / 0.01) * Math.exp(-t * 14);
            sample += Math.sin(2 * Math.PI * 880 * t) * env1 * 0.42;
            sample += Math.sin(2 * Math.PI * 1760 * t) * env1 * 0.14;
        }
        if (t >= 0.14) {
            const t2 = t - 0.14;
            const env2 = Math.min(1, t2 / 0.01) * Math.exp(-t2 * 10);
            sample += Math.sin(2 * Math.PI * 1318.51 * t2) * env2 * 0.52;
            sample += Math.sin(2 * Math.PI * 2637.02 * t2) * env2 * 0.15;
        }

        const clamped = Math.max(-1, Math.min(1, sample));
        view.setInt16(44 + i * 2, Math.round(clamped * 32767), true);
    }

    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return 'data:audio/wav;base64,' + btoa(binary);
}

function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
}

export function initAdminCommentNotifications() {
    const statusSection = document.getElementById('home-statuses-section');
    if (!statusSection || statusSection.dataset.isAdmin !== '1') return;

    const btnAlertsToggle = document.getElementById('btn-admin-status-alerts');
    const btnTestSound = document.getElementById('btn-admin-test-alert');
    const btnSettingsEnablePush = document.getElementById('btn-admin-settings-enable-push');
    const btnSettingsTestPush = document.getElementById('btn-admin-settings-test-push');
    const settingsPushStatus = document.getElementById('admin-settings-push-status');
    const alertToastBanner = document.getElementById('admin-live-comment-alert');
    const alertToastTitle = document.getElementById('admin-alert-toast-title');
    const alertToastBody = document.getElementById('admin-alert-toast-body');
    const alertToastOpenBtn = document.getElementById('admin-alert-toast-open');
    const alertToastCloseBtn = document.getElementById('admin-alert-toast-close');

    let alertsEnabled = localStorage.getItem(STORAGE_ALERT_SOUND_KEY) !== '0';
    let lastCommentId = 0;
    let pollTimer = null;
    let swRegistration = null;
    let vapidPublicKey = null;
    let isSubscribedPush = false;
    let chimeWavUrl = buildCrystalChimeWavDataUrl();
    let chimeAudioEl = new Audio(chimeWavUrl);
    chimeAudioEl.preload = 'auto';
    let audioCtx = null;
    let audioUnlocked = false;
    let alertHideTimeout = null;
    let pendingOpenStatusId = null;

    function getCsrf() {
        return document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
    }

    function unlockAudioOnGesture() {
        if (audioUnlocked) return;
        try {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (Ctx) {
                audioCtx = audioCtx || new Ctx();
                if (audioCtx.state === 'suspended') {
                    audioCtx.resume().catch(() => {});
                }
            }
            const prevVol = chimeAudioEl.volume;
            chimeAudioEl.volume = 0.001;
            const p = chimeAudioEl.play();
            if (p && typeof p.then === 'function') {
                p.then(() => {
                    chimeAudioEl.pause();
                    chimeAudioEl.currentTime = 0;
                    chimeAudioEl.volume = prevVol;
                    audioUnlocked = true;
                }).catch(() => {
                    chimeAudioEl.volume = prevVol;
                });
            }
        } catch (_) {}
    }

    ['pointerdown', 'touchstart', 'keydown', 'click'].forEach((evName) => {
        document.addEventListener(evName, unlockAudioOnGesture, { once: true, passive: true });
    });

    async function playNotificationChime({ force = false } = {}) {
        if (!alertsEnabled && !force) return false;

        let played = false;
        try {
            chimeAudioEl.pause();
            chimeAudioEl.currentTime = 0;
            chimeAudioEl.volume = 0.95;
            await chimeAudioEl.play();
            played = true;
        } catch (_) {}

        if (!played) {
            try {
                const Ctx = window.AudioContext || window.webkitAudioContext;
                if (Ctx) {
                    audioCtx = audioCtx || new Ctx();
                    if (audioCtx.state === 'suspended') await audioCtx.resume();
                    const now = audioCtx.currentTime;
                    const playTone = (freq, startOffset, dur) => {
                        const osc = audioCtx.createOscillator();
                        const gain = audioCtx.createGain();
                        osc.type = 'sine';
                        osc.frequency.setValueAtTime(freq, now + startOffset);
                        gain.gain.setValueAtTime(0.001, now + startOffset);
                        gain.gain.exponentialRampToValueAtTime(0.22, now + startOffset + 0.02);
                        gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + dur);
                        osc.connect(gain);
                        gain.connect(audioCtx.destination);
                        osc.start(now + startOffset);
                        osc.stop(now + startOffset + dur + 0.02);
                    };
                    playTone(880, 0, 0.22);
                    playTone(1318.51, 0.14, 0.36);
                    played = true;
                }
            } catch (_) {}
        }

        return played;
    }

    function updateAlertsUI() {
        const pushPerm = typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';
        if (btnAlertsToggle) {
            btnAlertsToggle.classList.toggle('is-active', alertsEnabled);
            btnAlertsToggle.classList.toggle('is-push-ready', isSubscribedPush && pushPerm === 'granted');
            const labelSpan = btnAlertsToggle.querySelector('.admin-alerts-label');
            if (labelSpan) {
                if (!alertsEnabled) {
                    labelSpan.textContent = 'Alertas Pausadas';
                } else if (isSubscribedPush && pushPerm === 'granted') {
                    labelSpan.textContent = 'Alertas + Push Activo';
                } else {
                    labelSpan.textContent = 'Alertas de Voz/Chat';
                }
            }
        }
        if (settingsPushStatus) {
            if (pushPerm === 'denied') {
                settingsPushStatus.textContent = '⛔ El navegador bloqueó las notificaciones. Actívalas en el candado de la URL.';
            } else if (isSubscribedPush && pushPerm === 'granted') {
                settingsPushStatus.textContent = '✅ Este dispositivo recibirá sonido y notificaciones Web Push incluso con el navegador cerrado.';
            } else if ('serviceWorker' in navigator && 'PushManager' in window) {
                settingsPushStatus.textContent = '🔔 Sonido en vivo activo. Pulsa "Activar Push" para recibir avisos con el navegador cerrado.';
            } else {
                settingsPushStatus.textContent = '🔔 Alertas sonoras en vivo activas cuando la web esté abierta.';
            }
        }
    }

    async function registerAndSyncPush({ askPermission = false } = {}) {
        if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
            updateAlertsUI();
            return false;
        }

        try {
            swRegistration = swRegistration || await navigator.serviceWorker.register('/sw.js');

            if (!vapidPublicKey) {
                const cfgRes = await fetch('/admin/push-subscriptions/config', { headers: { 'Accept': 'application/json' } });
                if (cfgRes.ok) {
                    const cfg = await cfgRes.json();
                    vapidPublicKey = cfg.public_key || null;
                }
            }
            if (!vapidPublicKey) {
                updateAlertsUI();
                return false;
            }

            if (askPermission && typeof Notification !== 'undefined' && Notification.permission === 'default') {
                await Notification.requestPermission();
            }

            if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
                updateAlertsUI();
                return false;
            }

            let sub = await swRegistration.pushManager.getSubscription();
            if (!sub) {
                sub = await swRegistration.pushManager.subscribe({
                    userVisibleOnly: true,
                    applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
                });
            }

            const payload = sub.toJSON();
            const res = await fetch('/admin/push-subscriptions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': getCsrf(),
                    'Accept': 'application/json',
                },
                body: JSON.stringify({
                    endpoint: payload.endpoint,
                    keys: payload.keys,
                    contentEncoding: 'aes128gcm',
                }),
            });

            if (res.ok) {
                isSubscribedPush = true;
            }
        } catch (err) {
            console.warn('Web Push no disponible en este origen:', err?.message || err);
        }

        updateAlertsUI();
        return isSubscribedPush;
    }

    function openStatusChatById(statusId) {
        if (!statusId) return;
        window.dispatchEvent(new CustomEvent('carla-open-status-chat', {
            detail: { statusId: String(statusId) },
        }));
    }

    function showAdminLiveBanner(comment) {
        if (!alertToastBanner) return;
        pendingOpenStatusId = comment.garden_status_id;
        if (alertToastTitle) {
            alertToastTitle.textContent = `💬 ${comment.author_name || 'Visitante'} comentó en tu estado`;
        }
        if (alertToastBody) {
            alertToastBody.textContent = comment.preview || 'Nuevo comentario recibido';
        }
        alertToastBanner.hidden = false;
        clearTimeout(alertHideTimeout);
        alertHideTimeout = setTimeout(() => {
            alertToastBanner.hidden = true;
        }, 9000);
    }

    alertToastOpenBtn?.addEventListener('click', () => {
        if (alertToastBanner) alertToastBanner.hidden = true;
        if (pendingOpenStatusId) openStatusChatById(pendingOpenStatusId);
    });

    alertToastCloseBtn?.addEventListener('click', () => {
        if (alertToastBanner) alertToastBanner.hidden = true;
    });

    function showDesktopNotificationIfHidden(comment) {
        if (!document.hidden) return;
        if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;

        const title = `💬 ${comment.author_name || 'Visitante'} comentó en tu estado`;
        const options = {
            body: comment.preview || 'Nuevo comentario en El Jardín de Carla',
            icon: '/favicon.ico',
            tag: `carla-status-comment-${comment.id}`,
            silent: false,
        };

        if (swRegistration && typeof swRegistration.showNotification === 'function') {
            swRegistration.showNotification(title, {
                ...options,
                data: { url: `/#inicio?open_status=${comment.garden_status_id}`, status_id: comment.garden_status_id },
            }).catch(() => {});
        } else {
            try {
                const n = new Notification(title, options);
                n.onclick = () => {
                    window.focus();
                    openStatusChatById(comment.garden_status_id);
                    n.close();
                };
            } catch (_) {}
        }
    }

    function updateStatusBadgeInStrip(statusId, count) {
        const card = statusSection.querySelector(`.status-active-item[data-status-id="${statusId}"]`);
        if (!card) return;
        card.dataset.commentsCount = String(count);
        const pill = card.querySelector('.status-card-comments-pill');
        const num = card.querySelector('.status-card-comments-num');
        if (num) num.textContent = String(count);
        if (pill) pill.hidden = Number(count) <= 0;
    }

    async function pollAdminStatusComments() {
        try {
            const url = lastCommentId > 0
                ? `/admin/garden-statuses/comments/latest?after_id=${lastCommentId}`
                : '/admin/garden-statuses/comments/latest';
            const res = await fetch(url, { headers: { 'Accept': 'application/json' } });
            if (!res.ok) return;
            const data = await res.json();
            if (!data.success) return;

            if (typeof data.latest_id === 'number' && data.latest_id > lastCommentId) {
                lastCommentId = data.latest_id;
            }

            const newComments = Array.isArray(data.new_comments) ? data.new_comments : [];
            if (newComments.length === 0) return;

            newComments.forEach((c) => {
                updateStatusBadgeInStrip(c.garden_status_id, c.status_comments_count);
            });

            const latest = newComments[newComments.length - 1];
            await playNotificationChime();
            showAdminLiveBanner(latest);
            showDesktopNotificationIfHidden(latest);
        } catch (_) {}
    }

    async function handleEnableAlertsClick() {
        unlockAudioOnGesture();
        if (!alertsEnabled) {
            alertsEnabled = true;
            localStorage.setItem(STORAGE_ALERT_SOUND_KEY, '1');
            await playNotificationChime({ force: true });
            await registerAndSyncPush({ askPermission: true });
            return;
        }

        const pushPerm = typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';
        if (pushPerm === 'default' || (!isSubscribedPush && pushPerm === 'granted')) {
            await playNotificationChime({ force: true });
            await registerAndSyncPush({ askPermission: true });
            return;
        }

        alertsEnabled = false;
        localStorage.setItem(STORAGE_ALERT_SOUND_KEY, '0');
        updateAlertsUI();
    }

    async function handleTestSoundAndPush() {
        unlockAudioOnGesture();
        const played = await playNotificationChime({ force: true });
        await registerAndSyncPush({ askPermission: true });

        try {
            const res = await fetch('/admin/push-subscriptions/test', {
                method: 'POST',
                headers: { 'X-CSRF-TOKEN': getCsrf(), 'Accept': 'application/json' },
            });
            const data = await res.json();
            showAdminLiveBanner({
                garden_status_id: statusSection.querySelector('.status-active-item')?.dataset.statusId || '',
                author_name: 'Prueba de Sistema',
                preview: played
                    ? (data.message || '🔔 Timbre de notificación reproducido correctamente.')
                    : '⚠️ Activa el sonido del dispositivo para escuchar el timbre.',
            });
        } catch (_) {}
    }

    btnAlertsToggle?.addEventListener('click', handleEnableAlertsClick);
    btnTestSound?.addEventListener('click', handleTestSoundAndPush);
    btnSettingsEnablePush?.addEventListener('click', async () => {
        unlockAudioOnGesture();
        alertsEnabled = true;
        localStorage.setItem(STORAGE_ALERT_SOUND_KEY, '1');
        await playNotificationChime({ force: true });
        await registerAndSyncPush({ askPermission: true });
    });
    btnSettingsTestPush?.addEventListener('click', handleTestSoundAndPush);

    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.addEventListener('message', (event) => {
            if (event.data?.type === 'CARLA_OPEN_STATUS_CHAT' && event.data?.statusId) {
                openStatusChatById(event.data.statusId);
            }
        });
    }

    updateAlertsUI();
    registerAndSyncPush({ askPermission: false });
    pollAdminStatusComments();
    pollTimer = setInterval(pollAdminStatusComments, 3500);
}
