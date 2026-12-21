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
    const wpSearchResultsEl = document.getElementById('pchat-theater-search-results');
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
    const rtcVideoEl = document.getElementById('pchat-theater-rtc-video');
    const rtcJoinBanner = document.getElementById('pchat-theater-rtc-join');
    const rtcJoinBtn = document.getElementById('pchat-theater-rtc-join-btn');
    const localSourceVideoEl = document.getElementById('pchat-theater-local-src');

    let currentTheater = { mode: 'idle', version: 0 };
    let iceServers = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];

    // Estado YouTube & MP4 Watch Party
    let ytCurrentVideoId = null;
    let ytMountingVideoId = null;
    let ytAutoplayCheckTimer = null;
    let ytKnownState = -1; // 0=ended, 1=playing, 2=paused, 3=buffering
    let ytApiReadyPromise = null;
    let ytPlayerInstance = null;
    let ytWatchdogTimer = null;
    let ytLastSampleTime = 0;
    let ytLastSampleTs = 0;
    let ytPendingSeekAfterBuffer = null;
    let ytSuppressedTargetPos = null;
    let lastSyncedVersion = 0;
    let localSyncCooldownUntil = 0;
    let suppressRemoteSyncEventsUntil = 0;
    let lastSyncSentAt = 0;
    let trailingSyncTimer = null;
    let pendingSyncPayload = null;
    let isSyncInFlight = false;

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
    }

    toggleBtn?.addEventListener('click', () => togglePanel());
    panelCloseBtn?.addEventListener('click', () => togglePanel(false));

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
            const prevReady = window.onYouTubeIframeAPIReady;
            window.onYouTubeIframeAPIReady = () => {
                if (typeof prevReady === 'function') prevReady();
                resolve(window.YT);
            };
            if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
                const tag = document.createElement('script');
                tag.src = 'https://www.youtube.com/iframe_api';
                document.head.appendChild(tag);
            }
            // Fallback por si YT ya cargó antes
            const checkTimer = setInterval(() => {
                if (window.YT && window.YT.Player) {
                    clearInterval(checkTimer);
                    resolve(window.YT);
                }
            }, 300);
        });
        return ytApiReadyPromise;
    }

    function stopYtWatchdog() {
        if (ytWatchdogTimer) {
            clearInterval(ytWatchdogTimer);
            ytWatchdogTimer = null;
        }
        ytPendingSeekAfterBuffer = null;
    }

    function clearPendingSyncTimers() {
        if (trailingSyncTimer) {
            clearTimeout(trailingSyncTimer);
            trailingSyncTimer = null;
        }
        pendingSyncPayload = null;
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

            if (now < suppressRemoteSyncEventsUntil) {
                const isNearSuppressedSeek = ytSuppressedTargetPos === null || Math.abs(curTime - ytSuppressedTargetPos) <= 2.5;
                if (isNearSuppressedSeek) {
                    ytLastSampleTime = curTime;
                    ytLastSampleTs = now;
                    ytPendingSeekAfterBuffer = null;
                    return;
                }
                // El usuario movió manualmente el tiempo lejos del objetivo remoto: sincronizar de inmediato
                suppressRemoteSyncEventsUntil = 0;
                ytSuppressedTargetPos = null;
            }

            const dt = (now - ytLastSampleTs) / 1000;
            const expected = state === 1
                ? ytLastSampleTime + (Math.max(0, dt) * rate)
                : ytLastSampleTime;

            if (state === 3 && Math.abs(curTime - ytLastSampleTime) > 1.8) {
                ytPendingSeekAfterBuffer = curTime;
            }

            // Detectar adelanto o atraso manual en la barra de YouTube (playing o paused)
            if ((state === 1 || state === 2) && dt > 0 && dt < 3.0 && Math.abs(curTime - expected) > 1.8) {
                ytLastSampleTime = curTime;
                ytLastSampleTs = now;
                ytPendingSeekAfterBuffer = null;
                scheduleWatchPartySync(state === 1, curTime, rate, { immediate: true });
                return;
            }

            ytLastSampleTime = curTime;
            ytLastSampleTs = now;
        }, 400);
    }

    async function mountYouTubeWatchParty(videoId, theater, { force = false } = {}) {
        if (!ytWrapper || !videoId) return;
        ytWrapper.hidden = false;
        if (wpVideoEl) { wpVideoEl.pause(); wpVideoEl.hidden = true; wpVideoEl.src = ''; }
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

        const initPos = Math.max(0, Number(theater.playback_position || 0));
        ytPlayerInstance = new YT.Player('pchat-yt-player-mount', {
            videoId,
            playerVars: {
                autoplay: theater.is_playing ? 1 : 0,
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
                            ifr.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen');
                        }
                    } catch (_) {}
                    startYtWatchdog();
                    syncYouTubePlayback(currentTheater, { force: true });
                    scheduleAutoplayCheck();
                },
                onPlaybackRateChange: (ev) => {
                    if (Date.now() < suppressRemoteSyncEventsUntil) return;
                    if (currentTheater.mode !== 'watch_party') return;
                    const pos = typeof ytPlayerInstance?.getCurrentTime === 'function'
                        ? Number(ytPlayerInstance.getCurrentTime() || 0)
                        : 0;
                    const state = typeof ytPlayerInstance?.getPlayerState === 'function'
                        ? ytPlayerInstance.getPlayerState()
                        : ytKnownState;
                    scheduleWatchPartySync(state === 1, pos, Number(ev.data || 1));
                },
                onStateChange: (ev) => {
                    if (Date.now() < suppressRemoteSyncEventsUntil) return;
                    if (currentTheater.mode !== 'watch_party') return;

                    const stateCode = ev.data;
                    ytKnownState = stateCode;
                    const rate = typeof ytPlayerInstance?.getPlaybackRate === 'function'
                        ? Number(ytPlayerInstance.getPlaybackRate() || 1)
                        : 1;
                    let pos = typeof ytPlayerInstance?.getCurrentTime === 'function'
                        ? Number(ytPlayerInstance.getCurrentTime() || 0)
                        : 0;

                    if (stateCode === YT.PlayerState.ENDED) {
                        // Evitar bucle infinito: al terminar, pausar limpiamente en 0:00 y detener reloj remoto
                        suppressRemoteSyncEventsUntil = Date.now() + 2200;
                        localSyncCooldownUntil = Date.now() + 4000;
                        ytPendingSeekAfterBuffer = null;
                        ytLastSampleTime = 0;
                        ytLastSampleTs = Date.now();
                        try {
                            ytPlayerInstance.seekTo?.(0, true);
                            ytPlayerInstance.pauseVideo?.();
                        } catch (_) {}
                        setStatusLabel('⏸ Video finalizado · Pulsa ▶ para repetir');
                        scheduleWatchPartySync(false, 0, rate, { immediate: true });
                        return;
                    }

                    if (stateCode === YT.PlayerState.PLAYING) {
                        if (syncTapBtn) syncTapBtn.hidden = true;
                        if (ytPendingSeekAfterBuffer !== null && Math.abs(pos - ytPendingSeekAfterBuffer) < 3.0) {
                            pos = ytPendingSeekAfterBuffer;
                        }
                        ytPendingSeekAfterBuffer = null;
                        ytLastSampleTime = pos;
                        ytLastSampleTs = Date.now();
                        scheduleWatchPartySync(true, pos, rate);
                    } else if (stateCode === YT.PlayerState.PAUSED) {
                        if (syncTapBtn && !syncTapBtn.hidden) {
                            return;
                        }
                        ytLastSampleTime = pos;
                        ytLastSampleTs = Date.now();
                        scheduleWatchPartySync(false, pos, rate);
                    }
                },
            },
        });
    }

    function scheduleAutoplayCheck() {
        if (ytAutoplayCheckTimer) clearTimeout(ytAutoplayCheckTimer);
        ytAutoplayCheckTimer = setTimeout(() => {
            if (!ytPlayerInstance || currentTheater.mode !== 'watch_party' || !currentTheater.is_playing) {
                if (syncTapBtn) syncTapBtn.hidden = true;
                return;
            }
            const st = typeof ytPlayerInstance.getPlayerState === 'function' ? ytPlayerInstance.getPlayerState() : -1;
            if (st !== 1 && st !== 3 && syncTapBtn) {
                syncTapBtn.hidden = false;
                setStatusLabel('🔇 Toca "Sincronizar" para iniciar con audio');
            } else if (syncTapBtn) {
                syncTapBtn.hidden = true;
            }
        }, 1400);
    }

    function computeCompensatedPosition(theater) {
        const base = Math.max(0, Number(theater.playback_position || 0));
        if (!theater.is_playing || !theater.server_time_ms) return base;
        const netLagSec = Math.max(0, Math.min(2.0, (Date.now() - Number(theater.server_time_ms)) / 1000));
        const rate = Math.max(0.5, Math.min(2.5, Number(theater.playback_rate || 1)));
        return base + (netLagSec * rate);
    }

    function syncYouTubePlayback(theater, { force = false } = {}) {
        if (!ytPlayerInstance || typeof ytPlayerInstance.getPlayerState !== 'function') return;

        const incomingVersion = Number(theater.version || 0);
        const isNewVersion = incomingVersion !== lastSyncedVersion;
        if (!force && !isNewVersion && Date.now() < localSyncCooldownUntil) {
            return;
        }

        const st = ytPlayerInstance.getPlayerState();
        if (!force && !isNewVersion && st === 0) {
            return;
        }

        const duration = typeof ytPlayerInstance.getDuration === 'function'
            ? Number(ytPlayerInstance.getDuration() || 0)
            : 0;
        const rawTargetPos = computeCompensatedPosition(theater);
        const curPos = typeof ytPlayerInstance.getCurrentTime === 'function'
            ? Number(ytPlayerInstance.getCurrentTime() || 0)
            : 0;

        // Si el tiempo estimado del servidor superó la duración real, normalizar a inicio pausado en lugar de ciclar al final
        if (duration > 2 && rawTargetPos >= Math.max(0, duration - 1.0)) {
            suppressRemoteSyncEventsUntil = Date.now() + 2200;
            lastSyncedVersion = incomingVersion;
            ytLastSampleTime = 0;
            ytLastSampleTs = Date.now();
            ytPlayerInstance.seekTo?.(0, true);
            ytPlayerInstance.pauseVideo?.();
            if (theater.is_playing) {
                scheduleWatchPartySync(false, 0, Number(theater.playback_rate || 1), { immediate: true });
            }
            return;
        }

        const targetRate = Number(theater.playback_rate || 1);
        if (typeof ytPlayerInstance.getPlaybackRate === 'function' && typeof ytPlayerInstance.setPlaybackRate === 'function') {
            const curRate = Number(ytPlayerInstance.getPlaybackRate() || 1);
            if (Math.abs(curRate - targetRate) > 0.05) {
                suppressRemoteSyncEventsUntil = Date.now() + 700;
                ytSuppressedTargetPos = rawTargetPos;
                ytPlayerInstance.setPlaybackRate(targetRate);
            }
        }

        if (isNewVersion || force) {
            lastSyncedVersion = incomingVersion;

            if (Math.abs(curPos - rawTargetPos) > 1.4) {
                suppressRemoteSyncEventsUntil = Date.now() + 900;
                ytSuppressedTargetPos = rawTargetPos;
                ytPlayerInstance.seekTo?.(rawTargetPos, true);
                ytLastSampleTime = rawTargetPos;
                ytLastSampleTs = Date.now();
            }

            if (theater.is_playing && st !== 1 && st !== 3) {
                suppressRemoteSyncEventsUntil = Date.now() + 900;
                ytSuppressedTargetPos = rawTargetPos;
                ytPlayerInstance.playVideo?.();
                scheduleAutoplayCheck();
            } else if (!theater.is_playing && (st === 1 || st === 3)) {
                suppressRemoteSyncEventsUntil = Date.now() + 700;
                ytSuppressedTargetPos = rawTargetPos;
                ytPlayerInstance.pauseVideo?.();
                if (syncTapBtn) syncTapBtn.hidden = true;
            }
            return;
        }

        // Misma versión (polling pasivo): corregir deriva > 2.6 s mientras ambos están reproduciendo
        if (theater.is_playing && st === 1 && Math.abs(curPos - rawTargetPos) > 2.6) {
            suppressRemoteSyncEventsUntil = Date.now() + 900;
            ytSuppressedTargetPos = rawTargetPos;
            ytPlayerInstance.seekTo?.(rawTargetPos, true);
            ytLastSampleTime = rawTargetPos;
            ytLastSampleTs = Date.now();
        }
    }

    // ── REPRODUCTOR HTML5 MP4 / WEBM WATCH PARTY ─────────────────────────────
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

        const incomingVersion = Number(theater.version || 0);
        const isNewVersion = incomingVersion !== lastSyncedVersion;
        if (!force && !srcChanged && !isNewVersion && Date.now() < localSyncCooldownUntil) {
            return;
        }

        lastSyncedVersion = incomingVersion;
        suppressRemoteSyncEventsUntil = Date.now() + 1800;

        const targetRate = Math.max(0.5, Math.min(2.5, Number(theater.playback_rate || 1)));
        if (Math.abs((wpVideoEl.playbackRate || 1) - targetRate) > 0.05) {
            wpVideoEl.playbackRate = targetRate;
        }

        const targetPos = computeCompensatedPosition(theater);
        if (wpVideoEl.readyState >= 1) {
            const dur = Number(wpVideoEl.duration || 0);
            const safeTarget = (dur > 2 && targetPos >= dur - 0.8) ? 0 : targetPos;
            const driftThreshold = (isNewVersion || force) ? 1.4 : 2.6;
            if (Math.abs(wpVideoEl.currentTime - safeTarget) > driftThreshold) {
                wpVideoEl.currentTime = safeTarget;
            }
        }
        if (theater.is_playing && wpVideoEl.paused) {
            wpVideoEl.play().then(() => {
                if (syncTapBtn) syncTapBtn.hidden = true;
            }).catch(() => {
                if (syncTapBtn) syncTapBtn.hidden = false;
                setStatusLabel('🔇 Toca "Sincronizar" para iniciar sonido');
            });
        } else if (!theater.is_playing && !wpVideoEl.paused) {
            wpVideoEl.pause();
            if (syncTapBtn) syncTapBtn.hidden = true;
        }
    }

    wpVideoEl?.addEventListener('play', () => {
        if (syncTapBtn) syncTapBtn.hidden = true;
        if (Date.now() < suppressRemoteSyncEventsUntil || currentTheater.mode !== 'watch_party') return;
        scheduleWatchPartySync(true, wpVideoEl.currentTime || 0, wpVideoEl.playbackRate || 1);
    });
    wpVideoEl?.addEventListener('pause', () => {
        if (Date.now() < suppressRemoteSyncEventsUntil || currentTheater.mode !== 'watch_party') return;
        scheduleWatchPartySync(false, wpVideoEl.currentTime || 0, wpVideoEl.playbackRate || 1);
    });
    wpVideoEl?.addEventListener('seeked', () => {
        if (Date.now() < suppressRemoteSyncEventsUntil || currentTheater.mode !== 'watch_party') return;
        scheduleWatchPartySync(!wpVideoEl.paused, wpVideoEl.currentTime || 0, wpVideoEl.playbackRate || 1, { immediate: true });
    });
    wpVideoEl?.addEventListener('ratechange', () => {
        if (Date.now() < suppressRemoteSyncEventsUntil || currentTheater.mode !== 'watch_party') return;
        scheduleWatchPartySync(!wpVideoEl.paused, wpVideoEl.currentTime || 0, wpVideoEl.playbackRate || 1, { immediate: true });
    });
    wpVideoEl?.addEventListener('ended', () => {
        if (Date.now() < suppressRemoteSyncEventsUntil || currentTheater.mode !== 'watch_party') return;
        suppressRemoteSyncEventsUntil = Date.now() + 2000;
        localSyncCooldownUntil = Date.now() + 4000;
        wpVideoEl.currentTime = 0;
        wpVideoEl.pause();
        setStatusLabel('⏸ Video finalizado · Pulsa ▶ para repetir');
        scheduleWatchPartySync(false, 0, wpVideoEl.playbackRate || 1, { immediate: true });
    });

    function scheduleWatchPartySync(isPlaying, position, playbackRate = 1, { immediate = false } = {}) {
        localSyncCooldownUntil = Date.now() + 3800;
        pendingSyncPayload = {
            is_playing: Boolean(isPlaying),
            playback_position: Math.max(0, Number(position) || 0),
            playback_rate: Math.max(0.5, Math.min(2.5, Number(playbackRate) || 1)),
        };

        if (trailingSyncTimer) {
            clearTimeout(trailingSyncTimer);
            trailingSyncTimer = null;
        }

        const elapsed = Date.now() - lastSyncSentAt;
        const minGapMs = immediate ? 180 : 420;
        const waitMs = isSyncInFlight ? 220 : Math.max(0, minGapMs - elapsed);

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
        isSyncInFlight = true;
        lastSyncSentAt = Date.now();

        try {
            const res = await fetch('/private-chat/theater/sync', {
                method: 'POST',
                headers: headersJson(),
                body: JSON.stringify(payload),
            });
            if (res.ok) {
                const data = await res.json();
                if (data.theater) {
                    currentTheater = data.theater;
                    lastSyncedVersion = Number(data.theater.version || lastSyncedVersion);
                    setStatusLabel(data.theater.is_playing ? '▶ Reproduciendo juntos' : '⏸ En pausa');
                }
            }
        } catch (_) {
        } finally {
            isSyncInFlight = false;
            if (pendingSyncPayload && !trailingSyncTimer) {
                trailingSyncTimer = setTimeout(() => {
                    trailingSyncTimer = null;
                    flushWatchPartySync();
                }, 220);
            }
        }
    }

    // ── INICIAR WATCH PARTY / BUSCADOR DIRECTO DE YOUTUBE ────────────────────
    function looksLikeMediaUrl(value) {
        const v = String(value || '').trim();
        if (!v) return false;
        if (/^(https?:\/\/|\/storage\/|\/audio\/)/i.test(v)) return true;
        return /(?:youtube\.com\/|youtu\.be\/)/i.test(v);
    }

    async function startWatchPartyFromUrl(rawUrl, customTitle = '') {
        let url = String(rawUrl || '').trim();
        if (!url) return;
        if (!/^(https?:\/\/|\/)/i.test(url)) {
            url = `https://${url}`;
        }

        try {
            const res = await fetch('/private-chat/theater/watch-party', {
                method: 'POST',
                headers: headersJson(),
                body: JSON.stringify({
                    url,
                    title: (customTitle || wpTitleInput?.value || '').trim() || undefined,
                    position: 0,
                    is_playing: true,
                }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                setFeedback?.(data.message || 'No se pudo iniciar el Cine Sincronizado.', true);
                return;
            }
            if (wpSearchResultsEl) {
                wpSearchResultsEl.hidden = true;
                wpSearchResultsEl.innerHTML = '';
            }
            togglePanel(false);
            if (wpUrlInput) wpUrlInput.value = '';
            if (wpTitleInput) wpTitleInput.value = '';
            applyTheaterState(data.theater, { force: true });
        } catch (_) {
            setFeedback?.('Error de conexión al iniciar Cine Sincronizado.', true);
        }
    }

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

            const playBtn = document.createElement('button');
            playBtn.type = 'button';
            playBtn.className = 'pchat-yts-play-btn';
            playBtn.textContent = '▶ Poner';
            playBtn.addEventListener('click', () => {
                startWatchPartyFromUrl(item.url, item.title);
            });

            row.appendChild(thumb);
            row.appendChild(info);
            row.appendChild(playBtn);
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
        clearPendingSyncTimers();
        if (ytAutoplayCheckTimer) {
            clearTimeout(ytAutoplayCheckTimer);
            ytAutoplayCheckTimer = null;
        }
        if (syncTapBtn) syncTapBtn.hidden = true;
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

    function createPeerConnection(sessionToken, presenterMode) {
        cleanupRtcPeerOnly();
        activeRtcSessionToken = sessionToken;
        hasJoinedRtcSession = true;

        const pc = new RTCPeerConnection({ iceServers });
        peerConnection = pc;

        pc.onicecandidate = (ev) => {
            if (ev.candidate) {
                sendRtcSignal(sessionToken, 'ice', ev.candidate.toJSON());
            }
        };

        pc.onconnectionstatechange = () => {
            const st = pc.connectionState;
            if (st === 'connected') {
                setStatusLabel('🟢 En vivo · Conectado P2P');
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

        signalPollTimer = setInterval(async () => {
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
        }, 900);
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

        if (type === 'offer' && !isRtcPresenter && parsed) {
            await peerConnection.setRemoteDescription(new RTCSessionDescription(parsed));
            for (const cand of pendingIceCandidates) {
                await peerConnection.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
            }
            pendingIceCandidates = [];

            const answer = await peerConnection.createAnswer();
            await peerConnection.setLocalDescription(answer);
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
            await pc.setLocalDescription(offer);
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
                audio: true,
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
        startSignalPolling(token);
    });

    async function stopTheaterForBoth() {
        cleanupAllMedia();
        resetWatchPartyPlayers();
        if (dockEl) dockEl.hidden = true;
        try {
            const res = await fetch('/private-chat/theater/stop', {
                method: 'POST',
                headers: headersJson(),
            });
            if (res.ok) {
                const data = await res.json();
                if (data.theater) currentTheater = data.theater;
            }
        } catch (_) {}
    }

    async function forceResyncFromServer() {
        if (syncTapBtn) syncTapBtn.hidden = true;
        try {
            const res = await fetch('/private-chat/theater/state', { headers: { 'Accept': 'application/json' } });
            if (res.ok) {
                const data = await res.json();
                if (data.theater) {
                    applyTheaterState(data.theater, { force: true });
                    if (data.theater.media_kind === 'youtube' && ytPlayerInstance && data.theater.is_playing) {
                        ytPlayerInstance.playVideo?.();
                    } else if (wpVideoEl && !wpVideoEl.hidden && data.theater.is_playing) {
                        wpVideoEl.play().catch(() => {});
                    }
                }
            }
        } catch (_) {}
    }

    dockResyncBtn?.addEventListener('click', forceResyncFromServer);
    syncTapBtn?.addEventListener('click', forceResyncFromServer);

    dockStopBtn?.addEventListener('click', stopTheaterForBoth);

    // ── SINCRONIZACIÓN PASIVA RECIBIDA DESDE EL POLL DEL CHAT PRIVADO ──────────
    function applyTheaterState(theater, { force = false } = {}) {
        if (!theater) return;
        const prev = currentTheater || {};
        currentTheater = theater;

        if (theater.mode === 'idle') {
            if (prev.mode !== 'idle' || force) {
                cleanupAllMedia();
                resetWatchPartyPlayers();
                if (dockEl) dockEl.hidden = true;
            }
            return;
        }

        if (dockEl) dockEl.hidden = false;

        if (theater.mode === 'watch_party') {
            cleanupAllMedia();
            if (dockTitleEl) dockTitleEl.textContent = `🍿 ${theater.media_title || 'Cine Sincronizado'}`;
            setStatusLabel(theater.is_playing ? '▶ Reproduciendo juntos' : '⏸ En pausa');

            if (theater.media_kind === 'youtube' && theater.youtube_id) {
                mountYouTubeWatchParty(theater.youtube_id, theater, { force });
            } else if (theater.media_url) {
                mountDirectVideoWatchParty(theater.media_url, theater, { force });
            }
            return;
        }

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

    return {
        applyTheaterState,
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
