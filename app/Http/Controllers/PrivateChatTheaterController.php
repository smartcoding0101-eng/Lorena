<?php

namespace App\Http\Controllers;

use App\Models\GardenSetting;
use App\Models\PrivateChatRtcSignal;
use App\Models\PrivateChatTheaterState;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class PrivateChatTheaterController extends Controller
{
    public static function iceServersPayload(): array
    {
        $servers = [
            ['urls' => ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302']],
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

        return $servers;
    }

    public static function extractYoutubeId(?string $url): ?string
    {
        if (! is_string($url) || trim($url) === '') {
            return null;
        }

        if (preg_match('/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i', $url, $m)) {
            return $m[1];
        }

        return null;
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

        return [
            'mode' => $state->mode ?: 'idle',
            'host_role' => $state->host_role,
            'media_kind' => $state->media_kind,
            'media_url' => $state->media_url,
            'youtube_id' => $state->media_kind === 'youtube' ? self::extractYoutubeId($state->media_url) : null,
            'media_title' => $state->media_title,
            'rtc_session_token' => $state->rtc_session_token,
            'is_playing' => (bool) $state->is_playing,
            'playback_position' => round($state->currentEstimatedPosition(), 2),
            'playback_rate' => (float) ($state->playback_rate ?? 1.0),
            'version' => (int) ($state->version ?? 1),
            'server_time_ms' => (int) round(microtime(true) * 1000),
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
            'ice_servers' => self::iceServersPayload(),
        ]);
    }

    /**
     * Inicia modo Cine Sincronizado (Watch Party) con YouTube o enlace directo MP4/WebM/audio.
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
            'position' => ['nullable', 'numeric', 'min:0', 'max:86400'],
            'is_playing' => ['nullable', 'boolean'],
        ]);

        $rawUrl = trim($validated['url']);
        $isRelativeStorage = str_starts_with($rawUrl, '/storage/') || str_starts_with($rawUrl, '/audio/');
        $isHttpUrl = (bool) filter_var($rawUrl, FILTER_VALIDATE_URL)
            && preg_match('/^https?:\/\//i', $rawUrl);

        if (! $isRelativeStorage && ! $isHttpUrl) {
            return response()->json([
                'success' => false,
                'message' => 'Ingresa un enlace válido de YouTube o URL directa http(s) de video.',
            ], 422);
        }

        $ytId = self::extractYoutubeId($rawUrl);
        $mediaKind = $ytId ? 'youtube' : 'video_url';
        $title = trim(strip_tags((string) ($validated['title'] ?? ''))) ?: ($ytId ? 'Video de YouTube sincronizado' : 'Película sincronizada');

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
            'state_updated_at' => now(),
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
            'playback_position' => round((float) $validated['playback_position'], 2),
            'playback_rate' => round((float) ($validated['playback_rate'] ?? $state->playback_rate ?? 1.0), 2),
            'state_updated_at' => now(),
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
            'media_title' => trim(strip_tags((string) ($validated['title'] ?? ''))) ?: 'Transmisión en vivo',
            'rtc_session_token' => $token,
            'is_playing' => true,
            'playback_position' => 0,
            'playback_rate' => 1.0,
            'state_updated_at' => now(),
            'version' => (int) $state->version + 1,
        ])->save();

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
            'state_updated_at' => now(),
            'version' => (int) $state->version + 1,
        ])->save();

        return response()->json([
            'success' => true,
            'theater' => self::theaterPayload(),
        ]);
    }

    public function sendSignal(Request $request): JsonResponse
    {
        $paired = PrivateChatController::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $validated = $request->validate([
            'session_token' => ['required', 'string', 'max:64'],
            'signal_type' => ['required', 'string', 'in:offer,answer,ice,hangup'],
            'payload' => ['nullable', 'string', 'max:25000'],
        ]);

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

    private function unpairedResponse(): JsonResponse
    {
        return response()->json([
            'success' => false,
            'unpaired' => true,
            'message' => 'Debes ingresar la contraseña de emparejamiento para usar el Cine y Compartir Pantalla.',
        ], 401);
    }
}
