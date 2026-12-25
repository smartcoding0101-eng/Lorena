// ═══════════════════════════════════════════════════════════════════════════
//  CHAT PRIVADO 1-A-1 ESTILO WHATSAPP · ADMIN & INVITADO (EMPAREJAMIENTO)
//  Historial persistente, edición (incl. audio), reenvío, borrado,
//  stickers open-source, notas de voz, multimedia estricto y "escribiendo..."
// ═══════════════════════════════════════════════════════════════════════════

import { openStickerPicker, closeStickerPicker, positionReactionPalette } from './stickers-catalog.js';
import { createVoiceRecorderController, buildWhatsAppAudioBubble, formatAudioSeconds } from './voice-recorder.js';
import { createPrivateChatTheaterController } from './private-chat-theater.js';
import { createPrivateChatVoiceController } from './private-chat-voice.js';
import { createPrivateChatCallsController } from './private-chat-calls.js';
import { createPrivateChatGamesController } from './private-chat-games.js';

const QUICK_REACTIONS = ['❤️', '😂', '😭', '🤔', '👏', '🔥', '😍', '😢'];
const ALLOWED_MIME_PREFIXES = ['image/', 'video/', 'audio/'];

export function initPrivateChatSystem() {
    const dialog = document.getElementById('private-chat-dialog');
    const openBtn = document.getElementById('btn-open-private-chat');
    if (!dialog || !openBtn) return;

    const headerUnread = document.getElementById('private-chat-header-unread');
    const headerDot = document.getElementById('private-chat-header-dot');

    // Vista emparejamiento
    const pairingView = document.getElementById('pchat-pairing-view');
    const pairForm = document.getElementById('pchat-pair-form');
    const roleAdminRadio = document.getElementById('pchat-role-admin');
    const roleGuestRadio = document.getElementById('pchat-role-guest');
    const pairNameInput = document.getElementById('pchat-pair-name');
    const pairPasswordInput = document.getElementById('pchat-pair-password');
    const togglePwdBtn = document.getElementById('pchat-toggle-pwd');
    const pairError = document.getElementById('pchat-pair-error');
    const pairSubmitBtn = document.getElementById('pchat-pair-submit');
    const installPairBtn = document.getElementById('pchat-install-app-btn');
    const minimizePairBtn = document.getElementById('pchat-minimize-pair-btn');
    const maximizePairBtn = document.getElementById('pchat-maximize-pair-btn');
    const closePairBtn = document.getElementById('pchat-close-pair-btn');

    // Vista sala de chat
    const roomView = document.getElementById('pchat-room-view');
    const peerAvatar = document.getElementById('pchat-peer-avatar');
    const peerOnlineDot = document.getElementById('pchat-peer-online-dot');
    const peerNameEl = document.getElementById('pchat-peer-name');
    const peerStatusEl = document.getElementById('pchat-peer-status');
    const myRoleChip = document.getElementById('pchat-my-role-chip');
    const moreWrap = document.getElementById('pchat-more-wrap');
    const moreBtn = document.getElementById('pchat-more-btn');
    const moreMenu = document.getElementById('pchat-more-menu');
    const scrollBottomBtn = document.getElementById('pchat-scroll-bottom-btn');
    const scrollBottomBadge = document.getElementById('pchat-scroll-bottom-badge');
    const pushBtn = document.getElementById('pchat-push-btn');
    const themeBtn = document.getElementById('pchat-theme-btn');
    const themePanel = document.getElementById('pchat-theme-panel');
    const themeCloseBtn = document.getElementById('pchat-theme-close');
    const themeOwnBgInput = document.getElementById('pchat-theme-own-bg');
    const themeOwnTextInput = document.getElementById('pchat-theme-own-text');
    const themeOwnAutoBtn = document.getElementById('pchat-theme-own-auto');
    const themeOtherBgInput = document.getElementById('pchat-theme-other-bg');
    const themeOtherTextInput = document.getElementById('pchat-theme-other-text');
    const themeOtherAutoBtn = document.getElementById('pchat-theme-other-auto');
    const themeHeaderBgInput = document.getElementById('pchat-theme-header-bg');
    const themeAlphaInput = document.getElementById('pchat-theme-alpha');
    const themeResetBtn = document.getElementById('pchat-theme-reset-btn');
    const themeApplyBar = document.getElementById('pchat-theme-apply-bar');
    const themeCancelBtn = document.getElementById('pchat-theme-cancel-btn');
    const themeApplyBtn = document.getElementById('pchat-theme-apply-btn');
    const themePresetBtns = document.querySelectorAll('.pchat-theme-preset-btn');

    const wallpaperBtn = document.getElementById('pchat-wallpaper-btn');
    const wallpaperPanel = document.getElementById('pchat-wallpaper-panel');
    const wallpaperCloseBtn = document.getElementById('pchat-wallpaper-close');
    const wallpaperInput = document.getElementById('pchat-wallpaper-input');
    const wallpaperDimInput = document.getElementById('pchat-wallpaper-dim');
    const wallpaperClearBtn = document.getElementById('pchat-wallpaper-clear');
    const wallpaperApplyBar = document.getElementById('pchat-wallpaper-apply-bar');
    const wallpaperCancelBtn = document.getElementById('pchat-wallpaper-cancel-btn');
    const wallpaperApplyBtn = document.getElementById('pchat-wallpaper-apply-btn');
    const wallpaperBlurEl = document.getElementById('pchat-wallpaper-blur');
    const wallpaperBgEl = document.getElementById('pchat-wallpaper-bg');
    const wallpaperScrimEl = document.getElementById('pchat-wallpaper-scrim');
    const wallpaperFitBtns = document.querySelectorAll('[data-wp-fit]');
    const unpairBtn = document.getElementById('pchat-unpair-btn');
    const minimizeRoomBtn = document.getElementById('pchat-minimize-room-btn');
    const maximizeRoomBtn = document.getElementById('pchat-maximize-room-btn');
    const closeRoomBtn = document.getElementById('pchat-close-room-btn');

    // Píldora minimizada
    const minimizedPill = document.getElementById('pchat-minimized-pill');
    const miniRestoreTrigger = document.getElementById('pchat-mini-restore-trigger');
    const miniAvatarEl = document.getElementById('pchat-mini-avatar');
    const miniTitleEl = document.getElementById('pchat-mini-title');
    const miniSubtitleEl = document.getElementById('pchat-mini-subtitle');
    const miniBadgeEl = document.getElementById('pchat-mini-badge');
    const miniExpandBtn = document.getElementById('pchat-mini-expand-btn');
    const miniCloseBtn = document.getElementById('pchat-mini-close-btn');
    const exitConfirmOverlay = document.getElementById('pchat-exit-confirm-overlay');
    const exitConfirmTitle = document.getElementById('pchat-exit-confirm-title');
    const exitConfirmDesc = document.getElementById('pchat-exit-confirm-desc');
    const exitConfirmNoBtn = document.getElementById('pchat-exit-confirm-no');
    const exitConfirmYesBtn = document.getElementById('pchat-exit-confirm-yes');
    const theaterPanelEl = document.getElementById('pchat-theater-panel');
    const theaterDockEl = document.getElementById('pchat-theater-dock');
    const voiceCallBarEl = document.getElementById('pchat-voice-call-bar');
    const historyBar = document.getElementById('pchat-history-bar');
    const loadOlderBtn = document.getElementById('pchat-load-older-btn');
    const messagesList = document.getElementById('pchat-messages-list');

    // Composer
    const composerForm = document.getElementById('pchat-composer-form');
    const messageInput = document.getElementById('pchat-message-input');
    const mediaInput = document.getElementById('pchat-media-input');
    const attachPlusBtn = document.getElementById('pchat-attach-plus-btn');
    const attachMenu = document.getElementById('pchat-attach-menu');
    const attachPhotoBtn = document.getElementById('pchat-attach-photo-btn');
    const attachAudioBtn = document.getElementById('pchat-attach-audio-btn');
    const stickerBtn = document.getElementById('btn-pchat-sticker');
    const voiceBtn = document.getElementById('btn-pchat-voice');
    const sendBtn = document.getElementById('btn-pchat-send');
    const feedbackEl = document.getElementById('pchat-feedback');

    // Preview multimedia pendiente
    const mediaPreviewBar = document.getElementById('pchat-media-preview-bar');
    const mediaPreviewThumb = document.getElementById('pchat-media-preview-thumb');
    const mediaPreviewName = document.getElementById('pchat-media-preview-name');
    const mediaViewOnceBtn = document.getElementById('pchat-media-view-once-btn');
    const mediaPreviewCancel = document.getElementById('pchat-media-preview-cancel');

    // Nuevas barras: búsqueda, mensaje fijado y privacidad rápida
    const searchBtn = document.getElementById('pchat-search-btn');
    const searchBar = document.getElementById('pchat-search-bar');
    const searchInput = document.getElementById('pchat-search-input');
    const searchResultsEl = document.getElementById('pchat-search-results');
    const searchCloseBtn = document.getElementById('pchat-search-close');
    const pinnedBar = document.getElementById('pchat-pinned-bar');
    const pinnedAuthorEl = document.getElementById('pchat-pinned-author');
    const pinnedSnippetEl = document.getElementById('pchat-pinned-snippet');
    const pinnedJumpBtn = document.getElementById('pchat-pinned-jump');
    const pinnedUnpinBtn = document.getElementById('pchat-pinned-unpin');
    const quickHideBtn = document.getElementById('pchat-quick-hide-btn');

    // Banners de respuesta / edición
    const replyBanner = document.getElementById('pchat-reply-banner');
    const replyAuthorEl = document.getElementById('pchat-reply-author');
    const replySnippetEl = document.getElementById('pchat-reply-snippet');
    const cancelReplyBtn = document.getElementById('pchat-cancel-reply');

    const editBanner = document.getElementById('pchat-edit-banner');
    const editTitleEl = document.getElementById('pchat-edit-title');
    const editSubtitleEl = document.getElementById('pchat-edit-subtitle');
    const editAudioActions = document.getElementById('pchat-edit-audio-actions');
    const rerecordAudioBtn = document.getElementById('pchat-rerecord-audio-btn');
    const rerecordBadge = document.getElementById('pchat-rerecord-badge');
    const cancelEditBtn = document.getElementById('pchat-cancel-edit');

    // Grabadora inline
    const voiceBar = document.getElementById('pchat-voice-bar');
    const voiceTimerEl = document.getElementById('pchat-voice-timer');
    const voiceCancelBtn = document.getElementById('pchat-voice-cancel-btn');
    const voiceSendBtn = document.getElementById('pchat-voice-send-btn');

    const pushPromptBar = document.getElementById('pchat-push-prompt-bar');
    const pushPromptText = document.getElementById('pchat-push-prompt-text');
    const pushPromptEnableBtn = document.getElementById('pchat-push-prompt-enable');
    const pushPromptDismissBtn = document.getElementById('pchat-push-prompt-dismiss');
    const liveMsgAlert = document.getElementById('pchat-live-msg-alert');
    const liveAlertTitle = document.getElementById('pchat-live-alert-title');
    const liveAlertBody = document.getElementById('pchat-live-alert-body');
    const liveAlertOpenBtn = document.getElementById('pchat-live-alert-open');
    const liveAlertCloseBtn = document.getElementById('pchat-live-alert-close');
    const liveReplyForm = document.getElementById('pchat-live-reply-form');
    const liveReplyInput = document.getElementById('pchat-live-reply-input');

    let csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
    let isPaired = openBtn.dataset.paired === '1';
    let myRole = openBtn.dataset.role || '';
    let isMaximized = (() => {
        try { return localStorage.getItem('garden_pchat_maximized') === '1'; } catch (_) { return false; }
    })();
    let isMinimized = false;
    let lastUnreadCount = Number(headerUnread?.textContent || 0) || 0;
    let lastNotifiedUnreadMsgId = 0;
    let lastAlertMessageId = null;
    let liveAlertHideTimer = null;
    const sentAudioObjectUrls = new Map();
    let messagesMap = new Map();
    let lastMessageId = 0;
    let firstMessageId = 0;
    let pollTimer = null;
    let bgStatusTimer = null;
    let bgSseSource = null;
    let typingStopTimeout = null;
    let lastTypingPingAt = 0;

    let pendingFile = null;
    let pendingFileCategory = null; // 'image' | 'video' | 'audio'
    let replyingTo = null;
    let editingMsg = null;
    let editedAudioReplacement = null; // { file, durationSec, objectUrl }
    let isRerecordingForEdit = false;

    function syncCsrfToken(token) {
        if (!token || typeof token !== 'string') return;
        csrfToken = token;
        const meta = document.querySelector('meta[name="csrf-token"]');
        if (meta) meta.setAttribute('content', token);
    }

    function getCsrf() {
        return document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || csrfToken;
    }

    function setFeedback(msg = '', isError = false) {
        if (!feedbackEl) return;
        feedbackEl.textContent = msg;
        feedbackEl.hidden = !msg;
        feedbackEl.classList.toggle('is-error', isError);
    }

    const theaterCtrl = createPrivateChatTheaterController({
        getCsrf,
        getMyRole: () => myRole,
        setFeedback,
    });

    const voiceCtrl = createPrivateChatVoiceController({
        getCsrf,
        getMyRole: () => myRole,
        setFeedback,
        onVoiceStateChange: () => {
            if (isMinimized) updateMinimizedSubtitle();
        },
        onSpeakingChange: ({ speaking, duckingEnabled }) => {
            theaterCtrl?.setDuckingFactor?.(speaking && duckingEnabled ? 0.28 : 1);
        },
    });

    const callsCtrl = createPrivateChatCallsController({
        getCsrf,
        onSyncCsrf: syncCsrfToken,
        getMyRole: () => myRole,
        getPeerName: () => peerNameEl?.textContent || (myRole === 'admin' ? 'Carla Lorena' : 'Administrador'),
        setFeedback,
        onBeforeStartMedia: () => {
            if (voiceCtrl?.isVoiceActive?.()) {
                voiceCtrl.cleanupOnClose();
            }
        },
        onCallHistoryNeedsRefresh: () => {
            if (dialog.open && isPaired) {
                syncIncrementalMessages();
            } else {
                refreshBackgroundChatStatus();
            }
        },
    });

    const gamesCtrl = createPrivateChatGamesController({
        getCsrf,
        getMyRole: () => myRole,
        setFeedback,
        onRefreshChat: () => {
            if (dialog.open && isPaired) syncIncrementalMessages();
        },
    });

    const baseDocTitle = document.title;
    let lastKnownPeerPresence = null;
    let incomingAudioCtx = null;
    let incomingChimeAudio = null;
    let incomingAudioUnlocked = false;

    function buildIncomingMessageWavUrl() {
        try {
            const sampleRate = 22050;
            const dur = 0.42;
            const numSamples = Math.floor(sampleRate * dur);
            const buf = new ArrayBuffer(44 + numSamples * 2);
            const view = new DataView(buf);
            const w = (off, s) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };
            w(0, 'RIFF'); view.setUint32(4, 36 + numSamples * 2, true); w(8, 'WAVE');
            w(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true);
            view.setUint16(22, 1, true); view.setUint32(24, sampleRate, true);
            view.setUint32(28, sampleRate * 2, true); view.setUint16(32, 2, true);
            view.setUint16(34, 16, true); w(36, 'data'); view.setUint32(40, numSamples * 2, true);
            for (let i = 0; i < numSamples; i++) {
                const t = i / sampleRate;
                let s = 0;
                if (t < 0.2) s += Math.sin(2 * Math.PI * 784 * t) * Math.min(1, t / 0.01) * Math.exp(-t * 14) * 0.45;
                if (t >= 0.11) {
                    const t2 = t - 0.11;
                    s += Math.sin(2 * Math.PI * 1046.5 * t2) * Math.min(1, t2 / 0.01) * Math.exp(-t2 * 11) * 0.55;
                }
                view.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, s)) * 32767), true);
            }
            const bytes = new Uint8Array(buf);
            let bin = '';
            for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
            return 'data:audio/wav;base64,' + btoa(bin);
        } catch (_) {
            return '';
        }
    }

    function unlockIncomingChime() {
        if (incomingAudioUnlocked) return;
        try {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (Ctx) {
                incomingAudioCtx = incomingAudioCtx || new Ctx();
                if (incomingAudioCtx.state === 'suspended') incomingAudioCtx.resume().catch(() => {});
            }
            if (!incomingChimeAudio) {
                const url = buildIncomingMessageWavUrl();
                if (url) {
                    incomingChimeAudio = new Audio(url);
                    incomingChimeAudio.preload = 'auto';
                }
            }
            if (incomingChimeAudio) {
                const prevVol = incomingChimeAudio.volume;
                incomingChimeAudio.volume = 0.001;
                incomingChimeAudio.play().then(() => {
                    incomingChimeAudio.pause();
                    incomingChimeAudio.currentTime = 0;
                    incomingChimeAudio.volume = prevVol;
                    incomingAudioUnlocked = true;
                }).catch(() => {
                    incomingChimeAudio.volume = prevVol;
                });
            }
        } catch (_) {}
    }

    ['pointerdown', 'touchstart', 'keydown', 'click'].forEach((evName) => {
        document.addEventListener(evName, unlockIncomingChime, { once: true, passive: true });
    });

    async function playSoftIncomingChime() {
        let played = false;
        if (incomingChimeAudio) {
            try {
                incomingChimeAudio.pause();
                incomingChimeAudio.currentTime = 0;
                incomingChimeAudio.volume = 0.9;
                await incomingChimeAudio.play();
                played = true;
            } catch (_) {}
        }
        if (played) return;
        try {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return;
            incomingAudioCtx = incomingAudioCtx || new Ctx();
            if (incomingAudioCtx.state === 'suspended') await incomingAudioCtx.resume();
            const now = incomingAudioCtx.currentTime;
            const osc = incomingAudioCtx.createOscillator();
            const gain = incomingAudioCtx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(784, now);
            osc.frequency.exponentialRampToValueAtTime(1046.5, now + 0.11);
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.exponentialRampToValueAtTime(0.18, now + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
            osc.connect(gain);
            gain.connect(incomingAudioCtx.destination);
            osc.start(now);
            osc.stop(now + 0.3);
        } catch (_) {}
    }

    function showLiveMessageBanner(unreadMsg) {
        if (!liveMsgAlert || !unreadMsg) return;
        lastAlertMessageId = unreadMsg.id || null;
        if (liveAlertTitle) liveAlertTitle.textContent = `💌 ${unreadMsg.sender_name || 'Chat Privado'}`;
        if (liveAlertBody) liveAlertBody.textContent = unreadMsg.preview || 'Nuevo mensaje';
        liveMsgAlert.hidden = false;
        clearTimeout(liveAlertHideTimer);
        liveAlertHideTimer = setTimeout(() => {
            if (liveMsgAlert && document.activeElement !== liveReplyInput) {
                liveMsgAlert.hidden = true;
            }
        }, 12000);
    }

    function showBackgroundOsNotification(unreadMsg) {
        if (!document.hidden || !unreadMsg) return;
        if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
        const title = `💌 ${unreadMsg.sender_name || 'Chat Privado'}`;
        const opts = {
            body: unreadMsg.preview || 'Nuevo mensaje en el chat privado',
            icon: '/icons/icon-192.png',
            badge: '/icons/icon-192.png',
            tag: 'pchat-inbox',
            renotify: true,
            vibrate: [220, 90, 220],
        };
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.ready.then((reg) => {
                reg?.showNotification?.(title, {
                    ...opts,
                    actions: [
                        { action: 'reply', type: 'text', title: '💬 Responder', placeholder: 'Escribe aquí para enviar...' },
                        ...(unreadMsg.id ? [{ action: 'love', title: '❤️ Me encanta' }] : []),
                    ],
                    data: {
                        open_private_chat: true,
                        message_id: unreadMsg.id || null,
                        url: '/#inicio?open_private_chat=1',
                    },
                }).catch(() => {});
            }).catch(() => {});
        } else {
            try {
                const n = new Notification(title, opts);
                n.onclick = () => { window.focus(); openOrRestoreDialog(); n.close(); };
            } catch (_) {}
        }
    }

    async function sendBannerQuickReply(rawText) {
        const text = String(rawText || '').trim();
        if (!text || !isPaired) return;
        try {
            const res = await fetch('/private-chat/messages', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': getCsrf(),
                    'Accept': 'application/json',
                },
                body: JSON.stringify({
                    message_type: 'text',
                    body: text,
                    reply_to_id: lastAlertMessageId || null,
                }),
            });
            if (res.ok) {
                if (liveReplyInput) liveReplyInput.value = '';
                if (liveAlertBody) liveAlertBody.textContent = `✓ Enviado: "${text.slice(0, 48)}"`;
                syncUnreadBadgesUI(0);
                clearTimeout(liveAlertHideTimer);
                liveAlertHideTimer = setTimeout(() => {
                    if (liveMsgAlert) liveMsgAlert.hidden = true;
                }, 1600);
                if (dialog.open) syncIncrementalMessages();
            }
        } catch (_) {}
    }

    liveReplyInput?.addEventListener('focus', () => {
        clearTimeout(liveAlertHideTimer);
    });
    liveReplyForm?.addEventListener('submit', (e) => {
        e.preventDefault();
        sendBannerQuickReply(liveReplyInput?.value || '');
    });
    liveMsgAlert?.querySelectorAll('[data-live-reply]').forEach((chip) => {
        chip.addEventListener('click', () => {
            sendBannerQuickReply(chip.dataset.liveReply);
        });
    });

    liveAlertOpenBtn?.addEventListener('click', () => {
        if (liveMsgAlert) liveMsgAlert.hidden = true;
        openOrRestoreDialog();
    });
    liveAlertCloseBtn?.addEventListener('click', () => {
        if (liveMsgAlert) liveMsgAlert.hidden = true;
    });

    function syncUnreadBadgesUI(unread, { notifyIfIncreased = false, latestUnread = null } = {}) {
        const count = Math.max(0, Number(unread) || 0);
        const increased = count > lastUnreadCount;
        lastUnreadCount = count;
        const badgeLabel = count > 99 ? '99+' : String(count);

        if ('setAppBadge' in navigator && typeof navigator.setAppBadge === 'function') {
            if (count > 0) navigator.setAppBadge(count).catch(() => {});
            else navigator.clearAppBadge?.().catch(() => {});
        }

        if (headerUnread) {
            headerUnread.textContent = badgeLabel;
            headerUnread.hidden = count <= 0;
        }
        openBtn?.classList.toggle('has-unread', count > 0);
        if (openBtn) {
            openBtn.title = count > 0
                ? `Tienes ${count} mensaje${count === 1 ? '' : 's'} nuevo${count === 1 ? '' : 's'} en el Chat Privado`
                : 'Chat privado 1-a-1 con emparejamiento por contraseña';
        }

        if (miniBadgeEl) {
            miniBadgeEl.textContent = badgeLabel;
            miniBadgeEl.hidden = count <= 0;
        }
        minimizedPill?.classList.toggle('has-unread', count > 0);

        if (count > 0 && (!dialog.open || document.hidden)) {
            document.title = `(${badgeLabel}) ${baseDocTitle}`;
        } else if (document.title !== baseDocTitle) {
            document.title = baseDocTitle;
        }

        const latestId = Number(latestUnread?.id || 0);
        const isFreshUnreadMsg = latestId > 0 && latestId > lastNotifiedUnreadMsgId;
        if (notifyIfIncreased && (increased || isFreshUnreadMsg) && (!dialog.open || document.hidden)) {
            if (latestId > 0) lastNotifiedUnreadMsgId = latestId;
            playSoftIncomingChime();
            if (latestUnread) {
                showLiveMessageBanner(latestUnread);
                showBackgroundOsNotification(latestUnread);
            }
        }
    }

    function updateHeaderBadge(statusData) {
        const unread = Number(statusData?.unread_count || 0);
        syncUnreadBadgesUI(unread, {
            notifyIfIncreased: true,
            latestUnread: statusData?.latest_unread || null,
        });
        const online = Boolean(statusData?.peer_presence?.is_online || statusData?.peer_presence?.is_typing);
        if (headerDot) {
            headerDot.classList.toggle('is-online', online);
            headerDot.classList.toggle('is-paired', Boolean(statusData?.paired));
        }
        if (statusData?.peer_presence) {
            lastKnownPeerPresence = statusData.peer_presence;
        }
        if ('active_call' in (statusData || {})) {
            callsCtrl?.applyCallState?.(statusData.active_call, statusData.ice_servers);
        }
        updateMinimizedSubtitle(statusData?.peer_presence || lastKnownPeerPresence);
        if (statusData?.auto_admin_hint && roleAdminRadio && !isPaired) {
            roleAdminRadio.checked = true;
        }
    }

    function updateMinimizedSubtitle(presence = null) {
        if (presence) lastKnownPeerPresence = presence;
        const activePresence = presence || lastKnownPeerPresence;

        if (miniAvatarEl) {
            miniAvatarEl.textContent = isPaired ? (peerAvatar?.textContent || '🌹') : '💬';
        }
        if (miniTitleEl) {
            miniTitleEl.textContent = isPaired ? (peerNameEl?.textContent || 'Chat Privado') : 'Chat Privado';
        }
        if (miniSubtitleEl) {
            if (!isPaired) {
                miniSubtitleEl.textContent = 'Bloqueado · Toca para abrir';
            } else if (lastUnreadCount > 0) {
                const msgTxt = `📩 ${lastUnreadCount} mensaje${lastUnreadCount === 1 ? '' : 's'} nuevo${lastUnreadCount === 1 ? '' : 's'}`;
                miniSubtitleEl.textContent = activePresence?.is_typing
                    ? `✍️ Escribiendo... · ${msgTxt}`
                    : msgTxt;
            } else if (voiceCtrl?.isVoiceActive?.()) {
                miniSubtitleEl.textContent = '🎙️ Audio en vivo conectado';
            } else if (activePresence?.label) {
                miniSubtitleEl.textContent = activePresence.label;
            } else if (peerStatusEl?.textContent) {
                miniSubtitleEl.textContent = peerStatusEl.textContent;
            } else {
                miniSubtitleEl.textContent = 'Minimizado · Toca para abrir';
            }
        }
    }

    function updatePeerPresenceUI(presence) {
        if (!presence || !peerStatusEl) return;
        peerStatusEl.textContent = presence.label || 'Desconectado';
        peerStatusEl.classList.toggle('is-online', Boolean(presence.is_online));
        peerStatusEl.classList.toggle('is-typing', Boolean(presence.is_typing));
        if (peerOnlineDot) {
            peerOnlineDot.classList.toggle('is-online', Boolean(presence.is_online || presence.is_typing));
        }
        updateMinimizedSubtitle(presence);
    }

    function autoResizeMessageInput() {
        if (!messageInput) return;
        messageInput.style.height = 'auto';
        const nextH = Math.min(108, Math.max(36, messageInput.scrollHeight));
        messageInput.style.height = `${nextH}px`;
    }

    function closeMoreMenu() {
        if (moreMenu) moreMenu.hidden = true;
        if (moreBtn) moreBtn.setAttribute('aria-expanded', 'false');
    }

    function closeAttachMenu() {
        if (attachMenu) attachMenu.hidden = true;
        if (attachPlusBtn) attachPlusBtn.setAttribute('aria-expanded', 'false');
        attachPlusBtn?.classList.remove('is-open');
    }

    moreBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        closeAttachMenu();
        if (!moreMenu) return;
        const nextOpen = moreMenu.hidden;
        moreMenu.hidden = !nextOpen;
        moreBtn.setAttribute('aria-expanded', String(nextOpen));
    });

    moreMenu?.addEventListener('click', (e) => {
        if (e.target.closest('.pchat-menu-item')) {
            closeMoreMenu();
        }
    });

    attachPlusBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        closeMoreMenu();
        if (!attachMenu) return;
        const nextOpen = attachMenu.hidden;
        attachMenu.hidden = !nextOpen;
        attachPlusBtn.setAttribute('aria-expanded', String(nextOpen));
        attachPlusBtn.classList.toggle('is-open', nextOpen);
    });

    const DEFAULT_MEDIA_ACCEPT = mediaInput?.getAttribute('accept') || '';
    attachPhotoBtn?.addEventListener('click', () => {
        closeAttachMenu();
        if (!mediaInput) return;
        mediaInput.setAttribute('accept', 'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime');
        mediaInput.click();
    });

    attachAudioBtn?.addEventListener('click', () => {
        closeAttachMenu();
        if (!mediaInput) return;
        mediaInput.setAttribute('accept', 'audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/mp4,audio/aac,audio/webm');
        mediaInput.click();
    });

    dialog.addEventListener('click', (e) => {
        if (moreWrap && !e.target.closest('#pchat-more-wrap')) {
            closeMoreMenu();
        }
        if (attachMenu && !e.target.closest('#pchat-attach-menu') && !e.target.closest('#pchat-attach-plus-btn')) {
            closeAttachMenu();
        }
    });

    function updateSendMicButtons() {
        const hasText = Boolean(messageInput?.value?.trim());
        const hasPending = Boolean(pendingFile || editingMsg);
        if (voiceBtn) voiceBtn.hidden = hasText || hasPending;
        if (sendBtn) sendBtn.hidden = !(hasText || hasPending);
        autoResizeMessageInput();
    }

    const DRAFT_KEY = 'garden_pchat_draft_text';
    const OUTBOX_KEY = 'garden_pchat_offline_outbox';
    let pendingViewOnce = false;
    let currentPinnedMsg = null;

    function saveDraft(val) {
        try {
            if (val && val.trim() !== '') localStorage.setItem(DRAFT_KEY, val);
            else localStorage.removeItem(DRAFT_KEY);
        } catch (_) {}
    }

    function restoreDraft() {
        if (!messageInput || editingMsg) return;
        try {
            const saved = localStorage.getItem(DRAFT_KEY);
            if (saved && !messageInput.value) {
                messageInput.value = saved;
                updateSendMicButtons();
            }
        } catch (_) {}
    }

    function renderPinnedBar(pinned) {
        currentPinnedMsg = pinned || null;
        if (!pinnedBar) return;
        if (!pinned) {
            pinnedBar.hidden = true;
            return;
        }
        pinnedBar.hidden = false;
        if (pinnedAuthorEl) pinnedAuthorEl.textContent = `Fijado · ${pinned.sender_name || 'Chat'}`;
        if (pinnedSnippetEl) {
            const snip = pinned.body
                || (pinned.message_type === 'audio' ? '🎤 Nota de voz'
                    : (pinned.message_type === 'image' ? '📷 Foto'
                        : (pinned.message_type === 'video' ? '🎬 Video' : '✨ Sticker')));
            pinnedSnippetEl.textContent = String(snip).slice(0, 90);
        }
    }

    messageInput?.addEventListener('input', () => {
        saveDraft(messageInput.value);
        updateSendMicButtons();
        if (!isPaired) return;
        const now = Date.now();
        if (now - lastTypingPingAt > 2500) {
            lastTypingPingAt = now;
            sendTypingHeartbeat(true, 'text');
        }
        clearTimeout(typingStopTimeout);
        typingStopTimeout = setTimeout(() => sendTypingHeartbeat(false, 'text'), 3200);
    });

    messageInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey && window.innerWidth > 768) {
            e.preventDefault();
            composerForm?.requestSubmit?.();
        }
    });

    async function sendTypingHeartbeat(isTyping, mode = 'text', chatFocused = null) {
        if (!isPaired) return;
        const focused = chatFocused !== null ? Boolean(chatFocused) : (dialog.open && !document.hidden);
        const t0 = Date.now();
        try {
            const res = await fetch('/private-chat/typing', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': getCsrf(),
                    'Accept': 'application/json',
                },
                body: JSON.stringify({ is_typing: Boolean(isTyping), mode, chat_focused: focused }),
            });
            const t1 = Date.now();
            if (res.ok) {
                const data = await res.json();
                if (data.peer_presence) updatePeerPresenceUI(data.peer_presence);
                if (data.wallpaper) applyWallpaper(data.wallpaper);
                if (data.theme) applyPersonalTheme(data.theme);
                if (data.theater) theaterCtrl.applyTheaterState(data.theater, { timing: { t0, t1 } });
                if (data.voice) voiceCtrl.applyVoiceState(data.voice);
                if ('active_call' in data) callsCtrl?.applyCallState?.(data.active_call);
            }
        } catch (_) {}
    }

    // Grabadora de notas de voz (para enviar o editar un audio)
    const recorder = createVoiceRecorderController({
        onTimer: (sec) => {
            if (voiceTimerEl) voiceTimerEl.textContent = formatAudioSeconds(sec);
        },
        onStateChange: (active) => {
            if (voiceBar) voiceBar.hidden = !active;
            if (composerForm) composerForm.hidden = active;
            if (active) {
                sendTypingHeartbeat(true, 'audio');
            } else {
                sendTypingHeartbeat(false, 'text');
            }
        },
        onError: (msg) => setFeedback(msg, true),
    });

    voiceBtn?.addEventListener('click', () => {
        setFeedback('');
        isRerecordingForEdit = false;
        recorder.start();
    });

    rerecordAudioBtn?.addEventListener('click', () => {
        setFeedback('');
        isRerecordingForEdit = true;
        recorder.start();
    });

    voiceCancelBtn?.addEventListener('click', () => {
        isRerecordingForEdit = false;
        recorder.cancel();
    });

    voiceSendBtn?.addEventListener('click', async () => {
        const result = await recorder.stop();
        if (!result) return;

        if (isRerecordingForEdit && editingMsg) {
            editedAudioReplacement = { file: result.file, durationSec: result.durationSec, objectUrl: result.objectUrl };
            if (rerecordBadge) rerecordBadge.hidden = false;
            isRerecordingForEdit = false;
            updateSendMicButtons();
            return;
        }

        const fd = new FormData();
        fd.append('message_type', 'audio');
        fd.append('media', result.file);
        fd.append('media_duration', String(result.durationSec));
        if (replyingTo) fd.append('reply_to_id', String(replyingTo.id));

        await submitFormDataMessage(fd, { localAudioObjectUrl: result.objectUrl });
    });

    // Stickers Open Source
    stickerBtn?.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        closeAttachMenu();
        openStickerPicker({
            triggerBtn: attachPlusBtn || stickerBtn,
            onSelect: async (sticker) => {
                const fd = new FormData();
                fd.append('message_type', 'sticker');
                fd.append('sticker_url', sticker.url);
                if (replyingTo) fd.append('reply_to_id', String(replyingTo.id));
                await submitFormDataMessage(fd);
            },
        });
    });

    // Adjuntar SOLO imágenes, videos o audios (rechazo estricto de documentos)
    mediaInput?.addEventListener('change', () => {
        const file = mediaInput.files?.[0];
        if (!file) return;

        const mime = (file.type || '').toLowerCase();
        const ext = (file.name.split('.').pop() || '').toLowerCase();
        const isImg = (mime.startsWith('image/') && !mime.includes('svg')) || ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(ext);
        const isVid = mime.startsWith('video/') || ['mp4', 'webm', 'mov'].includes(ext);
        const isAud = mime.startsWith('audio/') || ['mp3', 'wav', 'ogg', 'oga', 'm4a', 'aac'].includes(ext);

        if ((!isImg && !isVid && !isAud) || (!ALLOWED_MIME_PREFIXES.some((p) => mime.startsWith(p)) && mime !== '')) {
            mediaInput.value = '';
            clearPendingMedia();
            setFeedback('Solo se permiten imágenes, videos o audios. Documentos y otros archivos no están permitidos.', true);
            return;
        }

        pendingFile = file;
        pendingFileCategory = isAud ? 'audio' : (isVid ? 'video' : 'image');
        if (mediaViewOnceBtn) {
            mediaViewOnceBtn.hidden = !(pendingFileCategory === 'image' || pendingFileCategory === 'video');
        }

        if (mediaPreviewThumb) {
            mediaPreviewThumb.innerHTML = '';
            const url = URL.createObjectURL(file);
            if (pendingFileCategory === 'image') {
                const img = document.createElement('img');
                img.src = url;
                mediaPreviewThumb.appendChild(img);
            } else if (pendingFileCategory === 'video') {
                const span = document.createElement('span');
                span.textContent = '🎬';
                mediaPreviewThumb.appendChild(span);
            } else {
                const span = document.createElement('span');
                span.textContent = '🎵';
                mediaPreviewThumb.appendChild(span);
            }
        }
        if (mediaPreviewName) mediaPreviewName.textContent = file.name;
        if (mediaPreviewBar) mediaPreviewBar.hidden = false;
        setFeedback('');
        updateSendMicButtons();
    });

    function clearPendingMedia() {
        pendingFile = null;
        pendingFileCategory = null;
        pendingViewOnce = false;
        if (mediaViewOnceBtn) {
            mediaViewOnceBtn.classList.remove('is-active');
            mediaViewOnceBtn.setAttribute('aria-pressed', 'false');
            mediaViewOnceBtn.hidden = true;
        }
        if (mediaInput) mediaInput.value = '';
        if (mediaPreviewBar) mediaPreviewBar.hidden = true;
        if (mediaPreviewThumb) mediaPreviewThumb.innerHTML = '';
        updateSendMicButtons();
    }

    mediaViewOnceBtn?.addEventListener('click', () => {
        pendingViewOnce = !pendingViewOnce;
        mediaViewOnceBtn.classList.toggle('is-active', pendingViewOnce);
        mediaViewOnceBtn.setAttribute('aria-pressed', pendingViewOnce ? 'true' : 'false');
    });

    mediaPreviewCancel?.addEventListener('click', clearPendingMedia);

    function setReplyMode(msg = null) {
        replyingTo = msg;
        if (!msg) {
            if (replyBanner) replyBanner.hidden = true;
            return;
        }
        setEditMode(null);
        if (replyAuthorEl) replyAuthorEl.textContent = msg.sender_name || 'Chat';
        if (replySnippetEl) {
            const label = msg.message_type === 'audio' ? '🎤 Nota de voz'
                : (msg.message_type === 'sticker' ? '✨ Sticker'
                    : (msg.message_type === 'image' ? '📷 Foto'
                        : (msg.message_type === 'video' ? '🎬 Video' : (msg.body || ''))));
            replySnippetEl.textContent = label.slice(0, 80);
        }
        if (replyBanner) replyBanner.hidden = false;
        messageInput?.focus();
    }

    function setEditMode(msg = null) {
        editingMsg = msg;
        editedAudioReplacement = null;
        if (rerecordBadge) rerecordBadge.hidden = true;

        if (!msg) {
            if (editBanner) editBanner.hidden = true;
            if (editAudioActions) editAudioActions.hidden = true;
            if (messageInput) messageInput.value = '';
            updateSendMicButtons();
            return;
        }

        setReplyMode(null);
        clearPendingMedia();
        if (editBanner) editBanner.hidden = false;

        if (msg.message_type === 'audio') {
            if (editTitleEl) editTitleEl.textContent = '✏️ Editando nota de voz';
            if (editSubtitleEl) editSubtitleEl.textContent = 'Puedes re-grabar el audio o agregar/editar un texto descriptivo.';
            if (editAudioActions) editAudioActions.hidden = false;
            if (messageInput) messageInput.value = msg.body || '';
        } else {
            if (editTitleEl) editTitleEl.textContent = '✏️ Editando mensaje';
            if (editSubtitleEl) editSubtitleEl.textContent = 'Los cambios se actualizarán al instante.';
            if (editAudioActions) editAudioActions.hidden = true;
            if (messageInput) messageInput.value = msg.body || '';
        }

        updateSendMicButtons();
        messageInput?.focus();
    }

    cancelReplyBtn?.addEventListener('click', () => setReplyMode(null));
    cancelEditBtn?.addEventListener('click', () => setEditMode(null));

    function buildMessageRow(msg) {
        const row = document.createElement('article');
        row.className = `pchat-msg-row ${msg.is_own ? 'is-own' : 'is-other'}`;
        row.dataset.msgId = String(msg.id);

        const bubble = document.createElement('div');
        bubble.className = `pchat-msg-bubble ${msg.is_own ? 'is-own' : 'is-other'} ${msg.message_type === 'sticker' && !msg.is_deleted ? 'is-sticker-only' : ''} ${msg.is_deleted ? 'is-deleted' : ''}`;

        if (msg.is_deleted) {
            const delNotice = document.createElement('p');
            delNotice.className = 'pchat-deleted-text';
            delNotice.textContent = msg.is_own ? '🚫 Eliminaste este mensaje' : '🚫 Este mensaje fue eliminado';
            bubble.appendChild(delNotice);

            const meta = document.createElement('div');
            meta.className = 'pchat-msg-meta';
            const tm = document.createElement('span');
            tm.textContent = msg.time_label || '';
            meta.appendChild(tm);
            bubble.appendChild(meta);
            row.appendChild(bubble);
            row._msgData = msg;
            return row;
        }

        // Cabecera + menú contextual compacto (hover en PC / ▾ en móvil)
        const head = document.createElement('div');
        head.className = 'pchat-msg-head';

        const senderLabel = document.createElement('span');
        senderLabel.className = 'pchat-msg-sender';
        senderLabel.textContent = msg.sender_name || (msg.sender_role === 'admin' ? 'Administrador' : 'Carla Lorena');

        const menuToggleBtn = document.createElement('button');
        menuToggleBtn.type = 'button';
        menuToggleBtn.className = 'pchat-msg-menu-toggle';
        menuToggleBtn.setAttribute('aria-label', 'Opciones del mensaje');
        menuToggleBtn.textContent = '▾';

        const actions = document.createElement('div');
        actions.className = 'pchat-msg-actions';

        const btnReply = document.createElement('button');
        btnReply.type = 'button';
        btnReply.className = 'pchat-act-btn';
        btnReply.dataset.pchatReply = String(msg.id);
        btnReply.title = 'Responder';
        btnReply.textContent = '↩';
        actions.appendChild(btnReply);

        const btnPin = document.createElement('button');
        btnPin.type = 'button';
        btnPin.className = `pchat-act-btn ${msg.is_pinned ? 'is-pinned' : ''}`;
        btnPin.dataset.pchatPin = String(msg.id);
        btnPin.title = msg.is_pinned ? 'Desfijar mensaje' : 'Fijar mensaje';
        btnPin.textContent = '📌';
        actions.appendChild(btnPin);

        const btnForward = document.createElement('button');
        btnForward.type = 'button';
        btnForward.className = 'pchat-act-btn';
        btnForward.dataset.pchatForward = String(msg.id);
        btnForward.title = 'Reenviar mensaje';
        btnForward.textContent = '↪';
        actions.appendChild(btnForward);

        if (msg.can_edit) {
            const btnEdit = document.createElement('button');
            btnEdit.type = 'button';
            btnEdit.className = 'pchat-act-btn';
            btnEdit.dataset.pchatEdit = String(msg.id);
            btnEdit.title = msg.message_type === 'audio' ? 'Editar / Re-grabar audio' : 'Editar mensaje';
            btnEdit.textContent = '✏️';
            actions.appendChild(btnEdit);
        }

        if (msg.can_delete) {
            const btnDel = document.createElement('button');
            btnDel.type = 'button';
            btnDel.className = 'pchat-act-btn is-danger';
            btnDel.dataset.pchatDelete = String(msg.id);
            btnDel.title = 'Eliminar mensaje';
            btnDel.textContent = '🗑️';
            actions.appendChild(btnDel);
        }

        head.appendChild(senderLabel);
        head.appendChild(menuToggleBtn);
        head.appendChild(actions);
        bubble.appendChild(head);

        if (msg.is_forwarded) {
            const fwdTag = document.createElement('div');
            fwdTag.className = 'pchat-forwarded-tag';
            fwdTag.textContent = '↪ Reenviado';
            bubble.appendChild(fwdTag);
        }

        if (msg.reply_to) {
            const quote = document.createElement('div');
            quote.className = 'pchat-reply-quote';
            const qa = document.createElement('strong');
            qa.textContent = msg.reply_to.sender_name || '';
            const qs = document.createElement('span');
            qs.textContent = msg.reply_to.snippet || '';
            quote.appendChild(qa);
            quote.appendChild(qs);
            bubble.appendChild(quote);
        }

        // Contenido por tipo
        if (msg.view_once && (msg.message_type === 'image' || msg.message_type === 'video')) {
            const voBox = document.createElement('div');
            voBox.className = 'pchat-viewonce-box';
            if (msg.view_once_consumed) {
                voBox.classList.add('is-consumed');
                voBox.textContent = msg.message_type === 'video'
                    ? '👁️ Video visto (1 sola vez)'
                    : '👁️ Foto vista (1 sola vez)';
            } else if (msg.is_own) {
                voBox.textContent = msg.message_type === 'video'
                    ? '👁️ Video (ver una sola vez) · Enviado'
                    : '👁️ Foto (ver una sola vez) · Enviada';
            } else {
                const voBtn = document.createElement('button');
                voBtn.type = 'button';
                voBtn.className = 'pchat-viewonce-open-btn';
                voBtn.textContent = msg.message_type === 'video'
                    ? '👁️ Toca para ver video (1 sola vez)'
                    : '👁️ Toca para ver foto (1 sola vez)';
                voBtn.addEventListener('click', async () => {
                    if (msg.media_url) window.open(msg.media_url, '_blank', 'noopener,noreferrer');
                    try {
                        const res = await fetch(`/private-chat/messages/${msg.id}/consume-view-once`, {
                            method: 'POST',
                            headers: { 'X-CSRF-TOKEN': getCsrf(), 'Accept': 'application/json' },
                        });
                        const data = await res.json();
                        if (res.ok && data.message) upsertRenderedMessages([data.message]);
                    } catch (_) {}
                });
                voBox.appendChild(voBtn);
            }
            bubble.appendChild(voBox);
        } else if (msg.message_type === 'sticker' && msg.sticker_url) {
            const stImg = document.createElement('img');
            stImg.className = 'pchat-sticker-img';
            stImg.src = msg.sticker_url;
            stImg.alt = 'Sticker';
            stImg.loading = 'lazy';
            bubble.appendChild(stImg);
        } else if (msg.message_type === 'image' && msg.media_url) {
            const img = document.createElement('img');
            img.className = 'pchat-media-img';
            img.src = msg.media_url;
            img.alt = msg.body || 'Imagen compartida';
            img.loading = 'lazy';
            img.addEventListener('click', () => {
                window.open(msg.media_url, '_blank', 'noopener,noreferrer');
            });
            bubble.appendChild(img);
        } else if (msg.message_type === 'video' && msg.media_url) {
            const vid = document.createElement('video');
            vid.className = 'pchat-media-video';
            vid.src = msg.media_url;
            vid.controls = true;
            vid.playsInline = true;
            bubble.appendChild(vid);
        } else if (msg.message_type === 'call') {
            const callLog = document.createElement('div');
            callLog.className = 'pchat-call-log-pill';
            callLog.textContent = msg.body || '📞 Llamada';
            bubble.appendChild(callLog);
        } else if (msg.message_type === 'audio' && msg.media_url) {
            const localBlobUrl = sentAudioObjectUrls.get(msg.id) || null;
            const player = buildWhatsAppAudioBubble({
                src: localBlobUrl || msg.media_url,
                fallbackSrc: localBlobUrl ? msg.media_url : null,
                durationSec: msg.media_duration || 0,
                variant: msg.is_own ? 'own' : 'other',
            });
            bubble.appendChild(player);
        }

        if (msg.body && msg.message_type !== 'call') {
            const bodyP = document.createElement('p');
            bodyP.className = 'pchat-msg-body';
            bodyP.textContent = msg.body;
            bubble.appendChild(bodyP);
        }

        // Pie: Reacciones + Hora + editado + ✓✓ leído
        const footer = document.createElement('div');
        footer.className = 'pchat-msg-footer';

        const reactsWrap = document.createElement('div');
        reactsWrap.className = 'pchat-reactions-wrap';
        const reactCounts = msg.reactions || {};
        const myReacts = Array.isArray(msg.user_reactions) ? msg.user_reactions : [];

        Object.entries(reactCounts).forEach(([em, cnt]) => {
            if (!cnt) return;
            const rBtn = document.createElement('button');
            rBtn.type = 'button';
            rBtn.className = `pchat-react-pill ${myReacts.includes(em) ? 'is-reacted' : ''}`;
            rBtn.dataset.pchatReact = String(msg.id);
            rBtn.dataset.pchatEmoji = em;
            rBtn.textContent = `${em} ${cnt}`;
            reactsWrap.appendChild(rBtn);
        });

        const reactPicker = document.createElement('div');
        reactPicker.className = 'pchat-react-picker-wrap';
        const reactTrigger = document.createElement('button');
        reactTrigger.type = 'button';
        reactTrigger.className = 'pchat-react-trigger';
        reactTrigger.textContent = '☺+';
        reactTrigger.title = 'Reaccionar';
        reactTrigger.addEventListener('click', (e) => {
            e.stopPropagation();
            const pal = reactPicker.querySelector('.pchat-react-palette');
            const wasHidden = pal.hidden;
            messagesList?.querySelectorAll('.pchat-react-palette:not([hidden])').forEach((p) => { p.hidden = true; });
            pal.hidden = !wasHidden;
            if (!pal.hidden) {
                positionReactionPalette(pal, reactTrigger, messagesList);
            }
        });

        const palette = document.createElement('div');
        palette.className = 'pchat-react-palette';
        palette.hidden = true;
        QUICK_REACTIONS.forEach((em) => {
            const pBtn = document.createElement('button');
            pBtn.type = 'button';
            pBtn.className = `pchat-react-palette-btn ${myReacts.includes(em) ? 'is-reacted' : ''}`;
            pBtn.dataset.pchatReact = String(msg.id);
            pBtn.dataset.pchatEmoji = em;
            pBtn.textContent = em;
            palette.appendChild(pBtn);
        });

        reactPicker.appendChild(reactTrigger);
        reactPicker.appendChild(palette);
        reactsWrap.appendChild(reactPicker);

        const meta = document.createElement('div');
        meta.className = 'pchat-msg-meta';
        const timeText = document.createElement('span');
        timeText.textContent = `${msg.is_edited ? 'editado · ' : ''}${msg.time_label || ''}`;
        meta.appendChild(timeText);

        if (msg.is_own) {
            const ticks = document.createElement('span');
            ticks.className = `pchat-ticks ${msg.is_read ? 'is-read' : ''}`;
            ticks.title = msg.is_read ? 'Leído' : 'Enviado';
            ticks.textContent = msg.is_read ? '✓✓' : '✓';
            meta.appendChild(ticks);
        }

        footer.appendChild(reactsWrap);
        footer.appendChild(meta);
        bubble.appendChild(footer);

        row.appendChild(bubble);
        row._msgData = msg;
        return row;
    }

    function msgRenderSignature(msg) {
        return JSON.stringify([
            Boolean(msg.is_deleted),
            msg.message_type || 'text',
            msg.media_url || '',
            msg.sticker_url || '',
            msg.body || '',
            Boolean(msg.is_edited),
            Boolean(msg.is_read),
            Boolean(msg.is_pinned),
            msg.reactions || {},
            msg.user_reactions || [],
            msg.reply_to || null,
            Boolean(msg.can_edit),
            Boolean(msg.can_delete),
        ]);
    }

    function canPatchRowInPlace(existingRow, nextMsg) {
        const prev = existingRow?._msgData;
        if (!prev) return false;
        return Boolean(prev.is_deleted) === Boolean(nextMsg.is_deleted)
            && (prev.message_type || 'text') === (nextMsg.message_type || 'text')
            && (prev.media_url || '') === (nextMsg.media_url || '')
            && (prev.sticker_url || '') === (nextMsg.sticker_url || '')
            && Boolean(prev.can_edit) === Boolean(nextMsg.can_edit)
            && Boolean(prev.can_delete) === Boolean(nextMsg.can_delete)
            && JSON.stringify(prev.reply_to || null) === JSON.stringify(nextMsg.reply_to || null);
    }

    function patchRowInPlace(row, msg) {
        const bubble = row.querySelector('.pchat-msg-bubble');
        if (!bubble) return false;

        if (!msg.is_deleted) {
            let bodyEl = bubble.querySelector('.pchat-msg-body');
            if (msg.body) {
                if (!bodyEl) {
                    bodyEl = document.createElement('p');
                    bodyEl.className = 'pchat-msg-body';
                    const footerEl = bubble.querySelector('.pchat-msg-footer');
                    bubble.insertBefore(bodyEl, footerEl || null);
                }
                if (bodyEl.textContent !== msg.body) bodyEl.textContent = msg.body;
            } else if (bodyEl) {
                bodyEl.remove();
            }
        }

        const timeSpan = bubble.querySelector('.pchat-msg-meta > span:first-child');
        if (timeSpan) {
            const nextTime = `${msg.is_edited ? 'editado · ' : ''}${msg.time_label || ''}`;
            if (timeSpan.textContent !== nextTime) timeSpan.textContent = nextTime;
        }

        const ticksEl = bubble.querySelector('.pchat-ticks');
        if (ticksEl && msg.is_own) {
            const nextTick = msg.is_read ? '✓✓' : '✓';
            if (ticksEl.textContent !== nextTick) ticksEl.textContent = nextTick;
            ticksEl.classList.toggle('is-read', Boolean(msg.is_read));
            ticksEl.title = msg.is_read ? 'Leído' : 'Enviado';
        }

        const pinBtn = bubble.querySelector('[data-pchat-pin]');
        if (pinBtn) {
            pinBtn.classList.toggle('is-pinned', Boolean(msg.is_pinned));
            pinBtn.title = msg.is_pinned ? 'Desfijar mensaje' : 'Fijar mensaje';
        }

        const reactsWrap = bubble.querySelector('.pchat-reactions-wrap');
        if (reactsWrap) {
            const prevJson = JSON.stringify([row._msgData?.reactions || {}, row._msgData?.user_reactions || []]);
            const nextJson = JSON.stringify([msg.reactions || {}, msg.user_reactions || []]);
            if (prevJson !== nextJson) {
                const pickerWrap = reactsWrap.querySelector('.pchat-react-picker-wrap');
                reactsWrap.querySelectorAll('.pchat-react-pill').forEach((p) => p.remove());
                const reactCounts = msg.reactions || {};
                const myReacts = Array.isArray(msg.user_reactions) ? msg.user_reactions : [];
                Object.entries(reactCounts).forEach(([em, cnt]) => {
                    if (!cnt) return;
                    const rBtn = document.createElement('button');
                    rBtn.type = 'button';
                    rBtn.className = `pchat-react-pill ${myReacts.includes(em) ? 'is-reacted' : ''}`;
                    rBtn.dataset.pchatReact = String(msg.id);
                    rBtn.dataset.pchatEmoji = em;
                    rBtn.textContent = `${em} ${cnt}`;
                    reactsWrap.insertBefore(rBtn, pickerWrap || null);
                });
                reactsWrap.querySelectorAll('.pchat-react-palette-btn').forEach((pBtn) => {
                    pBtn.classList.toggle('is-reacted', myReacts.includes(pBtn.dataset.pchatEmoji));
                });
            }
        }

        row._msgData = msg;
        row._renderSig = msgRenderSignature(msg);
        return true;
    }

    let scrollFloatingUnreadCount = 0;

    function refreshScrollBottomButton() {
        if (!messagesList || !scrollBottomBtn) return;
        const distFromBottom = messagesList.scrollHeight - messagesList.scrollTop - messagesList.clientHeight;
        const show = distFromBottom > 180;
        scrollBottomBtn.hidden = !show;
        if (!show) {
            scrollFloatingUnreadCount = 0;
            if (scrollBottomBadge) scrollBottomBadge.hidden = true;
        }
    }

    scrollBottomBtn?.addEventListener('click', () => {
        if (!messagesList) return;
        messagesList.scrollTo({ top: messagesList.scrollHeight, behavior: 'smooth' });
        scrollFloatingUnreadCount = 0;
        if (scrollBottomBadge) scrollBottomBadge.hidden = true;
    });

    function createDateSeparatorEl(dateLabel) {
        const sep = document.createElement('div');
        sep.className = 'pchat-date-separator';
        sep.dataset.dateLabel = dateLabel || '';
        const span = document.createElement('span');
        span.textContent = dateLabel || 'Hoy';
        sep.appendChild(span);
        return sep;
    }

    function applyMessageGroupingAndDates() {
        if (!messagesList) return;
        messagesList.querySelectorAll('.pchat-date-separator').forEach((el) => el.remove());

        const rows = [...messagesList.querySelectorAll('.pchat-msg-row')];
        let prevDate = '';
        rows.forEach((row, idx) => {
            const msg = row._msgData;
            const dLabel = msg?.date_label || '';
            if (dLabel && dLabel !== prevDate) {
                messagesList.insertBefore(createDateSeparatorEl(dLabel), row);
                prevDate = dLabel;
            }

            const prevMsg = idx > 0 ? rows[idx - 1]._msgData : null;
            const nextMsg = idx < rows.length - 1 ? rows[idx + 1]._msgData : null;

            const canGroup = (m) => m && !m.is_deleted && m.message_type !== 'call';
            const samePrev = canGroup(msg) && canGroup(prevMsg)
                && prevMsg.sender_role === msg.sender_role
                && (prevMsg.date_label || '') === (msg.date_label || '');
            const sameNext = canGroup(msg) && canGroup(nextMsg)
                && nextMsg.sender_role === msg.sender_role
                && (nextMsg.date_label || '') === (msg.date_label || '');

            row.classList.toggle('is-grouped-prev', Boolean(samePrev));
            row.classList.toggle('is-grouped-next', Boolean(sameNext));
        });
    }

    function renderLoadingSkeleton() {
        if (!messagesList) return;
        messagesList.innerHTML = `
            <div class="pchat-skeleton-stack" aria-hidden="true">
                <div class="pchat-skel-bubble is-other" style="width: 62%;"></div>
                <div class="pchat-skel-bubble is-own" style="width: 54%;"></div>
                <div class="pchat-skel-bubble is-own" style="width: 38%;"></div>
                <div class="pchat-skel-bubble is-other" style="width: 70%;"></div>
                <div class="pchat-skel-bubble is-own" style="width: 48%;"></div>
            </div>
        `;
    }

    function upsertRenderedMessages(items, { prepend = false, scrollBottom = false } = {}) {
        if (!messagesList || !Array.isArray(items) || items.length === 0) return;

        const emptyEl = messagesList.querySelector('.pchat-empty-state, .pchat-skeleton-stack');
        if (emptyEl) emptyEl.remove();

        const wasNearBottom = (messagesList.scrollHeight - messagesList.scrollTop - messagesList.clientHeight) < 80;
        let hasAppendedNew = false;
        let structureChanged = false;
        let newIncomingWhileScrolled = 0;

        items.forEach((msg) => {
            const sig = msgRenderSignature(msg);
            const existingRow = messagesList.querySelector(`.pchat-msg-row[data-msg-id="${msg.id}"]`);
            messagesMap.set(msg.id, msg);

            if (msg.id > lastMessageId) lastMessageId = msg.id;
            if (firstMessageId === 0 || msg.id < firstMessageId) firstMessageId = msg.id;

            if (existingRow) {
                if (existingRow._renderSig === sig) {
                    existingRow._msgData = msg;
                    return;
                }
                const prevDeleted = Boolean(existingRow._msgData?.is_deleted);
                if (canPatchRowInPlace(existingRow, msg) && patchRowInPlace(existingRow, msg)) {
                    if (prevDeleted !== Boolean(msg.is_deleted)) {
                        structureChanged = true;
                    }
                    return;
                }
                const newRow = buildMessageRow(msg);
                newRow._renderSig = sig;
                existingRow.replaceWith(newRow);
                structureChanged = true;
            } else {
                const newRow = buildMessageRow(msg);
                newRow._renderSig = sig;
                structureChanged = true;
                if (prepend) {
                    messagesList.prepend(newRow);
                } else {
                    messagesList.appendChild(newRow);
                    hasAppendedNew = true;
                    if (!msg.is_own && !wasNearBottom) {
                        newIncomingWhileScrolled += 1;
                    }
                }
            }
        });

        if (structureChanged) {
            applyMessageGroupingAndDates();
        }

        if (scrollBottom || (hasAppendedNew && wasNearBottom)) {
            messagesList.scrollTop = messagesList.scrollHeight;
            scrollFloatingUnreadCount = 0;
        } else if (newIncomingWhileScrolled > 0 && scrollBottomBadge) {
            scrollFloatingUnreadCount += newIncomingWhileScrolled;
            scrollBottomBadge.textContent = scrollFloatingUnreadCount > 99 ? '99+' : String(scrollFloatingUnreadCount);
            scrollBottomBadge.hidden = false;
        }
        refreshScrollBottomButton();
    }

    function renderEmptyRoom() {
        if (!messagesList) return;
        if (messagesList.children.length > 0) return;
        messagesList.innerHTML = `
            <div class="pchat-empty-state">
                <span class="pchat-empty-icon">💌</span>
                <strong>Chat privado emparejado</strong>
                <small>Todo lo que compartan aquí (texto, notas de voz, fotos, videos y stickers) quedará guardado de forma permanente.</small>
            </div>
        `;
    }

    async function loadInitialMessages() {
        if (!messagesList) return;
        renderLoadingSkeleton();
        messagesMap.clear();
        lastMessageId = 0;
        firstMessageId = 0;

        const t0 = Date.now();
        try {
            const res = await fetch('/private-chat/messages?mark_read=1', { headers: { 'Accept': 'application/json' } });
            const t1 = Date.now();
            if (res.status === 401) {
                showPairingView();
                return;
            }
            const data = await res.json();
            if (!res.ok || !data.success) return;

            if (data.csrf_token) syncCsrfToken(data.csrf_token);
            syncUnreadBadgesUI(0);
            messagesList.innerHTML = '';
            myRole = data.role || myRole;
            updateRoomHeader(data);
            if (data.wallpaper) applyWallpaper(data.wallpaper);
            if (data.theme) applyPersonalTheme(data.theme);
            if (data.theater) theaterCtrl.applyTheaterState(data.theater, { force: true, timing: { t0, t1 } });
            if (data.voice) voiceCtrl.applyVoiceState(data.voice, data.ice_servers);
            if (data.game) gamesCtrl?.applyGameState?.(data.game);
            if ('active_call' in data) callsCtrl?.applyCallState?.(data.active_call, data.ice_servers);
            if ('pinned_message' in data) renderPinnedBar(data.pinned_message);

            const msgs = Array.isArray(data.messages) ? data.messages : [];
            if (msgs.length === 0) {
                renderEmptyRoom();
            } else {
                upsertRenderedMessages(msgs, { scrollBottom: true });
            }
            if (historyBar) historyBar.hidden = !data.has_more;
        } catch (err) {
            console.error('Error cargando historial chat privado:', err);
        }
    }

    async function verifyPairingBeforeKicking() {
        try {
            const stRes = await fetch('/private-chat/status', { headers: { 'Accept': 'application/json' } });
            if (stRes.ok) {
                const st = await stRes.json();
                if (st.csrf_token) syncCsrfToken(st.csrf_token);
                if (st.paired) {
                    isPaired = true;
                    return true;
                }
            }
        } catch (_) {}
        return false;
    }

    let isIncrementalPollInFlight = false;

    async function syncIncrementalMessages() {
        if (!isPaired || !dialog.open || isIncrementalPollInFlight) return;
        isIncrementalPollInFlight = true;
        const t0 = Date.now();
        try {
            const shouldMarkRead = !document.hidden ? '1' : '0';
            const url = `/private-chat/messages?after_id=${lastMessageId}&mark_read=${shouldMarkRead}`;
            const res = await fetch(url, { headers: { 'Accept': 'application/json' } });
            const t1 = Date.now();
            if (res.status === 401) {
                const stillPaired = await verifyPairingBeforeKicking();
                if (!stillPaired) {
                    showPairingView('La sesión o contraseña cambió. Vuelve a emparejar.');
                }
                return;
            }
            const data = await res.json();
            if (!res.ok || !data.success) return;

            if (data.csrf_token) syncCsrfToken(data.csrf_token);
            if (!document.hidden) syncUnreadBadgesUI(0);
            if (data.peer_presence) updatePeerPresenceUI(data.peer_presence);
            if (data.wallpaper) applyWallpaper(data.wallpaper);
            if (data.theme) applyPersonalTheme(data.theme);
            if (data.theater) theaterCtrl.applyTheaterState(data.theater, { timing: { t0, t1 } });
            if (data.voice) voiceCtrl.applyVoiceState(data.voice, data.ice_servers);
            if (data.game) gamesCtrl?.applyGameState?.(data.game);
            if ('active_call' in data) callsCtrl?.applyCallState?.(data.active_call, data.ice_servers);
            if (Array.isArray(data.updates) && data.updates.length > 0) {
                upsertRenderedMessages(data.updates);
            }
            if (Array.isArray(data.messages) && data.messages.length > 0) {
                upsertRenderedMessages(data.messages, { scrollBottom: true });
                if (document.hidden) {
                    const incomingMsgs = data.messages.filter((m) => !m.is_own);
                    const latestIncoming = incomingMsgs[incomingMsgs.length - 1];
                    if (latestIncoming) {
                        syncUnreadBadgesUI(lastUnreadCount + incomingMsgs.length, {
                            notifyIfIncreased: true,
                            latestUnread: {
                                id: latestIncoming.id,
                                sender_name: latestIncoming.sender_name,
                                preview: latestIncoming.body || (latestIncoming.message_type === 'audio' ? '🎤 Nota de voz' : 'Nuevo mensaje'),
                            },
                        });
                    }
                }
            }
        } catch (_) {
        } finally {
            isIncrementalPollInFlight = false;
        }
    }

    loadOlderBtn?.addEventListener('click', async () => {
        if (!firstMessageId || !isPaired) return;
        loadOlderBtn.disabled = true;
        const prevHeight = messagesList.scrollHeight;
        try {
            const res = await fetch(`/private-chat/messages?before_id=${firstMessageId}&mark_read=1`, { headers: { 'Accept': 'application/json' } });
            const data = await res.json();
            if (res.ok && data.success && Array.isArray(data.messages)) {
                const orderedDesc = [...data.messages].reverse();
                upsertRenderedMessages(orderedDesc, { prepend: true });
                messagesList.scrollTop = messagesList.scrollHeight - prevHeight;
                if (historyBar) historyBar.hidden = !data.has_more;
            }
        } finally {
            loadOlderBtn.disabled = false;
        }
    });

    let savedWallpaper = { url: null, dim: 0.25, fit: 'contain' };
    let draftWallpaper = null; // { file, objectUrl, url, dim, fit }

    function hasPendingWallpaperChanges() {
        if (!draftWallpaper) return false;
        return Boolean(
            draftWallpaper.file
            || Math.abs(draftWallpaper.dim - savedWallpaper.dim) > 0.001
            || draftWallpaper.fit !== savedWallpaper.fit
        );
    }

    function syncWallpaperDraftActions() {
        const pending = hasPendingWallpaperChanges();
        if (wallpaperApplyBar) wallpaperApplyBar.hidden = !pending;
    }

    function renderWallpaperVisual(wp) {
        if (!wallpaperBgEl || !wp) return;
        const url = wp.url || null;
        const dim = typeof wp.dim === 'number' ? wp.dim : 0.25;
        const fit = wp.fit === 'cover' ? 'cover' : 'contain';

        if (url) {
            wallpaperBgEl.style.backgroundImage = `url('${url}')`;
            wallpaperBgEl.classList.add('has-custom-wallpaper');
            wallpaperBgEl.classList.toggle('is-cover', fit === 'cover');
            if (wallpaperBlurEl) {
                wallpaperBlurEl.style.backgroundImage = `url('${url}')`;
                wallpaperBlurEl.classList.toggle('is-visible', fit !== 'cover');
            }
            if (wallpaperClearBtn) wallpaperClearBtn.hidden = false;
        } else {
            wallpaperBgEl.style.backgroundImage = '';
            wallpaperBgEl.classList.remove('has-custom-wallpaper', 'is-cover');
            if (wallpaperBlurEl) {
                wallpaperBlurEl.style.backgroundImage = '';
                wallpaperBlurEl.classList.remove('is-visible');
            }
            if (wallpaperClearBtn) wallpaperClearBtn.hidden = true;
        }
        wallpaperFitBtns.forEach((btn) => {
            btn.classList.toggle('is-active', btn.dataset.wpFit === fit);
        });
        if (wallpaperScrimEl) {
            wallpaperScrimEl.style.opacity = url ? String(dim) : '0';
        }
        if (wallpaperDimInput && document.activeElement !== wallpaperDimInput) {
            wallpaperDimInput.value = String(dim);
        }
    }

    function ensureWallpaperDraft() {
        if (!draftWallpaper) {
            draftWallpaper = {
                file: null,
                objectUrl: null,
                url: savedWallpaper.url,
                dim: savedWallpaper.dim,
                fit: savedWallpaper.fit,
            };
        }
        return draftWallpaper;
    }

    function discardWallpaperDraft() {
        if (draftWallpaper?.objectUrl) {
            try { URL.revokeObjectURL(draftWallpaper.objectUrl); } catch (_) {}
        }
        draftWallpaper = null;
        if (wallpaperInput) wallpaperInput.value = '';
        renderWallpaperVisual(savedWallpaper);
        syncWallpaperDraftActions();
    }

    function applyWallpaper(wp) {
        if (!wallpaperBgEl || !wp) return;
        savedWallpaper = {
            url: wp.url || null,
            dim: typeof wp.dim === 'number' ? wp.dim : 0.25,
            fit: wp.fit === 'cover' ? 'cover' : 'contain',
        };
        if (hasPendingWallpaperChanges()) {
            return;
        }
        renderWallpaperVisual(savedWallpaper);
        syncWallpaperDraftActions();
    }

    wallpaperFitBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
            const fit = btn.dataset.wpFit === 'cover' ? 'cover' : 'contain';
            const draft = ensureWallpaperDraft();
            draft.fit = fit;
            renderWallpaperVisual(draft);
            syncWallpaperDraftActions();
        });
    });

    wallpaperBtn?.addEventListener('click', () => {
        if (!wallpaperPanel) return;
        const willOpen = wallpaperPanel.hidden;
        if (willOpen && themePanel && !themePanel.hidden) {
            discardThemeDraft();
            themePanel.hidden = true;
        }
        if (!willOpen) {
            discardWallpaperDraft();
        }
        wallpaperPanel.hidden = !willOpen;
    });

    wallpaperCloseBtn?.addEventListener('click', () => {
        discardWallpaperDraft();
        if (wallpaperPanel) wallpaperPanel.hidden = true;
    });

    wallpaperInput?.addEventListener('change', () => {
        const file = wallpaperInput.files?.[0];
        if (!file) return;

        const mime = (file.type || '').toLowerCase();
        if (!mime.startsWith('image/') || mime.includes('svg')) {
            setFeedback('Selecciona una imagen válida (JPG, PNG, WEBP o GIF) para el fondo.', true);
            wallpaperInput.value = '';
            return;
        }

        const draft = ensureWallpaperDraft();
        if (draft.objectUrl) {
            try { URL.revokeObjectURL(draft.objectUrl); } catch (_) {}
        }
        const previewUrl = URL.createObjectURL(file);
        draft.file = file;
        draft.objectUrl = previewUrl;
        draft.url = previewUrl;

        renderWallpaperVisual(draft);
        syncWallpaperDraftActions();
        wallpaperInput.value = '';
    });

    wallpaperDimInput?.addEventListener('input', () => {
        const draft = ensureWallpaperDraft();
        draft.dim = Number(wallpaperDimInput.value);
        if (wallpaperScrimEl && wallpaperBgEl?.classList.contains('has-custom-wallpaper')) {
            wallpaperScrimEl.style.opacity = String(draft.dim);
        }
        syncWallpaperDraftActions();
    });

    wallpaperCancelBtn?.addEventListener('click', () => {
        discardWallpaperDraft();
        setFeedback('Cambios de fondo descartados');
        setTimeout(() => setFeedback(''), 1600);
    });

    wallpaperApplyBtn?.addEventListener('click', async () => {
        if (!draftWallpaper) return;
        const prevText = wallpaperApplyBtn.textContent;
        wallpaperApplyBtn.disabled = true;
        if (wallpaperCancelBtn) wallpaperCancelBtn.disabled = true;
        wallpaperApplyBtn.textContent = 'Aplicando...';

        const fd = new FormData();
        if (draftWallpaper.file) {
            fd.append('wallpaper', draftWallpaper.file);
        }
        fd.append('dim', String(draftWallpaper.dim));
        fd.append('fit', draftWallpaper.fit);

        try {
            const res = await fetch('/private-chat/wallpaper', {
                method: 'POST',
                headers: { 'X-CSRF-TOKEN': getCsrf(), 'Accept': 'application/json' },
                body: fd,
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                setFeedback(data.message || 'No se pudo aplicar el cambio de fondo.', true);
                return;
            }
            discardWallpaperDraft();
            applyWallpaper(data.wallpaper);
            setFeedback('Cambios de fondo aplicados para ambos 🖼️');
            setTimeout(() => setFeedback(''), 2200);
        } catch (_) {
            setFeedback('Error de conexión al guardar fondo.', true);
        } finally {
            wallpaperApplyBtn.disabled = false;
            if (wallpaperCancelBtn) wallpaperCancelBtn.disabled = false;
            wallpaperApplyBtn.textContent = prevText || '✔ Aplicar cambios de fondo';
        }
    });

    wallpaperClearBtn?.addEventListener('click', async () => {
        if (draftWallpaper?.file && !savedWallpaper.url) {
            discardWallpaperDraft();
            return;
        }
        wallpaperClearBtn.disabled = true;
        try {
            const res = await fetch('/private-chat/wallpaper', {
                method: 'DELETE',
                headers: { 'X-CSRF-TOKEN': getCsrf(), 'Accept': 'application/json' },
            });
            const data = await res.json();
            if (res.ok && data.wallpaper) {
                discardWallpaperDraft();
                applyWallpaper(data.wallpaper);
                setFeedback('Fondo restaurado');
                setTimeout(() => setFeedback(''), 1800);
            }
        } finally {
            wallpaperClearBtn.disabled = false;
        }
    });

    // ── Colores Personales del Chat (Cabecera + Burbujas + Texto + Opacidad) ──
    const DEFAULT_PERSONAL_THEME = {
        own_bg: '#be185d',
        own_text: null,
        other_bg: '#ffffff',
        other_text: null,
        header_bg: '#be185d',
        bubble_alpha: 1,
        is_custom: false,
    };

    let savedTheme = { ...DEFAULT_PERSONAL_THEME };
    let draftTheme = null;

    function hexToRgb(hex) {
        const m = String(hex || '').match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
        if (!m) return { r: 190, g: 24, b: 93 };
        return { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) };
    }

    function isLightHex(hex) {
        const { r, g, b } = hexToRgb(hex);
        const yiq = ((r * 299) + (g * 587) + (b * 114)) / 1000;
        return yiq >= 155;
    }

    function shadeHex(hex, factor = -0.18) {
        const { r, g, b } = hexToRgb(hex);
        const adjust = (ch) => {
            const v = factor >= 0 ? ch + (255 - ch) * factor : ch * (1 + factor);
            return Math.max(0, Math.min(255, Math.round(v)));
        };
        const toHex = (n) => n.toString(16).padStart(2, '0');
        return `#${toHex(adjust(r))}${toHex(adjust(g))}${toHex(adjust(b))}`;
    }

    function rgbaFromHex(hex, alpha = 1) {
        const { r, g, b } = hexToRgb(hex);
        return `rgba(${r}, ${g}, ${b}, ${Math.max(0.4, Math.min(1, Number(alpha) || 1))})`;
    }

    function hasPendingThemeChanges() {
        if (!draftTheme) return false;
        return (
            draftTheme.own_bg !== savedTheme.own_bg
            || draftTheme.own_text !== savedTheme.own_text
            || draftTheme.other_bg !== savedTheme.other_bg
            || draftTheme.other_text !== savedTheme.other_text
            || draftTheme.header_bg !== savedTheme.header_bg
            || Math.abs(draftTheme.bubble_alpha - savedTheme.bubble_alpha) > 0.001
        );
    }

    function syncThemeDraftActions() {
        if (themeApplyBar) themeApplyBar.hidden = !hasPendingThemeChanges();
    }

    function renderThemeVisual(t) {
        const theme = { ...DEFAULT_PERSONAL_THEME, ...(t || {}) };
        const alpha = Math.max(0.55, Math.min(1, Number(theme.bubble_alpha) || 1));
        const useCustom = Boolean(theme.is_custom || draftTheme);

        dialog.classList.toggle('has-personal-theme', useCustom);

        const ownText = theme.own_text || (isLightHex(theme.own_bg) ? '#1f2937' : '#ffffff');
        const otherText = theme.other_text || (isLightHex(theme.other_bg) ? '#1f2937' : '#ffffff');
        const headerLight = isLightHex(theme.header_bg);
        const headerText = headerLight ? '#1f2937' : '#ffffff';
        const headerSub = headerLight ? 'rgba(31, 41, 55, 0.78)' : 'rgba(255, 241, 242, 0.88)';

        const ownGrad = `linear-gradient(135deg, ${rgbaFromHex(theme.own_bg, alpha)} 0%, ${rgbaFromHex(shadeHex(theme.own_bg, -0.18), alpha)} 100%)`;
        const headerGrad = `linear-gradient(135deg, ${shadeHex(theme.header_bg, -0.18)} 0%, ${theme.header_bg} 60%, ${shadeHex(theme.header_bg, 0.14)} 100%)`;
        const otherBorder = isLightHex(theme.other_bg) ? 'rgba(148, 163, 184, 0.35)' : 'rgba(255, 255, 255, 0.18)';

        dialog.style.setProperty('--pchat-own-bg', ownGrad);
        dialog.style.setProperty('--pchat-own-text', ownText);
        dialog.style.setProperty('--pchat-other-bg', rgbaFromHex(theme.other_bg, alpha));
        dialog.style.setProperty('--pchat-other-text', otherText);
        dialog.style.setProperty('--pchat-other-border', otherBorder);
        dialog.style.setProperty('--pchat-header-bg', headerGrad);
        dialog.style.setProperty('--pchat-header-text', headerText);
        dialog.style.setProperty('--pchat-header-sub', headerSub);
        dialog.style.setProperty('--pchat-accent-bg', headerGrad);
        dialog.style.setProperty('--pchat-accent-solid', theme.header_bg);

        if (themeOwnBgInput && document.activeElement !== themeOwnBgInput) themeOwnBgInput.value = theme.own_bg;
        if (themeOwnTextInput && document.activeElement !== themeOwnTextInput) themeOwnTextInput.value = ownText;
        if (themeOwnAutoBtn) themeOwnAutoBtn.classList.toggle('is-active', !theme.own_text);

        if (themeOtherBgInput && document.activeElement !== themeOtherBgInput) themeOtherBgInput.value = theme.other_bg;
        if (themeOtherTextInput && document.activeElement !== themeOtherTextInput) themeOtherTextInput.value = otherText;
        if (themeOtherAutoBtn) themeOtherAutoBtn.classList.toggle('is-active', !theme.other_text);

        if (themeHeaderBgInput && document.activeElement !== themeHeaderBgInput) themeHeaderBgInput.value = theme.header_bg;
        if (themeAlphaInput && document.activeElement !== themeAlphaInput) themeAlphaInput.value = String(alpha);

        themePresetBtns.forEach((btn) => {
            const matches = btn.dataset.presetOwn === theme.own_bg
                && btn.dataset.presetOther === theme.other_bg
                && btn.dataset.presetHeader === theme.header_bg;
            btn.classList.toggle('is-active', matches);
        });
    }

    function ensureThemeDraft() {
        if (!draftTheme) {
            draftTheme = { ...savedTheme };
        }
        return draftTheme;
    }

    function discardThemeDraft() {
        draftTheme = null;
        renderThemeVisual(savedTheme);
        syncThemeDraftActions();
    }

    function applyPersonalTheme(t) {
        if (!t) return;
        savedTheme = {
            own_bg: t.own_bg || DEFAULT_PERSONAL_THEME.own_bg,
            own_text: t.own_text || null,
            other_bg: t.other_bg || DEFAULT_PERSONAL_THEME.other_bg,
            other_text: t.other_text || null,
            header_bg: t.header_bg || DEFAULT_PERSONAL_THEME.header_bg,
            bubble_alpha: typeof t.bubble_alpha === 'number' ? t.bubble_alpha : 1,
            is_custom: Boolean(t.is_custom),
        };
        if (hasPendingThemeChanges()) return;
        renderThemeVisual(savedTheme);
        syncThemeDraftActions();
    }

    themeBtn?.addEventListener('click', () => {
        if (!themePanel) return;
        const willOpen = themePanel.hidden;
        if (willOpen && wallpaperPanel && !wallpaperPanel.hidden) {
            discardWallpaperDraft();
            wallpaperPanel.hidden = true;
        }
        if (!willOpen) {
            discardThemeDraft();
        }
        themePanel.hidden = !willOpen;
    });

    themeCloseBtn?.addEventListener('click', () => {
        discardThemeDraft();
        if (themePanel) themePanel.hidden = true;
    });

    themePresetBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
            const d = ensureThemeDraft();
            d.own_bg = btn.dataset.presetOwn || DEFAULT_PERSONAL_THEME.own_bg;
            d.own_text = null;
            d.other_bg = btn.dataset.presetOther || DEFAULT_PERSONAL_THEME.other_bg;
            d.other_text = null;
            d.header_bg = btn.dataset.presetHeader || DEFAULT_PERSONAL_THEME.header_bg;
            d.bubble_alpha = Number(btn.dataset.presetAlpha || 1);
            renderThemeVisual(d);
            syncThemeDraftActions();
        });
    });

    themeOwnBgInput?.addEventListener('input', () => {
        const d = ensureThemeDraft();
        d.own_bg = themeOwnBgInput.value;
        renderThemeVisual(d);
        syncThemeDraftActions();
    });

    themeOwnTextInput?.addEventListener('input', () => {
        const d = ensureThemeDraft();
        d.own_text = themeOwnTextInput.value;
        renderThemeVisual(d);
        syncThemeDraftActions();
    });

    themeOwnAutoBtn?.addEventListener('click', () => {
        const d = ensureThemeDraft();
        d.own_text = null;
        renderThemeVisual(d);
        syncThemeDraftActions();
    });

    themeOtherBgInput?.addEventListener('input', () => {
        const d = ensureThemeDraft();
        d.other_bg = themeOtherBgInput.value;
        renderThemeVisual(d);
        syncThemeDraftActions();
    });

    themeOtherTextInput?.addEventListener('input', () => {
        const d = ensureThemeDraft();
        d.other_text = themeOtherTextInput.value;
        renderThemeVisual(d);
        syncThemeDraftActions();
    });

    themeOtherAutoBtn?.addEventListener('click', () => {
        const d = ensureThemeDraft();
        d.other_text = null;
        renderThemeVisual(d);
        syncThemeDraftActions();
    });

    themeHeaderBgInput?.addEventListener('input', () => {
        const d = ensureThemeDraft();
        d.header_bg = themeHeaderBgInput.value;
        renderThemeVisual(d);
        syncThemeDraftActions();
    });

    themeAlphaInput?.addEventListener('input', () => {
        const d = ensureThemeDraft();
        d.bubble_alpha = Number(themeAlphaInput.value);
        renderThemeVisual(d);
        syncThemeDraftActions();
    });

    themeCancelBtn?.addEventListener('click', () => {
        discardThemeDraft();
        setFeedback('Cambios de color descartados');
        setTimeout(() => setFeedback(''), 1600);
    });

    themeApplyBtn?.addEventListener('click', async () => {
        if (!draftTheme) return;
        const prevText = themeApplyBtn.textContent;
        themeApplyBtn.disabled = true;
        if (themeCancelBtn) themeCancelBtn.disabled = true;
        themeApplyBtn.textContent = 'Aplicando...';

        try {
            const res = await fetch('/private-chat/theme', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': getCsrf(),
                    'Accept': 'application/json',
                },
                body: JSON.stringify({
                    own_bg: draftTheme.own_bg,
                    own_text: draftTheme.own_text,
                    other_bg: draftTheme.other_bg,
                    other_text: draftTheme.other_text,
                    header_bg: draftTheme.header_bg,
                    bubble_alpha: draftTheme.bubble_alpha,
                }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                setFeedback(data.message || 'No se pudieron guardar los colores.', true);
                return;
            }
            discardThemeDraft();
            applyPersonalTheme(data.theme);
            setFeedback('Tus colores personales se guardaron 🎨');
            setTimeout(() => setFeedback(''), 2200);
        } catch (_) {
            setFeedback('Error de conexión al guardar tus colores.', true);
        } finally {
            themeApplyBtn.disabled = false;
            if (themeCancelBtn) themeCancelBtn.disabled = false;
            themeApplyBtn.textContent = prevText || '✔ Aplicar mis colores';
        }
    });

    themeResetBtn?.addEventListener('click', async () => {
        themeResetBtn.disabled = true;
        try {
            const res = await fetch('/private-chat/theme', {
                method: 'DELETE',
                headers: { 'X-CSRF-TOKEN': getCsrf(), 'Accept': 'application/json' },
            });
            const data = await res.json();
            if (res.ok && data.theme) {
                discardThemeDraft();
                applyPersonalTheme(data.theme);
                setFeedback('Colores originales restaurados');
                setTimeout(() => setFeedback(''), 1800);
            }
        } finally {
            themeResetBtn.disabled = false;
        }
    });

    function updateRoomHeader(data) {
        const peer = data.peer_presence || {};
        if (peerAvatar) peerAvatar.textContent = (data.role === 'admin') ? '🌹' : '👑';
        if (peerNameEl) peerNameEl.textContent = peer.display_name || (data.role === 'admin' ? 'Carla Lorena' : 'Administrador');
        if (myRoleChip) myRoleChip.textContent = data.role === 'admin' ? 'Admin' : 'Invitado';
        updatePeerPresenceUI(peer);
    }

    function showPairingView(errorMessage = '') {
        isPaired = false;
        stopRoomPolling();
        if (pairingView) pairingView.hidden = false;
        if (roomView) roomView.hidden = true;
        if (pairError) {
            pairError.textContent = errorMessage;
            pairError.hidden = !errorMessage;
        }
        setTimeout(() => pairPasswordInput?.focus(), 60);
    }

    function showRoomView() {
        isPaired = true;
        if (pairingView) pairingView.hidden = true;
        if (roomView) roomView.hidden = false;
        restoreDraft();
        updateSendMicButtons();
        loadInitialMessages();
        theaterCtrl?.loadSavedMusicTracks?.();
        startRoomPolling();
        flushOfflineOutbox();
    }

    let roomPollingActive = false;
    let sseSource = null;

    function startSseStream() {
        stopSseStream();
        if (typeof EventSource !== 'function' || !isPaired || !dialog.open || document.hidden) return;
        try {
            sseSource = new EventSource('/private-chat/stream');
            sseSource.addEventListener('sync', () => {
                syncIncrementalMessages();
                voiceCtrl?.triggerSignalSync?.();
                callsCtrl?.triggerSignalSync?.();
                gamesCtrl?.triggerGameSync?.();
            });
            sseSource.addEventListener('error', () => {
                // Si el hosting bloquea SSE, el polling adaptativo mantiene la sincronía sin cortes
                if (sseSource?.readyState === EventSource.CLOSED) {
                    stopSseStream();
                }
            });
        } catch (_) {
            stopSseStream();
        }
    }

    function stopSseStream() {
        if (sseSource) {
            try { sseSource.close(); } catch (_) {}
            sseSource = null;
        }
    }

    function scheduleNextRoomPoll() {
        if (!roomPollingActive) return;
        const hasLiveAudio = Boolean(theaterCtrl.isWatchPartyActive?.() || voiceCtrl?.isVoiceActive?.());
        const intervalMs = document.hidden
            ? (hasLiveAudio ? 2200 : 9000)
            : (hasLiveAudio ? 1150 : 2400);
        pollTimer = setTimeout(async () => {
            if (!roomPollingActive) return;
            await syncIncrementalMessages();
            scheduleNextRoomPoll();
        }, intervalMs);
    }

    function startRoomPolling() {
        stopRoomPolling();
        roomPollingActive = true;
        scheduleNextRoomPoll();
        startSseStream();
    }

    function stopRoomPolling() {
        roomPollingActive = false;
        stopSseStream();
        if (pollTimer) {
            clearTimeout(pollTimer);
            pollTimer = null;
        }
    }

    // ── Cola Offline para mensajes de texto sin señal ──
    function getOutbox() {
        try {
            const raw = localStorage.getItem(OUTBOX_KEY);
            return raw ? JSON.parse(raw) : [];
        } catch (_) { return []; }
    }

    function setOutbox(items) {
        try {
            if (!items || items.length === 0) localStorage.removeItem(OUTBOX_KEY);
            else localStorage.setItem(OUTBOX_KEY, JSON.stringify(items));
        } catch (_) {}
    }

    function queueOfflineTextMessage(body, replyToId = null) {
        const tempId = `offline-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const items = getOutbox();
        items.push({ tempId, body, replyToId });
        setOutbox(items);

        // Burbuja optimista inmediata con indicador 🕒
        if (messagesList) {
            const row = document.createElement('div');
            row.className = 'pchat-msg-row is-own is-pending-offline';
            row.dataset.offlineTempId = tempId;
            const b = document.createElement('div');
            b.className = 'pchat-msg-bubble';
            const p = document.createElement('p');
            p.className = 'pchat-msg-body';
            p.textContent = body;
            const f = document.createElement('div');
            f.className = 'pchat-msg-footer';
            f.innerHTML = '<span class="pchat-msg-meta"><span>🕒 Esperando red...</span></span>';
            b.appendChild(p);
            b.appendChild(f);
            row.appendChild(b);
            messagesList.appendChild(row);
            messagesList.scrollTop = messagesList.scrollHeight;
        }
    }

    let isFlushingOutbox = false;
    async function flushOfflineOutbox() {
        if (isFlushingOutbox || !isPaired || navigator.onLine === false) return;
        const items = getOutbox();
        if (!Array.isArray(items) || items.length === 0) return;

        isFlushingOutbox = true;
        const remaining = [];
        for (const item of items) {
            const fd = new FormData();
            fd.append('message_type', 'text');
            fd.append('body', item.body);
            if (item.replyToId) fd.append('reply_to_id', String(item.replyToId));
            try {
                const res = await fetch('/private-chat/messages', {
                    method: 'POST',
                    headers: { 'X-CSRF-TOKEN': getCsrf(), 'Accept': 'application/json' },
                    body: fd,
                });
                const data = await res.json();
                if (res.ok && data.success && data.message) {
                    messagesList?.querySelector(`[data-offline-temp-id="${item.tempId}"]`)?.remove();
                    upsertRenderedMessages([data.message], { scrollBottom: true });
                } else {
                    remaining.push(item);
                }
            } catch (_) {
                remaining.push(item);
            }
        }
        setOutbox(remaining);
        isFlushingOutbox = false;
    }

    window.addEventListener('online', () => {
        flushOfflineOutbox();
    });
    setInterval(flushOfflineOutbox, 5000);

    async function submitFormDataMessage(fd, { localAudioObjectUrl = null } = {}) {
        setFeedback('');
        if (sendBtn) sendBtn.disabled = true;
        try {
            let res = await fetch('/private-chat/messages', {
                method: 'POST',
                headers: {
                    'X-CSRF-TOKEN': getCsrf(),
                    'Accept': 'application/json',
                },
                body: fd,
            });
            if (res.status === 419) {
                await verifyPairingBeforeKicking();
                res = await fetch('/private-chat/messages', {
                    method: 'POST',
                    headers: {
                        'X-CSRF-TOKEN': getCsrf(),
                        'Accept': 'application/json',
                    },
                    body: fd,
                });
            }
            const data = await res.json();
            if (res.status === 401) {
                const stillPaired = await verifyPairingBeforeKicking();
                if (!stillPaired) showPairingView();
                return false;
            }
            if (!res.ok || !data.success) {
                const err = data?.errors ? Object.values(data.errors).flat()[0] : data.message;
                setFeedback(err || 'No se pudo enviar el mensaje.', true);
                return false;
            }
            if (localAudioObjectUrl && data.message?.id) {
                sentAudioObjectUrls.set(data.message.id, localAudioObjectUrl);
            }
            upsertRenderedMessages([data.message], { scrollBottom: true });
            setReplyMode(null);
            clearPendingMedia();
            saveDraft('');
            if (messageInput) messageInput.value = '';
            sendTypingHeartbeat(false, 'text');
            updateSendMicButtons();
            return true;
        } catch (err) {
            if (fd.get('message_type') === 'text' && fd.get('body')) {
                queueOfflineTextMessage(String(fd.get('body')), fd.get('reply_to_id') ? Number(fd.get('reply_to_id')) : null);
                setReplyMode(null);
                saveDraft('');
                if (messageInput) messageInput.value = '';
                updateSendMicButtons();
                setFeedback('Sin conexión: el mensaje se enviará solo al reconectar 🕒');
                setTimeout(() => setFeedback(''), 3000);
                return true;
            }
            setFeedback('Error de conexión al enviar.', true);
            return false;
        } finally {
            if (sendBtn) sendBtn.disabled = false;
        }
    }

    composerForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const text = (messageInput?.value || '').trim();

        if (editingMsg) {
            const fd = new FormData();
            if (editedAudioReplacement) {
                fd.append('media', editedAudioReplacement.file);
                fd.append('media_duration', String(editedAudioReplacement.durationSec));
            }
            fd.append('body', text);

            if (sendBtn) sendBtn.disabled = true;
            try {
                const res = await fetch(`/private-chat/messages/${editingMsg.id}`, {
                    method: 'POST',
                    headers: {
                        'X-CSRF-TOKEN': getCsrf(),
                        'Accept': 'application/json',
                    },
                    body: fd,
                });
                const data = await res.json();
                if (!res.ok || !data.success) {
                    setFeedback(data.message || 'No se pudo actualizar el mensaje.', true);
                    return;
                }
                if (editedAudioReplacement?.objectUrl && data.message?.id) {
                    sentAudioObjectUrls.set(data.message.id, editedAudioReplacement.objectUrl);
                }
                upsertRenderedMessages([data.message]);
                setEditMode(null);
            } catch (_) {
                setFeedback('Error al guardar edición.', true);
            } finally {
                if (sendBtn) sendBtn.disabled = false;
            }
            return;
        }

        if (pendingFile) {
            const fd = new FormData();
            fd.append('message_type', pendingFileCategory || 'image');
            fd.append('media', pendingFile);
            if (pendingViewOnce && (pendingFileCategory === 'image' || pendingFileCategory === 'video')) {
                fd.append('view_once', '1');
            }
            if (text) fd.append('body', text);
            if (replyingTo) fd.append('reply_to_id', String(replyingTo.id));
            await submitFormDataMessage(fd);
            return;
        }

        if (!text) return;
        const fd = new FormData();
        fd.append('message_type', 'text');
        fd.append('body', text);
        if (replyingTo) fd.append('reply_to_id', String(replyingTo.id));
        await submitFormDataMessage(fd);
    });

    messagesList?.addEventListener('scroll', () => {
        messagesList.querySelectorAll('.pchat-react-palette:not([hidden])').forEach((p) => { p.hidden = true; });
        messagesList.querySelectorAll('.pchat-msg-bubble.is-actions-open').forEach((b) => b.classList.remove('is-actions-open'));
        refreshScrollBottomButton();
    }, { passive: true });

    // Delegación de eventos dentro de los mensajes
    messagesList?.addEventListener('click', async (e) => {
        if (!e.target.closest('.pchat-react-picker-wrap')) {
            messagesList.querySelectorAll('.pchat-react-palette:not([hidden])').forEach((p) => { p.hidden = true; });
        }

        const menuToggle = e.target.closest('.pchat-msg-menu-toggle');
        if (menuToggle) {
            e.stopPropagation();
            const bubble = menuToggle.closest('.pchat-msg-bubble');
            const wasOpen = bubble?.classList.contains('is-actions-open');
            messagesList.querySelectorAll('.pchat-msg-bubble.is-actions-open').forEach((b) => b.classList.remove('is-actions-open'));
            if (bubble && !wasOpen) bubble.classList.add('is-actions-open');
            return;
        }
        if (!e.target.closest('.pchat-msg-actions')) {
            messagesList.querySelectorAll('.pchat-msg-bubble.is-actions-open').forEach((b) => b.classList.remove('is-actions-open'));
        }

        const replyBtn = e.target.closest('[data-pchat-reply]');
        if (replyBtn) {
            const row = replyBtn.closest('.pchat-msg-row');
            if (row?._msgData) setReplyMode(row._msgData);
            return;
        }

        const editBtn = e.target.closest('[data-pchat-edit]');
        if (editBtn) {
            const row = editBtn.closest('.pchat-msg-row');
            if (row?._msgData) setEditMode(row._msgData);
            return;
        }

        const pinBtn = e.target.closest('[data-pchat-pin]');
        if (pinBtn) {
            const id = pinBtn.dataset.pchatPin;
            pinBtn.disabled = true;
            try {
                const res = await fetch(`/private-chat/messages/${id}/pin`, {
                    method: 'POST',
                    headers: { 'X-CSRF-TOKEN': getCsrf(), 'Accept': 'application/json' },
                });
                const data = await res.json();
                if (res.ok && data.success) {
                    if (data.message) upsertRenderedMessages([data.message]);
                    renderPinnedBar(data.pinned_message || null);
                }
            } catch (_) {
            } finally {
                pinBtn.disabled = false;
            }
            return;
        }

        const forwardBtn = e.target.closest('[data-pchat-forward]');
        if (forwardBtn) {
            const id = forwardBtn.dataset.pchatForward;
            forwardBtn.disabled = true;
            try {
                const res = await fetch(`/private-chat/messages/${id}/forward`, {
                    method: 'POST',
                    headers: { 'X-CSRF-TOKEN': getCsrf(), 'Accept': 'application/json' },
                });
                const data = await res.json();
                if (res.ok && data.success) {
                    upsertRenderedMessages([data.message], { scrollBottom: true });
                    setFeedback('Mensaje reenviado ↪');
                    setTimeout(() => setFeedback(''), 1800);
                }
            } finally {
                forwardBtn.disabled = false;
            }
            return;
        }

        const reactBtn = e.target.closest('[data-pchat-react]');
        if (reactBtn) {
            const id = reactBtn.dataset.pchatReact;
            const emoji = reactBtn.dataset.pchatEmoji;
            const res = await fetch(`/private-chat/messages/${id}/react`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': getCsrf(),
                    'Accept': 'application/json',
                },
                body: JSON.stringify({ emoji }),
            });
            const data = await res.json();
            if (res.ok && data.success) upsertRenderedMessages([data.message]);
            return;
        }

        const delBtn = e.target.closest('[data-pchat-delete]');
        if (delBtn) {
            const id = delBtn.dataset.pchatDelete;
            delBtn.disabled = true;
            try {
                const res = await fetch(`/private-chat/messages/${id}`, {
                    method: 'DELETE',
                    headers: { 'X-CSRF-TOKEN': getCsrf(), 'Accept': 'application/json' },
                });
                const data = await res.json();
                if (res.ok && data.success) upsertRenderedMessages([data.message]);
            } finally {
                delBtn.disabled = false;
            }
        }
    });

    // Emparejamiento
    togglePwdBtn?.addEventListener('click', () => {
        if (!pairPasswordInput) return;
        pairPasswordInput.type = pairPasswordInput.type === 'password' ? 'text' : 'password';
    });

    pairForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (pairError) pairError.hidden = true;
        if (pairSubmitBtn) pairSubmitBtn.disabled = true;

        const role = roleAdminRadio?.checked ? 'admin' : 'guest';
        const displayName = (pairNameInput?.value || '').trim();
        const password = pairPasswordInput?.value || '';

        try {
            const res = await fetch('/private-chat/pair', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': getCsrf(),
                    'Accept': 'application/json',
                },
                body: JSON.stringify({
                    password,
                    role,
                    display_name: displayName || undefined,
                }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                if (pairError) {
                    pairError.textContent = data.message || 'Contraseña incorrecta.';
                    pairError.hidden = false;
                }
                return;
            }

            if (data.csrf_token) {
                csrfToken = data.csrf_token;
                const meta = document.querySelector('meta[name="csrf-token"]');
                if (meta) meta.setAttribute('content', data.csrf_token);
            }

            if (pairPasswordInput) pairPasswordInput.value = '';
            myRole = data.role || role;
            updateHeaderBadge(data);
            showRoomView();
        } catch (_) {
            if (pairError) {
                pairError.textContent = 'Error de conexión al intentar emparejar.';
                pairError.hidden = false;
            }
        } finally {
            if (pairSubmitBtn) pairSubmitBtn.disabled = false;
        }
    });

    unpairBtn?.addEventListener('click', () => {
        if (!isPaired) return;
        openExitConfirm('unpair');
    });

    async function performUnpair() {
        closeExitConfirm();
        discardWallpaperDraft();
        discardThemeDraft();
        voiceCtrl.cleanupOnClose();
        theaterCtrl.cleanupOnClose();
        saveDraft('');
        setOutbox([]);
        sentAudioObjectUrls.forEach((url) => {
            try { URL.revokeObjectURL(url); } catch (_) {}
        });
        sentAudioObjectUrls.clear();
        messagesMap.clear();
        if (messagesList) messagesList.innerHTML = '';
        if (messageInput) {
            messageInput.value = '';
            autoResizeMessageInput();
        }
        if (liveMsgAlert) liveMsgAlert.hidden = true;
        await fetch('/private-chat/unpair', {
            method: 'POST',
            headers: { 'X-CSRF-TOKEN': getCsrf(), 'Accept': 'application/json' },
        }).catch(() => {});
        isPaired = false;
        updateHeaderBadge({ paired: false, unread_count: 0 });
        showPairingView();
    }

    function closePickersInChat() {
        closeStickerPicker();
        closeMoreMenu();
        closeAttachMenu();
        const ep = document.getElementById('garden-emoji-picker');
        if (ep) ep.hidden = true;
    }

    const MAXIMIZE_SVG = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>';
    const RESTORE_SVG = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>';

    function syncMaximizeUI() {
        dialog.classList.toggle('is-maximized', isMaximized);
        if (maximizePairBtn) {
            maximizePairBtn.textContent = isMaximized ? '🗗' : '⛶';
            maximizePairBtn.title = isMaximized ? 'Restaurar tamaño' : 'Maximizar chat';
            maximizePairBtn.setAttribute('aria-label', isMaximized ? 'Restaurar tamaño del chat' : 'Maximizar chat');
            maximizePairBtn.setAttribute('aria-pressed', isMaximized ? 'true' : 'false');
        }
        if (maximizeRoomBtn) {
            maximizeRoomBtn.innerHTML = isMaximized ? RESTORE_SVG : MAXIMIZE_SVG;
            maximizeRoomBtn.title = isMaximized ? 'Restaurar tamaño' : 'Maximizar chat';
            maximizeRoomBtn.setAttribute('aria-label', isMaximized ? 'Restaurar tamaño del chat' : 'Maximizar chat');
            maximizeRoomBtn.setAttribute('aria-pressed', isMaximized ? 'true' : 'false');
        }
    }

    function toggleMaximize(forceState = null) {
        const wasNearBottom = messagesList
            ? (messagesList.scrollHeight - messagesList.scrollTop - messagesList.clientHeight) < 80
            : false;
        isMaximized = typeof forceState === 'boolean' ? forceState : !isMaximized;
        try { localStorage.setItem('garden_pchat_maximized', isMaximized ? '1' : '0'); } catch (_) {}
        closePickersInChat();
        syncMaximizeUI();
        if (wasNearBottom && messagesList) {
            requestAnimationFrame(() => {
                messagesList.scrollTop = messagesList.scrollHeight;
            });
        }
    }

    let programmaticCloseTimer = null;

    function forceCloseChatDialog() {
        allowProgrammaticClose = true;
        clearTimeout(programmaticCloseTimer);
        if (typeof dialog.close === 'function' && dialog.open) {
            dialog.close();
        } else {
            dialog.removeAttribute('open');
        }
        // El evento nativo 'close' se dispara asíncronamente en la siguiente tarea;
        // mantenemos la bandera activa brevemente hasta que ese evento termine.
        programmaticCloseTimer = setTimeout(() => {
            allowProgrammaticClose = false;
        }, 300);
    }

    function minimizeDialog() {
        closeExitConfirm();
        closePickersInChat();
        if (recorder.isRecording()) recorder.cancel();
        if (isPaired) sendTypingHeartbeat(false, 'text', false);
        isMinimized = true;
        forceCloseChatDialog();
        releaseChatHistoryGuard();
        syncUnreadBadgesUI(lastUnreadCount);
        updateMinimizedSubtitle();
        if (minimizedPill) minimizedPill.hidden = false;
        callsCtrl?.syncCallUI?.();
        scheduleBackgroundStatusPoll();
    }

    function closeDialog() {
        closeExitConfirm();
        isMinimized = false;
        if (minimizedPill) minimizedPill.hidden = true;
        discardWallpaperDraft();
        discardThemeDraft();
        closePickersInChat();
        stopRoomPolling();
        theaterCtrl.cleanupOnClose();
        voiceCtrl.cleanupOnClose();
        gamesCtrl?.cleanupOnClose?.();
        if (recorder.isRecording()) recorder.cancel();
        if (isPaired) sendTypingHeartbeat(false, 'text', false);
        forceCloseChatDialog();
        releaseChatHistoryGuard();
        callsCtrl?.syncCallUI?.();
        scheduleBackgroundStatusPoll();
    }

    async function openOrRestoreDialog({ maximize = null } = {}) {
        allowProgrammaticClose = false;
        clearTimeout(programmaticCloseTimer);
        closeExitConfirm();
        isMinimized = false;
        if (minimizedPill) minimizedPill.hidden = true;
        if (typeof maximize === 'boolean') {
            isMaximized = maximize;
            try { localStorage.setItem('garden_pchat_maximized', isMaximized ? '1' : '0'); } catch (_) {}
        }
        syncMaximizeUI();

        if (!dialog.open) {
            if (typeof dialog.showModal === 'function') dialog.showModal();
            else dialog.setAttribute('open', '');
        }
        pushChatHistoryGuard();
        callsCtrl?.syncCallUI?.();
        callsCtrl?.bringCallOverlayToFront?.();
        try {
            const res = await fetch('/private-chat/status', { headers: { 'Accept': 'application/json' } });
            if (res.ok) {
                const st = await res.json();
                isPaired = Boolean(st.paired);
                myRole = st.role || '';
                updateHeaderBadge(st);
            }
        } catch (_) {}

        if (isPaired) {
            showRoomView();
            syncPrivateChatPushStatus({ autoSync: true });
        } else {
            showPairingView();
        }
        callsCtrl?.bringCallOverlayToFront?.();
        syncMobileVisualViewport();
    }

    // ── Ajuste dinámico al teclado virtual móvil (sin ocultar input ni desbordar) ──
    let lastVvHeight = 0;
    let lastVvTop = 0;
    function syncMobileVisualViewport() {
        if (!dialog.open) return;
        const vv = window.visualViewport;
        if (!vv || window.innerWidth > 768) {
            lastVvHeight = 0;
            lastVvTop = 0;
            dialog.style.removeProperty('--pchat-vv-height');
            dialog.style.removeProperty('--pchat-vv-top');
            return;
        }
        const vvH = Math.max(260, Math.round(vv.height));
        const vvTop = Math.max(0, Math.round(vv.offsetTop || 0));
        if (Math.abs(vvH - lastVvHeight) >= 2 || Math.abs(vvTop - lastVvTop) >= 2) {
            lastVvHeight = vvH;
            lastVvTop = vvTop;
            dialog.style.setProperty('--pchat-vv-height', `${vvH}px`);
            dialog.style.setProperty('--pchat-vv-top', `${vvTop}px`);
        }

        if (document.activeElement === messageInput && messagesList) {
            requestAnimationFrame(() => {
                messagesList.scrollTop = messagesList.scrollHeight;
            });
        }
    }

    window.visualViewport?.addEventListener('resize', syncMobileVisualViewport);
    window.visualViewport?.addEventListener('scroll', syncMobileVisualViewport);
    window.addEventListener('resize', syncMobileVisualViewport);
    messageInput?.addEventListener('focus', () => {
        setTimeout(syncMobileVisualViewport, 120);
        setTimeout(syncMobileVisualViewport, 320);
    });

    // ── Notificaciones Push Web VAPID en el visor del celular (Ambos roles) ──
    function urlBase64ToUint8Array(base64String) {
        const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
        const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
        const rawData = atob(base64);
        const outputArray = new Uint8Array(rawData.length);
        for (let i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);
        return outputArray;
    }

    function updatePushButtonUI(subscribed) {
        if (!pushBtn) return;
        pushBtn.classList.toggle('is-subscribed', Boolean(subscribed));
        pushBtn.title = subscribed
            ? 'Notificaciones en el celular activas (clic para gestionar/probar)'
            : 'Activar notificaciones en el visor del celular';
        refreshPushPromptBanner(subscribed);
    }

    function refreshPushPromptBanner(subscribed) {
        if (!pushPromptBar) return;
        try {
            if (sessionStorage.getItem('pchat_push_prompt_dismissed') === '1') {
                pushPromptBar.hidden = true;
                return;
            }
        } catch (_) {}

        const isIOS = /iPad|iPhone|iPod/i.test(navigator.userAgent || '');
        const isStandalone = window.matchMedia?.('(display-mode: standalone)')?.matches || window.navigator.standalone === true;
        const supportsPush = 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;

        if (!supportsPush) {
            if (isIOS && !isStandalone) {
                if (pushPromptText) {
                    pushPromptText.textContent = '📲 En iPhone: toca Compartir (⬆) → "Agregar a pantalla de inicio" para recibir notificaciones y llamadas.';
                }
                if (pushPromptEnableBtn) pushPromptEnableBtn.hidden = true;
                pushPromptBar.hidden = false;
            } else {
                pushPromptBar.hidden = true;
            }
            return;
        }

        if (subscribed && Notification.permission === 'granted') {
            pushPromptBar.hidden = true;
            return;
        }

        if (Notification.permission === 'denied') {
            if (pushPromptText) {
                pushPromptText.textContent = '⛔ Notificaciones bloqueadas en este navegador. Habilítalas en el candado de la URL.';
            }
            if (pushPromptEnableBtn) pushPromptEnableBtn.hidden = true;
            pushPromptBar.hidden = false;
            return;
        }

        if (pushPromptText) {
            pushPromptText.textContent = '🔔 Activa las notificaciones para enterarte al instante cuando te escriban o llamen.';
        }
        if (pushPromptEnableBtn) pushPromptEnableBtn.hidden = false;
        pushPromptBar.hidden = false;
    }

    pushPromptDismissBtn?.addEventListener('click', () => {
        if (pushPromptBar) pushPromptBar.hidden = true;
        try { sessionStorage.setItem('pchat_push_prompt_dismissed', '1'); } catch (_) {}
    });

    pushPromptEnableBtn?.addEventListener('click', () => {
        pushBtn?.click();
    });

    async function syncPrivateChatPushStatus({ autoSync = false } = {}) {
        if (!pushBtn || !('serviceWorker' in navigator) || !('PushManager' in window)) return;
        try {
            const res = await fetch('/private-chat/push/config', { headers: { 'Accept': 'application/json' } });
            if (!res.ok) return;
            const cfg = await res.json();
            const reg = await navigator.serviceWorker.ready.catch(() => null);
            const sub = reg ? await reg.pushManager.getSubscription().catch(() => null) : null;
            const hasSub = Boolean(sub && cfg.subscribed_count > 0);
            updatePushButtonUI(hasSub);

            if (autoSync && Notification.permission === 'granted' && cfg.public_key && reg) {
                const activeSub = sub || await reg.pushManager.subscribe({
                    userVisibleOnly: true,
                    applicationServerKey: urlBase64ToUint8Array(cfg.public_key),
                }).catch(() => null);
                if (activeSub) {
                    await fetch('/private-chat/push/subscribe', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'X-CSRF-TOKEN': getCsrf(),
                            'Accept': 'application/json',
                        },
                        body: JSON.stringify(activeSub.toJSON()),
                    });
                    updatePushButtonUI(true);
                }
            }
        } catch (_) {}
    }

    pushBtn?.addEventListener('click', async () => {
        if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
            setFeedback('Tu navegador móvil actual no soporta notificaciones Push (usa Chrome en Android o iOS 16.4+ agregado a Pantalla de Inicio).', true);
            return;
        }
        try {
            const perm = Notification.permission === 'granted'
                ? 'granted'
                : await Notification.requestPermission();
            if (perm !== 'granted') {
                setFeedback('Debes permitir notificaciones en tu navegador para recibir avisos en el celular.', true);
                return;
            }

            const cfgRes = await fetch('/private-chat/push/config', { headers: { 'Accept': 'application/json' } });
            const cfg = await cfgRes.json();
            const reg = await navigator.serviceWorker.register('/sw.js');
            await navigator.serviceWorker.ready;

            let sub = await reg.pushManager.getSubscription();
            if (!sub && cfg.public_key) {
                sub = await reg.pushManager.subscribe({
                    userVisibleOnly: true,
                    applicationServerKey: urlBase64ToUint8Array(cfg.public_key),
                });
            }
            if (!sub) {
                setFeedback('No se pudo crear la suscripción Push en este dispositivo.', true);
                return;
            }

            await fetch('/private-chat/push/subscribe', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': getCsrf(),
                    'Accept': 'application/json',
                },
                body: JSON.stringify(sub.toJSON()),
            });
            updatePushButtonUI(true);
            await fetch('/private-chat/push/test', {
                method: 'POST',
                headers: { 'X-CSRF-TOKEN': getCsrf(), 'Accept': 'application/json' },
            });
            setFeedback('Notificaciones activadas en este dispositivo 🔔');
            setTimeout(() => setFeedback(''), 2500);
        } catch (_) {
            setFeedback('No se pudieron activar las notificaciones Push (verifica conexión HTTPS).', true);
        }
    });

    installPairBtn?.addEventListener('click', () => {
        window.dispatchEvent(new CustomEvent('carla-request-pwa-install'));
    });

    syncMaximizeUI();

    minimizePairBtn?.addEventListener('click', minimizeDialog);
    minimizeRoomBtn?.addEventListener('click', minimizeDialog);
    maximizePairBtn?.addEventListener('click', () => toggleMaximize());
    maximizeRoomBtn?.addEventListener('click', () => toggleMaximize());
    closePairBtn?.addEventListener('click', closeDialog);
    closeRoomBtn?.addEventListener('click', () => {
        if (isPaired) {
            openExitConfirm('close');
        } else {
            closeDialog();
        }
    });

    miniRestoreTrigger?.addEventListener('click', () => openOrRestoreDialog());
    miniExpandBtn?.addEventListener('click', () => openOrRestoreDialog({ maximize: true }));
    miniCloseBtn?.addEventListener('click', async () => {
        if (isPaired) {
            await openOrRestoreDialog();
            openExitConfirm('close');
        } else {
            closeDialog();
        }
    });

    // ── Protección universal contra salida accidental (✕, Atrás, Esc, Bloquear, Recargar) ──
    let hasHistoryGuard = false;
    let ignoringNextPopstate = false;
    let allowProgrammaticClose = false;
    let pendingExitAction = 'close'; // 'close' | 'unpair'

    function pushChatHistoryGuard() {
        if (hasHistoryGuard) return;
        try {
            const baseState = (window.history.state && typeof window.history.state === 'object')
                ? { ...window.history.state }
                : {};
            baseState.pchatGuard = true;
            baseState.pchatTs = Date.now();
            window.history.pushState(baseState, '', window.location.href);
            hasHistoryGuard = true;
        } catch (_) {}
    }

    function refreshChatHistoryGuardOnGesture() {
        if (dialog.open && !hasHistoryGuard) {
            pushChatHistoryGuard();
        }
    }

    dialog.addEventListener('pointerdown', refreshChatHistoryGuardOnGesture, { capture: true, passive: true });
    dialog.addEventListener('touchstart', refreshChatHistoryGuardOnGesture, { capture: true, passive: true });
    dialog.addEventListener('keydown', refreshChatHistoryGuardOnGesture, { capture: true, passive: true });

    function releaseChatHistoryGuard() {
        if (!hasHistoryGuard) return;
        hasHistoryGuard = false;
        ignoringNextPopstate = true;
        try {
            window.history.back();
        } catch (_) {
            ignoringNextPopstate = false;
        }
    }

    function closeExitConfirm() {
        pendingExitAction = 'close';
        if (exitConfirmOverlay) exitConfirmOverlay.hidden = true;
    }

    function openExitConfirm(mode = 'close') {
        if (!exitConfirmOverlay) {
            if (mode === 'unpair') performUnpair();
            else closeDialog();
            return;
        }
        pendingExitAction = mode;
        const hasLiveActivity = (voiceCallBarEl && !voiceCallBarEl.hidden)
            || (theaterDockEl && !theaterDockEl.hidden)
            || Boolean(callsCtrl?.isCallActive?.());

        if (mode === 'unpair') {
            if (exitConfirmTitle) exitConfirmTitle.textContent = '¿Bloquear y cerrar sesión?';
            if (exitConfirmDesc) {
                exitConfirmDesc.textContent = hasLiveActivity
                    ? 'Hay una llamada o transmisión activa. Si bloqueas el chat, se cerrará tu sesión y deberás ingresar la contraseña de nuevo.'
                    : 'Se cerrará tu sesión actual del chat y tendrás que ingresar la contraseña para volver a entrar.';
            }
            if (exitConfirmYesBtn) exitConfirmYesBtn.textContent = 'Sí, bloquear';
        } else {
            if (exitConfirmTitle) exitConfirmTitle.textContent = '¿Deseas salir del chat?';
            if (exitConfirmDesc) {
                exitConfirmDesc.textContent = hasLiveActivity
                    ? 'Hay una llamada o transmisión activa; si sales ahora, se detendrá.'
                    : 'Si sales ahora, se cerrará la ventana del chat privado.';
            }
            if (exitConfirmYesBtn) exitConfirmYesBtn.textContent = 'Sí, salir';
        }
        exitConfirmOverlay.hidden = false;
        exitConfirmNoBtn?.focus();
    }

    function closeTopSubpanelIfAny() {
        if (document.activeElement && dialog.contains(document.activeElement) && document.activeElement.matches('input, textarea')) {
            document.activeElement.blur();
            return true;
        }
        const stickerPop = document.getElementById('garden-sticker-picker');
        const emojiPop = document.getElementById('garden-emoji-picker');
        const reactPalette = document.getElementById('garden-reaction-palette');
        if ((stickerPop && !stickerPop.hidden) || (emojiPop && !emojiPop.hidden) || (reactPalette && !reactPalette.hidden)) {
            closePickersInChat();
            if (reactPalette) reactPalette.hidden = true;
            return true;
        }
        if ((moreMenu && !moreMenu.hidden) || (attachMenu && !attachMenu.hidden)) {
            closeMoreMenu();
            closeAttachMenu();
            return true;
        }
        const musicPanelEl = document.getElementById('pchat-music-panel');
        if (musicPanelEl && !musicPanelEl.hidden) {
            musicPanelEl.hidden = true;
            return true;
        }
        if (theaterPanelEl && !theaterPanelEl.hidden) {
            theaterPanelEl.hidden = true;
            return true;
        }
        if (wallpaperPanel && !wallpaperPanel.hidden) {
            discardWallpaperDraft();
            wallpaperPanel.hidden = true;
            return true;
        }
        if (themePanel && !themePanel.hidden) {
            discardThemeDraft();
            themePanel.hidden = true;
            return true;
        }
        if (editBanner && !editBanner.hidden) {
            clearEdit();
            return true;
        }
        if (replyBanner && !replyBanner.hidden) {
            clearReply();
            return true;
        }
        return false;
    }

    function handleMobileBackAttempt() {
        if (!dialog.open) return;
        pushChatHistoryGuard();

        // Si el diálogo de advertencia ya está visible, NO salir ni cerrarlo al pulsar Atrás;
        // solo permitir salir confirmando explícitamente con "Sí, salir" / "Sí, bloquear".
        if (exitConfirmOverlay && !exitConfirmOverlay.hidden) {
            exitConfirmYesBtn?.focus();
            return;
        }

        if (closeTopSubpanelIfAny()) return;

        if (isPaired && !roomView?.hidden) {
            openExitConfirm('close');
            return;
        }
        openExitConfirm('close');
    }

    exitConfirmNoBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        closeExitConfirm();
        pushChatHistoryGuard();
    });
    exitConfirmYesBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        if (pendingExitAction === 'unpair') {
            performUnpair();
        } else {
            closeDialog();
        }
    });
    exitConfirmOverlay?.addEventListener('click', (e) => {
        if (e.target === exitConfirmOverlay) {
            closeExitConfirm();
            pushChatHistoryGuard();
        }
    });

    // Evitar cierre por clic fuera del cuadro o por cierre/recarga de pestaña mientras está dentro del chat
    dialog.addEventListener('click', (e) => {
        if (e.target === dialog && isPaired && !roomView?.hidden) {
            e.preventDefault();
            openExitConfirm('close');
        }
    });

    window.addEventListener('beforeunload', (e) => {
        if (dialog.open && isPaired && !roomView?.hidden) {
            e.preventDefault();
            e.returnValue = '';
        }
    });

    dialog.addEventListener('cancel', (e) => {
        e.preventDefault();
        handleMobileBackAttempt();
    });

    dialog.addEventListener('close', () => {
        if (allowProgrammaticClose) {
            allowProgrammaticClose = false;
            clearTimeout(programmaticCloseTimer);
            return;
        }
        if (isPaired && !isMinimized && !roomView?.hidden) {
            try {
                if (typeof dialog.showModal === 'function') dialog.showModal();
                else dialog.setAttribute('open', '');
            } catch (_) {}
            pushChatHistoryGuard();
            callsCtrl?.bringCallOverlayToFront?.();
            openExitConfirm('close');
        }
    });

    window.addEventListener('popstate', () => {
        if (ignoringNextPopstate) {
            ignoringNextPopstate = false;
            return;
        }
        if (dialog.open) {
            hasHistoryGuard = false;
            handleMobileBackAttempt();
        }
    });

    openBtn.addEventListener('click', () => openOrRestoreDialog());

    // ── Búsqueda en historial, Pinned Bar y Privacidad Rápida ──
    let searchDebounce = null;
    searchBtn?.addEventListener('click', () => {
        if (!searchBar) return;
        searchBar.hidden = !searchBar.hidden;
        if (!searchBar.hidden) {
            searchInput?.focus();
        } else if (searchResultsEl) {
            searchResultsEl.hidden = true;
        }
    });

    searchCloseBtn?.addEventListener('click', () => {
        if (searchBar) searchBar.hidden = true;
        if (searchResultsEl) searchResultsEl.hidden = true;
    });

    searchInput?.addEventListener('input', () => {
        clearTimeout(searchDebounce);
        const q = (searchInput.value || '').trim();
        if (q.length < 2) {
            if (searchResultsEl) { searchResultsEl.hidden = true; searchResultsEl.innerHTML = ''; }
            return;
        }
        searchDebounce = setTimeout(async () => {
            try {
                const res = await fetch(`/private-chat/messages/search?q=${encodeURIComponent(q)}`, {
                    headers: { 'Accept': 'application/json' },
                });
                const data = await res.json();
                if (!res.ok || !data.success || !searchResultsEl) return;
                searchResultsEl.innerHTML = '';
                const list = Array.isArray(data.results) ? data.results : [];
                if (list.length === 0) {
                    searchResultsEl.innerHTML = '<div class="pchat-search-empty">Sin coincidencias</div>';
                    searchResultsEl.hidden = false;
                    return;
                }
                list.forEach((m) => {
                    const item = document.createElement('button');
                    item.type = 'button';
                    item.className = 'pchat-search-item';
                    item.innerHTML = `<strong></strong><small></small>`;
                    item.querySelector('strong').textContent = `${m.sender_name || 'Chat'} · ${m.time_label || ''}`;
                    item.querySelector('small').textContent = m.body || '';
                    item.addEventListener('click', () => {
                        const row = messagesList?.querySelector(`[data-msg-id="${m.id}"]`);
                        if (row) {
                            row.scrollIntoView({ behavior: 'smooth', block: 'center' });
                            row.classList.add('is-highlighted');
                            setTimeout(() => row.classList.remove('is-highlighted'), 1800);
                        } else {
                            setFeedback(`Encontrado (${m.date_label || ''}): "${(m.body || '').slice(0, 60)}"`);
                        }
                        searchResultsEl.hidden = true;
                    });
                    searchResultsEl.appendChild(item);
                });
                searchResultsEl.hidden = false;
            } catch (_) {}
        }, 280);
    });

    pinnedJumpBtn?.addEventListener('click', () => {
        if (!currentPinnedMsg) return;
        const row = messagesList?.querySelector(`[data-msg-id="${currentPinnedMsg.id}"]`);
        if (row) {
            row.scrollIntoView({ behavior: 'smooth', block: 'center' });
            row.classList.add('is-highlighted');
            setTimeout(() => row.classList.remove('is-highlighted'), 1800);
        }
    });

    pinnedUnpinBtn?.addEventListener('click', async () => {
        if (!currentPinnedMsg) return;
        try {
            const res = await fetch(`/private-chat/messages/${currentPinnedMsg.id}/pin`, {
                method: 'POST',
                headers: { 'X-CSRF-TOKEN': getCsrf(), 'Accept': 'application/json' },
            });
            const data = await res.json();
            if (res.ok && data.success) {
                if (data.message) upsertRenderedMessages([data.message]);
                renderPinnedBar(data.pinned_message || null);
            }
        } catch (_) {}
    });

    quickHideBtn?.addEventListener('click', () => {
        minimizeDialog();
    });
    document.addEventListener('keydown', (e) => {
        if (e.altKey && (e.key === 'h' || e.key === 'H') && dialog.open) {
            e.preventDefault();
            minimizeDialog();
        }
    });

    // Apertura directa desde acceso directo PWA o notificación Push (con respuesta rápida, llamada o música)
    window.addEventListener('carla-open-private-chat', async (ev) => {
        await openOrRestoreDialog();
        const quickReply = ev?.detail?.inlineReply;
        if (quickReply && isPaired && messageInput) {
            messageInput.value = quickReply;
            updateSendMicButtons();
            messageInput.focus();
        }
        const callUuid = ev?.detail?.incomingCallUuid;
        const callAction = ev?.detail?.callAction;
        if (callUuid && callAction === 'answer' && isPaired) {
            await callsCtrl?.acceptCallByUuid?.(callUuid);
        }
        if (ev?.detail?.syncMusic && isPaired) {
            theaterCtrl?.openMusicPlayer?.();
            theaterCtrl?.forceResyncFromServer?.();
        }
        if (ev?.detail?.openGame && isPaired) {
            gamesCtrl?.openGamesModal?.();
        }
    });

    function readDeepLinkParam(key) {
        const searchParams = new URLSearchParams(window.location.search);
        if (searchParams.has(key)) return searchParams.get(key);
        const hash = window.location.hash || '';
        const qIdx = hash.indexOf('?');
        if (qIdx !== -1) {
            const hashParams = new URLSearchParams(hash.slice(qIdx + 1));
            if (hashParams.has(key)) return hashParams.get(key);
        }
        return null;
    }

    const urlHasChatDeepLink = readDeepLinkParam('open_private_chat') === '1';
    if (urlHasChatDeepLink) {
        setTimeout(async () => {
            await openOrRestoreDialog();
            const qr = readDeepLinkParam('quick_reply');
            if (qr && isPaired && messageInput) {
                messageInput.value = qr;
                updateSendMicButtons();
            }
            const incomingCallUuid = readDeepLinkParam('incoming_call');
            const callAction = readDeepLinkParam('call_action');
            if (incomingCallUuid && isPaired) {
                if (callAction === 'answer') {
                    await callsCtrl?.acceptCallByUuid?.(incomingCallUuid);
                } else {
                    callsCtrl?.triggerSignalSync?.();
                }
            }
            if (readDeepLinkParam('sync_music') === '1' && isPaired) {
                theaterCtrl?.openMusicPlayer?.();
                theaterCtrl?.forceResyncFromServer?.();
            }
            if (readDeepLinkParam('open_game') === '1' && isPaired) {
                gamesCtrl?.openGamesModal?.();
            }
        }, 320);
    }

    // Polling + SSE ligero en segundo plano cuando está emparejado para alertas instantáneas y llamadas entrantes
    let isBgStatusInFlight = false;
    let didInitialCookieProbe = false;
    async function refreshBackgroundChatStatus() {
        if (dialog.open || isBgStatusInFlight) return;
        const inicioVisible = !openBtn.closest('.screen')?.hidden;
        if (!inicioVisible && !isMinimized && !isPaired && didInitialCookieProbe) return;
        didInitialCookieProbe = true;
        isBgStatusInFlight = true;
        try {
            const res = await fetch('/private-chat/status?chat_focused=0', { headers: { 'Accept': 'application/json' } });
            if (res.ok) {
                const st = await res.json();
                if (st.csrf_token) syncCsrfToken(st.csrf_token);
                isPaired = Boolean(st.paired);
                updateHeaderBadge(st);
                if (isPaired) {
                    startBackgroundSse();
                } else {
                    stopBackgroundSse();
                }
            }
        } catch (_) {
        } finally {
            isBgStatusInFlight = false;
        }
    }

    function startBackgroundSse() {
        if (bgSseSource || dialog.open || !isPaired || document.hidden || typeof EventSource !== 'function') return;
        try {
            bgSseSource = new EventSource('/private-chat/stream');
            bgSseSource.addEventListener('sync', () => {
                refreshBackgroundChatStatus();
                callsCtrl?.triggerSignalSync?.();
            });
            bgSseSource.addEventListener('error', () => {
                if (bgSseSource?.readyState === EventSource.CLOSED) {
                    stopBackgroundSse();
                }
            });
        } catch (_) {
            stopBackgroundSse();
        }
    }

    function stopBackgroundSse() {
        if (bgSseSource) {
            try { bgSseSource.close(); } catch (_) {}
            bgSseSource = null;
        }
    }

    function scheduleBackgroundStatusPoll() {
        if (bgStatusTimer) clearTimeout(bgStatusTimer);
        if (dialog.open) {
            stopBackgroundSse();
            return;
        }
        if (document.hidden) {
            stopBackgroundSse();
        } else if (isPaired) {
            startBackgroundSse();
        }
        const delayMs = document.hidden
            ? 10000
            : (isPaired ? 4200 : 12000);
        bgStatusTimer = setTimeout(async () => {
            await refreshBackgroundChatStatus();
            scheduleBackgroundStatusPoll();
        }, delayMs);
    }

    function sendFocusLostKeepalive() {
        if (!isPaired) return;
        try {
            fetch('/private-chat/typing', {
                method: 'POST',
                keepalive: true,
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': getCsrf(),
                    'Accept': 'application/json',
                },
                body: JSON.stringify({ is_typing: false, mode: 'text', chat_focused: false }),
            }).catch(() => {});
        } catch (_) {}
    }

    window.addEventListener('pagehide', () => {
        if (dialog.open && isPaired) sendFocusLostKeepalive();
    });

    window.addEventListener('carla-chat-replied', () => {
        syncUnreadBadgesUI(0);
        if (dialog.open && isPaired) {
            syncIncrementalMessages();
        } else {
            refreshBackgroundChatStatus();
        }
    });

    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            if (dialog.open && isPaired) sendFocusLostKeepalive();
            stopSseStream();
            stopBackgroundSse();
        } else if (!dialog.open) {
            refreshBackgroundChatStatus();
            scheduleBackgroundStatusPoll();
        } else if (dialog.open && isPaired) {
            startSseStream();
            sendTypingHeartbeat(false, 'text', true);
            syncIncrementalMessages();
            voiceCtrl?.triggerSignalSync?.();
            if (theaterCtrl?.isWatchPartyActive?.()) {
                theaterCtrl.forceResyncFromServer?.();
            }
        }
    });

    refreshBackgroundChatStatus();
    scheduleBackgroundStatusPoll();
}
