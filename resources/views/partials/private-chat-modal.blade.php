<!-- Modal de Chat Privado 1-a-1 estilo WhatsApp (Admin & Invitado con Emparejamiento) -->
<dialog class="private-chat-dialog" id="private-chat-dialog" aria-labelledby="pchat-title">
    <div class="pchat-shell">
        <!-- VISTA 1: EMPAREJAMIENTO POR CONTRASEÑA -->
        <div class="pchat-pairing-view" id="pchat-pairing-view">
            <header class="pchat-pair-header">
                <div class="pchat-pair-badge">
                    <span class="pchat-lock-icon">🔐</span>
                    <span>CHAT PRIVADO 1-A-1 · EMPAREJAMIENTO</span>
                </div>
                <div class="pchat-pair-actions">
                    <button type="button" class="pchat-ctrl-btn pchat-pair-ctrl-btn" id="pchat-install-app-btn" title="Crear acceso directo en tu celular" aria-label="Instalar acceso directo">📲</button>
                    <button type="button" class="pchat-ctrl-btn pchat-pair-ctrl-btn" id="pchat-minimize-pair-btn" title="Minimizar chat" aria-label="Minimizar chat">—</button>
                    <button type="button" class="pchat-ctrl-btn pchat-pair-ctrl-btn" id="pchat-maximize-pair-btn" title="Maximizar chat" aria-label="Maximizar chat" aria-pressed="false">⛶</button>
                    <button type="button" class="pchat-close-btn" id="pchat-close-pair-btn" aria-label="Cerrar chat privado">✕</button>
                </div>
            </header>

            <div class="pchat-pair-body">
                <div class="pchat-pair-hero">
                    <span class="pchat-hero-bubble">💬</span>
                    <h3 id="pchat-title">Sala Privada de Conversación</h3>
                    <p>Ingresa la contraseña de emparejamiento para desbloquear tu historial guardado estilo WhatsApp.</p>
                </div>

                <form id="pchat-pair-form" class="pchat-pair-form">
                    <div class="pchat-role-selector" role="radiogroup" aria-label="Selecciona tu perfil">
                        <label class="pchat-role-option">
                            <input type="radio" name="role" value="admin" id="pchat-role-admin">
                            <span class="pchat-role-card">
                                <strong>👑 Administrador</strong>
                                <small>Tu lado del chat</small>
                            </span>
                        </label>
                        <label class="pchat-role-option">
                            <input type="radio" name="role" value="guest" id="pchat-role-guest" checked>
                            <span class="pchat-role-card">
                                <strong>🌹 Invitado</strong>
                                <small>El lado de ella</small>
                            </span>
                        </label>
                    </div>

                    <div class="pchat-field">
                        <label for="pchat-pair-name">Nombre visible (opcional)</label>
                        <input type="text" id="pchat-pair-name" name="display_name" maxlength="80" placeholder="Ej. Carla Lorena o Administrador" autocomplete="name">
                    </div>

                    <div class="pchat-field">
                        <label for="pchat-pair-password">Contraseña de emparejamiento</label>
                        <div class="pchat-password-wrap">
                            <input type="password" id="pchat-pair-password" name="password" maxlength="255" placeholder="Ingresa la contraseña de acceso..." required autocomplete="current-password">
                            <button type="button" class="pchat-toggle-pwd" id="pchat-toggle-pwd" aria-label="Mostrar u ocultar contraseña">👁️</button>
                        </div>
                    </div>

                    <p class="pchat-pair-error" id="pchat-pair-error" hidden></p>

                    <button type="submit" class="pchat-pair-submit" id="pchat-pair-submit">
                        <span>🔓 Emparejar y Entrar al Chat</span>
                    </button>
                </form>
            </div>
        </div>

        <!-- VISTA 2: SALA DE CHAT ESTILO WHATSAPP -->
        <div class="pchat-room-view" id="pchat-room-view" hidden>
            <header class="pchat-room-header">
                <div class="pchat-room-peer">
                    <div class="pchat-peer-avatar-wrap">
                        <span class="pchat-peer-avatar" id="pchat-peer-avatar">🌹</span>
                        <span class="pchat-peer-online-dot" id="pchat-peer-online-dot" aria-hidden="true"></span>
                    </div>
                    <div class="pchat-peer-meta">
                        <div class="pchat-peer-name-row">
                            <strong id="pchat-peer-name">Chat Privado</strong>
                            <span class="pchat-role-chip" id="pchat-my-role-chip">Admin</span>
                        </div>
                        <span class="pchat-peer-status" id="pchat-peer-status">conectando...</span>
                    </div>
                </div>

                <div class="pchat-room-actions">
                    <div class="pchat-primary-actions">
                        <button type="button" class="pchat-hdr-btn" id="pchat-call-audio-btn" title="Llamada de voz" aria-label="Llamada de voz">
                            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                        </button>
                        <button type="button" class="pchat-hdr-btn" id="pchat-call-video-btn" title="Videollamada" aria-label="Videollamada">
                            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>
                        </button>
                        <button type="button" class="pchat-hdr-btn" id="pchat-music-btn" title="Música MP3 sincronizada juntos" aria-label="Música MP3 sincronizada">
                            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
                        </button>
                        <button type="button" class="pchat-hdr-btn" id="pchat-theater-btn" title="Cine sincronizado y pantalla" aria-label="Cine y compartir pantalla">
                            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>
                        </button>

                        <div class="pchat-more-wrap" id="pchat-more-wrap">
                            <button type="button" class="pchat-hdr-btn" id="pchat-more-btn" title="Más opciones del chat" aria-label="Más opciones" aria-expanded="false" aria-controls="pchat-more-menu">
                                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/></svg>
                            </button>
                            <div class="pchat-more-menu" id="pchat-more-menu" role="menu" hidden>
                                <button type="button" class="pchat-menu-item" id="pchat-more-games-btn" role="menuitem">
                                    <span class="pchat-menu-icon" aria-hidden="true">🎮</span>
                                    <span>Juegos 3D en pareja (12)</span>
                                    <span class="pchat-menu-status-dot" id="pchat-games-menu-dot" aria-hidden="true"></span>
                                </button>
                                <button type="button" class="pchat-menu-item" id="pchat-voice-call-btn" role="menuitem">
                                    <span class="pchat-menu-icon" aria-hidden="true">🎙️</span>
                                    <span>Audio compartido (Cine)</span>
                                </button>
                                <button type="button" class="pchat-menu-item" id="pchat-search-btn" role="menuitem">
                                    <span class="pchat-menu-icon" aria-hidden="true">🔍</span>
                                    <span>Buscar mensajes</span>
                                </button>
                                <button type="button" class="pchat-menu-item" id="pchat-push-btn" role="menuitem">
                                    <span class="pchat-menu-icon" aria-hidden="true">🔔</span>
                                    <span>Notificaciones</span>
                                    <span class="pchat-menu-status-dot" aria-hidden="true"></span>
                                </button>
                                <div class="pchat-menu-divider" role="separator"></div>
                                <button type="button" class="pchat-menu-item" id="pchat-theme-btn" role="menuitem">
                                    <span class="pchat-menu-icon" aria-hidden="true">🎨</span>
                                    <span>Mis colores del chat</span>
                                </button>
                                <button type="button" class="pchat-menu-item" id="pchat-wallpaper-btn" role="menuitem">
                                    <span class="pchat-menu-icon" aria-hidden="true">🖼️</span>
                                    <span>Fondo de pantalla</span>
                                </button>
                                <div class="pchat-menu-divider" role="separator"></div>
                                <button type="button" class="pchat-menu-item" id="pchat-quick-hide-btn" role="menuitem">
                                    <span class="pchat-menu-icon" aria-hidden="true">🫣</span>
                                    <span>Ocultar rápido</span>
                                </button>
                                <button type="button" class="pchat-menu-item is-danger" id="pchat-unpair-btn" role="menuitem">
                                    <span class="pchat-menu-icon" aria-hidden="true">🔒</span>
                                    <span>Bloquear / Cerrar sesión</span>
                                </button>
                            </div>
                        </div>
                    </div>

                    <span class="pchat-hdr-divider" aria-hidden="true"></span>

                    <div class="pchat-window-actions">
                        <button type="button" class="pchat-hdr-btn is-win" id="pchat-minimize-room-btn" title="Minimizar chat" aria-label="Minimizar chat">
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/></svg>
                        </button>
                        <button type="button" class="pchat-hdr-btn is-win is-maximize-btn" id="pchat-maximize-room-btn" title="Maximizar chat" aria-label="Maximizar chat" aria-pressed="false">
                            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>
                        </button>
                        <button type="button" class="pchat-hdr-btn is-win is-close" id="pchat-close-room-btn" title="Cerrar ventana" aria-label="Cerrar ventana">
                            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                        </button>
                    </div>
                </div>
            </header>

            <!-- Barra compacta de Llamada Minimizada (visible dentro del chat en Top Layer) -->
            <div class="pchat-room-call-banner" id="pchat-room-call-banner" hidden role="region" aria-label="Llamada en curso">
                <button type="button" class="pchat-rcall-restore" id="pchat-rcall-restore-btn" title="Volver a pantalla de llamada">
                    <span class="pchat-vcall-pulse" aria-hidden="true"></span>
                    <strong id="pchat-rcall-label">📞 En llamada</strong>
                    <span class="pchat-rcall-timer" id="pchat-rcall-timer">00:00</span>
                </button>
                <div class="pchat-rcall-actions">
                    <button type="button" class="pchat-rcall-btn" id="pchat-rcall-mute-btn" title="Silenciar micrófono" aria-label="Silenciar micrófono">🎙️</button>
                    <button type="button" class="pchat-rcall-btn" id="pchat-rcall-speaker-btn" title="Activar o desactivar altavoz" aria-label="Altavoz" aria-pressed="false">🔈</button>
                    <button type="button" class="pchat-rcall-btn is-hangup" id="pchat-rcall-hangup-btn" title="Colgar llamada" aria-label="Colgar llamada">☎️ Colgar</button>
                </div>
            </div>

            <!-- Aviso amigable para activar notificaciones Push de mensajes y llamadas -->
            <div class="pchat-push-prompt-bar" id="pchat-push-prompt-bar" hidden>
                <span class="pchat-push-prompt-text" id="pchat-push-prompt-text">🔔 Activa las notificaciones para enterarte cuando te escriban o llamen.</span>
                <div class="pchat-push-prompt-actions">
                    <button type="button" class="pchat-push-prompt-btn" id="pchat-push-prompt-enable">Activar avisos</button>
                    <button type="button" class="pchat-ctx-close" id="pchat-push-prompt-dismiss" aria-label="Ocultar aviso">✕</button>
                </div>
            </div>

            <!-- Barra de Búsqueda en el historial del chat -->
            <div class="pchat-search-bar" id="pchat-search-bar" hidden>
                <div class="pchat-search-input-row">
                    <input type="search" id="pchat-search-input" class="pchat-search-input" placeholder="Buscar mensaje en el historial..." autocomplete="off">
                    <button type="button" class="pchat-ctx-close" id="pchat-search-close" aria-label="Cerrar búsqueda">✕</button>
                </div>
                <div class="pchat-search-results" id="pchat-search-results" hidden></div>
            </div>

            <!-- Banner de Mensaje Fijado (Pinned) -->
            <div class="pchat-pinned-bar" id="pchat-pinned-bar" hidden>
                <button type="button" class="pchat-pinned-jump" id="pchat-pinned-jump" title="Ir al mensaje fijado">
                    <span aria-hidden="true">📌</span>
                    <div class="pchat-pinned-text">
                        <strong id="pchat-pinned-author">Mensaje fijado</strong>
                        <small id="pchat-pinned-snippet"></small>
                    </div>
                </button>
                <button type="button" class="pchat-ctx-close" id="pchat-pinned-unpin" title="Desfijar mensaje" aria-label="Desfijar mensaje">✕</button>
            </div>

            <!-- Barra en vivo de Sala de Voz Bidireccional (Hablar / Cantar juntos + Cine simultáneo) -->
            <div class="pchat-voice-call-bar" id="pchat-voice-call-bar" hidden>
                <div class="pchat-vcall-left">
                    <span class="pchat-vcall-pulse" aria-hidden="true"></span>
                    <div class="pchat-vcall-info">
                        <strong id="pchat-vcall-status">Audio en vivo</strong>
                        <div class="pchat-vcall-meta">
                            <span class="pchat-vcall-meter" aria-hidden="true"><span id="pchat-vcall-meter-fill"></span></span>
                            <span class="pchat-vcall-net-pill" id="pchat-vcall-net-pill" hidden></span>
                            <span class="pchat-vcall-peer-muted" id="pchat-vcall-peer-muted" hidden>🔇 Pareja silenciada</span>
                        </div>
                    </div>
                </div>
                <div class="pchat-vcall-actions">
                    <label class="pchat-vcall-vol-wrap" id="pchat-vcall-vol-wrap" title="Volumen de la voz de tu pareja (hasta 200%)" hidden>
                        <span aria-hidden="true">🔊</span>
                        <input type="range" id="pchat-vcall-volume" min="0" max="2" step="0.05" value="1.25">
                    </label>
                    <button type="button" class="pchat-vcall-btn is-join" id="pchat-vcall-join-btn" hidden>🎧 Unirse y hablar</button>
                    <button type="button" class="pchat-vcall-btn is-unblock" id="pchat-vcall-unblock-btn" hidden>🔊 Activar sonido</button>
                    <button type="button" class="pchat-vcall-btn" id="pchat-vcall-mute-btn" hidden>🎙️ Mic activo</button>
                    <button type="button" class="pchat-vcall-btn" id="pchat-vcall-speaker-btn" aria-pressed="true" title="Cambiar entre altavoz o auricular" hidden>🔊 Altavoz</button>
                    <button type="button" class="pchat-vcall-btn" id="pchat-vcall-mode-btn" hidden>🗣️ Voz Nítida</button>
                    <button type="button" class="pchat-vcall-btn" id="pchat-vcall-duck-btn" title="Mantener música al 100% o bajarla al hablar" hidden>🎚️ Música 100%</button>
                    <button type="button" class="pchat-vcall-btn is-hangup" id="pchat-vcall-hangup-btn" title="Salir de voz en vivo" aria-label="Colgar audio en vivo" hidden>☎️ Salir</button>
                </div>
            </div>

            <!-- Panel Selector: Cine Sincronizado (Watch Party) y Compartir Pantalla -->
            <div class="pchat-theater-panel" id="pchat-theater-panel" hidden>
                <div class="pchat-wp-row">
                    <div class="pchat-wp-info">
                        <strong>🎬 Ver Película Juntos & Pantalla en Vivo</strong>
                        <small>Cine sincronizado (PC y móvil) o pantalla compartida WebRTC</small>
                    </div>
                    <button type="button" class="pchat-ctx-close" id="pchat-theater-panel-close" aria-label="Cerrar panel de cine">✕</button>
                </div>

                <form id="pchat-theater-wp-form" class="pchat-theater-wp-form">
                    <input type="text" id="pchat-theater-url-input" class="pchat-theater-input" placeholder="Busca canción/karaoke (ej. Reik) o pega enlace YouTube / .mp4..." required autocomplete="off">
                    <input type="text" id="pchat-theater-title-input" class="pchat-theater-input is-title" maxlength="120" placeholder="Título (opcional)">
                    <button type="button" class="pchat-theater-search-btn" id="pchat-theater-search-btn" title="Buscar canciones y videos en YouTube">🔍 Buscar</button>
                    <button type="button" class="pchat-theater-queue-btn" id="pchat-theater-queue-add-btn" title="Agregar enlace a la cola compartida">＋ Cola</button>
                    <button type="submit" class="pchat-theater-primary-btn" id="pchat-theater-play-btn">🍿 Ver juntos</button>
                </form>

                <!-- Resultados de búsqueda directa de YouTube -->
                <div class="pchat-theater-search-results" id="pchat-theater-search-results" hidden></div>

                <div class="pchat-theater-rtc-row">
                    <button type="button" class="pchat-theater-rtc-btn" id="pchat-btn-share-screen" title="Capturar pantalla o pestaña con audio (PC/Laptop)">🖥️ Compartir Pantalla (PC)</button>
                    <label class="pchat-theater-rtc-btn is-secondary" title="Transmitir un video guardado en tu dispositivo en vivo">
                        <span>📱 Transmitir video local</span>
                        <input type="file" id="pchat-local-stream-input" accept="video/mp4,video/webm,video/quicktime" hidden>
                    </label>
                </div>
            </div>

            <!-- Reproductor MP3 Sincronizado dentro del Chat (Copia con 6 audios visibles + segundo plano) -->
            <section class="pchat-music-panel" id="pchat-music-panel" hidden aria-label="Reproductor MP3 Sincronizado del Chat">
                <div class="pchat-mp-header">
                    <div class="pchat-mp-header-left">
                        <div class="pchat-mp-vinyl" id="pchat-mp-vinyl" aria-hidden="true"><span>🎵</span></div>
                        <div class="pchat-mp-heading">
                            <span class="pchat-mp-eyebrow">🎧 MÚSICA JUNTOS · TIEMPO REAL</span>
                            <strong class="pchat-mp-title" id="pchat-mp-title">Elige un MP3 de la lista guardada</strong>
                            <small class="pchat-mp-status" id="pchat-mp-status">Sincronizado para ambos (funciona en segundo plano)</small>
                        </div>
                    </div>
                    <div class="pchat-mp-header-actions">
                        <span class="pchat-mp-sync-pill" id="pchat-mp-sync-pill">🟢 Listo</span>
                        <button type="button" class="pchat-ctx-close" id="pchat-mp-close-btn" title="Minimizar reproductor (sigue sonando)" aria-label="Minimizar reproductor">—</button>
                    </div>
                </div>

                <div class="pchat-mp-transport">
                    <div class="pchat-mp-progress-row">
                        <span class="pchat-mp-time" id="pchat-mp-cur-time">0:00</span>
                        <input type="range" id="pchat-mp-seek" class="pchat-mp-seek" min="0" max="100" step="0.2" value="0" aria-label="Progreso de canción">
                        <span class="pchat-mp-time" id="pchat-mp-dur-time">0:00</span>
                    </div>
                    <div class="pchat-mp-btns-row">
                        <div class="pchat-mp-btns-main">
                            <button type="button" class="pchat-mp-ctrl" id="pchat-mp-prev-btn" title="Canción anterior" aria-label="Anterior">⏮</button>
                            <button type="button" class="pchat-mp-play-btn" id="pchat-mp-play-btn" title="Reproducir o pausar para ambos" aria-label="Play/Pausa">▶</button>
                            <button type="button" class="pchat-mp-ctrl" id="pchat-mp-next-btn" title="Siguiente canción" aria-label="Siguiente">⏭</button>
                            <button type="button" class="pchat-mp-ctrl" id="pchat-mp-loop-btn" title="Repetir canción" aria-label="Repetir">🔁</button>
                            <button type="button" class="pchat-mp-ctrl" id="pchat-mp-resync-btn" title="Resincronizar reloj con pareja" aria-label="Resincronizar">🔄</button>
                        </div>
                        <div class="pchat-mp-vol-wrap">
                            <button type="button" class="pchat-mp-ctrl is-small" id="pchat-mp-mute-btn" title="Silenciar mi volumen" aria-label="Volumen">🔊</button>
                            <input type="range" id="pchat-mp-volume" class="pchat-mp-vol-slider" min="0" max="1" step="0.02" value="0.9" aria-label="Tu volumen local">
                            <button type="button" class="pchat-mp-stop-btn" id="pchat-mp-stop-btn" title="Detener música para ambos">⏹</button>
                        </div>
                    </div>
                </div>

                <div class="pchat-mp-library-bar">
                    <input type="search" id="pchat-mp-search" class="pchat-mp-search" placeholder="🔍 Filtrar audios guardados..." autocomplete="off" aria-label="Buscar canción guardada">
                    <label class="pchat-mp-upload-btn" title="Subir MP3 y guardarlo para ambos en la lista">
                        <span>📁 Subir MP3</span>
                        <input type="file" id="pchat-mp-upload-input" accept="audio/*,.mp3,.m4a,.wav,.ogg,.aac,.flac" hidden>
                    </label>
                    <button type="button" class="pchat-mp-refresh-btn" id="pchat-mp-refresh-btn" title="Actualizar lista guardada">🔄</button>
                </div>

                <form id="pchat-mp-url-form" class="pchat-mp-url-form">
                    <input type="text" id="pchat-mp-url-input" class="pchat-mp-url-input" placeholder="Pega URL directa de MP3 o YouTube para guardar en la lista..." autocomplete="off">
                    <input type="text" id="pchat-mp-title-input" class="pchat-mp-url-input is-title" maxlength="120" placeholder="Título (opcional)">
                    <button type="submit" class="pchat-mp-add-btn" id="pchat-mp-save-url-btn">💾 Guardar</button>
                </form>

                <div class="pchat-mp-list-meta">
                    <span id="pchat-mp-list-count">Lista guardada (0 audios)</span>
                    <small>6 audios visibles · Toca cualquiera para escuchar juntos</small>
                </div>

                <ul class="pchat-mp-track-list" id="pchat-mp-track-list">
                    <li class="pchat-mp-empty">Cargando lista de canciones guardadas...</li>
                </ul>
            </section>

            <!-- Barra compacta de Música MP3 Sincronizada (cuando se minimiza el panel MP3 dentro del chat) -->
            <div class="pchat-music-mini-bar" id="pchat-music-mini-bar" hidden>
                <button type="button" class="pchat-mmini-info" id="pchat-mmini-open-btn" title="Abrir reproductor MP3 del chat">
                    <span class="pchat-mmini-disc" id="pchat-mmini-disc" aria-hidden="true">🎵</span>
                    <strong id="pchat-mmini-title">Música juntos</strong>
                    <span class="pchat-mmini-time" id="pchat-mmini-time">0:00</span>
                </button>
                <div class="pchat-mmini-actions">
                    <button type="button" class="pchat-rcall-btn" id="pchat-mmini-prev-btn" title="Anterior">⏮</button>
                    <button type="button" class="pchat-rcall-btn" id="pchat-mmini-play-btn" title="Play/Pausa para ambos">▶</button>
                    <button type="button" class="pchat-rcall-btn" id="pchat-mmini-next-btn" title="Siguiente">⏭</button>
                    <button type="button" class="pchat-rcall-btn is-hangup" id="pchat-mmini-stop-btn" title="Detener música para ambos">⏹</button>
                </div>
            </div>

            <!-- Barra compacta de Juego en Pareja Activo (cuando se minimiza el modal del juego) -->
            <div class="pchat-game-mini-bar" id="pchat-game-mini-bar" hidden>
                <button type="button" class="pchat-gmini-open" id="pchat-gmini-open-btn" title="Volver al tablero del juego">
                    <span class="pchat-gmini-ico" aria-hidden="true">🎮</span>
                    <strong id="pchat-gmini-title">Juego en curso</strong>
                    <span class="pchat-gmini-badge" id="pchat-gmini-turn">Tu turno</span>
                </button>
                <div class="pchat-gmini-actions">
                    <button type="button" class="pchat-rcall-btn" id="pchat-gmini-open2-btn">Abrir tablero</button>
                    <button type="button" class="pchat-rcall-btn is-hangup" id="pchat-gmini-stop-btn" title="Terminar juego">✕</button>
                </div>
            </div>

            <!-- Visor Integrado de Cine / Transmisión en Vivo encima del chat -->
            <div class="pchat-theater-dock" id="pchat-theater-dock" hidden>
                <div class="pchat-theater-dock-bar">
                    <div class="pchat-theater-dock-meta">
                        <strong id="pchat-theater-dock-title">🎬 Cine Compartido</strong>
                        <small id="pchat-theater-dock-status">Listo</small>
                    </div>
                    <div class="pchat-theater-dock-actions">
                        <button type="button" class="pchat-dock-btn" id="pchat-theater-resync-btn" title="Resincronizar ahora con tu pareja">🔄 Sincronizar</button>
                        <button type="button" class="pchat-dock-btn" id="pchat-theater-fullscreen-btn" title="Pantalla completa">⛶</button>
                        <button type="button" class="pchat-dock-btn is-stop" id="pchat-theater-stop-btn" title="Cerrar sala para ambos">✕ Terminar</button>
                    </div>
                </div>
                <div class="pchat-theater-viewport" id="pchat-theater-viewport">
                    <div id="pchat-theater-yt-wrap" class="pchat-theater-yt-wrap" hidden></div>
                    <video id="pchat-theater-wp-video" class="pchat-theater-video" controls playsinline hidden></video>
                    <audio id="pchat-theater-wp-audio" preload="auto" playsinline hidden></audio>
                    <video id="pchat-theater-rtc-video" class="pchat-theater-video" controls playsinline autoplay hidden></video>
                    <video id="pchat-theater-local-src" hidden playsinline></video>
                    <button type="button" class="pchat-theater-sync-tap-btn" id="pchat-theater-sync-tap-btn" hidden>🔊 Toca aquí para sincronizar audio/video con tu pareja</button>
                    <div class="pchat-theater-rtc-join" id="pchat-theater-rtc-join" hidden>
                        <span>📡 Transmisión en vivo disponible</span>
                        <button type="button" class="pchat-theater-primary-btn" id="pchat-theater-rtc-join-btn">▶ Unirse y ver con audio</button>
                    </div>
                </div>
                <div class="pchat-theater-queue-strip" id="pchat-theater-queue-strip" hidden>
                    <div class="pchat-theater-queue-head">
                        <strong id="pchat-theater-queue-count">🎶 A continuación (0)</strong>
                        <button type="button" class="pchat-dock-btn" id="pchat-theater-queue-next-btn" title="Reproducir el siguiente de la cola">⏭ Siguiente</button>
                    </div>
                    <div class="pchat-theater-queue-list" id="pchat-theater-queue-list"></div>
                </div>
            </div>

            <!-- Panel Configurable de Fondo de Pantalla del Chat -->
            <div class="pchat-wallpaper-panel" id="pchat-wallpaper-panel" hidden>
                <div class="pchat-wp-row">
                    <div class="pchat-wp-info">
                        <strong>🖼️ Fondo de este chat</strong>
                        <small>Se aplica para ambos participantes y queda guardado</small>
                    </div>
                    <button type="button" class="pchat-ctx-close" id="pchat-wallpaper-close" aria-label="Cerrar panel de fondo">✕</button>
                </div>
                <div class="pchat-wp-controls">
                    <label class="pchat-wp-upload-btn">
                        <span>📁 Elegir foto</span>
                        <input type="file" id="pchat-wallpaper-input" accept="image/jpeg,image/png,image/webp,image/gif" hidden>
                    </label>
                    <div class="pchat-wp-fit-group" role="group" aria-label="Ajuste de imagen">
                        <button type="button" class="pchat-wp-fit-btn is-active" data-wp-fit="contain" title="Mostrar toda la imagen completa sin recortes">🖼️ Completa</button>
                        <button type="button" class="pchat-wp-fit-btn" data-wp-fit="cover" title="Rellenar todo el fondo">⛶ Cubrir</button>
                    </div>
                    <div class="pchat-wp-dim-wrap">
                        <label for="pchat-wallpaper-dim">Contraste</label>
                        <input type="range" id="pchat-wallpaper-dim" min="0" max="0.80" step="0.05" value="0.25">
                    </div>
                    <button type="button" class="pchat-wp-clear-btn" id="pchat-wallpaper-clear" hidden>🗑️ Quitar</button>
                </div>
                <div class="pchat-wp-apply-bar" id="pchat-wallpaper-apply-bar" hidden>
                    <span class="pchat-wp-draft-note">Vista previa sin guardar</span>
                    <div class="pchat-wp-apply-actions">
                        <button type="button" class="pchat-wp-cancel-btn" id="pchat-wallpaper-cancel-btn">↩ Cancelar</button>
                        <button type="button" class="pchat-wp-apply-btn" id="pchat-wallpaper-apply-btn">✔ Aplicar cambios de fondo</button>
                    </div>
                </div>
            </div>

            <!-- Panel Personal de Colores del Chat (Solo vista individual) -->
            <div class="pchat-theme-panel" id="pchat-theme-panel" hidden>
                <div class="pchat-wp-row">
                    <div class="pchat-wp-info">
                        <strong>🎨 Mis colores del chat</strong>
                        <small>Personal: solo se aplica en tu vista, no cambia la del otro</small>
                    </div>
                    <button type="button" class="pchat-ctx-close" id="pchat-theme-close" aria-label="Cerrar panel de colores">✕</button>
                </div>

                <div class="pchat-theme-presets" role="group" aria-label="Paletas rápidas de colores">
                    <button type="button" class="pchat-theme-preset-btn" data-preset-own="#be185d" data-preset-other="#ffffff" data-preset-header="#be185d" data-preset-alpha="1">🌹 Rosa</button>
                    <button type="button" class="pchat-theme-preset-btn" data-preset-own="#0f766e" data-preset-other="#ffffff" data-preset-header="#065f46" data-preset-alpha="1">💚 WhatsApp</button>
                    <button type="button" class="pchat-theme-preset-btn" data-preset-own="#6d28d9" data-preset-other="#1f1635" data-preset-header="#4c1d95" data-preset-alpha="0.95">💜 Noche</button>
                    <button type="button" class="pchat-theme-preset-btn" data-preset-own="#1d4ed8" data-preset-other="#eff6ff" data-preset-header="#1e40af" data-preset-alpha="1">💙 Azul</button>
                    <button type="button" class="pchat-theme-preset-btn" data-preset-own="#334155" data-preset-other="#111827" data-preset-header="#0f172a" data-preset-alpha="0.92">🖤 Oscuro</button>
                    <button type="button" class="pchat-theme-preset-btn" data-preset-own="#f472b6" data-preset-other="#fff1f5" data-preset-header="#db2777" data-preset-alpha="0.92">🌸 Pastel</button>
                </div>

                <div class="pchat-theme-pickers-grid">
                    <div class="pchat-theme-picker-card">
                        <span class="pchat-theme-card-label">Mis textos</span>
                        <div class="pchat-theme-inputs-row">
                            <label class="pchat-color-chip" title="Color de fondo de tus mensajes">
                                <span>Fondo</span>
                                <input type="color" id="pchat-theme-own-bg" value="#be185d">
                            </label>
                            <label class="pchat-color-chip" title="Color de letra de tus mensajes">
                                <span>Letra</span>
                                <input type="color" id="pchat-theme-own-text" value="#ffffff">
                            </label>
                            <button type="button" class="pchat-text-auto-btn is-active" id="pchat-theme-own-auto" title="Contraste automático legible">Auto</button>
                        </div>
                    </div>

                    <div class="pchat-theme-picker-card">
                        <span class="pchat-theme-card-label">Recibidos</span>
                        <div class="pchat-theme-inputs-row">
                            <label class="pchat-color-chip" title="Color de fondo de mensajes recibidos">
                                <span>Fondo</span>
                                <input type="color" id="pchat-theme-other-bg" value="#ffffff">
                            </label>
                            <label class="pchat-color-chip" title="Color de letra de mensajes recibidos">
                                <span>Letra</span>
                                <input type="color" id="pchat-theme-other-text" value="#1f2937">
                            </label>
                            <button type="button" class="pchat-text-auto-btn is-active" id="pchat-theme-other-auto" title="Contraste automático legible">Auto</button>
                        </div>
                    </div>

                    <div class="pchat-theme-picker-card is-wide">
                        <span class="pchat-theme-card-label">Cabecera y opacidad</span>
                        <div class="pchat-theme-inputs-row">
                            <label class="pchat-color-chip" title="Color de cabecera y botón enviar">
                                <span>Cabecera</span>
                                <input type="color" id="pchat-theme-header-bg" value="#be185d">
                            </label>
                            <div class="pchat-wp-dim-wrap">
                                <label for="pchat-theme-alpha">Opacidad</label>
                                <input type="range" id="pchat-theme-alpha" min="0.55" max="1" step="0.05" value="1">
                            </div>
                            <button type="button" class="pchat-wp-clear-btn" id="pchat-theme-reset-btn" title="Volver a colores originales">↺ Original</button>
                        </div>
                    </div>
                </div>

                <div class="pchat-wp-apply-bar" id="pchat-theme-apply-bar" hidden>
                    <span class="pchat-wp-draft-note">Vista previa personal sin guardar</span>
                    <div class="pchat-wp-apply-actions">
                        <button type="button" class="pchat-wp-cancel-btn" id="pchat-theme-cancel-btn">↩ Cancelar</button>
                        <button type="button" class="pchat-wp-apply-btn" id="pchat-theme-apply-btn">✔ Aplicar mis colores</button>
                    </div>
                </div>
            </div>

            <div class="pchat-history-bar" id="pchat-history-bar" hidden>
                <button type="button" class="pchat-load-older-btn" id="pchat-load-older-btn">⬆ Cargar mensajes anteriores</button>
            </div>

            <div class="pchat-messages-stage">
                <div class="pchat-wallpaper-blur" id="pchat-wallpaper-blur" aria-hidden="true"></div>
                <div class="pchat-wallpaper-bg" id="pchat-wallpaper-bg" aria-hidden="true"></div>
                <div class="pchat-wallpaper-scrim" id="pchat-wallpaper-scrim" aria-hidden="true"></div>
                <div class="pchat-messages-list" id="pchat-messages-list" role="log" aria-live="polite"></div>

                <button type="button" class="pchat-scroll-bottom-btn" id="pchat-scroll-bottom-btn" title="Ir al mensaje más reciente" aria-label="Ir al final del chat" hidden>
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
                    <span class="pchat-scroll-bottom-badge" id="pchat-scroll-bottom-badge" hidden>0</span>
                </button>
            </div>

            <!-- Barra de Previsualización de Imagen / Video antes de enviar -->
            <div class="pchat-media-preview-bar" id="pchat-media-preview-bar" hidden>
                <div class="pchat-media-preview-thumb" id="pchat-media-preview-thumb"></div>
                <div class="pchat-media-preview-info">
                    <strong id="pchat-media-preview-name">Archivo multimedia</strong>
                    <small>Solo fotos, videos o audio (sin documentos)</small>
                </div>
                <button type="button" class="pchat-viewonce-toggle" id="pchat-media-view-once-btn" title="Enviar para ver una sola vez" aria-pressed="false">👁️ 1 vez</button>
                <button type="button" class="pchat-ctx-close" id="pchat-media-preview-cancel" aria-label="Cancelar archivo">✕</button>
            </div>

            <footer class="pchat-composer-footer">
                <!-- Banner de Respuesta -->
                <div class="pchat-ctx-banner" id="pchat-reply-banner" hidden>
                    <div class="pchat-ctx-text">
                        <span>↩ Respondiendo a <strong id="pchat-reply-author"></strong></span>
                        <small id="pchat-reply-snippet"></small>
                    </div>
                    <button type="button" class="pchat-ctx-close" id="pchat-cancel-reply" aria-label="Cancelar respuesta">✕</button>
                </div>

                <!-- Banner de Edición (Texto, Multimedia o Audio) -->
                <div class="pchat-ctx-banner is-editing" id="pchat-edit-banner" hidden>
                    <div class="pchat-ctx-text">
                        <span id="pchat-edit-title">✏️ Editando mensaje</span>
                        <small id="pchat-edit-subtitle">Modifica el mensaje o re-graba el audio para actualizarlo</small>
                    </div>
                    <div class="pchat-edit-audio-actions" id="pchat-edit-audio-actions" hidden>
                        <button type="button" class="pchat-rerecord-btn" id="pchat-rerecord-audio-btn">🎤 Re-grabar audio</button>
                        <span class="pchat-rerecord-badge" id="pchat-rerecord-badge" hidden>✔ Nuevo audio listo</span>
                    </div>
                    <button type="button" class="pchat-ctx-close" id="pchat-cancel-edit" aria-label="Cancelar edición">✕</button>
                </div>

                <!-- Barra de Grabación de Nota de Voz -->
                <div class="pchat-voice-bar" id="pchat-voice-bar" hidden>
                    <span class="pchat-voice-dot" aria-hidden="true"></span>
                    <span class="pchat-voice-label">Grabando audio...</span>
                    <strong class="pchat-voice-timer" id="pchat-voice-timer">0:00</strong>
                    <div class="pchat-voice-actions">
                        <button type="button" class="pchat-voice-cancel-btn" id="pchat-voice-cancel-btn" title="Descartar audio">🗑️</button>
                        <button type="button" class="pchat-voice-send-btn" id="pchat-voice-send-btn" title="Enviar audio">➤</button>
                    </div>
                </div>

                <!-- Menú compacto de adjuntos y stickers (+) -->
                <div class="pchat-attach-menu" id="pchat-attach-menu" role="menu" hidden>
                    <button type="button" class="pchat-attach-item" id="pchat-attach-photo-btn" role="menuitem">
                        <span class="pchat-attach-item-ico is-photo" aria-hidden="true">📷</span>
                        <span>Foto o Video</span>
                    </button>
                    <button type="button" class="pchat-attach-item" id="pchat-attach-audio-btn" role="menuitem">
                        <span class="pchat-attach-item-ico is-audio" aria-hidden="true">🎵</span>
                        <span>Archivo de Audio</span>
                    </button>
                    <button type="button" class="pchat-attach-item" id="btn-pchat-sticker" role="menuitem">
                        <span class="pchat-attach-item-ico is-sticker" aria-hidden="true">✨</span>
                        <span>Stickers</span>
                    </button>
                </div>

                <input type="file" id="pchat-media-input" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime,audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/mp4,audio/aac,audio/webm" hidden>

                <form class="pchat-composer-form" id="pchat-composer-form">
                    <button type="button" class="pchat-tool-btn btn-emoji-picker-trigger" id="btn-pchat-emoji" data-emoji-target="pchat-message-input" title="Emojis" aria-label="Insertar emoji">
                        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>
                    </button>
                    <button type="button" class="pchat-tool-btn" id="pchat-attach-plus-btn" title="Adjuntar foto, video, audio o stickers" aria-label="Adjuntar" aria-expanded="false" aria-controls="pchat-attach-menu">
                        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                    </button>

                    <textarea id="pchat-message-input" class="pchat-message-input" rows="1" maxlength="2000" placeholder="Escribe un mensaje..." autocomplete="off"></textarea>

                    <button type="button" class="pchat-mic-btn" id="btn-pchat-voice" title="Grabar nota de voz" aria-label="Grabar nota de voz">
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
                    </button>
                    <button type="submit" class="pchat-send-btn" id="btn-pchat-send" title="Enviar mensaje" aria-label="Enviar mensaje" hidden>
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
                    </button>
                </form>

                <p class="pchat-feedback" id="pchat-feedback" hidden></p>
            </footer>
        </div>
    </div>

    <!-- Confirmación al intentar salir con el botón Atrás del celular -->
    <div class="pchat-exit-confirm-overlay" id="pchat-exit-confirm-overlay" hidden role="alertdialog" aria-modal="true" aria-labelledby="pchat-exit-confirm-title">
        <div class="pchat-exit-confirm-card">
            <div class="pchat-exit-confirm-icon" aria-hidden="true">💬</div>
            <h4 id="pchat-exit-confirm-title">¿Desea salir del chat?</h4>
            <p id="pchat-exit-confirm-desc">Si sales ahora, se cerrará la ventana del chat privado.</p>
            <div class="pchat-exit-confirm-actions">
                <button type="button" class="pchat-exit-btn-no" id="pchat-exit-confirm-no">No, quedarme</button>
                <button type="button" class="pchat-exit-btn-yes" id="pchat-exit-confirm-yes">Sí, salir</button>
            </div>
        </div>
    </div>
