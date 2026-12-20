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
                <button type="button" class="pchat-close-btn" id="pchat-close-pair-btn" aria-label="Cerrar chat privado">✕</button>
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
                    <button type="button" class="pchat-ctrl-btn" id="pchat-wallpaper-btn" title="Cambiar fondo del chat" aria-label="Cambiar imagen de fondo">🖼️</button>
                    <button type="button" class="pchat-ctrl-btn" id="pchat-unpair-btn" title="Bloquear chat / Cerrar sesión de emparejamiento" aria-label="Bloquear chat">🔒</button>
                    <button type="button" class="pchat-ctrl-btn" id="pchat-close-room-btn" title="Cerrar ventana" aria-label="Cerrar ventana">✕</button>
                </div>
            </header>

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
</dialog>
