/**
 * Escenas 3D Three.js bajo demanda para los juegos de pareja del Chat Privado
 * (Laberinto 3D, Conecta 4 3D, Tres en Raya 3D, Ahorcado 3D, Batalla Naval 3D y Penales 3D).
 * Todas las escenas incluyen WebGL guard + caída automática a 2D si WebGL no está disponible.
 */

async function bootThreeScene(canvasEl, {
    width = 380,
    height = 380,
    fov = 42,
    onFallback2D,
} = {}) {
    if (!canvasEl) return null;
    let THREE;
    try {
        THREE = await import('three');
    } catch (err) {
        onFallback2D?.(err);
        return null;
    }

    let renderer;
    try {
        renderer = new THREE.WebGLRenderer({
            canvas: canvasEl,
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance',
        });
        if (!renderer.getContext()) throw new Error('WebGL unavailable');
    } catch (err) {
        try { renderer?.dispose(); } catch {}
        onFallback2D?.(err);
        return null;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(fov, width / height, 0.1, 100);

    const aspect = width / height;
    const syncSize = () => {
        const host = canvasEl.parentElement;
        const w = Math.max(220, Math.min(host?.clientWidth || width, 460));
        const h = Math.round(w / aspect);
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
    };
    syncSize();
    const ro = new ResizeObserver(syncSize);
    if (canvasEl.parentElement) ro.observe(canvasEl.parentElement);

    const disposeScene = () => {
        ro.disconnect();
        scene.traverse((obj) => {
            if (obj.geometry) obj.geometry.dispose?.();
            if (obj.material) {
                const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
                mats.forEach((m) => {
                    m.map?.dispose?.();
                    m.dispose?.();
                });
            }
        });
        renderer.dispose();
    };

    return { THREE, renderer, scene, camera, disposeScene };
}

function createTextBadgeTexture(THREE, text, bgHex, fgHex) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = fgHex;
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 64, 68);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// ── 1. LABERINTO 3D (CON MODO NIEBLA CON LINTERNA REAL + VISTA 3D/TOP) ───────
export async function createMaze3DSceneRenderer(canvasEl, { onSwipe, onFallback2D } = {}) {
    const ctx = await bootThreeScene(canvasEl, { width: 380, height: 380, fov: 44, onFallback2D });
    if (!ctx) return null;
    const { THREE, renderer, scene, camera, disposeScene } = ctx;

    const ambient = new THREE.AmbientLight(0xfff1f2, 0.72);
    scene.add(ambient);
    const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.05);
    dirLight.position.set(8, 16, 9);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    const d = 9;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    scene.add(dirLight);

    // Linterna puntual sobre el jugador en modo Niebla
    const torchLight = new THREE.PointLight(0xfef08a, 0, 5.2, 1.5);
    torchLight.castShadow = true;
    scene.add(torchLight);

    const floorMesh = new THREE.Mesh(
        new THREE.BoxGeometry(15.4, 0.35, 15.4),
        new THREE.MeshStandardMaterial({ color: 0xffe4e6, roughness: 0.72 })
    );
    floorMesh.position.y = -0.18;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const mazeGroup = new THREE.Group();
    scene.add(mazeGroup);

    const wallGeo = new THREE.BoxGeometry(0.95, 0.78, 0.95);
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x6b1044, roughness: 0.48, metalness: 0.12 });
    const goalMesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.36, 0),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.4, roughness: 0.2, metalness: 0.6 })
    );
    goalMesh.castShadow = true;
    scene.add(goalMesh);

    const makeRunner = (colorHex, crownHex) => {
        const g = new THREE.Group();
        const body = new THREE.Mesh(
            new THREE.SphereGeometry(0.32, 20, 16),
            new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.28, metalness: 0.2 })
        );
        body.position.y = 0.34;
        body.castShadow = true;
        g.add(body);
        const halo = new THREE.Mesh(
            new THREE.TorusGeometry(0.24, 0.055, 12, 24),
            new THREE.MeshStandardMaterial({ color: crownHex, emissive: crownHex, emissiveIntensity: 0.25 })
        );
        halo.rotation.x = Math.PI / 2;
        halo.position.y = 0.72;
        g.add(halo);
        scene.add(g);
        return g;
    };
    const adminMesh = makeRunner(0xbe185d, 0xf9a8d4);
    const guestMesh = makeRunner(0x059669, 0x6ee7b7);

    let gridBuiltKey = '';
    let size = 15;
    let isFog = false;
    let viewMode = 'chase'; // 'chase' | 'top'
    const targetAdmin = new THREE.Vector3();
    const targetGuest = new THREE.Vector3();
    const currentCamPos = new THREE.Vector3(0, 14, 10);
    const currentCamLook = new THREE.Vector3(0, 0, 0);
    let myRoleRef = 'admin';

    const toWorld = (r, c) => ({ x: c - (size - 1) / 2, z: r - (size - 1) / 2 });

    // Gestos táctiles sobre el canvas
    let touchStart = null;
    const onPointerDown = (e) => { touchStart = { x: e.clientX, y: e.clientY }; };
    const onPointerUp = (e) => {
        if (!touchStart) return;
        const dx = e.clientX - touchStart.x;
        const dy = e.clientY - touchStart.y;
        touchStart = null;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
        onSwipe?.(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
    };
    canvasEl.addEventListener('pointerdown', onPointerDown);
    canvasEl.addEventListener('pointerup', onPointerUp);

    let disposed = false;
    let rafId = null;
    const tick = (now) => {
        if (disposed) return;
        rafId = requestAnimationFrame(tick);

        adminMesh.position.lerp(targetAdmin, 0.28);
        guestMesh.position.lerp(targetGuest, 0.28);
        goalMesh.rotation.y = now * 0.0022;
        goalMesh.position.y = 0.48 + Math.sin(now * 0.004) * 0.1;

        const meMesh = myRoleRef === 'admin' ? adminMesh : guestMesh;
        torchLight.position.set(meMesh.position.x, 2.2, meMesh.position.z);

        const desiredPos = viewMode === 'top'
            ? new THREE.Vector3(0, 18.8, 1.8)
            : new THREE.Vector3(meMesh.position.x * 0.55, 11.4, meMesh.position.z * 0.55 + 8.6);
        const desiredLook = viewMode === 'top'
            ? new THREE.Vector3(0, 0, 0)
            : new THREE.Vector3(meMesh.position.x * 0.5, 0, meMesh.position.z * 0.5);

        currentCamPos.lerp(desiredPos, 0.1);
        currentCamLook.lerp(desiredLook, 0.1);
        camera.position.copy(currentCamPos);
        camera.lookAt(currentCamLook);

        renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(tick);

    return {
        update(state, myRole) {
            myRoleRef = myRole || 'admin';
            const grid = state?.grid || [];
            size = Number(state?.size || grid.length || 15);
            isFog = state?.submode === 'fog';

            const key = `${size}:${grid.map((r) => r.join('')).join('|')}`;
            if (key !== gridBuiltKey && grid.length > 0) {
                gridBuiltKey = key;
                while (mazeGroup.children.length) mazeGroup.remove(mazeGroup.children[0]);
                for (let r = 0; r < size; r++) {
                    for (let c = 0; c < size; c++) {
                        if (Number(grid[r]?.[c] ?? 1) === 1) {
                            const w = toWorld(r, c);
                            const m = new THREE.Mesh(wallGeo, wallMat);
                            m.position.set(w.x, 0.39, w.z);
                            m.castShadow = true;
                            m.receiveShadow = true;
                            mazeGroup.add(m);
                        }
                    }
                }
            }

            ambient.intensity = isFog ? 0.14 : 0.72;
            dirLight.intensity = isFog ? 0.16 : 1.05;
            torchLight.intensity = isFog ? 8.5 : 0;
            floorMesh.material.color.setHex(isFog ? 0x2d0a20 : 0xffe4e6);

            const goal = state?.goal || [7, 7];
            const gw = toWorld(goal[0], goal[1]);
            goalMesh.position.set(gw.x, 0.48, gw.z);

            const adm = state?.positions?.admin || [1, 1];
            const gst = state?.positions?.guest || [13, 13];
            const aw = toWorld(adm[0], adm[1]);
            const bw = toWorld(gst[0], gst[1]);

            if (targetAdmin.lengthSq() === 0) adminMesh.position.set(aw.x, 0, aw.z);
            if (targetGuest.lengthSq() === 0) guestMesh.position.set(bw.x, 0, bw.z);
            targetAdmin.set(aw.x, 0, aw.z);
            targetGuest.set(bw.x, 0, bw.z);

            const mePos = myRoleRef === 'admin' ? adm : gst;
            const peerPos = myRoleRef === 'admin' ? gst : adm;
            const peerMesh = myRoleRef === 'admin' ? guestMesh : adminMesh;
            const distPeer = Math.hypot(mePos[0] - peerPos[0], mePos[1] - peerPos[1]);
            peerMesh.visible = !isFog || distPeer <= 3.6;
        },
        toggleView() {
            viewMode = viewMode === 'chase' ? 'top' : 'chase';
            return viewMode;
        },
        destroy() {
            disposed = true;
            if (rafId) cancelAnimationFrame(rafId);
            canvasEl.removeEventListener('pointerdown', onPointerDown);
            canvasEl.removeEventListener('pointerup', onPointerUp);
            disposeScene();
        },
    };
}

// ── 2. CONECTA 4 3D (TABLERO VERTICAL REALISTA + FÍSICA DE CAÍDA) ───────────
export async function createConnect43DSceneRenderer(canvasEl, { onColumnClick, onFallback2D } = {}) {
    const ctx = await bootThreeScene(canvasEl, { width: 380, height: 330, fov: 40, onFallback2D });
    if (!ctx) return null;
    const { THREE, renderer, scene, camera, disposeScene } = ctx;

    camera.position.set(0, 1.4, 9.8);
    camera.lookAt(0, -0.1, 0);

    scene.add(new THREE.AmbientLight(0xfff1f2, 0.85));
    const dir = new THREE.DirectionalLight(0xffffff, 1.15);
    dir.position.set(5, 9, 8);
    dir.castShadow = true;
    scene.add(dir);

    // Base pedestal y cuerpo del tablero vertical
    const standBase = new THREE.Mesh(
        new THREE.BoxGeometry(8.2, 0.42, 2.1),
        new THREE.MeshStandardMaterial({ color: 0x701a75, roughness: 0.4, metalness: 0.2 })
    );
    standBase.position.set(0, -3.22, 0);
    standBase.receiveShadow = true;
    scene.add(standBase);

    const frameBoard = new THREE.Mesh(
        new THREE.BoxGeometry(7.35, 6.2, 0.34),
        new THREE.MeshStandardMaterial({ color: 0xbe185d, roughness: 0.35, metalness: 0.18 })
    );
    frameBoard.position.set(0, 0, -0.16);
    frameBoard.castShadow = true;
    frameBoard.receiveShadow = true;
    scene.add(frameBoard);

    const cellPos = (r, c) => ({ x: (c - 3) * 0.98, y: (2.5 - r) * 0.94 });

    // Aros de cada casilla
    const ringGeo = new THREE.TorusGeometry(0.41, 0.055, 10, 26);
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.3, metalness: 0.3 });
    const wellGeo = new THREE.CylinderGeometry(0.39, 0.39, 0.12, 24);
    const wellMat = new THREE.MeshStandardMaterial({ color: 0xfff5f8, roughness: 0.8 });

    for (let r = 0; r < 6; r++) {
        for (let c = 0; c < 7; c++) {
            const { x, y } = cellPos(r, c);
            const well = new THREE.Mesh(wellGeo, wellMat);
            well.rotation.x = Math.PI / 2;
            well.position.set(x, y, 0.01);
            scene.add(well);
            const rim = new THREE.Mesh(ringGeo, ringMat);
            rim.position.set(x, y, 0.06);
            scene.add(rim);
        }
    }

    // Zonas invisibles clickables por columna
    const colHitBoxes = [];
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    for (let c = 0; c < 7; c++) {
        const hb = new THREE.Mesh(new THREE.BoxGeometry(0.95, 6.2, 0.9), hitMat);
        hb.position.set((c - 3) * 0.98, 0, 0.25);
        hb.userData.col = c;
        scene.add(hb);
        colHitBoxes.push(hb);
    }

    // Moneda flotante indicadora de columna activa
    const hoverCoin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.37, 0.37, 0.16, 26),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.35 })
    );
    hoverCoin.rotation.x = Math.PI / 2;
    hoverCoin.visible = false;
    scene.add(hoverCoin);

    const discGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.18, 28);
    const adminDiscMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.25, metalness: 0.28 });
    const guestDiscMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.25, metalness: 0.28 });
    const winRingGeo = new THREE.RingGeometry(0.42, 0.5, 28);
    const winRingMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide });

    const discMeshes = new Map();
    const dropAnims = new Map();
    const winRings = [];
    let canPlay = false;
    let boardCache = Array(42).fill(null);

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const pickCol = (e) => {
        const rect = canvasEl.getBoundingClientRect();
        if (!rect.width || !rect.height) return -1;
        ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(ndc, camera);
        const hits = raycaster.intersectObjects(colHitBoxes);
        return hits.length ? hits[0].object.userData.col : -1;
    };

    const onPointerMove = (e) => {
        if (!canPlay) { hoverCoin.visible = false; canvasEl.style.cursor = 'default'; return; }
        const col = pickCol(e);
        if (col >= 0 && boardCache[col] === null) {
            hoverCoin.visible = true;
            hoverCoin.position.set((col - 3) * 0.98, 3.45, 0.12);
            canvasEl.style.cursor = 'pointer';
        } else {
            hoverCoin.visible = false;
            canvasEl.style.cursor = 'default';
        }
    };
    const onPointerUp = (e) => {
        if (!canPlay) return;
        const col = pickCol(e);
        if (col >= 0 && boardCache[col] === null) onColumnClick?.(col);
    };
    canvasEl.addEventListener('pointermove', onPointerMove);
    canvasEl.addEventListener('pointerup', onPointerUp);

    let disposed = false;
    let rafId = null;
    const tick = (now) => {
        if (disposed) return;
        rafId = requestAnimationFrame(tick);

        if (hoverCoin.visible) {
            hoverCoin.position.y = 3.45 + Math.sin(now * 0.008) * 0.1;
            hoverCoin.rotation.z = now * 0.004;
        }

        dropAnims.forEach((anim, idx) => {
            const m = discMeshes.get(idx);
            if (!m) return;
            const t = Math.min(1, (now - anim.startMs) / 480);
            let py;
            if (t < 0.72) {
                const f = t / 0.72;
                py = anim.startY + (anim.targetY - anim.startY) * (f * f);
            } else {
                const b = (t - 0.72) / 0.28;
                py = anim.targetY + Math.sin(b * Math.PI) * 0.34;
            }
            m.position.y = py;
            if (t >= 1) {
                m.position.y = anim.targetY;
                dropAnims.delete(idx);
            }
        });

        winRings.forEach((wr, i) => {
            const s = 1 + Math.sin(now * 0.008 + i) * 0.1;
            wr.scale.set(s, s, 1);
        });

        renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(tick);

    return {
        update(state, myTurn) {
            canPlay = Boolean(myTurn);
            const board = state?.board || Array(42).fill(null);
            boardCache = board.slice();
            const winSet = new Set(Array.isArray(state?.win_cells) ? state.win_cells : []);

            for (let i = 0; i < 42; i++) {
                const owner = board[i];
                const existing = discMeshes.get(i);
                if (!owner && existing) {
                    scene.remove(existing);
                    discMeshes.delete(i);
                    dropAnims.delete(i);
                } else if (owner && !existing) {
                    const r = Math.floor(i / 7);
                    const c = i % 7;
                    const { x, y } = cellPos(r, c);
                    const disc = new THREE.Mesh(discGeo, owner === 'admin' ? adminDiscMat : guestDiscMat);
                    disc.rotation.x = Math.PI / 2;
                    disc.castShadow = true;
                    disc.position.set(x, 3.6, 0.12);
                    scene.add(disc);
                    discMeshes.set(i, disc);
                    dropAnims.set(i, { startMs: performance.now(), startY: 3.6, targetY: y });
                }
            }

            while (winRings.length) scene.remove(winRings.pop());
            winSet.forEach((idx) => {
                const { x, y } = cellPos(Math.floor(idx / 7), idx % 7);
                const wr = new THREE.Mesh(winRingGeo, winRingMat);
                wr.position.set(x, y, 0.24);
                scene.add(wr);
                winRings.push(wr);
            });
        },
        destroy() {
            disposed = true;
            if (rafId) cancelAnimationFrame(rafId);
            canvasEl.removeEventListener('pointermove', onPointerMove);
            canvasEl.removeEventListener('pointerup', onPointerUp);
            disposeScene();
        },
    };
}