</dialog>

<!-- Píldora flotante cuando el Chat Privado está minimizado -->
<div class="pchat-minimized-pill" id="pchat-minimized-pill" hidden role="region" aria-label="Chat privado minimizado">
    <button type="button" class="pchat-mini-restore-trigger" id="pchat-mini-restore-trigger" title="Restaurar chat privado">
        <span class="pchat-mini-avatar" id="pchat-mini-avatar">💬</span>
        <span class="pchat-mini-info">
            <strong id="pchat-mini-title">Chat Privado</strong>
            <small id="pchat-mini-subtitle">Toca para abrir</small>
        </span>
        <span class="pchat-mini-badge" id="pchat-mini-badge" hidden>0</span>
    </button>
    <div class="pchat-mini-controls">
        <button type="button" class="pchat-mini-btn" id="pchat-mini-expand-btn" title="Maximizar chat" aria-label="Maximizar chat">⛶</button>
        <button type="button" class="pchat-mini-btn is-close" id="pchat-mini-close-btn" title="Cerrar chat" aria-label="Cerrar chat">✕</button>
    </div>
</div>
<audio id="pchat-vcall-remote-audio" autoplay playsinline hidden></audio>
<audio id="pchat-acall-remote-audio" autoplay playsinline hidden></audio>

<!-- Banner flotante global de nuevo mensaje en el Chat Privado (fuera del modal) -->
<div class="pchat-live-msg-alert" id="pchat-live-msg-alert" role="status" aria-live="polite" hidden>
    <div class="pchat-live-alert-top">
        <div class="pchat-live-alert-icon" aria-hidden="true">💌</div>
        <div class="pchat-live-alert-text">
            <strong id="pchat-live-alert-title">Nuevo mensaje</strong>
            <small id="pchat-live-alert-body">Tienes un mensaje en el chat privado</small>
        </div>
        <div class="pchat-live-alert-actions">
            <button type="button" class="pchat-live-alert-open" id="pchat-live-alert-open">Abrir</button>
            <button type="button" class="pchat-live-alert-close" id="pchat-live-alert-close" aria-label="Cerrar aviso">✕</button>
        </div>
    </div>
    <div class="pchat-live-reply-bar">
        <div class="pchat-live-chips" aria-label="Respuestas rápidas">
            <button type="button" class="pchat-live-chip" data-live-reply="❤️">❤️</button>
            <button type="button" class="pchat-live-chip" data-live-reply="👍">👍</button>
            <button type="button" class="pchat-live-chip" data-live-reply="Ya voy ✨">Ya voy</button>
        </div>
        <form id="pchat-live-reply-form" class="pchat-live-reply-form">
            <input type="text" id="pchat-live-reply-input" maxlength="500" placeholder="Responder rápido..." autocomplete="off">
            <button type="submit" id="pchat-live-reply-send" aria-label="Enviar respuesta rápida">➤</button>
        </form>
    </div>
