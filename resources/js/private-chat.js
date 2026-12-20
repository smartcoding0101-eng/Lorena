// ═══════════════════════════════════════════════════════════════════════════
//  CHAT PRIVADO 1-A-1 ESTILO WHATSAPP · ADMIN & INVITADO (EMPAREJAMIENTO)
//  Historial persistente, edición (incl. audio), reenvío, borrado,
//  stickers open-source, notas de voz, multimedia estricto y "escribiendo..."
// ═══════════════════════════════════════════════════════════════════════════

import { openStickerPicker, closeStickerPicker, positionReactionPalette } from './stickers-catalog.js';
import { createVoiceRecorderController, buildWhatsAppAudioBubble, formatAudioSeconds } from './voice-recorder.js';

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
    const closePairBtn = document.getElementById('pchat-close-pair-btn');

    // Vista sala de chat
    const roomView = document.getElementById('pchat-room-view');
    const peerAvatar = document.getElementById('pchat-peer-avatar');
    const peerNameEl = document.getElementById('pchat-peer-name');
    const peerStatusEl = document.getElementById('pchat-peer-status');
    const myRoleChip = document.getElementById('pchat-my-role-chip');
    const wallpaperBtn = document.getElementById('pchat-wallpaper-btn');
    const wallpaperPanel = document.getElementById('pchat-wallpaper-panel');
    const wallpaperCloseBtn = document.getElementById('pchat-wallpaper-close');
    const wallpaperInput = document.getElementById('pchat-wallpaper-input');
    const wallpaperDimInput = document.getElementById('pchat-wallpaper-dim');
    const wallpaperClearBtn = document.getElementById('pchat-wallpaper-clear');
    const wallpaperBlurEl = document.getElementById('pchat-wallpaper-blur');
    const wallpaperBgEl = document.getElementById('pchat-wallpaper-bg');
    const wallpaperScrimEl = document.getElementById('pchat-wallpaper-scrim');
    const wallpaperFitBtns = document.querySelectorAll('[data-wp-fit]');
    const unpairBtn = document.getElementById('pchat-unpair-btn');
    const closeRoomBtn = document.getElementById('pchat-close-room-btn');
    const historyBar = document.getElementById('pchat-history-bar');
    const loadOlderBtn = document.getElementById('pchat-load-older-btn');
    const messagesList = document.getElementById('pchat-messages-list');

    // Composer
    const composerForm = document.getElementById('pchat-composer-form');
    const messageInput = document.getElementById('pchat-message-input');
    const mediaInput = document.getElementById('pchat-media-input');
    const stickerBtn = document.getElementById('btn-pchat-sticker');
    const voiceBtn = document.getElementById('btn-pchat-voice');
    const sendBtn = document.getElementById('btn-pchat-send');
    const feedbackEl = document.getElementById('pchat-feedback');

    // Preview multimedia pendiente
    const mediaPreviewBar = document.getElementById('pchat-media-preview-bar');
    const mediaPreviewThumb = document.getElementById('pchat-media-preview-thumb');
    const mediaPreviewName = document.getElementById('pchat-media-preview-name');
    const mediaPreviewCancel = document.getElementById('pchat-media-preview-cancel');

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

    let csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
    let isPaired = openBtn.dataset.paired === '1';
    let myRole = openBtn.dataset.role || '';
    let messagesMap = new Map();
    let lastMessageId = 0;
    let firstMessageId = 0;
    let pollTimer = null;
    let bgStatusTimer = null;
    let typingStopTimeout = null;
    let lastTypingPingAt = 0;

    let pendingFile = null;
    let pendingFileCategory = null; // 'image' | 'video' | 'audio'
    let replyingTo = null;
    let editingMsg = null;
    let editedAudioReplacement = null; // { file, durationSec }
    let isRerecordingForEdit = false;

    function getCsrf() {
        return document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || csrfToken;
    }

    function setFeedback(msg = '', isError = false) {
        if (!feedbackEl) return;
        feedbackEl.textContent = msg;
        feedbackEl.hidden = !msg;
        feedbackEl.classList.toggle('is-error', isError);
    }

    function updateHeaderBadge(statusData) {
        const unread = Number(statusData?.unread_count || 0);
        const online = Boolean(statusData?.peer_presence?.is_online || statusData?.peer_presence?.is_typing);
        if (headerUnread) {
            headerUnread.textContent = String(unread);
            headerUnread.hidden = unread <= 0;
        }
        if (headerDot) {
            headerDot.classList.toggle('is-online', online);
            headerDot.classList.toggle('is-paired', Boolean(statusData?.paired));
        }
        if (statusData?.auto_admin_hint && roleAdminRadio && !isPaired) {
            roleAdminRadio.checked = true;
        }
    }

    function updatePeerPresenceUI(presence) {
        if (!presence || !peerStatusEl) return;
        peerStatusEl.textContent = presence.label || 'Desconectado';
        peerStatusEl.classList.toggle('is-online', Boolean(presence.is_online));
        peerStatusEl.classList.toggle('is-typing', Boolean(presence.is_typing));
    }

    function updateSendMicButtons() {
        const hasText = Boolean(messageInput?.value?.trim());
        const hasPending = Boolean(pendingFile || editingMsg);
        if (voiceBtn) voiceBtn.hidden = hasText || hasPending;
        if (sendBtn) sendBtn.hidden = !(hasText || hasPending);
    }

    messageInput?.addEventListener('input', () => {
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

    async function sendTypingHeartbeat(isTyping, mode = 'text') {
        if (!isPaired) return;
        try {
            const res = await fetch('/private-chat/typing', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': getCsrf(),
                    'Accept': 'application/json',
                },
                body: JSON.stringify({ is_typing: Boolean(isTyping), mode }),
            });
            if (res.ok) {
                const data = await res.json();
                if (data.peer_presence) updatePeerPresenceUI(data.peer_presence);
            if (data.wallpaper) applyWallpaper(data.wallpaper);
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
            editedAudioReplacement = { file: result.file, durationSec: result.durationSec };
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

        await submitFormDataMessage(fd);
    });

    // Stickers Open Source
    stickerBtn?.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        openStickerPicker({
            triggerBtn: stickerBtn,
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
        if (mediaInput) mediaInput.value = '';
        if (mediaPreviewBar) mediaPreviewBar.hidden = true;
        if (mediaPreviewThumb) mediaPreviewThumb.innerHTML = '';
        updateSendMicButtons();
    }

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

        // Cabecera + botones contextuales
        const head = document.createElement('div');
        head.className = 'pchat-msg-head';

        const senderLabel = document.createElement('span');
        senderLabel.className = 'pchat-msg-sender';
        senderLabel.textContent = msg.sender_name || (msg.sender_role === 'admin' ? 'Administrador' : 'Carla Lorena');

        const actions = document.createElement('div');
        actions.className = 'pchat-msg-actions';

        const btnReply = document.createElement('button');
        btnReply.type = 'button';
        btnReply.className = 'pchat-act-btn';
        btnReply.dataset.pchatReply = String(msg.id);
        btnReply.title = 'Responder';
        btnReply.textContent = '↩';
        actions.appendChild(btnReply);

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
        if (msg.message_type === 'sticker' && msg.sticker_url) {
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
        } else if (msg.message_type === 'audio' && msg.media_url) {
            const player = buildWhatsAppAudioBubble({
                src: msg.media_url,
                durationSec: msg.media_duration || 0,
                variant: msg.is_own ? 'own' : 'other',
            });
            bubble.appendChild(player);
        }

        if (msg.body) {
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

    function upsertRenderedMessages(items, { prepend = false, scrollBottom = false } = {}) {
        if (!messagesList || !Array.isArray(items) || items.length === 0) return;

        const emptyEl = messagesList.querySelector('.pchat-empty-state');
        if (emptyEl) emptyEl.remove();

        const wasNearBottom = (messagesList.scrollHeight - messagesList.scrollTop - messagesList.clientHeight) < 80;

        items.forEach((msg) => {
            const existingRow = messagesList.querySelector(`.pchat-msg-row[data-msg-id="${msg.id}"]`);
            const newRow = buildMessageRow(msg);
            messagesMap.set(msg.id, msg);

            if (msg.id > lastMessageId) lastMessageId = msg.id;
            if (firstMessageId === 0 || msg.id < firstMessageId) firstMessageId = msg.id;

            if (existingRow) {
                existingRow.replaceWith(newRow);
            } else if (prepend) {
                messagesList.prepend(newRow);
            } else {
                messagesList.appendChild(newRow);
            }
        });

        if (scrollBottom || (!prepend && wasNearBottom)) {
            messagesList.scrollTop = messagesList.scrollHeight;
        }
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
        messagesList.innerHTML = '<p class="pchat-loading">Cargando historial privado...</p>';
        messagesMap.clear();
        lastMessageId = 0;
        firstMessageId = 0;

        try {
            const res = await fetch('/private-chat/messages?mark_read=1', { headers: { 'Accept': 'application/json' } });
            if (res.status === 401) {
                showPairingView();
                return;
            }
            const data = await res.json();
            if (!res.ok || !data.success) return;

            messagesList.innerHTML = '';
            myRole = data.role || myRole;
            updateRoomHeader(data);
            if (data.wallpaper) applyWallpaper(data.wallpaper);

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

    async function syncIncrementalMessages() {
        if (!isPaired || !dialog.open) return;
        try {
            const url = `/private-chat/messages?after_id=${lastMessageId}&mark_read=1`;
            const res = await fetch(url, { headers: { 'Accept': 'application/json' } });
            if (res.status === 401) {
                showPairingView('La sesión o contraseña cambió. Vuelve a emparejar.');
                return;
            }
            const data = await res.json();
            if (!res.ok || !data.success) return;

            if (data.peer_presence) updatePeerPresenceUI(data.peer_presence);
            if (data.wallpaper) applyWallpaper(data.wallpaper);
            if (Array.isArray(data.updates) && data.updates.length > 0) {
                upsertRenderedMessages(data.updates);
            }
            if (Array.isArray(data.messages) && data.messages.length > 0) {
                upsertRenderedMessages(data.messages, { scrollBottom: true });
            }
        } catch (_) {}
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

    function applyWallpaper(wp) {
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

    wallpaperFitBtns.forEach((btn) => {
        btn.addEventListener('click', async () => {
            const fit = btn.dataset.wpFit === 'cover' ? 'cover' : 'contain';
            wallpaperFitBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.wpFit === fit));
            if (wallpaperBgEl) wallpaperBgEl.classList.toggle('is-cover', fit === 'cover');
            if (wallpaperBlurEl && wallpaperBgEl?.classList.contains('has-custom-wallpaper')) {
                wallpaperBlurEl.classList.toggle('is-visible', fit !== 'cover');
            }
            try {
                const res = await fetch('/private-chat/wallpaper', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRF-TOKEN': getCsrf(),
                        'Accept': 'application/json',
                    },
                    body: JSON.stringify({ fit }),
                });
                const data = await res.json();
                if (res.ok && data.wallpaper) applyWallpaper(data.wallpaper);
            } catch (_) {}
        });
    });

    wallpaperBtn?.addEventListener('click', () => {
        if (!wallpaperPanel) return;
        wallpaperPanel.hidden = !wallpaperPanel.hidden;
    });

    wallpaperCloseBtn?.addEventListener('click', () => {
        if (wallpaperPanel) wallpaperPanel.hidden = true;
    });

    wallpaperInput?.addEventListener('change', async () => {
        const file = wallpaperInput.files?.[0];
        if (!file) return;

        const mime = (file.type || '').toLowerCase();
        if (!mime.startsWith('image/') || mime.includes('svg')) {
            setFeedback('Selecciona una imagen válida (JPG, PNG, WEBP o GIF) para el fondo.', true);
            wallpaperInput.value = '';
            return;
        }

        const fd = new FormData();
        fd.append('wallpaper', file);
        if (wallpaperDimInput) fd.append('dim', wallpaperDimInput.value);

        try {
            const res = await fetch('/private-chat/wallpaper', {
                method: 'POST',
                headers: { 'X-CSRF-TOKEN': getCsrf(), 'Accept': 'application/json' },
                body: fd,
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                setFeedback(data.message || 'No se pudo subir la imagen de fondo.', true);
                return;
            }
            applyWallpaper(data.wallpaper);
            setFeedback('Fondo del chat actualizado 🖼️');
            setTimeout(() => setFeedback(''), 2000);
        } catch (_) {
            setFeedback('Error de conexión al guardar fondo.', true);
        } finally {
            wallpaperInput.value = '';
        }
    });

    let dimDebounce = null;
    wallpaperDimInput?.addEventListener('input', () => {
        if (wallpaperScrimEl && wallpaperBgEl?.classList.contains('has-custom-wallpaper')) {
            wallpaperScrimEl.style.opacity = wallpaperDimInput.value;
        }
        clearTimeout(dimDebounce);
        dimDebounce = setTimeout(async () => {
            try {
                const res = await fetch('/private-chat/wallpaper', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRF-TOKEN': getCsrf(),
                        'Accept': 'application/json',
                    },
                    body: JSON.stringify({ dim: Number(wallpaperDimInput.value) }),
                });
                const data = await res.json();
                if (res.ok && data.wallpaper) applyWallpaper(data.wallpaper);
            } catch (_) {}
        }, 350);
    });

    wallpaperClearBtn?.addEventListener('click', async () => {
        wallpaperClearBtn.disabled = true;
        try {
            const res = await fetch('/private-chat/wallpaper', {
                method: 'DELETE',
                headers: { 'X-CSRF-TOKEN': getCsrf(), 'Accept': 'application/json' },
            });
            const data = await res.json();
            if (res.ok && data.wallpaper) {
                applyWallpaper(data.wallpaper);
                setFeedback('Fondo restaurado');
                setTimeout(() => setFeedback(''), 1800);
            }
        } finally {
            wallpaperClearBtn.disabled = false;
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
        updateSendMicButtons();
        loadInitialMessages();
        startRoomPolling();
    }

    function startRoomPolling() {
        stopRoomPolling();
        pollTimer = setInterval(syncIncrementalMessages, 2200);
    }

    function stopRoomPolling() {
        if (pollTimer) {
            clearInterval(pollTimer);
            pollTimer = null;
        }
    }

    async function submitFormDataMessage(fd) {
        setFeedback('');
        if (sendBtn) sendBtn.disabled = true;
        try {
            const res = await fetch('/private-chat/messages', {
                method: 'POST',
                headers: {
                    'X-CSRF-TOKEN': getCsrf(),
                    'Accept': 'application/json',
                },
                body: fd,
            });
            const data = await res.json();
            if (res.status === 401) {
                showPairingView();
                return false;
            }
            if (!res.ok || !data.success) {
                const err = data?.errors ? Object.values(data.errors).flat()[0] : data.message;
                setFeedback(err || 'No se pudo enviar el mensaje.', true);
                return false;
            }
            upsertRenderedMessages([data.message], { scrollBottom: true });
            setReplyMode(null);
            clearPendingMedia();
            if (messageInput) messageInput.value = '';
            sendTypingHeartbeat(false, 'text');
            updateSendMicButtons();
            return true;
        } catch (err) {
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
    }, { passive: true });

    // Delegación de eventos dentro de los mensajes
    messagesList?.addEventListener('click', async (e) => {
        if (!e.target.closest('.pchat-react-picker-wrap')) {
            messagesList.querySelectorAll('.pchat-react-palette:not([hidden])').forEach((p) => { p.hidden = true; });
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

    unpairBtn?.addEventListener('click', async () => {
        await fetch('/private-chat/unpair', {
            method: 'POST',
            headers: { 'X-CSRF-TOKEN': getCsrf(), 'Accept': 'application/json' },
        }).catch(() => {});
        isPaired = false;
        updateHeaderBadge({ paired: false, unread_count: 0 });
        showPairingView();
    });

    function closeDialog() {
        closeStickerPicker();
        stopRoomPolling();
        if (recorder.isRecording()) recorder.cancel();
        if (isPaired) sendTypingHeartbeat(false, 'text');
        if (typeof dialog.close === 'function') dialog.close();
        else dialog.removeAttribute('open');
    }

    closePairBtn?.addEventListener('click', closeDialog);
    closeRoomBtn?.addEventListener('click', closeDialog);

    openBtn.addEventListener('click', async () => {
        if (!dialog.open) {
            if (typeof dialog.showModal === 'function') dialog.showModal();
            else dialog.setAttribute('open', '');
        }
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
        } else {
            showPairingView();
        }
    });

    // Polling suave de fondo para mostrar badge de no leídos e indicador en línea junto a Estados
    bgStatusTimer = setInterval(async () => {
        if (dialog.open) return;
        const inicioVisible = !openBtn.closest('.screen')?.hidden;
        if (!inicioVisible) return;
        try {
            const res = await fetch('/private-chat/status', { headers: { 'Accept': 'application/json' } });
            if (res.ok) {
                const st = await res.json();
                isPaired = Boolean(st.paired);
                updateHeaderBadge(st);
            }
        } catch (_) {}
    }, 12000);
}
