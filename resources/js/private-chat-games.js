// ═══════════════════════════════════════════════════════════════════════════
//  SALÓN DE 6 JUEGOS EN LÍNEA 1-A-1 EN PAREJA DENTRO DEL CHAT PRIVADO
//  1. Ludo Romántico  2. Laberinto (Carrera & Niebla)  3. Adivinanzas & Ahorcado
//  4. Conecta 4 & Gato Infinito  5. Dibuja y Adivina  6. Verdad o Reto / Preguntas
// ═══════════════════════════════════════════════════════════════════════════

const LUDO_PATH = [
    [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
    [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6], [0, 7],
    [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
    [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14], [7, 14],
    [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
    [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8], [14, 7],
    [14, 6], [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
    [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0], [7, 0], [6, 0],
];
const LUDO_HOME_LANES = {
    admin: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
    guest: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
};
const LUDO_BASE_SLOTS = {
    admin: [[1, 1], [1, 4], [4, 1], [4, 4]],
    guest: [[10, 10], [10, 13], [13, 10], [13, 13]],
};
const LUDO_SAFE_SQUARES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
const SPANISH_ALPHA = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'.split('');

export function createPrivateChatGamesController({ getCsrf, getMyRole, setFeedback, onRefreshChat }) {
    const headerBtn = document.getElementById('pchat-games-btn');
    const moreMenuBtn = document.getElementById('pchat-more-games-btn');
    const modal = document.getElementById('pchat-games-modal');
    const scoreboardEl = document.getElementById('pchat-games-scoreboard');
    const turnPillEl = document.getElementById('pchat-games-turn-pill');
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

    const selectedSubmodes = {
        maze: 'race',
        riddle: 'bank',
        connect4: 'classic',
        truth_or_dare: 'romantic',
    };

    let currentGame = { status: 'idle', game_type: null, version: 0, scores: { admin: 0, guest: 0 } };
    let lastRenderedVersion = -1;
    let lastReactionTs = 0;
    let fastPollTimer = null;
    let isActionBusy = false;
    let drawBrushColor = '#be185d';
    let drawBrushWidth = 4;

    function headersJson() {
        return {
            'Content-Type': 'application/json',
            'X-CSRF-TOKEN': getCsrf(),
            'Accept': 'application/json',
        };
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
        syncFastGamePolling();
    }

    function closeGamesModal() {
        if (!modal) return;
        stopFastGamePolling();
        if (typeof modal.close === 'function' && modal.open) {
            try { modal.close(); } catch (_) {}
        }
        modal.removeAttribute('open');
        modal.hidden = true;
    }

    function syncFastGamePolling() {
        stopFastGamePolling();
        const isLiveInteractive = modal?.open && currentGame?.status === 'active'
            && ['maze', 'draw', 'ludo'].includes(currentGame.game_type);
        if (!isLiveInteractive) return;
        fastPollTimer = setInterval(async () => {
            if (!modal?.open || currentGame?.status !== 'active') {
                stopFastGamePolling();
                return;
            }
            try {
                const res = await fetch('/private-chat/games/state', { headers: { 'Accept': 'application/json' } });
                if (res.ok) {
                    const data = await res.json();
                    if (data.game) applyGameState(data.game);
                }
            } catch (_) {}
        }, 900);
    }

    function stopFastGamePolling() {
        if (fastPollTimer) {
            clearInterval(fastPollTimer);
            fastPollTimer = null;
        }
    }

    function gameDisplayName(type) {
        return {
            ludo: '🎲 Ludo Romántico',
            maze: '🌀 Laberinto en Vivo',
            riddle: '🧩 Adivinanzas & Ahorcado',
            connect4: currentGame?.state?.submode === 'infinite_ttt' ? '❌ Gato Infinito' : '🔴 Conecta 4',
            draw: '🎨 Dibuja y Adivina',
            truth_or_dare: '💌 Preguntas en Pareja',
        }[type] || '🎮 Juegos en Pareja';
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

        if (headerBtn) {
            headerBtn.classList.toggle('is-playing', Boolean(isActive));
        }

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

        // Mostrar reacción flotante si llegó una nueva
        const react = currentGame?.state?.last_reaction;
        if (react && react.ts && react.ts > lastReactionTs && reactionToastEl) {
            lastReactionTs = react.ts;
            reactionToastEl.textContent = `${react.emoji} ${react.sender_name || ''}`;
            reactionToastEl.hidden = false;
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
        currentGame = gameData;
        syncChromeAndMiniBar();

        if (modal?.open) {
            if (forceRender || typeChanged || incomingVer !== lastRenderedVersion) {
                lastRenderedVersion = incomingVer;
                renderCurrentView();
            }
            if (currentGame.status === 'active' && ['maze', 'draw', 'ludo'].includes(currentGame.game_type)) {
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
            default:
                lobbyEl.hidden = false;
                stageEl.hidden = true;
        }
    }

    function buildStatusBarHtml() {
        const myRole = getMyRole?.() || 'admin';
        const isWin = currentGame.status === 'finished';
        let banner = currentGame.last_action_label || '';
        if (isWin && currentGame.winner_role && currentGame.winner_role !== 'draw') {
            banner = currentGame.winner_role === myRole ? `🏆 ¡Ganaste! ${banner}` : `🌹 ${banner}`;
        }
        return `
            <div class="pchat-gs-status-row">
                <span class="pchat-gs-log"></span>
                ${isWin ? `<button type="button" class="pchat-gs-replay-btn" id="pchat-gs-replay-btn">🔄 Jugar otra vez</button>` : ''}
            </div>
        `;
    }

    function wireReplayBtn(defaultType) {
        stageEl.querySelector('.pchat-gs-log').textContent = currentGame.last_action_label || '';
        stageEl.querySelector('#pchat-gs-replay-btn')?.addEventListener('click', () => startGame(defaultType));
    }

    // ── 1. LUDO ROMÁNTICO RENDERER ───────────────────────────────────────────
    function tokenCoord(role, pos, idx) {
        if (pos === -1) return LUDO_BASE_SLOTS[role][idx];
        if (pos === 56) return [7, 7];
        if (pos >= 51) return LUDO_HOME_LANES[role][pos - 51] || [7, 7];
        const offset = role === 'admin' ? 0 : 26;
        return LUDO_PATH[(offset + pos) % 52];
    }

    function renderLudo() {
        const st = currentGame.state || {};
        const myRole = getMyRole?.() || 'admin';
        const myTurn = currentGame.status === 'active' && currentGame.turn_role === myRole;
        const dice = st.dice;
        const lastDice = st.last_dice;
        const legalSet = new Set(Array.isArray(st.legal_tokens) ? st.legal_tokens.map(Number) : []);

        stageEl.innerHTML = `
            ${buildStatusBarHtml()}
            <div class="pchat-ludo-wrap">
                <div class="pchat-ludo-board" id="pchat-ludo-board"></div>
                <div class="pchat-ludo-dock">
                    <div class="pchat-ludo-legend">
                        <span class="is-admin">🌹 Admin (Tú: ${myRole === 'admin' ? 'Sí' : 'No'})</span>
                        <span class="is-guest">👑 Invitado (Tú: ${myRole === 'guest' ? 'Sí' : 'No'})</span>
                    </div>
                    <button type="button" class="pchat-ludo-dice-btn" id="pchat-ludo-roll-btn" ${myTurn && dice === null ? '' : 'disabled'}>
                        <span class="pchat-ludo-dice-face">${dice ?? lastDice ?? '🎲'}</span>
                        <small>${myTurn ? (dice === null ? 'Toca para lanzar dado' : `Sacaste ${dice}: toca ficha brillante`) : 'Esperando jugada'}</small>
                    </button>
                </div>
            </div>
        `;
        wireReplayBtn('ludo');

        const board = stageEl.querySelector('#pchat-ludo-board');
        const cellMap = new Map();

        for (let r = 0; r < 15; r++) {
            for (let c = 0; c < 15; c++) {
                const cell = document.createElement('div');
                cell.className = 'pchat-ludo-cell';

                if (r < 6 && c < 6) cell.classList.add('is-base-admin');
                else if (r > 8 && c > 8) cell.classList.add('is-base-guest');
                else if (r < 6 && c > 8) cell.classList.add('is-base-deco-1');
                else if (r > 8 && c < 6) cell.classList.add('is-base-deco-2');
                else if (r >= 6 && r <= 8 && c >= 6 && c <= 8) {
                    cell.classList.add('is-center-goal');
                    if (r === 7 && c === 7) cell.textContent = '🏆';
                } else if (r === 7 && c >= 1 && c <= 5) cell.classList.add('is-lane-admin');
                else if (r === 7 && c >= 9 && c <= 13) cell.classList.add('is-lane-guest');
                else {
                    cell.classList.add('is-track');
                    const pathIdx = LUDO_PATH.findIndex(([pr, pc]) => pr === r && pc === c);
                    if (pathIdx === 0) cell.classList.add('is-start-admin');
                    if (pathIdx === 26) cell.classList.add('is-start-guest');
                    if (LUDO_SAFE_SQUARES.has(pathIdx)) {
                        cell.classList.add('is-safe-sq');
                        cell.textContent = '★';
                    }
                }
                cellMap.set(`${r},${c}`, cell);
                board.appendChild(cell);
            }
        }

        ['admin', 'guest'].forEach((role) => {
            const tokens = st.tokens?.[role] || [-1, -1, -1, -1];
            tokens.forEach((pos, idx) => {
                const [tr, tc] = tokenCoord(role, Number(pos), idx);
                const hostCell = cellMap.get(`${tr},${tc}`);
                if (!hostCell) return;
                const canClick = myTurn && role === myRole && dice !== null && legalSet.has(idx);
                const tok = document.createElement('button');
                tok.type = 'button';
                tok.className = `pchat-ludo-token is-${role}${canClick ? ' is-movable' : ''}`;
                tok.textContent = role === 'admin' ? '🌹' : '👑';
                tok.title = canClick ? `Mover ficha #${idx + 1}` : `Ficha #${idx + 1}`;
                if (canClick) {
                    tok.addEventListener('click', () => sendAction('move_token', { token_index: idx }));
                } else {
                    tok.disabled = true;
                }
                hostCell.appendChild(tok);
            });
        });

        stageEl.querySelector('#pchat-ludo-roll-btn')?.addEventListener('click', () => sendAction('roll'));
    }

    // ── 2. LABERINTO EN VIVO RENDERER ────────────────────────────────────────
    function renderMaze() {
        const st = currentGame.state || {};
        const myRole = getMyRole?.() || 'admin';
        const peerRole = myRole === 'admin' ? 'guest' : 'admin';
        const grid = st.grid || [];
        const size = Number(st.size || grid.length || 15);
        const myPos = st.positions?.[myRole] || [1, 1];
        const peerPos = st.positions?.[peerRole] || [13, 13];
        const goal = st.goal || [7, 7];
        const isFog = st.submode === 'fog';

        stageEl.innerHTML = `
            ${buildStatusBarHtml()}
            <div class="pchat-maze-wrap">
                <div class="pchat-maze-meta">
                    <span>${isFog ? '🔦 Modo Niebla (Linterna)' : '🏁 Modo Carrera en Vivo'}</span>
                    <span>Tus pasos: <strong>${st.steps?.[myRole] || 0}</strong></span>
                </div>
                <div class="pchat-maze-grid" id="pchat-maze-grid" style="--maze-size:${size}"></div>
                <div class="pchat-maze-dpad" aria-label="Controles del laberinto">
                    <button type="button" class="pchat-dpad-btn is-up" data-maze-dir="up">⬆️</button>
                    <div class="pchat-dpad-mid">
                        <button type="button" class="pchat-dpad-btn" data-maze-dir="left">⬅️</button>
                        <span class="pchat-dpad-center">${myRole === 'admin' ? '🌹' : '👑'}</span>
                        <button type="button" class="pchat-dpad-btn" data-maze-dir="right">➡️</button>
                    </div>
                    <button type="button" class="pchat-dpad-btn is-down" data-maze-dir="down">⬇️</button>
                </div>
            </div>
        `;
        wireReplayBtn('maze');

        const mazeEl = stageEl.querySelector('#pchat-maze-grid');
        for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) {
                const cell = document.createElement('div');
                const isWall = Number(grid[r]?.[c] ?? 1) === 1;
                const dist = Math.hypot(r - myPos[0], c - myPos[1]);
                const inLight = !isFog || dist <= 2.4 || (r === goal[0] && c === goal[1]);

                cell.className = `pchat-maze-cell ${isWall ? 'is-wall' : 'is-path'}${inLight ? '' : ' is-fogged'}`;
                const isMe = r === myPos[0] && c === myPos[1];
                const isPeer = r === peerPos[0] && c === peerPos[1];
                const isGoal = r === goal[0] && c === goal[1];

                if (isMe) {
                    cell.classList.add('has-me');
                    cell.textContent = myRole === 'admin' ? '🌹' : '👑';
                } else if (isPeer && inLight) {
                    cell.classList.add('has-peer');
                    cell.textContent = peerRole === 'admin' ? '🌹' : '👑';
                } else if (isGoal) {
                    cell.classList.add('is-goal');
                    cell.textContent = '💘';
                }
                mazeEl.appendChild(cell);
            }
        }

        stageEl.querySelectorAll('[data-maze-dir]').forEach((btn) => {
            btn.addEventListener('click', () => {
                if (currentGame.status === 'active') {
                    sendAction('move', { dir: btn.dataset.mazeDir }, { silentError: true });
                }
            });
        });

        let touchStart = null;
        mazeEl.addEventListener('touchstart', (e) => {
            if (e.touches[0]) touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }, { passive: true });
        mazeEl.addEventListener('touchend', (e) => {
            if (!touchStart || !e.changedTouches[0] || currentGame.status !== 'active') return;
            const dx = e.changedTouches[0].clientX - touchStart.x;
            const dy = e.changedTouches[0].clientY - touchStart.y;
            touchStart = null;
            if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
            const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
            sendAction('move', { dir }, { silentError: true });
        }, { passive: true });
    }

    window.addEventListener('keydown', (e) => {
        if (!modal?.open || currentGame?.status !== 'active' || currentGame.game_type !== 'maze') return;
        const map = { ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down', ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right' };
        const dir = map[e.key];
        if (dir) {
            e.preventDefault();
            sendAction('move', { dir }, { silentError: true });
        }
    });

    // ── 3. ADIVINANZAS & AHORCADO DÚO RENDERER ───────────────────────────────
    function renderRiddle() {
        const st = currentGame.state || {};
        const myRole = getMyRole?.() || 'admin';
        const isSetter = st.setter_role === myRole;
        const guessed = new Set(st.guessed_letters || []);
        const wrong = Number(st.wrong_count || 0);
        const maxWrong = Number(st.max_wrong || 6);
        const masked = Array.isArray(st.masked) ? st.masked : [];
        const isFinished = currentGame.status === 'finished';

        stageEl.innerHTML = `
            ${buildStatusBarHtml()}
            <div class="pchat-riddle-wrap">
                <div class="pchat-riddle-hearts" aria-label="Intentos restantes">
                    ${Array.from({ length: maxWrong }, (_, i) => i < (maxWrong - wrong) ? '❤️' : '🤍').join(' ')}
                    <small>(${maxWrong - wrong} intentos)</small>
                </div>
                <div class="pchat-riddle-hint-card">
                    <strong>💡 Pista:</strong>
                    <span id="pchat-riddle-hint-text"></span>
                </div>
                <div class="pchat-riddle-word" id="pchat-riddle-word"></div>
                ${isSetter && !isFinished ? '<p class="pchat-riddle-wait">🤫 Pusiste la palabra secreta. Espera a que tu pareja adivine.</p>' : ''}
                ${!isSetter && !isFinished ? `
                    <form id="pchat-riddle-guess-form" class="pchat-riddle-guess-form">
                        <input type="text" id="pchat-riddle-guess-input" maxlength="32" placeholder="¿Sabes la palabra? Escríbela aquí..." autocomplete="off">
                        <button type="submit">Responder</button>
                    </form>
                    <div class="pchat-riddle-kbd" id="pchat-riddle-kbd"></div>
                ` : ''}
            </div>
        `;
        wireReplayBtn('riddle');
        stageEl.querySelector('#pchat-riddle-hint-text').textContent = st.hint || '';

        const wordWrap = stageEl.querySelector('#pchat-riddle-word');
        masked.forEach((ch) => {
            const tile = document.createElement('span');
            tile.className = `pchat-riddle-tile${ch === ' ' ? ' is-space' : (ch !== '_' ? ' is-open' : '')}`;
            tile.textContent = ch === '_' ? '' : ch;
            wordWrap.appendChild(tile);
        });

        const kbd = stageEl.querySelector('#pchat-riddle-kbd');
        if (kbd) {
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
                    btn.addEventListener('click', () => sendAction('guess_letter', { letter }));
                }
                kbd.appendChild(btn);
            });
        }

        stageEl.querySelector('#pchat-riddle-guess-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const val = (stageEl.querySelector('#pchat-riddle-guess-input')?.value || '').trim();
            if (val) sendAction('guess_word', { attempt: val });
        });
    }

    // ── 4. CONECTA 4 & GATO INFINITO RENDERER ────────────────────────────────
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

            stageEl.innerHTML = `
                ${buildStatusBarHtml()}
                <div class="pchat-ttt-wrap">
                    <p class="pchat-ttt-note">Máximo 3 fichas por jugador: tu 4.ª ficha mueve la más antigua (nunca hay empate).</p>
                    <div class="pchat-ttt-grid" id="pchat-ttt-grid"></div>
                </div>
            `;
            wireReplayBtn('connect4');
            const grid = stageEl.querySelector('#pchat-ttt-grid');
            board.forEach((val, idx) => {
                const cell = document.createElement('button');
                cell.type = 'button';
                cell.className = `pchat-ttt-cell${val ? ` is-${val}` : ''}${idx === fadingCell ? ' is-fading' : ''}${winSet.has(idx) ? ' is-win' : ''}`;
                cell.textContent = val === 'admin' ? '🌹' : (val === 'guest' ? '👑' : '');
                if (myTurn && val === null) {
                    cell.addEventListener('click', () => sendAction('place', { cell: idx }));
                } else {
                    cell.disabled = true;
                }
                grid.appendChild(cell);
            });
            return;
        }

        const board = st.board || Array(42).fill(null);
        const winSet = new Set(Array.isArray(st.win_cells) ? st.win_cells : []);

        stageEl.innerHTML = `
            ${buildStatusBarHtml()}
            <div class="pchat-c4-wrap">
                <div class="pchat-c4-drop-row" id="pchat-c4-drop-row"></div>
                <div class="pchat-c4-board" id="pchat-c4-board"></div>
            </div>
        `;
        wireReplayBtn('connect4');

        const dropRow = stageEl.querySelector('#pchat-c4-drop-row');
        for (let c = 0; c < 7; c++) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'pchat-c4-col-btn';
            btn.textContent = '⬇';
            btn.disabled = !myTurn || board[c] !== null;
            btn.addEventListener('click', () => sendAction('drop', { col: c }));
            dropRow.appendChild(btn);
        }

        const gridEl = stageEl.querySelector('#pchat-c4-board');
        board.forEach((val, idx) => {
            const slot = document.createElement('div');
            slot.className = `pchat-c4-slot${val ? ` is-${val}` : ''}${winSet.has(idx) ? ' is-win' : ''}`;
            slot.textContent = val === 'admin' ? '🌹' : (val === 'guest' ? '👑' : '');
            if (myTurn && board[idx % 7] === null) {
                slot.style.cursor = 'pointer';
                slot.addEventListener('click', () => sendAction('drop', { col: idx % 7 }));
            }
            gridEl.appendChild(slot);
        });
    }

    // ── 5. DIBUJA Y ADIVINA RENDERER ─────────────────────────────────────────
    function renderDraw() {
        const st = currentGame.state || {};
        const myRole = getMyRole?.() || 'admin';
        const isDrawer = st.drawer_role === myRole;
        const isFinished = currentGame.status === 'finished';

        stageEl.innerHTML = `
            ${buildStatusBarHtml()}
            <div class="pchat-draw-wrap">
                <div class="pchat-draw-word-bar">
                    ${isDrawer || isFinished
                        ? `<span>🎨 Palabra: <strong id="pchat-draw-secret"></strong></span>`
                        : `<span>🤔 Adivina: <strong id="pchat-draw-masked"></strong> (${st.word_length || 0} letras)</span>`}
                </div>
                <canvas id="pchat-draw-canvas" class="pchat-draw-canvas" width="460" height="300"></canvas>
                ${isDrawer && !isFinished ? `
                    <div class="pchat-draw-tools">
                        <div class="pchat-draw-colors">
                            ${['#be185d', '#1f2937', '#2563eb', '#059669', '#d97706', '#dc2626'].map((c) => `
                                <button type="button" class="pchat-draw-swatch${drawBrushColor === c ? ' is-active' : ''}" data-brush-color="${c}" style="background:${c}"></button>
                            `).join('')}
                        </div>
                        <div class="pchat-draw-actions">
                            <button type="button" class="pchat-mp-row-btn" id="pchat-draw-hint-btn" title="Dar 1 letra de pista">💡 Pista</button>
                            <button type="button" class="pchat-mp-row-btn" id="pchat-draw-undo-btn" title="Deshacer último trazo">↩</button>
                            <button type="button" class="pchat-mp-row-btn" id="pchat-draw-clear-btn" title="Borrar todo">🗑</button>
                        </div>
                    </div>
                ` : ''}
                ${!isDrawer && !isFinished ? `
                    <form id="pchat-draw-guess-form" class="pchat-riddle-guess-form">
                        <input type="text" id="pchat-draw-guess-input" maxlength="32" placeholder="¿Qué está dibujando? Escribe aquí..." autocomplete="off">
                        <button type="submit">Adivinar</button>
                    </form>
                ` : ''}
                <div class="pchat-draw-wrong" id="pchat-draw-wrong"></div>
            </div>
        `;
        wireReplayBtn('draw');

        const secretEl = stageEl.querySelector('#pchat-draw-secret');
        if (secretEl) secretEl.textContent = st.secret_word || '';
        const maskedEl = stageEl.querySelector('#pchat-draw-masked');
        if (maskedEl) maskedEl.textContent = st.masked_word || '';

        const wrongEl = stageEl.querySelector('#pchat-draw-wrong');
        if (wrongEl && Array.isArray(st.wrong_guesses) && st.wrong_guesses.length > 0) {
            wrongEl.textContent = `Intentos previos: ${st.wrong_guesses.join(' · ')}`;
        }

        const canvas = stageEl.querySelector('#pchat-draw-canvas');
        const ctx = canvas?.getContext('2d');
        const drawStrokeOnCtx = (stroke) => {
            if (!ctx || !Array.isArray(stroke?.p) || stroke.p.length === 0) return;
            ctx.strokeStyle = stroke.c || '#be185d';
            ctx.lineWidth = Number(stroke.w || 4);
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            stroke.p.forEach(([nx, ny], i) => {
                const x = nx * canvas.width;
                const y = ny * canvas.height;
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            });
            if (stroke.p.length === 1) {
                const x = stroke.p[0][0] * canvas.width;
                const y = stroke.p[0][1] * canvas.height;
                ctx.lineTo(x + 0.1, y + 0.1);
            }
            ctx.stroke();
        };

        if (ctx) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            (st.strokes || []).forEach(drawStrokeOnCtx);
        }

        if (isDrawer && !isFinished && canvas && ctx) {
            let drawing = false;
            let pts = [];
            const normPt = (ev) => {
                const rect = canvas.getBoundingClientRect();
                const x = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
                const y = Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height));
                return [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000];
            };

            canvas.addEventListener('pointerdown', (e) => {
                e.preventDefault();
                canvas.setPointerCapture?.(e.pointerId);
                drawing = true;
                pts = [normPt(e)];
            });
            canvas.addEventListener('pointermove', (e) => {
                if (!drawing) return;
                const pt = normPt(e);
                const prev = pts[pts.length - 1];
                if (prev && Math.hypot(pt[0] - prev[0], pt[1] - prev[1]) < 0.006) return;
                pts.push(pt);
                if (pts.length >= 2) {
                    drawStrokeOnCtx({ c: drawBrushColor, w: drawBrushWidth, p: [pts[pts.length - 2], pt] });
                }
            });
            const finishStroke = () => {
                if (!drawing) return;
                drawing = false;
                if (pts.length > 0) {
                    sendAction('stroke', { color: drawBrushColor, width: drawBrushWidth, points: pts.slice(0, 120) }, { silentError: true });
                }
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
            stageEl.querySelector('#pchat-draw-hint-btn')?.addEventListener('click', () => sendAction('hint'));
            stageEl.querySelector('#pchat-draw-undo-btn')?.addEventListener('click', () => sendAction('undo'));
            stageEl.querySelector('#pchat-draw-clear-btn')?.addEventListener('click', () => sendAction('clear'));
        }

        stageEl.querySelector('#pchat-draw-guess-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const val = (stageEl.querySelector('#pchat-draw-guess-input')?.value || '').trim();
            if (val) sendAction('guess', { attempt: val });
        });
    }

    // ── 6. PREGUNTAS EN PAREJA / VERDAD O RETO RENDERER ──────────────────────
    function renderTruthOrDare() {
        const st = currentGame.state || {};
        const myRole = getMyRole?.() || 'admin';
        const peerRole = myRole === 'admin' ? 'guest' : 'admin';
        const card = st.card || {};
        const myAns = st.answers?.[myRole];
        const peerAns = st.answers?.[peerRole];
        const revealed = Boolean(st.revealed);
        const deck = st.deck || 'romantic';

        stageEl.innerHTML = `
            ${buildStatusBarHtml()}
            <div class="pchat-tod-wrap">
                <div class="pchat-tod-card">
                    <span class="pchat-tod-kind">${card.kind || 'Pregunta'} · Carta #${st.card_num || 1}</span>
                    <p class="pchat-tod-text" id="pchat-tod-text"></p>
                </div>

                ${!revealed ? `
                    <form id="pchat-tod-form" class="pchat-tod-form">
                        <textarea id="pchat-tod-input" rows="2" maxlength="300" placeholder="Escribe tu respuesta secreta (se revelará cuando ambos respondan)...">${myAns && myAns !== '__SUBMITTED__' ? '' : ''}</textarea>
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
                    <button type="button" class="pchat-gc-play-btn" id="pchat-tod-next-btn">🔄 Siguiente carta</button>
                </div>
            </div>
        `;
        wireReplayBtn('truth_or_dare');
        stageEl.querySelector('#pchat-tod-text').textContent = card.text || '';

        const inputEl = stageEl.querySelector('#pchat-tod-input');
        if (inputEl && myAns) inputEl.value = myAns;

        if (revealed) {
            const aEl = stageEl.querySelector('#pchat-tod-ans-admin');
            const gEl = stageEl.querySelector('#pchat-tod-ans-guest');
            if (aEl) aEl.textContent = st.answers?.admin || '';
            if (gEl) gEl.textContent = st.answers?.guest || '';
        }

        stageEl.querySelector('#pchat-tod-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const txt = (inputEl?.value || '').trim();
            if (txt) sendAction('answer', { text: txt });
        });
        stageEl.querySelector('#pchat-tod-done-btn')?.addEventListener('click', () => {
            sendAction('answer', { text: '✅ ¡Reto cumplido!' });
        });
        stageEl.querySelector('#pchat-tod-next-btn')?.addEventListener('click', () => {
            sendAction('next_card', { deck });
        });
    }

    // ── EVENTOS UI DE LOBBY, MODAL Y REACCIONES ──────────────────────────────
    headerBtn?.addEventListener('click', openGamesModal);
    moreMenuBtn?.addEventListener('click', openGamesModal);
    miniOpenBtn?.addEventListener('click', openGamesModal);
    miniOpen2Btn?.addEventListener('click', openGamesModal);
    miniStopBtn?.addEventListener('click', stopGame);
    minimizeBtn?.addEventListener('click', closeGamesModal);
    closeBtn?.addEventListener('click', closeGamesModal);
    stopBtn?.addEventListener('click', stopGame);
    backLobbyBtn?.addEventListener('click', () => {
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
        isGameModalOpen: () => Boolean(modal?.open),
        cleanupOnClose: closeGamesModal,
    };
}
