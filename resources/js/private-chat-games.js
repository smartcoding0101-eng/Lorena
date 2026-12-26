// ═══════════════════════════════════════════════════════════════════════════
//  SALÓN 2D DE 6 JUEGOS EN LÍNEA 1-A-1 DENTRO DEL CHAT PRIVADO
//  Canvas2D 60fps + GSAP + canvas-confetti + Predicción Optimista + SSE Delta
// ═══════════════════════════════════════════════════════════════════════════

import gsap from 'gsap';
import {
    createGameAudioSfx,
    fireModalConfetti,
    createLudo2DCanvasRenderer,
    createMaze2DCanvasRenderer,
    createConnect4CanvasRenderer,
} from './private-chat-games-2d.js';

const SPANISH_ALPHA = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'.split('');

export function createPrivateChatGamesController({ getCsrf, getMyRole, setFeedback, onRefreshChat }) {
    const moreBtn = document.getElementById('pchat-more-btn');
    const moreGamesBtn = document.getElementById('pchat-more-games-btn');
    const gamesMenuDot = document.getElementById('pchat-games-menu-dot');

    const modal = document.getElementById('pchat-games-modal');
    const confettiCanvas = document.getElementById('pchat-games-confetti-canvas');
    const scoreboardEl = document.getElementById('pchat-games-scoreboard');
    const turnPillEl = document.getElementById('pchat-games-turn-pill');
    const sfxBtn = document.getElementById('pchat-games-sfx-btn');
    const backLobbyBtn = document.getElementById('pchat-games-back-lobby-btn');
    const minimizeBtn = document.getElementById('pchat-games-minimize-btn');
    const closeBtn = document.getElementById('pchat-games-close-btn');
    const stopBtn = document.getElementById('pchat-games-stop-btn');
    const footerEl = document.getElementById('pchat-games-footer');
    const lobbyEl = document.getElementById('pchat-games-lobby');
    const stageEl = document.getElementById('pchat-game-stage');
    const reactionToastEl = document.getElementById('pchat-games-reaction-toast');

    const miniBar = document.getElementById('pchat-game-mini-bar');
    const miniOpenBtn = document.getElementById('pchat-gmini-open-btn');
    const miniOpen2Btn = document.getElementById('pchat-gmini-open2-btn');
    const miniTitleEl = document.getElementById('pchat-gmini-title');
    const miniTurnEl = document.getElementById('pchat-gmini-turn');
    const miniStopBtn = document.getElementById('pchat-gmini-stop-btn');

    const riddleCustomBox = document.getElementById('pchat-riddle-custom-box');
    const riddleSecretInput = document.getElementById('pchat-riddle-secret-input');
    const riddleHintInput = document.getElementById('pchat-riddle-hint-input');
    const drawCustomInput = document.getElementById('pchat-draw-custom-input');

    const sfx = createGameAudioSfx();

    const selectedSubmodes = {
        maze: 'race',
        riddle: 'bank',
        connect4: 'classic',
        truth_or_dare: 'romantic',
        intimate_passion: 'medium',
    };

    let currentGame = { status: 'idle', game_type: null, version: 0, scores: { admin: 0, guest: 0 } };
    let lastRenderedVersion = -1;
    let lastCelebratedFinishKey = '';
    let lastReactionTs = 0;
    let fastPollTimer = null;
    let isDeltaPollInFlight = false;
    let isActionBusy = false;
    let drawBrushColor = '#be185d';
    let drawBrushWidth = 4;

    // Instancias 2D/3D persistentes (evitan recrear el Canvas en cada frame o jugada)
    let activeCanvasRenderer = null;
    let mountedStageType = null; // 'ludo' | 'maze' | 'riddle' | 'connect4_classic' | 'connect4_inf' | 'draw' | 'song_guess' | 'bible_50x50' | 'personal_quiz' | 'penalties'
    let ludoMountGen = 0;
    let sceneMountGen = 0;
    let ludoAutoMoveTimer = null;
    let ludoAutoMoveVer = -1;
    let songSubPhase = '';
    let pqSubPhase = '';
    let passionSubKey = '';
    let passionCountdownTimer = null;
    let lastShownTodCardNum = 0;
    let memPreviewSeq = 0;
    let memPreviewData = null;
    let memPreviewTimer = null;

    // Cola optimista para Laberinto 60fps sin esperas de red
    let mazeDirQueue = [];
    let mazeFlushTimer = null;
    let isMazeSending = false;

    function syncSfxBtnUI() {
        if (!sfxBtn) return;
        const m = sfx.isMuted();
        sfxBtn.textContent = m ? '🔇' : '🔊';
        sfxBtn.title = m ? 'Activar sonidos 2D' : 'Silenciar sonidos 2D';
    }
    syncSfxBtnUI();
    sfxBtn?.addEventListener('click', () => {
        sfx.toggleMute();
        syncSfxBtnUI();
        if (!sfx.isMuted()) sfx.play('hit');
    });

    function headersJson() {
        return {
            'Content-Type': 'application/json',
            'X-CSRF-TOKEN': getCsrf(),
            'Accept': 'application/json',
        };
    }

    function clearLudoAutoMove() {
        if (ludoAutoMoveTimer) {
            clearTimeout(ludoAutoMoveTimer);
            ludoAutoMoveTimer = null;
        }
    }

    function destroyActiveCanvasRenderer() {
        clearLudoAutoMove();
        ludoAutoMoveVer = -1;
        ludoMountGen += 1;
        sceneMountGen += 1;
        if (memPreviewTimer) {
            clearTimeout(memPreviewTimer);
            memPreviewTimer = null;
        }
        memPreviewData = null;
        memPreviewSeq = 0;
        lastShownTodCardNum = 0;
        songSubPhase = '';
        pqSubPhase = '';
        passionSubKey = '';
        if (passionCountdownTimer) {
            clearInterval(passionCountdownTimer);
            passionCountdownTimer = null;
        }
        if (activeCanvasRenderer && typeof activeCanvasRenderer.destroy === 'function') {
            activeCanvasRenderer.destroy();
        }
        activeCanvasRenderer = null;
        mountedStageType = null;
    }

    function openGamesModal() {
        if (!modal) return;
        modal.hidden = false;
        if (typeof modal.showModal === 'function') {
            if (!modal.open) {
                try { modal.showModal(); } catch (_) { modal.setAttribute('open', ''); }
            }
        } else {
            modal.setAttribute('open', '');
        }
        renderCurrentView();
        fetchDeltaGameState();
        syncFastGamePolling();
        if (!lobbyEl?.hidden) {
            gsap.fromTo(
                lobbyEl.querySelectorAll('.pchat-game-card'),
                { y: 12, opacity: 0 },
                { y: 0, opacity: 1, duration: 0.24, stagger: 0.035, ease: 'power2.out', clearProps: 'transform,opacity' }
            );
        }
    }

    function closeGamesModal() {
        if (!modal) return;
        stopFastGamePolling();
        destroyActiveCanvasRenderer();
        if (typeof modal.close === 'function' && modal.open) {
            try { modal.close(); } catch (_) {}
        }
        modal.removeAttribute('open');
        modal.hidden = true;
    }

    async function fetchDeltaGameState() {
        if (isDeltaPollInFlight) return;
        isDeltaPollInFlight = true;
        try {
            const ver = Number(currentGame?.version || 0);
            const url = `/private-chat/games/state${ver > 0 ? `?after_ver=${ver}` : ''}`;
            const res = await fetch(url, { headers: { 'Accept': 'application/json' } });
            if (res.ok) {
                const data = await res.json();
                if (!data.unchanged && data.game) {
                    applyGameState(data.game);
                }
            }
        } catch (_) {
        } finally {
            isDeltaPollInFlight = false;
        }
    }

    function syncFastGamePolling() {
        stopFastGamePolling();
        const isLiveInteractive = modal?.open && currentGame?.status === 'active'
            && ['maze', 'draw', 'ludo', 'connect4', 'riddle', 'song_guess', 'bible_50x50', 'personal_quiz', 'memory', 'penalties', 'intimate_passion'].includes(currentGame.game_type);
        if (!isLiveInteractive) return;
        const intervalMs = ['maze', 'draw'].includes(currentGame.game_type) ? 450 : 900;
        fastPollTimer = setInterval(() => {
            if (!modal?.open || currentGame?.status !== 'active') {
                stopFastGamePolling();
                return;
            }
            fetchDeltaGameState();
        }, intervalMs);
    }

    function stopFastGamePolling() {
        if (fastPollTimer) {
            clearInterval(fastPollTimer);
            fastPollTimer = null;
        }
    }

    function gameDisplayName(type) {
        return {
            ludo: '🎲 Ludo 3D',
            maze: '🌀 Laberinto 3D',
            riddle: '🧩 Ahorcado 3D',
            connect4: currentGame?.state?.submode === 'infinite_ttt' ? '❌ Gato 3D' : '🔴 Conecta 4 3D',
            draw: '🎨 Pizarra 3D',
            truth_or_dare: '💌 Cartas 3D',
            song_guess: '🎵 Adivina la Canción',
            bible_50x50: '📖 Pregunta Bíblica 50x50',
            personal_quiz: '💞 5 Preguntas Personales',
            memory: '🃏 Memoria 3D',
            penalties: '⚽ Penales 3D',
            intimate_passion: '🔥 Pasión 18+',
        }[type] || '🎮 Juegos 3D';
    }

    function syncChromeAndMiniBar() {
        const myRole = getMyRole?.() || 'admin';
        const hasSession = currentGame && ['active', 'finished'].includes(currentGame.status) && currentGame.game_type;
        const isActive = currentGame?.status === 'active';

        if (scoreboardEl) {
            const adm = Number(currentGame?.scores?.admin || 0);
            const gst = Number(currentGame?.scores?.guest || 0);
            scoreboardEl.textContent = `🌹 ${adm} — ${gst} 👑`;
        }

        moreBtn?.classList.toggle('has-live-game', Boolean(isActive));
        gamesMenuDot?.classList.toggle('is-active', Boolean(isActive));

        if (turnPillEl) {
            if (!hasSession) {
                turnPillEl.hidden = true;
            } else if (currentGame.status === 'finished') {
                const won = currentGame.winner_role === myRole;
                turnPillEl.hidden = false;
                turnPillEl.textContent = currentGame.winner_role === 'draw' ? '🤝 Empate' : (won ? '🏆 ¡Ganaste!' : '🌸 Fin');
                turnPillEl.className = `pchat-games-turn-pill ${won ? 'is-mine' : ''}`;
            } else {
                const myTurn = Boolean(currentGame.is_my_turn);
                turnPillEl.hidden = false;
                turnPillEl.textContent = currentGame.turn_role === 'both'
                    ? '⚡ En vivo ambos'
                    : (myTurn ? '🟢 Tu turno' : '⏳ Esperando...');
                turnPillEl.className = `pchat-games-turn-pill ${myTurn ? 'is-mine' : ''}`;
            }
        }

        if (backLobbyBtn) backLobbyBtn.hidden = !hasSession;
        if (footerEl) footerEl.hidden = !hasSession;

        if (miniBar) {
            const showMini = Boolean(isActive && !modal?.open);
            miniBar.hidden = !showMini;
            if (showMini) {
                if (miniTitleEl) miniTitleEl.textContent = gameDisplayName(currentGame.game_type);
                if (miniTurnEl) {
                    miniTurnEl.textContent = currentGame.turn_role === 'both'
                        ? 'En vivo'
                        : (currentGame.is_my_turn ? '🟢 ¡Tu turno!' : 'Esperando');
                }
            }
        }

        const react = currentGame?.state?.last_reaction;
        if (react && react.ts && react.ts > lastReactionTs && reactionToastEl) {
            lastReactionTs = react.ts;
            reactionToastEl.textContent = `${react.emoji} ${react.sender_name || ''}`;
            reactionToastEl.hidden = false;
            gsap.fromTo(reactionToastEl, { y: -8, opacity: 0 }, { y: 0, opacity: 1, duration: 0.2, ease: 'back.out(1.7)' });
            setTimeout(() => {
                if (reactionToastEl && lastReactionTs === react.ts) {
                    reactionToastEl.hidden = true;
                }
            }, 2200);
        }
    }

    async function startGame(gameType) {
        if (isActionBusy) return;
        isActionBusy = true;
        destroyActiveCanvasRenderer();
        mazeDirQueue = [];
        try {
            const payload = {
                game_type: gameType,
                submode: selectedSubmodes[gameType] || undefined,
            };
            if (gameType === 'riddle' && selectedSubmodes.riddle === 'custom') {
                payload.custom_secret = (riddleSecretInput?.value || '').trim();
                payload.custom_hint = (riddleHintInput?.value || '').trim();
                if (payload.custom_secret.length < 2) {
                    setFeedback?.('Escribe una palabra secreta de al menos 2 letras.', true);
                    return;
                }
            }
            if (gameType === 'draw') {
                const cw = (drawCustomInput?.value || '').trim();
                if (cw) payload.custom_secret = cw;
            }

            const res = await fetch('/private-chat/games/start', {
                method: 'POST',
                headers: headersJson(),
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                setFeedback?.(data.message || 'No se pudo iniciar el juego.', true);
                return;
            }
            if (riddleSecretInput) riddleSecretInput.value = '';
            if (riddleHintInput) riddleHintInput.value = '';
            if (drawCustomInput) drawCustomInput.value = '';
            lastRenderedVersion = -1;
            sfx.play('card');
            applyGameState(data.game, { forceRender: true });
            syncFastGamePolling();
        } catch (_) {
            setFeedback?.('Error al iniciar juego.', true);
        } finally {
            isActionBusy = false;
        }
    }

    async function sendAction(op, payload = {}, { silentError = false } = {}) {
        try {
            const res = await fetch('/private-chat/games/action', {
                method: 'POST',
                headers: headersJson(),
                body: JSON.stringify({ op, payload }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                if (!silentError) setFeedback?.(data.message || 'Jugada no válida.', true);
                if (data.game) applyGameState(data.game);
                return data;
            }
            if (data.correct === true) sfx.play('hit');
            else if (data.correct === false) sfx.play('miss');

            if (data.game) applyGameState(data.game, { forceRender: true });
            if (data.game?.status === 'finished') {
                onRefreshChat?.();
            }
            return data;
        } catch (_) {
            return null;
        }
    }

    async function stopGame() {
        destroyActiveCanvasRenderer();
        mazeDirQueue = [];
        try {
            const res = await fetch('/private-chat/games/stop', {
                method: 'POST',
                headers: headersJson(),
            });
            if (res.ok) {
                const data = await res.json();
                lastRenderedVersion = -1;
                if (data.game) applyGameState(data.game, { forceRender: true });
            }
        } catch (_) {}
        stopFastGamePolling();
    }

    function applyGameState(gameData, { forceRender = false } = {}) {
        if (!gameData) return;
        const incomingVer = Number(gameData.version || 0);
        const typeChanged = gameData.game_type !== currentGame?.game_type || gameData.status !== currentGame?.status;
        if (!forceRender && !typeChanged && incomingVer < Number(currentGame?.version || 0)) {
            return;
        }

        const prevStatus = currentGame?.status;
        currentGame = gameData;
        syncChromeAndMiniBar();

        if (modal?.open) {
            const finishKey = `${gameData.game_type}:${incomingVer}`;
            if (gameData.status === 'finished' && prevStatus === 'active' && lastCelebratedFinishKey !== finishKey) {
                lastCelebratedFinishKey = finishKey;
                if (gameData.winner_role !== 'draw') {
                    sfx.play('win');
                    fireModalConfetti(confettiCanvas);
                }
            }

            if (forceRender || typeChanged || incomingVer !== lastRenderedVersion) {
                lastRenderedVersion = incomingVer;
                renderCurrentView();
            }
            if (currentGame.status === 'active' && ['maze', 'draw', 'ludo', 'connect4', 'riddle', 'song_guess', 'bible_50x50', 'personal_quiz', 'memory', 'penalties', 'intimate_passion'].includes(currentGame.game_type)) {
                if (!fastPollTimer) syncFastGamePolling();
            } else {
                stopFastGamePolling();
            }
        }
    }

    function renderCurrentView() {
        if (!lobbyEl || !stageEl) return;
        const hasSession = currentGame && ['active', 'finished'].includes(currentGame.status) && currentGame.game_type;

        if (!hasSession) {
            destroyActiveCanvasRenderer();
            lobbyEl.hidden = false;
            stageEl.hidden = true;
            stageEl.innerHTML = '';
            return;
        }

        lobbyEl.hidden = true;
        stageEl.hidden = false;

        switch (currentGame.game_type) {
            case 'ludo': renderLudo(); break;
            case 'maze': renderMaze(); break;
            case 'riddle': renderRiddle(); break;
            case 'connect4': renderConnect4(); break;
            case 'draw': renderDraw(); break;
            case 'truth_or_dare': renderTruthOrDare(); break;
            case 'song_guess': renderSongGuess(); break;
            case 'bible_50x50': renderBible50x50(); break;
            case 'personal_quiz': renderPersonalQuiz(); break;
            case 'memory': renderMemory(); break;
            case 'penalties': renderPenalties(); break;
            case 'intimate_passion': renderIntimatePassion(); break;
            default:
                destroyActiveCanvasRenderer();
                lobbyEl.hidden = false;
                stageEl.hidden = true;
        }
    }

    function buildStatusBarHtml() {
        return `
            <div class="pchat-gs-status-row">
                <span class="pchat-gs-log"></span>
                <button type="button" class="pchat-gs-replay-btn" id="pchat-gs-replay-btn" hidden>🔄 Jugar otra vez</button>
            </div>
        `;
    }

    function updateStatusBarUI(defaultType) {
        const logEl = stageEl.querySelector('.pchat-gs-log');
        const replayBtn = stageEl.querySelector('#pchat-gs-replay-btn');
        const isWin = currentGame.status === 'finished';
        if (logEl) logEl.textContent = currentGame.last_action_label || '';
        if (replayBtn) {
            replayBtn.hidden = !isWin;
            replayBtn.onclick = () => startGame(defaultType);
        }
    }

    // ── 1. LUDO 3D (THREE.JS + DADO GIRATORIO 1..6 + CAÍDA AUTOMÁTICA 2D) ──────
    function renderLudo() {
        const st = currentGame.state || {};
        const myRole = getMyRole?.() || 'admin';
        const myTurn = currentGame.status === 'active' && currentGame.turn_role === myRole;
        const dice = st.dice;
        const lastDice = st.last_dice;
        const legalTokens = Array.isArray(st.legal_tokens) ? st.legal_tokens : [];
        const myTokens = Array.isArray(st.tokens?.[myRole]) ? st.tokens[myRole] : [-1, -1, -1, -1];
        const allMyTokensInBase = myTokens.every((p) => Number(p) === -1);

        const triggerRoll = () => {
            if (!(currentGame?.status === 'active' && currentGame.game_type === 'ludo')) return;
            const curSt = currentGame.state || {};
            const curMyTurn = currentGame.turn_role === (getMyRole?.() || 'admin');
            if (!curMyTurn || curSt.dice !== null || isActionBusy) return;

            sfx.play('dice');
            const face = stageEl.querySelector('#pchat-ludo-dice-face');
            if (face) {
                gsap.fromTo(
                    face,
                    { rotation: -180, scale: 0.72 },
                    { rotation: 0, scale: 1, duration: 0.42, ease: 'back.out(1.9)' }
                );
            }
            activeCanvasRenderer?.startOptimisticSpin?.();
            sendAction('roll');
        };

        const triggerMoveToken = (idx) => {
            clearLudoAutoMove();
            sfx.play('move');
            sendAction('move_token', { token_index: idx });
        };

        if (mountedStageType !== 'ludo') {
            destroyActiveCanvasRenderer();
            mountedStageType = 'ludo';
            const myGen = ++ludoMountGen;

            stageEl.innerHTML = `
                ${buildStatusBarHtml()}
                <div class="pchat-ludo-wrap">
                    <div class="pchat-ludo-3d-stage" id="pchat-ludo-3d-stage">
                        <button type="button" class="pchat-ludo-cam-btn" id="pchat-ludo-cam-btn" title="Cambiar ángulo de cámara">🎥 Vista 3D</button>
                        <span class="pchat-ludo-badge" id="pchat-ludo-badge" hidden>¡6! Sales a la partida</span>
                        <canvas id="pchat-ludo-canvas" class="pchat-ludo-3d-canvas" width="400" height="400"></canvas>
                    </div>
                    <div class="pchat-ludo-dock">
                        <div class="pchat-ludo-legend">
                            <span class="is-admin">🌹 Admin (${myRole === 'admin' ? 'Tú' : 'Pareja'})</span>
                            <span class="is-guest">👑 Invitado (${myRole === 'guest' ? 'Tú' : 'Pareja'})</span>
                        </div>
                        <button type="button" class="pchat-ludo-dice-btn" id="pchat-ludo-roll-btn">
                            <span class="pchat-ludo-dice-face" id="pchat-ludo-dice-face">🎲</span>
                            <small id="pchat-ludo-dice-hint">Lanzar dado</small>
                        </button>
                    </div>
                </div>
            `;

            const camBtn = stageEl.querySelector('#pchat-ludo-cam-btn');
            const mountFallback2D = () => {
                if (myGen !== ludoMountGen || mountedStageType !== 'ludo') return;
                const oldCanvas = stageEl.querySelector('#pchat-ludo-canvas');
                if (!oldCanvas) return;
                const freshCanvas = oldCanvas.cloneNode(false);
                freshCanvas.className = 'pchat-2d-canvas is-square';
                freshCanvas.width = 390;
                freshCanvas.height = 390;
                oldCanvas.replaceWith(freshCanvas);
                if (camBtn) camBtn.hidden = true;
                activeCanvasRenderer = createLudo2DCanvasRenderer(freshCanvas, {
                    onTokenClick: triggerMoveToken,
                });
                const curSt = currentGame?.state || {};
                const curTurn = currentGame?.status === 'active' && currentGame?.turn_role === (getMyRole?.() || 'admin');
                activeCanvasRenderer.update(curSt, getMyRole?.() || 'admin', curTurn);
            };

            import('./private-chat-games-3d.js')
                .then(({ createLudo3DSceneRenderer }) => {
                    if (myGen !== ludoMountGen || mountedStageType !== 'ludo') return null;
                    const canvas = stageEl.querySelector('#pchat-ludo-canvas');
                    if (!canvas) return null;
                    return createLudo3DSceneRenderer(canvas, {
                        onTokenClick: triggerMoveToken,
                        onDiceClick: triggerRoll,
                        onFallback2D: mountFallback2D,
                    });
                })
                .then((renderer3d) => {
                    if (!renderer3d) return;
                    if (myGen !== ludoMountGen || mountedStageType !== 'ludo') {
                        renderer3d.destroy?.();
                        return;
                    }
                    activeCanvasRenderer = renderer3d;
                    const curSt = currentGame?.state || {};
                    const curTurn = currentGame?.status === 'active' && currentGame?.turn_role === (getMyRole?.() || 'admin');
                    activeCanvasRenderer.update(curSt, getMyRole?.() || 'admin', curTurn);
                })
                .catch(mountFallback2D);

            camBtn?.addEventListener('click', () => {
                if (typeof activeCanvasRenderer?.toggleView === 'function') {
                    const mode = activeCanvasRenderer.toggleView();
                    camBtn.textContent = mode === 'top' ? '🎥 Vista Top' : '🎥 Vista 3D';
                }
            });
            stageEl.querySelector('#pchat-ludo-roll-btn')?.addEventListener('click', triggerRoll);
        }

        updateStatusBarUI('ludo');
        activeCanvasRenderer?.update?.(st, myRole, myTurn);

        const rollBtn = stageEl.querySelector('#pchat-ludo-roll-btn');
        const faceEl = stageEl.querySelector('#pchat-ludo-dice-face');
        const hintEl = stageEl.querySelector('#pchat-ludo-dice-hint');
        const badgeEl = stageEl.querySelector('#pchat-ludo-badge');
        const displayDice = dice ?? lastDice;

        if (rollBtn) rollBtn.disabled = !(myTurn && dice === null);
        if (faceEl) {
            faceEl.textContent = displayDice ?? '🎲';
            faceEl.classList.toggle('is-six', Number(displayDice) === 6);
        }
        if (badgeEl) {
            const showSixBadge = Number(displayDice) === 6 && st.roll_seq > 0;
            badgeEl.hidden = !showSixBadge;
            if (showSixBadge) {
                badgeEl.textContent = dice === 6
                    ? '🎲 ¡Sacaste 6! Sales a la partida y repites turno'
                    : '🎲 ¡Sacaste 6! Turno extra';
            }
        }
        if (hintEl) {
            if (!myTurn) {
                hintEl.textContent = 'Esperando jugada';
            } else if (dice === null) {
                hintEl.textContent = allMyTokensInBase ? 'Saca 6 para salir a la partida' : 'Toca el dado para lanzar';
            } else if (dice === 6 && legalTokens.some((i) => Number(myTokens[i]) === -1)) {
                hintEl.textContent = '¡6! Sales a la partida';
            } else {
                hintEl.textContent = `Sacaste ${dice}: toca ficha dorada`;
            }
        }

        // Auto-movimiento ágil cuando solo existe una jugada única tras girar el dado 3D
        const curVer = Number(currentGame?.version || 0);
        if (myTurn && dice !== null && legalTokens.length > 0) {
            const allLegalInBase = legalTokens.every((i) => Number(myTokens[i]) === -1);
            const isUniqueChoice = legalTokens.length === 1 || allLegalInBase;
            if (isUniqueChoice && ludoAutoMoveVer !== curVer) {
                clearLudoAutoMove();
                ludoAutoMoveVer = curVer;
                const chosenIdx = legalTokens[0];
                ludoAutoMoveTimer = setTimeout(() => {
                    ludoAutoMoveTimer = null;
                    if (
                        mountedStageType === 'ludo'
                        && currentGame?.status === 'active'
                        && currentGame.turn_role === (getMyRole?.() || 'admin')
                        && currentGame.state?.dice === dice
                    ) {
                        triggerMoveToken(chosenIdx);
                    }
                }, 740);
            }
        } else {
            clearLudoAutoMove();
        }
    }

    // ── 2. LABERINTO 2D (MOVIMIENTO OPTIMISTA <16MS + LINTERNA RADIAL) ─────────
    function optimisticMazeMove(dir) {
        if (currentGame?.status !== 'active' || currentGame.game_type !== 'maze') return;
        const st = currentGame.state;
        if (!st?.grid) return;
        const myRole = getMyRole?.() || 'admin';
        const pos = st.positions?.[myRole];
        if (!pos) return;
        const delta = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] }[dir];
        if (!delta) return;
        const nr = pos[0] + delta[0];
        const nc = pos[1] + delta[1];
        const size = Number(st.size || st.grid.length || 15);
        if (nr < 0 || nc < 0 || nr >= size || nc >= size || Number(st.grid[nr]?.[nc] ?? 1) === 1) {
            sfx.play('miss');
            return;
        }

        // Predicción local instantánea (<16ms) sin esperar la ida y vuelta de red
        st.positions[myRole] = [nr, nc];
        st.steps[myRole] = Number(st.steps?.[myRole] || 0) + 1;
        sfx.play('move');
        activeCanvasRenderer?.update(st, myRole);
        const stepsEl = stageEl.querySelector('#pchat-maze-steps-val');
        if (stepsEl) stepsEl.textContent = String(st.steps[myRole]);

        mazeDirQueue.push(dir);
        scheduleMazeFlush();
    }

    function scheduleMazeFlush() {
        if (isMazeSending || mazeFlushTimer) return;
        mazeFlushTimer = setTimeout(flushMazeQueue, 75);
    }

    async function flushMazeQueue() {
        mazeFlushTimer = null;
        if (isMazeSending || mazeDirQueue.length === 0) return;
        isMazeSending = true;
        const batch = mazeDirQueue.splice(0, 12);
        try {
            await sendAction('move_batch', { dirs: batch }, { silentError: true });
        } finally {
            isMazeSending = false;
            if (mazeDirQueue.length > 0) scheduleMazeFlush();
        }
    }

    function renderMaze() {
        const st = currentGame.state || {};
        const myRole = getMyRole?.() || 'admin';
        const isFog = st.submode === 'fog';

        if (mountedStageType !== 'maze') {
            destroyActiveCanvasRenderer();
            mountedStageType = 'maze';
            const myGen = ++sceneMountGen;

            stageEl.innerHTML = `
                ${buildStatusBarHtml()}
                <div class="pchat-maze-wrap">
                    <div class="pchat-maze-meta">
                        <span id="pchat-maze-mode-lbl">${isFog ? '🔦 Modo Niebla (Linterna 3D)' : '🏁 Modo Carrera 3D'}</span>
                        <span>Tus pasos: <strong id="pchat-maze-steps-val">${st.steps?.[myRole] || 0}</strong></span>
                    </div>
                    <div class="pchat-3d-stage-wrap">
                        <button type="button" class="pchat-3d-cam-btn" id="pchat-maze-cam-btn" title="Cambiar vista 3D / Arriba">🎥 Vista 3D</button>
                        <canvas id="pchat-maze-canvas" class="pchat-3d-canvas" width="380" height="380"></canvas>
                    </div>
                    <div class="pchat-maze-dpad" aria-label="Controles del laberinto">
                        <button type="button" class="pchat-dpad-btn" data-maze-dir="up">⬆️</button>
                        <div class="pchat-dpad-mid">
                            <button type="button" class="pchat-dpad-btn" data-maze-dir="left">⬅️</button>
                            <span class="pchat-dpad-center">${myRole === 'admin' ? '🌹' : '👑'}</span>
                            <button type="button" class="pchat-dpad-btn" data-maze-dir="right">➡️</button>
                        </div>
                        <button type="button" class="pchat-dpad-btn" data-maze-dir="down">⬇️</button>
                    </div>
                </div>
            `;

            const camBtn = stageEl.querySelector('#pchat-maze-cam-btn');
            const mountFallback2D = () => {
                if (myGen !== sceneMountGen || mountedStageType !== 'maze') return;
                const oldCanvas = stageEl.querySelector('#pchat-maze-canvas');
                if (!oldCanvas) return;
                const fresh = oldCanvas.cloneNode(false);
                fresh.className = 'pchat-2d-canvas is-maze';
                fresh.width = 360;
                fresh.height = 360;
                oldCanvas.replaceWith(fresh);
                if (camBtn) camBtn.hidden = true;
                activeCanvasRenderer = createMaze2DCanvasRenderer(fresh, {
                    onSwipe: (dir) => optimisticMazeMove(dir),
                });
                activeCanvasRenderer.update(currentGame?.state || {}, getMyRole?.() || 'admin');
            };

            import('./private-chat-games-scenes-3d.js')
                .then(({ createMaze3DSceneRenderer }) => {
                    if (myGen !== sceneMountGen || mountedStageType !== 'maze') return null;
                    const canvas = stageEl.querySelector('#pchat-maze-canvas');
                    if (!canvas) return null;
                    return createMaze3DSceneRenderer(canvas, {
                        onSwipe: (dir) => optimisticMazeMove(dir),
                        onFallback2D: mountFallback2D,
                    });
                })
                .then((renderer3d) => {
                    if (!renderer3d) return;
                    if (myGen !== sceneMountGen || mountedStageType !== 'maze') {
                        renderer3d.destroy?.();
                        return;
                    }
                    activeCanvasRenderer = renderer3d;
                    activeCanvasRenderer.update(currentGame?.state || {}, getMyRole?.() || 'admin');
                })
                .catch(mountFallback2D);

            camBtn?.addEventListener('click', () => {
                if (typeof activeCanvasRenderer?.toggleView === 'function') {
                    const mode = activeCanvasRenderer.toggleView();
                    camBtn.textContent = mode === 'top' ? '🎥 Vista Top' : '🎥 Vista 3D';
                }
            });

            stageEl.querySelectorAll('[data-maze-dir]').forEach((btn) => {
                btn.addEventListener('pointerdown', (e) => {
                    e.preventDefault();
                    optimisticMazeMove(btn.dataset.mazeDir);
                });
            });
        }

        updateStatusBarUI('maze');
        activeCanvasRenderer?.update?.(st, myRole);
        const stepsEl = stageEl.querySelector('#pchat-maze-steps-val');
        if (stepsEl) stepsEl.textContent = String(st.steps?.[myRole] || 0);
        const modeLbl = stageEl.querySelector('#pchat-maze-mode-lbl');
        if (modeLbl) modeLbl.textContent = isFog ? '🔦 Modo Niebla (Linterna 3D)' : '🏁 Modo Carrera 3D';
    }

    window.addEventListener('keydown', (e) => {
        if (!modal?.open || currentGame?.status !== 'active' || currentGame.game_type !== 'maze') return;
        const map = { ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down', ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right' };
        const dir = map[e.key];
        if (dir) {
            e.preventDefault();
            optimisticMazeMove(dir);
        }
    });

    // ── 3. ADIVINANZAS & AHORCADO 3D (THREE.JS + FICHAS GIRATORIAS) ───────────
    function renderRiddle() {
        const st = currentGame.state || {};
        const myRole = getMyRole?.() || 'admin';
        const isSetter = st.setter_role === myRole;
        const guessed = new Set(st.guessed_letters || []);
        const wrong = Number(st.wrong_count || 0);
        const maxWrong = Number(st.max_wrong || 6);
        const masked = Array.isArray(st.masked) ? st.masked : [];
        const isFinished = currentGame.status === 'finished';
        const won = isFinished && currentGame.winner_role === myRole;

        if (mountedStageType !== 'riddle') {
            destroyActiveCanvasRenderer();
            mountedStageType = 'riddle';
            const myGen = ++sceneMountGen;

            stageEl.innerHTML = `
                ${buildStatusBarHtml()}
                <div class="pchat-riddle-wrap">
                    <div class="pchat-3d-stage-wrap is-hangman" id="pchat-hangman-3d-wrap">
                        <canvas id="pchat-hangman-canvas" class="pchat-3d-canvas" width="260" height="180"></canvas>
                    </div>
                    <div class="pchat-riddle-hearts" id="pchat-riddle-hearts" aria-label="Intentos restantes"></div>
                    <div class="pchat-riddle-hint-card">
                        <strong>💡 Pista:</strong>
                        <span id="pchat-riddle-hint-text"></span>
                    </div>
                    <div class="pchat-riddle-word" id="pchat-riddle-word"></div>
                    <p class="pchat-riddle-wait" id="pchat-riddle-wait" hidden>🤫 Pusiste la palabra secreta. Espera a que tu pareja adivine.</p>
                    <form id="pchat-riddle-guess-form" class="pchat-riddle-guess-form" hidden>
                        <input type="text" id="pchat-riddle-guess-input" maxlength="32" placeholder="¿Sabes la palabra? Escríbela aquí..." autocomplete="off">
                        <button type="submit">Responder</button>
                    </form>
                    <div class="pchat-riddle-kbd" id="pchat-riddle-kbd" hidden></div>
                </div>
            `;

            import('./private-chat-games-scenes-3d.js')
                .then(({ createHangman3DSceneRenderer }) => {
                    if (myGen !== sceneMountGen || mountedStageType !== 'riddle') return null;
                    const canvas = stageEl.querySelector('#pchat-hangman-canvas');
                    if (!canvas) return null;
                    return createHangman3DSceneRenderer(canvas, {
                        onFallback2D: () => {
                            const w = stageEl.querySelector('#pchat-hangman-3d-wrap');
                            if (w) w.hidden = true;
                        },
                    });
                })
                .then((r3d) => {
                    if (!r3d) return;
                    if (myGen !== sceneMountGen || mountedStageType !== 'riddle') {
                        r3d.destroy?.();
                        return;
                    }
                    activeCanvasRenderer = r3d;
                    activeCanvasRenderer.update(
                        Number(currentGame?.state?.wrong_count || 0),
                        currentGame?.status === 'finished' && currentGame?.winner_role === (getMyRole?.() || 'admin')
                    );
                })
                .catch(() => {
                    const w = stageEl.querySelector('#pchat-hangman-3d-wrap');
                    if (w) w.hidden = true;
                });

            stageEl.querySelector('#pchat-riddle-guess-form')?.addEventListener('submit', (e) => {
                e.preventDefault();
                const inp = stageEl.querySelector('#pchat-riddle-guess-input');
                const val = (inp?.value || '').trim();
                if (val) {
                    if (inp) inp.value = '';
                    sendAction('guess_word', { attempt: val });
                }
            });
        }

        updateStatusBarUI('riddle');
        activeCanvasRenderer?.update?.(wrong, won);

        const heartsEl = stageEl.querySelector('#pchat-riddle-hearts');
        if (heartsEl) {
            heartsEl.innerHTML = `${Array.from({ length: maxWrong }, (_, i) => i < (maxWrong - wrong) ? '❤️' : '🤍').join(' ')} <small>(${maxWrong - wrong} intentos)</small>`;
        }
        const hintEl = stageEl.querySelector('#pchat-riddle-hint-text');
        if (hintEl) hintEl.textContent = st.hint || '';

        const waitEl = stageEl.querySelector('#pchat-riddle-wait');
        const formEl = stageEl.querySelector('#pchat-riddle-guess-form');
        const kbdEl = stageEl.querySelector('#pchat-riddle-kbd');
        if (waitEl) waitEl.hidden = !(isSetter && !isFinished);
        if (formEl) formEl.hidden = !(!isSetter && !isFinished);
        if (kbdEl) kbdEl.hidden = !(!isSetter && !isFinished);

        const wordWrap = stageEl.querySelector('#pchat-riddle-word');
        if (wordWrap) {
            wordWrap.innerHTML = '';
            masked.forEach((ch) => {
                const tile = document.createElement('span');
                tile.className = `pchat-riddle-tile${ch === ' ' ? ' is-space' : (ch !== '_' ? ' is-open' : '')}`;
                tile.textContent = ch === '_' ? '' : ch;
                wordWrap.appendChild(tile);
            });
            gsap.fromTo(
                wordWrap.querySelectorAll('.pchat-riddle-tile.is-open'),
                { rotationX: -75, scale: 0.8 },
                { rotationX: 0, scale: 1, duration: 0.26, ease: 'back.out(1.8)' }
            );
        }

        if (kbdEl && !isSetter && !isFinished) {
            kbdEl.innerHTML = '';
            SPANISH_ALPHA.forEach((letter) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'pchat-riddle-key';
                btn.textContent = letter;
                if (guessed.has(letter)) {
                    const hit = masked.includes(letter);
                    btn.classList.add(hit ? 'is-hit' : 'is-miss');
                    btn.disabled = true;
                } else {
                    btn.addEventListener('click', () => {
                        btn.disabled = true;
                        sendAction('guess_letter', { letter });
                    });
                }
                kbdEl.appendChild(btn);
            });
        }
    }

    // ── 4. CONECTA 4 3D (TABLERO VERTICAL FÍSICO) & GATO INFINITO 3D ─────────
    function renderConnect4() {
        const st = currentGame.state || {};
        const myRole = getMyRole?.() || 'admin';
        const myTurn = currentGame.status === 'active' && currentGame.turn_role === myRole;
        const isInf = st.submode === 'infinite_ttt';

        if (isInf) {
            const board = st.board || Array(9).fill(null);
            const queues = st.queues || { admin: [], guest: [] };
            const fadingCell = myTurn && (queues[myRole]?.length >= 3) ? queues[myRole][0] : -1;
            const winSet = new Set(Array.isArray(st.win_line) ? st.win_line : []);

            if (mountedStageType !== 'connect4_inf') {
                destroyActiveCanvasRenderer();
                mountedStageType = 'connect4_inf';
                const myGen = ++sceneMountGen;

                stageEl.innerHTML = `
                    ${buildStatusBarHtml()}
                    <div class="pchat-ttt-wrap">
                        <p class="pchat-ttt-note">Máximo 3 fichas 3D por jugador: tu 4.ª jugada mueve la más antigua (nunca hay empate).</p>
                        <div class="pchat-3d-stage-wrap" style="width:min(320px,100%);">
                            <canvas id="pchat-ttt-canvas" class="pchat-3d-canvas" width="320" height="320"></canvas>
                        </div>
                        <div class="pchat-ttt-grid" id="pchat-ttt-grid" hidden></div>
                    </div>
                `;

                const mountInfFallback = () => {
                    if (myGen !== sceneMountGen || mountedStageType !== 'connect4_inf') return;
                    const c = stageEl.querySelector('#pchat-ttt-canvas');
                    const g = stageEl.querySelector('#pchat-ttt-grid');
                    if (c?.parentElement) c.parentElement.hidden = true;
                    if (g) g.hidden = false;
                };

                import('./private-chat-games-scenes-3d.js')
                    .then(({ createInfiniteTTT3DSceneRenderer }) => {
                        if (myGen !== sceneMountGen || mountedStageType !== 'connect4_inf') return null;
                        const canvas = stageEl.querySelector('#pchat-ttt-canvas');
                        if (!canvas) return null;
                        return createInfiniteTTT3DSceneRenderer(canvas, {
                            onCellClick: (cell) => {
                                sfx.play('drop');
                                sendAction('place', { cell });
                            },
                            onFallback2D: mountInfFallback,
                        });
                    })
                    .then((r3d) => {
                        if (!r3d) return;
                        if (myGen !== sceneMountGen || mountedStageType !== 'connect4_inf') {
                            r3d.destroy?.();
                            return;
                        }
                        activeCanvasRenderer = r3d;
                        const cur = currentGame?.state || {};
                        const curTurn = currentGame?.status === 'active' && currentGame?.turn_role === (getMyRole?.() || 'admin');
                        activeCanvasRenderer.update(cur, getMyRole?.() || 'admin', curTurn);
                    })
                    .catch(mountInfFallback);
            }

            updateStatusBarUI('connect4');
            activeCanvasRenderer?.update?.(st, myRole, myTurn);

            const fallbackGrid = stageEl.querySelector('#pchat-ttt-grid');
            if (fallbackGrid && !fallbackGrid.hidden) {
                fallbackGrid.innerHTML = '';
                board.forEach((val, idx) => {
                    const cell = document.createElement('button');
                    cell.type = 'button';
                    cell.className = `pchat-ttt-cell${val ? ` is-${val}` : ''}${idx === fadingCell ? ' is-fading' : ''}${winSet.has(idx) ? ' is-win' : ''}`;
                    cell.textContent = val === 'admin' ? '🌹' : (val === 'guest' ? '👑' : '');
                    if (myTurn && val === null) {
                        cell.addEventListener('click', () => {
                            sfx.play('drop');
                            sendAction('place', { cell: idx });
                        });
                    } else {
                        cell.disabled = true;
                    }
                    fallbackGrid.appendChild(cell);
                });
            }
            return;
        }

        const board = st.board || Array(42).fill(null);
        if (mountedStageType !== 'connect4_classic') {
            destroyActiveCanvasRenderer();
            mountedStageType = 'connect4_classic';
            const myGen = ++sceneMountGen;

            stageEl.innerHTML = `
                ${buildStatusBarHtml()}
                <div class="pchat-c4-wrap">
                    <div class="pchat-c4-drop-row" id="pchat-c4-drop-row"></div>
                    <div class="pchat-3d-stage-wrap" style="width:min(380px,100%);">
                        <canvas id="pchat-c4-canvas" class="pchat-3d-canvas" width="380" height="330"></canvas>
                    </div>
                </div>
            `;
            const dropRow = stageEl.querySelector('#pchat-c4-drop-row');
            for (let c = 0; c < 7; c++) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'pchat-c4-col-btn';
                btn.textContent = '⬇';
                btn.dataset.c4Col = String(c);
                btn.addEventListener('click', () => {
                    if (currentGame.status === 'active' && currentGame.turn_role === (getMyRole?.() || 'admin')) {
                        sfx.play('drop');
                        sendAction('drop', { col: c });
                    }
                });
                dropRow.appendChild(btn);
            }

            const mountC4Fallback2D = () => {
                if (myGen !== sceneMountGen || mountedStageType !== 'connect4_classic') return;
                const oldCanvas = stageEl.querySelector('#pchat-c4-canvas');
                if (!oldCanvas) return;
                const fresh = oldCanvas.cloneNode(false);
                fresh.className = 'pchat-2d-canvas is-c4';
                fresh.width = 364;
                fresh.height = 312;
                oldCanvas.replaceWith(fresh);
                activeCanvasRenderer = createConnect4CanvasRenderer(fresh, {
                    onColumnClick: (col) => {
                        sfx.play('drop');
                        sendAction('drop', { col });
                    },
                });
                const curTurn = currentGame?.status === 'active' && currentGame?.turn_role === (getMyRole?.() || 'admin');
                activeCanvasRenderer.update(currentGame?.state || {}, curTurn);
            };

            import('./private-chat-games-scenes-3d.js')
                .then(({ createConnect43DSceneRenderer }) => {
                    if (myGen !== sceneMountGen || mountedStageType !== 'connect4_classic') return null;
                    const canvas = stageEl.querySelector('#pchat-c4-canvas');
                    if (!canvas) return null;
                    return createConnect43DSceneRenderer(canvas, {
                        onColumnClick: (col) => {
                            sfx.play('drop');
                            sendAction('drop', { col });
                        },
                        onFallback2D: mountC4Fallback2D,
                    });
                })
                .then((r3d) => {
                    if (!r3d) return;
                    if (myGen !== sceneMountGen || mountedStageType !== 'connect4_classic') {
                        r3d.destroy?.();
                        return;
                    }
                    activeCanvasRenderer = r3d;
                    const curTurn = currentGame?.status === 'active' && currentGame?.turn_role === (getMyRole?.() || 'admin');
                    activeCanvasRenderer.update(currentGame?.state || {}, curTurn);
                })
                .catch(mountC4Fallback2D);
        }

        updateStatusBarUI('connect4');
        stageEl.querySelectorAll('[data-c4-col]').forEach((b) => {
            const col = Number(b.dataset.c4Col);
            b.disabled = !myTurn || board[col] !== null;
        });
        activeCanvasRenderer?.update?.(st, myTurn);
    }

    // ── 5. PIZARRA 3D REALISTA · DIBUJA Y ADIVINA ────────────────────────────
    function renderDraw() {
        const st = currentGame.state || {};
        const myRole = getMyRole?.() || 'admin';
        const isDrawer = st.drawer_role === myRole;
        const isFinished = currentGame.status === 'finished';

        if (mountedStageType !== 'draw') {
            destroyActiveCanvasRenderer();
            mountedStageType = 'draw';
            stageEl.innerHTML = `
                ${buildStatusBarHtml()}
                <div class="pchat-draw-wrap">
                    <div class="pchat-draw-word-bar" id="pchat-draw-word-bar"></div>
                    <div class="pchat-draw-easel">
                        <canvas id="pchat-draw-canvas" class="pchat-draw-canvas" width="460" height="300"></canvas>
                    </div>
                    <div class="pchat-draw-tools" id="pchat-draw-tools" ${isDrawer && !isFinished ? '' : 'hidden'}>
                        <div class="pchat-draw-colors">
                            ${['#be185d', '#1f2937', '#2563eb', '#059669', '#d97706', '#dc2626', '#ffffff'].map((c) => `
                                <button type="button" class="pchat-draw-swatch${drawBrushColor === c ? ' is-active' : ''}" data-brush-color="${c}" style="background:${c}" title="${c === '#ffffff' ? 'Borrador' : c}"></button>
                            `).join('')}
                            <input type="range" id="pchat-draw-size-range" class="pchat-draw-size-range" min="2" max="14" value="${drawBrushWidth}" title="Grosor del pincel">
                        </div>
                        <div class="pchat-draw-actions">
                            <button type="button" class="pchat-mp-row-btn" id="pchat-draw-hint-btn" title="Dar 1 letra de pista">💡 Pista</button>
                            <button type="button" class="pchat-mp-row-btn" id="pchat-draw-undo-btn" title="Deshacer último trazo">↩</button>
                            <button type="button" class="pchat-mp-row-btn" id="pchat-draw-clear-btn" title="Borrar todo">🗑</button>
                        </div>
                    </div>
                    <form id="pchat-draw-guess-form" class="pchat-riddle-guess-form" ${!isDrawer && !isFinished ? '' : 'hidden'}>
                        <input type="text" id="pchat-draw-guess-input" maxlength="32" placeholder="¿Qué está dibujando? Escribe aquí..." autocomplete="off">
                        <button type="submit">Adivinar</button>
                    </form>
                    <div class="pchat-draw-wrong" id="pchat-draw-wrong"></div>
                </div>
            `;

            const canvas = stageEl.querySelector('#pchat-draw-canvas');
            const ctx = canvas?.getContext('2d');
            if (isDrawer && canvas && ctx) {
                let drawing = false;
                let pts = [];
                let strokeId = '';
                let streamTimer = null;

                const normPt = (ev) => {
                    const rect = canvas.getBoundingClientRect();
                    return [
                        Math.round(Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width)) * 1000) / 1000,
                        Math.round(Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height)) * 1000) / 1000,
                    ];
                };

                const pushStrokeBatch = () => {
                    if (pts.length === 0) return;
                    sendAction('stroke', {
                        stroke_id: strokeId,
                        color: drawBrushColor,
                        width: drawBrushWidth,
                        points: pts.slice(0, 220),
                    }, { silentError: true });
                };

                canvas.addEventListener('pointerdown', (e) => {
                    if (currentGame.status !== 'active') return;
                    e.preventDefault();
                    canvas.setPointerCapture?.(e.pointerId);
                    drawing = true;
                    strokeId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
                    pts = [normPt(e)];
                    clearInterval(streamTimer);
                    streamTimer = setInterval(() => { if (drawing) pushStrokeBatch(); }, 180);
                });

                canvas.addEventListener('pointermove', (e) => {
                    if (!drawing) return;
                    const pt = normPt(e);
                    const prev = pts[pts.length - 1];
                    if (prev && Math.hypot(pt[0] - prev[0], pt[1] - prev[1]) < 0.006) return;
                    pts.push(pt);
                    if (pts.length >= 2) {
                        ctx.save();
                        ctx.strokeStyle = drawBrushColor;
                        ctx.lineWidth = drawBrushWidth;
                        ctx.lineCap = 'round';
                        ctx.lineJoin = 'round';
                        if (drawBrushColor !== '#ffffff') {
                            ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
                            ctx.shadowBlur = 2.5;
                            ctx.shadowOffsetY = 2;
                        }
                        ctx.beginPath();
                        ctx.moveTo(pts[pts.length - 2][0] * canvas.width, pts[pts.length - 2][1] * canvas.height);
                        ctx.lineTo(pt[0] * canvas.width, pt[1] * canvas.height);
                        ctx.stroke();
                        ctx.restore();
                    }
                });

                const finishStroke = () => {
                    if (!drawing) return;
                    drawing = false;
                    clearInterval(streamTimer);
                    streamTimer = null;
                    pushStrokeBatch();
                    pts = [];
                };
                canvas.addEventListener('pointerup', finishStroke);
                canvas.addEventListener('pointercancel', finishStroke);

                stageEl.querySelectorAll('[data-brush-color]').forEach((sw) => {
                    sw.addEventListener('click', () => {
                        drawBrushColor = sw.dataset.brushColor;
                        stageEl.querySelectorAll('[data-brush-color]').forEach((x) => x.classList.toggle('is-active', x === sw));
                    });
                });
                stageEl.querySelector('#pchat-draw-size-range')?.addEventListener('input', (e) => {
                    drawBrushWidth = Number(e.target.value || 4);
                });
                stageEl.querySelector('#pchat-draw-hint-btn')?.addEventListener('click', () => sendAction('hint'));
                stageEl.querySelector('#pchat-draw-undo-btn')?.addEventListener('click', () => sendAction('undo'));
                stageEl.querySelector('#pchat-draw-clear-btn')?.addEventListener('click', () => sendAction('clear'));
            }

            stageEl.querySelector('#pchat-draw-guess-form')?.addEventListener('submit', (e) => {
                e.preventDefault();
                const inp = stageEl.querySelector('#pchat-draw-guess-input');
                const val = (inp?.value || '').trim();
                if (val) {
                    if (inp) inp.value = '';
                    sendAction('guess', { attempt: val });
                }
            });
        }

        updateStatusBarUI('draw');
        const toolsEl = stageEl.querySelector('#pchat-draw-tools');
        const guessFormEl = stageEl.querySelector('#pchat-draw-guess-form');
        if (toolsEl) toolsEl.hidden = !(isDrawer && !isFinished);
        if (guessFormEl) guessFormEl.hidden = !(!isDrawer && !isFinished);

        const wordBar = stageEl.querySelector('#pchat-draw-word-bar');
        if (wordBar) {
            wordBar.innerHTML = '';
            const span = document.createElement('span');
            const strong = document.createElement('strong');
            if (isDrawer || isFinished) {
                span.textContent = '🎨 Palabra: ';
                strong.textContent = st.secret_word || '';
                span.appendChild(strong);
            } else {
                span.textContent = '🤔 Adivina: ';
                strong.textContent = st.masked_word || '';
                span.appendChild(strong);
                span.append(` (${st.word_length || 0} letras)`);
            }
            wordBar.appendChild(span);
        }

        const wrongEl = stageEl.querySelector('#pchat-draw-wrong');
        if (wrongEl) {
            wrongEl.textContent = (Array.isArray(st.wrong_guesses) && st.wrong_guesses.length > 0)
                ? `Intentos previos: ${st.wrong_guesses.join(' · ')}`
                : '';
        }

        const canvas = stageEl.querySelector('#pchat-draw-canvas');
        const ctx = canvas?.getContext('2d');
        if (ctx) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            (st.strokes || []).forEach((stroke) => {
                if (!Array.isArray(stroke?.p) || stroke.p.length === 0) return;
                ctx.save();
                ctx.strokeStyle = stroke.c || '#be185d';
                ctx.lineWidth = Number(stroke.w || 4);
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                if (stroke.c !== '#ffffff') {
                    ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
                    ctx.shadowBlur = 2.5;
                    ctx.shadowOffsetY = 2;
                }
                ctx.beginPath();
                stroke.p.forEach(([nx, ny], i) => {
                    const x = nx * canvas.width;
                    const y = ny * canvas.height;
                    if (i === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                });
                if (stroke.p.length === 1) {
                    ctx.lineTo(stroke.p[0][0] * canvas.width + 0.1, stroke.p[0][1] * canvas.height + 0.1);
                }
                ctx.stroke();
                ctx.restore();
            });
        }
    }

    // ── 6. CARTAS 3D · PREGUNTAS EN PAREJA / VERDAD O RETO ────────────────────
    function renderTruthOrDare() {
        destroyActiveCanvasRenderer();
        mountedStageType = 'truth_or_dare';
        const st = currentGame.state || {};
        const myRole = getMyRole?.() || 'admin';
        const peerRole = myRole === 'admin' ? 'guest' : 'admin';
        const card = st.card || {};
        const myAns = st.answers?.[myRole];
        const peerAns = st.answers?.[peerRole];
        const revealed = Boolean(st.revealed);
        const deck = st.deck || 'romantic';
        const cardNum = Number(st.card_num || 1);
        const isNewCard = cardNum !== lastShownTodCardNum;
        lastShownTodCardNum = cardNum;

        stageEl.innerHTML = `
            ${buildStatusBarHtml()}
            <div class="pchat-tod-wrap">
                <div class="pchat-tod-scene">
                    <div class="pchat-tod-card is-3d-flip" id="pchat-tod-card">
                        <span class="pchat-tod-kind">${card.kind || 'Pregunta'} · Carta #${cardNum}</span>
                        <p class="pchat-tod-text" id="pchat-tod-text"></p>
                    </div>
                </div>

                ${!revealed ? `
                    <form id="pchat-tod-form" class="pchat-tod-form">
                        <textarea id="pchat-tod-input" rows="2" maxlength="300" placeholder="Escribe tu respuesta secreta (se revelará cuando ambos respondan)..."></textarea>
                        <div class="pchat-tod-form-btns">
                            ${(card.kind === 'Reto') ? '<button type="button" class="pchat-tod-done-btn" id="pchat-tod-done-btn">✅ ¡Reto cumplido!</button>' : ''}
                            <button type="submit" class="pchat-tod-send-btn">${myAns ? '✏️ Actualizar mi respuesta' : '💌 Enviar en secreto'}</button>
                        </div>
                    </form>
                    <p class="pchat-tod-peer-state">${peerAns === '__SUBMITTED__' ? '✅ Tu pareja ya respondió. ¡Faltas tú para revelar!' : '⏳ Tu pareja aún está escribiendo...'}</p>
                ` : `
                    <div class="pchat-tod-reveal-grid">
                        <div class="pchat-tod-ans-box is-admin">
                            <strong>🌹 Admin</strong>
                            <p id="pchat-tod-ans-admin"></p>
                        </div>
                        <div class="pchat-tod-ans-box is-guest">
                            <strong>👑 Invitado</strong>
                            <p id="pchat-tod-ans-guest"></p>
                        </div>
                    </div>
                `}

                <div class="pchat-tod-next-row">
                    <button type="button" class="pchat-gc-play-btn" id="pchat-tod-next-btn">🔄 Siguiente carta 3D</button>
                </div>
            </div>
        `;
        updateStatusBarUI('truth_or_dare');
        stageEl.querySelector('#pchat-tod-text').textContent = card.text || '';

        if (isNewCard) {
            const cardEl = stageEl.querySelector('#pchat-tod-card');
            if (cardEl) {
                gsap.fromTo(
                    cardEl,
                    { rotationY: -90, scale: 0.9 },
                    { rotationY: 0, scale: 1, duration: 0.45, ease: 'back.out(1.4)' }
                );
            }
        }

        const inputEl = stageEl.querySelector('#pchat-tod-input');
        if (inputEl && myAns) inputEl.value = myAns;

        if (revealed) {
            const aEl = stageEl.querySelector('#pchat-tod-ans-admin');
            const gEl = stageEl.querySelector('#pchat-tod-ans-guest');
            if (aEl) aEl.textContent = st.answers?.admin || '';
            if (gEl) gEl.textContent = st.answers?.guest || '';
            gsap.fromTo(
                stageEl.querySelectorAll('.pchat-tod-ans-box'),
                { rotationX: -45, scale: 0.9, opacity: 0 },
                { rotationX: 0, scale: 1, opacity: 1, duration: 0.34, stagger: 0.08, ease: 'back.out(1.6)' }
            );
        }

        stageEl.querySelector('#pchat-tod-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const txt = (inputEl?.value || '').trim();
            if (txt) {
                sfx.play('card');
                sendAction('answer', { text: txt });
            }
        });
        stageEl.querySelector('#pchat-tod-done-btn')?.addEventListener('click', () => {
            sfx.play('hit');
            sendAction('answer', { text: '✅ ¡Reto cumplido!' });
        });
        stageEl.querySelector('#pchat-tod-next-btn')?.addEventListener('click', () => {
            sfx.play('card');
            sendAction('next_card', { deck });
        });
    }

    // ── 7. ADIVINA LA CANCIÓN (BUSCADOR EN INTERNET + PANEL DE LETRA) ────────
    function renderSongGuess() {
        const st = currentGame.state || {};
        const myRole = getMyRole?.() || 'admin';
        const phase = st.phase || 'picking';
        const isPicker = st.picker_role === myRole;
        const isFinished = currentGame.status === 'finished';
        const subKey = `${phase}:${isPicker ? 1 : 0}:${isFinished ? 1 : 0}`;

        if (mountedStageType !== 'song_guess' || songSubPhase !== subKey) {
            destroyActiveCanvasRenderer();
            mountedStageType = 'song_guess';
            songSubPhase = subKey;

            if (phase === 'picking' && !isFinished) {
                stageEl.innerHTML = isPicker
                    ? `
                        ${buildStatusBarHtml()}
                        <div class="pchat-song-wrap">
                            <p class="pchat-ttt-note">Ronda #${st.round || 1} · Busca una canción en internet; la letra aparecerá en el panel para que tu pareja adivine el título.</p>
                            <form id="pchat-song-search-form" class="pchat-song-search-form">
                                <input type="search" id="pchat-song-search-input" maxlength="90" placeholder="Ej: Shakira, Camila, Coldplay..." autocomplete="off">
                                <button type="submit" id="pchat-song-search-btn">🔍 Buscar</button>
                            </form>
                            <div class="pchat-song-results" id="pchat-song-results"></div>
                        </div>
                    `
                    : `
                        ${buildStatusBarHtml()}
                        <div class="pchat-song-wrap">
                            <div class="pchat-song-lyrics-panel">
                                <div class="pchat-song-panel-head"><span>🎵 Ronda #${st.round || 1}</span><span>Buscando canción...</span></div>
                                <p class="pchat-song-line">⏳ Tu pareja está buscando una canción en internet para ponerte la letra. ¡Prepárate para adivinar!</p>
                            </div>
                        </div>
                    `;

                if (isPicker) {
                    const form = stageEl.querySelector('#pchat-song-search-form');
                    const input = stageEl.querySelector('#pchat-song-search-input');
                    const resWrap = stageEl.querySelector('#pchat-song-results');
                    const searchBtn = stageEl.querySelector('#pchat-song-search-btn');

                    form?.addEventListener('submit', async (e) => {
                        e.preventDefault();
                        const q = (input?.value || '').trim();
                        if (q.length < 2) return;
                        if (searchBtn) { searchBtn.disabled = true; searchBtn.textContent = '...'; }
                        if (resWrap) resWrap.innerHTML = '<p class="pchat-ttt-note">🔍 Buscando letras en internet...</p>';
                        try {
                            const r = await fetch(`/private-chat/games/songs/search?q=${encodeURIComponent(q)}`, { headers: { Accept: 'application/json' } });
                            const d = await r.json();
                            if (!resWrap) return;
                            resWrap.innerHTML = '';
                            const list = Array.isArray(d.results) ? d.results : [];
                            if (!list.length) {
                                resWrap.innerHTML = '<p class="pchat-ttt-note">No se encontraron canciones con letra. Prueba otro título o artista.</p>';
                                return;
                            }
                            list.forEach((item) => {
                                const row = document.createElement('div');
                                row.className = 'pchat-song-item';
                                const meta = document.createElement('div');
                                meta.className = 'pchat-song-item-meta';
                                const strong = document.createElement('strong');
                                strong.textContent = item.track_name || '';
                                const small = document.createElement('small');
                                small.textContent = `${item.artist_name || ''} · ${(item.lines || []).length} versos`;
                                meta.append(strong, small);

                                const pickBtn = document.createElement('button');
                                pickBtn.type = 'button';
                                pickBtn.className = 'pchat-song-pick-btn';
                                pickBtn.textContent = '🎵 Elegir';
                                pickBtn.addEventListener('click', () => {
                                    sfx.play('card');
                                    sendAction('pick_song', {
                                        track_name: item.track_name,
                                        artist_name: item.artist_name,
                                        lines: item.lines,
                                    });
                                });
                                row.append(meta, pickBtn);
                                resWrap.appendChild(row);
                            });
                        } catch (_) {
                            if (resWrap) resWrap.innerHTML = '<p class="pchat-ttt-note">Error al consultar buscador de canciones.</p>';
                        } finally {
                            if (searchBtn) { searchBtn.disabled = false; searchBtn.textContent = '🔍 Buscar'; }
                        }
                    });
                }
            } else {
                stageEl.innerHTML = `
                    ${buildStatusBarHtml()}
                    <div class="pchat-song-wrap">
                        <div class="pchat-song-lyrics-panel">
                            <div class="pchat-song-panel-head">
                                <span>🎶 Panel de Letra · Ronda #${st.round || 1}</span>
                                <span id="pchat-song-meta-right"></span>
                            </div>
                            <div class="pchat-song-lines" id="pchat-song-lines"></div>
                        </div>
                        <p class="pchat-ttt-note" id="pchat-song-hint-extra" hidden></p>
                        ${(!isPicker && !isFinished) ? `
                            <form id="pchat-song-guess-form" class="pchat-riddle-guess-form">
                                <input type="text" id="pchat-song-guess-input" maxlength="80" placeholder="Escribe el nombre de la canción..." autocomplete="off">
                                <button type="submit">Adivinar</button>
                            </form>
                            <div class="pchat-song-actions-row">
                                <button type="button" class="pchat-mp-row-btn" id="pchat-song-hint-btn">💡 Pedir pista</button>
                                <button type="button" class="pchat-mp-row-btn" id="pchat-song-giveup-btn">🏳️ Rendirse</button>
                            </div>
                        ` : ''}
                        <div class="pchat-draw-wrong" id="pchat-song-wrong"></div>
                        ${isFinished ? '<button type="button" class="pchat-gc-play-btn" id="pchat-song-next-turn-btn">🔄 Siguiente turno (cambia quien busca)</button>' : ''}
                    </div>
                `;

                stageEl.querySelector('#pchat-song-guess-form')?.addEventListener('submit', (e) => {
                    e.preventDefault();
                    const inp = stageEl.querySelector('#pchat-song-guess-input');
                    const val = (inp?.value || '').trim();
                    if (val) {
                        if (inp) inp.value = '';
                        sendAction('guess', { attempt: val });
                    }
                });
                stageEl.querySelector('#pchat-song-hint-btn')?.addEventListener('click', () => {
                    sfx.play('card');
                    sendAction('hint');
                });
                stageEl.querySelector('#pchat-song-giveup-btn')?.addEventListener('click', () => {
                    sfx.play('miss');
                    sendAction('give_up');
                });
                stageEl.querySelector('#pchat-song-next-turn-btn')?.addEventListener('click', () => {
                    sfx.play('card');
                    sendAction('next_turn');
                });
            }
        }

        updateStatusBarUI('song_guess');
        if (phase === 'guessing' || isFinished) {
            const linesEl = stageEl.querySelector('#pchat-song-lines');
            if (linesEl) {
                linesEl.innerHTML = '';
                (st.visible_lines || []).forEach((line) => {
                    const p = document.createElement('p');
                    p.className = 'pchat-song-line';
                    p.textContent = line;
                    linesEl.appendChild(p);
                });
            }
            const metaRight = stageEl.querySelector('#pchat-song-meta-right');
            if (metaRight) {
                if (isFinished || isPicker) {
                    metaRight.textContent = `🎵 ${st.track_name || ''} — ${st.artist_name || ''}`;
                } else {
                    const shown = (st.visible_lines || []).length;
                    const rem = Math.max(0, (st.max_attempts || 5) - (st.wrong_guesses || []).length);
                    metaRight.textContent = `${shown}/${st.total_lines || shown} versos · ${rem} intentos`;
                }
            }
            const extraEl = stageEl.querySelector('#pchat-song-hint-extra');
            if (extraEl) {
                const hints = [];
                if (st.artist_revealed && st.artist_name) hints.push(`Artista: ${st.artist_name}`);
                if (st.masked_title) hints.push(`Iniciales: ${st.masked_title}`);
                extraEl.textContent = hints.join(' · ');
                extraEl.hidden = hints.length === 0;
            }
            const wrongEl = stageEl.querySelector('#pchat-song-wrong');
            if (wrongEl) {
                wrongEl.textContent = (Array.isArray(st.wrong_guesses) && st.wrong_guesses.length > 0)
                    ? `Fallos previos: ${st.wrong_guesses.join(' · ')}`
                    : '';
            }
        }
    }

    // ── 8. PREGUNTA BÍBLICA 50x50 (ESCALERA 15 + COMODÍN 50:50) ─────────────
    function renderBible50x50() {
        destroyActiveCanvasRenderer();
        mountedStageType = 'bible_50x50';
        const st = currentGame.state || {};
        const myRole = getMyRole?.() || 'admin';
        const myTurn = currentGame.status === 'active' && currentGame.turn_role === myRole;
        const step = Number(st.step || 1);
        const totalSteps = Number(st.total_steps || 15);
        const qObj = st.current || {};
        const eliminated = new Set((st.eliminated || []).map(Number));
        const myLL = st.lifelines?.[myRole] || {};
        const admLives = Number(st.lives?.admin ?? 2);
        const gstLives = Number(st.lives?.guest ?? 2);
        const admHits = Number(st.correct_counts?.admin ?? 0);
        const gstHits = Number(st.correct_counts?.guest ?? 0);
        const letters = ['A', 'B', 'C', 'D'];

        stageEl.innerHTML = `
            ${buildStatusBarHtml()}
            <div class="pchat-bible-wrap">
                <div class="pchat-bible-hud">
                    <span>🌹 ${'❤️'.repeat(admLives)}${'🤍'.repeat(2 - admLives)} (${admHits} ✔)</span>
                    <span>Nivel ${step}/${totalSteps}</span>
                    <span>👑 ${'❤️'.repeat(gstLives)}${'🤍'.repeat(2 - gstLives)} (${gstHits} ✔)</span>
                </div>
                <div class="pchat-bible-ladder">
                    ${Array.from({ length: totalSteps }, (_, i) => {
                        const n = i + 1;
                        const cls = n < step ? 'is-done' : (n === step ? 'is-current' : '');
                        const safe = (n === 5 || n === 10 || n === 15) ? ' is-safe' : '';
                        return `<span class="pchat-bible-step ${cls}${safe}">${n}</span>`;
                    }).join('')}
                </div>
                <div class="pchat-bible-lifelines">
                    <button type="button" class="pchat-bible-ll-btn" data-bible-ll="fifty_fifty" ${(!myTurn || !myLL.fifty_fifty) ? 'disabled' : ''}>🌓 50:50</button>
                    <button type="button" class="pchat-bible-ll-btn" data-bible-ll="verse" ${(!myTurn || !myLL.verse) ? 'disabled' : ''}>📖 Cita Bíblica</button>
                    <button type="button" class="pchat-bible-ll-btn" data-bible-ll="swap" ${(!myTurn || !myLL.swap) ? 'disabled' : ''}>🔄 Cambiar</button>
                </div>
                <div class="pchat-bible-qcard">
                    <p id="pchat-bible-q-text"></p>
                    ${(st.verse_revealed && qObj.ref) ? `<span class="pchat-bible-verse-tag" id="pchat-bible-ref"></span>` : ''}
                </div>
                <div class="pchat-bible-options" id="pchat-bible-options"></div>
            </div>
        `;

        updateStatusBarUI('bible_50x50');
        stageEl.querySelector('#pchat-bible-q-text').textContent = qObj.q || '';
        const refEl = stageEl.querySelector('#pchat-bible-ref');
        if (refEl) refEl.textContent = `📖 ${qObj.ref}`;

        const optsWrap = stageEl.querySelector('#pchat-bible-options');
        (qObj.options || []).forEach((optText, idx) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            const isElim = eliminated.has(idx);
            btn.className = `pchat-bible-opt-btn${isElim ? ' is-eliminated' : ''}`;
            btn.textContent = `${letters[idx]}. ${optText}`;
            btn.disabled = !myTurn || isElim;
            if (!btn.disabled) {
                btn.addEventListener('click', () => {
                    btn.disabled = true;
                    sendAction('answer', { option: idx });
                });
            }
            optsWrap.appendChild(btn);
        });

        stageEl.querySelectorAll('[data-bible-ll]').forEach((btn) => {
            btn.addEventListener('click', () => {
                sfx.play('card');
                sendAction('lifeline', { type: btn.dataset.bibleLl });
            });
        });

        gsap.fromTo(
            stageEl.querySelector('.pchat-bible-qcard'),
            { scale: 0.94, opacity: 0.6 },
            { scale: 1, opacity: 1, duration: 0.24, ease: 'power2.out' }
        );
    }

    // ── 9. PREGUNTAS PERSONALES (5 POR CADA USUARIO) ─────────────────────────
    function renderPersonalQuiz() {
        const st = currentGame.state || {};
        const myRole = getMyRole?.() || 'admin';
        const peerRole = myRole === 'admin' ? 'guest' : 'admin';
        const phase = st.phase || 'writing';
        const myDeckCount = Number(st.my_deck_count || 0);
        const peerReady = Boolean(st.peer_deck_ready);
        const myAnswers = Array.isArray(st.answers?.[myRole]) ? st.answers[myRole] : [];
        const nextUnansweredIdx = [0, 1, 2, 3, 4].find((i) => !myAnswers[i]);
        const subKey = `${phase}:${myDeckCount >= 5 ? 1 : 0}:${nextUnansweredIdx ?? 'done'}`;

        if (mountedStageType !== 'personal_quiz' || pqSubPhase !== subKey) {
            destroyActiveCanvasRenderer();
            mountedStageType = 'personal_quiz';
            pqSubPhase = subKey;

            if (phase === 'writing') {
                if (myDeckCount >= 5) {
                    stageEl.innerHTML = `
                        ${buildStatusBarHtml()}
                        <div class="pchat-pq-wrap">
                            <div class="pchat-tod-card is-3d-flip">
                                <span class="pchat-tod-kind">✅ Listo en secreto</span>
                                <p class="pchat-tod-text">Ya escribiste tus 5 preguntas personales. Esperando a que tu pareja termine las suyas para comenzar.</p>
                            </div>
                        </div>
                    `;
                } else {
                    const samplePrompts = [
                        '¿Cuál es mi comida favorita?',
                        '¿Qué canción me recuerda a nosotros?',
                        '¿A dónde quiero viajar contigo primero?',
                        '¿Qué es lo que más me hace reír de ti?',
                        '¿De qué color era lo que más me gustó recordar?',
                    ];
                    stageEl.innerHTML = `
                        ${buildStatusBarHtml()}
                        <div class="pchat-pq-wrap">
                            <p class="pchat-ttt-note" id="pchat-pq-peer-badge">${peerReady ? '✅ Tu pareja ya terminó sus 5 preguntas. ¡Faltan las tuyas!' : 'Escribe en secreto tus 5 preguntas y su respuesta exacta para evaluar a tu pareja:'}</p>
                            <form id="pchat-pq-form" class="pchat-pq-form">
                                ${[0, 1, 2, 3, 4].map((i) => `
                                    <div class="pchat-pq-row">
                                        <label>Pregunta #${i + 1}</label>
                                        <input type="text" data-pq-q="${i}" maxlength="160" placeholder="${samplePrompts[i]}" required>
                                        <input type="text" data-pq-a="${i}" maxlength="110" placeholder="Respuesta correcta esperada..." required>
                                    </div>
                                `).join('')}
                                <div class="pchat-song-actions-row">
                                    <button type="button" class="pchat-mp-row-btn" id="pchat-pq-fill-samples">✨ Rellenar preguntas guía</button>
                                    <button type="submit" class="pchat-gc-play-btn">💌 Guardar mis 5 preguntas</button>
                                </div>
                            </form>
                        </div>
                    `;

                    stageEl.querySelector('#pchat-pq-fill-samples')?.addEventListener('click', () => {
                        samplePrompts.forEach((txt, i) => {
                            const qEl = stageEl.querySelector(`[data-pq-q="${i}"]`);
                            if (qEl && !qEl.value.trim()) qEl.value = txt;
                        });
                    });

                    stageEl.querySelector('#pchat-pq-form')?.addEventListener('submit', (e) => {
                        e.preventDefault();
                        const questions = [0, 1, 2, 3, 4].map((i) => ({
                            q: (stageEl.querySelector(`[data-pq-q="${i}"]`)?.value || '').trim(),
                            a: (stageEl.querySelector(`[data-pq-a="${i}"]`)?.value || '').trim(),
                        }));
                        sfx.play('card');
                        sendAction('save_questions', { questions });
                    });
                }
            } else if (phase === 'answering') {
                const peerDeck = Array.isArray(st.decks?.[peerRole]) ? st.decks[peerRole] : [];
                const activeQ = nextUnansweredIdx !== undefined ? peerDeck[nextUnansweredIdx] : null;
                stageEl.innerHTML = `
                    ${buildStatusBarHtml()}
                    <div class="pchat-pq-wrap">
                        ${activeQ ? `
                            <div class="pchat-tod-card is-3d-flip">
                                <span class="pchat-tod-kind">Pregunta ${nextUnansweredIdx + 1} de 5 hecha por tu pareja</span>
                                <p class="pchat-tod-text" id="pchat-pq-active-q"></p>
                            </div>
                            <form id="pchat-pq-answer-form" class="pchat-riddle-guess-form">
                                <input type="text" id="pchat-pq-answer-input" maxlength="120" placeholder="Escribe tu respuesta..." autocomplete="off" required>
                                <button type="submit">Responder</button>
                            </form>
                        ` : '<p class="pchat-tod-peer-state">✅ Ya respondiste las 5 preguntas. Esperando que tu pareja termine...</p>'}
                        <div class="pchat-pq-review-list" id="pchat-pq-review-list"></div>
                    </div>
                `;
                const qTextEl = stageEl.querySelector('#pchat-pq-active-q');
                if (qTextEl && activeQ) qTextEl.textContent = activeQ.q || '';

                stageEl.querySelector('#pchat-pq-answer-form')?.addEventListener('submit', (e) => {
                    e.preventDefault();
                    const val = (stageEl.querySelector('#pchat-pq-answer-input')?.value || '').trim();
                    if (val && nextUnansweredIdx !== undefined) {
                        sendAction('submit_answer', { index: nextUnansweredIdx, attempt: val });
                    }
                });
            } else {
                stageEl.innerHTML = `
                    ${buildStatusBarHtml()}
                    <div class="pchat-pq-wrap">
                        <div class="pchat-mem-scores" id="pchat-pq-final-scores"></div>
                        <div class="pchat-pq-review-list" id="pchat-pq-review-list"></div>
                    </div>
                `;
            }
        }

        updateStatusBarUI('personal_quiz');
        if (phase === 'writing') {
            const peerBadge = stageEl.querySelector('#pchat-pq-peer-badge');
            if (peerBadge && myDeckCount < 5) {
                peerBadge.textContent = peerReady
                    ? '✅ Tu pareja ya terminó sus 5 preguntas. ¡Faltan las tuyas!'
                    : 'Escribe en secreto tus 5 preguntas y su respuesta exacta para evaluar a tu pareja:';
            }
            return;
        }

        const reviewEl = stageEl.querySelector('#pchat-pq-review-list');
        const peerDeck = Array.isArray(st.decks?.[peerRole]) ? st.decks[peerRole] : [];
        const myDeck = Array.isArray(st.decks?.[myRole]) ? st.decks[myRole] : [];
        const peerAnswers = Array.isArray(st.answers?.[peerRole]) ? st.answers[peerRole] : [];

        if (phase === 'finished') {
            const fScores = stageEl.querySelector('#pchat-pq-final-scores');
            if (fScores) {
                const admOk = (st.answers?.admin || []).filter((x) => x?.correct).length;
                const gstOk = (st.answers?.guest || []).filter((x) => x?.correct).length;
                fScores.innerHTML = `<span>🌹 Admin: <strong>${admOk}/5 ✔</strong></span><span>👑 Invitado: <strong>${gstOk}/5 ✔</strong></span>`;
            }
        }

        if (reviewEl) {
            reviewEl.innerHTML = '';
            // Mostrar mis respuestas ya enviadas
            myAnswers.forEach((ans, idx) => {
                if (!ans) return;
                const q = peerDeck[idx] || {};
                const card = document.createElement('div');
                card.className = `pchat-pq-ans-card ${ans.correct ? 'is-ok' : 'is-bad'}`;
                const title = document.createElement('strong');
                title.textContent = `Tú #${idx + 1}: ${q.q || ''}`;
                const detail = document.createElement('small');
                detail.textContent = `${ans.correct ? '✔' : '✖'} Tu respuesta: «${ans.attempt}» · Esperada: «${q.a || ''}»`;
                card.append(title, detail);
                reviewEl.appendChild(card);
            });

            // Mostrar respuestas de tu pareja a TUS preguntas (con opción de validar si hubo sinónimo/error leve)
            peerAnswers.forEach((ans, idx) => {
                if (!ans) return;
                const q = myDeck[idx] || {};
                const card = document.createElement('div');
                card.className = `pchat-pq-ans-card ${ans.correct ? 'is-ok' : 'is-bad'}`;
                const title = document.createElement('strong');
                title.textContent = `Pareja #${idx + 1}: ${q.q || ''}`;
                const detail = document.createElement('small');
                detail.textContent = `${ans.correct ? '✔' : '✖'} Respondió: «${ans.attempt}» (tú pusiste: «${q.a || ''}»)`;
                card.append(title, detail);
                if (!ans.correct && phase === 'answering') {
                    const okBtn = document.createElement('button');
                    okBtn.type = 'button';
                    okBtn.className = 'pchat-mp-row-btn';
                    okBtn.textContent = '✅ Dar por buena';
                    okBtn.addEventListener('click', () => sendAction('override_correct', { index: idx }));
                    card.appendChild(okBtn);
                }
                reviewEl.appendChild(card);
            });
        }
    }

    // ── 8. MEMORIA ROMÁNTICA 3D (CARTAS 3D GIRATORIAS EN MESA) ─────────────────
    function renderMemory() {
        destroyActiveCanvasRenderer();
        mountedStageType = 'memory';
        const st = currentGame.state || {};
        const myRole = getMyRole?.() || 'admin';
        const myTurn = currentGame.status === 'active' && currentGame.turn_role === myRole;
        const cards = Array.isArray(st.cards) ? st.cards : Array(16).fill(null);
        const matchedSet = new Set((st.matched || []).map(Number));
        const flippedSet = new Set((st.flipped || []).map(Number));

        const lastRev = st.last_reveal;
        if (lastRev && lastRev.seq && Number(lastRev.seq) !== memPreviewSeq && !lastRev.match) {
            memPreviewSeq = Number(lastRev.seq);
            memPreviewData = {
                a: Number(lastRev.indices?.[0]),
                b: Number(lastRev.indices?.[1]),
                icons: lastRev.icons || [],
            };
            if (memPreviewTimer) clearTimeout(memPreviewTimer);
            memPreviewTimer = setTimeout(() => {
                memPreviewTimer = null;
                memPreviewData = null;
                if (mountedStageType === 'memory') renderMemory();
            }, 1150);
        }

        const admPairs = Number(st.pairs?.admin || 0);
        const gstPairs = Number(st.pairs?.guest || 0);

        stageEl.innerHTML = `
            ${buildStatusBarHtml()}
            <div class="pchat-mem-wrap">
                <div class="pchat-mem-scores">
                    <span>🌹 Admin: <strong>${admPairs} pares</strong></span>
                    <span>👑 Invitado: <strong>${gstPairs} pares</strong></span>
                </div>
                <div class="pchat-mem-grid" id="pchat-mem-grid"></div>
            </div>
        `;
        updateStatusBarUI('memory');

        const grid = stageEl.querySelector('#pchat-mem-grid');
        cards.forEach((icon, idx) => {
            const isMatched = matchedSet.has(idx);
            const isFlipped = flippedSet.has(idx);
            const isTempA = memPreviewData && memPreviewData.a === idx;
            const isTempB = memPreviewData && memPreviewData.b === idx;
            const showFront = isMatched || isFlipped || isTempA || isTempB;
            const faceIcon = isTempA
                ? memPreviewData.icons?.[0]
                : (isTempB ? memPreviewData.icons?.[1] : icon);

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `pchat-mem-card${showFront ? ' is-flipped' : ''}${isMatched ? ' is-matched' : ''}`;
            btn.innerHTML = `
                <span class="pchat-mem-face pchat-mem-back">✨</span>
                <span class="pchat-mem-face pchat-mem-front">${faceIcon || ''}</span>
            `;
            btn.disabled = !myTurn || isMatched || isFlipped || Boolean(memPreviewData);
            if (!btn.disabled) {
                btn.addEventListener('click', () => {
                    sfx.play('card');
                    sendAction('flip', { index: idx });
                });
            }
            grid.appendChild(btn);
        });
    }

    // ── 9. DUELO DE PENALES 3D (ARCO, PORTERO Y BALÓN CON CURVA REAL) ─────────
    function renderPenalties() {
        const st = currentGame.state || {};
        const myRole = getMyRole?.() || 'admin';
        const isActive = currentGame.status === 'active';
        const kicker = st.kicker_role || 'admin';
        const isKicker = myRole === kicker;
        const myPending = isKicker ? st.pending_kick : st.pending_dive;
        const peerPending = isKicker ? st.pending_dive : st.pending_kick;

        const ZONE_LABELS = [
            '↖️ Arr. Izq', '⬆️ Centro Arr.', '↗️ Arr. Der',
            '↙️ Aba. Izq', '⬇️ Centro Aba.', '↘️ Aba. Der',
        ];

        const selectZone = (zone) => {
            if (!isActive) return;
            sfx.play(isKicker ? 'move' : 'card');
            sendAction(isKicker ? 'kick' : 'dive', { zone });
        };

        if (mountedStageType !== 'penalties') {
            destroyActiveCanvasRenderer();
            mountedStageType = 'penalties';
            const myGen = ++sceneMountGen;

            stageEl.innerHTML = `
                ${buildStatusBarHtml()}
                <div class="pchat-pen-wrap">
                    <div class="pchat-pen-scoreboard" id="pchat-pen-scoreboard"></div>
                    <div class="pchat-3d-stage-wrap is-stadium">
                        <canvas id="pchat-pen-canvas" class="pchat-3d-canvas" width="400" height="290"></canvas>
                    </div>
                    <p class="pchat-pen-role-note" id="pchat-pen-role-note"></p>
                    <div class="pchat-pen-zones" id="pchat-pen-zones"></div>
                </div>
            `;

            import('./private-chat-games-scenes-3d.js')
                .then(({ createPenalty3DSceneRenderer }) => {
                    if (myGen !== sceneMountGen || mountedStageType !== 'penalties') return null;
                    const canvas = stageEl.querySelector('#pchat-pen-canvas');
                    if (!canvas) return null;
                    return createPenalty3DSceneRenderer(canvas, {
                        onZoneSelect: selectZone,
                    });
                })
                .then((r3d) => {
                    if (!r3d) return;
                    if (myGen !== sceneMountGen || mountedStageType !== 'penalties') {
                        r3d.destroy?.();
                        return;
                    }
                    activeCanvasRenderer = r3d;
                    activeCanvasRenderer.update(currentGame?.state || {}, getMyRole?.() || 'admin', currentGame?.status === 'active');
                });
        }

        updateStatusBarUI('penalties');
        activeCanvasRenderer?.update?.(st, myRole, isActive);

        const sbEl = stageEl.querySelector('#pchat-pen-scoreboard');
        if (sbEl) {
            const admG = Number(st.goals?.admin || 0);
            const gstG = Number(st.goals?.guest || 0);
            sbEl.innerHTML = `<span>🌹 ${admG} — ${gstG} 👑</span><span>Tiro #${st.round || 1} (Tanda de ${st.max_kicks || 3})</span>`;
        }

        const noteEl = stageEl.querySelector('#pchat-pen-role-note');
        if (noteEl) {
            if (!isActive) {
                noteEl.textContent = '🏁 Tanda de penales finalizada';
            } else if (myPending !== null) {
                noteEl.textContent = peerPending === '__LOCKED__'
                    ? '⚡ ¡Ambos eligieron! Procesando tiro...'
                    : `🔒 Elegiste tu zona (${ZONE_LABELS[myPending]}). Esperando a tu pareja...`;
            } else {
                noteEl.textContent = isKicker
                    ? '⚽ Eres PATEADOR: elige en secreto a dónde tirar'
                    : '🧤 Eres PORTERO: elige en secreto hacia dónde lanzarte';
            }
        }

        const zonesEl = stageEl.querySelector('#pchat-pen-zones');
        if (zonesEl) {
            zonesEl.innerHTML = '';
            ZONE_LABELS.forEach((lbl, idx) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = `pchat-pen-zone-btn${myPending === idx ? ' is-selected' : ''}`;
                btn.textContent = lbl;
                btn.disabled = !isActive;
                btn.addEventListener('click', () => selectZone(idx));
                zonesEl.appendChild(btn);
            });
        }
    }

    // ── 12. PASIÓN & SEDUCCIÓN 18+ (POSICIONES, PALABRAS, CARICIAS, RULETA) ──
    function renderIntimatePassion() {
        const st = currentGame.state || {};
        const myRole = getMyRole?.() || 'admin';
        const peerRole = myRole === 'admin' ? 'guest' : 'admin';
        const category = st.category || 'mix';
        const level = st.level || 'medium';
        const card = st.card || {};
        const isQuestion = card.cat === 'questions';
        const revealed = Boolean(st.revealed);
        const myAns = st.answers?.[myRole];
        const peerAns = st.answers?.[peerRole];
        const cardNum = Number(st.card_num || 1);
        const timerSec = Number(card.timer || 0);
        const nextSubKey = `${cardNum}:${category}:${level}:${revealed ? 1 : 0}:${st.roulette?.seq || 0}`;

        const CATEGORIES = [
            { id: 'mix', label: '🎲 Mixto' },
            { id: 'questions', label: '🔥 Preguntas' },
            { id: 'positions', label: '💃 Posiciones' },
            { id: 'seduction', label: '💋 Seducción' },
            { id: 'caresses', label: '🤲 Caricias' },
        ];
        const LEVELS = [
            { id: 'soft', label: '🌸 Suave' },
            { id: 'medium', label: '🔥 Pasional' },
            { id: 'intense', label: '❤️‍🔥 Intenso 18+' },
            { id: 'all', label: '✨ Todos' },
        ];
        const lvlLabel = { soft: '🌸 Suave', medium: '🔥 Pasional', intense: '❤️‍🔥 Intenso' }[card.level] || '🔥 Pasional';

        if (mountedStageType !== 'intimate_passion' || passionSubKey !== nextSubKey) {
            if (passionCountdownTimer) {
                clearInterval(passionCountdownTimer);
                passionCountdownTimer = null;
            }
            mountedStageType = 'intimate_passion';
            passionSubKey = nextSubKey;

            stageEl.innerHTML = `
                ${buildStatusBarHtml()}
                <div class="pchat-passion-wrap">
                    <div class="pchat-passion-filter-row" role="group" aria-label="Categorías">
                        ${CATEGORIES.map((c) => `
                            <button type="button" class="pchat-passion-pill${category === c.id ? ' is-active' : ''}" data-passion-cat="${c.id}">${c.label}</button>
                        `).join('')}
                    </div>
                    <div class="pchat-passion-filter-row" role="group" aria-label="Intensidad">
                        ${LEVELS.map((lv) => `
                            <button type="button" class="pchat-passion-pill${level === lv.id ? ' is-active' : ''}" data-passion-lvl="${lv.id}">${lv.label}</button>
                        `).join('')}
                    </div>

                    <div class="pchat-passion-scene">
                        <div class="pchat-passion-card" id="pchat-passion-card">
                            <div class="pchat-passion-card-top">
                                <span class="pchat-passion-kind">${card.kind || 'Carta 18+'} · #${cardNum}</span>
                                <span class="pchat-passion-lvl">${lvlLabel}</span>
                            </div>
                            <p class="pchat-passion-text" id="pchat-passion-text"></p>
                            ${(!isQuestion && timerSec > 0) ? `
                                <div class="pchat-passion-timer-row">
                                    <span class="pchat-passion-timer-badge" id="pchat-passion-timer-val">⏱ ${timerSec}s</span>
                                    <button type="button" class="pchat-mp-row-btn" id="pchat-passion-timer-start">▶ Iniciar reloj</button>
                                </div>
                            ` : ''}
                        </div>
                    </div>

                    ${isQuestion ? (!revealed ? `
                        <form id="pchat-passion-ans-form" class="pchat-tod-form">
                            <textarea id="pchat-passion-ans-input" rows="2" maxlength="300" placeholder="Confiesa en secreto (solo se revela cuando ambos respondan)..."></textarea>
                            <div class="pchat-tod-form-btns">
                                <button type="submit" class="pchat-tod-send-btn">${myAns ? '✏️ Actualizar secreto' : '💋 Enviar en secreto'}</button>
                            </div>
                        </form>
                        <p class="pchat-tod-peer-state" id="pchat-passion-peer-state"></p>
                    ` : `
                        <div class="pchat-tod-reveal-grid">
                            <div class="pchat-tod-ans-box is-admin"><strong>🌹 Admin</strong><p id="pchat-passion-a-adm"></p></div>
                            <div class="pchat-tod-ans-box is-guest"><strong>👑 Invitado</strong><p id="pchat-passion-a-gst"></p></div>
                        </div>
                    `) : ''}

                    <div class="pchat-song-actions-row">
                        ${!isQuestion ? '<button type="button" class="pchat-tod-done-btn" id="pchat-passion-done-btn">✅ ¡Cumplido! (+1)</button>' : ''}
                        <button type="button" class="pchat-gc-play-btn" id="pchat-passion-roulette-btn">🎲 Ruleta del Deseo</button>
                        <button type="button" class="pchat-mp-row-btn" id="pchat-passion-skip-btn">🤍 Cambiar carta</button>
                        ${isQuestion ? '<button type="button" class="pchat-mp-row-btn" id="pchat-passion-next-btn">🔥 Siguiente</button>' : ''}
                    </div>
                    <p class="pchat-passion-consent-note">🔒 Privado 18+ entre ustedes · Siempre pueden cambiar una carta para sentirse 100% cómodos</p>
                </div>
            `;

            stageEl.querySelector('#pchat-passion-text').textContent = card.text || '';
            const pCardEl = stageEl.querySelector('#pchat-passion-card');
            if (pCardEl) {
                gsap.fromTo(
                    pCardEl,
                    { rotationY: st.roulette ? -180 : -75, scale: 0.9 },
                    { rotationY: 0, scale: 1, duration: 0.5, ease: 'back.out(1.4)' }
                );
            }

            if (isQuestion && !revealed) {
                const inp = stageEl.querySelector('#pchat-passion-ans-input');
                if (inp && myAns) inp.value = myAns;
                stageEl.querySelector('#pchat-passion-ans-form')?.addEventListener('submit', (e) => {
                    e.preventDefault();
                    const txt = (inp?.value || '').trim();
                    if (txt) {
                        sfx.play('card');
                        sendAction('answer', { text: txt });
                    }
                });
            }

            if (isQuestion && revealed) {
                stageEl.querySelector('#pchat-passion-a-adm').textContent = st.answers?.admin || '';
                stageEl.querySelector('#pchat-passion-a-gst').textContent = st.answers?.guest || '';
            }

            stageEl.querySelectorAll('[data-passion-cat]').forEach((b) => {
                b.addEventListener('click', () => {
                    sfx.play('card');
                    sendAction('set_filter', { category: b.dataset.passionCat, level });
                });
            });
            stageEl.querySelectorAll('[data-passion-lvl]').forEach((b) => {
                b.addEventListener('click', () => {
                    sfx.play('card');
                    sendAction('set_filter', { category, level: b.dataset.passionLvl });
                });
            });

            stageEl.querySelector('#pchat-passion-done-btn')?.addEventListener('click', () => {
                sfx.play('win');
                sendAction('complete', { category, level });
            });
            stageEl.querySelector('#pchat-passion-roulette-btn')?.addEventListener('click', () => {
                sfx.play('dice');
                sendAction('spin_roulette', { category, level });
            });
            stageEl.querySelector('#pchat-passion-skip-btn')?.addEventListener('click', () => {
                sfx.play('move');
                sendAction('skip', { category, level });
            });
            stageEl.querySelector('#pchat-passion-next-btn')?.addEventListener('click', () => {
                sfx.play('card');
                sendAction('next_card', { category, level });
            });

            const timerStartBtn = stageEl.querySelector('#pchat-passion-timer-start');
            const timerValEl = stageEl.querySelector('#pchat-passion-timer-val');
            if (timerStartBtn && timerValEl && timerSec > 0) {
                timerStartBtn.addEventListener('click', () => {
                    if (passionCountdownTimer) clearInterval(passionCountdownTimer);
                    let rem = timerSec;
                    timerStartBtn.disabled = true;
                    timerStartBtn.textContent = '⏳ En curso...';
                    passionCountdownTimer = setInterval(() => {
                        rem -= 1;
                        if (rem <= 0) {
                            clearInterval(passionCountdownTimer);
                            passionCountdownTimer = null;
                            timerValEl.textContent = '✨ ¡Tiempo!';
                            timerStartBtn.disabled = false;
                            timerStartBtn.textContent = '🔄 Reiniciar';
                            sfx.play('hit');
                        } else {
                            timerValEl.textContent = `⏱ ${rem}s`;
                        }
                    }, 1000);
                });
            }
        }

        updateStatusBarUI('intimate_passion');
        if (isQuestion && !revealed) {
            const peerEl = stageEl.querySelector('#pchat-passion-peer-state');
            if (peerEl) {
                peerEl.textContent = peerAns === '__SUBMITTED__'
                    ? '🔥 Tu pareja ya confesó su respuesta. ¡Faltas tú para revelar!'
                    : '⏳ Tu pareja está pensando o escribiendo...';
            }
        }
    }

    // ── EVENTOS UI DE LOBBY, MODAL Y REACCIONES ──────────────────────────────
    moreGamesBtn?.addEventListener('click', openGamesModal);
    miniOpenBtn?.addEventListener('click', openGamesModal);
    miniOpen2Btn?.addEventListener('click', openGamesModal);
    miniStopBtn?.addEventListener('click', stopGame);
    minimizeBtn?.addEventListener('click', closeGamesModal);
    closeBtn?.addEventListener('click', closeGamesModal);
    stopBtn?.addEventListener('click', stopGame);
    backLobbyBtn?.addEventListener('click', () => {
        destroyActiveCanvasRenderer();
        if (lobbyEl && stageEl) {
            lobbyEl.hidden = false;
            stageEl.hidden = true;
            if (backLobbyBtn) backLobbyBtn.hidden = true;
        }
    });

    modal?.addEventListener('cancel', (e) => {
        e.preventDefault();
        closeGamesModal();
    });

    document.querySelectorAll('[data-game-opt]').forEach((pill) => {
        pill.addEventListener('click', () => {
            const gType = pill.dataset.gameOpt;
            const sub = pill.dataset.submode;
            selectedSubmodes[gType] = sub;
            document.querySelectorAll(`[data-game-opt="${gType}"]`).forEach((x) => {
                x.classList.toggle('is-active', x === pill);
            });
            if (gType === 'riddle' && riddleCustomBox) {
                riddleCustomBox.hidden = sub !== 'custom';
            }
        });
    });

    document.querySelectorAll('[data-start-game]').forEach((btn) => {
        btn.addEventListener('click', () => startGame(btn.dataset.startGame));
    });

    document.querySelectorAll('[data-game-react]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            sfx.play('move');
            try {
                const res = await fetch('/private-chat/games/reaction', {
                    method: 'POST',
                    headers: headersJson(),
                    body: JSON.stringify({ emoji: btn.dataset.gameReact }),
                });
                if (res.ok) {
                    const data = await res.json();
                    if (data.game) applyGameState(data.game);
                }
            } catch (_) {}
        });
    });

    return {
        applyGameState,
        openGamesModal,
        closeGamesModal,
        triggerGameSync: () => {
            if (modal?.open) fetchDeltaGameState();
        },
        isGameModalOpen: () => Boolean(modal?.open),
        cleanupOnClose: closeGamesModal,
    };
}