// ── 3. TRES EN RAYA INFINITO 3D ──────────────────────────────────────────────
export async function createInfiniteTTT3DSceneRenderer(canvasEl, { onCellClick, onFallback2D } = {}) {
    const ctx = await bootThreeScene(canvasEl, { width: 320, height: 320, fov: 42, onFallback2D });
    if (!ctx) return null;
    const { THREE, renderer, scene, camera, disposeScene } = ctx;

    camera.position.set(0, 6.2, 5.4);
    camera.lookAt(0, 0, 0.2);

    scene.add(new THREE.AmbientLight(0xfff1f2, 0.85));
    const dir = new THREE.DirectionalLight(0xffffff, 1.15);
    dir.position.set(4, 9, 5);
    dir.castShadow = true;
    scene.add(dir);

    const base = new THREE.Mesh(
        new THREE.BoxGeometry(4.8, 0.36, 4.8),
        new THREE.MeshStandardMaterial({ color: 0x831843, roughness: 0.4, metalness: 0.2 })
    );
    base.position.y = -0.2;
    base.receiveShadow = true;
    scene.add(base);

    const pads = [];
    const padGeo = new THREE.BoxGeometry(1.36, 0.14, 1.36);
    for (let i = 0; i < 9; i++) {
        const r = Math.floor(i / 3);
        const c = i % 3;
        const pad = new THREE.Mesh(padGeo, new THREE.MeshStandardMaterial({ color: 0xfff5f8, roughness: 0.45 }));
        pad.position.set((c - 1) * 1.48, 0.04, (r - 1) * 1.48);
        pad.receiveShadow = true;
        pad.userData.cell = i;
        scene.add(pad);
        pads.push(pad);
    }

    const pieces = Array(9).fill(null);
    let fadingIdx = -1;
    let canPlay = false;

    const makePiece = (role) => {
        const g = new THREE.Group();
        if (role === 'admin') {
            const orb = new THREE.Mesh(
                new THREE.OctahedronGeometry(0.42, 1),
                new THREE.MeshStandardMaterial({ color: 0xbe185d, emissive: 0x831843, emissiveIntensity: 0.2, roughness: 0.22, metalness: 0.3 })
            );
            orb.position.y = 0.48;
            orb.castShadow = true;
            g.add(orb);
        } else {
            const tor = new THREE.Mesh(
                new THREE.TorusGeometry(0.36, 0.13, 16, 32),
                new THREE.MeshStandardMaterial({ color: 0x059669, emissive: 0x064e3b, emissiveIntensity: 0.18, roughness: 0.22, metalness: 0.35 })
            );
            tor.rotation.x = Math.PI / 2;
            tor.position.y = 0.25;
            tor.castShadow = true;
            g.add(tor);
        }
        return g;
    };

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const onPointerUp = (e) => {
        if (!canPlay) return;
        const rect = canvasEl.getBoundingClientRect();
        ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(ndc, camera);
        const hits = raycaster.intersectObjects(pads);
        if (hits.length) {
            const cell = hits[0].object.userData.cell;
            if (!pieces[cell]) onCellClick?.(cell);
        }
    };
    canvasEl.addEventListener('pointerup', onPointerUp);

    let disposed = false;
    let rafId = null;
    const tick = (now) => {
        if (disposed) return;
        rafId = requestAnimationFrame(tick);
        pieces.forEach((p, idx) => {
            if (!p) return;
            p.rotation.y = now * 0.0014 + idx * 0.4;
            p.scale.setScalar(idx === fadingIdx ? (0.76 + Math.sin(now * 0.01) * 0.1) : 1);
        });
        renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(tick);

    return {
        update(state, myRole, myTurn) {
            canPlay = Boolean(myTurn);
            const board = state?.board || Array(9).fill(null);
            const queues = state?.queues || { admin: [], guest: [] };
            fadingIdx = canPlay && (queues[myRole]?.length >= 3) ? Number(queues[myRole][0]) : -1;
            const winSet = new Set(Array.isArray(state?.win_line) ? state.win_line : []);

            for (let i = 0; i < 9; i++) {
                pads[i].material.color.setHex(winSet.has(i) ? 0xfef08a : (i === fadingIdx ? 0xfde68a : 0xfff5f8));
                const owner = board[i];
                if (pieces[i] && pieces[i].userData.owner !== owner) {
                    scene.remove(pieces[i]);
                    pieces[i] = null;
                }
                if (owner && !pieces[i]) {
                    const p = makePiece(owner);
                    p.userData.owner = owner;
                    p.position.set(((i % 3) - 1) * 1.48, 0.1, (Math.floor(i / 3) - 1) * 1.48);
                    scene.add(p);
                    pieces[i] = p;
                }
            }
            canvasEl.style.cursor = canPlay ? 'pointer' : 'default';
        },
        destroy() {
            disposed = true;
            if (rafId) cancelAnimationFrame(rafId);
            canvasEl.removeEventListener('pointerup', onPointerUp);
            disposeScene();
        },
    };
}

// ── 4. ESCENA 3D DE AHORCADO PARA ADIVINANZAS ───────────────────────────────
export async function createHangman3DSceneRenderer(canvasEl, { onFallback2D } = {}) {
    const ctx = await bootThreeScene(canvasEl, { width: 260, height: 180, fov: 38, onFallback2D });
    if (!ctx) return null;
    const { THREE, renderer, scene, camera, disposeScene } = ctx;

    camera.position.set(0.4, 2.3, 5.4);
    camera.lookAt(0, 1.45, 0);

    scene.add(new THREE.AmbientLight(0xfff1f2, 0.85));
    const dir = new THREE.DirectionalLight(0xfffbeb, 1.15);
    dir.position.set(4, 8, 6);
    dir.castShadow = true;
    scene.add(dir);

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.55 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 1.8), woodMat);
    base.position.set(0, 0.1, 0);
    base.receiveShadow = true;
    scene.add(base);

    const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.0, 0.2), woodMat);
    post.position.set(-0.9, 1.6, 0);
    post.castShadow = true;
    scene.add(post);

    const beam = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.18, 0.18), woodMat);
    beam.position.set(-0.25, 3.05, 0);
    beam.castShadow = true;
    scene.add(beam);

    const rope = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 0.45, 10),
        new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.8 })
    );
    rope.position.set(0.38, 2.76, 0);
    scene.add(rope);

    // Muñeco 3D articulado (6 partes según errores 1..6)
    const swingPivot = new THREE.Group();
    swingPivot.position.set(0.38, 2.55, 0);
    scene.add(swingPivot);

    const dollMat = new THREE.MeshStandardMaterial({ color: 0xbe185d, roughness: 0.28, metalness: 0.15 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 16), dollMat);
    head.position.set(0, -0.25, 0);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.72, 16), dollMat);
    torso.position.set(0, -0.82, 0);

    const limbGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.56, 12);
    const armL = new THREE.Mesh(limbGeo, dollMat);
    armL.position.set(-0.28, -0.7, 0);
    armL.rotation.z = 0.65;

    const armR = new THREE.Mesh(limbGeo, dollMat);
    armR.position.set(0.28, -0.7, 0);
    armR.rotation.z = -0.65;

    const legL = new THREE.Mesh(limbGeo, dollMat);
    legL.position.set(-0.16, -1.36, 0);
    legL.rotation.z = 0.25;

    const legR = new THREE.Mesh(limbGeo, dollMat);
    legR.position.set(0.16, -1.36, 0);
    legR.rotation.z = -0.25;

    const parts = [head, torso, armL, armR, legL, legR];
    parts.forEach((p) => { p.castShadow = true; p.visible = false; swingPivot.add(p); });

    let wrongCount = 0;
    let isWon = false;
    let disposed = false;
    let rafId = null;

    const tick = (now) => {
        if (disposed) return;
        rafId = requestAnimationFrame(tick);
        swingPivot.rotation.z = isWon
            ? Math.sin(now * 0.012) * 0.18
            : Math.sin(now * 0.0028) * (0.04 + wrongCount * 0.012);
        renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(tick);

    return {
        update(wrong, won) {
            wrongCount = Number(wrong || 0);
            isWon = Boolean(won);
            parts.forEach((p, idx) => { p.visible = idx < wrongCount; });
        },
        destroy() {
            disposed = true;
            if (rafId) cancelAnimationFrame(rafId);
            disposeScene();
        },
    };
}

