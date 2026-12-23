<?php

namespace Tests\Feature;

use App\Models\GardenStatus;
use App\Models\PrivateChatMessage;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class PrivateChatAndStatusMediaTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_and_admin_can_post_audio_status_with_open_source_stickers(): void
    {
        Storage::fake('public');

        $audio = UploadedFile::fake()->create('saludo.mp3', 120, 'audio/mpeg');
        $overlays = json_encode([
            [
                'url' => 'https://fonts.gstatic.com/s/e/notoemoji/latest/1f496/512.webp',
                'alt' => 'Corazón',
                'x' => 75,
                'y' => 25,
                'scale' => 1.2,
            ],
            [
                'url' => 'https://evil-tracker.example.com/pixel.png',
                'alt' => 'Malicioso',
                'x' => 10,
                'y' => 10,
                'scale' => 1,
            ],
        ]);

        $res = $this->postJson('/garden-statuses', [
            'author_name' => 'Carla',
            'audio' => $audio,
            'audio_duration' => 14,
            'sticker_overlays' => $overlays,
            'caption' => 'Audio bonito para el jardín',
        ]);

        $res->assertStatus(201)
            ->assertJsonPath('success', true)
            ->assertJsonPath('statuses.0.media_type', 'audio')
            ->assertJsonPath('statuses.0.audio_duration', 14);

        $status = GardenStatus::first();
        $this->assertNotNull($status);
        $this->assertCount(1, $status->sticker_overlays);
        $this->assertSame(
            'https://fonts.gstatic.com/s/e/notoemoji/latest/1f496/512.webp',
            $status->sticker_overlays[0]['url']
        );
        Storage::disk('public')->assertExists($status->image_path);
    }

    public function test_status_comments_support_voice_audio_and_open_source_stickers(): void
    {
        Storage::fake('public');

        $status = GardenStatus::create([
            'author_name' => 'Carla Lorena',
            'is_guest' => false,
            'media_type' => 'image',
            'image_path' => 'images/carla-hero.jpg',
            'expires_at' => now()->addHours(24),
        ]);

        $voiceFile = UploadedFile::fake()->create('voz.ogg', 80, 'audio/ogg');
        $voiceRes = $this->postJson("/garden-statuses/{$status->id}/comments", [
            'author_name' => 'Adrián',
            'comment_type' => 'audio',
            'audio' => $voiceFile,
            'audio_duration' => 9,
        ]);

        $voiceRes->assertStatus(201)
            ->assertJsonPath('comment.comment_type', 'audio')
            ->assertJsonPath('comment.audio_duration', 9);

        $stickerRes = $this->postJson("/garden-statuses/{$status->id}/comments", [
            'author_name' => 'Adrián',
            'comment_type' => 'sticker',
            'sticker_url' => 'https://fonts.gstatic.com/s/e/notoemoji/latest/1f339/512.webp',
        ]);

        $stickerRes->assertStatus(201)
            ->assertJsonPath('comment.comment_type', 'sticker');

        $badSticker = $this->postJson("/garden-statuses/{$status->id}/comments", [
            'author_name' => 'Adrián',
            'comment_type' => 'sticker',
            'sticker_url' => 'https://untrusted.example.org/sticker.png',
        ]);

        $badSticker->assertStatus(422);
    }

    public function test_private_chat_pairing_persistence_strict_media_edit_forward_delete_and_password_change(): void
    {
        Storage::fake('local');
        Storage::fake('public');

        // Sin emparejar no puede entrar
        $this->getJson('/private-chat/messages')->assertStatus(401);

        // Contraseña incorrecta falla
        $this->postJson('/private-chat/pair', [
            'password' => 'WrongPass',
            'role' => 'guest',
        ])->assertStatus(422);

        // Emparejar invitado con Admin12345
        $this->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'guest',
            'display_name' => 'Carla',
        ])->assertOk()->assertJsonPath('paired', true)->assertJsonPath('role', 'guest');

        // Rechazar estrictamente documentos (PDF / TXT)
        $pdf = UploadedFile::fake()->create('contrato.pdf', 50, 'application/pdf');
        $this->postJson('/private-chat/messages', [
            'message_type' => 'image',
            'media' => $pdf,
        ])->assertStatus(422);

        // Enviar texto y luego editarlo
        $txtRes = $this->postJson('/private-chat/messages', [
            'message_type' => 'text',
            'body' => 'Hola mi amor',
        ])->assertStatus(201);

        $msgId = $txtRes->json('message.id');
        $this->postJson("/private-chat/messages/{$msgId}", [
            'body' => 'Hola mi amor preciosa',
        ])->assertOk()
            ->assertJsonPath('message.body', 'Hola mi amor preciosa')
            ->assertJsonPath('message.is_edited', true);

        // Enviar nota de voz y luego editar/reemplazar el audio
        $audio1 = UploadedFile::fake()->create('nota1.mp3', 60, 'audio/mpeg');
        $audRes = $this->postJson('/private-chat/messages', [
            'message_type' => 'audio',
            'media' => $audio1,
            'media_duration' => 6,
        ])->assertStatus(201);

        $audId = $audRes->json('message.id');
        $oldMediaPath = PrivateChatMessage::find($audId)->media_path;
        Storage::disk('local')->assertExists($oldMediaPath);

        $audio2 = UploadedFile::fake()->create('nota2.mp3', 90, 'audio/mpeg');
        $this->postJson("/private-chat/messages/{$audId}", [
            'media' => $audio2,
            'media_duration' => 11,
            'body' => 'Audio corregido',
        ])->assertOk()
            ->assertJsonPath('message.media_duration', 11)
            ->assertJsonPath('message.body', 'Audio corregido')
            ->assertJsonPath('message.is_edited', true);

        Storage::disk('local')->assertMissing($oldMediaPath);
        $newMediaPath = PrivateChatMessage::find($audId)->media_path;
        Storage::disk('local')->assertExists($newMediaPath);

        // Reenviar mensaje
        $fwdRes = $this->postJson("/private-chat/messages/{$audId}/forward")
            ->assertStatus(201)
            ->assertJsonPath('message.is_forwarded', true);
        $fwdId = $fwdRes->json('message.id');

        // Typing indicator
        $this->postJson('/private-chat/typing', [
            'is_typing' => true,
            'mode' => 'audio',
        ])->assertOk();

        // Eliminar estilo WhatsApp (tombstone + borra archivo físico si no es compartido)
        $this->deleteJson("/private-chat/messages/{$fwdId}")
            ->assertOk()
            ->assertJsonPath('message.is_deleted', true);

        // El audio original del mensaje original sigue intacto en disco privado
        Storage::disk('local')->assertExists($newMediaPath);

        // Admin cambia la contraseña de emparejamiento desde Configuraciones
        $admin = User::factory()->create(['is_admin' => true]);
        $this->actingAs($admin)
            ->putJson('/admin/settings', [
                'private_chat_pairing_password' => 'NuevaClave99',
            ])->assertOk();

        // Sesión antigua queda invalidada tras cambio de contraseña
        $this->getJson('/private-chat/messages')->assertStatus(401);

        // Contraseña anterior ya no entra
        $this->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'admin',
        ])->assertStatus(422);

        // Nueva contraseña sí entra y mantiene todo el historial guardado
        $this->postJson('/private-chat/pair', [
            'password' => 'NuevaClave99',
            'role' => 'admin',
        ])->assertOk()->assertJsonPath('paired', true);

        $history = $this->getJson('/private-chat/messages')->assertOk();
        $this->assertGreaterThanOrEqual(3, count($history->json('messages')));

        // Fondo de pantalla configurable desde el mismo chat
        $this->postJson('/private-chat/wallpaper', [
            'wallpaper' => UploadedFile::fake()->create('doc.pdf', 30, 'application/pdf'),
        ])->assertStatus(422);

        $wallpaperFile = UploadedFile::fake()->image('fondo-jardin.jpg', 800, 1200);
        $wpRes = $this->postJson('/private-chat/wallpaper', [
            'wallpaper' => $wallpaperFile,
            'dim' => 0.45,
        ])->assertOk()
            ->assertJsonPath('wallpaper.dim', 0.45)
            ->assertJsonPath('wallpaper.fit', 'contain');

        $this->assertNotEmpty($wpRes->json('wallpaper.url'));

        $this->postJson('/private-chat/wallpaper', [
            'fit' => 'cover',
        ])->assertOk()
            ->assertJsonPath('wallpaper.fit', 'cover');

        $this->getJson('/private-chat/messages')
            ->assertOk()
            ->assertJsonPath('wallpaper.dim', 0.45)
            ->assertJsonPath('wallpaper.fit', 'cover');

        $this->deleteJson('/private-chat/wallpaper')
            ->assertOk()
            ->assertJsonPath('wallpaper.url', null);

        // Colores personales independientes por participante (admin vs invitado)
        $this->postJson('/private-chat/theme', [
            'own_bg' => '#nothex',
        ])->assertStatus(422);

        $this->postJson('/private-chat/theme', [
            'own_bg' => '#1d4ed8',
            'own_text' => '#ffffff',
            'other_bg' => '#111827',
            'other_text' => null,
            'header_bg' => '#0f766e',
            'bubble_alpha' => 0.85,
        ])->assertOk()
            ->assertJsonPath('theme.own_bg', '#1d4ed8')
            ->assertJsonPath('theme.other_bg', '#111827')
            ->assertJsonPath('theme.header_bg', '#0f766e')
            ->assertJsonPath('theme.bubble_alpha', 0.85)
            ->assertJsonPath('theme.is_custom', true);

        // Admin conserva sus colores en messages
        $this->getJson('/private-chat/messages')
            ->assertOk()
            ->assertJsonPath('theme.own_bg', '#1d4ed8');

        // Invitado mantiene sus colores propios por defecto sin verse afectado por Admin
        $this->withSession([])->postJson('/private-chat/pair', [
            'password' => 'NuevaClave99',
            'role' => 'guest',
        ])->assertOk();

        $this->getJson('/private-chat/messages')
            ->assertOk()
            ->assertJsonPath('theme.own_bg', '#be185d')
            ->assertJsonPath('theme.is_custom', false);

        // Invitado guarda su propio tema personal
        $this->postJson('/private-chat/theme', [
            'own_bg' => '#6d28d9',
            'other_bg' => '#fff1f5',
            'header_bg' => '#4c1d95',
            'bubble_alpha' => 0.9,
        ])->assertOk()
            ->assertJsonPath('theme.own_bg', '#6d28d9');

        // Invitado restaura por defecto
        $this->deleteJson('/private-chat/theme')
            ->assertOk()
            ->assertJsonPath('theme.own_bg', '#be185d')
            ->assertJsonPath('theme.is_custom', false);

        // Cookie persistente re-hidrata emparejamiento aunque expire la sesión PHP (estabilidad 30 días)
        $pairWithCookie = $this->postJson('/private-chat/pair', [
            'password' => 'NuevaClave99',
            'role' => 'guest',
        ])->assertOk();
        $rememberCookie = collect($pairWithCookie->headers->getCookies())
            ->first(fn ($c) => $c->getName() === 'private_chat_remember');
        $this->assertNotNull($rememberCookie);

        // Simular nueva sesión vacía enviando solo la cookie de recordar => sigue emparejado
        $this->withSession([])
            ->withUnencryptedCookie('private_chat_remember', $rememberCookie->getValue())
            ->getJson('/private-chat/status')
            ->assertOk()
            ->assertJsonPath('paired', true)
            ->assertJsonPath('role', 'guest');

        // Suscripción Push Web en el celular para participantes del chat privado
        $this->getJson('/private-chat/push/config')
            ->assertOk()
            ->assertJsonPath('role', 'guest')
            ->assertJsonPath('subscribed_count', 0);

        $this->postJson('/private-chat/push/subscribe', [
            'endpoint' => 'https://fcm.googleapis.com/fcm/send/fake-guest-endpoint-123',
            'keys' => [
                'p256dh' => 'BFAKEKEY1234567890abcdefghijklmnopqrstuvwxyz',
                'auth' => 'FAKEAUTH1234567890',
            ],
        ])->assertOk()->assertJsonPath('subscribed_count', 1);

        $this->postJson('/private-chat/push/test')
            ->assertOk()
            ->assertJsonPath('total', 1);

        $this->deleteJson('/private-chat/push/subscribe', [
            'endpoint' => 'https://fcm.googleapis.com/fcm/send/fake-guest-endpoint-123',
        ])->assertOk()->assertJsonPath('subscribed_count', 0);
    }

    public function test_home_renders_private_chat_playlist_search_and_status_voice_sticker_controls(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);

        $this->actingAs($admin)
            ->get('/')
            ->assertOk()
            ->assertSee('interactive-widget=resizes-content', false)
            ->assertSee('/icons/apple-touch-icon.png', false)
            ->assertSee('id="btn-install-garden-pwa"', false)
            ->assertSee('id="pchat-push-btn"', false)
            ->assertSee('id="pchat-vcall-volume"', false)
            ->assertSee('id="pchat-theater-resync-btn"', false)
            ->assertSee('id="fmp-playlist-search"', false)
            ->assertSee('id="btn-open-private-chat"', false)
            ->assertSee('id="private-chat-dialog"', false)
            ->assertSee('id="pchat-minimize-room-btn"', false)
            ->assertSee('id="pchat-maximize-room-btn"', false)
            ->assertSee('id="pchat-minimize-pair-btn"', false)
            ->assertSee('id="pchat-maximize-pair-btn"', false)
            ->assertSee('id="pchat-minimized-pill"', false)
            ->assertSee('id="pchat-wallpaper-btn"', false)
            ->assertSee('id="pchat-voice-call-btn"', false)
            ->assertSee('id="pchat-voice-call-bar"', false)
            ->assertSee('id="pchat-vcall-mute-btn"', false)
            ->assertSee('id="pchat-vcall-mode-btn"', false)
            ->assertSee('id="pchat-vcall-hangup-btn"', false)
            ->assertSee('id="pchat-vcall-remote-audio"', false)
            ->assertSee('id="pchat-theater-search-btn"', false)
            ->assertSee('id="pchat-theater-search-results"', false)
            ->assertSee('id="setting-youtube-api-key"', false)
            ->assertSee('id="pchat-theme-btn"', false)
            ->assertSee('id="pchat-theme-panel"', false)
            ->assertSee('id="pchat-theme-apply-btn"', false)
            ->assertSee('id="pchat-wallpaper-apply-btn"', false)
            ->assertSee('id="pchat-wallpaper-cancel-btn"', false)
            ->assertSee('id="btn-status-upload-sticker"', false)
            ->assertSee('id="btn-status-chat-voice"', false)
            ->assertSee('id="btn-status-chat-sticker"', false)
            ->assertSee('id="setting-private-chat-password"', false)
            ->assertSee('id="pchat-search-btn"', false)
            ->assertSee('id="pchat-pinned-bar"', false)
            ->assertSee('id="pchat-media-view-once-btn"', false)
            ->assertSee('id="pchat-vcall-duck-btn"', false)
            ->assertSee('id="pchat-theater-queue-add-btn"', false);
    }

    public function test_private_chat_pin_search_and_view_once_media(): void
    {
        $this->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'admin',
        ])->assertOk();

        $msgRes = $this->postJson('/private-chat/messages', [
            'message_type' => 'text',
            'body' => 'Aniversario especial en noviembre',
        ])->assertCreated();
        $msgId = $msgRes->json('message.id');

        // Fijar mensaje
        $this->postJson("/private-chat/messages/{$msgId}/pin")
            ->assertOk()
            ->assertJsonPath('message.is_pinned', true)
            ->assertJsonPath('pinned_message.id', $msgId);

        // Buscar mensaje cifrado
        $this->getJson('/private-chat/messages/search?q=noviembre')
            ->assertOk()
            ->assertJsonPath('results.0.id', $msgId);

        // Subir foto "Ver una sola vez" como admin
        $img = UploadedFile::fake()->image('secreto.jpg', 400, 400);
        $voRes = $this->post('/private-chat/messages', [
            'message_type' => 'image',
            'media' => $img,
            'view_once' => '1',
        ])->assertCreated()
            ->assertJsonPath('message.view_once', true)
            ->assertJsonPath('message.view_once_consumed', false);
        $voId = $voRes->json('message.id');

        // Cambiar a invitado y consumir la foto
        $this->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'guest',
        ])->assertOk();

        $this->postJson("/private-chat/messages/{$voId}/consume-view-once")
            ->assertOk()
            ->assertJsonPath('message.view_once', true)
            ->assertJsonPath('message.view_once_consumed', true)
            ->assertJsonPath('message.media_url', null);
    }
}
