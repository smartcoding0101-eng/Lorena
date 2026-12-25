// ═══════════════════════════════════════════════════════════════════════════
//  LLAMADAS REALES ESTILO WHATSAPP (VOZ & VIDEOLLAMADA WEBRTC 1-A-1)
//  Timbrado entrante/saliente global, Contestar/Rechazar, PiP, Cambio Cámara
// ═══════════════════════════════════════════════════════════════════════════

function tuneVoiceSdp(sdp) {
    if (!sdp || typeof sdp !== 'string') return sdp;
    try {
        const lines = sdp.split('\r\n');
        const opusLine = lines.find((l) => /^a=rtpmap:\d+\s+opus\/48000/i.test(l));
        if (!opusLine) return sdp;
        const ptMatch = opusLine.match(/^a=rtpmap:(\d+)\s+opus/i);
        if (!ptMatch) return sdp;
        const pt = ptMatch[1];
        const prefix = `a=fmtp:${pt} `;
        return lines.map((line) => {
            if (!line.startsWith(prefix)) return line;
            const rawParams = line.slice(prefix.length).split(';').filter(Boolean);
            const map = new Map();
            rawParams.forEach((kv) => {
                const eq = kv.indexOf('=');
                if (eq > 0) map.set(kv.slice(0, eq).trim(), kv.slice(eq + 1).trim());
            });
            map.set('usedtx', '0');
            map.set('useinbandfec', '1');
            map.set('cbr', '1');
            map.set('maxplaybackrate', '48000');
            map.set('sprop-maxcapturerate', '48000');
            map.set('maxaveragebitrate', '80000');
            return prefix + Array.from(map.entries()).map(([k, v]) => `${k}=${v}`).join(';');
        }).join('\r\n');
    } catch (_) {
        return sdp;
    }
}

