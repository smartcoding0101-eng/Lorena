// ═══════════════════════════════════════════════════════════════════════════
//  MOTOR 2D CANVAS HI-DPI (60 FPS), FÍSICAS, CONFETI Y AUDIO SFX SINTETIZADO
//  Usa requestAnimationFrame + GSAP + canvas-confetti dentro del Top Layer
// ═══════════════════════════════════════════════════════════════════════════

import confetti from 'canvas-confetti';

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
    admin: [[1.35, 1.35], [1.35, 3.65], [3.65, 1.35], [3.65, 3.65]],
    guest: [[10.35, 10.35], [10.35, 12.65], [12.65, 10.35], [12.65, 12.65]],
};
const LUDO_SAFE_SQUARES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

function ludoCoord(role, pos, idx) {
    if (pos === -1) return LUDO_BASE_SLOTS[role][idx];
    if (pos === 56) return role === 'admin' ? [7, 6.45] : [7, 7.55];
    if (pos >= 51) return LUDO_HOME_LANES[role][pos - 51] || [7, 7];
    const offset = role === 'admin' ? 0 : 26;
    return LUDO_PATH[(offset + pos) % 52];
}

function easeOutBounce(x) {
    const n1 = 7.5625;
    const d1 = 2.75;
    if (x < 1 / d1) return n1 * x * x;
    if (x < 2 / d1) return n1 * (x -= 1.5 / d1) * x + 0.75;
    if (x < 2.5 / d1) return n1 * (x -= 2.25 / d1) * x + 0.9375;
    return n1 * (x -= 2.625 / d1) * x + 0.984375;
}

export function createGameAudioSfx() {
    let ctx = null;
    let muted = false;
    try { muted = localStorage.getItem('garden_pchat_games_muted') === '1'; } catch (_) {}

    function ensureCtx() {
        if (muted) return null;
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        ctx = ctx || new Ctx();
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        return ctx;
    }

    function tone(freq, durSec, type = 'sine', vol = 0.08, delay = 0) {
        const c = ensureCtx();
        if (!c) return;
        const t0 = c.currentTime + delay;
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + durSec);
        osc.connect(g);
        g.connect(c.destination);
        osc.start(t0);
        osc.stop(t0 + durSec + 0.02);
    }

    return {
        isMuted: () => muted,
        toggleMute: () => {
            muted = !muted;
            try { localStorage.setItem('garden_pchat_games_muted', muted ? '1' : '0'); } catch (_) {}
            return muted;
        },
        play: (kind) => {
            if (muted) return;
            try {
                if (kind === 'move') tone(520, 0.06, 'triangle', 0.05);
                else if (kind === 'dice') {
                    tone(320, 0.05, 'square', 0.04, 0);
                    tone(460, 0.05, 'square', 0.04, 0.055);
                    tone(620, 0.07, 'triangle', 0.06, 0.11);
                } else if (kind === 'drop') {
                    tone(340, 0.08, 'sine', 0.08, 0);
                    tone(240, 0.09, 'triangle', 0.06, 0.07);
                } else if (kind === 'hit') {
                    tone(587.33, 0.09, 'sine', 0.08, 0);
                    tone(880, 0.14, 'sine', 0.08, 0.07);
                } else if (kind === 'miss') {
                    tone(190, 0.12, 'sawtooth', 0.04, 0);
                } else if (kind === 'card') {
                    tone(440, 0.08, 'triangle', 0.06, 0);
                    tone(659.25, 0.14, 'sine', 0.07, 0.06);
                } else if (kind === 'win') {
                    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
                        tone(f, 0.22, 'triangle', 0.09, i * 0.085);
                    });
                }
            } catch (_) {}
        },
    };
}

let confettiInstance = null;
let confettiCanvasRef = null;

export function fireModalConfetti(canvasEl) {
    if (!canvasEl) return;
    try {
        if (!confettiInstance || confettiCanvasRef !== canvasEl) {
            confettiCanvasRef = canvasEl;
            confettiInstance = confetti.create(canvasEl, { resize: true, useWorker: false });
        }
        confettiInstance({
            particleCount: 75,
            spread: 68,
            origin: { y: 0.6 },
            colors: ['#ec4899', '#be185d', '#10b981', '#facc15', '#ffffff'],
        });
    } catch (_) {}
}

