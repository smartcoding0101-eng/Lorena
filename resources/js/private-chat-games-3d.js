/**
 * Motor Ludo 3D en Three.js para el Chat Privado en Pareja.
 * Carga Three.js bajo demanda (dynamic import) e incluye caída automática
 * al renderer 2D si WebGL no está disponible en el dispositivo.
 */

const LUDO_PATH = [
    [1, 6], [2, 6], [3, 6], [4, 6], [5, 6],
    [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0],
    [7, 0], [8, 0],
    [8, 1], [8, 2], [8, 3], [8, 4], [8, 5],
    [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [14, 6],
    [14, 7], [14, 8],
    [13, 8], [12, 8], [11, 8], [10, 8], [9, 8],
    [8, 9], [8, 10], [8, 11], [8, 12], [8, 13], [8, 14],
    [7, 14], [6, 14],
    [6, 13], [6, 12], [6, 11], [6, 10], [6, 9],
    [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
    [0, 7], [0, 6],
];

const LUDO_HOME_LANES = {
    admin: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
    guest: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
};

const LUDO_BASE_SLOTS = {
    admin: [[1.45, 1.45], [1.45, 3.55], [3.55, 1.45], [3.55, 3.55]],
    guest: [[10.45, 10.45], [10.45, 12.55], [12.55, 10.45], [12.55, 12.55]],
};

const LUDO_SAFE_SQUARES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

// Orden de caras en BoxGeometry: [+X, -X, +Y, -Y, +Z, -Z] -> [3, 4, 1, 6, 2, 5]
const DICE_FACE_ORDER = [3, 4, 1, 6, 2, 5];
const DICE_TARGET_EULER = {
    1: { x: 0, z: 0 },
    2: { x: -Math.PI / 2, z: 0 },
    3: { x: 0, z: Math.PI / 2 },
    4: { x: 0, z: -Math.PI / 2 },
    5: { x: Math.PI / 2, z: 0 },
    6: { x: Math.PI, z: 0 },
};

function boardToWorld(col, row) {
    return { x: col - 7, z: row - 7 };
}

function getLogicalCoords(role, pos, idx) {
    const p = Number(pos);
    if (p === -1) {
        return LUDO_BASE_SLOTS[role][idx] || LUDO_BASE_SLOTS[role][0];
    }
    if (p >= 0 && p <= 50) {
        const offset = role === 'admin' ? 0 : 26;
        return LUDO_PATH[(offset + p) % 52];
    }
    if (p >= 51 && p <= 55) {
        return LUDO_HOME_LANES[role][p - 51] || [7, 7];
    }
    return role === 'admin' ? [6.3, 6.2] : [7.7, 7.8];
}

function buildDiceFaceTexture(THREE, value) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    const isSix = value === 6;
    ctx.fillStyle = isSix ? '#fff7ed' : '#fffdf9';
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = isSix ? '#f59e0b' : '#e2e8f0';
    ctx.lineWidth = isSix ? 14 : 10;
    ctx.strokeRect(8, 8, 240, 240);

    const pipsMap = {
        1: [[128, 128]],
        2: [[68, 68], [188, 188]],
        3: [[68, 68], [128, 128], [188, 188]],
        4: [[68, 68], [188, 68], [68, 188], [188, 188]],
        5: [[68, 68], [188, 68], [128, 128], [68, 188], [188, 188]],
        6: [[72, 62], [184, 62], [72, 128], [184, 128], [72, 194], [184, 194]],
    };

    const pips = pipsMap[value] || pipsMap[1];
    pips.forEach(([px, py]) => {
        ctx.beginPath();
        ctx.arc(px, py, isSix ? 22 : 21, 0, Math.PI * 2);
        ctx.fillStyle = isSix ? '#be185d' : (value === 1 ? '#e11d48' : '#1e293b');
        ctx.fill();
        ctx.beginPath();
        ctx.arc(px - 5, py - 5, 5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.38)';
        ctx.fill();
    });

    if (isSix) {
        ctx.fillStyle = '#b45309';
        ctx.font = 'bold 20px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SALIDA', 128, 236);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function buildStarTileTexture(THREE) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#d97706';
    ctx.font = 'bold 68px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', 64, 68);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function createPawnMesh(THREE, role, idx) {
    const isAdmin = role === 'admin';
    const mainColor = isAdmin ? 0xbe185d : 0x059669;
    const accentColor = isAdmin ? 0xf9a8d4 : 0x6ee7b7;

    const group = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({
        color: mainColor,
        roughness: 0.28,
        metalness: 0.18,
    });
    const capMat = new THREE.MeshStandardMaterial({
        color: accentColor,
        roughness: 0.22,
        metalness: 0.25,
    });

    const baseDisk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.12, 24), bodyMat);
    baseDisk.position.y = 0.06;
    baseDisk.castShadow = true;
    baseDisk.receiveShadow = true;
    group.add(baseDisk);

    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 0.36, 24), bodyMat);
    waist.position.y = 0.28;
    waist.castShadow = true;
    group.add(waist);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 24, 18), capMat);
    head.position.y = 0.54;
    head.castShadow = true;
    group.add(head);

    const haloMat = new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
    });
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.38, 0.52, 32), haloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.03;
    halo.visible = false;
    group.add(halo);

    group.userData = {
        role,
        idx,
        halo,
        bodyMat,
        head,
        isMovable: false,
    };
    group.traverse((child) => {
        child.userData.tokenRole = role;
        child.userData.tokenIdx = idx;
    });

    return group;
}