// ── 5. BATALLA NAVAL 3D (OCÉANO CON OLAS + FLOTA 3D + CAÑONAZO PARABÓLICO) ──
export async function createBattleship3DSceneRenderer(canvasEl, { onCellFire, onFallback2D } = {}) {
    const ctx = await bootThreeScene(canvasEl, { width: 390, height: 390, fov: 42, onFallback2D });
    if (!ctx) return null;
    const { THREE, renderer, scene, camera, disposeScene } = ctx;

    camera.position.set(0, 7.6, 6.2);
    camera.lookAt(0, 0, 0.25);

    scene.add(new THREE.AmbientLight(0xe0f2fe, 0.85));
    const sun = new THREE.DirectionalLight(0xfffbeb, 1.2);
    sun.position.set(6, 12, 8);
    sun.castShadow = true;
    scene.add(sun);

    // Océano animado con vértices ondulantes
    const seaGeo = new THREE.PlaneGeometry(6.8, 6.8, 24, 24);
    seaGeo.rotateX(-Math.PI / 2);
    const seaPosAttr = seaGeo.attributes.position;
    const seaBaseY = new Float32Array(seaPosAttr.count);
    for (let i = 0; i < seaPosAttr.count; i++) seaBaseY[i] = seaPosAttr.getY(i);

    const seaMesh = new THREE.Mesh(
        seaGeo,
        new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.22, metalness: 0.18, flatShading: true })
    );
    seaMesh.receiveShadow = true;
    scene.add(seaMesh);

    const rim = new THREE.Mesh(
        new THREE.BoxGeometry(7.2, 0.36, 7.2),
        new THREE.MeshStandardMaterial({ color: 0x0c4a6e, roughness: 0.5 })
    );
    rim.position.y = -0.22;
    scene.add(rim);

    // 36 celdas 6x6 interactivas
    const cellTiles = [];
    const tileGeo = new THREE.BoxGeometry(0.92, 0.04, 0.92);
    const gridOrigin = -2.5;
    for (let i = 0; i < 36; i++) {
        const r = Math.floor(i / 6);
        const c = i % 6;
        const m = new THREE.Mesh(
            tileGeo,
            new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.38, roughness: 0.3 })
        );
        m.position.set(gridOrigin + c, 0.06, gridOrigin + r);
        m.userData.cell = i;
        scene.add(m);
        cellTiles.push(m);
    }

    const fleetGroup = new THREE.Group();
    const markersGroup = new THREE.Group();
    scene.add(fleetGroup);
    scene.add(markersGroup);

    // Proyectil 3D cañonazo
    const cannonBall = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 16, 14),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.25 })
    );
    cannonBall.visible = false;
    scene.add(cannonBall);
    let shotAnim = null;
    let lastShotSeqSeen = 0;

    let viewBoard = 'enemy'; // 'enemy' | 'mine'
    let canFire = false;
    let firedSet = new Set();

    const buildShipMesh = (cells) => {
        const g = new THREE.Group();
        const coords = cells.map((idx) => ({ r: Math.floor(idx / 6), c: idx % 6 }));
        const avgC = coords.reduce((a, b) => a + b.c, 0) / coords.length;
        const avgR = coords.reduce((a, b) => a + b.r, 0) / coords.length;
        const isHoriz = coords.length > 1 && coords[0].r === coords[1].r;
        const len = coords.length * 0.88;

        const hull = new THREE.Mesh(
            new THREE.BoxGeometry(isHoriz ? len : 0.64, 0.28, isHoriz ? 0.64 : len),
            new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.38, metalness: 0.4 })
        );
        hull.position.y = 0.16;
        hull.castShadow = true;
        g.add(hull);

        const cabin = new THREE.Mesh(
            new THREE.BoxGeometry(isHoriz ? len * 0.42 : 0.42, 0.26, isHoriz ? 0.42 : len * 0.42),
            new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 })
        );
        cabin.position.y = 0.38;
        cabin.castShadow = true;
        g.add(cabin);

        g.position.set(gridOrigin + avgC, 0.04, gridOrigin + avgR);
        return g;
    };

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const onPointerUp = (e) => {
        if (viewBoard !== 'enemy' || !canFire) return;
        const rect = canvasEl.getBoundingClientRect();
        ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(ndc, camera);
        const hits = raycaster.intersectObjects(cellTiles);
        if (hits.length) {
            const cell = hits[0].object.userData.cell;
            if (!firedSet.has(cell)) onCellFire?.(cell);
        }
    };
    canvasEl.addEventListener('pointerup', onPointerUp);

    let disposed = false;
    let rafId = null;
    const tick = (now) => {
        if (disposed) return;
        rafId = requestAnimationFrame(tick);

        // Olas 3D suaves
        const tSec = now * 0.0024;
        for (let i = 0; i < seaPosAttr.count; i++) {
            const vx = seaPosAttr.getX(i);
            const vz = seaPosAttr.getZ(i);
            seaPosAttr.setY(i, seaBaseY[i] + Math.sin(vx * 1.1 + tSec) * 0.06 + Math.cos(vz * 1.1 + tSec * 0.8) * 0.05);
        }
        seaPosAttr.needsUpdate = true;

        fleetGroup.children.forEach((ship, idx) => {
            ship.position.y = 0.04 + Math.sin(tSec + idx) * 0.04;
            ship.rotation.z = Math.sin(tSec * 0.9 + idx) * 0.03;
        });

        if (shotAnim) {
            const p = Math.min(1, (now - shotAnim.startMs) / 480);
            cannonBall.visible = true;
            cannonBall.position.x = shotAnim.fromX + (shotAnim.toX - shotAnim.fromX) * p;
            cannonBall.position.z = shotAnim.fromZ + (shotAnim.toZ - shotAnim.fromZ) * p;
            cannonBall.position.y = 0.1 + Math.sin(p * Math.PI) * 2.4;
            if (p >= 1) {
                cannonBall.visible = false;
                shotAnim = null;
            }
        }

        renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(tick);

    return {
        update(state, myRole, myTurn, mode = viewBoard) {
            viewBoard = mode;
            const peerRole = myRole === 'admin' ? 'guest' : 'admin';
            canFire = Boolean(myTurn);

            const shotSeq = Number(state?.shot_seq || 0);
            const lastShot = state?.last_shot;
            if (shotSeq > lastShotSeqSeen && lastShot) {
                lastShotSeqSeen = shotSeq;
                const cell = Number(lastShot.cell);
                const r = Math.floor(cell / 6);
                const c = cell % 6;
                shotAnim = {
                    startMs: performance.now(),
                    fromX: 0,
                    fromZ: 4.5,
                    toX: gridOrigin + c,
                    toZ: gridOrigin + r,
                };
            }

            while (fleetGroup.children.length) fleetGroup.remove(fleetGroup.children[0]);
            while (markersGroup.children.length) markersGroup.remove(markersGroup.children[0]);

            const shownShots = viewBoard === 'enemy' ? (state?.shots?.[myRole] || []) : (state?.shots?.[peerRole] || []);
            const shownHits = new Set((viewBoard === 'enemy' ? (state?.hits?.[myRole] || []) : (state?.hits?.[peerRole] || [])).map(Number));
            firedSet = new Set(shownShots.map(Number));

            const shipsToDraw = viewBoard === 'enemy'
                ? (state?.sunk_enemy_ships || [])
                : (state?.ships?.[myRole] || []);

            shipsToDraw.forEach((s) => {
                if (Array.isArray(s.cells) && s.cells.length) {
                    fleetGroup.add(buildShipMesh(s.cells));
                }
            });

            cellTiles.forEach((tile, i) => {
                const isShot = firedSet.has(i);
                const isHit = shownHits.has(i);
                tile.material.color.setHex(isHit ? 0xf43f5e : (isShot ? 0xbae6fd : 0x38bdf8));
                tile.material.opacity = isHit ? 0.85 : (isShot ? 0.55 : 0.36);

                if (isShot) {
                    const r = Math.floor(i / 6);
                    const c = i % 6;
                    const marker = new THREE.Mesh(
                        isHit ? new THREE.ConeGeometry(0.26, 0.52, 14) : new THREE.TorusGeometry(0.22, 0.06, 10, 20),
                        new THREE.MeshStandardMaterial({
                            color: isHit ? 0xf97316 : 0xffffff,
                            emissive: isHit ? 0xdc2626 : 0x000000,
                            emissiveIntensity: isHit ? 0.65 : 0,
                        })
                    );
                    if (!isHit) marker.rotation.x = Math.PI / 2;
                    marker.position.set(gridOrigin + c, isHit ? 0.34 : 0.12, gridOrigin + r);
                    markersGroup.add(marker);
                }
            });

            canvasEl.style.cursor = (viewBoard === 'enemy' && canFire) ? 'crosshair' : 'default';
        },
        destroy() {
            disposed = true;
            if (rafId) cancelAnimationFrame(rafId);
            canvasEl.removeEventListener('pointerup', onPointerUp);
            disposeScene();
        },
    };
}

