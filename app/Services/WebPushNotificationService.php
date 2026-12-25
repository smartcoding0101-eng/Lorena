<?php

namespace App\Services;

use App\Models\AdminPushSubscription;
use App\Models\GardenSetting;
use App\Models\GardenStatus;
use App\Models\GardenStatusComment;
use App\Models\PrivateChatCall;
use App\Models\PrivateChatMessage;
use App\Models\PrivateChatPresence;
use App\Models\PrivateChatPushSubscription;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Minishlink\WebPush\Subscription;
use Minishlink\WebPush\VAPID;
use Minishlink\WebPush\WebPush;

class WebPushNotificationService
{
    /**
     * Obtiene o genera automáticamente un par de llaves VAPID P-256 válidas.
     */
    public function getOrCreateVapidKeys(): ?array
    {
        $envPublic = trim((string) env('VAPID_PUBLIC_KEY', ''));
        $envPrivate = trim((string) env('VAPID_PRIVATE_KEY', ''));
        if ($envPublic !== '' && $envPrivate !== '') {
            return [
                'publicKey' => $envPublic,
                'privateKey' => $envPrivate,
            ];
        }

        $storedPub = trim((string) (GardenSetting::getValue('vapid_public_key') ?? ''));
        $storedPriv = trim((string) (GardenSetting::getValue('vapid_private_key') ?? ''));
        if ($storedPub !== '' && $storedPriv !== '') {
            return [
                'publicKey' => $storedPub,
                'privateKey' => $storedPriv,
            ];
        }

        $keys = $this->generateP256Keypair();
        if (! $keys) {
            return null;
        }

        GardenSetting::setValue('vapid_public_key', $keys['publicKey']);
        GardenSetting::setValue('vapid_private_key', $keys['privateKey']);

        return $keys;
    }

    public function getPublicKey(): ?string
    {
        return $this->getOrCreateVapidKeys()['publicKey'] ?? null;
    }

    /**
     * Envía una notificación Push en segundo plano (incluso navegador cerrado) a los dispositivos del Administrador.
     */
    public function sendStatusCommentAlert(GardenStatus $status, GardenStatusComment $comment): int
    {
        if ($comment->is_admin_reply) {
            return 0;
        }

        $subscriptions = AdminPushSubscription::query()->get();
        if ($subscriptions->isEmpty()) {
            return 0;
        }

        $commentType = $comment->comment_type ?: 'text';
        $preview = match ($commentType) {
            'audio' => '🎤 Envió una nota de voz en tu estado',
            'sticker' => '✨ Envió un sticker en tu estado',
            default => Str::limit((string) $comment->body, 110),
        };

        $payload = [
            'title' => '💬 ' . ($comment->author_name ?: 'Visitante') . ' comentó en tu estado',
            'body' => $preview !== '' ? $preview : 'Nuevo comentario en el Jardín de Carla',
            'url' => '/#inicio?open_status=' . $status->id,
            'tag' => 'carla-status-comment-' . $comment->id,
            'status_id' => $status->id,
            'comment_id' => $comment->id,
            'author_name' => $comment->author_name,
            'comment_type' => $commentType,
        ];

        return $this->dispatchToSubscriptions($subscriptions, $payload);
    }

    /**
     * Envía notificación Push de prueba al Administrador.
     */
    public function sendTestAlert(): array
    {
        $subscriptions = AdminPushSubscription::query()->get();
        if ($subscriptions->isEmpty()) {
            return ['sent' => 0, 'total' => 0];
        }

        $payload = [
            'title' => '🔔 Alertas activas · El Jardín de Carla',
            'body' => '¡Listo! Recibirás sonido y aviso aquí cuando un visitante comente en tus estados.',
            'url' => '/#inicio',
            'tag' => 'carla-status-test-' . time(),
        ];

        $sent = $this->dispatchToSubscriptions($subscriptions, $payload);

        return ['sent' => $sent, 'total' => $subscriptions->count()];
    }