export function createPrivateChatCallsController({
    getCsrf,
    onSyncCsrf,
    getMyRole,
    getPeerName,
    setFeedback,
    onCallHistoryNeedsRefresh,
    onBeforeStartMedia,
}) {
    const headerAudioCallBtn = document.getElementById('pchat-call-audio-btn');
    const headerVideoCallBtn = document.getElementById('pchat-call-video-btn');

    // Overlay global de llamada entrante (visible fuera y dentro del chat)
    const incomingOverlay = document.getElementById('pchat-incoming-call-overlay');
    const incomingAvatar = document.getElementById('pchat-incall-avatar');
    const incomingTitle = document.getElementById('pchat-incall-title');
    const incomingSubtitle = document.getElementById('pchat-incall-subtitle');
    const incomingAcceptBtn = document.getElementById('pchat-incall-accept-btn');
    const incomingRejectBtn = document.getElementById('pchat-incall-reject-btn');

    // Overlay / ventana de llamada activa (saliente o conectada)
    const activeOverlay = document.getElementById('pchat-active-call-overlay');
    const activePeerName = document.getElementById('pchat-acall-peer-name');
    const activeStatusEl = document.getElementById('pchat-acall-status');
    const activeTimerEl = document.getElementById('pchat-acall-timer');
    const activeVoiceStage = document.getElementById('pchat-acall-voice-stage');
    const activeAvatarEl = document.getElementById('pchat-acall-avatar');
    const activeRemoteVideo = document.getElementById('pchat-acall-remote-video');
    const activeLocalVideo = document.getElementById('pchat-acall-local-video');
    const activeRemoteAudio = document.getElementById('pchat-acall-remote-audio');

    const btnMinimize = document.getElementById('pchat-acall-minimize-btn');
    const btnPip = document.getElementById('pchat-acall-pip-btn');
    const btnMute = document.getElementById('pchat-acall-mute-btn');
    const btnSpeaker = document.getElementById('pchat-acall-speaker-btn');
    const btnCamera = document.getElementById('pchat-acall-camera-btn');
    const btnFlipCam = document.getElementById('pchat-acall-flip-btn');
    const volSlider = document.getElementById('pchat-acall-volume');
    const btnHangup = document.getElementById('pchat-acall-hangup-btn');

    // Barra compacta dentro del modal del chat cuando la llamada está minimizada
    const chatDialogEl = document.getElementById('private-chat-dialog');
    const roomCallBanner = document.getElementById('pchat-room-call-banner');
    const roomCallRestoreBtn = document.getElementById('pchat-rcall-restore-btn');
    const roomCallLabelEl = document.getElementById('pchat-rcall-label');
    const roomCallTimerEl = document.getElementById('pchat-rcall-timer');
    const roomCallMuteBtn = document.getElementById('pchat-rcall-mute-btn');
    const roomCallSpeakerBtn = document.getElementById('pchat-rcall-speaker-btn');
    const roomCallHangupBtn = document.getElementById('pchat-rcall-hangup-btn');

    // Píldora flotante minimizada de llamada activa (cuando el chat está cerrado/minimizado)
    const miniPill = document.getElementById('pchat-call-mini-pill');
    const miniRestoreBtn = document.getElementById('pchat-call-mini-restore');
    const miniLabelEl = document.getElementById('pchat-call-mini-label');
    const miniTimerEl = document.getElementById('pchat-call-mini-timer');
    const miniMuteBtn = document.getElementById('pchat-call-mini-mute');
    const miniSpeakerBtn = document.getElementById('pchat-call-mini-speaker');
    const miniHangupBtn = document.getElementById('pchat-call-mini-hangup');

    let currentCall = null;
    let iceServers = [
        {
            urls: [
                'stun:stun.l.google.com:19302',
                'stun:stun1.l.google.com:19302',
                'stun:stun.cloudflare.com:3478',
            ],
        },
    ];

    let localStream = null;
    let remoteMediaStream = null;
    let peerConnection = null;
    let activeSessionToken = null;
    let signalPollTimer = null;
    let isSignalPollInFlight = false;
    let lastSignalId = 0;
    let pendingIceCandidates = [];
    let makingOffer = false;
    let ignoreOffer = false;
    let initialOfferSentForToken = null;
    let iceRestartTimer = null;
    let ringTimeoutTimer = null;
    let durationTimer = null;
    let callStartedAtMs = 0;
    let isCallMinimized = false;
    let isMicMuted = false;
    let isSpeakerOn = false;
    let isCameraOff = false;
    let facingMode = 'user';
    let isActionBusy = false;
    let isStartingCall = false;
    let callAbortedBeforeStart = false;
    let pendingCallType = 'audio';
    const dismissedCallUuids = new Set();
    let wakeLockSentinel = null;
    let pipWindow = null;
    let pipTimerEl = null;
    let pipStatusEl = null;
    let pipMuteBtn = null;
    let pipSpeakerBtn = null;
    let lastNotifiedCallUuid = null;

    async function acquireWakeLock() {
        if (wakeLockSentinel || !('wakeLock' in navigator) || document.hidden) return;
        try {
            wakeLockSentinel = await navigator.wakeLock.request('screen');
            wakeLockSentinel.addEventListener?.('release', () => { wakeLockSentinel = null; });
        } catch (_) {}
    }

    function releaseWakeLock() {
        if (wakeLockSentinel) {
            try { wakeLockSentinel.release(); } catch (_) {}
            wakeLockSentinel = null;
        }
    }

    function closeFloatingPipWindow() {
        if (pipWindow) {
            try { pipWindow.close(); } catch (_) {}
            pipWindow = null;
        }
        pipTimerEl = null;
        pipStatusEl = null;
        pipMuteBtn = null;
        pipSpeakerBtn = null;
    }

    function closeOsCallNotification(uuid) {
        if (!uuid || !('serviceWorker' in navigator)) return;
        navigator.serviceWorker.ready.then((reg) => {
            reg?.getNotifications?.({ tag: `pchat-call-${uuid}` }).then((list) => {
                list.forEach((n) => n.close());
            }).catch(() => {});
        }).catch(() => {});
    }

    function notifyIncomingCallInOs(callData) {
        if (!callData?.call_uuid || !document.hidden) return;
        if (lastNotifiedCallUuid === callData.call_uuid) return;
        if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
        lastNotifiedCallUuid = callData.call_uuid;

        const isVideo = callData.call_type === 'video';
        const title = `${isVideo ? '📹 Videollamada entrante de ' : '📞 Llamada entrante de '}${callData.caller_name || getPeerName?.() || 'Tu pareja'}`;
        const body = 'Toca Contestar o Abrir para hablar en vivo.';
        const tag = `pchat-call-${callData.call_uuid}`;

        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.ready.then((reg) => {
                reg?.showNotification?.(title, {
                    body,
                    icon: '/icons/icon-192.png',
                    badge: '/icons/icon-192.png',
                    tag,
                    renotify: true,
                    requireInteraction: true,
                    vibrate: [450, 180, 450, 180, 450],
                    actions: [
                        { action: 'answer', title: '📞 Contestar' },
                        { action: 'reject', title: '📵 Rechazar' },
                    ],
                    data: {
                        kind: 'incoming_call',
                        call_uuid: callData.call_uuid,
                        open_private_chat: true,
                        url: `/#inicio?open_private_chat=1&incoming_call=${encodeURIComponent(callData.call_uuid)}`,
                    },
                }).catch(() => {});
            }).catch(() => {});
        } else {
            try {
                const n = new Notification(title, { body, icon: '/icons/icon-192.png', tag, requireInteraction: true });
                n.onclick = () => { window.focus(); acceptIncomingCall(); n.close(); };
            } catch (_) {}
        }
    }

    function syncPipWindowContents() {
        if (!pipWindow || pipWindow.closed) return;
        if (pipTimerEl && activeTimerEl) pipTimerEl.textContent = activeTimerEl.textContent;
        if (pipStatusEl && activeStatusEl) pipStatusEl.textContent = activeStatusEl.textContent;
        if (pipMuteBtn) pipMuteBtn.textContent = isMicMuted ? '🔇 Silenciado' : '🎙️ Mic';
        if (pipSpeakerBtn) pipSpeakerBtn.textContent = isSpeakerOn ? '🔊 Altavoz' : '🔈 Normal';
    }

    async function openFloatingCallWindow() {
        if (pipWindow && !pipWindow.closed) {
            pipWindow.focus?.();
            return;
        }
        if ('documentPictureInPicture' in window && typeof window.documentPictureInPicture.requestWindow === 'function') {
            try {
                const win = await window.documentPictureInPicture.requestWindow({ width: 300, height: 220 });
                pipWindow = win;
                const doc = win.document;
                doc.title = 'Llamada en vivo · Carla Lorena';
                const style = doc.createElement('style');
                style.textContent = `
                    body{margin:0;background:linear-gradient(160deg,#1a0612,#4a0d2d);color:#fff;font-family:system-ui,sans-serif;display:flex;flex-direction:column;justify-content:space-between;height:100vh;padding:14px;box-sizing:border-box}
                    .top{display:flex;align-items:center;gap:10px}
                    .av{width:46px;height:46px;border-radius:50%;background:rgba(244,114,182,.25);border:2px solid #f472b6;display:flex;align-items:center;justify-content:center;font-size:24px}
                    .meta strong{display:block;font-size:15px}
                    .meta small{font-size:12px;color:#fbcfe8}
                    .timer{font-size:20px;font-weight:800;text-align:center;letter-spacing:.04em}
                    .acts{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}
                    button{border:none;border-radius:999px;padding:7px 12px;font-size:12px;font-weight:700;cursor:pointer;color:#fff;background:rgba(255,255,255,.16)}
                    .hang{background:#e11d48}
                `;
                doc.head.appendChild(style);
                const peerLabel = currentCall?.caller_name || getPeerName?.() || 'Chat Privado';
                doc.body.innerHTML = `
                    <div class="top">
                        <div class="av">${getMyRole?.() === 'admin' ? '🌹' : '👑'}</div>
                        <div class="meta"><strong></strong><small id="pip-st"></small></div>
                    </div>
                    <div class="timer" id="pip-tm"></div>
                    <div class="acts">
                        <button type="button" id="pip-mute">🎙️ Mic</button>
                        <button type="button" id="pip-spk">🔈 Normal</button>
                        <button type="button" id="pip-end" class="hang">☎️ Colgar</button>
                    </div>
                `;
                doc.querySelector('.meta strong').textContent = peerLabel;
                pipStatusEl = doc.getElementById('pip-st');
                pipTimerEl = doc.getElementById('pip-tm');
                pipMuteBtn = doc.getElementById('pip-mute');
                pipSpeakerBtn = doc.getElementById('pip-spk');
                syncPipWindowContents();

                pipMuteBtn?.addEventListener('click', toggleMicMute);
                pipSpeakerBtn?.addEventListener('click', toggleSpeakerMode);
                doc.getElementById('pip-end')?.addEventListener('click', () => {
                    closeFloatingPipWindow();
                    endActiveCall();
                });
                win.addEventListener('pagehide', () => {
                    pipWindow = null;
                    pipTimerEl = null;
                    pipStatusEl = null;
                    pipMuteBtn = null;
                    pipSpeakerBtn = null;
                });
                return;
            } catch (_) {}
        }

        if (activeRemoteVideo && !activeRemoteVideo.hidden && typeof activeRemoteVideo.requestPictureInPicture === 'function') {
            try {
                await activeRemoteVideo.requestPictureInPicture();
                return;
            } catch (_) {}
        }
        setFeedback?.('Tu navegador no admite ventana flotante PiP; usa el icono de minimizar para seguir viendo la llamada en el sitio.', false);
    }

    function markCallDismissed(uuid) {
        if (!uuid) return;
        dismissedCallUuids.add(uuid);
        setTimeout(() => dismissedCallUuids.delete(uuid), 65000);
    }

    async function postCallEndpoint(url, payloadObj = null) {
        const sendReq = () => fetch(url, {
            method: 'POST',
            headers: headersJson(),
            keepalive: true,
            body: payloadObj ? JSON.stringify(payloadObj) : undefined,
        });

        let res = await sendReq();
        if (res.status === 419) {
            try {
                const stRes = await fetch('/private-chat/status?chat_focused=0', { headers: { 'Accept': 'application/json' } });
                if (stRes.ok) {
                    const stData = await stRes.json();
                    if (stData.csrf_token) onSyncCsrf?.(stData.csrf_token);
                    res = await sendReq();
                }
            } catch (_) {}
        }
        return res;
    }

    // Timbre / Ringtone Web Audio (con pre-desbloqueo para Chrome/Safari móvil)
    let ringtoneCtx = null;
    let ringtoneInterval = null;
    let vibrateInterval = null;
    let ringtoneMode = null; // 'incoming' | 'outgoing' | null

    function unlockRingtoneAudioContext() {
        try {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return;
            ringtoneCtx = ringtoneCtx || new Ctx();
            if (ringtoneCtx.state === 'suspended') {
                ringtoneCtx.resume().catch(() => {});
            }
        } catch (_) {}
    }
    ['pointerdown', 'touchstart', 'keydown'].forEach((ev) => {
        document.addEventListener(ev, unlockRingtoneAudioContext, { once: true, passive: true });
    });

    // Web Audio API ganancia/nivelación de voz en llamada
    let voiceCtx = null;
    let voiceGainNode = null;
    let voiceSourceNode = null;
    let usingWebAudioGain = false;
    let attachedAudioTrackId = null;

    function headersJson() {
        return {
            'Content-Type': 'application/json',
            'X-CSRF-TOKEN': getCsrf(),
            'Accept': 'application/json',
        };
    }

    function formatDuration(sec) {
        const s = Math.max(0, Math.floor(sec));
        const mins = Math.floor(s / 60);
        const rem = s % 60;
        return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
    }

    function stopRingtone() {
        ringtoneMode = null;
        if (ringtoneInterval) {
            clearInterval(ringtoneInterval);
            ringtoneInterval = null;
        }
        if (vibrateInterval) {
            clearInterval(vibrateInterval);
            vibrateInterval = null;
        }
        try { navigator.vibrate?.(0); } catch (_) {}
        if (ringtoneCtx) {
            try { ringtoneCtx.close(); } catch (_) {}
            ringtoneCtx = null;
        }
    }

    function playToneBurst(ctx, freqs, durationSec, gainLevel) {
        const now = ctx.currentTime;
        const master = ctx.createGain();
        master.gain.setValueAtTime(0.0001, now);
        master.gain.exponentialRampToValueAtTime(gainLevel, now + 0.03);
        master.gain.setValueAtTime(gainLevel, now + Math.max(0.05, durationSec - 0.05));
        master.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
        master.connect(ctx.destination);

        freqs.forEach((f) => {
            const osc = ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(f, now);
            osc.connect(master);
            osc.start(now);
            osc.stop(now + durationSec + 0.02);
        });
    }

    function startRingtone(mode) {
        if (ringtoneMode === mode) return;
        stopRingtone();
        ringtoneMode = mode;

        const Ctx = window.AudioContext || window.webkitAudioContext;
        const triggerOnce = () => {
            if (!Ctx) return;
            try {
                ringtoneCtx = ringtoneCtx || new Ctx();
                if (ringtoneCtx.state === 'suspended') {
                    ringtoneCtx.resume().catch(() => {});
                }
                if (mode === 'incoming') {
                    // Timbre alegre doble estilo WhatsApp
                    playToneBurst(ringtoneCtx, [659.25, 880], 0.24, 0.16);
                    setTimeout(() => {
                        if (ringtoneMode === 'incoming' && ringtoneCtx) {
                            playToneBurst(ringtoneCtx, [783.99, 1046.5], 0.28, 0.16);
                        }
                    }, 300);
                } else {
                    // Tono clásico de espera al llamar (ringback)
                    playToneBurst(ringtoneCtx, [440, 480], 0.75, 0.075);
                }
            } catch (_) {}
        };

        triggerOnce();
        ringtoneInterval = setInterval(triggerOnce, mode === 'incoming' ? 1800 : 2800);

        if (mode === 'incoming' && typeof navigator.vibrate === 'function') {
            try { navigator.vibrate([320, 140, 320]); } catch (_) {}
            vibrateInterval = setInterval(() => {
                if (ringtoneMode === 'incoming') {
                    try { navigator.vibrate([320, 140, 320]); } catch (_) {}
                }
            }, 1800);
        }
    }

    function teardownVoicePipeline() {
        usingWebAudioGain = false;
        attachedAudioTrackId = null;
        if (voiceSourceNode) {
            try { voiceSourceNode.disconnect(); } catch (_) {}
            voiceSourceNode = null;
        }
        voiceGainNode = null;
        if (voiceCtx) {
            try { voiceCtx.close(); } catch (_) {}
            voiceCtx = null;
        }
    }

    function currentVolumeBoost() {
        const v = volSlider ? Number(volSlider.value) : 1.25;
        return Math.max(0, Math.min(2, isNaN(v) ? 1.25 : v));
    }

    function effectiveGainMultiplier(baseVal = currentVolumeBoost()) {
        const raw = Math.max(0, Math.min(2, Number(baseVal) || 0));
        if (raw === 0) return 0;
        const boost = isSpeakerOn ? 1.55 : 0.92;
        return Math.max(0, Math.min(2.8, raw * boost));
    }

    async function applyAudioOutputSink() {
        try {
            if (navigator.mediaDevices?.enumerateDevices) {
                const devices = await navigator.mediaDevices.enumerateDevices();
                const outputs = devices.filter((d) => d.kind === 'audiooutput' && d.deviceId);
                if (outputs.length > 0) {
                    const preferred = isSpeakerOn
                        ? (outputs.find((d) => /speaker|altavoz/i.test(d.label || '')) || outputs.find((d) => d.deviceId === 'default') || outputs[0])
                        : (outputs.find((d) => /earpiece|auricular|communications|handset/i.test(d.label || '')) || outputs.find((d) => d.deviceId === 'default') || outputs[0]);
                    if (preferred?.deviceId) {
                        if (activeRemoteAudio && typeof activeRemoteAudio.setSinkId === 'function') {
                            activeRemoteAudio.setSinkId(preferred.deviceId).catch(() => {});
                        }
                        if (voiceCtx && typeof voiceCtx.setSinkId === 'function') {
                            voiceCtx.setSinkId(preferred.deviceId).catch(() => {});
                        }
                    }
                }
            }
        } catch (_) {}
    }

    function updateVolumeBoost(val = currentVolumeBoost()) {
        const g = effectiveGainMultiplier(val);
        const webAudioActive = Boolean(usingWebAudioGain && voiceGainNode && voiceCtx?.state === 'running');
        if (voiceGainNode && voiceCtx) {
            const targetWebGain = webAudioActive ? g : 0;
            try { voiceGainNode.gain.setTargetAtTime(targetWebGain, voiceCtx.currentTime, 0.02); } catch (_) { voiceGainNode.gain.value = targetWebGain; }
        }
        if (activeRemoteAudio) {
            activeRemoteAudio.muted = webAudioActive;
            activeRemoteAudio.volume = webAudioActive ? 0 : Math.max(0, Math.min(1, g));
        }
        if (activeRemoteVideo) {
            activeRemoteVideo.volume = webAudioActive ? 0 : Math.max(0, Math.min(1, g));
        }
    }

    function attachRemoteMedia(stream) {
        if (!stream) return;
        remoteMediaStream = stream;
        const isVideoCall = currentCall?.call_type === 'video';

        if (activeRemoteVideo) {
            if (isVideoCall && stream.getVideoTracks().length > 0) {
                activeRemoteVideo.srcObject = stream;
                activeRemoteVideo.hidden = false;
                activeRemoteVideo.muted = true; // Audio sale por el pipeline optimizado
                activeRemoteVideo.play().catch(() => {});
            } else {
                activeRemoteVideo.hidden = true;
                activeRemoteVideo.srcObject = null;
            }
        }

        const audioTracks = stream.getAudioTracks();
        const firstTrackId = audioTracks[0]?.id || null;
        if (audioTracks.length > 0 && activeRemoteAudio && (!firstTrackId || attachedAudioTrackId !== firstTrackId)) {
            teardownVoicePipeline();
            attachedAudioTrackId = firstTrackId;
            audioTracks.forEach((t) => { try { t.enabled = true; } catch (_) {} });
            const audioOnlyStream = new MediaStream(audioTracks);
            activeRemoteAudio.srcObject = audioOnlyStream;
            activeRemoteAudio.muted = false;
            activeRemoteAudio.volume = Math.max(0, Math.min(1, effectiveGainMultiplier()));

            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (Ctx) {
                try {
                    voiceCtx = new Ctx({ latencyHint: 'interactive' });
                    if (voiceCtx.state === 'suspended') voiceCtx.resume().catch(() => {});
                    const src = voiceCtx.createMediaStreamSource(audioOnlyStream);
                    const hp = voiceCtx.createBiquadFilter();
                    hp.type = 'highpass';
                    hp.frequency.value = 75;
                    const comp = voiceCtx.createDynamicsCompressor();
                    comp.threshold.value = -20;
                    comp.knee.value = 18;
                    comp.ratio.value = 3.2;
                    comp.attack.value = 0.004;
                    comp.release.value = 0.16;
                    const gain = voiceCtx.createGain();
                    const mult = effectiveGainMultiplier();
                    gain.gain.value = voiceCtx.state === 'running' ? mult : 0;

                    src.connect(hp);
                    hp.connect(comp);
                    comp.connect(gain);
                    gain.connect(voiceCtx.destination);

                    voiceSourceNode = src;
                    voiceGainNode = gain;
                    usingWebAudioGain = true;
                } catch (_) {
                    teardownVoicePipeline();
                }
            }

            applyAudioOutputSink();
            activeRemoteAudio.play().then(() => {
                if (voiceCtx && voiceCtx.state === 'suspended') {
                    return voiceCtx.resume().catch(() => {});
                }
            }).finally(() => updateVolumeBoost()).catch(() => updateVolumeBoost());
        }
    }

    function stopDurationTimer() {
        if (durationTimer) {
            clearInterval(durationTimer);
            durationTimer = null;
        }
        if (ringTimeoutTimer) {
            clearTimeout(ringTimeoutTimer);
            ringTimeoutTimer = null;
        }
    }

    function startDurationTimer(initialElapsedSec = 0) {
        stopDurationTimer();
        callStartedAtMs = Date.now() - Math.max(0, initialElapsedSec * 1000);
        const tick = () => {
            const elapsed = Math.max(0, Math.floor((Date.now() - callStartedAtMs) / 1000));
            const label = formatDuration(elapsed);
            if (activeTimerEl) activeTimerEl.textContent = label;
            if (miniTimerEl) miniTimerEl.textContent = label;
            if (roomCallTimerEl) roomCallTimerEl.textContent = label;
            syncPipWindowContents();
        };
        tick();
        durationTimer = setInterval(tick, 500);
    }

    function stopSignalPolling() {
        if (signalPollTimer) {
            clearInterval(signalPollTimer);
            signalPollTimer = null;
        }
        if (iceRestartTimer) {
            clearTimeout(iceRestartTimer);
            iceRestartTimer = null;
        }
    }

    function cleanupCallMediaAndPeer() {
        stopRingtone();
        stopDurationTimer();
        stopSignalPolling();
        teardownVoicePipeline();
        releaseWakeLock();
        closeFloatingPipWindow();
        if (document.pictureInPictureElement && typeof document.exitPictureInPicture === 'function') {
            try { document.exitPictureInPicture(); } catch (_) {}
        }
        pendingIceCandidates = [];
        makingOffer = false;
        ignoreOffer = false;

        if (peerConnection) {
            try { peerConnection.close(); } catch (_) {}
            peerConnection = null;
        }
        if (localStream) {
            localStream.getTracks().forEach((t) => {
                try { t.stop(); } catch (_) {}
            });
            localStream = null;
        }
        remoteMediaStream = null;
        if (activeLocalVideo) {
            activeLocalVideo.srcObject = null;
            activeLocalVideo.hidden = true;
        }
        if (activeRemoteVideo) {
            activeRemoteVideo.srcObject = null;
            activeRemoteVideo.hidden = true;
        }
        if (activeRemoteAudio) {
            activeRemoteAudio.pause();
            activeRemoteAudio.srcObject = null;
        }

        activeSessionToken = null;
        initialOfferSentForToken = null;
        isCallMinimized = false;
        isMicMuted = false;
        isSpeakerOn = false;
        isCameraOff = false;
    }

    function setCallDialogOpen(dialogEl, shouldOpen) {
        if (!dialogEl) return;
        if (shouldOpen) {
            dialogEl.hidden = false;
            if (typeof dialogEl.showModal === 'function') {
                if (!dialogEl.open) {
                    try { dialogEl.showModal(); } catch (_) { dialogEl.setAttribute('open', ''); }
                }
            } else {
                dialogEl.setAttribute('open', '');
            }
        } else {
            if (typeof dialogEl.close === 'function' && dialogEl.open) {
                try { dialogEl.close(); } catch (_) {}
            }
            dialogEl.removeAttribute('open');
            dialogEl.hidden = true;
        }
    }

    function bringCallOverlayToFront() {
        [activeOverlay, incomingOverlay].forEach((d) => {
            if (d && d.open && typeof d.close === 'function' && typeof d.showModal === 'function') {
                try {
                    d.close();
                    d.showModal();
                } catch (_) {}
            }
        });
    }

    function syncCallUI() {
        const hasCall = Boolean((currentCall && ['ringing', 'accepted'].includes(currentCall.status)) || isStartingCall);
        const isIncomingRinging = Boolean(currentCall && currentCall.status === 'ringing' && currentCall.is_callee);
        const isActiveOrOutgoing = Boolean(hasCall && !isIncomingRinging);
        const callType = currentCall?.call_type || pendingCallType || 'audio';

        if (incomingOverlay) {
            if (isIncomingRinging) {
                const isVideo = callType === 'video';
                if (incomingAvatar) incomingAvatar.textContent = currentCall.caller_role === 'admin' ? '👑' : '🌹';
                if (incomingTitle) incomingTitle.textContent = currentCall.caller_name || getPeerName?.() || 'Chat Privado';
                if (incomingSubtitle) {
                    incomingSubtitle.textContent = isVideo
                        ? '📹 Videollamada entrante estilo WhatsApp...'
                        : '📞 Llamada de voz entrante...';
                }
            }
            setCallDialogOpen(incomingOverlay, isIncomingRinging);
        }

        const showActiveFull = Boolean(isActiveOrOutgoing && !isCallMinimized);
        const showMinimized = Boolean(isActiveOrOutgoing && isCallMinimized);
        const chatOpen = Boolean(chatDialogEl?.open);

        setCallDialogOpen(activeOverlay, showActiveFull);

        if (roomCallBanner) {
            roomCallBanner.hidden = !(showMinimized && chatOpen);
        }
        if (miniPill) {
            miniPill.hidden = !(showMinimized && !chatOpen);
        }

        if (isActiveOrOutgoing) {
            const isVideo = callType === 'video';
            const peerLabel = getPeerName?.() || (currentCall?.is_caller
                ? (getMyRole?.() === 'admin' ? 'Carla Lorena' : 'Administrador')
                : (currentCall?.caller_name || 'Tu pareja'));

            if (activePeerName) activePeerName.textContent = peerLabel;
            if (activeAvatarEl) activeAvatarEl.textContent = getMyRole?.() === 'admin' ? '🌹' : '👑';
            const minText = `${isVideo ? '📹' : '📞'} ${peerLabel}`;
            if (miniLabelEl) miniLabelEl.textContent = minText;
            if (roomCallLabelEl) roomCallLabelEl.textContent = minText;

            if (activeVoiceStage) {
                const showRemoteVid = isVideo && remoteMediaStream && remoteMediaStream.getVideoTracks().length > 0;
                activeVoiceStage.hidden = Boolean(showRemoteVid);
            }

            if (btnCamera) {
                btnCamera.hidden = !isVideo;
                btnCamera.textContent = isCameraOff ? '📷 Cámara OFF' : '📹 Cámara ON';
                btnCamera.classList.toggle('is-off', isCameraOff);
            }
            if (btnFlipCam) {
                btnFlipCam.hidden = !isVideo || isCameraOff;
            }
            if (btnMute) {
                btnMute.textContent = isMicMuted ? '🔇 Silenciado' : '🎙️ Mic';
                btnMute.classList.toggle('is-off', isMicMuted);
            }
            if (miniMuteBtn) miniMuteBtn.textContent = isMicMuted ? '🔇' : '🎙️';
            if (roomCallMuteBtn) {
                roomCallMuteBtn.textContent = isMicMuted ? '🔇' : '🎙️';
                roomCallMuteBtn.classList.toggle('is-off', isMicMuted);
            }

            if (btnSpeaker) {
                btnSpeaker.textContent = isSpeakerOn ? '🔊 Altavoz ON' : '🔈 Altavoz';
                btnSpeaker.classList.toggle('is-speaker-on', isSpeakerOn);
                btnSpeaker.setAttribute('aria-pressed', isSpeakerOn ? 'true' : 'false');
            }
            if (miniSpeakerBtn) {
                miniSpeakerBtn.textContent = isSpeakerOn ? '🔊' : '🔈';
                miniSpeakerBtn.classList.toggle('is-speaker-on', isSpeakerOn);
                miniSpeakerBtn.setAttribute('aria-pressed', isSpeakerOn ? 'true' : 'false');
            }
            if (roomCallSpeakerBtn) {
                roomCallSpeakerBtn.textContent = isSpeakerOn ? '🔊' : '🔈';
                roomCallSpeakerBtn.classList.toggle('is-speaker-on', isSpeakerOn);
                roomCallSpeakerBtn.setAttribute('aria-pressed', isSpeakerOn ? 'true' : 'false');
            }
            if (btnPip) {
                const canPip = ('documentPictureInPicture' in window)
                    || (isVideo && activeRemoteVideo && !activeRemoteVideo.hidden && 'requestPictureInPicture' in activeRemoteVideo);
                btnPip.hidden = !canPip;
            }
            syncPipWindowContents();
        }

        if (hasCall) {
            acquireWakeLock();
        } else {
            releaseWakeLock();
        }

        if (headerAudioCallBtn) {
            headerAudioCallBtn.classList.toggle('is-busy', hasCall);
        }
        if (headerVideoCallBtn) {
            headerVideoCallBtn.classList.toggle('is-busy', hasCall);
        }
    }

    async function acquireLocalMedia(callType) {
        if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
            setFeedback?.('Tu navegador requiere HTTPS para usar micrófono y cámara.', true);
            return null;
        }

        const wantVideo = callType === 'video';
        const constraints = {
            audio: {
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: false,
            },
            video: wantVideo
                ? { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } }
                : false,
        };

        try {
            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            localStream = stream;
            if (activeLocalVideo) {
                if (wantVideo && stream.getVideoTracks().length > 0) {
                    activeLocalVideo.srcObject = stream;
                    activeLocalVideo.muted = true;
                    activeLocalVideo.hidden = false;
                    activeLocalVideo.play().catch(() => {});
                } else {
                    activeLocalVideo.hidden = true;
                }
            }
            return stream;
        } catch (err) {
            setFeedback?.(
                wantVideo
                    ? 'Permite acceso a cámara y micrófono para iniciar la videollamada.'
                    : 'Permite acceso al micrófono para iniciar la llamada.',
                true
            );
            return null;
        }
    }

    async function sendRtcSignal(sessionToken, signalType, payloadObj) {
        try {
            await fetch('/private-chat/rtc/signal', {
                method: 'POST',
                headers: headersJson(),
                body: JSON.stringify({
                    session_token: sessionToken,
                    signal_type: signalType,
                    payload: payloadObj ? JSON.stringify(payloadObj) : null,
                }),
            });
        } catch (_) {}
    }

    function isPolitePeer() {
        return Boolean(currentCall && currentCall.is_callee);
    }

    function ensureCallPeerConnection(sessionToken) {
        if (peerConnection && activeSessionToken === sessionToken && peerConnection.signalingState !== 'closed') {
            return peerConnection;
        }

        if (peerConnection) {
            try { peerConnection.close(); } catch (_) {}
        }

        activeSessionToken = sessionToken;
        pendingIceCandidates = [];
        makingOffer = false;
        ignoreOffer = false;

        const pc = new RTCPeerConnection({ iceServers, iceCandidatePoolSize: 6 });
        peerConnection = pc;

        if (localStream) {
            localStream.getTracks().forEach((track) => {
                if (track.kind === 'audio') track.enabled = !isMicMuted;
                if (track.kind === 'video') track.enabled = !isCameraOff;
                pc.addTrack(track, localStream);
            });
        }

        pc.onnegotiationneeded = async () => {
            if (!currentCall || currentCall.status !== 'accepted' || isPolitePeer()) return;
            try {
                makingOffer = true;
                const offer = await pc.createOffer({
                    offerToReceiveAudio: true,
                    offerToReceiveVideo: currentCall.call_type === 'video',
                });
                const tuned = new RTCSessionDescription({ type: offer.type, sdp: tuneVoiceSdp(offer.sdp) });
                await pc.setLocalDescription(tuned);
                await sendRtcSignal(sessionToken, 'offer', pc.localDescription.toJSON());
            } catch (_) {
            } finally {
                makingOffer = false;
            }
        };

        pc.onicecandidate = (ev) => {
            if (ev.candidate) {
                sendRtcSignal(sessionToken, 'ice', ev.candidate.toJSON());
            }
        };

        pc.oniceconnectionstatechange = () => {
            const st = pc.iceConnectionState;
            if ((st === 'failed' || st === 'disconnected') && currentCall?.status === 'accepted' && !isPolitePeer() && !iceRestartTimer) {
                iceRestartTimer = setTimeout(async () => {
                    iceRestartTimer = null;
                    if (!peerConnection || currentCall?.status !== 'accepted') return;
                    try {
                        makingOffer = true;
                        const offer = await peerConnection.createOffer({
                            iceRestart: true,
                            offerToReceiveAudio: true,
                            offerToReceiveVideo: currentCall.call_type === 'video',
                        });
                        const tuned = new RTCSessionDescription({ type: offer.type, sdp: tuneVoiceSdp(offer.sdp) });
                        await peerConnection.setLocalDescription(tuned);
                        await sendRtcSignal(sessionToken, 'offer', peerConnection.localDescription.toJSON());
                    } catch (_) {
                    } finally {
                        makingOffer = false;
                    }
                }, 1400);
            }
        };

        pc.onconnectionstatechange = () => {
            const st = pc.connectionState;
            if (st === 'connected') {
                stopRingtone();
                if (activeStatusEl) activeStatusEl.textContent = '🟢 En llamada';
            } else if (st === 'connecting') {
                if (activeStatusEl) activeStatusEl.textContent = '🟡 Conectando...';
            } else if (st === 'failed') {
                if (activeStatusEl) activeStatusEl.textContent = '⚠️ Red estricta bloqueó P2P (revisa TURN)';
            } else if (st === 'disconnected') {
                if (activeStatusEl) activeStatusEl.textContent = '🟠 Reconectando...';
            }
        };

        pc.ontrack = (ev) => {
            const [stream] = ev.streams;
            const target = stream || new MediaStream([ev.track]);
            attachRemoteMedia(target);
            syncCallUI();
        };

        return pc;
    }

    async function emitInitialOffer(sessionToken, { force = false } = {}) {
        if (!currentCall) return;
        if (!force && initialOfferSentForToken === sessionToken) return;
        initialOfferSentForToken = sessionToken;
        const pc = ensureCallPeerConnection(sessionToken);
        try {
            makingOffer = true;
            const offer = await pc.createOffer({
                offerToReceiveAudio: true,
                offerToReceiveVideo: currentCall.call_type === 'video',
            });
            const tuned = new RTCSessionDescription({ type: offer.type, sdp: tuneVoiceSdp(offer.sdp) });
            await pc.setLocalDescription(tuned);
            await sendRtcSignal(sessionToken, 'offer', pc.localDescription.toJSON());
        } finally {
            makingOffer = false;
        }
    }

    async function pollSignalsOnce(sessionToken) {
        if (!currentCall || !activeSessionToken || activeSessionToken !== sessionToken || isSignalPollInFlight) return;
        isSignalPollInFlight = true;
        try {
            const res = await fetch(`/private-chat/rtc/poll?session_token=${encodeURIComponent(sessionToken)}&after_id=${lastSignalId}`, {
                headers: { 'Accept': 'application/json' },
            });
            if (!res.ok) return;
            const data = await res.json();
            const list = Array.isArray(data.signals) ? data.signals : [];
            for (const sig of list) {
                if (sig.id > lastSignalId) lastSignalId = sig.id;
                await handleIncomingSignal(sessionToken, sig);
            }
        } catch (_) {
        } finally {
            isSignalPollInFlight = false;
        }
    }

    function startSignalPolling(sessionToken) {
        stopSignalPolling();
        lastSignalId = 0;
        signalPollTimer = setInterval(() => {
            if (!currentCall || activeSessionToken !== sessionToken) {
                stopSignalPolling();
                return;
            }
            pollSignalsOnce(sessionToken);
        }, 450);
    }

    async function handleIncomingSignal(sessionToken, sig) {
        const type = sig.signal_type;
        let parsed = null;
        try { parsed = sig.payload ? JSON.parse(sig.payload) : null; } catch (_) {}

        if (type === 'hangup') {
            currentCall = null;
            cleanupCallMediaAndPeer();
            syncCallUI();
            onCallHistoryNeedsRefresh?.();
            return;
        }

        const polite = isPolitePeer();

        if (type === 'ready' && !polite && currentCall) {
            if (currentCall.status === 'ringing') {
                currentCall.status = 'accepted';
                stopRingtone();
                if (activeStatusEl) activeStatusEl.textContent = '🟡 Conectando...';
                startDurationTimer(0);
            }
            await emitInitialOffer(sessionToken).catch(() => {});
            return;
        }

        const pc = ensureCallPeerConnection(sessionToken);

        if (type === 'offer' && parsed) {
            const collision = makingOffer || pc.signalingState !== 'stable';
            ignoreOffer = !polite && collision;
            if (ignoreOffer) return;

            if (collision && polite) {
                try { await pc.setLocalDescription({ type: 'rollback' }); } catch (_) {}
            }

            await pc.setRemoteDescription(new RTCSessionDescription(parsed));
            for (const cand of pendingIceCandidates) {
                await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
            }
            pendingIceCandidates = [];

            const answer = await pc.createAnswer();
            const tuned = new RTCSessionDescription({ type: answer.type, sdp: tuneVoiceSdp(answer.sdp) });
            await pc.setLocalDescription(tuned);
            await sendRtcSignal(sessionToken, 'answer', pc.localDescription.toJSON());
            return;
        }

        if (type === 'answer' && parsed) {
            if (pc.signalingState === 'have-local-offer') {
                await pc.setRemoteDescription(new RTCSessionDescription(parsed));
                for (const cand of pendingIceCandidates) {
                    await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
                }
                pendingIceCandidates = [];
            }
        } else if (type === 'ice' && parsed) {
            try {
                if (pc.remoteDescription && pc.remoteDescription.type) {
                    await pc.addIceCandidate(new RTCIceCandidate(parsed));
                } else {
                    pendingIceCandidates.push(parsed);
                }
            } catch (_) {}
        }
    }

    async function startCall(callType = 'audio') {
        if (isStartingCall || isActionBusy || currentCall) return;
        isStartingCall = true;
        callAbortedBeforeStart = false;
        pendingCallType = callType;
        isCallMinimized = false;
        isSpeakerOn = callType === 'video';

        if (activeStatusEl) activeStatusEl.textContent = callType === 'video' ? '📹 Preparando cámara...' : '📞 Iniciando llamada...';
        if (activeTimerEl) activeTimerEl.textContent = 'Conectando...';
        syncCallUI();

        try {
            onBeforeStartMedia?.();
            const stream = await acquireLocalMedia(callType);
            if (!stream || callAbortedBeforeStart) {
                isStartingCall = false;
                cleanupCallMediaAndPeer();
                syncCallUI();
                return;
            }

            const res = await fetch('/private-chat/calls/start', {
                method: 'POST',
                headers: headersJson(),
                body: JSON.stringify({ call_type: callType }),
            });
            const data = await res.json();

            if (Array.isArray(data.ice_servers) && data.ice_servers.length > 0) {
                iceServers = data.ice_servers;
            }

            if (callAbortedBeforeStart) {
                isStartingCall = false;
                if (res.ok && data.call?.call_uuid) {
                    fetch(`/private-chat/calls/${encodeURIComponent(data.call.call_uuid)}/cancel`, {
                        method: 'POST',
                        headers: headersJson(),
                        keepalive: true,
                        body: JSON.stringify({ reason: 'cancelled' }),
                    }).catch(() => {});
                }
                cleanupCallMediaAndPeer();
                syncCallUI();
                return;
            }

            isStartingCall = false;

            if (!res.ok || !data.success || !data.call) {
                cleanupCallMediaAndPeer();
                if (data.active_call) {
                    applyCallState(data.active_call, data.ice_servers);
                } else {
                    setFeedback?.(data.message || 'No se pudo iniciar la llamada.', true);
                }
                syncCallUI();
                return;
            }

            currentCall = data.call;
            isCallMinimized = false;
            if (activeStatusEl) activeStatusEl.textContent = '📞 Llamando...';
            if (activeTimerEl) activeTimerEl.textContent = 'Sonando...';
            if (roomCallTimerEl) roomCallTimerEl.textContent = 'Sonando...';
            syncCallUI();
            startRingtone('outgoing');

            ensureCallPeerConnection(currentCall.session_token);
            startSignalPolling(currentCall.session_token);

            ringTimeoutTimer = setTimeout(() => {
                if (currentCall && currentCall.status === 'ringing' && currentCall.is_caller) {
                    cancelOutgoingCall('timeout');
                }
            }, 45000);
        } catch (_) {
            isStartingCall = false;
            cleanupCallMediaAndPeer();
            syncCallUI();
            setFeedback?.('Error de conexión al iniciar la llamada.', true);
        }
    }

    async function acceptIncomingCall() {
        if (isActionBusy || !currentCall || currentCall.status !== 'ringing') return;
        isActionBusy = true;
        stopRingtone();

        // Pre-desbloquear <audio> en el gesto del usuario
        if (activeRemoteAudio) {
            try {
                activeRemoteAudio.muted = false;
                activeRemoteAudio.play().catch(() => {});
            } catch (_) {}
        }

        try {
            onBeforeStartMedia?.();
            const stream = await acquireLocalMedia(currentCall.call_type);
            if (!stream) return;

            const res = await fetch(`/private-chat/calls/${encodeURIComponent(currentCall.call_uuid)}/accept`, {
                method: 'POST',
                headers: headersJson(),
            });
            const data = await res.json();

            if (!res.ok || !data.success || !data.call) {
                cleanupCallMediaAndPeer();
                currentCall = null;
                syncCallUI();
                setFeedback?.(data.message || 'La llamada ya no está disponible.', true);
                onCallHistoryNeedsRefresh?.();
                return;
            }

            if (Array.isArray(data.ice_servers) && data.ice_servers.length > 0) {
                iceServers = data.ice_servers;
            }

            currentCall = data.call;
            isCallMinimized = false;
            isSpeakerOn = currentCall.call_type === 'video';
            if (activeStatusEl) activeStatusEl.textContent = '🟡 Conectando...';
            syncCallUI();
            updateVolumeBoost();
            startDurationTimer(0);

            ensureCallPeerConnection(currentCall.session_token);
            startSignalPolling(currentCall.session_token);
        } catch (_) {
            cleanupCallMediaAndPeer();
            currentCall = null;
            syncCallUI();
            setFeedback?.('Error al contestar la llamada.', true);
        } finally {
            isActionBusy = false;
        }
    }

    async function rejectIncomingCall() {
        const uuid = currentCall?.call_uuid;
        markCallDismissed(uuid);
        callAbortedBeforeStart = true;
        isStartingCall = false;
        isActionBusy = false;
        stopRingtone();
        currentCall = null;
        cleanupCallMediaAndPeer();
        syncCallUI();

        if (uuid) {
            try {
                await postCallEndpoint(`/private-chat/calls/${encodeURIComponent(uuid)}/reject`);
            } catch (_) {}
        }
        onCallHistoryNeedsRefresh?.();
    }

    async function cancelOutgoingCall(reason = 'cancelled') {
        const uuid = currentCall?.call_uuid;
        markCallDismissed(uuid);
        callAbortedBeforeStart = true;
        isStartingCall = false;
        isActionBusy = false;
        currentCall = null;
        cleanupCallMediaAndPeer();
        syncCallUI();

        if (uuid) {
            try {
                await postCallEndpoint(`/private-chat/calls/${encodeURIComponent(uuid)}/cancel`, { reason });
            } catch (_) {}
        }
        onCallHistoryNeedsRefresh?.();
    }

    async function endActiveCall() {
        callAbortedBeforeStart = true;
        isActionBusy = false;
        if (isStartingCall && !currentCall) {
            isStartingCall = false;
            cleanupCallMediaAndPeer();
            syncCallUI();
            return;
        }
        if (!currentCall) {
            isStartingCall = false;
            cleanupCallMediaAndPeer();
            syncCallUI();
            return;
        }
        if (currentCall.status === 'ringing') {
            if (currentCall.is_caller) return cancelOutgoingCall('cancelled');
            return rejectIncomingCall();
        }

        const uuid = currentCall.call_uuid;
        markCallDismissed(uuid);
        isStartingCall = false;
        currentCall = null;
        cleanupCallMediaAndPeer();
        syncCallUI();

        try {
            await postCallEndpoint(`/private-chat/calls/${encodeURIComponent(uuid)}/end`);
        } catch (_) {}
        onCallHistoryNeedsRefresh?.();
    }

    function applyCallState(callData, serverIce = null) {
        if (Array.isArray(serverIce) && serverIce.length > 0) {
            iceServers = serverIce;
        }

        if (callData?.call_uuid && dismissedCallUuids.has(callData.call_uuid)) {
            return;
        }

        if (isStartingCall && callAbortedBeforeStart) {
            return;
        }

        if (!callData || !['ringing', 'accepted'].includes(callData.status)) {
            if (currentCall) {
                currentCall = null;
                cleanupCallMediaAndPeer();
                syncCallUI();
                onCallHistoryNeedsRefresh?.();
            }
            return;
        }

        const prevUuid = currentCall?.call_uuid;
        const prevStatus = currentCall?.status;
        currentCall = callData;

        // Llamada entrante sonando
        if (callData.status === 'ringing' && callData.is_callee) {
            if (prevUuid !== callData.call_uuid) {
                startRingtone('incoming');
            }
            notifyIncomingCallInOs(callData);
            syncCallUI();
            return;
        }

        closeOsCallNotification(callData.call_uuid);

        // Llamada saliente que acaba de ser aceptada por el otro participante
        if (callData.status === 'accepted' && callData.is_caller && prevStatus === 'ringing') {
            stopRingtone();
            if (ringTimeoutTimer) {
                clearTimeout(ringTimeoutTimer);
                ringTimeoutTimer = null;
            }
            if (activeStatusEl) activeStatusEl.textContent = '🟡 Conectando...';
            startDurationTimer(0);
            syncCallUI();
            if (localStream) {
                emitInitialOffer(callData.session_token).catch(() => {});
            }
            return;
        }

        syncCallUI();
    }

    // Eventos UI (incluyendo protección Top-Layer dialog)
    incomingOverlay?.addEventListener('cancel', (e) => {
        e.preventDefault();
    });
    activeOverlay?.addEventListener('cancel', (e) => {
        e.preventDefault();
        isCallMinimized = true;
        syncCallUI();
    });

    headerAudioCallBtn?.addEventListener('click', () => startCall('audio'));
    headerVideoCallBtn?.addEventListener('click', () => startCall('video'));

    incomingAcceptBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        acceptIncomingCall();
    });
    incomingRejectBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        rejectIncomingCall();
    });

    const handleHangupClick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        endActiveCall();
    };
    btnHangup?.addEventListener('click', handleHangupClick);
    miniHangupBtn?.addEventListener('click', handleHangupClick);
    roomCallHangupBtn?.addEventListener('click', handleHangupClick);

    // Respaldo global en captura por si algún nodo interno absorbe el evento o el usuario toca rápido
    document.addEventListener('click', (e) => {
        if (e.target.closest('#pchat-acall-hangup-btn, #pchat-call-mini-hangup, #pchat-rcall-hangup-btn')) {
            if (currentCall || isStartingCall || activeOverlay?.open) {
                endActiveCall();
            }
            return;
        }
        if (e.target.closest('#pchat-incall-reject-btn')) {
            if (currentCall || incomingOverlay?.open) {
                rejectIncomingCall();
            }
        }
    }, true);

    btnMinimize?.addEventListener('click', () => {
        isCallMinimized = true;
        syncCallUI();
    });
    btnPip?.addEventListener('click', openFloatingCallWindow);
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden && (currentCall || isStartingCall)) {
            acquireWakeLock();
        }
    });
    window.addEventListener('carla-call-rejected', (ev) => {
        const uuid = ev?.detail?.callUuid;
        if (uuid) {
            markCallDismissed(uuid);
            closeOsCallNotification(uuid);
        }
        if (currentCall && (!uuid || currentCall.call_uuid === uuid)) {
            currentCall = null;
            cleanupCallMediaAndPeer();
            syncCallUI();
            onCallHistoryNeedsRefresh?.();
        }
    });
    miniRestoreBtn?.addEventListener('click', () => {
        isCallMinimized = false;
        syncCallUI();
    });
    roomCallRestoreBtn?.addEventListener('click', () => {
        isCallMinimized = false;
        syncCallUI();
    });

    function toggleMicMute() {
        if (!localStream) return;
        isMicMuted = !isMicMuted;
        localStream.getAudioTracks().forEach((t) => { t.enabled = !isMicMuted; });
        syncCallUI();
    }

    function toggleSpeakerMode() {
        isSpeakerOn = !isSpeakerOn;
        if (voiceCtx && voiceCtx.state === 'suspended') {
            voiceCtx.resume().catch(() => {});
        }
        if (activeRemoteAudio && activeRemoteAudio.paused) {
            activeRemoteAudio.play().catch(() => {});
        }
        updateVolumeBoost();
        applyAudioOutputSink();
        syncCallUI();
        setFeedback?.(isSpeakerOn ? '🔊 Altavoz activado' : '🔈 Altavoz desactivado');
    }

    btnMute?.addEventListener('click', toggleMicMute);
    miniMuteBtn?.addEventListener('click', toggleMicMute);
    roomCallMuteBtn?.addEventListener('click', toggleMicMute);

    btnSpeaker?.addEventListener('click', toggleSpeakerMode);
    miniSpeakerBtn?.addEventListener('click', toggleSpeakerMode);
    roomCallSpeakerBtn?.addEventListener('click', toggleSpeakerMode);

    btnCamera?.addEventListener('click', () => {
        if (!localStream) return;
        isCameraOff = !isCameraOff;
        localStream.getVideoTracks().forEach((t) => { t.enabled = !isCameraOff; });
        syncCallUI();
    });

    btnFlipCam?.addEventListener('click', async () => {
        if (!localStream || !currentCall || currentCall.call_type !== 'video') return;
        facingMode = facingMode === 'user' ? 'environment' : 'user';
        try {
            const newVidStream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } },
                audio: false,
            });
            const newTrack = newVidStream.getVideoTracks()[0];
            if (!newTrack) return;
            newTrack.enabled = !isCameraOff;
            const sender = peerConnection?.getSenders()?.find((s) => s.track?.kind === 'video');
            if (sender) await sender.replaceTrack(newTrack);
            localStream.getVideoTracks().forEach((t) => {
                t.stop();
                localStream.removeTrack(t);
            });
            localStream.addTrack(newTrack);
            if (activeLocalVideo) {
                activeLocalVideo.srcObject = localStream;
            }
        } catch (_) {
            setFeedback?.('No se pudo cambiar de cámara en este dispositivo.', true);
        }
    });

    volSlider?.addEventListener('input', () => {
        updateVolumeBoost(currentVolumeBoost());
    });

    return {
        applyCallState,
        startCall,
        acceptCallByUuid: async (uuid) => {
            if (!uuid) return;
            closeOsCallNotification(uuid);
            if (!currentCall || currentCall.call_uuid !== uuid) {
                try {
                    const res = await fetch('/private-chat/calls/active', { headers: { 'Accept': 'application/json' } });
                    if (res.ok) {
                        const data = await res.json();
                        if (Array.isArray(data.ice_servers)) iceServers = data.ice_servers;
                        if (data.call) currentCall = data.call;
                    }
                } catch (_) {}
            }
            if (currentCall && currentCall.call_uuid === uuid && currentCall.status === 'ringing' && currentCall.is_callee) {
                await acceptIncomingCall();
            }
        },
        triggerSignalSync: () => {
            if (currentCall && activeSessionToken) {
                pollSignalsOnce(activeSessionToken);
            }
        },
        syncCallUI,
        bringCallOverlayToFront,
        isCallActive: () => Boolean((currentCall && ['ringing', 'accepted'].includes(currentCall.status)) || isStartingCall),
    };
}
