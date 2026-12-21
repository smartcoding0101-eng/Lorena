// ═══════════════════════════════════════════════════════════════════════════
//  SALA DE VOZ EN VIVO BIDIRECCIONAL (WEBRTC FULL-DUPLEX PARA HABLAR Y CANTAR)
//  Funciona de forma simultánea con YouTube / MP4 Watch Party y Modo Minimizado
// ═══════════════════════════════════════════════════════════════════════════

export function createPrivateChatVoiceController({ getCsrf, getMyRole, setFeedback, onVoiceStateChange, onSpeakingChange }) {
    const headerVoiceBtn = document.getElementById('pchat-voice-call-btn');
    const barEl = document.getElementById('pchat-voice-call-bar');
    const statusTextEl = document.getElementById('pchat-vcall-status');
    const peerMuteBadgeEl = document.getElementById('pchat-vcall-peer-muted');
    const meterFillEl = document.getElementById('pchat-vcall-meter-fill');
    const joinBtn = document.getElementById('pchat-vcall-join-btn');
    const muteBtn = document.getElementById('pchat-vcall-mute-btn');
    const modeBtn = document.getElementById('pchat-vcall-mode-btn');
    const duckBtn = document.getElementById('pchat-vcall-duck-btn');
    const unblockAudioBtn = document.getElementById('pchat-vcall-unblock-btn');
    const volumeWrapEl = document.getElementById('pchat-vcall-vol-wrap');
    const volumeSliderEl = document.getElementById('pchat-vcall-volume');
    const hangupBtn = document.getElementById('pchat-vcall-hangup-btn');
    const remoteAudioEl = document.getElementById('pchat-vcall-remote-audio');

    let currentVoice = { status: 'idle' };
    let iceServers = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];

    let isJoined = false;
    let isMuted = false;
    let isSingingMode = false;
    let isDuckingEnabled = true;
    let lastLocalSpeaking = false;
    let speakingHoldUntil = 0;
    let isBusy = false;

    let localMicStream = null;
    let peerConnection = null;
    let activeSessionToken = null;
    let signalPollTimer = null;
    let lastSignalId = 0;
    let pendingIceCandidates = [];
    let lastOfferSentAt = 0;
    let iceRestartTimer = null;

    // Medidor visual de micrófono
    let audioCtx = null;
    let meterTimer = null;

    function headersJson() {
        return {
            'Content-Type': 'application/json',
            'X-CSRF-TOKEN': getCsrf(),
            'Accept': 'application/json',
        };
    }

    function getAudioConstraints(singing = false) {
        if (singing) {
            return {
                echoCancellation: false,
                noiseSuppression: false,
                autoGainControl: false,
                channelCount: 1,
            };
        }
        return {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
        };
    }

    function setStatus(text) {
        if (statusTextEl) statusTextEl.textContent = text;
    }

    function syncControlsUI() {
        if (headerVoiceBtn) {
            headerVoiceBtn.classList.toggle('is-live', isJoined);
            headerVoiceBtn.classList.toggle('is-ringing', !isJoined && currentVoice?.status === 'active');
            headerVoiceBtn.title = isJoined
                ? 'En llamada de voz en vivo (clic para salir)'
                : (currentVoice?.status === 'active' ? 'Unirse a voz en vivo' : 'Iniciar voz en vivo (hablar/cantar)');
        }

        if (muteBtn) {
            muteBtn.hidden = !isJoined;
            muteBtn.textContent = isMuted ? '🔇 Silenciado' : '🎙️ Mic activo';
            muteBtn.classList.toggle('is-muted', isMuted);
        }

        if (modeBtn) {
            modeBtn.hidden = !isJoined;
            modeBtn.textContent = isSingingMode ? '🎤 Canto' : '🗣️ Voz';
            modeBtn.classList.toggle('is-singing', isSingingMode);
            modeBtn.title = isSingingMode
                ? 'Modo Canto (sin recorte de voz, ideal con audífonos) · Clic para cambiar a Voz'
                : 'Modo Voz (anti-eco y ruido) · Clic para cambiar a Canto';
        }

        if (duckBtn) {
            duckBtn.hidden = !isJoined;
            duckBtn.classList.toggle('is-duck-on', isDuckingEnabled);
            duckBtn.textContent = isDuckingEnabled ? '🎚️ Ducking' : '🎚️ Sin ducking';
        }

        if (joinBtn) {
            joinBtn.hidden = isJoined || currentVoice?.status !== 'active';
        }

        if (hangupBtn) {
            hangupBtn.hidden = !isJoined;
        }

        if (volumeWrapEl) {
            volumeWrapEl.hidden = !isJoined;
        }

        const myRole = getMyRole?.() || 'guest';
        const peerMuted = myRole === 'admin'
            ? Boolean(currentVoice?.guest_muted)
            : Boolean(currentVoice?.admin_muted);
        const peerJoined = myRole === 'admin'
            ? Boolean(currentVoice?.guest_joined)
            : Boolean(currentVoice?.admin_joined);

        if (peerMuteBadgeEl) {
            peerMuteBadgeEl.hidden = !(isJoined && peerJoined && peerMuted);
        }

        if (barEl) {
            barEl.hidden = !(isJoined || currentVoice?.status === 'active');
        }

        onVoiceStateChange?.({
            isJoined,
            isActive: currentVoice?.status === 'active',
            isSingingMode,
            isMuted,
        });
    }

    function stopMicMeter() {
        if (meterTimer) {
            clearInterval(meterTimer);
            meterTimer = null;
        }
        if (audioCtx) {
            try { audioCtx.close(); } catch (_) {}
            audioCtx = null;
        }
        if (meterFillEl) meterFillEl.style.width = '0%';
        barEl?.classList.remove('is-speaking');
        if (lastLocalSpeaking) {
            lastLocalSpeaking = false;
            onSpeakingChange?.({ speaking: false, duckingEnabled: isDuckingEnabled });
        }
    }

    function startMicMeter(stream) {
        stopMicMeter();
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx || !stream || !meterFillEl) return;

        try {
            audioCtx = new Ctx();
            const source = audioCtx.createMediaStreamSource(stream);
            const analyser = audioCtx.createAnalyser();
            analyser.fftSize = 64;
            source.connect(analyser);
            const bins = new Uint8Array(analyser.frequencyBinCount);

            meterTimer = setInterval(() => {
                if (!isJoined || isMuted) {
                    if (meterFillEl) meterFillEl.style.width = '0%';
                    barEl?.classList.remove('is-speaking');
                    if (lastLocalSpeaking) {
                        lastLocalSpeaking = false;
                        onSpeakingChange?.({ speaking: false, duckingEnabled: isDuckingEnabled });
                    }
                    return;
                }
                analyser.getByteFrequencyData(bins);
                let sum = 0;
                for (let i = 0; i < bins.length; i++) sum += bins[i];
                const avg = sum / Math.max(1, bins.length);
                const pct = Math.min(100, Math.round((avg / 95) * 100));
                if (meterFillEl) meterFillEl.style.width = `${pct}%`;

                const now = Date.now();
                if (pct > 15) speakingHoldUntil = now + 750;
                const speaking = now < speakingHoldUntil;
                if (speaking !== lastLocalSpeaking) {
                    lastLocalSpeaking = speaking;
                    barEl?.classList.toggle('is-speaking', speaking);
                    onSpeakingChange?.({ speaking, duckingEnabled: isDuckingEnabled });
                }
            }, 90);
        } catch (_) {}
    }

    duckBtn?.addEventListener('click', () => {
        isDuckingEnabled = !isDuckingEnabled;
        syncControlsUI();
        onSpeakingChange?.({ speaking: lastLocalSpeaking, duckingEnabled: isDuckingEnabled });
    });

    function stopSignalPolling() {
        if (signalPollTimer) {
            clearInterval(signalPollTimer);
            signalPollTimer = null;
        }
    }

    function cleanupVoicePeer() {
        stopSignalPolling();
        pendingIceCandidates = [];
        if (peerConnection) {
            try { peerConnection.close(); } catch (_) {}
            peerConnection = null;
        }
        if (remoteAudioEl) {
            remoteAudioEl.pause();
            remoteAudioEl.srcObject = null;
        }
        if (unblockAudioBtn) unblockAudioBtn.hidden = true;
    }

    function cleanupVoiceMedia() {
        cleanupVoicePeer();
        stopMicMeter();
        if (localMicStream) {
            localMicStream.getTracks().forEach((t) => t.stop());
            localMicStream = null;
        }
        isJoined = false;
        isMuted = false;
        activeSessionToken = null;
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

    function isOffererFor(voice) {
        const myRole = getMyRole?.();
        return Boolean(myRole && voice?.host_role === myRole);
    }

    function createVoicePeerConnection(sessionToken) {
        cleanupVoicePeer();
        activeSessionToken = sessionToken;

        const pc = new RTCPeerConnection({ iceServers });
        peerConnection = pc;

        if (localMicStream) {
            localMicStream.getAudioTracks().forEach((track) => {
                track.enabled = !isMuted;
                pc.addTrack(track, localMicStream);
            });
        }

        pc.onicecandidate = (ev) => {
            if (ev.candidate) {
                sendRtcSignal(sessionToken, 'ice', ev.candidate.toJSON());
            }
        };

        pc.onconnectionstatechange = () => {
            const st = pc.connectionState;
            if (st === 'connected') {
                if (iceRestartTimer) { clearTimeout(iceRestartTimer); iceRestartTimer = null; }
                setStatus(isSingingMode ? '🎤 En vivo · Modo Canto' : '🟢 En vivo · Voz conectada');
            } else if (st === 'connecting') {
                setStatus('🟡 Conectando audio...');
            } else if (st === 'failed' || st === 'disconnected') {
                setStatus(st === 'failed' ? '🟠 Reconectando audio...' : '🟠 Reconectando voz...');
                if (isJoined && isOffererFor(currentVoice) && activeSessionToken && !iceRestartTimer) {
                    iceRestartTimer = setTimeout(() => {
                        iceRestartTimer = null;
                        if (isJoined && activeSessionToken && peerConnection?.connectionState !== 'connected') {
                            emitOffer(activeSessionToken).catch(() => {});
                        }
                    }, 1600);
                }
            }
        };

        pc.ontrack = (ev) => {
            if (!remoteAudioEl) return;
            const [remoteStream] = ev.streams;
            const targetStream = remoteStream || new MediaStream([ev.track]);
            remoteAudioEl.srcObject = targetStream;
            remoteAudioEl.muted = false;
            if (volumeSliderEl) {
                remoteAudioEl.volume = Math.max(0, Math.min(1, Number(volumeSliderEl.value || 1)));
            }
            remoteAudioEl.play().then(() => {
                if (unblockAudioBtn) unblockAudioBtn.hidden = true;
            }).catch(() => {
                if (unblockAudioBtn) unblockAudioBtn.hidden = false;
                setStatus('🔇 Toca "Activar sonido" para oír');
            });
        };

        return pc;
    }

    async function emitOffer(sessionToken) {
        const pc = createVoicePeerConnection(sessionToken);
        lastOfferSentAt = Date.now();
        const offer = await pc.createOffer({ offerToReceiveAudio: true });
        await pc.setLocalDescription(offer);
        await sendRtcSignal(sessionToken, 'offer', pc.localDescription.toJSON());
    }

    function startSignalPolling(sessionToken) {
        stopSignalPolling();
        lastSignalId = 0;

        signalPollTimer = setInterval(async () => {
            if (!isJoined || !activeSessionToken || activeSessionToken !== sessionToken) {
                stopSignalPolling();
                return;
            }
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
            } catch (_) {}
        }, 850);
    }

    async function handleIncomingSignal(sessionToken, sig) {
        const type = sig.signal_type;
        let parsed = null;
        try { parsed = sig.payload ? JSON.parse(sig.payload) : null; } catch (_) {}

        if (type === 'hangup') {
            cleanupVoiceMedia();
            currentVoice = { status: 'idle' };
            syncControlsUI();
            return;
        }

        const offerer = isOffererFor(currentVoice);

        if (type === 'ready' && offerer) {
            const state = peerConnection?.connectionState || '';
            if (state !== 'connected' && Date.now() - lastOfferSentAt > 2000) {
                await emitOffer(sessionToken);
            }
            return;
        }

        if (type === 'offer' && !offerer && parsed) {
            const pc = createVoicePeerConnection(sessionToken);
            await pc.setRemoteDescription(new RTCSessionDescription(parsed));
            for (const cand of pendingIceCandidates) {
                await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
            }
            pendingIceCandidates = [];

            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            await sendRtcSignal(sessionToken, 'answer', pc.localDescription.toJSON());
            return;
        }

        if (!peerConnection) return;

        if (type === 'answer' && offerer && parsed) {
            if (peerConnection.signalingState === 'have-local-offer') {
                await peerConnection.setRemoteDescription(new RTCSessionDescription(parsed));
                for (const cand of pendingIceCandidates) {
                    await peerConnection.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
                }
                pendingIceCandidates = [];
            }
        } else if (type === 'ice' && parsed) {
            if (peerConnection.remoteDescription) {
                await peerConnection.addIceCandidate(new RTCIceCandidate(parsed)).catch(() => {});
            } else {
                pendingIceCandidates.push(parsed);
            }
        }
    }

    async function joinOrStartVoice() {
        if (isBusy || isJoined) return;
        if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
            setFeedback?.('Tu navegador o conexión actual no permite micrófono en vivo (requiere HTTPS).', true);
            return;
        }

        isBusy = true;
        // Pre-desbloquear <audio> remoto dentro del gesto táctil/clic del usuario (clave en iOS/Android)
        if (remoteAudioEl) {
            try {
                remoteAudioEl.muted = false;
                if (volumeSliderEl) {
                    remoteAudioEl.volume = Math.max(0, Math.min(1, Number(volumeSliderEl.value || 1)));
                }
                remoteAudioEl.play().catch(() => {});
            } catch (_) {}
        }
        try {
            localMicStream = await navigator.mediaDevices.getUserMedia({
                audio: getAudioConstraints(isSingingMode),
                video: false,
            });
        } catch (err) {
            isBusy = false;
            setFeedback?.('Permite el acceso al micrófono para activar el audio en vivo.', true);
            return;
        }

        try {
            const res = await fetch('/private-chat/voice/join', {
                method: 'POST',
                headers: headersJson(),
                body: JSON.stringify({ muted: isMuted }),
            });
            const data = await res.json();
            if (!res.ok || !data.success || !data.voice?.session_token) {
                cleanupVoiceMedia();
                setFeedback?.(data?.message || 'No se pudo iniciar la sala de voz.', true);
                syncControlsUI();
                return;
            }

            if (Array.isArray(data.ice_servers) && data.ice_servers.length > 0) {
                iceServers = data.ice_servers;
            }
            currentVoice = data.voice;
            isJoined = true;
            startMicMeter(localMicStream);

            const token = currentVoice.session_token;
            syncControlsUI();

            if (isOffererFor(currentVoice)) {
                setStatus('🟡 Esperando que se conecte...');
                await emitOffer(token);
            } else {
                setStatus('🟡 Conectando con la otra persona...');
                createVoicePeerConnection(token);
                await sendRtcSignal(token, 'ready', { ts: Date.now() });
            }

            startSignalPolling(token);
        } catch (_) {
            cleanupVoiceMedia();
            setFeedback?.('Error de conexión al entrar en la sala de voz.', true);
            syncControlsUI();
        } finally {
            isBusy = false;
        }
    }

    async function leaveVoice({ silent = false } = {}) {
        const wasJoined = isJoined;
        cleanupVoiceMedia();
        syncControlsUI();

        if (!wasJoined && currentVoice?.status !== 'active') return;
        try {
            const res = await fetch('/private-chat/voice/leave', {
                method: 'POST',
                headers: headersJson(),
                body: JSON.stringify({ end_all: false }),
            });
            if (res.ok) {
                const data = await res.json();
                if (data.voice) currentVoice = data.voice;
            }
        } catch (_) {
        } finally {
            syncControlsUI();
            if (!silent) {
                setFeedback?.('Saliste del audio en vivo');
                setTimeout(() => setFeedback?.(''), 1600);
            }
        }
    }

    headerVoiceBtn?.addEventListener('click', () => {
        if (isJoined) {
            leaveVoice();
        } else {
            joinOrStartVoice();
        }
    });

    joinBtn?.addEventListener('click', joinOrStartVoice);
    hangupBtn?.addEventListener('click', () => leaveVoice());

    volumeSliderEl?.addEventListener('input', () => {
        if (remoteAudioEl) {
            remoteAudioEl.volume = Math.max(0, Math.min(1, Number(volumeSliderEl.value || 1)));
        }
    });

    unblockAudioBtn?.addEventListener('click', () => {
        if (!remoteAudioEl) return;
        remoteAudioEl.muted = false;
        remoteAudioEl.play().then(() => {
            if (unblockAudioBtn) unblockAudioBtn.hidden = true;
            setStatus(isSingingMode ? '🎤 En vivo · Modo Canto' : '🟢 En vivo · Voz conectada');
        }).catch(() => {});
    });

    muteBtn?.addEventListener('click', async () => {
        if (!isJoined || !localMicStream) return;
        isMuted = !isMuted;
        localMicStream.getAudioTracks().forEach((t) => {
            t.enabled = !isMuted;
        });
        syncControlsUI();

        try {
            await fetch('/private-chat/voice/state', {
                method: 'POST',
                headers: headersJson(),
                body: JSON.stringify({ muted: isMuted }),
            });
        } catch (_) {}
    });

    modeBtn?.addEventListener('click', async () => {
        isSingingMode = !isSingingMode;
        syncControlsUI();

        if (!isJoined || !localMicStream) return;
        const constraints = getAudioConstraints(isSingingMode);
        const oldTrack = localMicStream.getAudioTracks()[0];

        let applied = false;
        if (oldTrack && typeof oldTrack.applyConstraints === 'function') {
            try {
                await oldTrack.applyConstraints(constraints);
                applied = true;
            } catch (_) {}
        }

        if (!applied && navigator.mediaDevices?.getUserMedia) {
            try {
                const newStream = await navigator.mediaDevices.getUserMedia({ audio: constraints, video: false });
                const newTrack = newStream.getAudioTracks()[0];
                if (newTrack) {
                    newTrack.enabled = !isMuted;
                    const sender = peerConnection?.getSenders()?.find((s) => s.track?.kind === 'audio');
                    if (sender) await sender.replaceTrack(newTrack);
                    localMicStream.getAudioTracks().forEach((t) => t.stop());
                    localMicStream = newStream;
                    startMicMeter(localMicStream);
                }
            } catch (_) {}
        }

        if (peerConnection?.connectionState === 'connected') {
            setStatus(isSingingMode ? '🎤 En vivo · Modo Canto' : '🟢 En vivo · Voz conectada');
        }
        setFeedback?.(isSingingMode
            ? '🎤 Modo Canto activado (ideal con audífonos, no recorta tu voz)'
            : '🗣️ Modo Voz activado (cancelación de eco y ruido)');
        setTimeout(() => setFeedback?.(''), 2600);
    });

    function applyVoiceState(voice) {
        if (!voice) return;
        currentVoice = voice;

        if (voice.status !== 'active') {
            if (isJoined) {
                cleanupVoiceMedia();
            }
            syncControlsUI();
            return;
        }

        if (!isJoined) {
            setStatus('🎙️ Sala de voz activa · Únete para hablar/cantar');
        } else if (activeSessionToken && voice.session_token && activeSessionToken !== voice.session_token) {
            // La sesión cambió en el servidor
            cleanupVoiceMedia();
        }
        syncControlsUI();
    }

    return {
        applyVoiceState,
        isVoiceActive: () => isJoined,
        cleanupOnClose: () => {
            if (isJoined) {
                leaveVoice({ silent: true });
            } else {
                cleanupVoiceMedia();
                syncControlsUI();
            }
        },
    };
}