export async function createLudo3DSceneRenderer(canvasEl, {
    onTokenClick,
    onDiceClick,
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
        const gl = renderer.getContext();
        if (!gl) throw new Error('WebGL context unavailable');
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
    const camera = new THREE.PerspectiveCamera(41, 1, 0.1, 80);

    const CAMERA_VIEWS = {
        iso: { pos: new THREE.Vector3(0, 15.2, 11.6), target: new THREE.Vector3(0, 0, 0.35) },
        top: { pos: new THREE.Vector3(0, 19.6, 1.8), target: new THREE.Vector3(0, 0, 0) },
    };
    let viewMode = 'iso';
    const currentCamPos = CAMERA_VIEWS.iso.pos.clone();
    const currentCamTarget = CAMERA_VIEWS.iso.target.clone();
    camera.position.copy(currentCamPos);
    camera.lookAt(currentCamTarget);

    // Luces suaves estilo estudio romántico
    const ambient = new THREE.AmbientLight(0xfff1f2, 0.78);
    scene.add(ambient);

    const hemi = new THREE.HemisphereLight(0xffffff, 0x9d174d, 0.45);
    scene.add(hemi);

    const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.18);
    dirLight.position.set(8.5, 16.5, 10.5);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 38;
    const d = 9.5;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);

    // Base del tablero 3D
    const boardGroup = new THREE.Group();
    scene.add(boardGroup);

    const rimMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.48 });
    const rimMesh = new THREE.Mesh(new THREE.BoxGeometry(16.1, 0.46, 16.1), rimMat);
    rimMesh.position.y = -0.42;
    rimMesh.receiveShadow = true;
    boardGroup.add(rimMesh);

    const deckMat = new THREE.MeshStandardMaterial({ color: 0x831843, roughness: 0.55, metalness: 0.12 });
    const deckMesh = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.56, 15.6), deckMat);
    deckMesh.position.y = -0.32;
    deckMesh.receiveShadow = true;
    boardGroup.add(deckMesh);

    // 4 bases de esquina (6x6)
    const addCornerYard = (startCol, startRow, outerHex, innerHex, slots) => {
        const center = boardToWorld(startCol + 2.5, startRow + 2.5);
        const outer = new THREE.Mesh(
            new THREE.BoxGeometry(5.86, 0.12, 5.86),
            new THREE.MeshStandardMaterial({ color: outerHex, roughness: 0.6 })
        );
        outer.position.set(center.x, -0.01, center.z);
        outer.receiveShadow = true;
        boardGroup.add(outer);

        const inner = new THREE.Mesh(
            new THREE.BoxGeometry(4.2, 0.08, 4.2),
            new THREE.MeshStandardMaterial({ color: innerHex, roughness: 0.45 })
        );
        inner.position.set(center.x, 0.04, center.z);
        inner.receiveShadow = true;
        boardGroup.add(inner);

        if (Array.isArray(slots)) {
            const sockMat = new THREE.MeshStandardMaterial({ color: outerHex, roughness: 0.4 });
            slots.forEach(([sc, sr]) => {
                const w = boardToWorld(sc, sr);
                const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 0.05, 24), sockMat);
                sock.position.set(w.x, 0.075, w.z);
                sock.receiveShadow = true;
                boardGroup.add(sock);
            });
        }
    };

    addCornerYard(0, 0, 0xf472b6, 0xfdf2f8, LUDO_BASE_SLOTS.admin);
    addCornerYard(9, 9, 0x34d399, 0xecfdf5, LUDO_BASE_SLOTS.guest);
    addCornerYard(9, 0, 0xfbbf24, 0xfffbeb, null);
    addCornerYard(0, 9, 0xa78bfa, 0xf5f3ff, null);

    // 52 casillas del recorrido
    const starTex = buildStarTileTexture(THREE);
    const tileGeo = new THREE.BoxGeometry(0.92, 0.11, 0.92);
    const normalTileMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
    const adminStartMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.4 });
    const guestStartMat = new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.4 });
    const safeTileMat = new THREE.MeshStandardMaterial({ map: starTex, roughness: 0.42 });

    LUDO_PATH.forEach(([col, row], i) => {
        const w = boardToWorld(col, row);
        let mat = normalTileMat;
        if (i === 0) mat = adminStartMat;
        else if (i === 26) mat = guestStartMat;
        else if (LUDO_SAFE_SQUARES.has(i)) mat = safeTileMat;
        const tile = new THREE.Mesh(tileGeo, mat);
        tile.position.set(w.x, 0.0, w.z);
        tile.receiveShadow = true;
        boardGroup.add(tile);
    });

    // Pasillos hacia la meta
    const adminLaneMat = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.45 });
    LUDO_HOME_LANES.admin.forEach(([col, row]) => {
        const w = boardToWorld(col, row);
        const tile = new THREE.Mesh(tileGeo, adminLaneMat);
        tile.position.set(w.x, 0.0, w.z);
        tile.receiveShadow = true;
        boardGroup.add(tile);
    });

    const guestLaneMat = new THREE.MeshStandardMaterial({ color: 0x6ee7b7, roughness: 0.45 });
    LUDO_HOME_LANES.guest.forEach(([col, row]) => {
        const w = boardToWorld(col, row);
        const tile = new THREE.Mesh(tileGeo, guestLaneMat);
        tile.position.set(w.x, 0.0, w.z);
        tile.receiveShadow = true;
        boardGroup.add(tile);
    });

    // Meta central (3x3) y pedestal para el dado 3D
    const goalPad = new THREE.Mesh(
        new THREE.BoxGeometry(2.86, 0.14, 2.86),
        new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.35, metalness: 0.25 })
    );
    goalPad.position.set(0, 0.02, 0);
    goalPad.receiveShadow = true;
    boardGroup.add(goalPad);

    const dicePedestalRing = new THREE.Mesh(
        new THREE.RingGeometry(0.88, 1.05, 36),
        new THREE.MeshBasicMaterial({ color: 0xbe185d, side: THREE.DoubleSide, transparent: true, opacity: 0.45 })
    );
    dicePedestalRing.rotation.x = -Math.PI / 2;
    dicePedestalRing.position.set(0, 0.1, 0);
    boardGroup.add(dicePedestalRing);

    // Dado 3D con caras reales 1..6
    const diceMaterials = DICE_FACE_ORDER.map((faceVal) => new THREE.MeshStandardMaterial({
        map: buildDiceFaceTexture(THREE, faceVal),
        roughness: 0.28,
        metalness: 0.06,
    }));
    const diceMesh = new THREE.Mesh(new THREE.BoxGeometry(1.22, 1.22, 1.22), diceMaterials);
    diceMesh.position.set(0, 0.86, 0);
    diceMesh.castShadow = true;
    diceMesh.receiveShadow = true;
    diceMesh.userData.isDice = true;
    scene.add(diceMesh);

    const diceAnim = {
        active: false,
        optimistic: false,
        startMs: 0,
        durationMs: 680,
        startRot: { x: 0, y: 0, z: 0 },
        targetRot: { x: 0, y: 0, z: 0 },
        targetFace: 1,
    };

    // Fichas 3D (4 Admin + 4 Guest)
    const tokenMeshes = { admin: [], guest: [] };
    const tokenMotions = { admin: [], guest: [] };
    const lastLogicalPos = { admin: [-1, -1, -1, -1], guest: [-1, -1, -1, -1] };

    ['admin', 'guest'].forEach((role) => {
        for (let i = 0; i < 4; i++) {
            const mesh = createPawnMesh(THREE, role, i);
            const [col, row] = getLogicalCoords(role, -1, i);
            const w = boardToWorld(col, row);
            mesh.position.set(w.x, 0.1, w.z);
            scene.add(mesh);
            tokenMeshes[role].push(mesh);
            tokenMotions[role].push({
                waypoints: [],
                segStartMs: 0,
                segDurationMs: 120,
                fromX: w.x,
                fromZ: w.z,
                toX: w.x,
                toZ: w.z,
                hopHeight: 0.55,
            });
        }
    });

    // Raycaster para clicks/taps en fichas y dado
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos = null;

    const onPointerDown = (e) => {
        pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e) => {
        if (pointerDownPos) {
            const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
            pointerDownPos = null;
            if (dist > 14) return;
        }
        const rect = canvasEl.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNdc, camera);

        const targets = [...tokenMeshes.admin, ...tokenMeshes.guest, diceMesh];
        const hits = raycaster.intersectObjects(targets, true);
        if (!hits.length) return;

        for (const hit of hits) {
            const ud = hit.object.userData || {};
            if (ud.tokenRole && ud.tokenIdx !== undefined) {
                const group = tokenMeshes[ud.tokenRole]?.[ud.tokenIdx];
                if (group?.userData?.isMovable) {
                    onTokenClick?.(ud.tokenIdx);
                    return;
                }
            }
            if (hit.object === diceMesh || ud.isDice) {
                if (canRollNow) {
                    onDiceClick?.();
                    return;
                }
            }
        }
    };

    const onPointerMove = (e) => {
        const rect = canvasEl.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects([...tokenMeshes.admin, ...tokenMeshes.guest, diceMesh], true);
        let clickable = false;
        for (const hit of hits) {
            const ud = hit.object.userData || {};
            if (ud.tokenRole && ud.tokenIdx !== undefined) {
                if (tokenMeshes[ud.tokenRole]?.[ud.tokenIdx]?.userData?.isMovable) {
                    clickable = true;
                    break;
                }
            }
            if ((hit.object === diceMesh || ud.isDice) && canRollNow) {
                clickable = true;
                break;
            }
        }
        canvasEl.style.cursor = clickable ? 'pointer' : 'default';
    };

    canvasEl.addEventListener('pointerdown', onPointerDown);
    canvasEl.addEventListener('pointerup', onPointerUp);
    canvasEl.addEventListener('pointermove', onPointerMove);

    // ResizeObserver para responsive Hi-DPI sin distorsión
    const syncSize = () => {
        const host = canvasEl.parentElement;
        const size = Math.max(240, Math.min(host?.clientWidth || 390, 460));
        renderer.setSize(size, size, false);
        camera.aspect = 1;
        camera.updateProjectionMatrix();
    };
    syncSize();
    const ro = new ResizeObserver(syncSize);
    if (canvasEl.parentElement) ro.observe(canvasEl.parentElement);

    let lastRollSeqSeen = null;
    let canRollNow = false;
    let rafId = null;
    let disposed = false;

    const triggerDiceSpin = (faceValue, optimistic = false) => {
        const face = Math.min(6, Math.max(1, Number(faceValue) || 1));
        const target = DICE_TARGET_EULER[face] || DICE_TARGET_EULER[1];
        const spinsX = Math.PI * 2 * (optimistic ? 2 : 3);
        const spinsZ = Math.PI * 2 * 2;
        diceAnim.active = true;
        diceAnim.optimistic = optimistic;
        diceAnim.startMs = performance.now();
        diceAnim.durationMs = optimistic ? 950 : 660;
        diceAnim.targetFace = face;
        diceAnim.startRot = {
            x: diceMesh.rotation.x,
            y: diceMesh.rotation.y,
            z: diceMesh.rotation.z,
        };
        diceAnim.targetRot = {
            x: target.x + spinsX,
            y: 0,
            z: target.z + spinsZ,
        };
    };

    const queueTokenSteps = (role, idx, fromPos, toPos, coordMap) => {
        const motion = tokenMotions[role][idx];
        const mesh = tokenMeshes[role][idx];
        const steps = [];

        if (fromPos >= 0 && toPos > fromPos && toPos <= 56) {
            for (let p = fromPos + 1; p <= toPos; p++) {
                const [c, r] = getLogicalCoords(role, p, idx);
                const w = boardToWorld(c, r);
                steps.push({ x: w.x, z: w.z, hopHeight: 0.56, duration: 105 });
            }
        } else {
            const [c, r] = getLogicalCoords(role, toPos, idx);
            const w = boardToWorld(c, r);
            const isEntering = fromPos === -1 && toPos === 0;
            steps.push({
                x: w.x,
                z: w.z,
                hopHeight: isEntering ? 1.25 : 0.9,
                duration: isEntering ? 320 : 280,
            });
        }

        // Aplicar offset de apilamiento al último destino si comparte casilla
        if (steps.length > 0 && coordMap) {
            const last = steps[steps.length - 1];
            const key = `${Math.round(last.x * 2)}:${Math.round(last.z * 2)}`;
            const group = coordMap.get(key) || [];
            if (group.length > 1) {
                const slotIdx = group.findIndex((item) => item.role === role && item.idx === idx);
                if (slotIdx >= 0) {
                    const angle = (slotIdx / group.length) * Math.PI * 2;
                    last.x += Math.cos(angle) * 0.21;
                    last.z += Math.sin(angle) * 0.21;
                }
            }
        }

        motion.waypoints = steps;
        const first = steps.shift();
        if (first) {
            motion.fromX = mesh.position.x;
            motion.fromZ = mesh.position.z;
            motion.toX = first.x;
            motion.toZ = first.z;
            motion.hopHeight = first.hopHeight;
            motion.segDurationMs = first.duration;
            motion.segStartMs = performance.now();
        }
    };

    const tick = (now) => {
        if (disposed) return;
        rafId = requestAnimationFrame(tick);

        // Transición suave de cámara (Iso <-> Top)
        const desiredCam = CAMERA_VIEWS[viewMode] || CAMERA_VIEWS.iso;
        currentCamPos.lerp(desiredCam.pos, 0.11);
        currentCamTarget.lerp(desiredCam.target, 0.11);
        camera.position.copy(currentCamPos);
        camera.lookAt(currentCamTarget);

        // Animación del dado 3D
        if (diceAnim.active) {
            const rawT = Math.min(1, (now - diceAnim.startMs) / diceAnim.durationMs);
            const ease = 1 - Math.pow(1 - rawT, 3);
            diceMesh.rotation.x = diceAnim.startRot.x + (diceAnim.targetRot.x - diceAnim.startRot.x) * ease;
            diceMesh.rotation.y = diceAnim.startRot.y + (diceAnim.targetRot.y - diceAnim.startRot.y) * ease;
            diceMesh.rotation.z = diceAnim.startRot.z + (diceAnim.targetRot.z - diceAnim.startRot.z) * ease;

            // Salto parabólico con pequeño rebote al aterrizar
            const arc = rawT < 0.8
                ? Math.sin((rawT / 0.8) * Math.PI) * 2.25
                : Math.sin(((rawT - 0.8) / 0.2) * Math.PI) * 0.34;
            diceMesh.position.y = 0.86 + arc;

            const pulse = rawT > 0.85 && diceAnim.targetFace === 6
                ? 1 + Math.sin(((rawT - 0.85) / 0.15) * Math.PI) * 0.18
                : 1;
            diceMesh.scale.setScalar(pulse);

            if (rawT >= 1) {
                if (diceAnim.optimistic) {
                    // Mantener giro suave hasta que llegue la respuesta del servidor
                    diceAnim.startMs = now;
                } else {
                    diceAnim.active = false;
                    const finalEuler = DICE_TARGET_EULER[diceAnim.targetFace] || DICE_TARGET_EULER[1];
                    diceMesh.rotation.set(finalEuler.x, 0, finalEuler.z);
                    diceMesh.position.y = 0.86;
                    diceMesh.scale.setScalar(1);
                }
            }
        } else if (canRollNow) {
            // Sutil flotado invitando a tirar el dado
            diceMesh.position.y = 0.92 + Math.sin(now * 0.005) * 0.08;
            dicePedestalRing.material.opacity = 0.35 + Math.sin(now * 0.006) * 0.25;
        } else {
            diceMesh.position.y = 0.86;
            dicePedestalRing.material.opacity = 0.3;
        }

        // Animación de saltos paso a paso de fichas y halo dorado de fichas legales
        ['admin', 'guest'].forEach((role) => {
            for (let i = 0; i < 4; i++) {
                const mesh = tokenMeshes[role][i];
                const motion = tokenMotions[role][i];
                if (motion.segStartMs > 0) {
                    const t = Math.min(1, (now - motion.segStartMs) / motion.segDurationMs);
                    const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
                    mesh.position.x = motion.fromX + (motion.toX - motion.fromX) * ease;
                    mesh.position.z = motion.fromZ + (motion.toZ - motion.fromZ) * ease;
                    mesh.position.y = 0.1 + Math.sin(t * Math.PI) * motion.hopHeight;
                    if (t >= 1) {
                        if (motion.waypoints.length > 0) {
                            const next = motion.waypoints.shift();
                            motion.fromX = motion.toX;
                            motion.fromZ = motion.toZ;
                            motion.toX = next.x;
                            motion.toZ = next.z;
                            motion.hopHeight = next.hopHeight;
                            motion.segDurationMs = next.duration;
                            motion.segStartMs = now;
                        } else {
                            motion.segStartMs = 0;
                            mesh.position.set(motion.toX, 0.1, motion.toZ);
                        }
                    }
                } else if (mesh.userData.isMovable) {
                    mesh.position.y = 0.14 + Math.abs(Math.sin(now * 0.006 + i)) * 0.16;
                } else {
                    mesh.position.y = 0.1;
                }

                const halo = mesh.userData.halo;
                if (halo) {
                    halo.visible = Boolean(mesh.userData.isMovable);
                    if (halo.visible) {
                        const s = 1 + Math.sin(now * 0.008 + i) * 0.14;
                        halo.scale.set(s, s, 1);
                    }
                }
            }
        });

        renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(tick);

    return {
        update(state, myRole, myTurn) {
            const tokens = state?.tokens || { admin: [-1, -1, -1, -1], guest: [-1, -1, -1, -1] };
            const dice = state?.dice ?? null;
            const lastDice = state?.last_dice ?? null;
            const rollSeq = Number(state?.roll_seq ?? 0);
            const legal = Array.isArray(state?.legal_tokens) ? state.legal_tokens : [];

            canRollNow = Boolean(myTurn && dice === null);

            // Detectar nueva tirada del servidor y hacer girar el dado 3D hacia el número real (1..6)
            if (rollSeq > 0 && rollSeq !== lastRollSeqSeen) {
                const isFirstLoad = lastRollSeqSeen === null;
                lastRollSeqSeen = rollSeq;
                const face = dice ?? lastDice ?? 1;
                if (isFirstLoad && !diceAnim.optimistic) {
                    const e = DICE_TARGET_EULER[face] || DICE_TARGET_EULER[1];
                    diceMesh.rotation.set(e.x, 0, e.z);
                } else {
                    triggerDiceSpin(face, false);
                }
            } else if (lastRollSeqSeen === null) {
                lastRollSeqSeen = rollSeq;
                if (lastDice || dice) {
                    const e = DICE_TARGET_EULER[dice ?? lastDice] || DICE_TARGET_EULER[1];
                    diceMesh.rotation.set(e.x, 0, e.z);
                }
            }

            // Mapa de apilamiento por coordenada final
            const coordMap = new Map();
            ['admin', 'guest'].forEach((role) => {
                (tokens[role] || [-1, -1, -1, -1]).forEach((pos, idx) => {
                    const [c, r] = getLogicalCoords(role, pos, idx);
                    const w = boardToWorld(c, r);
                    const key = `${Math.round(w.x * 2)}:${Math.round(w.z * 2)}`;
                    const list = coordMap.get(key) || [];
                    list.push({ role, idx, x: w.x, z: w.z });
                    coordMap.set(key, list);
                });
            });

            ['admin', 'guest'].forEach((role) => {
                const arr = tokens[role] || [-1, -1, -1, -1];
                for (let idx = 0; idx < 4; idx++) {
                    const pos = Number(arr[idx]);
                    const prev = Number(lastLogicalPos[role][idx]);
                    const mesh = tokenMeshes[role][idx];
                    mesh.userData.isMovable = Boolean(myTurn && dice !== null && role === myRole && legal.includes(idx));

                    if (pos !== prev) {
                        lastLogicalPos[role][idx] = pos;
                        queueTokenSteps(role, idx, prev, pos, coordMap);
                    } else if (tokenMotions[role][idx].segStartMs === 0) {
                        // Asegurar ajuste fino de apilamiento si otra ficha llegó/salió de la misma casilla
                        const [c, r] = getLogicalCoords(role, pos, idx);
                        const w = boardToWorld(c, r);
                        const key = `${Math.round(w.x * 2)}:${Math.round(w.z * 2)}`;
                        const group = coordMap.get(key) || [];
                        let tx = w.x;
                        let tz = w.z;
                        if (group.length > 1) {
                            const slotIdx = group.findIndex((item) => item.role === role && item.idx === idx);
                            if (slotIdx >= 0) {
                                const angle = (slotIdx / group.length) * Math.PI * 2;
                                tx += Math.cos(angle) * 0.21;
                                tz += Math.sin(angle) * 0.21;
                            }
                        }
                        mesh.position.x = tx;
                        mesh.position.z = tz;
                    }
                }
            });
        },
        startOptimisticSpin() {
            triggerDiceSpin(Math.floor(Math.random() * 6) + 1, true);
        },
        toggleView() {
            viewMode = viewMode === 'iso' ? 'top' : 'iso';
            return viewMode;
        },
        getViewMode() {
            return viewMode;
        },
        destroy() {
            disposed = true;
            if (rafId) cancelAnimationFrame(rafId);
            ro.disconnect();
            canvasEl.removeEventListener('pointerdown', onPointerDown);
            canvasEl.removeEventListener('pointerup', onPointerUp);
            canvasEl.removeEventListener('pointermove', onPointerMove);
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
        },
    };
}
