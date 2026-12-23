<?php

namespace App\Http\Controllers;

use App\Models\GardenSetting;
use App\Models\PrivateChatCall;
use App\Models\PrivateChatRtcSignal;
use App\Models\PrivateChatTheaterState;
use App\Models\PrivateChatTrack;
use App\Models\SeasonAudio;
use App\Services\GardenAudioLibraryService;
use App\Services\WebPushNotificationService;
use App\Support\MediaStickerSecurity;
use Illuminate\Http\Client\Pool;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class PrivateChatTheaterController extends Controller
{
    public static function iceServersPayload(): array
    {
        $servers = [
            [
                'urls' => [
                    'stun:stun.l.google.com:19302',
                    'stun:stun1.l.google.com:19302',
                    'stun:stun2.l.google.com:19302',
                    'stun:stun3.l.google.com:19302',
                    'stun:stun4.l.google.com:19302',
                    'stun:stun.cloudflare.com:3478',
                ],
            ],
        ];

        $turnUrls = trim((string) (env('WEBRTC_TURN_URLS', '') ?: (GardenSetting::getValue('webrtc_turn_urls') ?? '')));
        $turnUser = trim((string) (env('WEBRTC_TURN_USERNAME', '') ?: (GardenSetting::getValue('webrtc_turn_username') ?? '')));
        $turnCred = trim((string) (env('WEBRTC_TURN_CREDENTIAL', '') ?: (GardenSetting::getValue('webrtc_turn_credential') ?? '')));

        if ($turnUrls !== '') {
            $urlList = array_values(array_filter(array_map('trim', explode(',', $turnUrls))));
            if (! empty($urlList)) {
                $turnEntry = ['urls' => $urlList];
                if ($turnUser !== '') {
                    $turnEntry['username'] = $turnUser;
                }
                if ($turnCred !== '') {
                    $turnEntry['credential'] = $turnCred;
                }
                $servers[] = $turnEntry;
            }
        }

        // Soporte opcional para API dinámica de credenciales TURN (ej. Metered Open Relay en cPanel)
        $turnApiUrl = trim((string) (env('WEBRTC_TURN_API_URL', '') ?: (GardenSetting::getValue('webrtc_turn_api_url') ?? '')));
        if ($turnApiUrl !== '' && preg_match('/^https:\/\//i', $turnApiUrl) && ! app()->runningUnitTests()) {
            try {
                $dynamicServers = Cache::remember('webrtc_dynamic_ice_' . sha1($turnApiUrl), now()->addMinutes(45), function () use ($turnApiUrl) {
                    $res = Http::timeout(3)->get($turnApiUrl);
                    return ($res->successful() && is_array($res->json())) ? $res->json() : [];
                });
                if (! empty($dynamicServers)) {
                    foreach ($dynamicServers as $entry) {
                        if (is_array($entry) && ! empty($entry['urls'])) {
                            $servers[] = $entry;
                        }
                    }
                }
            } catch (\Throwable) {
            }
        }

        return $servers;
    }

    public static function extractYoutubeId(?string $url): ?string
    {
        if (! is_string($url) || trim($url) === '') {
            return null;
        }

        if (preg_match('/(?:youtube(?:-nocookie)?\.com\/(?:(?:watch\?(?:[^#]*&)?v=)|(?:embed\/|shorts\/|live\/|v\/))|youtu\.be\/)([A-Za-z0-9_-]{11})/i', trim($url), $m)) {
            return $m[1];
        }

        return null;
    }

    private static ?bool $hasMsAnchorColumn = null;

    /**
     * Campos del ancla temporal del timeline compartido (segundos + milisegundos si existe la columna).
     */
    public static function timeAnchorFields(): array
    {
        $fields = ['state_updated_at' => now()];

        if (self::$hasMsAnchorColumn === null) {
            self::$hasMsAnchorColumn = Schema::hasTable('private_chat_theater_states')
                && Schema::hasColumn('private_chat_theater_states', 'state_updated_ms');
        }

        if (self::$hasMsAnchorColumn) {
            $fields['state_updated_ms'] = (int) round(microtime(true) * 1000);
        }

        return $fields;
    }

    public static function theaterPayload(): array
    {
        if (! Schema::hasTable('private_chat_theater_states')) {
            return [
                'mode' => 'idle',
                'version' => 1,
            ];
        }

        $state = PrivateChatTheaterState::singleton();
        // Un único instante para la posición estimada y el reloj del servidor (ancla coherente)
        $nowMs = (int) round(microtime(true) * 1000);

        return [
            'mode' => $state->mode ?: 'idle',
            'host_role' => $state->host_role,
            'media_kind' => $state->media_kind,
            'media_url' => $state->media_url,
            'youtube_id' => $state->media_kind === 'youtube' ? self::extractYoutubeId($state->media_url) : null,
            'media_title' => $state->media_title,
            'rtc_session_token' => $state->rtc_session_token,
            'is_playing' => (bool) $state->is_playing,
            'playback_position' => round($state->currentEstimatedPosition($nowMs), 3),
            'playback_rate' => (float) ($state->playback_rate ?? 1.0),
            'version' => (int) ($state->version ?? 1),
            'server_time_ms' => $nowMs,
            'queue' => array_values(is_array($state->queue_json ?? null) ? $state->queue_json : []),
        ];
    }

    public function state(Request $request): JsonResponse
    {
        $paired = PrivateChatController::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        return response()->json([
            'success' => true,
            'theater' => self::theaterPayload(),
            'voice' => self::voicePayload(),
            'ice_servers' => self::iceServersPayload(),
        ]);
    }

    public static function voicePayload(): array
    {
        if (! Schema::hasTable('private_chat_theater_states') || ! Schema::hasColumn('private_chat_theater_states', 'voice_status')) {
            return [
                'status' => 'idle',
                'host_role' => null,
                'session_token' => null,
                'admin_joined' => false,
                'guest_joined' => false,
                'admin_muted' => false,
                'guest_muted' => false,
            ];
        }

        $state = PrivateChatTheaterState::singleton();

        return [
            'status' => $state->voice_status ?: 'idle',
            'host_role' => $state->voice_host_role,
            'session_token' => $state->voice_session_token,
            'admin_joined' => (bool) $state->voice_admin_joined,
            'guest_joined' => (bool) $state->voice_guest_joined,
            'admin_muted' => (bool) $state->voice_admin_muted,
            'guest_muted' => (bool) $state->voice_guest_muted,
        ];
    }

    /**
     * Unirse o iniciar la sala de voz bidireccional en vivo (para hablar o cantar juntos).
     */
    public function joinVoiceRoom(Request $request): JsonResponse
    {
        $paired = PrivateChatController::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $validated = $request->validate([
            'muted' => ['nullable', 'boolean'],
        ]);

        $role = $paired['role'] === 'admin' ? 'admin' : 'guest';
        $state = PrivateChatTheaterState::singleton();
        $isNewVoiceRoom = $state->voice_status !== 'active' || ! $state->voice_session_token;
        $latestSignalId = 0;

        if ($isNewVoiceRoom) {
            PrivateChatRtcSignal::query()
                ->where('created_at', '<', now()->subHours(2))
                ->delete();

            $state->voice_status = 'active';
            $state->voice_host_role = $role;
            $state->voice_session_token = Str::uuid()->toString();
            $state->voice_admin_joined = $role === 'admin';
            $state->voice_guest_joined = $role === 'guest';
            $state->voice_admin_muted = $role === 'admin' ? (bool) ($validated['muted'] ?? false) : false;
            $state->voice_guest_muted = $role === 'guest' ? (bool) ($validated['muted'] ?? false) : false;
        } else {
            // Tomar el último signal_id previo al reingreso para no reproducir ofertas/ICE viejos
            $latestSignalId = (int) PrivateChatRtcSignal::query()
                ->where('session_token', $state->voice_session_token)
                ->max('id');

            if ($role === 'admin') {
                $state->voice_admin_joined = true;
                if (array_key_exists('muted', $validated)) {
                    $state->voice_admin_muted = (bool) $validated['muted'];
                }
            } else {
                $state->voice_guest_joined = true;
                if (array_key_exists('muted', $validated)) {
                    $state->voice_guest_muted = (bool) $validated['muted'];
                }
            }
        }

        $state->save();

        if ($isNewVoiceRoom) {
            try {
                app(WebPushNotificationService::class)->sendPrivateChatLiveActivityAlert(
                    $role,
                    '🎙️ ' . $paired['name'] . ' abrió audio en vivo',
                    'Toca para hablar o cantar juntos en tiempo real.',
                    'pchat-voice-' . $state->voice_session_token
                );
            } catch (\Throwable) {
            }
        }

        return response()->json([
            'success' => true,
            'voice' => self::voicePayload(),
            'latest_signal_id' => $latestSignalId,
            'ice_servers' => self::iceServersPayload(),
        ]);
    }

    /**
     * Actualizar estado de micrófono silenciado/activo en la sala de voz en vivo.
     */
    public function updateVoiceState(Request $request): JsonResponse
    {
        $paired = PrivateChatController::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $validated = $request->validate([
            'muted' => ['required', 'boolean'],
        ]);

        $state = PrivateChatTheaterState::singleton();
        if ($paired['role'] === 'admin') {
            $state->voice_admin_muted = (bool) $validated['muted'];
        } else {
            $state->voice_guest_muted = (bool) $validated['muted'];
        }
        $state->save();

        return response()->json([
            'success' => true,
            'voice' => self::voicePayload(),
        ]);
    }

    /**
     * Salir de la sala de voz en vivo (o finalizarla si ambos salieron / end_all).
     */
    public function leaveVoiceRoom(Request $request): JsonResponse
    {
        $paired = PrivateChatController::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $state = PrivateChatTheaterState::singleton();
        $oldToken = $state->voice_session_token;

        if ($paired['role'] === 'admin') {
            $state->voice_admin_joined = false;
            $state->voice_admin_muted = false;
        } else {
            $state->voice_guest_joined = false;
            $state->voice_guest_muted = false;
        }

        $endAll = $request->boolean('end_all', false);
        if ($endAll || (! $state->voice_admin_joined && ! $state->voice_guest_joined)) {
            $state->voice_status = 'idle';
            $state->voice_host_role = null;
            $state->voice_session_token = null;
            $state->voice_admin_joined = false;
            $state->voice_guest_joined = false;
            $state->voice_admin_muted = false;
            $state->voice_guest_muted = false;

            if ($oldToken) {
                PrivateChatRtcSignal::create([
                    'session_token' => $oldToken,
                    'sender_role' => $paired['role'],
                    'signal_type' => 'hangup',
                    'payload' => null,
                ]);
            }
        } elseif ($state->voice_host_role === $paired['role']) {
            // Reasignar anfitrión al participante restante por si el creador salió primero
            $state->voice_host_role = $state->voice_admin_joined ? 'admin' : 'guest';
        }

        $state->save();

        return response()->json([
            'success' => true,
            'voice' => self::voicePayload(),
        ]);
    }

    private static function isValidSharedMediaUrl(string $rawUrl): bool
    {
        if (
            str_starts_with($rawUrl, '/storage/')
            || str_starts_with($rawUrl, '/audio/')
            || str_starts_with($rawUrl, '/private-chat/music/tracks/')
        ) {
            return true;
        }

        return (bool) filter_var($rawUrl, FILTER_VALIDATE_URL)
            && preg_match('/^https?:\/\//i', $rawUrl);
    }

    private static function detectWatchPartyKind(string $rawUrl, ?string $hint = null): string
    {
        if (self::extractYoutubeId($rawUrl)) {
            return 'youtube';
        }

        if (
            $hint === 'audio'
            || str_starts_with($rawUrl, '/private-chat/music/tracks/')
            || str_starts_with($rawUrl, '/audio/')
            || preg_match('/\.(mp3|m4a|wav|ogg|oga|aac|flac|opus)(?:\?|$)/i', $rawUrl)
        ) {
            return 'audio_url';
        }

        return 'video_url';
    }

    /**
     * Inicia modo Cine / Música Sincronizada (Watch Party) con YouTube o enlace directo MP3/MP4/WebM.
     */
    public function startWatchParty(Request $request): JsonResponse
    {
        $paired = PrivateChatController::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $validated = $request->validate([
            'url' => ['required', 'string', 'max:1000'],
            'title' => ['nullable', 'string', 'max:200'],
            'media_kind' => ['nullable', 'string', 'in:audio,video,youtube'],
            'position' => ['nullable', 'numeric', 'min:0', 'max:86400'],
            'is_playing' => ['nullable', 'boolean'],
        ]);

        $rawUrl = trim($validated['url']);
        if (! self::isValidSharedMediaUrl($rawUrl)) {
            return response()->json([
                'success' => false,
                'message' => 'Ingresa un enlace válido de YouTube o URL directa http(s) de audio/video.',
            ], 422);
        }

        $mediaKind = self::detectWatchPartyKind($rawUrl, $validated['media_kind'] ?? null);
        $title = trim(strip_tags((string) ($validated['title'] ?? ''))) ?: match ($mediaKind) {
            'youtube' => 'Video de YouTube sincronizado',
            'audio_url' => 'Música MP3 sincronizada',
            default => 'Película sincronizada',
        };

        $state = PrivateChatTheaterState::singleton();
        $state->forceFill([
            'mode' => 'watch_party',
            'host_role' => $paired['role'],
            'media_kind' => $mediaKind,
            'media_url' => $rawUrl,
            'media_title' => $title,
            'rtc_session_token' => null,
            'is_playing' => (bool) ($validated['is_playing'] ?? true),
            'playback_position' => round((float) ($validated['position'] ?? 0), 2),
            'playback_rate' => 1.0,
            ...self::timeAnchorFields(),
            'version' => (int) $state->version + 1,
        ])->save();

        try {
            if ($mediaKind === 'audio_url') {
                app(WebPushNotificationService::class)->sendPrivateChatMusicSyncAlert(
                    $paired['role'],
                    $paired['name'],
                    $title,
                    (int) $state->version
                );
            } else {
                app(WebPushNotificationService::class)->sendPrivateChatLiveActivityAlert(
                    $paired['role'],
                    '🍿 ' . $paired['name'] . ' inició Cine Sincronizado',
                    $title,
                    'pchat-wp-' . $state->version
                );
            }
        } catch (\Throwable) {
        }

        return response()->json([
            'success' => true,
            'theater' => self::theaterPayload(),
        ]);
    }

    /**
     * Añadir un video de YouTube o enlace MP3/MP4 a la cola compartida de Watch Party.
     */
    public function addToQueue(Request $request): JsonResponse
    {
        $paired = PrivateChatController::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $validated = $request->validate([
            'url' => ['required', 'string', 'max:1000'],
            'title' => ['nullable', 'string', 'max:200'],
        ]);

        $rawUrl = trim($validated['url']);
        if (! self::isValidSharedMediaUrl($rawUrl)) {
            return response()->json([
                'success' => false,
                'message' => 'Enlace no válido para agregar a la cola.',
            ], 422);
        }

        $ytId = self::extractYoutubeId($rawUrl);
        $title = trim(strip_tags((string) ($validated['title'] ?? ''))) ?: ($ytId ? 'Video de YouTube' : 'Pista en cola');

        $state = PrivateChatTheaterState::singleton();
        $queue = array_values(is_array($state->queue_json ?? null) ? $state->queue_json : []);
        if (count($queue) >= 25) {
            return response()->json([
                'success' => false,
                'message' => 'La cola ya tiene el máximo de 25 elementos.',
            ], 422);
        }

        $queue[] = [
            'id' => Str::random(10),
            'url' => $rawUrl,
            'title' => $title,
            'youtube_id' => $ytId,
            'added_by' => $paired['name'],
        ];

        $state->forceFill([
            'queue_json' => $queue,
            'version' => (int) $state->version + 1,
        ])->save();

        return response()->json([
            'success' => true,
            'theater' => self::theaterPayload(),
        ]);
    }

    /**
     * Avanzar al siguiente elemento de la cola compartida y reproducirlo para ambos.
     */
    public function advanceQueue(Request $request): JsonResponse
    {
        $paired = PrivateChatController::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $state = PrivateChatTheaterState::singleton();
        $queue = array_values(is_array($state->queue_json ?? null) ? $state->queue_json : []);
        if (empty($queue)) {
            return response()->json([
                'success' => true,
                'advanced' => false,
                'theater' => self::theaterPayload(),
            ]);
        }

        $next = array_shift($queue);
        $rawUrl = (string) ($next['url'] ?? '');
        $ytId = self::extractYoutubeId($rawUrl);
        $mediaKind = self::detectWatchPartyKind($rawUrl);
        $nextTitle = (string) ($next['title'] ?? 'Pista en cola');

        $state->forceFill([
            'mode' => 'watch_party',
            'host_role' => $paired['role'],
            'media_kind' => $mediaKind,
            'media_url' => $rawUrl,
            'media_title' => $nextTitle,
            'rtc_session_token' => null,
            'is_playing' => true,
            'playback_position' => 0,
            'playback_rate' => 1.0,
            'queue_json' => $queue,
            ...self::timeAnchorFields(),
            'version' => (int) $state->version + 1,
        ])->save();

        if ($mediaKind === 'audio_url') {
            try {
                app(WebPushNotificationService::class)->sendPrivateChatMusicSyncAlert(
                    $paired['role'],
                    $paired['name'],
                    $nextTitle,
                    (int) $state->version
                );
            } catch (\Throwable) {
            }
        }

        return response()->json([
            'success' => true,
            'advanced' => true,
            'theater' => self::theaterPayload(),
        ]);
    }

    /**
     * Quitar un elemento de la cola compartida.
     */
    public function removeFromQueue(Request $request, string $itemId): JsonResponse
    {
        $paired = PrivateChatController::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $state = PrivateChatTheaterState::singleton();
        $queue = array_values(array_filter(
            is_array($state->queue_json ?? null) ? $state->queue_json : [],
            fn ($item) => (string) ($item['id'] ?? '') !== $itemId
        ));

        $state->forceFill([
            'queue_json' => $queue,
            'version' => (int) $state->version + 1,
        ])->save();

        return response()->json([
            'success' => true,
            'theater' => self::theaterPayload(),
        ]);
    }

    /**
     * Sincroniza Play / Pause / Seek / Velocidad entre ambos participantes.
     */
    public function syncWatchParty(Request $request): JsonResponse
    {
        $paired = PrivateChatController::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $validated = $request->validate([
            'is_playing' => ['required', 'boolean'],
            'playback_position' => ['required', 'numeric', 'min:0', 'max:86400'],
            'playback_rate' => ['nullable', 'numeric', 'min:0.5', 'max:2.5'],
        ]);

        $state = PrivateChatTheaterState::singleton();
        if ($state->mode !== 'watch_party') {
            return response()->json([
                'success' => false,
                'message' => 'No hay una sesión de Cine Sincronizado activa.',
            ], 422);
        }

        $state->forceFill([
            'is_playing' => (bool) $validated['is_playing'],
            'playback_position' => round((float) $validated['playback_position'], 3),
            'playback_rate' => round((float) ($validated['playback_rate'] ?? $state->playback_rate ?? 1.0), 2),
            ...self::timeAnchorFields(),
            'version' => (int) $state->version + 1,
        ])->save();

        return response()->json([
            'success' => true,
            'theater' => self::theaterPayload(),
        ]);
    }

    /**
     * Inicia sesión de Compartir Pantalla o Transmisión de Video en Vivo (WebRTC P2P).
     */
    public function startScreenShare(Request $request): JsonResponse
    {
        $paired = PrivateChatController::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $validated = $request->validate([
            'title' => ['nullable', 'string', 'max:200'],
        ]);

        PrivateChatRtcSignal::query()
            ->where('created_at', '<', now()->subHours(2))
            ->delete();

        $token = Str::uuid()->toString();
        $state = PrivateChatTheaterState::singleton();
        $state->forceFill([
            'mode' => 'screen_share',
            'host_role' => $paired['role'],
            'media_kind' => 'stream',
            'media_url' => null,
            'media_title' => $screenTitle = (trim(strip_tags((string) ($validated['title'] ?? ''))) ?: 'Transmisión en vivo'),
            'rtc_session_token' => $token,
            'is_playing' => true,
            'playback_position' => 0,
            'playback_rate' => 1.0,
            ...self::timeAnchorFields(),
            'version' => (int) $state->version + 1,
        ])->save();

        app(WebPushNotificationService::class)->sendPrivateChatLiveActivityAlert(
            $paired['role'],
            '📡 ' . $paired['name'] . ' está compartiendo pantalla',
            $screenTitle,
            'pchat-rtc-' . $token
        );

        return response()->json([
            'success' => true,
            'theater' => self::theaterPayload(),
            'ice_servers' => self::iceServersPayload(),
        ]);
    }

    public function stopTheater(Request $request): JsonResponse
    {
        $paired = PrivateChatController::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $state = PrivateChatTheaterState::singleton();
        if ($state->rtc_session_token) {
            PrivateChatRtcSignal::create([
                'session_token' => $state->rtc_session_token,
                'sender_role' => $paired['role'],
                'signal_type' => 'hangup',
                'payload' => null,
            ]);
        }

        $state->forceFill([
            'mode' => 'idle',
            'host_role' => null,
            'media_kind' => null,
            'media_url' => null,
            'media_title' => null,
            'rtc_session_token' => null,
            'is_playing' => false,
            'playback_position' => 0,
            'playback_rate' => 1.0,
            ...self::timeAnchorFields(),
            'version' => (int) $state->version + 1,
        ])->save();

        return response()->json([
            'success' => true,
            'theater' => self::theaterPayload(),
        ]);
    }

    private static function isAuthorizedSessionToken(string $token): bool
    {
        $state = PrivateChatTheaterState::singleton();
        if ($state->mode === 'screen_share' && $state->rtc_session_token === $token) {
            return true;
        }
        if ($state->voice_status === 'active' && $state->voice_session_token === $token) {
            return true;
        }
        if (Schema::hasTable('private_chat_calls')) {
            $callMatch = PrivateChatCall::query()
                ->where('session_token', $token)
                ->where(function ($q) {
                    $q->whereIn('status', ['ringing', 'accepted'])
                        ->orWhere('ended_at', '>=', now()->subSeconds(30));
                })
                ->exists();
            if ($callMatch) {
                return true;
            }
        }

        return false;
    }

    public function sendSignal(Request $request): JsonResponse
    {
        $paired = PrivateChatController::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $validated = $request->validate([
            'session_token' => ['required', 'string', 'max:64'],
            'signal_type' => ['required', 'string', 'in:offer,answer,ice,hangup,ready'],
            'payload' => ['nullable', 'string', 'max:25000'],
        ]);

        if (! self::isAuthorizedSessionToken($validated['session_token'])) {
            return response()->json([
                'success' => false,
                'message' => 'Sesión WebRTC inválida o finalizada.',
            ], 422);
        }

        $signal = PrivateChatRtcSignal::create([
            'session_token' => $validated['session_token'],
            'sender_role' => $paired['role'],
            'signal_type' => $validated['signal_type'],
            'payload' => $validated['payload'] ?? null,
        ]);

        return response()->json([
            'success' => true,
            'signal_id' => $signal->id,
        ], 201);
    }

    public function pollSignals(Request $request): JsonResponse
    {
        $paired = PrivateChatController::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $validated = $request->validate([
            'session_token' => ['required', 'string', 'max:64'],
            'after_id' => ['nullable', 'integer', 'min:0'],
        ]);

        if (! self::isAuthorizedSessionToken($validated['session_token'])) {
            return response()->json([
                'success' => false,
                'message' => 'Sesión WebRTC inválida o finalizada.',
            ], 422);
        }

        $afterId = (int) ($validated['after_id'] ?? 0);
        $signals = PrivateChatRtcSignal::query()
            ->where('session_token', $validated['session_token'])
            ->where('sender_role', '!=', $paired['role'])
            ->where('id', '>', $afterId)
            ->orderBy('id', 'asc')
            ->limit(60)
            ->get(['id', 'sender_role', 'signal_type', 'payload']);

        return response()->json([
            'success' => true,
            'signals' => $signals,
            'theater' => self::theaterPayload(),
        ]);
    }

    /**
     * Buscar canciones / videos de YouTube por nombre (sin copiar enlaces).
     * Usa YouTube Data API v3 si está configurada; si no, búsqueda automática keyless con fallback.
     */
    public function searchYouTube(Request $request): JsonResponse
    {
        $paired = PrivateChatController::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $validated = $request->validate([
            'q' => ['required', 'string', 'min:2', 'max:120'],
        ]);

        $query = trim($validated['q']);
        $outcome = self::resolveYouTubeSearchResults($query);

        if (empty($outcome['results'])) {
            return response()->json([
                'success' => false,
                'results' => [],
                'source' => $outcome['source'],
                'message' => 'No se pudieron obtener resultados automáticos para esa búsqueda. Puedes probar otra palabra o pegar el enlace de YouTube directamente.',
            ], 502);
        }

        return response()->json([
            'success' => true,
            'source' => $outcome['source'],
            'results' => $outcome['results'],
        ]);
    }

    public static function resolveYouTubeSearchResults(string $query): array
    {
        $apiKey = trim((string) (env('YOUTUBE_API_KEY', '') ?: (GardenSetting::getValue('youtube_api_key') ?? '')));
        $cacheKey = 'yt_search_v2_' . sha1(mb_strtolower($query) . '|' . ($apiKey !== '' ? 'api' : 'web'));

        if (! app()->runningUnitTests()) {
            $cached = Cache::get($cacheKey);
            if (is_array($cached) && ! empty($cached['results'])) {
                return $cached;
            }
        }

        if ($apiKey !== '') {
            $apiResults = self::fetchViaYouTubeDataApi($query, $apiKey);
            if (! empty($apiResults)) {
                $payload = ['source' => 'youtube_api', 'results' => $apiResults];
                if (! app()->runningUnitTests()) Cache::put($cacheKey, $payload, now()->addMinutes(5));
                return $payload;
            }
        }

        $htmlResults = self::fetchViaYouTubeHtml($query);
        if (! empty($htmlResults)) {
            $payload = ['source' => 'youtube_web', 'results' => $htmlResults];
            if (! app()->runningUnitTests()) Cache::put($cacheKey, $payload, now()->addMinutes(5));
            return $payload;
        }

        $mirrorResults = self::fetchViaPublicMirrors($query);
        if (! empty($mirrorResults)) {
            $payload = ['source' => 'mirror', 'results' => $mirrorResults];
            if (! app()->runningUnitTests()) Cache::put($cacheKey, $payload, now()->addMinutes(5));
            return $payload;
        }

        return ['source' => 'none', 'results' => []];
    }

    private static function fetchViaYouTubeDataApi(string $query, string $apiKey): array
    {
        try {
            $res = Http::timeout(4)->get('https://www.googleapis.com/youtube/v3/search', [
                'part' => 'snippet',
                'type' => 'video',
                'videoEmbeddable' => 'true',
                'maxResults' => 8,
                'q' => $query,
                'key' => $apiKey,
            ]);

            if (! $res->successful()) {
                return [];
            }

            $items = $res->json('items');
            if (! is_array($items)) {
                return [];
            }

            $out = [];
            foreach ($items as $item) {
                $videoId = $item['id']['videoId'] ?? null;
                if (! is_string($videoId) || ! preg_match('/^[A-Za-z0-9_-]{11}$/', $videoId)) {
                    continue;
                }
                $snippet = $item['snippet'] ?? [];
                $out[] = [
                    'video_id' => $videoId,
                    'url' => "https://www.youtube.com/watch?v={$videoId}",
                    'title' => html_entity_decode((string) ($snippet['title'] ?? 'Video de YouTube'), ENT_QUOTES | ENT_HTML5, 'UTF-8'),
                    'channel' => html_entity_decode((string) ($snippet['channelTitle'] ?? 'YouTube'), ENT_QUOTES | ENT_HTML5, 'UTF-8'),
                    'duration' => '',
                    'thumbnail' => $snippet['thumbnails']['medium']['url']
                        ?? $snippet['thumbnails']['default']['url']
                        ?? "https://i.ytimg.com/vi/{$videoId}/mqdefault.jpg",
                ];
            }

            return array_slice($out, 0, 8);
        } catch (\Throwable $e) {
            return [];
        }
    }

    private static function fetchViaYouTubeHtml(string $query): array
    {
        try {
            $res = Http::withHeaders([
                'User-Agent' => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
                'Accept-Language' => 'es-419,es;q=0.9,en;q=0.8',
            ])->timeout(4)->get('https://www.youtube.com/results', [
                'search_query' => $query,
                'sp' => 'EgIQAQ==',
            ]);

            if (! $res->successful()) {
                return [];
            }

            return self::parseYtInitialData($res->body());
        } catch (\Throwable $e) {
            return [];
        }
    }

    public static function parseYtInitialData(string $html): array
    {
        if (! preg_match('/(?:var\s+ytInitialData|window\["ytInitialData"\])\s*=\s*(\{)/', $html, $match, PREG_OFFSET_CAPTURE)) {
            return [];
        }

        $startPos = (int) $match[1][1];
        $len = strlen($html);
        $depth = 0;
        $inString = false;
        $escape = false;
        $endPos = null;

        for ($i = $startPos; $i < $len; $i++) {
            $ch = $html[$i];
            if ($inString) {
                if ($escape) {
                    $escape = false;
                } elseif ($ch === '\\') {
                    $escape = true;
                } elseif ($ch === '"') {
                    $inString = false;
                }
                continue;
            }
            if ($ch === '"') {
                $inString = true;
            } elseif ($ch === '{') {
                $depth++;
            } elseif ($ch === '}') {
                $depth--;
                if ($depth === 0) {
                    $endPos = $i;
                    break;
                }
            }
        }

        if ($endPos === null) {
            return [];
        }

        $json = substr($html, $startPos, $endPos - $startPos + 1);
        $data = json_decode($json, true);
        if (! is_array($data)) {
            return [];
        }

        $results = [];
        $seenIds = [];
        self::collectVideoRenderers($data, $results, $seenIds, 8);

        return $results;
    }

    private static function collectVideoRenderers(array $node, array &$results, array &$seenIds, int $limit): void
    {
        if (count($results) >= $limit) {
            return;
        }

        if (isset($node['videoRenderer']) && is_array($node['videoRenderer'])) {
            $vr = $node['videoRenderer'];
            $videoId = $vr['videoId'] ?? null;
            if (is_string($videoId) && preg_match('/^[A-Za-z0-9_-]{11}$/', $videoId) && ! isset($seenIds[$videoId])) {
                $title = $vr['title']['runs'][0]['text'] ?? $vr['title']['simpleText'] ?? 'Video de YouTube';
                $channel = $vr['ownerText']['runs'][0]['text']
                    ?? $vr['longBylineText']['runs'][0]['text']
                    ?? 'YouTube';
                $duration = $vr['lengthText']['simpleText'] ?? '';

                $seenIds[$videoId] = true;
                $results[] = [
                    'video_id' => $videoId,
                    'url' => "https://www.youtube.com/watch?v={$videoId}",
                    'title' => (string) $title,
                    'channel' => (string) $channel,
                    'duration' => (string) $duration,
                    'thumbnail' => "https://i.ytimg.com/vi/{$videoId}/mqdefault.jpg",
                ];
            }
            return;
        }

        foreach ($node as $val) {
            if (is_array($val)) {
                self::collectVideoRenderers($val, $results, $seenIds, $limit);
                if (count($results) >= $limit) {
                    return;
                }
            }
        }
    }

    private static function fetchViaPublicMirrors(string $query): array
    {
        try {
            $responses = Http::pool(fn (Pool $pool) => [
                $pool->as('kavin')->timeout(4)->get('https://pipedapi.kavin.rocks/search', ['q' => $query, 'filter' => 'videos']),
                $pool->as('adminforge')->timeout(4)->get('https://pipedapi.adminforge.de/search', ['q' => $query, 'filter' => 'videos']),
            ]);
        } catch (\Throwable) {
            return [];
        }

        foreach ($responses as $res) {
            try {
                if (! ($res instanceof \Illuminate\Http\Client\Response) || ! $res->successful()) {
                    continue;
                }
                $items = $res->json('items');
                if (! is_array($items)) {
                    continue;
                }

                $out = [];
                foreach ($items as $item) {
                    $url = (string) ($item['url'] ?? '');
                    if (! preg_match('/v=([A-Za-z0-9_-]{11})/', $url, $m)) {
                        continue;
                    }
                    $videoId = $m[1];
                    $sec = (int) ($item['duration'] ?? 0);
                    $durText = $sec > 0 ? sprintf('%d:%02d', intdiv($sec, 60), $sec % 60) : '';
                    $out[] = [
                        'video_id' => $videoId,
                        'url' => "https://www.youtube.com/watch?v={$videoId}",
                        'title' => (string) ($item['title'] ?? 'Video de YouTube'),
                        'channel' => (string) ($item['uploaderName'] ?? 'YouTube'),
                        'duration' => $durText,
                        'thumbnail' => $item['thumbnail'] ?? "https://i.ytimg.com/vi/{$videoId}/mqdefault.jpg",
                    ];
                    if (count($out) >= 8) {
                        break;
                    }
                }
                if (! empty($out)) {
                    return $out;
                }
            } catch (\Throwable $e) {
                continue;
            }
        }

        return [];
    }

    /**
     * Lista unificada de pistas MP3/audio guardadas del Chat + biblioteca del servidor + estaciones.
     */
    private static function collectUnifiedTracks(): array
    {
        $items = [];
        $seenUrls = [];

        if (Schema::hasTable('private_chat_tracks')) {
            $saved = PrivateChatTrack::query()->orderByDesc('id')->limit(60)->get();
            foreach ($saved as $t) {
                $url = $t->resolvedUrl();
                if ($url === '') {
                    continue;
                }
                $seenUrls[$url] = true;
                $items[] = [
                    'id' => 'chat_' . $t->id,
                    'track_id' => $t->id,
                    'title' => $t->title,
                    'artist' => $t->artist ?: ($t->added_by_name ? 'Subido por ' . $t->added_by_name : 'Guardado en chat'),
                    'source_type' => $t->source_type,
                    'origin_label' => $t->source_type === 'youtube' ? 'YouTube' : 'Guardado',
                    'url' => $url,
                    'media_kind' => $t->source_type === 'youtube' ? 'youtube' : 'audio',
                    'can_delete' => true,
                ];
            }
        }

        foreach (GardenAudioLibraryService::getPublicAudioTracks() as $pub) {
            $url = (string) ($pub['url'] ?? '');
            if ($url === '' || isset($seenUrls[$url])) {
                continue;
            }
            $seenUrls[$url] = true;
            $items[] = [
                'id' => (string) ($pub['id'] ?? 'pub_' . substr(md5($url), 0, 8)),
                'track_id' => null,
                'title' => (string) ($pub['title'] ?? 'Pista MP3'),
                'artist' => 'Biblioteca cPanel',
                'source_type' => 'server',
                'origin_label' => 'cPanel MP3',
                'url' => $url,
                'media_kind' => 'audio',
                'can_delete' => false,
            ];
        }

        if (Schema::hasTable('season_audios')) {
            $seasonAudios = SeasonAudio::query()->where('is_active', true)->orderByDesc('id')->limit(30)->get();
            foreach ($seasonAudios as $sa) {
                $url = (string) ($sa->url ?? '');
                if ($url === '' || isset($seenUrls[$url])) {
                    continue;
                }
                $seenUrls[$url] = true;
                $items[] = [
                    'id' => 'season_' . $sa->id,
                    'track_id' => null,
                    'title' => (string) ($sa->title ?: 'Audio del jardín'),
                    'artist' => 'Música del Jardín',
                    'source_type' => 'season',
                    'origin_label' => 'Estación',
                    'url' => $url,
                    'media_kind' => 'audio',
                    'can_delete' => false,
                ];
            }
        }

        return $items;
    }

    public function musicTracks(Request $request): JsonResponse
    {
        $paired = PrivateChatController::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $tracks = self::collectUnifiedTracks();

        return response()->json([
            'success' => true,
            'count' => count($tracks),
            'tracks' => $tracks,
        ]);
    }

    public function storeMusicTrack(Request $request): JsonResponse
    {
        $paired = PrivateChatController::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        if (! Schema::hasTable('private_chat_tracks')) {
            return response()->json(['success' => false, 'message' => 'Falta ejecutar php artisan migrate.'], 500);
        }

        $validated = $request->validate([
            'title' => ['nullable', 'string', 'max:200'],
            'artist' => ['nullable', 'string', 'max:140'],
            'url' => ['nullable', 'string', 'max:1000'],
            'audio_file' => ['nullable', 'file', 'max:30720'],
        ]);

        $track = null;
        if ($request->hasFile('audio_file')) {
            $file = $request->file('audio_file');
            if (! MediaStickerSecurity::resolveStrictMediaCategory($file, 'audio')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Formato no permitido. Sube un archivo MP3, M4A, WAV, OGG o AAC.',
                ], 422);
            }

            $ext = strtolower($file->getClientOriginalExtension() ?: 'mp3');
            $storedPath = $file->storeAs('private-chat/music', Str::uuid()->toString() . '.' . $ext, 'local');
            $rawName = pathinfo((string) $file->getClientOriginalName(), PATHINFO_FILENAME);
            $cleanTitle = trim(strip_tags((string) ($validated['title'] ?? '')))
                ?: GardenAudioLibraryService::formatTitle($rawName !== '' ? $rawName : 'Canción MP3');

            $track = PrivateChatTrack::create([
                'title' => Str::limit($cleanTitle, 190, ''),
                'artist' => trim(strip_tags((string) ($validated['artist'] ?? ''))) ?: $paired['name'],
                'source_type' => 'upload',
                'file_path' => $storedPath,
                'mime_type' => $file->getMimeType() ?: 'audio/mpeg',
                'file_size' => (int) ($file->getSize() ?: 0),
                'added_by_role' => $paired['role'],
                'added_by_name' => $paired['name'],
            ]);
        } else {
            $rawUrl = trim((string) ($validated['url'] ?? ''));
            if ($rawUrl === '' || ! self::isValidSharedMediaUrl($rawUrl)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Selecciona un archivo MP3 o ingresa una URL válida.',
                ], 422);
            }

            $ytId = self::extractYoutubeId($rawUrl);
            $cleanTitle = trim(strip_tags((string) ($validated['title'] ?? '')))
                ?: ($ytId ? 'Canción de YouTube' : 'Pista MP3 guardada');

            $track = PrivateChatTrack::create([
                'title' => Str::limit($cleanTitle, 190, ''),
                'artist' => trim(strip_tags((string) ($validated['artist'] ?? ''))) ?: $paired['name'],
                'source_type' => $ytId ? 'youtube' : 'url',
                'external_url' => $rawUrl,
                'added_by_role' => $paired['role'],
                'added_by_name' => $paired['name'],
            ]);
        }

        if (Schema::hasTable('private_chat_theater_states')) {
            $state = PrivateChatTheaterState::singleton();
            $state->increment('version');
        }

        $tracks = self::collectUnifiedTracks();

        return response()->json([
            'success' => true,
            'track' => [
                'id' => 'chat_' . $track->id,
                'track_id' => $track->id,
                'title' => $track->title,
                'artist' => $track->artist,
                'source_type' => $track->source_type,
                'url' => $track->resolvedUrl(),
                'media_kind' => $track->source_type === 'youtube' ? 'youtube' : 'audio',
                'can_delete' => true,
            ],
            'tracks' => $tracks,
        ], 201);
    }

    public function streamMusicTrack(Request $request, PrivateChatTrack $privateChatTrack)
    {
        $paired = PrivateChatController::resolvePairedSession($request);
        if (! $paired) {
            abort(401);
        }

        if ($privateChatTrack->source_type !== 'upload' || ! $privateChatTrack->file_path) {
            abort(404);
        }

        $diskName = Storage::disk('local')->exists($privateChatTrack->file_path)
            ? 'local'
            : (Storage::disk('public')->exists($privateChatTrack->file_path) ? 'public' : null);

        if (! $diskName) {
            abort(404);
        }

        $disk = Storage::disk($diskName);
        $fullPath = $disk->path($privateChatTrack->file_path);
        $mime = $privateChatTrack->mime_type ?: ($disk->mimeType($privateChatTrack->file_path) ?: 'audio/mpeg');
        if (str_starts_with($mime, 'video/webm')) {
            $mime = 'audio/webm';
        } elseif (str_starts_with($mime, 'video/mp4')) {
            $mime = 'audio/mp4';
        }

        return response()->file($fullPath, [
            'Content-Type' => $mime,
            'Cache-Control' => 'private, max-age=86400',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function destroyMusicTrack(Request $request, PrivateChatTrack $privateChatTrack): JsonResponse
    {
        $paired = PrivateChatController::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        if ($privateChatTrack->file_path) {
            if (Storage::disk('local')->exists($privateChatTrack->file_path)) {
                Storage::disk('local')->delete($privateChatTrack->file_path);
            }
            if (Storage::disk('public')->exists($privateChatTrack->file_path)) {
                Storage::disk('public')->delete($privateChatTrack->file_path);
            }
        }

        $privateChatTrack->delete();

        if (Schema::hasTable('private_chat_theater_states')) {
            $state = PrivateChatTheaterState::singleton();
            $state->increment('version');
        }

        return response()->json([
            'success' => true,
            'tracks' => self::collectUnifiedTracks(),
        ]);
    }

    private function unpairedResponse(): JsonResponse
    {
        return response()->json([
            'success' => false,
            'unpaired' => true,
            'message' => 'Debes ingresar la contraseña de emparejamiento para usar el Cine y Compartir Pantalla.',
        ], 401);
    }
}
