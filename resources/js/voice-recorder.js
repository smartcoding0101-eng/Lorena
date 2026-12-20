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
    const candidates = [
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
    return { mimeType: '', ext: 'webm' };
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
            stream.getTracks().forEach((t) => t.stop());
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
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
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
                const mime = mediaRecorder?.mimeType || chosenFormat.mimeType || 'audio/webm';
                const ext = mime.includes('mp4') ? 'm4a' : (mime.includes('ogg') ? 'ogg' : 'webm');
                const blob = chunks.length > 0 ? new Blob(chunks, { type: mime }) : null;

                const pendingResolve = resolveStop;
                resolveStop = null;
                const shouldDiscard = discardOnStop;
                cleanupStream();
                onStateChange?.(false);

                if (shouldDiscard || !blob || blob.size < 400) {
                    pendingResolve?.(null);
                    return;
                }

                const file = new File([blob], `nota-voz-${Date.now()}.${ext}`, { type: mime });
                const objectUrl = URL.createObjectURL(blob);
                pendingResolve?.({ file, blob, durationSec: elapsedSec, objectUrl, ext });
            };

            startTime = Date.now();
            isRecording = true;
            mediaRecorder.start(200);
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

export function buildWhatsAppAudioBubble({ src, durationSec = 0, variant = 'chat' }) {
    const wrap = document.createElement('div');
    wrap.className = `wa-voice-player is-${variant}`;

    const audio = new Audio(src);
    audio.preload = 'metadata';

    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'wa-voice-play-btn';
    playBtn.setAttribute('aria-label', 'Reproducir nota de voz');
    playBtn.textContent = '▶';

    const trackWrap = document.createElement('div');
    trackWrap.className = 'wa-voice-track-col';

    const slider = document.createElement('input');
    slider.type = 'range';
    slider.className = 'wa-voice-seek';
    slider.min = '0';
    slider.max = '100';
    slider.step = '0.5';
    slider.value = '0';
    slider.setAttribute('aria-label', 'Progreso de nota de voz');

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
    trackWrap.appendChild(slider);
    trackWrap.appendChild(metaRow);

    wrap.appendChild(playBtn);
    wrap.appendChild(trackWrap);

    function syncProgress() {
        const dur = isFinite(audio.duration) && audio.duration > 0 ? audio.duration : knownDuration;
        if (dur > 0) {
            slider.value = String(Math.min(100, (audio.currentTime / dur) * 100));
            timeLabel.textContent = audio.paused && audio.currentTime === 0
                ? formatAudioSeconds(dur)
                : formatAudioSeconds(audio.currentTime);
        }
    }

    audio.addEventListener('loadedmetadata', syncProgress);
    audio.addEventListener('timeupdate', syncProgress);
    audio.addEventListener('ended', () => {
        playBtn.textContent = '▶';
        slider.value = '0';
        const dur = isFinite(audio.duration) && audio.duration > 0 ? audio.duration : knownDuration;
        timeLabel.textContent = formatAudioSeconds(dur);
        wrap.classList.remove('is-playing');
    });
    audio.addEventListener('pause', () => {
        playBtn.textContent = '▶';
        wrap.classList.remove('is-playing');
    });
    audio.addEventListener('play', () => {
        if (activeAudioElement && activeAudioElement !== audio) {
            activeAudioElement.pause();
        }
        activeAudioElement = audio;
        playBtn.textContent = '❚❚';
        wrap.classList.add('is-playing');
    });

    playBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (audio.paused) {
            audio.play().catch(() => {});
        } else {
            audio.pause();
        }
    });

    slider.addEventListener('input', (e) => {
        e.stopPropagation();
        const dur = isFinite(audio.duration) && audio.duration > 0 ? audio.duration : knownDuration;
        if (dur > 0) {
            audio.currentTime = (Number(slider.value) / 100) * dur;
        }
    });

    wrap._audioElement = audio;
    return wrap;
}
