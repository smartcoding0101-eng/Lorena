<?php

namespace Tests\Feature;

use App\Models\AdminPushSubscription;
use App\Models\GardenStatus;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AdminStatusPushAndSoundAlertsTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_and_non_admins_cannot_access_admin_alert_or_push_endpoints(): void
    {
        $this->getJson('/admin/garden-statuses/comments/latest')->assertStatus(401);
        $this->getJson('/admin/push-subscriptions/config')->assertStatus(401);
        $this->postJson('/admin/push-subscriptions', [])->assertStatus(401);

        $regularUser = User::factory()->create(['id' => 99, 'is_admin' => false]);
        $this->actingAs($regularUser)
            ->getJson('/admin/garden-statuses/comments/latest')
            ->assertStatus(403);
        $this->actingAs($regularUser)
            ->getJson('/admin/push-subscriptions/config')
            ->assertStatus(403);
    }

    public function test_admin_polling_returns_only_new_visitor_comments_not_admin_own_replies(): void
    {
        Storage::fake('public');
        $admin = User::factory()->create(['is_admin' => true, 'name' => 'Carla Admin']);

        $status = GardenStatus::create([
            'author_name' => 'Carla Lorena',
            'is_guest' => false,
            'caption' => 'Estado para alertas',
            'media_type' => 'image',
            'image_path' => 'images/carla-hero.jpg',
            'expires_at' => now()->addHours(24),
        ]);

        // Primera lectura base (sin after_id): devuelve latest_id = 0 y sin falsas alertas
        $baseline = $this->actingAs($admin)
            ->getJson('/admin/garden-statuses/comments/latest')
            ->assertOk()
            ->assertJsonPath('latest_id', 0)
            ->assertJsonCount(0, 'new_comments');

        // 1. Admin comenta -> NO debe generar alerta para sí mismo
        $this->actingAs($admin)->postJson("/garden-statuses/{$status->id}/comments", [
            'author_name' => 'Carla Admin',
            'body' => 'Mi propio comentario',
        ])->assertStatus(201);

        // Cambiar contexto a visitante no autenticado (otro dispositivo)
        $this->app['auth']->forgetGuards();

        // 2. Visitante comenta texto y nota de voz -> SÍ debe alertar al Admin
        $this->postJson("/garden-statuses/{$status->id}/comments", [
            'author_name' => 'Lucía',
            'body' => 'Qué lindo estado!',
        ])->assertStatus(201);

        $voice = UploadedFile::fake()->create('audio.mp3', 40, 'audio/mpeg');
        $this->postJson("/garden-statuses/{$status->id}/comments", [
            'author_name' => 'Marcos',
            'comment_type' => 'audio',
            'audio' => $voice,
            'audio_duration' => 5,
        ])->assertStatus(201);

        // Con after_id=1 (el del Admin) debe devolver los 2 comentarios nuevos de visitantes
        $pollWithCursor = $this->actingAs($admin)
            ->getJson('/admin/garden-statuses/comments/latest?after_id=1')
            ->assertOk()
            ->assertJsonCount(2, 'new_comments')
            ->assertJsonPath('new_comments.0.author_name', 'Lucía')
            ->assertJsonPath('new_comments.0.preview', 'Qué lindo estado!')
            ->assertJsonPath('new_comments.1.author_name', 'Marcos')
            ->assertJsonPath('new_comments.1.preview', '🎤 Envió una nota de voz');

        $this->assertGreaterThanOrEqual(3, $pollWithCursor->json('latest_id'));
    }

    public function test_admin_can_fetch_vapid_config_subscribe_test_and_unsubscribe_device(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);

        $configRes = $this->actingAs($admin)
            ->getJson('/admin/push-subscriptions/config')
            ->assertOk()
            ->assertJsonPath('enabled', true);

        $this->assertNotEmpty($configRes->json('public_key'));

        // Rechazar endpoint no HTTPS
        $this->actingAs($admin)->postJson('/admin/push-subscriptions', [
            'endpoint' => 'http://insecure.example.com/push',
            'keys' => ['p256dh' => 'abc', 'auth' => 'def'],
        ])->assertStatus(422);

        $endpoint = 'https://fcm.googleapis.com/fcm/send/admin-device-001';
        $this->actingAs($admin)->postJson('/admin/push-subscriptions', [
            'endpoint' => $endpoint,
            'keys' => [
                'p256dh' => 'BKqGuddNB5GLPUttWbsQ7k2znvxCKEZ-SOYaZkk_xWRY2aIUbRp67dn8AEZfnuopa0h5IjIIlCt6Ezkni5IOSOY',
                'auth' => 'AAAAAAAAAAAAAAAAAAAAAA',
            ],
            'contentEncoding' => 'aes128gcm',
        ])->assertOk()->assertJsonPath('subscribed_count', 1);

        $this->assertSame(1, AdminPushSubscription::count());

        $this->actingAs($admin)
            ->postJson('/admin/push-subscriptions/test')
            ->assertOk()
            ->assertJsonPath('total', 1);

        $this->actingAs($admin)->deleteJson('/admin/push-subscriptions', [
            'endpoint' => $endpoint,
        ])->assertOk()->assertJsonPath('subscribed_count', 0);
    }

    public function test_alert_controls_only_render_for_admin_user(): void
    {
        $this->get('/')
            ->assertOk()
            ->assertDontSee('id="btn-admin-status-alerts"', false)
            ->assertDontSee('id="admin-live-comment-alert"', false);

        $admin = User::factory()->create(['is_admin' => true]);
        $this->actingAs($admin)
            ->get('/')
            ->assertOk()
            ->assertSee('id="btn-admin-status-alerts"', false)
            ->assertSee('id="btn-admin-test-alert"', false)
            ->assertSee('id="admin-live-comment-alert"', false)
            ->assertSee('id="btn-admin-settings-enable-push"', false);
    }
}
