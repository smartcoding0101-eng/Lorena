<?php

namespace App\Services;

use App\Models\AdminPushSubscription;
use App\Models\GardenSetting;
use App\Models\GardenStatus;
use App\Models\GardenStatusComment;
use Illuminate\Support\Facades\Log;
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

    private function dispatchToSubscriptions($subscriptions, array $payload): int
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

            foreach ($subscriptions as $record) {
                $subscription = Subscription::create([
                    'endpoint' => $record->endpoint,
                    'publicKey' => $record->public_key,
                    'authToken' => $record->auth_token,
                    'contentEncoding' => $record->content_encoding ?: 'aes128gcm',
                ]);
                $webPush->queueNotification($subscription, $jsonPayload);
            }

            $sentCount = 0;
            foreach ($webPush->flush() as $report) {
                $endpoint = $report->getEndpoint();
                $hash = hash('sha256', $endpoint);

                if ($report->isSuccess()) {
                    $sentCount++;
                    AdminPushSubscription::query()
                        ->where('endpoint_hash', $hash)
                        ->update(['last_notified_at' => now()]);
                } elseif ($report->isSubscriptionExpired()) {
                    AdminPushSubscription::query()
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