    /**
     * Notificación Push para la pareja cuando llega un mensaje nuevo al Chat Privado.
     */
    public function sendPrivateChatMessageAlert(PrivateChatMessage $message): int
    {
        if (! Schema::hasTable('private_chat_push_subscriptions')) {
            return 0;
        }

        $peerRole = $message->sender_role === 'admin' ? 'guest' : 'admin';
        $subscriptions = PrivateChatPushSubscription::query()->where('role', $peerRole)->get();
        if ($subscriptions->isEmpty()) {
            return 0;
        }

        // Solo omitir Push si el destinatario tiene el chat abierto y visible en este instante
        $peerPresence = PrivateChatPresence::query()->find($peerRole);
        if ($peerPresence?->chat_open_until && $peerPresence->chat_open_until->gt(now())) {
            return 0;
        }

        $unreadCount = PrivateChatMessage::query()
            ->where('sender_role', '!=', $peerRole)
            ->whereNull('read_at')
            ->count();

        $preview = match ($message->message_type) {
            'audio' => '🎤 Envió una nota de voz',
            'image' => '📷 Envió una foto' . ($message->body ? ': ' . Str::limit((string) $message->body, 70) : ''),
            'video' => '🎬 Envió un video',
            'sticker' => '✨ Envió un sticker',
            'call' => (string) ($message->body ?: '📞 Actividad de llamada'),
            default => Str::limit((string) $message->body, 110),
        };

        $senderLabel = $message->sender_name ?: 'Chat Privado';
        $title = $unreadCount > 1
            ? "💌 {$senderLabel} ({$unreadCount} nuevos)"
            : "💌 {$senderLabel}";

        $payload = [
            'kind' => 'chat_message',
            'message_id' => $message->id,
            'unread_count' => $unreadCount,
            'sender_name' => $senderLabel,
            'title' => $title,
            'body' => $preview !== '' ? $preview : 'Nuevo mensaje en el chat privado',
            'url' => '/#inicio?open_private_chat=1',
            'tag' => 'pchat-inbox',
            'open_private_chat' => true,
        ];

        return $this->dispatchToSubscriptions($subscriptions, $payload, PrivateChatPushSubscription::class);
    }

    /**
     * Notificación Push de alta prioridad para llamada entrante estilo WhatsApp.
     */
    public function sendPrivateChatCallAlert(PrivateChatCall $call): int
    {
        if (! Schema::hasTable('private_chat_push_subscriptions')) {
            return 0;
        }

        $subscriptions = PrivateChatPushSubscription::query()->where('role', $call->callee_role)->get();
        if ($subscriptions->isEmpty()) {
            return 0;
        }

        $isVideo = $call->call_type === 'video';
        $payload = [
            'kind' => 'incoming_call',
            'call_uuid' => $call->call_uuid,
            'call_type' => $call->call_type,
            'caller_name' => $call->caller_name ?: 'Chat Privado',
            'title' => ($isVideo ? '📹 Videollamada entrante de ' : '📞 Llamada entrante de ') . ($call->caller_name ?: 'Tu pareja'),
            'body' => 'Toca para contestar ahora en el Chat Privado.',
            'url' => '/#inicio?open_private_chat=1&incoming_call=' . urlencode($call->call_uuid),
            'tag' => 'pchat-call-' . $call->call_uuid,
            'open_private_chat' => true,
            'require_interaction' => true,
        ];

        return $this->dispatchToSubscriptions($subscriptions, $payload, PrivateChatPushSubscription::class);
    }

    /**
     * Notificación Push en el visor del celular cuando la otra persona se conecta al chat.
     */
    public function sendPrivateChatOnlineAlert(string $role, string $displayName): int
    {
        if (! Schema::hasTable('private_chat_push_subscriptions')) {
            return 0;
        }

        $throttleKey = 'pchat_online_push_' . $role;
        if (! Cache::add($throttleKey, 1, 120)) {
            return 0;
        }

        $peerRole = $role === 'admin' ? 'guest' : 'admin';
        $subscriptions = PrivateChatPushSubscription::query()->where('role', $peerRole)->get();
        if ($subscriptions->isEmpty()) {
            return 0;
        }

        $payload = [
            'title' => '🟢 ' . ($displayName ?: 'Tu pareja') . ' está en línea',
            'body' => 'Se conectó al Chat Privado. Toca para entrar.',
            'url' => '/#inicio?open_private_chat=1',
            'tag' => 'pchat-online-' . $role,
            'open_private_chat' => true,
        ];

        return $this->dispatchToSubscriptions($subscriptions, $payload, PrivateChatPushSubscription::class);
    }