</div>

<!-- Overlay global nativo Top-Layer de Llamada Entrante estilo WhatsApp -->
<dialog class="pchat-incoming-call-overlay" id="pchat-incoming-call-overlay" aria-modal="true" aria-labelledby="pchat-incall-title">
    <div class="pchat-incall-card">
        <div class="pchat-incall-pulse-ring">
            <span class="pchat-incall-avatar" id="pchat-incall-avatar">🌹</span>
        </div>
        <h3 id="pchat-incall-title">Carla Lorena</h3>
        <p id="pchat-incall-subtitle">📞 Llamada de voz entrante...</p>
        <div class="pchat-incall-actions">
            <button type="button" class="pchat-incall-btn is-reject" id="pchat-incall-reject-btn" aria-label="Rechazar llamada">
                <span>📵</span>
                <small>Rechazar</small>
            </button>
            <button type="button" class="pchat-incall-btn is-accept" id="pchat-incall-accept-btn" aria-label="Contestar llamada">
                <span>📞</span>
                <small>Contestar</small>
            </button>
        </div>
    </div>
</dialog>

<!-- Pantalla nativa Top-Layer de Llamada / Videollamada Activa estilo WhatsApp -->
<dialog class="pchat-active-call-overlay" id="pchat-active-call-overlay" aria-modal="true" aria-labelledby="pchat-acall-peer-name">
    <div class="pchat-acall-shell">
        <header class="pchat-acall-header">
            <div class="pchat-acall-meta">
                <strong id="pchat-acall-peer-name">Chat Privado</strong>
                <div class="pchat-acall-sub">
                    <span id="pchat-acall-status">📞 Llamando...</span>
                    <span class="pchat-acall-timer" id="pchat-acall-timer">00:00</span>
                </div>
            </div>
            <div class="pchat-acall-hdr-actions">
                <button type="button" class="pchat-acall-pip-btn" id="pchat-acall-pip-btn" title="Ventana flotante encima de otras pestañas o ventanas" aria-label="Ventana flotante" hidden>🪟 Flotar</button>
                <button type="button" class="pchat-acall-min-btn" id="pchat-acall-minimize-btn" title="Minimizar llamada para seguir chateando" aria-label="Minimizar llamada">—</button>
            </div>
        </header>

        <div class="pchat-acall-stage">
            <video id="pchat-acall-remote-video" class="pchat-acall-remote-video" autoplay playsinline hidden></video>
            <video id="pchat-acall-local-video" class="pchat-acall-local-video" autoplay muted playsinline hidden></video>

            <div class="pchat-acall-voice-stage" id="pchat-acall-voice-stage">
                <div class="pchat-acall-avatar-ring">
                    <span class="pchat-acall-avatar" id="pchat-acall-avatar">🌹</span>
                </div>
                <p class="pchat-acall-hint">Llamada cifrada 1-a-1 en tiempo real</p>
            </div>
        </div>

        <footer class="pchat-acall-controls">
            <label class="pchat-acall-vol" title="Volumen de llamada">
                <span>🔊</span>
                <input type="range" id="pchat-acall-volume" min="0" max="2" step="0.05" value="1.25">
            </label>
            <button type="button" class="pchat-acall-ctrl-btn" id="pchat-acall-mute-btn">🎙️ Mic</button>
            <button type="button" class="pchat-acall-ctrl-btn" id="pchat-acall-speaker-btn" aria-pressed="false" title="Activar o desactivar altavoz">🔈 Altavoz</button>
            <button type="button" class="pchat-acall-ctrl-btn" id="pchat-acall-camera-btn" hidden>📹 Cámara ON</button>
            <button type="button" class="pchat-acall-ctrl-btn" id="pchat-acall-flip-btn" hidden>🔄 Girar</button>
            <button type="button" class="pchat-acall-hangup-btn" id="pchat-acall-hangup-btn">☎️ Colgar</button>
        </footer>
    </div>
