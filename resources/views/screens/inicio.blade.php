        <section class="screen is-active" data-screen="inicio" aria-labelledby="welcome-title">
            <div class="welcome-wrap cinematic-hero">
                <div class="welcome-copy">
                    <div class="romantic-crown-tag">
                        <span class="crown-icon">✦</span>
                        <span>Bienvenida a mi mundo</span>
                    </div>
                    <h1 id="welcome-title" class="hero-grand-title">
                        <span class="hero-title-row row-1">La vida es más bonita</span>
                        <span class="hero-title-row row-2 grand-script">cuando la vives con el corazón...</span>
                    </h1>
                    <p class="welcome-text">Un universo digital donde la belleza, la naturaleza, los recuerdos y los sueños encuentran su lugar. Creado con amor, cariño y pasion para celebrar cada instante y florecer a tu propio ritmo.</p>

                    <div class="welcome-actions">
                        <a class="button button-primary button-glow" href="#galeria" data-go="galeria">
                            <span>Descubrir mi universo</span> <span class="action-icon" aria-hidden="true">→</span>
                        </a>
                        <a class="button button-outline" href="#mapa" data-go="mapa">
                            <span>Explorar el jardín</span> <span aria-hidden="true">✦</span>
                        </a>
                        <a class="button button-outline" href="#dedicatoria" data-go="dedicatoria">
                            <span>Dedicatorias</span> <span aria-hidden="true">💌</span>
                        </a>
                    </div>


                    <!-- Widget Dinámico: El Florecer del Día (Daily Bloom) -->
                    <div class="daily-bloom-card" id="daily-bloom-card">
                        <div class="daily-bloom-header">
                            <span class="db-badge">🌸 EL FLORECER DE HOY</span>
                            <span class="db-date" id="db-current-date"></span>
                        </div>
                        <p class="db-quote" id="db-quote-text">«Cargando tu pensamiento de hoy...»</p>
                        <div class="db-footer">
                            <span class="db-flower-type" id="db-flower-type">Flor del día: Rosa Carmín</span>
                            <button type="button" class="db-refresh-btn" id="db-refresh-btn" title="Descubrir otro pensamiento">
                                <span>✦ Nuevo florecer</span>
                            </button>
                        </div>
                    </div>
                </div>

                @php
                    $heroPhotoList = collect();
                    if (isset($heroPhotos) && $heroPhotos->isNotEmpty()) {
                        foreach ($heroPhotos as $hp) {
                            $heroPhotoList->push([
                                'id' => $hp->id,
                                'url' => $hp->url,
                                'caption' => $hp->caption ?? 'Retrato de Carla Lorena',
                            ]);
                        }
                    } elseif ($publicProfile && $publicProfile->featured_photo_path) {
                        $heroPhotoList->push([
                            'id' => 'profile',
                            'url' => route('profiles.featured-photo', $publicProfile),
                            'caption' => 'Retrato editorial de Carla Lorena',
                        ]);
                    } elseif (auth()->check() && $editableProfile && $editableProfile->featured_photo_path) {
                        $heroPhotoList->push([
                            'id' => 'editable',
                            'url' => route('profiles.featured-photo', $editableProfile),
                            'caption' => 'Retrato editorial de Carla Lorena',
                        ]);
                    } else {
                        $heroPhotoList->push([
                            'id' => 'default',
                            'url' => asset('images/carla-hero.jpg'),
                            'caption' => 'Retrato artístico de Carla Lorena',
                        ]);
                    }

                    // Garantizar siempre múltiples retratos oficiales activos si hay menos de 3 fotos
                    $defaultFallbacks = [
                        ['id' => 'fallback-doc', 'url' => asset('images/hero-option-2.jpg'), 'caption' => 'Dra. Carla Lorena · Vocación y Ternura'],
                        ['id' => 'fallback-nat', 'url' => asset('images/hero-option-1.jpg'), 'caption' => 'Carla Lorena · Luz del Jardín'],
                        ['id' => 'fallback-ate', 'url' => asset('images/carla-hero.jpg'), 'caption' => 'Carla Lorena · Belleza y Esencia'],
                    ];

                    foreach ($defaultFallbacks as $df) {
                        if ($heroPhotoList->count() >= 3) break;
                        $alreadyExists = $heroPhotoList->contains(fn($item) => $item['url'] === $df['url'] || str_contains($item['url'], basename($df['url'])));
                        if (! $alreadyExists) {
                            $heroPhotoList->push($df);
                        }
                    }

                    $isMultiPhoto = $heroPhotoList->count() > 1;
                @endphp
                <div class="welcome-art enchanted-frame" id="hero-carousel-frame" aria-label="Galería de retratos de Carla Lorena en su jardín" data-multi="{{ $isMultiPhoto ? 'true' : 'false' }}">
                    <div class="frame-ambient-glow"></div>
                    <div class="frame-oval-border">
                        <div class="hero-slides-track" id="hero-slides-track">
                            @foreach($heroPhotoList as $idx => $photo)
                                <div class="hero-slide {{ $idx === 0 ? 'is-active' : '' }}" data-slide-index="{{ $idx }}" aria-hidden="{{ $idx === 0 ? 'false' : 'true' }}">
                                    <!-- Fondo con desenfoque ambiental para auto-ajustar cualquier orientación (horizontal, vertical, cuadrada) -->
                                    <div class="hero-slide-backdrop" style="background-image: url('{{ $photo['url'] }}')" aria-hidden="true"></div>
                                    <!-- Imagen principal con auto-ajuste inteligente -->
                                    <img src="{{ $photo['url'] }}" alt="{{ $photo['caption'] }}" class="hero-slide-img" loading="{{ $idx === 0 ? 'eager' : 'lazy' }}">
                                    <div class="rose-bloom-overlay"></div>
                                </div>
                            @endforeach
                        </div>

                        @if($isMultiPhoto)
                            <!-- Controles de navegación de lujo (Anterior / Siguiente) -->
                            <button type="button" class="hero-nav-btn hero-nav-prev" id="hero-prev-btn" aria-label="Fotografía anterior">
                                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
                            </button>
                            <button type="button" class="hero-nav-btn hero-nav-next" id="hero-next-btn" aria-label="Fotografía siguiente">
                                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
                            </button>

                            <!-- Indicadores de puntos / joyas inferiores -->
                            <div class="hero-dots-indicator" id="hero-dots-container" role="tablist" aria-label="Selector de fotografías del hero">
                                @foreach($heroPhotoList as $idx => $photo)
                                    <button type="button" class="hero-dot {{ $idx === 0 ? 'is-active' : '' }}" data-slide-target="{{ $idx }}" role="tab" aria-selected="{{ $idx === 0 ? 'true' : 'false' }}" aria-label="Ver fotografía {{ $idx + 1 }}"></button>
                                @endforeach
                            </div>

                            <!-- Contador flotante discreto y elegante -->
                            <div class="hero-counter-badge" id="hero-counter-badge" aria-live="polite">
                                <span class="hcb-current">1</span> / <span class="hcb-total">{{ $heroPhotoList->count() }}</span>
                            </div>
                        @endif
                    </div>

                    <!-- Sello de autenticidad editorial de lujo (en la esquina exterior del marco, sin tapar la fotografía) -->
                    <div class="art-stamp luxury-monogram" aria-hidden="true">
                        <span>CL</span>
                        <small>BELLEZA & SUEÑOS</small>
                    </div>

                    <!-- Rosa Encantada Interactiva de Carla (Pedestal inferior exterior: 100% visible sin obstruir la foto ni el calzado) -->
                    <div class="interactive-enchanted-rose" id="enchanted-rose-trigger" role="button" tabindex="0" aria-label="Tocar la rosa encantada de Carla Lorena">
                        <div class="rose-halo"></div>
                        <div class="rose-emblem">🌹</div>
                        <span class="rose-pulse-label">Tócame</span>
                    </div>
                </div>

                <div class="welcome-bottom">
                    <span>CARLA LORENA · NATURALEZA, BELLEZA Y SUEÑOS</span>
                    <span>DESLIZA PARA DESCUBRIR <b aria-hidden="true">↓</b></span>
                </div>
            </div>

            <!-- Modal / Revelación de la Rosa Encantada -->
            <dialog class="enchanted-rose-dialog" id="enchanted-rose-dialog">
                <div class="enchanted-rose-box">
                    <button class="enchanted-close-btn" type="button" aria-label="Cerrar dedicatoria">✕</button>
                    <span class="enchanted-big-rose">🌹</span>
                    <span class="eyebrow">EL SECRETO DE LA ROSA · DE ADRIÁN PARA CARLA</span>
                    <h2>De Adrián para mi Amada Carla Lorena</h2>
                    <blockquote class="enchanted-message">
                        «De todas las flores que existen en este jardín infinito, tú eres la que más luz, alegría y elegancia aporta a mi vida y al mundo entero. Que nunca dejes de brillar, mi amada reina.»
                    </blockquote>
                    <span class="enchanted-signature">— De Adrián para Carla con mucho amor ♡</span>
                </div>
            </dialog>

            @php
                $isStatusAdmin = auth()->check() && ((auth()->user()->is_admin ?? false) || in_array(auth()->id(), [1, 2], true));
                $canUploadStatus = $isStatusAdmin || ($allowGuestStatuses ?? true);
                $statusesList = isset($activeStatuses) ? $activeStatuses : collect();
            @endphp
            <!-- Franja de Estados Efímeros 24h (Estilo WhatsApp · Autoajuste Inteligente) -->
            <div class="content-width home-statuses-wrapper"
                 id="home-statuses-section"
                 data-is-admin="{{ $isStatusAdmin ? '1' : '0' }}"
                 data-can-upload="{{ $canUploadStatus ? '1' : '0' }}"
                 data-allow-guest="{{ ($allowGuestStatuses ?? true) ? '1' : '0' }}"
                 data-admin-online="{{ ($adminPresence['is_online'] ?? false) ? '1' : '0' }}"
                 data-admin-presence="{{ $adminPresence['label'] ?? 'Últ. vez desconectado' }}">

                <div class="statuses-strip-header">
                    <div class="statuses-strip-title-wrap">
                        <span class="statuses-live-ring-dot" aria-hidden="true"></span>
                        <span class="statuses-eyebrow">INSTANTES EFÍMEROS · 24 HORAS</span>
                        <span class="statuses-count-pill" id="home-statuses-count-pill">{{ $statusesList->count() }} {{ $statusesList->count() === 1 ? 'estado activo' : 'estados activos' }}</span>
                    </div>
                    <div class="statuses-header-actions">
                        @if($canUploadStatus)
                        <button type="button" class="statuses-quick-add-btn" id="btn-header-add-status">
                            <span aria-hidden="true">＋</span> Subir estado (24h)
                        </button>
                        @endif
                        <button type="button"
                                class="statuses-private-chat-btn"
                                id="btn-open-private-chat"
                                data-paired="{{ ($privateChatStatus['paired'] ?? false) ? '1' : '0' }}"
                                data-role="{{ $privateChatStatus['role'] ?? '' }}"
                                title="Chat privado 1-a-1 con emparejamiento por contraseña">
                            <span class="pchat-btn-dot {{ ($privateChatStatus['paired'] ?? false) ? 'is-paired' : '' }} {{ ($privateChatStatus['peer_presence']['is_online'] ?? false) ? 'is-online' : '' }}" id="private-chat-header-dot" aria-hidden="true"></span>
                            <span aria-hidden="true">💬</span>
                            <span>Chat Privado</span>
                            <span class="pchat-btn-unread" id="private-chat-header-unread" @if((int) ($privateChatStatus['unread_count'] ?? 0) === 0) hidden @endif>{{ (int) ($privateChatStatus['unread_count'] ?? 0) }}</span>
                        </button>
                        <button type="button"
                                class="statuses-install-app-btn"
                                id="btn-install-garden-pwa"
                                title="Crear acceso directo en el celular con icono de la app"
                                aria-label="Instalar acceso directo en celular">
                            <span aria-hidden="true">📲</span>
                            <span>Instalar App</span>
                        </button>
                        @if($isStatusAdmin)
                        <div class="statuses-admin-alerts-group">
                            <button type="button" class="statuses-alert-btn is-active" id="btn-admin-status-alerts" title="Activar/pausar alertas sonoras y Push cuando comenten visitantes">
                                <span aria-hidden="true">🔔</span>
                                <span class="admin-alerts-label">Alertas de Voz/Chat</span>
                            </button>
                            <button type="button" class="statuses-test-sound-btn" id="btn-admin-test-alert" title="Probar timbre de notificación y registrar Push en este dispositivo">🔊 Probar</button>
                        </div>
                        @endif
                    </div>
                </div>

                @if($isStatusAdmin)
                <!-- Toast Flotante de Nuevo Comentario de Visitante para el Administrador -->
                <div class="admin-live-comment-alert" id="admin-live-comment-alert" role="status" aria-live="polite" hidden>
                    <div class="alca-icon" aria-hidden="true">🔔</div>
                    <div class="alca-text">
                        <strong id="admin-alert-toast-title">Nuevo comentario</strong>
                        <small id="admin-alert-toast-body"></small>
                    </div>
                    <div class="alca-actions">
                        <button type="button" class="alca-open-btn" id="admin-alert-toast-open">Ver chat</button>
                        <button type="button" class="alca-close-btn" id="admin-alert-toast-close" aria-label="Cerrar alerta">✕</button>
                    </div>
                </div>
                @endif

                <div class="home-statuses-strip" id="home-statuses-strip" aria-label="Estados de 24 horas del Jardín de Carla">
                    @if($canUploadStatus)
                    <!-- Tarjeta para Subir Estado Directamente desde Inicio (Admin o Invitado si está habilitado) -->
                    <button type="button" class="status-story-card status-create-card" id="btn-open-status-uploader" aria-label="Subir nuevo estado de 24 horas">
                        <div class="status-create-ring-wrap">
                            <span class="status-create-plus" aria-hidden="true">＋</span>
                        </div>
                        <strong class="status-create-title">Nuevo Estado</strong>
                        <span class="status-create-sub">Autoajuste · 24h</span>
                    </button>
                    @endif

                    @foreach($statusesList as $status)
                    @php
                        $statusMediaType = $status->media_type ?? 'image';
                        $isStatusVideo = $statusMediaType === 'video';
                        $isStatusAudio = $statusMediaType === 'audio';
                        $statusStickers = is_array($status->sticker_overlays) ? $status->sticker_overlays : [];
                    @endphp
                    <article class="status-story-card status-active-item {{ $isStatusAudio ? 'is-audio-status' : '' }}"
                             role="button"
                             tabindex="0"
                             data-status-id="{{ $status->id }}"
                             data-image-url="{{ $status->image_url }}"
                             data-media-type="{{ $statusMediaType }}"
                             data-audio-duration="{{ (int) ($status->audio_duration ?? 0) }}"
                             data-stickers='@json($statusStickers)'
                             data-caption="{{ $status->caption }}"
                             data-time-ago="{{ $status->time_ago }}"
                             data-remaining="{{ $status->remaining_label }}"
                             data-expires-at="{{ $status->expires_at_iso }}"
                             data-author-name="{{ $status->display_author }}"
                             data-is-guest="{{ $status->is_guest ? '1' : '0' }}"
                             data-comments-count="{{ (int) ($status->comments_count ?? 0) }}"
                             aria-label="Ver estado de {{ $status->display_author }}: {{ $status->caption ?: 'Instante del jardín' }}">
                        <!-- Fondo difuminado + miniatura autoajustada (foto, video o audio de voz) -->
                        @if($isStatusVideo)
                            <div class="status-card-bg-blur status-video-bg-blur">
                                <video src="{{ $status->image_url }}" muted loop playsinline></video>
                            </div>
                            <video class="status-card-img status-card-video" src="{{ $status->image_url }}" muted loop playsinline></video>
                            <span class="status-video-indicator-badge">🎬 Video</span>
                        @elseif($isStatusAudio)
                            <div class="status-card-audio-stage">
                                <div class="status-card-audio-disc" aria-hidden="true">🎤</div>
                                <div class="status-card-audio-waves" aria-hidden="true">
                                    <span></span><span></span><span></span><span></span><span></span>
                                </div>
                                <span class="status-video-indicator-badge">🎧 Nota de Voz</span>
                            </div>
                        @else
                            <div class="status-card-bg-blur" style="background-image: url('{{ $status->image_url }}');"></div>
                            <img class="status-card-img" src="{{ $status->image_url }}" alt="{{ $status->caption ?: 'Estado del jardín' }}" loading="lazy">
                        @endif
                        @if(!empty($statusStickers))
                        <div class="status-card-stickers-layer" aria-hidden="true">
                            @foreach($statusStickers as $stOverlay)
                                <img class="status-placed-sticker" src="{{ $stOverlay['url'] ?? '' }}" alt="" style="left: {{ $stOverlay['x'] ?? 50 }}%; top: {{ $stOverlay['y'] ?? 50 }}%; transform: translate(-50%, -50%) scale({{ $stOverlay['scale'] ?? 1 }});">
                            @endforeach
                        </div>
                        @endif
                        <div class="status-card-shade"></div>

                        <!-- Cabecera con aro luminoso oro-rosa estilo WhatsApp y contador 24h -->
                        <div class="status-card-top">
                            <span class="status-ring-avatar" aria-hidden="true">
                                <span class="status-ring-inner">🌹</span>
                            </span>
                            <span class="status-ttl-badge" title="Desaparece automáticamente a las 24 horas">⏳ {{ $status->remaining_label }}</span>
                            @if($isStatusAdmin)
                            <button type="button"
                                    class="status-card-delete-btn"
                                    data-delete-status="{{ $status->id }}"
                                    title="Eliminar este estado"
                                    aria-label="Eliminar estado">✕</button>
                            @endif
                        </div>

                        <!-- Pie con autor, frase y tiempo relativo -->
                        <div class="status-card-bottom">
                            <span class="status-card-author-tag">{{ $status->is_guest ? '🌸 ' : '🌹 ' }}{{ $status->display_author }}</span>
                            @if($status->caption)
                            <p class="status-card-caption">{{ $status->caption }}</p>
                            @endif
                            <div class="status-card-meta-row">
                                <span class="status-card-time">{{ $status->time_ago }}</span>
                                <span class="status-card-comments-pill" @if((int) ($status->comments_count ?? 0) === 0) hidden @endif>
                                    💬 <span class="status-card-comments-num">{{ (int) ($status->comments_count ?? 0) }}</span>
                                </span>
                            </div>
                        </div>
                    </article>
                    @endforeach

                    <div class="status-empty-placeholder" id="home-statuses-empty-msg" @if($statusesList->isNotEmpty()) hidden @endif>
                        <div class="status-empty-content">
                            <div class="status-empty-icon-wrap">
                                <span class="status-empty-icon">🌸</span>
                                <span class="status-empty-sparkle">✨</span>
                            </div>
                            <div class="status-empty-text-wrap">
                                <strong class="status-empty-title">El jardín espera un nuevo destello</strong>
                                <span class="status-empty-desc">Los instantes compartidos florecen aquí durante 24 horas antes de convertirse en recuerdos eternos.</span>
                            </div>
                        </div>
                        @if($canUploadStatus)
                        <button type="button" class="status-empty-action-btn" onclick="document.getElementById('btn-open-status-uploader')?.click()">
                            <span>✦ Publicar el primer instante</span>
                        </button>
                        @endif
                    </div>
                </div>
            </div>

            @if($canUploadStatus)
            <!-- Modal de Subida de Estados WhatsApp Premium (Fotos & Videos con Autoajuste) -->
            <dialog class="status-upload-dialog" id="garden-status-upload-dialog" aria-labelledby="status-upload-title">
                <div class="status-upload-card">
                    <header class="status-upload-header">
                        <div class="status-header-title-box">
                            <span class="status-header-badge">
                                <span class="status-badge-dot"></span> ESTADO 24 HORAS · ESTILO WHATSAPP
                            </span>
                            <h3 id="status-upload-title">Crear Nuevo Instante Efímero</h3>
                        </div>
                        <button type="button" class="status-modal-close-btn" id="btn-close-status-upload" aria-label="Cerrar modal">✕</button>
                    </header>

                    <form id="garden-status-upload-form" enctype="multipart/form-data">
                        <!-- Tabs: Foto/Video vs Audio de Voz -->
                        <div class="status-upload-mode-tabs" role="tablist">
                            <button type="button" class="status-mode-tab is-active" data-status-mode="media" role="tab">📸 Foto / Video</button>
                            <button type="button" class="status-mode-tab" data-status-mode="audio" role="tab">🎤 Nota de Voz / Audio</button>
                        </div>

                        <!-- Selector Dual: Imagen o Video -->
                        <label class="status-dropzone" id="status-upload-dropzone" for="status-upload-input">
                            <input type="file" id="status-upload-input" name="images[]" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime" multiple hidden>

                            <!-- Estado Vacío del Dropzone -->
                            <div class="status-dropzone-empty" id="status-dropzone-empty">
                                <div class="status-dropzone-icons-duo">
                                    <span class="dropzone-media-icon camera-icon" title="Fotos">📸</span>
                                    <span class="dropzone-media-icon video-icon" title="Videos">🎬</span>
                                </div>
                                <strong class="status-dropzone-headline">Arrastra o elige tus Fotos o Videos</strong>
                                <span class="status-dropzone-sub">Compatible con JPG, PNG, WEBP, MP4 y WEBM</span>
                                <div class="status-dropzone-features">
                                    <span class="dropzone-feat-pill">✨ Autoajuste Vertical & Panorámico</span>
                                    <span class="dropzone-feat-pill">⏳ Expira en 24h</span>
                                </div>
                            </div>

                            <!-- Escenario de Previsualización en Vivo Dual (Foto o Video + Stickers) -->
                            <div class="status-live-preview-stage" id="status-live-preview-stage" hidden>
                                <div class="status-preview-blur-bg" id="status-preview-blur-bg"></div>
                                <img class="status-preview-main-img" id="status-preview-main-img" src="" alt="Vista previa de imagen" style="display: none;">
                                <video class="status-preview-main-video" id="status-preview-main-video" autoplay muted loop playsinline style="display: none;"></video>
                                <div class="status-preview-stickers-layer" id="status-preview-stickers-layer"></div>
                                <div class="status-preview-overlay-info">
                                    <span class="status-preview-badge" id="status-preview-count-badge">✨ Autoajuste en vivo</span>
                                    <button type="button" class="status-preview-change-btn" id="btn-change-preview-media">Cambiar archivo</button>
                                </div>
                            </div>
                        </label>

                        <!-- Zona de Grabación / Audio para Estado 24h -->
                        <div class="status-upload-audio-zone" id="status-upload-audio-zone" hidden>
                            <div class="status-audio-card-preview" id="status-audio-card-preview">
                                <div class="status-audio-disc-icon">🎤</div>
                                <strong id="status-audio-state-title">Graba una nota de voz para tu estado (24h)</strong>
                                <span class="status-audio-timer" id="status-upload-voice-timer">0:00</span>
                                <div class="status-audio-btn-row">
                                    <button type="button" class="button button-primary status-audio-rec-btn" id="btn-status-upload-rec">🎤 Grabar Voz</button>
                                    <button type="button" class="button button-outline" id="btn-status-upload-rec-stop" hidden>⏹ Detener</button>
                                    <label class="button button-outline status-audio-file-label">
                                        <span>📁 Subir MP3 / M4A</span>
                                        <input type="file" id="status-upload-audio-file" accept="audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/mp4,audio/aac,audio/webm" hidden>
                                    </label>
                                </div>
                                <div id="status-upload-audio-player-wrap" class="status-upload-audio-player-wrap" hidden></div>
                                <div class="status-preview-stickers-layer is-audio-layer" id="status-audio-stickers-layer"></div>
                            </div>
                        </div>

                        <!-- Barra de Stickers Open Source para pegar sobre el Estado -->
                        <div class="status-upload-sticker-bar">
                            <button type="button" class="status-sticker-add-btn" id="btn-status-upload-sticker">✨ Pegar Sticker Open-Source</button>
                            <small class="status-sticker-hint" id="status-sticker-hint">Toca un sticker para pegarlo (clic sobre él para quitarlo)</small>
                        </div>

                        <!-- Input de Nombre (solo para invitados) y Leyenda Estilo WhatsApp -->
                        @if(!$isStatusAdmin)
                        <div class="status-upload-field" style="padding-bottom: 0;">
                            <label for="status-upload-author" class="status-caption-label">
                                <span>Tu nombre o apodo</span>
                                <span class="status-caption-counter">Visible en tu estado</span>
                            </label>
                            <div class="status-caption-input-wrap">
                                <input type="text" id="status-upload-author" name="author_name" maxlength="80" placeholder="Ej. Ana, Carlos, Lucía..." autocomplete="name" required>
                            </div>
                        </div>
                        @endif

                        <div class="status-upload-field">
                            <label for="status-upload-caption" class="status-caption-label">
                                <span>Añadir un pensamiento o frase</span>
                                <span class="status-caption-counter" id="status-caption-counter">0 / 280</span>
                            </label>
                            <div class="status-caption-input-wrap">
                                <input type="text" id="status-upload-caption" name="caption" maxlength="280" placeholder="Escribe un mensaje para tu estado... ✨" autocomplete="off">
                                <div class="status-quick-emojis">
                                    <button type="button" class="btn-quick-emoji" data-emoji="🌹">🌹</button>
                                    <button type="button" class="btn-quick-emoji" data-emoji="✨">✨</button>
                                    <button type="button" class="btn-quick-emoji" data-emoji="😂">😂</button>
                                    <button type="button" class="btn-emoji-picker-trigger" id="btn-status-caption-emoji" data-emoji-target="status-upload-caption" title="Más emojis" aria-label="Abrir selector de emojis">😊+</button>
                                </div>
                            </div>
                        </div>

                        <!-- Acciones del Modal -->
                        <div class="status-upload-actions">
                            <button type="button" class="button button-outline status-btn-cancel" id="btn-cancel-status-upload">Cancelar</button>
                            <button type="submit" class="button button-primary status-btn-submit" id="btn-submit-status-upload">
                                <span>✦ Publicar por 24 horas</span>
                            </button>
                        </div>
                    </form>
                </div>
            </dialog>
            @endif

            <!-- Visor de Estados a Pantalla Completa Estilo WhatsApp (Autoajuste Inteligente Dual) -->
            <dialog class="status-viewer-dialog" id="garden-status-viewer-dialog" aria-label="Visor de Estados de 24 horas">
                <div class="status-viewer-shell" id="status-viewer-shell">
                    <!-- Barras de progreso segmentadas estilo WhatsApp -->
                    <div class="status-viewer-progress-track" id="status-viewer-progress-track"></div>

                    <!-- Cabecera del visor -->
                    <header class="status-viewer-header">
                        <div class="status-viewer-author">
                            <span class="status-viewer-avatar" id="status-viewer-avatar">🌹</span>
                            <div class="status-viewer-meta">
                                <strong id="status-viewer-author-name">El Jardín de Carla</strong>
                                <span id="status-viewer-time">Justo ahora · ⏳ 24h</span>
                                <span class="status-presence-pill {{ ($adminPresence['is_online'] ?? false) ? 'is-online' : '' }}" id="status-viewer-presence">
                                    {{ ($adminPresence['is_online'] ?? false) ? '🟢 ' : '🕒 ' }}{{ $adminPresence['label'] ?? 'Últ. vez desconectado' }}
                                </span>
                            </div>
                        </div>
                        <div class="status-viewer-controls">
                            <button type="button" class="status-viewer-ctrl-btn" id="btn-status-viewer-pause" title="Pausar / Reanudar" aria-label="Pausar o reanudar estado">⏸</button>
                            @if($isStatusAdmin)
                            <button type="button" class="status-viewer-ctrl-btn status-viewer-del-btn" id="btn-status-viewer-delete" title="Eliminar este estado" aria-label="Eliminar estado">🗑️</button>
                            @endif
                            <button type="button" class="status-viewer-ctrl-btn" id="btn-status-viewer-close" title="Cerrar" aria-label="Cerrar visor">✕</button>
                        </div>
                    </header>

                    <!-- Escenario con Autoajuste Inteligente Dual (Foto, Video o Audio + Stickers) -->
                    <div class="status-viewer-stage" id="status-viewer-stage">
                        <div class="status-viewer-backdrop-blur" id="status-viewer-backdrop-blur"></div>
                        <img class="status-viewer-main-photo" id="status-viewer-main-photo" src="" alt="Estado de Carla Lorena" style="display: none;">
                        <video class="status-viewer-main-video" id="status-viewer-main-video" playsinline webkit-playsinline style="display: none;"></video>
                        <div class="status-viewer-audio-stage" id="status-viewer-audio-stage" hidden>
                            <div class="status-viewer-audio-disc" aria-hidden="true">🎧</div>
                            <strong class="status-viewer-audio-label">Nota de Voz de 24 horas</strong>
                            <div id="status-viewer-audio-player-mount"></div>
                        </div>
                        <div class="status-viewer-stickers-layer" id="status-viewer-stickers-layer" aria-hidden="true"></div>
                        <button type="button" class="status-viewer-nav status-nav-prev" id="btn-status-prev" aria-label="Estado anterior">‹</button>
                        <button type="button" class="status-viewer-nav status-nav-next" id="btn-status-next" aria-label="Siguiente estado">›</button>
                    </div>

                    <!-- Pie con frase / leyenda y botón de comentarios -->
                    <footer class="status-viewer-footer" id="status-viewer-footer">
                        <p class="status-viewer-caption" id="status-viewer-caption"></p>
                        <div class="status-viewer-actions-row">
                            <button type="button" class="status-comments-toggle-btn" id="btn-toggle-status-comments" aria-expanded="false" aria-controls="status-comments-drawer">
                                <span aria-hidden="true">💬</span>
                                <span>Comentarios</span>
                                <span class="status-comments-count-badge" id="status-viewer-comments-count">0</span>
                            </button>
                        </div>
                    </footer>

                    <!-- Cajón deslizable de comentarios del estado (Chat en vivo profesional) -->
                    <section class="status-comments-drawer" id="status-comments-drawer" aria-label="Chat del estado en vivo" hidden>
                        <header class="status-comments-drawer-header">
                            <div class="status-comments-drawer-title">
                                <span>💬 Chat en vivo</span>
                                <span class="status-presence-pill {{ ($adminPresence['is_online'] ?? false) ? 'is-online' : '' }}" id="status-chat-presence">
                                    {{ ($adminPresence['is_online'] ?? false) ? '🟢 ' : '🕒 ' }}{{ $adminPresence['label'] ?? 'Últ. vez desconectado' }}
                                </span>
                            </div>
                            <button type="button" class="status-viewer-ctrl-btn" id="btn-close-status-comments" aria-label="Cerrar chat">✕</button>
                        </header>

                        <div class="status-comments-list" id="status-comments-list" role="log" aria-live="polite"></div>

                        <form class="status-comment-form" id="status-comment-form">
                            <div class="status-chat-context-banner" id="status-reply-preview" hidden>
                                <div class="status-chat-context-text">
                                    <span>↩ Respondiendo a <strong id="status-reply-author"></strong>:</span>
                                    <small id="status-reply-snippet"></small>
                                </div>
                                <button type="button" class="status-chat-context-close" id="btn-cancel-reply" aria-label="Cancelar respuesta">✕</button>
                            </div>

                            <div class="status-chat-context-banner is-editing" id="status-edit-banner" hidden>
                                <div class="status-chat-context-text">
                                    <span>✏️ Editando comentario</span>
                                    <small>Los cambios se actualizarán en vivo</small>
                                </div>
                                <button type="button" class="status-chat-context-close" id="btn-cancel-edit" aria-label="Cancelar edición">✕</button>
                            </div>

                            @guest
                            <div class="status-guest-identity-bar" id="status-guest-identity-bar">
                                <div class="status-guest-chip" id="status-guest-chip" hidden>
                                    <span>👤 <strong id="status-guest-chip-name"></strong></span>
                                    <button type="button" class="status-guest-chip-edit" id="btn-edit-guest-name">Cambiar</button>
                                </div>
                                <input type="text"
                                       class="status-comment-author-input"
                                       id="status-comment-author"
                                       name="author_name"
                                       maxlength="80"
                                       placeholder="Tu nombre o apodo para el chat..."
                                       autocomplete="name"
                                       required>
                            </div>
                            @else
                            <input type="hidden"
                                   id="status-comment-author"
                                   name="author_name"
                                   value="{{ auth()->user()->name }}">
                            <div class="status-comment-logged-as">
                                Conectado como <strong>{{ auth()->user()->name }}</strong>
                            </div>
                            @endguest
                            <div class="status-voice-recording-bar" id="status-voice-recording-bar" hidden>
                                <span class="status-voice-rec-dot" aria-hidden="true"></span>
                                <span>Grabando voz...</span>
                                <strong id="status-chat-voice-timer">0:00</strong>
                                <button type="button" class="status-voice-cancel-btn" id="btn-status-voice-cancel" title="Cancelar audio">🗑️</button>
                                <button type="button" class="status-voice-send-btn" id="btn-status-voice-send" title="Enviar audio">➤</button>
                            </div>
                            <div class="status-composer-pill" id="status-composer-pill">
                                <button type="button" class="status-composer-emoji-btn btn-emoji-picker-trigger" id="btn-status-chat-emoji" data-emoji-target="status-comment-body" title="Insertar emoji" aria-label="Insertar emoji">😊</button>
                                <button type="button" class="status-composer-emoji-btn" id="btn-status-chat-sticker" title="Stickers Open Source" aria-label="Enviar sticker">✨</button>
                                <input type="text"
                                       class="status-comment-body-input"
                                       id="status-comment-body"
                                       name="body"
                                       maxlength="500"
                                       placeholder="Escribe un mensaje..."
                                       autocomplete="off">
                                <button type="button" class="status-composer-voice-btn" id="btn-status-chat-voice" title="Enviar nota de voz" aria-label="Grabar nota de voz">🎤</button>
                                <button type="submit" class="status-comment-submit-btn" id="btn-submit-status-comment" aria-label="Enviar mensaje">
                                    <span>Enviar</span>
                                    <span aria-hidden="true">➤</span>
                                </button>
                            </div>
                            <div class="status-comment-form-footer">
                                <p class="status-comment-feedback" id="status-comment-feedback" hidden></p>
                                <span class="status-comment-char-counter" id="status-comment-char-counter">0 / 500</span>
                            </div>
                        </form>
                    </section>
                </div>
            </dialog>

            <!-- Selector de Emojis Compartido (Plantilla con Buscador, Más Usados y Categorías) -->
            <div class="garden-emoji-picker" id="garden-emoji-picker" role="dialog" aria-label="Selector de emojis" hidden>
                <div class="garden-emoji-search-wrap">
                    <input type="search" class="garden-emoji-search" id="garden-emoji-search" placeholder="Buscar emoji (risa, triste, amor, flor...)" autocomplete="off">
                </div>
                <div class="garden-emoji-tabs" id="garden-emoji-tabs" role="tablist"></div>
                <div class="garden-emoji-grid" id="garden-emoji-grid"></div>
            </div>

            <!-- Sección Editorial: Rincones que esperan por ti -->
            <section class="home-discover content-width" aria-labelledby="discover-title">
                <div class="section-heading">
                    <div>
                        <p class="eyebrow">TU MUNDO A TU MEDIDA</p>
                        <h2 id="discover-title">Rincones que esperan por ti</h2>
                    </div>
                    <div class="heading-actions" style="display: flex; align-items: center; gap: 14px;">
                        @auth
                        <button type="button" id="btn-add-home-card" class="button button-sm button-primary" style="display: inline-flex; align-items: center; gap: 6px; padding: 6px 14px; font-size: 13px;">
                            <span aria-hidden="true">✦</span> Agregar Tarjeta
                        </button>
                        @endauth
                        <a class="text-link" href="#mapa" data-go="mapa">Ver el mapa del jardín secreto <span aria-hidden="true">→</span></a>
                    </div>
                </div>
                <div class="space-grid" id="home-space-grid">
                    @forelse($homeCards as $card)
                        <div class="space-card {{ $card->style_variant }} luxury-card"
                             data-card-id="{{ $card->id }}"
                             data-card-title="{{ $card->title }}"
                             data-card-subtitle="{{ $card->subtitle }}"
                             data-card-icon="{{ $card->emblem_icon }}"
                             data-card-desc="{{ $card->description }}"
                             data-card-quote="{{ $card->quote }}"
                             data-card-screen="{{ $card->target_screen }}"
                             data-card-variant="{{ $card->style_variant }}"
                             data-card-order="{{ $card->sort_order }}"
                             style="cursor: pointer;">
                            <div class="card-top-bar">
                                <span class="card-icon-emblem">{{ $card->emblem_icon ?: '🌸' }}</span>
                                <span class="card-number">{{ str_pad($card->sort_order ?? $loop->iteration, 2, '0', STR_PAD_LEFT) }} · {{ strtoupper($card->subtitle ?: 'RINCÓN') }}</span>
                                @auth
                                <div class="card-admin-actions" style="margin-left: auto; display: flex; gap: 5px; z-index: 5;">
                                    <button type="button" class="btn-home-card-edit" data-id="{{ $card->id }}" title="Editar tarjeta" style="background: rgba(255,255,255,0.92); border: 1px solid rgba(228, 202, 208, 0.8); border-radius: 6px; padding: 3px 6px; cursor: pointer; font-size: 12px; line-height: 1;">✏️</button>
                                    <button type="button" class="btn-home-card-delete" data-id="{{ $card->id }}" title="Eliminar tarjeta" style="background: rgba(255,255,255,0.92); border: 1px solid rgba(228, 202, 208, 0.8); border-radius: 6px; padding: 3px 6px; cursor: pointer; font-size: 12px; line-height: 1;">🗑️</button>
                                </div>
                                @endauth
                            </div>
                            <a class="space-card-body-link" href="#{{ $card->target_screen }}" data-go="{{ $card->target_screen }}" style="display: flex; flex-direction: column; flex: 1; width: 100%; text-decoration: none; color: inherit;">
                                <h3>{{ $card->title }}</h3>
                                <p>{{ $card->description }}</p>
                                @if($card->quote)
                                    <span class="card-mini-quote">«{{ $card->quote }}»</span>
                                @endif
                                <span class="card-arrow" aria-hidden="true">↗</span>
                            </a>
                        </div>
                    @empty
                        <div class="space-card space-card-large luxury-card" style="cursor: pointer;">
                            <div class="card-top-bar">
                                <span class="card-icon-emblem">🌸</span>
                                <span class="card-number">01 · RECUERDOS</span>
                            </div>
                            <a class="space-card-body-link" href="#galeria" data-go="galeria" style="display: flex; flex-direction: column; flex: 1; width: 100%; text-decoration: none; color: inherit;">
                                <h3>La Galería</h3>
                                <p>Instantes y fotografías para revivir recuerdos bonitos que iluminan el tiempo.</p>
                                <span class="card-mini-quote">«Cada imagen guarda un pedacito de sol»</span>
                                <span class="card-arrow" aria-hidden="true">↗</span>
                            </a>
                        </div>
                    @endforelse
                </div>
            </section>

            <!-- Banner Editorial de Cierre (Segmento Poético de Despedida) -->
            <div class="content-width home-closing-segment-wrapper">
                <div class="editorial-closing-card">
                    <div class="closing-card-ambient"></div>
                    <span class="closing-eyebrow">✦ EL JARDÍN DE CARLA LORENA ✦</span>
                    <h2 class="closing-quote">«Cada día es una oportunidad para crear algo extraordinario.»</h2>
                    <div class="closing-author-wrap">
                        <span class="closing-rose-icon">🌹</span>
                        <span class="closing-author">Carla Lorena</span>
                        <span class="closing-dot">·</span>
                        <span class="closing-sub">Belleza, Naturaleza y Sueños</span>
                    </div>
                </div>
            </div>
        </section>