    /**
     * Notificación Push para música MP3 sincronizada dentro del Chat Privado (segundo plano).
     */
    public function sendPrivateChatMusicSyncAlert(string $role, string $senderName, string $trackTitle, int $version = 1): int
    {
        if (! Schema::hasTable('private_chat_push_subscriptions')) {
            return 0;
        }

        $peerRole = $role === 'admin' ? 'guest' : 'admin';
        $subscriptions = PrivateChatPushSubscription::query()->where('role', $peerRole)->get();
        if ($subscriptions->isEmpty()) {
            return 0;
        }

        $payload = [
            'kind' => 'music_sync',
            'title' => '🎵 ' . ($senderName ?: 'Tu pareja') . ' puso música juntos',
            'body' => ($trackTitle !== '' ? $trackTitle : 'Canción MP3 sincronizada') . ' · Toca para escuchar en segundo plano.',
            'url' => '/#inicio?open_private_chat=1&sync_music=1',
            'tag' => 'pchat-music-' . $version,
            'open_private_chat' => true,
            'sync_music' => true,
        ];

        return $this->dispatchToSubscriptions($subscriptions, $payload, PrivateChatPushSubscription::class);
    }

    /**
     * Notificación Push cuando inicia partida o es el turno de tu pareja en Juegos en Línea.
     */
    public function sendPrivateChatGameAlert(string $targetRole, string $title, string $body, int $version = 1): int
    {
        if (! Schema::hasTable('private_chat_push_subscriptions')) {
            return 0;
        }

        $subscriptions = PrivateChatPushSubscription::query()->where('role', $targetRole)->get();
        if ($subscriptions->isEmpty()) {
            return 0;
        }

        // Si tiene el chat abierto y enfocado en este instante, no duplicar Push del sistema
        $peerPresence = PrivateChatPresence::query()->find($targetRole);
        if ($peerPresence?->chat_open_until && $peerPresence->chat_open_until->gt(now())) {
            return 0;
        }

        $payload = [
            'kind' => 'game_turn',
            'title' => $title,
            'body' => $body,
            'url' => '/#inicio?open_private_chat=1&open_game=1',
            'tag' => 'pchat-game-' . $version,
            'open_private_chat' => true,
            'open_game' => true,
        ];

        return $this->dispatchToSubscriptions($subscriptions, $payload, PrivateChatPushSubscription::class);
    }

    /**
     * Notificación Push cuando inicia Audio en Vivo, Cine Sincronizado o Pantalla Compartida.
     */
    public function sendPrivateChatLiveActivityAlert(string $role, string $title, string $body, string $tag): int
    {
        if (! Schema::hasTable('private_chat_push_subscriptions')) {
            return 0;
        }

        $peerRole = $role === 'admin' ? 'guest' : 'admin';
        $subscriptions = PrivateChatPushSubscription::query()->where('role', $peerRole)->get();
        if ($subscriptions->isEmpty()) {
            return 0;
        }

        $payload = [
            'title' => $title,
            'body' => $body,
            'url' => '/#inicio?open_private_chat=1',
            'tag' => $tag,
            'open_private_chat' => true,
        ];

        return $this->dispatchToSubscriptions($subscriptions, $payload, PrivateChatPushSubscription::class);
    }

    public function sendPrivateChatTestAlert(string $role): array
    {
        if (! Schema::hasTable('private_chat_push_subscriptions')) {
            return ['sent' => 0, 'total' => 0];
        }

        $subscriptions = PrivateChatPushSubscription::query()->where('role', $role)->get();
        if ($subscriptions->isEmpty()) {
            return ['sent' => 0, 'total' => 0];
        }

        $payload = [
            'title' => '🔔 Avisos de Chat Privado activos',
            'body' => 'Recibirás alertas en tu celular cuando se conecte, escriba o llame en vivo.',
            'url' => '/#inicio?open_private_chat=1',
            'tag' => 'pchat-test-' . time(),
            'open_private_chat' => true,
        ];

        $sent = $this->dispatchToSubscriptions($subscriptions, $payload, PrivateChatPushSubscription::class);

        return ['sent' => $sent, 'total' => $subscriptions->count()];
    }

