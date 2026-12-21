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
                    <span class="pchat-peer-avatar" id="pchat-peer-avatar">🌹</span>
                    <div class="pchat-peer-meta">
                        <strong id="pchat-peer-name">Chat Privado</strong>
                        <span class="pchat-peer-status" id="pchat-peer-status">conectando...</span>
                    </div>
                </div>
                <div class="pchat-room-actions">
                    <span class="pchat-role-chip" id="pchat-my-role-chip">Admin</span>
                    <button type="button" class="pchat-ctrl-btn" id="pchat-search-btn" title="Buscar mensajes en el chat" aria-label="Buscar mensajes">🔍</button>
                    <button type="button" class="pchat-ctrl-btn" id="pchat-push-btn" title="Activar notificaciones en el visor del celular" aria-label="Notificaciones del chat">🔔</button>
                    <button type="button" class="pchat-ctrl-btn" id="pchat-voice-call-btn" title="Audio en vivo para hablar o cantar juntos" aria-label="Audio en vivo">🎙️</button>
                    <button type="button" class="pchat-ctrl-btn" id="pchat-theater-btn" title="Ver película juntos / Compartir pantalla" aria-label="Cine y compartir pantalla">🎬</button>
                    <button type="button" class="pchat-ctrl-btn" id="pchat-theme-btn" title="Mis colores del chat (personal)" aria-label="Personalizar colores del chat">🎨</button>
                    <button type="button" class="pchat-ctrl-btn" id="pchat-wallpaper-btn" title="Cambiar fondo del chat" aria-label="Cambiar imagen de fondo">🖼️</button>
                    <button type="button" class="pchat-ctrl-btn" id="pchat-quick-hide-btn" title="Ocultar rápido (privacidad)" aria-label="Ocultar rápido">🫣</button>
                    <button type="button" class="pchat-ctrl-btn" id="pchat-unpair-btn" title="Bloquear chat / Cerrar sesión de emparejamiento" aria-label="Bloquear chat">🔒</button>
                    <button type="button" class="pchat-ctrl-btn" id="pchat-minimize-room-btn" title="Minimizar chat" aria-label="Minimizar chat">—</button>
                    <button type="button" class="pchat-ctrl-btn" id="pchat-maximize-room-btn" title="Maximizar chat" aria-label="Maximizar chat" aria-pressed="false">⛶</button>
                    <button type="button" class="pchat-ctrl-btn" id="pchat-close-room-btn" title="Cerrar ventana" aria-label="Cerrar ventana">✕</button>
                </div>
            </header>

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
                            <span class="pchat-vcall-peer-muted" id="pchat-vcall-peer-muted" hidden>🔇 Pareja silenciada</span>
                        </div>
                    </div>
                </div>
                <div class="pchat-vcall-actions">
                    <label class="pchat-vcall-vol-wrap" id="pchat-vcall-vol-wrap" title="Volumen de la voz de tu pareja" hidden>
                        <span aria-hidden="true">🔊</span>
                        <input type="range" id="pchat-vcall-volume" min="0" max="1" step="0.05" value="1">
                    </label>
                    <button type="button" class="pchat-vcall-btn is-join" id="pchat-vcall-join-btn" hidden>🎧 Unirse y hablar</button>
                    <button type="button" class="pchat-vcall-btn is-unblock" id="pchat-vcall-unblock-btn" hidden>🔊 Activar sonido</button>
                    <button type="button" class="pchat-vcall-btn" id="pchat-vcall-mute-btn" hidden>🎙️ Mic activo</button>
                    <button type="button" class="pchat-vcall-btn" id="pchat-vcall-mode-btn" hidden>🗣️ Voz</button>
                    <button type="button" class="pchat-vcall-btn is-duck-on" id="pchat-vcall-duck-btn" title="Bajar volumen del video automáticamente al hablar" hidden>🎚️ Ducking</button>
                    <button type="button" class="pchat-vcall-btn is-hangup" id="pchat-vcall-hangup-btn" title="Salir de voz en vivo" aria-label="Colgar audio en vivo" hidden>☎️ Colgar</button>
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

                <form class="pchat-composer-form" id="pchat-composer-form">
                    <button type="button" class="pchat-tool-btn btn-emoji-picker-trigger" id="btn-pchat-emoji" data-emoji-target="pchat-message-input" title="Emojis" aria-label="Insertar emoji">😊</button>
                    <button type="button" class="pchat-tool-btn" id="btn-pchat-sticker" title="Stickers Open Source" aria-label="Enviar sticker">✨</button>

                    <label class="pchat-tool-btn pchat-attach-label" title="Adjuntar imagen, video o audio (sin documentos)" aria-label="Adjuntar foto, video o audio">
                        <span>📎</span>
                        <input type="file" id="pchat-media-input" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime,audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/mp4,audio/aac,audio/webm" hidden>
                    </label>

                    <input type="text" id="pchat-message-input" class="pchat-message-input" maxlength="2000" placeholder="Escribe un mensaje..." autocomplete="off">

                    <button type="button" class="pchat-mic-btn" id="btn-pchat-voice" title="Grabar nota de voz" aria-label="Grabar nota de voz">🎤</button>
                    <button type="submit" class="pchat-send-btn" id="btn-pchat-send" title="Enviar mensaje" aria-label="Enviar mensaje">➤</button>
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
