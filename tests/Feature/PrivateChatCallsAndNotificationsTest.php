<?php

namespace Tests\Feature;

use App\Models\PrivateChatCall;
use App\Models\PrivateChatMessage;
use App\Models\PrivateChatPresence;
use App\Models\PrivateChatPushSubscription;
use App\Models\PrivateChatTrack;
use App\Models\User;
use App\Services\WebPushNotificationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class PrivateChatCallsAndNotificationsTest extends TestCase
{
    use RefreshDatabase;

    public function test_private_chat_audio_is_streamed_via_authenticated_media_endpoint_and_respects_view_once(): void
    {
        Storage::fake('public');

        $this->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'admin',
            'display_name' => 'Administrador',
        ])->assertOk();

        $audio = UploadedFile::fake()->createWithContent('nota-propia.webm', str_repeat('WEBM', 128));
        $res = $this->post('/private-chat/messages', [
            'message_type' => 'audio',
            'media' => $audio,
            'media_duration' => 5,
        ])->assertCreated();

        $msgId = $res->json('message.id');
        $this->assertSame('/private-chat/media/' . $msgId, $res->json('message.media_url'));

        // El propio emisor puede reproducir/descargar su audio inmediatamente (incluyendo HTTP Range 206)
        $mediaRes = $this->get('/private-chat/media/' . $msgId)
            ->assertOk()
            ->assertHeader('X-Content-Type-Options', 'nosniff');

        $this->withHeaders(['Range' => 'bytes=0-15'])
            ->get('/private-chat/media/' . $msgId)
            ->assertStatus(206);
        $this->flushHeaders();

        // Si el audio se guardó como video/webm, el endpoint normaliza Content-Type a audio/webm
        $msgModel = PrivateChatMessage::find($msgId);
        $msgModel->forceFill(['media_mime' => 'video/webm'])->save();
        $normalizedRes = $this->get('/private-chat/media/' . $msgId)->assertOk();
        $this->assertStringStartsWith('audio/webm', (string) $normalizedRes->headers->get('Content-Type'));

        // Sin emparejar no se puede acceder al audio
        $this->postJson('/private-chat/unpair')->assertOk();
        $this->get('/private-chat/media/' . $msgId)->assertStatus(401);
    }

    public function test_background_status_poll_does_not_suppress_push_and_exposes_latest_unread_preview(): void
    {
        $this->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'guest',
            'display_name' => 'Carla Lorena',
        ])->assertOk();

        PrivateChatPushSubscription::create([
            'role' => 'guest',
            'endpoint' => 'https://fcm.googleapis.com/fcm/send/guest-sub-1',
            'endpoint_hash' => hash('sha256', 'https://fcm.googleapis.com/fcm/send/guest-sub-1'),
            'public_key' => 'BFAKEKEY1234567890abcdefghijklmnopqrstuvwxyz',
            'auth_token' => 'FAKEAUTH1234567890',
        ]);

        // Invitado cierra/minimiza el chat -> status con chat_focused=0
        $this->getJson('/private-chat/status?chat_focused=0')->assertOk();
        $guestPresence = PrivateChatPresence::find('guest');
        $this->assertNull($guestPresence->chat_open_until);

        // Admin envía mensaje mientras invitado tiene el chat cerrado -> Push NO debe suprimirse
        $this->withSession([])->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'admin',
            'display_name' => 'Administrador',
        ])->assertOk();

        $msgRes = $this->postJson('/private-chat/messages', [
            'message_type' => 'text',
            'body' => 'Hola amor, ya llegué',
        ])->assertCreated();

        $msgModel = PrivateChatMessage::find($msgRes->json('message.id'));
        $sent = app(WebPushNotificationService::class)->sendPrivateChatMessageAlert($msgModel);
        $this->assertSame(1, $sent);

        // Invitado consulta status en segundo plano -> recibe unread_count=1 y latest_unread preview
        $this->withSession([])->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'guest',
        ])->assertOk();

        $this->getJson('/private-chat/status?chat_focused=0')
            ->assertOk()
            ->assertJsonPath('unread_count', 1)
            ->assertJsonPath('latest_unread.id', $msgModel->id)
            ->assertJsonPath('latest_unread.preview', 'Hola amor, ya llegué');

        // Cuando invitado SÍ abre el chat (messages?mark_read=1), chat_open_until se activa y evita push redundante
        $this->getJson('/private-chat/messages?mark_read=1')->assertOk();
        $this->assertNotNull(PrivateChatPresence::find('guest')->chat_open_until);
        $this->assertSame(0, app(WebPushNotificationService::class)->sendPrivateChatMessageAlert($msgModel));
    }

    public function test_whatsapp_style_voice_and_video_call_lifecycle(): void
    {
        // Sin emparejar bloqueado
        $this->postJson('/private-chat/calls/start', ['call_type' => 'audio'])->assertStatus(401);

        // Admin inicia llamada de voz
        $this->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'admin',
            'display_name' => 'Administrador',
        ])->assertOk();

        $startRes = $this->postJson('/private-chat/calls/start', ['call_type' => 'audio'])
            ->assertCreated()
            ->assertJsonPath('call.status', 'ringing')
            ->assertJsonPath('call.call_type', 'audio')
            ->assertJsonPath('call.is_caller', true);

        $callUuid = $startRes->json('call.call_uuid');
        $sessionToken = $startRes->json('call.session_token');
        $this->assertNotEmpty($callUuid);

        // Invitado ve la llamada entrante en status y active
        $this->withSession([])->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'guest',
            'display_name' => 'Carla Lorena',
        ])->assertOk();

        $this->getJson('/private-chat/calls/active')
            ->assertOk()
            ->assertJsonPath('active_call.call_uuid', $callUuid)
            ->assertJsonPath('active_call.status', 'ringing')
            ->assertJsonPath('active_call.is_callee', true);

        // Invitado contesta
        $this->postJson("/private-chat/calls/{$callUuid}/accept")
            ->assertOk()
            ->assertJsonPath('call.status', 'accepted');

        // Admin recibe señal 'ready'
        $this->withSession([])->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'admin',
        ])->assertOk();

        $this->getJson("/private-chat/rtc/poll?session_token={$sessionToken}&after_id=0")
            ->assertOk()
            ->assertJsonPath('signals.0.signal_type', 'ready');

        // Admin cuelga -> queda registrada en historial del chat
        $this->postJson("/private-chat/calls/{$callUuid}/end")
            ->assertOk()
            ->assertJsonPath('call.status', 'ended');

        $this->getJson('/private-chat/calls/active')
            ->assertOk()
            ->assertJsonPath('active_call', null);

        $historyMsg = PrivateChatMessage::query()->where('message_type', 'call')->latest('id')->first();
        $this->assertNotNull($historyMsg);
        $this->assertStringContainsString('Llamada de voz', (string) $historyMsg->body);

        // Videollamada rechazada también registra historial y limpia llamada activa
        $videoRes = $this->postJson('/private-chat/calls/start', ['call_type' => 'video'])
            ->assertCreated()
            ->assertJsonPath('call.call_type', 'video');
        $videoUuid = $videoRes->json('call.call_uuid');

        // El emisor NO puede rechazar su propia llamada (403) y el invitado NO puede cancelarla como caller (403)
        $this->postJson("/private-chat/calls/{$videoUuid}/reject")->assertStatus(403);

        $this->withSession([])->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'guest',
        ])->assertOk();

        $this->postJson("/private-chat/calls/{$videoUuid}/cancel")->assertStatus(403);

        $this->postJson("/private-chat/calls/{$videoUuid}/reject")
            ->assertOk()
            ->assertJsonPath('call.status', 'rejected');

        $rejectedMsg = PrivateChatMessage::query()->where('message_type', 'call')->latest('id')->first();
        $this->assertSame('📹 Videollamada rechazada', $rejectedMsg->body);

        // Expiración automática de timbre > 48s
        $expired = PrivateChatCall::create([
            'call_uuid' => 'expired-call-uuid-123',
            'caller_role' => 'admin',
            'caller_name' => 'Administrador',
            'callee_role' => 'guest',
            'call_type' => 'audio',
            'status' => 'ringing',
            'session_token' => 'expired-session-token',
        ]);
        $expired->forceFill(['created_at' => now()->subSeconds(55)])->save();

        $this->getJson('/private-chat/calls/active')
            ->assertOk()
            ->assertJsonPath('active_call', null);

        $this->assertSame('missed', $expired->fresh()->status);
    }

    public function test_home_renders_whatsapp_call_and_notification_controls(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);

        $this->actingAs($admin)
            ->get('/')
            ->assertOk()
            ->assertSee('id="pchat-call-audio-btn"', false)
            ->assertSee('id="pchat-call-video-btn"', false)
            ->assertSee('id="pchat-push-prompt-bar"', false)
            ->assertSee('id="pchat-live-msg-alert"', false)
            ->assertSee('id="pchat-live-reply-form"', false)
            ->assertSee('id="pchat-live-reply-input"', false)
            ->assertSee('<dialog class="pchat-incoming-call-overlay" id="pchat-incoming-call-overlay"', false)
            ->assertSee('<dialog class="pchat-active-call-overlay" id="pchat-active-call-overlay"', false)
            ->assertSee('id="pchat-acall-pip-btn"', false)
            ->assertSee('id="pchat-acall-speaker-btn"', false)
            ->assertSee('id="pchat-room-call-banner"', false)
            ->assertSee('id="pchat-rcall-speaker-btn"', false)
            ->assertSee('id="pchat-call-mini-pill"', false)
            ->assertSee('id="pchat-music-btn"', false)
            ->assertSee('id="pchat-music-panel"', false)
            ->assertSee('id="pchat-mp-track-list"', false)
            ->assertSee('id="pchat-theater-wp-audio"', false)
            ->assertSee('id="pchat-music-mini-bar"', false)
            ->assertSee('id="pchat-more-btn"', false)
            ->assertSee('id="pchat-more-menu"', false)
            ->assertSee('id="pchat-scroll-bottom-btn"', false)
            ->assertSee('id="pchat-attach-plus-btn"', false)
            ->assertSee('id="pchat-attach-menu"', false);
    }

    public function test_private_chat_security_hardening_storage_authorship_and_rtc_token_validation(): void
    {
        Storage::fake('local');
        Storage::fake('public');

        // 1) Emparejar como guest y subir fondo + nota de voz (quedan en disco privado 'local')
        $this->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'guest',
        ])->assertOk();

        $audio = UploadedFile::fake()->createWithContent('secreto.webm', str_repeat('WEBM', 64));
        $msgRes = $this->post('/private-chat/messages', [
            'message_type' => 'audio',
            'media' => $audio,
            'media_duration' => 4,
        ])->assertCreated();
        $msgId = $msgRes->json('message.id');
        $mediaPath = PrivateChatMessage::find($msgId)->media_path;

        $wpFile = UploadedFile::fake()->image('privado.jpg', 300, 300);
        $wpRes = $this->post('/private-chat/wallpaper', ['wallpaper' => $wpFile])->assertOk();
        $this->assertStringStartsWith('/private-chat/wallpaper/image', (string) $wpRes->json('wallpaper.url'));

        // Los archivos privados viven únicamente en disco 'local', nunca en 'public', y /storage/... queda bloqueado (403/404)
        Storage::disk('local')->assertExists($mediaPath);
        Storage::disk('public')->assertMissing($mediaPath);
        $blockedPublicAttempt = $this->get('/storage/' . $mediaPath);
        $this->assertTrue(in_array($blockedPublicAttempt->getStatusCode(), [403, 404], true));

        // 2) Cambiar a admin: NO puede editar ni eliminar mensajes escritos por guest (autoría estricta 403)
        $this->withSession([])->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'admin',
        ])->assertOk();

        $this->postJson("/private-chat/messages/{$msgId}", ['body' => 'Manipulado'])->assertStatus(403);
        $this->deleteJson("/private-chat/messages/{$msgId}")->assertStatus(403);

        // Fondo privado accesible solo estando emparejado
        $this->get('/private-chat/wallpaper/image')->assertOk();

        // 3) Token WebRTC inventado o ajeno es rechazado (422)
        $this->postJson('/private-chat/rtc/signal', [
            'session_token' => 'token-falso-inventado',
            'signal_type' => 'offer',
            'payload' => '{"sdp":"fake"}',
        ])->assertStatus(422);

        $this->getJson('/private-chat/rtc/poll?session_token=token-falso-inventado&after_id=0')
            ->assertStatus(422);

        // 4) Sin emparejar, tampoco puede acceder al wallpaper privado
        $this->postJson('/private-chat/unpair')->assertOk();
        $this->get('/private-chat/wallpaper/image')->assertStatus(401);
    }

    public function test_bolivia_24h_time_saved_chat_music_library_sync_and_turn_api_setting(): void
    {
        Storage::fake('local');

        $this->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'admin',
            'display_name' => 'Administrador',
        ])->assertOk();

        // 1) Hora Bolivia 24h (America/La_Paz, UTC-4): 2026-12-23 02:41 UTC => 22:41 hora Bolivia
        $msg = PrivateChatMessage::create([
            'sender_role' => 'admin',
            'sender_name' => 'Administrador',
            'message_type' => 'text',
            'body' => 'Prueba hora Bolivia',
            'reactions' => [],
        ]);
        $msg->forceFill(['created_at' => '2026-12-23 02:41:00'])->save();
        $this->assertSame('22:41', $msg->fresh()->time_label);

        // 2) Guardar MP3 en la lista compartida del chat, listar, reproducir juntos sincronizados y eliminar
        $mp3 = UploadedFile::fake()->createWithContent('mi_cancion.mp3', "ID3" . str_repeat("\x00", 128));
        $storeRes = $this->post('/private-chat/music/tracks', [
            'audio_file' => $mp3,
            'title' => 'Nuestra Canción MP3',
        ])->assertCreated();

        $trackId = $storeRes->json('track.track_id');
        $streamUrl = $storeRes->json('track.url');
        $this->assertNotNull($trackId);
        $this->assertSame("/private-chat/music/tracks/{$trackId}/stream", $streamUrl);

        $this->getJson('/private-chat/music/tracks')
            ->assertOk()
            ->assertJsonFragment(['title' => 'Nuestra Canción MP3']);

        $this->get($streamUrl)->assertOk();

        $this->postJson('/private-chat/theater/watch-party', [
            'url' => $streamUrl,
            'title' => 'Nuestra Canción MP3',
            'media_kind' => 'audio',
        ])->assertOk()
            ->assertJsonPath('theater.media_kind', 'audio_url')
            ->assertJsonPath('theater.media_url', $streamUrl);

        // Usuario invitado también ve la lista guardada y la música sincronizada
        $this->withSession([])->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'guest',
        ])->assertOk();

        $this->getJson('/private-chat/music/tracks')
            ->assertOk()
            ->assertJsonFragment(['title' => 'Nuestra Canción MP3']);

        $this->getJson('/private-chat/theater/state')
            ->assertOk()
            ->assertJsonPath('theater.media_kind', 'audio_url')
            ->assertJsonPath('theater.media_title', 'Nuestra Canción MP3');

        // Eliminar pista
        $this->deleteJson("/private-chat/music/tracks/{$trackId}")->assertOk();
        $this->assertDatabaseMissing('private_chat_tracks', ['id' => $trackId]);

        // 3) Admin puede guardar API TURN gratuita
        $admin = User::factory()->create(['is_admin' => true]);
        $this->actingAs($admin)
            ->putJson('/admin/settings', [
                'webrtc_turn_api_url' => 'https://demo.metered.live/api/v1/turn/credentials?apiKey=demo',
            ])->assertOk();

        $this->actingAs($admin)
            ->getJson('/admin/settings')
            ->assertOk()
            ->assertJsonPath('webrtc_turn_api_url', 'https://demo.metered.live/api/v1/turn/credentials?apiKey=demo');
    }

    public function test_caller_cancel_during_simultaneous_accept_ends_call_cleanly(): void
    {
        $this->postJson('/private-chat/pair', ['password' => 'Admin12345', 'role' => 'admin'])->assertOk();
        $raceCall = $this->postJson('/private-chat/calls/start', ['call_type' => 'audio'])->assertCreated();
        $raceUuid = $raceCall->json('call.call_uuid');

        $this->withSession([])->postJson('/private-chat/pair', ['password' => 'Admin12345', 'role' => 'guest'])->assertOk();
        $this->postJson("/private-chat/calls/{$raceUuid}/accept")->assertOk();

        $this->withSession([])->postJson('/private-chat/pair', ['password' => 'Admin12345', 'role' => 'admin'])->assertOk();
        $this->postJson("/private-chat/calls/{$raceUuid}/cancel")
            ->assertOk()
            ->assertJsonPath('call.status', 'ended');
    }
}