    private function dispatchToSubscriptions($subscriptions, array $payload, string $modelClass = AdminPushSubscription::class): int
    {
        if (app()->runningUnitTests() && ! config('services.webpush.force_in_tests', false)) {
            return $subscriptions->count();
        }

        $keys = $this->getOrCreateVapidKeys();
        if (! $keys) {
            return 0;
        }

        try {
            $subject = trim((string) env('VAPID_SUBJECT', '')) ?: (rtrim((string) config('app.url', 'https://www.carlalorenahv.com'), '/') ?: 'https://www.carlalorenahv.com');
            if (! str_starts_with($subject, 'mailto:') && ! str_starts_with($subject, 'http')) {
                $subject = 'https://www.carlalorenahv.com';
            }

            $webPush = new WebPush([
                'VAPID' => [
                    'subject' => $subject,
                    'publicKey' => $keys['publicKey'],
                    'privateKey' => $keys['privateKey'],
                ],
            ], [], 5);

            $jsonPayload = json_encode($payload, JSON_UNESCAPED_UNICODE);
            $kind = (string) ($payload['kind'] ?? 'generic');
            $ttl = match ($kind) {
                'incoming_call' => 50,
                'music_sync' => 180,
                'game_turn' => 180,
                default => 3600,
            };
            $pushOptions = [
                'TTL' => $ttl,
                'urgency' => 'high',
            ];

            foreach ($subscriptions as $record) {
                $subscription = Subscription::create([
                    'endpoint' => $record->endpoint,
                    'publicKey' => $record->public_key,
                    'authToken' => $record->auth_token,
                    'contentEncoding' => $record->content_encoding ?: 'aes128gcm',
                ]);
                $webPush->queueNotification($subscription, $jsonPayload, $pushOptions);
            }

            $sentCount = 0;
            foreach ($webPush->flush() as $report) {
                $endpoint = $report->getEndpoint();
                $hash = hash('sha256', $endpoint);

                if ($report->isSuccess()) {
                    $sentCount++;
                    $modelClass::query()
                        ->where('endpoint_hash', $hash)
                        ->update(['last_notified_at' => now()]);
                } elseif ($report->isSubscriptionExpired()) {
                    $modelClass::query()
                        ->where('endpoint_hash', $hash)
                        ->delete();
                }
            }

            return $sentCount;
        } catch (\Throwable $e) {
            Log::warning('WebPush dispatch skipped: ' . $e->getMessage());

            return 0;
        }
    }

    private function generateP256Keypair(): ?array
    {
        try {
            return VAPID::createVapidKeys();
        } catch (\Throwable) {
            // Fallback portable en Windows XAMPP / OpenSSL sin variable OPENSSL_CONF por defecto
            $confCandidates = array_filter([
                getenv('OPENSSL_CONF') ?: null,
                'C:\\xampp\\apache\\conf\\openssl.cnf',
                'C:\\xampp\\php\\extras\\openssl\\openssl.cnf',
                '/etc/ssl/openssl.cnf',
            ], fn ($p) => is_string($p) && file_exists($p));

            foreach ($confCandidates as $conf) {
                try {
                    $key = @openssl_pkey_new([
                        'curve_name' => 'prime256v1',
                        'private_key_type' => OPENSSL_KEYTYPE_EC,
                        'config' => $conf,
                    ]);
                    if (! $key) {
                        continue;
                    }
                    $details = openssl_pkey_get_details($key);
                    if (! is_array($details) || empty($details['ec']['x']) || empty($details['ec']['y']) || empty($details['ec']['d'])) {
                        continue;
                    }
                    $b64u = fn (string $bin) => rtrim(strtr(base64_encode($bin), '+/', '-_'), '=');

                    return [
                        'publicKey' => $b64u("\x04" . str_pad($details['ec']['x'], 32, "\0", STR_PAD_LEFT) . str_pad($details['ec']['y'], 32, "\0", STR_PAD_LEFT)),
                        'privateKey' => $b64u(str_pad($details['ec']['d'], 32, "\0", STR_PAD_LEFT)),
                    ];
                } catch (\Throwable) {
                    continue;
                }
            }

            return null;
        }
    }
}
