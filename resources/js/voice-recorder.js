// ═══════════════════════════════════════════════════════════════════════════
//  GRABADORA Y REPRODUCTOR DE NOTAS DE VOZ (Estándar MediaRecorder + UI WhatsApp)
// ═══════════════════════════════════════════════════════════════════════════

export function formatAudioSeconds(totalSeconds) {
    const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export function pickSupportedAudioMime() {
    if (typeof MediaRecorder === 'undefined') return { mimeType: '', ext: 'webm' };
    const isAppleMobile = /iPad|iPhone|iPod/i.test(navigator.userAgent || '')
        || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

    const candidates = isAppleMobile
        ? [
            { mimeType: 'audio/mp4', ext: 'm4a' },
            { mimeType: 'audio/webm;codecs=opus', ext: 'webm' },
            { mimeType: 'audio/webm', ext: 'webm' },
        ]
        : [
            { mimeType: 'audio/webm;codecs=opus', ext: 'webm' },
            { mimeType: 'audio/webm', ext: 'webm' },
            { mimeType: 'audio/ogg;codecs=opus', ext: 'ogg' },
            { mimeType: 'audio/mp4', ext: 'm4a' },
        ];

    for (const c of candidates) {
        if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(c.mimeType)) {
            return c;
        }
    }
    return { mimeType: '', ext: isAppleMobile ? 'm4a' : 'webm' };
}

export function createVoiceRecorderController({ onTimer, onStateChange, onError } = {}) {
    let mediaRecorder = null;
    let stream = null;
    let chunks = [];
    let startTime = 0;
    let timerInterval = null;
    let isRecording = false;
    let resolveStop = null;
    let discardOnStop = false;
    let chosenFormat = pickSupportedAudioMime();

    function cleanupStream() {
        if (timerInterval) {
            clearInterval(timerInterval);
            timerInterval = null;
        }
        if (stream) {
            stream.getTracks().forEach((t) => {
                try { t.stop(); } catch (_) {}
            });
            stream = null;
        }
        mediaRecorder = null;
        isRecording = false;
    }

    async function start() {
        if (isRecording) return false;
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
            onError?.('Tu navegador no permite grabar audio directo en este contexto (requiere HTTPS). Puedes adjuntar un archivo de audio.');
            return false;
        }

        try {
            stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                },
            });
            chosenFormat = pickSupportedAudioMime();
            chunks = [];
            discardOnStop = false;

            const options = chosenFormat.mimeType ? { mimeType: chosenFormat.mimeType } : undefined;
            mediaRecorder = new MediaRecorder(stream, options);

            mediaRecorder.ondataavailable = (e) => {
                if (e.data && e.data.size > 0) {
                    chunks.push(e.data);
                }
            };

            mediaRecorder.onstop = () => {
                const elapsedSec = Math.max(1, Math.round((Date.now() - startTime) / 1000));
                const rawMime = mediaRecorder?.mimeType || chosenFormat.mimeType || 'audio/webm';
                const cleanMime = rawMime.split(';')[0].trim() || 'audio/webm';
                const ext = cleanMime.includes('mp4') || cleanMime.includes('m4a')
                    ? 'm4a'
                    : (cleanMime.includes('ogg') ? 'ogg' : 'webm');
                const blob = chunks.length > 0 ? new Blob(chunks, { type: rawMime }) : null;

                const pendingResolve = resolveStop;
                resolveStop = null;
                const shouldDiscard = discardOnStop;
                cleanupStream();
                onStateChange?.(false);

                if (shouldDiscard || !blob || blob.size < 120) {
                    pendingResolve?.(null);
                    return;
                }

                const file = new File([blob], `nota-voz-${Date.now()}.${ext}`, { type: cleanMime });
                const objectUrl = URL.createObjectURL(blob);
                pendingResolve?.({ file, blob, durationSec: elapsedSec, objectUrl, ext });
            };

            startTime = Date.now();
            isRecording = true;
            // En iOS/m4a sin timeslice evita fragmentos inválidos al reproducir
            if (chosenFormat.ext === 'm4a') {
                mediaRecorder.start();
            } else {
                mediaRecorder.start(250);
            }
            onTimer?.(0);
            onStateChange?.(true);

            timerInterval = setInterval(() => {
                const elapsed = Math.floor((Date.now() - startTime) / 1000);
                onTimer?.(elapsed);
                if (elapsed >= 240) {
                    stop();
                }
            }, 250);

            return true;
        } catch (err) {
            cleanupStream();
            onStateChange?.(false);
            onError?.('No se pudo acceder al micrófono. Verifica los permisos del navegador.');
            return false;
        }
    }

    function stop() {
        return new Promise((resolve) => {
            if (!isRecording || !mediaRecorder) {
                resolve(null);
                return;
            }
            resolveStop = resolve;
            discardOnStop = false;
            try {
                if (typeof mediaRecorder.requestData === 'function' && mediaRecorder.state === 'recording') {
                    try { mediaRecorder.requestData(); } catch (_) {}
                }
                mediaRecorder.stop();
            } catch (_) {
                cleanupStream();
                resolve(null);
            }
        });
    }

    function cancel() {
        if (!isRecording || !mediaRecorder) {
            cleanupStream();
            onStateChange?.(false);
            return;
        }
        discardOnStop = true;
        try {
            mediaRecorder.stop();
        } catch (_) {
            cleanupStream();
            onStateChange?.(false);
        }
    }

    return {
        start,
        stop,
        cancel,
        isRecording: () => isRecording,
    };
}

