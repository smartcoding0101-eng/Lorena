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
            let params = line.slice(prefix.length);
            if (!params.includes('usedtx=')) params += ';usedtx=0';
            if (!params.includes('useinbandfec=')) params += ';useinbandfec=1';
            if (!params.includes('maxaveragebitrate=')) params += ';maxaveragebitrate=64000';
            return `${prefix}${params}`;
        }).join('\r\n');
    } catch (_) {
        return sdp;
    }
}

export function createPrivateChatCallsController({
    getCsrf,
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
    const btnMute = document.getElementById('pchat-acall-mute-btn');
    const btnCamera = document.getElementById('pchat-acall-camera-btn');
    const btnFlipCam = document.getElementById('pchat-acall-flip-btn');
    const volSlider = document.getElementById('pchat-acall-volume');
    const btnHangup = document.getElementById('pchat-acall-hangup-btn');

    // Píldora flotante minimizada de llamada activa
    const miniPill = document.getElementById('pchat-call-mini-pill');
    const miniRestoreBtn = document.getElementById('pchat-call-mini-restore');
    const miniLabelEl = document.getElementById('pchat-call-mini-label');
    const miniTimerEl = document.getElementById('pchat-call-mini-timer');
    const miniMuteBtn = document.getElementById('pchat-call-mini-mute');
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
    let isCameraOff = false;
    let facingMode = 'user';
    let isActionBusy = false;

    // Timbre / Ringtone Web Audio
    let ringtoneCtx = null;
    let ringtoneInterval = null;
    let vibrateInterval = null;
    let ringtoneMode = null; // 'incoming' | 'outgoing' | null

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

    function updateVolumeBoost(val) {
        const g = Math.max(0, Math.min(2, Number(val) || 0));
        if (voiceGainNode && voiceCtx) {
            try { voiceGainNode.gain.setTargetAtTime(g, voiceCtx.currentTime, 0.02); } catch (_) { voiceGainNode.gain.value = g; }
        }
        if (activeRemoteAudio && !usingWebAudioGain) {
            activeRemoteAudio.volume = Math.max(0, Math.min(1, g));
        }
        if (activeRemoteVideo && !usingWebAudioGain) {
            activeRemoteVideo.volume = Math.max(0, Math.min(1, g));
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
            const audioOnlyStream = new MediaStream(audioTracks);
            activeRemoteAudio.srcObject = audioOnlyStream;

            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (Ctx) {
                try {
                    voiceCtx = new Ctx({ latencyHint: 'interactive' });
                    if (voiceCtx.state === 'suspended') voiceCtx.resume().catch(() => {});
                    const src = voiceCtx.createMediaStreamSource(audioOnlyStream);
                    const hp = voiceCtx.createBiquadFilter();
                    hp.type = 'highpass';
                    hp.frequency.value = 80;
                    const comp = voiceCtx.createDynamicsCompressor();
                    comp.threshold.value = -24;
                    comp.ratio.value = 3;
                    const gain = voiceCtx.createGain();
                    gain.gain.value = currentVolumeBoost();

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

            activeRemoteAudio.muted = usingWebAudioGain;
            if (!usingWebAudioGain) {
                activeRemoteAudio.volume = Math.max(0, Math.min(1, currentVolumeBoost()));
            }
            activeRemoteAudio.play().catch(() => {});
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
        isCameraOff = false;
    }

    function syncCallUI() {
        const hasCall = Boolean(currentCall && ['ringing', 'accepted'].includes(currentCall.status));
        const isIncomingRinging = Boolean(hasCall && currentCall.status === 'ringing' && currentCall.is_callee);
        const isActiveOrOutgoing = Boolean(hasCall && !isIncomingRinging);

        if (incomingOverlay) {
            incomingOverlay.hidden = !isIncomingRinging;
            if (isIncomingRinging) {
                const isVideo = currentCall.call_type === 'video';
                if (incomingAvatar) incomingAvatar.textContent = currentCall.caller_role === 'admin' ? '👑' : '🌹';
                if (incomingTitle) incomingTitle.textContent = currentCall.caller_name || getPeerName?.() || 'Chat Privado';
                if (incomingSubtitle) {
                    incomingSubtitle.textContent = isVideo
                        ? '📹 Videollamada entrante estilo WhatsApp...'
                        : '📞 Llamada de voz entrante...';
                }
            }
        }

        if (activeOverlay) {
            activeOverlay.hidden = !(isActiveOrOutgoing && !isCallMinimized);
        }
        if (miniPill) {
            miniPill.hidden = !(isActiveOrOutgoing && isCallMinimized);
        }

        if (isActiveOrOutgoing) {
            const isVideo = currentCall.call_type === 'video';
            const peerLabel = getPeerName?.() || (currentCall.is_caller
                ? (getMyRole?.() === 'admin' ? 'Carla Lorena' : 'Administrador')
                : (currentCall.caller_name || 'Tu pareja'));

            if (activePeerName) activePeerName.textContent = peerLabel;
            if (activeAvatarEl) activeAvatarEl.textContent = getMyRole?.() === 'admin' ? '🌹' : '👑';
            if (miniLabelEl) miniLabelEl.textContent = `${isVideo ? '📹' : '📞'} ${peerLabel}`;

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
            if (miniMuteBtn) {
                miniMuteBtn.textContent = isMicMuted ? '🔇' : '🎙️';
            }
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
        if (isActionBusy || currentCall) return;
        isActionBusy = true;

        try {
            onBeforeStartMedia?.();
            const stream = await acquireLocalMedia(callType);
            if (!stream) return;

            const res = await fetch('/private-chat/calls/start', {
                method: 'POST',
                headers: headersJson(),
                body: JSON.stringify({ call_type: callType }),
            });
            const data = await res.json();

            if (Array.isArray(data.ice_servers) && data.ice_servers.length > 0) {
                iceServers = data.ice_servers;
            }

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
            cleanupCallMediaAndPeer();
            syncCallUI();
            setFeedback?.('Error de conexión al iniciar la llamada.', true);
        } finally {
            isActionBusy = false;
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
            if (activeStatusEl) activeStatusEl.textContent = '🟡 Conectando...';
            syncCallUI();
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
        if (!currentCall) return;
        const uuid = currentCall.call_uuid;
        stopRingtone();
        currentCall = null;
        cleanupCallMediaAndPeer();
        syncCallUI();

        try {
            await fetch(`/private-chat/calls/${encodeURIComponent(uuid)}/reject`, {
                method: 'POST',
                headers: headersJson(),
            });
        } catch (_) {}
        onCallHistoryNeedsRefresh?.();
    }

    async function cancelOutgoingCall(reason = 'cancelled') {
        if (!currentCall) return;
        const uuid = currentCall.call_uuid;
        currentCall = null;
        cleanupCallMediaAndPeer();
        syncCallUI();

        try {
            await fetch(`/private-chat/calls/${encodeURIComponent(uuid)}/cancel`, {
                method: 'POST',
                headers: headersJson(),
                body: JSON.stringify({ reason }),
            });
        } catch (_) {}
        onCallHistoryNeedsRefresh?.();
    }

    async function endActiveCall() {
        if (!currentCall) return;
        if (currentCall.status === 'ringing') {
            if (currentCall.is_caller) return cancelOutgoingCall('cancelled');
            return rejectIncomingCall();
        }

        const uuid = currentCall.call_uuid;
        currentCall = null;
        cleanupCallMediaAndPeer();
        syncCallUI();

        try {
            await fetch(`/private-chat/calls/${encodeURIComponent(uuid)}/end`, {
                method: 'POST',
                headers: headersJson(),
            });
        } catch (_) {}
        onCallHistoryNeedsRefresh?.();
    }

    function applyCallState(callData, serverIce = null) {
        if (Array.isArray(serverIce) && serverIce.length > 0) {
            iceServers = serverIce;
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
            syncCallUI();
            return;
        }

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

    // Eventos UI
    headerAudioCallBtn?.addEventListener('click', () => startCall('audio'));
    headerVideoCallBtn?.addEventListener('click', () => startCall('video'));

    incomingAcceptBtn?.addEventListener('click', acceptIncomingCall);
    incomingRejectBtn?.addEventListener('click', rejectIncomingCall);

    btnHangup?.addEventListener('click', endActiveCall);
    miniHangupBtn?.addEventListener('click', endActiveCall);

    btnMinimize?.addEventListener('click', () => {
        isCallMinimized = true;
        syncCallUI();
    });
    miniRestoreBtn?.addEventListener('click', () => {
        isCallMinimized = false;
        syncCallUI();
    });

    function toggleMicMute() {
        if (!localStream) return;
        isMicMuted = !isMicMuted;
        localStream.getAudioTracks().forEach((t) => { t.enabled = !isMicMuted; });
        syncCallUI();
    }

    btnMute?.addEventListener('click', toggleMicMute);
    miniMuteBtn?.addEventListener('click', toggleMicMute);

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
            if (currentCall && currentCall.call_uuid === uuid && currentCall.status === 'ringing' && currentCall.is_callee) {
                await acceptIncomingCall();
            }
        },
        triggerSignalSync: () => {
            if (currentCall && activeSessionToken) {
                pollSignalsOnce(activeSessionToken);
            }
        },
        isCallActive: () => Boolean(currentCall && ['ringing', 'accepted'].includes(currentCall.status)),
    };
}
