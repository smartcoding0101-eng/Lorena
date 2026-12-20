<?php

namespace App\Http\Controllers;

use App\Models\AdminPushSubscription;
use App\Services\WebPushNotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminPushController extends Controller
{
    public function config(Request $request, WebPushNotificationService $pushService): JsonResponse
    {
        $publicKey = $pushService->getPublicKey();

        return response()->json([
            'success' => true,
            'enabled' => $publicKey !== null,
            'public_key' => $publicKey,
            'subscribed_count' => AdminPushSubscription::query()->count(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'endpoint' => ['required', 'url', 'max:2000'],
            'keys.p256dh' => ['required', 'string', 'max:255'],
            'keys.auth' => ['required', 'string', 'max:255'],
            'contentEncoding' => ['nullable', 'string', 'max:32'],
        ]);

        $endpoint = trim($validated['endpoint']);
        if (! str_starts_with($endpoint, 'https://')) {
            return response()->json([
                'success' => false,
                'message' => 'El endpoint Push debe usar HTTPS.',
            ], 422);
        }

        $hash = hash('sha256', $endpoint);

        AdminPushSubscription::query()->updateOrCreate(
            ['endpoint_hash' => $hash],
            [
                'user_id' => $request->user()?->id,
                'endpoint' => $endpoint,
                'public_key' => $validated['keys']['p256dh'],
                'auth_token' => $validated['keys']['auth'],
                'content_encoding' => $validated['contentEncoding'] ?? 'aes128gcm',
                'user_agent' => mb_substr((string) $request->userAgent(), 0, 250),
            ]
        );

        return response()->json([
            'success' => true,
            'message' => 'Dispositivo registrado para notificaciones Push en segundo plano.',
            'subscribed_count' => AdminPushSubscription::query()->count(),
        ]);
    }

    public function destroy(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'endpoint' => ['required', 'string', 'max:2000'],
        ]);

        AdminPushSubscription::query()
            ->where('endpoint_hash', hash('sha256', trim($validated['endpoint'])))
            ->delete();

        return response()->json([
            'success' => true,
            'subscribed_count' => AdminPushSubscription::query()->count(),
        ]);
    }

    public function sendTest(WebPushNotificationService $pushService): JsonResponse
    {
        $result = $pushService->sendTestAlert();

        return response()->json([
            'success' => true,
            'sent' => $result['sent'],
            'total' => $result['total'],
            'message' => $result['total'] > 0
                ? 'Notificación Push de prueba enviada a tus dispositivos suscritos.'
                : 'Alerta sonora local verificada (aún no hay dispositivos suscritos para segundo plano).',
        ]);
    }
}