let activeAudioElement = null;

const PLAY_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><polygon points="6 3 20 12 6 21 6 3"/></svg>';
const PAUSE_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><rect x="5" y="4" width="5" height="16" rx="1"/><rect x="14" y="4" width="5" height="16" rx="1"/></svg>';
const WAVE_HEIGHTS = [32, 58, 42, 85, 64, 92, 48, 72, 95, 56, 40, 82, 68, 90, 50, 76, 88, 44, 62, 78, 52, 66, 45, 34];

export function buildWhatsAppAudioBubble({ src, fallbackSrc = null, durationSec = 0, variant = 'chat' }) {
    const wrap = document.createElement('div');
    wrap.className = `wa-voice-player is-${variant}`;

    const audio = new Audio();
    audio.preload = (src && src.startsWith('blob:')) ? 'auto' : 'metadata';
    audio.muted = false;
    audio.volume = 1;
    audio.playsInline = true;
    audio.src = src || fallbackSrc || '';

    let usedFallback = false;
    let retriedReload = false;

    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'wa-voice-play-btn';
    playBtn.setAttribute('aria-label', 'Reproducir nota de voz');
    playBtn.innerHTML = PLAY_SVG;

    const trackWrap = document.createElement('div');
    trackWrap.className = 'wa-voice-track-col';

    const waveWrap = document.createElement('div');
    waveWrap.className = 'wa-voice-wave-wrap';

    const barsContainer = document.createElement('div');
    barsContainer.className = 'wa-voice-wave-bars';
    barsContainer.setAttribute('aria-hidden', 'true');
    const barEls = WAVE_HEIGHTS.map((h) => {
        const b = document.createElement('span');
        b.className = 'wa-voice-wave-bar';
        b.style.height = `${h}%`;
        barsContainer.appendChild(b);
        return b;
    });

    const slider = document.createElement('input');
    slider.type = 'range';
    slider.className = 'wa-voice-seek';
    slider.min = '0';
    slider.max = '100';
    slider.step = '0.5';
    slider.value = '0';
    slider.setAttribute('aria-label', 'Progreso de nota de voz');

    waveWrap.appendChild(barsContainer);
    waveWrap.appendChild(slider);

    const metaRow = document.createElement('div');
    metaRow.className = 'wa-voice-meta-row';

    const timeLabel = document.createElement('span');
    timeLabel.className = 'wa-voice-duration';
    const knownDuration = Number(durationSec) > 0 ? Number(durationSec) : 0;
    timeLabel.textContent = formatAudioSeconds(knownDuration);

    const speedBtn = document.createElement('button');
    speedBtn.type = 'button';
    speedBtn.className = 'wa-voice-speed-btn';
    speedBtn.textContent = '1x';
    const speeds = [1, 1.5, 2];
    let speedIdx = 0;

    speedBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        speedIdx = (speedIdx + 1) % speeds.length;
        audio.playbackRate = speeds[speedIdx];
        speedBtn.textContent = `${speeds[speedIdx]}x`;
    });

    metaRow.appendChild(timeLabel);
    metaRow.appendChild(speedBtn);
    trackWrap.appendChild(waveWrap);
    trackWrap.appendChild(metaRow);

    wrap.appendChild(playBtn);
    wrap.appendChild(trackWrap);

    function paintWaveProgress(pct) {
        const ratio = Math.max(0, Math.min(1, pct / 100));
        const activeCount = Math.round(ratio * barEls.length);
        barEls.forEach((b, idx) => {
            b.classList.toggle('is-active', idx < activeCount);
        });
    }

    function resolvedDuration() {
        return isFinite(audio.duration) && audio.duration > 0 ? audio.duration : knownDuration;
    }

    function syncProgress() {
        const dur = resolvedDuration();
        if (dur > 0) {
            const pct = Math.min(100, (audio.currentTime / dur) * 100);
            slider.value = String(pct);
            paintWaveProgress(pct);
            timeLabel.textContent = audio.paused && audio.currentTime === 0
                ? formatAudioSeconds(dur)
                : formatAudioSeconds(audio.currentTime);
        } else if (audio.currentTime > 0) {
            timeLabel.textContent = formatAudioSeconds(audio.currentTime);
        }
    }

    audio.addEventListener('loadedmetadata', syncProgress);
    audio.addEventListener('canplay', syncProgress);
    audio.addEventListener('timeupdate', syncProgress);
    audio.addEventListener('ended', () => {
        if (activeAudioElement === audio) activeAudioElement = null;
        playBtn.innerHTML = PLAY_SVG;
        slider.value = '0';
        paintWaveProgress(0);
        const dur = resolvedDuration();
        timeLabel.textContent = formatAudioSeconds(dur);
        wrap.classList.remove('is-playing');
    });
    audio.addEventListener('pause', () => {
        playBtn.innerHTML = PLAY_SVG;
        wrap.classList.remove('is-playing');
    });
    audio.addEventListener('play', () => {
        if (activeAudioElement && activeAudioElement !== audio && !activeAudioElement.paused) {
            try { activeAudioElement.pause(); } catch (_) {}
        }
        activeAudioElement = audio;
        audio.muted = false;
        audio.volume = 1;
        playBtn.innerHTML = PAUSE_SVG;
        wrap.classList.remove('is-error');
        wrap.classList.add('is-playing');
    });
    audio.addEventListener('error', () => {
        if (!tryFallbackSource()) {
            playBtn.textContent = '↻';
            wrap.classList.remove('is-playing');
            wrap.classList.add('is-error');
            timeLabel.textContent = 'Reintentar';
        }
    });

    function tryFallbackSource() {
        if (fallbackSrc && !usedFallback && audio.src !== fallbackSrc) {
            usedFallback = true;
            audio.src = fallbackSrc;
            audio.load();
            return true;
        }
        if (!retriedReload && src) {
            retriedReload = true;
            const sep = src.includes('?') ? '&' : '?';
            audio.src = src.startsWith('blob:') ? src : `${src}${sep}_r=${Date.now()}`;
            audio.load();
            return true;
        }
        return false;
    }

    async function playWithRecovery() {
        if (activeAudioElement && activeAudioElement !== audio && !activeAudioElement.paused) {
            try { activeAudioElement.pause(); } catch (_) {}
        }
        audio.muted = false;
        audio.volume = 1;
        if (audio.ended) {
            audio.currentTime = 0;
        }
        try {
            await audio.play();
        } catch (err) {
            if (tryFallbackSource()) {
                try {
                    await audio.play();
                    return;
                } catch (_) {}
            }
            playBtn.textContent = '↻';
            wrap.classList.remove('is-playing');
            wrap.classList.add('is-error');
            timeLabel.textContent = 'Toca de nuevo';
            console.warn('Error reproduciendo nota de voz:', err?.name || err);
        }
    }

    playBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (audio.paused || audio.ended) {
            playWithRecovery();
        } else {
            audio.pause();
        }
    });

    slider.addEventListener('input', (e) => {
        e.stopPropagation();
        const pct = Number(slider.value);
        paintWaveProgress(pct);
        const dur = resolvedDuration();
        if (dur > 0) {
            const target = (pct / 100) * dur;
            if (isFinite(target)) {
                try { audio.currentTime = target; } catch (_) {}
            }
        }
    });

    wrap._audioElement = audio;
    return wrap;
}
