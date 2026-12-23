<?php

namespace App\Http\Controllers;

use App\Models\PrivateChatCall;
use App\Models\PrivateChatMessage;
use App\Models\PrivateChatRtcSignal;
use App\Services\WebPushNotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class PrivateChatCallController extends Controller
{
    private static ?bool $callsTableExists = null;

    public static function activeCallPayload(string $viewerRole): ?array
    {
        if (self::$callsTableExists !== true) {
            self::$callsTableExists = Schema::hasTable('private_chat_calls');
            if (! self::$callsTableExists) {
                return null;
            }
        }

        // Expirar automáticamente llamadas sin respuesta (> 48s) o sesiones abandonadas (> 6h)
        // Throttle en producción para evitar consultas redundantes en cada polling cada 2s
        $shouldSweep = app()->runningUnitTests() || Cache::add('pchat_call_cleanup_lock', 1, 8);
        if ($shouldSweep) {
            $expiredRinging = PrivateChatCall::query()
                ->where('status', 'ringing')
                ->where('created_at', '<', now()->subSeconds(48))
                ->get();

            foreach ($expiredRinging as $stale) {
                $stale->forceFill([
                    'status' => 'missed',
                    'ended_at' => now(),
                    'end_reason' => 'timeout',
                ])->save();

                self::recordCallHistoryMessage(
                    $stale,
                    $stale->call_type === 'video' ? '📹 Videollamada perdida' : '📞 Llamada perdida'
                );
            }

            PrivateChatCall::query()
                ->where('status', 'accepted')
                ->where('answered_at', '<', now()->subHours(6))
                ->update([
                    'status' => 'ended',
                    'ended_at' => now(),
                    'end_reason' => 'timeout',
                ]);
        }

        $call = PrivateChatCall::query()
            ->whereIn('status', ['ringing', 'accepted'])
            ->orderByDesc('id')
            ->first();

        if (! $call) {
            return null;
        }

        return self::serializeCall($call, $viewerRole);
    }

    public static function serializeCall(PrivateChatCall $call, string $viewerRole): array
    {
        return [
            'call_uuid' => $call->call_uuid,
            'caller_role' => $call->caller_role,
            'caller_name' => $call->caller_name,
            'callee_role' => $call->callee_role,
            'call_type' => $call->call_type,
            'status' => $call->status,
            'session_token' => $call->session_token,
            'is_caller' => $call->caller_role === $viewerRole,
            'is_callee' => $call->callee_role === $viewerRole,
            'duration_seconds' => (int) ($call->duration_seconds ?? 0),
            'answered_at_ms' => $call->answered_at ? $call->answered_at->getTimestampMs() : null,
            'created_at_ms' => $call->created_at ? $call->created_at->getTimestampMs() : null,
            'server_time_ms' => (int) round(microtime(true) * 1000),
        ];
    }

    public function active(Request $request): JsonResponse
    {
        $paired = PrivateChatController::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        return response()->json([
            'success' => true,
            'active_call' => self::activeCallPayload($paired['role']),
            'ice_servers' => PrivateChatTheaterController::iceServersPayload(),
        ]);
    }

    public function start(Request $request): JsonResponse
    {
        $paired = PrivateChatController::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $validated = $request->validate([
            'call_type' => ['required', 'string', 'in:audio,video'],
        ]);

        $myRole = $paired['role'] === 'admin' ? 'admin' : 'guest';
        $peerRole = $myRole === 'admin' ? 'guest' : 'admin';

        // Verificar si ya existe una llamada activa
        $existing = self::activeCallPayload($myRole);
        if ($existing) {
            if ($existing['caller_role'] === $myRole && $existing['status'] === 'ringing') {
                return response()->json([
                    'success' => true,
                    'call' => $existing,
                    'ice_servers' => PrivateChatTheaterController::iceServersPayload(),
                ]);
            }

            return response()->json([
                'success' => false,
                'message' => 'Ya hay una llamada en curso o entrando en este momento.',
                'active_call' => $existing,
                'ice_servers' => PrivateChatTheaterController::iceServersPayload(),
            ], 409);
        }

        PrivateChatRtcSignal::query()
            ->where('created_at', '<', now()->subHours(2))
            ->delete();

        $call = PrivateChatCall::create([
            'call_uuid' => Str::uuid()->toString(),
            'caller_role' => $myRole,
            'caller_name' => $paired['name'],
            'callee_role' => $peerRole,
            'call_type' => $validated['call_type'],
            'status' => 'ringing',
            'session_token' => Str::uuid()->toString(),
        ]);

        try {
            app(WebPushNotificationService::class)->sendPrivateChatCallAlert($call);
        } catch (\Throwable) {
        }

        return response()->json([
            'success' => true,
            'call' => self::serializeCall($call, $myRole),
            'ice_servers' => PrivateChatTheaterController::iceServersPayload(),
        ], 201);
    }

    public function accept(Request $request, string $callUuid): JsonResponse
    {
        $paired = PrivateChatController::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $call = PrivateChatCall::query()->where('call_uuid', $callUuid)->first();
        if (! $call) {
            return response()->json(['success' => false, 'message' => 'Llamada no encontrada.'], 404);
        }

        if (in_array($call->status, ['rejected', 'missed', 'ended'], true)) {
            return response()->json([
                'success' => false,
                'message' => 'La llamada ya finalizó.',
                'call' => self::serializeCall($call, $paired['role']),
            ], 409);
        }

        if ($call->status === 'ringing') {
            if ($call->callee_role !== $paired['role']) {
                return response()->json(['success' => false, 'message' => 'Solo el destinatario puede contestar.'], 403);
            }

            $call->forceFill([
                'status' => 'accepted',
                'answered_at' => now(),
            ])->save();

            PrivateChatRtcSignal::create([
                'session_token' => $call->session_token,
                'sender_role' => $paired['role'],
                'signal_type' => 'ready',
                'payload' => json_encode(['accepted' => true]),
            ]);
        }

        return response()->json([
            'success' => true,
            'call' => self::serializeCall($call->fresh(), $paired['role']),
            'ice_servers' => PrivateChatTheaterController::iceServersPayload(),
        ]);
    }

    public function reject(Request $request, string $callUuid): JsonResponse
    {
        $paired = PrivateChatController::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $call = PrivateChatCall::query()->where('call_uuid', $callUuid)->first();
        if (! $call) {
            return response()->json(['success' => false, 'message' => 'Llamada no encontrada.'], 404);
        }

        if ($call->status === 'ringing') {
            if ($call->callee_role !== $paired['role']) {
                return response()->json(['success' => false, 'message' => 'Solo el destinatario puede rechazar la llamada.'], 403);
            }

            $call->forceFill([
                'status' => 'rejected',
                'ended_at' => now(),
                'end_reason' => 'rejected',
            ])->save();

            PrivateChatRtcSignal::create([
                'session_token' => $call->session_token,
                'sender_role' => $paired['role'],
                'signal_type' => 'hangup',
                'payload' => json_encode(['reason' => 'rejected']),
            ]);

            self::recordCallHistoryMessage(
                $call,
                $call->call_type === 'video' ? '📹 Videollamada rechazada' : '📞 Llamada rechazada'
            );
        } elseif ($call->status === 'accepted' && $call->callee_role === $paired['role']) {
            return $this->end($request, $callUuid);
        }

        return response()->json([
            'success' => true,
            'call' => self::serializeCall($call->fresh(), $paired['role']),
        ]);
    }

    public function cancel(Request $request, string $callUuid): JsonResponse
    {
        $paired = PrivateChatController::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $call = PrivateChatCall::query()->where('call_uuid', $callUuid)->first();
        if (! $call) {
            return response()->json(['success' => false, 'message' => 'Llamada no encontrada.'], 404);
        }

        if ($call->status === 'ringing') {
            if ($call->caller_role !== $paired['role']) {
                return response()->json(['success' => false, 'message' => 'Solo quien llama puede cancelar antes de contestar.'], 403);
            }

            $reason = $request->input('reason') === 'timeout' ? 'timeout' : 'cancelled';
            $call->forceFill([
                'status' => 'missed',
                'ended_at' => now(),
                'end_reason' => $reason,
            ])->save();

            PrivateChatRtcSignal::create([
                'session_token' => $call->session_token,
                'sender_role' => $paired['role'],
                'signal_type' => 'hangup',
                'payload' => json_encode(['reason' => $reason]),
            ]);

            self::recordCallHistoryMessage(
                $call,
                $call->call_type === 'video' ? '📹 Videollamada perdida' : '📞 Llamada perdida'
            );
        } elseif ($call->status === 'accepted' && $call->caller_role === $paired['role']) {
            return $this->end($request, $callUuid);
        }

        return response()->json([
            'success' => true,
            'call' => self::serializeCall($call->fresh(), $paired['role']),
        ]);
    }

    public function end(Request $request, string $callUuid): JsonResponse
    {
        $paired = PrivateChatController::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $call = PrivateChatCall::query()->where('call_uuid', $callUuid)->first();
        if (! $call) {
            return response()->json(['success' => false, 'message' => 'Llamada no encontrada.'], 404);
        }

        if ($call->status === 'ringing') {
            return $call->caller_role === $paired['role']
                ? $this->cancel($request, $callUuid)
                : $this->reject($request, $callUuid);
        }

        if ($call->status === 'accepted') {
            $duration = $call->answered_at
                ? max(0, (int) $call->answered_at->diffInSeconds(now()))
                : 0;

            $call->forceFill([
                'status' => 'ended',
                'ended_at' => now(),
                'duration_seconds' => $duration,
                'end_reason' => 'completed',
            ])->save();

            PrivateChatRtcSignal::create([
                'session_token' => $call->session_token,
                'sender_role' => $paired['role'],
                'signal_type' => 'hangup',
                'payload' => json_encode(['reason' => 'completed', 'duration' => $duration]),
            ]);

            $mins = intdiv($duration, 60);
            $secs = $duration % 60;
            $fmt = sprintf('%02d:%02d', $mins, $secs);
            $prefix = $call->call_type === 'video' ? '📹 Videollamada' : '📞 Llamada de voz';

            self::recordCallHistoryMessage($call, "{$prefix} · {$fmt}");
        }

        return response()->json([
            'success' => true,
            'call' => self::serializeCall($call->fresh(), $paired['role']),
        ]);
    }

    private static function recordCallHistoryMessage(PrivateChatCall $call, string $label): void
    {
        if (! Schema::hasTable('private_chat_messages')) {
            return;
        }

        PrivateChatMessage::create([
            'sender_role' => $call->caller_role,
            'sender_name' => $call->caller_name,
            'message_type' => 'call',
            'body' => $label,
            'reactions' => [],
        ]);
    }

    private function unpairedResponse(): JsonResponse
    {
        return response()->json([
            'success' => false,
            'unpaired' => true,
            'message' => 'Debes ingresar la contraseña de emparejamiento para acceder a las llamadas.',
        ], 401);
    }
}
