<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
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

    public function test_youtube_url_variants_and_millisecond_clock_anchor_accuracy(): void
    {
        $urls = [
            'https://www.youtube.com/watch?app=desktop&v=dQw4w9WgXcQ&t=12s',
            'https://m.youtube.com/watch?si=abc123&v=dQw4w9WgXcQ',
            'https://music.youtube.com/watch?v=dQw4w9WgXcQ&feature=share',
            'https://www.youtube.com/shorts/dQw4w9WgXcQ?feature=share',
            'https://www.youtube.com/live/dQw4w9WgXcQ?si=xyz',
            'https://youtu.be/dQw4w9WgXcQ?si=mobile',
            'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0',
        ];
        foreach ($urls as $u) {
            $this->assertSame('dQw4w9WgXcQ', \App\Http\Controllers\PrivateChatTheaterController::extractYoutubeId($u), $u);
        }

        $state = \App\Models\PrivateChatTheaterState::singleton();
        $anchorMs = 1_700_000_000_000;
        $state->forceFill([
            'mode' => 'watch_party',
            'media_kind' => 'youtube',
            'media_url' => 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
            'is_playing' => true,
            'playback_position' => 10.0,
            'playback_rate' => 1.5,
            'state_updated_ms' => $anchorMs,
            'version' => 7,
        ])->save();

        // 2,500 ms después a 1.5x => 10.0 + 2.5 * 1.5 = 13.75 s exactos
        $this->assertEqualsWithDelta(13.75, $state->currentEstimatedPosition($anchorMs + 2500), 0.001);
        // En pausa permanece fijo sin avanzar
        $state->is_playing = false;
        $this->assertSame(10.0, $state->currentEstimatedPosition($anchorMs + 9999));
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

    public function test_bidirectional_live_voice_room_runs_simultaneously_with_watch_party(): void
    {
        $this->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'admin',
        ])->assertOk();

        // Iniciar Cine Sincronizado primero
        $this->postJson('/private-chat/theater/watch-party', [
            'url' => 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
            'title' => 'Karaoke Juntos',
        ])->assertOk();

        // Admin inicia sala de voz en vivo al mismo tiempo
        $joinAdmin = $this->postJson('/private-chat/voice/join', ['muted' => false])
            ->assertOk()
            ->assertJsonPath('voice.status', 'active')
            ->assertJsonPath('voice.host_role', 'admin')
            ->assertJsonPath('voice.admin_joined', true)
            ->assertJsonPath('voice.guest_joined', false);

        $voiceToken = $joinAdmin->json('voice.session_token');
        $this->assertNotEmpty($voiceToken);

        // El Watch Party sigue activo en paralelo y devuelve ice_servers actualizados
        $this->getJson('/private-chat/messages')
            ->assertOk()
            ->assertJsonPath('theater.mode', 'watch_party')
            ->assertJsonPath('voice.status', 'active')
            ->assertJsonPath('voice.session_token', $voiceToken)
            ->assertJsonStructure(['ice_servers']);

        // Admin silencia su mic
        $this->postJson('/private-chat/voice/state', ['muted' => true])
            ->assertOk()
            ->assertJsonPath('voice.admin_muted', true);

        // Invitado entra a la misma sala de voz y envía señal 'ready'
        $this->withSession([])->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'guest',
        ])->assertOk();

        $this->postJson('/private-chat/voice/join', ['muted' => false])
            ->assertOk()
            ->assertJsonPath('voice.session_token', $voiceToken)
            ->assertJsonPath('voice.admin_joined', true)
            ->assertJsonPath('voice.guest_joined', true)
            ->assertJsonPath('voice.admin_muted', true)
            ->assertJsonPath('latest_signal_id', 0);

        $readySig = $this->postJson('/private-chat/rtc/signal', [
            'session_token' => $voiceToken,
            'signal_type' => 'ready',
        ])->assertStatus(201);
        $readyId = $readySig->json('signal_id');

        // Invitado sale y vuelve a re-unirse: latest_signal_id evita repetir señales viejas
        $this->postJson('/private-chat/voice/leave')
            ->assertOk()
            ->assertJsonPath('voice.status', 'active')
            ->assertJsonPath('voice.guest_joined', false);

        $this->postJson('/private-chat/voice/join', ['muted' => false])
            ->assertOk()
            ->assertJsonPath('latest_signal_id', $readyId);

        // Invitado sale finalmente, luego Admin sale => sala vuelve a idle automáticamente
        $this->postJson('/private-chat/voice/leave')
            ->assertOk()
            ->assertJsonPath('voice.status', 'active')
            ->assertJsonPath('voice.guest_joined', false);

        $this->withSession([])->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'admin',
        ])->assertOk();

        $this->postJson('/private-chat/voice/leave')
            ->assertOk()
            ->assertJsonPath('voice.status', 'idle')
            ->assertJsonPath('voice.session_token', null);

        // Verificar que la vista principal renderiza los nuevos controles de diagnóstico TURN y altavoz
        $adminUser = User::factory()->create(['is_admin' => true]);
        $this->actingAs($adminUser)
            ->get('/')
            ->assertOk()
            ->assertSee('id="pchat-vcall-net-pill"', false)
            ->assertSee('id="pchat-vcall-speaker-btn"', false);
    }

    public function test_youtube_song_search_supports_keyless_html_and_optional_admin_api_key(): void
    {
        // Sin emparejar no puede buscar
        $this->getJson('/private-chat/theater/youtube-search?q=reik')->assertStatus(401);

        // Admin empareja
        $this->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'admin',
        ])->assertOk();

        // 1) Modo automático sin API Key usando ytInitialData HTML de YouTube
        $fakeYtJson = json_encode([
            'contents' => [
                'twoColumnSearchResultsRenderer' => [
                    'primaryContents' => [
                        'sectionListRenderer' => [
                            'contents' => [
                                [
                                    'itemSectionRenderer' => [
                                        'contents' => [
                                            [
                                                'videoRenderer' => [
                                                    'videoId' => 'dQw4w9WgXcQ',
                                                    'title' => ['runs' => [['text' => 'Canción de Prueba Karaoke']]],
                                                    'ownerText' => ['runs' => [['text' => 'Canal Karaoke']]],
                                                    'lengthText' => ['simpleText' => '3:33'],
                                                ],
                                            ],
                                        ],
                                    ],
                                ],
                            ],
                        ],
                    ],
                ],
            ],
        ]);

        Http::fake([
            'https://www.youtube.com/results*' => Http::response("<html><script>var ytInitialData = {$fakeYtJson};</script></html>", 200),
        ]);

        $this->getJson('/private-chat/theater/youtube-search?q=karaoke%20prueba')
            ->assertOk()
            ->assertJsonPath('source', 'youtube_web')
            ->assertJsonPath('results.0.video_id', 'dQw4w9WgXcQ')
            ->assertJsonPath('results.0.title', 'Canción de Prueba Karaoke')
            ->assertJsonPath('results.0.channel', 'Canal Karaoke')
            ->assertJsonPath('results.0.duration', '3:33');

        // 2) Admin guarda YouTube API Key opcional -> la búsqueda la usa prioritariamente
        $adminUser = User::factory()->create(['is_admin' => true]);
        $this->actingAs($adminUser)
            ->putJson('/admin/settings', ['youtube_api_key' => 'AIzaSyFakeKeyForTest123'])
            ->assertOk();

        $this->actingAs($adminUser)
            ->getJson('/admin/settings')
            ->assertOk()
            ->assertJsonPath('youtube_api_key_configured', true);

        Http::fake([
            'https://www.googleapis.com/youtube/v3/search*' => Http::response([
                'items' => [
                    [
                        'id' => ['videoId' => 'AbCdEf12345'],
                        'snippet' => [
                            'title' => 'Reik - Yo Quisiera (Oficial)',
                            'channelTitle' => 'ReikVEVO',
                            'thumbnails' => ['medium' => ['url' => 'https://i.ytimg.com/vi/AbCdEf12345/mqdefault.jpg']],
                        ],
                    ],
                ],
            ], 200),
        ]);

        $this->getJson('/private-chat/theater/youtube-search?q=reik%20yo%20quisiera')
            ->assertOk()
            ->assertJsonPath('source', 'youtube_api')
            ->assertJsonPath('results.0.video_id', 'AbCdEf12345')
            ->assertJsonPath('results.0.title', 'Reik - Yo Quisiera (Oficial)');
    }

    public function test_shared_watch_party_queue_add_advance_and_remove(): void
    {
        $this->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'admin',
        ])->assertOk();

        $add1 = $this->postJson('/private-chat/theater/queue', [
            'url' => 'https://youtu.be/dQw4w9WgXcQ',
            'title' => 'Cancion Uno',
        ])->assertOk()
            ->assertJsonCount(1, 'theater.queue')
            ->assertJsonPath('theater.queue.0.title', 'Cancion Uno');

        $add2 = $this->postJson('/private-chat/theater/queue', [
            'url' => 'https://youtu.be/AbCdEf12345',
            'title' => 'Cancion Dos',
        ])->assertOk()
            ->assertJsonCount(2, 'theater.queue');
        $secondId = $add2->json('theater.queue.1.id');

        // Quitar el segundo elemento
        $this->deleteJson("/private-chat/theater/queue/{$secondId}")
            ->assertOk()
            ->assertJsonCount(1, 'theater.queue');

        // Avanzar cola -> reproduce Cancion Uno en watch_party y deja cola vacía
        $this->postJson('/private-chat/theater/queue/advance')
            ->assertOk()
            ->assertJsonPath('advanced', true)
            ->assertJsonPath('theater.mode', 'watch_party')
            ->assertJsonPath('theater.youtube_id', 'dQw4w9WgXcQ')
            ->assertJsonPath('theater.media_title', 'Cancion Uno')
            ->assertJsonCount(0, 'theater.queue');
    }
}
