<?php

namespace App\Http\Controllers;

use App\Models\GardenSetting;
use App\Models\PrivateChatCall;
use App\Models\PrivateChatMessage;
use App\Models\PrivateChatPresence;
use App\Models\PrivateChatPushSubscription;
use App\Models\PrivateChatRtcSignal;
use App\Models\PrivateChatTheaterState;
use App\Services\WebPushNotificationService;
use App\Support\MediaStickerSecurity;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cookie;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class PrivateChatController extends Controller
{
    public const ALLOWED_REACTIONS = ['❤️', '😂', '😭', '🤔', '😢', '👏', '🔥', '😍'];
    private const MAX_MEDIA_KB = 51200; // 50 MB (solo imágenes, videos y audios)
    private const MAX_AUDIO_KB = 20480; // 20 MB
    private const REMEMBER_COOKIE_NAME = 'private_chat_remember';
    private const REMEMBER_COOKIE_MINUTES = 43200; // 30 días

    /**
     * Resumen del estado de emparejamiento actual para UI / inicio.
     */
    public static function sessionSummary(Request $request): array
    {
        if (! Schema::hasTable('private_chat_messages') || ! Schema::hasTable('private_chat_presences')) {
            return [
                'paired' => false,
                'role' => null,
                'display_name' => null,
                'unread_count' => 0,
                'auto_admin_hint' => false,
                'peer_presence' => [
                    'is_online' => false,
                    'is_typing' => false,
                    'typing_mode' => 'text',
                    'label' => 'Desconectado',
                ],
            ];
        }

        $paired = self::resolvePairedSession($request);
        $isSiteAdmin = $request->user() !== null
            && ((bool) ($request->user()->is_admin ?? false) || in_array($request->user()->id, [1, 2], true));

        if (! $paired) {
            return [
                'paired' => false,
                'role' => null,
                'display_name' => null,
                'unread_count' => 0,
                'auto_admin_hint' => $isSiteAdmin,
                'peer_presence' => [
                    'is_online' => false,
                    'is_typing' => false,
                    'typing_mode' => 'text',
                    'label' => 'Empareja con contraseña para conectar',
                ],
            ];
        }

        $myRole = $paired['role'];
        $peerRole = $myRole === 'admin' ? 'guest' : 'admin';

        $unread = PrivateChatMessage::query()
            ->where('sender_role', $peerRole)
            ->whereNull('read_at')
            ->whereNull('deleted_for_everyone_at')
            ->count();

        $latestUnread = null;
        if ($unread > 0) {
            $latestMsg = PrivateChatMessage::query()
                ->where('sender_role', $peerRole)
                ->whereNull('read_at')
                ->whereNull('deleted_for_everyone_at')
                ->orderByDesc('id')
                ->first();

            if ($latestMsg) {
                $preview = match ($latestMsg->message_type) {
                    'audio' => '🎤 Nota de voz',
                    'image' => '📷 Foto' . ($latestMsg->body ? ': ' . Str::limit((string) $latestMsg->body, 55) : ''),
                    'video' => '🎬 Video',
                    'sticker' => '✨ Sticker',
                    'call' => (string) ($latestMsg->body ?: '📞 Llamada'),
                    default => Str::limit((string) $latestMsg->body, 85),
                };

                $latestUnread = [
                    'id' => $latestMsg->id,
                    'sender_name' => $latestMsg->sender_name,
                    'message_type' => $latestMsg->message_type ?: 'text',
                    'preview' => $preview,
                    'time_label' => $latestMsg->time_label,
                ];
            }
        }

        return [
            'paired' => true,
            'role' => $myRole,
            'display_name' => $paired['name'],
            'unread_count' => $unread,
            'latest_unread' => $latestUnread,
            'auto_admin_hint' => $isSiteAdmin,
            'peer_presence' => self::presencePayload($peerRole),
            'active_call' => PrivateChatCallController::activeCallPayload($myRole),
            'game' => PrivateChatGameController::gamePayload($myRole),
        ];
    }

    public function status(Request $request): JsonResponse
    {
        $paired = self::resolvePairedSession($request);
        if ($paired) {
            $chatFocused = $request->has('chat_focused')
                ? ($request->boolean('chat_focused') ? true : false)
                : null;
            $this->touchPresence($paired['role'], $paired['name'], null, 'text', $chatFocused);
        }

        $summary = self::sessionSummary($request);

        return response()->json([
            'success' => true,
            'csrf_token' => csrf_token(),
            ...$summary,
            'ice_servers' => ! empty($summary['active_call'])
                ? PrivateChatTheaterController::iceServersPayload()
                : [],
        ]);
    }

    /**
     * Emparejamiento al Chat Privado 1-a-1 mediante contraseña única (Admin12345 por defecto).
     */
    public function pair(Request $request): JsonResponse
    {
        $throttleKey = 'private-chat-pair|' . $request->ip();
        $globalThrottleKey = 'private-chat-pair|global';
        if (RateLimiter::tooManyAttempts($throttleKey, 8) || RateLimiter::tooManyAttempts($globalThrottleKey, 25)) {
            return response()->json([
                'success' => false,
                'message' => 'Demasiados intentos de emparejamiento. Espera un minuto antes de volver a intentar.',
            ], 429);
        }

        $data = $request->validate([
            'password' => ['required', 'string', 'max:255'],
            'role' => ['nullable', 'string', 'in:admin,guest'],
            'display_name' => ['nullable', 'string', 'min:2', 'max:80'],
        ], [
            'password.required' => 'Ingresa la contraseña de emparejamiento para acceder al chat privado.',
        ]);

        $hash = GardenSetting::getValue('private_chat_pairing_password_hash');
        if (! $hash) {
            $hash = Hash::make('Admin12345');
            GardenSetting::setValue('private_chat_pairing_password_hash', $hash);
            GardenSetting::setValue('private_chat_password_version', '1');
        }

        if (! Hash::check($data['password'], $hash)) {
            RateLimiter::hit($throttleKey, 60);
            RateLimiter::hit($globalThrottleKey, 300);

            return response()->json([
                'success' => false,
                'message' => 'Contraseña de emparejamiento incorrecta.',
            ], 422);
        }

        RateLimiter::clear($throttleKey);
        RateLimiter::clear($globalThrottleKey);

        $user = $request->user();
        $isSiteAdmin = $user !== null && ((bool) ($user->is_admin ?? false) || in_array($user->id, [1, 2], true));
        $role = $data['role'] ?? ($isSiteAdmin ? 'admin' : 'guest');

        $defaultName = $role === 'admin'
            ? ($user?->name ?: 'Administrador')
            : 'Carla Lorena';
        $displayName = trim(strip_tags((string) ($data['display_name'] ?? ''))) ?: $defaultName;

        $pwdVersion = GardenSetting::getValue('private_chat_password_version', '1') ?: '1';

        $sessionPayload = [
            'paired' => true,
            'role' => $role,
            'name' => $displayName,
            'pwd_version' => $pwdVersion,
        ];

        if ($request->hasSession()) {
            $request->session()->put('private_chat', $sessionPayload);
            $request->session()->regenerate();
        }

        Cookie::queue(
            self::REMEMBER_COOKIE_NAME,
            Crypt::encryptString(json_encode($sessionPayload)),
            self::REMEMBER_COOKIE_MINUTES,
            '/',
            null,
            $request->isSecure(),
            true,
            false,
            'lax'
        );

        $this->touchPresence($role, $displayName);

        return response()->json([
            'success' => true,
            'message' => 'Emparejamiento completado. Bienvenido(a) al chat privado.',
            'csrf_token' => csrf_token(),
            ...self::sessionSummary($request),
        ]);
    }

    public function unpair(Request $request): JsonResponse
    {
        $paired = self::resolvePairedSession($request);
        if ($paired) {
            PrivateChatPresence::query()
                ->where('role', $paired['role'])
                ->update([
                    'typing_until' => null,
                    'chat_open_until' => null,
                    'last_seen_at' => now()->subMinutes(5),
                ]);
        }

        if ($request->hasSession()) {
            $request->session()->forget('private_chat');
        }
        Cookie::queue(Cookie::forget(self::REMEMBER_COOKIE_NAME));

        return response()->json([
            'success' => true,
            'message' => 'Has cerrado tu sesión del chat privado.',
        ]);
    }

    /**
     * Historial persistente + sincronización incremental estilo WhatsApp.
     */
    public function index(Request $request): JsonResponse
    {
        $paired = self::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $myRole = $paired['role'];
        $peerRole = $myRole === 'admin' ? 'guest' : 'admin';

        $isViewingChat = $request->boolean('mark_read', true);
        $this->touchPresence($myRole, $paired['name'], null, 'text', $isViewingChat);

        if ($isViewingChat) {
            PrivateChatMessage::query()
                ->where('sender_role', $peerRole)
                ->whereNull('read_at')
                ->whereNull('deleted_for_everyone_at')
                ->update(['read_at' => now()]);
        }

        $afterId = $request->integer('after_id', 0);
        $beforeId = $request->integer('before_id', 0);

        if ($afterId > 0) {
            $newMessages = PrivateChatMessage::query()
                ->with('replyTo:id,sender_role,sender_name,message_type,body,deleted_for_everyone_at')
                ->where('id', '>', $afterId)
                ->orderBy('id', 'asc')
                ->limit(120)
                ->get()
                ->map(fn (PrivateChatMessage $msg) => $this->serializeMessage($msg, $myRole))
                ->values();

            $updatedMessages = PrivateChatMessage::query()
                ->with('replyTo:id,sender_role,sender_name,message_type,body,deleted_for_everyone_at')
                ->where('id', '<=', $afterId)
                ->where('updated_at', '>=', now()->subSeconds(15))
                ->orderBy('id', 'asc')
                ->limit(120)
                ->get()
                ->map(fn (PrivateChatMessage $msg) => $this->serializeMessage($msg, $myRole))
                ->values();

            return response()->json([
                'success' => true,
                'csrf_token' => csrf_token(),
                'role' => $myRole,
                'display_name' => $paired['name'],
                'messages' => $newMessages,
                'updates' => $updatedMessages,
                'has_more' => false,
                'peer_presence' => self::presencePayload($peerRole),
                'wallpaper' => self::wallpaperPayload(),
                'theme' => self::themePayload($myRole),
                'theater' => PrivateChatTheaterController::theaterPayload(),
                'voice' => PrivateChatTheaterController::voicePayload(),
                'active_call' => PrivateChatCallController::activeCallPayload($myRole),
                'game' => PrivateChatGameController::gamePayload($myRole),
                'pinned_message' => $this->pinnedMessagePayload($myRole),
            ]);
        }

        $query = PrivateChatMessage::query()
            ->with('replyTo:id,sender_role,sender_name,message_type,body,deleted_for_everyone_at')
            ->orderByDesc('id');

        if ($beforeId > 0) {
            $query->where('id', '<', $beforeId);
        }

        $batch = $query->limit(101)->get();
        $hasMore = $batch->count() > 100;
        $messages = $batch->take(100)->reverse()->values()
            ->map(fn (PrivateChatMessage $msg) => $this->serializeMessage($msg, $myRole))
            ->values();

        return response()->json([
            'success' => true,
            'csrf_token' => csrf_token(),
            'role' => $myRole,
            'display_name' => $paired['name'],
            'messages' => $messages,
            'updates' => [],
            'has_more' => $hasMore,
            'peer_presence' => self::presencePayload($peerRole),
            'wallpaper' => self::wallpaperPayload(),
            'theme' => self::themePayload($myRole),
            'theater' => PrivateChatTheaterController::theaterPayload(),
            'voice' => PrivateChatTheaterController::voicePayload(),
            'active_call' => PrivateChatCallController::activeCallPayload($myRole),
            'game' => PrivateChatGameController::gamePayload($myRole),
            'ice_servers' => ($afterId === 0 && $beforeId === 0) ? PrivateChatTheaterController::iceServersPayload() : null,
            'pinned_message' => $this->pinnedMessagePayload($myRole),
        ]);
    }

    /**
     * Enviar mensaje: solo texto, audio/nota de voz, imagen, video o sticker open-source.
     */
    public function store(Request $request): JsonResponse
    {
        $paired = self::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $myRole = $paired['role'];
        $this->touchPresence($myRole, $paired['name'], false, 'text', true);

        $messageType = strtolower(trim((string) $request->input('message_type', '')));
        if (! in_array($messageType, ['text', 'audio', 'image', 'video', 'sticker'], true)) {
            if ($request->hasFile('media')) {
                $mime = strtolower((string) $request->file('media')->getMimeType());
                if (str_starts_with($mime, 'image/')) {
                    $messageType = 'image';
                } elseif (str_starts_with($mime, 'video/')) {
                    $messageType = 'video';
                } elseif (str_starts_with($mime, 'audio/')) {
                    $messageType = 'audio';
                } else {
                    return response()->json([
                        'success' => false,
                        'message' => 'Tipo de archivo no permitido. Solo se aceptan imágenes, videos o notas de voz/audio (sin documentos).',
                    ], 422);
                }
            } elseif (trim((string) $request->input('sticker_url', '')) !== '') {
                $messageType = 'sticker';
            } else {
                $messageType = 'text';
            }
        }

        $validated = $request->validate([
            'body' => ['nullable', 'string', 'max:2000'],
            'media' => ['nullable', 'file', 'max:' . self::MAX_MEDIA_KB],
            'media_duration' => ['nullable', 'integer', 'min:1', 'max:900'],
            'sticker_url' => ['nullable', 'string', 'max:500'],
            'reply_to_id' => ['nullable', 'integer', 'exists:private_chat_messages,id'],
            'is_forwarded' => ['nullable', 'boolean'],
            'view_once' => ['nullable', 'boolean'],
        ]);

        $cleanBody = trim(strip_tags((string) ($validated['body'] ?? '')));
        $mediaPath = null;
        $mediaMime = null;
        $mediaDuration = null;
        $stickerUrl = null;

        if ($messageType === 'text') {
            if ($cleanBody === '') {
                return response()->json([
                    'success' => false,
                    'message' => 'Escribe un mensaje antes de enviar.',
                ], 422);
            }
        } elseif ($messageType === 'sticker') {
            $candidateSticker = trim((string) ($validated['sticker_url'] ?? ''));
            if (! MediaStickerSecurity::isAllowedStickerUrl($candidateSticker)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Solo se permiten stickers open-source autorizados.',
                ], 422);
            }
            $stickerUrl = $candidateSticker;
            $cleanBody = '';
        } else {
            $file = $request->file('media');
            if (! $file) {
                return response()->json([
                    'success' => false,
                    'message' => 'Adjunta una imagen, video o nota de voz válida.',
                ], 422);
            }

            if ($messageType === 'audio' && $file->getSize() > self::MAX_AUDIO_KB * 1024) {
                return response()->json([
                    'success' => false,
                    'message' => 'El audio supera el límite de 20 MB.',
                ], 422);
            }

            $verifiedCategory = MediaStickerSecurity::resolveStrictMediaCategory($file, $messageType);
            if (! $verifiedCategory) {
                return response()->json([
                    'success' => false,
                    'message' => 'Archivo rechazado: solo se permiten imágenes, videos o audios (prohibidos documentos y otros formatos).',
                ], 422);
            }

            $ext = strtolower($file->getClientOriginalExtension() ?: match ($verifiedCategory) {
                'audio' => 'webm',
                'video' => 'mp4',
                default => 'jpg',
            });
            $mediaPath = $file->storeAs('private-chat/' . $verifiedCategory, Str::uuid()->toString() . '.' . $ext, 'local');
            $mediaMime = $file->getMimeType();
            $mediaDuration = $verifiedCategory === 'audio' && isset($validated['media_duration'])
                ? (int) $validated['media_duration']
                : null;
        }

        $message = PrivateChatMessage::create([
            'sender_role' => $myRole,
            'sender_name' => $paired['name'],
            'message_type' => $messageType,
            'body' => $cleanBody !== '' ? $cleanBody : null,
            'media_path' => $mediaPath,
            'media_mime' => $mediaMime,
            'media_duration' => $mediaDuration,
            'sticker_url' => $stickerUrl,
            'reply_to_id' => $validated['reply_to_id'] ?? null,
            'is_forwarded' => (bool) ($validated['is_forwarded'] ?? false),
            'view_once' => in_array($messageType, ['image', 'video'], true) && (bool) ($validated['view_once'] ?? false),
            'reactions' => [],
        ]);

        $message->load('replyTo:id,sender_role,sender_name,message_type,body,deleted_for_everyone_at');

        if (app()->runningUnitTests()) {
            app(WebPushNotificationService::class)->sendPrivateChatMessageAlert($message);
        } else {
            $msgId = $message->id;
            app()->terminating(function () use ($msgId) {
                $fresh = PrivateChatMessage::query()->find($msgId);
                if ($fresh) {
                    app(WebPushNotificationService::class)->sendPrivateChatMessageAlert($fresh);
                }
            });
        }

        return response()->json([
            'success' => true,
            'message' => $this->serializeMessage($message, $myRole),
        ], 201);
    }

    /**
     * Editar mensaje existente (texto, pie multimedia, o reemplazar/re-grabar audio).
     */
    public function update(Request $request, PrivateChatMessage $privateChatMessage): JsonResponse
    {
        $paired = self::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $myRole = $paired['role'];
        if ($privateChatMessage->deleted_for_everyone_at !== null) {
            return response()->json([
                'success' => false,
                'message' => 'No se puede editar un mensaje eliminado.',
            ], 422);
        }

        if ($privateChatMessage->sender_role !== $myRole) {
            return response()->json([
                'success' => false,
                'message' => 'Solo puedes editar tus propios mensajes.',
            ], 403);
        }

        if ($privateChatMessage->message_type === 'sticker') {
            return response()->json([
                'success' => false,
                'message' => 'Los stickers no admiten edición de texto.',
            ], 422);
        }

        $validated = $request->validate([
            'body' => ['nullable', 'string', 'max:2000'],
            'media' => ['nullable', 'file', 'max:' . self::MAX_AUDIO_KB],
            'media_duration' => ['nullable', 'integer', 'min:1', 'max:900'],
        ]);

        $cleanBody = trim(strip_tags((string) ($validated['body'] ?? '')));

        if ($privateChatMessage->message_type === 'text') {
            if ($cleanBody === '') {
                return response()->json([
                    'success' => false,
                    'message' => 'El mensaje no puede quedar vacío.',
                ], 422);
            }
            $privateChatMessage->body = $cleanBody;
        } elseif ($privateChatMessage->message_type === 'audio') {
            if ($request->hasFile('media')) {
                $newAudio = $request->file('media');
                if (! MediaStickerSecurity::resolveStrictMediaCategory($newAudio, 'audio')) {
                    return response()->json([
                        'success' => false,
                        'message' => 'Solo se permite reemplazar con un archivo de audio o nota de voz válida.',
                    ], 422);
                }

                $oldPath = $privateChatMessage->media_path;
                $ext = strtolower($newAudio->getClientOriginalExtension() ?: 'webm');
                $newPath = $newAudio->storeAs('private-chat/audio', Str::uuid()->toString() . '.' . $ext, 'local');

                if ($oldPath) {
                    $sharedElsewhere = PrivateChatMessage::query()
                        ->where('id', '!=', $privateChatMessage->id)
                        ->where('media_path', $oldPath)
                        ->exists();
                    if (! $sharedElsewhere) {
                        $this->deleteStoredPrivatePath($oldPath);
                    }
                }

                $privateChatMessage->media_path = $newPath;
                $privateChatMessage->media_mime = $newAudio->getMimeType();
                if (isset($validated['media_duration'])) {
                    $privateChatMessage->media_duration = (int) $validated['media_duration'];
                }
            }

            if (array_key_exists('body', $validated)) {
                $privateChatMessage->body = $cleanBody !== '' ? $cleanBody : null;
            }
        } else {
            // Imagen o video: editar pie de foto/video
            $privateChatMessage->body = $cleanBody !== '' ? $cleanBody : null;
        }

        $privateChatMessage->edited_at = now();
        $privateChatMessage->save();
        $privateChatMessage->load('replyTo:id,sender_role,sender_name,message_type,body,deleted_for_everyone_at');

        return response()->json([
            'success' => true,
            'message' => $this->serializeMessage($privateChatMessage, $myRole),
        ]);
    }

    /**
     * Reenviar un mensaje existente estilo WhatsApp (con etiqueta "↪ Reenviado").
     */
    public function forward(Request $request, PrivateChatMessage $privateChatMessage): JsonResponse
    {
        $paired = self::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $myRole = $paired['role'];
        if ($privateChatMessage->deleted_for_everyone_at !== null) {
            return response()->json([
                'success' => false,
                'message' => 'No puedes reenviar un mensaje eliminado.',
            ], 422);
        }

        $copiedPath = null;
        if ($privateChatMessage->media_path) {
            $sourceDisk = $this->resolvePrivateDiskForPath($privateChatMessage->media_path);
            if ($sourceDisk) {
                $ext = pathinfo($privateChatMessage->media_path, PATHINFO_EXTENSION) ?: 'bin';
                $folder = dirname($privateChatMessage->media_path);
                $target = $folder . '/' . Str::uuid()->toString() . '.' . $ext;
                $contents = Storage::disk($sourceDisk)->get($privateChatMessage->media_path);
                Storage::disk('local')->put($target, $contents);
                $copiedPath = $target;
            }
        }

        $forwarded = PrivateChatMessage::create([
            'sender_role' => $myRole,
            'sender_name' => $paired['name'],
            'message_type' => $privateChatMessage->message_type,
            'body' => $privateChatMessage->body,
            'media_path' => $copiedPath,
            'media_mime' => $privateChatMessage->media_mime,
            'media_duration' => $privateChatMessage->media_duration,
            'sticker_url' => $privateChatMessage->sticker_url,
            'reply_to_id' => null,
            'is_forwarded' => true,
            'reactions' => [],
        ]);

        return response()->json([
            'success' => true,
            'message' => $this->serializeMessage($forwarded, $myRole),
        ], 201);
    }

    /**
     * Reaccionar con emoji en un mensaje del chat privado.
     */
    public function react(Request $request, PrivateChatMessage $privateChatMessage): JsonResponse
    {
        $paired = self::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        if ($privateChatMessage->deleted_for_everyone_at !== null) {
            return response()->json(['success' => false, 'message' => 'Mensaje eliminado.'], 422);
        }

        $validated = $request->validate([
            'emoji' => ['required', 'string', 'in:' . implode(',', self::ALLOWED_REACTIONS)],
        ]);

        $myRole = $paired['role'];
        $emoji = $validated['emoji'];
        $reactions = is_array($privateChatMessage->reactions) ? $privateChatMessage->reactions : [];
        $reactors = isset($reactions[$emoji]) && is_array($reactions[$emoji]) ? $reactions[$emoji] : [];

        if (in_array($myRole, $reactors, true)) {
            $reactors = array_values(array_diff($reactors, [$myRole]));
        } else {
            $reactors[] = $myRole;
        }

        if (empty($reactors)) {
            unset($reactions[$emoji]);
        } else {
            $reactions[$emoji] = $reactors;
        }

        $privateChatMessage->forceFill(['reactions' => $reactions])->save();
        $privateChatMessage->load('replyTo:id,sender_role,sender_name,message_type,body,deleted_for_everyone_at');

        return response()->json([
            'success' => true,
            'message' => $this->serializeMessage($privateChatMessage, $myRole),
        ]);
    }

    /**
     * Eliminar mensaje estilo WhatsApp ("🚫 Este mensaje fue eliminado"), borrando multimedia física del disco.
     */
    public function destroy(Request $request, PrivateChatMessage $privateChatMessage): JsonResponse
    {
        $paired = self::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $myRole = $paired['role'];
        if ($privateChatMessage->sender_role !== $myRole) {
            return response()->json([
                'success' => false,
                'message' => 'Solo puedes eliminar tus propios mensajes.',
            ], 403);
        }

        if ($privateChatMessage->media_path) {
            $sharedElsewhere = PrivateChatMessage::query()
                ->where('id', '!=', $privateChatMessage->id)
                ->where('media_path', $privateChatMessage->media_path)
                ->exists();
            if (! $sharedElsewhere) {
                $this->deleteStoredPrivatePath($privateChatMessage->media_path);
            }
        }

        $privateChatMessage->forceFill([
            'body' => null,
            'media_path' => null,
            'media_mime' => null,
            'media_duration' => null,
            'sticker_url' => null,
            'reactions' => [],
            'deleted_for_everyone_at' => now(),
        ])->save();

        return response()->json([
            'success' => true,
            'message' => $this->serializeMessage($privateChatMessage->fresh(), $myRole),
        ]);
    }

    /**
     * Subir o ajustar imagen de fondo del chat privado (configurable desde el mismo chat).
     */
    public function updateWallpaper(Request $request): JsonResponse
    {
        $paired = self::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $validated = $request->validate([
            'wallpaper' => ['nullable', 'file', 'max:15360'],
            'dim' => ['nullable', 'numeric', 'min:0', 'max:0.85'],
            'fit' => ['nullable', 'string', 'in:contain,cover'],
        ]);

        if ($request->hasFile('wallpaper')) {
            $file = $request->file('wallpaper');
            if (! MediaStickerSecurity::resolveStrictMediaCategory($file, 'image')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Solo se permiten imágenes válidas (JPG, PNG, WEBP, GIF) como fondo del chat.',
                ], 422);
            }

            $oldPath = GardenSetting::getValue('private_chat_wallpaper_path');
            $ext = strtolower($file->getClientOriginalExtension() ?: 'jpg');
            $newPath = $file->storeAs('private-chat/wallpaper', Str::uuid()->toString() . '.' . $ext, 'local');
            GardenSetting::setValue('private_chat_wallpaper_path', $newPath);

            if ($oldPath) {
                $this->deleteStoredPrivatePath($oldPath);
            }
        }

        if (array_key_exists('dim', $validated) && $validated['dim'] !== null) {
            GardenSetting::setValue('private_chat_wallpaper_dim', (string) round((float) $validated['dim'], 2));
        }

        if (! empty($validated['fit'])) {
            GardenSetting::setValue('private_chat_wallpaper_fit', $validated['fit']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Fondo del chat actualizado.',
            'wallpaper' => self::wallpaperPayload(),
        ]);
    }

    /**
     * Quitar la imagen de fondo personalizada del chat privado.
     */
    public function destroyWallpaper(Request $request): JsonResponse
    {
        $paired = self::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $oldPath = GardenSetting::getValue('private_chat_wallpaper_path');
        if ($oldPath) {
            $this->deleteStoredPrivatePath($oldPath);
        }

        GardenSetting::setValue('private_chat_wallpaper_path', null);

        return response()->json([
            'success' => true,
            'message' => 'Fondo personalizado eliminado.',
            'wallpaper' => self::wallpaperPayload(),
        ]);
    }

    public static function wallpaperPayload(): array
    {
        $path = trim((string) (GardenSetting::getValue('private_chat_wallpaper_path') ?? ''));
        $dim = (float) (GardenSetting::getValue('private_chat_wallpaper_dim', '0.25') ?? '0.25');
        $dim = max(0, min(0.85, $dim));
        $fit = GardenSetting::getValue('private_chat_wallpaper_fit', 'contain');
        if (! in_array($fit, ['contain', 'cover'], true)) {
            $fit = 'contain';
        }

        return [
            'url' => $path !== '' ? '/private-chat/wallpaper/image?v=' . substr(sha1($path), 0, 10) : null,
            'dim' => $dim,
            'fit' => $fit,
        ];
    }

    public function streamWallpaper(Request $request)
    {
        $paired = self::resolvePairedSession($request);
        if (! $paired) {
            abort(401);
        }

        $path = trim((string) (GardenSetting::getValue('private_chat_wallpaper_path') ?? ''));
        if ($path === '') {
            abort(404);
        }

        $diskName = $this->resolvePrivateDiskForPath($path);
        if (! $diskName) {
            abort(404);
        }

        $disk = Storage::disk($diskName);
        $fullPath = $disk->path($path);
        $mime = $disk->mimeType($path) ?: 'image/jpeg';

        return response()->file($fullPath, [
            'Content-Type' => $mime,
            'Cache-Control' => 'private, max-age=86400',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    /**
     * Guardar tema personal de colores del chat (independiente por participante: admin o guest).
     */
    public function updateTheme(Request $request): JsonResponse
    {
        $paired = self::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $validated = $request->validate([
            'own_bg' => ['required', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'own_text' => ['nullable', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'other_bg' => ['required', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'other_text' => ['nullable', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'header_bg' => ['required', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'bubble_alpha' => ['nullable', 'numeric', 'min:0.55', 'max:1'],
        ]);

        $payload = [
            'own_bg' => strtolower($validated['own_bg']),
            'own_text' => ! empty($validated['own_text']) ? strtolower($validated['own_text']) : null,
            'other_bg' => strtolower($validated['other_bg']),
            'other_text' => ! empty($validated['other_text']) ? strtolower($validated['other_text']) : null,
            'header_bg' => strtolower($validated['header_bg']),
            'bubble_alpha' => isset($validated['bubble_alpha']) ? round((float) $validated['bubble_alpha'], 2) : 1.0,
        ];

        $roleKey = 'private_chat_theme_' . ($paired['role'] === 'admin' ? 'admin' : 'guest');
        GardenSetting::setValue($roleKey, json_encode($payload));

        return response()->json([
            'success' => true,
            'message' => 'Tus colores personales del chat han sido guardados.',
            'theme' => self::themePayload($paired['role']),
        ]);
    }

    /**
     * Restaurar los colores personales del chat a los valores predeterminados.
     */
    public function destroyTheme(Request $request): JsonResponse
    {
        $paired = self::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $roleKey = 'private_chat_theme_' . ($paired['role'] === 'admin' ? 'admin' : 'guest');
        GardenSetting::setValue($roleKey, null);

        return response()->json([
            'success' => true,
            'message' => 'Colores personales restaurados por defecto.',
            'theme' => self::themePayload($paired['role']),
        ]);
    }

    public static function defaultThemePayload(): array
    {
        return [
            'own_bg' => '#be185d',
            'own_text' => null,
            'other_bg' => '#ffffff',
            'other_text' => null,
            'header_bg' => '#be185d',
            'bubble_alpha' => 1.0,
            'is_custom' => false,
        ];
    }

    public static function themePayload(string $role): array
    {
        $defaults = self::defaultThemePayload();
        $roleKey = 'private_chat_theme_' . ($role === 'admin' ? 'admin' : 'guest');
        $raw = trim((string) (GardenSetting::getValue($roleKey) ?? ''));
        if ($raw === '') {
            return $defaults;
        }

        $decoded = json_decode($raw, true);
        if (! is_array($decoded)) {
            return $defaults;
        }

        $hexOrDefault = static function ($val, ?string $fallback) {
            if (is_string($val) && preg_match('/^#[0-9a-fA-F]{6}$/', $val)) {
                return strtolower($val);
            }
            return $fallback;
        };

        $alpha = isset($decoded['bubble_alpha']) ? (float) $decoded['bubble_alpha'] : $defaults['bubble_alpha'];
        $alpha = max(0.55, min(1.0, round($alpha, 2)));

        return [
            'own_bg' => $hexOrDefault($decoded['own_bg'] ?? null, $defaults['own_bg']),
            'own_text' => $hexOrDefault($decoded['own_text'] ?? null, null),
            'other_bg' => $hexOrDefault($decoded['other_bg'] ?? null, $defaults['other_bg']),
            'other_text' => $hexOrDefault($decoded['other_text'] ?? null, null),
            'header_bg' => $hexOrDefault($decoded['header_bg'] ?? null, $defaults['header_bg']),
            'bubble_alpha' => $alpha,
            'is_custom' => true,
        ];
    }

    /**
     * Heartbeat de presencia y estado "escribiendo..." / "grabando audio...".
     */
    public function typing(Request $request): JsonResponse
    {
        $paired = self::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $validated = $request->validate([
            'is_typing' => ['required', 'boolean'],
            'mode' => ['nullable', 'string', 'in:text,audio'],
            'chat_focused' => ['nullable', 'boolean'],
        ]);

        $myRole = $paired['role'];
        $peerRole = $myRole === 'admin' ? 'guest' : 'admin';

        $this->touchPresence(
            $myRole,
            $paired['name'],
            (bool) $validated['is_typing'],
            $validated['mode'] ?? 'text',
            array_key_exists('chat_focused', $validated) ? (bool) $validated['chat_focused'] : true
        );

        return response()->json([
            'success' => true,
            'peer_presence' => self::presencePayload($peerRole),
            'theater' => PrivateChatTheaterController::theaterPayload(),
            'voice' => PrivateChatTheaterController::voicePayload(),
            'active_call' => PrivateChatCallController::activeCallPayload($myRole),
        ]);
    }

    public static function resolvePairedSession(Request $request): ?array
    {
        $currentVersion = GardenSetting::getValue('private_chat_password_version', '1') ?: '1';
        $chat = $request->hasSession() ? $request->session()->get('private_chat') : null;

        if (! is_array($chat) || empty($chat['paired'])) {
            $rawCookie = $request->cookie(self::REMEMBER_COOKIE_NAME);
            if (is_string($rawCookie) && $rawCookie !== '') {
                try {
                    $decoded = json_decode(Crypt::decryptString($rawCookie), true);
                    if (is_array($decoded) && ! empty($decoded['paired']) && (string) ($decoded['pwd_version'] ?? '') === (string) $currentVersion) {
                        $chat = $decoded;
                        if ($request->hasSession()) {
                            $request->session()->put('private_chat', $chat);
                        }
                    }
                } catch (\Throwable) {
                    $chat = null;
                }
            }
        }

        if (! is_array($chat) || empty($chat['paired'])) {
            return null;
        }

        if ((string) ($chat['pwd_version'] ?? '') !== (string) $currentVersion) {
            if ($request->hasSession()) {
                $request->session()->forget('private_chat');
            }
            Cookie::queue(Cookie::forget(self::REMEMBER_COOKIE_NAME));

            return null;
        }

        $role = in_array($chat['role'] ?? '', ['admin', 'guest'], true) ? $chat['role'] : 'guest';
        $name = trim((string) ($chat['name'] ?? '')) ?: ($role === 'admin' ? 'Administrador' : 'Carla Lorena');

        return [
            'role' => $role,
            'name' => $name,
        ];
    }

    public function pushConfig(Request $request, WebPushNotificationService $pushService): JsonResponse
    {
        $paired = self::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $count = Schema::hasTable('private_chat_push_subscriptions')
            ? PrivateChatPushSubscription::query()->where('role', $paired['role'])->count()
            : 0;

        return response()->json([
            'success' => true,
            'role' => $paired['role'],
            'public_key' => $pushService->getPublicKey(),
            'subscribed_count' => $count,
        ]);
    }

    public function subscribePush(Request $request): JsonResponse
    {
        $paired = self::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $validated = $request->validate([
            'endpoint' => ['required', 'url', 'max:2000'],
            'keys' => ['required', 'array'],
            'keys.p256dh' => ['required', 'string', 'max:500'],
            'keys.auth' => ['required', 'string', 'max:500'],
            'content_encoding' => ['nullable', 'string', 'max:40'],
        ]);

        if (! Schema::hasTable('private_chat_push_subscriptions')) {
            return response()->json(['success' => false, 'message' => 'Falta ejecutar migración de notificaciones.'], 500);
        }

        PrivateChatPushSubscription::query()->updateOrCreate(
            ['endpoint_hash' => hash('sha256', $validated['endpoint'])],
            [
                'role' => $paired['role'],
                'endpoint' => $validated['endpoint'],
                'public_key' => $validated['keys']['p256dh'],
                'auth_token' => $validated['keys']['auth'],
                'content_encoding' => $validated['content_encoding'] ?? 'aes128gcm',
                'user_agent' => Str::limit((string) $request->userAgent(), 250, ''),
            ]
        );

        return response()->json([
            'success' => true,
            'subscribed_count' => PrivateChatPushSubscription::query()->where('role', $paired['role'])->count(),
        ]);
    }

    public function unsubscribePush(Request $request): JsonResponse
    {
        $paired = self::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $validated = $request->validate([
            'endpoint' => ['required', 'url', 'max:2000'],
        ]);

        if (Schema::hasTable('private_chat_push_subscriptions')) {
            PrivateChatPushSubscription::query()
                ->where('endpoint_hash', hash('sha256', $validated['endpoint']))
                ->delete();
        }

        return response()->json([
            'success' => true,
            'subscribed_count' => Schema::hasTable('private_chat_push_subscriptions')
                ? PrivateChatPushSubscription::query()->where('role', $paired['role'])->count()
                : 0,
        ]);
    }

    public function testPush(Request $request, WebPushNotificationService $pushService): JsonResponse
    {
        $paired = self::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $res = $pushService->sendPrivateChatTestAlert($paired['role']);

        return response()->json([
            'success' => true,
            ...$res,
        ]);
    }

    private static function presencePayload(string $role): array
    {
        $presence = PrivateChatPresence::query()->find($role);
        if (! $presence || ! $presence->last_seen_at) {
            return [
                'role' => $role,
                'display_name' => $role === 'admin' ? 'Administrador' : 'Carla Lorena',
                'is_online' => false,
                'is_typing' => false,
                'typing_mode' => 'text',
                'label' => 'Desconectado',
            ];
        }

        $isOnline = $presence->last_seen_at->gt(now()->subSeconds(25));
        $isTyping = $presence->typing_until !== null && $presence->typing_until->gt(now());
        $typingMode = $presence->typing_mode === 'audio' ? 'audio' : 'text';

        $tz = config('app.display_timezone', 'America/La_Paz');
        $localSeen = $presence->last_seen_at->copy()->timezone($tz);
        $nowLocal = now()->timezone($tz);

        if ($localSeen->isSameDay($nowLocal)) {
            $seenText = 'últ. vez hoy ' . $localSeen->format('H:i');
        } elseif ($localSeen->isSameDay($nowLocal->copy()->subDay())) {
            $seenText = 'últ. vez ayer ' . $localSeen->format('H:i');
        } else {
            $seenText = 'últ. vez ' . $localSeen->format('d/m H:i');
        }

        $label = $isTyping
            ? ($typingMode === 'audio' ? 'grabando audio...' : 'escribiendo...')
            : ($isOnline ? 'en línea' : $seenText);

        return [
            'role' => $role,
            'display_name' => $presence->display_name,
            'is_online' => $isOnline,
            'is_typing' => $isTyping,
            'typing_mode' => $typingMode,
            'label' => $label,
        ];
    }

    private function touchPresence(
        string $role,
        string $displayName,
        ?bool $isTyping = null,
        string $mode = 'text',
        ?bool $chatFocused = null
    ): void {
        $existing = PrivateChatPresence::query()->find($role);
        $wasOffline = ! $existing || ! $existing->last_seen_at || $existing->last_seen_at->lt(now()->subMinutes(2));

        $hasChatOpenCol = Schema::hasColumn('private_chat_presences', 'chat_open_until');
        $focusChanged = false;
        if ($chatFocused !== null && $hasChatOpenCol && $existing) {
            $currentlyFocused = $existing->chat_open_until !== null && $existing->chat_open_until->isFuture();
            $needsRefreshSoon = $chatFocused && (! $existing->chat_open_until || $existing->chat_open_until->lt(now()->addSeconds(7)));
            $focusChanged = ($currentlyFocused !== $chatFocused) || $needsRefreshSoon;
        }

        // Evitar escrituras MySQL redundantes en cada polling cada ~2s cuando no hay cambios recientes
        if (
            ! app()->runningUnitTests()
            && $existing
            && ! $wasOffline
            && $isTyping === null
            && ! $focusChanged
            && $existing->display_name === $displayName
            && $existing->last_seen_at->gt(now()->subSeconds(5))
        ) {
            return;
        }

        $attrs = [
            'display_name' => $displayName,
            'last_seen_at' => now(),
        ];

        if ($isTyping !== null) {
            $attrs['typing_until'] = $isTyping ? now()->addSeconds(5) : null;
            $attrs['typing_mode'] = $mode === 'audio' ? 'audio' : 'text';
        }

        if ($chatFocused !== null && $hasChatOpenCol) {
            $attrs['chat_open_until'] = $chatFocused ? now()->addSeconds(15) : null;
        }

        PrivateChatPresence::query()->updateOrCreate(['role' => $role], $attrs);

        if ($wasOffline && ! app()->runningUnitTests()) {
            $r = $role;
            $n = $displayName;
            app()->terminating(function () use ($r, $n) {
                app(WebPushNotificationService::class)->sendPrivateChatOnlineAlert($r, $n);
            });
        }
    }

    private function serializeMessage(PrivateChatMessage $msg, string $viewerRole): array
    {
        $isOwn = $msg->sender_role === $viewerRole;
        $isDeleted = $msg->deleted_for_everyone_at !== null;
        $type = $msg->message_type ?: 'text';

        $rawReactions = is_array($msg->reactions) ? $msg->reactions : [];
        $reactionCounts = [];
        $userReactions = [];
        foreach ($rawReactions as $emoji => $reactors) {
            if (! is_array($reactors) || count($reactors) === 0) {
                continue;
            }
            $reactionCounts[$emoji] = count($reactors);
            if (in_array($viewerRole, $reactors, true)) {
                $userReactions[] = $emoji;
            }
        }

        $replyPayload = null;
        if ($msg->replyTo) {
            $rDeleted = $msg->replyTo->deleted_for_everyone_at !== null;
            $rType = $msg->replyTo->message_type ?: 'text';
            $rSnippet = $rDeleted
                ? '🚫 Mensaje eliminado'
                : match ($rType) {
                    'audio' => '🎤 Nota de voz',
                    'image' => '📷 Foto' . ($msg->replyTo->body ? ': ' . Str::limit($msg->replyTo->body, 55) : ''),
                    'video' => '🎬 Video' . ($msg->replyTo->body ? ': ' . Str::limit($msg->replyTo->body, 55) : ''),
                    'sticker' => '✨ Sticker',
                    default => Str::limit((string) $msg->replyTo->body, 80),
                };

            $replyPayload = [
                'id' => $msg->replyTo->id,
                'sender_name' => $msg->replyTo->sender_name,
                'message_type' => $rType,
                'snippet' => $rSnippet,
            ];
        }

        $isViewOnce = (bool) $msg->view_once && ! $isDeleted;
        $isViewOnceConsumed = $isViewOnce && $msg->viewed_by_recipient_at !== null;
        $hideMedia = $isDeleted || $isViewOnceConsumed;

        return [
            'id' => $msg->id,
            'sender_role' => $msg->sender_role,
            'sender_name' => $msg->sender_name,
            'message_type' => $type,
            'body' => $isDeleted ? null : $msg->body,
            'media_url' => $hideMedia ? null : $msg->media_url,
            'media_mime' => $hideMedia ? null : $msg->media_mime,
            'media_duration' => $hideMedia ? null : $msg->media_duration,
            'sticker_url' => $isDeleted ? null : $msg->sticker_url,
            'reply_to_id' => $msg->reply_to_id,
            'reply_to' => $replyPayload,
            'is_forwarded' => (bool) $msg->is_forwarded && ! $isDeleted,
            'is_pinned' => (bool) $msg->is_pinned && ! $isDeleted,
            'view_once' => $isViewOnce,
            'view_once_consumed' => $isViewOnceConsumed,
            'reactions' => $isDeleted ? [] : $reactionCounts,
            'user_reactions' => $isDeleted ? [] : $userReactions,
            'is_own' => $isOwn,
            'can_edit' => ! $isDeleted && $isOwn && ! in_array($type, ['sticker', 'call'], true) && ! $isViewOnce,
            'can_delete' => ! $isDeleted && $isOwn,
            'is_edited' => ! $isDeleted && $msg->edited_at !== null,
            'is_deleted' => $isDeleted,
            'is_read' => $msg->read_at !== null,
            'time_label' => $msg->time_label,
            'date_label' => $msg->created_at
                ? (function () use ($msg): string {
                    $tz = config('app.display_timezone', 'America/La_Paz');
                    $localDate = $msg->created_at->copy()->timezone($tz);
                    $todayBo = now()->timezone($tz);
                    if ($localDate->isSameDay($todayBo)) {
                        return 'Hoy';
                    }
                    if ($localDate->isSameDay($todayBo->copy()->subDay())) {
                        return 'Ayer';
                    }

                    return $localDate->locale('es')->isoFormat('D MMM YYYY');
                })()
                : '',
        ];
    }

    private function pinnedMessagePayload(string $viewerRole): ?array
    {
        $pinned = PrivateChatMessage::query()
            ->where('is_pinned', true)
            ->whereNull('deleted_for_everyone_at')
            ->latest('updated_at')
            ->first();

        return $pinned ? $this->serializeMessage($pinned, $viewerRole) : null;
    }

    /**
     * Fijar o desfijar un mensaje en la cabecera del chat privado.
     */
    public function togglePin(Request $request, PrivateChatMessage $privateChatMessage): JsonResponse
    {
        $paired = self::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }
        if ($privateChatMessage->deleted_for_everyone_at !== null) {
            return response()->json(['success' => false, 'message' => 'No se puede fijar un mensaje eliminado.'], 422);
        }

        $nextPinned = ! (bool) $privateChatMessage->is_pinned;
        if ($nextPinned) {
            PrivateChatMessage::query()->where('is_pinned', true)->where('id', '!=', $privateChatMessage->id)->update(['is_pinned' => false]);
        }
        $privateChatMessage->is_pinned = $nextPinned;
        $privateChatMessage->save();

        return response()->json([
            'success' => true,
            'message' => $this->serializeMessage($privateChatMessage, $paired['role']),
            'pinned_message' => $this->pinnedMessagePayload($paired['role']),
        ]);
    }

    /**
     * Consumir foto/video "Ver una sola vez" al abrirlo el destinatario.
     */
    public function consumeViewOnce(Request $request, PrivateChatMessage $privateChatMessage): JsonResponse
    {
        $paired = self::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }
        if (! $privateChatMessage->view_once) {
            return response()->json(['success' => true, 'message' => $this->serializeMessage($privateChatMessage, $paired['role'])]);
        }

        if ($privateChatMessage->sender_role !== $paired['role'] && $privateChatMessage->viewed_by_recipient_at === null) {
            $privateChatMessage->viewed_by_recipient_at = now();
            $oldPath = $privateChatMessage->media_path;
            $privateChatMessage->media_path = null;
            $privateChatMessage->save();

            if ($oldPath) {
                $this->deleteStoredPrivatePath($oldPath);
            }
        }

        return response()->json([
            'success' => true,
            'message' => $this->serializeMessage($privateChatMessage, $paired['role']),
        ]);
    }

    /**
     * Buscar texto en los últimos mensajes cifrados del chat privado.
     */
    public function search(Request $request): JsonResponse
    {
        $paired = self::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $q = trim((string) $request->query('q', ''));
        if (mb_strlen($q) < 2) {
            return response()->json(['success' => true, 'results' => []]);
        }

        $needle = mb_strtolower($q);
        $myRole = $paired['role'];

        $matches = PrivateChatMessage::query()
            ->whereNull('deleted_for_everyone_at')
            ->orderByDesc('id')
            ->limit(500)
            ->get()
            ->filter(function (PrivateChatMessage $m) use ($needle) {
                $body = mb_strtolower((string) ($m->body ?? ''));
                return $body !== '' && str_contains($body, $needle);
            })
            ->take(25)
            ->values()
            ->map(fn (PrivateChatMessage $m) => $this->serializeMessage($m, $myRole));

        return response()->json([
            'success' => true,
            'results' => $matches,
        ]);
    }

    /**
     * Streaming autenticado de multimedia del chat privado con soporte nativo HTTP Range (206).
     */
    public function streamMedia(Request $request, PrivateChatMessage $privateChatMessage)
    {
        $paired = self::resolvePairedSession($request);
        if (! $paired) {
            abort(401);
        }

        if ($privateChatMessage->deleted_for_everyone_at !== null || ! $privateChatMessage->media_path) {
            abort(404);
        }

        if ($privateChatMessage->view_once && $privateChatMessage->viewed_by_recipient_at !== null) {
            abort(404);
        }

        $diskName = $this->resolvePrivateDiskForPath($privateChatMessage->media_path);
        if (! $diskName) {
            abort(404);
        }

        $disk = Storage::disk($diskName);
        $fullPath = $disk->path($privateChatMessage->media_path);
        $mime = $privateChatMessage->media_mime ?: ($disk->mimeType($privateChatMessage->media_path) ?: 'application/octet-stream');
        if ($privateChatMessage->message_type === 'audio') {
            if (str_starts_with($mime, 'video/webm')) {
                $mime = 'audio/webm';
            } elseif (str_starts_with($mime, 'video/mp4')) {
                $mime = 'audio/mp4';
            }
        }

        return response()->file($fullPath, [
            'Content-Type' => $mime,
            'Cache-Control' => 'private, max-age=86400',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    /**
     * Stream ligero SSE (máx. ~12 s por ráfaga sin bloquear sesión) para baja latencia en cPanel.
     */
    public function stream(Request $request)
    {
        $paired = self::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        if ($request->hasSession()) {
            $request->session()->save();
        }
        if (function_exists('session_write_close')) {
            @session_write_close();
        }

        $hasCallsTable = Schema::hasTable('private_chat_calls');
        $hasRtcTable = Schema::hasTable('private_chat_rtc_signals');
        $hasGamesTable = Schema::hasTable('private_chat_games');

        $computeFingerprint = static function () use ($hasCallsTable, $hasRtcTable, $hasGamesTable): string {
            $msgSig = DB::table('private_chat_messages')
                ->selectRaw('COALESCE(MAX(id), 0) as max_id, MAX(updated_at) as max_upd')
                ->first();
            $presSig = DB::table('private_chat_presences')
                ->selectRaw('MAX(updated_at) as max_upd')
                ->first();
            $thSig = DB::table('private_chat_theater_states')
                ->where('id', 1)
                ->select('version', 'updated_at', 'voice_status', 'voice_admin_muted', 'voice_guest_muted')
                ->first();
            $callSig = $hasCallsTable
                ? DB::table('private_chat_calls')->selectRaw('COALESCE(MAX(id), 0) as max_id, MAX(updated_at) as max_upd')->first()
                : null;
            $rtcSig = $hasRtcTable
                ? DB::table('private_chat_rtc_signals')->selectRaw('COALESCE(MAX(id), 0) as max_id')->first()
                : null;
            $gameSig = $hasGamesTable
                ? DB::table('private_chat_games')->where('id', 1)->select('version', 'updated_at')->first()
                : null;

            return implode('|', [
                (string) ($msgSig->max_id ?? 0),
                (string) ($msgSig->max_upd ?? ''),
                (string) ($presSig->max_upd ?? ''),
                (string) ($thSig->version ?? 0),
                (string) ($thSig->updated_at ?? ''),
                (string) ($thSig->voice_status ?? ''),
                (string) ($thSig->voice_admin_muted ?? 0),
                (string) ($thSig->voice_guest_muted ?? 0),
                (string) ($callSig->max_id ?? 0),
                (string) ($callSig->max_upd ?? ''),
                (string) ($rtcSig->max_id ?? 0),
                (string) ($gameSig->version ?? 0),
                (string) ($gameSig->updated_at ?? ''),
            ]);
        };

        return response()->stream(function () use ($computeFingerprint) {
            @ini_set('output_buffering', 'off');
            @ini_set('zlib.output_compression', '0');

            $lastFp = $computeFingerprint();
            $startedAt = microtime(true);

            echo "retry: 1500\n";
            echo "event: ready\ndata: {\"ok\":true}\n\n";
            if (ob_get_level() > 0) {
                @ob_flush();
            }
            @flush();

            while ((microtime(true) - $startedAt) < 8.0) {
                if (connection_aborted()) {
                    break;
                }
                usleep(650000);
                $fp = $computeFingerprint();
                if ($fp !== $lastFp) {
                    $lastFp = $fp;
                    echo "event: sync\ndata: {\"ts\":" . (int) round(microtime(true) * 1000) . "}\n\n";
                    if (ob_get_level() > 0) {
                        @ob_flush();
                    }
                    @flush();
                }
            }
        }, 200, [
            'Content-Type' => 'text/event-stream',
            'Cache-Control' => 'no-cache, no-store, must-revalidate',
            'X-Accel-Buffering' => 'no',
        ]);
    }

    private function resolvePrivateDiskForPath(string $path): ?string
    {
        if (Storage::disk('local')->exists($path)) {
            return 'local';
        }
        if (Storage::disk('public')->exists($path)) {
            return 'public';
        }

        return null;
    }

    private function deleteStoredPrivatePath(string $path): void
    {
        if (Storage::disk('local')->exists($path)) {
            Storage::disk('local')->delete($path);
        }
        if (Storage::disk('public')->exists($path)) {
            Storage::disk('public')->delete($path);
        }
    }

    private function unpairedResponse(): JsonResponse
    {
        return response()->json([
            'success' => false,
            'unpaired' => true,
            'message' => 'Debes ingresar la contraseña de emparejamiento para acceder al chat privado.',
        ], 401);
    }
}