</dialog>

<!-- Modal Top-Layer de Juegos en Línea 1-a-1 dentro del Chat Privado -->
<dialog class="pchat-games-modal" id="pchat-games-modal" aria-modal="true" aria-labelledby="pchat-games-modal-title">
    <canvas class="pchat-games-confetti-canvas" id="pchat-games-confetti-canvas" aria-hidden="true"></canvas>
    <div class="pchat-games-shell">
        <header class="pchat-games-header">
            <div class="pchat-games-hdr-left">
                <span class="pchat-games-hdr-ico" aria-hidden="true">🎮</span>
                <div class="pchat-games-hdr-text">
                    <strong id="pchat-games-modal-title">Salón 3D de Juegos en Pareja · En Vivo</strong>
                    <small id="pchat-games-scoreboard">🌹 0 — 0 👑</small>
                </div>
            </div>
            <div class="pchat-games-hdr-actions">
                <span class="pchat-games-turn-pill" id="pchat-games-turn-pill" hidden>Listo</span>
                <button type="button" class="pchat-games-hdr-btn" id="pchat-games-sfx-btn" title="Sonidos de juego" aria-label="Sonidos 2D">🔊</button>
                <button type="button" class="pchat-games-hdr-btn" id="pchat-games-back-lobby-btn" hidden title="Elegir otro juego">🎲 Otros</button>
                <button type="button" class="pchat-games-hdr-btn" id="pchat-games-minimize-btn" title="Volver al chat (mantiene partida activa)">💬 Chat</button>
                <button type="button" class="pchat-games-hdr-btn is-close" id="pchat-games-close-btn" title="Cerrar juegos" aria-label="Cerrar juegos">✕</button>
            </div>
        </header>

        <div class="pchat-games-reaction-toast" id="pchat-games-reaction-toast" hidden></div>

        <div class="pchat-games-body">
            <!-- Selector de los 9 Juegos en Línea 3D -->
            <div class="pchat-games-lobby" id="pchat-games-lobby">
                <p class="pchat-games-lobby-intro">Elige un juego 3D para competir o disfrutar juntos en tiempo real:</p>

                <div class="pchat-games-grid">
                    <!-- 1. Ludo Romántico -->
                    <article class="pchat-game-card">
                        <div class="pchat-gc-head"><span>🎲</span><strong>Ludo 3D Romántico</strong></div>
                        <p>Parchís 3D 1 vs 1: dado giratorio 1-6 (6 es salida), capturas y meta.</p>
                        <button type="button" class="pchat-gc-play-btn" data-start-game="ludo">▶ Jugar Ludo 3D</button>
                    </article>

                    <!-- 2. Carrera de Laberinto 3D -->
                    <article class="pchat-game-card">
                        <div class="pchat-gc-head"><span>🌀</span><strong>Laberinto 3D en Vivo</strong></div>
                        <p>Muros 3D con sombras e iluminación real. Llega primero al cristal dorado.</p>
                        <div class="pchat-gc-pills" role="group" aria-label="Modo Laberinto">
                            <button type="button" class="pchat-gc-pill is-active" data-game-opt="maze" data-submode="race">🏁 Carrera</button>
                            <button type="button" class="pchat-gc-pill" data-game-opt="maze" data-submode="fog">🔦 Linterna 3D</button>
                        </div>
                        <button type="button" class="pchat-gc-play-btn" data-start-game="maze">▶ Jugar Laberinto 3D</button>
                    </article>

                    <!-- 3. Adivinanzas & Ahorcado 3D -->
                    <article class="pchat-game-card">
                        <div class="pchat-gc-head"><span>🧩</span><strong>Adivinanzas & Ahorcado 3D</strong></div>
                        <p>Escenario 3D en tiempo real, fichas giratorias o palabra secreta personalizada.</p>
                        <div class="pchat-gc-pills" role="group" aria-label="Modo Adivinanzas">
                            <button type="button" class="pchat-gc-pill is-active" data-game-opt="riddle" data-submode="bank">🎲 Acertijos</button>
                            <button type="button" class="pchat-gc-pill" data-game-opt="riddle" data-submode="custom">🤫 Secreta</button>
                        </div>
                        <div class="pchat-gc-custom-fields" id="pchat-riddle-custom-box" hidden>
                            <input type="text" id="pchat-riddle-secret-input" maxlength="32" placeholder="Palabra secreta (sin acentos/números)">
                            <input type="text" id="pchat-riddle-hint-input" maxlength="120" placeholder="Pista para tu pareja...">
                        </div>
                        <button type="button" class="pchat-gc-play-btn" data-start-game="riddle">▶ Jugar Ahorcado 3D</button>
                    </article>

                    <!-- 4. Conecta 4 & Tres en Raya 3D -->
                    <article class="pchat-game-card">
                        <div class="pchat-gc-head"><span>🔴</span><strong>Conecta 4 / Gato 3D</strong></div>
                        <p>Tablero vertical 3D con caída gravitacional real o 3 en raya infinito en 3D.</p>
                        <div class="pchat-gc-pills" role="group" aria-label="Modo Conecta 4">
                            <button type="button" class="pchat-gc-pill is-active" data-game-opt="connect4" data-submode="classic">🔴 Conecta 4 3D</button>
                            <button type="button" class="pchat-gc-pill" data-game-opt="connect4" data-submode="infinite_ttt">❌ Gato 3D</button>
                        </div>
                        <button type="button" class="pchat-gc-play-btn" data-start-game="connect4">▶ Jugar Estrategia 3D</button>
                    </article>

                    <!-- 5. Dibuja y Adivina -->
                    <article class="pchat-game-card">
                        <div class="pchat-gc-head"><span>🎨</span><strong>Pizarra 3D · Dibuja y Adivina</strong></div>
                        <p>Caballete realista con tinta de relieve, borrador, tamaños y trazos en vivo.</p>
                        <div class="pchat-gc-custom-fields">
                            <input type="text" id="pchat-draw-custom-input" maxlength="32" placeholder="Palabra opcional (vacío = al azar)">
                        </div>
                        <button type="button" class="pchat-gc-play-btn" data-start-game="draw">▶ Abrir Pizarra 3D</button>
                    </article>

                    <!-- 6. Verdad o Reto / Cartas 3D -->
                    <article class="pchat-game-card">
                        <div class="pchat-gc-head"><span>💌</span><strong>Cartas 3D · Verdad o Reto</strong></div>
                        <p>Carta 3D reversible: responden en secreto y se gira con animación al instante.</p>
                        <div class="pchat-gc-pills" role="group" aria-label="Mazo de cartas">
                            <button type="button" class="pchat-gc-pill is-active" data-game-opt="truth_or_dare" data-submode="romantic">🌹 Romántico</button>
                            <button type="button" class="pchat-gc-pill" data-game-opt="truth_or_dare" data-submode="fun">😂 Divertido</button>
                            <button type="button" class="pchat-gc-pill" data-game-opt="truth_or_dare" data-submode="memories">📸 Recuerdos</button>
                        </div>
                        <button type="button" class="pchat-gc-play-btn" data-start-game="truth_or_dare">▶ Sacar Carta 3D</button>
                    </article>

                    <!-- 7. Adivina la Canción (NUEVO) -->
                    <article class="pchat-game-card is-new-game">
                        <div class="pchat-gc-head"><span>🎵</span><strong>Adivina la Canción</strong><span class="pchat-gc-new-badge">NUEVO</span></div>
                        <p>Busca cualquier canción en internet por turnos: el panel muestra la letra censurando el título para adivinar.</p>
                        <button type="button" class="pchat-gc-play-btn" data-start-game="song_guess">▶ Jugar Canciones</button>
                    </article>

                    <!-- 8. Pregunta Bíblica 50x50 (NUEVO) -->
                    <article class="pchat-game-card is-new-game">
                        <div class="pchat-gc-head"><span>📖</span><strong>Pregunta Bíblica 50x50</strong><span class="pchat-gc-new-badge">NUEVO</span></div>
                        <p>Clásico 50x50 (15 niveles) por turnos con comodín 50:50, Cita Bíblica y Cambio.</p>
                        <button type="button" class="pchat-gc-play-btn" data-start-game="bible_50x50">▶ Jugar 50x50</button>
                    </article>

                    <!-- 9. 5 Preguntas Personales (NUEVO) -->
                    <article class="pchat-game-card is-new-game">
                        <div class="pchat-gc-head"><span>💞</span><strong>5 Preguntas Personales</strong><span class="pchat-gc-new-badge">NUEVO</span></div>
                        <p>Cada uno escribe 5 preguntas propias en secreto y el otro debe responder correctamente.</p>
                        <button type="button" class="pchat-gc-play-btn" data-start-game="personal_quiz">▶ Escribir 5 Preguntas</button>
                    </article>

                    <!-- 10. Memoria Romántica 3D -->
                    <article class="pchat-game-card">
                        <div class="pchat-gc-head"><span>🃏</span><strong>Memoria Romántica 3D</strong></div>
                        <p>16 cartas 3D en mesa de terciopelo. Encuentra más pares que tu pareja para ganar.</p>
                        <button type="button" class="pchat-gc-play-btn" data-start-game="memory">▶ Jugar Memoria 3D</button>
                    </article>

                    <!-- 11. Penales 3D en Pareja -->
                    <article class="pchat-game-card">
                        <div class="pchat-gc-head"><span>⚽</span><strong>Penales 3D en Pareja</strong></div>
                        <p>Pateador vs portero en arco 3D: apuntan en secreto y el balón vuela en tiempo real.</p>
                        <button type="button" class="pchat-gc-play-btn" data-start-game="penalties">▶ Jugar Penales 3D</button>
                    </article>

                    <!-- 12. Pasión & Seducción 18+ (NUEVO) -->
                    <article class="pchat-game-card is-new-game">
                        <div class="pchat-gc-head"><span>🔥</span><strong>Pasión & Seducción 18+</strong><span class="pchat-gc-new-badge">18+</span></div>
                        <p>Posiciones, preguntas íntimas secretas, seducción, caricias con cronómetro y Ruleta del Deseo.</p>
                        <div class="pchat-gc-pills" role="group" aria-label="Nivel de intensidad">
                            <button type="button" class="pchat-gc-pill" data-game-opt="intimate_passion" data-submode="soft">🌸 Suave</button>
                            <button type="button" class="pchat-gc-pill is-active" data-game-opt="intimate_passion" data-submode="medium">🔥 Pasional</button>
                            <button type="button" class="pchat-gc-pill" data-game-opt="intimate_passion" data-submode="intense">❤️‍🔥 Intenso</button>
                        </div>
                        <button type="button" class="pchat-gc-play-btn" data-start-game="intimate_passion">▶ Abrir Juego 18+</button>
                    </article>
                </div>
            </div>

            <!-- Escenario Interactivo del Juego Activo -->
            <div class="pchat-game-stage" id="pchat-game-stage" hidden></div>
        </div>

        <footer class="pchat-games-footer" id="pchat-games-footer" hidden>
            <div class="pchat-games-reacts" aria-label="Reacciones rápidas">
                <button type="button" class="pchat-gr-btn" data-game-react="😂">😂</button>
                <button type="button" class="pchat-gr-btn" data-game-react="🔥">🔥</button>
                <button type="button" class="pchat-gr-btn" data-game-react="❤️">❤️</button>
                <button type="button" class="pchat-gr-btn" data-game-react="😮">😮</button>
                <button type="button" class="pchat-gr-btn" data-game-react="👏">👏</button>
                <button type="button" class="pchat-gr-btn" data-game-react="😜">😜</button>
                <button type="button" class="pchat-gr-btn" data-game-react="💨">💨</button>
            </div>
            <button type="button" class="pchat-games-stop-btn" id="pchat-games-stop-btn">⏹ Terminar partida</button>
        </footer>
    </div>
</dialog>

<!-- Píldora flotante cuando la llamada está minimizada fuera del chat -->
<div class="pchat-call-mini-pill" id="pchat-call-mini-pill" hidden role="region" aria-label="Llamada en curso">
    <button type="button" class="pchat-call-mini-restore" id="pchat-call-mini-restore" title="Volver a la pantalla de llamada">
        <span class="pchat-vcall-pulse" aria-hidden="true"></span>
        <strong id="pchat-call-mini-label">📞 Llamada</strong>
        <span class="pchat-call-mini-timer" id="pchat-call-mini-timer">00:00</span>
    </button>
    <button type="button" class="pchat-call-mini-btn" id="pchat-call-mini-mute" title="Silenciar micrófono">🎙️</button>
    <button type="button" class="pchat-call-mini-btn" id="pchat-call-mini-speaker" title="Altavoz" aria-pressed="false">🔈</button>
    <button type="button" class="pchat-call-mini-btn is-hangup" id="pchat-call-mini-hangup" title="Colgar llamada">☎️</button>
</div>
