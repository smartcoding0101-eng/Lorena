<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PrivateChatTheaterTest extends TestCase
{
    use RefreshDatabase;

    public function test_unpaired_user_cannot_access_theater_or_rtc_endpoints(): void
    {
        $this->getJson('/private-chat/theater/state')->assertStatus(401);
        $this->postJson('/private-chat/theater/watch-party', ['url' => 'https://youtu.be/dQw4w9WgXcQ'])->assertStatus(401);
        $this->postJson('/private-chat/theater/screen-share')->assertStatus(401);
        $this->postJson('/private-chat/rtc/signal', ['session_token' => 'abc', 'signal_type' => 'offer'])->assertStatus(401);
    }

    public function test_paired_participants_can_start_sync_watch_party_and_stop_theater(): void
    {
        $this->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'admin',
        ])->assertOk();

        // Rechazar URL insegura javascript:
        $this->postJson('/private-chat/theater/watch-party', [
            'url' => 'javascript:alert(1)',
        ])->assertStatus(422);

        // Iniciar Watch Party con enlace YouTube
        $startRes = $this->postJson('/private-chat/theater/watch-party', [
            'url' => 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
            'title' => 'Noche de Película',
        ])->assertOk()
            ->assertJsonPath('theater.mode', 'watch_party')
            ->assertJsonPath('theater.media_kind', 'youtube')
            ->assertJsonPath('theater.youtube_id', 'dQw4w9WgXcQ')
            ->assertJsonPath('theater.media_title', 'Noche de Película');

        // Sincronizar Play / Pause / Seek
        $this->postJson('/private-chat/theater/sync', [
            'is_playing' => false,
            'playback_position' => 142.5,
            'playback_rate' => 1.25,
        ])->assertOk()
            ->assertJsonPath('theater.is_playing', false)
            ->assertJsonPath('theater.playback_position', 142.5)
            ->assertJsonPath('theater.playback_rate', 1.25);

        // Al finalizar el video vuelve a 0:00 en pausa sin seguir sumando segundos infinitos
        $this->postJson('/private-chat/theater/sync', [
            'is_playing' => false,
            'playback_position' => 0,
            'playback_rate' => 1.0,
        ])->assertOk()
            ->assertJsonPath('theater.is_playing', false)
            ->assertJsonPath('theater.playback_position', 0);

        $this->getJson('/private-chat/theater/state')
            ->assertOk()
            ->assertJsonPath('theater.is_playing', false)
            ->assertJsonPath('theater.playback_position', 0);

        // Se refleja automáticamente en el poll de mensajes del chat
        $this->getJson('/private-chat/messages')
            ->assertOk()
            ->assertJsonPath('theater.mode', 'watch_party')
            ->assertJsonPath('theater.youtube_id', 'dQw4w9WgXcQ');

        // Detener para ambos
        $this->postJson('/private-chat/theater/stop')
            ->assertOk()
            ->assertJsonPath('theater.mode', 'idle');
    }

    public function test_screen_share_webrtc_signaling_isolates_sender_and_supports_turn_config(): void
    {
        $adminUser = User::factory()->create(['is_admin' => true]);
        $this->actingAs($adminUser)
            ->putJson('/admin/settings', [
                'webrtc_turn_urls' => 'turn:relay.example.com:3478',
                'webrtc_turn_username' => 'carla-turn',
                'webrtc_turn_credential' => 'secreto-turn',
            ])->assertOk();

        // Admin inicia sesión de compartir pantalla
        $this->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'admin',
        ])->assertOk();

        $shareRes = $this->postJson('/private-chat/theater/screen-share', [
            'title' => 'Película en vivo',
        ])->assertOk()
            ->assertJsonPath('theater.mode', 'screen_share')
            ->assertJsonPath('ice_servers.1.urls.0', 'turn:relay.example.com:3478');

        $token = $shareRes->json('theater.rtc_session_token');
        $this->assertNotEmpty($token);

        // Admin envía Offer SDP
        $this->postJson('/private-chat/rtc/signal', [
            'session_token' => $token,
            'signal_type' => 'offer',
            'payload' => json_encode(['type' => 'offer', 'sdp' => 'v=0...']),
        ])->assertStatus(201);

        // Admin NO recibe su propio Offer al hacer poll
        $this->getJson("/private-chat/rtc/poll?session_token={$token}&after_id=0")
            ->assertOk()
            ->assertJsonCount(0, 'signals');

        // Invitado empareja y SÍ recibe el Offer del Admin
        $this->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'guest',
        ])->assertOk();

        $this->getJson("/private-chat/rtc/poll?session_token={$token}&after_id=0")
            ->assertOk()
            ->assertJsonCount(1, 'signals')
            ->assertJsonPath('signals.0.signal_type', 'offer');

        // Invitado envía Answer SDP y detiene sala
        $this->postJson('/private-chat/rtc/signal', [
            'session_token' => $token,
            'signal_type' => 'answer',
            'payload' => json_encode(['type' => 'answer', 'sdp' => 'v=0...']),
        ])->assertStatus(201);

        $this->postJson('/private-chat/theater/stop')
            ->assertOk()
            ->assertJsonPath('theater.mode', 'idle');
    }
}
