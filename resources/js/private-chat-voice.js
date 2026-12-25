// ═══════════════════════════════════════════════════════════════════════════
//  SALA DE VOZ EN VIVO BIDIRECCIONAL (WEBRTC FULL-DUPLEX PARA HABLAR Y CANTAR)
//  Estable con música de fondo (YouTube / Video) sin atenuar ni cortar la voz
// ═══════════════════════════════════════════════════════════════════════════

function preferOpusVoiceSdp(sdp, { musicMode = false } = {}) {
    if (!sdp || typeof sdp !== 'string') return sdp;
    try {
        const lines = sdp.split('\r\n');
        const opusLine = lines.find((l) => /^a=rtpmap:\d+\s+opus\/48000/i.test(l));
        if (!opusLine) return sdp;
        const ptMatch = opusLine.match(/^a=rtpmap:(\d+)\s+opus/i);
        if (!ptMatch) return sdp;
        const pt = ptMatch[1];
        const fmtpPrefix = `a=fmtp:${pt} `;
        const targetBitrate = musicMode ? 128000 : 96000;
        return lines.map((line) => {
            if (!line.startsWith(fmtpPrefix)) return line;
            const rawParams = line.slice(fmtpPrefix.length).split(';').filter(Boolean);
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
            map.set('maxaveragebitrate', String(targetBitrate));
            return fmtpPrefix + Array.from(map.entries()).map(([k, v]) => `${k}=${v}`).join(';');
        }).join('\r\n');
    } catch (_) {
        return sdp;
    }
}

