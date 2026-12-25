// ═══════════════════════════════════════════════════════════════════════════
//  CINE SINCRONIZADO (WATCH PARTY) + COMPARTIR PANTALLA / STREAM WEBRTC P2P
//  Compatible con PC (getDisplayMedia + audio), Móvil (YouTube/MP4 + captureStream)
// ═══════════════════════════════════════════════════════════════════════════

export function createPrivateChatTheaterController({ getCsrf, getMyRole, setFeedback }) {
    const toggleBtn = document.getElementById('pchat-theater-btn');
    const panelEl = document.getElementById('pchat-theater-panel');
    const panelCloseBtn = document.getElementById('pchat-theater-panel-close');
    const wpForm = document.getElementById('pchat-theater-wp-form');
    const wpUrlInput = document.getElementById('pchat-theater-url-input');
    const wpTitleInput = document.getElementById('pchat-theater-title-input');
    const wpSearchBtn = document.getElementById('pchat-theater-search-btn');
    const wpQueueAddBtn = document.getElementById('pchat-theater-queue-add-btn');
    const wpSearchResultsEl = document.getElementById('pchat-theater-search-results');
    const queueStripEl = document.getElementById('pchat-theater-queue-strip');
    const queueCountEl = document.getElementById('pchat-theater-queue-count');
    const queueNextBtn = document.getElementById('pchat-theater-queue-next-btn');
    const queueListEl = document.getElementById('pchat-theater-queue-list');
    const btnShareScreen = document.getElementById('pchat-btn-share-screen');
    const localVideoStreamInput = document.getElementById('pchat-local-stream-input');

    // Dock integrado sobre la conversación
    const dockEl = document.getElementById('pchat-theater-dock');
    const dockTitleEl = document.getElementById('pchat-theater-dock-title');
    const dockStatusEl = document.getElementById('pchat-theater-dock-status');
    const dockResyncBtn = document.getElementById('pchat-theater-resync-btn');
    const dockFullscreenBtn = document.getElementById('pchat-theater-fullscreen-btn');
    const dockStopBtn = document.getElementById('pchat-theater-stop-btn');
    const dockViewport = document.getElementById('pchat-theater-viewport');
    const syncTapBtn = document.getElementById('pchat-theater-sync-tap-btn');

    const ytWrapper = document.getElementById('pchat-theater-yt-wrap');
    const wpVideoEl = document.getElementById('pchat-theater-wp-video');
    const wpAudioEl = document.getElementById('pchat-theater-wp-audio');
    const rtcVideoEl = document.getElementById('pchat-theater-rtc-video');
    const rtcJoinBanner = document.getElementById('pchat-theater-rtc-join');
    const rtcJoinBtn = document.getElementById('pchat-theater-rtc-join-btn');
    const localSourceVideoEl = document.getElementById('pchat-theater-local-src');

    // Copia del Reproductor MP3 Flotante dentro del Chat (Sincronizado + 6 audios visibles)
    const musicHeaderBtn = document.getElementById('pchat-music-btn');
    const musicPanelEl = document.getElementById('pchat-music-panel');
    const musicCloseBtn = document.getElementById('pchat-mp-close-btn');
    const musicVinylEl = document.getElementById('pchat-mp-vinyl');
    const musicTitleEl = document.getElementById('pchat-mp-title');
    const musicStatusEl = document.getElementById('pchat-mp-status');
    const musicSyncPillEl = document.getElementById('pchat-mp-sync-pill');
    const musicCurTimeEl = document.getElementById('pchat-mp-cur-time');
    const musicDurTimeEl = document.getElementById('pchat-mp-dur-time');
    const musicSeekEl = document.getElementById('pchat-mp-seek');
    const musicPrevBtn = document.getElementById('pchat-mp-prev-btn');
    const musicPlayBtn = document.getElementById('pchat-mp-play-btn');
    const musicNextBtn = document.getElementById('pchat-mp-next-btn');
    const musicLoopBtn = document.getElementById('pchat-mp-loop-btn');
    const musicResyncBtn = document.getElementById('pchat-mp-resync-btn');
    const musicMuteBtn = document.getElementById('pchat-mp-mute-btn');
    const musicVolSlider = document.getElementById('pchat-mp-volume');
    const musicStopBtn = document.getElementById('pchat-mp-stop-btn');
    const musicSearchInput = document.getElementById('pchat-mp-search');
    const musicUploadInput = document.getElementById('pchat-mp-upload-input');
    const musicRefreshBtn = document.getElementById('pchat-mp-refresh-btn');
    const musicUrlForm = document.getElementById('pchat-mp-url-form');
    const musicUrlInput = document.getElementById('pchat-mp-url-input');
    const musicTitleInput = document.getElementById('pchat-mp-title-input');
    const musicListCountEl = document.getElementById('pchat-mp-list-count');
    const musicTrackListEl = document.getElementById('pchat-mp-track-list');

    // Mini barra compacta de música MP3 sincronizada dentro del chat
    const musicMiniBar = document.getElementById('pchat-music-mini-bar');
    const musicMiniOpenBtn = document.getElementById('pchat-mmini-open-btn');
    const musicMiniDiscEl = document.getElementById('pchat-mmini-disc');
    const musicMiniTitleEl = document.getElementById('pchat-mmini-title');
    const musicMiniTimeEl = document.getElementById('pchat-mmini-time');
    const musicMiniPrevBtn = document.getElementById('pchat-mmini-prev-btn');
    const musicMiniPlayBtn = document.getElementById('pchat-mmini-play-btn');
    const musicMiniNextBtn = document.getElementById('pchat-mmini-next-btn');
    const musicMiniStopBtn = document.getElementById('pchat-mmini-stop-btn');

    let savedTracks = [];
    let isTracksLoaded = false;
    let lastTracksFetchVersion = -1;
    let isMusicLoopOn = false;
    let isMusicLocalMuted = false;
    let localMusicVolume = 0.9;
    let isAudioSeekDragging = false;
    let wpAudioDriftTimer = null;
    let wpAudioPendingApply = null;
    let wpAudioAppliedRate = 1;

    let currentTheater = { mode: 'idle', version: 0 };
    let iceServers = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];

    // Estado YouTube & MP4 Watch Party
    let ytCurrentVideoId = null;
    let ytMountingVideoId = null;
    let ytAutoplayCheckTimer = null;
    let ytAutoplayMutedFallback = false;
    let ytKnownState = -1; // 0=ended, 1=playing, 2=paused, 3=buffering
    let ytApiReadyPromise = null;
    let ytPlayerInstance = null;
    let ytWatchdogTimer = null;
    let ytLastSampleTime = 0;
    let ytLastSampleTs = 0;
    let ytPendingSeekAfterBuffer = null;
    let ytLastProgPlayAt = 0;
    let ytPlayingSinceProgPlay = false;
    let ytSeekLeadSec = 0.35; // adelanto adaptativo al buscar (compensa el buffering tras el seek)
    let pendingLeadCalibration = null;
    let lastSyncedVersion = 0;
    let suppressRemoteSyncEventsUntil = 0;
    let lastSyncSentAt = 0;
    let trailingSyncTimer = null;
    let pendingSyncPayload = null;
    let inFlightSyncPayload = null;
    let isSyncInFlight = false;

    // Control de versiones: descartar respuestas viejas/fuera de orden (causaban saltos hacia atrás)
    let highestSeenVersion = 0;
    let lastAcceptedServerMs = 0;

    // Reloj compartido estilo NTP: offset entre el reloj local y el del servidor
    const clockSamples = [];
    let clockOffsetMs = null;
    let bestRttMs = 250;

    // Ancla del timeline compartido: posición exacta en server_time_ms
    let anchorPos = 0;
    let anchorServerMs = 0;
    let anchorLocalRecvMs = 0;

    // Seeks programáticos (para no confundirlos con acciones del usuario)
    let lastProgSeekTarget = null;
    let lastProgSeekAt = 0;
    let lastDriftCorrectionAt = 0;
    let driftStrikeCount = 0;

    // HTML5 MP4/WebM
    let html5DriftTimer = null;
    let html5AppliedRate = 1;
    let html5PendingApply = null;

    // Estado WebRTC P2P
    let peerConnection = null;
    let localStream = null;
    let activeRtcSessionToken = null;
    let signalPollTimer = null;
    let lastSignalId = 0;
    let pendingIceCandidates = [];
    let isRtcPresenter = false;
    let hasJoinedRtcSession = false;

    function headersJson() {
        return {
            'Content-Type': 'application/json',
            'X-CSRF-TOKEN': getCsrf(),
            'Accept': 'application/json',
        };
    }

    function togglePanel(forceState = null) {
        if (!panelEl) return;
        const nextHidden = forceState === null ? !panelEl.hidden : !forceState;
        panelEl.hidden = nextHidden;
        if (!nextHidden) {
            ensureYouTubeIframeApi();
        }
    }

    toggleBtn?.addEventListener('click', () => {
        if (musicPanelEl) musicPanelEl.hidden = true;
        togglePanel();
    });
    panelCloseBtn?.addEventListener('click', () => togglePanel(false));

    function toggleMusicPanel(forceState = null) {
        if (!musicPanelEl) return;
        const nextHidden = forceState === null ? !musicPanelEl.hidden : !forceState;
        musicPanelEl.hidden = nextHidden;
        if (!nextHidden) {
            if (panelEl) panelEl.hidden = true;
            if (!isTracksLoaded) loadSavedMusicTracks();
        }
        syncMusicMiniBarVisibility();
    }

    function syncMusicMiniBarVisibility() {
        if (!musicMiniBar) return;
        const isMusicSession = currentTheater?.mode === 'watch_party' && currentTheater?.media_kind === 'audio_url';
        const showMini = Boolean(isMusicSession && (!musicPanelEl || musicPanelEl.hidden));
        musicMiniBar.hidden = !showMini;
    }

    musicHeaderBtn?.addEventListener('click', () => toggleMusicPanel());
    musicCloseBtn?.addEventListener('click', () => toggleMusicPanel(false));
    musicMiniOpenBtn?.addEventListener('click', () => toggleMusicPanel(true));

    dockFullscreenBtn?.addEventListener('click', () => {
        if (!dockViewport) return;
        if (document.fullscreenElement) {
            document.exitFullscreen?.().catch(() => {});
        } else {
            dockViewport.requestFullscreen?.().catch(() => {
                rtcVideoEl?.requestFullscreen?.().catch(() => {});
                wpVideoEl?.requestFullscreen?.().catch(() => {});
            });
        }
    });

    // ── CARGA DE YOUTUBE IFRAME API PARA SYNC PRECISO ────────────────────────
    function ensureYouTubeIframeApi() {
        if (window.YT && window.YT.Player) {
            return Promise.resolve(window.YT);
        }
        if (ytApiReadyPromise) return ytApiReadyPromise;

        ytApiReadyPromise = new Promise((resolve) => {
            let settled = false;
            const finish = (yt) => {
                if (settled) return;
                settled = true;
                resolve(yt || null);
            };
            const prevReady = window.onYouTubeIframeAPIReady;
            window.onYouTubeIframeAPIReady = () => {
                if (typeof prevReady === 'function') prevReady();
                finish(window.YT);
            };
            if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
                const tag = document.createElement('script');
                tag.src = 'https://www.youtube.com/iframe_api';
                tag.onerror = () => finish(null);
                document.head.appendChild(tag);
            }
            const checkTimer = setInterval(() => {
                if (window.YT && window.YT.Player) {
                    clearInterval(checkTimer);
                    finish(window.YT);
                }
            }, 250);
            setTimeout(() => {
                clearInterval(checkTimer);
                if (!(window.YT && window.YT.Player)) {
                    ytApiReadyPromise = null;
                    finish(null);
                }
            }, 6500);
        });
        return ytApiReadyPromise;
    }

    // ── RELOJ COMPARTIDO Y TIMELINE ÚNICO PARA AMBOS PARTICIPANTES ───────────
    // Cada respuesta del servidor trae server_time_ms. Midiendo el tiempo de ida y vuelta (RTT)
    // estimamos el desfase entre el reloj del celular y el del servidor (como NTP). Así ambos
    // calculan exactamente la misma posición del video, sin depender de que sus relojes coincidan.
    function noteServerClock(serverMs, t0, t1) {
        const s = Number(serverMs || 0);
        if (!s || !t0 || !t1 || t1 < t0) return;
        const rtt = t1 - t0;
        if (rtt > 8000) return;
        clockSamples.push({ offset: s - ((t0 + t1) / 2), rtt, at: t1 });
        while (clockSamples.length > 16) clockSamples.shift();
        const fresh = clockSamples.filter((c) => t1 - c.at < 180000);
        if (fresh.length === 0) return;
        const best = fresh.reduce((a, b) => (b.rtt < a.rtt ? b : a), fresh[0]);
        clockOffsetMs = best.offset;
        bestRttMs = best.rtt;
    }

    function serverNowMs() {
        return clockOffsetMs === null ? null : Date.now() + clockOffsetMs;
    }

    function sharedRate() {
        return Math.max(0.25, Math.min(2.5, Number(currentTheater?.playback_rate || 1)));
    }

    function sharedTargetPosition() {
        if (!currentTheater?.is_playing) return Math.max(0, anchorPos);
        const sNow = serverNowMs();
        let elapsedMs;
        if (sNow !== null && anchorServerMs) {
            elapsedMs = sNow - anchorServerMs;
        } else {
            // Respaldo sin muestra de reloj: tiempo local desde que llegó la respuesta + media latencia
            elapsedMs = (Date.now() - anchorLocalRecvMs) + Math.min(400, bestRttMs / 2);
        }
        elapsedMs = Math.max(0, Math.min(6 * 3600 * 1000, elapsedMs));
        return Math.max(0, anchorPos + (elapsedMs / 1000) * sharedRate());
    }

    function acceptTheaterPayload(theater, timing = null) {
        if (!theater) return false;
        if (timing && timing.t0 && timing.t1) {
            noteServerClock(theater.server_time_ms, timing.t0, timing.t1);
        }
        const v = Number(theater.version || 0);
        const sMs = Number(theater.server_time_ms || 0);

        if (v < highestSeenVersion) {
            // Respuesta vieja que llegó tarde (poll en vuelo): NO aplicar o el video retrocede
            const looksLikeServerReset = sMs && lastAcceptedServerMs && (sMs - lastAcceptedServerMs) > 20000;
            if (!looksLikeServerReset) return false;
        } else if (v === highestSeenVersion && sMs && lastAcceptedServerMs && sMs < lastAcceptedServerMs) {
            return false;
        }

        highestSeenVersion = v;
        if (sMs) lastAcceptedServerMs = sMs;
        currentTheater = theater;
        anchorPos = Math.max(0, Number(theater.playback_position || 0));
        anchorServerMs = sMs;
        anchorLocalRecvMs = (timing && timing.t1) || Date.now();
        return true;
    }

    function sharedIntentPlaying() {
        if (pendingSyncPayload) return pendingSyncPayload.is_playing;
        if (inFlightSyncPayload) return inFlightSyncPayload.is_playing;
        return Boolean(currentTheater?.is_playing);
    }

    function intendedSharedRate() {
        if (pendingSyncPayload) return pendingSyncPayload.playback_rate;
        if (inFlightSyncPayload) return inFlightSyncPayload.playback_rate;
        return sharedRate();
    }

    function hasLocalSyncPending() {
        return Boolean(pendingSyncPayload || inFlightSyncPayload);
    }

    function markProgrammaticSeek(target) {
        lastProgSeekTarget = Math.max(0, Number(target) || 0);
        lastProgSeekAt = Date.now();
    }

    function isNearProgrammaticSeek(pos) {
        if (lastProgSeekTarget === null) return false;
        const ageSec = (Date.now() - lastProgSeekAt) / 1000;
        if (ageSec > 8) return false;
        const lo = lastProgSeekTarget - 2.5;
        const hi = lastProgSeekTarget + 2.5 + (ageSec * sharedRate());
        return pos >= lo && pos <= hi;
    }

    function stopYtWatchdog() {
        if (ytWatchdogTimer) {
            clearInterval(ytWatchdogTimer);
            ytWatchdogTimer = null;
        }
        ytPendingSeekAfterBuffer = null;
        driftStrikeCount = 0;
        pendingLeadCalibration = null;
    }

    function clearPendingSyncTimers() {
        if (trailingSyncTimer) {
            clearTimeout(trailingSyncTimer);
            trailingSyncTimer = null;
        }
        pendingSyncPayload = null;
    }

    function ytProgrammaticSeek(target) {
        if (!ytPlayerInstance || typeof ytPlayerInstance.seekTo !== 'function') return;
        const t = Math.max(0, Number(target) || 0);
        markProgrammaticSeek(t);
        suppressRemoteSyncEventsUntil = Math.max(suppressRemoteSyncEventsUntil, Date.now() + 1200);
        ytPendingSeekAfterBuffer = null;
        try { ytPlayerInstance.seekTo(t, true); } catch (_) {}
        ytLastSampleTime = t;
        ytLastSampleTs = Date.now();
    }

    function startYtWatchdog() {
        stopYtWatchdog();
        ytLastSampleTime = typeof ytPlayerInstance?.getCurrentTime === 'function'
            ? Number(ytPlayerInstance.getCurrentTime() || 0)
            : 0;
        ytLastSampleTs = Date.now();

        ytWatchdogTimer = setInterval(() => {
            if (!ytPlayerInstance || ytWrapper?.hidden || currentTheater.mode !== 'watch_party') return;
            if (typeof ytPlayerInstance.getCurrentTime !== 'function' || typeof ytPlayerInstance.getPlayerState !== 'function') return;

            const now = Date.now();
            const curTime = Number(ytPlayerInstance.getCurrentTime() || 0);
            const state = ytPlayerInstance.getPlayerState();
            const rate = typeof ytPlayerInstance.getPlaybackRate === 'function'
                ? Number(ytPlayerInstance.getPlaybackRate() || 1)
                : 1;

            const dt = (now - ytLastSampleTs) / 1000;
            const expected = state === 1
                ? ytLastSampleTime + (Math.max(0, dt) * rate)
                : ytLastSampleTime;
            const jumped = dt > 0 && dt < 3.0 && Math.abs(curTime - expected) > 1.8;

            // Salto manual en la barra de YouTube (no provocado por nuestra sincronización)
            if (jumped && !isNearProgrammaticSeek(curTime)) {
                if (state === 3) {
                    ytPendingSeekAfterBuffer = curTime;
                } else if (state === 1 || state === 2) {
                    ytPendingSeekAfterBuffer = null;
                    ytLastSampleTime = curTime;
                    ytLastSampleTs = now;
                    scheduleWatchPartySync(state === 1, curTime, intendedSharedRate(), { immediate: true });
                    return;
                }
            }

            ytLastSampleTime = curTime;
            ytLastSampleTs = now;
            if (ytAutoplayMutedFallback && typeof ytPlayerInstance.isMuted === 'function' && !ytPlayerInstance.isMuted()) {
                ytAutoplayMutedFallback = false;
                if (syncTapBtn) {
                    syncTapBtn.hidden = true;
                    syncTapBtn.textContent = '🔊 Toca aquí para sincronizar audio/video con tu pareja';
                }
            }
            maybeCorrectYouTubeDrift(state, curTime, now);
        }, 400);
    }

    // Corrección continua: si este dispositivo se atrasó (buffering, red lenta) se ADELANTA al
    // timeline compartido, en lugar de arrastrar a la pareja hacia atrás.
    function maybeCorrectYouTubeDrift(state, curTime, now) {
        if (state !== 1 || !currentTheater.is_playing || hasLocalSyncPending()) {
            driftStrikeCount = 0;
            return;
        }
        if (now < suppressRemoteSyncEventsUntil) return;
        if (syncTapBtn && !syncTapBtn.hidden && !ytAutoplayMutedFallback) return;

        const target = sharedTargetPosition();
        const duration = typeof ytPlayerInstance.getDuration === 'function'
            ? Number(ytPlayerInstance.getDuration() || 0)
            : 0;
        if (duration > 2 && target >= duration - 1.5) return;

        const drift = curTime - target; // + adelantado / - atrasado

        if (pendingLeadCalibration && now - pendingLeadCalibration.at > 1800) {
            if (Math.abs(drift) < 3) {
                ytSeekLeadSec = Math.max(0, Math.min(2.5, ytSeekLeadSec - (drift * 0.6)));
            }
            pendingLeadCalibration = null;
        }

        if (Math.abs(drift) < 0.8) {
            driftStrikeCount = 0;
            return;
        }
        driftStrikeCount += 1;
        if (driftStrikeCount < 2) return;
        if (now - lastDriftCorrectionAt < 3500) return;

        driftStrikeCount = 0;
        lastDriftCorrectionAt = now;
        ytProgrammaticSeek(target + (ytSeekLeadSec * sharedRate()));
        pendingLeadCalibration = { at: now };
    }

    async function mountYouTubeWatchParty(videoId, theater, { force = false } = {}) {
        if (!ytWrapper || !videoId) return;
        stopHtml5DriftLoop();
        ytWrapper.hidden = false;
        if (wpVideoEl && (!wpVideoEl.hidden || wpVideoEl.getAttribute('data-src-url'))) {
            wpVideoEl.pause();
            wpVideoEl.hidden = true;
            wpVideoEl.removeAttribute('data-src-url');
            wpVideoEl.removeAttribute('src');
            try { wpVideoEl.load(); } catch (_) {}
        }
        if (rtcVideoEl) rtcVideoEl.hidden = true;
        if (rtcJoinBanner) rtcJoinBanner.hidden = true;

        if (ytCurrentVideoId === videoId && ytPlayerInstance) {
            syncYouTubePlayback(theater, { force });
            return;
        }
        if (ytMountingVideoId === videoId) {
            return;
        }

        stopYtWatchdog();
        ytCurrentVideoId = videoId;
        ytMountingVideoId = videoId;
        ytAutoplayMutedFallback = false;
        lastSyncedVersion = Number(theater.version || 0);
        if (ytPlayerInstance && typeof ytPlayerInstance.destroy === 'function') {
            try { ytPlayerInstance.destroy(); } catch (_) {}
            ytPlayerInstance = null;
        }
        ytWrapper.innerHTML = '<div id="pchat-yt-player-mount"></div>';

        const YT = await ensureYouTubeIframeApi();
        if (ytCurrentVideoId !== videoId) {
            ytMountingVideoId = null;
            return;
        }

        const initPos = sharedTargetPosition();
        const shouldAutoplay = Boolean(currentTheater.is_playing);
        if (!YT || typeof YT.Player !== 'function') {
            ytMountingVideoId = null;
            const ifr = document.createElement('iframe');
            ifr.id = 'pchat-yt-player-mount';
            ifr.src = `https://www.youtube.com/embed/${encodeURIComponent(videoId)}?playsinline=1&rel=0&modestbranding=1&autoplay=${shouldAutoplay ? 1 : 0}&start=${Math.floor(initPos)}`;
            ifr.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
            ifr.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen; web-share');
            ifr.allowFullscreen = true;
            ytWrapper.innerHTML = '';
            ytWrapper.appendChild(ifr);
            return;
        }

        if (shouldAutoplay) {
            ytLastProgPlayAt = Date.now();
            ytPlayingSinceProgPlay = false;
        }
        ytPlayerInstance = new YT.Player('pchat-yt-player-mount', {
            videoId,
            playerVars: {
                autoplay: shouldAutoplay ? 1 : 0,
                start: Math.floor(initPos),
                playsinline: 1,
                rel: 0,
                modestbranding: 1,
                origin: window.location.origin,
                enablejsapi: 1,
            },
            events: {
                onError: (ev) => {
                    ytMountingVideoId = null;
                    const code = Number(ev?.data || 0);
                    const msg = (code === 101 || code === 150)
                        ? '⚠️ Este video no permite reproducirse fuera de YouTube. Elige otro.'
                        : (code === 153 || code === 152)
                            ? '⚠️ YouTube bloqueó la reproducción (configuración). Recarga la página.'
                            : '⚠️ No se pudo cargar el video de YouTube. Prueba otro.';
                    setStatusLabel(msg);
                },
                onReady: () => {
                    ytMountingVideoId = null;
                    try {
                        const ifr = ytPlayerInstance?.getIframe?.();
                        if (ifr) {
                            ifr.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
                            ifr.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen; web-share');
                        }
                    } catch (_) {}
                    startYtWatchdog();
                    syncYouTubePlayback(currentTheater, { force: true });
                    scheduleAutoplayCheck();
                },
                onPlaybackRateChange: (ev) => {
                    if (currentTheater.mode !== 'watch_party' || !ytPlayerInstance) return;
                    const newRate = Number(ev.data || 1);
                    // Cambio aplicado por nuestra propia sincronización: ignorar
                    if (Math.abs(newRate - intendedSharedRate()) < 0.01) return;
                    if (Date.now() < suppressRemoteSyncEventsUntil) return;
                    const pos = typeof ytPlayerInstance.getCurrentTime === 'function'
                        ? Number(ytPlayerInstance.getCurrentTime() || 0)
                        : 0;
                    const state = typeof ytPlayerInstance.getPlayerState === 'function'
                        ? ytPlayerInstance.getPlayerState()
                        : ytKnownState;
                    scheduleWatchPartySync(state === 1 || (state === 3 && sharedIntentPlaying()), pos, newRate, { immediate: true });
                },
                onStateChange: handleYtStateChange,
            },
        });
        try {
            const ifr = document.getElementById('pchat-yt-player-mount');
            if (ifr && ifr.tagName === 'IFRAME') {
                ifr.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
                ifr.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen; web-share');
            }
        } catch (_) {}
    }

    function handleYtStateChange(ev) {
        if (currentTheater.mode !== 'watch_party' || !ytPlayerInstance) return;

        const stateCode = Number(ev.data);
        ytKnownState = stateCode;
        const now = Date.now();
        const rate = typeof ytPlayerInstance.getPlaybackRate === 'function'
            ? Number(ytPlayerInstance.getPlaybackRate() || 1)
            : 1;
        const pos = typeof ytPlayerInstance.getCurrentTime === 'function'
            ? Number(ytPlayerInstance.getCurrentTime() || 0)
            : 0;

        // 0 = ENDED: si hay cola compartida, avanzar automáticamente al siguiente video; si no, 0:00 pausado
        if (stateCode === 0) {
            ytPendingSeekAfterBuffer = null;
            if (Array.isArray(currentTheater?.queue) && currentTheater.queue.length > 0) {
                advanceSharedQueue();
                return;
            }
            ytProgrammaticSeek(0);
            suppressRemoteSyncEventsUntil = now + 2200;
            try { ytPlayerInstance.pauseVideo?.(); } catch (_) {}
            setStatusLabel('⏸ Video finalizado · Pulsa ▶ para repetir');
            if (sharedIntentPlaying()) {
                scheduleWatchPartySync(false, 0, rate, { immediate: true });
            }
            return;
        }

        // 1 = PLAYING
        if (stateCode === 1) {
            ytPlayingSinceProgPlay = true;
            if (ytAutoplayMutedFallback && typeof ytPlayerInstance.isMuted === 'function' && !ytPlayerInstance.isMuted()) {
                ytAutoplayMutedFallback = false;
            }
            if (syncTapBtn && !ytAutoplayMutedFallback) {
                syncTapBtn.hidden = true;
                syncTapBtn.textContent = '🔊 Toca aquí para sincronizar audio/video con tu pareja';
            }
            const userSeekPos = ytPendingSeekAfterBuffer;
            ytPendingSeekAfterBuffer = null;
            ytLastSampleTime = pos;
            ytLastSampleTs = now;

            // El usuario arrastró la barra mientras cargaba: compartir la nueva posición
            if (userSeekPos !== null && !isNearProgrammaticSeek(userSeekPos)) {
                scheduleWatchPartySync(true, pos, rate, { immediate: true });
                return;
            }
            if (now < suppressRemoteSyncEventsUntil) return;

            if (!sharedIntentPlaying()) {
                // Play real del usuario (estaba en pausa para ambos)
                scheduleWatchPartySync(true, pos, rate);
            } else {
                // Recuperación tras buffering/autoplay: NO reenviar la posición (atrasaría a la pareja).
                // El watchdog lo adelanta al timeline compartido.
                setStatusLabel('▶ Reproduciendo juntos');
            }
            return;
        }

        // 2 = PAUSED
        if (stateCode === 2) {
            ytLastSampleTime = pos;
            ytLastSampleTs = now;
            if (syncTapBtn && !syncTapBtn.hidden) return;
            if (now < suppressRemoteSyncEventsUntil) return;
            // Al minimizar la app/pestaña el navegador pausa solo: no pausar a la pareja
            if (document.hidden) return;
            // Autoplay bloqueado por el navegador: pedir toque en vez de pausar a ambos
            if (!ytPlayingSinceProgPlay && currentTheater.is_playing && now - ytLastProgPlayAt < 4000) {
                if (syncTapBtn) syncTapBtn.hidden = false;
                setStatusLabel('🔇 Toca "Sincronizar" para iniciar con audio');
                return;
            }
            if (sharedIntentPlaying()) {
                scheduleWatchPartySync(false, pos, rate);
            }
        }
    }

    function scheduleAutoplayCheck() {
        if (ytAutoplayCheckTimer) clearTimeout(ytAutoplayCheckTimer);
        ytAutoplayCheckTimer = setTimeout(() => {
            if (!ytPlayerInstance || currentTheater.mode !== 'watch_party' || !currentTheater.is_playing) {
                if (syncTapBtn && !ytAutoplayMutedFallback) syncTapBtn.hidden = true;
                return;
            }
            const st = typeof ytPlayerInstance.getPlayerState === 'function' ? ytPlayerInstance.getPlayerState() : -1;
            if (st !== 1 && st !== 3) {
                if (!ytAutoplayMutedFallback) {
                    // Iniciar silenciado automáticamente si el móvil bloqueó autoplay con sonido,
                    // para que ambos vean el video al mismo tiempo sin congelarse.
                    ytAutoplayMutedFallback = true;
                    suppressRemoteSyncEventsUntil = Math.max(suppressRemoteSyncEventsUntil, Date.now() + 1400);
                    ytLastProgPlayAt = Date.now();
                    try {
                        ytPlayerInstance.mute?.();
                        ytPlayerInstance.playVideo?.();
                    } catch (_) {}
                    if (syncTapBtn) {
                        syncTapBtn.textContent = '🔇 Reproduciendo sin sonido · Toca para activar audio';
                        syncTapBtn.hidden = false;
                    }
                    setStatusLabel('🔇 Toca el botón rosa para activar audio');
                    ytAutoplayCheckTimer = setTimeout(() => {
                        if (!ytPlayerInstance || currentTheater.mode !== 'watch_party' || !currentTheater.is_playing) return;
                        const st2 = typeof ytPlayerInstance.getPlayerState === 'function' ? ytPlayerInstance.getPlayerState() : -1;
                        if (st2 !== 1 && st2 !== 3 && syncTapBtn) {
                            syncTapBtn.textContent = '🔊 Toca aquí para sincronizar audio/video con tu pareja';
                            syncTapBtn.hidden = false;
                        }
                    }, 1200);
                    return;
                }
                if (syncTapBtn) {
                    syncTapBtn.textContent = '🔊 Toca aquí para sincronizar audio/video con tu pareja';
                    syncTapBtn.hidden = false;
                }
                setStatusLabel('🔇 Toca "Sincronizar" para iniciar con audio');
            } else if (syncTapBtn && !ytAutoplayMutedFallback) {
                syncTapBtn.hidden = true;
            }
        }, 1150);
    }

    // Aplica un cambio NUEVO del timeline compartido (play/pausa/seek/velocidad de la pareja).
    // Con la misma versión no se hace nada aquí: la deriva la corrige el watchdog con el reloj compartido.
    function syncYouTubePlayback(theater, { force = false } = {}) {
        if (!ytPlayerInstance || typeof ytPlayerInstance.getPlayerState !== 'function') return;

        const incomingVersion = Number(theater.version || 0);
        const isNewVersion = incomingVersion > lastSyncedVersion;
        if (!force && !isNewVersion) return;
        lastSyncedVersion = Math.max(lastSyncedVersion, incomingVersion);
        // Si este usuario acaba de hacer una acción que aún se está enviando, la suya prevalece
        if (!force && hasLocalSyncPending()) return;

        const st = ytPlayerInstance.getPlayerState();
        const duration = typeof ytPlayerInstance.getDuration === 'function'
            ? Number(ytPlayerInstance.getDuration() || 0)
            : 0;
        const target = sharedTargetPosition();
        const curPos = typeof ytPlayerInstance.getCurrentTime === 'function'
            ? Number(ytPlayerInstance.getCurrentTime() || 0)
            : 0;

        // El timeline compartido ya pasó el final: normalizar a 0:00 pausado en lugar de ciclar
        if (theater.is_playing && duration > 2 && target >= Math.max(0, duration - 1.0)) {
            ytProgrammaticSeek(0);
            suppressRemoteSyncEventsUntil = Date.now() + 2200;
            try { ytPlayerInstance.pauseVideo?.(); } catch (_) {}
            scheduleWatchPartySync(false, 0, sharedRate(), { immediate: true });
            return;
        }

        const targetRate = sharedRate();
        if (typeof ytPlayerInstance.getPlaybackRate === 'function' && typeof ytPlayerInstance.setPlaybackRate === 'function') {
            const curRate = Number(ytPlayerInstance.getPlaybackRate() || 1);
            if (Math.abs(curRate - targetRate) > 0.05) {
                suppressRemoteSyncEventsUntil = Math.max(suppressRemoteSyncEventsUntil, Date.now() + 900);
                ytPlayerInstance.setPlaybackRate(targetRate);
            }
        }

        if (theater.is_playing) {
            if (Math.abs(curPos - target) > 0.8) {
                ytProgrammaticSeek(target + (ytSeekLeadSec * targetRate));
                pendingLeadCalibration = { at: Date.now() };
                lastDriftCorrectionAt = Date.now();
            }
            if (st !== 1 && st !== 3) {
                suppressRemoteSyncEventsUntil = Math.max(suppressRemoteSyncEventsUntil, Date.now() + 1200);
                ytLastProgPlayAt = Date.now();
                ytPlayingSinceProgPlay = false;
                try { ytPlayerInstance.playVideo?.(); } catch (_) {}
                scheduleAutoplayCheck();
            }
        } else {
            if (st === 1 || st === 3) {
                suppressRemoteSyncEventsUntil = Math.max(suppressRemoteSyncEventsUntil, Date.now() + 900);
                try { ytPlayerInstance.pauseVideo?.(); } catch (_) {}
            }
            if (syncTapBtn) syncTapBtn.hidden = true;
            // En pausa ambos quedan exactamente en el mismo segundo
            if (Math.abs(curPos - target) > 0.35) {
                ytProgrammaticSeek(target);
            }
        }
    }

    // ── REPRODUCTOR HTML5 MP4 / WEBM WATCH PARTY ─────────────────────────────
    function stopHtml5DriftLoop() {
        if (html5DriftTimer) {
            clearInterval(html5DriftTimer);
            html5DriftTimer = null;
        }
    }

    function applyHtml5Rate(rate) {
        if (!wpVideoEl) return;
        html5AppliedRate = rate;
        if (Math.abs((wpVideoEl.playbackRate || 1) - rate) > 0.001) {
            try { wpVideoEl.playbackRate = rate; } catch (_) {}
        }
    }

    function html5ProgrammaticSeek(target) {
        if (!wpVideoEl) return;
        const t = Math.max(0, Number(target) || 0);
        markProgrammaticSeek(t);
        suppressRemoteSyncEventsUntil = Math.max(suppressRemoteSyncEventsUntil, Date.now() + 1200);
        try { wpVideoEl.currentTime = t; } catch (_) {}
    }

    // Corrección suave: diferencias pequeñas se ajustan acelerando/frenando ±8 % (imperceptible);
    // diferencias grandes con un salto puntual.
    function startHtml5DriftLoop() {
        stopHtml5DriftLoop();
        html5DriftTimer = setInterval(() => {
            if (!wpVideoEl || wpVideoEl.hidden || currentTheater.mode !== 'watch_party') return;
            const base = sharedRate();
            const restoreRate = () => {
                if (Math.abs(html5AppliedRate - base) > 0.001) applyHtml5Rate(base);
            };

            if (!currentTheater.is_playing || wpVideoEl.paused || wpVideoEl.seeking || wpVideoEl.readyState < 3
                || hasLocalSyncPending() || Date.now() < suppressRemoteSyncEventsUntil) {
                restoreRate();
                return;
            }

            const target = sharedTargetPosition();
            const dur = Number(wpVideoEl.duration || 0);
            if (dur > 2 && target >= dur - 1.0) {
                restoreRate();
                return;
            }

            const drift = wpVideoEl.currentTime - target;
            const absDrift = Math.abs(drift);
            if (absDrift > 1.5) {
                if (Date.now() - lastDriftCorrectionAt > 3000) {
                    lastDriftCorrectionAt = Date.now();
                    restoreRate();
                    html5ProgrammaticSeek(target + (0.2 * base));
                }
                return;
            }
            if (absDrift > 0.15) {
                applyHtml5Rate(base * (drift < 0 ? 1.08 : 0.92));
            } else if (absDrift < 0.06) {
                restoreRate();
            }
        }, 500);
    }

    function mountDirectVideoWatchParty(url, theater, { force = false } = {}) {
        if (!wpVideoEl || !url) return;
        stopYtWatchdog();
        if (ytWrapper) {
            if (ytPlayerInstance?.destroy) {
                try { ytPlayerInstance.destroy(); } catch (_) {}
                ytPlayerInstance = null;
            }
            ytCurrentVideoId = null;
            ytMountingVideoId = null;
            ytWrapper.hidden = true;
            ytWrapper.innerHTML = '';
        }
        if (rtcVideoEl) rtcVideoEl.hidden = true;
        if (rtcJoinBanner) rtcJoinBanner.hidden = true;

        wpVideoEl.hidden = false;
        const srcChanged = wpVideoEl.getAttribute('data-src-url') !== url;
        if (srcChanged) {
            wpVideoEl.setAttribute('data-src-url', url);
            wpVideoEl.src = url;
        }
        if (!html5DriftTimer) startHtml5DriftLoop();

        const incomingVersion = Number(theater.version || 0);
        const isNewVersion = incomingVersion > lastSyncedVersion;
        if (!force && !srcChanged && !isNewVersion) return;
        lastSyncedVersion = Math.max(lastSyncedVersion, incomingVersion);
        if (!force && !srcChanged && hasLocalSyncPending()) return;

        applyHtml5Rate(sharedRate());

        const isPlaying = Boolean(theater.is_playing);
        const applyPosition = () => {
            const target = sharedTargetPosition();
            const dur = Number(wpVideoEl.duration || 0);
            const safeTarget = (dur > 2 && target >= dur - 0.8) ? 0 : target;
            const threshold = isPlaying ? 0.5 : 0.25;
            if (Math.abs((wpVideoEl.currentTime || 0) - safeTarget) > threshold) {
                html5ProgrammaticSeek(safeTarget);
            }
        };
        if (wpVideoEl.readyState >= 1) {
            html5PendingApply = null;
            applyPosition();
        } else {
            html5PendingApply = applyPosition;
        }

        if (isPlaying && wpVideoEl.paused) {
            suppressRemoteSyncEventsUntil = Math.max(suppressRemoteSyncEventsUntil, Date.now() + 1200);
            wpVideoEl.play().then(() => {
                if (syncTapBtn) syncTapBtn.hidden = true;
            }).catch(() => {
                if (syncTapBtn) syncTapBtn.hidden = false;
                setStatusLabel('🔇 Toca "Sincronizar" para iniciar sonido');
            });
        } else if (!isPlaying && !wpVideoEl.paused) {
            suppressRemoteSyncEventsUntil = Math.max(suppressRemoteSyncEventsUntil, Date.now() + 900);
            wpVideoEl.pause();
            if (syncTapBtn) syncTapBtn.hidden = true;
        }
    }

    wpVideoEl?.addEventListener('loadedmetadata', () => {
        if (typeof html5PendingApply === 'function') {
            const fn = html5PendingApply;
            html5PendingApply = null;
            fn();
        }
    });
    wpVideoEl?.addEventListener('play', () => {
        if (syncTapBtn) syncTapBtn.hidden = true;
        if (currentTheater.mode !== 'watch_party' || Date.now() < suppressRemoteSyncEventsUntil) return;
        // Solo es acción del usuario si el timeline compartido estaba en pausa
        if (!sharedIntentPlaying()) {
            scheduleWatchPartySync(true, wpVideoEl.currentTime || 0, intendedSharedRate());
        }
    });
    wpVideoEl?.addEventListener('pause', () => {
        if (currentTheater.mode !== 'watch_party' || Date.now() < suppressRemoteSyncEventsUntil) return;
        if (document.hidden || wpVideoEl.ended) return;
        if (sharedIntentPlaying()) {
            scheduleWatchPartySync(false, wpVideoEl.currentTime || 0, intendedSharedRate());
        }
    });
    wpVideoEl?.addEventListener('seeked', () => {
        if (currentTheater.mode !== 'watch_party') return;
        const cur = wpVideoEl.currentTime || 0;
        if (isNearProgrammaticSeek(cur) || Date.now() < suppressRemoteSyncEventsUntil) return;
        scheduleWatchPartySync(!wpVideoEl.paused, cur, intendedSharedRate(), { immediate: true });
    });
    wpVideoEl?.addEventListener('ratechange', () => {
        if (currentTheater.mode !== 'watch_party') return;
        const r = Number(wpVideoEl.playbackRate || 1);
        // Ajuste de velocidad aplicado por la sincronización suave: ignorar
        if (Math.abs(r - html5AppliedRate) < 0.005) return;
        if (Date.now() < suppressRemoteSyncEventsUntil) return;
        html5AppliedRate = r;
        scheduleWatchPartySync(!wpVideoEl.paused, wpVideoEl.currentTime || 0, r, { immediate: true });
    });
    wpVideoEl?.addEventListener('ended', () => {
        if (currentTheater.mode !== 'watch_party') return;
        if (Array.isArray(currentTheater?.queue) && currentTheater.queue.length > 0) {
            advanceSharedQueue();
            return;
        }
        html5ProgrammaticSeek(0);
        suppressRemoteSyncEventsUntil = Date.now() + 2000;
        wpVideoEl.pause();
        setStatusLabel('⏸ Video finalizado · Pulsa ▶ para repetir');
        if (sharedIntentPlaying()) {
            scheduleWatchPartySync(false, 0, intendedSharedRate(), { immediate: true });
        }
    });

    function scheduleWatchPartySync(isPlaying, position, playbackRate = 1, { immediate = false } = {}) {
        pendingSyncPayload = {
            is_playing: Boolean(isPlaying),
            playback_position: Math.max(0, Number(position) || 0),
            playback_rate: Math.max(0.5, Math.min(2.5, Number(playbackRate) || 1)),
            captured_at: Date.now(),
        };

        if (trailingSyncTimer) {
            clearTimeout(trailingSyncTimer);
            trailingSyncTimer = null;
        }

        const elapsed = Date.now() - lastSyncSentAt;
        const minGapMs = immediate ? 150 : 350;
        const waitMs = isSyncInFlight ? 200 : Math.max(0, minGapMs - elapsed);

        if (waitMs === 0) {
            flushWatchPartySync();
        } else {
            trailingSyncTimer = setTimeout(() => {
                trailingSyncTimer = null;
                flushWatchPartySync();
            }, waitMs);
        }
    }

    async function flushWatchPartySync() {
        if (isSyncInFlight || !pendingSyncPayload || currentTheater.mode !== 'watch_party') return;

        const payload = pendingSyncPayload;
        pendingSyncPayload = null;
        inFlightSyncPayload = payload;
        isSyncInFlight = true;
        lastSyncSentAt = Date.now();

        // Compensar el tiempo en cola + la latencia de subida: el servidor ancla la posición al recibirla
        let sendPos = payload.playback_position;
        if (payload.is_playing) {
            const queuedSec = Math.max(0, (Date.now() - payload.captured_at) / 1000);
            const uplinkSec = Math.min(0.6, bestRttMs / 2000);
            sendPos += (queuedSec + uplinkSec) * payload.playback_rate;
        }

        const t0 = Date.now();
        try {
            const res = await fetch('/private-chat/theater/sync', {
                method: 'POST',
                headers: headersJson(),
                body: JSON.stringify({
                    is_playing: payload.is_playing,
                    playback_position: Math.round(sendPos * 1000) / 1000,
                    playback_rate: payload.playback_rate,
                }),
            });
            const t1 = Date.now();
            if (res.ok) {
                const data = await res.json();
                if (data.theater && acceptTheaterPayload(data.theater, { t0, t1 })) {
                    lastSyncedVersion = Math.max(lastSyncedVersion, Number(data.theater.version || 0));
                    setStatusLabel(data.theater.is_playing ? '▶ Reproduciendo juntos' : '⏸ En pausa');
                }
            }
        } catch (_) {
        } finally {
            isSyncInFlight = false;
            inFlightSyncPayload = null;
            if (pendingSyncPayload && !trailingSyncTimer) {
                trailingSyncTimer = setTimeout(() => {
                    trailingSyncTimer = null;
                    flushWatchPartySync();
                }, 200);
            }
        }
    }

    // ── INICIAR WATCH PARTY / BUSCADOR DIRECTO DE YOUTUBE ────────────────────
    function looksLikeMediaUrl(value) {
        const v = String(value || '').trim();
        if (!v) return false;
        if (/^(https?:\/\/|\/storage\/|\/audio\/|\/private-chat\/music\/tracks\/)/i.test(v)) return true;
        return /(?:youtube(?:-nocookie)?\.com\/|youtu\.be\/)/i.test(v);
    }

    async function startWatchPartyFromUrl(rawUrl, customTitle = '', mediaHint = null) {
        let url = String(rawUrl || '').trim();
        if (!url) return;
        if (!/^(https?:\/\/|\/)/i.test(url)) {
            url = `https://${url}`;
        }

        const t0 = Date.now();
        try {
            const payload = {
                url,
                title: (customTitle || wpTitleInput?.value || '').trim() || undefined,
                position: 0,
                is_playing: true,
            };
            if (mediaHint) payload.media_kind = mediaHint;
            const res = await fetch('/private-chat/theater/watch-party', {
                method: 'POST',
                headers: headersJson(),
                body: JSON.stringify(payload),
            });
            const t1 = Date.now();
            const data = await res.json();
            if (!res.ok || !data.success) {
                setFeedback?.(data.message || 'No se pudo iniciar la reproducción sincronizada.', true);
                return;
            }
            if (wpSearchResultsEl) {
                wpSearchResultsEl.hidden = true;
                wpSearchResultsEl.innerHTML = '';
            }
            togglePanel(false);
            if (wpUrlInput) wpUrlInput.value = '';
            if (wpTitleInput) wpTitleInput.value = '';
            applyTheaterState(data.theater, { force: true, timing: { t0, t1 } });
        } catch (_) {
            setFeedback?.('Error de conexión al iniciar reproducción sincronizada.', true);
        }
    }

    // ── REPRODUCTOR MP3 SINCRONIZADO DENTRO DEL CHAT + LISTA DE 6 AUDIOS ──────
    function formatMmSs(seconds) {
        const s = Math.max(0, Math.floor(Number(seconds) || 0));
        return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    }

    function updateMediaSessionMetadata(title, isPlaying) {
        if (!('mediaSession' in navigator)) return;
        try {
            navigator.mediaSession.metadata = new MediaMetadata({
                title: title || 'Música sincronizada · Chat Privado',
                artist: 'El Jardín de Carla Lorena',
                album: 'Escuchando juntos en tiempo real',
                artwork: [{ src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }],
            });
            navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
            navigator.mediaSession.setActionHandler('play', () => {
                if (currentTheater.mode === 'watch_party' && wpAudioEl) {
                    wpAudioEl.play().catch(() => {});
                    scheduleWatchPartySync(true, wpAudioEl.currentTime || 0, intendedSharedRate(), { immediate: true });
                }
            });
            navigator.mediaSession.setActionHandler('pause', () => {
                if (currentTheater.mode === 'watch_party' && wpAudioEl) {
                    wpAudioEl.pause();
                    scheduleWatchPartySync(false, wpAudioEl.currentTime || 0, intendedSharedRate(), { immediate: true });
                }
            });
            navigator.mediaSession.setActionHandler('previoustrack', () => playRelativeSavedTrack(-1));
            navigator.mediaSession.setActionHandler('nexttrack', () => playRelativeSavedTrack(1));
            navigator.mediaSession.setActionHandler('seekto', (details) => {
                if (typeof details?.seekTime === 'number' && wpAudioEl && currentTheater.mode === 'watch_party') {
                    wpAudioProgrammaticSeek(details.seekTime);
                    scheduleWatchPartySync(!wpAudioEl.paused, details.seekTime, intendedSharedRate(), { immediate: true });
                }
            });
        } catch (_) {}
    }

    function syncAudioPlayerWidgets(isPlaying, curSec, durSec) {
        const playingMusic = Boolean(isPlaying && currentTheater?.mode === 'watch_party' && currentTheater?.media_kind === 'audio_url');
        musicVinylEl?.classList.toggle('is-spinning', playingMusic);
        musicMiniDiscEl?.classList.toggle('is-spinning', playingMusic);
        musicHeaderBtn?.classList.toggle('is-playing', playingMusic);

        if (musicPlayBtn) musicPlayBtn.textContent = playingMusic ? '⏸' : '▶';
        if (musicMiniPlayBtn) musicMiniPlayBtn.textContent = playingMusic ? '⏸' : '▶';

        const c = Math.max(0, Number(curSec) || 0);
        const d = isFinite(durSec) && durSec > 0 ? durSec : 0;
        if (musicCurTimeEl) musicCurTimeEl.textContent = formatMmSs(c);
        if (musicDurTimeEl) musicDurTimeEl.textContent = formatMmSs(d);
        if (musicMiniTimeEl) musicMiniTimeEl.textContent = `${formatMmSs(c)}${d > 0 ? ' / ' + formatMmSs(d) : ''}`;
        if (musicSeekEl && !isAudioSeekDragging && d > 0) {
            musicSeekEl.value = String(Math.min(100, (c / d) * 100));
        }
        if ('mediaSession' in navigator && typeof navigator.mediaSession.setPositionState === 'function' && d > 0) {
            try {
                navigator.mediaSession.setPositionState({
                    duration: d,
                    playbackRate: wpAudioAppliedRate || 1,
                    position: Math.min(d, c),
                });
            } catch (_) {}
        }
    }

    function stopWpAudioDriftLoop() {
        if (wpAudioDriftTimer) {
            clearInterval(wpAudioDriftTimer);
            wpAudioDriftTimer = null;
        }
    }

    function applyWpAudioRate(rate) {
        if (!wpAudioEl) return;
        wpAudioAppliedRate = rate;
        if (Math.abs((wpAudioEl.playbackRate || 1) - rate) > 0.001) {
            try { wpAudioEl.playbackRate = rate; } catch (_) {}
        }
    }

    function wpAudioProgrammaticSeek(target) {
        if (!wpAudioEl) return;
        const t = Math.max(0, Number(target) || 0);
        markProgrammaticSeek(t);
        suppressRemoteSyncEventsUntil = Math.max(suppressRemoteSyncEventsUntil, Date.now() + 1200);
        try { wpAudioEl.currentTime = t; } catch (_) {}
    }

    function startWpAudioDriftLoop() {
        stopWpAudioDriftLoop();
        wpAudioDriftTimer = setInterval(() => {
            if (!wpAudioEl || currentTheater.mode !== 'watch_party' || currentTheater.media_kind !== 'audio_url') return;
            syncAudioPlayerWidgets(!wpAudioEl.paused, wpAudioEl.currentTime, wpAudioEl.duration);

            const base = sharedRate();
            const restoreRate = () => {
                if (Math.abs(wpAudioAppliedRate - base) > 0.001) applyWpAudioRate(base);
            };

            if (!currentTheater.is_playing || wpAudioEl.paused || wpAudioEl.seeking || wpAudioEl.readyState < 2
                || hasLocalSyncPending() || Date.now() < suppressRemoteSyncEventsUntil) {
                restoreRate();
                return;
            }

            const target = sharedTargetPosition();
            const dur = Number(wpAudioEl.duration || 0);
            if (dur > 2 && target >= dur - 0.8) {
                restoreRate();
                return;
            }

            const drift = wpAudioEl.currentTime - target;
            const absDrift = Math.abs(drift);
            if (musicSyncPillEl) {
                const ms = Math.round(absDrift * 1000);
                musicSyncPillEl.textContent = ms <= 80 ? `⚡ En vivo (±${ms}ms)` : `🔄 Sync (${ms}ms)`;
            }

            if (absDrift > 0.85) {
                if (Date.now() - lastDriftCorrectionAt > 2000) {
                    lastDriftCorrectionAt = Date.now();
                    restoreRate();
                    wpAudioProgrammaticSeek(target + (0.08 * base));
                }
                return;
            }
            if (absDrift > 0.06) {
                const nudge = absDrift > 0.35 ? 0.1 : 0.045;
                applyWpAudioRate(base * (drift < 0 ? (1 + nudge) : (1 - nudge)));
            } else if (absDrift < 0.04) {
                restoreRate();
            }
        }, 300);
    }

    function mountAudioWatchParty(url, theater, { force = false } = {}) {
        if (!wpAudioEl || !url) return;
        stopYtWatchdog();
        stopHtml5DriftLoop();
        if (ytWrapper) {
            if (ytPlayerInstance?.destroy) {
                try { ytPlayerInstance.destroy(); } catch (_) {}
                ytPlayerInstance = null;
            }
            ytCurrentVideoId = null;
            ytMountingVideoId = null;
            ytWrapper.hidden = true;
            ytWrapper.innerHTML = '';
        }
        if (wpVideoEl) {
            wpVideoEl.pause();
            wpVideoEl.src = '';
            wpVideoEl.removeAttribute('data-src-url');
            wpVideoEl.hidden = true;
        }
        if (rtcVideoEl) rtcVideoEl.hidden = true;
        if (rtcJoinBanner) rtcJoinBanner.hidden = true;
        if (dockEl) dockEl.hidden = true;

        if (musicTitleEl) musicTitleEl.textContent = theater.media_title || 'Música MP3 sincronizada';
        if (musicMiniTitleEl) musicMiniTitleEl.textContent = theater.media_title || 'Música juntos';
        if (musicSyncPillEl) musicSyncPillEl.textContent = theater.is_playing ? '🔊 En vivo' : '⏸ Pausa';
        if (musicStatusEl) {
            musicStatusEl.textContent = theater.is_playing
                ? 'Escuchando juntos en tiempo real (segundo plano activo)'
                : 'En pausa · Pulsa ▶ para reanudar para ambos';
        }
        syncMusicMiniBarVisibility();

        const srcChanged = wpAudioEl.getAttribute('data-src-url') !== url;
        if (srcChanged) {
            wpAudioEl.setAttribute('data-src-url', url);
            wpAudioEl.src = url;
            renderSavedTracksList();
        }
        wpAudioEl.volume = isMusicLocalMuted ? 0 : localMusicVolume;
        if (!wpAudioDriftTimer) startWpAudioDriftLoop();

        const incomingVersion = Number(theater.version || 0);
        const isNewVersion = incomingVersion > lastSyncedVersion;
        if (!force && !srcChanged && !isNewVersion) return;
        lastSyncedVersion = Math.max(lastSyncedVersion, incomingVersion);
        if (!force && !srcChanged && hasLocalSyncPending()) return;

        applyWpAudioRate(sharedRate());
        updateMediaSessionMetadata(theater.media_title, Boolean(theater.is_playing));

        const isPlaying = Boolean(theater.is_playing);
        const applyPos = () => {
            const target = sharedTargetPosition();
            const dur = Number(wpAudioEl.duration || 0);
            const safeTarget = (dur > 2 && target >= dur - 0.8) ? 0 : target;
            if (Math.abs((wpAudioEl.currentTime || 0) - safeTarget) > (isPlaying ? 0.5 : 0.25)) {
                wpAudioProgrammaticSeek(safeTarget);
            }
        };

        if (wpAudioEl.readyState >= 1) {
            wpAudioPendingApply = null;
            applyPos();
        } else {
            wpAudioPendingApply = applyPos;
        }

        if (isPlaying && wpAudioEl.paused) {
            suppressRemoteSyncEventsUntil = Math.max(suppressRemoteSyncEventsUntil, Date.now() + 1200);
            wpAudioEl.play().then(() => {
                // Compensar el tiempo exacto de carga/buffer para que ambos arranquen al unísono de inmediato
                const targetNow = sharedTargetPosition();
                const dur = Number(wpAudioEl.duration || 0);
                if (!(dur > 2 && targetNow >= dur - 0.8) && Math.abs((wpAudioEl.currentTime || 0) - targetNow) > 0.14) {
                    wpAudioProgrammaticSeek(targetNow + 0.06);
                }
                syncAudioPlayerWidgets(true, wpAudioEl.currentTime, wpAudioEl.duration);
            }).catch(() => {
                if (musicStatusEl) musicStatusEl.textContent = '🔇 Toca ▶ o 🔄 para activar sonido en tu dispositivo';
                syncAudioPlayerWidgets(false, wpAudioEl.currentTime, wpAudioEl.duration);
            });
        } else if (!isPlaying && !wpAudioEl.paused) {
            suppressRemoteSyncEventsUntil = Math.max(suppressRemoteSyncEventsUntil, Date.now() + 900);
            wpAudioEl.pause();
            syncAudioPlayerWidgets(false, wpAudioEl.currentTime, wpAudioEl.duration);
        }
    }

    wpAudioEl?.addEventListener('loadedmetadata', () => {
        if (typeof wpAudioPendingApply === 'function') {
            const fn = wpAudioPendingApply;
            wpAudioPendingApply = null;
            fn();
        }
        syncAudioPlayerWidgets(!wpAudioEl.paused, wpAudioEl.currentTime, wpAudioEl.duration);
    });
    wpAudioEl?.addEventListener('play', () => {
        updateMediaSessionMetadata(currentTheater?.media_title, true);
        syncAudioPlayerWidgets(true, wpAudioEl.currentTime, wpAudioEl.duration);
        if (currentTheater.mode !== 'watch_party' || currentTheater.media_kind !== 'audio_url') return;
        if (Date.now() < suppressRemoteSyncEventsUntil) return;
        if (!sharedIntentPlaying()) {
            scheduleWatchPartySync(true, wpAudioEl.currentTime || 0, intendedSharedRate(), { immediate: true });
        }
    });
    wpAudioEl?.addEventListener('pause', () => {
        updateMediaSessionMetadata(currentTheater?.media_title, false);
        syncAudioPlayerWidgets(false, wpAudioEl.currentTime, wpAudioEl.duration);
        if (currentTheater.mode !== 'watch_party' || currentTheater.media_kind !== 'audio_url') return;
        if (Date.now() < suppressRemoteSyncEventsUntil) return;
        if (document.hidden || wpAudioEl.ended) return;
        if (sharedIntentPlaying()) {
            scheduleWatchPartySync(false, wpAudioEl.currentTime || 0, intendedSharedRate(), { immediate: true });
        }
    });
    wpAudioEl?.addEventListener('ended', () => {
        if (currentTheater.mode !== 'watch_party' || currentTheater.media_kind !== 'audio_url') return;
        if (isMusicLoopOn) {
            wpAudioProgrammaticSeek(0);
            wpAudioEl.play().catch(() => {});
            scheduleWatchPartySync(true, 0, intendedSharedRate(), { immediate: true });
            return;
        }
        if (Array.isArray(currentTheater?.queue) && currentTheater.queue.length > 0) {
            advanceSharedQueue();
            return;
        }
        if (!playRelativeSavedTrack(1, { autoLoopList: true })) {
            wpAudioProgrammaticSeek(0);
            suppressRemoteSyncEventsUntil = Date.now() + 1800;
            wpAudioEl.pause();
            if (sharedIntentPlaying()) {
                scheduleWatchPartySync(false, 0, intendedSharedRate(), { immediate: true });
            }
        }
    });

    async function loadSavedMusicTracks(notify = false) {
        try {
            const res = await fetch('/private-chat/music/tracks', { headers: { 'Accept': 'application/json' } });
            if (!res.ok) return;
            const data = await res.json();
            if (data.success && Array.isArray(data.tracks)) {
                savedTracks = data.tracks;
                isTracksLoaded = true;
                lastTracksFetchVersion = Number(currentTheater?.version || 0);
                renderSavedTracksList();
                if (notify) {
                    setFeedback?.(`🎵 Lista actualizada (${savedTracks.length} pistas)`);
                    setTimeout(() => setFeedback?.(''), 2000);
                }
            }
        } catch (_) {}
    }

    function renderSavedTracksList() {
        if (!musicTrackListEl) return;
        const q = (musicSearchInput?.value || '').trim().toLowerCase();
        const filtered = q
            ? savedTracks.filter((t) => `${t.title || ''} ${t.artist || ''} ${t.origin_label || ''}`.toLowerCase().includes(q))
            : savedTracks;

        if (musicListCountEl) {
            musicListCountEl.textContent = `Lista guardada (${savedTracks.length} audio${savedTracks.length === 1 ? '' : 's'})`;
        }

        musicTrackListEl.innerHTML = '';
        if (filtered.length === 0) {
            musicTrackListEl.innerHTML = '<li class="pchat-mp-empty">No hay canciones aún. Sube un MP3 o guarda un enlace arriba 🎵</li>';
            return;
        }

        const currentUrl = currentTheater?.mode === 'watch_party' ? (currentTheater.media_url || '') : '';
        filtered.forEach((track, idx) => {
            const isCurrent = Boolean(currentUrl && track.url === currentUrl);
            const li = document.createElement('li');
            li.className = `pchat-mp-track-item${isCurrent ? ' is-current' : ''}`;

            const left = document.createElement('button');
            left.type = 'button';
            left.className = 'pchat-mp-track-main';
            left.title = 'Reproducir sincronizado para ambos';
            left.innerHTML = `
                <span class="pchat-mp-track-num">${isCurrent ? '🔊' : `${idx + 1}.`}</span>
                <div class="pchat-mp-track-meta">
                    <strong></strong>
                    <small></small>
                </div>
            `;
            left.querySelector('strong').textContent = track.title || 'Canción MP3';
            left.querySelector('small').textContent = `${track.origin_label || 'MP3'} · ${track.artist || 'Chat Privado'}`;
            left.addEventListener('click', () => {
                startWatchPartyFromUrl(track.url, track.title, track.media_kind === 'youtube' ? 'youtube' : 'audio');
            });

            const actions = document.createElement('div');
            actions.className = 'pchat-mp-track-actions';

            const queueBtn = document.createElement('button');
            queueBtn.type = 'button';
            queueBtn.className = 'pchat-mp-row-btn';
            queueBtn.textContent = '＋';
            queueBtn.title = 'Agregar a cola siguiente';
            queueBtn.addEventListener('click', () => addToSharedQueue(track.url, track.title));
            actions.appendChild(queueBtn);

            if (track.can_delete && track.track_id) {
                const delBtn = document.createElement('button');
                delBtn.type = 'button';
                delBtn.className = 'pchat-mp-row-btn is-del';
                delBtn.textContent = '🗑';
                delBtn.title = 'Eliminar de la lista guardada';
                delBtn.addEventListener('click', async () => {
                    delBtn.disabled = true;
                    try {
                        const r = await fetch(`/private-chat/music/tracks/${track.track_id}`, {
                            method: 'DELETE',
                            headers: headersJson(),
                        });
                        if (r.ok) {
                            const d = await r.json();
                            if (Array.isArray(d.tracks)) {
                                savedTracks = d.tracks;
                                renderSavedTracksList();
                            }
                        }
                    } finally {
                        delBtn.disabled = false;
                    }
                });
                actions.appendChild(delBtn);
            }

            li.appendChild(left);
            li.appendChild(actions);
            musicTrackListEl.appendChild(li);
        });
    }

    function playRelativeSavedTrack(step, { autoLoopList = false } = {}) {
        if (!Array.isArray(savedTracks) || savedTracks.length === 0) return false;
        const curUrl = currentTheater?.media_url || '';
        const idx = savedTracks.findIndex((t) => t.url === curUrl);
        let nextIdx = idx === -1 ? 0 : idx + step;
        if (nextIdx < 0) nextIdx = savedTracks.length - 1;
        if (nextIdx >= savedTracks.length) {
            if (!autoLoopList && !isMusicLoopOn) return false;
            nextIdx = 0;
        }
        const next = savedTracks[nextIdx];
        if (!next?.url) return false;
        startWatchPartyFromUrl(next.url, next.title, next.media_kind === 'youtube' ? 'youtube' : 'audio');
        return true;
    }

    function toggleSyncedMusicPlayPause() {
        if (currentTheater?.mode === 'watch_party' && currentTheater.media_kind === 'audio_url' && wpAudioEl) {
            const nextPlay = wpAudioEl.paused || !sharedIntentPlaying();
            if (nextPlay) {
                wpAudioEl.play().catch(() => {});
            } else {
                wpAudioEl.pause();
            }
            scheduleWatchPartySync(nextPlay, wpAudioEl.currentTime || 0, intendedSharedRate(), { immediate: true });
            syncAudioPlayerWidgets(nextPlay, wpAudioEl.currentTime, wpAudioEl.duration);
            return;
        }
        if (currentTheater?.mode === 'watch_party' && currentTheater.media_kind === 'youtube' && ytPlayerInstance) {
            const st = ytPlayerInstance.getPlayerState?.();
            const pos = ytPlayerInstance.getCurrentTime?.() || 0;
            if (st === 1) {
                ytPlayerInstance.pauseVideo?.();
                scheduleWatchPartySync(false, pos, intendedSharedRate(), { immediate: true });
            } else {
                ytPlayerInstance.playVideo?.();
                scheduleWatchPartySync(true, pos, intendedSharedRate(), { immediate: true });
            }
            return;
        }
        if (savedTracks.length > 0) {
            playRelativeSavedTrack(0, { autoLoopList: true });
        } else {
            setFeedback?.('Sube un archivo MP3 o pega un enlace primero para escuchar juntos.', true);
        }
    }

    musicPlayBtn?.addEventListener('click', toggleSyncedMusicPlayPause);
    musicMiniPlayBtn?.addEventListener('click', toggleSyncedMusicPlayPause);
    musicPrevBtn?.addEventListener('click', () => playRelativeSavedTrack(-1, { autoLoopList: true }));
    musicMiniPrevBtn?.addEventListener('click', () => playRelativeSavedTrack(-1, { autoLoopList: true }));
    musicNextBtn?.addEventListener('click', () => playRelativeSavedTrack(1, { autoLoopList: true }));
    musicMiniNextBtn?.addEventListener('click', () => playRelativeSavedTrack(1, { autoLoopList: true }));
    musicStopBtn?.addEventListener('click', stopTheaterForBoth);
    musicMiniStopBtn?.addEventListener('click', stopTheaterForBoth);
    musicResyncBtn?.addEventListener('click', forceResyncFromServer);
    musicRefreshBtn?.addEventListener('click', () => loadSavedMusicTracks(true));
    musicSearchInput?.addEventListener('input', renderSavedTracksList);

    musicLoopBtn?.addEventListener('click', () => {
        isMusicLoopOn = !isMusicLoopOn;
        musicLoopBtn.classList.toggle('is-active', isMusicLoopOn);
    });

    musicMuteBtn?.addEventListener('click', () => {
        isMusicLocalMuted = !isMusicLocalMuted;
        const v = isMusicLocalMuted ? 0 : localMusicVolume;
        if (wpAudioEl) wpAudioEl.volume = v;
        if (musicMuteBtn) musicMuteBtn.textContent = isMusicLocalMuted ? '🔇' : '🔊';
    });

    musicVolSlider?.addEventListener('input', () => {
        localMusicVolume = Math.max(0, Math.min(1, Number(musicVolSlider.value) || 0));
        isMusicLocalMuted = localMusicVolume === 0;
        if (wpAudioEl) wpAudioEl.volume = localMusicVolume;
        if (musicMuteBtn) musicMuteBtn.textContent = isMusicLocalMuted ? '🔇' : '🔊';
    });

    musicSeekEl?.addEventListener('pointerdown', () => { isAudioSeekDragging = true; });
    musicSeekEl?.addEventListener('change', () => {
        isAudioSeekDragging = false;
        if (!wpAudioEl || !isFinite(wpAudioEl.duration) || wpAudioEl.duration <= 0) return;
        const pct = Math.max(0, Math.min(100, Number(musicSeekEl.value) || 0));
        const targetSec = (pct / 100) * wpAudioEl.duration;
        wpAudioProgrammaticSeek(targetSec);
        scheduleWatchPartySync(!wpAudioEl.paused, targetSec, intendedSharedRate(), { immediate: true });
    });

    musicUploadInput?.addEventListener('change', async () => {
        const file = musicUploadInput.files?.[0];
        musicUploadInput.value = '';
        if (!file) return;
        const fd = new FormData();
        fd.append('audio_file', file);
        setFeedback?.('Subiendo MP3 a la lista guardada...');
        try {
            const res = await fetch('/private-chat/music/tracks', {
                method: 'POST',
                headers: { 'X-CSRF-TOKEN': getCsrf(), 'Accept': 'application/json' },
                body: fd,
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                setFeedback?.(data.message || 'No se pudo guardar el audio MP3.', true);
                return;
            }
            if (Array.isArray(data.tracks)) {
                savedTracks = data.tracks;
                isTracksLoaded = true;
                renderSavedTracksList();
            }
            setFeedback?.('🎵 MP3 guardado y disponible para ambos');
            setTimeout(() => setFeedback?.(''), 2200);
        } catch (_) {
            setFeedback?.('Error de conexión al subir MP3.', true);
        }
    });

    musicUrlForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const url = (musicUrlInput?.value || '').trim();
        if (!url) return;
        const title = (musicTitleInput?.value || '').trim();
        try {
            const res = await fetch('/private-chat/music/tracks', {
                method: 'POST',
                headers: headersJson(),
                body: JSON.stringify({ url, title: title || undefined }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                setFeedback?.(data.message || 'No se pudo guardar el enlace.', true);
                return;
            }
            if (musicUrlInput) musicUrlInput.value = '';
            if (musicTitleInput) musicTitleInput.value = '';
            if (Array.isArray(data.tracks)) {
                savedTracks = data.tracks;
                isTracksLoaded = true;
                renderSavedTracksList();
            }
            setFeedback?.('💾 Pista guardada en la lista compartida');
            setTimeout(() => setFeedback?.(''), 2200);
        } catch (_) {
            setFeedback?.('Error al guardar pista en la lista.', true);
        }
    });

    function renderYouTubeSearchResults(items = [], emptyMessage = '') {
        if (!wpSearchResultsEl) return;
        wpSearchResultsEl.innerHTML = '';

        const header = document.createElement('div');
        header.className = 'pchat-yts-header';
        const label = document.createElement('span');
        label.textContent = items.length > 0
            ? `🎵 ${items.length} resultados en YouTube`
            : (emptyMessage || 'Sin resultados encontrados');
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'pchat-yts-close';
        closeBtn.textContent = '✕ Cerrar';
        closeBtn.addEventListener('click', () => {
            wpSearchResultsEl.hidden = true;
            wpSearchResultsEl.innerHTML = '';
        });
        header.appendChild(label);
        header.appendChild(closeBtn);
        wpSearchResultsEl.appendChild(header);

        items.forEach((item) => {
            const row = document.createElement('div');
            row.className = 'pchat-yts-item';

            const thumb = document.createElement('img');
            thumb.className = 'pchat-yts-thumb';
            thumb.src = item.thumbnail || '';
            thumb.alt = item.title || 'YouTube';
            thumb.loading = 'lazy';

            const info = document.createElement('div');
            info.className = 'pchat-yts-info';

            const title = document.createElement('strong');
            title.textContent = item.title || 'Video de YouTube';

            const meta = document.createElement('small');
            meta.textContent = [item.channel, item.duration].filter(Boolean).join(' · ');

            info.appendChild(title);
            info.appendChild(meta);

            const actionsWrap = document.createElement('div');
            actionsWrap.className = 'pchat-yts-item-actions';

            const queueBtn = document.createElement('button');
            queueBtn.type = 'button';
            queueBtn.className = 'pchat-yts-queue-btn';
            queueBtn.textContent = '＋ Cola';
            queueBtn.title = 'Añadir a la cola compartida';
            queueBtn.addEventListener('click', () => {
                addToSharedQueue(item.url, item.title);
            });

            const playBtn = document.createElement('button');
            playBtn.type = 'button';
            playBtn.className = 'pchat-yts-play-btn';
            playBtn.textContent = '▶ Poner';
            playBtn.addEventListener('click', () => {
                startWatchPartyFromUrl(item.url, item.title);
            });

            actionsWrap.appendChild(queueBtn);
            actionsWrap.appendChild(playBtn);

            row.appendChild(thumb);
            row.appendChild(info);
            row.appendChild(actionsWrap);
            wpSearchResultsEl.appendChild(row);
        });

        wpSearchResultsEl.hidden = false;
    }

    async function searchYouTubeSongs(rawQuery) {
        const query = String(rawQuery || '').trim();
        if (query.length < 2) {
            setFeedback?.('Escribe el nombre de una canción o artista para buscar.', true);
            wpUrlInput?.focus();
            return;
        }
        if (looksLikeMediaUrl(query)) {
            await startWatchPartyFromUrl(query);
            return;
        }

        const prevText = wpSearchBtn?.textContent || '🔍 Buscar';
        if (wpSearchBtn) {
            wpSearchBtn.disabled = true;
            wpSearchBtn.textContent = 'Buscando...';
        }
        if (wpSearchResultsEl) {
            wpSearchResultsEl.hidden = false;
            wpSearchResultsEl.innerHTML = '<div class="pchat-yts-loading">🔍 Buscando canciones en YouTube...</div>';
        }

        try {
            const res = await fetch(`/private-chat/theater/youtube-search?q=${encodeURIComponent(query)}`, {
                headers: { 'Accept': 'application/json' },
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                renderYouTubeSearchResults([], data.message || 'No se pudo buscar en YouTube en este momento.');
                return;
            }
            renderYouTubeSearchResults(Array.isArray(data.results) ? data.results : []);
        } catch (_) {
            renderYouTubeSearchResults([], 'Error de conexión al buscar en YouTube.');
        } finally {
            if (wpSearchBtn) {
                wpSearchBtn.disabled = false;
                wpSearchBtn.textContent = prevText;
            }
        }
    }

    wpSearchBtn?.addEventListener('click', () => {
        searchYouTubeSongs(wpUrlInput?.value || '');
    });

    wpQueueAddBtn?.addEventListener('click', () => {
        const raw = (wpUrlInput?.value || '').trim();
        if (!raw) {
            setFeedback?.('Pega un enlace de YouTube o video para agregar a la cola.', true);
            wpUrlInput?.focus();
            return;
        }
        addToSharedQueue(raw, wpTitleInput?.value || '');
    });

    queueNextBtn?.addEventListener('click', advanceSharedQueue);

    async function addToSharedQueue(rawUrl, customTitle = '') {
        let url = String(rawUrl || '').trim();
        if (!url) return;
        if (!/^(https?:\/\/|\/)/i.test(url)) url = `https://${url}`;

        const t0 = Date.now();
        try {
            const res = await fetch('/private-chat/theater/queue', {
                method: 'POST',
                headers: headersJson(),
                body: JSON.stringify({
                    url,
                    title: (customTitle || wpTitleInput?.value || '').trim() || undefined,
                }),
            });
            const t1 = Date.now();
            const data = await res.json();
            if (!res.ok || !data.success) {
                setFeedback?.(data.message || 'No se pudo agregar a la cola.', true);
                return;
            }
            if (wpUrlInput && !looksLikeMediaUrl(wpUrlInput.value) === false && rawUrl === wpUrlInput.value.trim()) {
                wpUrlInput.value = '';
            }
            setFeedback?.('🎶 Añadido a la cola compartida');
            setTimeout(() => setFeedback?.(''), 2000);
            applyTheaterState(data.theater, { timing: { t0, t1 } });
        } catch (_) {
            setFeedback?.('Error de conexión al añadir a la cola.', true);
        }
    }

    async function advanceSharedQueue() {
        const t0 = Date.now();
        try {
            const res = await fetch('/private-chat/theater/queue/advance', {
                method: 'POST',
                headers: headersJson(),
            });
            const t1 = Date.now();
            if (res.ok) {
                const data = await res.json();
                if (data.theater) {
                    applyTheaterState(data.theater, { force: true, timing: { t0, t1 } });
                }
            }
        } catch (_) {}
    }

    async function removeFromSharedQueue(itemId) {
        if (!itemId) return;
        const t0 = Date.now();
        try {
            const res = await fetch(`/private-chat/theater/queue/${encodeURIComponent(itemId)}`, {
                method: 'DELETE',
                headers: headersJson(),
            });
            const t1 = Date.now();
            if (res.ok) {
                const data = await res.json();
                if (data.theater) applyTheaterState(data.theater, { timing: { t0, t1 } });
            }
        } catch (_) {}
    }

    function renderSharedQueue(queue) {
        if (!queueStripEl || !queueListEl) return;
        const list = Array.isArray(queue) ? queue : [];
        queueStripEl.hidden = list.length === 0;
        if (queueCountEl) queueCountEl.textContent = `🎶 A continuación (${list.length})`;
        queueListEl.innerHTML = '';

        list.forEach((item, idx) => {
            const chip = document.createElement('div');
            chip.className = 'pchat-queue-chip';

            const label = document.createElement('span');
            label.className = 'pchat-queue-chip-title';
            label.textContent = `${idx + 1}. ${item.title || 'Video'}`;
            label.title = `${item.title || 'Video'} · por ${item.added_by || ''}`;

            const rm = document.createElement('button');
            rm.type = 'button';
            rm.className = 'pchat-queue-chip-rm';
            rm.textContent = '✕';
            rm.title = 'Quitar de la cola';
            rm.addEventListener('click', () => removeFromSharedQueue(item.id));

            chip.appendChild(label);
            chip.appendChild(rm);
            queueListEl.appendChild(chip);
        });
    }

    wpForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const raw = (wpUrlInput?.value || '').trim();
        if (!raw) return;

        if (looksLikeMediaUrl(raw)) {
            await startWatchPartyFromUrl(raw);
        } else {
            await searchYouTubeSongs(raw);
        }
    });

    // ── MOTOR WEBRTC P2P (COMPARTIR PANTALLA PC + STREAM VIDEO LOCAL MÓVIL/PC) ──
    function setStatusLabel(text) {
        if (dockStatusEl) dockStatusEl.textContent = text;
    }

    function cleanupRtcPeerOnly() {
        stopSignalPolling();
        pendingIceCandidates = [];
        if (peerConnection) {
            try { peerConnection.close(); } catch (_) {}
            peerConnection = null;
        }
        if (rtcVideoEl) {
            rtcVideoEl.srcObject = null;
            rtcVideoEl.hidden = true;
        }
        hasJoinedRtcSession = false;
    }

    function cleanupAllMedia() {
        cleanupRtcPeerOnly();
        if (localStream) {
            localStream.getTracks().forEach((t) => t.stop());
            localStream = null;
        }
        if (localSourceVideoEl) {
            localSourceVideoEl.pause();
            localSourceVideoEl.src = '';
            localSourceVideoEl.hidden = true;
        }
        isRtcPresenter = false;
        activeRtcSessionToken = null;
    }

    function resetWatchPartyPlayers() {
        stopYtWatchdog();
        stopHtml5DriftLoop();
        stopWpAudioDriftLoop();
        clearPendingSyncTimers();
        if (ytAutoplayCheckTimer) {
            clearTimeout(ytAutoplayCheckTimer);
            ytAutoplayCheckTimer = null;
        }
        ytAutoplayMutedFallback = false;
        if (syncTapBtn) {
            syncTapBtn.hidden = true;
            syncTapBtn.textContent = '🔊 Toca aquí para sincronizar audio/video con tu pareja';
        }
        ytMountingVideoId = null;
        lastSyncedVersion = 0;
        if (ytWrapper) {
            if (ytPlayerInstance?.destroy) {
                try { ytPlayerInstance.destroy(); } catch (_) {}
                ytPlayerInstance = null;
            }
            ytCurrentVideoId = null;
            ytWrapper.hidden = true;
            ytWrapper.innerHTML = '';
        }
        if (wpVideoEl) {
            wpVideoEl.pause();
            wpVideoEl.src = '';
            wpVideoEl.removeAttribute('data-src-url');
            wpVideoEl.hidden = true;
        }
        if (wpAudioEl) {
            wpAudioEl.pause();
            wpAudioEl.src = '';
            wpAudioEl.removeAttribute('data-src-url');
        }
        if (musicMiniBar) musicMiniBar.hidden = true;
        musicHeaderBtn?.classList.remove('is-playing');
        musicVinylEl?.classList.remove('is-spinning');
        if (musicTitleEl) musicTitleEl.textContent = 'Elige un MP3 de la lista guardada';
        syncAudioPlayerWidgets(false, 0, 0);
    }

    function stopSignalPolling() {
        if (signalPollTimer) {
            clearInterval(signalPollTimer);
            signalPollTimer = null;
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

    async function ensureIceServers() {
        try {
            const res = await fetch('/private-chat/theater/state', { headers: { 'Accept': 'application/json' } });
            if (res.ok) {
                const data = await res.json();
                if (Array.isArray(data.ice_servers) && data.ice_servers.length > 0) {
                    iceServers = data.ice_servers;
                }
            }
        } catch (_) {}
    }

    function tuneTheaterOpusSdp(sdp) {
        if (!sdp || typeof sdp !== 'string') return sdp;
        try {
            const lines = sdp.split('\r\n');
            const opusLine = lines.find((l) => /^a=rtpmap:\d+\s+opus\/48000/i.test(l));
            if (!opusLine) return sdp;
            const ptMatch = opusLine.match(/^a=rtpmap:(\d+)\s+opus/i);
            if (!ptMatch) return sdp;
            const fmtpPrefix = `a=fmtp:${ptMatch[1]} `;
            return lines.map((line) => {
                if (!line.startsWith(fmtpPrefix)) return line;
                const raw = line.slice(fmtpPrefix.length).split(';').filter(Boolean);
                const map = new Map();
                raw.forEach((kv) => {
                    const eq = kv.indexOf('=');
                    if (eq > 0) map.set(kv.slice(0, eq).trim(), kv.slice(eq + 1).trim());
                });
                map.set('usedtx', '0');
                map.set('useinbandfec', '1');
                map.set('cbr', '1');
                map.set('maxplaybackrate', '48000');
                map.set('maxaveragebitrate', '128000');
                return fmtpPrefix + Array.from(map.entries()).map(([k, v]) => `${k}=${v}`).join(';');
            }).join('\r\n');
        } catch (_) {
            return sdp;
        }
    }

    let rtcIceRestartTimer = null;

    function createPeerConnection(sessionToken, presenterMode) {
        cleanupRtcPeerOnly();
        if (rtcIceRestartTimer) {
            clearTimeout(rtcIceRestartTimer);
            rtcIceRestartTimer = null;
        }
        activeRtcSessionToken = sessionToken;
        hasJoinedRtcSession = true;

        const pc = new RTCPeerConnection({ iceServers, iceCandidatePoolSize: 6 });
        peerConnection = pc;

        pc.onicecandidate = (ev) => {
            if (ev.candidate) {
                sendRtcSignal(sessionToken, 'ice', ev.candidate.toJSON());
            }
        };

        pc.oniceconnectionstatechange = () => {
            const st = pc.iceConnectionState;
            if ((st === 'failed' || st === 'disconnected') && isRtcPresenter && !rtcIceRestartTimer) {
                rtcIceRestartTimer = setTimeout(async () => {
                    rtcIceRestartTimer = null;
                    if (!peerConnection || !isRtcPresenter || peerConnection.iceConnectionState === 'connected') return;
                    try {
                        const offer = await peerConnection.createOffer({ iceRestart: true });
                        await peerConnection.setLocalDescription(new RTCSessionDescription({ type: offer.type, sdp: tuneTheaterOpusSdp(offer.sdp) }));
                        await sendRtcSignal(sessionToken, 'offer', peerConnection.localDescription.toJSON());
                    } catch (_) {}
                }, 1400);
            }
        };

        pc.onconnectionstatechange = () => {
            const st = pc.connectionState;
            if (st === 'connected') {
                if (rtcIceRestartTimer) { clearTimeout(rtcIceRestartTimer); rtcIceRestartTimer = null; }
                setStatusLabel('🟢 En vivo · Conectado P2P HD');
            } else if (st === 'connecting') {
                setStatusLabel('🟡 Conectando transmisión...');
            } else if (st === 'failed') {
                setStatusLabel('⚠️ Red estricta bloqueó P2P (usa Cine Sincronizado o configura TURN en Admin)');
            } else if (st === 'disconnected') {
                setStatusLabel('🟠 Reconectando...');
            }
        };

        if (presenterMode && localStream) {
            localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));
        } else {
            pc.addTransceiver('video', { direction: 'recvonly' });
            pc.addTransceiver('audio', { direction: 'recvonly' });
            pc.ontrack = (ev) => {
                if (!rtcVideoEl) return;
                const [remoteStream] = ev.streams;
                if (remoteStream) {
                    rtcVideoEl.srcObject = remoteStream;
                    rtcVideoEl.hidden = false;
                    rtcVideoEl.muted = false;
                    rtcVideoEl.play().catch(() => {
                        rtcVideoEl.muted = true;
                        rtcVideoEl.play().catch(() => {});
                        setStatusLabel('🔇 Toca el reproductor para activar sonido');
                    });
                }
                if (rtcJoinBanner) rtcJoinBanner.hidden = true;
            };
        }

        return pc;
    }

    function startSignalPolling(sessionToken) {
        stopSignalPolling();
        lastSignalId = 0;

        const pollOnce = async () => {
            if (!activeRtcSessionToken || activeRtcSessionToken !== sessionToken) {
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
        };
        pollOnce();
        signalPollTimer = setInterval(pollOnce, 550);
    }

    async function handleIncomingSignal(sessionToken, sig) {
        const type = sig.signal_type;
        let parsed = null;
        try { parsed = sig.payload ? JSON.parse(sig.payload) : null; } catch (_) {}

        if (type === 'hangup') {
            cleanupAllMedia();
            if (dockEl) dockEl.hidden = true;
            return;
        }

        if (!peerConnection) return;

        if (type === 'ready' && isRtcPresenter) {
            try {
                const offer = await peerConnection.createOffer({ iceRestart: Boolean(peerConnection.remoteDescription) });
                await peerConnection.setLocalDescription(new RTCSessionDescription({ type: offer.type, sdp: tuneTheaterOpusSdp(offer.sdp) }));
                await sendRtcSignal(sessionToken, 'offer', peerConnection.localDescription.toJSON());
            } catch (_) {}
            return;
        }

        if (type === 'offer' && !isRtcPresenter && parsed) {
            await peerConnection.setRemoteDescription(new RTCSessionDescription(parsed));
            for (const cand of pendingIceCandidates) {
                await peerConnection.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
            }
            pendingIceCandidates = [];

            const answer = await peerConnection.createAnswer();
            await peerConnection.setLocalDescription(new RTCSessionDescription({ type: answer.type, sdp: tuneTheaterOpusSdp(answer.sdp) }));
            await sendRtcSignal(sessionToken, 'answer', peerConnection.localDescription.toJSON());
        } else if (type === 'answer' && isRtcPresenter && parsed) {
            await peerConnection.setRemoteDescription(new RTCSessionDescription(parsed));
            for (const cand of pendingIceCandidates) {
                await peerConnection.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
            }
            pendingIceCandidates = [];
        } else if (type === 'ice' && parsed) {
            if (peerConnection.remoteDescription) {
                await peerConnection.addIceCandidate(new RTCIceCandidate(parsed)).catch(() => {});
            } else {
                pendingIceCandidates.push(parsed);
            }
        }
    }

    async function startBroadcastStream(stream, title) {
        if (!stream) return;
        cleanupAllMedia();
        resetWatchPartyPlayers();
        await ensureIceServers();

        localStream = stream;
        isRtcPresenter = true;

        // Si el usuario detiene compartir pantalla desde la barra del navegador
        const vTrack = stream.getVideoTracks()[0];
        if (vTrack) {
            vTrack.addEventListener('ended', () => {
                stopTheaterForBoth();
            });
        }

        try {
            const res = await fetch('/private-chat/theater/screen-share', {
                method: 'POST',
                headers: headersJson(),
                body: JSON.stringify({ title }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                cleanupAllMedia();
                setFeedback?.(data.message || 'No se pudo iniciar la transmisión.', true);
                return;
            }
            if (Array.isArray(data.ice_servers)) iceServers = data.ice_servers;
            currentTheater = data.theater;
            const token = data.theater.rtc_session_token;

            togglePanel(false);
            if (dockEl) dockEl.hidden = false;
            if (dockTitleEl) dockTitleEl.textContent = `📡 ${title}`;
            setStatusLabel('🟡 Esperando que se conecte...');

            const pc = createPeerConnection(token, true);
            if (rtcVideoEl) {
                rtcVideoEl.srcObject = stream;
                rtcVideoEl.muted = true; // Evitar eco local al presentador
                rtcVideoEl.hidden = false;
                rtcVideoEl.play().catch(() => {});
            }
            if (rtcJoinBanner) rtcJoinBanner.hidden = true;

            const offer = await pc.createOffer();
            await pc.setLocalDescription(new RTCSessionDescription({ type: offer.type, sdp: tuneTheaterOpusSdp(offer.sdp) }));
            await sendRtcSignal(token, 'offer', pc.localDescription.toJSON());
            startSignalPolling(token);
        } catch (_) {
            cleanupAllMedia();
            setFeedback?.('Error de conexión al iniciar pantalla compartida.', true);
        }
    }

    // Botón Compartir Pantalla (PC/Laptop Chrome/Edge)
    btnShareScreen?.addEventListener('click', async () => {
        if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function') {
            setFeedback?.('Tu navegador móvil no permite capturar pantalla externa. Usa "📱 Transmitir video local" o "🍿 Cine Sincronizado".', true);
            return;
        }
        try {
            const stream = await navigator.mediaDevices.getDisplayMedia({
                video: { frameRate: { ideal: 30, max: 60 } },
                audio: {
                    echoCancellation: false,
                    noiseSuppression: false,
                    autoGainControl: false,
                },
            });
            await startBroadcastStream(stream, 'Pantalla compartida en vivo');
        } catch (err) {
            if (err?.name !== 'AbortError' && err?.name !== 'NotAllowedError') {
                setFeedback?.('No se pudo capturar la pantalla.', true);
            }
        }
    });

    // Botón Transmitir Video Local en Vivo por WebRTC (funciona en PC y Móvil Android/Chrome)
    localVideoStreamInput?.addEventListener('change', async () => {
        const file = localVideoStreamInput.files?.[0];
        if (!file || !localSourceVideoEl) return;

        const objectUrl = URL.createObjectURL(file);
        localSourceVideoEl.src = objectUrl;
        localSourceVideoEl.muted = false;
        localSourceVideoEl.loop = false;

        try {
            await localSourceVideoEl.play();
            const capFn = localSourceVideoEl.captureStream || localSourceVideoEl.mozCaptureStream;
            if (typeof capFn !== 'function') {
                localSourceVideoEl.pause();
                setFeedback?.('Este navegador no soporta captura directa de video local; sube un enlace en Cine Sincronizado.', true);
                localVideoStreamInput.value = '';
                return;
            }
            const stream = capFn.call(localSourceVideoEl);
            await startBroadcastStream(stream, `🎬 ${file.name}`);
        } catch (_) {
            setFeedback?.('No se pudo iniciar la transmisión del video.', true);
        } finally {
            localVideoStreamInput.value = '';
        }
    });

    // Receptor toca "▶ Unirse y ver con audio"
    rtcJoinBtn?.addEventListener('click', async () => {
        const token = currentTheater?.rtc_session_token;
        if (!token) return;

        await ensureIceServers();
        createPeerConnection(token, false);
        setStatusLabel('🟡 Conectando señal en vivo...');
        await sendRtcSignal(token, 'ready', { ts: Date.now() });
        startSignalPolling(token);
    });

    async function stopTheaterForBoth() {
        cleanupAllMedia();
        resetWatchPartyPlayers();
        if (dockEl) dockEl.hidden = true;
        const t0 = Date.now();
        try {
            const res = await fetch('/private-chat/theater/stop', {
                method: 'POST',
                headers: headersJson(),
            });
            const t1 = Date.now();
            if (res.ok) {
                const data = await res.json();
                if (data.theater) acceptTheaterPayload(data.theater, { t0, t1 });
            }
        } catch (_) {}
    }

    async function forceResyncFromServer() {
        // Desbloquear reproducción y sonido SINCRÓNICAMENTE dentro del gesto del usuario (antes del await)
        ytAutoplayMutedFallback = false;
        if (syncTapBtn) {
            syncTapBtn.hidden = true;
            syncTapBtn.textContent = '🔊 Toca aquí para sincronizar audio/video con tu pareja';
        }
        if (currentTheater?.media_kind === 'youtube' && ytPlayerInstance) {
            try {
                ytPlayerInstance.unMute?.();
                ytPlayerInstance.setVolume?.(100);
                if (currentTheater.is_playing) ytPlayerInstance.playVideo?.();
            } catch (_) {}
        } else if (currentTheater?.media_kind === 'audio_url' && wpAudioEl) {
            try {
                wpAudioEl.muted = false;
                wpAudioEl.volume = isMusicLocalMuted ? 0 : localMusicVolume;
                if (currentTheater.is_playing) wpAudioEl.play?.().catch(() => {});
            } catch (_) {}
        } else if (wpVideoEl && !wpVideoEl.hidden) {
            try {
                wpVideoEl.muted = false;
                if (currentTheater?.is_playing) wpVideoEl.play?.().catch(() => {});
            } catch (_) {}
        }

        const t0 = Date.now();
        try {
            const res = await fetch('/private-chat/theater/state', { headers: { 'Accept': 'application/json' } });
            const t1 = Date.now();
            if (res.ok) {
                const data = await res.json();
                if (data.theater) {
                    applyTheaterState(data.theater, { force: true, timing: { t0, t1 } });
                }
            }
        } catch (_) {}
    }

    dockResyncBtn?.addEventListener('click', forceResyncFromServer);
    syncTapBtn?.addEventListener('click', forceResyncFromServer);

    dockStopBtn?.addEventListener('click', stopTheaterForBoth);

    // ── SINCRONIZACIÓN PASIVA RECIBIDA DESDE EL POLL DEL CHAT PRIVADO ──────────
    function applyTheaterState(theater, { force = false, timing = null } = {}) {
        if (!theater) return;
        const incomingVer = Number(theater.version || 0);
        if (isTracksLoaded && incomingVer > lastTracksFetchVersion && musicPanelEl && !musicPanelEl.hidden) {
            loadSavedMusicTracks();
        }
        const prevMode = currentTheater?.mode || 'idle';
        if (!acceptTheaterPayload(theater, timing)) {
            return;
        }

        if (theater.mode === 'idle') {
            if (prevMode !== 'idle' || force) {
                cleanupAllMedia();
                resetWatchPartyPlayers();
                if (dockEl) dockEl.hidden = true;
            }
            return;
        }

        if (theater.mode === 'watch_party') {
            cleanupAllMedia();
            if (theater.media_kind === 'audio_url' && theater.media_url) {
                mountAudioWatchParty(theater.media_url, theater, { force });
                return;
            }
            if (dockEl) dockEl.hidden = false;
            syncMusicMiniBarVisibility();
            if (dockTitleEl) dockTitleEl.textContent = `🍿 ${theater.media_title || 'Cine Sincronizado'}`;
            if (!ytAutoplayMutedFallback) {
                setStatusLabel(theater.is_playing ? '▶ Reproduciendo juntos' : '⏸ En pausa');
            }
            renderSharedQueue(theater.queue);

            if (theater.media_kind === 'youtube' && theater.youtube_id) {
                mountYouTubeWatchParty(theater.youtube_id, theater, { force });
            } else if (theater.media_url) {
                mountDirectVideoWatchParty(theater.media_url, theater, { force });
            }
            return;
        }

        if (dockEl) dockEl.hidden = false;

        if (theater.mode === 'screen_share') {
            resetWatchPartyPlayers();
            if (dockTitleEl) dockTitleEl.textContent = `📡 ${theater.media_title || 'Transmisión en vivo'}`;

            const myRole = getMyRole?.();
            const isHost = myRole && theater.host_role === myRole;

            if (isHost && isRtcPresenter) {
                // El presentador ya está conectado enviando su stream
                return;
            }

            if (!hasJoinedRtcSession || activeRtcSessionToken !== theater.rtc_session_token) {
                if (rtcVideoEl) rtcVideoEl.hidden = true;
                if (rtcJoinBanner) rtcJoinBanner.hidden = false;
                setStatusLabel('📡 Transmisión lista para unirse');
            }
        }
    }

    function setDuckingFactor(factor = 1) {
        const f = Math.max(0.15, Math.min(1, Number(factor) || 1));
        if (ytPlayerInstance && !ytAutoplayMutedFallback) {
            try { ytPlayerInstance.setVolume?.(Math.round(100 * f)); } catch (_) {}
        }
        if (wpAudioEl) {
            try { wpAudioEl.volume = (isMusicLocalMuted ? 0 : localMusicVolume) * f; } catch (_) {}
        }
        if (wpVideoEl && !wpVideoEl.hidden) {
            try { wpVideoEl.volume = f; } catch (_) {}
        }
    }

    return {
        applyTheaterState,
        setDuckingFactor,
        forceResyncFromServer,
        openMusicPlayer: () => toggleMusicPanel(true),
        loadSavedMusicTracks,
        isWatchPartyActive: () => currentTheater?.mode === 'watch_party',
        cleanupOnClose: () => {
            if (isRtcPresenter) {
                stopTheaterForBoth();
            } else {
                cleanupRtcPeerOnly();
                resetWatchPartyPlayers();
            }
        },
    };
}