// ── 1. RENDERIZADOR CANVAS 2D LUDO (60 FPS INTERPOLADO) ──────────────────────
export function createLudo2DCanvasRenderer(canvas, { onTokenClick }) {
    const ctx = canvas.getContext('2d');
    const animTokens = {
        admin: LUDO_BASE_SLOTS.admin.map(([r, c]) => ({ r, c })),
        guest: LUDO_BASE_SLOTS.guest.map(([r, c]) => ({ r, c })),
    };
    let targetState = null;
    let myRole = 'admin';
    let myTurn = false;
    let legalSet = new Set();
    let rafId = null;
    let destroyed = false;

    function syncDpr(logicalSize = 390) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const px = Math.round(logicalSize * dpr);
        if (canvas.width !== px || canvas.height !== px) {
            canvas.width = px;
            canvas.height = px;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        return logicalSize;
    }

    function drawFrame(now) {
        if (destroyed || !canvas.isConnected) {
            rafId = null;
            return;
        }
        const size = syncDpr(390);
        const cell = size / 15;

        ctx.clearRect(0, 0, size, size);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);

        // Cuatro patios esquineros con bordes redondeados 2D
        const drawYard = (rx, ry, bg, border) => {
            ctx.fillStyle = bg;
            ctx.fillRect(rx * cell, ry * cell, 6 * cell, 6 * cell);
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.roundRect((rx + 0.75) * cell, (ry + 0.75) * cell, 4.5 * cell, 4.5 * cell, 10);
            ctx.fill();
            ctx.strokeStyle = border;
            ctx.lineWidth = 2;
            ctx.stroke();
        };
        drawYard(0, 0, '#fce7f3', '#db2777');
        drawYard(9, 0, '#fef3c7', '#f59e0b');
        drawYard(0, 9, '#ede9fe', '#8b5cf6');
        drawYard(9, 9, '#d1fae5', '#059669');

        // Pista y carriles de casa
        for (let r = 0; r < 15; r++) {
            for (let c = 0; c < 15; c++) {
                if ((r < 6 && c < 6) || (r < 6 && c > 8) || (r > 8 && c < 6) || (r > 8 && c > 8) || (r >= 6 && r <= 8 && c >= 6 && c <= 8)) {
                    continue;
                }
                let fill = '#ffffff';
                if (r === 7 && c >= 1 && c <= 5) fill = '#fbcfe8';
                else if (r === 7 && c >= 9 && c <= 13) fill = '#a7f3d0';
                else {
                    const pIdx = LUDO_PATH.findIndex(([pr, pc]) => pr === r && pc === c);
                    if (pIdx === 0) fill = '#f472b6';
                    else if (pIdx === 26) fill = '#34d399';
                    else if (LUDO_SAFE_SQUARES.has(pIdx)) fill = '#fef9c3';
                }
                ctx.fillStyle = fill;
                ctx.fillRect(c * cell, r * cell, cell, cell);
                ctx.strokeStyle = 'rgba(131, 24, 67, 0.16)';
                ctx.lineWidth = 1;
                ctx.strokeRect(c * cell, r * cell, cell, cell);

                const pIdx = LUDO_PATH.findIndex(([pr, pc]) => pr === r && pc === c);
                if (LUDO_SAFE_SQUARES.has(pIdx)) {
                    ctx.fillStyle = '#b45309';
                    ctx.font = `bold ${Math.round(cell * 0.55)}px sans-serif`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText('★', (c + 0.5) * cell, (r + 0.52) * cell);
                }
            }
        }

        // Centro meta 3x3 elegante
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(6 * cell, 6 * cell, 3 * cell, 3 * cell);
        ctx.font = `${Math.round(cell * 1.45)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🏆', 7.5 * cell, 7.55 * cell);

        // Interpolar fichas hacia destino a 60fps
        const pulse = (Math.sin(now / 150) + 1) * 0.5;
        ['admin', 'guest'].forEach((role) => {
            const tokens = targetState?.tokens?.[role] || [-1, -1, -1, -1];
            tokens.forEach((pos, idx) => {
                const [tr, tc] = ludoCoord(role, Number(pos), idx);
                const cur = animTokens[role][idx];
                cur.r += (tr - cur.r) * 0.28;
                cur.c += (tc - cur.c) * 0.28;
                if (Math.abs(tr - cur.r) < 0.01) cur.r = tr;
                if (Math.abs(tc - cur.c) < 0.01) cur.c = tc;

                // Desplazamiento sutil si hay varias fichas juntas
                const sameSpotIdx = tokens.slice(0, idx).filter((p) => Number(p) === Number(pos)).length;
                const jx = (sameSpotIdx % 2) * 3.5 - (sameSpotIdx > 0 ? 1.5 : 0);
                const jy = Math.floor(sameSpotIdx / 2) * 3.5;

                const cx = (cur.c + 0.5) * cell + jx;
                const cy = (cur.r + 0.5) * cell + jy;
                const isMovable = myTurn && role === myRole && targetState?.dice != null && legalSet.has(idx);
                const radius = isMovable ? cell * (0.43 + pulse * 0.06) : cell * 0.37;

                if (isMovable) {
                    ctx.beginPath();
                    ctx.arc(cx, cy, radius + 4, 0, Math.PI * 2);
                    ctx.fillStyle = `rgba(250, 204, 21, ${0.42 + pulse * 0.4})`;
                    ctx.fill();
                }

                // Sombra + cuerpo glossy 2D
                ctx.beginPath();
                ctx.arc(cx, cy + 1.5, radius, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(0,0,0,0.22)';
                ctx.fill();

                ctx.beginPath();
                ctx.arc(cx, cy, radius, 0, Math.PI * 2);
                const grad = ctx.createRadialGradient(cx - radius * 0.3, cy - radius * 0.3, 1, cx, cy, radius);
                if (role === 'admin') {
                    grad.addColorStop(0, '#f472b6');
                    grad.addColorStop(1, '#9d174d');
                } else {
                    grad.addColorStop(0, '#34d399');
                    grad.addColorStop(1, '#047857');
                }
                ctx.fillStyle = grad;
                ctx.fill();
                ctx.lineWidth = isMovable ? 2.4 : 1.8;
                ctx.strokeStyle = isMovable ? '#facc15' : '#ffffff';
                ctx.stroke();

                ctx.fillStyle = '#ffffff';
                ctx.font = `bold ${Math.round(cell * 0.44)}px sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(role === 'admin' ? '🌹' : '👑', cx, cy + 0.5);
            });
        });

        rafId = requestAnimationFrame(drawFrame);
    }

    canvas.addEventListener('pointerdown', (e) => {
        if (!myTurn || targetState?.dice == null) return;
        const rect = canvas.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 390;
        const y = ((e.clientY - rect.top) / rect.height) * 390;
        const cell = 390 / 15;

        let bestIdx = -1;
        let bestDist = 9999;
        for (const idx of legalSet) {
            const cur = animTokens[myRole]?.[idx];
            if (!cur) continue;
            const cx = (cur.c + 0.5) * cell;
            const cy = (cur.r + 0.5) * cell;
            const d = Math.hypot(x - cx, y - cy);
            if (d <= cell * 0.95 && d < bestDist) {
                bestDist = d;
                bestIdx = idx;
            }
        }
        if (bestIdx !== -1) {
            onTokenClick?.(bestIdx);
        }
    });

    return {
        update(state, role, isTurn) {
            targetState = state;
            myRole = role;
            myTurn = isTurn;
            legalSet = new Set(Array.isArray(state?.legal_tokens) ? state.legal_tokens.map(Number) : []);
            if (!rafId) rafId = requestAnimationFrame(drawFrame);
        },
        destroy() {
            destroyed = true;
            if (rafId) cancelAnimationFrame(rafId);
            rafId = null;
        },
    };
}