async function applyAudioSenderBitrate(pc, musicMode = false) {
    if (!pc || typeof pc.getSenders !== 'function') return;
    const bitrate = musicMode ? 128000 : 96000;
    for (const sender of pc.getSenders()) {
        if (sender.track?.kind !== 'audio' || typeof sender.getParameters !== 'function' || typeof sender.setParameters !== 'function') {
            continue;
        }
        try {
            const params = sender.getParameters();
            if (!Array.isArray(params.encodings) || params.encodings.length === 0) {
                params.encodings = [{}];
            }
            params.encodings[0].maxBitrate = bitrate;
            params.encodings[0].priority = 'high';
            params.encodings[0].networkPriority = 'high';
            await sender.setParameters(params);
        } catch (_) {}
    }
}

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
    const speakerBtn = document.getElementById('pchat-vcall-speaker-btn');
    const netPillEl = document.getElementById('pchat-vcall-net-pill');
    const unblockAudioBtn = document.getElementById('pchat-vcall-unblock-btn');
    const volumeWrapEl = document.getElementById('pchat-vcall-vol-wrap');
    const volumeSliderEl = document.getElementById('pchat-vcall-volume');
    const hangupBtn = document.getElementById('pchat-vcall-hangup-btn');
    const remoteAudioEl = document.getElementById('pchat-vcall-remote-audio');

    let currentVoice = { status: 'idle' };
    let iceServers = [
        {
            urls: [
                'stun:stun.l.google.com:19302',
                'stun:stun1.l.google.com:19302',
                'stun:stun.cloudflare.com:3478',
            ],
        },
    ];

    let isJoined = false;
    let isMuted = false;
    let isSingingMode = false;
    let isSpeakerBoostOn = true;
    // Ducking DESACTIVADO por defecto: la música de fondo (YouTube) NO disminuye la voz ni se corta
    let isDuckingEnabled = false;
    let lastLocalSpeaking = false;
    let speakingHoldUntil = 0;
    let isBusy = false;

    let localMicStream = null;
    let peerConnection = null;
    let activeSessionToken = null;
    let signalPollTimer = null;
    let isSignalPollInFlight = false;
    let lastSignalId = 0;
    let pendingIceCandidates = [];
    let makingOffer = false;
    let ignoreOffer = false;
    let iceRestartTimer = null;
    let handshakeWatchdogTimer = null;
    let statsMonitorTimer = null;

    // Medidor visual de micrófono + Pipeline Web Audio API para voz clara sobre música
    let meterAudioCtx = null;
    let meterTimer = null;
    let playbackAudioCtx = null;
    let playbackSource = null;
    let playbackGainNode = null;
    let usingWebAudioPlayback = false;
    let attachedAudioTrackId = null;

    function headersJson() {
        return {
            'Content-Type': 'application/json',
            'X-CSRF-TOKEN': getCsrf(),
            'Accept': 'application/json',
        };
    }

    function getAudioConstraints(musicFriendly = false) {
        if (musicFriendly) {
            return {
                echoCancellation: false,
                noiseSuppression: false,
                autoGainControl: false,
                googAutoGainControl: false,
                googHighpassFilter: false,
                channelCount: 1,
                sampleRate: 48000,
                sampleSize: 16,
            };
        }
        // Mantener autoGainControl en false evita que Chrome baje/bombee tu voz cuando suena YouTube
        return {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: false,
            googAutoGainControl: false,
            channelCount: 1,
            sampleRate: 48000,
            sampleSize: 16,
        };
    }

    function setStatus(text) {
        if (statusTextEl) statusTextEl.textContent = text;
    }

    function currentTargetGain() {
        const raw = volumeSliderEl ? Number(volumeSliderEl.value) : 1.25;
        const base = Math.max(0, Math.min(2, isNaN(raw) ? 1.25 : raw));
        if (base === 0) return 0;
        return isSpeakerBoostOn ? base : Math.min(0.85, base * 0.72);
    }

    function isWebAudioRunning() {
        return Boolean(usingWebAudioPlayback && playbackGainNode && playbackAudioCtx?.state === 'running');
    }

    function applyOutputGain(val = currentTargetGain()) {
        const g = Math.max(0, Math.min(2, Number(val) || 0));
        const useWebAudioOnly = isWebAudioRunning();

        if (playbackGainNode && playbackAudioCtx) {
            // Ruta ÚNICA sin doble fase: cuando Web Audio está activo reproduce por Web Audio
            // y silencia la salida directa de <audio> para evitar cancelación o eco metálico.
            const targetWebGain = useWebAudioOnly ? g : 0;
            try {
                playbackGainNode.gain.setTargetAtTime(targetWebGain, playbackAudioCtx.currentTime, 0.02);
            } catch (_) {
                playbackGainNode.gain.value = targetWebGain;
            }
        }
        if (remoteAudioEl) {
            remoteAudioEl.muted = useWebAudioOnly;
            remoteAudioEl.volume = useWebAudioOnly ? 0 : Math.max(0, Math.min(1, g));
        }
    }

    async function applyAudioSink() {
        try {
            if (navigator.mediaDevices?.enumerateDevices) {
                const devices = await navigator.mediaDevices.enumerateDevices();
                const outputs = devices.filter((d) => d.kind === 'audiooutput' && d.deviceId);
                if (outputs.length > 0) {
                    const preferred = isSpeakerBoostOn
                        ? (outputs.find((d) => /speaker|altavoz/i.test(d.label || '')) || outputs.find((d) => d.deviceId === 'default') || outputs[0])
                        : (outputs.find((d) => /earpiece|auricular|communications|handset/i.test(d.label || '')) || outputs.find((d) => d.deviceId === 'default') || outputs[0]);
                    if (preferred?.deviceId) {
                        if (remoteAudioEl && typeof remoteAudioEl.setSinkId === 'function') {
                            remoteAudioEl.setSinkId(preferred.deviceId).catch(() => {});
                        }
                        if (playbackAudioCtx && typeof playbackAudioCtx.setSinkId === 'function') {
                            playbackAudioCtx.setSinkId(preferred.deviceId).catch(() => {});
                        }
                    }
                }
            }
        } catch (_) {}
    }

    function teardownPlaybackPipeline() {
        usingWebAudioPlayback = false;
        attachedAudioTrackId = null;
        if (playbackSource) {
            try { playbackSource.disconnect(); } catch (_) {}
            playbackSource = null;
        }
        playbackGainNode = null;
        if (playbackAudioCtx) {
            try { playbackAudioCtx.close(); } catch (_) {}
            playbackAudioCtx = null;
        }
    }

    function attachRemoteVoiceStream(targetStream) {
        if (!remoteAudioEl || !targetStream) return;
        const audioTracks = targetStream.getAudioTracks();
        audioTracks.forEach((t) => {
            try { t.enabled = true; } catch (_) {}
        });
        const firstTrackId = audioTracks[0]?.id || null;
        if (firstTrackId && attachedAudioTrackId === firstTrackId && remoteAudioEl.srcObject) {
            return;
        }
        teardownPlaybackPipeline();
        attachedAudioTrackId = firstTrackId;

        const cleanStream = audioTracks.length > 0 ? new MediaStream(audioTracks) : targetStream;
        remoteAudioEl.srcObject = cleanStream;
        remoteAudioEl.muted = false;
        remoteAudioEl.volume = Math.max(0, Math.min(1, currentTargetGain()));

        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) {
            try {
                playbackAudioCtx = new Ctx({ latencyHint: 'interactive' });
                if (playbackAudioCtx.state === 'suspended') {
                    playbackAudioCtx.resume().catch(() => {});
                }
                const source = playbackAudioCtx.createMediaStreamSource(cleanStream);
                const highpass = playbackAudioCtx.createBiquadFilter();
                highpass.type = 'highpass';
                highpass.frequency.value = 75;

                // Compresor suave para mantener voz nítida sin distorsión
                const compressor = playbackAudioCtx.createDynamicsCompressor();
                compressor.threshold.value = -20;
                compressor.knee.value = 18;
                compressor.ratio.value = 3.2;
                compressor.attack.value = 0.004;
                compressor.release.value = 0.16;

                const gain = playbackAudioCtx.createGain();
                gain.gain.value = playbackAudioCtx.state === 'running' ? currentTargetGain() : 0;

                source.connect(highpass);
                highpass.connect(compressor);
                compressor.connect(gain);
                gain.connect(playbackAudioCtx.destination);

                playbackSource = source;
                playbackGainNode = gain;
                usingWebAudioPlayback = true;
            } catch (_) {
                teardownPlaybackPipeline();
            }
        }

        applyAudioSink();
        remoteAudioEl.play().then(() => {
            if (playbackAudioCtx && playbackAudioCtx.state === 'suspended') {
                return playbackAudioCtx.resume().catch(() => {});
            }
        }).finally(() => {
            applyOutputGain();
            if (unblockAudioBtn) unblockAudioBtn.hidden = true;
        }).catch(() => {
            applyOutputGain();
            if (unblockAudioBtn) {
                unblockAudioBtn.hidden = false;
                setStatus('🔇 Toca "Activar sonido" para oír');
            }
        });
    }

    function syncControlsUI() {
        if (headerVoiceBtn) {
            headerVoiceBtn.classList.toggle('is-live', isJoined);
            headerVoiceBtn.classList.toggle('is-ringing', !isJoined && currentVoice?.status === 'active');
            headerVoiceBtn.title = isJoined
                ? 'Audio compartido en vivo activo (clic para salir)'
                : (currentVoice?.status === 'active' ? 'Unirse al audio compartido' : 'Audio compartido en vivo (ideal con Cine/YouTube)');
        }

        if (muteBtn) {
            muteBtn.hidden = !isJoined;
            muteBtn.textContent = isMuted ? '🔇 Silenciado' : '🎙️ Mic activo';
            muteBtn.classList.toggle('is-muted', isMuted);
        }

        if (modeBtn) {
            modeBtn.hidden = !isJoined;
            modeBtn.textContent = isSingingMode ? '🎤 Con Música' : '🗣️ Voz Nítida';
            modeBtn.classList.toggle('is-singing', isSingingMode);
            modeBtn.title = isSingingMode
                ? 'Modo Música/Canto (sin recorte ni filtros que bajen la voz, ideal con audífonos)'
                : 'Modo Voz Nítida (anti-eco sin compresión de volumen)';
        }

        if (duckBtn) {
            duckBtn.hidden = !isJoined;
            duckBtn.classList.toggle('is-duck-on', isDuckingEnabled);
            duckBtn.textContent = isDuckingEnabled ? '🎚️ Ducking ON' : '🎚️ Música 100%';
            duckBtn.title = isDuckingEnabled
                ? 'Baja la música al hablar (clic para dejar música al 100%)'
                : 'Música y voz estables sin bajar volumen (clic para activar ducking)';
        }

        if (speakerBtn) {
            speakerBtn.hidden = !isJoined;
            speakerBtn.textContent = isSpeakerBoostOn ? '🔊 Altavoz' : '🎧 Auricular';
            speakerBtn.classList.toggle('is-speaker-on', isSpeakerBoostOn);
            speakerBtn.setAttribute('aria-pressed', isSpeakerBoostOn ? 'true' : 'false');
        }

        if (netPillEl) {
            netPillEl.hidden = !isJoined;
            if (!isJoined) {
                netPillEl.textContent = '';
                netPillEl.className = 'pchat-vcall-net-pill';
            }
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
        if (meterAudioCtx) {
            try { meterAudioCtx.close(); } catch (_) {}
            meterAudioCtx = null;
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
            meterAudioCtx = new Ctx();
            const source = meterAudioCtx.createMediaStreamSource(stream);
            const analyser = meterAudioCtx.createAnalyser();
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

    function stopStatsMonitor() {
        if (statsMonitorTimer) {
            clearInterval(statsMonitorTimer);
            statsMonitorTimer = null;
        }
    }

    function startStatsMonitor(pc) {
        stopStatsMonitor();
        if (!pc || typeof pc.getStats !== 'function') return;
        const sample = async () => {
            if (!isJoined || peerConnection !== pc || !netPillEl) {
                stopStatsMonitor();
                return;
            }
            try {
                const stats = await pc.getStats();
                let activePair = null;
                const localCandidates = new Map();
                stats.forEach((report) => {
                    if (report.type === 'local-candidate') {
                        localCandidates.set(report.id, report);
                    }
                    if (report.type === 'candidate-pair' && report.state === 'succeeded' && (report.nominated || !activePair)) {
                        activePair = report;
                    }
                });
                if (activePair) {
                    const lc = localCandidates.get(activePair.localCandidateId);
                    const isRelay = lc?.candidateType === 'relay';
                    const rttMs = typeof activePair.currentRoundTripTime === 'number'
                        ? Math.round(activePair.currentRoundTripTime * 1000)
                        : null;
                    const modeTag = isRelay ? '🛡️ TURN Relay' : '⚡ P2P Directo';
                    netPillEl.hidden = false;
                    netPillEl.textContent = rttMs !== null ? `${modeTag} · ${rttMs}ms` : modeTag;
                    netPillEl.className = `pchat-vcall-net-pill ${isRelay ? 'is-relay' : 'is-p2p'}`;
                } else if (pc.connectionState === 'failed' && !hasTurnConfigured()) {
                    netPillEl.hidden = false;
                    netPillEl.textContent = '⚠️ Sin TURN (bloqueado en 4G)';
                    netPillEl.className = 'pchat-vcall-net-pill is-warn';
                }
            } catch (_) {}
        };
        sample();
        statsMonitorTimer = setInterval(sample, 4500);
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
        if (handshakeWatchdogTimer) {
            clearTimeout(handshakeWatchdogTimer);
            handshakeWatchdogTimer = null;
        }
        stopStatsMonitor();
    }

    function cleanupVoicePeer() {
        stopSignalPolling();
        teardownPlaybackPipeline();
        pendingIceCandidates = [];
        makingOffer = false;
        ignoreOffer = false;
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
            localMicStream.getTracks().forEach((t) => {
                try { t.stop(); } catch (_) {}
            });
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

    function isPolitePeer() {
        const myRole = getMyRole?.();
        return Boolean(myRole && currentVoice?.host_role && currentVoice.host_role !== myRole);
    }

    function hasTurnConfigured() {
        return Array.isArray(iceServers) && iceServers.some((s) => {
            const urls = Array.isArray(s?.urls) ? s.urls : [s?.urls];
            return urls.some((u) => typeof u === 'string' && /^(turn|turns):/i.test(u));
        });
    }

    function ensureVoicePeerConnection(sessionToken) {
        if (peerConnection && activeSessionToken === sessionToken && peerConnection.signalingState !== 'closed') {
            return peerConnection;
        }

        cleanupVoicePeer();
        activeSessionToken = sessionToken;

        const pc = new RTCPeerConnection({ iceServers, iceCandidatePoolSize: 6 });
        peerConnection = pc;

        if (localMicStream) {
            localMicStream.getAudioTracks().forEach((track) => {
                track.enabled = !isMuted;
                pc.addTrack(track, localMicStream);
            });
        }

        pc.onnegotiationneeded = async () => {
            // La negociación inicial la dirige explícitamente joinOrStartVoice / ready para evitar doble Offer
            if (!isJoined || activeSessionToken !== sessionToken || isPolitePeer() || makingOffer) return;
            if (!pc.currentLocalDescription) return;
            try {
                makingOffer = true;
                const offer = await pc.createOffer({ offerToReceiveAudio: true });
                const tunedOffer = new RTCSessionDescription({
                    type: offer.type,
                    sdp: preferOpusVoiceSdp(offer.sdp, { musicMode: isSingingMode }),
                });
                await pc.setLocalDescription(tunedOffer);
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
            const iceSt = pc.iceConnectionState;
            if ((iceSt === 'failed' || iceSt === 'disconnected') && isJoined && activeSessionToken === sessionToken) {
                if (!isPolitePeer() && !iceRestartTimer) {
                    iceRestartTimer = setTimeout(async () => {
                        iceRestartTimer = null;
                        if (!isJoined || !peerConnection || peerConnection.iceConnectionState === 'connected') return;
                        try {
                            makingOffer = true;
                            const offer = await peerConnection.createOffer({ iceRestart: true, offerToReceiveAudio: true });
                            const tunedOffer = new RTCSessionDescription({
                                type: offer.type,
                                sdp: preferOpusVoiceSdp(offer.sdp, { musicMode: isSingingMode }),
                            });
                            await peerConnection.setLocalDescription(tunedOffer);
                            await sendRtcSignal(sessionToken, 'offer', peerConnection.localDescription.toJSON());
                        } catch (_) {
                        } finally {
                            makingOffer = false;
                        }
                    }, 1500);
                }
            }
        };

        pc.onconnectionstatechange = () => {
            const st = pc.connectionState;
            if (st === 'connected') {
                if (iceRestartTimer) { clearTimeout(iceRestartTimer); iceRestartTimer = null; }
                if (handshakeWatchdogTimer) { clearTimeout(handshakeWatchdogTimer); handshakeWatchdogTimer = null; }
                setStatus(isSingingMode ? '🎤 En vivo · Audio HD Música' : '🟢 En vivo · Voz HD Conectada');
                applyAudioSenderBitrate(pc, isSingingMode);
                startStatsMonitor(pc);
                if (remoteAudioEl && remoteAudioEl.srcObject && remoteAudioEl.paused) {
                    remoteAudioEl.muted = false;
                    remoteAudioEl.play().finally(() => applyOutputGain()).catch(() => {
                        if (unblockAudioBtn) unblockAudioBtn.hidden = false;
                    });
                } else {
                    applyOutputGain();
                }
            } else if (st === 'connecting') {
                setStatus('🟡 Conectando audio...');
            } else if (st === 'failed') {
                stopStatsMonitor();
                setStatus(hasTurnConfigured()
                    ? '🟠 Reconectando audio...'
                    : '⚠️ Red bloqueó P2P (configura TURN en Admin)');
                if (netPillEl) {
                    netPillEl.hidden = false;
                    netPillEl.textContent = hasTurnConfigured() ? '🟠 Reintentando TURN...' : '⚠️ Sin TURN (4G bloqueado)';
                    netPillEl.className = 'pchat-vcall-net-pill is-warn';
                }
            } else if (st === 'disconnected') {
                setStatus('🟠 Reconectando voz...');
            }
        };

        pc.ontrack = (ev) => {
            const [remoteStream] = ev.streams;
            const targetStream = remoteStream || new MediaStream([ev.track]);
            attachRemoteVoiceStream(targetStream);
        };

        return pc;
    }

    async function emitOffer(sessionToken, { iceRestart = false } = {}) {
        const pc = ensureVoicePeerConnection(sessionToken);
        try {
            makingOffer = true;
            const offer = await pc.createOffer({ offerToReceiveAudio: true, iceRestart });
            const tunedOffer = new RTCSessionDescription({
                type: offer.type,
                sdp: preferOpusVoiceSdp(offer.sdp, { musicMode: isSingingMode }),
            });
            await pc.setLocalDescription(tunedOffer);
            await sendRtcSignal(sessionToken, 'offer', pc.localDescription.toJSON());
        } finally {
            makingOffer = false;
        }
    }

    async function pollSignalsOnce(sessionToken) {
        if (!isJoined || !activeSessionToken || activeSessionToken !== sessionToken || isSignalPollInFlight) {
            return;
        }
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

    function startSignalPolling(sessionToken, startAfterId = 0) {
        stopSignalPolling();
        lastSignalId = Math.max(0, Number(startAfterId) || 0);
        pollSignalsOnce(sessionToken);

        signalPollTimer = setInterval(() => {
            if (!isJoined || !activeSessionToken || activeSessionToken !== sessionToken) {
                stopSignalPolling();
                return;
            }
            pollSignalsOnce(sessionToken);
        }, 500);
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

        const polite = isPolitePeer();

        if (type === 'ready' && !polite) {
            if (peerConnection && (peerConnection.remoteDescription || peerConnection.iceConnectionState === 'disconnected' || peerConnection.iceConnectionState === 'failed')) {
                cleanupVoicePeer();
            }
            ensureVoicePeerConnection(sessionToken);
            await emitOffer(sessionToken).catch(() => {});
            return;
        }

        const pc = ensureVoicePeerConnection(sessionToken);

        if (type === 'offer' && parsed) {
            const offerCollision = makingOffer || pc.signalingState !== 'stable';
            ignoreOffer = !polite && offerCollision;
            if (ignoreOffer) return;

            if (offerCollision && polite) {
                try { await pc.setLocalDescription({ type: 'rollback' }); } catch (_) {}
            }

            await pc.setRemoteDescription(new RTCSessionDescription(parsed));
            for (const cand of pendingIceCandidates) {
                await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
            }
            pendingIceCandidates = [];

            const answer = await pc.createAnswer();
            const tunedAnswer = new RTCSessionDescription({
                type: answer.type,
                sdp: preferOpusVoiceSdp(answer.sdp, { musicMode: isSingingMode }),
            });
            await pc.setLocalDescription(tunedAnswer);
            await sendRtcSignal(sessionToken, 'answer', pc.localDescription.toJSON());
            applyAudioSenderBitrate(pc, isSingingMode);
            return;
        }

        if (type === 'answer' && parsed) {
            if (pc.signalingState === 'have-local-offer') {
                await pc.setRemoteDescription(new RTCSessionDescription(parsed));
                for (const cand of pendingIceCandidates) {
                    await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
                }
                pendingIceCandidates = [];
                applyAudioSenderBitrate(pc, isSingingMode);
            }
        } else if (type === 'ice' && parsed) {
            try {
                if (pc.remoteDescription && pc.remoteDescription.type) {
                    await pc.addIceCandidate(new RTCIceCandidate(parsed));
                } else {
                    pendingIceCandidates.push(parsed);
                }
            } catch (_) {
                if (!ignoreOffer) { /* ignorar candidato caduco */ }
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
        // Pre-desbloquear <audio> y Web Audio dentro del gesto del usuario
        if (remoteAudioEl) {
            try {
                remoteAudioEl.muted = false;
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
            setFeedback?.('Permite el acceso al micrófono para activar el audio compartido.', true);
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
                setFeedback?.(data?.message || 'No se pudo iniciar el audio compartido.', true);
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
            const startAfterId = Number(data.latest_signal_id || 0);
            syncControlsUI();

            ensureVoicePeerConnection(token);

            if (!isPolitePeer()) {
                setStatus('🟡 Esperando que tu pareja se una...');
                await emitOffer(token);
            } else {
                setStatus('🟡 Conectando audio compartido...');
                await sendRtcSignal(token, 'ready', { ts: Date.now() });
            }

            if (handshakeWatchdogTimer) clearTimeout(handshakeWatchdogTimer);
            handshakeWatchdogTimer = setTimeout(() => {
                handshakeWatchdogTimer = null;
                if (!isJoined || activeSessionToken !== token) return;
                const st = peerConnection?.connectionState;
                if (st === 'connected') return;
                if (isPolitePeer()) {
                    sendRtcSignal(token, 'ready', { ts: Date.now(), retry: true });
                } else {
                    emitOffer(token, { iceRestart: true }).catch(() => {});
                }
            }, 3400);

            startSignalPolling(token, startAfterId);
        } catch (_) {
            cleanupVoiceMedia();
            setFeedback?.('Error de conexión al entrar al audio compartido.', true);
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
                setFeedback?.('Saliste del audio compartido');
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
        applyOutputGain(currentTargetGain());
    });

    unblockAudioBtn?.addEventListener('click', () => {
        const resumeP = (playbackAudioCtx && playbackAudioCtx.state === 'suspended')
            ? playbackAudioCtx.resume().catch(() => {})
            : Promise.resolve();
        resumeP.finally(() => {
            if (remoteAudioEl) {
                remoteAudioEl.muted = false;
                remoteAudioEl.play().finally(() => {
                    applyOutputGain();
                    if (unblockAudioBtn) unblockAudioBtn.hidden = true;
                    setStatus(isSingingMode ? '🎤 En vivo · Audio HD Música' : '🟢 En vivo · Voz HD Conectada');
                }).catch(() => {
                    applyOutputGain();
                });
            }
        });
    });

    speakerBtn?.addEventListener('click', () => {
        isSpeakerBoostOn = !isSpeakerBoostOn;
        syncControlsUI();
        applyAudioSink();
        applyOutputGain();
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
            applyAudioSenderBitrate(peerConnection, isSingingMode);
            setStatus(isSingingMode ? '🎤 En vivo · Audio HD Música' : '🟢 En vivo · Voz HD Conectada');
        }
        setFeedback?.(isSingingMode
            ? '🎤 Modo Música/Canto activado (sin filtros agresivos, ideal con audífonos)'
            : '🗣️ Modo Voz Nítida activado (mantiene el volumen de voz estable con música)');
        setTimeout(() => setFeedback?.(''), 2600);
    });

    function applyVoiceState(voice, serverIce = null) {
        if (Array.isArray(serverIce) && serverIce.length > 0) {
            iceServers = serverIce;
        }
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
            setStatus('🎙️ Audio compartido activo · Únete para hablar juntos');
        } else if (activeSessionToken && voice.session_token && activeSessionToken !== voice.session_token) {
            cleanupVoiceMedia();
        }
        syncControlsUI();
    }

    return {
        applyVoiceState,
        triggerSignalSync: () => {
            if (isJoined && activeSessionToken) {
                pollSignalsOnce(activeSessionToken);
            }
        },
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