// ── 6. DUELO DE PENALES 3D (ARCO, PORTERO Y BALÓN CON CURVA REAL) ────────────
export async function createPenalty3DSceneRenderer(canvasEl, { onZoneSelect, onFallback2D } = {}) {
    const ctx = await bootThreeScene(canvasEl, { width: 400, height: 290, fov: 44, onFallback2D });
    if (!ctx) return null;
    const { THREE, renderer, scene, camera, disposeScene } = ctx;

    camera.position.set(0, 2.35, 6.9);
    camera.lookAt(0, 1.15, -1.8);

    scene.add(new THREE.AmbientLight(0xf0fdf4, 0.85));
    const floodLight = new THREE.DirectionalLight(0xfffbeb, 1.25);
    floodLight.position.set(4, 10, 7);
    floodLight.castShadow = true;
    scene.add(floodLight);

    // Césped del área grande
    const pitch = new THREE.Mesh(
        new THREE.BoxGeometry(12, 0.25, 11),
        new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.82 })
    );
    pitch.position.set(0, -0.14, 0);
    pitch.receiveShadow = true;
    scene.add(pitch);

    const spot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.16, 0.02, 20),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    spot.position.set(0, 0, 2.6);
    scene.add(spot);

    // Arco de fútbol 3D
    const postMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.2 });
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.6, 16), postMat);
    postL.position.set(-2.7, 1.3, -2.5);
    const postR = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.6, 16), postMat);
    postR.position.set(2.7, 1.3, -2.5);
    const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 5.56, 16), postMat);
    crossbar.rotation.z = Math.PI / 2;
    crossbar.position.set(0, 2.6, -2.5);
    scene.add(postL, postR, crossbar);

    const netMesh = new THREE.Mesh(
        new THREE.BoxGeometry(5.32, 2.52, 1.2),
        new THREE.MeshBasicMaterial({ color: 0xe2e8f0, wireframe: true, transparent: true, opacity: 0.35 })
    );
    netMesh.position.set(0, 1.26, -3.15);
    scene.add(netMesh);

    // 6 zonas interactivas dentro del arco (0..5)
    const ZONE_COORDS = [
        { x: -1.75, y: 1.9 }, { x: 0, y: 1.9 }, { x: 1.75, y: 1.9 },
        { x: -1.75, y: 0.65 }, { x: 0, y: 0.65 }, { x: 1.75, y: 0.65 },
    ];
    const zonePads = ZONE_COORDS.map((zc, idx) => {
        const pad = new THREE.Mesh(
            new THREE.PlaneGeometry(1.55, 1.05),
            new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.16, side: THREE.DoubleSide })
        );
        pad.position.set(zc.x, zc.y, -2.42);
        pad.userData.zone = idx;
        scene.add(pad);
        return pad;
    });

    // Portero 3D con guantes
    const keeperGroup = new THREE.Group();
    const gkBody = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.28, 0.92, 16),
        new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.4 })
    );
    gkBody.position.y = 0.72;
    const gkHead = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 16, 14),
        new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.5 })
    );
    gkHead.position.y = 1.38;
    const gloveGeo = new THREE.SphereGeometry(0.16, 14, 12);
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 });
    const gloveL = new THREE.Mesh(gloveGeo, gloveMat);
    gloveL.position.set(-0.46, 0.95, 0.12);
    const gloveR = new THREE.Mesh(gloveGeo, gloveMat);
    gloveR.position.set(0.46, 0.95, 0.12);
    keeperGroup.add(gkBody, gkHead, gloveL, gloveR);
    keeperGroup.position.set(0, 0, -2.2);
    keeperGroup.castShadow = true;
    scene.add(keeperGroup);

    // Balón 3D
    const ballTex = createTextBadgeTexture(THREE, '⚽', '#ffffff', '#0f172a');
    const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 24, 18),
        new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.35 })
    );
    ball.position.set(0, 0.24, 2.6);
    ball.castShadow = true;
    scene.add(ball);

    let animState = null;
    let lastShotSeqSeen = 0;
    let selectedZone = null;
    let canChoose = false;

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const onPointerUp = (e) => {
        if (!canChoose) return;
        const rect = canvasEl.getBoundingClientRect();
        ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(ndc, camera);
        const hits = raycaster.intersectObjects(zonePads);
        if (hits.length) {
            onZoneSelect?.(hits[0].object.userData.zone);
        }
    };
    canvasEl.addEventListener('pointerup', onPointerUp);

    let disposed = false;
    let rafId = null;
    const tick = (now) => {
        if (disposed) return;
        rafId = requestAnimationFrame(tick);

        if (animState) {
            const p = Math.min(1, (now - animState.startMs) / 720);
            const ease = 1 - Math.pow(1 - p, 2);

            // Movimiento del portero hacia diveZone
            const dz = ZONE_COORDS[animState.diveZone] || ZONE_COORDS[4];
            keeperGroup.position.x = dz.x * 0.85 * ease;
            keeperGroup.position.y = (dz.y > 1.2 ? 0.42 : 0.05) * Math.sin(p * Math.PI);
            keeperGroup.rotation.z = -Math.sign(dz.x) * 0.55 * ease;

            // Vuelo del balón hacia kickZone (con rebote si atajó)
            const kz = ZONE_COORDS[animState.kickZone] || ZONE_COORDS[1];
            if (animState.goal || p < 0.78) {
                const f = animState.goal ? ease : Math.min(1, p / 0.78);
                ball.position.x = kz.x * f + Math.sin(f * Math.PI) * 0.25;
                ball.position.y = 0.24 + (kz.y - 0.24) * f + Math.sin(f * Math.PI) * 0.45;
                ball.position.z = 2.6 + (-2.55 - 2.6) * f;
                ball.rotation.x -= 0.24;
                ball.rotation.y += 0.16;
            } else {
                const rb = (p - 0.78) / 0.22;
                ball.position.z = -2.2 + rb * 1.4;
                ball.position.y = Math.max(0.24, kz.y * (1 - rb));
            }

            if (p >= 1) {
                animState.holdUntil = animState.holdUntil || (now + 950);
                if (now > animState.holdUntil) {
                    animState = null;
                    ball.position.set(0, 0.24, 2.6);
                    keeperGroup.position.set(0, 0, -2.2);
                    keeperGroup.rotation.z = 0;
                }
            }
        } else {
            keeperGroup.position.x = Math.sin(now * 0.004) * 0.24;
            keeperGroup.rotation.z = 0;
        }

        zonePads.forEach((pad, idx) => {
            const isSel = selectedZone === idx;
            pad.material.color.setHex(isSel ? 0xf43f5e : 0xfde047);
            pad.material.opacity = isSel ? 0.52 : (canChoose ? 0.2 : 0.06);
        });

        renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(tick);

    return {
        update(state, myRole, active) {
            const kicker = state?.kicker_role || 'admin';
            const myPending = myRole === kicker ? state?.pending_kick : state?.pending_dive;
            selectedZone = typeof myPending === 'number' ? myPending : null;
            canChoose = Boolean(active);

            const seq = Number(state?.shot_seq || 0);
            const last = state?.last_shot;
            if (seq > lastShotSeqSeen && last) {
                lastShotSeqSeen = seq;
                animState = {
                    startMs: performance.now(),
                    kickZone: Number(last.kick_zone),
                    diveZone: Number(last.dive_zone),
                    goal: Boolean(last.goal),
                    holdUntil: 0,
                };
            }
            canvasEl.style.cursor = canChoose ? 'pointer' : 'default';
        },
        destroy() {
            disposed = true;
            if (rafId) cancelAnimationFrame(rafId);
            canvasEl.removeEventListener('pointerup', onPointerUp);
            disposeScene();
        },
    };
}