// ── 2. RENDERIZADOR CANVAS 2D LABERINTO (60 FPS + NIEBLA LINTERNA RADIAL) ─────
export function createMaze2DCanvasRenderer(canvas, { onSwipe }) {
    const ctx = canvas.getContext('2d');
    const animPos = { admin: { r: 1, c: 1 }, guest: { r: 13, c: 13 } };
    const visitedSet = new Set();
    let targetState = null;
    let myRole = 'admin';
    let rafId = null;
    let destroyed = false;

    function syncDpr(logicalSize = 360) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const px = Math.round(logicalSize * dpr);
        if (canvas.width !== px || canvas.height !== px) {
            canvas.width = px;
            canvas.height = px;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        return logicalSize;
    }

    function drawFrame(now) {
        if (destroyed || !canvas.isConnected) {
            rafId = null;
            return;
        }
        const sizePx = syncDpr(360);
        const grid = targetState?.grid || [];
        const n = Number(targetState?.size || grid.length || 15);
        const cell = sizePx / n;
        const peerRole = myRole === 'admin' ? 'guest' : 'admin';
        const isFog = targetState?.submode === 'fog';
        const goal = targetState?.goal || [7, 7];

        // Actualizar posiciones suavizadas 60fps
        ['admin', 'guest'].forEach((rKey) => {
            const tp = targetState?.positions?.[rKey];
            if (!tp) return;
            animPos[rKey].r += (tp[0] - animPos[rKey].r) * 0.34;
            animPos[rKey].c += (tp[1] - animPos[rKey].c) * 0.34;
        });

        ctx.fillStyle = '#fff5f8';
        ctx.fillRect(0, 0, sizePx, sizePx);

        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
                const isWall = Number(grid[r]?.[c] ?? 1) === 1;
                if (isWall) {
                    ctx.fillStyle = '#4a0e35';
                    ctx.fillRect(c * cell, r * cell, cell + 0.4, cell + 0.4);
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
                    ctx.fillRect(c * cell + 1, r * cell + 1, cell - 2, 2);
                } else if (visitedSet.has(`${r},${c}`)) {
                    ctx.fillStyle = 'rgba(244, 114, 182, 0.16)';
                    ctx.fillRect(c * cell, r * cell, cell, cell);
                }
            }
        }

        // Meta corazón palpitante
        const pulse = (Math.sin(now / 180) + 1) * 0.5;
        const gx = (goal[1] + 0.5) * cell;
        const gy = (goal[0] + 0.5) * cell;
        ctx.beginPath();
        ctx.arc(gx, gy, cell * (0.45 + pulse * 0.14), 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.45)';
        ctx.fill();
        ctx.font = `${Math.round(cell * 0.85)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('💘', gx, gy + 1);

        // Dibujar pareja si es carrera o está dentro de linterna
        const myCur = animPos[myRole];
        const peerCur = animPos[peerRole];
        const peerDist = Math.hypot(peerCur.r - myCur.r, peerCur.c - myCur.c);
        const drawPlayer = (pos, icon, ringColor) => {
            const px = (pos.c + 0.5) * cell;
            const py = (pos.r + 0.5) * cell;
            ctx.beginPath();
            ctx.arc(px, py, cell * 0.42, 0, Math.PI * 2);
            ctx.fillStyle = ringColor;
            ctx.fill();
            ctx.font = `${Math.round(cell * 0.72)}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(icon, px, py + 0.5);
        };

        if (!isFog || peerDist <= 2.6) {
            drawPlayer(peerCur, peerRole === 'admin' ? '🌹' : '👑', 'rgba(16, 185, 129, 0.45)');
        }
        drawPlayer(myCur, myRole === 'admin' ? '🌹' : '👑', 'rgba(219, 39, 119, 0.45)');

        // Máscara linterna radial en Modo Niebla
        if (isFog) {
            const lx = (myCur.c + 0.5) * cell;
            const ly = (myCur.r + 0.5) * cell;
            const fogGrad = ctx.createRadialGradient(lx, ly, cell * 1.15, lx, ly, cell * 3.15);
            fogGrad.addColorStop(0, 'rgba(18, 4, 13, 0)');
            fogGrad.addColorStop(0.6, 'rgba(18, 4, 13, 0.65)');
            fogGrad.addColorStop(1, 'rgba(18, 4, 13, 0.96)');
            ctx.fillStyle = fogGrad;
            ctx.fillRect(0, 0, sizePx, sizePx);

            // Re-dibujar meta tenue para orientar rumbo
            ctx.fillStyle = 'rgba(255, 230, 128, 0.7)';
            ctx.font = `${Math.round(cell * 0.7)}px sans-serif`;
            ctx.fillText('💘', gx, gy + 1);
        }

        rafId = requestAnimationFrame(drawFrame);
    }

    let touchStart = null;
    canvas.addEventListener('touchstart', (e) => {
        if (e.touches[0]) touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }, { passive: true });
    canvas.addEventListener('touchend', (e) => {
        if (!touchStart || !e.changedTouches[0]) return;
        const dx = e.changedTouches[0].clientX - touchStart.x;
        const dy = e.changedTouches[0].clientY - touchStart.y;
        touchStart = null;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) return;
        const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
        onSwipe?.(dir);
    }, { passive: true });

    return {
        update(state, role) {
            targetState = state;
            myRole = role;
            const myP = state?.positions?.[role];
            if (myP) visitedSet.add(`${myP[0]},${myP[1]}`);
            if (!rafId) rafId = requestAnimationFrame(drawFrame);
        },
        resetVisited() {
            visitedSet.clear();
        },
        destroy() {
            destroyed = true;
            if (rafId) cancelAnimationFrame(rafId);
            rafId = null;
        },
    };
}

// ── 3. RENDERIZADOR CANVAS 2D CONECTA 4 (CAÍDA CON GRAVEDAD Y REBOTE) ─────────
export function createConnect4CanvasRenderer(canvas, { onColumnClick }) {
    const ctx = canvas.getContext('2d');
    let prevBoard = Array(42).fill(null);
    let animDrop = null; // { idx, row, col, role, startMs }
    let targetState = null;
    let canPlay = false;
    let rafId = null;
    let destroyed = false;

    function syncDpr() {
        const w = 364;
        const h = 312;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
            canvas.width = w * dpr;
            canvas.height = h * dpr;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        return { w, h };
    }

    function drawFrame(now) {
        if (destroyed || !canvas.isConnected) {
            rafId = null;
            return;
        }
        const { w, h } = syncDpr();
        const cols = 7;
        const rows = 6;
        const cell = w / cols;
        const board = targetState?.board || Array(42).fill(null);
        const winSet = new Set(Array.isArray(targetState?.win_cells) ? targetState.win_cells : []);

        ctx.clearRect(0, 0, w, h);
        // Tablero 2D estilo madera/vino redondeado
        ctx.fillStyle = '#9d174d';
        ctx.beginPath();
        ctx.roundRect(0, 0, w, h, 14);
        ctx.fill();

        const drawToken = (cx, cy, role, isWin) => {
            const r = cell * 0.39;
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 2, cx, cy, r);
            if (role === 'admin') {
                g.addColorStop(0, '#fbcfe8');
                g.addColorStop(1, '#db2777');
            } else {
                g.addColorStop(0, '#a7f3d0');
                g.addColorStop(1, '#059669');
            }
            ctx.fillStyle = g;
            ctx.fill();
            if (isWin) {
                ctx.lineWidth = 3.5;
                ctx.strokeStyle = '#facc15';
                ctx.stroke();
            }
            ctx.fillStyle = '#ffffff';
            ctx.font = `${Math.round(cell * 0.44)}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(role === 'admin' ? '🌹' : '👑', cx, cy + 1);
        };

        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const idx = r * cols + c;
                const cx = (c + 0.5) * cell;
                const cy = (r + 0.5) * cell;

                ctx.beginPath();
                ctx.arc(cx, cy, cell * 0.4, 0, Math.PI * 2);
                ctx.fillStyle = '#fff5f8';
                ctx.fill();

                if (animDrop && animDrop.idx === idx) {
                    const t = Math.min(1, (now - animDrop.startMs) / 420);
                    const y = (-0.5 + (r + 0.5 - -0.5) * easeOutBounce(t)) * cell;
                    drawToken(cx, y, animDrop.role, winSet.has(idx));
                    if (t >= 1) animDrop = null;
                } else if (board[idx]) {
                    drawToken(cx, cy, board[idx], winSet.has(idx));
                }
            }
        }

        rafId = requestAnimationFrame(drawFrame);
    }

    canvas.addEventListener('pointerdown', (e) => {
        if (!canPlay) return;
        const rect = canvas.getBoundingClientRect();
        const col = Math.floor(((e.clientX - rect.left) / rect.width) * 7);
        if (col >= 0 && col < 7) onColumnClick?.(col);
    });

    return {
        update(state, playable) {
            const nextBoard = state?.board || Array(42).fill(null);
            for (let i = 0; i < 42; i++) {
                if (prevBoard[i] === null && nextBoard[i] !== null) {
                    animDrop = { idx: i, role: nextBoard[i], startMs: performance.now() };
                    break;
                }
            }
            prevBoard = [...nextBoard];
            targetState = state;
            canPlay = playable;
            if (!rafId) rafId = requestAnimationFrame(drawFrame);
        },
        destroy() {
            destroyed = true;
            if (rafId) cancelAnimationFrame(rafId);
            rafId = null;
        },
    };
}
